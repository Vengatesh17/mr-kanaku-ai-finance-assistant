import { z } from 'zod';
import { IFinancialAlertPreferences, User } from '../models/index.js';
import { recordAuditLog } from './security.service.js';
import { Request } from 'express';

export const CANONICAL_DEFAULT_SETTINGS: IFinancialAlertPreferences = {
  budgetAlerts: true,
  goalAlerts: true,
  budgetWarningAlerts: true,
  budgetLimitAlerts: true,
  budgetExceededAlerts: true,
  overspendingAlerts: true,
  lowBalanceAlerts: false, // inactive until threshold configured
  lowSavingsAlerts: true,
  unusualSpendingAlerts: true,
  healthDeclineAlerts: true,
  goalDeadlineAlerts: true,
  goalAchievementAlerts: true,
  monthlySummaryAlerts: true,
  budgetWarningPct: 80,
  lowBalanceThreshold: null,
  savingsTargetPct: 20,
  unusualSpendingThresholdPct: 50,
  unusualSpendingMinDiff: 1000,
  healthDeclineThreshold: 10,
  goalReminderDays: 7,
  incomeReminderSchedule: {
    enabled: false, // inactive until explicitly configured
    expectedDay: null,
    expectedAmount: null,
    frequency: 'monthly',
    graceDays: 2,
    label: 'Expected Income'
  },
  quietHours: {
    enabled: false,
    startTime: '22:00',
    endTime: '07:00'
  },
  aiAnalysis: {
    onDemandEnabled: true,
    monthlyAutoReviewEnabled: false // explicit opt-in required
  },
  timezone: 'Asia/Kolkata',
  schemaVersion: 2,
  updatedAt: null
};

export const MANDATORY_SECURITY_NOTIFICATIONS = [
  { key: 'criticalSecurityAlerts', label: 'Critical Security Alerts', locked: true, enabled: true },
  { key: 'unauthorizedAccessWarnings', label: 'Unauthorized Access Warnings', locked: true, enabled: true },
  { key: 'suspiciousLoginMonitoring', label: 'Suspicious Login Monitoring', locked: true, enabled: true },
  { key: 'aiApprovalRequirements', label: 'AI Financial Action Approvals', locked: true, enabled: true },
  { key: 'sessionAndAuthProtections', label: 'Authentication & Session Isolation', locked: true, enabled: true }
] as const;

const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const isValidTimeZone = (tz: string): boolean => {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

// Strict schema rejects any unknown or unauthorized fields (prevents mass-assignment!)
export const notificationSettingsPatchSchema = z
  .object({
    budgetWarningAlerts: z.boolean().optional(),
    budgetLimitAlerts: z.boolean().optional(),
    budgetExceededAlerts: z.boolean().optional(),
    overspendingAlerts: z.boolean().optional(),
    lowBalanceAlerts: z.boolean().optional(),
    lowSavingsAlerts: z.boolean().optional(),
    unusualSpendingAlerts: z.boolean().optional(),
    healthDeclineAlerts: z.boolean().optional(),
    goalDeadlineAlerts: z.boolean().optional(),
    goalAchievementAlerts: z.boolean().optional(),
    monthlySummaryAlerts: z.boolean().optional(),
    budgetWarningPct: z.number().int().min(1).max(99).optional(),
    lowBalanceThreshold: z.number().finite().min(0).max(100_000_000).nullable().optional(),
    savingsTargetPct: z.number().finite().min(0).max(100).optional(),
    unusualSpendingThresholdPct: z.number().finite().min(10).max(500).optional(),
    unusualSpendingMinDiff: z.number().finite().min(0).max(10_000_000).optional(),
    healthDeclineThreshold: z.number().int().min(1).max(100).optional(),
    goalReminderDays: z.number().int().min(1).max(60).optional(),
    incomeReminderSchedule: z
      .object({
        enabled: z.boolean().optional(),
        expectedDay: z.number().int().min(1).max(31).nullable().optional(),
        expectedAmount: z.number().finite().min(0).max(100_000_000).nullable().optional(),
        frequency: z.enum(['monthly', 'biweekly', 'weekly']).optional(),
        graceDays: z.number().int().min(0).max(14).optional(),
        label: z.string().trim().min(1).max(80).optional()
      })
      .strict()
      .optional(),
    quietHours: z
      .object({
        enabled: z.boolean().optional(),
        startTime: z.string().regex(HH_MM_REGEX, 'Start time must be HH:MM (24-hour format).').optional(),
        endTime: z.string().regex(HH_MM_REGEX, 'End time must be HH:MM (24-hour format).').optional()
      })
      .strict()
      .optional(),
    aiAnalysis: z
      .object({
        onDemandEnabled: z.boolean().optional(),
        monthlyAutoReviewEnabled: z.boolean().optional()
      })
      .strict()
      .optional(),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine((v) => isValidTimeZone(v), 'Invalid IANA timezone identifier.')
      .optional()
  })
  .strict();

export const resolveEffectiveIncomeDay = (expectedDay: number, year: number, month: number): number => {
  const daysInMonth = new Date(year, month, 0).getDate();
  return Math.min(Math.max(1, Math.round(expectedDay)), daysInMonth);
};

/**
 * Timezone-aware quiet-hours check supporting overnight ranges (e.g., 22:00 -> 07:00).
 */
export const isInsideQuietHours = (
  date: Date,
  quietHours?: { enabled?: boolean; startTime?: string; endTime?: string } | null,
  timezone = 'Asia/Kolkata'
): boolean => {
  if (!quietHours?.enabled) return false;
  const startMatch = String(quietHours.startTime || '').match(HH_MM_REGEX);
  const endMatch = String(quietHours.endTime || '').match(HH_MM_REGEX);
  if (!startMatch || !endMatch) return false;

  const startMins = Number(startMatch[1]) * 60 + Number(startMatch[2]);
  const endMins = Number(endMatch[1]) * 60 + Number(endMatch[2]);
  if (startMins === endMins) return false;

  let curHour = date.getHours();
  let curMin = date.getMinutes();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: isValidTimeZone(timezone) ? timezone : 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(date);
    curHour = Number(parts.find((p) => p.type === 'hour')?.value ?? curHour) % 24;
    curMin = Number(parts.find((p) => p.type === 'minute')?.value ?? curMin);
  } catch {
    // fallback to Date hours/minutes
  }
  const curMins = curHour * 60 + curMin;

  if (startMins < endMins) {
    return curMins >= startMins && curMins < endMins;
  }
  // Overnight window (e.g. 22:00 to 07:00)
  return curMins >= startMins || curMins < endMins;
};

export const mergeWithDefaultSettings = (stored?: Partial<IFinancialAlertPreferences> | null): IFinancialAlertPreferences => {
  const s = stored || {};
  return {
    ...CANONICAL_DEFAULT_SETTINGS,
    ...s,
    incomeReminderSchedule: {
      ...CANONICAL_DEFAULT_SETTINGS.incomeReminderSchedule,
      ...(s.incomeReminderSchedule || {})
    },
    quietHours: {
      ...CANONICAL_DEFAULT_SETTINGS.quietHours,
      ...(s.quietHours || {})
    },
    aiAnalysis: {
      ...CANONICAL_DEFAULT_SETTINGS.aiAnalysis,
      ...(s.aiAnalysis || {})
    },
    schemaVersion: 2,
    updatedAt: s.updatedAt || null
  };
};

export const getNotificationSettingsForUser = async (userAccountId: string) => {
  const user = await User.findById(userAccountId).select('financialAlertPreferences').lean();
  return {
    preferences: mergeWithDefaultSettings(user?.financialAlertPreferences || null),
    mandatorySecurity: MANDATORY_SECURITY_NOTIFICATIONS
  };
};

export class SettingsValidationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const updateNotificationSettingsForUser = async (
  userAccountId: string,
  userEmail: string,
  rawBody: unknown,
  req?: Request
) => {
  const parsed = notificationSettingsPatchSchema.parse(rawBody || {});
  const existing = await User.findById(userAccountId).select('financialAlertPreferences').lean();
  const current = mergeWithDefaultSettings(existing?.financialAlertPreferences || null);

  const next: IFinancialAlertPreferences = {
    ...current,
    ...parsed,
    incomeReminderSchedule: {
      ...current.incomeReminderSchedule,
      ...(parsed.incomeReminderSchedule || {})
    },
    quietHours: {
      ...current.quietHours,
      ...(parsed.quietHours || {})
    },
    aiAnalysis: {
      ...current.aiAnalysis,
      ...(parsed.aiAnalysis || {})
    },
    schemaVersion: 2,
    updatedAt: new Date()
  };

  // Enforce safe invariants
  if (next.lowBalanceAlerts && (next.lowBalanceThreshold === null || next.lowBalanceThreshold === undefined)) {
    throw new SettingsValidationError('Configure a low balance threshold before enabling low balance alerts.', 400);
  }
  if (next.incomeReminderSchedule.enabled && !next.incomeReminderSchedule.expectedDay) {
    throw new SettingsValidationError('Select an expected income day (1–31) before enabling income reminders.', 400);
  }

  // Keep legacy umbrella flags synced safely
  next.budgetAlerts = Boolean(next.budgetWarningAlerts || next.budgetLimitAlerts || next.budgetExceededAlerts);
  next.goalAlerts = Boolean(next.goalDeadlineAlerts || next.goalAchievementAlerts);

  await User.updateOne(
    { _id: userAccountId },
    { $set: { financialAlertPreferences: next } }
  );

  await recordAuditLog({
    userId: userEmail,
    eventType: 'NOTIFICATION_SETTINGS_UPDATED',
    result: 'success',
    message: 'Financial alert preferences and thresholds updated. Mandatory security protections remain locked.',
    req
  });

  return {
    preferences: next,
    mandatorySecurity: MANDATORY_SECURITY_NOTIFICATIONS
  };
};

export const resetNotificationSettingsForUser = async (
  userAccountId: string,
  userEmail: string,
  req?: Request
) => {
  const fresh: IFinancialAlertPreferences = {
    ...CANONICAL_DEFAULT_SETTINGS,
    incomeReminderSchedule: { ...CANONICAL_DEFAULT_SETTINGS.incomeReminderSchedule },
    quietHours: { ...CANONICAL_DEFAULT_SETTINGS.quietHours },
    aiAnalysis: { ...CANONICAL_DEFAULT_SETTINGS.aiAnalysis },
    schemaVersion: 2,
    updatedAt: new Date()
  };

  // Resets ONLY financial alert preferences — never security settings, 2FA, or financial records!
  await User.updateOne(
    { _id: userAccountId },
    { $set: { financialAlertPreferences: fresh } }
  );

  await recordAuditLog({
    userId: userEmail,
    eventType: 'NOTIFICATION_SETTINGS_RESET',
    result: 'success',
    message: 'Financial alert preferences reset to defaults. Security settings unchanged.',
    req
  });

  return {
    preferences: fresh,
    mandatorySecurity: MANDATORY_SECURITY_NOTIFICATIONS
  };
};
