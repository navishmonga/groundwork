import re
from typing import List, Dict, Any, Optional
from bson import ObjectId

from backend.app.core.config import settings
from backend.app.db.client import get_database
from backend.app.providers.factory import get_llm_provider
from backend.app.providers.vector_store import get_vector_store

def normalize_query(query: str) -> str:
    """
    Query normalization: trim and collapse spaces.
    BUG-14: Preserves casing because modern embedding models (Gemini, OpenAI) are case-sensitive.
    """
    return re.sub(r"\s+", " ", query).strip()


async def retrieve_chunks(
    query: str,
    workspace_id: str,
    document_id: Optional[str] = None,
    top_k: int = 5
) -> List[Dict[str, Any]]:
    """
    Vector search retrieval:
    1. Normalizes query.
    2. Generates query embedding.
    3. Retrieves top-K chunks via VectorStore (Atlas or BruteForce fallback).
    4. Hydrates document filenames for accurate user citations.
    """
    norm_query = normalize_query(query)
    provider = get_llm_provider()
    
    embeddings = await provider.embed([norm_query])
    if not embeddings:
        return []
    query_vector = embeddings[0]

    store = get_vector_store()
    raw_results = await store.search(
        query_vector=query_vector,
        workspace_id=workspace_id,
        document_id=document_id,
        top_k=min(top_k, settings.MAX_TOP_K)
    )

    if not raw_results:
        return []

    # Hydrate document filenames in one batch
    db = get_database()
    doc_ids = list(set([r["document_id"] for r in raw_results if r.get("document_id")]))
    
    doc_map: Dict[str, str] = {}
    if doc_ids:
        obj_ids = []
        for did in doc_ids:
            try:
                obj_ids.append(ObjectId(did))
            except Exception:
                pass
        
        cursor = db["documents"].find({"_id": {"$in": obj_ids}}, {"_id": 1, "filename": 1})
        async for doc in cursor:
            doc_map[str(doc["_id"])] = doc.get("filename", "Unknown Document")

    # Attach filename and source reference to each chunk
    hydrated = []
    for r in raw_results:
        did = r["document_id"]
        filename = doc_map.get(did, "Document")
        r["filename"] = filename
        hydrated.append(r)

    return hydrated
