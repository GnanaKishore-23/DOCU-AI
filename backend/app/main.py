
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database.session import Base, engine

from app.models.user import User
from app.models.document import Document

from app.api.routes import auth, documents, chat


@asynccontextmanager
async def lifespan(app: FastAPI):

    # Development initialization only.
    # Use Alembic migrations in production.
    Base.metadata.create_all(bind=engine)

    yield


app = FastAPI(
    title="Chat With Your Documents API",
    description="AI-powered RAG document assistant",
    version="1.0.0",
    lifespan=lifespan
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


app.include_router(
    auth.router,
    prefix="/api/auth",
    tags=["Authentication"]
)

app.include_router(
    documents.router,
    prefix="/api/documents",
    tags=["Documents"]
)

app.include_router(
    chat.router,
    prefix="/api/chat",
    tags=["Chat"]
)


@app.get("/")
def home():

    return {
        "message": "Chat With Your Documents API is running"
    }


@app.get("/health")
def health():

    return {
        "status": "healthy"
    }
