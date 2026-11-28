import asyncio
import os
import sys
from pathlib import Path
from datetime import datetime, timezone

root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from backend.app.core.config import settings
from backend.app.core.security import hash_password
from backend.app.db.client import connect_to_mongo, close_mongo_connection, get_database
from backend.app.api.documents import process_document_pipeline

async def seed_demo():
    await connect_to_mongo()
    db = get_database()

    print("Checking or creating default demo user...")
    demo_email = "demo@groundwork.ai"
    user = await db["users"].find_one({"email": demo_email})
    now = datetime.now(timezone.utc)

    if not user:
        user_doc = {
            "email": demo_email,
            "name": "Demo Engineer",
            "password_hash": hash_password("DemoPassword123!"),
            "created_at": now
        }
        res = await db["users"].insert_one(user_doc)
        user_id = str(res.inserted_id)

        ws_doc = {
            "name": "Groundwork Enterprise Workspace",
            "owner_id": user_id,
            "created_at": now
        }
        ws_res = await db["workspaces"].insert_one(ws_doc)
        ws_id = str(ws_res.inserted_id)

        await db["workspace_members"].insert_one({
            "workspace_id": ws_id,
            "user_id": user_id,
            "role": "owner",
            "joined_at": now
        })
    else:
        user_id = str(user["_id"])
        member = await db["workspace_members"].find_one({"user_id": user_id})
        ws_id = member["workspace_id"]

    print(f"Workspace ready: ID {ws_id}")

    # Ingest 3 common user policy PDFs
    samples_dir = settings.UPLOAD_DIR.parent / "samples"
    common_pdf_names = [
        "Employee_Handbook_and_Leave_Policy.pdf",
        "Company_Travel_and_Expense_Guidelines.pdf",
        "Remote_Work_and_Equipment_Guide.pdf"
    ]
    sample_files = [samples_dir / name for name in common_pdf_names if (samples_dir / name).exists()]
    print(f"Found {len(sample_files)} common policy PDFs in {samples_dir}")

    # Remove any stale documents/chunks
    existing_docs = await db["documents"].find({"workspace_id": ws_id}).to_list(100)
    for ed in existing_docs:
        if ed.get("filename") not in common_pdf_names:
            await db["chunks"].delete_many({"document_id": str(ed["_id"])})
            await db["documents"].delete_one({"_id": ed["_id"]})
            print(f"Removed legacy document '{ed.get('filename')}'")

    for file_path in sample_files:
        existing = await db["documents"].find_one({"workspace_id": ws_id, "filename": file_path.name})
        if existing:
            doc_id = str(existing["_id"])
            print(f"Document '{file_path.name}' already registered (ID: {doc_id}). Reprocessing...")
            await db["chunks"].delete_many({"document_id": doc_id})
        else:
            doc_data = {
                "workspace_id": ws_id,
                "uploaded_by": user_id,
                "filename": file_path.name,
                "file_type": "pdf",
                "status": "uploaded",
                "size_bytes": file_path.stat().st_size,
                "page_count": None,
                "error_message": None,
                "chunk_size": settings.DEFAULT_CHUNK_SIZE,
                "chunk_overlap": settings.DEFAULT_CHUNK_OVERLAP,
                "storage_path": str(file_path),
                "created_at": now,
                "updated_at": now
            }
            res = await db["documents"].insert_one(doc_data)
            doc_id = str(res.inserted_id)
            print(f"Registered document '{file_path.name}' (ID: {doc_id})")

        # Run pipeline
        print(f"Executing ingestion pipeline for '{file_path.name}'...")
        await process_document_pipeline(
            document_id=doc_id,
            file_path=file_path,
            file_type="pdf",
            chunk_size=settings.DEFAULT_CHUNK_SIZE,
            chunk_overlap=settings.DEFAULT_CHUNK_OVERLAP
        )

        doc = await db["documents"].find_one({"_id": res.inserted_id if not existing else existing["_id"]})
        chunk_count = await db["chunks"].count_documents({"document_id": doc_id})
        print(f"-> Status: {doc.get('status')} | Chunks indexed: {chunk_count}")

    total_chunks = await db["chunks"].count_documents({"workspace_id": ws_id})
    print(f"\nDemo ingestion complete! Total chunks in workspace: {total_chunks}")
    await close_mongo_connection()

if __name__ == "__main__":
    asyncio.run(seed_demo())
