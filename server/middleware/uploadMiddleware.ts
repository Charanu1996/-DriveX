import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import os from 'os';
import { Request, Response, NextFunction } from 'express';

// Resolve uploads directory safely, supporting serverless (Vercel / AWS Lambda) environments
export const getUploadDirectory = (): string => {
  if (process.env.UPLOAD_DIR) {
    return path.resolve(process.env.UPLOAD_DIR);
  }
  // Serverless runtimes like Vercel have a read-only filesystem at process.cwd(), only /tmp is writable
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), 'drivex-uploads');
  }
  return path.resolve(process.cwd(), 'server/storage/uploads');
};

// Ensure upload directory exists lazily when needed, NEVER at module import time
export const ensureUploadDir = (): string => {
  const targetDir = getUploadDirectory();
  try {
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    return targetDir;
  } catch (err) {
    // If the path is read-only or fails, safely fall back to os.tmpdir()
    const fallbackDir = path.join(os.tmpdir(), 'drivex-uploads');
    try {
      if (!fs.existsSync(fallbackDir)) {
        fs.mkdirSync(fallbackDir, { recursive: true });
      }
      return fallbackDir;
    } catch (_fallbackErr) {
      return os.tmpdir();
    }
  }
};

// Configure storage engine with unique filenames and path protection
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    try {
      const uploadDir = ensureUploadDir();
      cb(null, uploadDir);
    } catch (err: any) {
      cb(err, os.tmpdir());
    }
  },
  filename: (_req, file, cb) => {
    // Generate secure random identifier + sanitized extension
    const randomId = crypto.randomBytes(12).toString('hex');
    const sanitizedExt = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/gi, '');
    const uniqueFilename = `${Date.now()}-${randomId}${sanitizedExt}`;
    cb(null, uniqueFilename);
  },
});

// Strict multi-file boundaries: Maximum 3 files, each file strictly less than 3 MB
const MAX_UPLOAD_FILES = 3;
const MAX_FILE_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB (3,145,728 bytes)

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
});

export const cleanUpUploadedFiles = async (files?: Express.Multer.File[]): Promise<void> => {
  if (!files || files.length === 0) return;
  for (const f of files) {
    if (f.path && fs.existsSync(f.path)) {
      try {
        await fs.promises.unlink(f.path);
      } catch (err) {
        console.error('Failed to unlink temporary upload file:', err);
      }
    }
  }
};

export const handleUpload = (req: Request, res: Response, next: NextFunction): void => {
  upload.any()(req, res, async (err: any) => {
    const rawFiles: Express.Multer.File[] = (req.files as Express.Multer.File[]) || (req.file ? [req.file] : []);

    if (err) {
      await cleanUpUploadedFiles(rawFiles);
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            message: 'Each file must be smaller than 3 MB.',
          });
          return;
        }
        res.status(400).json({ message: `Upload error: ${err.message}` });
        return;
      }
      res.status(400).json({ message: err.message || 'File upload failed' });
      return;
    }

    // Backend independent enforcement 1: Maximum 3 files per request
    if (rawFiles.length > MAX_UPLOAD_FILES) {
      await cleanUpUploadedFiles(rawFiles);
      res.status(400).json({
        message: 'Maximum 3 files can be uploaded at once.',
      });
      return;
    }

    // Backend independent enforcement 2: Each file must be LESS THAN 3 MB
    for (const f of rawFiles) {
      if (f.size >= MAX_FILE_SIZE_BYTES) {
        await cleanUpUploadedFiles(rawFiles);
        res.status(413).json({
          message: 'Each file must be smaller than 3 MB.',
        });
        return;
      }
    }

    next();
  });
};

// Maintain handleSingleUpload as alias for backwards compatibility
export const handleSingleUpload = handleUpload;
