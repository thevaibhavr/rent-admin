'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import toast from 'react-hot-toast';
import {
  BanknotesIcon,
  MagnifyingGlassIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import ProtectedRoute from '@/components/ProtectedRoute';
import ImageUpload from '@/components/ImageUpload';
import { apiService } from '@/services/api';
import type {
  CreateExpenseData,
  Expense,
  ExpenseCategory,
  ExpensePaymentMethod,
  ExpensesResponse,
} from '@/types';

const inputClass =
  'mt-1 block w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#b87570] focus:outline-none focus:ring-2 focus:ring-[#b87570]/30';
const labelClass = 'block text-sm font-medium text-gray-700';
const primaryBtn =
  'inline-flex items-center gap-2 rounded-xl bg-[#b87570] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#a5655f] disabled:cursor-not-allowed disabled:opacity-60';
const secondaryBtn =
  'inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50';

const categoryLabels: Record<string, string> = {
  market_purchase: 'Market Purchase',
  repair_maintenance: 'Repair / Maintenance',
  transport: 'Transport',
  utilities: 'Utilities',
  packaging: 'Packaging',
  other: 'Other',
};

const getCategoryLabel = (category: ExpenseCategory) =>
  categoryLabels[category] || category;

const knownCategories = Object.keys(categoryLabels).filter(
  (category) => category !== 'other',
);

const paymentLabels: Record<ExpensePaymentMethod, string> = {
  cash: 'Cash',
  upi: 'UPI',
  bank_transfer: 'Bank Transfer',
  card: 'Card',
  other: 'Other',
};

const getToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const emptyForm = (): CreateExpenseData => ({
  title: '',
  category: 'market_purchase',
  amount: 0,
  expenseDate: getToday(),
  vendor: '',
  paymentMethod: 'cash',
  paidBy: '',
  receiptImage: '',
  note: '',
});

const paidByNamesKey = 'rent-moment-expense-paid-by-names';
const defaultPaidByKey = 'rent-moment-expense-default-paid-by';

const formatCurrency = (amount: number) =>
  `₹${Math.round(amount || 0).toLocaleString('en-IN')}`;

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalAmount, setTotalAmount] = useState(0);
  const [categoryTotals, setCategoryTotals] = useState<
    Array<{ category: ExpenseCategory; amount: number }>
  >([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [formData, setFormData] = useState<CreateExpenseData>(emptyForm);
  const [categoryChoice, setCategoryChoice] = useState('market_purchase');
  const [customCategory, setCustomCategory] = useState('');
  const [saving, setSaving] = useState(false);
  const [paidByNames, setPaidByNames] = useState<string[]>([]);

  useEffect(() => {
    try {
      const savedNames = JSON.parse(localStorage.getItem(paidByNamesKey) || '[]') as string[];
      const defaultName = localStorage.getItem(defaultPaidByKey) || '';
      setPaidByNames(Array.isArray(savedNames) ? savedNames : []);
      if (defaultName) {
        setFormData((current) => ({ ...current, paidBy: current.paidBy || defaultName }));
      }
    } catch {
      setPaidByNames([]);
    }
  }, []);

  useEffect(() => {
    if (expenses.length === 0) return;
    setPaidByNames((current) => {
      const merged = Array.from(
        new Set([
          ...current,
          ...expenses.map((expense) => expense.paidBy?.trim()).filter((name): name is string => Boolean(name)),
        ]),
      );
      localStorage.setItem(paidByNamesKey, JSON.stringify(merged));
      return merged;
    });
  }, [expenses]);

  const fetchExpenses = useCallback(async () => {
    try {
      setLoading(true);
      const response: ExpensesResponse = await apiService.getExpenses(
        currentPage,
        10,
        {
          search: searchTerm.trim() || undefined,
          category: categoryFilter || undefined,
          paymentMethod: paymentFilter || undefined,
        },
      );
      setExpenses(response.data.expenses);
      setTotalPages(response.data.totalPages || 1);
      setTotalAmount(response.data.totalAmount || 0);
      setCategoryTotals(response.data.categoryTotals || []);
    } catch (error) {
      console.error('Unable to load expenses:', error);
      toast.error(error instanceof Error ? error.message : 'Unable to load expenses');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, currentPage, paymentFilter, searchTerm]);

  useEffect(() => {
    const timeout = window.setTimeout(fetchExpenses, searchTerm ? 300 : 0);
    return () => window.clearTimeout(timeout);
  }, [fetchExpenses, searchTerm]);

  const closeModal = () => {
    setShowModal(false);
    setSelectedExpense(null);
    setFormData(emptyForm());
    setCategoryChoice('market_purchase');
    setCustomCategory('');
  };

  const openAddModal = () => {
    setSelectedExpense(null);
    const defaultName = localStorage.getItem(defaultPaidByKey) || '';
    setFormData({ ...emptyForm(), paidBy: defaultName });
    setCategoryChoice('market_purchase');
    setCustomCategory('');
    setShowModal(true);
  };

  const openEditModal = (expense: Expense) => {
    setSelectedExpense(expense);
    setFormData({
      title: expense.title,
      category: expense.category,
      amount: expense.amount,
      expenseDate: expense.expenseDate.slice(0, 10),
      vendor: expense.vendor || '',
      paymentMethod: expense.paymentMethod,
      paidBy: expense.paidBy || '',
      receiptImage: expense.receiptImage || '',
      note: expense.note || '',
    });
    if (expense.category === 'other') {
      setCategoryChoice('custom');
      setCustomCategory('Other');
    } else if (knownCategories.includes(expense.category)) {
      setCategoryChoice(expense.category);
      setCustomCategory('');
    } else {
      setCategoryChoice('custom');
      setCustomCategory(expense.category);
    }
    setShowModal(true);
  };

  const saveExpense = async () => {
    if (categoryChoice === 'custom' && customCategory.trim().length < 2) {
      toast.error('Please enter a custom category');
      return;
    }
    const category =
      categoryChoice === 'custom' ? customCategory.trim() : categoryChoice;
    if (
      formData.title.trim().length < 2 ||
      !Number.isFinite(formData.amount) ||
      formData.amount <= 0 ||
      !formData.expenseDate
    ) {
      toast.error('Title, amount and date are required');
      return;
    }

    setSaving(true);
    try {
      const expenseData = { ...formData, category };
      const payerName = expenseData.paidBy?.trim();
      if (payerName) {
        const names = Array.from(new Set([...paidByNames, payerName]));
        setPaidByNames(names);
        localStorage.setItem(paidByNamesKey, JSON.stringify(names));
        localStorage.setItem(defaultPaidByKey, payerName);
      }
      if (selectedExpense) {
        await apiService.updateExpense(selectedExpense._id, expenseData);
        toast.success('Expense updated successfully');
      } else {
        await apiService.createExpense(expenseData);
        toast.success('Expense created successfully');
      }
      closeModal();
      await fetchExpenses();
    } catch (error) {
      console.error('Unable to save expense:', error);
      toast.error(error instanceof Error ? error.message : 'Unable to save expense');
    } finally {
      setSaving(false);
    }
  };

  const deleteExpense = async (expense: Expense) => {
    if (!confirm(`Delete expense "${expense.title}"?`)) return;
    try {
      await apiService.deleteExpense(expense._id);
      toast.success('Expense deleted successfully');
      await fetchExpenses();
    } catch (error) {
      console.error('Unable to delete expense:', error);
      toast.error(error instanceof Error ? error.message : 'Unable to delete expense');
    }
  };

  const changeCategoryFilter = (value: string) => {
    setCategoryFilter(value);
    setCurrentPage(1);
  };

  const changePaymentFilter = (value: string) => {
    setPaymentFilter(value);
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Rent The Moment Expenses
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Market purchases, repairs, transport aur business ke daily expenses
            manage karein.
          </p>
        </div>
        <button type="button" onClick={openAddModal} className={primaryBtn}>
          <PlusIcon className="h-4 w-4" />
          Add Expense
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Total Expense
          </p>
          <p className="mt-2 text-3xl font-bold text-[#633b3b]">
            {formatCurrency(totalAmount)}
          </p>
          <p className="mt-1 text-xs text-gray-500">Current filters ke according</p>
        </div>
        {categoryTotals.slice(0, 2).map((item) => (
          <div key={item.category} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              {getCategoryLabel(item.category)}
            </p>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {formatCurrency(item.amount)}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm lg:flex-row">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => {
              setSearchTerm(event.target.value);
              setCurrentPage(1);
            }}
            className="w-full rounded-xl border border-gray-200 py-2.5 pl-9 pr-3 text-sm text-gray-900 focus:border-[#b87570] focus:outline-none focus:ring-2 focus:ring-[#b87570]/30"
            placeholder="Expense, vendor ya note..."
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(event) => changeCategoryFilter(event.target.value)}
          className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-700"
        >
          <option value="">All categories</option>
          {Object.entries(categoryLabels).map(([value, label]) => (
            value === 'other' ? null : <option key={value} value={value}>{label}</option>
          ))}
          {categoryTotals
            .filter((item) => !knownCategories.includes(item.category) && item.category !== 'other')
            .map((item) => (
              <option key={item.category} value={item.category}>
                {getCategoryLabel(item.category)}
              </option>
            ))}
        </select>
        <select
          value={paymentFilter}
          onChange={(event) => changePaymentFilter(event.target.value)}
          className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-700"
        >
          <option value="">All payment methods</option>
          {Object.entries(paymentLabels).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="h-96 animate-pulse rounded-2xl border border-gray-100 bg-white" />
      ) : expenses.length === 0 ? (
        <div className="rounded-2xl border border-gray-100 bg-white py-16 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f7ede8] text-[#b87570]">
            <BanknotesIcon className="h-7 w-7" />
          </div>
          <p className="mt-4 text-lg font-medium text-gray-900">No expenses yet</p>
          <p className="mt-1 text-sm text-gray-500">Add your first business expense.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50">
                <tr>
                  {['Expense', 'Category', 'Amount', 'Date', 'Payment', 'Paid By', 'Receipt', 'Actions'].map((heading) => (
                    <th key={heading} className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {expenses.map((expense) => (
                  <tr key={expense._id} className="hover:bg-[#f7ede8]/30">
                    <td className="px-5 py-4">
                      <p className="text-sm font-semibold text-gray-900">{expense.title}</p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {expense.vendor || 'No vendor'}{expense.note ? ` · ${expense.note}` : ''}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-600">
                      {getCategoryLabel(expense.category)}
                    </td>
                    <td className="px-5 py-4 text-sm font-semibold text-[#633b3b]">
                      {formatCurrency(expense.amount)}
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-600">
                      {formatDate(expense.expenseDate)}
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-600">
                      {paymentLabels[expense.paymentMethod]}
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-600">
                      {expense.paidBy || '—'}
                    </td>
                    <td className="px-5 py-4">
                      {expense.receiptImage ? (
                        <a href={expense.receiptImage} target="_blank" rel="noreferrer" className="relative block h-12 w-12 overflow-hidden rounded-lg">
                          <Image src={expense.receiptImage} alt="Expense receipt" fill className="object-cover" />
                        </a>
                      ) : (
                        <span className="text-sm text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => openEditModal(expense)} aria-label={`Edit ${expense.title}`} className="rounded-lg p-2 text-gray-500 hover:bg-[#f7ede8] hover:text-[#633b3b]">
                          <PencilIcon className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => deleteExpense(expense)} aria-label={`Delete ${expense.title}`} className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600">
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
              <h2 className="text-lg font-semibold text-gray-900">
                {selectedExpense ? 'Edit Expense' : 'Add Expense'}
              </h2>
              <button type="button" onClick={closeModal} aria-label="Close" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={labelClass}>Expense title *</label>
                  <input value={formData.title} onChange={(event) => setFormData({ ...formData, title: event.target.value })} className={inputClass} placeholder="Market se kapde/saman khareeda" />
                </div>
                <div>
                  <label className={labelClass}>Category *</label>
                  <select
                    value={categoryChoice}
                    onChange={(event) => {
                      const value = event.target.value;
                      setCategoryChoice(value);
                      setFormData({
                        ...formData,
                        category: value === 'custom' ? (customCategory || '') : value,
                      });
                    }}
                    className={inputClass}
                  >
                    {knownCategories.map((value) => (
                      <option key={value} value={value}>
                        {categoryLabels[value]}
                      </option>
                    ))}
                    <option value="custom">Other / Type manually</option>
                  </select>
                  {categoryChoice === 'custom' && (
                    <input
                      value={customCategory}
                      onChange={(event) => {
                        setCustomCategory(event.target.value);
                        setFormData({ ...formData, category: event.target.value });
                      }}
                      className={`${inputClass} mt-2`}
                      placeholder="Apni category likhein"
                      maxLength={50}
                    />
                  )}
                </div>
                <div>
                  <label className={labelClass}>Amount *</label>
                  <input type="number" min="0.01" step="0.01" value={formData.amount || ''} onChange={(event) => setFormData({ ...formData, amount: Number(event.target.value) })} className={inputClass} placeholder="0" />
                </div>
                <div>
                  <label className={labelClass}>Expense date *</label>
                  <input type="date" value={formData.expenseDate} onChange={(event) => setFormData({ ...formData, expenseDate: event.target.value })} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Payment method *</label>
                  <select value={formData.paymentMethod} onChange={(event) => setFormData({ ...formData, paymentMethod: event.target.value as ExpensePaymentMethod })} className={inputClass}>
                    {Object.entries(paymentLabels).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Payment diya kisne (Paid by)</label>
                  <input
                    list="expense-paid-by-options"
                    value={formData.paidBy || ''}
                    onChange={(event) => setFormData({ ...formData, paidBy: event.target.value })}
                    className={inputClass}
                    placeholder="Name type karein ya list se chunein"
                    maxLength={100}
                  />
                  <datalist id="expense-paid-by-options">
                    {paidByNames.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Vendor / shop / person</label>
                  <input value={formData.vendor || ''} onChange={(event) => setFormData({ ...formData, vendor: event.target.value })} className={inputClass} placeholder="Market shop, mechanic, etc." />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Receipt / bill photo</label>
                  <ImageUpload value={formData.receiptImage || ''} onChange={(receiptImage) => setFormData({ ...formData, receiptImage })} placeholder="Upload receipt or bill" />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Note</label>
                  <textarea value={formData.note || ''} onChange={(event) => setFormData({ ...formData, note: event.target.value })} className={inputClass} rows={3} placeholder="Kya khareeda, repair ka detail, etc." />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t border-gray-100 px-6 py-4">
              <button type="button" onClick={closeModal} className={secondaryBtn}>Cancel</button>
              <button type="button" onClick={saveExpense} disabled={saving} className={primaryBtn}>
                {saving ? 'Saving...' : selectedExpense ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExpensesPageWrapper() {
  return (
    <ProtectedRoute>
      <ExpensesPage />
    </ProtectedRoute>
  );
}
