import { Request, Response } from 'express';
import mongoose, { Types } from 'mongoose';
import fs from 'fs';
import { FileModel, IFileDocument } from '../models/File.js';
import { Share } from '../models/Share.js';
import { DocumentChunk } from '../models/DocumentChunk.js';
import { indexDocument } from '../services/ragService.js';
import {
  getEffectiveFilePermission,
  getEffectiveFolderPermission,
  getAccessibleFolderIds,
} from '../services/authorizationService.js';
import { cleanUpUploadedFiles } from '../middleware/uploadMiddleware.js';

const DEFAULT_QUOTA_GB = 10;

/**
 * Format bytes to readable string (e.g. 1.2 MB, 6.8 GB)
 */
export const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

/**
 * Format file document for API responses
 */
export const formatFileResponse = (f: IFileDocument) => ({
  id: f._id.toString(),
  name: f.name,
  folderId: f.folder ? f.folder.toString() : null,
  mimeType: f.mimeType,
  size: f.size,
  formattedSize: formatBytes(f.size),
  starred: f.starred ?? false,
  isStarred: f.starred ?? false,
  aiStatus: f.aiStatus || 'not_supported',
  aiIndexedAt: f.aiIndexedAt,
  chunkCount: f.chunkCount || 0,
  createdAt: f.createdAt,
  updatedAt: f.updatedAt,
});

/**
 * Upload one or multiple files (Max 3 files, each file strictly less than 3 MB)
 * POST /api/files/upload
 */
export const uploadFile = async (req: Request, res: Response): Promise<void> => {
  const rawFiles: Express.Multer.File[] = (req.files as Express.Multer.File[]) || (req.file ? [req.file] : []);

  try {
    const userId = req.userId;
    if (!userId) {
      await cleanUpUploadedFiles(rawFiles);
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    if (!rawFiles || rawFiles.length === 0) {
      res.status(400).json({ message: 'No file provided' });
      return;
    }

    // Backend independent enforcement: max 3 files
    if (rawFiles.length > 3) {
      await cleanUpUploadedFiles(rawFiles);
      res.status(400).json({ message: 'Maximum 3 files can be uploaded at once.' });
      return;
    }

    // Backend independent enforcement: each file must be strictly less than 3 MB
    const MAX_FILE_SIZE_BYTES = 3 * 1024 * 1024;
    for (const f of rawFiles) {
      if (f.size >= MAX_FILE_SIZE_BYTES) {
        await cleanUpUploadedFiles(rawFiles);
        res.status(413).json({ message: 'Each file must be smaller than 3 MB.' });
        return;
      }
    }

    const userObjectId = new Types.ObjectId(userId);
    const quotaGB = Number(process.env.STORAGE_QUOTA_GB) || DEFAULT_QUOTA_GB;
    const quotaBytes = quotaGB * 1024 * 1024 * 1024;

    // 1. Quota Check: Calculate existing storage usage + entire batch size
    const aggregateResult = await FileModel.aggregate([
      { $match: { owner: userObjectId } },
      { $group: { _id: null, totalSize: { $sum: '$size' } } },
    ]);
    const currentUsageBytes = aggregateResult.length > 0 ? aggregateResult[0].totalSize : 0;
    const totalBatchSizeBytes = rawFiles.reduce((acc, f) => acc + f.size, 0);

    if (currentUsageBytes + totalBatchSizeBytes > quotaBytes) {
      await cleanUpUploadedFiles(rawFiles);
      res.status(413).json({
        message: `Storage quota exceeded. Your remaining storage is ${formatBytes(
          Math.max(0, quotaBytes - currentUsageBytes)
        )}, but this upload requires ${formatBytes(totalBatchSizeBytes)}.`,
      });
      return;
    }

    // 2. Validate folder destination if provided
    let folderId: Types.ObjectId | null = null;
    const rawFolderId = req.body.folderId;
    if (rawFolderId && rawFolderId !== 'null' && rawFolderId !== 'root') {
      if (!mongoose.Types.ObjectId.isValid(rawFolderId)) {
        await cleanUpUploadedFiles(rawFiles);
        res.status(400).json({ message: 'Invalid folder ID' });
        return;
      }

      // Check effective permission on destination folder
      const folderPerm = await getEffectiveFolderPermission(userId, rawFolderId);
      if (folderPerm.permission === 'none' || !folderPerm.folder) {
        await cleanUpUploadedFiles(rawFiles);
        res.status(404).json({ message: 'Destination folder not found or access denied' });
        return;
      }

      // Viewers cannot upload into a shared folder
      if (folderPerm.permission === 'viewer') {
        await cleanUpUploadedFiles(rawFiles);
        res.status(403).json({ message: 'Viewer role does not have permission to upload files into this folder' });
        return;
      }

      folderId = folderPerm.folder._id;
    }

    // 3. Persist file metadata in MongoDB for all files in batch
    const createdFiles: IFileDocument[] = [];
    for (const f of rawFiles) {
      const newFile = await FileModel.create({
        name: f.originalname,
        owner: userObjectId,
        folder: folderId,
        originalName: f.originalname,
        mimeType: f.mimetype || 'application/octet-stream',
        size: f.size,
        storagePath: f.path,
      });
      createdFiles.push(newFile);

      // Automatically index supported documents in background for AI assistant
      indexDocument(newFile._id).catch((err) => {
        console.warn('Background AI indexing error:', err.message || err);
      });
    }

    // Provide both file (for single-item consumers/tests) and files (for multi-file responses)
    res.status(201).json({
      file: formatFileResponse(createdFiles[0]),
      files: createdFiles.map(formatFileResponse),
    });
  } catch (error) {
    console.error('File upload error:', error);
    await cleanUpUploadedFiles(rawFiles);
    res.status(500).json({ message: 'Failed to process file upload' });
  }
};

/**
 * List files for a folder (or root)
 * GET /api/files?folderId=<id>
 */
export const getFiles = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const { folderId } = req.query;

    if (folderId && folderId !== 'null' && folderId !== 'root') {
      if (!mongoose.Types.ObjectId.isValid(folderId as string)) {
        res.status(400).json({ message: 'Invalid folder ID' });
        return;
      }

      // Check effective folder permission (handles owner, shared folder, and ancestor inheritance)
      const folderPerm = await getEffectiveFolderPermission(userId, folderId as string);
      if (folderPerm.permission === 'none' || !folderPerm.folder) {
        res.status(404).json({ message: 'Folder not found or access denied' });
        return;
      }

      // Return all files within this accessible folder
      const files = await FileModel.find({
        folder: folderPerm.folder._id,
      }).sort({ createdAt: -1 });

      res.status(200).json({ files: files.map(formatFileResponse) });
      return;
    }

    // Root folder ("My Drive"): list files owned by this user at root level
    const userObjectId = new Types.ObjectId(userId);
    const files = await FileModel.find({
      owner: userObjectId,
      folder: null,
    }).sort({ createdAt: -1 });

    res.status(200).json({ files: files.map(formatFileResponse) });
  } catch (error) {
    console.error('Get files error:', error);
    res.status(500).json({ message: 'Failed to retrieve files' });
  }
};

/**
 * Download a file
 * GET /api/files/:id/download
 */
export const downloadFile = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;

    const perm = await getEffectiveFilePermission(userId!, id);
    if (perm.permission === 'none' || !perm.file) {
      res.status(404).json({ message: 'File not found or access denied' });
      return;
    }

    const file = perm.file;
    if (!fs.existsSync(file.storagePath)) {
      res.status(404).json({ message: 'File asset does not exist on server storage' });
      return;
    }

    res.download(file.storagePath, file.name);
  } catch (error) {
    console.error('Download file error:', error);
    res.status(500).json({ message: 'Failed to download file' });
  }
};

/**
 * Rename a file
 * PATCH /api/files/:id
 */
export const renameFile = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;
    const { name } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ message: 'New filename cannot be empty' });
      return;
    }

    const perm = await getEffectiveFilePermission(userId!, id);
    if (perm.permission === 'none' || !perm.file) {
      res.status(404).json({ message: 'File not found or access denied' });
      return;
    }

    // Viewers cannot rename
    if (perm.permission === 'viewer') {
      res.status(403).json({ message: 'Viewer role does not have permission to rename this file' });
      return;
    }

    const file = perm.file;
    file.name = name.trim();
    await file.save();

    res.status(200).json({
      file: formatFileResponse(file),
    });
  } catch (error) {
    console.error('Rename file error:', error);
    res.status(500).json({ message: 'Failed to rename file' });
  }
};

/**
 * Delete a file
 * DELETE /api/files/:id
 * Only the resource owner can delete the file
 */
export const deleteFile = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;

    const perm = await getEffectiveFilePermission(userId!, id);
    if (perm.permission === 'none' || !perm.file) {
      res.status(404).json({ message: 'File not found or access denied' });
      return;
    }

    // Only owner can delete
    if (perm.permission !== 'owner') {
      res.status(403).json({ message: 'Only the resource owner can delete this file' });
      return;
    }

    const file = perm.file;

    // 1. Delete physical file from disk
    try {
      if (fs.existsSync(file.storagePath)) {
        await fs.promises.unlink(file.storagePath);
      }
    } catch (fsErr) {
      console.error(`Failed to delete physical file: ${file.storagePath}`, fsErr);
      res.status(500).json({ message: 'Failed to delete file from storage disk' });
      return;
    }

    // 2. Delete database record, associated shares & document chunks
    await FileModel.deleteOne({ _id: file._id });
    await Share.deleteMany({ resourceType: 'file', resourceId: file._id });
    await DocumentChunk.deleteMany({ file: file._id });

    res.status(200).json({ message: 'File deleted successfully' });
  } catch (error) {
    console.error('Delete file error:', error);
    res.status(500).json({ message: 'Failed to delete file' });
  }
};

/**
 * Get real storage usage
 * GET /api/files/storage
 */
export const getStorageUsage = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const userObjectId = new Types.ObjectId(userId);
    const quotaGB = Number(process.env.STORAGE_QUOTA_GB) || DEFAULT_QUOTA_GB;
    const totalBytes = quotaGB * 1024 * 1024 * 1024;

    const aggregateResult = await FileModel.aggregate([
      { $match: { owner: userObjectId } },
      { $group: { _id: null, totalSize: { $sum: '$size' } } },
    ]);

    const usedBytes = aggregateResult.length > 0 ? aggregateResult[0].totalSize : 0;
    const percentage = Math.min(100, Math.round((usedBytes / totalBytes) * 100));

    res.status(200).json({
      storage: {
        usedBytes,
        totalBytes,
        formattedUsed: formatBytes(usedBytes),
        formattedTotal: `${quotaGB} GB`,
        percentage,
      },
    });
  } catch (error) {
    console.error('Storage usage error:', error);
    res.status(500).json({ message: 'Failed to calculate storage usage' });
  }
};

/**
 * Toggle starred state of a file
 * PATCH /api/files/:id/star
 */
export const toggleFileStar = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;
    const { starred } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ message: 'Invalid file ID' });
      return;
    }

    const perm = await getEffectiveFilePermission(userId!, id);
    if (perm.permission === 'none' || !perm.file) {
      res.status(404).json({ message: 'File not found or access denied' });
      return;
    }

    const file = perm.file;
    file.starred = typeof starred === 'boolean' ? starred : !file.starred;
    await file.save();

    res.status(200).json({
      file: formatFileResponse(file),
    });
  } catch (error) {
    console.error('Toggle file star error:', error);
    res.status(500).json({ message: 'Failed to update star status' });
  }
};

/**
 * Get all starred files for authenticated user
 * GET /api/files/starred
 */
export const getStarredFiles = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const userObjectId = new Types.ObjectId(userId);
    const accessibleFolderIds = await getAccessibleFolderIds(userId);
    const fileShares = await Share.find({ sharedWith: userObjectId, resourceType: 'file' }).select('resourceId');
    const directFileIds = fileShares.map((s) => s.resourceId);

    const files = await FileModel.find({
      $or: [
        { owner: userObjectId },
        { _id: { $in: directFileIds } },
        { folder: { $in: accessibleFolderIds } },
      ],
      starred: true,
    }).sort({ updatedAt: -1 });

    res.status(200).json({
      files: files.map(formatFileResponse),
    });
  } catch (error) {
    console.error('Get starred files error:', error);
    res.status(500).json({ message: 'Failed to retrieve starred files' });
  }
};

/**
 * Get recently modified or created files (limit 20)
 * GET /api/files/recent
 */
export const getRecentFiles = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const userObjectId = new Types.ObjectId(userId);
    const accessibleFolderIds = await getAccessibleFolderIds(userId);
    const fileShares = await Share.find({ sharedWith: userObjectId, resourceType: 'file' }).select('resourceId');
    const directFileIds = fileShares.map((s) => s.resourceId);

    const files = await FileModel.find({
      $or: [
        { owner: userObjectId },
        { _id: { $in: directFileIds } },
        { folder: { $in: accessibleFolderIds } },
      ],
    })
      .sort({ updatedAt: -1 })
      .limit(20);

    res.status(200).json({
      files: files.map(formatFileResponse),
    });
  } catch (error) {
    console.error('Get recent files error:', error);
    res.status(500).json({ message: 'Failed to retrieve recent files' });
  }
};

/**
 * Preview file inline (images, pdfs, audio, video, text)
 * GET /api/files/:id/preview
 */
export const previewFile = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ message: 'Invalid file ID' });
      return;
    }

    const perm = await getEffectiveFilePermission(userId!, id);
    if (perm.permission === 'none' || !perm.file) {
      res.status(404).json({ message: 'File not found or access denied' });
      return;
    }

    const file = perm.file;
    if (!fs.existsSync(file.storagePath)) {
      res.status(404).json({ message: 'File asset does not exist on server storage' });
      return;
    }

    // Set inline content disposition and content type for previewing in browser
    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.name)}"`);

    const stream = fs.createReadStream(file.storagePath);
    stream.on('error', (err) => {
      console.error('File stream preview error:', err);
      if (!res.headersSent) {
        res.status(500).json({ message: 'Failed to stream file content' });
      }
    });
    stream.pipe(res);
  } catch (error) {
    console.error('Preview file error:', error);
    res.status(500).json({ message: 'Failed to preview file' });
  }
};

/**
 * Bounded text content preview (up to 100 KB)
 * GET /api/files/:id/text-preview
 */
export const getTextPreview = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ message: 'Invalid file ID' });
      return;
    }

    const perm = await getEffectiveFilePermission(userId!, id);
    if (perm.permission === 'none' || !perm.file) {
      res.status(404).json({ message: 'File not found or access denied' });
      return;
    }

    const file = perm.file;
    if (!fs.existsSync(file.storagePath)) {
      res.status(404).json({ message: 'File asset does not exist on server storage' });
      return;
    }

    const MAX_PREVIEW_BYTES = 100 * 1024; // 100 KB limit
    const fd = await fs.promises.open(file.storagePath, 'r');
    try {
      const bytesToRead = Math.min(file.size, MAX_PREVIEW_BYTES);
      const buffer = Buffer.alloc(bytesToRead);
      const { bytesRead } = await fd.read(buffer, 0, bytesToRead, 0);
      const isTruncated = file.size > bytesRead;
      const content = buffer.subarray(0, bytesRead).toString('utf-8');

      res.status(200).json({
        content,
        isTruncated,
        totalBytes: file.size,
        mimeType: file.mimeType,
      });
    } finally {
      await fd.close();
    }
  } catch (error) {
    console.error('Text preview error:', error);
    res.status(500).json({ message: 'Failed to retrieve text preview' });
  }
};
