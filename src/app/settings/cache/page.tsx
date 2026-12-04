'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowPathIcon, CheckIcon, ClockIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import { apiService } from '@/services/api';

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

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { durationMinutes } = await apiService.getCatalogCacheSettings();
      const parts = getDurationParts(durationMinutes);
      setDurationValue(parts.value);
      setDurationUnit(parts.unit);
      setSavedDurationMinutes(durationMinutes);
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
      const saved = await apiService.updateCatalogCacheSettings(durationMinutes);
      const parts = getDurationParts(saved.durationMinutes);
      setDurationValue(parts.value);
      setDurationUnit(parts.unit);
      setSavedDurationMinutes(saved.durationMinutes);
      toast.success('Cache settings saved');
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
