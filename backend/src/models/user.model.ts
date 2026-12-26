import mongoose, { Document, Schema } from 'mongoose';

export interface INotificationPreferences {
  loginAlerts: boolean;
  securityChanges: boolean;
  aiActionAlerts: boolean;
  sessionAlerts: boolean;
}

export interface IAiPermissions {
  allowReadAnalysis: boolean;
  allowBudgetSuggestions: boolean;
  allowGoalAnalysis: boolean;
  allowReportGeneration: boolean;
}

export interface IIncomeReminderSchedule {
  enabled: boolean;
  expectedDay: number | null;
  expectedAmount: number | null;
  frequency: 'monthly' | 'biweekly' | 'weekly';
  graceDays: number;
  label: string;
}

export interface IQuietHoursConfig {
  enabled: boolean;
  startTime: string; // HH:MM (24h)
  endTime: string;   // HH:MM (24h)
}

export interface IAiAnalysisPreferences {
  onDemandEnabled: boolean;
  monthlyAutoReviewEnabled: boolean;
}

export interface IFinancialAlertPreferences {
  // Legacy compatibility flags
  budgetAlerts: boolean;
  goalAlerts: boolean;
  // Granular Step 6 financial alert flags
  budgetWarningAlerts: boolean;
  budgetLimitAlerts: boolean;
  budgetExceededAlerts: boolean;
  overspendingAlerts: boolean;
  lowBalanceAlerts: boolean;
  lowSavingsAlerts: boolean;
  unusualSpendingAlerts: boolean;
  healthDeclineAlerts: boolean;
  goalDeadlineAlerts: boolean;
  goalAchievementAlerts: boolean;
  monthlySummaryAlerts: boolean;
  // Customizable thresholds
  budgetWarningPct: number;
  lowBalanceThreshold: number | null;
  savingsTargetPct: number;
  unusualSpendingThresholdPct: number;
  unusualSpendingMinDiff: number;
  healthDeclineThreshold: number;
  goalReminderDays: number;
  // Schedules, Quiet Hours, AI & Metadata
  incomeReminderSchedule: IIncomeReminderSchedule;
  quietHours: IQuietHoursConfig;
  aiAnalysis: IAiAnalysisPreferences;
  timezone: string;
  schemaVersion: number;
  updatedAt: Date | null;
}

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  failedLoginAttempts: number;
  lockUntil: Date | null;
  lockoutLevel: number;
  twoFactorEnabled: boolean;
  twoFactorSecretEncrypted: string | null;
  twoFactorPendingSecretEncrypted: string | null;
  twoFactorLastUsedStep: number | null;
  recoveryCodeHashes: string[];
  passwordResetTokenHash: string | null;
  passwordResetExpiresAt: Date | null;
  passwordChangedAt: Date | null;
  knownDevices: string[];
  notificationPreferences: INotificationPreferences;
  financialAlertPreferences?: IFinancialAlertPreferences;
  aiPermissions: IAiPermissions;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
      min: 0
    },
    lockUntil: {
      type: Date,
      default: null
    },
    lockoutLevel: {
      type: Number,
      default: 0,
      min: 0
    },
    twoFactorEnabled: {
      type: Boolean,
      default: false
    },
    twoFactorSecretEncrypted: {
      type: String,
      default: null,
      select: false
    },
    twoFactorPendingSecretEncrypted: {
      type: String,
      default: null,
      select: false
    },
    twoFactorLastUsedStep: {
      type: Number,
      default: null,
      select: false
    },
    recoveryCodeHashes: {
      type: [String],
      default: [],
      select: false
    },
    passwordResetTokenHash: {
      type: String,
      default: null,
      select: false
    },
    passwordResetExpiresAt: {
      type: Date,
      default: null,
      select: false
    },
    passwordChangedAt: {
      type: Date,
      default: null
    },
    knownDevices: {
      type: [String],
      default: []
    },
    notificationPreferences: {
      loginAlerts: { type: Boolean, default: true },
      securityChanges: { type: Boolean, default: true },
      aiActionAlerts: { type: Boolean, default: true },
      sessionAlerts: { type: Boolean, default: true }
    },
    financialAlertPreferences: {
      budgetAlerts: { type: Boolean, default: true },
      goalAlerts: { type: Boolean, default: true },
      budgetWarningAlerts: { type: Boolean, default: true },
      budgetLimitAlerts: { type: Boolean, default: true },
      budgetExceededAlerts: { type: Boolean, default: true },
      overspendingAlerts: { type: Boolean, default: true },
      lowBalanceAlerts: { type: Boolean, default: false },
      lowSavingsAlerts: { type: Boolean, default: true },
      unusualSpendingAlerts: { type: Boolean, default: true },
      healthDeclineAlerts: { type: Boolean, default: true },
      goalDeadlineAlerts: { type: Boolean, default: true },
      goalAchievementAlerts: { type: Boolean, default: true },
      monthlySummaryAlerts: { type: Boolean, default: true },
      budgetWarningPct: { type: Number, default: 80, min: 1, max: 99 },
      lowBalanceThreshold: { type: Number, default: null },
      savingsTargetPct: { type: Number, default: 20, min: 0, max: 100 },
      unusualSpendingThresholdPct: { type: Number, default: 50, min: 10, max: 500 },
      unusualSpendingMinDiff: { type: Number, default: 1000, min: 0 },
      healthDeclineThreshold: { type: Number, default: 10, min: 1, max: 100 },
      goalReminderDays: { type: Number, default: 7, min: 1, max: 60 },
      incomeReminderSchedule: {
        enabled: { type: Boolean, default: false },
        expectedDay: { type: Number, default: null, min: 1, max: 31 },
        expectedAmount: { type: Number, default: null, min: 0 },
        frequency: { type: String, enum: ['monthly', 'biweekly', 'weekly'], default: 'monthly' },
        graceDays: { type: Number, default: 2, min: 0, max: 14 },
        label: { type: String, default: 'Expected Income', maxlength: 80 }
      },
      quietHours: {
        enabled: { type: Boolean, default: false },
        startTime: { type: String, default: '22:00' },
        endTime: { type: String, default: '07:00' }
      },
      aiAnalysis: {
        onDemandEnabled: { type: Boolean, default: true },
        monthlyAutoReviewEnabled: { type: Boolean, default: false }
      },
      timezone: { type: String, default: 'Asia/Kolkata' },
      schemaVersion: { type: Number, default: 2 },
      updatedAt: { type: Date, default: null }
    },
    aiPermissions: {
      allowReadAnalysis: { type: Boolean, default: true },
      allowBudgetSuggestions: { type: Boolean, default: true },
      allowGoalAnalysis: { type: Boolean, default: true },
      allowReportGeneration: { type: Boolean, default: true }
    }
  },
  {
    timestamps: true
  }
);

export const User =
  (mongoose.models.User as mongoose.Model<IUser>) ||
  mongoose.model<IUser>('User', userSchema);
