import mongoose, { Types } from 'mongoose';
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
  inheritedFromFolderId?: Types.ObjectId;
}

export interface FilePermissionResult {
  permission: EffectivePermission;
  file?: IFileDocument;
  inheritedFromFolderId?: Types.ObjectId;
}

/**
 * Calculate effective permission for a folder
 * Evaluates: Ownership -> Direct Folder Share -> Ancestor Folder Shares
 */
export async function getEffectiveFolderPermission(
  userId: string | Types.ObjectId,
  folderId: string | Types.ObjectId
): Promise<FolderPermissionResult> {
  const folderIdStr = folderId.toString();
  if (!mongoose.Types.ObjectId.isValid(folderIdStr)) {
    return { permission: 'none' };
  }

  const folder = await Folder.findById(folderIdStr);
  if (!folder) {
    return { permission: 'none' };
  }

  const userObjectId = new Types.ObjectId(userId);
  const userIdStr = userObjectId.toString();

  // Rule 1: Owner wins
  if (folder.owner.toString() === userIdStr) {
    return { permission: 'owner', folder };
  }

  // Rule 2: Direct folder share
  const directShare = await Share.findOne({
    resourceType: 'folder',
    resourceId: folder._id,
    sharedWith: userObjectId,
  });

  let effective: EffectivePermission = directShare ? directShare.role : 'none';

  // Rule 3: Inspect ancestor folders for inherited folder shares
  let currentParentId = folder.parentFolder;
  const visited = new Set<string>([folder._id.toString()]);
  let inheritedFromFolderId: Types.ObjectId | undefined = undefined;

  while (currentParentId) {
    const parentIdStr = currentParentId.toString();
    if (visited.has(parentIdStr)) {
      // Prevent cyclic recursion
      break;
    }
    visited.add(parentIdStr);

    const ancestor: IFolderDocument | null = await Folder.findById(parentIdStr);
    if (!ancestor) break;

    // If user owns an ancestor folder, they inherit full owner access over this subfolder
    if (ancestor.owner.toString() === userIdStr) {
      effective = getStrongerPermission(effective, 'owner');
      return { permission: effective, folder, inheritedFromFolderId: ancestor._id };
    }

    // Check if ancestor is shared with this user
    const ancestorShare = await Share.findOne({
      resourceType: 'folder',
      resourceId: ancestor._id,
      sharedWith: userObjectId,
    });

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
  userId: string | Types.ObjectId,
  fileId: string | Types.ObjectId
): Promise<FilePermissionResult> {
  const fileIdStr = fileId.toString();
  if (!mongoose.Types.ObjectId.isValid(fileIdStr)) {
    return { permission: 'none' };
  }

  const file = await FileModel.findById(fileIdStr);
  if (!file) {
    return { permission: 'none' };
  }

  const userObjectId = new Types.ObjectId(userId);
  const userIdStr = userObjectId.toString();

  // Rule 1: Owner wins
  if (file.owner.toString() === userIdStr) {
    return { permission: 'owner', file };
  }

  // Rule 2: Direct file share
  const directShare = await Share.findOne({
    resourceType: 'file',
    resourceId: file._id,
    sharedWith: userObjectId,
  });

  let effective: EffectivePermission = directShare ? directShare.role : 'none';

  // Rule 3 & 4: Parent folder inheritance (stronger permission wins)
  let inheritedFromFolderId: Types.ObjectId | undefined = undefined;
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
export async function getAccessibleFolderIds(userId: string | Types.ObjectId): Promise<Types.ObjectId[]> {
  const userObjectId = new Types.ObjectId(userId);

  // 1. All owned folders
  const ownedFolders = await Folder.find({ owner: userObjectId }).select('_id');
  const accessibleSet = new Set<string>(ownedFolders.map((f) => f._id.toString()));

  // 2. All directly shared folders
  const sharedFolders = await Share.find({
    resourceType: 'folder',
    sharedWith: userObjectId,
  }).select('resourceId');

  const queue: Types.ObjectId[] = [];
  for (const s of sharedFolders) {
    const idStr = s.resourceId.toString();
    if (!accessibleSet.has(idStr)) {
      accessibleSet.add(idStr);
      queue.push(s.resourceId);
    }
  }

  // 3. Subfolders of directly shared folders (inheritance)
  while (queue.length > 0) {
    const parentId = queue.shift()!;
    const children = await Folder.find({ parentFolder: parentId }).select('_id');
    for (const child of children) {
      const childIdStr = child._id.toString();
      if (!accessibleSet.has(childIdStr)) {
        accessibleSet.add(childIdStr);
        queue.push(child._id);
      }
    }
  }

  return Array.from(accessibleSet).map((id) => new Types.ObjectId(id));
}
