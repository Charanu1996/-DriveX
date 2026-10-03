export type FileExtension = 
  | 'pdf' 
  | 'docx' 
  | 'doc' 
  | 'xlsx' 
  | 'pptx' 
  | 'java' 
  | 'py' 
  | 'js' 
  | 'ts' 
  | 'png' 
  | 'jpg' 
  | 'mp4' 
  | 'zip' 
  | 'txt'
  | 'other';

export interface FolderItem {
  id: string;
  name: string;
  itemCount: number;
  color?: string;
  updatedAt: string;
  isStarred: boolean;
  parentId?: string | null;
  role?: 'owner' | 'editor' | 'viewer';
  shareId?: string;
  sharedAt?: string;
  owner?: {
    id?: string;
    name: string;
    avatarUrl?: string;
    email: string;
  };
}

export interface FileItem {
  id: string;
  name: string;
  extension: FileExtension;
  size: number; // in bytes
  formattedSize: string;
  updatedAt: string;
  isStarred: boolean;
  folderId?: string | null;
  mimeType?: string;
  role?: 'owner' | 'editor' | 'viewer';
  shareId?: string;
  sharedAt?: string;
  owner: {
    id?: string;
    name: string;
    avatarUrl?: string;
    email: string;
  };
  aiStatus?: 'not_supported' | 'pending' | 'indexed' | 'failed';
  aiIndexedAt?: string | null;
  aiError?: string | null;
  chunkCount?: number;
}

export interface StorageInfo {
  usedBytes: number;
  totalBytes: number;
  formattedUsed: string;
  formattedTotal: string;
  percentage: number;
}

export type ViewMode = 'grid' | 'list';

export type SortField = 'name' | 'date' | 'size' | 'type';
export type SortOrder = 'asc' | 'desc';

export interface SortOption {
  field: SortField;
  order: SortOrder;
}

export type NavCategory = 'my-drive' | 'shared-with-me' | 'recent' | 'starred' | 'trash' | 'storage';

export type UIState = 'normal' | 'loading' | 'empty' | 'error';
