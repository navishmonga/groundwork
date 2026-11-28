import asyncio
import os
import shutil
import sys
from pathlib import Path
from datetime import datetime, timezone

root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from backend.app.core.config import settings
from backend.app.core.security import hash_password
from backend.app.db.client import connect_to_mongo, close_mongo_connection, get_database
from backend.app.api.documents import process_document_pipeline

COMMON_PDFS = [
    "Employee_Handbook_and_Leave_Policy.pdf",
    "Company_Travel_and_Expense_Guidelines.pdf",
    "Remote_Work_and_Equipment_Guide.pdf"
]

async def seed_common_pdfs():
    await connect_to_mongo()
    db = get_database()

    print("Checking or creating default demo user and workspace...")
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
            "slug": "demo-workspace",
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
        if member:
            ws_id = member["workspace_id"]
        else:
            ws = await db["workspaces"].find_one({"owner_id": user_id})
            ws_id = str(ws["_id"])

    print(f"Target Demo Workspace: ID {ws_id}")

    # Remove all old documents and chunks from this workspace to ensure ONLY the 3 common PDFs are present
    print("Purging existing documents and chunks in demo workspace...")
    existing_docs = await db["documents"].find({"workspace_id": ws_id}).to_list(100)
    for ed in existing_docs:
        ed_id = str(ed["_id"])
        del_chunks = await db["chunks"].delete_many({"document_id": ed_id})
        print(f"  Removed chunks for '{ed.get('filename')}': {del_chunks.deleted_count}")
    
    del_docs = await db["documents"].delete_many({"workspace_id": ws_id})
    print(f"Deleted {del_docs.deleted_count} old documents from workspace {ws_id}.")

    samples_dir = Path("backend/data/samples")
    upload_workspace_dir = settings.UPLOAD_DIR / ws_id
    upload_workspace_dir.mkdir(parents=True, exist_ok=True)

    for pdf_name in COMMON_PDFS:
        source_path = samples_dir / pdf_name
        if not source_path.exists():
            print(f"Error: {source_path} does not exist!")
            continue

        target_path = upload_workspace_dir / pdf_name
        shutil.copyfile(source_path, target_path)

        file_size = target_path.stat().st_size
        doc_data = {
            "workspace_id": ws_id,
            "uploaded_by": user_id,
            "filename": pdf_name,
            "file_type": "pdf",
            "status": "uploaded",
            "size_bytes": file_size,
            "page_count": None,
            "error_message": None,
            "chunk_size": settings.DEFAULT_CHUNK_SIZE,
            "chunk_overlap": settings.DEFAULT_CHUNK_OVERLAP,
            "storage_path": str(target_path),
            "created_at": now,
            "updated_at": now
        }
        res = await db["documents"].insert_one(doc_data)
        doc_id = str(res.inserted_id)
        print(f"\nRegistered '{pdf_name}' (ID: {doc_id})")

        print(f"Running RAG pipeline for '{pdf_name}'...")
        await process_document_pipeline(
            document_id=doc_id,
            file_path=target_path,
            file_type="pdf",
            chunk_size=settings.DEFAULT_CHUNK_SIZE,
            chunk_overlap=settings.DEFAULT_CHUNK_OVERLAP
        )

        doc = await db["documents"].find_one({"_id": res.inserted_id})
        chunks_count = await db["chunks"].count_documents({"document_id": doc_id})
        print(f"-> Status: {doc.get('status')} | Pages: {doc.get('page_count')} | Chunks: {chunks_count}")

    total_docs = await db["documents"].count_documents({"workspace_id": ws_id})
    total_chunks = await db["chunks"].count_documents({"workspace_id": ws_id})
    print(f"\nVerification:")
    print(f"Total documents in workspace: {total_docs} (Expected: 3)")
    print(f"Total chunks in workspace: {total_chunks}")

    await close_mongo_connection()

if __name__ == "__main__":
    asyncio.run(seed_common_pdfs())
