import mongoose, { Document, Schema } from 'mongoose';

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'critical';

export interface ISecurityNotification extends Document {
  userId: string;
  eventKey: string;
  severity: NotificationSeverity;
  category: 'auth' | '2fa' | 'session' | 'ai' | 'security';
  title: string;
  description: string;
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
    severity: { type: String, enum: ['info', 'success', 'warning', 'critical'], default: 'info' },
    category: { type: String, enum: ['auth', '2fa', 'session', 'ai', 'security'], default: 'security' },
    title: { type: String, required: true, maxlength: 120 },
    description: { type: String, required: true, maxlength: 360 },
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

export const SecurityNotification =
  (mongoose.models.SecurityNotification as mongoose.Model<ISecurityNotification>) ||
  mongoose.model<ISecurityNotification>('SecurityNotification', securityNotificationSchema);
