import { SearchResult, getFileExtension } from '../types/file';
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

export const searchApi = {
  /**
   * Search user-owned files and folders
   */
  async searchDrive(query: string): Promise<SearchResult> {
    const trimmed = query.trim();
    if (!trimmed) {
      return {
        query: '',
        files: [],
        folders: [],
        total: 0,
      };
    }

    const url = `${API_BASE_URL}/api/search?q=${encodeURIComponent(trimmed)}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      credentials: 'include',
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new ApiError(data.message || 'Search failed', response.status);
    }

    return {
      query: data.query || trimmed,
      folders: data.folders || [],
      files: (data.files || []).map((f: any) => ({
        ...f,
        extension: getFileExtension(f.name),
      })),
      total: data.total ?? (data.files?.length || 0) + (data.folders?.length || 0),
    };
  },
};
