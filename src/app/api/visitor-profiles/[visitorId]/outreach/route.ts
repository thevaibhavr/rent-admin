import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import VisitorProfile from '@/lib/models/VisitorProfile';
import { requireAdmin } from '@/lib/auth';
import { fail, ok, serverError } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ visitorId: string }> };
const isValidVisitorId = (value: string) => /^[a-zA-Z0-9-]{16,100}$/.test(value);

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const auth = await requireAdmin(request);
  if (auth.error) return fail(auth.error.message, auth.error.status);

  const { visitorId } = await params;
  if (!isValidVisitorId(visitorId)) return fail('Invalid visitor profile', 400);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return fail('Please provide a valid interest.', 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return fail('Please provide a valid interest.', 400);
  }

  const interestOverride = typeof body.interestOverride === 'string'
    ? body.interestOverride.trim().replace(/\s+/g, ' ')
    : null;
  if (interestOverride === null || interestOverride.length > 100 || /[\u0000-\u001f\u007f]/.test(interestOverride)) {
    return fail('Interest must be 100 characters or fewer.', 400);
  }

  try {
    await connectDB();
    const update: Record<string, unknown> = { $set: { interestOverride } };
    if (interestOverride) {
      update.$push = {
        interestHistory: {
          $each: [{ interest: interestOverride, createdAt: new Date() }],
          $slice: -100,
        },
      };
    }
    const profile = await VisitorProfile.findOneAndUpdate({ visitorId }, update, {
      new: true,
      runValidators: true,
    }).select('visitorId name mobile city createdAt interestOverride interestHistory whatsappMessageCount').lean();

    if (!profile) return fail('Visitor profile not found', 404);
    return ok({ profile });
  } catch (error) {
    return serverError(error, 'Unable to save visitor interest');
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const auth = await requireAdmin(request);
  if (auth.error) return fail(auth.error.message, auth.error.status);

  const { visitorId } = await params;
  if (!isValidVisitorId(visitorId)) return fail('Invalid visitor profile', 400);

  try {
    await connectDB();
    const profile = await VisitorProfile.findOneAndUpdate(
      { visitorId },
      { $inc: { whatsappMessageCount: 1 } },
      { new: true },
    ).select('whatsappMessageCount').lean();

    if (!profile) return fail('Visitor profile not found', 404);
    return ok({ whatsappMessageCount: profile.whatsappMessageCount ?? 0 });
  } catch (error) {
    return serverError(error, 'Unable to record WhatsApp message click');
  }
}
