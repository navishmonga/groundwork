import secrets
from datetime import datetime, timezone, timedelta
from urllib.parse import urlencode
from typing import Optional
from bson import ObjectId
import httpx
from fastapi import APIRouter, HTTPException, status, Depends, Query, Request
from fastapi.responses import RedirectResponse
from backend.app.core.config import settings
from backend.app.core.security import hash_password, verify_password, create_access_token, create_refresh_token, decode_token
from backend.app.core.logging_service import log_event
from backend.app.core.limiter import limiter
from backend.app.db.client import get_database
from backend.app.models.schemas import (
    UserCreate, UserLogin, TokenResponse, TokenRefresh, UserResponse, OAuthExchangeRequest
)
from backend.app.api.deps import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
async def signup(request: Request, user_in: UserCreate):

    db = get_database()
    email_clean = user_in.email.lower().strip()

    # Check if user already exists
    existing = await db["users"].find_one({"email": email_clean})
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email is already registered.")

    # Create user
    now = datetime.now(timezone.utc)
    user_doc = {
        "email": email_clean,
        "name": user_in.name.strip(),
        "password_hash": hash_password(user_in.password),
        "created_at": now
    }
    user_res = await db["users"].insert_one(user_doc)
    user_id = str(user_res.inserted_id)

    # Auto-create personal workspace as specified in §1
    workspace_name = f"{user_in.name.strip()}'s Workspace"
    ws_doc = {
        "name": workspace_name,
        "owner_id": user_id,
        "created_at": now
    }
    ws_res = await db["workspaces"].insert_one(ws_doc)
    ws_id = str(ws_res.inserted_id)

    # Add user as owner in workspace_members
    member_doc = {
        "workspace_id": ws_id,
        "user_id": user_id,
        "role": "owner",
        "joined_at": now
    }
    await db["workspace_members"].insert_one(member_doc)

    access_token = create_access_token(user_id, {"email": email_clean, "workspace_id": ws_id})
    refresh_token = create_refresh_token(user_id)

    await log_event(
        level="INFO",
        route="/auth/signup",
        workspace_id=ws_id,
        message=f"New user registered: {email_clean}"
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user={
            "id": user_id,
            "email": email_clean,
            "name": user_in.name.strip(),
            "workspace_id": ws_id
        }
    )

@router.post("/login", response_model=TokenResponse)
@limiter.limit("15/minute")
async def login(request: Request, credentials: UserLogin):
    db = get_database()
    email_clean = credentials.email.lower().strip()

    user = await db["users"].find_one({"email": email_clean})
    if not user or not verify_password(credentials.password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password."
        )

    user_id = str(user["_id"])
    
    # Get user's primary workspace
    member = await db["workspace_members"].find_one({"user_id": user_id})
    ws_id = member.get("workspace_id") if member else None

    access_token = create_access_token(user_id, {"email": email_clean, "workspace_id": ws_id})
    refresh_token = create_refresh_token(user_id)

    await log_event(
        level="INFO",
        route="/auth/login",
        workspace_id=ws_id,
        message=f"User logged in: {email_clean}"
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user={
            "id": user_id,
            "email": email_clean,
            "name": user.get("name", ""),
            "workspace_id": ws_id
        }
    )

@router.post("/refresh", response_model=TokenResponse)
@limiter.limit("30/minute")
async def refresh_token_endpoint(request: Request, token_in: TokenRefresh):
    payload = decode_token(token_in.refresh_token)

    if payload.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type.")

    user_id = payload.get("sub")
    db = get_database()
    try:
        user = await db["users"].find_one({"_id": ObjectId(user_id)})
    except Exception:
        user = await db["users"].find_one({"_id": user_id})

    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found.")

    member = await db["workspace_members"].find_one({"user_id": str(user["_id"])})
    ws_id = member.get("workspace_id") if member else None

    new_access = create_access_token(str(user["_id"]), {"email": user["email"], "workspace_id": ws_id})
    new_refresh = create_refresh_token(str(user["_id"]))

    return TokenResponse(
        access_token=new_access,
        refresh_token=new_refresh,
        user={
            "id": str(user["_id"]),
            "email": user["email"],
            "name": user.get("name", ""),
            "workspace_id": ws_id
        }
    )

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user["id"],
        email=current_user["email"],
        name=current_user.get("name", ""),
        created_at=current_user.get("created_at", datetime.now(timezone.utc))
    )

# --- Google OAuth 2.0 Endpoints ---

@router.get("/google/url")
async def get_google_auth_url():
    """Returns the Google OAuth 2.0 authorization URL for frontend redirection."""
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="GOOGLE_CLIENT_ID is not configured in backend settings."
        )

    params = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": settings.GOOGLE_CALLBACK_URL,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
        "prompt": "select_account"
    }
    auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"
    return {"url": auth_url}

@router.get("/google/login")
async def google_login_redirect():
    """Directly redirects browser to Google OAuth 2.0 consent screen."""
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="GOOGLE_CLIENT_ID is not configured."
        )

    params = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": settings.GOOGLE_CALLBACK_URL,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
        "prompt": "select_account"
    }
    auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"
    return RedirectResponse(url=auth_url)

@router.get("/google/callback")
async def google_callback(code: Optional[str] = None, error: Optional[str] = None):
    """
    Handles Google OAuth redirect with authorization code.
    Exchanges code for tokens, retrieves user profile, creates/updates user in MongoDB,
    generates Groundwork JWT, and redirects to frontend.
    """
    frontend_base = settings.FRONTEND_URL.rstrip("/")
    if error:
        return RedirectResponse(url=f"{frontend_base}/?auth_error={error}")

    if not code:
        return RedirectResponse(url=f"{frontend_base}/?auth_error=missing_code")

    if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
        return RedirectResponse(url=f"{frontend_base}/?auth_error=google_credentials_not_configured")

    # 1. Exchange authorization code for Google access token
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            token_resp = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": code,
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "redirect_uri": settings.GOOGLE_CALLBACK_URL,
                    "grant_type": "authorization_code"
                }
            )

            if token_resp.status_code != 200:
                err_detail = token_resp.text
                return RedirectResponse(url=f"{frontend_base}/?auth_error=token_exchange_failed&detail={err_detail[:120]}")

            token_data = token_resp.json()
            google_access_token = token_data.get("access_token")

            # 2. Fetch Google user profile
            userinfo_resp = await client.get(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {google_access_token}"}
            )

            if userinfo_resp.status_code != 200:
                return RedirectResponse(url=f"{frontend_base}/?auth_error=failed_to_fetch_userinfo")

            google_user = userinfo_resp.json()

    except Exception as e:
        return RedirectResponse(url=f"{frontend_base}/?auth_error=oauth_network_exception")

    email = google_user.get("email", "").lower().strip()
    name = google_user.get("name") or email.split("@")[0]
    google_id = google_user.get("sub")
    picture = google_user.get("picture")

    if not email:
        return RedirectResponse(url=f"{frontend_base}/?auth_error=email_not_provided_by_google")

    db = get_database()
    now = datetime.now(timezone.utc)

    # 3. Find or create user in MongoDB
    user = await db["users"].find_one({"email": email})
    if user:
        user_id = str(user["_id"])
        await db["users"].update_one(
            {"_id": user["_id"]},
            {"$set": {
                "google_id": google_id,
                "avatar_url": picture,
                "name": name if not user.get("name") else user["name"],
                "last_login": now
            }}
        )
        # Fetch user's primary workspace
        member = await db["workspace_members"].find_one({"user_id": user_id})
        ws_id = member.get("workspace_id") if member else None
        if not ws_id:
            # Create a workspace if missing
            ws_res = await db["workspaces"].insert_one({
                "name": f"{name}'s Workspace",
                "owner_id": user_id,
                "created_at": now
            })
            ws_id = str(ws_res.inserted_id)
            await db["workspace_members"].insert_one({
                "workspace_id": ws_id,
                "user_id": user_id,
                "role": "owner",
                "joined_at": now
            })
    else:
        # Create new user
        new_user = {
            "email": email,
            "name": name,
            "google_id": google_id,
            "avatar_url": picture,
            "auth_provider": "google",
            "created_at": now,
            "last_login": now
        }
        user_res = await db["users"].insert_one(new_user)
        user_id = str(user_res.inserted_id)

        # Create personal workspace
        ws_res = await db["workspaces"].insert_one({
            "name": f"{name}'s Workspace",
            "owner_id": user_id,
            "created_at": now
        })
        ws_id = str(ws_res.inserted_id)

        await db["workspace_members"].insert_one({
            "workspace_id": ws_id,
            "user_id": user_id,
            "role": "owner",
            "joined_at": now
        })

    # 4. Generate Groundwork JWT access & refresh tokens
    access_token = create_access_token(user_id, {"email": email, "workspace_id": ws_id})
    refresh_token = create_refresh_token(user_id)

    # SEC-02: Issue single-use exchange code instead of passing raw tokens in URL
    exchange_code = secrets.token_urlsafe(32)
    user_display_name = name if not (user and user.get("name")) else user["name"]
    await db["oauth_exchange_codes"].insert_one({
        "code": exchange_code,
        "access_token": access_token,
        "refresh_token": refresh_token,
        "user": {
            "id": user_id,
            "email": email,
            "name": user_display_name,
            "workspace_id": ws_id
        },
        "created_at": now,
        "expires_at": now + timedelta(seconds=120)
    })

    await log_event(
        level="INFO",
        route="/auth/google/callback",
        workspace_id=ws_id,
        message=f"Google OAuth sign-in successful: {email}"
    )

    # 5. Redirect to frontend with one-time exchange code
    return RedirectResponse(
        url=f"{frontend_base}/?auth_code={exchange_code}"
    )

@router.post("/oauth/exchange", response_model=TokenResponse)
@limiter.limit("30/minute")
async def exchange_oauth_code(request: Request, body: OAuthExchangeRequest):
    """
    Exchanges a short-lived, single-use OAuth authorization code for access and refresh tokens.
    Prevents token leakage in browser history and HTTP referrers.
    """
    db = get_database()
    record = await db["oauth_exchange_codes"].find_one_and_delete({"code": body.code.strip()})
    if not record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired authorization code."
        )

    expires_at = record.get("expires_at")
    if expires_at and expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Authorization code has expired."
        )

    return TokenResponse(
        access_token=record["access_token"],
        refresh_token=record["refresh_token"],
        user=record["user"]
    )


