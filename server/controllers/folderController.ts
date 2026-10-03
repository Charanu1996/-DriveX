import { Request, Response } from 'express';
import mongoose, { Types } from 'mongoose';
import fs from 'fs';
import { Folder, IFolderDocument } from '../models/Folder.js';
import { FileModel } from '../models/File.js';
import { Share } from '../models/Share.js';
import { DocumentChunk } from '../models/DocumentChunk.js';
import {
  getEffectiveFolderPermission,
  getAccessibleFolderIds,
} from '../services/authorizationService.js';

/**
 * Format folder document for API responses
 */
export const formatFolderResponse = (f: IFolderDocument, itemCount: number = 0) => ({
  id: f._id.toString(),
  name: f.name,
  parentFolderId: f.parentFolder ? f.parentFolder.toString() : null,
  itemCount,
  starred: f.starred ?? false,
  isStarred: f.starred ?? false,
  createdAt: f.createdAt,
  updatedAt: f.updatedAt,
});

/**
 * Create a new folder
 * POST /api/folders
 */
export const createFolder = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const { name, parentFolderId } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ message: 'Folder name is required and cannot be empty' });
      return;
    }

    const trimmedName = name.trim();

    let parentId: Types.ObjectId | null = null;
    if (parentFolderId && parentFolderId !== 'null' && parentFolderId !== 'root') {
      if (!mongoose.Types.ObjectId.isValid(parentFolderId)) {
        res.status(400).json({ message: 'Invalid parent folder ID' });
        return;
      }

      // Check effective folder permission
      const parentPerm = await getEffectiveFolderPermission(userId, parentFolderId);
      if (parentPerm.permission === 'none' || !parentPerm.folder) {
        res.status(404).json({ message: 'Parent folder not found or access denied' });
        return;
      }

      // Viewer cannot create folders inside shared folder
      if (parentPerm.permission === 'viewer') {
        res.status(403).json({ message: 'Viewer role cannot create folders in this shared folder' });
        return;
      }

      parentId = parentPerm.folder._id;
    }

    const newFolder = await Folder.create({
      name: trimmedName,
      owner: new Types.ObjectId(userId),
      parentFolder: parentId,
    });

    res.status(201).json({
      folder: formatFolderResponse(newFolder, 0),
    });
  } catch (error) {
    console.error('Create folder error:', error);
    res.status(500).json({ message: 'Failed to create folder' });
  }
};

/**
 * List folders for a given parent (or root if null/omitted)
 * GET /api/folders?parentFolderId=<id>
 */
export const getFolders = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const { parentFolderId } = req.query;

    if (parentFolderId && parentFolderId !== 'null' && parentFolderId !== 'root') {
      if (!mongoose.Types.ObjectId.isValid(parentFolderId as string)) {
        res.status(400).json({ message: 'Invalid parent folder ID' });
        return;
      }

      // Verify access to parent folder
      const parentPerm = await getEffectiveFolderPermission(userId, parentFolderId as string);
      if (parentPerm.permission === 'none' || !parentPerm.folder) {
        res.status(404).json({ message: 'Folder not found or access denied' });
        return;
      }

      // Return subfolders inside this accessible folder
      const folders = await Folder.find({
        parentFolder: parentPerm.folder._id,
      }).sort({ name: 1 });

      const foldersWithCounts = await Promise.all(
        folders.map(async (f) => {
          const subfolderCount = await Folder.countDocuments({ parentFolder: f._id });
          const fileCount = await FileModel.countDocuments({ folder: f._id });
          return formatFolderResponse(f, subfolderCount + fileCount);
        })
      );

      res.status(200).json({ folders: foldersWithCounts });
      return;
    }

    // Root folder ("My Drive"): list folders owned by this user at root level
    const userObjectId = new Types.ObjectId(userId);
    const folders = await Folder.find({
      owner: userObjectId,
      parentFolder: null,
    }).sort({ name: 1 });

    const foldersWithCounts = await Promise.all(
      folders.map(async (f) => {
        const subfolderCount = await Folder.countDocuments({ parentFolder: f._id });
        const fileCount = await FileModel.countDocuments({ folder: f._id });
        return formatFolderResponse(f, subfolderCount + fileCount);
      })
    );

    res.status(200).json({ folders: foldersWithCounts });
  } catch (error) {
    console.error('Get folders error:', error);
    res.status(500).json({ message: 'Failed to retrieve folders' });
  }
};

/**
 * Get folder hierarchy / breadcrumb trail
 * GET /api/folders/:id/breadcrumbs
 */
export const getFolderBreadcrumbs = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ message: 'Invalid folder ID' });
      return;
    }

    // Check that user has access to the target folder
    const targetPerm = await getEffectiveFolderPermission(userId!, id);
    if (targetPerm.permission === 'none' || !targetPerm.folder) {
      res.status(404).json({ message: 'Folder not found or access denied' });
      return;
    }

    const breadcrumbs: { id: string; name: string }[] = [];
    let currentId: Types.ObjectId | null = new Types.ObjectId(id);

    while (currentId) {
      const currentFolder: IFolderDocument | null = await Folder.findById(currentId);
      if (!currentFolder) break;

      const perm = await getEffectiveFolderPermission(userId!, currentFolder._id);
      if (perm.permission === 'none') break;

      breadcrumbs.unshift({ id: currentFolder._id.toString(), name: currentFolder.name });
      currentId = currentFolder.parentFolder;
    }

    res.status(200).json({ breadcrumbs });
  } catch (error) {
    console.error('Get breadcrumbs error:', error);
    res.status(500).json({ message: 'Failed to retrieve breadcrumbs' });
  }
};

/**
 * Rename a folder
 * PATCH /api/folders/:id
 */
export const renameFolder = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;
    const { name } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ message: 'Invalid folder ID' });
      return;
    }

    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ message: 'New folder name cannot be empty' });
      return;
    }

    const perm = await getEffectiveFolderPermission(userId!, id);
    if (perm.permission === 'none' || !perm.folder) {
      res.status(404).json({ message: 'Folder not found or access denied' });
      return;
    }

    if (perm.permission === 'viewer') {
      res.status(403).json({ message: 'Viewer role cannot rename this folder' });
      return;
    }

    const folder = perm.folder;
    folder.name = name.trim();
    await folder.save();

    const subfolderCount = await Folder.countDocuments({ parentFolder: folder._id });
    const fileCount = await FileModel.countDocuments({ folder: folder._id });

    res.status(200).json({
      folder: formatFolderResponse(folder, subfolderCount + fileCount),
    });
  } catch (error) {
    console.error('Rename folder error:', error);
    res.status(500).json({ message: 'Failed to rename folder' });
  }
};

/**
 * Toggle starred state of a folder
 * PATCH /api/folders/:id/star
 */
export const toggleFolderStar = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;
    const { starred } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ message: 'Invalid folder ID' });
      return;
    }

    const perm = await getEffectiveFolderPermission(userId!, id);
    if (perm.permission === 'none' || !perm.folder) {
      res.status(404).json({ message: 'Folder not found or access denied' });
      return;
    }

    const folder = perm.folder;
    folder.starred = typeof starred === 'boolean' ? starred : !folder.starred;
    await folder.save();

    const subfolderCount = await Folder.countDocuments({ parentFolder: folder._id });
    const fileCount = await FileModel.countDocuments({ folder: folder._id });

    res.status(200).json({
      folder: formatFolderResponse(folder, subfolderCount + fileCount),
    });
  } catch (error) {
    console.error('Toggle folder star error:', error);
    res.status(500).json({ message: 'Failed to update folder star status' });
  }
};

/**
 * Get all starred folders for authenticated user
 * GET /api/folders/starred
 */
export const getStarredFolders = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const accessibleFolderIds = await getAccessibleFolderIds(userId);

    const folders = await Folder.find({
      _id: { $in: accessibleFolderIds },
      starred: true,
    }).sort({ name: 1 });

    const foldersWithCounts = await Promise.all(
      folders.map(async (f) => {
        const subfolderCount = await Folder.countDocuments({ parentFolder: f._id });
        const fileCount = await FileModel.countDocuments({ folder: f._id });
        return formatFolderResponse(f, subfolderCount + fileCount);
      })
    );

    res.status(200).json({ folders: foldersWithCounts });
  } catch (error) {
    console.error('Get starred folders error:', error);
    res.status(500).json({ message: 'Failed to retrieve starred folders' });
  }
};

/**
 * Safe Recursive Delete Folder
 * DELETE /api/folders/:id
 * Only the resource owner can delete the folder (403 for non-owners)
 * Never reports success if filesystem or DB deletion fails
 */
export const deleteFolder = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ message: 'Invalid folder ID' });
      return;
    }

    const userObjectId = new Types.ObjectId(userId);
    const targetFolder = await Folder.findById(id);
    if (!targetFolder) {
      res.status(404).json({ message: 'Folder not found or access denied' });
      return;
    }

    // Only owner can delete
    if (targetFolder.owner.toString() !== userObjectId.toString()) {
      res.status(403).json({ message: 'Only the resource owner can delete this folder' });
      return;
    }

    // 1. Gather all descendant folder IDs using breadth-first traversal
    const allFolderIds: Types.ObjectId[] = [targetFolder._id];
    const queue: Types.ObjectId[] = [targetFolder._id];

    while (queue.length > 0) {
      const current = queue.shift()!;
      const children = await Folder.find({ parentFolder: current }).select('_id');
      for (const child of children) {
        allFolderIds.push(child._id);
        queue.push(child._id);
      }
    }

    // 2. Find all files contained in these folders
    const filesToDelete = await FileModel.find({
      folder: { $in: allFolderIds },
    });

    // 3. Delete physical files from disk safely
    const unlinkErrors: Error[] = [];
    for (const file of filesToDelete) {
      try {
        if (fs.existsSync(file.storagePath)) {
          await fs.promises.unlink(file.storagePath);
        }
      } catch (err: any) {
        console.error(`Error deleting physical file ${file.storagePath}:`, err);
        unlinkErrors.push(err);
      }
    }

    // If required filesystem deletion failed, do not silently report success
    if (unlinkErrors.length > 0) {
      res.status(500).json({
        message: 'Folder deletion failed: Some physical files could not be removed from storage.',
      });
      return;
    }

    // 4. Delete file documents, document chunks, and file shares from database
    const fileIdsToDelete = filesToDelete.map((f) => f._id);
    await FileModel.deleteMany({
      _id: { $in: fileIdsToDelete },
    });
    await DocumentChunk.deleteMany({
      file: { $in: fileIdsToDelete },
    });
    await Share.deleteMany({
      resourceType: 'file',
      resourceId: { $in: fileIdsToDelete },
    });

    // 5. Delete folder documents and folder shares from database
    await Folder.deleteMany({
      _id: { $in: allFolderIds },
    });
    await Share.deleteMany({
      resourceType: 'folder',
      resourceId: { $in: allFolderIds },
    });

    res.status(200).json({
      message: 'Folder and all contents deleted successfully',
      deletedFolderCount: allFolderIds.length,
      deletedFileCount: filesToDelete.length,
    });
  } catch (error) {
    console.error('Delete folder error:', error);
    res.status(500).json({ message: 'Failed to delete folder and contents' });
  }
};
