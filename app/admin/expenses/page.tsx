'use client';

import { useEffect, useState } from 'react';
import type { Expense } from '@/types';
import { formatRupiah, formatIndoDateTime } from '@/lib/utils';
import { sanitizePositiveInt, sanitizeText } from '@/lib/sanitize';

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalExpenses, setTotalExpenses] = useState(0);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchExpenses = async () => {
    try {
      const res = await fetch('/api/expenses');
      const json = await res.json();
      if (json.success && json.data) {
        setExpenses(json.data);
        const total = json.data.reduce((sum: number, item: Expense) => sum + Number(item.amount), 0);
        setTotalExpenses(total);
      }
    } catch (err) {
      console.error('Gagal mengambil data pengeluaran:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
    const interval = setInterval(fetchExpenses, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleTambahPengeluaran = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDesc = sanitizeText(description, { maxLength: 255 });
    const cleanAmount = sanitizePositiveInt(amount, { min: 1 });
    if (!cleanDesc || cleanAmount === null) {
      return alert('Keterangan dan nominal pengeluaran (> 0) wajib diisi dengan benar.');
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: cleanDesc,
          amount: cleanAmount,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal mencatat pengeluaran');
      setIsModalOpen(false);
      setDescription('');
      setAmount('');
      fetchExpenses();
    } catch (error: any) {
      alert('Gagal mencatat pengeluaran: ' + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleHapus = async (id: number | string) => {
    const confirm = window.confirm('Hapus catatan pengeluaran ini?');
    if (!confirm) return;
    try {
      const res = await fetch(`/api/expenses?id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal menghapus');
      fetchExpenses();
    } catch (error: any) {
      alert(error.message || 'Gagal menghapus catatan pengeluaran');
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center font-bold text-slate-500">
        Memuat catatan pengeluaran...
      </div>
    );
  }

  return (
    <>
      {/* Header Info */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-3 mt-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-rose-500 text-3xl">account_balance_wallet</span>
            Pengeluaran
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Catat semua biaya operasional, servis stik, dan belanja kebutuhan rental.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 text-white px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md transition-all active:scale-95"
        >
          <span className="material-symbols-outlined text-[18px]">add_circle</span>
          <span>Catat Pengeluaran</span>
        </button>
      </div>

      {/* Hero Card Total */}
      <div className="bg-white dark:bg-[#131d38] border border-rose-200 dark:border-rose-900/60 rounded-2xl p-5 sm:p-6 mb-6 relative overflow-hidden shadow-xs">
        <div className="absolute -right-4 -bottom-4 opacity-10 pointer-events-none">
          <span className="material-symbols-outlined text-[120px] text-rose-500">account_balance_wallet</span>
        </div>
        <div className="relative z-10">
          <p className="text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[18px]">payments</span>
            Total Pengeluaran Keseluruhan
          </p>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
            {formatRupiah(totalExpenses)}
          </h2>
        </div>
      </div>

      {/* Riwayat List */}
      <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs divide-y divide-slate-100 dark:divide-slate-800">
        <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
          <h3 className="font-bold flex items-center gap-2 text-slate-900 dark:text-white text-sm sm:text-base">
            <span className="material-symbols-outlined text-primary text-[20px]">history</span> 
            Riwayat Pengeluaran
          </h3>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {expenses.length} Catatan
          </span>
        </div>

        {expenses.length === 0 ? (
          <div className="p-10 text-center text-slate-500 dark:text-slate-400 text-sm">
            Belum ada catatan pengeluaran.
          </div>
        ) : (
          expenses.map((item) => (
            <div
              key={item.id}
              className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]">shopping_bag</span>
                </div>
                <div className="flex flex-col">
                  <span className="font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-tight">
                    {item.description}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {formatIndoDateTime(item.created_at)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3 sm:gap-4">
                <span className="font-black text-sm sm:text-base text-rose-600 dark:text-rose-400">
                  - {formatRupiah(item.amount)}
                </span>
                <button
                  onClick={() => handleHapus(item.id)}
                  className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl transition-colors"
                  title="Hapus Catatan"
                >
                  <span className="material-symbols-outlined text-[20px]">delete</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal Input Pengeluaran */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4 sm:p-0 animate-[fade-in_0.2s_ease-out]">
          <div className="bg-white dark:bg-[#0f1a36] w-full sm:w-[420px] rounded-2xl p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white transform animate-[slide-up_0.3s_ease-out]">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                Catat Pengeluaran Baru
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            
            <form onSubmit={handleTambahPengeluaran} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Keterangan / Beli Apa?
                </label>
                <input
                  required
                  maxLength={255}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-rose-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                  placeholder="Contoh: Token Listrik 100rb, Servis Stik"
                  type="text"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nominal (Rp)
                </label>
                <input
                  required
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-bold focus:ring-2 focus:ring-rose-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                  placeholder="100000"
                  type="number"
                />
              </div>
              
              <div className="mt-6 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-md transition-all active:scale-98"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Pengeluaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}