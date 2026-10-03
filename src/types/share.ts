export type ShareRole = 'viewer' | 'editor';
export type ShareResourceType = 'file' | 'folder';

export interface ShareUser {
  id: string;
  name: string;
  email: string;
}

export interface ShareItem {
  id: string;
  resourceType: ShareResourceType;
  resourceId: string;
  role: ShareRole;
  sharedWith: ShareUser | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ShareDetailResponse {
  resourceType: ShareResourceType;
  resourceId: string;
  resourceName: string;
  owner: ShareUser;
  shares: ShareItem[];
}

export interface CreateSharePayload {
  resourceType: ShareResourceType;
  resourceId: string;
  email: string;
  role: ShareRole;
}
