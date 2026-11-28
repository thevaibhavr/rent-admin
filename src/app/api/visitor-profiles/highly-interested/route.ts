import { NextRequest } from 'next/server';
import type { PipelineStage } from 'mongoose';
import { connectDB } from '@/lib/db';
import AnalyticsEvent from '@/lib/models/AnalyticsEvent';
import Category from '@/lib/models/Category';
import Occasion from '@/lib/models/Occasion';
import Product from '@/lib/models/Product';
import VisitorProfile from '@/lib/models/VisitorProfile';
import { requireAdmin } from '@/lib/auth';
import { fail, ok, serverError } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

const MIN_UNIQUE_DRESSES = 7;
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const startOfISTDay = (dayOffset: number) => {
  const istNow = new Date(Date.now() + IST_OFFSET_MS);
  const startUtc = Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate() + dayOffset);
  return new Date(startUtc - IST_OFFSET_MS);
};

interface ProductActivity {
  productId: string;
  name: string;
  views: number;
  clicks: number;
  uncategorizedViews: number;
  unoccasionedViews: number;
}

interface VisitorActivity {
  visitorId: string;
  uniqueDresses: number;
  totalViews: number;
  totalProductClicks: number;
  lastSeen: Date | null;
  products: ProductActivity[];
  profile: {
    name: string;
    mobile: string;
    city: string;
    createdAt: Date;
    interestOverride?: string;
    whatsappMessageCount?: number;
  };
}

interface VisitorStatsPage {
  total: Array<{ count: number }>;
  visitors: VisitorActivity[];
}

interface VisitorNameStats {
  visitorId: string;
  values: Array<{ name: string; views: number }>;
}

interface VisitorSearchStats {
  visitorId: string;
  totalSearches: number;
  values: Array<{ keyword: string; count: number }>;
}

interface VisitorSessionStats {
  visitorId: string;
  count: number;
}

interface VisitorLastActivity {
  visitorId: string;
  lastActiveAt: Date;
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (auth.error) return fail(auth.error.message, auth.error.status);

  const params = request.nextUrl.searchParams;
  const requestedPage = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(params.get('limit') || '20', 10) || 20));
  const skip = (requestedPage - 1) * limit;
  const period = params.get('period') || 'today';
  const sort = params.get('sort') || 'recent';
  const allowedPeriods = ['today', 'yesterday', 'last_3_days', 'last_7_days', 'last_1_month'];
  const allowedSorts = ['recent', 'oldest', 'top', 'message_1', 'message_2'];
  if (!allowedPeriods.includes(period)) return fail('Invalid activity period', 400);
  if (!allowedSorts.includes(sort)) return fail('Invalid visitor sort', 400);

  const periodStartOffset = period === 'yesterday'
    ? -1
    : period === 'last_3_days'
      ? -2
      : period === 'last_7_days'
        ? -6
        : period === 'last_1_month'
          ? -29
          : 0;
  const periodEndOffset = period === 'yesterday' ? 0 : 1;
  const periodStart = startOfISTDay(periodStartOffset);
  const periodEnd = startOfISTDay(periodEndOffset);
  const messageCountFilter = sort === 'message_1' ? 1 : sort === 'message_2' ? 2 : null;
  const sortOrder = sort === 'oldest'
    ? { lastSeen: 1 as const, uniqueDresses: -1 as const, totalViews: -1 as const }
    : sort === 'top'
      ? { uniqueDresses: -1 as const, totalViews: -1 as const, lastSeen: -1 as const }
      : { lastSeen: -1 as const, uniqueDresses: -1 as const, totalViews: -1 as const };

  try {
    await connectDB();
    const [pageData] = await AnalyticsEvent.aggregate<VisitorStatsPage>([
      { $match: { type: { $in: ['product_view', 'product_click'] }, productId: { $type: 'string' } } },
      {
        $group: {
          _id: { visitorId: '$visitorId', productId: '$productId' },
          views: { $sum: { $cond: [{ $eq: ['$type', 'product_view'] }, 1, 0] } },
          clicks: { $sum: { $cond: [{ $eq: ['$type', 'product_click'] }, 1, 0] } },
          uncategorizedViews: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$type', 'product_view'] }, { $eq: [{ $size: { $ifNull: ['$productCategoryNames', []] } }, 0] }] },
                1,
                0,
              ],
            },
          },
          unoccasionedViews: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$type', 'product_view'] }, { $eq: [{ $size: { $ifNull: ['$productOccasionNames', []] } }, 0] }] },
                1,
                0,
              ],
            },
          },
          name: { $last: '$productName' },
          lastViewedAt: { $max: '$createdAt' },
        },
      },
      { $match: { views: { $gt: 0 } } },
      {
        $group: {
          _id: '$_id.visitorId',
          uniqueDresses: { $sum: 1 },
          totalViews: { $sum: '$views' },
          totalProductClicks: { $sum: '$clicks' },
          lastSeen: { $max: '$lastViewedAt' },
          products: {
            $push: {
              productId: '$_id.productId',
              name: '$name',
              views: '$views',
              clicks: '$clicks',
              uncategorizedViews: '$uncategorizedViews',
              unoccasionedViews: '$unoccasionedViews',
            },
          },
        },
      },
      {
        $match: {
          uniqueDresses: { $gte: MIN_UNIQUE_DRESSES },
          lastSeen: { $gte: periodStart, $lt: periodEnd },
        },
      },
      {
        $lookup: {
          from: VisitorProfile.collection.name,
          localField: '_id',
          foreignField: 'visitorId',
          as: 'profile',
        },
      },
      { $match: { profile: { $ne: [] } } },
      { $addFields: { profile: { $arrayElemAt: ['$profile', 0] } } },
      ...(messageCountFilter === null ? [] : [{ $match: { 'profile.whatsappMessageCount': messageCountFilter } }]),
      { $sort: sortOrder },
      {
        $facet: {
          total: [{ $count: 'count' }],
          visitors: [
            { $skip: skip },
            { $limit: limit },
            {
              $project: {
                _id: 0,
                visitorId: '$_id',
                uniqueDresses: 1,
                totalViews: 1,
                totalProductClicks: 1,
                lastSeen: 1,
                products: 1,
                profile: {
                  name: 1,
                  mobile: 1,
                  city: 1,
                  createdAt: 1,
                  interestOverride: 1,
                  whatsappMessageCount: 1,
                },
              },
            },
          ],
        },
      },
    ] as PipelineStage[]);

    const rows = pageData?.visitors ?? [];
    const visitorIds = rows.map((row) => row.visitorId);
    if (visitorIds.length === 0) {
      const total = pageData?.total[0]?.count ?? 0;
      return ok({
        visitors: [],
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        currentPage: requestedPage,
      });
    }

    const [categoryStats, occasionStats, searchStats, sessionStats, lastActivityStats] = await Promise.all([
      AnalyticsEvent.aggregate<VisitorNameStats>([
        { $match: { type: 'product_view', visitorId: { $in: visitorIds } } },
        { $unwind: '$productCategoryNames' },
        { $match: { productCategoryNames: { $type: 'string', $ne: '' } } },
        { $group: { _id: { visitorId: '$visitorId', name: '$productCategoryNames' }, views: { $sum: 1 } } },
        { $sort: { views: -1, '_id.name': 1 } },
        { $group: { _id: '$_id.visitorId', values: { $push: { name: '$_id.name', views: '$views' } } } },
        { $project: { _id: 0, visitorId: '$_id', values: 1 } },
      ]),
      AnalyticsEvent.aggregate<VisitorNameStats>([
        { $match: { type: 'product_view', visitorId: { $in: visitorIds } } },
        { $unwind: '$productOccasionNames' },
        { $match: { productOccasionNames: { $type: 'string', $ne: '' } } },
        { $group: { _id: { visitorId: '$visitorId', name: '$productOccasionNames' }, views: { $sum: 1 } } },
        { $sort: { views: -1, '_id.name': 1 } },
        { $group: { _id: '$_id.visitorId', values: { $push: { name: '$_id.name', views: '$views' } } } },
        { $project: { _id: 0, visitorId: '$_id', values: 1 } },
      ]),
      AnalyticsEvent.aggregate<VisitorSearchStats>([
        { $match: { type: 'search', visitorId: { $in: visitorIds } } },
        { $group: { _id: { visitorId: '$visitorId', keyword: '$keyword' }, count: { $sum: 1 } } },
        { $sort: { count: -1, '_id.keyword': 1 } },
        {
          $group: {
            _id: '$_id.visitorId',
            totalSearches: { $sum: '$count' },
            values: { $push: { keyword: '$_id.keyword', count: '$count' } },
          },
        },
        { $project: { _id: 0, visitorId: '$_id', totalSearches: 1, values: 1 } },
      ]),
      AnalyticsEvent.aggregate<VisitorSessionStats>([
        { $match: { type: 'session_start', visitorId: { $in: visitorIds }, sessionId: { $type: 'string' } } },
        { $group: { _id: { visitorId: '$visitorId', sessionId: '$sessionId' } } },
        { $group: { _id: '$_id.visitorId', count: { $sum: 1 } } },
        { $project: { _id: 0, visitorId: '$_id', count: 1 } },
      ]),
      AnalyticsEvent.aggregate<VisitorLastActivity>([
        { $match: { visitorId: { $in: visitorIds } } },
        { $group: { _id: '$visitorId', lastActiveAt: { $max: '$createdAt' } } },
        { $project: { _id: 0, visitorId: '$_id', lastActiveAt: 1 } },
      ]),
    ]);

    const productIds = rows.flatMap((row) => row.products.map((product) => product.productId))
      .filter((productId) => OBJECT_ID_REGEX.test(productId));
    const productCatalog = productIds.length
      ? await Product.find({ _id: { $in: productIds } }).select('name categories category occasions').lean()
      : [];
    const productNameById = new Map(productCatalog.map((product) => [String(product._id), product.name]));
    const categoryIds = [...new Set(productCatalog.flatMap((product) => [
      ...(product.categories ?? []).map(String),
      ...(product.category ? [String(product.category)] : []),
    ]))];
    const occasionIds = [...new Set(productCatalog.flatMap((product) => (product.occasions ?? []).map(String)))];
    const [categoryDocs, occasionDocs] = await Promise.all([
      categoryIds.length ? Category.find({ _id: { $in: categoryIds } }).select('name').lean() : [],
      occasionIds.length ? Occasion.find({ _id: { $in: occasionIds } }).select('name').lean() : [],
    ]);
    const categoryNameById = new Map(categoryDocs.map((category) => [String(category._id), category.name]));
    const occasionNameById = new Map(occasionDocs.map((occasion) => [String(occasion._id), occasion.name]));
    const catalogByProductId = new Map(productCatalog.map((product) => [
      String(product._id),
      {
        categories: [...new Set([
          ...(product.categories ?? []).map((id) => categoryNameById.get(String(id)) ?? ''),
          ...(product.category ? [categoryNameById.get(String(product.category)) ?? ''] : []),
        ].filter(Boolean))],
        occasions: [...new Set((product.occasions ?? []).map((id) => occasionNameById.get(String(id)) ?? '').filter(Boolean))],
      },
    ]));
    const categoryStatsByVisitor = new Map(categoryStats.map((stats) => [stats.visitorId, new Map(stats.values.map((value) => [value.name, value.views]))]));
    const occasionStatsByVisitor = new Map(occasionStats.map((stats) => [stats.visitorId, new Map(stats.values.map((value) => [value.name, value.views]))]));
    const searchStatsByVisitor = new Map(searchStats.map((stats) => [stats.visitorId, stats.values]));
    const sessionsByVisitor = new Map(sessionStats.map((stats) => [stats.visitorId, stats.count]));
    const lastActivityByVisitor = new Map(lastActivityStats.map((stats) => [stats.visitorId, stats.lastActiveAt]));

    const visitors = rows.map((row) => {
      const categories = categoryStatsByVisitor.get(row.visitorId) ?? new Map<string, number>();
      const occasions = occasionStatsByVisitor.get(row.visitorId) ?? new Map<string, number>();

      for (const product of row.products) {
        const catalog = catalogByProductId.get(product.productId);
        if (product.uncategorizedViews > 0) {
          for (const name of catalog?.categories ?? []) categories.set(name, (categories.get(name) ?? 0) + product.uncategorizedViews);
        }
        if (product.unoccasionedViews > 0) {
          for (const name of catalog?.occasions ?? []) occasions.set(name, (occasions.get(name) ?? 0) + product.unoccasionedViews);
        }
      }

      const categoryList = [...categories.entries()]
        .map(([name, views]) => ({ name, views }))
        .sort((left, right) => right.views - left.views || left.name.localeCompare(right.name));
      const occasionList = [...occasions.entries()]
        .map(([name, views]) => ({ name, views }))
        .sort((left, right) => right.views - left.views || left.name.localeCompare(right.name));
      const topProducts = row.products
        .sort((left, right) => right.views - left.views || right.clicks - left.clicks)
        .slice(0, 3)
        .map(({ productId, name, views }) => ({
          productId,
          name: productNameById.get(productId) || name,
          views,
        }));

      return {
        visitorId: row.visitorId,
        name: row.profile.name,
        mobile: row.profile.mobile,
        city: row.profile.city,
        createdAt: row.profile.createdAt,
        lastSeen: (lastActivityByVisitor.get(row.visitorId) ?? row.lastSeen)?.toISOString() ?? null,
        interestOverride: row.profile.interestOverride ?? '',
        whatsappMessageCount: row.profile.whatsappMessageCount ?? 0,
        uniqueDresses: row.uniqueDresses,
        totalViews: row.totalViews,
        totalProductClicks: row.totalProductClicks,
        totalSearches: searchStatsByVisitor.get(row.visitorId)?.reduce((total, search) => total + search.count, 0) ?? 0,
        sessionCount: sessionsByVisitor.get(row.visitorId) ?? 0,
        inferredInterest: categoryList[0]?.name ?? occasionList[0]?.name ?? 'ड्रेसेस',
        topProducts,
        categories: categoryList.slice(0, 5),
        occasions: occasionList.slice(0, 5),
        searches: searchStatsByVisitor.get(row.visitorId)?.slice(0, 5) ?? [],
      };
    });

    const total = pageData?.total[0]?.count ?? 0;
    return ok({
      visitors,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      currentPage: requestedPage,
    });
  } catch (error) {
    return serverError(error, 'Server error while loading highly interested visitors');
  }
}
