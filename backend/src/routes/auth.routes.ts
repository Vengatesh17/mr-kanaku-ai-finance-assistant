import { Router } from 'express';
import { getMe, login, register } from '../controllers/auth.controller.js';
import { requireAuthUser } from '../middleware/auth.middleware.js';
import { createIpRateLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

// IP-based rate limiter for login endpoint (30 attempts per 15 minutes per IP)
const loginRateLimiter = createIpRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: 'Too many login requests from this network. Please wait and try again.'
});

router.post('/register', register);
router.post('/login', loginRateLimiter, login);
router.get('/me', requireAuthUser, getMe);

export default router;
