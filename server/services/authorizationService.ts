import { isValidId } from '../config/db.js';
import { FileModel, IFileDocument } from '../models/File.js';
import { Folder, IFolderDocument } from '../models/Folder.js';
import { Share } from '../models/Share.js';

export type EffectivePermission = 'owner' | 'editor' | 'viewer' | 'none';

const ROLE_PRIORITY: Record<EffectivePermission, number> = {
  owner: 3,
  editor: 2,
  viewer: 1,
  none: 0,
};

/**
 * Compare two permissions and return the stronger one
 * Priority: owner > editor > viewer > none
 */
export function getStrongerPermission(
  p1: EffectivePermission,
  p2: EffectivePermission
): EffectivePermission {
  return ROLE_PRIORITY[p1] >= ROLE_PRIORITY[p2] ? p1 : p2;
}

/**
 * Check if the actual permission satisfies the required role
 */
export function hasPermission(
  actual: EffectivePermission,
  required: 'viewer' | 'editor' | 'owner'
): boolean {
  return ROLE_PRIORITY[actual] >= ROLE_PRIORITY[required];
}

export interface FolderPermissionResult {
  permission: EffectivePermission;
  folder?: IFolderDocument;
  inheritedFromFolderId?: string;
}

export interface FilePermissionResult {
  permission: EffectivePermission;
  file?: IFileDocument;
  inheritedFromFolderId?: string;
}

/**
 * Calculate effective permission for a folder
 * Evaluates: Ownership -> Direct Folder Share -> Ancestor Folder Shares
 */
export async function getEffectiveFolderPermission(
  userId: string,
  folderId: string
): Promise<FolderPermissionResult> {
  if (!isValidId(folderId)) {
    return { permission: 'none' };
  }

  const folder = await Folder.findById(folderId);
  if (!folder) {
    return { permission: 'none' };
  }

  // Rule 1: Owner wins
  if (folder.owner === userId) {
    return { permission: 'owner', folder };
  }

  // Rule 2: Direct folder share
  const directShare = await Share.findOne('folder', folder._id, userId);
  let effective: EffectivePermission = directShare ? directShare.role : 'none';

  // Rule 3: Inspect ancestor folders for inherited folder shares
  let currentParentId = folder.parentFolder;
  const visited = new Set<string>([folder._id]);
  let inheritedFromFolderId: string | undefined = undefined;

  while (currentParentId) {
    if (visited.has(currentParentId)) {
      // Prevent cyclic recursion
      break;
    }
    visited.add(currentParentId);

    const ancestor = await Folder.findById(currentParentId);
    if (!ancestor) break;

    // If user owns an ancestor folder, they inherit full owner access over this subfolder
    if (ancestor.owner === userId) {
      effective = getStrongerPermission(effective, 'owner');
      return { permission: effective, folder, inheritedFromFolderId: ancestor._id };
    }

    // Check if ancestor is shared with this user
    const ancestorShare = await Share.findOne('folder', ancestor._id, userId);
    if (ancestorShare) {
      const prevEffective: EffectivePermission = effective;
      effective = getStrongerPermission(effective, ancestorShare.role);
      if (effective !== prevEffective) {
        inheritedFromFolderId = ancestor._id;
      }
    }

    currentParentId = ancestor.parentFolder;
  }

  return {
    permission: effective,
    folder,
    inheritedFromFolderId: directShare ? folder._id : inheritedFromFolderId,
  };
}

/**
 * Calculate effective permission for a file
 * Evaluates: Ownership -> Direct File Share -> Parent Folder Inheritance
 */
export async function getEffectiveFilePermission(
  userId: string,
  fileId: string
): Promise<FilePermissionResult> {
  if (!isValidId(fileId)) {
    return { permission: 'none' };
  }

  const file = await FileModel.findById(fileId);
  if (!file) {
    return { permission: 'none' };
  }

  // Rule 1: Owner wins
  if (file.owner === userId) {
    return { permission: 'owner', file };
  }

  // Rule 2: Direct file share
  const directShare = await Share.findOne('file', file._id, userId);
  let effective: EffectivePermission = directShare ? directShare.role : 'none';

  // Rule 3 & 4: Parent folder inheritance (stronger permission wins)
  let inheritedFromFolderId: string | undefined = undefined;
  if (file.folder) {
    const folderResult = await getEffectiveFolderPermission(userId, file.folder);
    const prevEffective: EffectivePermission = effective;
    effective = getStrongerPermission(effective, folderResult.permission);
    if (effective !== prevEffective) {
      inheritedFromFolderId = folderResult.inheritedFromFolderId || file.folder;
    }
  }

  return {
    permission: effective,
    file,
    inheritedFromFolderId,
  };
}

/**
 * Helper to collect all folder IDs accessible to a user (owned + shared directly + shared via ancestors)
 */
export async function getAccessibleFolderIds(userId: string): Promise<string[]> {
  // 1. All owned folders
  const ownedFolders = await Folder.findByOwner(userId);
  const accessibleSet = new Set<string>(ownedFolders.map((f) => f._id));

  // 2. All directly shared folders
  const sharedFolders = await Share.findByRecipientAndType(userId, 'folder');

  const queue: string[] = [];
  for (const s of sharedFolders) {
    if (!accessibleSet.has(s.resourceId)) {
      accessibleSet.add(s.resourceId);
      queue.push(s.resourceId);
    }
  }

  // 3. Subfolders of directly shared folders (inheritance)
  while (queue.length > 0) {
    const parentId = queue.shift()!;
    const children = await Folder.findByParent(parentId);
    for (const child of children) {
      if (!accessibleSet.has(child._id)) {
        accessibleSet.add(child._id);
        queue.push(child._id);
      }
    }
  }

  return Array.from(accessibleSet);
}
