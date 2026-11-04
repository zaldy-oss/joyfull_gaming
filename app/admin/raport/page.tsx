'use client';

import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';

import type { Transaction, FilterPeriod } from '@/types';
import { formatRupiah, parseDate } from '@/lib/utils';

export default function RaportPage() {
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [filteredTransactions, setFilteredTransactions] = useState<Transaction[]>([]);
  const [filter, setFilter] = useState<FilterPeriod>('hari_ini');
  const [loading, setLoading] = useState(true);

  // State untuk Ringkasan & Grafik
  const [summary, setSummary] = useState({ income: 0, expense: 0, netProfit: 0 });
  const [chartData, setChartData] = useState<any[]>([]);

  const fetchSemuaData = async () => {
    try {
      const res = await fetch('/api/raport');
      const json = await res.json();

      if (json.success) {
        const rentalsData = json.rentals || [];
        const expensesData = json.expenses || [];

        const combined: Transaction[] = [];

        rentalsData.forEach((r: any) => {
          combined.push({
            id: `inc_${r.id}`,
            type: 'income',
            title: r.customer_name || 'Penyewa',
            subtitle: r.unit_name || 'Sewa Unit',
            amount: Number(r.total_price) || 0,
            date: parseDate(r.end_time),
          });
        });

        const productSalesData = json.productSales || [];
        productSalesData.forEach((s: any) => {
          combined.push({
            id: `pos_${s.id}`,
            type: 'income',
            title: `Kantin: ${s.customer_name}`,
            subtitle: `${s.invoice_no} • ${s.payment_method?.toUpperCase() || 'TUNAI'}`,
            amount: Number(s.total_price) || 0,
            date: parseDate(s.created_at),
          });
        });

        expensesData.forEach((e: any) => {
          combined.push({
            id: `exp_${e.id}`,
            type: 'expense',
            title: e.description,
            subtitle: 'Pengeluaran',
            amount: Number(e.amount) || 0,
            date: parseDate(e.created_at),
          });
        });

        combined.sort((a, b) => b.date.getTime() - a.date.getTime());
        setAllTransactions(combined);
      }
    } catch (err) {
      console.error('Gagal mengambil data laporan:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSemuaData();
    const interval = setInterval(fetchSemuaData, 10000);
    return () => clearInterval(interval);
  }, []);

  // Logika Filter Waktu & Pengolahan Data Grafik
  useEffect(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()); 
    const startOfWeek = new Date(startOfToday);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1); 
    startOfWeek.setDate(diff);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const filtered = allTransactions.filter((trx) => {
      const trxTime = trx.date.getTime();
      if (filter === 'semua') return true;
      if (filter === 'hari_ini') return trxTime >= startOfToday.getTime();
      if (filter === 'minggu_ini') return trxTime >= startOfWeek.getTime();
      if (filter === 'bulan_ini') return trxTime >= startOfMonth.getTime();
      if (filter === 'tahun_ini') return trxTime >= startOfYear.getTime();
      return true;
    });

    setFilteredTransactions(filtered);

    // Hitung Ulang Ringkasan
    let totalIncome = 0;
    let totalExpense = 0;
    
    // Siapkan wadah untuk data grafik
    const chartMap = new Map();

    filtered.forEach(trx => {
      // Hitung Total
      if (trx.type === 'income') totalIncome += trx.amount;
      else totalExpense += trx.amount;

      // Format label tanggal (Contoh: "24 Jun" atau "10:00" jika filter hari ini)
      let dateLabel = '';
      if (filter === 'hari_ini') {
        dateLabel = trx.date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      } else if (filter === 'tahun_ini' || filter === 'semua') {
        dateLabel = trx.date.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
      } else {
        dateLabel = trx.date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      }

      // Kelompokkan data per label waktu
      if (!chartMap.has(dateLabel)) {
        chartMap.set(dateLabel, { name: dateLabel, Pemasukan: 0, Pengeluaran: 0 });
      }
      const currentData = chartMap.get(dateLabel);
      if (trx.type === 'income') currentData.Pemasukan += trx.amount;
      else currentData.Pengeluaran += trx.amount;
    });

    setSummary({
      income: totalIncome,
      expense: totalExpense,
      netProfit: totalIncome - totalExpense
    });

    // Ubah Map menjadi Array dan balik posisinya agar kronologis (kiri ke kanan)
    const finalChartData = Array.from(chartMap.values()).reverse();
    setChartData(finalChartData);

  }, [filter, allTransactions]);

  // Fungsi Download / Export CSV Rekap
  const handleExportCSV = () => {
    if (filteredTransactions.length === 0) {
      alert('Tidak ada transaksi untuk diekspor pada filter ini.');
      return;
    }

    const headers = ['ID', 'Tipe', 'Judul', 'Keterangan', 'Tanggal', 'Nominal (Rp)'];
    const rows = filteredTransactions.map(t => [
      t.id,
      t.type === 'income' ? 'PEMASUKAN' : 'PENGELUARAN',
      `"${t.title.replace(/"/g, '""')}"`,
      `"${t.subtitle.replace(/"/g, '""')}"`,
      `"${t.date.toLocaleString('id-ID')}"`,
      t.amount
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `rekap_keuangan_${filter}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Kustomisasi Tooltip Grafik
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl">
          <p className="font-extrabold text-slate-900 dark:text-white mb-2 text-xs">{label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} className="flex items-center gap-2 text-xs">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }}></span>
              <span className="text-slate-500 dark:text-slate-400 font-medium">{entry.name}:</span>
              <span className="font-black text-slate-900 dark:text-white">
                Rp {entry.value.toLocaleString('id-ID')}
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <div className="p-8 text-center font-bold text-slate-500">
        Merekap laporan keuangan...
      </div>
    );
  }

  return (
    <>
      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {/* Header Info */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-3 mt-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-3xl">insights</span>
            Raport Keuangan
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Laporan analitik pemasukan rental, kantin POS, dan pengeluaran operasional.
          </p>
        </div>
        <button
          onClick={handleExportCSV}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-xs active:scale-95"
        >
          <span className="material-symbols-outlined text-[18px]">download</span>
          <span>Unduh Rekap CSV</span>
        </button>
      </div>

      {/* Filter Kategori Waktu */}
      <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-3 mb-3">
        {[
          { id: 'hari_ini', label: 'Hari Ini' },
          { id: 'minggu_ini', label: 'Minggu Ini' },
          { id: 'bulan_ini', label: 'Bulan Ini' },
          { id: 'tahun_ini', label: 'Tahun Ini' },
          { id: 'semua', label: 'Semua Waktu' }
        ].map((btn) => (
          <button
            key={btn.id}
            onClick={() => setFilter(btn.id as FilterPeriod)}
            className={`whitespace-nowrap px-4 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all ${
              filter === btn.id 
                ? 'bg-primary text-white shadow-md shadow-primary/20' 
                : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* 3 Kartu Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {/* Pemasukan Kotor */}
        <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden shadow-xs">
          <span className="material-symbols-outlined absolute -right-2 -bottom-2 text-[80px] text-emerald-500/10 pointer-events-none">
            trending_up
          </span>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            Pemasukan Kotor
          </p>
          <h3 className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">
            {formatRupiah(summary.income)}
          </h3>
        </div>
        
        {/* Total Pengeluaran */}
        <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden shadow-xs">
          <span className="material-symbols-outlined absolute -right-2 -bottom-2 text-[80px] text-rose-500/10 pointer-events-none">
            trending_down
          </span>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500"></span>
            Total Pengeluaran
          </p>
          <h3 className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400">
            {formatRupiah(summary.expense)}
          </h3>
        </div>

        {/* Laba Bersih */}
        <div className={`rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden shadow-md border ${
          summary.netProfit >= 0 
            ? 'bg-gradient-to-br from-emerald-600 to-teal-800 border-emerald-500/40 text-white' 
            : 'bg-gradient-to-br from-rose-600 to-red-800 border-rose-500/40 text-white'
        }`}>
          <div className="absolute -right-2 -bottom-2 opacity-15 pointer-events-none">
            <span className="material-symbols-outlined text-[80px] text-white">account_balance</span>
          </div>
          <p className="text-xs font-bold text-white/80 uppercase tracking-wider mb-1.5 relative z-10 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-white"></span>
            Laba Bersih
          </p>
          <h3 className="text-2xl sm:text-3xl font-black text-white relative z-10">
            {formatRupiah(summary.netProfit)}
          </h3>
        </div>
      </div>

      {/* TAMPILAN GRAFIK (CHART) */}
      <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-6 mb-6 shadow-xs">
        <h3 className="font-extrabold flex items-center gap-2 text-slate-900 dark:text-white text-sm sm:text-base mb-6">
          <span className="material-symbols-outlined text-primary text-[20px]">bar_chart</span> 
          Analisis Tren Keuangan
        </h3>
        
        {chartData.length === 0 ? (
          <div className="h-[260px] flex items-center justify-center text-slate-400 dark:text-slate-500 text-sm">
            Belum ada data untuk digrafikkan pada rentang waktu ini.
          </div>
        ) : (
          <div className="h-[280px] sm:h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                <XAxis 
                  dataKey="name" 
                  tick={{ fill: '#94a3b8', fontSize: 11 }} 
                  tickLine={false}
                  axisLine={{ stroke: '#cbd5e1', opacity: 0.3 }}
                />
                <YAxis 
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => `Rp ${(value / 1000)}k`}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Bar dataKey="Pemasukan" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={45} animationDuration={800} />
                <Bar dataKey="Pengeluaran" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={45} animationDuration={800} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Rincian Transaksi Gabungan */}
      <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs divide-y divide-slate-100 dark:divide-slate-800">
        <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
          <h3 className="font-extrabold flex items-center gap-2 text-slate-900 dark:text-white text-sm sm:text-base">
            <span className="material-symbols-outlined text-primary text-[20px]">receipt_long</span> 
            Rincian Transaksi
          </h3>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {filteredTransactions.length} Transaksi
          </span>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-10 text-center text-slate-500 dark:text-slate-400 text-sm">
            Tidak ada transaksi pada periode ini.
          </div>
        ) : (
          filteredTransactions.map((trx) => (
            <div
              key={trx.id}
              className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    trx.type === 'income'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {trx.type === 'income' ? 'payments' : 'shopping_bag'}
                  </span>
                </div>
                <div>
                  <p className="font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-tight">
                    {trx.title}
                  </p>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex gap-2 mt-0.5">
                    <span>{trx.subtitle}</span> • 
                    <span>{trx.date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p
                  className={`font-black text-sm sm:text-base ${
                    trx.type === 'income'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {trx.type === 'income' ? '+' : '-'} {formatRupiah(trx.amount)}
                </p>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold">
                  {trx.date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}