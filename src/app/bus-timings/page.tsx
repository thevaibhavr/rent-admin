'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import toast from 'react-hot-toast';
import {
  MagnifyingGlassIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
  TruckIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import ProtectedRoute from '@/components/ProtectedRoute';
import ImageUpload from '@/components/ImageUpload';
import { apiService } from '@/services/api';
import type { BusTiming, CreateBusTimingData, PaginatedResponse } from '@/types';

const inputClass =
  'mt-1 block w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#b87570] focus:outline-none focus:ring-2 focus:ring-[#b87570]/30';
const labelClass = 'block text-sm font-medium text-gray-700';
const primaryBtn =
  'inline-flex items-center gap-2 rounded-xl bg-[#b87570] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#a5655f] disabled:cursor-not-allowed disabled:opacity-60';
const secondaryBtn =
  'inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50';

const emptyForm: CreateBusTimingData = {
  busName: '',
  dalodaTime: '',
  destinationTime: '',
  fromLocation: '',
  toLocation: '',
  route: '',
  contactNumber: '',
  image: '',
  note: '',
};

const formatTime = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;
  const period = hours >= 12 ? 'PM' : 'AM';
  const hour = hours % 12 || 12;
  return `${hour}:${String(minutes).padStart(2, '0')} ${period}`;
};

function BusTimingsPage() {
  const [busTimings, setBusTimings] = useState<BusTiming[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [selectedTiming, setSelectedTiming] = useState<BusTiming | null>(null);
  const [formData, setFormData] = useState<CreateBusTimingData>(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchBusTimings = useCallback(async () => {
    try {
      setLoading(true);
      const response: PaginatedResponse<BusTiming> =
        await apiService.getBusTimings(currentPage, 10, searchTerm.trim() || undefined);
      setBusTimings(Array.isArray(response.data.busTimings) ? response.data.busTimings : []);
      setTotalPages(response.data.totalPages || 1);
    } catch (error) {
      console.error('Unable to load bus timings:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to load bus timings');
    } finally {
      setLoading(false);
    }
  }, [currentPage, searchTerm]);

  useEffect(() => {
    const timeout = window.setTimeout(fetchBusTimings, searchTerm ? 300 : 0);
    return () => window.clearTimeout(timeout);
  }, [fetchBusTimings, searchTerm]);

  const closeModal = () => {
    setShowModal(false);
    setSelectedTiming(null);
    setFormData(emptyForm);
  };

  const openAddModal = () => {
    setSelectedTiming(null);
    setFormData(emptyForm);
    setShowModal(true);
  };

  const openEditModal = (timing: BusTiming) => {
    setSelectedTiming(timing);
    setFormData({
      busName: timing.busName,
      dalodaTime: timing.dalodaTime,
      destinationTime: timing.destinationTime,
      fromLocation: timing.fromLocation,
      toLocation: timing.toLocation,
      route: timing.route,
      contactNumber: timing.contactNumber,
      image: timing.image || '',
      note: timing.note || '',
    });
    setShowModal(true);
  };

  const saveTiming = async () => {
    setSaving(true);
    try {
      if (selectedTiming) {
        await apiService.updateBusTiming(selectedTiming._id, formData);
        toast.success('Bus timing updated successfully');
      } else {
        await apiService.createBusTiming(formData);
        toast.success('Bus timing created successfully');
      }
      closeModal();
      await fetchBusTimings();
    } catch (error) {
      console.error('Unable to save bus timing:', error);
      toast.error(error instanceof Error ? error.message : 'Unable to save bus timing');
    } finally {
      setSaving(false);
    }
  };

  const deleteTiming = async (timing: BusTiming) => {
    if (!confirm(`Delete ${timing.busName}?`)) return;
    try {
      await apiService.deleteBusTiming(timing._id);
      toast.success('Bus timing deleted successfully');
      await fetchBusTimings();
    } catch (error) {
      console.error('Unable to delete bus timing:', error);
      toast.error(error instanceof Error ? error.message : 'Unable to delete bus timing');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Bus Timings</h1>
          <p className="mt-1 text-sm text-gray-500">
            Bus name, timings, route, operator number, photo aur notes manage karein.
          </p>
        </div>
        <button type="button" onClick={openAddModal} className={primaryBtn}>
          <PlusIcon className="h-4 w-4" />
          Add Bus Timing
        </button>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
        <div className="relative max-w-sm">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            className="w-full rounded-xl border border-gray-200 py-2.5 pl-9 pr-3 text-sm text-gray-900 focus:border-[#b87570] focus:outline-none focus:ring-2 focus:ring-[#b87570]/30"
            placeholder="Bus, location, route ya number..."
          />
        </div>
      </div>

      {loading ? (
        <div className="h-96 animate-pulse rounded-2xl border border-gray-100 bg-white" />
      ) : busTimings.length === 0 ? (
        <div className="rounded-2xl border border-gray-100 bg-white py-16 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f7ede8] text-[#b87570]">
            <TruckIcon className="h-7 w-7" />
          </div>
          <p className="mt-4 text-lg font-medium text-gray-900">No bus timings yet</p>
          <p className="mt-1 text-sm text-gray-500">Add the first bus timing to get started.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50">
                <tr>
                  {['Bus', 'Timing', 'Route', 'Contact', 'Note', 'Actions'].map((heading) => (
                    <th key={heading} className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {busTimings.map((timing) => (
                  <tr key={timing._id} className="hover:bg-[#f7ede8]/30">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-gray-100">
                          {timing.image ? (
                            <Image src={timing.image} alt={timing.busName} fill className="object-cover" />
                          ) : (
                            <TruckIcon className="h-6 w-6 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{timing.busName}</p>
                          <p className="text-xs text-gray-500">{timing.fromLocation} → {timing.toLocation}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-700">
                      <p>Daloda: <b>{formatTime(timing.dalodaTime)}</b></p>
                      <p>Destination: <b>{formatTime(timing.destinationTime)}</b></p>
                    </td>
                    <td className="max-w-xs px-5 py-4 text-sm text-gray-600">{timing.route}</td>
                    <td className="px-5 py-4 text-sm text-gray-700">
                      <a href={`tel:${timing.contactNumber}`} className="font-medium text-[#8f5459] hover:underline">
                        {timing.contactNumber}
                      </a>
                    </td>
                    <td className="max-w-xs px-5 py-4 text-sm text-gray-500">{timing.note || '—'}</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => openEditModal(timing)} aria-label={`Edit ${timing.busName}`} className="rounded-lg p-2 text-gray-500 hover:bg-[#f7ede8] hover:text-[#633b3b]">
                          <PencilIcon className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => deleteTiming(timing)} aria-label={`Delete ${timing.busName}`} className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600">
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
          <p className="text-sm text-gray-600">Page {currentPage} of {totalPages}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1} className={secondaryBtn}>Previous</button>
            <button type="button" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage === totalPages} className={secondaryBtn}>Next</button>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 p-3 sm:p-6">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">{selectedTiming ? 'Edit Bus Timing' : 'Add Bus Timing'}</h2>
              <button type="button" onClick={closeModal} aria-label="Close" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={labelClass}>Bus name</label>
                  <input value={formData.busName} onChange={(event) => setFormData({ ...formData, busName: event.target.value })} className={inputClass} placeholder="Khushi Bus" />
                </div>
                <div>
                  <label className={labelClass}>From</label>
                  <input value={formData.fromLocation} onChange={(event) => setFormData({ ...formData, fromLocation: event.target.value })} className={inputClass} placeholder="Daloda" />
                </div>
                <div>
                  <label className={labelClass}>To</label>
                  <input value={formData.toLocation} onChange={(event) => setFormData({ ...formData, toLocation: event.target.value })} className={inputClass} placeholder="Manasa" />
                </div>
                <div>
                  <label className={labelClass}>Daloda time</label>
                  <input type="time" value={formData.dalodaTime} onChange={(event) => setFormData({ ...formData, dalodaTime: event.target.value })} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Destination arrival time</label>
                  <input type="time" value={formData.destinationTime} onChange={(event) => setFormData({ ...formData, destinationTime: event.target.value })} className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Route</label>
                  <input value={formData.route} onChange={(event) => setFormData({ ...formData, route: event.target.value })} className={inputClass} placeholder="Daloda - Mandsaur - Pipliyamandi - Manasa" />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Bus operator number</label>
                  <input type="tel" value={formData.contactNumber} onChange={(event) => setFormData({ ...formData, contactNumber: event.target.value })} className={inputClass} placeholder="98765 43210" />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Bus photo</label>
                  <ImageUpload value={formData.image || ''} onChange={(image) => setFormData({ ...formData, image })} placeholder="Upload bus photo" />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Note</label>
                  <textarea value={formData.note || ''} onChange={(event) => setFormData({ ...formData, note: event.target.value })} className={inputClass} rows={3} placeholder="Pickup point, luggage, daily schedule..." />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t border-gray-100 px-6 py-4">
              <button type="button" onClick={closeModal} className={secondaryBtn}>Cancel</button>
              <button type="button" onClick={saveTiming} disabled={saving} className={primaryBtn}>{saving ? 'Saving...' : selectedTiming ? 'Update' : 'Create'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BusTimingsPageWrapper() {
  return (
    <ProtectedRoute>
      <BusTimingsPage />
    </ProtectedRoute>
  );
}
