import asyncio

from fastapi import HTTPException
import httpx
import pytest

from app.core.auth import require_authenticated_user
from app.core.config import settings
from app.core.security_middleware import rate_limiter
from app.main import app


async def _req(method: str, path: str, **kwargs) -> httpx.Response:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        return await client.request(method, path, **kwargs)


def test_security_headers_present() -> None:
    res = asyncio.run(_req("GET", "/health"))
    assert res.status_code == 200
    assert res.headers.get("x-content-type-options") == "nosniff"
    assert res.headers.get("x-frame-options") == "DENY"
    assert res.headers.get("referrer-policy") == "strict-origin-when-cross-origin"


def test_cors_blocks_untrusted_origin() -> None:
    res = asyncio.run(_req("GET", "/health", headers={"Origin": "https://evil.example.com"}))
    assert res.status_code == 200
    assert "access-control-allow-origin" not in res.headers


def test_rate_limiter_enforces_429_and_exempts_health(monkeypatch: pytest.MonkeyPatch) -> None:
    rate_limiter.reset()
    monkeypatch.setattr(settings, "rate_limit_per_minute", 2)

    r1 = asyncio.run(_req("GET", "/api/v1/auth/me"))
    r2 = asyncio.run(_req("GET", "/api/v1/auth/me"))
    r3 = asyncio.run(_req("GET", "/api/v1/auth/me"))
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r3.status_code == 429
    assert r3.headers.get("retry-after") == "60"

    # Health probes remain exempt from rate limiting
    health = asyncio.run(_req("GET", "/health"))
    assert health.status_code == 200
    rate_limiter.reset()


def test_protected_auth_dependency_rejects_guest() -> None:
    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(require_authenticated_user(None))
    assert exc_info.value.status_code == 401


def test_exe_disguised_as_png_is_rejected() -> None:
    rate_limiter.reset()
    fake_png = b"MZ\x90\x00fake-exe-payload"
    res = asyncio.run(
        _req(
            "POST",
            "/api/v1/uploads/validate",
            files={"file": ("avatar.png", fake_png, "image/png")},
        )
    )
    assert res.status_code == 400
    assert "Executable" in res.json()["detail"]
