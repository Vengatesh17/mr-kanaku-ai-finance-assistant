import mongoose, { Document, Schema } from 'mongoose';

export type TransactionType = 'income' | 'expense';

export interface ITransaction extends Document {
  userId: string;
  clientId?: string;
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  date: string; // YYYY-MM-DD
  source: 'client' | 'api';
  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<ITransaction>(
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
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: true
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    category: {
      type: String,
      required: true,
      trim: true,
      default: 'Other Expense'
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    date: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{4}-\d{2}-\d{2}$/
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

transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ userId: 1, type: 1, date: -1 });
transactionSchema.index({ userId: 1, clientId: 1 }, { unique: true, sparse: true });

export const Transaction =
  (mongoose.models.Transaction as mongoose.Model<ITransaction>) ||
  mongoose.model<ITransaction>('Transaction', transactionSchema);
