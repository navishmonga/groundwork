from datetime import datetime
from typing import Optional, List, Any, Dict
from pydantic import BaseModel, EmailStr, Field

# --- User & Auth ---
class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    name: str = Field(min_length=1, max_length=100)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]

class TokenRefresh(BaseModel):
    refresh_token: str

class OAuthExchangeRequest(BaseModel):
    code: str

class UserResponse(BaseModel):
    id: str
    email: EmailStr
    name: str
    created_at: datetime

# --- Workspaces ---
class WorkspaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)

class WorkspaceMemberAdd(BaseModel):
    email: EmailStr
    role: str = Field(default="member", pattern="^(owner|member)$")

class WorkspaceMemberResponse(BaseModel):
    id: str
    workspace_id: str
    user_id: str
    email: Optional[str] = None
    name: Optional[str] = None
    role: str
    joined_at: datetime

class WorkspaceResponse(BaseModel):
    id: str
    name: str
    owner_id: str
    role: str = "owner"
    created_at: datetime
    member_count: Optional[int] = 1

# --- Documents ---
class DocumentResponse(BaseModel):
    id: str
    workspace_id: str
    uploaded_by: Optional[str] = None
    filename: str

    file_type: str
    status: str  # "uploaded" | "processing" | "ready" | "failed"
    size_bytes: int
    page_count: Optional[int] = None
    chunk_count: Optional[int] = 0
    error_message: Optional[str] = None
    chunk_size: int
    chunk_overlap: int
    created_at: datetime
    updated_at: datetime

# --- Citations & Messages ---
class CitationItem(BaseModel):
    document_id: str
    filename: str
    chunk_id: str
    page_number: Optional[int] = None
    section: Optional[str] = None
    excerpt: str

class MessageCreate(BaseModel):
    content: str = Field(min_length=1)
    document_id: Optional[str] = None  # Optional filter by document

class MessageResponse(BaseModel):
    id: str
    conversation_id: str
    role: str  # "user" | "assistant"
    content: str
    citations: List[CitationItem] = []
    token_usage: Optional[Dict[str, int]] = None
    latency_ms: Optional[float] = None
    created_at: datetime

# --- Conversations ---
class ConversationCreate(BaseModel):
    title: Optional[str] = "New Conversation"

class ConversationResponse(BaseModel):
    id: str
    workspace_id: str
    user_id: str
    title: str
    created_at: datetime
    updated_at: datetime
    last_message: Optional[str] = None

# --- Eval ---
class EvalCaseSchema(BaseModel):
    id: Optional[str] = None
    question: str
    expected_answer: str
    expected_document_id: Optional[str] = None
    category: Optional[str] = "general"

class EvalResultItem(BaseModel):
    case_id: str
    question: str
    expected_answer: str
    generated_answer: str
    retrieved_chunk_ids: List[str]
    retrieval_hit: bool
    answer_relevance_score: float  # 1.0 - 5.0
    citation_correct: bool
    insufficient_info_detected: bool

class EvalSummary(BaseModel):
    total_cases: int
    retrieval_hit_rate: float
    avg_answer_relevance: float
    citation_accuracy: float
    insufficient_info_accuracy: float

class EvalRunResponse(BaseModel):
    id: str
    run_at: datetime
    results: List[EvalResultItem]
    summary: EvalSummary

# --- Observability Logs ---
class LogEntry(BaseModel):
    id: str
    timestamp: datetime
    level: str
    route: str
    workspace_id: Optional[str] = None
    message: str
    latency_ms: Optional[float] = None
    token_usage: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
