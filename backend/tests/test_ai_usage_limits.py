import asyncio
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

import httpx
import pytest

from app.core.auth import AuthenticatedUser, get_current_user_optional
from app.core.config import settings
from app.main import app
from app.services.ai.exceptions import AIProviderUnavailableError
from app.services.ai.usage_store import (
    InMemoryUsageStore,
    SqliteUsageStore,
    UsageStoreUnavailableError,
    get_usage_day,
    reset_usage_store_cache,
)
from app.services.ai_identity import mint_guest_token


async def _post_json(
    endpoint: str,
    payload: dict,
    headers: dict[str, str] | None = None,
) -> httpx.Response:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        return await client.post(endpoint, json=payload, headers=headers or {})


async def _get(
    endpoint: str,
    headers: dict[str, str] | None = None,
) -> httpx.Response:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        return await client.get(endpoint, headers=headers or {})


@pytest.fixture(autouse=True)
def _clean_ai_usage_state(monkeypatch: pytest.MonkeyPatch) -> None:
    reset_usage_store_cache()
    monkeypatch.setattr(settings, "ai_usage_store", "memory")
    monkeypatch.setattr(settings, "ai_provider", "mock")
    monkeypatch.setattr(settings, "ai_count_mock_usage", True)
    monkeypatch.setattr(settings, "ai_daily_request_limit", None)
    monkeypatch.setattr(settings, "ai_daily_limit_guest", 10)
    monkeypatch.setattr(settings, "ai_daily_limit_user", 30)
    monkeypatch.setattr(settings, "ai_daily_limit_guest_ip", 60)
    monkeypatch.setattr(settings, "ai_daily_limit_global", 50)
    monkeypatch.setattr(settings, "trusted_proxy", False)
    yield
    app.dependency_overrides.clear()
    reset_usage_store_cache()


def test_guest_personal_limit_isolated_per_guest(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "ai_daily_limit_guest", 2)
    _, guest_a = mint_guest_token()
    _, guest_b = mint_guest_token()

    assert asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "Doc 1"}, {"X-Guest-Token": guest_a})).status_code == 200
    assert asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "Doc 2"}, {"X-Guest-Token": guest_a})).status_code == 200

    blocked = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "Doc 3"}, {"X-Guest-Token": guest_a}))
    assert blocked.status_code == 429
    assert "You've used your 2 AI requests for today" in blocked.json()["detail"]

    # Another guest still works
    ok_b = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "Doc B"}, {"X-Guest-Token": guest_b}))
    assert ok_b.status_code == 200


def test_signed_in_user_limit_ignores_guest_ip_limit(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "ai_daily_limit_guest_ip", 1)
    monkeypatch.setattr(settings, "ai_daily_limit_user", 3)

    # Exhaust guest IP limit first
    _, guest = mint_guest_token()
    assert asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "G1"}, {"X-Guest-Token": guest})).status_code == 200
    ip_blocked = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "G2"}, {"X-Guest-Token": guest}))
    assert ip_blocked.status_code == 429
    assert "network today" in ip_blocked.json()["detail"]

    # Signed-in user is never blocked by IP limit
    app.dependency_overrides[get_current_user_optional] = lambda: AuthenticatedUser(
        id="user-123", email="student@example.com"
    )
    for i in range(3):
        res = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": f"U{i}"}))
        assert res.status_code == 200

    user_blocked = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "U4"}))
    assert user_blocked.status_code == 429
    assert "You've used your 3 AI requests for today" in user_blocked.json()["detail"]


def test_global_cap_blocks_everyone(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "ai_daily_limit_global", 2)
    _, guest_a = mint_guest_token()
    _, guest_b = mint_guest_token()

    assert asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "1"}, {"X-Guest-Token": guest_a})).status_code == 200
    assert asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "2"}, {"X-Guest-Token": guest_b})).status_code == 200

    app.dependency_overrides[get_current_user_optional] = lambda: AuthenticatedUser(id="user-999")
    res = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "3"}))
    assert res.status_code == 429
    assert "AI is very busy today and has reached its daily limit" in res.json()["detail"]


def test_concurrent_threads_never_exceed_limit(tmp_path: Path) -> None:
    mem_store = InMemoryUsageStore()
    sqlite_store = SqliteUsageStore(str(tmp_path / "concurrent.db"))
    day = get_usage_day()

    for store in (mem_store, sqlite_store):
        def _attempt(_i: int) -> bool:
            return store.try_reserve([("guest:race", 5), ("global", 100)], day).allowed

        with ThreadPoolExecutor(max_workers=12) as pool:
            results = list(pool.map(_attempt, range(25)))

        assert sum(1 for ok in results if ok) == 5
        assert store.get_counts(["guest:race"], day)["guest:race"] == 5


def test_failed_provider_call_releases_reservation(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "ai_daily_limit_guest", 2)
    _, guest = mint_guest_token()

    class FailingProvider:
        async def summarize_document(self, _text: str):
            raise AIProviderUnavailableError("Timed out waiting for OpenRouter.")

    monkeypatch.setattr("app.api.v1.ai.get_ai_provider", lambda: FailingProvider())
    failed = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "Doc"}, {"X-Guest-Token": guest}))
    assert failed.status_code == 503

    status_res = asyncio.run(_get("/api/v1/ai/status", {"X-Guest-Token": guest}))
    assert status_res.status_code == 200
    assert status_res.json()["usage"]["used_today"] == 0
    assert status_res.json()["usage"]["remaining_today"] == 2


def test_validation_errors_do_not_count() -> None:
    _, guest = mint_guest_token()
    bad = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": ""}, {"X-Guest-Token": guest}))
    assert bad.status_code == 422

    status_res = asyncio.run(_get("/api/v1/ai/status", {"X-Guest-Token": guest}))
    assert status_res.json()["usage"]["used_today"] == 0


def test_day_rolls_over_at_midnight_africa_nairobi() -> None:
    # 20:59 UTC == 23:59 EAT (Africa/Nairobi is UTC+3)
    before_midnight_eat = datetime(2026, 12, 15, 20, 59, tzinfo=timezone.utc)
    # 21:01 UTC == 00:01 EAT next day
    after_midnight_eat = datetime(2026, 12, 15, 21, 1, tzinfo=timezone.utc)

    day_before = get_usage_day(before_midnight_eat)
    day_after = get_usage_day(after_midnight_eat)
    assert day_before.isoformat() == "2026-12-15"
    assert day_after.isoformat() == "2026-12-16"


def test_status_endpoint_backward_compatible_and_does_not_count() -> None:
    _, guest = mint_guest_token()
    res = asyncio.run(_get("/api/v1/ai/status", {"X-Guest-Token": guest}))
    assert res.status_code == 200
    body = res.json()

    assert body["provider"] == "mock"
    assert body["configured"] is True
    assert "privacy_disclosure" in body

    usage = body["usage"]
    assert usage["used_today"] == 0
    assert usage["daily_limit"] == 10
    assert usage["remaining_today"] == 10
    assert usage["scope"] == "guest"
    assert usage["timezone"] == "Africa/Nairobi"
    assert usage["global_exhausted"] is False
    assert "resets_at" in usage
    assert "guest_token" not in usage

    # Calling status repeatedly never increments
    res2 = asyncio.run(_get("/api/v1/ai/status", {"X-Guest-Token": guest}))
    assert res2.json()["usage"]["used_today"] == 0


def test_tampered_guest_token_rejected_and_replaced() -> None:
    _, valid_token = mint_guest_token()
    tampered = valid_token[:-4] + "dead"

    res = asyncio.run(_get("/api/v1/ai/status", {"X-Guest-Token": tampered}))
    assert res.status_code == 200
    new_header_token = res.headers.get("X-Guest-Token")
    assert new_header_token
    assert new_header_token != tampered
    assert res.json()["usage"]["guest_token"] == new_header_token


def test_guest_without_token_counts_against_ip_and_global_and_receives_token(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "ai_daily_limit_guest_ip", 2)

    r1 = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "No token 1"}))
    assert r1.status_code == 200
    assert r1.headers.get("X-Guest-Token")

    r2 = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "No token 2"}))
    assert r2.status_code == 200

    # 3rd request without token is blocked by IP limit
    r3 = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "No token 3"}))
    assert r3.status_code == 429


def test_store_failure_returns_503_fail_closed(monkeypatch: pytest.MonkeyPatch) -> None:
    class BrokenStore:
        def try_reserve(self, _keys, _day):
            raise UsageStoreUnavailableError(
                "AI usage tracking is temporarily unavailable. Please try again in a moment."
            )

        def release(self, _keys, _day):
            pass

        def get_counts(self, _keys, _day):
            raise UsageStoreUnavailableError(
                "AI usage tracking is temporarily unavailable. Please try again in a moment."
            )

    monkeypatch.setattr("app.api.v1.ai.get_usage_store", lambda: BrokenStore())

    res = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "Doc"}))
    assert res.status_code == 503
    assert "temporarily unavailable" in res.json()["detail"]

    st = asyncio.run(_get("/api/v1/ai/status"))
    assert st.status_code == 503


def test_x_forwarded_for_ignored_unless_trusted_proxy(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "ai_daily_limit_guest_ip", 1)
    monkeypatch.setattr(settings, "trusted_proxy", False)

    # Different X-Forwarded-For values are ignored when trusted_proxy is False
    r1 = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "1"}, {"X-Forwarded-For": "1.1.1.1"}))
    assert r1.status_code == 200
    r2 = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "2"}, {"X-Forwarded-For": "2.2.2.2"}))
    assert r2.status_code == 429

    # With trusted_proxy=True, distinct X-Forwarded-For IPs have separate IP limits
    reset_usage_store_cache()
    monkeypatch.setattr(settings, "trusted_proxy", True)
    r3 = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "3"}, {"X-Forwarded-For": "1.1.1.1"}))
    assert r3.status_code == 200
    r4 = asyncio.run(_post_json("/api/v1/ai/summarize", {"text": "4"}, {"X-Forwarded-For": "2.2.2.2"}))
    assert r4.status_code == 200
