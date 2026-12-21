'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowPathIcon, CheckIcon, ClockIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import { apiService } from '@/services/api';
import type { Product } from '@/types';

type DurationUnit = 'minutes' | 'hours' | 'days';

const unitMinutes: Record<DurationUnit, number> = {
  minutes: 1,
  hours: 60,
  days: 24 * 60,
};

const maxDurationMinutes = 7 * 24 * 60;
const inputClass = 'mt-1 block w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-900 focus:border-[#b87570] focus:outline-none focus:ring-2 focus:ring-[#b87570]/30';

function getDurationParts(durationMinutes: number): { value: string; unit: DurationUnit } {
  if (durationMinutes % (24 * 60) === 0) {
    return { value: String(durationMinutes / (24 * 60)), unit: 'days' };
  }
  if (durationMinutes % 60 === 0) {
    return { value: String(durationMinutes / 60), unit: 'hours' };
  }
  return { value: String(durationMinutes), unit: 'minutes' };
}

function formatDuration(durationMinutes: number): string {
  const { value, unit } = getDurationParts(durationMinutes);
  const label = Number(value) === 1 ? unit.slice(0, -1) : unit;
  return `${value} ${label}`;
}

function CacheSettingsPage() {
  const [durationValue, setDurationValue] = useState('6');
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('hours');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [savedDurationMinutes, setSavedDurationMinutes] = useState(6 * 60);
  const [indexingMode, setIndexingMode] = useState<'random' | 'manual'>('random');
  const [savedIndexingMode, setSavedIndexingMode] = useState<'random' | 'manual'>('random');
  const [manualProductIds, setManualProductIds] = useState<string[]>([]);
  const [savedManualProductIds, setSavedManualProductIds] = useState<string[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [{ durationMinutes, indexingMode: savedMode, manualProductIds: ids }, productsResponse] =
        await Promise.all([
          apiService.getCatalogCacheSettings(),
          apiService.getProducts(1, 500),
        ]);
      const parts = getDurationParts(durationMinutes);
      setDurationValue(parts.value);
      setDurationUnit(parts.unit);
      setSavedDurationMinutes(durationMinutes);
      setIndexingMode(savedMode ?? 'random');
      setSavedIndexingMode(savedMode ?? 'random');
      setManualProductIds(ids ?? []);
      setSavedManualProductIds(ids ?? []);
      setProducts(Array.isArray(productsResponse.data.products) ? productsResponse.data.products as Product[] : []);
    } catch (error) {
      console.error('Unable to load catalog cache settings:', error);
      setLoadError(error instanceof Error ? error.message : 'Unable to load cache settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const durationMinutes = Number(durationValue) * unitMinutes[durationUnit];
  const maxValue = Math.floor(maxDurationMinutes / unitMinutes[durationUnit]);
  const isValidDuration =
    Number.isInteger(Number(durationValue)) &&
    Number(durationValue) >= 1 &&
    durationMinutes <= maxDurationMinutes;

  const saveSettings = async () => {
    if (!isValidDuration) {
      toast.error('Choose a whole number from 1 minute up to 7 days.');
      return;
    }

    setSaving(true);
    try {
      const saved = await apiService.updateCatalogCacheSettings(durationMinutes, indexingMode, manualProductIds);
      const parts = getDurationParts(saved.durationMinutes);
      setDurationValue(parts.value);
      setDurationUnit(parts.unit);
      setSavedDurationMinutes(saved.durationMinutes);
      setSavedIndexingMode(saved.indexingMode);
      setSavedManualProductIds(saved.manualProductIds);
      toast.success('Catalog settings saved');
    } catch (error) {
      console.error('Unable to save catalog cache settings:', error);
      toast.error(error instanceof Error ? error.message : 'Unable to save cache settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm font-medium text-[#9b6261]">Storefront controls</p>
        <h1 className="mt-1 text-2xl font-semibold text-gray-900">Catalog Cache</h1>
        <p className="mt-2 text-sm text-gray-500">
          Choose how long storefront product, category, and occasion API responses are cached.
        </p>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-gray-100 bg-white" />
      ) : loadError ? (
        <div className="rounded-2xl border border-red-100 bg-white p-6 shadow-sm">
          <p className="text-sm text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={loadSettings}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <ArrowPathIcon className="h-4 w-4" />
            Try again
          </button>
        </div>
      ) : (
        <section className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f8e9e8] text-[#9b6261]">
              <ClockIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-gray-900">Cache duration</h2>
              <p className="mt-1 text-sm text-gray-500">
                Current setting: {formatDuration(savedDurationMinutes)}. The default is 6 hours.
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_180px]">
                <div>
                  <label htmlFor="cache-duration" className="block text-sm font-medium text-gray-700">
                    Duration
                  </label>
                  <input
                    id="cache-duration"
                    type="number"
                    min={1}
                    max={maxValue}
                    step={1}
                    value={durationValue}
                    onChange={(event) => setDurationValue(event.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="cache-unit" className="block text-sm font-medium text-gray-700">
                    Unit
                  </label>
                  <select
                    id="cache-unit"
                    value={durationUnit}
                    onChange={(event) => setDurationUnit(event.target.value as DurationUnit)}
                    className={inputClass}
                  >
                    <option value="minutes">Minutes</option>
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                  </select>
                </div>
              </div>

              <p className="mt-2 text-xs text-gray-500">Allowed range: 1 minute to 7 days.</p>
              <p className="mt-1 text-xs text-gray-500">
                The app picks up changes within about 30 seconds; edge-cached responses may take up to about 90 seconds to refresh.
              </p>

              <button
                type="button"
                onClick={saveSettings}
                disabled={saving || !isValidDuration || durationMinutes === savedDurationMinutes}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#b87570] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#a5655f] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CheckIcon className="h-4 w-4" />
                {saving ? 'Saving…' : 'Save cache duration'}
              </button>
            </div>
          </div>
        </section>
      )}
      {!loading && !loadError && (
        <section className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-gray-900">Product indexing</h2>
          <p className="mt-1 text-sm text-gray-500">
            Choose how dresses are ordered in the storefront. Random indexing changes every 24 hours.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <label className={`cursor-pointer rounded-xl border p-4 ${indexingMode === 'random' ? 'border-[#b87570] bg-[#fff8f7]' : 'border-gray-200'}`}>
              <input
                type="radio"
                name="indexing-mode"
                value="random"
                checked={indexingMode === 'random'}
                onChange={() => setIndexingMode('random')}
                className="mr-2 accent-[#b87570]"
              />
              <span className="text-sm font-semibold text-gray-900">Random indexing</span>
              <span className="mt-1 block text-xs text-gray-500">Automatically shuffle dresses once every 24 hours.</span>
            </label>
            <label className={`cursor-pointer rounded-xl border p-4 ${indexingMode === 'manual' ? 'border-[#b87570] bg-[#fff8f7]' : 'border-gray-200'}`}>
              <input
                type="radio"
                name="indexing-mode"
                value="manual"
                checked={indexingMode === 'manual'}
                onChange={() => setIndexingMode('manual')}
                className="mr-2 accent-[#b87570]"
              />
              <span className="text-sm font-semibold text-gray-900">Manual indexing</span>
              <span className="mt-1 block text-xs text-gray-500">Select dresses to show first, in the order selected.</span>
            </label>
          </div>

          {indexingMode === 'manual' && (
            <div className="mt-5">
              <p className="text-sm font-medium text-gray-700">Dress priority order</p>
              <p className="mt-1 text-xs text-gray-500">Click dresses in the order you want them to appear.</p>
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto rounded-xl border border-gray-200 p-3">
                {products.map((product) => {
                  const selectedIndex = manualProductIds.indexOf(product._id);
                  return (
                    <button
                      key={product._id}
                      type="button"
                      onClick={() => setManualProductIds((current) => {
                        if (current.includes(product._id)) {
                          return current.filter((id) => id !== product._id);
                        }
                        return [...current, product._id];
                      })}
                      className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left ${selectedIndex >= 0 ? 'border-[#b87570] bg-[#fff8f7]' : 'border-gray-100 hover:bg-gray-50'}`}
                    >
                      {product.images?.[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={product.images[0]} alt="" className="h-10 w-10 rounded-md object-cover" />
                      ) : (
                        <span className="h-10 w-10 rounded-md bg-gray-100" />
                      )}
                      <span className="min-w-0 flex-1 truncate text-sm text-gray-800">{product.name}</span>
                      {selectedIndex >= 0 && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#b87570] text-xs font-bold text-white">
                          {selectedIndex + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={saveSettings}
            disabled={
              saving ||
              !isValidDuration ||
              (
                durationMinutes === savedDurationMinutes &&
                indexingMode === savedIndexingMode &&
                JSON.stringify(manualProductIds) === JSON.stringify(savedManualProductIds)
              )
            }
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#b87570] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#a5655f] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <CheckIcon className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save catalog settings'}
          </button>
        </section>
      )}
    </div>
  );
}

export default function CacheSettingsPageWrapper() {
  return (
    <ProtectedRoute>
      <CacheSettingsPage />
    </ProtectedRoute>
  );
}
