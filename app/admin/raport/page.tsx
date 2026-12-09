'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

import type {
  FilterPeriod,
  FnbSaleTransaction,
  ProductSaleItem,
  RaportTab,
  Transaction,
} from '@/types';
import { formatMySQLDateTime, formatRupiah, parseDate } from '@/lib/utils';
import { sanitizeCsvCell, sanitizeText } from '@/lib/sanitize';

const PERIOD_OPTIONS: { id: FilterPeriod; label: string; icon: string }[] = [
  { id: 'hari_ini', label: 'Hari Ini', icon: 'today' },
  { id: 'minggu_ini', label: 'Minggu Ini', icon: 'date_range' },
  { id: 'bulan_ini', label: 'Bulan Ini', icon: 'calendar_month' },
  { id: 'tahun_ini', label: 'Tahun Ini', icon: 'event' },
  { id: 'per_tanggal', label: 'Pilih Tanggal', icon: 'event_available' },
  { id: 'per_bulan', label: 'Bulan & Tahun', icon: 'calendar_view_month' },
  { id: 'rentang', label: 'Rentang Tanggal', icon: 'date_range' },
  { id: 'semua', label: 'Semua Waktu', icon: 'all_inclusive' },
];

const MONTH_OPTIONS = [
  { value: 'all', label: 'Semua Bulan' },
  { value: '0', label: 'Januari' },
  { value: '1', label: 'Februari' },
  { value: '2', label: 'Maret' },
  { value: '3', label: 'April' },
  { value: '4', label: 'Mei' },
  { value: '5', label: 'Juni' },
  { value: '6', label: 'Juli' },
  { value: '7', label: 'Agustus' },
  { value: '8', label: 'September' },
  { value: '9', label: 'Oktober' },
  { value: '10', label: 'November' },
  { value: '11', label: 'Desember' },
];

interface DateFilterCriteria {
  filter: FilterPeriod;
  selectedDate: string;
  selectedMonth: string;
  selectedYear: string;
  rangeStart: string;
  rangeEnd: string;
}

function parseLocalDateInput(dateStr: string, endOfDay = false): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return endOfDay
    ? new Date(y, m - 1, d, 23, 59, 59, 999)
    : new Date(y, m - 1, d, 0, 0, 0, 0);
}

function isWithinCriteria(date: Date, criteria: DateFilterCriteria): boolean {
  const { filter, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd } = criteria;
  if (filter === 'semua') return true;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const trxTime = date.getTime();

  if (filter === 'hari_ini') return trxTime >= startOfToday.getTime();

  if (filter === 'minggu_ini') {
    const startOfWeek = new Date(startOfToday);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);
    return trxTime >= startOfWeek.getTime();
  }

  if (filter === 'bulan_ini') {
    return trxTime >= new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  }

  if (filter === 'tahun_ini') {
    return trxTime >= new Date(now.getFullYear(), 0, 1).getTime();
  }

  if (filter === 'per_tanggal') {
    const start = parseLocalDateInput(selectedDate, false);
    const end = parseLocalDateInput(selectedDate, true);
    if (!start || !end) return true;
    return trxTime >= start.getTime() && trxTime <= end.getTime();
  }

  if (filter === 'per_bulan') {
    if (selectedYear !== 'all' && date.getFullYear() !== Number(selectedYear)) {
      return false;
    }
    if (selectedMonth !== 'all' && date.getMonth() !== Number(selectedMonth)) {
      return false;
    }
    return true;
  }

  if (filter === 'rentang') {
    const start = parseLocalDateInput(rangeStart, false);
    const end = parseLocalDateInput(rangeEnd, true);
    if (start && trxTime < start.getTime()) return false;
    if (end && trxTime > end.getTime()) return false;
    return true;
  }

  return true;
}

function formatChartLabel(date: Date, criteria: DateFilterCriteria): string {
  const { filter, selectedMonth, rangeStart, rangeEnd } = criteria;

  if (filter === 'hari_ini' || filter === 'per_tanggal') {
    return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  }

  if (filter === 'per_bulan') {
    return selectedMonth === 'all'
      ? date.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })
      : date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
  }

  if (filter === 'rentang') {
    const start = parseLocalDateInput(rangeStart);
    const end = parseLocalDateInput(rangeEnd);
    if (start && end) {
      const diffDays = Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays <= 1) {
        return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      }
      if (diffDays > 60) {
        return date.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
      }
    }
    return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
  }

  if (filter === 'tahun_ini' || filter === 'semua') {
    return date.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
  }

  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
}

function getPeriodDescription(criteria: DateFilterCriteria): string {
  const { filter, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd } = criteria;
  if (filter === 'per_tanggal' && selectedDate) {
    const d = parseLocalDateInput(selectedDate);
    return d ? d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : selectedDate;
  }
  if (filter === 'per_bulan') {
    const monthLabel = MONTH_OPTIONS.find((m) => m.value === selectedMonth)?.label || 'Semua Bulan';
    const yearLabel = selectedYear === 'all' ? 'Semua Tahun' : selectedYear;
    return `${monthLabel} • ${yearLabel}`;
  }
  if (filter === 'rentang') {
    return `${rangeStart || '...'} s/d ${rangeEnd || '...'}`;
  }
  return PERIOD_OPTIONS.find((p) => p.id === filter)?.label || 'Hari Ini';
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl">
      <p className="font-extrabold text-slate-900 dark:text-white mb-2 text-xs">{label}</p>
      {payload.map((entry: any, index: number) => (
        <div key={index} className="flex items-center gap-2 text-xs">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }}></span>
          <span className="text-slate-500 dark:text-slate-400 font-medium">{entry.name}:</span>
          <span className="font-black text-slate-900 dark:text-white">
            Rp {Number(entry.value || 0).toLocaleString('id-ID')}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function RaportPage() {
  const todayStr = formatMySQLDateTime(new Date()).slice(0, 10);
  const currentYear = String(new Date().getFullYear());
  const currentMonth = String(new Date().getMonth());
  const firstDayOfMonthStr = `${todayStr.slice(0, 7)}-01`;

  const [activeTab, setActiveTab] = useState<RaportTab>('rental');
  const [filter, setFilter] = useState<FilterPeriod>('hari_ini');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [selectedYear, setSelectedYear] = useState<string>(currentYear);
  const [rangeStart, setRangeStart] = useState<string>(firstDayOfMonthStr);
  const [rangeEnd, setRangeEnd] = useState<string>(todayStr);

  // Pencarian detail & filter tipe transaksi
  const [searchQuery, setSearchQuery] = useState('');
  const [rentalTypeFilter, setRentalTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [fnbPaymentFilter, setFnbPaymentFilter] = useState<'all' | 'cash' | 'qris'>('all');

  const [loading, setLoading] = useState(true);
  const [rentalTransactions, setRentalTransactions] = useState<Transaction[]>([]);
  const [fnbSales, setFnbSales] = useState<FnbSaleTransaction[]>([]);

  const fetchSemuaData = async () => {
    try {
      const res = await fetch('/api/raport');
      const json = await res.json();

      if (json.success) {
        const rentalsData = json.rentals || [];
        const expensesData = json.expenses || [];
        const productSalesData = json.productSales || [];

        const rentalCombined: Transaction[] = [];

        rentalsData.forEach((r: any) => {
          rentalCombined.push({
            id: `inc_${r.id}`,
            type: 'income',
            title: r.customer_name || 'Penyewa',
            subtitle: r.unit_name ? `${r.unit_name}${r.unit_type ? ` (${r.unit_type})` : ''}` : 'Sewa Unit',
            amount: Number(r.total_price) || 0,
            date: parseDate(r.end_time),
          });
        });

        expensesData.forEach((e: any) => {
          rentalCombined.push({
            id: `exp_${e.id}`,
            type: 'expense',
            title: e.description,
            subtitle: 'Pengeluaran Operasional',
            amount: Number(e.amount) || 0,
            date: parseDate(e.created_at),
          });
        });

        rentalCombined.sort((a, b) => b.date.getTime() - a.date.getTime());
        setRentalTransactions(rentalCombined);

        const mappedFnbSales: FnbSaleTransaction[] = productSalesData.map((s: any) => ({
          id: Number(s.id),
          invoice_no: s.invoice_no,
          customer_name: s.customer_name || 'Pelanggan PS',
          total_price: Number(s.total_price) || 0,
          payment_method: s.payment_method || 'cash',
          amount_paid: Number(s.amount_paid) || 0,
          change_due: Number(s.change_due) || 0,
          date: parseDate(s.created_at),
          items: Array.isArray(s.items)
            ? s.items.map((item: any): ProductSaleItem => ({
                id: Number(item.id),
                sale_id: Number(item.sale_id),
                product_id: Number(item.product_id),
                product_name: item.product_name,
                product_category: item.product_category || null,
                quantity: Number(item.quantity) || 0,
                price: Number(item.price) || 0,
                subtotal: Number(item.subtotal) || 0,
              }))
            : [],
        }));

        mappedFnbSales.sort((a, b) => b.date.getTime() - a.date.getTime());
        setFnbSales(mappedFnbSales);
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

  // Daftar tahun yang tersedia dari seluruh transaksi + tahun saat ini
  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([new Date().getFullYear()]);
    rentalTransactions.forEach((t) => {
      if (!isNaN(t.date.getTime())) yearSet.add(t.date.getFullYear());
    });
    fnbSales.forEach((s) => {
      if (!isNaN(s.date.getTime())) yearSet.add(s.date.getFullYear());
    });
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [rentalTransactions, fnbSales]);

  const dateCriteria: DateFilterCriteria = useMemo(
    () => ({
      filter,
      selectedDate,
      selectedMonth,
      selectedYear,
      rangeStart,
      rangeEnd,
    }),
    [filter, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd]
  );

  const cleanKeyword = sanitizeText(searchQuery, { maxLength: 100 }).toLowerCase();

  // ==========================================
  // Data Olahan: Raport Rental
  // ==========================================
  const {
    filteredRentalByPeriod,
    displayedRentalTrx,
    rentalSummary,
    rentalFilteredTotals,
    rentalChartData,
  } = useMemo(() => {
    const byPeriod = rentalTransactions.filter((trx) => isWithinCriteria(trx.date, dateCriteria));

    let totalIncome = 0;
    let totalExpense = 0;
    const chartMap = new Map<string, { name: string; Pemasukan: number; Pengeluaran: number }>();

    byPeriod.forEach((trx) => {
      if (trx.type === 'income') totalIncome += trx.amount;
      else totalExpense += trx.amount;

      const label = formatChartLabel(trx.date, dateCriteria);
      if (!chartMap.has(label)) {
        chartMap.set(label, { name: label, Pemasukan: 0, Pengeluaran: 0 });
      }
      const bucket = chartMap.get(label)!;
      if (trx.type === 'income') bucket.Pemasukan += trx.amount;
      else bucket.Pengeluaran += trx.amount;
    });

    const displayed = byPeriod.filter((trx) => {
      if (rentalTypeFilter !== 'all' && trx.type !== rentalTypeFilter) return false;
      if (!cleanKeyword) return true;

      const formattedDate = trx.date.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      return (
        trx.title.toLowerCase().includes(cleanKeyword) ||
        trx.subtitle.toLowerCase().includes(cleanKeyword) ||
        formattedDate.toLowerCase().includes(cleanKeyword) ||
        String(trx.amount).includes(cleanKeyword)
      );
    });

    let matchedIncome = 0;
    let matchedExpense = 0;
    displayed.forEach((t) => {
      if (t.type === 'income') matchedIncome += t.amount;
      else matchedExpense += t.amount;
    });

    return {
      filteredRentalByPeriod: byPeriod,
      displayedRentalTrx: displayed,
      rentalSummary: {
        income: totalIncome,
        expense: totalExpense,
        netProfit: totalIncome - totalExpense,
      },
      rentalFilteredTotals: {
        income: matchedIncome,
        expense: matchedExpense,
      },
      rentalChartData: Array.from(chartMap.values()).reverse(),
    };
  }, [rentalTransactions, dateCriteria, rentalTypeFilter, cleanKeyword]);

  // ==========================================
  // Data Olahan: Raport Makanan & Minuman
  // ==========================================
  const {
    filteredFnbByPeriod,
    displayedFnbSales,
    fnbSummary,
    fnbMatchedTotal,
    fnbChartData,
    productRecap,
  } = useMemo(() => {
    const byPeriod = fnbSales.filter((sale) => isWithinCriteria(sale.date, dateCriteria));

    const displayed = byPeriod.filter((sale) => {
      if (fnbPaymentFilter !== 'all' && sale.payment_method.toLowerCase() !== fnbPaymentFilter) {
        return false;
      }
      if (!cleanKeyword) return true;

      const formattedDate = sale.date.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      return (
        sale.customer_name.toLowerCase().includes(cleanKeyword) ||
        sale.invoice_no.toLowerCase().includes(cleanKeyword) ||
        formattedDate.toLowerCase().includes(cleanKeyword) ||
        sale.items.some((item) => item.product_name.toLowerCase().includes(cleanKeyword))
      );
    });

    let totalRevenue = 0;
    let totalItemsSold = 0;
    let snackQty = 0;
    let drinkQty = 0;

    const chartMap = new Map<string, { name: string; Makanan: number; Minuman: number; Lainnya: number }>();
    const productStatsMap = new Map<
      string,
      { name: string; category: string | null; qty: number; revenue: number }
    >();

    byPeriod.forEach((sale) => {
      totalRevenue += sale.total_price;
      const label = formatChartLabel(sale.date, dateCriteria);
      if (!chartMap.has(label)) {
        chartMap.set(label, { name: label, Makanan: 0, Minuman: 0, Lainnya: 0 });
      }
      const bucket = chartMap.get(label)!;

      if (sale.items.length === 0) {
        bucket.Lainnya += sale.total_price;
        return;
      }

      sale.items.forEach((item) => {
        totalItemsSold += item.quantity;
        if (item.product_category === 'snack') {
          snackQty += item.quantity;
          bucket.Makanan += item.subtotal;
        } else if (item.product_category === 'drink') {
          drinkQty += item.quantity;
          bucket.Minuman += item.subtotal;
        } else {
          bucket.Lainnya += item.subtotal;
        }

        const key = `${item.product_id}_${item.product_name}`;
        if (!productStatsMap.has(key)) {
          productStatsMap.set(key, {
            name: item.product_name,
            category: item.product_category || null,
            qty: 0,
            revenue: 0,
          });
        }
        const stat = productStatsMap.get(key)!;
        stat.qty += item.quantity;
        stat.revenue += item.subtotal;
      });
    });

    const recapList = Array.from(productStatsMap.values()).sort((a, b) => b.qty - a.qty);
    const matchedTotal = displayed.reduce((sum, s) => sum + s.total_price, 0);

    return {
      filteredFnbByPeriod: byPeriod,
      displayedFnbSales: displayed,
      fnbSummary: {
        revenue: totalRevenue,
        transactionCount: byPeriod.length,
        totalItemsSold,
        snackQty,
        drinkQty,
      },
      fnbMatchedTotal: matchedTotal,
      fnbChartData: Array.from(chartMap.values()).reverse(),
      productRecap: recapList,
    };
  }, [fnbSales, dateCriteria, fnbPaymentFilter, cleanKeyword]);

  const hasOtherFnbCategory = fnbChartData.some((d) => d.Lainnya > 0);

  const hasDetailFilter =
    Boolean(cleanKeyword) ||
    (activeTab === 'rental' && rentalTypeFilter !== 'all') ||
    (activeTab === 'fnb' && fnbPaymentFilter !== 'all');

  const handleResetAllFilters = () => {
    setSearchQuery('');
    setRentalTypeFilter('all');
    setFnbPaymentFilter('all');
  };

  // ==========================================
  // Export CSV sesuai Tab Aktif & Filter Detail
  // ==========================================
  const handleExportCSV = () => {
    let periodTag: string = filter;
    if (filter === 'per_tanggal') periodTag = selectedDate || todayStr;
    else if (filter === 'per_bulan') {
      const mLabel = selectedMonth === 'all' ? 'semua-bulan' : `bln-${Number(selectedMonth) + 1}`;
      const yLabel = selectedYear === 'all' ? 'semua-tahun' : selectedYear;
      periodTag = `${yLabel}_${mLabel}`;
    } else if (filter === 'rentang') {
      periodTag = `${rangeStart || 'awal'}_sd_${rangeEnd || 'akhir'}`;
    }

    if (activeTab === 'rental') {
      const exportRows = displayedRentalTrx.length > 0 ? displayedRentalTrx : filteredRentalByPeriod;
      if (exportRows.length === 0) {
        alert('Tidak ada transaksi rental/pengeluaran untuk diekspor pada filter ini.');
        return;
      }

      const headers = ['ID', 'Tipe', 'Judul', 'Keterangan', 'Tanggal', 'Nominal (Rp)'];
      const rows = exportRows.map((t) => [
        sanitizeCsvCell(t.id),
        sanitizeCsvCell(t.type === 'income' ? 'PEMASUKAN_RENTAL' : 'PENGELUARAN'),
        sanitizeCsvCell(t.title),
        sanitizeCsvCell(t.subtitle),
        sanitizeCsvCell(t.date.toLocaleString('id-ID')),
        t.amount,
      ]);

      const csvContent =
        'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
      const link = document.createElement('a');
      link.setAttribute('href', encodeURI(csvContent));
      link.setAttribute('download', `raport_rental_${periodTag}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    const exportFnb = displayedFnbSales.length > 0 ? displayedFnbSales : filteredFnbByPeriod;
    if (exportFnb.length === 0) {
      alert('Tidak ada transaksi makanan & minuman untuk diekspor pada filter ini.');
      return;
    }

    const headers = ['No. Nota', 'Pelanggan', 'Metode', 'Tanggal', 'Rincian Barang', 'Total Item', 'Total (Rp)'];
    const rows = exportFnb.map((sale) => {
      const itemsText = sale.items
        .map((i) => `${i.product_name} (${i.quantity}x @ Rp ${i.price.toLocaleString('id-ID')})`)
        .join('; ');
      const itemCount = sale.items.reduce((sum, i) => sum + i.quantity, 0);

      return [
        sanitizeCsvCell(sale.invoice_no),
        sanitizeCsvCell(sale.customer_name),
        sanitizeCsvCell(sale.payment_method.toUpperCase()),
        sanitizeCsvCell(sale.date.toLocaleString('id-ID')),
        sanitizeCsvCell(itemsText),
        itemCount,
        sale.total_price,
      ];
    });

    const csvContent =
      'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `raport_makanan_minuman_${periodTag}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-5 gap-3 mt-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-3xl">insights</span>
            Raport Keuangan
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {activeTab === 'rental'
              ? 'Laporan pemasukan sewa unit PlayStation dan pengeluaran operasional.'
              : 'Laporan penjualan kantin (makanan & minuman) lengkap dengan rincian barang per pelanggan.'}
          </p>
        </div>
        <button
          onClick={handleExportCSV}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-xs active:scale-95"
        >
          <span className="material-symbols-outlined text-[18px]">download</span>
          <span>
            {activeTab === 'rental' ? 'Unduh CSV Rental' : 'Unduh CSV Makanan & Minuman'}
          </span>
        </button>
      </div>

      {/* Pemisah 2 Jenis Raport: Raport Rental vs Raport Makanan & Minuman */}
      <div className="grid grid-cols-2 gap-2.5 p-1.5 bg-slate-200/70 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl mb-5">
        <button
          onClick={() => setActiveTab('rental')}
          className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-extrabold text-xs sm:text-sm transition-all ${
            activeTab === 'rental'
              ? 'bg-white dark:bg-[#131d38] text-primary dark:text-white shadow-sm border border-slate-200/80 dark:border-slate-700'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">sports_esports</span>
          <span>Raport Rental</span>
        </button>
        <button
          onClick={() => setActiveTab('fnb')}
          className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-extrabold text-xs sm:text-sm transition-all ${
            activeTab === 'fnb'
              ? 'bg-white dark:bg-[#131d38] text-amber-600 dark:text-amber-400 shadow-sm border border-slate-200/80 dark:border-slate-700'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">fastfood</span>
          <span>Raport Makanan &amp; Minuman</span>
        </button>
      </div>

      {/* Panel Pencarian & Filter Tanggal/Bulan/Tahun Detail */}
      <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 mb-5 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] text-primary">filter_alt</span>
            Filter Periode &amp; Pencarian Detail
          </span>
          <span className="text-xs font-bold text-primary dark:text-inverse-primary bg-primary/10 dark:bg-primary/20 px-2.5 py-1 rounded-lg">
            Periode: {getPeriodDescription(dateCriteria)}
          </span>
        </div>

        {/* Pilihan Mode Periode (Cepat & Detail Tgl/Bulan/Tahun) */}
        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">
          {PERIOD_OPTIONS.map((btn) => (
            <button
              key={btn.id}
              onClick={() => setFilter(btn.id)}
              className={`whitespace-nowrap flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs transition-all ${
                filter === btn.id
                  ? 'bg-primary text-white shadow-md shadow-primary/20'
                  : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]">{btn.icon}</span>
              {btn.label}
            </button>
          ))}
        </div>

        {/* Input Detail Tanggal / Bulan & Tahun / Rentang */}
        {filter === 'per_tanggal' && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
            <div className="flex-1">
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                Pilih Tanggal Spesifik
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full sm:w-64 px-3 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className="self-start sm:self-end px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              Tanggal Hari Ini
            </button>
          </div>
        )}

        {filter === 'per_bulan' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                Bulan
              </label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                Tahun
              </label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="all">Semua Tahun</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={String(yr)}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {filter === 'rentang' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={rangeStart}
                onChange={(e) => setRangeStart(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={rangeEnd}
                onChange={(e) => setRangeEnd(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
          </div>
        )}

        {/* Baris Pencarian Kata Kunci & Filter Jenis Transaksi */}
        <div className="flex flex-col md:flex-row gap-2.5 pt-1">
          <div className="relative flex-1">
            <span className="material-symbols-outlined text-[18px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              maxLength={100}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'rental'
                  ? 'Cari penyewa, unit PS, atau keterangan pengeluaran (mis: Listrik, Stik)...'
                  : 'Cari pelanggan, barang yang dibeli, atau nomor nota...'
              }
              className="w-full pl-9 pr-9 py-2.5 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:bg-white dark:focus:bg-slate-900 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                title="Hapus pencarian"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            )}
          </div>

          {activeTab === 'rental' ? (
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/80 dark:border-slate-800">
              {[
                { id: 'all', label: 'Semua' },
                { id: 'income', label: 'Pemasukan' },
                { id: 'expense', label: 'Pengeluaran' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRentalTypeFilter(opt.id as 'all' | 'income' | 'expense')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    rentalTypeFilter === opt.id
                      ? opt.id === 'income'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : opt.id === 'expense'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/80 dark:border-slate-800">
              {[
                { id: 'all', label: 'Semua Metode' },
                { id: 'cash', label: 'Tunai' },
                { id: 'qris', label: 'QRIS' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFnbPaymentFilter(opt.id as 'all' | 'cash' | 'qris')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    fnbPaymentFilter === opt.id
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {hasDetailFilter && (
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1 shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">restart_alt</span>
              Reset
            </button>
          )}
        </div>
      </div>

      {/* =================================================================
          TAB 1: RAPORT RENTAL
         ================================================================= */}
      {activeTab === 'rental' && (
        <>
          {/* 3 Kartu Ringkasan Rental */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden shadow-xs">
              <span className="material-symbols-outlined absolute -right-2 -bottom-2 text-[80px] text-emerald-500/10 pointer-events-none">
                trending_up
              </span>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Pemasukan Sewa Rental
              </p>
              <h3 className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">
                {formatRupiah(rentalSummary.income)}
              </h3>
            </div>

            <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden shadow-xs">
              <span className="material-symbols-outlined absolute -right-2 -bottom-2 text-[80px] text-rose-500/10 pointer-events-none">
                trending_down
              </span>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                Total Pengeluaran
              </p>
              <h3 className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400">
                {formatRupiah(rentalSummary.expense)}
              </h3>
            </div>

            <div
              className={`rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden shadow-md border ${
                rentalSummary.netProfit >= 0
                  ? 'bg-gradient-to-br from-emerald-600 to-teal-800 border-emerald-500/40 text-white'
                  : 'bg-gradient-to-br from-rose-600 to-red-800 border-rose-500/40 text-white'
              }`}
            >
              <div className="absolute -right-2 -bottom-2 opacity-15 pointer-events-none">
                <span className="material-symbols-outlined text-[80px] text-white">account_balance</span>
              </div>
              <p className="text-xs font-bold text-white/80 uppercase tracking-wider mb-1.5 relative z-10 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-white"></span>
                Laba Bersih Rental
              </p>
              <h3 className="text-2xl sm:text-3xl font-black text-white relative z-10">
                {formatRupiah(rentalSummary.netProfit)}
              </h3>
            </div>
          </div>

          {/* Grafik Tren Keuangan Rental */}
          <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-6 mb-6 shadow-xs">
            <h3 className="font-extrabold flex items-center gap-2 text-slate-900 dark:text-white text-sm sm:text-base mb-6">
              <span className="material-symbols-outlined text-primary text-[20px]">bar_chart</span>
              Analisis Tren Keuangan Rental
            </h3>

            {rentalChartData.length === 0 ? (
              <div className="h-[260px] flex items-center justify-center text-slate-400 dark:text-slate-500 text-sm">
                Belum ada data sewa atau pengeluaran pada rentang waktu ini.
              </div>
            ) : (
              <div className="h-[280px] sm:h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rentalChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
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
                      tickFormatter={(value) => `Rp ${value / 1000}k`}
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

          {/* Rincian Transaksi Rental & Pengeluaran */}
          <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs divide-y divide-slate-100 dark:divide-slate-800">
            <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
              <h3 className="font-extrabold flex items-center gap-2 text-slate-900 dark:text-white text-sm sm:text-base">
                <span className="material-symbols-outlined text-primary text-[20px]">receipt_long</span>
                Rincian Transaksi Rental &amp; Pengeluaran
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                {hasDetailFilter && (
                  <>
                    {rentalTypeFilter !== 'expense' && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                        Masuk: {formatRupiah(rentalFilteredTotals.income)}
                      </span>
                    )}
                    {rentalTypeFilter !== 'income' && (
                      <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                        Keluar: {formatRupiah(rentalFilteredTotals.expense)}
                      </span>
                    )}
                  </>
                )}
                <span className="text-slate-500 dark:text-slate-400">
                  {displayedRentalTrx.length} Transaksi
                </span>
              </div>
            </div>

            {displayedRentalTrx.length === 0 ? (
              <div className="p-10 text-center text-slate-500 dark:text-slate-400 text-sm">
                {hasDetailFilter
                  ? 'Tidak ditemukan pemasukan atau pengeluaran yang cocok dengan pencarian/filter.'
                  : 'Tidak ada transaksi rental atau pengeluaran pada periode ini.'}
              </div>
            ) : (
              displayedRentalTrx.map((trx) => (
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
                        {trx.type === 'income' ? 'sports_esports' : 'shopping_bag'}
                      </span>
                    </div>
                    <div>
                      <p className="font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-tight">
                        {trx.title}
                      </p>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex gap-2 mt-0.5">
                        <span>{trx.subtitle}</span> •{' '}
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
      )}

      {/* =================================================================
          TAB 2: RAPORT MAKANAN & MINUMAN
         ================================================================= */}
      {activeTab === 'fnb' && (
        <>
          {/* 3 Kartu Ringkasan Makanan & Minuman */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-gradient-to-br from-amber-500 to-orange-600 border border-amber-400/40 rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden shadow-md text-white">
              <span className="material-symbols-outlined absolute -right-2 -bottom-2 text-[80px] text-white/15 pointer-events-none">
                payments
              </span>
              <p className="text-xs font-bold text-white/85 uppercase tracking-wider mb-1.5 flex items-center gap-1.5 relative z-10">
                <span className="w-2 h-2 rounded-full bg-white"></span>
                Omzet Makanan &amp; Minuman
              </p>
              <h3 className="text-2xl sm:text-3xl font-black text-white relative z-10">
                {formatRupiah(fnbSummary.revenue)}
              </h3>
            </div>

            <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden shadow-xs">
              <span className="material-symbols-outlined absolute -right-2 -bottom-2 text-[80px] text-indigo-500/10 pointer-events-none">
                receipt_long
              </span>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                Total Transaksi Nota
              </p>
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                {fnbSummary.transactionCount} <span className="text-sm font-bold text-slate-400">Nota</span>
              </h3>
            </div>

            <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden shadow-xs">
              <span className="material-symbols-outlined absolute -right-2 -bottom-2 text-[80px] text-emerald-500/10 pointer-events-none">
                fastfood
              </span>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Total Produk Terjual
              </p>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">
                  {fnbSummary.totalItemsSold} <span className="text-sm font-bold text-slate-400">Item</span>
                </h3>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {fnbSummary.snackQty} Makanan • {fnbSummary.drinkQty} Minuman
                </span>
              </div>
            </div>
          </div>

          {/* Grafik Tren Penjualan Makanan & Minuman */}
          <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-6 mb-6 shadow-xs">
            <h3 className="font-extrabold flex items-center gap-2 text-slate-900 dark:text-white text-sm sm:text-base mb-6">
              <span className="material-symbols-outlined text-amber-500 text-[20px]">bar_chart</span>
              Analisis Tren Penjualan Makanan &amp; Minuman
            </h3>

            {fnbChartData.length === 0 ? (
              <div className="h-[260px] flex items-center justify-center text-slate-400 dark:text-slate-500 text-sm">
                Belum ada penjualan makanan atau minuman pada rentang waktu ini.
              </div>
            ) : (
              <div className="h-[280px] sm:h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fnbChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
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
                      tickFormatter={(value) => `Rp ${value / 1000}k`}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                    <Bar dataKey="Makanan" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={45} animationDuration={800} />
                    <Bar dataKey="Minuman" fill="#38bdf8" radius={[4, 4, 0, 0]} maxBarSize={45} animationDuration={800} />
                    {hasOtherFnbCategory && (
                      <Bar dataKey="Lainnya" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={45} animationDuration={800} />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Rekap Produk Terjual (Ringkasan Barang) */}
          {productRecap.length > 0 && (
            <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 mb-6 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-extrabold flex items-center gap-2 text-slate-900 dark:text-white text-sm sm:text-base">
                  <span className="material-symbols-outlined text-amber-500 text-[20px]">inventory_2</span>
                  Rekap Barang Terjual
                </h3>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {productRecap.length} Jenis Produk
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {productRecap.map((prod, idx) => (
                  <div
                    key={`${prod.name}-${idx}`}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                        {prod.name}
                      </p>
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase mt-1 ${
                          prod.category === 'drink'
                            ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {prod.category === 'drink' ? 'Minuman' : 'Makanan'}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-black text-xs sm:text-sm text-emerald-600 dark:text-emerald-400">
                        {formatRupiah(prod.revenue)}
                      </p>
                      <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        {prod.qty} terjual
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Rincian Transaksi Pembelian Makanan & Minuman (Per Pelanggan + Detail Barang) */}
          <div className="bg-white dark:bg-[#131d38] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-extrabold flex items-center gap-2 text-slate-900 dark:text-white text-sm sm:text-base">
                <span className="material-symbols-outlined text-amber-500 text-[20px]">receipt_long</span>
                Rincian Pembelian Pelanggan
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                {hasDetailFilter && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                    Total Cocok: {formatRupiah(fnbMatchedTotal)}
                  </span>
                )}
                <span className="text-slate-500 dark:text-slate-400">
                  {displayedFnbSales.length} Nota
                </span>
              </div>
            </div>

            {displayedFnbSales.length === 0 ? (
              <div className="p-10 text-center text-slate-500 dark:text-slate-400 text-sm">
                {hasDetailFilter
                  ? 'Tidak ditemukan transaksi yang cocok dengan pencarian/filter.'
                  : 'Tidak ada transaksi makanan & minuman pada periode ini.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {displayedFnbSales.map((sale) => {
                  const totalQty = sale.items.reduce((sum, i) => sum + i.quantity, 0);
                  return (
                    <div
                      key={sale.id}
                      className="p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      {/* Header Nota / Pelanggan */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[20px]">storefront</span>
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-tight truncate">
                                {sale.customer_name}
                              </p>
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {sale.payment_method}
                              </span>
                            </div>
                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                              {sale.invoice_no} • {totalQty} item •{' '}
                              {sale.date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-black text-sm sm:text-base text-emerald-600 dark:text-emerald-400">
                            + {formatRupiah(sale.total_price)}
                          </p>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold">
                            {sale.date.toLocaleDateString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                      </div>

                      {/* Rincian Barang yang Dibeli Pelanggan */}
                      <div className="mt-3 ml-0 sm:ml-13 bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 rounded-xl p-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                          Barang yang dibeli:
                        </p>
                        {sale.items.length === 0 ? (
                          <p className="text-xs text-slate-400 italic">Rincian barang tidak tercatat.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {sale.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between text-xs gap-2 py-1 border-b last:border-b-0 border-slate-200/60 dark:border-slate-800/80"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                      item.product_category === 'drink'
                                        ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                    }`}
                                  >
                                    {item.product_category === 'drink' ? 'Minuman' : 'Makanan'}
                                  </span>
                                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                    {item.product_name}
                                  </span>
                                  <span className="text-slate-500 dark:text-slate-400 shrink-0">
                                    ({item.quantity}x @ {formatRupiah(item.price)})
                                  </span>
                                </div>
                                <span className="font-bold text-slate-900 dark:text-white shrink-0">
                                  {formatRupiah(item.subtotal)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
