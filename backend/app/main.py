import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.ai import router as v1_ai_router
from app.api.v1.convert import router as v1_convert_router
from app.api.v1.ocr import router as v1_ocr_router
from app.api.v1.pdf import router as v1_pdf_router
from app.api.v1.uploads import router as v1_uploads_router
from app.api.v1.workflows import router as v1_workflows_router
from app.core.config import settings
from app.core.security_middleware import RateLimitMiddleware, SecurityHeadersMiddleware

logger = logging.getLogger("documenthub.api")

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Free, privacy-first intelligent document processing API.",
)

settings.validate_production_secrets()

app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware)

# Allow our Next.js frontend origin to communicate with this backend API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_cors_origins_list(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["X-Guest-Token"],
)


@app.exception_handler(Exception)
async def safe_global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Log unexpected errors safely without leaking stack traces or secrets to clients."""
    logger.error("Unhandled error on %s %s: %s", request.method, request.url.path, type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected internal error occurred."},
    )


app.include_router(v1_uploads_router)
app.include_router(v1_pdf_router)
app.include_router(v1_convert_router)
app.include_router(v1_ocr_router)
app.include_router(v1_ai_router)
app.include_router(v1_workflows_router)


@app.get("/health", tags=["System"])
def health_check() -> dict[str, str]:
    """Return basic service health status for monitoring and frontend checks."""
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.environment,
    }
