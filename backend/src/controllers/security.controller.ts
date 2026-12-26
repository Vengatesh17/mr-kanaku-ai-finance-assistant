import { Response } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';
import { User } from '../models/index.js';
import {
  clearAuthCookie
} from '../services/auth.service.js';
import { evaluateAndPersistFinancialAlertsForUser } from '../services/financialAlert.service.js';
import {
  getActiveSessions,
  getLoginHistory,
  getNotificationsForUser,
  getPendingToastNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  recordAuditLog,
  revokeSessionById
} from '../services/security.service.js';
import {
  AI_ALWAYS_BLOCKED_ACTIONS,
  AI_CONFIRMATION_REQUIRED_ACTIONS,
  AI_PERMITTED_READ_ACTIONS,
  AiActionError,
  approveAndExecuteAiAction,
  listPendingAiActions,
  proposeAiAction,
  rejectAiAction,
  updateAiPermissions
} from '../services/aiAction.service.js';

function handleErr(res: Response, error: any, fallback: string) {
  if (error instanceof AiActionError) {
    return res.status(error.statusCode).json({ success: false, message: error.message });
  }
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Invalid request data.',
      issues: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    });
  }
  console.error('Security controller error:', error?.message || 'Unexpected error');
  return res.status(500).json({ success: false, message: fallback });
}

const parseSafeLimit = (raw: unknown, fallback = 30, max = 100): number => {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.min(max, Math.max(1, Math.round(num)));
};

const DEFAULT_NOTIFICATION_PREFS = {
  loginAlerts: true,
  securityChanges: true,
  aiActionAlerts: true,
  sessionAlerts: true
};

export const listSessions = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const sessions = await getActiveSessions(req.authUser!.userId, req.authUser!.jti);
    return res.json({ success: true, sessions });
  } catch (error) {
    return handleErr(res, error, 'Failed to fetch active sessions.');
  }
};

export const revokeSession = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const sessionId = String(req.params.id || '');
    if (!mongoose.isValidObjectId(sessionId)) {
      return res.status(400).json({ success: false, message: 'Invalid session identifier.' });
    }
    const revoked = await revokeSessionById(req.authUser!.userId, sessionId);
    if (!revoked) {
      return res.status(404).json({ success: false, message: 'Active session not found.' });
    }
    const revokedCurrent = Boolean(req.authUser?.jti && revoked.jti === req.authUser.jti);
    if (revokedCurrent) {
      clearAuthCookie(res);
    }
    await recordAuditLog({
      userId: req.authUser!.userId,
      eventType: 'SESSION_REVOKED',
      result: 'success',
      message: `Revoked session on ${revoked.browser} (${revoked.deviceType}).`,
      req
    });
    return res.json({
      success: true,
      revokedCurrent,
      message: revokedCurrent ? 'Current session revoked.' : 'Session revoked successfully.'
    });
  } catch (error) {
    return handleErr(res, error, 'Failed to revoke session.');
  }
};

export const listLoginHistory = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const logs = await getLoginHistory(req.authUser!.userId, parseSafeLimit(req.query.limit, 30, 100));
    return res.json({ success: true, logs });
  } catch (error) {
    return handleErr(res, error, 'Failed to load login history.');
  }
};

export const listNotifications = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const categoryRaw = String(req.query.category || '').trim().toLowerCase();
    const category = ['financial', 'security', 'ai'].includes(categoryRaw) ? categoryRaw : undefined;
    const unread = req.query.unread === 'true' || req.query.unread === '1';
    const offset = Number(req.query.offset) || 0;
    const data = await getNotificationsForUser(
      req.authUser!.userId,
      parseSafeLimit(req.query.limit, 30, 100),
      { category, unread, offset }
    );
    return res.json({ success: true, ...data });
  } catch (error) {
    return handleErr(res, error, 'Failed to load security notifications.');
  }
};

export const listPendingToasts = async (req: AuthenticatedRequest, res: Response) => {
  try {
    // Lightweight throttled catch-up evaluation (safe under Render free-tier sleep/wake)
    await evaluateAndPersistFinancialAlertsForUser(req.authUser!.userId).catch(() => {});
    const notifications = await getPendingToastNotifications(req.authUser!.userId);
    return res.json({ success: true, notifications });
  } catch (error) {
    return handleErr(res, error, 'Failed to fetch pending notifications.');
  }
};

export const readNotification = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.params.id || '');
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID.' });
    }
    const updated = await markNotificationRead(
      req.authUser!.userId,
      id,
      Boolean(req.body?.acknowledge)
    );
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    return res.json({ success: true, notification: updated });
  } catch (error) {
    return handleErr(res, error, 'Failed to update notification.');
  }
};

export const readAllNotifications = async (req: AuthenticatedRequest, res: Response) => {
  try {
    await markAllNotificationsRead(req.authUser!.userId);
    return res.json({ success: true });
  } catch (error) {
    return handleErr(res, error, 'Failed to mark notifications read.');
  }
};

export const getNotificationPrefs = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await User.findById(req.authUser!.id).select('notificationPreferences').lean();
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }
    return res.json({
      success: true,
      preferences: {
        ...DEFAULT_NOTIFICATION_PREFS,
        ...(user.notificationPreferences || {})
      }
    });
  } catch (error) {
    return handleErr(res, error, 'Failed to fetch notification preferences.');
  }
};

export const updateNotificationPrefs = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const allowed = ['loginAlerts', 'securityChanges', 'aiActionAlerts', 'sessionAlerts'] as const;
    const patch: Record<string, boolean> = {};
    for (const key of allowed) {
      if (typeof req.body?.[key] === 'boolean') {
        patch[`notificationPreferences.${key}`] = req.body[key];
      }
    }
    if (Object.keys(patch).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Provide at least one valid boolean notification preference.'
      });
    }
    const user = await User.findByIdAndUpdate(
      req.authUser!.id,
      { $set: patch },
      { new: true }
    ).select('notificationPreferences').lean();
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }
    await recordAuditLog({
      userId: req.authUser!.userId,
      eventType: 'NOTIFICATION_PREFERENCES_UPDATED',
      result: 'success',
      message: 'Optional security notification preferences updated. Critical alerts remain active.',
      req
    });
    return res.json({
      success: true,
      message: 'Security notification preferences saved.',
      preferences: {
        ...DEFAULT_NOTIFICATION_PREFS,
        ...(user.notificationPreferences || {})
      }
    });
  } catch (error) {
    return handleErr(res, error, 'Failed to update notification preferences.');
  }
};

export const getAiPermissionsHandler = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await User.findById(req.authUser!.id).select('aiPermissions').lean();
    return res.json({
      success: true,
      permissions: user?.aiPermissions || {
        allowReadAnalysis: true,
        allowBudgetSuggestions: true,
        allowGoalAnalysis: true,
        allowReportGeneration: true
      },
      policy: {
        allowedWithoutConfirmation: AI_PERMITTED_READ_ACTIONS,
        requireConfirmation: AI_CONFIRMATION_REQUIRED_ACTIONS,
        alwaysBlocked: AI_ALWAYS_BLOCKED_ACTIONS
      }
    });
  } catch (error) {
    return handleErr(res, error, 'Failed to load AI permissions.');
  }
};

export const updateAiPermissionsHandler = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const permissions = await updateAiPermissions(req.authUser!.userId, req.body || {}, req);
    return res.json({ success: true, permissions });
  } catch (error) {
    return handleErr(res, error, 'Failed to update AI permissions.');
  }
};

export const getPendingAiActionsHandler = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actions = await listPendingAiActions(req.authUser!.userId);
    return res.json({ success: true, actions });
  } catch (error) {
    return handleErr(res, error, 'Failed to load pending AI actions.');
  }
};

export const proposeAiActionHandler = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const action = await proposeAiAction(req.authUser!.userId, req.body || {}, req);
    return res.status(201).json({ success: true, action });
  } catch (error) {
    return handleErr(res, error, 'Failed to create AI action approval request.');
  }
};

export const approveAiActionHandler = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await approveAndExecuteAiAction(req.authUser!.userId, String(req.params.actionId || ''), req);
    return res.json({ success: true, ...result });
  } catch (error) {
    return handleErr(res, error, 'Failed to execute approved AI action.');
  }
};

export const rejectAiActionHandler = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await rejectAiAction(req.authUser!.userId, String(req.params.actionId || ''), req);
    return res.json({ success: true, ...result });
  } catch (error) {
    return handleErr(res, error, 'Failed to reject AI action.');
  }
};
