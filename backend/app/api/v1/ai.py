from collections.abc import Awaitable, Callable
from typing import TypeVar

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from app.core.auth import AuthenticatedUser, get_current_user_optional
from app.core.config import settings
from app.services.ai.ai_factory import get_ai_provider
from app.services.ai.exceptions import (
    AIProviderNotConfiguredError,
    AIProviderUnavailableError,
    AIQuotaExceededError,
    AIRateLimitError,
    AIResponseValidationError,
    AIServiceError,
)
from app.services.ai.schemas import DocumentOrderInput
from app.services.ai.usage_store import (
    UsageStoreUnavailableError,
    get_next_reset_info,
    get_usage_day,
    get_usage_store,
)
from app.services.ai_identity import GUEST_TOKEN_HEADER, resolve_ai_identity

router = APIRouter(prefix="/api/v1/ai", tags=["AI Assistant"])

T = TypeVar("T")


class TextRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=100_000)


class FilenameRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=100_000)
    current_filename: str = ""


class CompareRequest(BaseModel):
    text_a: str = Field(..., min_length=1, max_length=100_000)
    text_b: str = Field(..., min_length=1, max_length=100_000)


class OrderRequest(BaseModel):
    documents: list[DocumentOrderInput] = Field(..., min_length=2, max_length=20)


def _raise_http_for_ai_error(exc: AIServiceError) -> None:
    if isinstance(exc, (AIProviderNotConfiguredError, AIProviderUnavailableError)):
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    if isinstance(exc, (AIRateLimitError, AIQuotaExceededError)):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc)) from exc
    if isinstance(exc, AIResponseValidationError):
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
    raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc)) from exc


async def _execute_with_quota(
    request: Request,
    response: Response,
    user: AuthenticatedUser | None,
    fn: Callable[[], Awaitable[T]],
) -> T:
    identity = resolve_ai_identity(request, user)
    if identity.issued_guest_token:
        response.headers[GUEST_TOKEN_HEADER] = identity.issued_guest_token

    provider_name = settings.ai_provider.strip().lower()
    should_count = provider_name != "mock" or settings.ai_count_mock_usage
    day = get_usage_day()

    reserved_keys: list[str] = []
    store = None

    if should_count:
        keys_with_limits: list[tuple[str, int]] = []
        if identity.scope == "user" and identity.subject_key:
            keys_with_limits.append((identity.subject_key, settings.ai_daily_limit_user))
        else:
            if identity.subject_key:
                keys_with_limits.append((identity.subject_key, settings.ai_daily_limit_guest))
            if identity.ip_key:
                keys_with_limits.append((identity.ip_key, settings.ai_daily_limit_guest_ip))
        keys_with_limits.append(("global", settings.effective_ai_global_limit))

        try:
            store = get_usage_store()
            reserve_res = store.try_reserve(keys_with_limits, day)
        except UsageStoreUnavailableError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=str(exc),
            ) from exc

        if not reserve_res.allowed:
            _, tz_label = get_next_reset_info()
            hit = reserve_res.limit_hit_key
            if hit == "global":
                detail = (
                    "AI is very busy today and has reached its daily limit. "
                    "Please try again tomorrow."
                )
            elif identity.ip_key and hit == identity.ip_key:
                if settings.supabase_configured:
                    detail = (
                        "Too many AI requests from this network today. "
                        "Sign in to keep using AI, or try again tomorrow."
                    )
                else:
                    detail = (
                        "Too many AI requests from this network today. "
                        "Please try again tomorrow."
                    )
            else:
                personal_limit = (
                    settings.ai_daily_limit_user
                    if identity.scope == "user"
                    else settings.ai_daily_limit_guest
                )
                detail = (
                    f"You've used your {personal_limit} AI requests for today. "
                    f"They reset at midnight ({tz_label})."
                )
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=detail,
            )

        reserved_keys = [k for k, _ in keys_with_limits]

    try:
        return await fn()
    except AIServiceError as exc:
        if store is not None and reserved_keys:
            store.release(reserved_keys, day)
        _raise_http_for_ai_error(exc)
    except Exception:
        if store is not None and reserved_keys:
            store.release(reserved_keys, day)
        raise


@router.get("/status")
async def ai_status(
    request: Request,
    response: Response,
    user: AuthenticatedUser | None = Depends(get_current_user_optional),
) -> dict:
    """Report AI provider status, requester's remaining daily quota, and privacy disclosure."""
    provider_name = settings.ai_provider.strip().lower()
    configured = provider_name == "mock" or bool(settings.openrouter_api_key.strip())

    identity = resolve_ai_identity(request, user)
    if identity.issued_guest_token:
        response.headers[GUEST_TOKEN_HEADER] = identity.issued_guest_token

    day = get_usage_day()
    resets_at, _ = get_next_reset_info()

    lookup_keys = ["global"]
    if identity.subject_key:
        lookup_keys.append(identity.subject_key)
    if identity.ip_key:
        lookup_keys.append(identity.ip_key)

    try:
        counts = get_usage_store().get_counts(lookup_keys, day)
    except UsageStoreUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    daily_limit = (
        settings.ai_daily_limit_user
        if identity.scope == "user"
        else settings.ai_daily_limit_guest
    )
    used_today = counts.get(identity.subject_key, 0) if identity.subject_key else 0
    remaining_today = max(daily_limit - used_today, 0)

    if identity.scope == "guest" and identity.ip_key:
        ip_used = counts.get(identity.ip_key, 0)
        ip_remaining = max(settings.ai_daily_limit_guest_ip - ip_used, 0)
        remaining_today = min(remaining_today, ip_remaining)

    global_exhausted = counts.get("global", 0) >= settings.effective_ai_global_limit

    usage_payload: dict = {
        "used_today": used_today,
        "daily_limit": daily_limit,
        "remaining_today": remaining_today,
        "scope": identity.scope,
        "resets_at": resets_at,
        "timezone": settings.ai_usage_timezone,
        "global_exhausted": global_exhausted,
    }
    if identity.issued_guest_token:
        usage_payload["guest_token"] = identity.issued_guest_token

    return {
        "provider": provider_name,
        "configured": configured,
        "model": settings.openrouter_model if provider_name == "openrouter" else "mock-local-v1",
        "usage": usage_payload,
        "privacy_disclosure": (
            "AI outputs are suggestions only and require your approval. "
            "When using OpenRouter, minimized text is sent externally over HTTPS."
        ),
    }


@router.post("/summarize")
async def summarize_endpoint(
    payload: TextRequest,
    request: Request,
    response: Response,
    user: AuthenticatedUser | None = Depends(get_current_user_optional),
):
    return await _execute_with_quota(
        request,
        response,
        user,
        lambda: get_ai_provider().summarize_document(payload.text),
    )


@router.post("/classify")
async def classify_endpoint(
    payload: TextRequest,
    request: Request,
    response: Response,
    user: AuthenticatedUser | None = Depends(get_current_user_optional),
):
    return await _execute_with_quota(
        request,
        response,
        user,
        lambda: get_ai_provider().classify_document(payload.text),
    )


@router.post("/extract")
async def extract_endpoint(
    payload: TextRequest,
    request: Request,
    response: Response,
    user: AuthenticatedUser | None = Depends(get_current_user_optional),
):
    return await _execute_with_quota(
        request,
        response,
        user,
        lambda: get_ai_provider().extract_information(payload.text),
    )


@router.post("/suggest-filename")
async def suggest_filename_endpoint(
    payload: FilenameRequest,
    request: Request,
    response: Response,
    user: AuthenticatedUser | None = Depends(get_current_user_optional),
):
    return await _execute_with_quota(
        request,
        response,
        user,
        lambda: get_ai_provider().suggest_filename(payload.text, payload.current_filename),
    )


@router.post("/compare")
async def compare_endpoint(
    payload: CompareRequest,
    request: Request,
    response: Response,
    user: AuthenticatedUser | None = Depends(get_current_user_optional),
):
    return await _execute_with_quota(
        request,
        response,
        user,
        lambda: get_ai_provider().compare_documents(payload.text_a, payload.text_b),
    )


@router.post("/suggest-order")
async def suggest_order_endpoint(
    payload: OrderRequest,
    request: Request,
    response: Response,
    user: AuthenticatedUser | None = Depends(get_current_user_optional),
):
    return await _execute_with_quota(
        request,
        response,
        user,
        lambda: get_ai_provider().suggest_document_order(payload.documents),
    )
