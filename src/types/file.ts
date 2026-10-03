import { FileExtension } from './drive';

export interface DriveFolder {
  id: string;
  name: string;
  parentFolderId: string | null;
  itemCount: number;
  color?: string;
  createdAt: string;
  updatedAt: string;
  isStarred?: boolean;
}

export interface DriveFile {
  id: string;
  name: string;
  folderId: string | null;
  mimeType: string;
  size: number;
  formattedSize: string;
  createdAt: string;
  updatedAt: string;
  extension: FileExtension;
  isStarred?: boolean;
  owner?: {
    name: string;
    email: string;
  };
  aiStatus?: 'not_supported' | 'pending' | 'indexed' | 'failed';
  aiIndexedAt?: string | null;
  aiError?: string | null;
  chunkCount?: number;
}

export interface FolderListResponse {
  folders: DriveFolder[];
}

export interface FileListResponse {
  files: DriveFile[];
}

export interface FolderResponse {
  folder: DriveFolder;
}

export interface FileUploadResponse {
  file: DriveFile;
}

export interface BreadcrumbItem {
  id: string | null; // null represents "My Drive" root
  name: string;
}

export interface StorageUsageResponse {
  storage: {
    usedBytes: number;
    totalBytes: number;
    formattedUsed: string;
    formattedTotal: string;
    percentage: number;
  };
}

export interface SearchResult {
  query: string;
  files: DriveFile[];
  folders: DriveFolder[];
  total: number;
}

export interface TextPreviewResponse {
  content: string;
  isTruncated: boolean;
  totalBytes: number;
  mimeType: string;
}

/**
 * Determine FileExtension helper
 */
export const getFileExtension = (filename: string): FileExtension => {
  const ext = filename.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'pdf': return 'pdf';
    case 'docx':
    case 'doc': return 'docx';
    case 'xlsx':
    case 'xls': return 'xlsx';
    case 'pptx':
    case 'ppt': return 'pptx';
    case 'java': return 'java';
    case 'py': return 'py';
    case 'js': return 'js';
    case 'ts': return 'ts';
    case 'png': return 'png';
    case 'jpg':
    case 'jpeg': return 'jpg';
    case 'mp4': return 'mp4';
    case 'zip': return 'zip';
    case 'txt': return 'txt';
    default: return 'other';
  }
};
