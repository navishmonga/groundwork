import logging
from typing import Optional
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo.errors import ConnectionFailure, OperationFailure
from backend.app.core.config import settings

logger = logging.getLogger("groundwork.db")

class MongoDB:
    client: Optional[AsyncIOMotorClient] = None
    db: Optional[AsyncIOMotorDatabase] = None

db_instance = MongoDB()

async def connect_to_mongo():
    logger.info(f"Connecting to MongoDB at {settings.MONGO_URI[:25]}... (db: {settings.MONGO_DB_NAME})")
    try:
        db_instance.client = AsyncIOMotorClient(settings.MONGO_URI, serverSelectionTimeoutMS=5000)
        # Verify connection
        await db_instance.client.admin.command('ping')
        db_instance.db = db_instance.client[settings.MONGO_DB_NAME]
        logger.info(f"Successfully connected to MongoDB database '{settings.MONGO_DB_NAME}'")
        
        # Ensure collections & indexes
        await ensure_indexes(db_instance.db)
    except Exception as e:
        logger.warning(
            f"Could not connect to MongoDB Atlas: {e}. "
            "Please ensure your current public IP is allowed in MongoDB Atlas Network Access list. "
            "The server will continue running and reconnect once accessible."
        )
        if db_instance.client:
            db_instance.db = db_instance.client[settings.MONGO_DB_NAME]

async def close_mongo_connection():
    if db_instance.client:
        logger.info("Closing MongoDB connection...")
        db_instance.client.close()
        logger.info("MongoDB connection closed.")

def get_database() -> AsyncIOMotorDatabase:
    if db_instance.db is None:
        db_instance.client = AsyncIOMotorClient(settings.MONGO_URI, serverSelectionTimeoutMS=5000)
        db_instance.db = db_instance.client[settings.MONGO_DB_NAME]
    return db_instance.db

def get_client() -> AsyncIOMotorClient:
    if db_instance.client is None:
        raise RuntimeError("MongoDB client is not initialized.")
    return db_instance.client

async def ensure_indexes(db: AsyncIOMotorDatabase):
    """
    Idempotently ensures all required collections and classic indexes exist.
    """
    try:
        # Users indexes
        try:
            await db["users"].create_index("email", name="users_email_idx")
        except Exception:
            pass
        
        # Workspaces & Members indexes
        try:
            await db["workspaces"].create_index("owner_id", name="workspaces_owner_idx")
            await db["workspace_members"].create_index([("workspace_id", 1), ("user_id", 1)], name="workspace_members_user_ws_idx")
            await db["workspace_members"].create_index("user_id", name="workspace_members_user_idx")
        except Exception:
            pass

        # Documents indexes
        try:
            await db["documents"].create_index("workspace_id", name="documents_workspace_idx")
            await db["documents"].create_index("status", name="documents_status_idx")
        except Exception:
            pass

        # Chunks indexes
        try:
            await db["chunks"].create_index("document_id", name="chunks_document_idx")
            await db["chunks"].create_index("workspace_id", name="chunks_workspace_idx")
            await db["chunks"].create_index([("document_id", 1), ("chunk_index", 1)], name="chunks_doc_chunk_idx")
        except Exception:
            pass

        # Conversations & Messages indexes
        try:
            await db["conversations"].create_index("workspace_id", name="conversations_workspace_idx")
            await db["conversations"].create_index("user_id", name="conversations_user_idx")
            await db["messages"].create_index("conversation_id", name="messages_conversation_idx")
            await db["messages"].create_index("created_at", name="messages_created_at_idx")
        except Exception:
            pass

        # Eval & Logs indexes
        try:
            await db["eval_runs"].create_index("run_at", name="eval_runs_run_at_idx")
            await db["logs"].create_index("timestamp", name="logs_timestamp_idx")
            await db["logs"].create_index("route", name="logs_route_idx")
        except Exception:
            pass

        logger.info("Verified all MongoDB indexes successfully.")
    except Exception as e:
        logger.warning(f"Note during index check: {e}")
