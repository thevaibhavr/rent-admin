import type { FieldError } from '@/app/api/categories/validation';

const PAYMENT_METHODS = ['cash', 'upi', 'bank_transfer', 'card', 'other'] as const;

function validateText(
  body: Record<string, unknown>,
  field: string,
  label: string,
  min: number,
  max: number,
  partial: boolean,
  errors: FieldError[],
) {
  if (partial && body[field] === undefined) return;
  const value = typeof body[field] === 'string' ? body[field].trim() : body[field];
  if (typeof value === 'string') body[field] = value;
  if (typeof value !== 'string' || value.length < min || value.length > max) {
    errors.push({
      type: 'field',
      value,
      msg: `${label} must be between ${min} and ${max} characters`,
      path: field,
      location: 'body',
    });
  }
}

export function validateExpenseBody(
  body: Record<string, unknown>,
  partial: boolean,
): FieldError[] {
  const errors: FieldError[] = [];
  const push = (value: unknown, msg: string, path: string) =>
    errors.push({ type: 'field', value, msg, path, location: 'body' });

  validateText(body, 'title', 'Expense title', 2, 150, partial, errors);

  if (!partial || body.category !== undefined) {
    if (
      typeof body.category !== 'string' ||
      body.category.trim().length < 2 ||
      body.category.trim().length > 50
    ) {
      push(body.category, 'Category must be between 2 and 50 characters', 'category');
    } else {
      body.category = body.category.trim();
    }
  }

  if (!partial || body.amount !== undefined) {
    const value = body.amount;
    const amount =
      typeof value === 'number'
        ? value
        : typeof value === 'string' && value.trim()
          ? Number(value)
          : NaN;
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
      push(value, 'Amount must be greater than zero', 'amount');
    } else {
      body.amount = amount;
    }
  }

  if (!partial || body.expenseDate !== undefined) {
    const value = body.expenseDate;
    const date =
      typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? new Date(`${value}T00:00:00.000Z`)
        : null;
    if (
      !date ||
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    ) {
      push(value, 'Expense date must use YYYY-MM-DD format', 'expenseDate');
    } else {
      body.expenseDate = date.toISOString();
    }
  }

  if (!partial || body.paymentMethod !== undefined) {
    if (
      !PAYMENT_METHODS.includes(
        body.paymentMethod as (typeof PAYMENT_METHODS)[number],
      )
    ) {
      push(body.paymentMethod, 'Invalid payment method', 'paymentMethod');
    }
  }

  if (body.paidBy !== undefined) {
    if (typeof body.paidBy !== 'string' || body.paidBy.length > 100) {
      push(body.paidBy, 'Payer name cannot be more than 100 characters', 'paidBy');
    } else {
      body.paidBy = body.paidBy.trim();
    }
  }

  if (body.vendor !== undefined) {
    if (typeof body.vendor !== 'string' || body.vendor.length > 150) {
      push(body.vendor, 'Vendor cannot be more than 150 characters', 'vendor');
    } else {
      body.vendor = body.vendor.trim();
    }
  }

  if (body.receiptImage !== undefined) {
    if (
      typeof body.receiptImage !== 'string' ||
      body.receiptImage.length > 1000
    ) {
      push(body.receiptImage, 'Receipt URL cannot be more than 1000 characters', 'receiptImage');
    } else {
      body.receiptImage = body.receiptImage.trim();
    }
  }

  if (body.note !== undefined) {
    if (typeof body.note !== 'string' || body.note.length > 1000) {
      push(body.note, 'Note cannot be more than 1000 characters', 'note');
    } else {
      body.note = body.note.trim();
    }
  }

  return errors;
}
