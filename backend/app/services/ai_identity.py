from dataclasses import dataclass
import hashlib
import hmac
from typing import Literal
import uuid

from fastapi import Request

from app.core.auth import AuthenticatedUser
from app.core.config import settings

GUEST_TOKEN_HEADER = "X-Guest-Token"


@dataclass(frozen=True)
class AIIdentity:
    """Resolved requester identity for AI quota enforcement."""

    scope: Literal["user", "guest"]
    subject_key: str | None
    ip_key: str | None
    issued_guest_token: str | None = None


def _get_guest_secret() -> str:
    secret = settings.guest_token_secret.strip()
    if secret:
        return secret
    if settings.environment.strip().lower() == "production":
        raise RuntimeError("GUEST_TOKEN_SECRET is required in production.")
    return "dev-only-guest-secret-do-not-use-in-prod"


def _get_ip_secret() -> str:
    secret = settings.ip_hash_secret.strip()
    if secret:
        return secret
    if settings.environment.strip().lower() == "production":
        raise RuntimeError("IP_HASH_SECRET is required in production.")
    return "dev-only-ip-secret-do-not-use-in-prod"


def _sign_value(value: str, secret: str) -> str:
    return hmac.new(
        secret.encode("utf-8"),
        value.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def mint_guest_token() -> tuple[str, str]:
    """Create a new signed guest token (<uuid>.<hmac>) and return (guest_id, token)."""
    guest_id = uuid.uuid4().hex
    sig = _sign_value(guest_id, _get_guest_secret())
    return guest_id, f"{guest_id}.{sig}"


def verify_guest_token(token: str) -> str | None:
    """Verify a signed guest token and return the guest UUID hex if valid, else None."""
    if not token or "." not in token:
        return None
    parts = token.strip().split(".", 1)
    if len(parts) != 2:
        return None
    raw_id, provided_sig = parts
    try:
        uuid.UUID(raw_id)
    except ValueError:
        return None
    expected_sig = _sign_value(raw_id, _get_guest_secret())
    if not hmac.compare_digest(provided_sig, expected_sig):
        return None
    return raw_id


def extract_client_ip(request: Request) -> str:
    """Read client IP, honoring X-Forwarded-For only when TRUSTED_PROXY is enabled."""
    if settings.trusted_proxy:
        xff = request.headers.get("x-forwarded-for", "").strip()
        if xff:
            first_hop = xff.split(",")[0].strip()
            if first_hop:
                return first_hop
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def hash_client_ip(raw_ip: str) -> str:
    """Return an irreversible HMAC-SHA256 prefix for a guest IP address."""
    return _sign_value(raw_ip, _get_ip_secret())[:32]


def resolve_ai_identity(
    request: Request,
    user: AuthenticatedUser | None,
) -> AIIdentity:
    """Resolve authenticated user or signed guest identity (with IP backstop for guests)."""
    if user is not None:
        return AIIdentity(
            scope="user",
            subject_key=f"user:{user.id}",
            ip_key=None,
            issued_guest_token=None,
        )

    raw_ip = extract_client_ip(request)
    ip_key = f"guest_ip:{hash_client_ip(raw_ip)}"

    raw_token = request.headers.get(GUEST_TOKEN_HEADER, "").strip()
    verified_guest_id = verify_guest_token(raw_token) if raw_token else None
    if verified_guest_id is not None:
        return AIIdentity(
            scope="guest",
            subject_key=f"guest:{verified_guest_id}",
            ip_key=ip_key,
            issued_guest_token=None,
        )

    # Missing or invalid guest token: issue a new token, and count this request
    # against guest IP + global only so clearing storage cannot bypass limits.
    _, new_token = mint_guest_token()
    return AIIdentity(
        scope="guest",
        subject_key=None,
        ip_key=ip_key,
        issued_guest_token=new_token,
    )
