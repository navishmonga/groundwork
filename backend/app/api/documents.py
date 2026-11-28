import os
import shutil
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional
from bson import ObjectId
from fastapi import APIRouter, HTTPException, status, Depends, UploadFile, File, BackgroundTasks

from backend.app.core.config import settings
from backend.app.core.logging_service import log_event
from backend.app.db.client import get_database
from backend.app.api.deps import get_current_user, get_user_workspace, get_user_workspace_or_demo
from backend.app.models.schemas import DocumentResponse
from backend.app.pipeline.parser import extract_document_blocks
from backend.app.pipeline.cleaner import clean_blocks, extract_metadata_from_blocks
from backend.app.pipeline.chunker import chunk_document_blocks
from backend.app.providers.factory import get_llm_provider

logger = logging.getLogger("groundwork.api.documents")
router = APIRouter(prefix="/documents", tags=["Documents"])

async def process_document_pipeline(document_id: str, file_path: Path, file_type: str, chunk_size: int, chunk_overlap: int):
    """
    Asynchronous document ingestion worker:
    Parses -> Cleans -> Detects Metadata -> Chunks -> Embeds -> Stores in MongoDB.
    """
    db = get_database()
    doc_obj_id = ObjectId(document_id)
    
    # 1. Transition status to processing
    await db["documents"].update_one(
        {"_id": doc_obj_id},
        {"$set": {"status": "processing", "updated_at": datetime.now(timezone.utc)}}
    )

    try:
        # 2. Extract format-specific blocks
        raw_blocks = extract_document_blocks(file_path, file_type)
        if not raw_blocks:
            raise ValueError("No extractable text content found in document.")

        # 3. Clean blocks
        cleaned_blocks = clean_blocks(raw_blocks)
        
        # 4. Extract metadata
        doc = await db["documents"].find_one({"_id": doc_obj_id})
        filename = doc.get("filename", file_path.name) if doc else file_path.name
        workspace_id = doc.get("workspace_id")
        
        metadata = extract_metadata_from_blocks(cleaned_blocks, filename)

        # 5. Chunk text
        chunks = chunk_document_blocks(cleaned_blocks, chunk_size=chunk_size, chunk_overlap=chunk_overlap)
        if not chunks:
            raise ValueError("Document yielded 0 text chunks after processing.")

        # 6. Generate embeddings
        chunk_texts = [c.text for c in chunks]
        provider = get_llm_provider()
        embeddings = await provider.embed(chunk_texts)

        # 7. Insert chunk documents into MongoDB
        now = datetime.now(timezone.utc)
        chunk_docs = []
        for i, chunk in enumerate(chunks):
            emb = embeddings[i] if i < len(embeddings) else []
            chunk_docs.append({
                "document_id": document_id,
                "workspace_id": workspace_id,
                "chunk_index": chunk.chunk_index,
                "text": chunk.text,
                "embedding": emb,
                "page_number": chunk.page_number,
                "section": chunk.section,
                "token_count": chunk.token_count,
                "created_at": now
            })

        if chunk_docs:
            await db["chunks"].insert_many(chunk_docs)

        # 8. Mark document ready
        await db["documents"].update_one(
            {"_id": doc_obj_id},
            {
                "$set": {
                    "status": "ready",
                    "page_count": metadata.get("page_count", 1),
                    "error_message": None,
                    "updated_at": datetime.now(timezone.utc)
                }
            }
        )
        await log_event(
            level="INFO",
            route="/documents/process",
            workspace_id=workspace_id,
            message=f"Document '{filename}' successfully processed into {len(chunk_docs)} chunks."
        )

    except Exception as e:
        logger.error(f"Error processing document {document_id}: {e}", exc_info=True)
        # BUG-02: Clean up the uploaded file on disk when processing fails
        try:
            file_path.unlink(missing_ok=True)
        except Exception as cleanup_err:
            logger.warning(f"Failed to delete file {file_path} after pipeline failure: {cleanup_err}")

        await db["documents"].update_one(
            {"_id": doc_obj_id},
            {
                "$set": {
                    "status": "failed",
                    "error_message": str(e),
                    "updated_at": datetime.now(timezone.utc)
                }
            }
        )
        await log_event(
            level="ERROR",
            route="/documents/process",
            error=str(e),
            message=f"Processing failed for document {document_id}: {e}"
        )


@router.post("", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    chunk_size: int = settings.DEFAULT_CHUNK_SIZE,
    chunk_overlap: int = settings.DEFAULT_CHUNK_OVERLAP,
    user: dict = Depends(get_current_user),
    workspace: dict = Depends(get_user_workspace)
):
    filename = file.filename or "uploaded_file"
    ext = filename.split(".")[-1].lower() if "." in filename else ""
    if ext not in ("pdf", "docx", "doc", "txt", "md"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file extension '.{ext}'. Supported formats: PDF, DOCX, DOC, TXT, MD."
        )

    # Save file to upload directory
    workspace_dir = settings.UPLOAD_DIR / workspace["id"]
    workspace_dir.mkdir(parents=True, exist_ok=True)
    
    unique_filename = f"{int(datetime.now().timestamp())}_{filename}"
    saved_path = workspace_dir / unique_filename

    # BUG-01: Stream-read file in chunks and enforce size limit during write to prevent disk exhaustion
    max_size_bytes = settings.MAX_FILE_SIZE_MB * 1024 * 1024
    file_size = 0
    chunk_buffer_size = 1024 * 1024  # 1 MB chunk
    try:
        with open(saved_path, "wb") as buffer:
            while True:
                chunk = await file.read(chunk_buffer_size)
                if not chunk:
                    break
                file_size += len(chunk)
                if file_size > max_size_bytes:
                    buffer.close()
                    saved_path.unlink(missing_ok=True)
                    size_mb = round(file_size / (1024 * 1024), 1)
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"File exceeds maximum allowed size of {settings.MAX_FILE_SIZE_MB} MB (received {size_mb} MB)."
                    )
                buffer.write(chunk)
    except HTTPException:
        raise
    except Exception as e:
        saved_path.unlink(missing_ok=True)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Failed to save upload: {e}")


    # Enforce maximum PDF page count limit (100 pages)
    page_count = None
    if ext == "pdf":
        try:
            import pypdf
            reader = pypdf.PdfReader(str(saved_path))
            page_count = len(reader.pages)
            if page_count > settings.MAX_PDF_PAGES:
                saved_path.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"PDF exceeds the maximum limit of {settings.MAX_PDF_PAGES} pages (found {page_count} pages). Please upload documents with up to {settings.MAX_PDF_PAGES} pages."
                )
        except HTTPException:
            raise
        except Exception as e:
            saved_path.unlink(missing_ok=True)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unable to read or parse PDF file: {e}"
            )

    # Create document record
    now = datetime.now(timezone.utc)
    db = get_database()
    doc_data = {
        "workspace_id": workspace["id"],
        "uploaded_by": user["id"],
        "filename": filename,
        "file_type": ext,
        "status": "uploaded",
        "size_bytes": file_size,
        "page_count": page_count,
        "error_message": None,
        "chunk_size": chunk_size,
        "chunk_overlap": chunk_overlap,
        "storage_path": str(saved_path),
        "created_at": now,
        "updated_at": now
    }
    insert_res = await db["documents"].insert_one(doc_data)
    doc_id = str(insert_res.inserted_id)

    # Trigger background ingestion
    background_tasks.add_task(
        process_document_pipeline,
        document_id=doc_id,
        file_path=saved_path,
        file_type=ext,
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap
    )

    return DocumentResponse(
        id=doc_id,
        workspace_id=workspace["id"],
        uploaded_by=user["id"],
        filename=filename,
        file_type=ext,
        status="uploaded",
        size_bytes=file_size,
        page_count=None,
        chunk_count=0,
        error_message=None,
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        created_at=now,
        updated_at=now
    )

@router.get("", response_model=List[DocumentResponse])
async def list_documents(workspace: dict = Depends(get_user_workspace_or_demo)):
    db = get_database()
    # P3-05: Single aggregation query to fetch documents and their chunk counts without N+1 roundtrips
    pipeline = [
        {"$match": {"workspace_id": workspace["id"]}},
        {"$sort": {"created_at": -1}},
        {"$limit": 200},
        {
            "$lookup": {
                "from": "chunks",
                "let": {"doc_id": {"$toString": "$_id"}},
                "pipeline": [
                    {"$match": {"$expr": {"$eq": ["$document_id", "$$doc_id"]}}},
                    {"$count": "count"}
                ],
                "as": "chunk_stats"
            }
        }
    ]
    docs = await db["documents"].aggregate(pipeline).to_list(length=200)

    results = []
    for d in docs:
        doc_id = str(d["_id"])
        chunk_stats = d.get("chunk_stats", [])
        chunk_count = chunk_stats[0].get("count", 0) if chunk_stats else 0
        results.append(DocumentResponse(
            id=doc_id,
            workspace_id=d["workspace_id"],
            uploaded_by=d.get("uploaded_by") or "anonymous",
            filename=d["filename"],
            file_type=d["file_type"],
            status=d["status"],
            size_bytes=d.get("size_bytes", 0),
            page_count=d.get("page_count"),
            chunk_count=chunk_count,
            error_message=d.get("error_message"),
            chunk_size=d.get("chunk_size", settings.DEFAULT_CHUNK_SIZE),
            chunk_overlap=d.get("chunk_overlap", settings.DEFAULT_CHUNK_OVERLAP),
            created_at=d.get("created_at", datetime.now(timezone.utc)),
            updated_at=d.get("updated_at", datetime.now(timezone.utc))
        ))
    return results


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    id: str,
    user: dict = Depends(get_current_user),
    workspace: dict = Depends(get_user_workspace)
):
    db = get_database()
    try:
        doc_obj_id = ObjectId(id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid document ID format.")

    doc = await db["documents"].find_one({"_id": doc_obj_id, "workspace_id": workspace["id"]})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    # Delete chunks
    await db["chunks"].delete_many({"document_id": id})

    # Delete storage file if exists
    storage_path = doc.get("storage_path")
    if storage_path and os.path.exists(storage_path):
        try:
            os.remove(storage_path)
        except Exception:
            pass

    # Delete document record
    await db["documents"].delete_one({"_id": doc_obj_id})

@router.post("/{id}/reprocess", response_model=DocumentResponse)
async def reprocess_document(
    id: str,
    background_tasks: BackgroundTasks,
    user: dict = Depends(get_current_user),
    workspace: dict = Depends(get_user_workspace)
):
    db = get_database()
    try:
        doc_obj_id = ObjectId(id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid document ID format.")

    doc = await db["documents"].find_one({"_id": doc_obj_id, "workspace_id": workspace["id"]})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    storage_path = doc.get("storage_path")
    if not storage_path or not os.path.exists(storage_path):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Original document file not found on disk.")

    # Clear existing chunks
    await db["chunks"].delete_many({"document_id": id})

    # Trigger background ingestion
    background_tasks.add_task(
        process_document_pipeline,
        document_id=id,
        file_path=Path(storage_path),
        file_type=doc.get("file_type", "txt"),
        chunk_size=doc.get("chunk_size", settings.DEFAULT_CHUNK_SIZE),
        chunk_overlap=doc.get("chunk_overlap", settings.DEFAULT_CHUNK_OVERLAP)
    )

    return DocumentResponse(
        id=id,
        workspace_id=workspace["id"],
        uploaded_by=doc["uploaded_by"],
        filename=doc["filename"],
        file_type=doc["file_type"],
        status="processing",
        size_bytes=doc.get("size_bytes", 0),
        page_count=doc.get("page_count"),
        chunk_count=0,
        error_message=None,
        chunk_size=doc.get("chunk_size", settings.DEFAULT_CHUNK_SIZE),
        chunk_overlap=doc.get("chunk_overlap", settings.DEFAULT_CHUNK_OVERLAP),
        created_at=doc.get("created_at", datetime.now(timezone.utc)),
        updated_at=datetime.now(timezone.utc)
    )
