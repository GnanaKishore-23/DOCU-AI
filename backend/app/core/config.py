from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):

    APP_NAME: str = "Chat With Your Documents"

    DATABASE_URL: str

    SECRET_KEY: str

    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    CHROMA_PATH: str = str(BASE_DIR / "chroma_db")

    UPLOAD_DIR: str = str(BASE_DIR / "uploads")

    EMBEDDING_MODEL: str = (
        "sentence-transformers/all-MiniLM-L6-v2"
    )

    OLLAMA_MODEL: str = "llama3.1:8b"

    OLLAMA_BASE_URL: str = "http://localhost:11434"

    CHUNK_SIZE: int = 800

    CHUNK_OVERLAP: int = 120

    TOP_K: int = 5

    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        extra="ignore"
    )


settings = Settings()