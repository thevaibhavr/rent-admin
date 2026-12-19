import mongoose, { Document, Model, Schema } from 'mongoose';

export type ExpenseCategory =
  | 'market_purchase'
  | 'repair_maintenance'
  | 'transport'
  | 'utilities'
  | 'packaging'
  | 'other'
  | (string & {});

export type ExpensePaymentMethod =
  | 'cash'
  | 'upi'
  | 'bank_transfer'
  | 'card'
  | 'other';

export interface IExpense extends Document {
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: Date;
  vendor?: string;
  paymentMethod: ExpensePaymentMethod;
  paidBy?: string;
  receiptImage?: string;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IExpense>(
  {
    title: {
      type: String,
      required: [true, 'Please provide an expense title'],
      trim: true,
      maxlength: [150, 'Expense title cannot be more than 150 characters'],
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: [50, 'Category cannot be more than 50 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Please provide the expense amount'],
      min: [0.01, 'Expense amount must be greater than zero'],
    },
    expenseDate: {
      type: Date,
      required: [true, 'Please provide the expense date'],
    },
    vendor: {
      type: String,
      trim: true,
      maxlength: [150, 'Vendor cannot be more than 150 characters'],
    },
    paymentMethod: {
      type: String,
      required: true,
      enum: ['cash', 'upi', 'bank_transfer', 'card', 'other'],
      default: 'cash',
    },
    paidBy: {
      type: String,
      trim: true,
      maxlength: [100, 'Payer name cannot be more than 100 characters'],
    },
    receiptImage: {
      type: String,
      trim: true,
      maxlength: [1000, 'Receipt URL cannot be more than 1000 characters'],
    },
    note: {
      type: String,
      trim: true,
      maxlength: [1000, 'Note cannot be more than 1000 characters'],
    },
  },
  { timestamps: true },
);

expenseSchema.index({ expenseDate: -1, category: 1 });

const Expense: Model<IExpense> =
  mongoose.models.Expense || mongoose.model<IExpense>('Expense', expenseSchema);

export default Expense;
