import { DriveFolder, FolderListResponse, FolderResponse, BreadcrumbItem } from '../types/file';
import { getAuthHeaders } from './authToken';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  
  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeaders(),
    ...(options.headers || {}),
  };

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new ApiError(data.message || `Request failed with status ${response.status}`, response.status);
    }

    return data as T;
  } catch (err: any) {
    if (err instanceof ApiError) throw err;
    throw new ApiError('Unable to connect to DriveX server. Please check your connection.', 0);
  }
}

export const folderApi = {
  /**
   * Fetch folders for parent (or root if null/omitted)
   */
  async getFolders(parentFolderId?: string | null): Promise<DriveFolder[]> {
    const query = parentFolderId ? `?parentFolderId=${encodeURIComponent(parentFolderId)}` : '';
    const res = await request<FolderListResponse>(`/api/folders${query}`);
    return res.folders;
  },

  /**
   * Create a new folder
   */
  async createFolder(name: string, parentFolderId?: string | null): Promise<DriveFolder> {
    const res = await request<FolderResponse>('/api/folders', {
      method: 'POST',
      body: JSON.stringify({
        name,
        parentFolderId: parentFolderId || null,
      }),
    });
    return res.folder;
  },

  /**
   * Get folder breadcrumb hierarchy
   */
  async getBreadcrumbs(folderId: string): Promise<BreadcrumbItem[]> {
    const res = await request<{ breadcrumbs: BreadcrumbItem[] }>(`/api/folders/${folderId}/breadcrumbs`);
    return res.breadcrumbs;
  },

  /**
   * Rename folder
   */
  async renameFolder(id: string, name: string): Promise<DriveFolder> {
    const res = await request<FolderResponse>(`/api/folders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    });
    return res.folder;
  },

  /**
   * Delete folder (and all contents recursively)
   */
  async deleteFolder(id: string): Promise<{ message: string }> {
    return request<{ message: string }>(`/api/folders/${id}`, {
      method: 'DELETE',
    });
  },

  /**
   * Toggle star status for a folder
   */
  async toggleStar(id: string, starred?: boolean): Promise<DriveFolder> {
    const res = await request<FolderResponse>(`/api/folders/${id}/star`, {
      method: 'PATCH',
      body: JSON.stringify(typeof starred === 'boolean' ? { starred } : {}),
    });
    return res.folder;
  },

  /**
   * Fetch all starred folders for the user
   */
  async getStarred(): Promise<DriveFolder[]> {
    const res = await request<FolderListResponse>('/api/folders/starred');
    return res.folders;
  },
};

