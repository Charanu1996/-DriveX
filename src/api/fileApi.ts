import { DriveFile, FileListResponse, FileUploadResponse, StorageUsageResponse, getFileExtension } from '../types/file';
import { getAuthHeaders, getAuthToken } from './authToken';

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

export const fileApi = {
  /**
   * Fetch files for folder (or root if null/omitted)
   */
  async getFiles(folderId?: string | null): Promise<DriveFile[]> {
    const query = folderId ? `?folderId=${encodeURIComponent(folderId)}` : '';
    const res = await request<FileListResponse>(`/api/files${query}`);
    return res.files.map((f) => ({
      ...f,
      extension: getFileExtension(f.name),
    }));
  },

  /**
   * Upload multiple files (up to 3, strictly < 3 MB each) with progress tracking
   */
  uploadFiles(
    files: File[],
    folderId?: string | null,
    onProgress?: (percent: number) => void
  ): Promise<DriveFile[]> {
    return new Promise((resolve, reject) => {
      if (!files || files.length === 0) {
        return reject(new ApiError('No file provided', 400));
      }
      if (files.length > 3) {
        return reject(new ApiError('Maximum 3 files can be uploaded at once.', 400));
      }
      const MAX_FILE_SIZE_BYTES = 3 * 1024 * 1024;
      for (const f of files) {
        if (f.size >= MAX_FILE_SIZE_BYTES) {
          return reject(new ApiError('Each file must be smaller than 3 MB.', 413));
        }
      }

      const url = `${API_BASE_URL}/api/files/upload`;
      const formData = new FormData();
      for (const file of files) {
        formData.append('files', file);
      }
      if (folderId) {
        formData.append('folderId', folderId);
      }

      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      xhr.withCredentials = true; // Send HTTP-only cookie
      const token = getAuthToken();
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }

      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const percentComplete = Math.round((event.loaded / event.total) * 100);
            onProgress(percentComplete);
          }
        };
      }

      xhr.onload = () => {
        try {
          const res = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) {
            const fileList: any[] = res.files || (res.file ? [res.file] : []);
            const uploadedFiles: DriveFile[] = fileList.map((f: any) => ({
              ...f,
              extension: getFileExtension(f.name),
            }));
            resolve(uploadedFiles);
          } else {
            reject(new ApiError(res.message || 'Upload failed', xhr.status));
          }
        } catch (_err) {
          reject(new ApiError(`Upload error (status ${xhr.status})`, xhr.status));
        }
      };

      xhr.onerror = () => {
        reject(new ApiError('Network error during file upload', 0));
      };

      xhr.send(formData);
    });
  },

  /**
   * Upload single file using multipart/form-data
   */
  async uploadFile(
    file: File,
    folderId?: string | null,
    onProgress?: (percent: number) => void
  ): Promise<DriveFile> {
    const files = await this.uploadFiles([file], folderId, onProgress);
    return files[0];
  },

  /**
   * Download file directly to user device
   */
  async downloadFile(id: string, filename: string): Promise<void> {
    const url = `${API_BASE_URL}/api/files/${id}/download`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: getAuthHeaders(),
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new ApiError(errorData.message || 'Failed to download file', response.status);
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err: any) {
      if (err instanceof ApiError) throw err;
      throw new ApiError('Download failed. Please try again.', 0);
    }
  },

  /**
   * Rename file
   */
  async renameFile(id: string, name: string): Promise<DriveFile> {
    const res = await request<FileUploadResponse>(`/api/files/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    });
    return {
      ...res.file,
      extension: getFileExtension(res.file.name),
    };
  },

  /**
   * Delete file
   */
  async deleteFile(id: string): Promise<{ message: string }> {
    return request<{ message: string }>(`/api/files/${id}`, {
      method: 'DELETE',
    });
  },

  /**
   * Fetch current storage usage
   */
  async getStorageUsage(): Promise<StorageUsageResponse['storage']> {
    const res = await request<StorageUsageResponse>('/api/files/storage');
    return res.storage;
  },

  /**
   * Toggle star status for a file
   */
  async toggleStar(id: string, starred?: boolean): Promise<DriveFile> {
    const res = await request<FileUploadResponse>(`/api/files/${id}/star`, {
      method: 'PATCH',
      body: JSON.stringify(typeof starred === 'boolean' ? { starred } : {}),
    });
    return {
      ...res.file,
      extension: getFileExtension(res.file.name),
    };
  },

  /**
   * Fetch all starred files for the user
   */
  async getStarred(): Promise<DriveFile[]> {
    const res = await request<FileListResponse>('/api/files/starred');
    return res.files.map((f) => ({
      ...f,
      extension: getFileExtension(f.name),
    }));
  },

  /**
   * Fetch recently modified or created files
   */
  async getRecent(): Promise<DriveFile[]> {
    const res = await request<FileListResponse>('/api/files/recent');
    return res.files.map((f) => ({
      ...f,
      extension: getFileExtension(f.name),
    }));
  },

  /**
   * Get preview blob object URL with authenticated session
   */
  async getPreviewBlobUrl(id: string): Promise<{ url: string; mimeType: string; revoke: () => void }> {
    const previewUrl = `${API_BASE_URL}/api/files/${id}/preview`;
    const response = await fetch(previewUrl, {
      method: 'GET',
      headers: getAuthHeaders(),
      credentials: 'include',
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(errorData.message || 'Failed to load preview', response.status);
    }

    const mimeType = response.headers.get('content-type') || 'application/octet-stream';
    const blob = await response.blob();
    const objectUrl = window.URL.createObjectURL(blob);

    return {
      url: objectUrl,
      mimeType,
      revoke: () => window.URL.revokeObjectURL(objectUrl),
    };
  },

  /**
   * Fetch bounded text content for preview (up to 100 KB)
   */
  async getTextPreview(id: string): Promise<{ content: string; isTruncated: boolean; totalBytes: number; mimeType: string }> {
    return request<{ content: string; isTruncated: boolean; totalBytes: number; mimeType: string }>(
      `/api/files/${id}/text-preview`
    );
  },
};
