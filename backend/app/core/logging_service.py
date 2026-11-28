from datetime import datetime, timezone
from typing import Optional, Any
from backend.app.db.client import get_database

async def log_event(
    level: str,
    route: str,
    message: str,
    workspace_id: Optional[str] = None,
    latency_ms: Optional[float] = None,
    token_usage: Optional[dict[str, Any]] = None,
    error: Optional[str] = None,
    metadata: Optional[dict[str, Any]] = None
):
    """
    Persists structured observability logs directly to MongoDB 'logs' collection.
    """
    try:
        db = get_database()
        doc = {
            "timestamp": datetime.now(timezone.utc),
            "level": level.upper(),
            "route": route,
            "workspace_id": workspace_id,
            "message": message,
            "latency_ms": latency_ms,
            "token_usage": token_usage,
            "error": error,
            "metadata": metadata or {}
        }
        await db["logs"].insert_one(doc)
    except Exception as e:
        # Fallback to stdout to prevent logging failure from breaking requests
        print(f"[OBSERVABILITY LOG ERROR] Failed to write log: {e}")
