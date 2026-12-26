import { Router } from 'express';
import { AuthenticatedRequest, requireAuthUser } from '../middleware/auth.middleware.js';
import { createIpRateLimiter } from '../middleware/rateLimit.middleware.js';
import { User } from '../models/index.js';
import { generateAIResponse, streamAIResponse } from '../services/ai.service.js';
import { runGeminiFinancialAnalysis } from '../services/aiAnalysis.service.js';
import { checkBlockedAiRequest } from '../utils/security.util.js';
import { createSecurityNotification, recordAuditLog } from '../services/security.service.js';

const router = Router();

const aiRateLimiter = createIpRateLimiter({
  namespace: 'ai_requests',
  windowMs: 10 * 60 * 1000,
  maxRequests: 25,
  message: 'AI advisor rate limit reached. Please wait a moment before sending more requests.'
});

router.use(requireAuthUser);
router.use(aiRateLimiter);

interface EffectiveAiPermissions {
  allowReadAnalysis: boolean;
  allowBudgetSuggestions: boolean;
  allowGoalAnalysis: boolean;
  allowReportGeneration: boolean;
}

const DEFAULT_AI_PERMISSIONS: EffectiveAiPermissions = {
  allowReadAnalysis: true,
  allowBudgetSuggestions: true,
  allowGoalAnalysis: true,
  allowReportGeneration: true
};

/**
 * Strips unnecessary/sensitive fields and enforces data minimization based on saved AI permissions.
 */
function sanitizeFinancialContext(raw: any, perms: EffectiveAiPermissions) {
  if (!raw || typeof raw !== 'object') return undefined;
  return {
    monthlyIncome:
      perms.allowReadAnalysis && typeof raw.monthlyIncome === 'number' && Number.isFinite(raw.monthlyIncome)
        ? Math.max(0, raw.monthlyIncome)
        : undefined,
    monthlyExpenses:
      perms.allowReadAnalysis && typeof raw.monthlyExpenses === 'number' && Number.isFinite(raw.monthlyExpenses)
        ? Math.max(0, raw.monthlyExpenses)
        : undefined,
    available:
      perms.allowReadAnalysis && typeof raw.available === 'number' && Number.isFinite(raw.available)
        ? Math.max(0, raw.available)
        : undefined,
    savingsRate:
      perms.allowReadAnalysis && typeof raw.savingsRate === 'number' && Number.isFinite(raw.savingsRate)
        ? raw.savingsRate
        : undefined,
    hasData: Boolean(raw.hasData),
    categorySpending:
      perms.allowReadAnalysis && raw.categorySpending && typeof raw.categorySpending === 'object'
        ? raw.categorySpending
        : undefined,
    budgets:
      perms.allowBudgetSuggestions && Array.isArray(raw.budgets)
        ? raw.budgets.slice(0, 12)
        : undefined,
    goals:
      perms.allowGoalAnalysis && Array.isArray(raw.goals)
        ? raw.goals.slice(0, 8)
        : undefined
  };
}

function detectRequestedPermission(
  prompt: string,
  purposeRaw?: unknown
): { key: keyof EffectiveAiPermissions; label: string } | null {
  const purpose = String(purposeRaw || '').trim().toLowerCase();
  if (purpose === 'budget') return { key: 'allowBudgetSuggestions', label: 'Budget Recommendations' };
  if (purpose === 'goal') return { key: 'allowGoalAnalysis', label: 'Goal Progress Analysis' };
  if (purpose === 'report') return { key: 'allowReportGeneration', label: 'Financial Report Insights' };

  const text = prompt.toLowerCase();
  if (/\b(budget|50\/30\/20|allocate|allocation|spending limit)\b/.test(text)) {
    return { key: 'allowBudgetSuggestions', label: 'Budget Recommendations' };
  }
  if (/\b(goal|goals|target date|milestone|save for)\b/.test(text)) {
    return { key: 'allowGoalAnalysis', label: 'Goal Progress Analysis' };
  }
  if (/\b(report|monthly summary|financial statement|export summary|cash ?flow report)\b/.test(text)) {
    return { key: 'allowReportGeneration', label: 'Financial Report Insights' };
  }
  return null;
}

async function guardAiRequest(
  req: AuthenticatedRequest,
  res: any
): Promise<EffectiveAiPermissions | null> {
  const { prompt, purpose } = req.body || {};
  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    res.status(400).json({ success: false, message: 'A valid prompt is required.' });
    return null;
  }
  if (prompt.length > 1500) {
    res.status(400).json({ success: false, message: 'Prompt exceeds maximum allowed length (1500 characters).' });
    return null;
  }

  // Enforce permanently blocked operations & prompt-injection guard on backend
  const check = checkBlockedAiRequest(prompt);
  if (check.blocked) {
    await recordAuditLog({
      userId: req.authUser!.userId,
      eventType: 'AI_ACTION_BLOCKED',
      result: 'blocked',
      message: check.reason || 'Blocked disallowed AI prompt.',
      req
    });
    await createSecurityNotification({
      userId: req.authUser!.userId,
      severity: 'warning',
      category: 'ai',
      title: 'Restricted AI Request Blocked',
      description: check.reason || 'That operation is permanently blocked for your account security.'
    });
    res.status(403).json({
      success: false,
      blocked: true,
      message: check.reason || 'This AI request is blocked by security policy.'
    });
    return null;
  }

  // Load saved AI permissions from MongoDB and enforce every permission server-side
  const user = await User.findById(req.authUser!.id).select('aiPermissions').lean();
  const perms: EffectiveAiPermissions = {
    ...DEFAULT_AI_PERMISSIONS,
    ...(user?.aiPermissions || {})
  };

  if (perms.allowReadAnalysis === false) {
    await recordAuditLog({
      userId: req.authUser!.userId,
      eventType: 'AI_ACTION_BLOCKED',
      result: 'blocked',
      message: 'Blocked AI request because Income & Expense Analysis permission is disabled.',
      req
    });
    res.status(403).json({
      success: false,
      blocked: true,
      permissionRequired: 'allowReadAnalysis',
      message: 'Income & Expense Analysis is disabled in Settings → Security → AI Permissions.'
    });
    return null;
  }

  const specificPerm = detectRequestedPermission(prompt, purpose);
  if (specificPerm && perms[specificPerm.key] === false) {
    await recordAuditLog({
      userId: req.authUser!.userId,
      eventType: 'AI_ACTION_BLOCKED',
      result: 'blocked',
      message: `Blocked AI request because ${specificPerm.label} permission is disabled.`,
      req
    });
    res.status(403).json({
      success: false,
      blocked: true,
      permissionRequired: specificPerm.key,
      message: `${specificPerm.label} is disabled in Settings → Security → AI Permissions.`
    });
    return null;
  }

  return perms;
}

const handleStreamingAIRequest = async (req: AuthenticatedRequest, res: any) => {
  const perms = await guardAiRequest(req, res);
  if (!perms) return;
  try {
    const safeContext = sanitizeFinancialContext(req.body?.financialContext, perms);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    await streamAIResponse(req.body.prompt, safeContext, (chunk: string) => {
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
    });

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error: any) {
    console.error('AI Streaming route error:', error?.message || 'Unknown error');
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: 'Failed to stream AI response.'
      });
    }
    res.write(`data: ${JSON.stringify({ error: 'Stream error occurred.' })}\n\n`);
    res.end();
  }
};

const handleAIRequest = async (req: AuthenticatedRequest, res: any) => {
  if (req.body?.stream === true || req.headers.accept === 'text/event-stream') {
    return handleStreamingAIRequest(req, res);
  }
  const perms = await guardAiRequest(req, res);
  if (!perms) return;
  try {
    const safeContext = sanitizeFinancialContext(req.body?.financialContext, perms);
    const response = await generateAIResponse(req.body.prompt, safeContext);
    return res.json({ success: true, response });
  } catch (error: any) {
    console.error('AI route error:', error?.message || 'Unknown error');
    return res.status(500).json({
      success: false,
      message: 'Failed to generate AI response.'
    });
  }
};

router.post('/analyze', async (req: AuthenticatedRequest, res: any) => {
  try {
    const result = await runGeminiFinancialAnalysis(
      req.authUser!.userId,
      req.authUser!.id,
      req.body || {}
    );
    return res.status(200).json({ success: true, ...result });
  } catch (error: any) {
    const status = typeof error?.statusCode === 'number' ? error.statusCode : 500;
    return res.status(status).json({
      success: false,
      message: error?.message || 'Failed to run AI financial analysis.'
    });
  }
});

router.post('/stream', handleStreamingAIRequest);
router.post('/advisor', handleAIRequest);
router.post('/', handleAIRequest);

export default router;
