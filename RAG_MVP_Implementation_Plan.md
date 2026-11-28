# AI Document Intelligence / RAG — MVP Implementation Plan

**Audience:** AI coding agent with full system control and access to a MongoDB MCP server.
**Purpose:** Build a portfolio-grade demo that proves the author can build a *real* RAG application — ingestion pipeline, chunking, embeddings, vector retrieval, grounded generation, citations, and evaluation — not just a ChatGPT wrapper.

---

## 0. Read this first — how this plan differs from the original spec

The original feature sketch is a **production SaaS spec** (multi-tenant permissions, full observability stack, formal eval dashboards, PostgreSQL/pgvector). That's too much surface area for a demo: it dilutes agent/reviewer attention away from the part that actually proves RAG competence, and it will not finish.

Two concrete changes from the original sketch, and why:

1. **Database: MongoDB, not PostgreSQL/pgvector.** You have an MCP server for MongoDB, not Postgres. Use it for *everything* — users, workspaces, documents, chunks (with embedding arrays), conversations, messages, eval results, logs. See §3 for how vector search is implemented on Mongo.
2. **No frontend was specified, but one is required.** A RAG demo with no UI is not demoable. §8 adds a minimal single-page frontend (chat + upload + eval report). Keep it plain — this is not a design portfolio piece.

Everything else below is the original list re-scoped: each item is marked **KEEP**, **SIMPLIFY**, or **CUT**, with a one-line reason. Do not silently re-add cut items "for completeness" — every added feature is time not spent polishing the RAG core, which is what a freelance client/reviewer will actually judge.

---

## 1. Scope decisions

| Area | Original | Decision | Reason |
|---|---|---|---|
| Auth | Signup/login | **KEEP** | Table stakes, cheap (JWT + bcrypt) |
| Workspaces | Full multi-tenant | **SIMPLIFY** | One workspace auto-created per user on signup; members can be added by email (no invite-email flow, no domain restrictions) |
| Permissions | Owner/Member granular | **SIMPLIFY** | Two roles only: Owner (manage docs, members), Member (upload, query, chat). No per-resource ACLs |
| Doc formats | PDF, DOCX, TXT | **KEEP** | Cheap breadth win, each needs a different parser |
| Processing pipeline | Extract/clean/metadata | **KEEP** | Core to the "real app" story |
| Chunking | Configurable size/overlap | **KEEP** | Trivial to expose as config, good to show you understand the trade-off |
| Embeddings | Generate/store | **KEEP** | Core |
| Vector DB | PostgreSQL + pgvector | **REPLACED** | Mongo (see §3) — Atlas Vector Search if available, else brute-force cosine (fine at demo scale, <50k chunks) |
| Metadata filtering | Yes | **SIMPLIFY** | Filter by workspace + document only (not arbitrary metadata queries) |
| RAG retrieval | Semantic + top-K + filtering | **KEEP** | Core |
| Query normalization | Full pipeline | **SIMPLIFY** | Trim/lowercase/strip only — no query rewriting/expansion (that's a v2 feature, mention it in README as future work) |
| Chat | Conversations, history, streaming | **KEEP** | Streaming is a strong, cheap-to-build signal of engineering maturity |
| Citations | Source, page/section, excerpt | **KEEP** | This is the single most important trust-building feature in a RAG demo — do not cut it |
| Prompt management | System + RAG prompts | **SIMPLIFY** | Versioned prompt templates as files in repo, not a DB-backed prompt CMS |
| Hallucination reduction | Context-only answers, "insufficient info" | **KEEP** | Cheap, and it's the difference between a toy and a credible RAG system |
| Error handling | Timeout/retrieval/API failure | **KEEP (basic)** | Retry w/ backoff on LLM calls, graceful degradation, clear error states — not circuit breakers |
| Observability | Token usage, latency, full request logs | **SIMPLIFY** | Structured logs written to a Mongo `logs` collection + one `/admin/logs` endpoint. No Prometheus/Grafana/OpenTelemetry |
| Evaluation | Dataset, metrics, dashboard | **KEEP (small)** | This is a *major* differentiator almost no portfolio project has. Keep it, but small: 15–20 QA pairs, 3 metrics, one report view |
| Background jobs | Dedicated job system | **SIMPLIFY** | FastAPI `BackgroundTasks` / in-process asyncio queue, not Celery+Redis. Document this as a known scaling limitation in the README |
| Reprocess document | Yes | **KEEP** | Nearly free once the pipeline exists — just re-trigger it |
| Backend | FastAPI, Swagger | **KEEP** | Non-negotiable, FastAPI gives Swagger for free |
| Docker | Yes | **KEEP** | `docker-compose up` must be the entire setup story |

**Explicitly out of scope for this MVP** (do not build, but mention as "Next steps" in the README):
- SSO / OAuth login
- Fine-grained RBAC, workspace billing, usage quotas
- Query rewriting / HyDE / multi-hop retrieval
- Reranking models
- A real job queue (Celery/RQ/Redis)
- A metrics stack (Prometheus/Grafana)
- Multi-language support
- Horizontal scaling / sharding of the vector store

---

## 2. Tech stack

- **Backend:** Python 3.11+, FastAPI, Pydantic v2, Motor (async MongoDB driver)
- **Database:** MongoDB (via the provided MCP server connection — see §3 for how to detect Atlas vs. local)
- **Auth:** JWT (access + refresh token), passwords hashed with bcrypt/argon2
- **Doc parsing:** `pypdf` or `pdfplumber` (PDF, page-aware), `python-docx` (DOCX), plain read (TXT)
- **Embeddings + generation:** provider-agnostic interface (see §7) defaulting to **Google Gemini** (`gemini-embedding-001` for embeddings, `gemini-3.1-flash-lite` for generation) on its free tier; OpenAI/Anthropic left as swappable alternative providers behind the same interface
- **Streaming:** Server-Sent Events (SSE) from FastAPI to the frontend
- **Frontend:** React + Vite + TypeScript, Tailwind for styling, plain `fetch`/`EventSource` — no heavy state library needed
- **Containerization:** Docker + docker-compose (`api`, `web`, and `mongo` unless Atlas is used — see §3)
- **Docs:** FastAPI auto-generated Swagger/OpenAPI at `/docs`

---

## 3. Vector search strategy on MongoDB (important — resolve first)

Before writing any ingestion code, the agent must determine what kind of MongoDB deployment the MCP server is pointed at, because this changes how retrieval is implemented:

1. Use the MongoDB MCP tool to inspect the connected cluster/server.
2. **If it's a MongoDB Atlas cluster (M10+, or a free Atlas cluster that supports Search)**: create an Atlas Vector Search index on the `chunks` collection's `embedding` field and use `$vectorSearch` aggregation stage for retrieval. This is the "real" production path — prefer it if available.
3. **If it's a local/self-hosted MongoDB (Community Edition) with no Atlas Search**: Atlas Vector Search is not available. Implement retrieval as:
   - Store each chunk's embedding as an array of floats in the `chunks` document.
   - On query, fetch candidate chunks (scoped by workspace_id + optional document_id filter) and compute cosine similarity in Python (numpy) in-process, returning the top-K.
   - This is O(n) per query but entirely acceptable at demo scale (hundreds to low thousands of chunks). Document this explicitly in the README as a known limitation with a stated upgrade path (Atlas Vector Search, or pgvector/Qdrant/Pinecone at scale).
4. Build a small `VectorStore` interface with two implementations (`AtlasVectorStore`, `BruteForceVectorStore`) selected by a config flag/auto-detection, so the rest of the codebase doesn't care which one is active. **This abstraction itself is a good thing to point out in the portfolio write-up** — it shows the author designed for swappability rather than hardcoding a vendor.

---

## 4. Data model (MongoDB collections)

```
users
  _id, email, password_hash, name, created_at

workspaces
  _id, name, owner_id, created_at

workspace_members
  _id, workspace_id, user_id, role ("owner" | "member"), joined_at

documents
  _id, workspace_id, uploaded_by, filename, file_type, status
      ("uploaded" | "processing" | "ready" | "failed"),
  size_bytes, page_count (nullable), error_message (nullable),
  chunk_size, chunk_overlap, created_at, updated_at

chunks
  _id, document_id, workspace_id, chunk_index, text,
  embedding: [float], page_number (nullable), section (nullable),
  token_count, created_at

conversations
  _id, workspace_id, user_id, title, created_at, updated_at

messages
  _id, conversation_id, role ("user" | "assistant"), content,
  citations: [{ document_id, filename, chunk_id, page_number, excerpt }],
  token_usage: { prompt_tokens, completion_tokens },
  latency_ms, created_at

eval_cases
  _id, question, expected_answer, expected_document_id, created_at

eval_runs
  _id, run_at, results: [{
      case_id, retrieved_chunk_ids, generated_answer,
      retrieval_hit (bool), answer_relevance_score, citation_correct (bool)
  }], summary: { retrieval_hit_rate, avg_answer_relevance, citation_accuracy }

logs
  _id, timestamp, level, route, workspace_id (nullable), message,
  latency_ms (nullable), token_usage (nullable), error (nullable)
```

Indexes to create: `documents.workspace_id`, `chunks.document_id`, `chunks.workspace_id`, `conversations.workspace_id`, `messages.conversation_id`, `workspace_members.(workspace_id,user_id)` unique, plus the Atlas Vector Search index on `chunks.embedding` if applicable (§3).

---

## 5. RAG pipeline (the core of the project — get this right)

**Ingestion:**
1. Upload → store raw file (local disk `/data/uploads` inside the container is fine for a demo; do not build S3 integration) → create `documents` record with status `uploaded`.
2. Background task picks it up → status `processing`:
   - Extract text (format-specific parser). For PDFs, keep page numbers per extracted block so citations can reference a page.
   - Clean text: strip control characters, collapse whitespace, de-hyphenate line-wrapped words.
   - Detect basic metadata: page count, word count, detected title (e.g. first non-empty line).
   - Chunk text using configurable `chunk_size` (chars or tokens) and `chunk_overlap`, preserving page/section info per chunk.
   - Generate embeddings per chunk (batched), store in `chunks`.
   - Status → `ready`. On any failure at any step, status → `failed` with `error_message` set, and the document is safely re-processable via the reprocess endpoint.

**Query time:**
1. Normalize the user's question (trim/lowercase for matching only — keep the original casing for display).
2. Embed the question.
3. Retrieve top-K chunks (K configurable, default 5) scoped to the workspace (and optionally a single document if the user filtered).
4. Build the LLM context: concatenate retrieved chunks with clear delimiters and source labels (`[Doc: filename.pdf, p.3]`).
5. Call the LLM with a **strict grounding system prompt** (see §6) — must answer only from provided context, and must emit a recognizable "insufficient information" response when the context doesn't support an answer.
6. Parse the response into: answer text + structured citations mapped back to the chunk/document/page that supported each cited claim.
7. Stream the answer token-by-token over SSE; attach the citations once generation completes.
8. Log latency and token usage to `messages` and `logs`.

---

## 6. Prompt management

Keep prompts as versioned files (e.g. `prompts/system.md`, `prompts/rag_answer.md`), loaded at startup, not editable via UI for this MVP. The RAG answer prompt must:
- Instruct the model to answer **only** using the provided context blocks.
- Instruct it to cite which context block(s) support each claim (e.g. using inline markers like `[1]`, `[2]`) mapped back to the chunk metadata.
- Instruct it to respond with a fixed phrase (e.g. `"I don't have enough information in the provided documents to answer this."`) when the context is insufficient, rather than guessing.

---

## 7. LLM/embeddings provider abstraction

Build one small interface, e.g.:

```python
class LLMProvider(Protocol):
    async def embed(self, texts: list[str]) -> list[list[float]]: ...
    async def generate(self, messages: list[dict], stream: bool = False) -> ...: ...
```

**Default implementation: `GeminiProvider`**, using the Gemini API (`generativelanguage.googleapis.com`, Google's official Python SDK — `google-genai`):
- **Embeddings:** `gemini-embedding-001`. It's free-tier eligible, supports 100+ languages, and lets you truncate output dimensions via Matryoshka Representation Learning (use 768 for this project — plenty for a small demo corpus and cheaper to store/compare than the 3072 default). Note its **2,048 token max input per embedding call** — chunk size must stay under that.
- **Generation:** `gemini-3.1-flash-lite` (the current *stable*, free-tier-eligible model as of this writing). **Do not use any `gemini-2.5-*` model** — the whole 2.5 generation is scheduled for shutdown on **16 October 2026**, which is imminent; a demo built on it will simply stop working. Pin the exact model string in config (one env var), don't hardcode it inline, so it's a one-line change if Google rotates the free-tier lineup again — check `aistudio.google.com` for the current free-tier model list before final submission, since this shifts over time.

Implement an `OpenAIProvider` and `AnthropicProvider` as swappable alternatives behind the same interface, selected via an env var (`LLM_PROVIDER=gemini|openai|anthropic`). You don't need to fully build these out — even a thin stub proves the abstraction and strengthens the portfolio story ("not locked into one vendor").

**Free-tier rate limits are the real constraint, not model quality.** Gemini's free tier is low single-digit-to-low-double-digit requests per minute depending on the model and account tier (check your account's actual limits at `aistudio.google.com/rate-limit` — published numbers vary by usage tier). This directly affects two parts of the pipeline:
- **Ingestion:** batch embedding calls and add a small delay/queue between batches rather than firing one request per chunk concurrently, or a multi-page document will 429 immediately.
- **Evaluation:** the eval runner (§9) makes one generation call per test case — with 15–20 cases, add a short delay between cases or you'll hit the per-minute cap mid-run.

Wrap all LLM/embedding calls with: timeout, retry with exponential backoff on 429/5xx (2–3 attempts), and a typed error surfaced to the API layer (`LLMTimeoutError`, `LLMRateLimitError`, `LLMAPIError`) so the chat endpoint returns a clean "please wait a moment" message instead of a stack trace. This is also a good, cheap place to demonstrate the reliability story from §1 — free-tier 429s will happen during your own demo recording if you're not careful, so this isn't theoretical.

---

## 8. Minimal frontend (not in original spec, required for a demo)

A single React app with:
- **Auth pages:** login, signup.
- **Workspace view:** document list with status badges, upload button (drag/drop optional), delete + reprocess actions.
- **Chat view:** conversation list (create/delete), message thread, streaming assistant responses, citations rendered as small expandable source cards (filename, page, excerpt) under each answer.
- **Eval report page:** table of the latest eval run — per-question pass/fail, and the three summary metrics at the top. Read-only, triggered by a "Run evaluation" button that calls the backend eval endpoint.

Keep styling plain and clean (Tailwind defaults) — this is not the part of the project being judged on visual design.

---

## 9. Evaluation harness

1. Seed `eval_cases` with 15–20 hand-written Q&A pairs against the demo document set (mix of answerable and deliberately unanswerable questions, to test the "insufficient information" path).
2. Build an eval runner (`scripts/run_eval.py` and an authenticated `/eval/run` endpoint) that, for each case:
   - Runs full retrieval + generation.
   - **Retrieval relevance:** did the top-K include the expected source document? (binary hit/miss)
   - **Answer relevance:** LLM-as-judge — ask the LLM to score the generated answer against the expected answer on a 1–5 scale.
   - **Citation accuracy:** does at least one citation in the response point to the expected document?
3. Store results in `eval_runs` with an aggregate summary. Surface via the eval report page (§8).

This is the feature that most differentiates this project from a basic RAG tutorial clone — don't rush it.

---

## 10. API surface (FastAPI, all under `/api`)

```
POST   /auth/signup
POST   /auth/login
POST   /auth/refresh

POST   /workspaces
GET    /workspaces/me
POST   /workspaces/{id}/members
GET    /workspaces/{id}/members

POST   /documents                 (upload)
GET    /documents
DELETE /documents/{id}
POST   /documents/{id}/reprocess

POST   /conversations
GET    /conversations
DELETE /conversations/{id}
GET    /conversations/{id}/messages
POST   /conversations/{id}/messages   (SSE stream)

POST   /eval/run
GET    /eval/runs/latest

GET    /admin/logs                (simple paginated log view)
```

Swagger/OpenAPI docs auto-served at `/docs`.

---

## 11. Project structure

```
/backend
  /app
    /api            (routers per resource)
    /core           (config, security, deps)
    /db             (mongo client, indexes)
    /pipeline        (extract, clean, chunk, embed)
    /rag            (retrieval, context builder, generation)
    /providers      (OpenAIProvider, AnthropicProvider, VectorStore impls)
    /eval
    main.py
  Dockerfile
/frontend
  /src
  Dockerfile
/prompts
  system.md
  rag_answer.md
/scripts
  run_eval.py
  seed_eval_dataset.py
docker-compose.yml
README.md
```

---

## 12. Build order (milestones for the agent)

1. **Foundation:** Docker Compose skeleton (api + web + mongo, or Atlas connection string), Mongo connection via MCP, health check endpoint, indexes created on startup.
2. **Auth + workspaces:** signup/login/JWT, auto-create workspace on signup, member add endpoint, role checks middleware.
3. **Ingestion pipeline:** upload endpoint → parsers → cleaning → chunking → status transitions, tested against one sample PDF, one DOCX, one TXT.
4. **Embeddings + vector store:** provider abstraction, embedding generation on ingest, `VectorStore` with Atlas/brute-force implementations (§3), retrieval by cosine similarity verified against a manual query.
5. **RAG chat:** conversation/message endpoints, context construction, grounded prompt, non-streaming generation first, then upgrade to SSE streaming, citations parsed and returned.
6. **Reliability layer:** timeouts/retries on LLM calls, "insufficient info" path tested with an off-topic question, structured logging to `logs` collection.
7. **Evaluation harness:** seed dataset, eval runner, `/eval/run` endpoint, summary metrics.
8. **Frontend:** auth pages → document management → chat with streaming + citations → eval report page.
9. **Polish for demo:** seed 2–3 realistic sample documents (e.g. a policy doc, a product spec, a research summary) so the demo has real content to query; write the README with setup instructions, architecture diagram (ASCII is fine), and a "design trade-offs" section listing everything in §1's CUT/SIMPLIFY column and why.

---

## 13. README requirements (final deliverable)

The README must include, because this is what a freelance client or hiring manager actually reads:
- One-paragraph pitch: what this proves about the author's ability to build AI applications, not just call an API.
- Architecture diagram (ingestion pipeline + query pipeline).
- Setup: `docker-compose up`, env vars needed (`GEMINI_API_KEY` — get one free at `aistudio.google.com` — plus optional `OPENAI_API_KEY`/`ANTHROPIC_API_KEY` for the alternate providers, `MONGO_URI`, `LLM_PROVIDER`, `GEMINI_GENERATION_MODEL`, `GEMINI_EMBEDDING_MODEL`).
- A "design trade-offs" section explicitly listing simplifications made for the MVP and what the production version would add (this is a portfolio signal of maturity, not something to hide).
- Sample eval run output/screenshot.

---

## 14. Non-goals reminder

If, mid-build, a feature from the original sketch (SSO, Celery, reranking, granular permissions, a metrics dashboard) starts to feel tempting to add "for completeness" — don't. The evaluation harness and clean citation handling are worth more to a portfolio than any of those. Time saved on infra should go into making the RAG answers *actually good* on the seeded demo documents.
