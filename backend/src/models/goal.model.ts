import mongoose, { Document, Schema } from 'mongoose';

export interface IGoal extends Document {
  userId: string;
  clientId?: string;
  name: string;
  category: string;
  icon: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  source: 'client' | 'api';
  createdAt: Date;
  updatedAt: Date;
}

const goalSchema = new Schema<IGoal>(
  {
    userId: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true
    },
    clientId: {
      type: String,
      trim: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    category: {
      type: String,
      trim: true,
      default: 'Other'
    },
    icon: {
      type: String,
      trim: true,
      default: 'Target'
    },
    targetAmount: {
      type: Number,
      required: true,
      min: 0
    },
    currentAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    targetDate: {
      type: String,
      trim: true,
      default: ''
    },
    source: {
      type: String,
      enum: ['client', 'api'],
      default: 'api'
    }
  },
  {
    timestamps: true
  }
);

goalSchema.index({ userId: 1, clientId: 1 }, { unique: true, sparse: true });

export const Goal =
  (mongoose.models.Goal as mongoose.Model<IGoal>) ||
  mongoose.model<IGoal>('Goal', goalSchema);
