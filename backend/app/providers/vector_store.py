import logging
from typing import Protocol, List, Dict, Any, Optional
import numpy as np
from bson import ObjectId

from backend.app.core.config import settings
from backend.app.db.client import get_database

logger = logging.getLogger("groundwork.vector_store")

class VectorStore(Protocol):
    async def search(
        self,
        query_vector: List[float],
        workspace_id: str,
        document_id: Optional[str] = None,
        top_k: int = 5
    ) -> List[Dict[str, Any]]:
        """
        Retrieves top-K nearest chunk documents matching query_vector and workspace/document filters.
        """
        ...

class AtlasVectorStore(VectorStore):
    """
    MongoDB Atlas Vector Search implementation using the $vectorSearch aggregation stage.
    """
    def __init__(self, index_name: Optional[str] = None):
        self.index_name = index_name or settings.ATLAS_VECTOR_INDEX_NAME

    async def search(
        self,
        query_vector: List[float],
        workspace_id: str,
        document_id: Optional[str] = None,
        top_k: int = 5
    ) -> List[Dict[str, Any]]:
        db = get_database()
        
        # Build filter clause matching the vector index filter paths
        filter_clause: Dict[str, Any] = {"workspace_id": {"$eq": workspace_id}}
        if document_id:
            filter_clause["document_id"] = {"$eq": document_id}

        pipeline = [
            {
                "$vectorSearch": {
                    "index": self.index_name,
                    "path": "embedding",
                    "queryVector": query_vector,
                    "numCandidates": max(top_k * 20, 50),
                    "limit": top_k,
                    "filter": filter_clause
                }
            },
            {
                "$project": {
                    "_id": 1,
                    "document_id": 1,
                    "workspace_id": 1,
                    "chunk_index": 1,
                    "text": 1,
                    "page_number": 1,
                    "section": 1,
                    "token_count": 1,
                    "score": {"$meta": "vectorSearchScore"}
                }
            }
        ]

        cursor = db["chunks"].aggregate(pipeline)
        results = await cursor.to_list(length=top_k)
        
        # Format results
        formatted = []
        for r in results:
            formatted.append({
                "id": str(r["_id"]),
                "document_id": str(r.get("document_id", "")),
                "workspace_id": str(r.get("workspace_id", "")),
                "chunk_index": r.get("chunk_index", 0),
                "text": r.get("text", ""),
                "page_number": r.get("page_number"),
                "section": r.get("section"),
                "token_count": r.get("token_count", 0),
                "score": float(r.get("score", 0.0))
            })
        return formatted

class BruteForceVectorStore(VectorStore):
    """
    In-process exact cosine similarity search over chunk embedding vectors in Python/NumPy.
    Used for local Community MongoDB or as an automatic fallback when Atlas Search is not configured.
    """
    async def search(
        self,
        query_vector: List[float],
        workspace_id: str,
        document_id: Optional[str] = None,
        top_k: int = 5
    ) -> List[Dict[str, Any]]:
        db = get_database()
        query_filter: Dict[str, Any] = {"workspace_id": workspace_id}
        if document_id:
            query_filter["document_id"] = document_id

        # Query chunks with embeddings
        cursor = db["chunks"].find(
            query_filter,
            {
                "_id": 1,
                "document_id": 1,
                "workspace_id": 1,
                "chunk_index": 1,
                "text": 1,
                "embedding": 1,
                "page_number": 1,
                "section": 1,
                "token_count": 1
            }
        )
        chunks = await cursor.to_list(length=5000)
        if len(chunks) == 5000:
            logger.warning("BruteForceVectorStore reached 5000 chunk limit for workspace %s. Consider enabling Atlas Vector Search for production scale.", workspace_id)
        if not chunks:
            return []

        q_vec = np.array(query_vector, dtype=np.float32)
        q_norm = np.linalg.norm(q_vec)
        if q_norm == 0:
            q_norm = 1.0

        scored_chunks = []
        for chunk in chunks:
            emb = chunk.get("embedding")
            if not emb:
                continue
            emb_vec = np.array(emb, dtype=np.float32)
            emb_norm = np.linalg.norm(emb_vec)
            if emb_norm == 0:
                continue

            # Cosine similarity = (A . B) / (||A|| * ||B||)
            sim = float(np.dot(q_vec, emb_vec) / (q_norm * emb_norm))
            scored_chunks.append((sim, chunk))

        # Sort descending by similarity
        scored_chunks.sort(key=lambda x: x[0], reverse=True)
        top_chunks = scored_chunks[:top_k]

        formatted = []
        for score, chunk in top_chunks:
            formatted.append({
                "id": str(chunk["_id"]),
                "document_id": str(chunk.get("document_id", "")),
                "workspace_id": str(chunk.get("workspace_id", "")),
                "chunk_index": chunk.get("chunk_index", 0),
                "text": chunk.get("text", ""),
                "page_number": chunk.get("page_number"),
                "section": chunk.get("section"),
                "token_count": chunk.get("token_count", 0),
                "score": round(score, 4),
                "store_type": "bruteforce"
            })
        return formatted

class HybridVectorStore(VectorStore):
    """
    Attempts Atlas Vector Search first; automatically and gracefully falls back
    to BruteForceVectorStore if an operational error occurs or the index is building.
    """
    def __init__(self):
        self.atlas = AtlasVectorStore()
        self.bruteforce = BruteForceVectorStore()

    async def search(
        self,
        query_vector: List[float],
        workspace_id: str,
        document_id: Optional[str] = None,
        top_k: int = 5
    ) -> List[Dict[str, Any]]:
        try:
            results = await self.atlas.search(query_vector, workspace_id, document_id, top_k)
            for r in results:
                r["store_type"] = "atlas"
            return results
        except Exception as e:
            logger.warning(f"Atlas Vector Search unavailable ({e}); falling back to BruteForceVectorStore.")
            results = await self.bruteforce.search(query_vector, workspace_id, document_id, top_k)
            for r in results:
                r["store_type"] = "bruteforce_fallback"
            return results


def get_vector_store() -> VectorStore:
    if settings.VECTOR_STORE_TYPE == "atlas":
        return AtlasVectorStore()
    elif settings.VECTOR_STORE_TYPE == "bruteforce":
        return BruteForceVectorStore()
    else:
        return HybridVectorStore()
