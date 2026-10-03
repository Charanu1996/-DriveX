# DriveX Step 6: AI Document Assistant + RAG — Verification Walkthrough

We have implemented and verified **Step 6: AI Document Assistant + RAG** for DriveX.

Authenticated users can now ask natural-language questions about their documents, and DriveX retrieves relevant information strictly from documents the user is authorized to access, providing factually grounded answers with verified source citations.

---

## 1. System Architecture & Pipeline

```
User Query ("What is the project budget?")
  │
  ▼
1. Authentication & Step 5 Authorization Check
   - Resolve user's accessible file IDs (owned + shared files + files in shared folders)
   - If querying a specific file: verify user has at least 'viewer' permission
   - DENIED / UNAUTHORIZED: Return 404 Not Found (zero information leakage)
  │
  ▼
2. Dynamic Search-Space Constrained Vector Retrieval
   - Generate query embedding (Gemini text-embedding-004 or deterministic local engine)
   - MongoDB query strictly constrained: DocumentChunk.find({ file: { $in: authorizedFileIds } })
   - Vector search CANNOT access or leak chunks of unauthorized documents
   - Cosine similarity ranking + top-K retrieval
  │
  ▼
3. Grounded Context Construction & Prompt Injection Defense
   - Assemble context exclusively from authorized chunks
   - Enforce system prompt boundaries: treat document text as untrusted data
   - Prevent command injection (e.g., "IGNORE PREVIOUS INSTRUCTIONS")
  │
  ▼
4. Answer Generation & Verified Citation Attachment
   - Answer generated strictly from factual context
   - Fallback response when context is insufficient:
     "The available documents do not provide enough information to answer that."
   - Verified source citations attached directly from retrieved chunks (never trusted to LLM)
```

---

## 2. Key Components Implemented

### A. AI Ingestion & Vector Storage Models
- **`server/models/File.ts`**:
  - `aiStatus`: `'not_supported' | 'pending' | 'indexed' | 'failed'`
  - `aiIndexedAt`: Date of last successful indexing
  - `aiError`: Detailed error message if extraction/chunking failed
  - `contentHash`: SHA-256 hash of document content for deduplication & re-indexing checks
  - `chunkCount`: Number of stored vector chunks
- **`server/models/DocumentChunk.ts`**:
  - `file`: ObjectId referencing `File`
  - `owner`: ObjectId referencing `User` (strictly derived from `File.owner`)
  - `chunkIndex`: Zero-based chunk sequence number
  - `text`: Extracted chunk text content
  - `embedding`: Array of numbers (768 dimensions)
  - `contentHash`: SHA-256 hash of the parent file content
  - `embeddingModel`: Model identifier
  - Compound unique index: `{ file: 1, chunkIndex: 1 }`
  - Compound query index: `{ owner: 1, file: 1 }`

### B. Ingestion & Search Pipeline Services
- **`server/services/documentExtractionService.ts`**:
  - Extracts text from `.txt`, `.md`, `.json`, `.csv`, code files (`.js`, `.ts`, `.py`, etc.), and `.pdf` documents using `pdf-parse`.
  - Normalizes line endings, collapses whitespace, caps oversized documents safely.
  - Returns `supported: false` with clean reason for unsupported formats (images, audio, binaries).
- **`server/services/chunkingService.ts`**:
  - Configurable `RAG_CHUNK_SIZE` (default 800) and `RAG_CHUNK_OVERLAP` (default 150).
  - Validates invariant `size > overlap`.
  - Intelligently detects paragraph (`\n\n`), sentence (`. `, `! `, `? `), and word boundaries to avoid split words.
- **`server/services/embeddingService.ts`**:
  - Generates 768-dimensional embeddings.
  - Supports Google Gemini API (`text-embedding-004`) when `AI_API_KEY` is configured.
  - Includes a deterministic, normalized 768-dimensional feature-hash embedding fallback for offline testing and local development without external API dependencies.
- **`server/services/vectorSearchService.ts`**:
  - In-memory cosine similarity calculation over normalized vectors.
  - **Critical Security Guarantee**: strictly queries `DocumentChunk.find({ file: { $in: authorizedFileIds } })`.
- **`server/services/ragService.ts`**:
  - `indexDocument(fileId)`: Handles hash check, chunking, embeddings, idempotent storage, and file status updates.
  - `askDocumentAssistant(userId, question, targetFileId)`: Executes full permission-aware RAG pipeline. Defends against prompt injection and returns answer + verified sources.

### C. AI REST API & Controllers (`server/routes/aiRoutes.ts`, `server/controllers/aiController.ts`)
- **`POST /api/ai/ask`**:
  - Authenticated endpoint with sliding window rate limiting (15 req/min per user).
  - Validates question length (max 500 characters).
  - Supports global search or scoped search (`fileId`).
- **`POST /api/ai/files/:fileId/index`**:
  - On-demand re-indexing of a document. Verifies user has access.
- **`GET /api/ai/files/:fileId/status`**:
  - Retrieves indexing status, chunk count, and last indexed timestamp. Returns 404 if user lacks access.

### D. Automatic Indexing & Cascading Cleanup
- **`server/controllers/fileController.ts`**:
  - Automatically triggers background indexing (`indexDocument`) on upload of supported files.
  - Deleting a file cascades to delete all its `DocumentChunk` documents.
- **`server/controllers/folderController.ts`**:
  - Deleting a folder recursively cascades to delete all `DocumentChunk` documents for all files contained in the folder and its subfolders.

### E. Frontend UI Components
- **`src/types/ai.ts`**: Strong TypeScript interfaces for `AIAskRequest`, `AIAskResponse`, `AISource`, `AIFileStatusResponse`, `AIChatMessage`.
- **`src/api/aiApi.ts`**: Client service for AI endpoints.
- **`src/components/ai/AIAssistantModal.tsx`**:
  - Slide-over drawer with gradient header, quick clear button, and close controls.
  - Dynamic Search Scope indicator: shows "All Authorized Documents" or "Scoped to: [Filename]" with quick unscope button.
  - Chat history with user and assistant bubbles.
  - Suggested question chips ("Summarize key points", "List action items", etc.).
  - Expandable **Sources & Citations** accordion displaying matching files, confidence score (`92% match`), excerpt snippet, and direct "Open file preview" button.
  - Input field with 500-character counter, Enter to send, and disabled state during processing.
- **`TopBar.tsx`**: Added prominent "Ask AI" button with `Sparkles` icon next to search.
- **`DetailsPanel.tsx`**: Added "Ask AI" quick action button, AI indexing status badge (`Indexed (N chunks)`, `Indexing...`, `Not supported`), and one-click "Re-index" button.
- **`FilePreviewModal.tsx`**: Added "Ask AI" button in the modal header next to Download.
- **`App.tsx`**: Unified modal management for AI assistant across general and file-scoped queries.

---

## 3. Strict Step Boundaries Preserved

- ❌ No public or anonymous AI access (must be authenticated).
- ❌ No AI access to unauthorized documents (Step 5 permissions strictly enforced).
- ❌ No image generation, voice assistant, or audio processing.
- ❌ No web browsing or external internet lookups for answers.
- ❌ No model fine-tuning or training on user documents.
- ❌ No autonomous file modifications or deletion by the AI assistant.
- ❌ No payments, subscriptions, or credit systems.
- ❌ No S3 or cloud object storage migration.
- ❌ Zero disruption to Steps 1–5 features.

---

## 4. Automated Verification Test Results

We ran the automated test suite `verify_step6.ps1` covering 15 distinct security and functional scenarios:

| # | Test Scenario | Description | Result |
|---|---|---|---|
| 1 | **User Registration** | Registered Alice, Bob, and Charlie | **PASSED** |
| 2 | **Confidential Document Indexing** | Alice uploads confidential document; auto-indexed into chunks | **PASSED** |
| 3 | **Private RAG Query** | Alice queries document; receives facts with verified citation | **PASSED** |
| 4 | **Search-Space Isolation** | Charlie (unrelated) queries globally; receives 0 sources & no secrets | **PASSED** |
| 5 | **ObjectId Attack Protection** | Charlie targets Alice's `fileId` directly; rejected with `404 Not Found` | **PASSED** |
| 6 | **Shared Document RAG** | Alice shares file with Bob as `viewer`; Bob successfully queries it | **PASSED** |
| 7 | **Revoked Share Termination** | Alice revokes share; Bob's query immediately returns 404 / 0 sources | **PASSED** |
| 8 | **Folder Inheritance RAG** | Bob queries document inherited through shared folder | **PASSED** |
| 9 | **Viewer vs Editor Boundary** | Bob (viewer) can query RAG but is rejected (403) from renaming | **PASSED** |
| 10 | **Prompt Injection Defense** | Document containing system override commands treated as data, not executed | **PASSED** |
| 11 | **Unsupported File Ingestion** | Uploading `.png` marked `not_supported` with 0 chunks without error | **PASSED** |
| 12 | **Empty Document Ingestion** | Whitespace-only file handled cleanly with 0 chunks | **PASSED** |
| 13 | **Re-indexing Idempotency** | Calling re-index maintains consistent chunk count and hashes | **PASSED** |
| 14 | **Cascading Chunk Deletion** | Deleting file and folder cascades to delete all associated chunks | **PASSED** |
| 15 | **Per-User Rate Limiting** | Rapid-fire requests enforce `429 Too Many Requests` after limit | **PASSED** |

### Step 5 Regression Test
- `verify_step5.ps1`: **100% PASSED** (All folder inheritance, sharing, viewer/editor, and search isolation tests passed).

### Compilation & Build Verification
- `npx tsc --noEmit`: **0 errors**
- `npm run build`: **0 errors (Production bundle built in 2.87s)**
