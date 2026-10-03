import { Router } from 'express';
import { searchDrive } from '../controllers/searchController';
import { authenticate } from '../middleware/authMiddleware';

const router = Router();

// Search requires authentication
router.use(authenticate);

router.get('/', searchDrive);

export default router;
