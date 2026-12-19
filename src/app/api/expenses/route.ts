import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { fail, ok, serverError } from '@/lib/apiResponse';
import { uploadImage } from '@/lib/cloudinary';
import Expense from '@/lib/models/Expense';
import { validateExpenseBody } from './validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (auth.error) {
    return fail(auth.error.message, auth.error.status);
  }

  try {
    await connectDB();

    const searchParams = request.nextUrl.searchParams;
    const page = Math.max(1, Number(searchParams.get('page') ?? 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') ?? 10)));
    const search = searchParams.get('search')?.trim();
    const category = searchParams.get('category');
    const paymentMethod = searchParams.get('paymentMethod');
    const filter: Record<string, unknown> = {};

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { vendor: { $regex: search, $options: 'i' } },
        { note: { $regex: search, $options: 'i' } },
      ];
    }
    if (category) filter.category = category;
    if (paymentMethod) filter.paymentMethod = paymentMethod;

    const [expenses, total, summary, categoryTotals] = await Promise.all([
      Expense.find(filter)
        .sort({ expenseDate: -1, createdAt: -1 })
        .limit(limit)
        .skip((page - 1) * limit)
        .exec(),
      Expense.countDocuments(filter),
      Expense.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
      ]),
      Expense.aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$category',
            amount: { $sum: '$amount' },
          },
        },
        { $sort: { amount: -1 } },
      ]),
    ]);

    return ok({
      expenses,
      totalPages: Math.ceil(total / limit) || 1,
      currentPage: page,
      total,
      totalAmount: summary[0]?.totalAmount ?? 0,
      categoryTotals: categoryTotals.map((item) => ({
        category: item._id,
        amount: item.amount,
      })),
    });
  } catch (error) {
    return serverError(error, 'Unable to load expenses');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (auth.error) {
    return fail(auth.error.message, auth.error.status);
  }

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const errors = validateExpenseBody(body, false);
    if (errors.length > 0) {
      return fail('Validation errors', 400, errors);
    }

    await connectDB();

    const {
      title,
      category,
      amount,
      expenseDate,
      vendor,
      paymentMethod,
      paidBy,
      receiptImage,
      note,
    } = body as {
      title: string;
      category: string;
      amount: number;
      expenseDate: string;
      vendor?: string;
      paymentMethod: 'cash' | 'upi' | 'bank_transfer' | 'card' | 'other';
      paidBy?: string;
      receiptImage?: string;
      note?: string;
    };

    let receiptUrl = receiptImage || '';
    if (receiptUrl.startsWith('data:image')) {
      const uploadResult = await uploadImage(receiptUrl, 'rent-moment-expenses');
      receiptUrl = uploadResult.url;
    }

    const expense = new Expense({
      title,
      category,
      amount,
      expenseDate: new Date(expenseDate),
      vendor,
      paymentMethod,
      paidBy,
      receiptImage: receiptUrl,
      note,
    });
    await expense.save();

    return ok({ expense }, 201, 'Expense created successfully');
  } catch (error) {
    return serverError(error, 'Unable to create expense');
  }
}
