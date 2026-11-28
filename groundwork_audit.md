# Groundwork AI — Application Audit Report

> **Scope:** Full-stack audit of the Groundwork RAG Demo/MVP application (FastAPI backend + React/Vite frontend).
> **Date:** 2026-09-27
> **Auditor:** Antigravity AI Agent
> **Context:** This is a Demo/MVP. Simulation-only features (fake token counting, staged loading phases, eval harness scores) are noted but not flagged unless they silently mislead users about real system state.

---

## Priority Legend

| Priority | Label | Meaning |
|---|---|---|
| **P0** | 🔴 Critical | Security vulnerability or data-loss risk — fix before any production use |
| **P1** | 🟠 High | Broken feature or severe UX regression affecting core functionality |
| **P2** | 🟡 Medium | Notable bug or design flaw with a reasonable workaround |
| **P3** | 🟢 Low | Polish, minor inconsistency, or code quality improvement |

---

## 🔴 P0 — Critical (Security / Data Safety)

### SEC-01 — Hardcoded Credentials Exposed in Version Control
**Files:** [`backend/.env`](file:///c:/Projects/groundwork/backend/.env), [`backend/app/core/config.py`](file:///c:/Projects/groundwork/backend/app/core/config.py)

**Issue:**
Real secrets are committed directly to the repo and also baked in as fallback defaults in `config.py`:
- MongoDB Atlas URI with username + password (line 29 of `config.py`, line 3 of `.env`)
- Gemini API Key (line 7 of `.env`)
- Google OAuth `CLIENT_ID` + `CLIENT_SECRET` (lines 21–22 of `.env`)
- JWT signing secret (`groundwork-super-secret-production-signing-key-982347120938` in `config.py` line 35)

**Risk:** Any user with repo access can impersonate any user, drain LLM quota, access the production database, and perform Google OAuth login on behalf of the app.

**Fix:** Remove all secrets from code defaults and `.env` committed files. Rotate all exposed credentials immediately. Use `.env.example` with placeholder values only. Add `.env` to `.gitignore` (it already is listed but the file is still present and committed).

---

### SEC-02 — JWT Tokens Passed in OAuth Redirect URL as Plain Query Parameters
**File:** [`backend/app/api/auth.py`](file:///c:/Projects/groundwork/backend/app/api/auth.py) (line 336)

**Issue:**
```python
return RedirectResponse(
    url=f"{frontend_base}/?token={access_token}&refresh={refresh_token}&auth_success=true"
)
```
Both the access token AND refresh token are exposed in the URL. These end up in:
- Browser history
- Server access logs
- Referer headers on any subsequent navigation
- Any analytics or error-tracking tools

**Fix:** Use a short-lived one-time-use `state` code stored in a backend session/Redis and exchange it on the frontend for the JWT. Alternatively, store only the access token in a `httpOnly` cookie and omit the refresh token from the URL.

---

### SEC-03 — No Rate Limiting on Auth Endpoints
**File:** [`backend/app/api/auth.py`](file:///c:/Projects/groundwork/backend/app/api/auth.py)

**Issue:** `/auth/login`, `/auth/signup`, `/auth/refresh` have no rate limiting. This allows brute-force password attacks and credential stuffing without any throttling or lockout.

**Fix:** Add `slowapi` or FastAPI middleware with per-IP rate limiting (e.g., 10 attempts/minute) on all auth routes.

---

### SEC-04 — Anonymous Users Can Read Any Workspace's Documents via `get_user_workspace_or_demo`
**File:** [`backend/app/api/deps.py`](file:///c:/Projects/groundwork/backend/app/api/deps.py) (lines 142–148)

**Issue:**
```python
# Anonymous or guest fallback: return first active demo workspace for preview
ws = await db["workspaces"].find_one({"slug": "demo-workspace"}) or await db["workspaces"].find_one()
```
If no `demo-workspace` slug exists, `find_one()` with no filter returns **any** workspace from the database — potentially a real user's private workspace. Any unauthenticated user hitting `GET /documents` will then see that workspace's documents.

**Fix:** Ensure the demo workspace fallback always returns the hardcoded `{id: "demo-workspace", ...}` stub (already present on line 148), or guarantee a real demo workspace document with slug `"demo-workspace"` exists. Remove the bare `find_one()` fallback entirely.

---

### SEC-05 — No Ownership Check When Deleting Conversations
**File:** [`backend/app/api/conversations.py`](file:///c:/Projects/groundwork/backend/app/api/conversations.py) (lines 77–86)

**Issue:**
```python
async def delete_conversation(id: str, user: dict = Depends(get_current_user)):
    ...
    await db["messages"].delete_many({"conversation_id": id})
    await db["conversations"].delete_one({"_id": obj_id, "user_id": user["id"]})
```
`messages` are deleted **before** verifying that the conversation belongs to the user. If the `conversation_id` matches but `user_id` does not, messages are deleted but the conversation is not — leaving orphaned messages. Worse, `delete_many` on messages does not filter by `user_id`, so a bad actor who knows a conversation ID can delete its messages without owning it.

**Fix:** First check conversation ownership, then delete messages, then delete the conversation — all filtered by `user_id` or verified ownership.

---

## 🟠 P1 — High (Broken Features / Severe Bugs)

### BUG-01 — File Size Check Happens AFTER the File is Fully Written to Disk
**File:** [`backend/app/api/documents.py`](file:///c:/Projects/groundwork/backend/app/api/documents.py) (lines 145–158)

**Issue:**
```python
with open(saved_path, "wb") as buffer:
    shutil.copyfileobj(file.file, buffer)  # entire file written first

file_size = saved_path.stat().st_size
if file_size > max_size_bytes:
    saved_path.unlink(missing_ok=True)
    raise HTTPException(...)
```
The entire file — regardless of size — is saved to disk before the size check runs. A user could upload a 5 GB file, consume all disk space, and only then get rejected.

**Fix:** Read the file in chunks during upload and abort (without writing) once the limit is exceeded. Or enforce size limits via `Content-Length` header validation before saving.

---

### BUG-02 — Document Processing Pipeline Leaks File on Embedding Failure
**File:** [`backend/app/api/documents.py`](file:///c:/Projects/groundwork/backend/app/api/documents.py) (lines 23–119)

**Issue:** If the embedding step or any step after file-save fails (e.g., Gemini quota exceeded), the document record is marked `failed` in MongoDB but the uploaded file on disk is **never deleted**. Over time this causes unbounded disk growth.

**Fix:** In the `except` block of `process_document_pipeline`, also delete the file from disk (`saved_path.unlink(missing_ok=True)`) or implement a cleanup job.

---

### BUG-03 — Token Count Estimation is a Dummy Approximation, Not Labeled as Such
**File:** [`backend/app/rag/generator.py`](file:///c:/Projects/groundwork/backend/app/rag/generator.py) (lines 141–151)

**Issue:**
```python
prompt_tokens = len(user_prompt) // 4
completion_tokens = len(full_answer) // 4
```
Token usage reported in `done` SSE events and stored in the DB is a rough `chars/4` estimate, not actual token counts from the LLM. The frontend displays this as real data in the chat UI under "prompt / completion tokens."

**Note (Demo context):** This may be intentional for the MVP. However, it misleads users about actual API cost and performance.

**Fix (if intended to be real):** Fetch actual token counts from the Gemini/OpenAI response metadata. Most providers return `usage` in their streaming response. If intentionally simulated, add a `"(estimated)"` label in the UI.

---

### BUG-04 — Typewriter "Done" Condition Can Get Stuck Using Stale Closure
**File:** [`frontend/src/components/ChatView.tsx`](file:///c:/Projects/groundwork/frontend/src/components/ChatView.tsx) (lines 241–262)

**Issue:**
```typescript
const checkDone = setInterval(() => {
  if (displayedText.length >= targetTextRef.current.length) {
    // ...
  }
}, 50);
```
`displayedText` is captured inside the `onDone` callback closure at the moment the SSE stream ends. Because `displayedText` is React state and this is a stale closure, the comparison always uses the value from when `onDone` was first called — it never sees updates. The 800ms safety timeout is the only reliable exit path.

**Fix:** Replace `displayedText.length` with a ref (`displayedTextLengthRef.current`) that is updated alongside the state, so the interval always reads the latest value.

---

### BUG-05 — Conversations List Does Not Reflect Real Title After Auto-Rename
**File:** [`backend/app/api/conversations.py`](file:///c:/Projects/groundwork/backend/app/api/conversations.py) (line 144–146), [`frontend/src/components/ChatView.tsx`](file:///c:/Projects/groundwork/frontend/src/components/ChatView.tsx) (line 173)

**Issue:** When a new conversation is created and the user sends their first message, the backend auto-updates the title to the first 40 characters of the message. However, the frontend stores the newly created conversation with the title `"New Query"` (from `createConversation`) and never refreshes it to get the updated title until `loadConversations()` completes (after `onDone`). During the entire stream, the sidebar shows `"New Query"` instead of the actual title.

**Fix:** After the `onDone` callback, `loadConversations()` is already called, so the title updates eventually — but there's a visible flash. Return the updated title in the `done` SSE event or refetch the conversation immediately after sending.

---

### BUG-06 — `get_latest_eval_run` Falls Back to Any Workspace's Eval Run
**File:** [`backend/app/api/eval.py`](file:///c:/Projects/groundwork/backend/app/api/eval.py) (lines 41–42)

**Issue:**
```python
latest = await db["eval_runs"].find_one(
    {"workspace_id": workspace["id"]}, sort=[("run_at", -1)]
)
if not latest:
    # Fallback to any latest run
    latest = await db["eval_runs"].find_one({}, sort=[("run_at", -1)])
```
If no eval run exists for the user's workspace, they see another workspace's eval results. This is a data leak and produces misleading evaluation data.

**Fix:** Remove the cross-workspace fallback. Return 404 if no run exists for the user's workspace. The frontend already handles the 404 gracefully.

---

### BUG-07 — `BruteForceVectorStore` Loads All Chunks Into Memory (Scalability Cliff)
**File:** [`backend/app/providers/vector_store.py`](file:///c:/Projects/groundwork/backend/app/providers/vector_store.py) (line 122)

**Issue:**
```python
chunks = await cursor.to_list(length=1000)
```
When Atlas Vector Search is unavailable, the brute-force fallback fetches up to 1000 chunks from MongoDB into Python memory, including their full embedding vectors (768 floats × 4 bytes = ~3 KB each). At 1000 chunks this is ~3 MB per query, and the cap of 1000 is also a silent data-loss boundary (documents beyond the first 1000 chunks are never searched).

**Fix for MVP:** Increase the limit with a warning log when exceeded. For production: implement proper Atlas Vector Search index, or use server-side cosine similarity via MongoDB aggregation.

---

### BUG-08 — Admin Logs Endpoint Has No Authorization — Any Authenticated User Can See All Logs
**File:** [`backend/app/api/admin.py`](file:///c:/Projects/groundwork/backend/app/api/admin.py) (lines 10–40)

**Issue:** The `/admin/logs` endpoint requires authentication but has no admin/role check. Any signed-in user can call it and see system-wide logs (when `workspace_only=False`, which is the default). This exposes routing information, other users' workspace IDs, and query patterns.

**Fix:** Add a role/admin check (`workspace.get("role") == "owner"` at minimum), or enforce `workspace_only=True` by default so users only ever see their own workspace logs.

---

## 🟡 P2 — Medium (Notable Bugs / UX Issues)

### BUG-09 — No Rate Limiting or Debounce on Document Upload — Multiple Uploads Possible
**File:** [`frontend/src/components/DocumentManager.tsx`](file:///c:/Projects/groundwork/frontend/src/components/DocumentManager.tsx)

**Issue:** The `isUploading` flag only blocks the "Select File" button. The drag-and-drop zone remains active during an upload. A user can drop multiple files simultaneously or re-drop during upload, triggering parallel upload calls.

**Fix:** Also disable the drag-and-drop handler while `isUploading` is true.

---

### BUG-10 — `OAuth auth_error` is Displayed with `alert()` — Blocks Page Render
**File:** [`frontend/src/lib/AuthContext.tsx`](file:///c:/Projects/groundwork/frontend/src/lib/AuthContext.tsx) (line 36)

**Issue:**
```typescript
alert(`Google Sign-In Error: ${authError}`);
```
OAuth errors (e.g., user cancels Google login) trigger a browser `alert()` dialog, which blocks all JS execution until dismissed. This is poor UX and inconsistent with the rest of the error-handling pattern (inline error banners).

**Fix:** Replace `alert()` with an in-UI toast notification or error banner, consistent with `AuthModal`'s error state pattern.

---

### BUG-11 — `delete_conversation` Silently Succeeds Even if Conversation Doesn't Exist
**File:** [`backend/app/api/conversations.py`](file:///c:/Projects/groundwork/backend/app/api/conversations.py) (lines 77–86)

**Issue:** The endpoint does `delete_one({"_id": obj_id, "user_id": user["id"]})` without checking the result. If the conversation doesn't exist or doesn't belong to the user, the endpoint still returns 204. The frontend has no way to know the deletion failed.

**Fix:** Check `delete_result.deleted_count` and return 404 if it is 0.

---

### BUG-12 — `ChatView` Renders "Sample Prompts" Even When No Documents Are Uploaded
**File:** [`frontend/src/components/ChatView.tsx`](file:///c:/Projects/groundwork/frontend/src/components/ChatView.tsx) (lines 385–408)

**Issue:** The sample question prompts ("How many vacation and sick leave days...") are domain-specific to a pre-seeded HR policy document. If a user has no documents in their workspace, clicking these prompts produces a "no information found" response, which is confusing.

**Fix:** Only show sample prompts when `documents.length > 0`. When there are no documents, show a "Upload a document to get started" prompt pointing to the Documents tab.

---

### BUG-13 — `LogsView` Shows Logs From All Workspaces by Default (Privacy Leak)
**File:** [`frontend/src/lib/api.ts`](file:///c:/Projects/groundwork/frontend/src/lib/api.ts) (line 265), [`frontend/src/components/LogsView.tsx`](file:///c:/Projects/groundwork/frontend/src/components/LogsView.tsx) (line 31)

**Issue:**
```typescript
api.getSystemLogs(60, false, workspace?.id)  // workspace_only=false
```
The `workspace_only` flag defaults to `false`, meaning the logs table shows system-wide log events across all workspaces (subject to BUG-08 above). This leaks other users' workspace IDs and route activity.

**Fix:** Default `workspace_only` to `true` in the frontend call. This pairs with the backend fix in BUG-08.

---

### BUG-14 — `normalize_query` Lowercases the Query Before Embedding
**File:** [`backend/app/rag/retriever.py`](file:///c:/Projects/groundwork/backend/app/rag/retriever.py) (lines 10–15)

**Issue:**
```python
def normalize_query(query: str) -> str:
    clean = re.sub(r"\s+", " ", query).strip()
    return clean.lower()
```
The query is lowercased before being passed to the embedding model. Most modern embedding models (including Gemini's `gemini-embedding-001`) are case-sensitive — the lowercase embedding of `"What is CEO salary?"` is a different vector from `"What is CEO Salary?"`. This may subtly degrade retrieval quality for proper nouns, acronyms, and capitalised entities.

**Fix:** Do not lowercase before embedding. Apply normalization only for local keyword-matching fallbacks if needed.

---

### BUG-15 — `HeroOverviewBento` Stats Show `0` Before Documents Are Loaded
**File:** [`frontend/src/App.tsx`](file:///c:/Projects/groundwork/frontend/src/App.tsx) (lines 22–33, 40)

**Issue:** `documents` state initializes to `[]`, so `docCount` and `chunkCount` passed to `HeroOverviewBento` show `0` on initial render. There's no loading skeleton, so the page momentarily shows zeros even for users with many uploaded documents.

**Fix:** Add a loading state or skeleton placeholder to the stats cards while the document list is fetching.

---

### BUG-16 — No Confirmation or Safeguard Before Running Evaluation Suite
**File:** [`frontend/src/components/EvalReportView.tsx`](file:///c:/Projects/groundwork/frontend/src/components/EvalReportView.tsx) (lines 39–50)

**Issue:** "Run Quality Audit" immediately fires LLM calls for every eval case (potentially 10–20 LLM generations + 10–20 scoring LLM calls). No user warning about cost or time, and no way to cancel mid-run. In an MVP with a shared Gemini API key this can exhaust quota quickly.

**Fix:** Show an estimated cost/time warning dialog before running. Add a cancel mechanism (background task ID) if possible.

---

### BUG-17 — `uploaded_by` Field Missing From `list_documents` When User Not Authenticated (Demo Mode)
**File:** [`backend/app/api/documents.py`](file:///c:/Projects/groundwork/backend/app/api/documents.py) (line 241)

**Issue:** The `list_documents` endpoint uses `get_user_workspace_or_demo`, so unauthenticated users can list documents. But `DocumentResponse` requires `uploaded_by: str` and the document might be missing this if it was stored incorrectly, causing a Pydantic validation error and a 500 response.

**Fix:** Make `uploaded_by` optional in `DocumentResponse` (set `Optional[str] = None`) or ensure it always has a fallback value in the query.

---

## 🟢 P3 — Low (Polish / Code Quality / Minor Issues)

### P3-01 — Refresh Token Not Persisted to `localStorage` After Login/Signup
**File:** [`frontend/src/lib/AuthContext.tsx`](file:///c:/Projects/groundwork/frontend/src/lib/AuthContext.tsx) (lines 78–92)

**Issue:** After login or signup, only `access_token` is stored in `localStorage`. The `refresh_token` (returned by the backend) is discarded. The `/auth/refresh` endpoint exists but is never called by the frontend — tokens simply expire after 24 hours and the user must re-login.

**Fix:** Store the refresh token too and implement a token refresh interceptor (fetch wrapper that retries with a fresh token on 401 responses).

---

### P3-02 — `CORS_ORIGINS` Defaults to `"*"` in `config.py` (Overbroad CORS)
**File:** [`backend/app/core/config.py`](file:///c:/Projects/groundwork/backend/app/core/config.py) (line 47)

**Issue:** `CORS_ORIGINS: str = "*"` means if the `.env` is absent or the variable is unset, the API accepts requests from any origin with credentials. The `allow_credentials=True` + `allow_origins=["*"]` combination is actually rejected by most browsers as invalid, but it signals a misconfiguration.

**Fix:** Default to a restrictive list (`"http://localhost:5173"`) instead of `"*"`. Document that `CORS_ORIGINS` must be explicitly set in production.

---

### P3-03 — Footer Always Shows "All Systems Operational" (Hardcoded)
**File:** [`frontend/src/App.tsx`](file:///c:/Projects/groundwork/frontend/src/App.tsx) (lines 149–152)

**Issue:** The footer shows a green "All Systems Operational" badge regardless of the actual backend health (which is checked via `/health`). Users may see this during outages.

**Fix:** Wire the footer badge to the result of a periodic health check call, or at minimum show "Checking..." on first load.

---

### P3-04 — `list_conversations` Makes N+1 DB Queries (One Per Conversation for Last Message)
**File:** [`backend/app/api/conversations.py`](file:///c:/Projects/groundwork/backend/app/api/conversations.py) (lines 62–74)

**Issue:**
```python
for c in convs:
    last_msg = await db["messages"].find_one({"conversation_id": cid}, sort=[("created_at", -1)])
```
This executes one additional MongoDB query for every conversation in the list. For 100 conversations this is 101 DB round-trips.

**Fix:** Use a MongoDB aggregation pipeline with `$lookup` and `$slice` to batch-fetch last messages in a single query.

---

### P3-05 — `list_documents` Makes N+1 DB Queries (One Per Document for Chunk Count)
**File:** [`backend/app/api/documents.py`](file:///c:/Projects/groundwork/backend/app/api/documents.py) (lines 236–254)

**Issue:** Same N+1 pattern as above — `count_documents` is called for every document in the list.

**Fix:** Use `$lookup` + `$count` in a single aggregation pipeline, or cache `chunk_count` as a denormalized field on the document record (updated after each pipeline run).

---

### P3-06 — `file_type` Error Message in Upload Says "DOCX, TXT" but Allows "md"
**File:** [`backend/app/api/documents.py`](file:///c:/Projects/groundwork/backend/app/api/documents.py) (line 135)

**Issue:**
```python
detail=f"Unsupported file extension '.{ext}'. Supported formats: PDF, DOCX, TXT."
```
The allowed list includes `"md"` but the error message omits it, causing confusing user feedback.

**Fix:** Update the error message to match the actual allowed extensions: `"PDF, DOCX, DOC, TXT, MD"`.

---

### P3-07 — `evalRun.results` Keyed by `res.case_id` Which May Be `None`
**File:** [`frontend/src/components/EvalReportView.tsx`](file:///c:/Projects/groundwork/frontend/src/components/EvalReportView.tsx) (line 166)

**Issue:**
```tsx
<div key={res.case_id || i}
```
`case_id` may be `undefined` for synthetic eval results, falling back to `i`. But more critically, `expandedCaseId` is compared to `res.case_id` (line 162), so if `case_id` is `undefined` for two different cases, clicking one expands all others with `undefined` case_id too.

**Fix:** Always ensure `case_id` is a unique string. Use `i` (index) as the state key for expand/collapse if `case_id` is not guaranteed unique.

---

### P3-08 — `HybridVectorStore` Swallows All Atlas Errors — Silently Falls Back
**File:** [`backend/app/providers/vector_store.py`](file:///c:/Projects/groundwork/backend/app/providers/vector_store.py) (lines 179–185)

**Issue:** Any exception from Atlas Vector Search (including transient network errors, quota issues, or index misconfigurations) silently triggers the brute-force fallback. Users are not informed that a slower, potentially less accurate path is being used.

**Fix:** Log a warning (already done) but also include metadata in the API response or SSE stream indicating which vector store was used, so operators know without digging into logs.

---

### P3-09 — `decode_token` Called Without Checking `type: "access"` in `get_current_user`
**File:** [`backend/app/api/deps.py`](file:///c:/Projects/groundwork/backend/app/api/deps.py) (line 18)

**Issue:** `decode_token` does not validate the token `type` claim. A refresh token (type `"refresh"`) would be accepted as a valid `Authorization: Bearer` token. The `refresh` endpoint correctly checks `type`, but `get_current_user` does not.

**Fix:** After decoding, assert `payload.get("type") == "access"` and raise 401 otherwise.

---

### P3-10 — `AuthModal` Does Not Clear Form State When Switching Between Sign In / Sign Up
**File:** [`frontend/src/components/AuthModal.tsx`](file:///c:/Projects/groundwork/frontend/src/components/AuthModal.tsx) (lines 193–209)

**Issue:** When toggling between "Sign In" and "Sign Up" modes, the `name`, `email`, `password`, and `error` fields retain their previous values. This is confusing UX.

**Fix:** Reset all form fields and error state when `isSignUp` is toggled.

---

### P3-11 — `ChatView` Imported `login` from `useAuth` is Unused in the Returned JSX Context
**File:** [`frontend/src/components/ChatView.tsx`](file:///c:/Projects/groundwork/frontend/src/components/ChatView.tsx) (line 42)

**Issue:** `const { workspace, isAuthenticated, login } = useAuth();` — `login` is used only for the demo button inside the overlay. The `useAuth` import of `login` is fine, but `demoLoading` and `authError` state variables (lines 43–44) are declared and managed but `authError` is only rendered in the overlay (line 696–700). These are not bugs but dead code in some render paths.

**Fix (minor):** Move demo login state management into a dedicated sub-component for the auth overlay to reduce `ChatView` complexity.

---

## Summary Table

| ID | Area | Priority | Title |
|---|---|---|---|
| SEC-01 | Security | 🔴 P0 | Hardcoded credentials in source code |
| SEC-02 | Security | 🔴 P0 | JWT tokens in OAuth redirect URL |
| SEC-03 | Security | 🔴 P0 | No rate limiting on auth endpoints |
| SEC-04 | Security | 🔴 P0 | Anonymous users may see real workspace docs |
| SEC-05 | Security | 🔴 P0 | No ownership check before deleting messages |
| BUG-01 | Backend | 🟠 P1 | File size check runs after full write to disk |
| BUG-02 | Backend | 🟠 P1 | Uploaded file not cleaned up on pipeline failure |
| BUG-03 | Backend | 🟠 P1 | Token counts are dummy estimates, labeled as real |
| BUG-04 | Frontend | 🟠 P1 | Typewriter "done" check uses stale closure |
| BUG-05 | Frontend | 🟠 P1 | Conversation title shows "New Query" during stream |
| BUG-06 | Backend | 🟠 P1 | Eval run leaks another workspace's results |
| BUG-07 | Backend | 🟠 P1 | BruteForce vector store has hard cap of 1000 chunks |
| BUG-08 | Backend | 🟠 P1 | Any authenticated user can read all system logs |
| BUG-09 | Frontend | 🟡 P2 | Drag-drop zone active during upload (parallel uploads) |
| BUG-10 | Frontend | 🟡 P2 | OAuth errors shown via blocking `alert()` |
| BUG-11 | Backend | 🟡 P2 | Delete conversation silently succeeds if not found |
| BUG-12 | Frontend | 🟡 P2 | Domain-specific sample prompts shown with no documents |
| BUG-13 | Frontend | 🟡 P2 | LogsView shows cross-workspace logs by default |
| BUG-14 | Backend | 🟡 P2 | Query lowercased before embedding (degrades retrieval) |
| BUG-15 | Frontend | 🟡 P2 | Stats show 0 before documents are loaded (no skeleton) |
| BUG-16 | Frontend | 🟡 P2 | No warning before running expensive eval suite |
| BUG-17 | Backend | 🟡 P2 | `uploaded_by` may cause 500 in demo mode |
| P3-01 | Frontend | 🟢 P3 | Refresh token discarded — no token refresh flow |
| P3-02 | Backend | 🟢 P3 | CORS defaults to `"*"` if env var missing |
| P3-03 | Frontend | 🟢 P3 | Footer "All Systems Operational" is hardcoded |
| P3-04 | Backend | 🟢 P3 | N+1 query in `list_conversations` |
| P3-05 | Backend | 🟢 P3 | N+1 query in `list_documents` |
| P3-06 | Backend | 🟢 P3 | Upload error message omits `.md` from supported list |
| P3-07 | Frontend | 🟢 P3 | Eval case expand/collapse broken with null `case_id` |
| P3-08 | Backend | 🟢 P3 | Atlas fallback is completely silent to the user |
| P3-09 | Backend | 🟢 P3 | Refresh tokens accepted as access tokens in auth dep |
| P3-10 | Frontend | 🟢 P3 | AuthModal form not cleared when toggling sign-in mode |
| P3-11 | Frontend | 🟢 P3 | Minor dead code in ChatView overlay state |
