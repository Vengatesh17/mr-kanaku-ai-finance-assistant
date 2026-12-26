import mongoose, { Document, Schema } from 'mongoose';

export interface IRateLimit extends Document {
  key: string;
  count: number;
  resetAt: Date;
}

const rateLimitSchema = new Schema<IRateLimit>(
  {
    key: { type: String, required: true, unique: true, index: true },
    count: { type: Number, default: 0, min: 0 },
    resetAt: { type: Date, required: true, index: { expires: 0 } }
  },
  { versionKey: false }
);

export const RateLimit =
  (mongoose.models.RateLimit as mongoose.Model<IRateLimit>) ||
  mongoose.model<IRateLimit>('RateLimit', rateLimitSchema);
