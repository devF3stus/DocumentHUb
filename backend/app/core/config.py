from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    app_name: str = "DocumentHub API"
    app_version: str = "0.2.0"
    environment: str = "development"
    cors_origins: str = "http://localhost:3000"

    # Upload & rate-limit security
    max_upload_size_mb: int = 20
    max_pdf_pages: int = 100
    rate_limit_per_minute: int = 60

    # Supabase (optional in local guest-only/test mode)
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_storage_bucket: str = "documents"
    signed_url_expiry_seconds: int = 60

    # Independent AI Service (server-side only; never exposed to browser)
    ai_provider: str = "openrouter"
    openrouter_api_key: str = ""
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_model: str = "meta-llama/llama-3.1-8b-instruct:free"
    ai_timeout_seconds: float = 25.0
    ai_max_retries: int = 2
    ai_max_input_chars: int = 12000

    # AI Usage Quotas & Identity
    ai_daily_request_limit: int | None = None
    ai_daily_limit_guest: int = 10
    ai_daily_limit_user: int = 30
    ai_daily_limit_guest_ip: int = 60
    ai_daily_limit_global: int = 50
    ai_usage_timezone: str = "Africa/Nairobi"
    ai_usage_store: str = ""
    ai_sqlite_path: str = "ai_usage.db"
    ai_count_mock_usage: bool = True
    guest_token_secret: str = ""
    ip_hash_secret: str = ""
    trusted_proxy: bool = False

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    def get_cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def max_upload_size_bytes(self) -> int:
        """Return maximum allowed upload size in bytes."""
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def supabase_configured(self) -> bool:
        """Return True when Supabase URL and service key are provided."""
        return bool(self.supabase_url.strip() and self.supabase_service_role_key.strip())

    @property
    def effective_ai_global_limit(self) -> int:
        """Return server-wide daily AI cap, honoring legacy AI_DAILY_REQUEST_LIMIT if set."""
        if self.ai_daily_request_limit is not None:
            return self.ai_daily_request_limit
        return self.ai_daily_limit_global

    @property
    def effective_ai_usage_store(self) -> str:
        """Select usage store backend (supabase | sqlite | memory)."""
        explicit = self.ai_usage_store.strip().lower()
        if explicit:
            return explicit
        if self.environment.strip().lower() == "production" or self.supabase_configured:
            return "supabase"
        return "sqlite"

    def validate_production_secrets(self) -> None:
        """Refuse to start in production if required HMAC secrets are missing or default."""
        if self.environment.strip().lower() != "production":
            return
        insecure = {"", "dev-secret", "change-me", "changeme", "secret"}
        if self.guest_token_secret.strip().lower() in insecure or len(self.guest_token_secret.strip()) < 16:
            raise RuntimeError("GUEST_TOKEN_SECRET must be a strong random value in production.")
        if self.ip_hash_secret.strip().lower() in insecure or len(self.ip_hash_secret.strip()) < 16:
            raise RuntimeError("IP_HASH_SECRET must be a strong random value in production.")


settings = Settings()
