import { Router } from 'express';
import { connectSlack, handleSlackCallback, disconnectSlackAccount, checkSlackStatus } from '../controllers/slackController';
import { requireAuth } from '../middleware/authMiddleware';

const router = Router();

router.get('/connect', requireAuth, connectSlack);
router.get('/callback', handleSlackCallback);
router.post('/disconnect', requireAuth, disconnectSlackAccount);
router.get('/status', requireAuth, checkSlackStatus);

export default router;
