import { useState, useMemo, useEffect, useCallback } from 'react';
import { AppShell } from './components/layout/AppShell';
import { DashboardHeader } from './components/dashboard/DashboardHeader';
import { FileGrid } from './components/dashboard/FileGrid';
import { FileList } from './components/dashboard/FileList';
import { EmptyState } from './components/common/EmptyState';
import { LoadingSkeleton } from './components/common/LoadingSkeleton';
import { ErrorState } from './components/common/ErrorState';
import { NewFolderModal } from './components/dashboard/NewFolderModal';
import { FileUploadModal } from './components/drive/FileUploadModal';
import { RenameModal } from './components/drive/RenameModal';
import { DeleteConfirmModal } from './components/drive/DeleteConfirmModal';
import { FilePreviewModal } from './components/preview/FilePreviewModal';
import { DetailsPanel } from './components/drive/DetailsPanel';
import { StatePreviewSwitcher } from './components/dashboard/StatePreviewSwitcher';
import { AIAssistantModal } from './components/ai/AIAssistantModal';
import { 
  ViewMode, 
  SortOption, 
  NavCategory, 
  UIState,
  StorageInfo
} from './types/drive';
import { DriveFolder, DriveFile, BreadcrumbItem, SearchResult } from './types/file';
import { SearchX, Trash2, Loader2, Users } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { LoginPage } from './components/auth/LoginPage';
import { RegisterPage } from './components/auth/RegisterPage';
import { folderApi } from './api/folderApi';
import { fileApi } from './api/fileApi';
import { searchApi } from './api/searchApi';
import { shareApi } from './api/shareApi';
import { ShareDialog } from './components/sharing/ShareDialog';

const DEFAULT_STORAGE: StorageInfo = {
  usedBytes: 0,
  totalBytes: 10737418240, // 10 GB
  formattedUsed: '0 B',
  formattedTotal: '10 GB',
  percentage: 0,
};

export function App() {
  const { user, loading: authLoading } = useAuth();
  const [authView, setAuthView] = useState<'login' | 'register'>('login');

  // Drive Navigation State
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([]);
  const [currentCategory, setCurrentCategory] = useState<NavCategory>('my-drive');

  // Sharing Modal State
  const [shareTarget, setShareTarget] = useState<{ item: DriveFolder | DriveFile; type: 'folder' | 'file' } | null>(null);

  // Real Database Data State
  const [folders, setFolders] = useState<DriveFolder[]>([]);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [storage, setStorage] = useState<StorageInfo>(DEFAULT_STORAGE);
  const [starredCount, setStarredCount] = useState<number>(0);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Search State with 350ms debounce
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  // View & Filter Controls State
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortOption, setSortOption] = useState<SortOption>({ field: 'name', order: 'asc' });

  // Modals & Panels State
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ item: DriveFolder | DriveFile; type: 'folder' | 'file' } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ item: DriveFolder | DriveFile; type: 'folder' | 'file' } | null>(null);
  const [previewFile, setPreviewFile] = useState<DriveFile | null>(null);
  const [detailsTarget, setDetailsTarget] = useState<{ item: DriveFolder | DriveFile; type: 'folder' | 'file' } | null>(null);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTargetFile, setAiTargetFile] = useState<DriveFile | null>(null);

  // Dev preview state
  const [uiState, setUiState] = useState<UIState>('normal');

  // Debounce search input by 350ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  /**
   * Refresh starred item count from server
   */
  const refreshStarredCount = useCallback(async () => {
    try {
      const [starredFolders, starredFiles] = await Promise.all([
        folderApi.getStarred(),
        fileApi.getStarred(),
      ]);
      setStarredCount(starredFolders.length + starredFiles.length);
    } catch (err) {
      console.error('Failed to refresh starred count:', err);
    }
  }, []);

  /**
   * Fetch drive contents based on active category and folderId
   */
  const fetchContents = useCallback(async (category: NavCategory, folderId: string | null) => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [storageInfo] = await Promise.all([
        fileApi.getStorageUsage(),
        refreshStarredCount(),
      ]);
      setStorage(storageInfo);

      if (category === 'my-drive') {
        const [fetchedFolders, fetchedFiles] = await Promise.all([
          folderApi.getFolders(folderId),
          fileApi.getFiles(folderId),
        ]);
        setFolders(fetchedFolders);
        setFiles(fetchedFiles);

        if (folderId) {
          const crumbs = await folderApi.getBreadcrumbs(folderId);
          setBreadcrumbs(crumbs);
        } else {
          setBreadcrumbs([]);
        }
      } else if (category === 'shared-with-me') {
        const sharedData = await shareApi.getSharedWithMe();
        setFolders(sharedData.folders || []);
        setFiles(sharedData.files || []);
        setBreadcrumbs([]);
      } else if (category === 'starred') {
        const [starredFolders, starredFiles] = await Promise.all([
          folderApi.getStarred(),
          fileApi.getStarred(),
        ]);
        setFolders(starredFolders);
        setFiles(starredFiles);
        setBreadcrumbs([]);
      } else if (category === 'recent') {
        const recentFiles = await fileApi.getRecent();
        setFolders([]);
        setFiles(recentFiles);
        setBreadcrumbs([]);
      } else {
        setFolders([]);
        setFiles([]);
        setBreadcrumbs([]);
      }
    } catch (err: any) {
      console.error('Error fetching drive contents:', err);
      setDataError(err.message || 'Failed to load Drive contents from server');
    } finally {
      setLoadingData(false);
    }
  }, [refreshStarredCount]);

  // Execute global search when debounced query changes
  useEffect(() => {
    const trimmed = debouncedSearchQuery.trim();
    if (!trimmed) {
      setSearchResults(null);
      setIsSearching(false);
      return;
    }

    let isSubscribed = true;
    setIsSearching(true);

    searchApi.searchDrive(trimmed)
      .then((results) => {
        if (isSubscribed) {
          setSearchResults(results);
        }
      })
      .catch((err) => {
        console.error('Search failed:', err);
      })
      .finally(() => {
        if (isSubscribed) {
          setIsSearching(false);
        }
      });

    return () => {
      isSubscribed = false;
    };
  }, [debouncedSearchQuery]);

  // Fetch when user is authenticated or category/folder changes
  useEffect(() => {
    if (user) {
      fetchContents(currentCategory, currentFolderId);
    }
  }, [user, currentCategory, currentFolderId, fetchContents]);

  // Handle folder navigation
  const handleOpenFolder = (folderId: string) => {
    setCurrentCategory('my-drive');
    setCurrentFolderId(folderId);
    setSearchQuery('');
  };

  const handleNavigateBreadcrumb = (targetFolderId: string | null) => {
    setCurrentCategory('my-drive');
    setCurrentFolderId(targetFolderId);
    setSearchQuery('');
  };

  const handleSelectCategory = (category: NavCategory) => {
    setCurrentCategory(category);
    setSearchQuery('');
    if (category === 'my-drive') {
      setCurrentFolderId(null);
    }
  };

  // Real Folder Actions
  const handleCreateFolder = async (name: string) => {
    await folderApi.createFolder(name, currentFolderId);
    await fetchContents(currentCategory, currentFolderId);
  };

  const handleRenameConfirm = async (newName: string) => {
    if (!renameTarget) return;
    if (renameTarget.type === 'folder') {
      const updated = await folderApi.renameFolder(renameTarget.item.id, newName);
      if (detailsTarget?.item.id === updated.id) {
        setDetailsTarget({ item: updated, type: 'folder' });
      }
    } else {
      const updated = await fileApi.renameFile(renameTarget.item.id, newName);
      if (detailsTarget?.item.id === updated.id) {
        setDetailsTarget({ item: updated, type: 'file' });
      }
    }
    await fetchContents(currentCategory, currentFolderId);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'folder') {
      await folderApi.deleteFolder(deleteTarget.item.id);
    } else {
      await fileApi.deleteFile(deleteTarget.item.id);
    }
    if (detailsTarget?.item.id === deleteTarget.item.id) {
      setDetailsTarget(null);
    }
    await fetchContents(currentCategory, currentFolderId);
  };

  // Real File Actions
  const handleUploadFiles = async (files: File[]) => {
    await fileApi.uploadFiles(files, currentFolderId);
    await fetchContents(currentCategory, currentFolderId);
  };

  const handleDownloadFile = async (file: DriveFile) => {
    await fileApi.downloadFile(file.id, file.name);
  };

  // Star toggle handlers (persists in backend store)
  const handleToggleStarFolder = async (folderId: string) => {
    try {
      const updated = await folderApi.toggleStar(folderId);
      // Update local state immediately
      setFolders((prev) => 
        currentCategory === 'starred'
          ? prev.filter((f) => f.id !== folderId)
          : prev.map((f) => (f.id === folderId ? { ...f, isStarred: updated.isStarred } : f))
      );
      if (detailsTarget?.item.id === folderId) {
        setDetailsTarget({ item: updated, type: 'folder' });
      }
      refreshStarredCount();
    } catch (err) {
      console.error('Failed to toggle star on folder:', err);
    }
  };

  const handleToggleStarFile = async (fileId: string) => {
    try {
      const updated = await fileApi.toggleStar(fileId);
      // Update local state immediately
      setFiles((prev) => 
        currentCategory === 'starred'
          ? prev.filter((f) => f.id !== fileId)
          : prev.map((f) => (f.id === fileId ? { ...f, isStarred: updated.isStarred } : f))
      );
      if (detailsTarget?.item.id === fileId) {
        setDetailsTarget({ item: updated, type: 'file' });
      }
      refreshStarredCount();
    } catch (err) {
      console.error('Failed to toggle star on file:', err);
    }
  };

  const handleToggleStarFromDetails = (id: string, type: 'file' | 'folder') => {
    if (type === 'folder') {
      handleToggleStarFolder(id);
    } else {
      handleToggleStarFile(id);
    }
  };

  // Compute active folders & files with sorting applied
  const { displayFolders, displayFiles, isSearchActive } = useMemo(() => {
    const isSearchingActive = Boolean(debouncedSearchQuery.trim() && searchResults !== null);

    const baseFolders = isSearchingActive ? searchResults!.folders : folders;
    const baseFiles = isSearchingActive ? searchResults!.files : files;

    // Apply sorting
    const sortedFolders = [...baseFolders].sort((a, b) => {
      const multiplier = sortOption.order === 'asc' ? 1 : -1;
      if (sortOption.field === 'name') {
        return multiplier * a.name.localeCompare(b.name);
      } else if (sortOption.field === 'size') {
        return multiplier * (a.itemCount - b.itemCount);
      } else if (sortOption.field === 'type') {
        return multiplier * a.name.localeCompare(b.name);
      } else {
        return multiplier * (a.updatedAt || a.createdAt).localeCompare(b.updatedAt || b.createdAt);
      }
    });

    const sortedFiles = [...baseFiles].sort((a, b) => {
      const multiplier = sortOption.order === 'asc' ? 1 : -1;
      if (sortOption.field === 'name') {
        return multiplier * a.name.localeCompare(b.name);
      } else if (sortOption.field === 'size') {
        return multiplier * (a.size - b.size);
      } else if (sortOption.field === 'type') {
        return multiplier * (a.extension || '').localeCompare(b.extension || '');
      } else {
        return multiplier * (a.updatedAt || a.createdAt).localeCompare(b.updatedAt || b.createdAt);
      }
    });

    return { 
      displayFolders: sortedFolders, 
      displayFiles: sortedFiles,
      isSearchActive: isSearchingActive 
    };
  }, [folders, files, debouncedSearchQuery, searchResults, sortOption]);

  const categoryTitles: Record<NavCategory, string> = {
    'my-drive': 'My Drive',
    'shared-with-me': 'Shared with me',
    'recent': 'Recent Files',
    'starred': 'Starred',
    'trash': 'Trash',
    'storage': 'Storage Overview',
  };

  const totalFilteredCount = displayFolders.length + displayFiles.length;
  const currentFolderName = breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1].name : 'My Drive';

  // 1. Session loading state
  if (authLoading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-50 gap-4">
        <img
          src="/drivex-logo.png"
          alt="DriveX"
          className="w-44 sm:w-52 h-auto object-contain animate-pulse"
        />
        <div className="flex items-center gap-2 text-slate-500 text-sm font-medium">
          <Loader2 size={16} className="animate-spin text-blue-600" />
          <span>Verifying DriveX session...</span>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated: render Login or Register
  if (!user) {
    return authView === 'login' ? (
      <LoginPage onSwitchToRegister={() => setAuthView('register')} />
    ) : (
      <RegisterPage onSwitchToLogin={() => setAuthView('login')} />
    );
  }

  const handleOpenAI = (file?: DriveFile) => {
    setAiTargetFile(file || null);
    setAiModalOpen(true);
  };

  const handleOpenFilePreviewById = (fileId: string) => {
    const found = files.find((f) => f.id === fileId);
    if (found) {
      setPreviewFile(found);
    }
  };

  // 3. Authenticated: render Protected DriveX Dashboard
  return (
    <AppShell
      currentCategory={currentCategory}
      onSelectCategory={handleSelectCategory}
      storage={storage}
      starredCount={starredCount}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onOpenNewFolder={() => setNewFolderOpen(true)}
      onOpenUpload={() => setUploadOpen(true)}
      onOpenAIAssistant={() => handleOpenAI()}
      rightPanel={
        <DetailsPanel
          isOpen={detailsTarget !== null}
          item={detailsTarget?.item || null}
          type={detailsTarget?.type || null}
          onClose={() => setDetailsTarget(null)}
          onDownloadFile={handleDownloadFile}
          onPreviewFile={(f) => setPreviewFile(f)}
          onOpenFolder={handleOpenFolder}
          onRename={(item, type) => setRenameTarget({ item, type })}
          onDelete={(item, type) => setDeleteTarget({ item, type })}
          onToggleStar={handleToggleStarFromDetails}
          onShare={(item, type) => setShareTarget({ item, type })}
          onAskAI={(f) => handleOpenAI(f)}
        />
      }
    >
      {/* Dashboard Top Header with Breadcrumbs */}
      <DashboardHeader
        title={isSearchActive ? `Search results for "${debouncedSearchQuery}"` : categoryTitles[currentCategory]}
        breadcrumbs={currentCategory === 'my-drive' && !isSearchActive ? breadcrumbs : undefined}
        onNavigateBreadcrumb={handleNavigateBreadcrumb}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        sortOption={sortOption}
        onSortChange={setSortOption}
        onOpenNewFolder={() => setNewFolderOpen(true)}
        onOpenUpload={() => setUploadOpen(true)}
        totalItems={totalFilteredCount}
      />

      {/* Main Content States */}
      {uiState === 'loading' || loadingData || isSearching ? (
        <LoadingSkeleton viewMode={viewMode} count={5} />
      ) : uiState === 'error' || dataError ? (
        <ErrorState 
          message={dataError || 'Encountered an error loading your Drive items.'}
          onRetry={() => fetchContents(currentCategory, currentFolderId)} 
        />
      ) : uiState === 'empty' || (totalFilteredCount === 0 && !isSearchActive) ? (
        <EmptyState
          title={
            currentCategory === 'trash'
              ? 'Trash is empty'
              : currentCategory === 'starred'
              ? 'No starred items'
              : currentCategory === 'recent'
              ? 'No recent files'
              : currentCategory === 'shared-with-me'
              ? 'No shared files'
              : breadcrumbs.length > 0
              ? 'This folder is empty'
              : 'Your Drive is empty'
          }
          description={
            currentCategory === 'trash'
              ? 'Items moved to the trash will show up here.'
              : currentCategory === 'starred'
              ? 'Star files or folders to quickly access them anytime.'
              : currentCategory === 'recent'
              ? 'Files you recently uploaded or modified will appear here.'
              : currentCategory === 'shared-with-me'
              ? 'Files and folders that other users share with you will appear here.'
              : 'Upload a file or create a folder to get started with DriveX.'
          }
          icon={currentCategory === 'trash' ? Trash2 : currentCategory === 'shared-with-me' ? Users : undefined}
          actionLabel={currentCategory === 'my-drive' ? 'Upload a file' : undefined}
          onAction={currentCategory === 'my-drive' ? () => setUploadOpen(true) : undefined}
        />
      ) : totalFilteredCount === 0 && isSearchActive ? (
        <EmptyState
          title={`No results for "${debouncedSearchQuery}"`}
          description="Check the spelling or try searching for another keyword or extension."
          icon={SearchX}
          actionLabel="Clear search"
          onAction={() => setSearchQuery('')}
        />
      ) : (
        /* Real Files & Folders in Grid or List View */
        viewMode === 'grid' ? (
          <FileGrid
            folders={displayFolders}
            files={displayFiles}
            onOpenFolder={handleOpenFolder}
            onRenameFolder={(f) => setRenameTarget({ item: f, type: 'folder' })}
            onDeleteFolder={(f) => setDeleteTarget({ item: f, type: 'folder' })}
            onDownloadFile={handleDownloadFile}
            onRenameFile={(f) => setRenameTarget({ item: f, type: 'file' })}
            onDeleteFile={(f) => setDeleteTarget({ item: f, type: 'file' })}
            onToggleStarFolder={handleToggleStarFolder}
            onToggleStarFile={handleToggleStarFile}
            onPreviewFile={(f) => setPreviewFile(f)}
            onViewDetailsItem={(item, type) => setDetailsTarget({ item, type })}
            onShareItem={(item, type) => setShareTarget({ item, type })}
          />
        ) : (
          <FileList
            folders={displayFolders}
            files={displayFiles}
            onOpenFolder={handleOpenFolder}
            onRenameFolder={(f) => setRenameTarget({ item: f, type: 'folder' })}
            onDeleteFolder={(f) => setDeleteTarget({ item: f, type: 'folder' })}
            onDownloadFile={handleDownloadFile}
            onRenameFile={(f) => setRenameTarget({ item: f, type: 'file' })}
            onDeleteFile={(f) => setDeleteTarget({ item: f, type: 'file' })}
            onToggleStarFolder={handleToggleStarFolder}
            onToggleStarFile={handleToggleStarFile}
            onPreviewFile={(f) => setPreviewFile(f)}
            onViewDetailsItem={(item, type) => setDetailsTarget({ item, type })}
            onShareItem={(item, type) => setShareTarget({ item, type })}
          />
        )
      )}

      {/* Real Modals */}
      <NewFolderModal
        isOpen={newFolderOpen}
        onClose={() => setNewFolderOpen(false)}
        onCreateFolder={handleCreateFolder}
      />

      <FileUploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUpload={handleUploadFiles}
        targetFolderName={currentFolderName}
      />

      <RenameModal
        isOpen={renameTarget !== null}
        onClose={() => setRenameTarget(null)}
        onRename={handleRenameConfirm}
        initialName={renameTarget?.item.name || ''}
        itemType={renameTarget?.type || 'file'}
      />

      <DeleteConfirmModal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title={`Delete ${deleteTarget?.type === 'folder' ? 'Folder' : 'File'}`}
        itemName={deleteTarget?.item.name || ''}
        isFolder={deleteTarget?.type === 'folder'}
      />

      {/* Real File Preview Modal */}
      <FilePreviewModal
        isOpen={previewFile !== null}
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onDownload={handleDownloadFile}
        onAskAI={(f) => handleOpenAI(f)}
      />

      {/* Real Share Dialog */}
      {shareTarget && (
        <ShareDialog
          isOpen={shareTarget !== null}
          onClose={() => setShareTarget(null)}
          resourceType={shareTarget.type}
          resourceId={shareTarget.item.id}
          resourceName={shareTarget.item.name}
          onShareUpdated={() => fetchContents(currentCategory, currentFolderId)}
        />
      )}

      {/* Real AI Document Assistant RAG Modal */}
      <AIAssistantModal
        isOpen={aiModalOpen}
        onClose={() => {
          setAiModalOpen(false);
          setAiTargetFile(null);
        }}
        targetFile={aiTargetFile}
        onClearTargetFile={() => setAiTargetFile(null)}
        onOpenFilePreview={handleOpenFilePreviewById}
      />

      {/* Dev-only state switcher: visible only when appending ?dev=true */}
      <StatePreviewSwitcher
        currentState={uiState}
        onStateChange={setUiState}
      />
    </AppShell>
  );
}

export default App;
