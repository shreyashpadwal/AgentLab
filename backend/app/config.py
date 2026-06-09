"""Application configuration using pydantic-settings."""

from typing import List, Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables and .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Database
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/agentlab"

    # JWT
    JWT_SECRET_KEY: str = "change-this-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # CORS — allow all common local dev ports
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
    ]

    # File uploads
    # Value is relative to the backend root directory; storage_service resolves to absolute path.
    UPLOAD_DIR: str = "uploads"

    # AI / LLM - both optional.
    # When neither key is set, agents run in structured mock mode (no real LLM calls).
    # The service layer stores 'llm_unavailable' in the run's error_message when applicable.
    GROQ_API_KEY: Optional[str] = None     # Primary provider - set in .env for real LLM calls
    OPENAI_API_KEY: Optional[str] = None   # Alternative provider

    @property
    def llm_available(self) -> bool:
        """True if at least one LLM provider key is configured."""
        return bool(self.GROQ_API_KEY or self.OPENAI_API_KEY)


settings = Settings()
