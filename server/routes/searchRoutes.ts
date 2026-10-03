import { Router } from 'express';
import { searchDrive } from '../controllers/searchController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

// Search requires authentication
router.use(authenticate);

router.get('/', searchDrive);

export default router;
