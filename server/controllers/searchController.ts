import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { Folder } from '../models/Folder.js';
import { FileModel } from '../models/File.js';
import { Share } from '../models/Share.js';
import { getAccessibleFolderIds } from '../services/authorizationService.js';
import { formatFileResponse } from './fileController.js';
import { formatFolderResponse } from './folderController.js';

/**
 * Escape string for safe use in regex patterns
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Global Search for user-owned and shared files and folders
 * GET /api/search?q=<query>
 */
export const searchDrive = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const rawQuery = req.query.q;
    const query = typeof rawQuery === 'string' ? rawQuery.trim() : '';

    if (!query) {
      res.status(200).json({
        query: '',
        files: [],
        folders: [],
        total: 0,
      });
      return;
    }

    const userObjectId = new Types.ObjectId(userId);
    const regex = new RegExp(escapeRegex(query), 'i');

    const accessibleFolderIds = await getAccessibleFolderIds(userId);
    const fileShares = await Share.find({ sharedWith: userObjectId, resourceType: 'file' }).select('resourceId');
    const directFileIds = fileShares.map((s) => s.resourceId);

    // Search folders accessible to this user
    const folders = await Folder.find({
      _id: { $in: accessibleFolderIds },
      name: regex,
    }).sort({ name: 1 });

    // Calculate item counts for matching folders
    const formattedFolders = await Promise.all(
      folders.map(async (f) => {
        const subfolderCount = await Folder.countDocuments({ parentFolder: f._id });
        const fileCount = await FileModel.countDocuments({ folder: f._id });
        return formatFolderResponse(f, subfolderCount + fileCount);
      })
    );

    // Search files accessible to this user
    const files = await FileModel.find({
      $and: [
        {
          $or: [
            { owner: userObjectId },
            { _id: { $in: directFileIds } },
            { folder: { $in: accessibleFolderIds } },
          ],
        },
        {
          $or: [{ name: regex }, { originalName: regex }],
        },
      ],
    }).sort({ updatedAt: -1 });

    const formattedFiles = files.map(formatFileResponse);

    res.status(200).json({
      query,
      files: formattedFiles,
      folders: formattedFolders,
      total: formattedFiles.length + formattedFolders.length,
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ message: 'Failed to perform search' });
  }
};
