import { Router } from 'express';
import { 
  createFolder, 
  getFolders, 
  getFolderBreadcrumbs, 
  renameFolder, 
  deleteFolder,
  toggleFolderStar,
  getStarredFolders
} from '../controllers/folderController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

// All folder routes require authentication
router.use(authenticate);

router.post('/', createFolder);
router.get('/', getFolders);
router.get('/starred', getStarredFolders);
router.get('/:id/breadcrumbs', getFolderBreadcrumbs);
router.patch('/:id/star', toggleFolderStar);
router.patch('/:id', renameFolder);
router.delete('/:id', deleteFolder);

export default router;
