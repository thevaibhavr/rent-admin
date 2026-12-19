import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { fail, ok, serverError } from '@/lib/apiResponse';
import { uploadImage } from '@/lib/cloudinary';
import BusTiming from '@/lib/models/BusTiming';
import { validateBusTimingBody } from './validation';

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
    const filter: Record<string, unknown> = {};

    if (search) {
      filter.$or = [
        { busName: { $regex: search, $options: 'i' } },
        { fromLocation: { $regex: search, $options: 'i' } },
        { toLocation: { $regex: search, $options: 'i' } },
        { route: { $regex: search, $options: 'i' } },
        { contactNumber: { $regex: search, $options: 'i' } },
      ];
    }

    const [busTimings, total] = await Promise.all([
      BusTiming.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit)
        .skip((page - 1) * limit)
        .exec(),
      BusTiming.countDocuments(filter),
    ]);

    return ok({
      busTimings,
      totalPages: Math.ceil(total / limit) || 1,
      currentPage: page,
      total,
    });
  } catch (error) {
    return serverError(error, 'Unable to load bus timings');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (auth.error) {
    return fail(auth.error.message, auth.error.status);
  }

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const errors = validateBusTimingBody(body, false);
    if (errors.length > 0) {
      return fail('Validation errors', 400, errors);
    }

    await connectDB();

    const {
      busName,
      dalodaTime,
      destinationTime,
      fromLocation,
      toLocation,
      route,
      contactNumber,
      image,
      note,
    } = body as {
      busName: string;
      dalodaTime: string;
      destinationTime: string;
      fromLocation: string;
      toLocation: string;
      route: string;
      contactNumber: string;
      image?: string;
      note?: string;
    };

    let imageUrl = image || '';
    if (imageUrl.startsWith('data:image')) {
      const uploadResult = await uploadImage(imageUrl, 'bus-timings');
      imageUrl = uploadResult.url;
    }

    const busTiming = new BusTiming({
      busName,
      dalodaTime,
      destinationTime,
      fromLocation,
      toLocation,
      route,
      contactNumber,
      image: imageUrl,
      note,
    });
    await busTiming.save();

    return ok({ busTiming }, 201, 'Bus timing created successfully');
  } catch (error) {
    return serverError(error, 'Unable to create bus timing');
  }
}
