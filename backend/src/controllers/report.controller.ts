import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';
import {
  getCategoryBreakdown,
  getFilteredTransactions,
  getFinancialSummary,
  getFullReportOverview,
  getIncomeExpenseTrends,
  getMonthlyReports,
  ReportValidationError,
  resolveDateRange,
  syncUserFinanceData
} from '../services/report.service.js';
import { evaluateAndPersistFinancialAlertsForUser } from '../services/financialAlert.service.js';

function ensureDbConnected(res: Response): boolean {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      message: 'MongoDB database is not connected. Reports require an active MongoDB connection.'
    });
    return false;
  }
  return true;
}

function handleReportError(res: Response, error: any, fallbackMessage: string) {
  if (error instanceof ReportValidationError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message
    });
  }
  console.error('Report controller error:', error);
  return res.status(500).json({
    success: false,
    message: error?.message || fallbackMessage
  });
}

function parseRangeFromQuery(req: AuthenticatedRequest) {
  return resolveDateRange(req.query.preset, req.query.startDate, req.query.endDate);
}

export const syncReportData = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const userId = req.authUser!.userId;
    const syncResult = await syncUserFinanceData(userId, req.body || {});
    // Event-driven alert evaluation ONLY after successful commit (never blocks sync response)
    evaluateAndPersistFinancialAlertsForUser(userId, { force: true }).catch(() => {});
    return res.json({
      success: true,
      ...syncResult
    });
  } catch (error) {
    return handleReportError(res, error, 'Failed to synchronize financial data.');
  }
};

export const getReportOverview = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const userId = req.authUser!.userId;
    const range = parseRangeFromQuery(req);
    const data = await getFullReportOverview(userId, range, {
      type: req.query.type ? String(req.query.type) : undefined,
      category: req.query.category ? String(req.query.category) : undefined,
      search: req.query.search ? String(req.query.search) : undefined
    });
    return res.json({ success: true, ...data });
  } catch (error) {
    return handleReportError(res, error, 'Failed to load financial reports overview.');
  }
};

export const getReportSummary = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const userId = req.authUser!.userId;
    const range = parseRangeFromQuery(req);
    const summary = await getFinancialSummary(userId, range);
    return res.json({ success: true, summary });
  } catch (error) {
    return handleReportError(res, error, 'Failed to load financial summary.');
  }
};

export const getMonthlyReport = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const userId = req.authUser!.userId;
    const range = parseRangeFromQuery(req);
    const monthly = await getMonthlyReports(userId, range);
    return res.json({ success: true, monthly });
  } catch (error) {
    return handleReportError(res, error, 'Failed to load monthly reports.');
  }
};

export const getCategoryReport = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const userId = req.authUser!.userId;
    const range = parseRangeFromQuery(req);
    const categories = await getCategoryBreakdown(userId, range);
    return res.json({ success: true, ...categories });
  } catch (error) {
    return handleReportError(res, error, 'Failed to load category breakdown.');
  }
};

export const getTrendsReport = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const userId = req.authUser!.userId;
    const range = parseRangeFromQuery(req);
    const trends = await getIncomeExpenseTrends(userId, range);
    return res.json({ success: true, ...trends });
  } catch (error) {
    return handleReportError(res, error, 'Failed to load income and expense trends.');
  }
};

export const getDateFilteredReport = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const userId = req.authUser!.userId;
    const range = parseRangeFromQuery(req);
    const limitNum = req.query.limit ? Number(req.query.limit) : undefined;
    const data = await getFilteredTransactions(userId, range, {
      type: req.query.type ? String(req.query.type) : undefined,
      category: req.query.category ? String(req.query.category) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
      limit: limitNum
    });
    return res.json({ success: true, ...data });
  } catch (error) {
    return handleReportError(res, error, 'Failed to load date-filtered report.');
  }
};
