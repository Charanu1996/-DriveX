import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { askDocumentAssistant, indexDocument } from '../services/ragService.js';
import { getEffectiveFilePermission } from '../services/authorizationService.js';

// In-memory per-user sliding window rate limiter
const userRequestCounts = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(userId: string): boolean {
  const limit = parseInt(process.env.AI_RATE_LIMIT_PER_MINUTE || '15', 10);
  const now = Date.now();
  const userRate = userRequestCounts.get(userId);

  if (!userRate || now > userRate.resetTime) {
    userRequestCounts.set(userId, { count: 1, resetTime: now + 60000 });
    return true;
  }

  if (userRate.count >= limit) {
    return false;
  }

  userRate.count++;
  return true;
}

/**
 * Ask AI question across authorized documents or a specific file
 * POST /api/ai/ask
 */
export const askAI = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    // Rate limit check
    if (!checkRateLimit(userId)) {
      res.status(429).json({ message: 'Rate limit exceeded. Please wait a moment before asking another question.' });
      return;
    }

    const { question, fileId } = req.body;

    // Validate question
    if (!question || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ message: 'Question is required and cannot be empty' });
      return;
    }

    const maxQuestionLen = parseInt(process.env.AI_MAX_QUESTION_LENGTH || '2000', 10);
    if (question.trim().length > maxQuestionLen) {
      res.status(413).json({ message: `Question exceeds maximum allowed length of ${maxQuestionLen} characters.` });
      return;
    }

    // Validate fileId if provided
    let targetFileId: string | undefined = undefined;
    if (fileId) {
      if (typeof fileId !== 'string' || !mongoose.Types.ObjectId.isValid(fileId)) {
        res.status(400).json({ message: 'Invalid file ID' });
        return;
      }
      targetFileId = fileId;
    }

    const result = await askDocumentAssistant(userId, question, targetFileId);

    res.status(200).json(result);
  } catch (err: any) {
    console.error('Ask AI error:', err);
    if (err.statusCode === 404) {
      res.status(404).json({ message: err.message || 'File not found or access denied' });
      return;
    }
    res.status(500).json({ message: 'The AI service is temporarily unavailable. Please try again.' });
  }
};

/**
 * Trigger re-indexing for a specific file
 * POST /api/ai/files/:fileId/index
 */
export const triggerIndex = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const fileId = req.params.fileId as string;
    if (!fileId || !mongoose.Types.ObjectId.isValid(fileId)) {
      res.status(400).json({ message: 'Invalid file ID' });
      return;
    }

    // Verify user has permission to access this file
    const perm = await getEffectiveFilePermission(userId, fileId);
    if (perm.permission === 'none' || !perm.file) {
      res.status(404).json({ message: 'File not found or access denied' });
      return;
    }

    const result = await indexDocument(perm.file._id);

    res.status(200).json({
      message: result.success ? 'Document indexed successfully' : 'Document indexing failed or not supported',
      status: result.status,
      aiStatus: result.status,
      chunkCount: result.chunkCount,
      error: result.error,
    });
  } catch (err: any) {
    console.error('Trigger indexing error:', err);
    res.status(500).json({ message: 'Failed to index document' });
  }
};

/**
 * Get AI indexing status for a file
 * GET /api/ai/files/:fileId/status
 */
export const getFileAIStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    const fileId = req.params.fileId as string;
    if (!fileId || !mongoose.Types.ObjectId.isValid(fileId)) {
      res.status(400).json({ message: 'Invalid file ID' });
      return;
    }

    const perm = await getEffectiveFilePermission(userId, fileId);
    if (perm.permission === 'none' || !perm.file) {
      res.status(404).json({ message: 'File not found or access denied' });
      return;
    }

    const file = perm.file;

    res.status(200).json({
      fileId: file._id.toString(),
      fileName: file.name,
      aiStatus: file.aiStatus || 'pending',
      aiIndexedAt: file.aiIndexedAt,
      chunkCount: file.chunkCount || 0,
      aiError: file.aiError,
    });
  } catch (err: any) {
    console.error('Get file AI status error:', err);
    res.status(500).json({ message: 'Failed to retrieve AI status' });
  }
};
