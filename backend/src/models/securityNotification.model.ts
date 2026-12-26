import mongoose, { Document, Schema } from 'mongoose';

export type NotificationSeverity = 'info' | 'success' | 'reminder' | 'warning' | 'high' | 'critical';
export type NotificationCategory = 'auth' | '2fa' | 'session' | 'ai' | 'security' | 'financial';

export interface ISecurityNotification extends Document {
  userId: string;
  eventKey: string;
  severity: NotificationSeverity;
  category: NotificationCategory;
  alertType?: string;
  title: string;
  description: string;
  amountOrPct?: string;
  period?: string;
  actionUrl?: string;
  active: boolean;
  resolvedAt?: Date | null;
  escalatedFrom?: string | null;
  requiresAcknowledgement: boolean;
  read: boolean;
  acknowledged: boolean;
  deliveredAsToast: boolean;
  createdAt: Date;
}

const securityNotificationSchema = new Schema<ISecurityNotification>(
  {
    userId: { type: String, required: true, lowercase: true, trim: true, index: true },
    eventKey: { type: String, required: true },
    severity: {
      type: String,
      enum: ['info', 'success', 'reminder', 'warning', 'high', 'critical'],
      default: 'info'
    },
    category: {
      type: String,
      enum: ['auth', '2fa', 'session', 'ai', 'security', 'financial'],
      default: 'security'
    },
    alertType: { type: String, trim: true, default: '' },
    title: { type: String, required: true, maxlength: 120 },
    description: { type: String, required: true, maxlength: 360 },
    amountOrPct: { type: String, trim: true, maxlength: 60, default: '' },
    period: { type: String, trim: true, maxlength: 20, default: '' },
    actionUrl: { type: String, trim: true, maxlength: 160, default: '' },
    active: { type: Boolean, default: true, index: true },
    resolvedAt: { type: Date, default: null },
    escalatedFrom: { type: String, trim: true, default: null },
    requiresAcknowledgement: { type: Boolean, default: false },
    read: { type: Boolean, default: false, index: true },
    acknowledged: { type: Boolean, default: false },
    deliveredAsToast: { type: Boolean, default: false },
    createdAt: {
      type: Date,
      default: Date.now,
      index: { expireAfterSeconds: 90 * 24 * 60 * 60 }
    }
  },
  { versionKey: false }
);

securityNotificationSchema.index({ userId: 1, createdAt: -1 });
securityNotificationSchema.index({ userId: 1, eventKey: 1 });
securityNotificationSchema.index({ userId: 1, category: 1, createdAt: -1 });

export const SecurityNotification =
  (mongoose.models.SecurityNotification as mongoose.Model<ISecurityNotification>) ||
  mongoose.model<ISecurityNotification>('SecurityNotification', securityNotificationSchema);
