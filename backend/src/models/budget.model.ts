import mongoose, { Document, Schema } from 'mongoose';

export interface IBudgetCategory {
  id: string;
  name: string;
  budget: number;
  planned: number;
  color: string;
  icon: string;
}

export interface IBudget extends Document {
  userId: string;
  yearMonth: string; // YYYY-MM
  monthlyIncome: number;
  categories: IBudgetCategory[];
  source: 'client' | 'api';
  createdAt: Date;
  updatedAt: Date;
}

const budgetCategorySchema = new Schema<IBudgetCategory>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    budget: { type: Number, default: 0, min: 0 },
    planned: { type: Number, default: 0, min: 0 },
    color: { type: String, default: '#D49D4F' },
    icon: { type: String, default: 'Layers' }
  },
  { _id: false }
);

const budgetSchema = new Schema<IBudget>(
  {
    userId: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true
    },
    yearMonth: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{4}-\d{2}$/
    },
    monthlyIncome: {
      type: Number,
      default: 0,
      min: 0
    },
    categories: {
      type: [budgetCategorySchema],
      default: []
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

budgetSchema.index({ userId: 1, yearMonth: 1 }, { unique: true });

export const Budget =
  (mongoose.models.Budget as mongoose.Model<IBudget>) ||
  mongoose.model<IBudget>('Budget', budgetSchema);
