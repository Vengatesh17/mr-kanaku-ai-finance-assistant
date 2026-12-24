import { Router } from 'express';
import { requireAuthUser } from '../middleware/auth.middleware.js';
import {
  getCategoryReport,
  getDateFilteredReport,
  getMonthlyReport,
  getReportOverview,
  getReportSummary,
  getTrendsReport,
  syncReportData
} from '../controllers/report.controller.js';

const router = Router();

router.use(requireAuthUser);

router.post('/sync', syncReportData);
router.get('/overview', getReportOverview);
router.get('/summary', getReportSummary);
router.get('/monthly', getMonthlyReport);
router.get('/categories', getCategoryReport);
router.get('/trends', getTrendsReport);
router.get('/date-filtered', getDateFilteredReport);
router.get('/transactions', getDateFilteredReport);

export default router;
