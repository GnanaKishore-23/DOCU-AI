import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app import models  # noqa: F401 - register all SQLAlchemy tables before create_all
from app.api.routes import auth, chat, documents
from app.core.config import get_settings
from app.database.session import Base, get_engine
from app.services.vector_service import get_collection_count

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    current_settings = get_settings()
    current_settings.validate_runtime()

    # Development initialization only. Use Alembic migrations in production.
    Base.metadata.create_all(bind=get_engine())
    logger.info("DOCU AI API startup complete.")
    yield


app = FastAPI(
    title="DOCU AI — Chat With Your Documents API",
    description="AI-powered RAG document assistant",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(documents.router, prefix="/api/documents", tags=["Documents"])
app.include_router(chat.router, prefix="/api/chat", tags=["Chat"])


@app.get("/")
def home():
    return {"message": "DOCU AI API is running"}


@app.get("/health")
def health():
    db_status = "ok"
    vector_status = "ok"
    vector_count: int | None = None

    try:
        with get_engine().connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception:
        logger.exception("Database health check failed.")
        db_status = "error"

    try:
        vector_count = get_collection_count()
    except Exception:
        logger.exception("ChromaDB health check failed.")
        vector_status = "error"

    healthy = db_status == "ok" and vector_status == "ok"
    payload = {
        "status": "healthy" if healthy else "degraded",
        "database": db_status,
        "vector_store": vector_status,
        "chunks": vector_count,
    }
    return JSONResponse(status_code=200 if healthy else 503, content=payload)
