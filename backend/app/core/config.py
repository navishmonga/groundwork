import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
REPO_ROOT = BACKEND_DIR.parent

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        # Look for .env inside backend directory first, then root directory
        env_file=(
            str(BACKEND_DIR / ".env"),
            str(REPO_ROOT / ".env"),
            ".env"
        ),
        env_file_encoding="utf-8",
        extra="ignore"
    )

    # Application & Server
    APP_NAME: str = "Groundwork AI Document Intelligence"
    DEBUG: bool = False
    API_PREFIX: str = "/api"
    PORT: int = 8000

    # Database (MongoDB)
    MONGO_URI: str = Field(
        default="mongodb://localhost:27017",
        description="MongoDB connection string (Atlas or local)"
    )
    MONGO_DB_NAME: str = "groundwork"

    # Security & Auth
    JWT_SECRET: str = Field(
        default="dev-insecure-jwt-secret-key-change-me",
        description="JWT secret key (must be overridden in production via .env)"
    )
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Google OAuth 2.0
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_CALLBACK_URL: str = "http://localhost:8000/api/auth/google/callback"
    FRONTEND_URL: str = "http://localhost:5173"

    # CORS Origins (comma-separated for separate frontend deployments, e.g. "http://localhost:5173,https://app.example.com")
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"


    def get_cors_origins(self) -> list[str]:
        if not self.CORS_ORIGINS or self.CORS_ORIGINS.strip() == "*":
            return ["*"]
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    # LLM & Embeddings Provider
    LLM_PROVIDER: str = "gemini"  # "gemini" | "openai" | "anthropic" | "mock"
    GEMINI_API_KEY: str = Field(default="", description="Google Gemini API key")
    GEMINI_GENERATION_MODEL: str = "gemini-3.1-flash-lite"
    GEMINI_EMBEDDING_MODEL: str = "gemini-embedding-001"
    EMBEDDING_DIMENSION: int = 768

    # Optional alternative providers
    OPENAI_API_KEY: str = ""
    ANTHROPIC_API_KEY: str = ""

    # Vector Store
    # "auto" detects if Atlas Vector Search is available, else falls back to "bruteforce"
    VECTOR_STORE_TYPE: str = "auto"
    ATLAS_VECTOR_INDEX_NAME: str = "chunks_vector_index"

    # RAG Pipeline defaults
    DEFAULT_CHUNK_SIZE: int = 800
    DEFAULT_CHUNK_OVERLAP: int = 150
    DEFAULT_TOP_K: int = 5
    MAX_TOP_K: int = 15

    # Document Limits & Safety
    MAX_FILE_SIZE_MB: int = 25
    MAX_PDF_PAGES: int = 100

    # Storage paths (use /tmp on Vercel serverless read-only filesystem)
    UPLOAD_DIR: Path = (
        Path("/tmp/groundwork_uploads")
        if os.environ.get("VERCEL")
        else (BACKEND_DIR / "data" / "uploads")
    )
    PROMPTS_DIR: Path = (
        (BACKEND_DIR / "prompts")
        if (BACKEND_DIR / "prompts").exists()
        else (REPO_ROOT / "prompts")
    )

settings = Settings()
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
