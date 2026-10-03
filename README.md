# DriveX — Production-Grade AI Cloud Storage Application

DriveX is a full-stack, production-quality cloud storage application inspired by the core functionality of Google Drive, featuring an original user interface, robust role-based permissions, and a permission-aware AI Document Assistant powered by Retrieval-Augmented Generation (RAG).

---

## 1. Project Stages & Status

| Stage | Focus Area | Status |
|---|---|:---:|
| **STEP 1** | Frontend Foundation + Responsive App Shell + UI State System | ✅ Complete |
| **STEP 2** | Node.js/Express Backend + MongoDB + JWT Authentication | ✅ Complete |
| **STEP 3** | Real Files & Folders + Disk Storage + Storage Quotas | ✅ Complete |
| **STEP 4** | Global Search + Starred + Recent + Previews + Details Panel | ✅ Complete |
| **STEP 5** | Authenticated Sharing + Permissions (RBAC/ACL) + Folder Inheritance | ✅ Complete |
| **STEP 6** | AI Document Assistant + Permission-Aware RAG + Source Citations | ✅ Complete |
| **STEP 7** | Polish + Testing + Production Hardening + Deployment Readiness | ✅ Complete |

---

## 2. Technology Stack

### Frontend
- **Framework**: React 18 with TypeScript
- **Bundler**: Vite
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **Architecture**: Modular component tree, Error Boundary, custom hooks, and centralized API services

### Backend
- **Runtime**: Node.js 20+ with TypeScript (`tsx`)
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: Stateless JWT verified via secure HTTP-only cookies
- **Password Hashing**: bcryptjs (12 salt rounds)
- **Security Middleware**: Helmet (HTTP security headers), CORS (explicit client origin with credentials), express.json request body limits (1 MB)
- **File Uploads**: Multer with disk storage, randomized physical filenames, and storage quota enforcement
- **Document Processing**: `pdf-parse` (PDF extraction) and native UTF-8 streaming
- **AI & RAG Engine**: Google Gemini API (`gemini-1.5-flash` & `text-embedding-004`) with a deterministic normalized 768-dimensional fallback embedding engine for offline/test environments

---

## 3. Architecture Overview

```text
                           Internet / User Browser
                                      │
                                      ▼
                        ┌───────────────────────────┐
                        │   Frontend (React/Vite)   │
                        │  Dashboard / Modals / AI  │
                        └─────────────┬─────────────┘
                                      │ HTTP-only Cookies
                                      ▼
                        ┌───────────────────────────┐
                        │    Express Backend API    │
                        │    Helmet / CORS / Auth   │
                        └─────────────┬─────────────┘
                                      │
           ┌──────────────────────────┼──────────────────────────┐
           ▼                          ▼                          ▼
┌─────────────────────┐    ┌─────────────────────┐    ┌─────────────────────┐
│  MongoDB Database   │    │ Physical Storage    │    │ AI / RAG Engine     │
│  - Users            │    │ - server/storage/   │    │ - Document Chunking │
│  - Files & Folders  │    │   uploads/          │    │ - 768d Embeddings   │
│  - Shares (RBAC)    │    │ - Randomized UUID   │    │ - Cosine Similarity │
│  - DocumentChunks   │    │   file names        │    │ - Gemini 1.5 Flash  │
└─────────────────────┘    └─────────────────────┘    └─────────────────────┘
```

---

## 4. Getting Started

### Prerequisites
- Node.js 20.x or later
- npm 10.x or later
- MongoDB 7.x or 8.x running locally or a MongoDB Atlas connection string

### Installation
1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

3. Ensure `.env` contains:
   ```env
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=mongodb://127.0.0.1:27017/drivex
   JWT_SECRET=your_long_random_jwt_secret_here
   JWT_EXPIRES_IN=7d
   CLIENT_URL=http://localhost:5173
   MAX_FILE_SIZE_MB=20
   STORAGE_QUOTA_GB=10
   UPLOAD_DIR=server/storage/uploads
   AI_MODEL=gemini-1.5-flash
   AI_EMBEDDING_MODEL=text-embedding-004
   RAG_CHUNK_SIZE=800
   RAG_CHUNK_OVERLAP=150
   RAG_TOP_K=4
   RAG_MIN_SIMILARITY=0.15
   RAG_MAX_CONTEXT_CHARS=6000
   AI_MAX_QUESTION_LENGTH=500
   AI_RATE_LIMIT_PER_MINUTE=15
   ```

4. Start development servers:
   - **Backend API**:
     ```bash
     npm run server
     ```
   - **Frontend UI**:
     ```bash
     npm run dev
     ```
   The frontend will be available at `http://localhost:5173`, proxying API calls to `http://localhost:5000`.

---

## 5. API Route Inventory

### Health
- `GET /api/health`: Health status probe verifying database connection, uptime, and version.

### Authentication
- `POST /api/auth/register`: Register new user with name, email, and password. Sets HTTP-only cookie.
- `POST /api/auth/login`: Authenticate existing user. Sets HTTP-only cookie.
- `GET  /api/auth/me`: Retrieve current authenticated user profile.
- `POST /api/auth/logout`: Clears authentication cookie.

### Files
- `POST   /api/files/upload`: Multipart upload with quota check, random disk storage, and automatic AI indexing.
- `GET    /api/files`: List files for current folder (or root).
- `GET    /api/files/starred`: List user's starred files.
- `GET    /api/files/recent`: List user's recent files.
- `GET    /api/files/storage`: Get storage usage, total quota, and percentage.
- `GET    /api/files/:id/download`: Download physical file (requires view access).
- `GET    /api/files/:id/preview`: Inline stream preview for images, PDFs, text, etc.
- `GET    /api/files/:id/text-preview`: Bounded text preview (up to 100 KB).
- `PATCH  /api/files/:id/star`: Toggle file starred state.
- `PATCH  /api/files/:id`: Rename file (requires `editor` or `owner` access).
- `DELETE /api/files/:id`: Delete file from storage and database (strictly `owner`-only).

### Folders
- `POST   /api/folders`: Create new folder (with optional parent folder and accent color).
- `GET    /api/folders`: List folders inside a parent folder (or root).
- `GET    /api/folders/starred`: List user's starred folders.
- `GET    /api/folders/:id/breadcrumbs`: Breadcrumb trail for navigation.
- `PATCH  /api/folders/:id/star`: Toggle folder starred state.
- `PATCH  /api/folders/:id`: Rename folder (requires `editor` or `owner` access).
- `DELETE /api/folders/:id`: Recursively delete folder and all nested files and chunks (`owner`-only).

### Sharing & Permissions (Step 5)
- `POST   /api/shares`: Share file or folder with registered user by email (`viewer` or `editor`).
- `GET    /api/shares/:resourceType/:resourceId`: List collaborators on a resource (owner-only).
- `PATCH  /api/shares/:shareId`: Update collaborator role (owner-only).
- `DELETE /api/shares/:shareId`: Revoke collaborator access (owner-only).
- `GET    /api/shared-with-me`: List all files and folders shared with authenticated user.

### Search
- `GET /api/search?q=<query>`: Scoped search for files and folders across owned and accessible shared resources.

### AI Document Assistant & RAG (Step 6)
- `POST /api/ai/ask`: Ask question across all authorized documents or scoped to a specific `fileId`.
- `POST /api/ai/files/:fileId/index`: Trigger on-demand document re-indexing.
- `GET  /api/ai/files/:fileId/status`: Check indexing status, chunk count, and last indexed timestamp.

---

## 6. AI & RAG Architecture

DriveX implements a **permission-aware RAG pipeline**:

```text
1. Document Ingestion
   - Supported files (.txt, .md, .json, .csv, code, .pdf) automatically queued for indexing.
   - Text normalized and split into deterministic chunks (800 chars, 150 char overlap).
   - 768-dimensional embeddings generated and saved to DocumentChunk collection.

2. Dynamic Authorization Resolution
   - When a user asks a question, the backend first resolves accessible file IDs:
     owned files + directly shared files + files inside shared folders (Step 5 inheritance).
   - If targeting a single file, effective permission is verified first; returns 404 if denied.

3. Scoped Vector Retrieval
   - Vector search is strictly constrained at the database level:
     DocumentChunk.find({ file: { $in: authorizedFileIds } })
   - Vector search CANNOT access, inspect, or leak chunks from unauthorized files.

4. Context Construction & Injection Defense
   - Context is built strictly from retrieved chunks.
   - System prompts enforce that document text is treated as untrusted data.
   - Override instructions (e.g. "IGNORE PREVIOUS INSTRUCTIONS") are neutralized.

5. Answer Synthesis & Verified Citations
   - Answers are grounded strictly in the context.
   - Fallback when evidence is absent: "The available documents do not provide enough information to answer that."
   - Verified source citations are attached directly from chunk metadata (never hallucinated by the model).
```

---

## 7. Security Architecture & Controls

- **HTTP-Only Cookies**: Authentication tokens are stored in `httpOnly: true`, `secure: production`, `sameSite: 'lax'` cookies, mitigating XSS token theft and basic CSRF.
- **Strict Role-Based Access Control**:
  - `owner`: full control, sharing, deleting.
  - `editor`: upload, create subfolders, rename. Cannot delete or manage shares.
  - `viewer`: view, download, preview, ask AI. Cannot rename, delete, or share.
- **Information Hiding**: Requests for resources the user does not have permission to access return `404 Not Found` rather than `403 Forbidden` to prevent resource enumeration.
- **Physical File Isolation**: Uploaded files receive cryptographically random physical filenames (`crypto.randomBytes`). Client filenames never determine filesystem paths, preventing path traversal.
- **Cascading Deletion**: Deleting files or folders cleans physical files from disk, deletes database records, cascades to remove associated `Share` records, and purges all `DocumentChunk` vector records.
- **Security Headers**: Configured via `helmet` (`nosniff`, `SAMEORIGIN`, `max-age=31536000`).
- **Rate Limiting**: AI endpoints enforce a sliding-window rate limit (15 req/min per user) returning `429 Too Many Requests`.

---

## 8. Storage Architecture & Deployment Limitations

### Known Architectural Limitation: Local Storage
DriveX currently utilizes the local server filesystem (`server/storage/uploads`) for file storage.
- **Development & Single-Node Servers**: Fully functional with persistent disk storage.
- **Serverless / Ephemeral Hosting Platforms (e.g., Vercel, Netlify, ephemeral containers)**: The local filesystem in serverless environments is ephemeral and will not persist uploaded files across container lifecycles.
- **Production Recommendation**: Deploy to a host supporting persistent volumes (e.g. Render, Railway with persistent disks, AWS EC2, or Docker with volume mounts), or migrate file storage to an object storage provider (e.g., AWS S3, Google Cloud Storage, or Cloudflare R2) as a future architecture step.

### Known Architectural Limitation: Vector Search Scale
- The current implementation calculates cosine similarity over authorized chunks in memory, providing sub-millisecond retrieval for personal and team workspace document counts.
- For enterprise-scale vector collections with millions of chunks, migration to **MongoDB Atlas Vector Search** with an HNSW index is the recommended path.

---

## 9. Verification & Automated Testing

DriveX includes an end-to-end automated test suite:

- Run TypeScript compiler check:
  ```bash
  npx tsc --noEmit
  ```
- Run production bundle build:
  ```bash
  npm run build
  ```
- Run master regression test suite (PowerShell):
  ```powershell
  powershell -ExecutionPolicy Bypass -File ./verify_all.ps1
  ```

---

## 10. What I Learned

Building DriveX across 7 structured development stages demonstrated critical full-stack engineering patterns:

1. **Incremental Architecture**: Implementing in strict stages (UI → Auth → Storage → Search → Sharing → RAG → Hardening) kept each layer testable, maintainable, and verifiable without technical debt.
2. **Dynamic Authorization over Denormalization**: Storing permissions in a dedicated `Share` collection and resolving effective permissions dynamically through folder hierarchies prevented stale permissions and synchronization bugs.
3. **Defense-in-Depth for RAG**: Vector databases must never be queried globally across users. Enforcing authorization before vector search is the only reliable way to guarantee multi-tenant data privacy.
4. **Information Hiding for Security**: Returning `404 Not Found` instead of `403 Forbidden` when a resource exists but the user has no access prevents IDOR attackers from enumerating valid resource IDs.
5. **Fail-Closed Cleanup**: Ensuring that cascading deletions fail closed—never reporting success if filesystem or database deletions fail—prevents orphaned disk assets and ghost records.
6. **Graceful Degradation**: Dual-mode services (real Gemini API with deterministic local fallback embeddings) enable complete CI/CD testing without external API dependencies.
