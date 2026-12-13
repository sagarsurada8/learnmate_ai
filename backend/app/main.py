
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool

from app.database import init_database
from app.rag.embedding_service import get_embedding_model

from app.routes.document_routes import router as document_router
from app.routes.chat_routes import router as chat_router
from app.routes.assessment_routes import router as assessment_router
from app.routes.progress_routes import router as progress_router



logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Loading the local embedding model before accepting requests.")
    await run_in_threadpool(get_embedding_model)
    logger.info("The local embedding model is ready.")
    yield


app = FastAPI(
    title="LearnMate AI API",
    description="Personal AI Study Tutor Backend",
    version="1.0.0",
    lifespan=lifespan,
)

init_database()


# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register routers AFTER creating app
app.include_router(document_router)
app.include_router(chat_router)
app.include_router(assessment_router)
app.include_router(progress_router)


@app.get("/")
def home():
    return {
        "message": "Welcome to LearnMate AI"
    }


@app.get("/health")
@app.get("/api/health")
def health():
    return {
        "status": "success",
        "message": "LearnMate AI backend is running"
    }
