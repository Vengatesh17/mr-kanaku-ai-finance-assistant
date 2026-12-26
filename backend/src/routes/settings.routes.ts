import { Router } from 'express';
import { requireAuthUser } from '../middleware/auth.middleware.js';
import { createIpRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  getNotificationSettings,
  patchNotificationSettings,
  resetNotificationSettings
} from '../controllers/settings.controller.js';

const router = Router();

const settingsLimiter = createIpRateLimiter({
  namespace: 'settings_api',
  windowMs: 5 * 60 * 1000,
  maxRequests: 40,
  message: 'Too many settings requests. Please wait a moment and try again.'
});

router.use(requireAuthUser);
router.use(settingsLimiter);

router.get('/notifications', getNotificationSettings);
router.patch('/notifications', patchNotificationSettings);
router.post('/notifications/reset', resetNotificationSettings);

export default router;
