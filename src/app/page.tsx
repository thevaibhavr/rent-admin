'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  IndianRupee,
  CalendarCheck,
  Users,
  Wallet,
  Filter,
  RotateCw,
  Plus,
  Eye,
  Sparkles,
  Banknote,
  Droplets,
  Wrench,
  Truck,
  Receipt,
  Hourglass,
  Layers,
  X,
  Search,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react';
import { apiService } from '@/services/api';
import { DashboardStats, Customer, MoneyBreakdownRow, DashboardBreakdowns } from '@/types';
import toast from 'react-hot-toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';

const inr = (value: number) => `₹${Math.round(value || 0).toLocaleString('en-IN')}`;
const num = (value: number) => (value || 0).toLocaleString('en-IN');
const shortDate = (iso: string) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

const STATUS_COLORS: Record<string, string> = {
  active: '#b87570',
  completed: '#10b981',
  canceled: '#ef4444',
};

const STATUS_LABELS: Record<string, string> = {
  active: 'Active',
  completed: 'Completed',
  canceled: 'Canceled',
};

type MetricKey = keyof DashboardBreakdowns;

interface DrawerState {
  metric: MetricKey;
  title: string;
  subtitle: string;
  tone: string;
  /** Only show rows whose label matches (used for the expense types). */
  label?: string;
}

/* ------------------------------------------------------------------ */
/* Pieces                                                               */
/* ------------------------------------------------------------------ */

interface MoneyCardProps {
  title: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  accent: string; // top bar gradient
  chip: string; // icon chip colours
  valueClass?: string;
  onClick: () => void;
}

function MoneyCard({ title, value, hint, icon: Icon, accent, chip, valueClass = 'text-gray-900', onClick }: MoneyCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative block w-full overflow-hidden rounded-2xl border border-gray-100 bg-white p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-gray-200/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b87570]"
    >
      <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accent}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{title}</p>
          <p className={`mt-2 truncate text-2xl font-bold ${valueClass}`}>{value}</p>
          <p className="mt-1 text-xs text-gray-500">{hint}</p>
        </div>
        <span className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl ${chip}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#b87570] opacity-80 group-hover:opacity-100">
        Details dekhein <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}

function Card({ title, subtitle, action, children, className = '' }: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6 ${className}`}>
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-gray-900">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

/** A row of "label ........ amount" where the amount can be clicked to see where it came from. */
function AmountRow({ label, value, icon: Icon, tone, onClick, negative }: {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: string;
  onClick: () => void;
  negative?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-gray-50"
    >
      <span className="flex items-center gap-2.5 text-sm text-gray-600">
        <Icon className={`h-4 w-4 ${tone}`} /> {label}
      </span>
      <span className={`flex items-center gap-1.5 text-sm font-semibold ${tone}`}>
        {negative ? '−' : ''}{inr(value)}
        <ChevronRight className="h-3.5 w-3.5 text-gray-300 group-hover:text-[#b87570]" />
      </span>
    </button>
  );
}

/** Slide-in panel listing every booking / dress that makes up one figure. */
function BreakdownDrawer({ state, rows, onClose }: { state: DrawerState | null; rows: MoneyBreakdownRow[]; onClose: () => void }) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    setQuery('');
  }, [state]);

  useEffect(() => {
    if (!state) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [state, onClose]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (state?.label && row.label !== state.label) return false;
      if (!q) return true;
      return [row.customer, row.mobile, row.dress, row.detail].some((text) => text?.toLowerCase().includes(q));
    });
  }, [rows, query, state]);

  if (!state) return null;
  const total = visible.reduce((sum, row) => sum + row.amount, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={state.title}>
      <button type="button" aria-label="Band karein" onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-[1px]" />
      <div className="relative flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 p-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{state.title}</h2>
            <p className="mt-0.5 text-xs text-gray-500">{state.subtitle}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" aria-label="Band karein">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-gray-100 bg-gray-50 px-5 py-4">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs text-gray-500">Kul</p>
              <p className={`text-3xl font-bold ${state.tone}`}>{inr(total)}</p>
            </div>
            <p className="text-xs text-gray-500">{visible.length} entries</p>
          </div>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Naam, mobile ya dress se dhoondhein"
              className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-[#b87570] focus:outline-none focus:ring-2 focus:ring-[#b87570]/30"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {visible.length === 0 ? (
            <div className="p-10 text-center text-sm text-gray-400">Is period me koi entry nahi</div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {visible.map((row, index) => (
                <li key={`${row._id}-${index}`} className="flex items-start justify-between gap-4 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900">{row.customer}</p>
                    <p className="truncate text-xs text-gray-500">
                      {row.dress}
                      {row.mobile ? ` · ${row.mobile}` : ''}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-400">{row.detail}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={`text-sm font-semibold ${state.tone}`}>{inr(row.amount)}</p>
                    <p className="text-xs text-gray-400">{shortDate(row.date)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-gray-100 p-4">
          <Link href="/bookings/view" className="flex items-center justify-center gap-2 rounded-xl bg-[#633b3b] px-4 py-3 text-sm font-medium text-white hover:bg-[#4e2f2f]">
            <CalendarCheck className="h-4 w-4" /> Saari bookings dekhein
          </Link>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>('6months');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [drawer, setDrawer] = useState<DrawerState | null>(null);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const filters: { filter?: string; startDate?: string; endDate?: string } = {};
      if (filterType === 'custom') {
        if (customStart && customEnd) {
          filters.filter = 'custom';
          filters.startDate = customStart;
          filters.endDate = customEnd;
        }
      } else if (filterType && filterType !== 'overall') {
        filters.filter = filterType;
      }

      const [bookingStats, userStats, customerStats] = await Promise.all([
        apiService.getBookingStats(filters),
        apiService.getUserStats(),
        apiService.getCustomerStats(),
      ]);

      setStats({
        ...userStats,
        ...bookingStats,
        customerTotalCustomers: customerStats.totalCustomers,
        customerActiveCustomers: customerStats.activeCustomers,
        topCustomers: customerStats.topCustomers,
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
      toast.error('Failed to load dashboard statistics');
    } finally {
      setLoading(false);
    }
  }, [filterType, customStart, customEnd]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    const checkForRefresh = () => {
      const refreshNeeded = localStorage.getItem('dashboardRefreshNeeded');
      if (refreshNeeded) {
        localStorage.removeItem('dashboardRefreshNeeded');
        fetchStats();
      }
    };
    checkForRefresh();
    const interval = setInterval(checkForRefresh, 2000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  const clearFilters = () => {
    setFilterType('6months');
    setCustomStart('');
    setCustomEnd('');
  };

  const closeDrawer = useCallback(() => setDrawer(null), []);

  if (loading && !stats) {
    return (
      <div className="space-y-6">
        <div className="h-48 animate-pulse rounded-2xl bg-gradient-to-br from-[#302628] to-[#211b1d] opacity-90" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-gray-100 bg-white" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl border border-gray-100 bg-white" />
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white py-16 text-center">
        <p className="text-gray-500">Failed to load dashboard data</p>
        <button
          onClick={fetchStats}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#633b3b] px-4 py-2 text-sm font-medium text-white hover:bg-[#4e2f2f]"
        >
          <RotateCw className="h-4 w-4" /> Retry
        </button>
      </div>
    );
  }

  const finance = stats.finance ?? {
    revenue: 0, received: 0, pending: 0, security: 0, expense: 0,
    bookingAmount: 0, advance: 0, balance: 0, transport: 0, dryCleaning: 0, repair: 0, extra: 0,
  };
  const breakdowns: DashboardBreakdowns = stats.breakdowns ?? { revenue: [], received: [], pending: [], security: [], expense: [] };

  const open = (state: DrawerState) => setDrawer(state);
  const openers = {
    received: () => open({ metric: 'received', title: 'Total paisa aaya', subtitle: 'Booking amount + advance + baaki payment', tone: 'text-emerald-600' }),
    revenue: () => open({ metric: 'revenue', title: 'Booking value', subtitle: 'Sab dresses ka final price (discount ke baad)', tone: 'text-[#633b3b]' }),
    pending: () => open({ metric: 'pending', title: 'Baaki payment', subtitle: 'Final price − jo paisa mil chuka hai', tone: 'text-amber-600' }),
    expense: (label?: string, title = 'Operational expense') =>
      open({ metric: 'expense', title, subtitle: 'Transport, dry clean, repair aur aur kharche', tone: 'text-red-600', label }),
  };

  const bookingStatusData = [
    { name: 'Active', value: stats.activeBookings || 0, color: '#b87570' },
    { name: 'Completed', value: stats.completedBookings || 0, color: '#10b981' },
    { name: 'Canceled', value: stats.canceledBookings || 0, color: '#ef4444' },
  ];
  const statusTotal = bookingStatusData.reduce((sum, s) => sum + s.value, 0);

  const monthlyTrend = stats.monthlyTrend ?? [];
  const recentBookings = stats.recentBookings ?? [];
  const topCustomers = stats.topCustomers ?? [];

  const totalBookings = stats.totalBookings || 0;
  const totalCustomers = stats.customerTotalCustomers || stats.totalCustomers || 0;
  const registeredVisitors = stats.totalVisitors || 0;
  const collectionRate = finance.revenue ? Math.min(100, Math.round((finance.received / finance.revenue) * 100)) : 0;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const periodLabel =
    { '3months': 'pichhle 3 mahine', '6months': 'pichhle 6 mahine', '1year': 'pichhla 1 saal', overall: 'ab tak', custom: 'chuni hui tareekh' }[filterType] ?? 'is period';

  return (
    <div className="space-y-6">
      {/* Hero: the one number that matters */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#302628] via-[#3a2d2f] to-[#211b1d] p-6 shadow-xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#b87570]/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-24 h-48 w-48 rounded-full bg-[#633b3b]/40 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#e7c9c5]">
              <Sparkles className="h-4 w-4" />
              <span className="text-xs font-medium uppercase tracking-[0.2em]">
                {greeting}{user?.name ? `, ${user.name.split(' ')[0]}` : ''} · {today}
              </span>
            </div>
            <p className="mt-4 text-sm text-white/60">Total paisa aaya ({periodLabel})</p>
            <button type="button" onClick={openers.received} className="group mt-1 flex items-center gap-2 text-left" aria-label="Total paisa aaya ki details dekhein">
              <span className="text-4xl font-bold tracking-tight text-white sm:text-5xl">{inr(finance.received)}</span>
              <ChevronRight className="h-6 w-6 text-white/40 transition-transform group-hover:translate-x-1 group-hover:text-white" />
            </button>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button type="button" onClick={openers.pending} className="rounded-full bg-amber-400/15 px-3.5 py-1.5 text-sm text-amber-100 ring-1 ring-amber-300/20 hover:bg-amber-400/25">
                Baaki <b className="ml-1 text-white">{inr(finance.pending)}</b>
              </button>
              <button type="button" onClick={() => openers.expense()} className="rounded-full bg-red-400/15 px-3.5 py-1.5 text-sm text-red-100 ring-1 ring-red-300/20 hover:bg-red-400/25">
                Kharcha <b className="ml-1 text-white">{inr(finance.expense)}</b>
              </button>
              <Link href="/visitor-profiles" className="rounded-full bg-sky-400/15 px-3.5 py-1.5 text-sm text-sky-100 ring-1 ring-sky-300/20 hover:bg-sky-400/25">
                Registered Visitors <b className="ml-1 text-white">{num(registeredVisitors)}</b>
              </Link>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/bookings/view"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-medium text-white ring-1 ring-white/15 backdrop-blur transition-colors hover:bg-white/20"
            >
              <Eye className="h-4 w-4" /> View Bookings
            </Link>
            <Link
              href="/bookings/add"
              className="inline-flex items-center gap-2 rounded-xl bg-[#b87570] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-black/20 transition-colors hover:bg-[#a5655f]"
            >
              <Plus className="h-4 w-4" /> Nayi Booking
            </Link>
          </div>
        </div>
      </div>

      {/* Period */}
      <div className="flex flex-col gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-[#b87570]" />
          <span className="text-sm font-medium text-gray-700">Period</span>
          {loading && <span className="text-xs text-gray-400">updating…</span>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex flex-wrap rounded-xl bg-gray-100 p-1">
            {[
              { key: '3months', label: '3 Months' },
              { key: '6months', label: '6 Months' },
              { key: '1year', label: '1 Year' },
              { key: 'overall', label: 'Overall' },
              { key: 'custom', label: 'Custom' },
            ].map((option) => (
              <button
                key={option.key}
                onClick={() => setFilterType(option.key)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  filterType === option.key ? 'bg-[#633b3b] text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {filterType === 'custom' && (
            <>
              <input
                type="date"
                value={customStart}
                max={customEnd || undefined}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 focus:border-[#b87570] focus:outline-none focus:ring-2 focus:ring-[#b87570]/30"
              />
              <span className="text-sm text-gray-400">to</span>
              <input
                type="date"
                value={customEnd}
                min={customStart || undefined}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 focus:border-[#b87570] focus:outline-none focus:ring-2 focus:ring-[#b87570]/30"
              />
            </>
          )}

          {(filterType !== '6months' || customStart || customEnd) && (
            <button
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[#633b3b] transition-colors hover:bg-[#f7ede8]"
            >
              <RotateCw className="h-3.5 w-3.5" /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Money cards: every one opens its details */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <MoneyCard
          title="Total Received"
          value={inr(finance.received)}
          hint={`${collectionRate}% booking value mil chuka hai`}
          icon={Banknote}
          accent="from-emerald-500 to-teal-300"
          chip="bg-emerald-50 text-emerald-600"
          valueClass="text-emerald-700"
          onClick={openers.received}
        />
        <MoneyCard
          title="Operational Expense"
          value={inr(finance.expense)}
          hint="Transport, dry clean, repair, aur kharche"
          icon={Receipt}
          accent="from-red-500 to-rose-300"
          chip="bg-red-50 text-red-600"
          valueClass="text-red-600"
          onClick={() => openers.expense()}
        />
        <MoneyCard
          title="Pending Payment"
          value={inr(finance.pending)}
          hint={finance.pending > 0 ? 'Abhi customers se lena baaki hai' : 'Kisi ka kuch baaki nahi'}
          icon={Hourglass}
          accent="from-amber-400 to-amber-200"
          chip="bg-amber-50 text-amber-600"
          valueClass="text-amber-600"
          onClick={openers.pending}
        />
        <MoneyCard
          title="Booking Value"
          value={inr(finance.revenue)}
          hint={`${num(totalBookings)} bookings ka total price`}
          icon={IndianRupee}
          accent="from-[#b87570] to-[#d99f9a]"
          chip="bg-rose-50 text-[#b87570]"
          onClick={openers.revenue}
        />
        <Link
          href="/visitor-profiles"
          className="group relative block overflow-hidden rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-gray-200/60"
        >
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-400 to-sky-200" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Registered Visitors</p>
              <p className="mt-2 text-2xl font-bold text-sky-700">{num(registeredVisitors)}</p>
              <p className="mt-1 text-xs text-gray-500">Total signup visitors</p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#b87570]">
            Visitor details dekhein <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </Link>
        <Link
          href="/bookings/view"
          className="group relative block overflow-hidden rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-gray-200/60"
        >
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-400 to-indigo-200" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Active Bookings</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">{num(stats.activeBookings || 0)}</p>
              <p className="mt-1 text-xs text-gray-500">{num(stats.completedBookings || 0)} poori ho chuki</p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <CalendarCheck className="h-5 w-5" />
            </span>
          </div>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#b87570]">
            Bookings dekhein <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </div>

      {/* Where the money comes from / goes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Paisa kaise aaya" subtitle="Total received ka hisaab — kisi par click karein">
          <div className="space-y-1">
            <AmountRow label="Booking amount" value={finance.bookingAmount} icon={Wallet} tone="text-indigo-600" onClick={openers.received} />
            <AmountRow label="Advance" value={finance.advance} icon={Layers} tone="text-violet-600" onClick={openers.received} />
            <AmountRow label="Baaki payment (balance)" value={finance.balance} icon={Banknote} tone="text-emerald-600" onClick={openers.received} />
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-3">
            <span className="text-sm font-medium text-emerald-800">Total received</span>
            <span className="text-lg font-bold text-emerald-700">{inr(finance.received)}</span>
          </div>
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs text-gray-500">
              <span>Booking value me se mila</span>
              <span className="font-semibold text-gray-700">{collectionRate}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-100">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300" style={{ width: `${collectionRate}%` }} />
            </div>
          </div>
        </Card>

        <Card title="Operational expense" subtitle="Kharcha kahan hua — kisi par click karein">
          <div className="space-y-1">
            <AmountRow label="Transport" value={finance.transport} icon={Truck} tone="text-red-500" negative onClick={() => openers.expense('Transport', 'Transport kharcha')} />
            <AmountRow label="Dry cleaning" value={finance.dryCleaning} icon={Droplets} tone="text-red-500" negative onClick={() => openers.expense('Dry clean', 'Dry clean kharcha')} />
            <AmountRow label="Repair" value={finance.repair} icon={Wrench} tone="text-red-500" negative onClick={() => openers.expense('Repair', 'Repair kharcha')} />
            <AmountRow label="Aur kharche" value={finance.extra} icon={Receipt} tone="text-red-500" negative onClick={() => openers.expense('Aur kharcha', 'Aur kharche')} />
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl bg-red-50 px-4 py-3">
            <span className="text-sm font-medium text-red-800">Total operational expense</span>
            <span className="text-lg font-bold text-red-600">{inr(finance.expense)}</span>
          </div>
        </Card>
      </div>

      {/* Trend + status */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Mahine ka hisaab" subtitle="Pichhle 12 mahine: booking value, mila hua paisa aur kharcha" className="lg:col-span-2">
          {monthlyTrend.length ? (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={monthlyTrend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#b87570" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#b87570" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="receivedGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="expenseGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: '#94a3b8' }}
                  tickFormatter={(value) => `₹${Number(value) >= 1000 ? `${Math.round(Number(value) / 1000)}k` : value}`}
                />
                <Tooltip
                  cursor={{ stroke: '#e2e8f0' }}
                  contentStyle={{ borderRadius: 12, border: '1px solid #f1f5f9', boxShadow: '0 8px 24px rgba(15,23,42,0.08)', fontSize: 12 }}
                  formatter={(value, name) => [inr(Number(value)), name]}
                />
                <Area type="monotone" dataKey="revenue" name="Booking value" stroke="#b87570" strokeWidth={2.5} fill="url(#revenueGradient)" />
                <Area type="monotone" dataKey="received" name="Mila hua" stroke="#10b981" strokeWidth={2.5} fill="url(#receivedGradient)" />
                <Area type="monotone" dataKey="expense" name="Kharcha" stroke="#ef4444" strokeWidth={2} fill="url(#expenseGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-[300px] items-center justify-center text-sm text-gray-400">Abhi koi data nahi</div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-5 text-xs text-gray-500">
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#b87570]" /> Booking value</span>
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Mila hua</span>
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Kharcha</span>
          </div>
        </Card>

        <Card title="Bookings ki status" subtitle={`${num(totalBookings)} bookings`}>
          {statusTotal ? (
            <>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={bookingStatusData} cx="50%" cy="50%" innerRadius={55} outerRadius={82} paddingAngle={3} dataKey="value" stroke="none">
                    {bookingStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #f1f5f9', fontSize: 12 }} formatter={(value, name) => [num(Number(value)), name]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-2 space-y-2">
                {bookingStatusData.map((status) => (
                  <div key={status.name} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-gray-600">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: status.color }} />
                      {status.name}
                    </span>
                    <span className="font-semibold text-gray-900">{num(status.value)}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex h-[260px] items-center justify-center text-sm text-gray-400">Is period me koi booking nahi</div>
          )}
        </Card>
      </div>

      {/* Recent bookings & top customers */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card
          title="Haal ki bookings"
          subtitle="Kitna mila, kitna baaki"
          className="lg:col-span-2"
          action={<Link href="/bookings/view" className="text-sm font-medium text-[#b87570] hover:text-[#633b3b]">Sab dekhein</Link>}
        >
          {recentBookings.length ? (
            <div className="divide-y divide-gray-50">
              {recentBookings.map((booking) => {
                const owed = Math.max(0, booking.totalPrice - booking.totalPaid);
                return (
                  <div key={booking._id} className="flex items-center justify-between gap-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                        style={{ backgroundColor: STATUS_COLORS[booking.status] ?? '#64748b' }}
                      >
                        {booking.customerName.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-900">{booking.customerName}</p>
                        <p className="truncate text-xs text-gray-500">
                          {booking.customerMobile || '—'} · {booking.itemsCount} dress · {new Date(booking.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-sm font-semibold text-gray-900">{inr(booking.totalPrice)}</p>
                        <p className={`text-xs font-medium ${owed > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                          {owed > 0 ? `Baaki ${inr(owed)}` : 'Pura mila ✓'}
                        </p>
                      </div>
                      <span
                        className="hidden rounded-full px-2.5 py-1 text-[11px] font-medium sm:inline-block"
                        style={{
                          backgroundColor: `${STATUS_COLORS[booking.status] ?? '#64748b'}1a`,
                          color: STATUS_COLORS[booking.status] ?? '#64748b',
                        }}
                      >
                        {STATUS_LABELS[booking.status] ?? booking.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-gray-400">Abhi koi booking nahi</div>
          )}
        </Card>

        <Card
          title="Top customers"
          subtitle="Sabse zyada kharch karne wale"
          action={
            <Link href="/customers" className="inline-flex items-center gap-1 text-sm font-medium text-[#b87570] hover:text-[#633b3b]">
              <Users className="h-4 w-4" /> {num(totalCustomers)}
            </Link>
          }
        >
          {topCustomers.length ? (
            <div className="space-y-3">
              {topCustomers.slice(0, 5).map((customer: Customer, index: number) => (
                <div key={customer._id} className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                        index === 0 ? 'bg-amber-100 text-amber-700'
                          : index === 1 ? 'bg-gray-100 text-gray-700'
                          : index === 2 ? 'bg-orange-100 text-orange-700'
                          : 'bg-[#f7ede8] text-[#633b3b]'
                      }`}
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-900">{customer.name}</p>
                      <p className="truncate text-xs text-gray-500">{customer.mobile || '—'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-gray-900">{inr(customer.totalSpent || 0)}</p>
                    <p className="text-xs text-gray-400">{num(customer.totalBookings || 0)} bookings</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-gray-400">Abhi koi customer data nahi</div>
          )}
        </Card>
      </div>

      <BreakdownDrawer state={drawer} rows={drawer ? breakdowns[drawer.metric] : []} onClose={closeDrawer} />
    </div>
  );
}

export default function DashboardPageWrapper() {
  return (
    <ProtectedRoute>
      <DashboardPage />
    </ProtectedRoute>
  );
}
