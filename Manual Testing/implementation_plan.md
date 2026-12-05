# Implementation Plan - DriveX Stage 1: Frontend Foundation & UI Architecture

DriveX is a production-quality cloud storage web application inspired by Google Drive with our own modern UI, branding, and styling. This implementation plan outlines the creation of **Stage 1 (Frontend Foundation & UI)**, establishing a clean, componentized, responsive dashboard ready for future integration with authentication, database, storage services, and AI/RAG.

## User Review Required

> [!IMPORTANT]
> **Stage 1 Boundaries**: Per the project guidelines, no authentication, database, real file uploads, sharing logic, or AI/RAG features will be implemented in this stage. Everything is strictly driven by decoupled, strongly-typed mock data and interactive UI state.

> [!NOTE]
> We will use **Vite + React 18 + TypeScript + Tailwind CSS + Lucide Icons**. Lucide Icons provides Google-Drive-like crisp visual indicators for file types (PDF, Word, Code, Slide deck, etc.) and interface actions.

## Architecture & Component Breakdown

```
DriveX
├── src/
│   ├── types/
│   │   └── drive.ts            # Type definitions: DriveItem, FileItem, FolderItem, StorageInfo, ViewMode, SortField, etc.
│   ├── mock/
│   │   └── mockData.ts         # Realistic mock data for folders, files, storage metrics, and user profile
│   ├── components/
│   │   ├── common/
│   │   │   ├── StorageCard.tsx     # Storage gauge (e.g. 6.8 GB of 10 GB used)
│   │   │   ├── EmptyState.tsx      # Reusable empty placeholder for empty folders or search results
│   │   │   ├── LoadingSkeleton.tsx # Reusable skeleton loaders for files/folders
│   │   │   ├── ErrorState.tsx      # Reusable error display with retry trigger
│   │   │   └── FileTypeIcon.tsx    # Dynamic icon renderer based on file extension / mime type
│   │   ├── layout/
│   │   │   ├── AppShell.tsx        # Top-level shell handling sidebar drawer, responsive viewports
│   │   │   ├── Sidebar.tsx         # DriveX logo, + New button, Nav list (My Drive, Recent, Starred, Trash, Storage)
│   │   │   └── TopBar.tsx          # Branding, SearchBar, Help, Settings, Profile Avatar, Mobile Menu toggle
│   │   ├── navigation/
│   │   │   └── SearchBar.tsx       # Live client-side search input with keyboard shortcut hint
│   │   ├── dashboard/
│   │   │   ├── DashboardHeader.tsx # "My Drive" header, Action buttons (New Folder, Upload), View Toggle, Sort Menu
│   │   │   ├── FolderCard.tsx      # Folder tile with quick options and folder navigation
│   │   │   ├── FileCard.tsx        # File card for Grid view with preview area, size, date, star button
│   │   │   ├── FileGrid.tsx        # Responsive grid layout for folders and files
│   │   │   ├── FileList.tsx        # Table/list layout for folders and files
│   │   │   ├── ActionMenuModal.tsx # Interactive dialog for mock "+ New Folder" and "Upload" actions
│   │   │   └── StatePreviewSwitcher.tsx # Interactive development toolbar to toggle between Normal, Loading, Empty, and Error states
│   ├── App.tsx                     # Top-level application coordinator
│   ├── main.tsx                    # React DOM root entry
│   └── index.css                   # Tailwind CSS root directives & custom scrollbars
```

---

## Proposed Changes

### Project Scaffolding
- Initialize a fast, modern Vite + React + TypeScript application in `s:/DriveX`.
- Configure `tailwindcss`, `postcss`, `autoprefixer`, and configure Tailwind theme colors (e.g. DriveX royal blue, subtle surface grays, dark accents).
- Install `lucide-react` for consistent, accessible iconography.

### Data Models & Mock Data Layer
#### [NEW] `src/types/drive.ts`
- Define `FolderItem`: id, name, itemCount, color, updatedAt, isStarred
- Define `FileItem`: id, name, extension, size, formattedSize, updatedAt, isStarred, sharedWith, previewUrl
- Define `StorageInfo`: usedBytes, totalBytes, formattedUsed, formattedTotal, percentage
- Define `ViewMode`: `'grid' | 'list'`
- Define `SortOption`: `by` ('name' | 'date' | 'size') and `direction` ('asc' | 'desc')
- Define `NavCategory`: `'my-drive' | 'recent' | 'starred' | 'trash' | 'storage'`

#### [NEW] `src/mock/mockData.ts`
- Populate realistic folders: `College`, `Projects`, `Documents`, `Photos`.
- Populate realistic files: `DBMS Notes.pdf`, `Resume.pdf`, `Project Report.docx`, `Java Practice.java`, `Presentation.pptx`.
- Storage metrics: `6.8 GB of 10 GB used` (68%).

### Layout & Navigation Components
#### [NEW] `src/components/layout/AppShell.tsx`
- Layout with desktop sidebar (fixed/sticky) and mobile slide-over drawer with backdrop.
- Main content scrolling area ensuring responsive fluidity on mobile, tablet, laptop, and 4K desktop screens.

#### [NEW] `src/components/layout/Sidebar.tsx`
- Custom DriveX branding with gradient icon.
- Prominent `+ New` button with dropdown/modal triggering mock actions.
- Navigation links with active states, badge counters, and hover transitions:
  - My Drive
  - Recent
  - Starred
  - Trash
  - Storage
- Bottom-docked `StorageCard`.

#### [NEW] `src/components/layout/TopBar.tsx`
- Responsive bar containing mobile menu trigger, DriveX logo, integrated `SearchBar`, help icon with tooltip, settings icon, and user profile avatar with dropdown.

#### [NEW] `src/components/navigation/SearchBar.tsx`
- Search bar with instant mock search filtering, clear button, and shortcut badge (`Ctrl + K`).

### Dashboard & Item Views
#### [NEW] `src/components/dashboard/DashboardHeader.tsx`
- Dynamic page title according to navigation ("My Drive", etc.).
- Action buttons: "New Folder", "Upload File".
- Grid/List view toggle switch with smooth active states.
- Sort dropdown selector (Sort by Name, Date, Size).

#### [NEW] `src/components/dashboard/FolderCard.tsx`
- Folder card showing folder icon, name, item count, star toggle, and context menu.

#### [NEW] `src/components/dashboard/FileCard.tsx`
- Card layout for Grid view: distinct file extension badges/colors, filename, modification date, formatted size, and quick action buttons (star, options).

#### [NEW] `src/components/dashboard/FileGrid.tsx` & `src/components/dashboard/FileList.tsx`
- Grid view: multi-column responsive grid (1 col mobile, 2 col tablet, 3-4 col laptop, 5 col desktop).
- List view: clean tabular presentation with columns: Name, Owner/Sharing, Last Modified, File Size, Actions.

### Reusable UI States
#### [NEW] `src/components/common/StorageCard.tsx`
- Visual progress bar, percentage indicator, formatted stats (6.8 GB of 10 GB), and upgrade CTA.

#### [NEW] `src/components/common/EmptyState.tsx`
- Dynamic message and icon for empty folder, empty search results, or empty trash.

#### [NEW] `src/components/common/LoadingSkeleton.tsx`
- Pulsing animated skeleton cards and rows for files and folders to simulate realistic data loading.

#### [NEW] `src/components/common/ErrorState.tsx`
- Clean error banner/card with error message and a "Try Again" mock retry button.

#### [NEW] `src/components/dashboard/StatePreviewSwitcher.tsx`
- A subtle floating preview toolbar for development allowing instant preview of:
  - Normal State (Folders + Files)
  - Empty State
  - Loading State
  - Error State

---

## Verification Plan

### Automated Tests & Quality Checks
- Run TypeScript compile check: `npx tsc --noEmit`
- Run Vite production build: `npm run build` to guarantee zero bundling or type errors.

### Manual Verification
1. **Responsive Testing**:
   - Inspect desktop view (>= 1280px): Sidebar fully visible, grid layout with 4-5 columns.
   - Inspect laptop / tablet view (768px - 1024px): Responsive layout adjustments, collapsible sidebar.
   - Inspect mobile view (< 768px): Hamburger menu opens side drawer, search bar collapses/adapts, single/dual column cards.
2. **Interactive UI Features**:
   - Toggle between **Grid View** and **List View**.
   - Sort items by Name, Date, and Size.
   - Filter items using the live search bar.
   - Star/unstar mock files and folders.
   - Toggle through UI states: Normal, Loading, Empty, Error via the state switcher.
   - Click "+ New" / "New folder" / "Upload" to test responsive modal/notification feedback.
