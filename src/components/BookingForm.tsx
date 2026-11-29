"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import toast from 'react-hot-toast';
import {
  BanknotesIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  ShoppingBagIcon,
  TrashIcon,
  UserIcon,
} from '@heroicons/react/24/outline';
import ImageUpload from './ImageUpload';
import { apiService } from '@/services/api';
import { Booking, BookingItem, Customer, Product } from '@/types';

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

function getErrorMessage(err: unknown, fallback: string): string {
  const axiosError = err as { response?: { data?: { error?: string; message?: string } } };
  const serverMessage = axiosError?.response?.data?.error || axiosError?.response?.data?.message;
  if (serverMessage) return serverMessage;
  if (err instanceof Error) return err.message;
  return fallback;
}

const num = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
const inr = (value: number) => `₹${Math.round(value).toLocaleString('en-IN')}`;
const toDateInput = (value?: string) => (value ? String(value).split('T')[0] : '');
const today = () => new Date().toISOString().split('T')[0];

type DressInfo = { name: string; price?: number; image?: string; brand?: string };

type ItemForm = {
  key: string;
  dressId: string;
  dress?: DressInfo;

  originalPrice: number; // dress ka listed price
  priceAfterBargain: number; // discount ke baad final price

  // Payments received (all count towards "received")
  bookingAmount: number;
  advance: number;
  finalPayment: number;
  securityAmount: number; // refundable deposit, never part of received

  bookingDate: string;
  useDress: string;
  useDressDate: string;
  useDressTime: '' | 'morning' | 'day' | 'evening';

  sendDate: string;
  receiveDate: string;
  deliveryMethod: 'parcel' | 'bus' | 'courier' | 'hand_delivery' | 'other';
  transportCost: number;
  transportPaidBy: 'business' | 'customer';
  dryCleaningCost: number;
  repairCost: number;
  additionalCosts: Array<{ reason: string; amount: number }>;
  conditionOnReturn: 'excellent' | 'very_good' | 'good' | 'fair' | 'damaged' | 'lost';
  damageDescription: string;
  isRepairable: boolean;
  dressImage: string;
  status: 'booked' | 'paid' | 'sent' | 'delivered' | 'in_use' | 'returned' | 'processing' | 'completed' | 'damaged' | 'lost';
};

type CustomerForm = {
  name: string;
  mobile: string;
  location: string;
  email: string;
  image: string;
  size: string;
  bust?: number;
  waist?: number;
  hips?: number;
  shoulder?: number;
  length?: number;
  emergencyName: string;
  emergencyPhone: string;
};

type BookingStatus = 'active' | 'completed' | 'canceled';

const paidOf = (item: ItemForm) => item.bookingAmount + item.advance + item.finalPayment;
const pendingOf = (item: ItemForm) => Math.max(0, item.priceAfterBargain - paidOf(item));
const extraOf = (item: ItemForm) => Math.max(0, paidOf(item) - item.priceAfterBargain);
const costOf = (item: ItemForm) =>
  item.transportCost + item.dryCleaningCost + item.repairCost + item.additionalCosts.reduce((s, c) => s + num(c.amount), 0);

let keySeed = 0;
const newKey = () => `item-${Date.now()}-${keySeed++}`;

const emptyItem = (): ItemForm => ({
  key: newKey(),
  dressId: '',
  originalPrice: 0,
  priceAfterBargain: 0,
  bookingAmount: 0,
  advance: 0,
  finalPayment: 0,
  securityAmount: 0,
  bookingDate: today(),
  useDress: '',
  useDressDate: '',
  useDressTime: '',
  sendDate: '',
  receiveDate: '',
  deliveryMethod: 'parcel',
  transportCost: 0,
  transportPaidBy: 'business',
  dryCleaningCost: 0,
  repairCost: 0,
  additionalCosts: [],
  conditionOnReturn: 'good',
  damageDescription: '',
  isRepairable: true,
  dressImage: '',
  status: 'booked',
});

const itemFromBooking = (item: BookingItem): ItemForm => {
  const populated = typeof item.dressId === 'object' && item.dressId ? (item.dressId as Product) : undefined;
  const price = num(item.priceAfterBargain);
  return {
    key: newKey(),
    dressId: typeof item.dressId === 'string' ? item.dressId : populated?._id ?? '',
    dress: populated
      ? { name: populated.name, price: populated.price, image: populated.images?.[0], brand: populated.brand }
      : undefined,
    // Old bookings did not save the listed price, so show "no discount" rather than guess one.
    originalPrice: num(item.originalPrice) || price,
    priceAfterBargain: price,
    bookingAmount: num(item.bookingAmount),
    advance: num(item.advance),
    finalPayment: num(item.finalPayment),
    securityAmount: num(item.securityAmount),
    bookingDate: toDateInput(item.bookingDate) || today(),
    useDress: item.useDress ?? '',
    useDressDate: toDateInput(item.useDressDate),
    useDressTime: (item.useDressTime as ItemForm['useDressTime']) ?? '',
    sendDate: toDateInput(item.sendDate),
    receiveDate: toDateInput(item.receiveDate),
    deliveryMethod: item.deliveryMethod ?? 'parcel',
    transportCost: num(item.transportCost),
    transportPaidBy: item.transportPaidBy ?? 'business',
    dryCleaningCost: num(item.dryCleaningCost),
    repairCost: num(item.repairCost),
    additionalCosts: (item.additionalCosts ?? []).map((c) => ({ reason: c.reason ?? '', amount: num(c.amount) })),
    conditionOnReturn: item.conditionOnReturn ?? 'good',
    damageDescription: item.damageDescription ?? '',
    isRepairable: item.isRepairable ?? true,
    dressImage: item.dressImage ?? '',
    status: item.status ?? 'booked',
  };
};

/* ------------------------------------------------------------------ */
/* Small UI pieces                                                      */
/* ------------------------------------------------------------------ */

const inputClass =
  'block w-full rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-base text-gray-900 placeholder:text-gray-400 focus:border-[#b87570] focus:outline-none focus:ring-2 focus:ring-[#b87570]/30 sm:text-sm';

const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode; className?: string }> = ({
  label,
  hint,
  children,
  className = '',
}) => (
  <label className={`block ${className}`}>
    <span className="mb-1.5 block text-sm font-medium text-gray-800">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
  </label>
);

const MoneyInput: React.FC<{ value: number; onChange: (v: number) => void; placeholder?: string }> = ({
  value,
  onChange,
  placeholder = '0',
}) => (
  <div className="relative">
    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">₹</span>
    <input
      type="number"
      inputMode="numeric"
      min={0}
      value={value || ''}
      onChange={(e) => onChange(Math.max(0, num(e.target.value)))}
      placeholder={placeholder}
      className={`${inputClass} pl-8`}
    />
  </div>
);

const Card: React.FC<{ icon: React.ReactNode; title: string; subtitle?: string; children: React.ReactNode; action?: React.ReactNode }> = ({
  icon,
  title,
  subtitle,
  children,
  action,
}) => (
  <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
    <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-4 sm:px-6">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f7ede8] text-[#b87570]">{icon}</span>
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-semibold text-gray-900">{title}</h2>
        {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
      </div>
      {action}
    </div>
    <div className="p-4 sm:p-6">{children}</div>
  </section>
);

const More: React.FC<{ title: string; children: React.ReactNode; defaultOpen?: boolean }> = ({ title, children, defaultOpen }) => (
  <details open={defaultOpen} className="group rounded-xl border border-gray-100 bg-gray-50">
    <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium text-gray-700">
      {title}
      <ChevronDownIcon className="h-4 w-4 transition-transform group-open:rotate-180" />
    </summary>
    <div className="border-t border-gray-100 p-4">{children}</div>
  </details>
);

/* Dress picker: search by name, tap to choose */
const DressPicker: React.FC<{ value?: DressInfo; onSelect: (product: Product) => void }> = ({ value, onSelect }) => {
  const [open, setOpen] = useState(!value);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await apiService.getProducts(1, 20, query ? { search: query } : {});
        const list = (response?.data as unknown as { products?: Product[] } | undefined)?.products
          ?? (Array.isArray(response?.data) ? (response.data as unknown as Product[]) : []);
        if (!cancelled) setResults(list);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query]);

  return (
    <div>
      {value && !open && (
        <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-3">
          {value.image ? (
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-gray-100">
              <Image src={value.image} alt={value.name} fill sizes="56px" className="object-cover" />
            </div>
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-xs text-gray-400">No photo</div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium text-gray-900">{value.name}</div>
            <div className="text-sm text-gray-500">
              {value.brand ? `${value.brand} · ` : ''}
              {value.price ? `Listed ${inr(value.price)}` : ''}
            </div>
          </div>
          <button type="button" onClick={() => setOpen(true)} className="rounded-lg px-3 py-2 text-sm font-medium text-[#b87570] hover:bg-[#f7ede8]">
            Badlein
          </button>
        </div>
      )}

      {open && (
        <div className="rounded-xl border border-gray-200 bg-white">
          <div className="relative border-b border-gray-100 p-2">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              autoFocus={!value}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Dress ka naam likhkar search karein"
              className={`${inputClass} pl-10`}
            />
          </div>
          <div className="max-h-72 overflow-y-auto">
            {loading ? (
              <div
                className="flex items-center justify-center gap-2 p-4 text-sm text-gray-500"
                role="status"
                aria-live="polite"
              >
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-[#b87570]/30 border-t-[#b87570]"
                />
                Dhoondh rahe hain…
              </div>
            ) : results.length === 0 ? (
              <div className="p-4 text-center text-sm text-gray-500">Koi dress nahi mili</div>
            ) : (
              results.map((product) => (
                <button
                  key={product._id}
                  type="button"
                  onClick={() => {
                    onSelect(product);
                    setOpen(false);
                    setQuery('');
                  }}
                  className="flex w-full items-center gap-3 border-b border-gray-50 px-3 py-2.5 text-left hover:bg-[#f7ede8]/60"
                >
                  {product.images?.[0] ? (
                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-gray-100">
                      <Image src={product.images[0]} alt={product.name} fill sizes="48px" className="object-cover" />
                    </div>
                  ) : (
                    <div className="h-12 w-12 shrink-0 rounded-lg bg-gray-100" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-gray-900">{product.name}</div>
                    <div className="text-xs text-gray-500">{product.price ? inr(product.price) : '—'}</div>
                  </div>
                </button>
              ))
            )}
          </div>
          {value && (
            <button type="button" onClick={() => setOpen(false)} className="w-full border-t border-gray-100 py-2.5 text-sm text-gray-500 hover:bg-gray-50">
              Band karein
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Main form                                                            */
/* ------------------------------------------------------------------ */

interface Props {
  onSaved?: (booking: Booking) => void;
  initial?: Partial<Booking>;
}

const PAYMENT_METHODS: Array<{ value: NonNullable<Booking['paymentMethod']>; label: string }> = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI / PhonePe / GPay' },
  { value: 'online', label: 'Online' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'card', label: 'Card' },
];

const BookingForm: React.FC<Props> = ({ onSaved, initial = {} as Partial<Booking> }) => {
  const isEdit = Boolean(initial._id);

  const [customer, setCustomer] = useState<CustomerForm>(() => ({
    name: initial.customer?.name ?? '',
    mobile: initial.customer?.mobile ?? '',
    location: initial.customer?.location ?? '',
    email: initial.customer?.email ?? '',
    image: initial.customer?.image ?? '',
    size: initial.customer?.measurements?.size ?? '',
    bust: initial.customer?.measurements?.bust,
    waist: initial.customer?.measurements?.waist,
    hips: initial.customer?.measurements?.hips,
    shoulder: initial.customer?.measurements?.shoulder,
    length: initial.customer?.measurements?.length,
    emergencyName: initial.customer?.emergencyContact?.name ?? '',
    emergencyPhone: initial.customer?.emergencyContact?.phone ?? '',
  }));
  const [items, setItems] = useState<ItemForm[]>(() =>
    initial.items && initial.items.length > 0 ? initial.items.map(itemFromBooking) : [emptyItem()],
  );
  const [paymentMethod, setPaymentMethod] = useState<NonNullable<Booking['paymentMethod']>>(initial.paymentMethod ?? 'cash');
  const [referenceCustomer, setReferenceCustomer] = useState(initial.referenceCustomer ?? '');
  const [adminNotes, setAdminNotes] = useState(initial.adminNotes ?? '');
  const [customerNotes, setCustomerNotes] = useState(initial.customerNotes ?? '');
  const [deliveryAddress, setDeliveryAddress] = useState(initial.deliveryAddress ?? '');
  const [rentalDuration, setRentalDuration] = useState<number>(initial.rentalDuration ?? 1);
  const [returnDeadline, setReturnDeadline] = useState(toDateInput(initial.returnDeadline));
  const [specialInstructions, setSpecialInstructions] = useState(initial.specialInstructions ?? '');
  const [status, setStatus] = useState<BookingStatus>(initial.status ?? 'active');
  const [saving, setSaving] = useState(false);
  const [visitorProfileLoading, setVisitorProfileLoading] = useState(false);

  const [suggestions, setSuggestions] = useState<Customer[]>([]);
  const suggestionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mobileRef = useRef(customer.mobile);

  // Dress details for edit mode when the booking came without populated dresses.
  useEffect(() => {
    items.forEach((item) => {
      if (item.dressId && !item.dress) {
        apiService
          .getProduct(item.dressId)
          .then((product) => {
            setItems((prev) =>
              prev.map((it) =>
                it.key === item.key
                  ? { ...it, dress: { name: product.name, price: product.price, image: product.images?.[0], brand: product.brand } }
                  : it,
              ),
            );
          })
          .catch(() => {
            /* dress may have been deleted; keep the id */
          });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateItem = useCallback((key: string, patch: Partial<ItemForm>) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  }, []);

  const selectDress = (key: string, product: Product) => {
    const listed = num(product.price);
    setItems((prev) =>
      prev.map((it) =>
        it.key === key
          ? {
              ...it,
              dressId: product._id,
              dress: { name: product.name, price: product.price, image: product.images?.[0], brand: product.brand },
              dressImage: product.images?.[0] ?? it.dressImage,
              // New dress: start from the listed price; keep an already-typed final price untouched.
              originalPrice: listed || it.originalPrice,
              priceAfterBargain: it.priceAfterBargain > 0 && it.dressId ? it.priceAfterBargain : listed || it.priceAfterBargain,
            }
          : it,
      ),
    );
  };

  const handleMobileChange = (value: string) => {
    mobileRef.current = value;
    setCustomer((prev) => ({ ...prev, mobile: value }));
    const digits = value.replace(/\D/g, '').slice(-10);
    const hasValidMobile = /^[6-9]\d{9}$/.test(digits);
    setVisitorProfileLoading(hasValidMobile);
    if (suggestionTimer.current) clearTimeout(suggestionTimer.current);
    if (value.length < 3) {
      setSuggestions([]);
      return;
    }
    suggestionTimer.current = setTimeout(() => {
      apiService
        .searchCustomers(value)
        .then((response) => {
          if (mobileRef.current === value) setSuggestions(response.customers || []);
        })
        .catch(() => {
          if (mobileRef.current === value) setSuggestions([]);
        });

      if (!hasValidMobile) return;
      apiService
        .findVisitorProfileByMobile(digits)
        .then((profile) => {
          if (profile && mobileRef.current === value) {
            setCustomer((prev) => ({
              ...prev,
              name: profile.name,
              location: profile.city,
            }));
          }
        })
        .catch((error: unknown) => {
          if (mobileRef.current === value) {
            toast.error(getErrorMessage(error, 'Visitor details lookup failed'));
          }
        })
        .finally(() => {
          if (mobileRef.current === value) setVisitorProfileLoading(false);
        });
    }, 300);
  };

  const pickCustomer = (c: Customer) => {
    if (suggestionTimer.current) clearTimeout(suggestionTimer.current);
    mobileRef.current = c.mobile ?? '';
    setVisitorProfileLoading(false);
    setCustomer((prev) => ({
      ...prev,
      name: c.name,
      mobile: c.mobile ?? '',
      location: c.location ?? '',
      email: c.email ?? '',
      size: c.measurements?.size ?? prev.size,
      bust: c.measurements?.bust,
      waist: c.measurements?.waist,
      hips: c.measurements?.hips,
      shoulder: c.measurements?.shoulder,
      length: c.measurements?.length,
      emergencyName: c.emergencyContact?.name ?? '',
      emergencyPhone: c.emergencyContact?.phone ?? '',
    }));
    setSuggestions([]);
  };

  const totals = useMemo(() => {
    const price = items.reduce((s, it) => s + it.priceAfterBargain, 0);
    const paid = items.reduce((s, it) => s + paidOf(it), 0);
    const pending = items.reduce((s, it) => s + pendingOf(it), 0);
    const extra = items.reduce((s, it) => s + extraOf(it), 0);
    const security = items.reduce((s, it) => s + it.securityAmount, 0);
    const expenses = items.reduce((s, it) => s + costOf(it), 0);
    return { price, paid, pending, extra, security, expenses };
  }, [items]);

  /** "Baaki payment mil gaya": puts the remaining amount of each dress into Balance payment. */
  const receiveAllRemaining = () => {
    setItems((prev) => prev.map((it) => ({ ...it, finalPayment: it.finalPayment + pendingOf(it) })));
    toast.success('Baaki payment add ho gayi. Ab "Save" dabayein.');
  };

  const save = async (overrides?: { status?: BookingStatus }) => {
    if (!customer.name.trim()) {
      toast.error('Customer ka naam likhein');
      return;
    }
    if (items.some((it) => !it.dressId)) {
      toast.error('Har booking me ek dress chunein');
      return;
    }
    if (items.some((it) => it.priceAfterBargain <= 0)) {
      toast.error('Har dress ka final price (discount ke baad) likhein');
      return;
    }

    const finalStatus = overrides?.status ?? status;
    const payload = {
      items: items.map((it) => {
        const totalPaid = paidOf(it);
        const totalCost = costOf(it);
        return {
          dressId: it.dressId,
          originalPrice: it.originalPrice || it.priceAfterBargain,
          priceAfterBargain: it.priceAfterBargain,
          discount: Math.max(0, (it.originalPrice || it.priceAfterBargain) - it.priceAfterBargain),
          bookingAmount: it.bookingAmount,
          advance: it.advance,
          finalPayment: it.finalPayment,
          totalPaid,
          pending: pendingOf(it),
          securityAmount: it.securityAmount,
          additionalCosts: it.additionalCosts.filter((c) => c.reason.trim() || c.amount),
          bookingDate: it.bookingDate || undefined,
          sendDate: it.sendDate || undefined,
          deliveryMethod: it.deliveryMethod,
          transportCost: it.transportCost,
          transportPaidBy: it.transportPaidBy,
          receiveDate: it.receiveDate || undefined,
          dressImage: it.dressImage || undefined,
          useDress: it.useDress || undefined,
          useDressDate: it.useDressDate || undefined,
          useDressTime: it.useDressTime || undefined,
          dryCleaningCost: it.dryCleaningCost,
          conditionOnReturn: it.conditionOnReturn,
          damageDescription: it.damageDescription,
          repairCost: it.repairCost,
          isRepairable: it.isRepairable,
          totalCost,
          profit: totalPaid - totalCost,
          status: it.status,
        };
      }),
      customer: {
        name: customer.name.trim(),
        mobile: customer.mobile.trim() || undefined,
        location: customer.location.trim() || undefined,
        email: customer.email.trim() || undefined,
        image: customer.image || undefined,
        emergencyContact: { name: customer.emergencyName, phone: customer.emergencyPhone },
        measurements: {
          bust: customer.bust,
          waist: customer.waist,
          hips: customer.hips,
          shoulder: customer.shoulder,
          length: customer.length,
          size: customer.size,
        },
      },
      deliveryAddress: deliveryAddress || undefined,
      rentalDuration: rentalDuration || undefined,
      returnDeadline: returnDeadline || undefined,
      paymentMethod,
      specialInstructions: specialInstructions || undefined,
      referenceCustomer: referenceCustomer || undefined,
      adminNotes: adminNotes || undefined,
      customerNotes: customerNotes || undefined,
      status: finalStatus,
    };

    setSaving(true);
    try {
      const booking = isEdit
        ? await apiService.updateBooking(initial._id!, payload as unknown as Partial<Booking>)
        : await apiService.createBooking(payload as unknown as Partial<Booking>);
      toast.success(isEdit ? 'Booking update ho gayi' : 'Booking ban gayi');
      localStorage.setItem('dashboardRefreshNeeded', Date.now().toString());
      if (onSaved) onSaved(booking);
    } catch (err) {
      console.error(err);
      toast.error(getErrorMessage(err, 'Booking save nahi ho paayi'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-4">
      {/* 1. Customer */}
      <Card icon={<UserIcon className="h-5 w-5" />} title="1. Customer" subtitle="Naam zaroori hai, baaki optional">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Mobile number"
            hint={visitorProfileLoading
              ? 'Visitor details dhoondh rahe hain…'
              : 'Visitor details mein number hua to naam aur gaon khud bhar jayega'}
          >
            <div className="relative">
              <input
                type="tel"
                inputMode="numeric"
                value={customer.mobile}
                onChange={(e) => handleMobileChange(e.target.value)}
                placeholder="98765 43210"
                className={`${inputClass} ${visitorProfileLoading ? 'pr-10' : ''}`}
              />
              {visitorProfileLoading && (
                <span
                  role="status"
                  aria-label="Visitor details search in progress"
                  className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin rounded-full border-2 border-gray-200 border-t-[#b87570]"
                />
              )}
              {suggestions.length > 0 && (
                <div className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-lg">
                  {suggestions.map((c) => (
                    <button
                      key={c._id}
                      type="button"
                      onClick={() => pickCustomer(c)}
                      className="block w-full border-b border-gray-50 px-3 py-2.5 text-left text-sm hover:bg-[#f7ede8]/60"
                    >
                      <span className="font-medium text-gray-900">{c.name}</span>
                      <span className="ml-2 text-gray-500">{c.mobile}</span>
                      {c.location && <span className="ml-2 text-xs text-gray-400">{c.location}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Field>
          <Field label="Naam *">
            <input
              type="text"
              value={customer.name}
              onChange={(e) => setCustomer((p) => ({ ...p, name: e.target.value }))}
              placeholder="Customer ka naam"
              className={inputClass}
            />
          </Field>
          <Field label="Gaon / Shehar" className="sm:col-span-2">
            <input
              type="text"
              value={customer.location}
              onChange={(e) => setCustomer((p) => ({ ...p, location: e.target.value }))}
              placeholder="Jaise: Bhatkhedi"
              className={inputClass}
            />
          </Field>
        </div>

        <div className="mt-4">
          <More title="Aur customer details (size, measurement, photo) — optional">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Dress size">
                <input type="text" value={customer.size} onChange={(e) => setCustomer((p) => ({ ...p, size: e.target.value }))} placeholder="S, M, L, XL" className={inputClass} />
              </Field>
              <Field label="Email">
                <input type="email" value={customer.email} onChange={(e) => setCustomer((p) => ({ ...p, email: e.target.value }))} className={inputClass} />
              </Field>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {(['bust', 'waist', 'hips', 'shoulder', 'length'] as const).map((field) => (
                <Field key={field} label={`${field[0].toUpperCase()}${field.slice(1)} (cm)`}>
                  <input
                    type="number"
                    min={0}
                    value={customer[field] ?? ''}
                    onChange={(e) => setCustomer((p) => ({ ...p, [field]: e.target.value === '' ? undefined : num(e.target.value) }))}
                    className={inputClass}
                  />
                </Field>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Emergency contact naam">
                <input type="text" value={customer.emergencyName} onChange={(e) => setCustomer((p) => ({ ...p, emergencyName: e.target.value }))} className={inputClass} />
              </Field>
              <Field label="Emergency contact number">
                <input type="tel" value={customer.emergencyPhone} onChange={(e) => setCustomer((p) => ({ ...p, emergencyPhone: e.target.value }))} className={inputClass} />
              </Field>
            </div>
            <div className="mt-4">
              <span className="mb-1.5 block text-sm font-medium text-gray-800">Customer ki photo</span>
              <ImageUpload value={customer.image} onChange={(value) => setCustomer((p) => ({ ...p, image: value }))} placeholder="Photo upload karein" />
            </div>
          </More>
        </div>
      </Card>

      {/* 2. Dresses */}
      <Card
        icon={<ShoppingBagIcon className="h-5 w-5" />}
        title={`2. Dress (${items.length})`}
        subtitle="Dress chunein, price aur payment likhein"
        action={
          <button
            type="button"
            onClick={() => setItems((prev) => [...prev, emptyItem()])}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#b87570] px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-[#a5655f]"
          >
            <PlusIcon className="h-4 w-4" /> Dress jodein
          </button>
        }
      >
        <div className="space-y-6">
          {items.map((item, index) => {
            const paid = paidOf(item);
            const pending = pendingOf(item);
            const extra = extraOf(item);
            const discount = Math.max(0, item.originalPrice - item.priceAfterBargain);
            return (
              <div key={item.key} className="rounded-2xl border border-gray-200 bg-gray-50/60 p-4 sm:p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900">Dress {index + 1}</h3>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((it) => it.key !== item.key))}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50"
                    >
                      <TrashIcon className="h-4 w-4" /> Hatayein
                    </button>
                  )}
                </div>

                <DressPicker value={item.dress} onSelect={(product) => selectDress(item.key, product)} />

                {/* Price */}
                <div className="mt-5 rounded-xl border border-gray-100 bg-white p-4">
                  <h4 className="mb-3 text-sm font-semibold text-gray-900">Price</h4>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Field label="Dress ka price" hint="Jo dress ka rate hai">
                      <MoneyInput
                        value={item.originalPrice}
                        onChange={(v) => updateItem(item.key, { originalPrice: v, priceAfterBargain: Math.max(0, v - discount) })}
                      />
                    </Field>
                    <Field label="Discount" hint="Kitna kam kiya">
                      <MoneyInput
                        value={discount}
                        onChange={(v) => updateItem(item.key, { priceAfterBargain: Math.max(0, item.originalPrice - v) })}
                      />
                    </Field>
                    <Field label="Final price *" hint="Discount ke baad customer ko dena hai">
                      <MoneyInput value={item.priceAfterBargain} onChange={(v) => updateItem(item.key, { priceAfterBargain: v })} />
                    </Field>
                  </div>
                </div>

                {/* Payments */}
                <div className="mt-4 rounded-xl border border-emerald-100 bg-white p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                      <BanknotesIcon className="h-4 w-4 text-emerald-600" /> Payment (jo paisa mila)
                    </h4>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        item.priceAfterBargain <= 0
                          ? 'bg-gray-100 text-gray-500'
                          : pending > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {item.priceAfterBargain <= 0
                        ? 'Price likhein'
                        : pending > 0
                          ? `Baaki ${inr(pending)}`
                          : extra > 0
                            ? `Pura mil gaya (+${inr(extra)} zyada)`
                            : 'Pura payment mil gaya ✓'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Field label="Booking amount" hint="Booking karte waqt mila">
                      <MoneyInput value={item.bookingAmount} onChange={(v) => updateItem(item.key, { bookingAmount: v })} />
                    </Field>
                    <Field label="Advance" hint="Dress dene se pehle mila">
                      <MoneyInput value={item.advance} onChange={(v) => updateItem(item.key, { advance: v })} />
                    </Field>
                    <Field label="Baaki payment (Balance)" hint="Baad me jo paisa mila — yahin likhein">
                      <MoneyInput value={item.finalPayment} onChange={(v) => updateItem(item.key, { finalPayment: v })} />
                    </Field>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2.5 text-sm">
                    <span className="text-gray-600">
                      Final price <b className="text-gray-900">{inr(item.priceAfterBargain)}</b> · Mila <b className="text-emerald-700">{inr(paid)}</b> · Baaki{' '}
                      <b className={pending > 0 ? 'text-amber-700' : 'text-emerald-700'}>{inr(pending)}</b>
                    </span>
                    {pending > 0 && (
                      <button
                        type="button"
                        onClick={() => updateItem(item.key, { finalPayment: item.finalPayment + pending })}
                        className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                      >
                        Baaki {inr(pending)} mil gaya
                      </button>
                    )}
                  </div>

                  <div className="mt-4 border-t border-gray-100 pt-4">
                    <Field label="Security deposit (wapas karni hai)" hint="Ye alag hai — ye 'mila hua paisa' ya 'baaki' me nahi judta">
                      <MoneyInput value={item.securityAmount} onChange={(v) => updateItem(item.key, { securityAmount: v })} />
                    </Field>
                  </div>
                </div>

                {/* Dates */}
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Booking ki tareekh">
                    <input type="date" value={item.bookingDate} onChange={(e) => updateItem(item.key, { bookingDate: e.target.value })} className={inputClass} />
                  </Field>
                  <Field label="Function / Event" hint="Shaadi, sagai, party…">
                    <input type="text" value={item.useDress} onChange={(e) => updateItem(item.key, { useDress: e.target.value })} placeholder="Wedding" className={inputClass} />
                  </Field>
                  <Field label="Function ki tareekh">
                    <input type="date" value={item.useDressDate} onChange={(e) => updateItem(item.key, { useDressDate: e.target.value })} className={inputClass} />
                  </Field>
                  <Field label="Samay">
                    <select value={item.useDressTime} onChange={(e) => updateItem(item.key, { useDressTime: e.target.value as ItemForm['useDressTime'] })} className={inputClass}>
                      <option value="">Chunein</option>
                      <option value="morning">Subah</option>
                      <option value="day">Din</option>
                      <option value="evening">Shaam</option>
                    </select>
                  </Field>
                </div>

                <div className="mt-4">
                  <More title="Delivery, wapsi aur kharche — optional">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="Dress bheji (send date)">
                        <input type="date" value={item.sendDate} onChange={(e) => updateItem(item.key, { sendDate: e.target.value })} className={inputClass} />
                      </Field>
                      <Field label="Dress wapas aayi (receive date)">
                        <input type="date" value={item.receiveDate} onChange={(e) => updateItem(item.key, { receiveDate: e.target.value })} className={inputClass} />
                      </Field>
                      <Field label="Kaise bheji">
                        <select value={item.deliveryMethod} onChange={(e) => updateItem(item.key, { deliveryMethod: e.target.value as ItemForm['deliveryMethod'] })} className={inputClass}>
                          <option value="parcel">Parcel</option>
                          <option value="bus">Bus</option>
                          <option value="courier">Courier</option>
                          <option value="hand_delivery">Haath se</option>
                          <option value="other">Aur</option>
                        </select>
                      </Field>
                      <Field label="Transport kharcha">
                        <MoneyInput value={item.transportCost} onChange={(v) => updateItem(item.key, { transportCost: v })} />
                      </Field>
                      <Field label="Transport kisne diya">
                        <select value={item.transportPaidBy} onChange={(e) => updateItem(item.key, { transportPaidBy: e.target.value as ItemForm['transportPaidBy'] })} className={inputClass}>
                          <option value="business">Humne (business)</option>
                          <option value="customer">Customer ne</option>
                        </select>
                      </Field>
                      <Field label="Dry clean kharcha">
                        <MoneyInput value={item.dryCleaningCost} onChange={(v) => updateItem(item.key, { dryCleaningCost: v })} />
                      </Field>
                      <Field label="Dress ki halat (wapsi par)">
                        <select value={item.conditionOnReturn} onChange={(e) => updateItem(item.key, { conditionOnReturn: e.target.value as ItemForm['conditionOnReturn'] })} className={inputClass}>
                          <option value="excellent">Bahut badhiya</option>
                          <option value="very_good">Bahut achhi</option>
                          <option value="good">Achhi</option>
                          <option value="fair">Theek-thaak</option>
                          <option value="damaged">Kharab ho gayi</option>
                          <option value="lost">Kho gayi</option>
                        </select>
                      </Field>
                      <Field label="Repair kharcha">
                        <MoneyInput value={item.repairCost} onChange={(v) => updateItem(item.key, { repairCost: v })} />
                      </Field>
                      {(item.conditionOnReturn === 'damaged' || item.repairCost > 0) && (
                        <Field label="Kya kharabi hui" className="sm:col-span-2">
                          <textarea rows={2} value={item.damageDescription} onChange={(e) => updateItem(item.key, { damageDescription: e.target.value })} className={inputClass} />
                        </Field>
                      )}
                    </div>

                    <div className="mt-4">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-800">Aur kharche</span>
                        <button
                          type="button"
                          onClick={() => updateItem(item.key, { additionalCosts: [...item.additionalCosts, { reason: '', amount: 0 }] })}
                          className="text-sm font-medium text-[#b87570] hover:underline"
                        >
                          + Kharcha jodein
                        </button>
                      </div>
                      {item.additionalCosts.map((cost, costIndex) => (
                        <div key={costIndex} className="mb-2 flex items-center gap-2">
                          <input
                            type="text"
                            value={cost.reason}
                            onChange={(e) =>
                              updateItem(item.key, { additionalCosts: item.additionalCosts.map((c, i) => (i === costIndex ? { ...c, reason: e.target.value } : c)) })
                            }
                            placeholder="Kis liye"
                            className={`${inputClass} flex-1`}
                          />
                          <div className="w-28">
                            <MoneyInput
                              value={cost.amount}
                              onChange={(v) =>
                                updateItem(item.key, { additionalCosts: item.additionalCosts.map((c, i) => (i === costIndex ? { ...c, amount: v } : c)) })
                              }
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => updateItem(item.key, { additionalCosts: item.additionalCosts.filter((_, i) => i !== costIndex) })}
                            className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                            aria-label="Hatayein"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="Is dress ki status">
                        <select value={item.status} onChange={(e) => updateItem(item.key, { status: e.target.value as ItemForm['status'] })} className={inputClass}>
                          <option value="booked">Booked</option>
                          <option value="paid">Paid</option>
                          <option value="sent">Bheji gayi</option>
                          <option value="delivered">Pahunch gayi</option>
                          <option value="in_use">Use me hai</option>
                          <option value="returned">Wapas aayi</option>
                          <option value="processing">Saaf ho rahi hai</option>
                          <option value="completed">Poori ho gayi</option>
                          <option value="damaged">Kharab</option>
                          <option value="lost">Kho gayi</option>
                        </select>
                      </Field>
                    </div>
                  </More>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 3. Extra */}
      <Card icon={<CheckCircleIcon className="h-5 w-5" />} title="3. Baaki jaankari" subtitle="Optional">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Payment kaise mili">
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)} className={inputClass}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Kisne bataya (reference)">
            <input type="text" value={referenceCustomer} onChange={(e) => setReferenceCustomer(e.target.value)} placeholder="Jaise: Sonali didi" className={inputClass} />
          </Field>
          <Field label="Apne liye note" className="sm:col-span-2">
            <textarea rows={2} value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} placeholder="Sirf aapko dikhega" className={inputClass} />
          </Field>
        </div>
        <div className="mt-4">
          <More title="Aur options (address, status, notes)">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Booking ki status">
                <select value={status} onChange={(e) => setStatus(e.target.value as BookingStatus)} className={inputClass}>
                  <option value="active">Chal rahi hai</option>
                  <option value="completed">Poori ho gayi (payment complete)</option>
                  <option value="canceled">Cancel</option>
                </select>
              </Field>
              <Field label="Kitne din ke liye">
                <input type="number" min={1} value={rentalDuration || ''} onChange={(e) => setRentalDuration(num(e.target.value))} className={inputClass} />
              </Field>
              <Field label="Wapsi ki last tareekh">
                <input type="date" value={returnDeadline} onChange={(e) => setReturnDeadline(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Delivery address" hint="Agar customer ke gaon se alag ho">
                <input type="text" value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Customer ka note" className="sm:col-span-2">
                <textarea rows={2} value={customerNotes} onChange={(e) => setCustomerNotes(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Khaas instructions" className="sm:col-span-2">
                <textarea rows={2} value={specialInstructions} onChange={(e) => setSpecialInstructions(e.target.value)} className={inputClass} />
              </Field>
            </div>
          </More>
        </div>
      </Card>

      {/* Sticky summary + save */}
      <div className="sticky bottom-0 z-30 -mx-2 rounded-t-2xl border border-gray-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur sm:mx-0">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid grid-cols-3 gap-4 text-center sm:flex sm:gap-6 sm:text-left">
            <div>
              <div className="text-xs text-gray-500">Total price</div>
              <div className="font-bold text-gray-900">{inr(totals.price)}</div>
            </div>
            <div>
              <div className="text-xs text-gray-500">Mila</div>
              <div className="font-bold text-emerald-700">{inr(totals.paid)}</div>
            </div>
            <div>
              <div className="text-xs text-gray-500">Baaki</div>
              <div className={`font-bold ${totals.pending > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{inr(totals.pending)}</div>
            </div>
            {totals.security > 0 && (
              <div className="hidden sm:block">
                <div className="text-xs text-gray-500">Security (alag)</div>
                <div className="font-bold text-purple-700">{inr(totals.security)}</div>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.history.back()}
              className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            {totals.pending > 0 && (
              <button
                type="button"
                onClick={receiveAllRemaining}
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                Sab baaki mil gaya
              </button>
            )}
            <button
              type="button"
              onClick={() => save()}
              disabled={saving}
              className="flex-1 rounded-xl bg-[#b87570] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#a5655f] disabled:opacity-60 sm:flex-none"
            >
              {saving ? 'Save ho raha hai…' : isEdit ? 'Update karein' : 'Booking banayein'}
            </button>
          </div>
        </div>
        {totals.expenses > 0 && <p className="mx-auto mt-1 max-w-4xl text-xs text-gray-400">Kul kharcha (transport, dry clean, repair): {inr(totals.expenses)}</p>}
      </div>
    </div>
  );
};

export default BookingForm;
