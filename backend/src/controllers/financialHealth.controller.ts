import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';
import {
  FinancialHealthValidationError,
  getFinancialHealthBreakdownWithInsights,
  getFinancialHealthForUser,
  getFinancialHealthHistoryForUser,
  resolveHistoryMonthsParam,
  resolveYearMonthParams
} from '../services/financialHealth.service.js';

function ensureDbConnected(res: Response): boolean {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      message: 'MongoDB database is not connected.'
    });
    return false;
  }
  return true;
}

function handleHealthError(res: Response, error: unknown, fallback: string) {
  if (error instanceof FinancialHealthValidationError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message
    });
  }
  console.error('Financial health controller error:', error instanceof Error ? error.message : 'Unexpected error');
  return res.status(500).json({
    success: false,
    message: fallback
  });
}

export const getFinancialHealthSummary = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    // User identity derived strictly from verified authentication session
    const userId = req.authUser!.userId;
    const params = resolveYearMonthParams(req.query.month, req.query.year, req.query.savingsTarget);
    const result = await getFinancialHealthForUser(userId, params);

    return res.status(200).json({
      success: true,
      formulaVersion: result.formulaVersion,
      disclaimer: result.disclaimer,
      period: result.period,
      score: result.score,
      rawScore: result.rawScore,
      availableWeight: result.availableWeight,
      totalPossibleWeight: result.totalPossibleWeight,
      dataCoveragePct: result.dataCoveragePct,
      isProvisional: result.isProvisional,
      classification: result.classification,
      dataCompleteness: result.dataCompleteness,
      missingInformation: result.missingInformation,
      summary: result.summary,
      components: Object.values(result.components).map((c) => ({
        key: c.key,
        label: c.label,
        score: c.score,
        maxPoints: c.maxPoints,
        available: c.available,
        status: c.status,
        ...(c.reason ? { reason: c.reason } : {})
      })),
      calculatedAt: result.calculatedAt
    });
  } catch (error) {
    return handleHealthError(res, error, 'Failed to calculate financial health score.');
  }
};

export const getFinancialHealthBreakdown = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    // User identity derived strictly from verified authentication session
    const userId = req.authUser!.userId;
    const params = resolveYearMonthParams(req.query.month, req.query.year, req.query.savingsTarget);
    const result = await getFinancialHealthBreakdownWithInsights(userId, params);

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    return handleHealthError(res, error, 'Failed to calculate financial health breakdown.');
  }
};

export const getFinancialHealthHistory = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    // User identity derived strictly from verified authentication session
    const userId = req.authUser!.userId;
    const params = resolveYearMonthParams(req.query.month, req.query.year, req.query.savingsTarget);
    const months = resolveHistoryMonthsParam(req.query.months);
    const history = await getFinancialHealthHistoryForUser(userId, { ...params, months });

    return res.status(200).json({
      success: true,
      ...history
    });
  } catch (error) {
    return handleHealthError(res, error, 'Failed to load financial health history.');
  }
};
