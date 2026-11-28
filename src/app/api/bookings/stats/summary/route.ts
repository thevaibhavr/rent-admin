/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import Booking from '@/lib/models/Booking';
import VisitorProfile from '@/lib/models/VisitorProfile';
// Product must be imported so mongoose registers the schema used by populate('items.dressId')
import '@/lib/models/Product';
import { requireAuth } from '@/lib/auth';
import { ok, fail } from '@/lib/apiResponse';
import { expressError } from '../../errorHandler';

export const dynamic = 'force-dynamic';

type MoneyRow = {
  _id: string;
  bookingId: string;
  customer: string;
  mobile: string;
  date: string;
  dress: string;
  amount: number;
  detail: string;
  label?: string;
};

/**
 * Money figures for one booking, always derived from the dress items so the dashboard never
 * depends on stale stored totals:
 *   received = bookingAmount + advance + finalPayment   (security deposit is NOT included)
 *   pending  = max(0, final price - received)
 * Every number also comes back as rows so the dashboard can show where it came from.
 */
function moneyOf(booking: any) {
  const base = {
    _id: String(booking._id),
    bookingId: booking.bookingId,
    customer: booking.customer?.name || 'Unknown',
    mobile: booking.customer?.mobile || '',
    date: booking.createdAt ? new Date(booking.createdAt).toISOString() : '',
  };
  const out = {
    revenue: 0, received: 0, pending: 0, security: 0, expense: 0,
    bookingAmount: 0, advance: 0, balance: 0, transport: 0, dryCleaning: 0, repair: 0, extra: 0,
    rows: { revenue: [] as MoneyRow[], received: [] as MoneyRow[], pending: [] as MoneyRow[], security: [] as MoneyRow[], expense: [] as MoneyRow[] },
  };
  const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

  if (booking.items && booking.items.length > 0) {
    for (const item of booking.items) {
      const dress = item.dressId?.name || 'Dress';
      const price = item.priceAfterBargain || 0;
      const b = item.bookingAmount || 0;
      const a = item.advance || 0;
      const f = item.finalPayment || 0;
      const paid = b + a + f;
      const pending = Math.max(0, price - paid);
      const security = item.securityAmount || 0;

      out.revenue += price; out.received += paid; out.pending += pending; out.security += security;
      out.bookingAmount += b; out.advance += a; out.balance += f;

      if (price) out.rows.revenue.push({ ...base, dress, amount: price, detail: 'Dress ka final price (discount ke baad)' });
      if (paid) {
        const parts = [b && 'Booking ' + inr(b), a && 'Advance ' + inr(a), f && 'Baaki payment ' + inr(f)].filter(Boolean).join(' · ');
        out.rows.received.push({ ...base, dress, amount: paid, detail: parts });
      }
      if (pending) out.rows.pending.push({ ...base, dress, amount: pending, detail: 'Final price ' + inr(price) + ' − mila ' + inr(paid) });
      if (security) out.rows.security.push({ ...base, dress, amount: security, detail: 'Wapas karne wali deposit' });

      const costLines: Array<[string, number, string]> = [
        ['Transport', item.transportCost || 0, 'transport'],
        ['Dry clean', item.dryCleaningCost || 0, 'dryCleaning'],
        ['Repair', item.repairCost || 0, 'repair'],
      ];
      for (const [label, amount, key] of costLines) {
        if (!amount) continue;
        (out as any)[key] += amount; out.expense += amount;
        out.rows.expense.push({ ...base, dress, amount, label, detail: label });
      }
      for (const cost of item.additionalCosts || []) {
        const amount = cost.amount || 0;
        if (!amount) continue;
        out.extra += amount; out.expense += amount;
        out.rows.expense.push({ ...base, dress, amount, label: 'Aur kharcha', detail: cost.reason || 'Aur kharcha' });
      }
    }
  } else {
    // Legacy single-dress bookings
    const price = booking.priceAfterBargain || 0;
    const paid = booking.status === 'completed' ? (booking.totalPaid || booking.advance || 0) : (booking.advance || 0);
    const pending = Math.max(0, price - paid);
    out.revenue += price; out.received += paid; out.pending += pending; out.security += booking.securityAmount || 0;
    out.advance += paid;
    if (price) out.rows.revenue.push({ ...base, dress: 'Dress', amount: price, detail: 'Dress ka price' });
    if (paid) out.rows.received.push({ ...base, dress: 'Dress', amount: paid, detail: 'Advance ' + inr(paid) });
    if (pending) out.rows.pending.push({ ...base, dress: 'Dress', amount: pending, detail: 'Price ' + inr(price) + ' − mila ' + inr(paid) });
    if (booking.securityAmount) out.rows.security.push({ ...base, dress: 'Dress', amount: booking.securityAmount, detail: 'Wapas karne wali deposit' });
  }
  return out;
}

// GET /api/bookings/stats/summary — Get booking statistics
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth.error) return fail(auth.error.message, auth.error.status);

  try {
    await connectDB();

    const searchParams = request.nextUrl.searchParams;
    const filter = searchParams.get('filter');
    const week = searchParams.get('week');
    const month = searchParams.get('month');
    const year = searchParams.get('year');
    const startDateParam = searchParams.get('startDate');
    const endDateParam = searchParams.get('endDate');

    let dateFilter: any = {};
    let filterPeriod: { start?: Date; end?: Date } = {};

    // Apply date filters
    if (filter === 'week' && week) {
      // week format: YYYY-WW (e.g., 2024-01 for first week of 2024)
      // Using ISO week calculation
      const [yearNum, weekNum] = week.split('-').map(Number);
      // Simple calculation: Jan 4 is always in week 1
      const simple = new Date(yearNum, 0, 4);
      const jan4Day = simple.getDay() || 7; // Convert Sunday (0) to 7
      const weekStart = new Date(simple);
      weekStart.setDate(simple.getDate() - jan4Day + 1 + (weekNum - 1) * 7);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);

      dateFilter = {
        createdAt: {
          $gte: weekStart,
          $lte: weekEnd,
        },
      };
      filterPeriod = { start: weekStart, end: weekEnd };
    } else if (filter === 'month' && month && year) {
      // month format: 0-11 (0 = January, 11 = December)
      const monthNum = parseInt(month);
      const yearNum = parseInt(year);
      const startOfMonth = new Date(yearNum, monthNum, 1);
      const endOfMonth = new Date(yearNum, monthNum + 1, 0, 23, 59, 59, 999);

      dateFilter = {
        createdAt: {
          $gte: startOfMonth,
          $lte: endOfMonth,
        },
      };
      filterPeriod = { start: startOfMonth, end: endOfMonth };
    } else if (filter === 'year' && year) {
      const yearNum = parseInt(year);
      const startOfYear = new Date(yearNum, 0, 1);
      const endOfYear = new Date(yearNum, 11, 31, 23, 59, 59, 999);

      dateFilter = {
        createdAt: {
          $gte: startOfYear,
          $lte: endOfYear,
        },
      };
      filterPeriod = { start: startOfYear, end: endOfYear };
    } else if (filter === '3months' || filter === '6months' || filter === '1year') {
      const monthsBack = filter === '3months' ? 3 : filter === '6months' ? 6 : 12;
      const end = new Date();
      const start = new Date();
      start.setMonth(start.getMonth() - monthsBack);
      start.setHours(0, 0, 0, 0);

      dateFilter = {
        createdAt: {
          $gte: start,
          $lte: end,
        },
      };
      filterPeriod = { start, end };
    } else if (filter === 'custom') {
      const isValidDate = (value: string | null) => Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
      if (isValidDate(startDateParam) && isValidDate(endDateParam)) {
        const start = new Date(`${startDateParam}T00:00:00.000`);
        const end = new Date(`${endDateParam}T23:59:59.999`);
        if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start <= end) {
          dateFilter = {
            createdAt: {
              $gte: start,
              $lte: end,
            },
          };
          filterPeriod = { start, end };
        }
      }
    }

    const allBookings = await Booking.find(dateFilter).populate('items.dressId', 'name');

    // Calculate total bookings
    const totalBookings = allBookings.length;

    // Calculate unique customers (by mobile number, fallback to name)
    const customerMap = new Map<string, { name: string; mobile?: string; firstBookingDate: Date; bookingCount: number }>();
    allBookings.forEach((booking) => {
      const customerKey = booking.customer?.mobile || booking.customer?.name || 'unknown';
      if (!customerMap.has(customerKey)) {
        customerMap.set(customerKey, {
          name: booking.customer?.name || 'Unknown',
          mobile: booking.customer?.mobile,
          firstBookingDate: booking.createdAt,
          bookingCount: 0,
        });
      }
      const customer = customerMap.get(customerKey)!;
      customer.bookingCount += 1;
      // Update first booking date if this booking is earlier
      if (new Date(booking.createdAt) < new Date(customer.firstBookingDate)) {
        customer.firstBookingDate = booking.createdAt;
      }
    });

    const totalCustomers = customerMap.size;

    // Calculate new customers based on filter period or current month
    let newCustomers;
    if (filterPeriod.start && filterPeriod.end) {
      newCustomers = Array.from(customerMap.values()).filter((customer) => {
        const firstBooking = new Date(customer.firstBookingDate);
        return firstBooking >= filterPeriod.start! && firstBooking <= filterPeriod.end!;
      }).length;
    } else {
      // Default: first booking in current month
      const now = new Date();
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      newCustomers = Array.from(customerMap.values()).filter(
        (customer) => new Date(customer.firstBookingDate) >= currentMonthStart
      ).length;
    }

    // Calculate repeat customers (customers with more than 1 booking)
    const repeatCustomers = Array.from(customerMap.values()).filter(
      (customer) => customer.bookingCount > 1
    ).length;

    // Calculate financial metrics
    const totalRevenue = allBookings.reduce((sum, booking) => {
      if (booking.items && booking.items.length > 0) {
        return sum + booking.items.reduce((itemSum, item) => itemSum + (item.priceAfterBargain || 0), 0);
      }
      return sum + (booking.priceAfterBargain || 0);
    }, 0);
    const totalAdvance = allBookings.reduce((sum, booking) => {
      if (booking.items && booking.items.length > 0) {
        return sum + booking.items.reduce((itemSum, item) => itemSum + (item.advance || 0), 0);
      }
      return sum + (booking.advance || 0);
    }, 0);
    const totalPending = allBookings.reduce((sum, booking) => {
      if (booking.items && booking.items.length > 0) {
        return sum + booking.items.reduce((itemSum, item) => itemSum + (item.pending || 0), 0);
      }
      return sum + (booking.pending || 0);
    }, 0);
    const totalSecurity = allBookings.reduce((sum, booking) => {
      if (booking.items && booking.items.length > 0) {
        return sum + booking.items.reduce((itemSum, item) => itemSum + (item.securityAmount || 0), 0);
      }
      return sum + (booking.securityAmount || 0);
    }, 0);

    const totalPaid = allBookings.reduce((sum, booking) => {
      return sum + (booking.totalPaid || 0);
    }, 0);

    const totalBookingAmount = allBookings.reduce((sum, booking) => {
      return sum + (booking.totalBookingAmount || 0);
    }, 0);

    const totalFinalPayment = allBookings.reduce((sum, booking) => {
      return sum + (booking.totalFinalPayment || 0);
    }, 0);

    const totalTransportCost = allBookings.reduce((sum, booking) => {
      return sum + (booking.totalTransportCost || 0);
    }, 0);

    const totalDryCleaningCost = allBookings.reduce((sum, booking) => {
      return sum + (booking.totalDryCleaningCost || 0);
    }, 0);

    const totalRepairCost = allBookings.reduce((sum, booking) => {
      return sum + (booking.totalRepairCost || 0);
    }, 0);

    const totalOperationalCost = allBookings.reduce((sum, booking) => {
      return sum + (booking.totalOperationalCost || 0);
    }, 0);

    const grossProfit = allBookings.reduce((sum, booking) => {
      return sum + (booking.grossProfit || 0);
    }, 0);

    const netProfit = allBookings.reduce((sum, booking) => {
      return sum + (booking.netProfit || 0);
    }, 0);

    // Calculate bookings by status
    const activeBookings = allBookings.filter((booking) => {
      if (booking.status === 'canceled') return false;
      if (booking.items && booking.items.length > 0) {
        return booking.items.some((item) => !item.receiveDate);
      }
      return !booking.receiveDate;
    }).length;
    const completedBookings = allBookings.filter((booking) => {
      if (booking.status === 'canceled') return false;
      if (booking.items && booking.items.length > 0) {
        return booking.items.every((item) => item.receiveDate);
      }
      return booking.receiveDate;
    }).length;
    const canceledBookings = allBookings.filter((booking) => booking.status === 'canceled').length;

    // Calculate bookings by status (based on dates)
    const pendingBookings = allBookings.filter((booking) => {
      if (booking.status === 'canceled') return false;
      if (booking.items && booking.items.length > 0) {
        return booking.items.some((item) => !item.sendDate || (item.sendDate && !item.receiveDate));
      }
      return !booking.sendDate || (booking.sendDate && !booking.receiveDate);
    }).length;

    // ---- Money summary + where every number comes from (canceled bookings are left out) ----
    const finance = {
      revenue: 0, received: 0, pending: 0, security: 0, expense: 0,
      bookingAmount: 0, advance: 0, balance: 0, transport: 0, dryCleaning: 0, repair: 0, extra: 0,
    };
    const breakdowns: Record<'revenue' | 'received' | 'pending' | 'security' | 'expense', MoneyRow[]> = {
      revenue: [], received: [], pending: [], security: [], expense: [],
    };
    for (const booking of allBookings) {
      if (booking.status === 'canceled') continue;
      const money = moneyOf(booking);
      (Object.keys(finance) as Array<keyof typeof finance>).forEach((key) => { finance[key] += money[key]; });
      (Object.keys(breakdowns) as Array<keyof typeof breakdowns>).forEach((key) => { breakdowns[key].push(...money.rows[key]); });
    }
    (Object.keys(breakdowns) as Array<keyof typeof breakdowns>).forEach((key) => {
      breakdowns[key].sort((x, y) => (y.date || '').localeCompare(x.date || ''));
    });

    // ---- Monthly trend for the last 12 months (independent of the active filter) ----
    const trendStart = new Date();
    trendStart.setDate(1);
    trendStart.setHours(0, 0, 0, 0);
    trendStart.setMonth(trendStart.getMonth() - 11);

    const trendBookings = await Booking.find({
      createdAt: { $gte: trendStart },
      status: { $ne: 'canceled' },
    });

    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const trendMap = new Map<string, { revenue: number; received: number; expense: number; bookings: number }>();
    const trendMonthKeys: string[] = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(trendStart);
      d.setMonth(trendStart.getMonth() + i);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      trendMonthKeys.push(key);
      trendMap.set(key, { revenue: 0, received: 0, expense: 0, bookings: 0 });
    }
    trendBookings.forEach((booking) => {
      const d = new Date(booking.createdAt);
      const entry = trendMap.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (!entry) return;
      const money = moneyOf(booking);
      entry.revenue += money.revenue;
      entry.received += money.received;
      entry.expense += money.expense;
      entry.bookings += 1;
    });
    const monthlyTrend = trendMonthKeys.map((key) => {
      const [, monthIndex] = key.split('-').map(Number);
      const entry = trendMap.get(key)!;
      return {
        month: monthLabels[monthIndex],
        revenue: entry.revenue,
        received: entry.received,
        expense: entry.expense,
        bookings: entry.bookings,
      };
    });

    // ---- Recent bookings (respects the active filter) ----
    const recentDocs = await Booking.find(dateFilter)
      .sort({ createdAt: -1 })
      .limit(6)
      .select('bookingId customer items priceAfterBargain advance totalPrice totalPaid status createdAt');

    const recentBookings = recentDocs.map((booking) => ({
      _id: String(booking._id),
      bookingId: booking.bookingId,
      customerName: booking.customer?.name || 'Unknown',
      customerMobile: booking.customer?.mobile || '',
      itemsCount: booking.items?.length || 0,
      totalPrice: moneyOf(booking).revenue,
      totalPaid: moneyOf(booking).received,
      status: booking.status || 'active',
      createdAt: booking.createdAt,
    }));

    // ---- Total visitors (respects the active filter, based on first-seen date) ----
    const totalVisitors = await VisitorProfile.countDocuments(dateFilter);

    const stats = {
      totalBookings,
      totalCustomers,
      newCustomers,
      repeatCustomers,
      totalVisitors,
      totalRevenue,
      totalAdvance,
      totalPending,
      totalSecurity,
      totalPaid,
      totalBookingAmount,
      totalFinalPayment,
      totalTransportCost,
      totalDryCleaningCost,
      totalRepairCost,
      totalOperationalCost,
      grossProfit,
      netProfit,
      activeBookings,
      completedBookings,
      canceledBookings,
      pendingBookings,
      monthlyTrend,
      recentBookings,
      finance,
      breakdowns,
    };

    return ok({ summary: stats }, 200, 'Booking statistics fetched');
  } catch (error) {
    return expressError(error);
  }
}
