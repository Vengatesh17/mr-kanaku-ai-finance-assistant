import mongoose, { Document, Schema } from 'mongoose';

export type AiActionType =
  | 'create_transaction'
  | 'update_transaction'
  | 'delete_transaction'
  | 'apply_budget'
  | 'replace_budget'
  | 'update_goal';

export interface IAiPendingAction extends Document {
  actionId: string;
  userId: string;
  actionType: AiActionType;
  title: string;
  description: string;
  explanation: string;
  currentValues: Record<string, any> | null;
  proposedValues: Record<string, any>;
  payloadHash: string;
  recordVersion: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'executed';
  expiresAt: Date;
  executedAt: Date | null;
  createdAt: Date;
}

const aiPendingActionSchema = new Schema<IAiPendingAction>(
  {
    actionId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, lowercase: true, trim: true, index: true },
    actionType: {
      type: String,
      enum: [
        'create_transaction',
        'update_transaction',
        'delete_transaction',
        'apply_budget',
        'replace_budget',
        'update_goal'
      ],
      required: true
    },
    title: { type: String, required: true, maxlength: 140 },
    description: { type: String, required: true, maxlength: 400 },
    explanation: { type: String, default: '', maxlength: 500 },
    currentValues: { type: Schema.Types.Mixed, default: null },
    proposedValues: { type: Schema.Types.Mixed, required: true },
    payloadHash: { type: String, required: true },
    recordVersion: { type: String, default: 'v0' },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'expired', 'executed'],
      default: 'pending',
      index: true
    },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    executedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export const AiPendingAction =
  (mongoose.models.AiPendingAction as mongoose.Model<IAiPendingAction>) ||
  mongoose.model<IAiPendingAction>('AiPendingAction', aiPendingActionSchema);
