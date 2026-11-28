import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import VisitorProfile from '@/lib/models/VisitorProfile';
import { requireAdmin } from '@/lib/auth';
import { fail, ok, serverError } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ mobile: string }> },
) {
  const auth = await requireAdmin(request);
  if (auth.error) return fail(auth.error.message, auth.error.status);

  const { mobile } = await params;
  const digits = mobile.replace(/\D/g, '').slice(-10);
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return fail('Please enter a valid 10-digit Indian mobile number.', 400);
  }

  try {
    await connectDB();
    const profile = await VisitorProfile.findOne({ mobile: `+91${digits}` })
      .select('name mobile city')
      .lean();

    return ok({ profile });
  } catch (error) {
    return serverError(error, 'Server error while searching visitor profiles');
  }
}
