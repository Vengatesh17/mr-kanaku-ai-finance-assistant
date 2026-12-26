import mongoose, { Document, Schema } from 'mongoose';

export interface IAuditLog extends Document {
  userId: string; // lowercase email or 'anonymous'
  eventType: string;
  result: 'success' | 'failure' | 'blocked' | 'pending';
  message: string;
  deviceInfo: string;
  requestId: string;
  ipAddress: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    userId: { type: String, required: true, lowercase: true, trim: true, index: true },
    eventType: { type: String, required: true, index: true },
    result: { type: String, enum: ['success', 'failure', 'blocked', 'pending'], required: true },
    message: { type: String, required: true, maxlength: 400 },
    deviceInfo: { type: String, default: 'Unknown' },
    requestId: { type: String, required: true },
    ipAddress: { type: String, default: 'unknown' },
    createdAt: {
      type: Date,
      default: Date.now,
      index: { expireAfterSeconds: 90 * 24 * 60 * 60 } // 90-day retention
    }
  },
  { versionKey: false }
);

auditLogSchema.index({ userId: 1, createdAt: -1 });

export const AuditLog =
  (mongoose.models.AuditLog as mongoose.Model<IAuditLog>) ||
  mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
