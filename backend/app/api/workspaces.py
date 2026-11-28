from datetime import datetime, timezone
from typing import List
from bson import ObjectId
from fastapi import APIRouter, HTTPException, status, Depends
from backend.app.api.deps import get_current_user, get_user_workspace
from backend.app.db.client import get_database
from backend.app.models.schemas import (
    WorkspaceCreate,
    WorkspaceResponse,
    WorkspaceMemberAdd,
    WorkspaceMemberResponse
)

router = APIRouter(prefix="/workspaces", tags=["Workspaces"])

@router.get("/me", response_model=WorkspaceResponse)
async def get_my_workspace(workspace: dict = Depends(get_user_workspace)):
    db = get_database()
    member_count = await db["workspace_members"].count_documents({"workspace_id": workspace["id"]})
    return WorkspaceResponse(
        id=workspace["id"],
        name=workspace["name"],
        owner_id=str(workspace["owner_id"]),
        role=workspace.get("role", "owner"),
        created_at=workspace.get("created_at", datetime.now(timezone.utc)),
        member_count=member_count
    )

@router.get("", response_model=List[WorkspaceResponse])
async def list_workspaces(user: dict = Depends(get_current_user)):
    db = get_database()
    user_id = user["id"]

    memberships = await db["workspace_members"].find({"user_id": user_id}).to_list(length=100)
    ws_ids = [m["workspace_id"] for m in memberships]

    obj_ids = []
    for wid in ws_ids:
        try:
            obj_ids.append(ObjectId(wid))
        except Exception:
            pass

    workspaces = await db["workspaces"].find({"_id": {"$in": obj_ids}}).to_list(length=100)
    role_map = {m["workspace_id"]: m.get("role", "member") for m in memberships}

    results = []
    for ws in workspaces:
        wid = str(ws["_id"])
        member_count = await db["workspace_members"].count_documents({"workspace_id": wid})
        results.append(WorkspaceResponse(
            id=wid,
            name=ws["name"],
            owner_id=str(ws["owner_id"]),
            role=role_map.get(wid, "member"),
            created_at=ws.get("created_at", datetime.now(timezone.utc)),
            member_count=member_count
        ))
    return results

@router.post("", response_model=WorkspaceResponse, status_code=status.HTTP_201_CREATED)
async def create_workspace(ws_in: WorkspaceCreate, user: dict = Depends(get_current_user)):
    db = get_database()
    now = datetime.now(timezone.utc)
    user_id = user["id"]

    doc = {
        "name": ws_in.name.strip(),
        "owner_id": user_id,
        "created_at": now
    }
    res = await db["workspaces"].insert_one(doc)
    ws_id = str(res.inserted_id)

    member_doc = {
        "workspace_id": ws_id,
        "user_id": user_id,
        "role": "owner",
        "joined_at": now
    }
    await db["workspace_members"].insert_one(member_doc)

    return WorkspaceResponse(
        id=ws_id,
        name=ws_in.name.strip(),
        owner_id=user_id,
        role="owner",
        created_at=now,
        member_count=1
    )

@router.get("/{id}/members", response_model=List[WorkspaceMemberResponse])
async def list_workspace_members(id: str, user: dict = Depends(get_current_user)):
    db = get_database()
    # Check if requesting user belongs to workspace
    user_membership = await db["workspace_members"].find_one({"workspace_id": id, "user_id": user["id"]})
    if not user_membership:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this workspace.")

    members = await db["workspace_members"].find({"workspace_id": id}).to_list(length=100)
    results = []
    for m in members:
        uid = m["user_id"]
        try:
            u = await db["users"].find_one({"_id": ObjectId(uid)})
        except Exception:
            u = await db["users"].find_one({"_id": uid})

        results.append(WorkspaceMemberResponse(
            id=str(m["_id"]),
            workspace_id=id,
            user_id=uid,
            email=u.get("email") if u else None,
            name=u.get("name") if u else None,
            role=m.get("role", "member"),
            joined_at=m.get("joined_at", datetime.now(timezone.utc))
        ))
    return results

@router.post("/{id}/members", response_model=WorkspaceMemberResponse, status_code=status.HTTP_201_CREATED)
async def add_workspace_member(id: str, member_in: WorkspaceMemberAdd, user: dict = Depends(get_current_user)):
    db = get_database()
    # Verify requesting user is owner
    caller = await db["workspace_members"].find_one({"workspace_id": id, "user_id": user["id"]})
    if not caller or caller.get("role") != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only workspace owners can add members.")

    target_email = member_in.email.lower().strip()
    target_user = await db["users"].find_one({"email": target_email})
    if not target_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"No user found with email '{target_email}'.")

    target_user_id = str(target_user["_id"])
    existing = await db["workspace_members"].find_one({"workspace_id": id, "user_id": target_user_id})
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="User is already a member of this workspace.")

    now = datetime.now(timezone.utc)
    new_mem = {
        "workspace_id": id,
        "user_id": target_user_id,
        "role": member_in.role,
        "joined_at": now
    }
    insert_res = await db["workspace_members"].insert_one(new_mem)

    return WorkspaceMemberResponse(
        id=str(insert_res.inserted_id),
        workspace_id=id,
        user_id=target_user_id,
        email=target_email,
        name=target_user.get("name"),
        role=member_in.role,
        joined_at=now
    )
