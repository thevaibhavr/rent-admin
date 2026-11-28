"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import BookingForm from '@/components/BookingForm';
import ProtectedRoute from '@/components/ProtectedRoute';

function AddBookingPage() {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Nayi Booking</h1>
          <p className="mt-1 text-sm text-gray-500">
            Customer, dress aur payment likhkar save karein
          </p>
        </div>
      </div>
      {/* After saving, leave the page so the same booking cannot be saved twice by accident. */}
      <BookingForm onSaved={() => router.push('/bookings/view')} />
    </div>
  );
}

export default function AddBookingPageWrapper() {
  return (
    <ProtectedRoute>
      <AddBookingPage />
    </ProtectedRoute>
  );
}
