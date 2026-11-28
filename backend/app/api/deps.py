from typing import Optional, Dict, Any
from bson import ObjectId
from fastapi import Depends, HTTPException, status, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from backend.app.core.security import decode_token
from backend.app.db.client import get_database

security_bearer = HTTPBearer(auto_error=False)

async def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer)) -> Dict[str, Any]:
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please provide a valid Bearer token.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    payload = decode_token(credentials.credentials)
    if payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type: access token required."
        )
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload.")


    db = get_database()
    try:
        user = await db["users"].find_one({"_id": ObjectId(user_id)})
    except Exception:
        user = await db["users"].find_one({"_id": user_id})

    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found.")

    user["id"] = str(user["_id"])
    return user

async def get_user_workspace(
    user: Dict[str, Any] = Depends(get_current_user),
    workspace_id_header: Optional[str] = Header(None, alias="X-Workspace-Id")
) -> Dict[str, Any]:
    """
    Returns the active workspace for the user. If X-Workspace-Id header is provided,
    validates membership. Otherwise returns the user's primary/first workspace.
    """
    db = get_database()
    user_id = user["id"]

    if workspace_id_header:
        # Check membership
        member = await db["workspace_members"].find_one({
            "workspace_id": workspace_id_header,
            "user_id": user_id
        })
        if not member:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not belong to this workspace.")
        
        try:
            ws = await db["workspaces"].find_one({"_id": ObjectId(workspace_id_header)})
        except Exception:
            ws = await db["workspaces"].find_one({"_id": workspace_id_header})
        
        if ws:
            ws["id"] = str(ws["_id"])
            ws["role"] = member.get("role", "member")
            return ws

    # Default to user's first workspace
    member = await db["workspace_members"].find_one({"user_id": user_id})
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No workspace found for this user.")

    ws_id = member["workspace_id"]
    try:
        ws = await db["workspaces"].find_one({"_id": ObjectId(ws_id)})
    except Exception:
        ws = await db["workspaces"].find_one({"_id": ws_id})

    if not ws:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace record not found.")

    ws["id"] = str(ws["_id"])
    ws["role"] = member.get("role", "member")
    return ws

async def get_optional_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer)) -> Optional[Dict[str, Any]]:
    if not credentials:
        return None
    try:
        payload = decode_token(credentials.credentials)
        if payload.get("type") != "access":
            return None
        user_id = payload.get("sub")
        if not user_id:
            return None
        db = get_database()
        try:
            user = await db["users"].find_one({"_id": ObjectId(user_id)})
        except Exception:
            user = await db["users"].find_one({"_id": user_id})
        if user:
            user["id"] = str(user["_id"])
            return user
    except Exception:
        pass
    return None

async def get_user_workspace_or_demo(
    user: Optional[Dict[str, Any]] = Depends(get_optional_user),
    workspace_id_header: Optional[str] = Header(None, alias="X-Workspace-Id")
) -> Dict[str, Any]:
    """
    Returns user workspace if authenticated, or falls back to demo workspace
    for anonymous read-only browsing/preview.
    """
    db = get_database()
    if user:
        user_id = user["id"]
        if workspace_id_header:
            member = await db["workspace_members"].find_one({
                "workspace_id": workspace_id_header,
                "user_id": user_id
            })
            if member:
                try:
                    ws = await db["workspaces"].find_one({"_id": ObjectId(workspace_id_header)})
                except Exception:
                    ws = await db["workspaces"].find_one({"_id": workspace_id_header})
                if ws:
                    ws["id"] = str(ws["_id"])
                    ws["role"] = member.get("role", "member")
                    return ws

        member = await db["workspace_members"].find_one({"user_id": user_id})
        if member:
            ws_id = member["workspace_id"]
            try:
                ws = await db["workspaces"].find_one({"_id": ObjectId(ws_id)})
            except Exception:
                ws = await db["workspaces"].find_one({"_id": ws_id})
            if ws:
                ws["id"] = str(ws["_id"])
                ws["role"] = member.get("role", "member")
                return ws

    # Anonymous or guest fallback: return only the demo workspace for preview (never a user's private workspace)
    ws = await db["workspaces"].find_one({"slug": "demo-workspace"})
    if ws:
        ws["id"] = str(ws["_id"])
        ws["role"] = "viewer"
        return ws

    return {"id": "demo-workspace", "name": "Demo Workspace", "role": "viewer"}


