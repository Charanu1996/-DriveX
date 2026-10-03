import { Router } from 'express';
import {
  createShare,
  getShares,
  updateShare,
  deleteShare,
  getSharedWithMe,
} from '../controllers/shareController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

// All share routes require authentication
router.use(authenticate);

router.post('/', createShare);
router.get('/shared-with-me', getSharedWithMe);
router.get('/:resourceType/:resourceId', getShares);
router.patch('/:shareId', updateShare);
router.delete('/:shareId', deleteShare);

export default router;
