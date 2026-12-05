import { ShareDetailResponse, ShareItem, ShareRole, ShareResourceType } from '../types/share';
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

export const shareApi = {
  /**
   * Get all active shares on a resource along with owner info
   */
  async getShares(resourceType: ShareResourceType, resourceId: string): Promise<ShareDetailResponse> {
    return request<ShareDetailResponse>(`/api/shares/${resourceType}/${resourceId}`);
  },

  /**
   * Share a file or folder with a registered user by email
   */
  async createShare(
    resourceType: ShareResourceType,
    resourceId: string,
    email: string,
    role: ShareRole
  ): Promise<{ share: ShareItem; message: string }> {
    return request<{ share: ShareItem; message: string }>('/api/shares', {
      method: 'POST',
      body: JSON.stringify({ resourceType, resourceId, email, role }),
    });
  },

  /**
   * Update the role of an existing share
   */
  async updateShare(
    shareId: string,
    role: ShareRole
  ): Promise<{ share: ShareItem; message: string }> {
    return request<{ share: ShareItem; message: string }>(`/api/shares/${shareId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  /**
   * Revoke/delete a share
   */
  async deleteShare(shareId: string): Promise<{ message: string }> {
    return request<{ message: string }>(`/api/shares/${shareId}`, {
      method: 'DELETE',
    });
  },

  /**
   * List all files and folders shared with the authenticated user
   */
  async getSharedWithMe(): Promise<{ files: any[]; folders: any[] }> {
    return request<{ files: any[]; folders: any[] }>('/api/shared-with-me');
  },
};
