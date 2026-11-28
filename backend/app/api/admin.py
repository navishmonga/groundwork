from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, Query
from backend.app.api.deps import get_current_user, get_user_workspace
from backend.app.db.client import get_database
from backend.app.core.config import settings
from backend.app.models.schemas import LogEntry

router = APIRouter(prefix="/admin", tags=["Observability & Admin"])

@router.get("/logs", response_model=List[LogEntry])
async def get_system_logs(
    limit: int = Query(50, ge=1, le=200),
    level: Optional[str] = Query(None),
    workspace_only: bool = Query(True),
    user: dict = Depends(get_current_user),
    workspace: dict = Depends(get_user_workspace)
):
    db = get_database()
    query: Dict[str, Any] = {}
    if level:
        query["level"] = level.upper()

    # BUG-08: Enforce workspace isolation unless user is a verified workspace owner requesting system logs
    is_owner = workspace.get("role") == "owner"
    if workspace_only or not is_owner:
        query["workspace_id"] = workspace["id"]


    logs = await db["logs"].find(query).sort("timestamp", -1).limit(limit).to_list(length=limit)

    results = []
    for l in logs:
        results.append(LogEntry(
            id=str(l["_id"]),
            timestamp=l["timestamp"],
            level=l["level"],
            route=l["route"],
            workspace_id=l.get("workspace_id"),
            message=l["message"],
            latency_ms=l.get("latency_ms"),
            token_usage=l.get("token_usage"),
            error=l.get("error")
        ))
    return results

@router.get("/stats")
async def get_system_stats(
    user: dict = Depends(get_current_user),
    workspace: dict = Depends(get_user_workspace)
):
    db = get_database()
    ws_id = workspace["id"]

    total_docs = await db["documents"].count_documents({"workspace_id": ws_id})
    ready_docs = await db["documents"].count_documents({"workspace_id": ws_id, "status": "ready"})
    total_chunks = await db["chunks"].count_documents({"workspace_id": ws_id})
    total_convs = await db["conversations"].count_documents({"workspace_id": ws_id})
    
    # Calculate avg latency from recent messages
    recent_msgs = await db["messages"].find({"latency_ms": {"$ne": None}}).sort("created_at", -1).limit(20).to_list(length=20)
    avg_latency = (
        round(sum(m["latency_ms"] for m in recent_msgs) / len(recent_msgs), 1)
        if recent_msgs else 0.0
    )

    return {
        "workspace_id": ws_id,
        "workspace_name": workspace["name"],
        "total_documents": total_docs,
        "ready_documents": ready_docs,
        "total_chunks": total_chunks,
        "total_conversations": total_convs,
        "avg_latency_ms": avg_latency,
        "llm_provider": settings.LLM_PROVIDER,
        "generation_model": settings.GEMINI_GENERATION_MODEL,
        "embedding_model": settings.GEMINI_EMBEDDING_MODEL,
        "vector_store_type": settings.VECTOR_STORE_TYPE,
        "database": settings.MONGO_DB_NAME
    }
