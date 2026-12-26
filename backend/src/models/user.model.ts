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
