import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import CatalogCacheSetting from '@/lib/models/CatalogCacheSetting';
import { requireAdmin } from '@/lib/auth';
import { fail, ok, serverError } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

const SETTING_KEY = 'storefront';
const DEFAULT_DURATION_MINUTES = 6 * 60;
const MAX_DURATION_MINUTES = 7 * 24 * 60;

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (auth.error) {
    return fail(auth.error.message, auth.error.status);
  }

  try {
    await connectDB();
    const setting = await CatalogCacheSetting.findOne({ key: SETTING_KEY })
      .select('durationMinutes indexingMode manualProductIds')
      .lean();

    return ok({
      durationMinutes: setting?.durationMinutes ?? DEFAULT_DURATION_MINUTES,
      indexingMode: setting?.indexingMode ?? 'random',
      manualProductIds: setting?.manualProductIds ?? [],
    });
  } catch (error) {
    return serverError(error, 'Unable to load catalog cache settings');
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (auth.error) {
    return fail(auth.error.message, auth.error.status);
  }

  try {
    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || !('durationMinutes' in body)) {
      return fail('A cache duration is required', 400);
    }

    const durationMinutes = body.durationMinutes;
    const indexingMode = 'indexingMode' in body ? body.indexingMode : 'random';
    const manualProductIds = 'manualProductIds' in body ? body.manualProductIds : [];
    if (
      typeof durationMinutes !== 'number' ||
      !Number.isInteger(durationMinutes) ||
      durationMinutes < 1 ||
      durationMinutes > MAX_DURATION_MINUTES
    ) {
      return fail(`Cache duration must be a whole number between 1 and ${MAX_DURATION_MINUTES} minutes`, 400);
    }
    if (indexingMode !== 'random' && indexingMode !== 'manual') {
      return fail('Indexing mode must be random or manual', 400);
    }
    if (
      !Array.isArray(manualProductIds) ||
      manualProductIds.some((id) => typeof id !== 'string')
    ) {
      return fail('Manual product IDs must be an array of strings', 400);
    }

    await connectDB();
    const setting = await CatalogCacheSetting.findOneAndUpdate(
      { key: SETTING_KEY },
      {
        $set: {
          durationMinutes,
          indexingMode,
          manualProductIds: [...new Set(manualProductIds)],
        },
        $inc: { revision: 1 },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: false,
      },
    ).select('durationMinutes indexingMode manualProductIds');

    if (!setting) {
      return serverError(new Error('Cache settings were not returned after saving'), 'Unable to save catalog cache settings');
    }

    return ok({
      durationMinutes: setting.durationMinutes,
      indexingMode: setting.indexingMode,
      manualProductIds: setting.manualProductIds,
    }, 200, 'Catalog cache settings saved');
  } catch (error) {
    return serverError(error, 'Unable to save catalog cache settings');
  }
}
