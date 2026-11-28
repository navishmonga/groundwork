import json
import logging
from datetime import datetime, timezone
from typing import List, Optional
from bson import ObjectId
from fastapi import APIRouter, HTTPException, status, Depends
from fastapi.responses import StreamingResponse

from backend.app.core.config import settings
from backend.app.core.logging_service import log_event
from backend.app.db.client import get_database
from backend.app.api.deps import get_current_user, get_user_workspace
from backend.app.models.schemas import (
    ConversationCreate,
    ConversationResponse,
    MessageCreate,
    MessageResponse,
    CitationItem
)
from backend.app.rag.retriever import retrieve_chunks
from backend.app.rag.generator import stream_grounded_answer

logger = logging.getLogger("groundwork.api.conversations")
router = APIRouter(prefix="/conversations", tags=["Conversations"])

@router.post("", response_model=ConversationResponse, status_code=status.HTTP_201_CREATED)
async def create_conversation(
    conv_in: ConversationCreate,
    user: dict = Depends(get_current_user),
    workspace: dict = Depends(get_user_workspace)
):
    db = get_database()
    now = datetime.now(timezone.utc)
    doc = {
        "workspace_id": workspace["id"],
        "user_id": user["id"],
        "title": conv_in.title or "New Conversation",
        "created_at": now,
        "updated_at": now
    }
    res = await db["conversations"].insert_one(doc)
    return ConversationResponse(
        id=str(res.inserted_id),
        workspace_id=workspace["id"],
        user_id=user["id"],
        title=doc["title"],
        created_at=now,
        updated_at=now
    )

@router.get("", response_model=List[ConversationResponse])
async def list_conversations(
    user: dict = Depends(get_current_user),
    workspace: dict = Depends(get_user_workspace)
):
    db = get_database()
    pipeline = [
        {"$match": {"workspace_id": workspace["id"], "user_id": user["id"]}},
        {"$sort": {"updated_at": -1}},
        {"$limit": 100},
        {
            "$lookup": {
                "from": "messages",
                "let": {"conv_id": {"$toString": "$_id"}},
                "pipeline": [
                    {"$match": {"$expr": {"$eq": ["$conversation_id", "$$conv_id"]}}},
                    {"$sort": {"created_at": -1}},
                    {"$limit": 1},
                    {"$project": {"content": 1}}
                ],
                "as": "last_msg_arr"
            }
        }
    ]
    convs = await db["conversations"].aggregate(pipeline).to_list(length=100)

    results = []
    for c in convs:
        cid = str(c["_id"])
        last_msgs = c.get("last_msg_arr", [])
        last_msg_content = last_msgs[0].get("content")[:80] if last_msgs else None
        results.append(ConversationResponse(
            id=cid,
            workspace_id=c["workspace_id"],
            user_id=c["user_id"],
            title=c.get("title", "Conversation"),
            created_at=c.get("created_at", datetime.now(timezone.utc)),
            updated_at=c.get("updated_at", datetime.now(timezone.utc)),
            last_message=last_msg_content
        ))
    return results

@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_conversation(id: str, user: dict = Depends(get_current_user)):
    db = get_database()
    try:
        obj_id = ObjectId(id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid conversation ID.")

    # SEC-05: Verify conversation ownership before deleting any related messages
    conv = await db["conversations"].find_one({"_id": obj_id, "user_id": user["id"]})
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found or access denied."
        )

    # BUG-11: Delete messages and delete conversation document
    await db["messages"].delete_many({"conversation_id": id})
    res = await db["conversations"].delete_one({"_id": obj_id, "user_id": user["id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")


@router.get("/{id}/messages", response_model=List[MessageResponse])
async def get_messages(id: str, user: dict = Depends(get_current_user)):
    db = get_database()
    try:
        obj_id = ObjectId(id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid conversation ID.")

    conv = await db["conversations"].find_one({"_id": obj_id, "user_id": user["id"]})
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

    messages = await db["messages"].find({"conversation_id": id}).sort("created_at", 1).to_list(length=200)
    results = []
    for m in messages:
        results.append(MessageResponse(
            id=str(m["_id"]),
            conversation_id=m["conversation_id"],
            role=m["role"],
            content=m["content"],
            citations=[CitationItem(**c) for c in m.get("citations", [])],
            token_usage=m.get("token_usage"),
            latency_ms=m.get("latency_ms"),
            created_at=m.get("created_at", datetime.now(timezone.utc))
        ))
    return results

@router.post("/{id}/messages")
async def send_message_stream(
    id: str,
    msg_in: MessageCreate,
    user: dict = Depends(get_current_user),
    workspace: dict = Depends(get_user_workspace)
):
    db = get_database()
    try:
        obj_id = ObjectId(id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid conversation ID.")

    conv = await db["conversations"].find_one({"_id": obj_id, "user_id": user["id"]})
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

    # 1. Save user message to database
    now = datetime.now(timezone.utc)
    user_msg_doc = {
        "conversation_id": id,
        "role": "user",
        "content": msg_in.content,
        "citations": [],
        "created_at": now
    }
    await db["messages"].insert_one(user_msg_doc)

    # Auto-generate title if this is the first message and title is default
    new_title = None
    if conv.get("title") in ("New Conversation", "New Query"):
        new_title = msg_in.content[:40].strip() + ("..." if len(msg_in.content) > 40 else "")
        await db["conversations"].update_one({"_id": obj_id}, {"$set": {"title": new_title}})

    # 2. Retrieve top-K chunks scoped to workspace and optional document filter
    retrieved_chunks = await retrieve_chunks(
        query=msg_in.content,
        workspace_id=workspace["id"],
        document_id=msg_in.document_id,
        top_k=settings.DEFAULT_TOP_K
    )

    # 3. Load recent conversation history
    recent_msgs = await db["messages"].find({"conversation_id": id}).sort("created_at", -1).limit(6).to_list(length=6)
    history = []
    for m in reversed(recent_msgs):
        history.append({"role": m["role"], "content": m["content"]})

    # 4. SSE Stream generator wrapper to capture end-of-stream payload and persist assistant message
    async def sse_event_stream():
        full_content = ""
        citations_data = []
        token_usage_data = {}
        latency_val = 0.0

        async for sse_chunk in stream_grounded_answer(msg_in.content, retrieved_chunks, history):
            if sse_chunk.startswith("data: "):
                try:
                    payload_json = sse_chunk[6:].strip()
                    payload = json.loads(payload_json)
                    if payload.get("type") == "token":
                        full_content += payload.get("content", "")
                    elif payload.get("type") == "done":
                        full_content = payload.get("full_content", full_content)
                        citations_data = payload.get("citations", [])
                        token_usage_data = payload.get("token_usage", {})
                        latency_val = payload.get("latency_ms", 0.0)
                        if new_title:
                            payload["title"] = new_title
                            sse_chunk = f"data: {json.dumps(payload)}\n\n"
                except Exception:
                    pass

            yield sse_chunk


        # Persist assistant message in MongoDB
        ast_now = datetime.now(timezone.utc)
        ast_msg_doc = {
            "conversation_id": id,
            "role": "assistant",
            "content": full_content,
            "citations": citations_data,
            "token_usage": token_usage_data,
            "latency_ms": latency_val,
            "created_at": ast_now
        }
        await db["messages"].insert_one(ast_msg_doc)
        await db["conversations"].update_one(
            {"_id": obj_id},
            {"$set": {"updated_at": ast_now}}
        )

        # Observability logging
        await log_event(
            level="INFO",
            route=f"/conversations/{id}/messages",
            workspace_id=workspace["id"],
            message=f"RAG query served with {len(citations_data)} citations",
            latency_ms=latency_val,
            token_usage=token_usage_data
        )

    return StreamingResponse(sse_event_stream(), media_type="text/event-stream")
