'use client';

import { useEffect, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import {
  ArrowPathIcon,
  ChatBubbleLeftRightIcon,
  CheckIcon,
  EyeIcon,
  FireIcon,
  MagnifyingGlassIcon,
  PhoneIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import { apiService } from '@/services/api';
import type { HighlyInterestedPeriod, HighlyInterestedSort, HighlyInterestedVisitor } from '@/types';

const PAGE_SIZE = 20;

const PERIOD_OPTIONS: Array<{ value: HighlyInterestedPeriod; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last_3_days', label: 'Last 3 days' },
  { value: 'last_7_days', label: 'Last 7 days' },
  { value: 'last_1_month', label: 'Last 1 month' },
];

const SORT_OPTIONS: Array<{ value: HighlyInterestedSort; label: string }> = [
  { value: 'recent', label: 'Recent to oldest' },
  { value: 'oldest', label: 'Oldest to recent' },
  { value: 'top', label: 'Top interested' },
  { value: 'message_1', label: 'Message button clicked 1 time' },
  { value: 'message_2', label: 'Message button clicked 2 times' },
];

const phoneDigits = (mobile: string) => mobile.replace(/\D/g, '').slice(-10);

const formatDateTime = (value: string | null | undefined) => {
  if (!value) return 'No activity yet';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No activity yet';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const outreachMessage = (interest: string) =>
  `हेलो! 😊 क्या आपको किसी शादी, पार्टी या फंक्शन के लिए ड्रेस रेंट पर चाहिए?\n\nहमने देखा कि आपने हाल ही में Rent The Moment पर ${interest} ड्रेसेस देखी थीं। अगर आपको अपनी पसंद की ड्रेस नहीं मिल पाई हो, तो हमें ज़रूर बताइए।\n\nआपको किस फंक्शन के लिए ड्रेस चाहिए और किस तरह की ड्रेस पसंद है? बताइए, मैं आपकी मदद करती हूँ।`;

function HighlyInterestedPage() {
  const [visitors, setVisitors] = useState<HighlyInterestedVisitor[]>([]);
  const [draftInterests, setDraftInterests] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [period, setPeriod] = useState<HighlyInterestedPeriod>('today');
  const [sort, setSort] = useState<HighlyInterestedSort>('recent');
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingVisitorId, setSavingVisitorId] = useState('');
  const [recordingVisitorId, setRecordingVisitorId] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiService.getHighlyInterestedVisitors({ page, limit: PAGE_SIZE, period, sort })
      .then((result) => {
        if (!active) return;
        setVisitors(result.visitors);
        setTotal(result.total);
        setTotalPages(result.totalPages);
        setPage(result.currentPage);
      })
      .catch((loadError: unknown) => {
        console.error('Unable to load highly interested visitors:', loadError);
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load interested visitors.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, period, sort, refreshKey]);

  const interestFor = (visitor: HighlyInterestedVisitor) => {
    const draft = draftInterests[visitor.visitorId];
    if (draft !== undefined) return draft;
    return visitor.interestOverride?.trim() || visitor.inferredInterest;
  };

  const savedOrInferredInterest = (visitor: HighlyInterestedVisitor) =>
    visitor.interestOverride?.trim() || visitor.inferredInterest;

  const saveInterest = async (visitor: HighlyInterestedVisitor) => {
    const interest = interestFor(visitor).trim();
    setSavingVisitorId(visitor.visitorId);
    try {
      const profile = await apiService.updateVisitorInterest(visitor.visitorId, interest);
      setVisitors((current) => current.map((item) => item.visitorId === visitor.visitorId
        ? { ...item, interestOverride: profile.interestOverride ?? '' }
        : item));
      setDraftInterests((current) => ({
        ...current,
        [visitor.visitorId]: profile.interestOverride?.trim() || visitor.inferredInterest,
      }));
      toast.success('Message interest saved');
    } catch (saveError) {
      console.error('Unable to save visitor interest:', saveError);
      toast.error(saveError instanceof Error ? saveError.message : 'Unable to save message interest.');
    } finally {
      setSavingVisitorId('');
    }
  };

  const recordMessageClick = async (
    event: MouseEvent<HTMLAnchorElement>,
    visitor: HighlyInterestedVisitor,
  ) => {
    event.preventDefault();
    if (recordingVisitorId === visitor.visitorId) return;

    const whatsappWindow = window.open('about:blank', '_blank');
    if (whatsappWindow) whatsappWindow.opener = null;
    setRecordingVisitorId(visitor.visitorId);
    try {
      const whatsappMessageCount = await apiService.recordVisitorMessageClick(visitor.visitorId);
      setVisitors((current) => current.map((item) => item.visitorId === visitor.visitorId
        ? { ...item, whatsappMessageCount }
        : item));
      if (sort === 'message_1' || sort === 'message_2') {
        setRefreshKey((current) => current + 1);
      }
    } catch (clickError: unknown) {
      console.error('Unable to record WhatsApp message click:', clickError);
      toast.error(clickError instanceof Error ? clickError.message : 'Unable to record the message click.');
      setRefreshKey((current) => current + 1);
    } finally {
      setRecordingVisitorId('');
      if (whatsappWindow && !whatsappWindow.closed) {
        whatsappWindow.location.href = messageHref(visitor);
      } else if (!whatsappWindow) {
        window.location.assign(messageHref(visitor));
      }
    }
  };

  const messageHref = (visitor: HighlyInterestedVisitor) => {
    const interest = interestFor(visitor).trim() || savedOrInferredInterest(visitor);
    return `https://wa.me/91${phoneDigits(visitor.mobile)}?text=${encodeURIComponent(outreachMessage(interest))}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-gray-900">
            <FireIcon className="h-7 w-7 text-[#b87570]" />
            Highly Interested
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Visitors who viewed 7 or more different dresses. Interests use all available view history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRefreshKey((current) => current + 1)}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#b87570] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#a5655f] sm:self-auto"
        >
          <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="flex items-center justify-between rounded-2xl border border-gray-100 bg-white px-5 py-4 shadow-sm">
        <div>
          <p className="text-sm text-gray-500">Qualified visitor profiles</p>
          <p className="mt-1 text-2xl font-semibold text-gray-900">{total.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-xl bg-[#f7ede8] p-3 text-[#b87570]">
          <EyeIcon className="h-6 w-6" />
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-gray-500 sm:max-w-xs">
          Activity period
          <select
            value={period}
            onChange={(event) => {
              setPage(1);
              setPeriod(event.target.value as HighlyInterestedPeriod);
            }}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900"
          >
            {PERIOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-gray-500 sm:max-w-xs">
          Sort / message count
          <select
            value={sort}
            onChange={(event) => {
              setPage(1);
              setSort(event.target.value as HighlyInterestedSort);
            }}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900"
          >
            {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </div>
      <p className="-mt-4 text-xs text-gray-500">
        Activity period uses the visitor&apos;s latest dress view or click; the 7-dress qualification remains all-time.
      </p>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {loading ? (
        <div className="grid gap-5 xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-80 animate-pulse rounded-2xl bg-gray-100" />
          ))}
        </div>
      ) : visitors.length === 0 ? (
        <div className="rounded-2xl border border-gray-100 bg-white px-6 py-16 text-center shadow-sm">
          <FireIcon className="mx-auto h-10 w-10 text-gray-300" />
          <p className="mt-3 font-medium text-gray-900">No highly interested visitors yet</p>
          <p className="mt-1 text-sm text-gray-500">A visitor appears here after viewing 7 different dresses and submitting visitor details.</p>
        </div>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {visitors.map((visitor) => {
            const draftInterest = interestFor(visitor);
            const isSaving = savingVisitorId === visitor.visitorId;
            return (
              <article key={visitor.visitorId} className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-100 bg-gradient-to-r from-[#fffaf8] to-white px-5 py-4">
                  <div className="min-w-0">
                    <Link
                      href={`/visitor-profiles/${encodeURIComponent(visitor.visitorId)}`}
                      className="text-lg font-semibold text-gray-900 hover:text-[#b87570]"
                    >
                      {visitor.name}
                    </Link>
                    <p className="mt-1 text-sm text-gray-500">{visitor.city} · {visitor.mobile}</p>
                    <p className="mt-1 text-xs text-gray-400">Last active: {formatDateTime(visitor.lastSeen)}</p>
                  </div>
                  <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
                    {visitor.uniqueDresses} different dresses
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 px-5 py-4 sm:grid-cols-4">
                  {[
                    ['Views', visitor.totalViews],
                    ['Searches', visitor.totalSearches],
                    ['App opens', visitor.sessionCount],
                    ['Message clicks', visitor.whatsappMessageCount ?? 0],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-gray-50 px-3 py-2">
                      <p className="text-lg font-semibold text-gray-900">{Number(value).toLocaleString('en-IN')}</p>
                      <p className="text-xs text-gray-500">{label}</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-4 px-5 pb-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Most viewed dresses</p>
                      <ul className="mt-2 space-y-1.5">
                        {visitor.topProducts.length ? visitor.topProducts.map((product) => (
                          <li key={product.productId} className="flex justify-between gap-2 text-sm">
                            <span className="truncate text-gray-700">{product.name}</span>
                            <span className="shrink-0 text-gray-400">{product.views} views</span>
                          </li>
                        )) : <li className="text-sm text-gray-400">No dress view details</li>}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Dress categories</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {visitor.categories.slice(0, 5).map((interest, index) => (
                          <span key={`${interest.name}-${index}`} className="rounded-full bg-[#f7ede8] px-2.5 py-1 text-xs font-medium text-[#633b3b]">
                            {interest.name} · {interest.views}
                          </span>
                        ))}
                        {visitor.categories.length === 0 && (
                          <span className="text-sm text-gray-400">No category data</span>
                        )}
                      </div>
                      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-gray-500">Functions / occasions</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {visitor.occasions.length ? visitor.occasions.map((interest, index) => (
                          <span key={`${interest.name}-${index}`} className="rounded-full bg-purple-50 px-2.5 py-1 text-xs font-medium text-purple-800">
                            {interest.name} · {interest.views}
                          </span>
                        )) : <span className="text-sm text-gray-400">No function data</span>}
                      </div>
                      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-gray-500">What they searched</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {visitor.searches.length ? visitor.searches.map((search) => (
                          <span key={search.keyword} className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-700">
                            <MagnifyingGlassIcon className="h-3 w-3" />
                            {search.keyword} · {search.count}
                          </span>
                        )) : <span className="text-sm text-gray-400">No searches</span>}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#f0ddd5] bg-[#fffaf8] p-3">
                    <label className="block text-xs font-semibold uppercase tracking-wide text-gray-600" htmlFor={`interest-${visitor.visitorId}`}>
                      Message interest (editable)
                    </label>
                    <div className="mt-2 flex gap-2">
                      <input
                        id={`interest-${visitor.visitorId}`}
                        value={draftInterest}
                        onChange={(event) => setDraftInterests((current) => ({
                          ...current,
                          [visitor.visitorId]: event.target.value,
                        }))}
                        maxLength={100}
                        className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-[#b87570] focus:outline-none focus:ring-2 focus:ring-[#b87570]/20"
                      />
                      <button
                        type="button"
                        onClick={() => void saveInterest(visitor)}
                        disabled={isSaving}
                        title="Save message interest"
                        aria-label={`Save message interest for ${visitor.name}`}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                      >
                        {isSaving ? <ArrowPathIcon className="h-5 w-5 animate-spin" /> : <CheckIcon className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-4">
                    <a
                      href={`https://wa.me/91${phoneDigits(visitor.mobile)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open WhatsApp chat with ${visitor.name}`}
                      title="Open a normal WhatsApp chat"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    >
                      <WhatsAppIcon className="h-5 w-5" />
                    </a>
                    <a
                      href={messageHref(visitor)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(event) => void recordMessageClick(event, visitor)}
                      aria-disabled={recordingVisitorId === visitor.visitorId}
                      aria-label={`Open WhatsApp with a pre-filled message for ${visitor.name}`}
                      title={recordingVisitorId === visitor.visitorId ? 'Recording click...' : 'Open WhatsApp with the message'}
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#b87570] text-white hover:bg-[#a5655f] ${recordingVisitorId === visitor.visitorId ? 'cursor-wait opacity-60' : ''}`}
                    >
                      {recordingVisitorId === visitor.visitorId
                        ? <ArrowPathIcon className="h-5 w-5 animate-spin" />
                        : <ChatBubbleLeftRightIcon className="h-5 w-5" />}
                    </a>
                    <span className="text-xs text-gray-500">
                      Message clicks: {visitor.whatsappMessageCount ?? 0}. WhatsApp opens with a draft; send it manually.
                    </span>
                    <a href={`tel:${visitor.mobile}`} className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-[#b87570]">
                      <PhoneIcon className="h-4 w-4" />
                      Call
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between rounded-2xl border border-gray-100 bg-white px-5 py-3 shadow-sm">
        <span className="text-sm text-gray-600">Page {page} of {totalPages}</span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 disabled:opacity-50"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={loading || page >= totalPages}
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

export default function HighlyInterestedPageWrapper() {
  return (
    <ProtectedRoute>
      <HighlyInterestedPage />
    </ProtectedRoute>
  );
}
