import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { fail, ok, serverError } from '@/lib/apiResponse';
import { deleteImage, uploadImage } from '@/lib/cloudinary';
import BusTiming from '@/lib/models/BusTiming';
import { validateBusTimingBody } from '../validation';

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
    const busTiming = await BusTiming.findById(id);
    if (!busTiming) {
      return fail('Bus timing not found', 404);
    }
    return ok({ busTiming });
  } catch (error) {
    return serverError(error, 'Unable to load bus timing');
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
    const errors = validateBusTimingBody(body, true);
    if (errors.length > 0) {
      return fail('Validation errors', 400, errors);
    }

    await connectDB();
    const busTiming = await BusTiming.findById(id);
    if (!busTiming) {
      return fail('Bus timing not found', 404);
    }

    const fields = [
      'busName',
      'dalodaTime',
      'destinationTime',
      'fromLocation',
      'toLocation',
      'route',
      'contactNumber',
      'note',
    ] as const;
    for (const field of fields) {
      if (body[field] !== undefined) {
        busTiming[field] = body[field] as never;
      }
    }

    if (body.image !== undefined) {
      const image = body.image as string;
      if (image.startsWith('data:image')) {
        const uploadResult = await uploadImage(image, 'bus-timings');
        busTiming.image = uploadResult.url;
      } else {
        busTiming.image = image;
      }
    }

    await busTiming.save();
    return ok({ busTiming }, 200, 'Bus timing updated successfully');
  } catch (error) {
    return serverError(error, 'Unable to update bus timing');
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
    const busTiming = await BusTiming.findById(id);
    if (!busTiming) {
      return fail('Bus timing not found', 404);
    }

    if (busTiming.image.includes('cloudinary')) {
      try {
        const parts = busTiming.image.split('/upload/');
        const publicIdWithExtension = parts[1]?.split('/').slice(1).join('/') ?? '';
        const publicId = publicIdWithExtension.replace(/\.[^/.]+$/, '');
        if (publicId) await deleteImage(publicId);
      } catch (error) {
        console.error('Unable to delete bus timing image from Cloudinary:', error);
      }
    }

    await BusTiming.findByIdAndDelete(id);
    return ok(undefined, 200, 'Bus timing deleted successfully');
  } catch (error) {
    return serverError(error, 'Unable to delete bus timing');
  }
}
