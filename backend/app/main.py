import sys
import time
import asyncio
import logging
from pathlib import Path
from contextlib import asynccontextmanager

# Bootstrap sys.path so running directly from any directory resolves 'backend'
_REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.app.core.config import settings
from backend.app.core.logging_service import log_event
from backend.app.db.client import connect_to_mongo, close_mongo_connection
from backend.app.api.auth import router as auth_router
from backend.app.api.workspaces import router as workspaces_router
from backend.app.api.documents import router as documents_router
from backend.app.api.conversations import router as conversations_router
from backend.app.api.eval import router as eval_router
from backend.app.api.admin import router as admin_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("groundwork.main")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Connect to MongoDB Atlas & verify collections/indexes
    logger.info(f"Starting {settings.APP_NAME}...")
    await connect_to_mongo()
    yield
    # Shutdown: Cleanly close DB connections
    logger.info(f"Shutting down {settings.APP_NAME}...")
    await close_mongo_connection()

from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from backend.app.core.limiter import limiter

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Enterprise-grade RAG Document Intelligence API with grounded citations and evaluation harness",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Observability Middleware for HTTP Latency & Logging
@app.middleware("http")
async def observability_middleware(request: Request, call_next):
    start_time = time.perf_counter()
    response = await call_next(request)
    duration_ms = (time.perf_counter() - start_time) * 1000

    # Avoid logging high-frequency endpoints like health checks
    if not request.url.path.startswith("/health") and not request.url.path.startswith("/docs"):
        try:
            ws_id = request.headers.get("x-workspace-id")
            await log_event(
                level="INFO" if response.status_code < 400 else "WARNING",
                route=request.url.path,
                workspace_id=ws_id,
                latency_ms=round(duration_ms, 2),
                message=f"{request.method} {request.url.path} returned status {response.status_code}"
            )
        except Exception:
            pass

    return response

# Mount API Routers
app.include_router(auth_router, prefix=settings.API_PREFIX)
app.include_router(workspaces_router, prefix=settings.API_PREFIX)
app.include_router(documents_router, prefix=settings.API_PREFIX)
app.include_router(conversations_router, prefix=settings.API_PREFIX)
app.include_router(eval_router, prefix=settings.API_PREFIX)
app.include_router(admin_router, prefix=settings.API_PREFIX)

# Also support /api/v1 alias for OAuth callback compatibility
if settings.API_PREFIX != "/api/v1":
    app.include_router(auth_router, prefix="/api/v1")

@app.get("/health", tags=["Health"])
@app.get(f"{settings.API_PREFIX}/health", tags=["Health"])
async def health_check():
    db_connected = False
    try:
        from backend.app.db.client import db_instance
        if db_instance.client:
            await asyncio.wait_for(db_instance.client.admin.command('ping'), timeout=1.5)
            db_connected = True
    except Exception:
        db_connected = False

    return {
        "status": "healthy" if db_connected else "degraded",
        "app": settings.APP_NAME,
        "database": settings.MONGO_DB_NAME,
        "database_connected": db_connected,
        "llm_provider": settings.LLM_PROVIDER,
        "generation_model": settings.GEMINI_GENERATION_MODEL
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=settings.PORT, reload=True)

