"use client";

import React, { useEffect, useState } from 'react';
import { Calendar, dateFnsLocalizer, View } from 'react-big-calendar';
import type { Event } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enUS } from 'date-fns/locale/en-US';
import "react-big-calendar/lib/css/react-big-calendar.css";
import { apiService } from '@/services/api';
import { Booking } from '@/types';
import Image from 'next/image';
import { XMarkIcon } from '@heroicons/react/24/outline';
import BookingForm from './BookingForm';

interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resource: Booking;
  itemIndex?: number;
  dressImage?: string;
  dressName?: string;
  eventType?: 'use' | 'send' | 'receive';
  allDay?: boolean;
}

const locales = {
  "en-US": enUS
};

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

interface Props {
  onRefresh?: () => void;
}

const BookingsCalendar: React.FC<Props> = ({ onRefresh }) => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const [date, setDate] = useState(new Date());
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const fetchBookings = async () => {
    setIsLoading(true);
    try {
      const res = await apiService.getBookings();
      console.log('Fetched bookings:', res);
      setBookings(res.bookings || []);
    } catch (err) {
      console.error('Error fetching bookings:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  // Convert bookings to calendar events - one event per item
  const events: CalendarEvent[] = [];
  
  bookings.forEach(booking => {
    const isCanceled = booking.status === 'canceled';
    const isCompleted = booking.status === 'completed';
    
    // Handle new structure with items array
    if (booking.items && booking.items.length > 0) {
      booking.items.forEach((item, itemIndex) => {
        // Only show events where dress is going to be used (useDressDate)
        // Skip items without useDressDate
        if (!item.useDressDate) {
          return;
        }
        
        // Use the date when dress will be used
        const startDate = new Date(item.useDressDate);
        if (isNaN(startDate.getTime())) {
          return;
        }
        startDate.setHours(0, 0, 0, 0);
        
        // Single day event - same day for start and end
        const endDate = new Date(startDate);
        endDate.setHours(23, 59, 59, 999);
        
        // Get dress name and image from item
        let dressName = 'Dress';
        let dressImage = item.dressImage || '';
        
        if (typeof item.dressId === 'object' && item.dressId?.name) {
          dressName = item.dressId.name;
          // If no dressImage from item, try to get from dressId object
          if (!dressImage && item.dressId.images && item.dressId.images.length > 0) {
            dressImage = item.dressId.images[0];
          }
        } else if (typeof item.dressId === 'string') {
          dressName = 'Dress';
        }
        
        events.push({
          id: `${booking._id}-item-${itemIndex}`,
      title: `${booking.customer.name} - ${dressName}${isCanceled ? ' (Canceled)' : isCompleted ? ' (Completed)' : ''}`,
      start: startDate,
      end: endDate,
      resource: booking,
          itemIndex: itemIndex,
          dressImage: dressImage,
      dressName,
      allDay: true
        });
      });
    }
    // Note: Legacy single-item bookings are skipped - only show items with useDressDate
  });

  events.sort((a, b) =>
    a.start.getTime() - b.start.getTime() ||
    a.title.localeCompare(b.title) ||
    a.id.localeCompare(b.id)
  );

  const handleSelectEvent = (event: Event | CalendarEvent) => {
    const calendarEvent = event as unknown as CalendarEvent;
    setSelected(calendarEvent.resource);
    setIsEditing(false);
  };

  // BookingForm already saved the booking (PUT /bookings/:id). Saving the returned,
  // populated booking a second time re-sent dress objects and could overwrite fresh
  // totals, so here we only close the editor and reload.
  const handleEditSave = async () => {
    setIsEditing(false);
    setSelected(null);
    fetchBookings();
    if (onRefresh) onRefresh();
    localStorage.setItem('dashboardRefreshNeeded', Date.now().toString());
  };

  const handleDeleteClick = () => {
    setShowDeleteConfirm(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selected) return;
    
    try {
      await apiService.deleteBooking(selected._id);
      setShowDeleteConfirm(false);
      setSelected(null);
      setIsEditing(false);
      fetchBookings();
      if (onRefresh) onRefresh();

      // Trigger dashboard refresh
      localStorage.setItem('dashboardRefreshNeeded', Date.now().toString());

      alert('Booking deleted successfully');
    } catch (err) {
      console.error('Failed to delete booking:', err);
      alert('Failed to delete booking');
    }
  };

  const handleDeleteCancel = () => {
    setShowDeleteConfirm(false);
  };

  const handleCancelClick = () => {
    setShowCancelConfirm(true);
    setCancelReason('');
  };

  const handleCancelConfirm = async () => {
    if (!selected) return;
    
    try {
      await apiService.cancelBooking(selected._id, cancelReason);
      setShowCancelConfirm(false);
      setCancelReason('');
      setSelected(null);
      setIsEditing(false);
      fetchBookings();
      if (onRefresh) onRefresh();

      // Trigger dashboard refresh
      localStorage.setItem('dashboardRefreshNeeded', Date.now().toString());

      alert('Booking canceled successfully');
    } catch (err) {
      console.error('Failed to cancel booking:', err);
      alert('Failed to cancel booking');
    }
  };

  const handleCancelModalCancel = () => {
    setShowCancelConfirm(false);
    setCancelReason('');
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
        <div className="overflow-x-auto p-3 sm:p-4">
          <style jsx global>{`
            .rbc-event {
              background-color: transparent !important;
              border: none !important;
              border-radius: 50% !important;
              padding: 0 !important;
              margin: 2px !important;
              font-size: 0.875rem !important;
              color: #000000 !important;
              box-shadow: none !important;
              position: relative !important;
              flex-shrink: 0 !important;
            }
            .rbc-event-content {
              padding: 0 !important;
              height: 100% !important;
              width: 100% !important;
              display: flex !important;
              align-items: center !important;
              justify-content: center !important;
            }
            .rbc-event-content img {
              object-fit: cover;
              width: 100%;
              height: 100%;
              border-radius: 50%;
              border: 2px solid #fff;
              box-shadow: 0 2px 4px rgba(0,0,0,0.2);
            }
            .rbc-month-view .rbc-event {
              min-height: 35px;
              min-width: 35px;
              max-height: 40px;
              max-width: 40px;
              height: 35px;
              width: 35px;
            }
            .rbc-month-view .rbc-event-content {
              min-height: 35px;
              min-width: 35px;
              height: 100%;
              width: 100%;
            }
            .rbc-day-slot .rbc-event {
              min-height: 50px;
              min-width: 50px;
              max-height: 60px;
              max-width: 60px;
              height: 50px;
              width: 50px;
            }
            .rbc-day-slot .rbc-event-content {
              min-height: 50px;
              min-width: 50px;
            }
            .rbc-time-view .rbc-event {
              min-height: 50px;
              min-width: 50px;
            }
            /* Stack multiple events on same day */
            .rbc-day-slot .rbc-events-container {
              display: flex;
              flex-wrap: wrap;
              gap: 4px;
              align-items: flex-start;
            }
            /* Stack multiple events in month view */
            .rbc-month-view .rbc-date-cell .rbc-events-container {
              display: flex;
              flex-wrap: wrap;
              gap: 4px;
              align-items: flex-start;
              justify-content: flex-start;
            }
            .rbc-month-view .rbc-date-cell {
              position: relative;
            }
            .rbc-month-view .rbc-day-bg {
              position: relative;
            }
            /* Ensure multiple events are visible in month view cells */
            .rbc-month-row {
              min-height: 120px;
            }
            .rbc-day-bg + .rbc-events-container {
              display: flex;
              flex-wrap: wrap;
              gap: 4px;
              padding: 2px;
            }
            /* Container for events in month view date cells */
            .rbc-date-cell {
              position: relative;
            }
            .rbc-date-cell > div {
              display: flex;
              flex-wrap: wrap;
              gap: 4px;
              align-items: flex-start;
            }
            /* Ensure events container in month view allows wrapping */
            .rbc-month-view .rbc-date-cell .rbc-events-container,
            .rbc-month-view .rbc-date-cell > div:not(.rbc-day-bg) {
              display: flex !important;
              flex-wrap: wrap !important;
              gap: 4px !important;
              align-items: flex-start !important;
              justify-content: flex-start !important;
            }
            /* Remove default event styling */
            .rbc-event-label {
              display: none !important;
            }
            .rbc-event.rbc-selected {
              box-shadow: 0 0 0 3px #b87570 !important;
            }
            .rbc-event.canceled {
              opacity: 0.6;
            }
            .rbc-event.rbc-selected {
              box-shadow: 0 0 0 3px #b87570 !important;
            }
            .rbc-day-slot .rbc-event {
              border: none !important;
              color: #000000 !important;
            }
            /* Remove borders from all event elements */
            .rbc-event-label,
            .rbc-event-content,
            .rbc-event {
              border: none !important;
              outline: none !important;
            }
            .rbc-show-more {
              color: #000000 !important;
              font-weight: 500;
            }
            .rbc-event-content {
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
              color: #000000 !important;
            }
            .rbc-calendar {
              color: #111827 !important;
            }
            .rbc-month-view,
            .rbc-time-view,
            .rbc-agenda-view {
              border: 1px solid #f3f4f6 !important;
              border-radius: 1rem !important;
              overflow: hidden !important;
            }
            .rbc-header {
              padding: 8px 0 !important;
              font-weight: 600 !important;
              color: #6b7280 !important;
            }
            .rbc-month-row + .rbc-month-row,
            .rbc-header + .rbc-header,
            .rbc-month-view .rbc-day-bg + .rbc-day-bg,
            .rbc-time-header-content,
            .rbc-time-content > * + * > * {
              border-color: #f3f4f6 !important;
            }
            .rbc-date-cell {
              color: #000000 !important;
            }
            .rbc-time-slot {
              color: #000000 !important;
            }
            .rbc-today {
              background-color: #f7ede8 !important;
              color: #633b3b !important;
            }
            .rbc-off-range-bg {
              color: #000000 !important;
            }
            .rbc-toolbar {
              color: #000000 !important;
            }
            .rbc-toolbar button {
              color: #000000 !important;
            }
            .rbc-toolbar-label {
              color: #000000 !important;
            }
            .rbc-time-view {
              color: #000000 !important;
            }
            .rbc-day-view {
              color: #000000 !important;
            }
            .rbc-month-view {
              color: #000000 !important;
            }
            .rbc-agenda-view {
              color: #000000 !important;
            }
            .rbc-agenda-table {
              color: #000000 !important;
            }
            .rbc-agenda-date-cell {
              color: #000000 !important;
            }
            .rbc-agenda-time-cell {
              color: #000000 !important;
            }
            .rbc-agenda-event-cell {
              color: #000000 !important;
            }
            /* Popup styling for "+X more" events */
            .rbc-overlay {
              position: fixed !important;
              z-index: 9999 !important;
              background: white !important;
              border: 1px solid #e5e7eb !important;
              border-radius: 8px !important;
              box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04) !important;
              padding: 16px !important;
              max-width: 450px !important;
              width: calc(100vw - 32px) !important;
              max-height: 85vh !important;
              overflow-y: auto !important;
              overflow-x: hidden !important;
              left: 50% !important;
              top: 50% !important;
              transform: translate(-50%, -50%) !important;
              margin: 16px !important;
            }
            @media (min-width: 640px) {
              .rbc-overlay {
                width: 90vw !important;
                max-width: 450px !important;
              }
            }
            .rbc-overlay-header {
              font-weight: 600 !important;
              font-size: 1rem !important;
              margin-bottom: 12px !important;
              padding-bottom: 12px !important;
              border-bottom: 2px solid #e5e7eb !important;
              color: #000000 !important;
            }
            .rbc-overlay-event {
              padding: 8px !important;
              margin-bottom: 6px !important;
              border-radius: 6px !important;
              cursor: pointer !important;
              transition: all 0.2s !important;
              display: flex !important;
              align-items: center !important;
              gap: 8px !important;
              border: 1px solid transparent !important;
            }
            .rbc-overlay-event:hover {
              background-color: #f3f4f6 !important;
              border-color: #e5e7eb !important;
            }
            .rbc-overlay-event:last-child {
              margin-bottom: 0 !important;
            }
            /* Style event images in popup */
            .rbc-overlay-event .rbc-event-content {
              display: flex !important;
              align-items: center !important;
              gap: 8px !important;
              width: 100% !important;
              height: auto !important;
              min-height: auto !important;
              padding: 0 !important;
            }
            .rbc-overlay-event .rbc-event-content img {
              width: 42px !important;
              height: 42px !important;
              min-width: 42px !important;
              min-height: 42px !important;
              max-width: 42px !important;
              max-height: 42px !important;
              border-radius: 50% !important;
              object-fit: cover !important;
              border: 2px solid #fff !important;
              box-shadow: 0 2px 4px rgba(0,0,0,0.2) !important;
              flex-shrink: 0 !important;
            }
            /* Ensure popup events don't have circular constraints */
            .rbc-overlay .rbc-event {
              border-radius: 8px !important;
              height: auto !important;
              min-height: auto !important;
              width: 100% !important;
              max-width: 100% !important;
              margin: 0 0 8px 0 !important;
              display: flex !important;
              align-items: center !important;
            }
            /* Override any image sizing in popup events */
            .rbc-overlay .rbc-event img {
              width: 60px !important;
              height: 60px !important;
              min-width: 60px !important;
              min-height: 60px !important;
              max-width: 60px !important;
              max-height: 60px !important;
            }
            /* Ensure event content wrapper doesn't force image size */
            .rbc-overlay .rbc-event .rbc-event-content {
              width: auto !important;
              height: auto !important;
              min-width: auto !important;
              min-height: auto !important;
            }
            .rbc-overlay .rbc-event:last-child {
              margin-bottom: 0 !important;
            }
            /* Style event text in popup */
            .rbc-overlay .rbc-event-label {
              display: none !important;
            }
            .rbc-overlay .rbc-event-content {
              white-space: normal !important;
              overflow: visible !important;
              text-overflow: clip !important;
            }
            /* Ensure event titles are visible in popup */
            .rbc-overlay-event .rbc-event-content::after {
              content: attr(title) !important;
              margin-left: 12px !important;
              color: #000000 !important;
              font-size: 0.875rem !important;
              flex: 1 !important;
            }
            /* Add backdrop overlay */
            .rbc-overlay-backdrop {
              position: fixed !important;
              top: 0 !important;
              left: 0 !important;
              right: 0 !important;
              bottom: 0 !important;
              background-color: rgba(0, 0, 0, 0.5) !important;
              z-index: 9998 !important;
            }
            .rbc-toolbar {
              display: flex !important;
              flex-wrap: wrap !important;
              gap: 12px !important;
              margin-bottom: 16px !important;
              align-items: center !important;
            }
            .rbc-toolbar-label {
              color: #1f2937 !important;
              font-size: 1.125rem !important;
              font-weight: 700 !important;
            }
            .rbc-toolbar .rbc-btn-group {
              display: inline-flex !important;
              gap: 3px !important;
              padding: 4px !important;
              border: 1px solid #e5e7eb !important;
              border-radius: 12px !important;
              background: #f9fafb !important;
            }
            .rbc-toolbar .rbc-btn-group button {
              border: 0 !important;
              border-radius: 8px !important;
              padding: 7px 11px !important;
              color: #4b5563 !important;
              background: transparent !important;
              font-size: 0.8125rem !important;
              font-weight: 600 !important;
            }
            .rbc-toolbar .rbc-btn-group button:hover {
              color: #633b3b !important;
              background: #f7ede8 !important;
            }
            .rbc-toolbar .rbc-btn-group button.rbc-active {
              color: #fff !important;
              background: #8f5550 !important;
              box-shadow: none !important;
            }
            .rbc-month-view .rbc-events-container {
              display: block !important;
            }
            .rbc-month-row {
              min-height: 0 !important;
            }
            .rbc-row-content-scrollable .rbc-row-content-scroll-container {
              overflow-y: auto !important;
              scrollbar-width: thin !important;
              scrollbar-color: #d6b3ae transparent !important;
            }
            .rbc-row-content-scrollable .rbc-row-content-scroll-container::-webkit-scrollbar {
              display: block !important;
              width: 6px !important;
            }
            .rbc-row-content-scrollable .rbc-row-content-scroll-container::-webkit-scrollbar-thumb {
              border-radius: 999px !important;
              background: #d6b3ae !important;
            }
            .rbc-month-view .rbc-event,
            .rbc-time-view .rbc-event {
              width: calc(100% - 6px) !important;
              max-width: calc(100% - 6px) !important;
              height: auto !important;
              min-height: 46px !important;
              max-height: none !important;
              margin: 3px !important;
              padding: 0 !important;
              border: 0 !important;
              border-radius: 11px !important;
              background: transparent !important;
              overflow: visible !important;
            }
            .rbc-month-view .rbc-event-content,
            .rbc-time-view .rbc-event-content {
              display: block !important;
              width: 100% !important;
              height: auto !important;
              min-width: 0 !important;
              min-height: 46px !important;
              padding: 0 !important;
              overflow: visible !important;
              white-space: normal !important;
            }
            .booking-calendar-event {
              display: flex !important;
              width: 100% !important;
              min-height: 46px !important;
              height: auto !important;
              align-items: center !important;
              justify-content: flex-start !important;
              gap: 7px !important;
              padding: 5px !important;
              overflow: hidden !important;
              border: 1px solid #f1e7e4 !important;
              border-radius: 10px !important;
              color: #1f2937 !important;
              text-align: left !important;
              white-space: normal !important;
              cursor: pointer !important;
              transition: border-color 150ms ease, box-shadow 150ms ease, transform 150ms ease !important;
            }
            .booking-calendar-event:hover,
            .booking-calendar-event:focus-visible {
              border-color: #b87570 !important;
              box-shadow: 0 3px 10px rgba(99, 59, 59, 0.12) !important;
              outline: none !important;
              transform: translateY(-1px);
            }
            .booking-event-paid {
              background: #f0fdf4 !important;
              border-color: #bbf7d0 !important;
            }
            .booking-event-pending {
              background: #fffaf3 !important;
            }
            .booking-event-canceled {
              background: #fff1f2 !important;
              border-color: #fecdd3 !important;
              opacity: 0.78;
            }
            .booking-event-photo {
              position: relative !important;
              display: block !important;
              width: 34px !important;
              min-width: 34px !important;
              height: 38px !important;
              overflow: hidden !important;
              border-radius: 7px !important;
              background: #f1e5e1 !important;
              flex: 0 0 34px !important;
            }
            .booking-event-placeholder {
              display: flex !important;
              width: 100% !important;
              height: 100% !important;
              align-items: center !important;
              justify-content: center !important;
              color: #8f5550 !important;
              font-size: 8px !important;
              font-weight: 700 !important;
            }
            .rbc-event-content .booking-event-image,
            .rbc-overlay .booking-event-image {
              position: absolute !important;
              inset: 0 !important;
              display: block !important;
              width: 100% !important;
              min-width: 0 !important;
              max-width: none !important;
              height: 100% !important;
              min-height: 0 !important;
              max-height: none !important;
              border: 0 !important;
              border-radius: 7px !important;
              object-fit: cover !important;
              box-shadow: none !important;
            }
            .booking-event-info {
              display: block !important;
              min-width: 0 !important;
              flex: 1 1 auto !important;
              line-height: 1.2 !important;
            }
            .booking-event-dress,
            .booking-event-customer {
              display: block !important;
              overflow: hidden !important;
              text-overflow: ellipsis !important;
              white-space: nowrap !important;
            }
            .booking-event-dress {
              color: #292524 !important;
              font-size: 10px !important;
              font-weight: 700 !important;
            }
            .booking-event-meta {
              display: flex !important;
              min-width: 0 !important;
              align-items: center !important;
              justify-content: space-between !important;
              gap: 3px !important;
              margin-top: 3px !important;
            }
            .booking-event-customer {
              min-width: 0 !important;
              color: #78716c !important;
              font-size: 9px !important;
            }
            .booking-event-status {
              flex: 0 0 auto !important;
              max-width: 65% !important;
              overflow: hidden !important;
              text-overflow: ellipsis !important;
              white-space: nowrap !important;
              font-size: 8px !important;
              font-weight: 700 !important;
            }
            .rbc-overlay .rbc-event {
              width: 100% !important;
              max-width: 100% !important;
              min-height: 52px !important;
              margin: 0 0 7px !important;
            }
            .rbc-overlay .booking-calendar-event {
              min-height: 52px !important;
              gap: 10px !important;
              padding: 7px !important;
            }
            .rbc-overlay .booking-event-photo {
              width: 42px !important;
              min-width: 42px !important;
              height: 46px !important;
              flex-basis: 42px !important;
            }
            .rbc-overlay .booking-event-dress {
              font-size: 13px !important;
            }
            .rbc-overlay .booking-event-customer {
              font-size: 11px !important;
            }
            .rbc-overlay .booking-event-status {
              font-size: 10px !important;
            }
            .rbc-overlay-event .rbc-event-content::after {
              content: none !important;
            }
            @media (max-width: 639px) {
              .rbc-calendar {
                min-width: 720px !important;
              }
              .rbc-toolbar {
                justify-content: center !important;
              }
              .rbc-toolbar-label {
                order: -1 !important;
                width: 100% !important;
                text-align: center !important;
              }
            }
          `}</style>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-gray-500">Details ke liye booking par click karein; ek date par zyada bookings ho to us date ke andar scroll karein.</p>
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-gray-600" aria-label="Booking status legend">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />Paid</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" />Payment due</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-400" />Canceled</span>
            </div>
          </div>
          {isLoading ? (
            <div
              className="flex h-[600px] flex-col items-center justify-center gap-3"
              role="status"
              aria-live="polite"
            >
              <span className="h-10 w-10 animate-spin rounded-full border-4 border-[#b87570]/30 border-t-[#b87570]" />
              <span className="text-sm text-gray-500">Loading bookings...</span>
            </div>
          ) : (
            <Calendar
              localizer={localizer}
              events={events}
              startAccessor="start"
              endAccessor="end"
              style={{ height: view === 'month' ? 780 : 600 }}
              onSelectEvent={handleSelectEvent}
              view={view}
              onView={(newView: View) => {
                if (newView === 'month' || newView === 'week' || newView === 'day') {
                  setView(newView);
                }
              }}
              date={date}
              onNavigate={(newDate: Date) => setDate(newDate)}
              showAllEvents
              defaultView="month"
              views={['month', 'week', 'day']}
              formats={{
                eventTimeRangeFormat: () => '', // Remove time display from events
              }}
              components={{
              event: (props: React.HTMLAttributes<HTMLDivElement> & { event: Event }) => {
                const event = props.event as unknown as CalendarEvent;
                if (!event || !event.resource) {
                  return <div {...props} />;
                }
                
                const isCanceled = event.resource.status === 'canceled';
                const isCompleted = event.resource.status === 'completed';
                const item = event.itemIndex !== undefined
                  ? event.resource.items?.[event.itemIndex]
                  : undefined;
                const paidAmount = item
                  ? (item.bookingAmount || 0) + (item.advance || 0) + (item.finalPayment || 0)
                  : 0;
                const itemPrice = item?.priceAfterBargain || 0;
                const isPaymentComplete = Boolean(
                  item &&
                  itemPrice > 0 &&
                  paidAmount >= itemPrice
                );
                const showGreenCheck = isCompleted || (!isCanceled && isPaymentComplete);
                const customerName = event.resource.customer?.name || 'Customer';
                const dressName = event.dressName || 'Dress';
                let useDateInfo = '';
                if (item?.useDressDate) {
                  const useDate = new Date(item.useDressDate);
                  useDateInfo = `Use Date: ${format(useDate, 'MMM d, yyyy')}`;
                  if (item.useDressTime) {
                    useDateInfo += ` (${item.useDressTime})`;
                  }
                }
                const paymentStatus = isCanceled
                  ? 'Canceled'
                  : isCompleted
                    ? 'Completed'
                    : isPaymentComplete
                      ? 'Paid'
                      : itemPrice > 0
                        ? `Due ₹${Math.max(0, itemPrice - paidAmount).toLocaleString('en-IN')}`
                        : 'Payment pending';
                const tooltip = [
                  `${customerName} - ${dressName}`,
                  useDateInfo || `Send: ${format(event.start, 'MMM d, yyyy')}`,
                  !useDateInfo && `Return: ${format(event.end, 'MMM d, yyyy')}`,
                  `Status: ${paymentStatus}`
                ].filter(Boolean).join('\n');
                
                return (
                  <div
                    title={tooltip}
                    role="button"
                    tabIndex={0}
                    aria-label={`${dressName}, booked by ${customerName}. ${paymentStatus}. Open booking details.`}
                    onClick={(e: React.MouseEvent) => {
                      e.stopPropagation();
                      handleSelectEvent(event);
                    }}
                    onKeyDown={(e: React.KeyboardEvent) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectEvent(event);
                      }
                    }}
                    className={`rbc-event-content booking-calendar-event ${isCanceled ? 'booking-event-canceled' : showGreenCheck ? 'booking-event-paid' : 'booking-event-pending'}`}
                  >
                    <span className="booking-event-photo">
                      <span className="booking-event-placeholder">Dress</span>
                      {event.dressImage && (
                        <Image
                          src={event.dressImage}
                          alt={dressName}
                          fill
                          sizes="42px"
                          className="booking-event-image"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      )}
                    </span>
                    <span className="booking-event-info">
                      <span className="booking-event-dress">{dressName}</span>
                      <span className="booking-event-meta">
                        <span className="booking-event-customer">{customerName}</span>
                        <span className={`booking-event-status ${isCanceled ? 'text-rose-700' : showGreenCheck ? 'text-emerald-700' : 'text-amber-700'}`}>
                          {showGreenCheck && !isCanceled ? '✓ ' : ''}{paymentStatus}
                        </span>
                      </span>
                    </span>
                  </div>
                );
              },
              eventWrapper: (props: React.HTMLAttributes<HTMLDivElement> & { children?: React.ReactNode }) => {
                return <div {...props} />;
              }
            }}
          />
          )}
        </div>
      </div>

      {/* Booking Details Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 p-3 sm:p-6">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">
                {isEditing ? 'Edit Booking' : 'Booking Details'}
              </h3>
              <button
                onClick={() => {
                  setSelected(null);
                  setIsEditing(false);
                  setShowDeleteConfirm(false);
                  setShowCancelConfirm(false);
                  setCancelReason('');
                }}
                aria-label="Close"
                className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {!isEditing && (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {selected.status !== 'canceled' && (
                    <>
                      <button
                        onClick={() => setIsEditing(true)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#b87570] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#a5655f]"
                      >
                        Edit
                      </button>
                      <button
                        onClick={handleCancelClick}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-700 transition-colors hover:bg-amber-100"
                      >
                        Cancel Booking
                      </button>
                      <button
                        onClick={handleDeleteClick}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </>
                  )}
                  {selected.status === 'canceled' && (
                    <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
                      Canceled
                    </span>
                  )}
                  {selected.status === 'completed' && (
                    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                      ✓ Payment Completed
                    </span>
                  )}
                </div>
              )}

            {isEditing ? (
              <BookingForm
                initial={selected}
                onSaved={handleEditSave}
              />
            ) : (
              <div className="space-y-6">
                {/* Customer Information Section */}
                <div className="rounded-2xl border border-gray-100 bg-gray-50 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-lg font-semibold text-gray-900 flex items-center">
                      <svg className="w-5 h-5 mr-2 text-[#b87570]" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                      </svg>
                      Customer Information
                    </h4>
                      {selected.customer.image && (
                      <div className="relative h-16 w-16 rounded-full overflow-hidden border-2 border-white shadow-md">
                          <Image
                            src={selected.customer.image}
                            alt="Customer"
                            fill
                          className="object-cover"
                          />
                        </div>
                      )}
                    </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Name:</span>
                        <span className="text-sm font-semibold text-gray-900">{selected.customer.name}</span>
                  </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Mobile:</span>
                        <span className="text-sm text-gray-900">{selected.customer.mobile || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Email:</span>
                        <span className="text-sm text-gray-900">{selected.customer.email || 'N/A'}</span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Location:</span>
                        <span className="text-sm text-gray-900">{selected.customer.location || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Reference:</span>
                        <span className="text-sm text-gray-900">{selected.referenceCustomer || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Created:</span>
                        <span className="text-sm text-gray-900">
                          {selected.createdAt ? new Date(selected.createdAt).toLocaleDateString() : 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Emergency Contact */}
                  {selected.customer.emergencyContact && (selected.customer.emergencyContact.name || selected.customer.emergencyContact.phone) && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <h5 className="text-sm font-medium text-gray-700 mb-2">Emergency Contact</h5>
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600">{selected.customer.emergencyContact.name || 'N/A'}</span>
                        <span className="text-sm text-gray-900">{selected.customer.emergencyContact.phone || 'N/A'}</span>
                      </div>
                    </div>
                  )}

                  {/* Body Measurements */}
                  {selected.customer.measurements && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <h5 className="text-sm font-medium text-gray-700 mb-2">Body Measurements</h5>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                        {selected.customer.measurements.bust && (
                          <div className="text-center">
                            <div className="font-medium text-gray-900">{selected.customer.measurements.bust}cm</div>
                            <div className="text-gray-600">Bust</div>
                    </div>
                        )}
                        {selected.customer.measurements.waist && (
                          <div className="text-center">
                            <div className="font-medium text-gray-900">{selected.customer.measurements.waist}cm</div>
                            <div className="text-gray-600">Waist</div>
                          </div>
                        )}
                        {selected.customer.measurements.hips && (
                          <div className="text-center">
                            <div className="font-medium text-gray-900">{selected.customer.measurements.hips}cm</div>
                            <div className="text-gray-600">Hips</div>
                          </div>
                        )}
                        {selected.customer.measurements.shoulder && (
                          <div className="text-center">
                            <div className="font-medium text-gray-900">{selected.customer.measurements.shoulder}cm</div>
                            <div className="text-gray-600">Shoulder</div>
                          </div>
                        )}
                        {selected.customer.measurements.length && (
                          <div className="text-center">
                            <div className="font-medium text-gray-900">{selected.customer.measurements.length}cm</div>
                            <div className="text-gray-600">Length</div>
                          </div>
                        )}
                      </div>
                      {selected.customer.measurements.size && (
                        <div className="mt-2 text-center">
                          <span className="text-sm font-medium text-[#633b3b]">Size: {selected.customer.measurements.size}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Financial Summary */}
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-6">
                  <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                    <svg className="w-5 h-5 mr-2 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z" />
                    </svg>
                    Financial Summary
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                    <div className="rounded-xl border border-emerald-100 bg-white p-4">
                      <div className="text-sm font-medium text-gray-600 mb-1">Total Earnings</div>
                      <div className="text-2xl font-bold text-green-600">
                        ₹{(selected.totalPaid || 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl border border-emerald-100 bg-white p-4">
                      <div className="text-sm font-medium text-gray-600 mb-1">Total Expenses</div>
                      <div className="text-2xl font-bold text-red-600">
                        ₹{(selected.items?.reduce((total, item) =>
                          total + (item.transportCost || 0) + (item.dryCleaningCost || 0) +
                          (item.repairCost || 0) + (item.additionalCosts?.reduce((sum, cost) => sum + (cost.amount || 0), 0) || 0), 0) || 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl border border-emerald-100 bg-white p-4">
                      <div className="text-sm font-medium text-gray-600 mb-1">Net Profit</div>
                      <div className={`text-2xl font-bold ${
                        ((selected.totalPaid || 0) - (selected.items?.reduce((total, item) =>
                          total + (item.transportCost || 0) + (item.dryCleaningCost || 0) +
                          (item.repairCost || 0) + (item.additionalCosts?.reduce((sum, cost) => sum + (cost.amount || 0), 0) || 0), 0) || 0)) >= 0
                        ? 'text-green-600' : 'text-red-600'
                      }`}>
                        ₹{(((selected.totalPaid || 0) - (selected.items?.reduce((total, item) =>
                          total + (item.transportCost || 0) + (item.dryCleaningCost || 0) +
                          (item.repairCost || 0) + (item.additionalCosts?.reduce((sum, cost) => sum + (cost.amount || 0), 0) || 0), 0) || 0))).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Total Price:</span>
                      <span className="font-semibold">₹{(selected.totalPrice || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Advance:</span>
                      <span className="font-semibold">₹{(selected.totalAdvance || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Pending:</span>
                      <span className="font-semibold">₹{(selected.totalPending || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Security:</span>
                      <span className="font-semibold">₹{(selected.totalSecurity || 0).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Booking Items */}
                <div className="rounded-2xl border border-gray-100 bg-white p-6">
                  <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                    <svg className="w-5 h-5 mr-2 text-[#633b3b]" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                    </svg>
                    Booking Items ({selected.items?.length || 0})
                  </h4>

                  <div className="space-y-4">
                    {selected.items && selected.items.length > 0 ? (
                      selected.items.map((item, index) => {
                        const dressName = typeof item.dressId === 'object' && item.dressId?.name
                          ? item.dressId.name
                          : 'N/A';
                        const dressIdObj = typeof item.dressId === 'object' ? item.dressId : null;

                        return (
                          <div key={index} className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                            <div className="flex items-start justify-between mb-4">
                              <div className="flex items-center space-x-3">
                                <div className="w-8 h-8 bg-[#b87570] rounded-full flex items-center justify-center text-white font-semibold text-sm">
                                  {index + 1}
                                </div>
                                <div>
                                  <h5 className="font-semibold text-gray-900">{dressName}</h5>
                                  {dressIdObj?.brand && (
                                    <p className="text-sm text-gray-600">{dressIdObj.brand}</p>
                                  )}
                                </div>
                              </div>

                              {item.dressImage && (
                                <div className="relative w-16 h-16 rounded-lg overflow-hidden border border-gray-300">
                                  <Image
                                    src={item.dressImage}
                                    alt="Dress"
                                    fill
                                    className="object-cover"
                                  />
                                </div>
                              )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {/* Pricing Information */}
                              <div className="space-y-2">
                                <h6 className="text-sm font-medium text-gray-700">Pricing</h6>
                                <div className="space-y-1 text-sm">
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">Original:</span>
                                    <span className="font-medium">₹{(item.originalPrice || 0).toLocaleString()}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">After Bargain:</span>
                                    <span className="font-medium text-green-600">₹{(item.priceAfterBargain || 0).toLocaleString()}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">Discount:</span>
                                    <span className="font-medium text-[#b87570]">₹{(item.discount || 0).toLocaleString()}</span>
                                  </div>
                                </div>
                              </div>

                              {/* Payment Status */}
                              <div className="space-y-2">
                                <h6 className="text-sm font-medium text-gray-700">Payment</h6>
                                <div className="space-y-1 text-sm">
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">Advance:</span>
                                    <span className="font-medium">₹{(item.advance || 0).toLocaleString()}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">Pending:</span>
                                    <span className={`font-medium ${(item.pending || 0) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                      ₹{(item.pending || 0).toLocaleString()}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">Security:</span>
                                    <span className="font-medium">₹{(item.securityAmount || 0).toLocaleString()}</span>
                                  </div>
                                </div>
                              </div>

                              {/* Timeline & Usage */}
                              <div className="space-y-2">
                                <h6 className="text-sm font-medium text-gray-700">Timeline</h6>
                                <div className="space-y-1 text-sm">
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">Booked:</span>
                                    <span className="font-medium">
                                      {item.bookingDate ? new Date(item.bookingDate).toLocaleDateString() : 'N/A'}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">Sent:</span>
                                    <span className="font-medium">
                                      {item.sendDate ? new Date(item.sendDate).toLocaleDateString() : 'N/A'}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">Received:</span>
                                    <span className="font-medium">
                                      {item.receiveDate ? new Date(item.receiveDate).toLocaleDateString() : 'N/A'}
                                    </span>
                                  </div>
                                </div>

                                {item.useDress && (
                                  <div className="mt-2 rounded-lg bg-[#f7ede8] p-2 text-xs">
                                    <div className="font-medium text-[#633b3b]">{item.useDress}</div>
                                    {item.useDressDate && (
                                      <div className="text-[#b87570]">
                                        {new Date(item.useDressDate).toLocaleDateString()}
                                        {item.useDressTime && ` • ${item.useDressTime}`}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Operational Costs */}
                            {(item.transportCost || item.dryCleaningCost || item.repairCost || item.additionalCosts?.length) && (
                              <div className="mt-4 pt-4 border-t border-gray-200">
                                <h6 className="text-sm font-medium text-gray-700 mb-2">Operational Costs</h6>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                  {item.transportCost && item.transportCost > 0 && (
                                    <div className="rounded-lg bg-sky-50 p-2">
                                      <div className="font-medium text-sky-800">Transport</div>
                                      <div className="text-sky-700">₹{item.transportCost.toLocaleString()}</div>
                                    </div>
                                  )}
                                  {item.dryCleaningCost && item.dryCleaningCost > 0 && (
                                    <div className="rounded-lg bg-amber-50 p-2">
                                      <div className="font-medium text-amber-800">Dry Cleaning</div>
                                      <div className="text-amber-700">₹{item.dryCleaningCost.toLocaleString()}</div>
                                    </div>
                                  )}
                                  {item.repairCost && item.repairCost > 0 && (
                                    <div className="rounded-lg bg-red-50 p-2">
                                      <div className="font-medium text-red-800">Repair</div>
                                      <div className="text-red-600">₹{item.repairCost.toLocaleString()}</div>
                                    </div>
                                  )}
                                </div>

                                {item.additionalCosts && item.additionalCosts.length > 0 && (
                                  <div className="mt-2">
                                    <div className="text-xs font-medium text-gray-700 mb-1">Additional Costs:</div>
                                    <div className="flex flex-wrap gap-1">
                                      {item.additionalCosts.map((cost, costIndex) => (
                                        <span key={costIndex} className="rounded-lg bg-gray-100 px-2 py-1 text-xs">
                                          {cost.reason}: ₹{cost.amount?.toLocaleString() || 0}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      // Legacy single-item support
                      <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <div className="text-sm font-medium text-gray-900 mb-2">
                              {(selected as unknown as { dressId?: { name?: string } }).dressId?.name || 'N/A'}
                            </div>
                            {selected.dressImage && (
                              <div className="relative h-32 w-full">
                                <Image
                                  src={selected.dressImage}
                                  alt="Dress"
                                  fill
                                  className="object-cover rounded-lg"
                                />
                    </div>
                  )}
                          </div>
                          <div className="space-y-2 text-sm text-gray-700">
                            <div>Price: ₹{selected.priceAfterBargain || 0}</div>
                            <div>Advance: ₹{selected.advance || 0}</div>
                            <div>Pending: ₹{selected.pending || 0}</div>
                            <div>Security: ₹{selected.securityAmount || 0}</div>
                            <div>Send Date: {selected.sendDate?.split('T')[0] || 'N/A'}</div>
                            <div>Receive Date: {selected.receiveDate?.split('T')[0] || 'N/A'}</div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Booking Details */}
                <div className="rounded-2xl border border-gray-100 bg-white p-6">
                  <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                    <svg className="w-5 h-5 mr-2 text-[#b87570]" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                    </svg>
                    Booking Details
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Booking ID:</span>
                        <span className="text-sm font-mono text-gray-900">{selected.bookingId || selected._id}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Payment Method:</span>
                        <span className="text-sm text-gray-900">{selected.paymentMethod || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Rental Duration:</span>
                        <span className="text-sm text-gray-900">{selected.rentalDuration ? `${selected.rentalDuration} days` : 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Return Deadline:</span>
                        <span className="text-sm text-gray-900">
                          {selected.returnDeadline ? new Date(selected.returnDeadline).toLocaleDateString() : 'N/A'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Created:</span>
                        <span className="text-sm text-gray-900">
                          {selected.createdAt ? new Date(selected.createdAt).toLocaleDateString() : 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Updated:</span>
                        <span className="text-sm text-gray-900">
                          {selected.updatedAt ? new Date(selected.updatedAt).toLocaleDateString() : 'N/A'}
                        </span>
                      </div>
                      {selected.deliveryAddress && (
                        <div className="col-span-1 md:col-span-2">
                          <span className="text-sm font-medium text-gray-600">Delivery Address:</span>
                          <p className="text-sm text-gray-900 mt-1 p-2 bg-gray-50 rounded">{selected.deliveryAddress}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {selected.specialInstructions && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <span className="text-sm font-medium text-gray-600">Special Instructions:</span>
                      <p className="text-sm text-gray-900 mt-1 p-2 bg-gray-50 rounded">{selected.specialInstructions}</p>
                    </div>
                  )}
                </div>

                {/* Notes Section */}
                {(selected.adminNotes || selected.customerNotes) && (
                  <div className="rounded-2xl border border-gray-100 bg-white p-6">
                    <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                      <svg className="w-5 h-5 mr-2 text-gray-500" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                      </svg>
                      Notes
                    </h4>

                    <div className="space-y-4">
                      {selected.adminNotes && (
                        <div>
                          <h5 className="text-sm font-medium text-gray-700 mb-2">Admin Notes</h5>
                          <div className="rounded-xl border border-[#b87570]/20 bg-[#f7ede8] p-3">
                            <p className="text-sm text-[#633b3b]">{selected.adminNotes}</p>
                          </div>
                        </div>
                      )}

                      {selected.customerNotes && (
                        <div>
                          <h5 className="text-sm font-medium text-gray-700 mb-2">Customer Notes</h5>
                          <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                            <p className="text-sm text-emerald-800">{selected.customerNotes}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Status */}
                {selected.status === 'canceled' && (
                  <div className="mt-6 rounded-xl bg-red-50 p-4">
                    <div className="text-sm text-gray-700">
                      <div className="font-medium text-red-600 mb-2">Status: Canceled</div>
                      {selected.canceledAt && (
                        <div>Canceled At: {new Date(selected.canceledAt).toLocaleString()}</div>
                      )}
                      {selected.cancelReason && (
                        <div>Cancel Reason: {selected.cancelReason}</div>
                      )}
                    </div>
                  </div>
                  )}
              </div>
            )}
            </div>
            <div className="flex justify-end gap-3 border-t border-gray-100 bg-white px-6 py-4">
              <button
                onClick={() => {
                  setSelected(null);
                  setIsEditing(false);
                  setShowDeleteConfirm(false);
                  setShowCancelConfirm(false);
                  setCancelReason('');
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {showCancelConfirm && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 p-3 sm:p-6">
          <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">Cancel Booking</h3>
              <button
                onClick={handleCancelModalCancel}
                aria-label="Close"
                className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <p className="text-sm text-gray-600">
                Are you sure you want to cancel the booking for <strong className="font-semibold text-gray-900">{selected.customer.name}</strong>?
              </p>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Reason for Cancellation (Optional)
                </label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Enter cancellation reason..."
                  className="block w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#b87570] focus:outline-none focus:ring-2 focus:ring-[#b87570]/30"
                  rows={3}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 bg-white px-6 py-4">
              <button
                onClick={handleCancelModalCancel}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleCancelConfirm}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-amber-600"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 p-3 sm:p-6">
          <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">Confirm Delete</h3>
              <button
                onClick={handleDeleteCancel}
                aria-label="Close"
                className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              <p className="text-sm text-gray-600">
                Are you sure you want to delete the booking for <strong className="font-semibold text-gray-900">{selected.customer.name}</strong>? This action cannot be undone.
              </p>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 bg-white px-6 py-4">
              <button
                onClick={handleDeleteCancel}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BookingsCalendar;
