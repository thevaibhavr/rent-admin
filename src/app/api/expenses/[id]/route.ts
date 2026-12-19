import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { fail, ok, serverError } from '@/lib/apiResponse';
import { deleteImage, uploadImage } from '@/lib/cloudinary';
import Expense from '@/lib/models/Expense';
import { validateExpenseBody } from '../validation';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const auth = await requireAdmin(_request);
  if (auth.error) {
    return fail(auth.error.message, auth.error.status);
  }

  try {
    const { id } = await params;
    await connectDB();
    const expense = await Expense.findById(id);
    if (!expense) {
      return fail('Expense not found', 404);
    }
    return ok({ expense });
  } catch (error) {
    return serverError(error, 'Unable to load expense');
  }
}

export async function PUT(request: NextRequest, { params }: Params) {
  const auth = await requireAdmin(request);
  if (auth.error) {
    return fail(auth.error.message, auth.error.status);
  }

  try {
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const errors = validateExpenseBody(body, true);
    if (errors.length > 0) {
      return fail('Validation errors', 400, errors);
    }

    await connectDB();
    const expense = await Expense.findById(id);
    if (!expense) {
      return fail('Expense not found', 404);
    }

    const fields = [
      'title',
      'category',
      'amount',
      'vendor',
      'paymentMethod',
      'paidBy',
      'note',
    ] as const;
    for (const field of fields) {
      if (body[field] !== undefined) {
        expense[field] = body[field] as never;
      }
    }
    if (body.expenseDate !== undefined) {
      expense.expenseDate = new Date(body.expenseDate as string);
    }
    if (body.receiptImage !== undefined) {
      const receiptImage = body.receiptImage as string;
      if (receiptImage.startsWith('data:image')) {
        const uploadResult = await uploadImage(receiptImage, 'rent-moment-expenses');
        expense.receiptImage = uploadResult.url;
      } else {
        expense.receiptImage = receiptImage;
      }
    }

    await expense.save();
    return ok({ expense }, 200, 'Expense updated successfully');
  } catch (error) {
    return serverError(error, 'Unable to update expense');
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const auth = await requireAdmin(request);
  if (auth.error) {
    return fail(auth.error.message, auth.error.status);
  }

  try {
    const { id } = await params;
    await connectDB();
    const expense = await Expense.findById(id);
    if (!expense) {
      return fail('Expense not found', 404);
    }

    if (expense.receiptImage?.includes('cloudinary')) {
      try {
        const parts = expense.receiptImage.split('/upload/');
        const publicIdWithExtension = parts[1]?.split('/').slice(1).join('/') ?? '';
        const publicId = publicIdWithExtension.replace(/\.[^/.]+$/, '');
        if (publicId) await deleteImage(publicId);
      } catch (error) {
        console.error('Unable to delete expense receipt:', error);
      }
    }

    await Expense.findByIdAndDelete(id);
    return ok(undefined, 200, 'Expense deleted successfully');
  } catch (error) {
    return serverError(error, 'Unable to delete expense');
  }
}
