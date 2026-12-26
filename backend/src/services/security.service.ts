import { Request } from 'express';
import {
  AuditLog,
  NotificationSeverity,
  SecurityNotification,
  Session,
  User
} from '../models/index.js';
import { generateRequestId, getClientIp, parseDeviceInfo, sanitizeText } from '../utils/security.util.js';

export const recordAuditLog = async (params: {
  userId: string;
  eventType: string;
  result: 'success' | 'failure' | 'blocked' | 'pending';
  message: string;
  req?: Request;
  deviceInfo?: string;
  ipAddress?: string;
}) => {
  try {
    const device = params.req ? parseDeviceInfo(params.req) : null;
    await AuditLog.create({
      userId: (params.userId || 'anonymous').trim().toLowerCase(),
      eventType: params.eventType,
      result: params.result,
      message: sanitizeText(params.message),
      deviceInfo: params.deviceInfo || device?.deviceInfo || 'Unknown',
      requestId: generateRequestId(),
      ipAddress: params.ipAddress || (params.req ? getClientIp(params.req) : 'unknown')
    });
  } catch (err) {
    console.error('Audit log write failed:', err instanceof Error ? err.message : err);
  }
};

export const createSecurityNotification = async (params: {
  userId: string;
  severity: NotificationSeverity;
  category: 'auth' | '2fa' | 'session' | 'ai' | 'security';
  title: string;
  description: string;
  eventKey?: string;
  requiresAcknowledgement?: boolean;
}) => {
  const userId = params.userId.trim().toLowerCase();
  if (!userId) return null;

  try {
    // Check user notification preferences for non-critical alerts
    if (params.severity !== 'critical') {
      const user = await User.findOne({ email: userId }).select('notificationPreferences').lean();
      const prefs = user?.notificationPreferences;
      if (prefs) {
        if (params.category === 'auth' && prefs.loginAlerts === false) return null;
        if (params.category === '2fa' && prefs.securityChanges === false) return null;
        if (params.category === 'session' && prefs.sessionAlerts === false) return null;
        if (params.category === 'ai' && prefs.aiActionAlerts === false) return null;
      }
    }

    const eventKey = params.eventKey || `${params.category}:${params.title}`.toLowerCase().replace(/\s+/g, '_');

    // Deduplicate identical alerts within 2 minutes
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);
    const duplicate = await SecurityNotification.findOne({
      userId,
      eventKey,
      createdAt: { $gte: twoMinutesAgo }
    }).lean();
    if (duplicate) return duplicate;

    return await SecurityNotification.create({
      userId,
      eventKey,
      severity: params.severity,
      category: params.category,
      title: sanitizeText(params.title).slice(0, 120),
      description: sanitizeText(params.description).slice(0, 360),
      requiresAcknowledgement: Boolean(params.requiresAcknowledgement || params.severity === 'critical'),
      read: false,
      acknowledged: false,
      deliveredAsToast: false
    });
  } catch (err) {
    console.error('Security notification write failed:', err instanceof Error ? err.message : err);
    return null;
  }
};

export const getNotificationsForUser = async (
  userId: string,
  limit = 30,
  options: { category?: string; unread?: boolean; offset?: number } = {}
) => {
  const uid = userId.trim().toLowerCase();
  const safeLimit = Number.isFinite(limit) ? Math.min(100, Math.max(1, Math.round(limit))) : 30;
  const safeOffset = Number.isFinite(options.offset) ? Math.max(0, Math.round(options.offset!)) : 0;

  const filter: Record<string, any> = { userId: uid };
  if (options.category === 'financial') {
    filter.category = 'financial';
  } else if (options.category === 'ai') {
    filter.category = 'ai';
  } else if (options.category === 'security') {
    filter.category = { $nin: ['financial', 'ai'] };
  }
  if (options.unread === true) {
    filter.read = false;
  }

  const [items, unreadCount] = await Promise.all([
    SecurityNotification.find(filter)
      .sort({ createdAt: -1 })
      .skip(safeOffset)
      .limit(safeLimit)
      .lean(),
    SecurityNotification.countDocuments({ userId: uid, read: false })
  ]);

  return {
    unreadCount,
    notifications: items.map((n) => ({
      id: String(n._id),
      severity: n.severity,
      category: n.category,
      alertType: n.alertType || '',
      title: n.title,
      description: n.description,
      amountOrPct: n.amountOrPct || '',
      period: n.period || '',
      actionUrl: n.actionUrl || '',
      active: n.active !== false,
      resolvedAt: n.resolvedAt || null,
      escalatedFrom: n.escalatedFrom || null,
      requiresAcknowledgement: n.requiresAcknowledgement,
      read: n.read,
      acknowledged: n.acknowledged,
      createdAt: n.createdAt
    }))
  };
};

export const getPendingToastNotifications = async (userId: string) => {
  const uid = userId.trim().toLowerCase();
  const pending = await SecurityNotification.find({
    userId: uid,
    deliveredAsToast: false
  })
    .sort({ createdAt: -1 })
    .limit(5)
    .lean();

  if (pending.length > 0) {
    await SecurityNotification.updateMany(
      { _id: { $in: pending.map((p) => p._id) }, userId: uid },
      { $set: { deliveredAsToast: true } }
    );
  }

  return pending.map((n) => ({
    id: String(n._id),
    severity: n.severity,
    category: n.category,
    alertType: n.alertType || '',
    title: n.title,
    description: n.description,
    amountOrPct: n.amountOrPct || '',
    period: n.period || '',
    actionUrl: n.actionUrl || '',
    active: n.active !== false,
    resolvedAt: n.resolvedAt || null,
    requiresAcknowledgement: n.requiresAcknowledgement,
    read: n.read,
    createdAt: n.createdAt
  }));
};

export const markNotificationRead = async (userId: string, notificationId: string, acknowledge = false) => {
  const uid = userId.trim().toLowerCase();
  const update: Record<string, boolean> = { read: true, deliveredAsToast: true };
  if (acknowledge) update.acknowledged = true;

  const updated = await SecurityNotification.findOneAndUpdate(
    { _id: notificationId, userId: uid },
    { $set: update },
    { new: true }
  ).lean();

  return updated ? { id: String(updated._id), read: updated.read, acknowledged: updated.acknowledged } : null;
};

export const markAllNotificationsRead = async (userId: string) => {
  const uid = userId.trim().toLowerCase();
  await SecurityNotification.updateMany(
    { userId: uid, read: false },
    { $set: { read: true, deliveredAsToast: true } }
  );
  return { success: true };
};

export const getLoginHistory = async (userId: string, limit = 30) => {
  const uid = userId.trim().toLowerCase();
  const safeLimit = Number.isFinite(limit) ? Math.min(100, Math.max(1, Math.round(limit))) : 30;
  const logs = await AuditLog.find({ userId: uid })
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();

  return logs.map((l) => ({
    id: String(l._id),
    eventType: l.eventType,
    result: l.result,
    message: l.message,
    deviceInfo: l.deviceInfo,
    requestId: l.requestId,
    createdAt: l.createdAt
  }));
};

export const getActiveSessions = async (userEmail: string, currentJti?: string) => {
  const uid = userEmail.trim().toLowerCase();
  const now = new Date();
  const sessions = await Session.find({
    userEmail: uid,
    revokedAt: null,
    expiresAt: { $gt: now }
  })
    .sort({ lastActiveAt: -1 })
    .lean();

  return sessions.map((s) => ({
    id: String(s._id),
    deviceType: s.deviceType,
    browser: s.browser,
    os: s.os,
    lastActiveAt: s.lastActiveAt,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
    isCurrent: Boolean(currentJti && s.jti === currentJti)
  }));
};

export const revokeSessionById = async (userEmail: string, sessionId: string, reason = 'user_revoked') => {
  const uid = userEmail.trim().toLowerCase();
  const session = await Session.findOneAndUpdate(
    { _id: sessionId, userEmail: uid, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } },
    { new: true }
  ).lean();
  return session;
};

export const revokeAllUserSessions = async (
  userEmail: string,
  options: { exceptJti?: string; reason?: string } = {}
) => {
  const uid = userEmail.trim().toLowerCase();
  const filter: Record<string, any> = {
    userEmail: uid,
    revokedAt: null
  };
  if (options.exceptJti) {
    filter.jti = { $ne: options.exceptJti };
  }
  const res = await Session.updateMany(filter, {
    $set: {
      revokedAt: new Date(),
      revokedReason: options.reason || 'logout_all_devices'
    }
  });
  return res.modifiedCount;
};

