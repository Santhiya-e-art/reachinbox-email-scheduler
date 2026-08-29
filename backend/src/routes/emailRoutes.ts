import { Router } from 'express';
import {
  scheduleEmails,
  getScheduledEmails,
  getSentEmails,
  searchEmails,
  getEmailById,
  cancelScheduledEmail,
  reindexEmails,
} from '../controllers/emailController';
import { requireAuth } from '../middleware/authMiddleware';

const router = Router();

router.post('/schedule', requireAuth, scheduleEmails);
router.get('/scheduled', requireAuth, getScheduledEmails);
router.get('/sent', requireAuth, getSentEmails);
router.get('/search', requireAuth, searchEmails);
router.post('/reindex', requireAuth, reindexEmails);
router.get('/:id', requireAuth, getEmailById);
router.post('/:id/cancel', requireAuth, cancelScheduledEmail);

export default router;
