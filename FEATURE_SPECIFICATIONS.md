# Groundwork AI — Feature Specifications

---

## 1. Authentication & Access Governance
- **1.1 Identity Management**
  - **1.1.1 Credential Authentication**
    - 1.1.1.1 Password hashing via `bcrypt` (12 rounds)
    - 1.1.1.2 Dual-token JWT architecture (Short-lived Access + Long-lived Refresh tokens)
    - 1.1.1.3 Auto-login demo account bypass for sandbox evaluation
  - **1.1.2 User Profile & Session**
    - 1.1.2.1 Secure payload claims (`sub`, `workspace_id`, `exp`)
    - 1.1.2.2 Bearer header interception & token rotation endpoint (`/auth/refresh`)
- **1.2 Workspace Multi-Tenancy**
  - **1.2.1 Workspace Provisioning**
    - 1.2.1.1 Automatic personal workspace creation upon initial signup
    - 1.2.1.2 Isolated data boundaries scoped by `workspace_id`
  - **1.2.2 Role-Based Access Control (RBAC)**
    - 1.2.2.1 **Owner Role**: Full write/delete authority, member invitations, document reprocessing
    - 1.2.2.2 **Member Role**: Document ingestion, conversation querying, benchmark inspection
    - 1.2.2.3 Member invite system with email association

---

## 2. Document Processing & Ingestion Pipeline
- **2.1 Multi-Format File Ingestion**
  - **2.1.1 Format Parsers**
    - 2.1.1.1 **PDF Parser (`pypdf`)**: Page-aware extraction maintaining 1-indexed page provenance
    - 2.1.1.2 **DOCX Parser (`python-docx`)**: Structural sectioning and heading hierarchy parsing
    - 2.1.1.3 **Plaintext Parser (`txt`/`md`)**: Multi-encoding fallback (`utf-8`, `utf-8-sig`, `latin-1`)
  - **2.1.2 Ingestion Orchestration**
    - 2.1.2.1 Multipart file streaming with local disk staging (`/data/uploads`)
    - 2.1.2.2 Asynchronous background processing via FastAPI `BackgroundTasks`
    - 2.1.2.3 Lifecycle state machine transitions: `uploaded` → `processing` → `ready` / `failed`
    - 2.1.2.4 Safe document reprocessing pipeline with cascading chunk recreation
- **2.2 Text Normalization & Cleaning**
  - **2.2.1 Sanitization**
    - 2.2.1.1 Non-printable ASCII control character stripping
    - 2.2.1.2 De-hyphenation of line-wrapped hyphenated words (`word-\nbreak` → `wordbreak`)
    - 2.2.1.3 Excessive whitespace and carriage return normalization
  - **2.2.2 Metadata Extraction**
    - 2.2.2.1 Auto-detected title from leading semantic heading
    - 2.2.2.2 Aggregate metrics: word count, character count, page count
- **2.3 Contextual Chunking Engine**
  - **2.3.1 Boundary-Aware Segmentation**
    - 2.3.1.1 Sentence boundary detection preserving semantic context
    - 2.3.1.2 Configurable windowing (Default: 800 characters, 150 characters overlap)
  - **2.3.2 Provenance Preservation**
    - 2.3.2.1 Chunk index tracking relative to document order
    - 2.3.2.2 Page number and structural heading section mapping per chunk
    - 2.3.2.3 Token volume estimation (~4 characters/token heuristic)

---

## 3. Embeddings & Vector Search Architecture
- **3.1 Vector Embedding Pipeline**
  - **3.1.1 Model & Representation**
    - 3.1.1.1 Primary model: `gemini-embedding-001`
    - 3.1.1.2 Matryoshka Representation Learning dimension truncation to **768 dimensions**
    - 3.1.1.3 Deterministic subword n-gram feature hashing fallback for offline testing
  - **3.1.2 Rate-Limiting & Reliability**
    - 3.1.2.1 Chunk batching (5 items/batch) with inter-batch spacing
    - 3.1.2.2 Exponential backoff retry handler for HTTP 429 / `RESOURCE_EXHAUSTED`
- **3.2 Swappable Vector Store Abstraction**
  - **3.2.1 MongoDB Atlas Vector Search (`AtlasVectorStore`)**
    - 3.2.1.1 Aggregation stage `$vectorSearch` leveraging native index `chunks_vector_index`
    - 3.2.1.2 Cosine similarity metric with dynamic candidate scaling (`numCandidates: top_k * 20`)
    - 3.2.1.3 Pre-filtering expressions scoped to `workspace_id` and optional `document_id`
  - **3.2.2 In-Process Cosine Search (`BruteForceVectorStore`)**
    - 3.2.2.1 NumPy vectorization computing exact dot-product cosine distance
    - 3.2.2.2 Zero external dependency fallback for local Community MongoDB
  - **3.2.3 Hybrid Auto-Detection**
    - 3.2.3.1 Runtime capability probe routing to Atlas Search with automatic NumPy fallback

---

## 4. Query Retrieval & Grounded Generation
- **4.1 Query Retrieval Engine**
  - **4.1.1 Normalization & Embedding**
    - 4.1.1.1 Whitespace collapse and case normalization for semantic matching
    - 4.1.1.2 Real-time query vector embedding generation
  - **4.1.2 Retrieval & Hydration**
    - 4.1.2.1 Configurable Top-K chunk retrieval (Default: 5, Max: 15)
    - 4.1.2.2 Batch hydration of document filenames and parent metadata
    - 4.1.2.3 Document-level filtering (Global workspace vs. single document constraint)
- **4.2 Grounded Context Construction**
  - **4.2.1 Delimited Prompt Assembly**
    - 4.2.1.1 Formal source demarcation (`[Source N | Doc: filename, p.X, sec: Y]`)
    - 4.2.1.2 Source-to-chunk identifier mapping dictionary
- **4.3 Generation & Citation Verification**
  - **4.3.1 LLM Generation Core**
    - 4.3.1.1 Primary model: `gemini-3.1-flash-lite` (free-tier stable model)
    - 4.3.1.2 Multi-provider abstraction stubs (`OpenAIProvider`, `AnthropicProvider`)
    - 4.3.1.3 Strict Grounding System Prompt enforcing zero-hallucination policy
    - 4.3.1.4 Mandatory refusal clause on insufficient context: *"I don't have enough information..."*
  - **4.3.2 Citation Mapping & Extraction**
    - 4.3.2.1 Regex parser for inline claims (`[1]`, `[2]`, `[1, 2]`)
    - 4.3.2.2 Bidirectional resolution of citation indices to document ID, filename, page, and excerpt
  - **4.3.3 Server-Sent Events (SSE) Streaming**
    - 4.3.3.1 Asynchronous chunk-by-chunk token emission (`data: {"type": "token", "content": "..."}`)
    - 4.3.3.2 Terminal metadata packet delivery with latency ms, token metrics, and citation payload
    - 4.3.3.3 Persistent assistant message and citation storage in MongoDB `messages` collection

---

## 5. Automated Evaluation & Quality Harness
- **5.1 Benchmark Dataset Management**
  - **5.1.1 Test Case Architecture**
    - 5.1.1.1 16 pre-seeded standardized test cases
    - 5.1.1.2 Domain breakdown: Policy, Architecture, Cloud Security, Operations
    - 5.1.1.3 Grounding stress tests: 4 intentionally unanswerable probes
- **5.2 Automated Scoring Suite**
  - **5.2.1 Core Evaluation Metrics**
    - 5.2.1.1 **Retrieval Hit Rate (%)**: Presence of expected ground-truth chunk in Top-K
    - 5.2.1.2 **Answer Relevance (1.0–5.0)**: LLM-as-judge semantic alignment against reference answer
    - 5.2.1.3 **Citation Accuracy (%)**: Validation that cited chunks map directly to the ground truth source
    - 5.2.1.4 **Grounding Refusal Accuracy (%)**: Strict detection of refusal phrasing on unanswerable queries
  - **5.2.2 Execution & Archival**
    - 5.2.2.1 On-demand test execution via REST endpoint (`POST /api/eval/run`) or CLI (`run_eval.py`)
    - 5.2.2.2 Immutable historical test run records stored in MongoDB `eval_runs` collection

---

## 6. Observability & System Administration
- **6.1 Structured Observability Logging**
  - **6.1.1 HTTP Middleware Capture**
    - 6.1.1.1 Request duration profiling (latency in milliseconds)
    - 6.1.1.2 Route tracking, HTTP status codes, and error trace capture
  - **6.1.2 Mongo Log Aggregation**
    - 6.1.2.1 Structured log schema stored in `logs` collection
    - 6.1.2.2 Paginated audit log retrieval API (`GET /api/admin/logs`)
    - 6.1.2.3 Log level filtering (`INFO`, `WARNING`, `ERROR`)
- **6.2 Platform Telemetry**
  - **6.2.1 Health Check**
    - 6.2.1.1 Unauthenticated health probe (`GET /health`) reporting database and model status
  - **6.2.2 Operational Statistics**
    - 6.2.2.1 Total and ready document count, chunk count, conversation count, and average latency

---

## 7. Frontend User Experience & Client Architecture
- **7.1 Design System & Aesthetic Foundation**
  - **7.1.1 Brand Token System**
    - 7.1.1.1 Color tokens: `#0E2A24` (dark base), `#122F28` (elevated panels), `#D3FB6E` (acid lime accent), `#F7F2E9` (cream), `#E8735A` (warning)
    - 7.1.1.2 Typography pairing: **Plus Jakarta Sans** (headings) + **Inter** (UI/body)
    - 7.1.1.3 Curated geometry: 20px card border radii (`rounded-card`), 9999px pill controls (`rounded-full`)
- **7.2 Interactive Views**
  - **7.2.1 Header & Status Strip**
    - 7.2.1.1 Real-time cluster connection banner (Database, Active Model, Strict Grounding status)
    - 7.2.1.2 Workspace selector and active user badge
    - 7.2.1.3 4-tab primary navigation (Documents, Chat, Evaluation, Observability)
  - **7.2.2 Document Management Workspace**
    - 7.2.2.1 Drag-and-drop file ingestion zone with MIME-type validation
    - 7.2.2.2 Document card grid with status pills (`Ready`, `Processing`, `Uploaded`, `Failed`)
    - 7.2.2.3 Per-document actions: Reprocess, Delete, Direct Query linkage
  - **7.2.3 Groundwork Chat View**
    - 7.2.3.1 Conversation history sidebar with instant creation and deletion
    - 7.2.3.2 Query scope dropdown (Global workspace vs. single document constraint)
    - 7.2.3.3 Real-time SSE streaming answer display with typing feedback
    - 7.2.3.4 Expandable **Citation Cards** displaying filename, page number, and source excerpt
    - 7.2.3.5 Performance footer displaying response latency (ms) and token counts
  - **7.2.4 Evaluation Dashboard View**
    - 7.2.4.1 Summary metric display: Hit Rate, Answer Relevance, Citation Accuracy, Grounding Refusal
    - 7.2.4.2 Single-click "Run Evaluation Suite" trigger with live progress spinner
    - 7.2.4.3 Expandable 16-case test breakdown with side-by-side ground truth vs. generated answer diffs
  - **7.2.5 Observability Dashboard View**
    - 7.2.5.1 Real-time architecture telemetry cards (Cluster status, active vectors, latency)
    - 7.2.5.2 Live MongoDB logs table with filterable severity levels (`ALL`, `INFO`, `WARNING`, `ERROR`)
  - **7.2.6 Authentication Modal**
    - 7.2.6.1 Email/password login and registration views
    - 7.2.6.2 One-click "Quick Demo Login" sandbox bypass button

---

## 8. Deployment & Infrastructure Architecture
- **8.1 Decoupled Service Packaging**
  - **8.1.1 Standalone Backend**
    - 8.1.1.1 Dedicated `backend/.env` and `backend/.env.example`
    - 8.1.1.2 Self-contained prompt storage (`backend/prompts/`) and data directories (`backend/data/`)
    - 8.1.1.3 Standalone `backend/Dockerfile` with dynamic port configuration (`${PORT:-8001}`)
  - **8.1.2 Standalone Frontend**
    - 8.1.2.1 Dedicated `frontend/.env` and `frontend/.env.example`
    - 8.1.2.2 Multi-stage `frontend/Dockerfile` with Nginx production serving
    - 8.1.2.3 Build-time API injection (`ARG VITE_API_URL`)
- **8.2 Local & Monorepo Orchestration**
  - **8.2.1 Multi-Container Compose**
    - 8.2.1.1 Root `docker-compose.yml` orchestrating `api` (port 8001) and `web` (port 3000)
    - 8.2.1.2 Automatic healthcheck dependency ensuring backend readiness before frontend boot
