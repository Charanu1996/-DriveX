# Implementation Plan - DriveX Step 3: Real Files, Folders, Database & Storage

We are transitioning DriveX from mock dashboard data to real, user-owned files and folders stored in MongoDB and the local filesystem, protected by strict user authorization and ownership boundaries.

---

## User Review Required

> [!IMPORTANT]
> **Strict Boundaries for Step 3**:
> - Files and folders will be persisted in MongoDB with real owner IDs (`req.userId`).
> - Uploaded files will be stored in `server/storage/uploads/` using unique, sanitized filenames.
> - **No** sharing, permissions, public links, AI, RAG, S3/cloud storage, or payment systems will be introduced.
> - User isolation must be guaranteed on the backend: no user can access, rename, download, or delete another user's files or folders.

---

## Proposed Architecture & File Structure

```
DriveX/
├── server/
│   ├── config/
│   │   └── db.ts                # Existing MongoDB connection
│   ├── controllers/
│   │   ├── authController.ts    # Existing auth controller
│   │   ├── fileController.ts    # [NEW] uploadFile, getFiles, downloadFile, renameFile, deleteFile, getStorageUsage
│   │   └── folderController.ts  # [NEW] createFolder, getFolders, renameFolder, deleteFolder (recursive)
│   ├── middleware/
│   │   ├── authMiddleware.ts    # Existing HTTP-only cookie JWT verification
│   │   └── uploadMiddleware.ts  # [NEW] Multer disk storage, unique naming, file size limits
│   ├── models/
│   │   ├── User.ts              # Existing user schema
│   │   ├── File.ts              # [NEW] name, owner, folder, originalName, mimeType, size, storagePath
│   │   └── Folder.ts            # [NEW] name, owner, parentFolder
│   ├── routes/
│   │   ├── authRoutes.ts        # Existing auth routes
│   │   ├── fileRoutes.ts        # [NEW] /api/files routes
│   │   └── folderRoutes.ts      # [NEW] /api/folders routes
│   ├── storage/
│   │   └── uploads/             # [NEW] Local directory for physical file storage
│   ├── utils/
│   │   └── generateToken.ts     # Existing token generator
│   └── server.ts                # Updated to mount folderRoutes and fileRoutes
├── src/
│   ├── api/
│   │   ├── authApi.ts           # Existing auth API client
│   │   ├── fileApi.ts           # [NEW] API client for upload, list, download, rename, delete, storage
│   │   └── folderApi.ts         # [NEW] API client for create, list, rename, delete
│   ├── components/
│   │   ├── drive/
│   │   │   ├── DeleteConfirmModal.tsx # [NEW] Reusable confirmation dialog for files/folders
│   │   │   ├── RenameModal.tsx        # [NEW] Reusable rename dialog
│   │   │   └── FileUploadModal.tsx    # [NEW] Real multipart file upload with progress indicator
│   │   ├── dashboard/
│   │   │   ├── DashboardHeader.tsx    # Updated to render breadcrumb navigation
│   │   │   ├── FolderCard.tsx         # Updated for real open, rename, and delete actions
│   │   │   ├── FileCard.tsx           # Updated for real download, rename, and delete actions
│   │   │   ├── FileGrid.tsx           # Updated props for real operations
│   │   │   └── FileList.tsx           # Updated props for real operations
│   │   └── layout/
│   │       ├── AppShell.tsx           # Preserved shell
│   │       ├── Sidebar.tsx            # Pinned storage reflects real usage
│   │       └── TopBar.tsx             # Preserved top bar with user profile
│   ├── types/
│   │   ├── auth.ts              # Existing auth types
│   │   ├── drive.ts             # Updated drive item interfaces with owner references
│   │   └── file.ts              # [NEW] FileItem, FolderItem, StorageInfo, Breadcrumb interfaces
│   ├── App.tsx                  # Replaced mock state with real API calls, folder navigation, and storage
│   └── main.tsx                 # Preserved mount
├── .env                         # Updated with MAX_FILE_SIZE_MB, STORAGE_QUOTA_GB, UPLOAD_DIR
└── .env.example                 # Updated template
```

---

## Detailed Implementation Steps

### 1. Database Models

#### `server/models/Folder.ts`
- Fields:
  - `name`: String, required, trim, minlength: 1, maxlength: 100.
  - `owner`: Schema.Types.ObjectId, ref: `'User'`, required, indexed.
  - `parentFolder`: Schema.Types.ObjectId, ref: `'Folder'`, default: `null`, indexed.
  - Timestamps: `createdAt`, `updatedAt`.
- Index: Compound index on `{ owner: 1, parentFolder: 1 }` for fast listing.
- Safe serialization via `toJSON` transform (converts `_id` to `id`, deletes `__v`).

#### `server/models/File.ts`
- Fields:
  - `name`: String, required, trim (displayed name).
  - `owner`: Schema.Types.ObjectId, ref: `'User'`, required, indexed.
  - `folder`: Schema.Types.ObjectId, ref: `'Folder'`, default: `null`, indexed.
  - `originalName`: String, required.
  - `mimeType`: String, required.
  - `size`: Number, required (bytes).
  - `storagePath`: String, required (server path on disk).
  - Timestamps: `createdAt`, `updatedAt`.
- Index: Compound index on `{ owner: 1, folder: 1 }`.
- Safe serialization: hides `storagePath` and `__v` from standard JSON responses.

---

### 2. Storage & Upload Middleware (`server/middleware/uploadMiddleware.ts`)

- Storage directory: `server/storage/uploads/` (auto-created on startup if it doesn't exist).
- Multer disk storage configuration:
  - Generates secure unique filename: `${Date.now()}-${crypto.randomUUID()}${ext}`.
  - Limits file size using `process.env.MAX_FILE_SIZE_MB` (default: 20 MB).
- Error handling: catches `LIMIT_FILE_SIZE` and returns clean 413 response.

---

### 3. Folder Controller & Routes (`server/controllers/folderController.ts`)

- `createFolder`:
  - Validates `name` (trimmed, non-empty).
  - If `parentFolderId` is provided, verifies `Folder.findOne({ _id: parentFolderId, owner: req.userId })`. Returns 404/403 if invalid.
  - Creates folder with `owner: req.userId`, `parentFolder: parentFolderId || null`.
- `getFolders`:
  - Reads `parentFolderId` query param.
  - Queries `Folder.find({ owner: req.userId, parentFolder: parentFolderId || null })`.
  - For each folder, calculates child item count (subfolders + files) for UI display.
- `renameFolder`:
  - Verifies ownership (`_id` and `owner: req.userId`).
  - Updates `name`.
- `deleteFolder`:
  - Verifies ownership.
  - **Recursive deletion algorithm**:
    1. Collects all descendant folder IDs using depth-first / breadth-first search.
    2. Finds all files belonging to these folders (and the target folder) owned by `req.userId`.
    3. Deletes physical files from `server/storage/uploads/` using `fs.promises.unlink`.
    4. Deletes file documents from MongoDB using `File.deleteMany`.
    5. Deletes all descendant folders and the target folder using `Folder.deleteMany`.

---

### 4. File Controller & Routes (`server/controllers/fileController.ts`)

- `uploadFile`:
  - Uses `upload.single('file')`.
  - Validates file presence.
  - **Storage Quota Enforcement**:
    - Calculates the user's current storage usage (`sum(size)`).
    - If `currentUsage + req.file.size > userQuotaBytes`: immediately cleans up (unlinks) uploaded file and returns 413 "Storage quota exceeded".
  - If `folderId` provided, verifies target folder exists and is owned by `req.userId`.
  - If invalid folder: immediately cleans up uploaded physical file from disk and returns 404.
  - Saves file record to MongoDB. If DB save fails: unlinks physical file and returns 500.
- `getFiles`:
  - Reads `folderId` query param.
  - Queries `File.find({ owner: req.userId, folder: folderId || null })`.
- `downloadFile`:
  - Finds file by `_id` and `owner: req.userId`.
  - Verifies physical file exists on disk.
  - Sends file via `res.download(file.storagePath, file.name)`.
- `renameFile`:
  - Verifies ownership (`_id` and `owner: req.userId`).
  - Updates displayed `name`.
- `deleteFile`:
  - Finds file by `_id` and `owner: req.userId`.
  - Deletes physical file from disk via `fs.promises.unlink`.
  - Deletes record from MongoDB.
  - If physical file deletion fails, report error safely and do not report false success.
- `deleteFolder`:
  - Verifies ownership.
  - **Recursive deletion algorithm with safe failure handling**:
    1. Collects all descendant folder IDs.
    2. Finds all files belonging to these folders (and target folder) owned by `req.userId`.
    3. Deletes physical files from disk. If any physical deletion fails unexpectedly, handles the failure safely and aborts/returns error without reporting false success.
    4. Deletes file documents from MongoDB using `File.deleteMany`.
    5. Deletes all descendant folders and the target folder using `Folder.deleteMany`.
    6. Ensures errors are never swallowed; never report success when operations failed.
- `getStorageUsage`:
  - Aggregates `sum(size)` for all files where `owner: req.userId`.
  - Compares against `STORAGE_QUOTA_GB` (default: 10 GB).
  - Returns `{ usedBytes, totalBytes, formattedUsed, formattedTotal, percentage }`.

---

### 5. Frontend Integration & UI

1. **API Clients**:
   - `src/api/folderApi.ts`: `getFolders`, `createFolder`, `renameFolder`, `deleteFolder`.
   - `src/api/fileApi.ts`: `getFiles`, `uploadFile`, `downloadFile`, `renameFile`, `deleteFile`, `getStorageUsage`.
2. **Folder Navigation & Breadcrumbs**:
   - State in `App.tsx`: `currentFolderId: string | null`, `breadcrumbs: { id: string | null; name: string }[]`.
   - Clicking a folder appends to breadcrumbs and loads subfolder contents.
   - Breadcrumbs allow instant navigation to "My Drive" or any ancestor folder.
3. **Modals**:
   - `src/components/drive/FileUploadModal.tsx`: Real file picker with size validation, upload progress, and target folder display.
   - `src/components/drive/RenameModal.tsx`: Clean dialog for renaming files and folders.
   - `src/components/drive/DeleteConfirmModal.tsx`: Explicit confirmation dialog highlighting recursive deletion for folders.
4. **Storage Card**:
   - Pinned storage gauge in Sidebar and Dashboard dynamically displays real storage metrics.

---

## Verification & Testing Plan

### 1. Automated API Tests (PowerShell Script)
- **User A & User B Isolation**:
  - Register `userA` and `userB`.
  - `userA` creates folder `Folder A` and uploads `fileA.txt`.
  - `userB` creates folder `Folder B` and uploads `fileB.txt`.
  - Verify `userA` cannot see `Folder B` or `fileB.txt`.
  - Verify `userA` cannot download `fileB.txt` (404/403).
  - Verify `userA` cannot rename or delete `fileB.txt` or `Folder B` (404/403).
- **CRUD Operations**:
  - Test nested folder creation (`My Drive / Projects / Backend`).
  - Test file upload into root and into subfolder.
  - Test file download (verifying byte integrity).
  - Test folder and file rename.
  - Test recursive folder deletion (verifying physical files are removed from disk).
- **Storage Calculation**:
  - Verify storage usage matches exact uploaded file sizes.

### 2. Build & TypeScript Checks
- Run `npx tsc --noEmit` to ensure 0 type errors across server and frontend.
- Run `npm run build` to verify production bundling.
