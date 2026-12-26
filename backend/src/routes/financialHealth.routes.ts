import { Router } from 'express';
import { requireAuthUser } from '../middleware/auth.middleware.js';
import { createIpRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  getFinancialHealthBreakdown,
  getFinancialHealthHistory,
  getFinancialHealthSummary
} from '../controllers/financialHealth.controller.js';

const router = Router();

const healthRateLimiter = createIpRateLimiter({
  namespace: 'financial_health',
  windowMs: 5 * 60 * 1000,
  maxRequests: 60,
  message: 'Too many financial health requests. Please wait a moment and try again.'
});

router.use(requireAuthUser);
router.use(healthRateLimiter);

router.get('/', getFinancialHealthSummary);
router.get('/breakdown', getFinancialHealthBreakdown);
router.get('/history', getFinancialHealthHistory);

export default router;
