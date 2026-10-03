import { Router } from 'express';
import { askAI, triggerIndex, getFileAIStatus } from '../controllers/aiController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

// All AI endpoints require authentication
router.use(authenticate);

router.post('/ask', askAI);
router.post('/files/:fileId/index', triggerIndex);
router.get('/files/:fileId/status', getFileAIStatus);

export default router;
