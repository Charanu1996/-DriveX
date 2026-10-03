import { Router } from 'express';
import { 
  uploadFile, 
  getFiles, 
  downloadFile, 
  renameFile, 
  deleteFile, 
  getStorageUsage,
  toggleFileStar,
  getStarredFiles,
  getRecentFiles,
  previewFile,
  getTextPreview
} from '../controllers/fileController';
import { authenticate } from '../middleware/authMiddleware';
import { handleSingleUpload } from '../middleware/uploadMiddleware';

const router = Router();

// All file routes require authentication
router.use(authenticate);

router.post('/upload', handleSingleUpload, uploadFile);
router.get('/', getFiles);
router.get('/starred', getStarredFiles);
router.get('/recent', getRecentFiles);
router.get('/storage', getStorageUsage);
router.get('/:id/download', downloadFile);
router.get('/:id/preview', previewFile);
router.get('/:id/text-preview', getTextPreview);
router.patch('/:id/star', toggleFileStar);
router.patch('/:id', renameFile);
router.delete('/:id', deleteFile);

export default router;
