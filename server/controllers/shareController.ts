import { Request, Response } from 'express';
import mongoose, { Types } from 'mongoose';
import { Share, ShareRole } from '../models/Share.js';
import { User } from '../models/User.js';
import { FileModel } from '../models/File.js';
import { Folder } from '../models/Folder.js';
import { formatFileResponse } from './fileController.js';
import { formatFolderResponse } from './folderController.js';

/**
 * Create or update a share on a resource
 * POST /api/shares
 */
export const createShare = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const { resourceType, resourceId, email, role } = req.body;

    // Validate resourceType
    if (resourceType !== 'file' && resourceType !== 'folder') {
      res.status(400).json({ message: 'Resource type must be "file" or "folder"' });
      return;
    }

    // Validate resourceId
    if (!resourceId || !mongoose.Types.ObjectId.isValid(resourceId)) {
      res.status(400).json({ message: 'Invalid resource ID' });
      return;
    }

    // Validate role
    if (role !== 'viewer' && role !== 'editor') {
      res.status(400).json({ message: 'Role must be either "viewer" or "editor"' });
      return;
    }

    // Validate email
    if (!email || typeof email !== 'string' || !email.trim()) {
      res.status(400).json({ message: 'Email is required' });
      return;
    }

    const trimmedEmail = email.toLowerCase().trim();

    // Look up target user by email
    const targetUser = await User.findOne({ email: trimmedEmail });
    if (!targetUser) {
      res.status(404).json({ message: 'No registered DriveX user found with this email' });
      return;
    }

    const targetUserId = targetUser._id.toString();

    // Rule: Cannot share with yourself
    if (targetUserId === userId) {
      res.status(400).json({ message: 'You cannot share a resource with yourself' });
      return;
    }

    const userObjectId = new Types.ObjectId(userId);
    const targetObjectId = targetUser._id;
    const resourceObjectId = new Types.ObjectId(resourceId);

    // Rule: Requester MUST be the resource owner
    if (resourceType === 'file') {
      const file = await FileModel.findOne({ _id: resourceObjectId, owner: userObjectId });
      if (!file) {
        res.status(404).json({ message: 'File not found or you are not the owner' });
        return;
      }
    } else {
      const folder = await Folder.findOne({ _id: resourceObjectId, owner: userObjectId });
      if (!folder) {
        res.status(404).json({ message: 'Folder not found or you are not the owner' });
        return;
      }
    }

    // Upsert share record (prevents duplicates, updates role if already shared)
    const share = await Share.findOneAndUpdate(
      {
        resourceType,
        resourceId: resourceObjectId,
        sharedWith: targetObjectId,
      },
      {
        owner: userObjectId,
        role: role as ShareRole,
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      }
    ).populate('sharedWith', 'name email');

    res.status(201).json({
      share: {
        id: share._id.toString(),
        resourceType: share.resourceType,
        resourceId: share.resourceId.toString(),
        role: share.role,
        sharedWith: {
          id: targetUser._id.toString(),
          name: targetUser.name,
          email: targetUser.email,
        },
        createdAt: share.createdAt,
        updatedAt: share.updatedAt,
      },
      message: `Shared with ${targetUser.email} as ${role}`,
    });
  } catch (error) {
    console.error('Create share error:', error);
    res.status(500).json({ message: 'Failed to share resource' });
  }
};

/**
 * List all shares for a resource
 * GET /api/shares/:resourceType/:resourceId
 */
export const getShares = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const resourceType = req.params.resourceType as string;
    const resourceId = req.params.resourceId as string;

    if (resourceType !== 'file' && resourceType !== 'folder') {
      res.status(400).json({ message: 'Invalid resource type' });
      return;
    }

    if (!resourceId || !mongoose.Types.ObjectId.isValid(resourceId)) {
      res.status(400).json({ message: 'Invalid resource ID' });
      return;
    }

    const userObjectId = new Types.ObjectId(userId);
    const resourceObjectId = new Types.ObjectId(resourceId);

    // Only the owner can view the full share list
    let resourceOwnerId: Types.ObjectId | null = null;
    let resourceName = '';

    if (resourceType === 'file') {
      const file = await FileModel.findOne({ _id: resourceObjectId, owner: userObjectId });
      if (!file) {
        res.status(404).json({ message: 'Resource not found or access denied' });
        return;
      }
      resourceOwnerId = file.owner;
      resourceName = file.name;
    } else {
      const folder = await Folder.findOne({ _id: resourceObjectId, owner: userObjectId });
      if (!folder) {
        res.status(404).json({ message: 'Resource not found or access denied' });
        return;
      }
      resourceOwnerId = folder.owner;
      resourceName = folder.name;
    }

    const ownerUser = await User.findById(resourceOwnerId).select('name email');

    const shares = await Share.find({
      resourceType,
      resourceId: resourceObjectId,
      owner: userObjectId,
    }).populate('sharedWith', 'name email');

    const formattedShares = shares
      .filter((s) => s.sharedWith != null)
      .map((s) => {
        const u = s.sharedWith as any;
        return {
          id: s._id.toString(),
          role: s.role,
          sharedWith: {
            id: u._id.toString(),
            name: u.name,
            email: u.email,
          },
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
        };
      });

    res.status(200).json({
      shares: formattedShares,
      resource: {
        id: resourceId,
        name: resourceName,
        type: resourceType,
      },
      owner: ownerUser
        ? {
            id: ownerUser._id.toString(),
            name: ownerUser.name,
            email: ownerUser.email,
          }
        : null,
    });
  } catch (error) {
    console.error('Get shares error:', error);
    res.status(500).json({ message: 'Failed to retrieve shares' });
  }
};

/**
 * Update role of an existing share
 * PATCH /api/shares/:shareId
 */
export const updateShare = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    const shareId = req.params.shareId as string;
    const { role } = req.body;

    if (!shareId || !mongoose.Types.ObjectId.isValid(shareId)) {
      res.status(400).json({ message: 'Invalid share ID' });
      return;
    }

    if (role !== 'viewer' && role !== 'editor') {
      res.status(400).json({ message: 'Role must be "viewer" or "editor"' });
      return;
    }

    const share = await Share.findOne({
      _id: new Types.ObjectId(shareId),
      owner: new Types.ObjectId(userId),
    }).populate('sharedWith', 'name email');

    if (!share) {
      res.status(404).json({ message: 'Share not found or access denied' });
      return;
    }

    share.role = role as ShareRole;
    await share.save();

    const u = share.sharedWith as any;

    res.status(200).json({
      share: {
        id: share._id.toString(),
        resourceType: share.resourceType,
        resourceId: share.resourceId.toString(),
        role: share.role,
        sharedWith: u
          ? {
              id: u._id.toString(),
              name: u.name,
              email: u.email,
            }
          : null,
        updatedAt: share.updatedAt,
      },
      message: 'Share role updated successfully',
    });
  } catch (error) {
    console.error('Update share error:', error);
    res.status(500).json({ message: 'Failed to update share role' });
  }
};

/**
 * Revoke/delete a share
 * DELETE /api/shares/:shareId
 */
export const deleteShare = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    const shareId = req.params.shareId as string;

    if (!shareId || !mongoose.Types.ObjectId.isValid(shareId)) {
      res.status(400).json({ message: 'Invalid share ID' });
      return;
    }

    const share = await Share.findOne({
      _id: new Types.ObjectId(shareId),
      owner: new Types.ObjectId(userId),
    });

    if (!share) {
      res.status(404).json({ message: 'Share not found or access denied' });
      return;
    }

    await Share.deleteOne({ _id: share._id });

    res.status(200).json({ message: 'Share access revoked successfully' });
  } catch (error) {
    console.error('Delete share error:', error);
    res.status(500).json({ message: 'Failed to revoke share' });
  }
};

/**
 * List all resources shared with the authenticated user
 * GET /api/shared-with-me
 */
export const getSharedWithMe = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const userObjectId = new Types.ObjectId(userId);

    // Find all shares where current user is the recipient
    const shares = await Share.find({ sharedWith: userObjectId })
      .populate('owner', 'name email')
      .sort({ createdAt: -1 });

    const sharedFiles: any[] = [];
    const sharedFolders: any[] = [];

    for (const share of shares) {
      const ownerInfo = share.owner as any;
      const ownerObj = ownerInfo
        ? { id: ownerInfo._id.toString(), name: ownerInfo.name, email: ownerInfo.email }
        : { id: '', name: 'DriveX User', email: '' };

      if (share.resourceType === 'file') {
        const file = await FileModel.findById(share.resourceId);
        if (file) {
          const formatted = formatFileResponse(file);
          sharedFiles.push({
            ...formatted,
            shareId: share._id.toString(),
            role: share.role,
            sharedAt: share.createdAt,
            owner: ownerObj,
          });
        }
      } else if (share.resourceType === 'folder') {
        const folder = await Folder.findById(share.resourceId);
        if (folder) {
          const subfolderCount = await Folder.countDocuments({ parentFolder: folder._id });
          const fileCount = await FileModel.countDocuments({ folder: folder._id });
          const formatted = formatFolderResponse(folder, subfolderCount + fileCount);
          sharedFolders.push({
            ...formatted,
            shareId: share._id.toString(),
            role: share.role,
            sharedAt: share.createdAt,
            owner: ownerObj,
          });
        }
      }
    }

    res.status(200).json({
      files: sharedFiles,
      folders: sharedFolders,
    });
  } catch (error) {
    console.error('Shared-with-me error:', error);
    res.status(500).json({ message: 'Failed to retrieve shared resources' });
  }
};
