'use client';

import { useEffect, useState } from 'react';
import type { Unit, ActiveRental } from '@/types';
import { formatRupiah, calculateTimeLeft, formatMySQLDateTime, parseDate } from '@/lib/utils';
import { sanitizeDigitsInput, sanitizePositiveInt, sanitizeText } from '@/lib/sanitize';

export default function DashboardPage() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [activeRentals, setActiveRentals] = useState<Record<string, ActiveRental>>({});
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Modal State & Form Sewa Baru
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('628');
  const [duration, setDuration] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      const [unitsRes, rentalsRes] = await Promise.all([
        fetch('/api/units'),
        fetch('/api/rentals?status=active'),
      ]);

      const unitsJson = await unitsRes.json();
      const rentalsJson = await rentalsRes.json();

      if (unitsJson.success && unitsJson.data) {
        setUnits(unitsJson.data);
      }

      if (rentalsJson.success && rentalsJson.data) {
        const rentalsMap: Record<string, ActiveRental> = {};
        rentalsJson.data.forEach((rental: any) => {
          rentalsMap[String(rental.unit_id)] = rental;
        });
        setActiveRentals(rentalsMap);
      }
    } catch (err) {
      console.error('Gagal mengambil data dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const timerInterval = setInterval(() => setCurrentTime(new Date()), 1000);
    const dataInterval = setInterval(fetchData, 5000);

    return () => {
      clearInterval(timerInterval);
      clearInterval(dataInterval);
    };
  }, []);

  const openModalSewa = (unit: Unit) => {
    setSelectedUnit(unit);
    setIsModalOpen(true);
  };

  const closeModalSewa = () => {
    setIsModalOpen(false);
    setSelectedUnit(null);
    setCustomerName('');
    setCustomerPhone('628');
    setDuration(1);
  };

  const handleSewa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUnit) return;

    const cleanName = sanitizeText(customerName, { maxLength: 100, fallback: 'Penyewa' });
    const cleanPhone = sanitizeDigitsInput(customerPhone, 20);
    const cleanDuration = sanitizePositiveInt(duration, { min: 1, max: 72 });
    if (!cleanDuration) {
      alert('Durasi sewa harus antara 1 sampai 72 jam.');
      return;
    }

    setIsSubmitting(true);

    const startTime = new Date();
    const endTime = new Date(startTime.getTime() + cleanDuration * 60 * 60 * 1000);
    const totalPrice = cleanDuration * selectedUnit.hourly_rate;

    try {
      const res = await fetch('/api/rentals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          unit_id: selectedUnit.id,
          customer_name: cleanName,
          customer_phone: cleanPhone,
          start_time: formatMySQLDateTime(startTime),
          end_time: formatMySQLDateTime(endTime),
          total_price: totalPrice,
        }),
      });

      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal menyimpan transaksi');

      closeModalSewa();
      fetchData();
    } catch (error: any) {
      alert('Gagal menyimpan transaksi: ' + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelesaikan = async (rentalId: number | string, unitId: number | string) => {
    const confirm = window.confirm('Selesaikan sewa ini?');
    if (!confirm) return;
    try {
      const res = await fetch('/api/rentals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'complete',
          rentalId,
          unitId,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal menyelesaikan sewa');
      fetchData();
    } catch (error: any) {
      alert('Gagal menyelesaikan transaksi: ' + error.message);
    }
  };

  const handleTambahJam = async (rental: ActiveRental, unitRate: number) => {
    const jamTambahanStr = window.prompt('Berapa jam ingin ditambah?', '1');
    if (!jamTambahanStr) return;
    const jamTambahan = sanitizePositiveInt(jamTambahanStr, { min: 1, max: 72 });
    if (jamTambahan === null) return alert('Input tidak valid (minimal 1 jam, maksimal 72 jam)');

    try {
      const currentEndTime = parseDate(rental.end_time);
      // Jika waktu sewa sebelumnya sudah habis, hitung perpanjangan mulai dari sekarang
      const baseTime = !isNaN(currentEndTime.getTime()) && currentEndTime.getTime() > Date.now()
        ? currentEndTime
        : new Date();
      const newEndTime = new Date(baseTime.getTime() + jamTambahan * 60 * 60 * 1000);
      const newTotalPrice = rental.total_price + (jamTambahan * unitRate);

      const res = await fetch('/api/rentals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'extend',
          rentalId: rental.id,
          end_time: formatMySQLDateTime(newEndTime),
          total_price: newTotalPrice,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal menambah jam');
      fetchData();
    } catch (error: any) {
      alert('Gagal menambah jam: ' + error.message);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex justify-center items-center h-64 font-bold text-slate-500">
        Memuat data kasir...
      </div>
    );
  }

  return (
    <>
      <style>{`
        .timer-glow { text-shadow: 0 0 15px rgba(239, 68, 68, 0.7); animation: pulse-glow 2s infinite alternate; }
        @keyframes pulse-glow { from { text-shadow: 0 0 10px rgba(239, 68, 68, 0.5); } to { text-shadow: 0 0 20px rgba(239, 68, 68, 0.9); } }
        .dot-pulse { animation: dot-beat 1.5s infinite; }
        @keyframes dot-beat { 0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); } 70% { transform: scale(1); box-shadow: 0 0 0 6px rgba(239, 68, 68, 0); } 100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); } }
      `}</style>

      {/* Header Info */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-3 mt-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-3xl">point_of_sale</span>
            Dashboard Kasir
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Kelola unit PlayStation yang aktif disewa, siap main, atau dalam servis.
          </p>
        </div>
      </div>

      {/* Unit Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {units.map((unit) => {
          const activeRental = activeRentals[unit.id];
          const isTimeUp = activeRental ? calculateTimeLeft(activeRental.end_time, currentTime) === '00:00:00' : false;

          // 1. RENDER UNIT DISEWA (IN_USE)
          if (unit.status === 'in_use' && activeRental) {
            return (
              <div
                key={unit.id}
                className="bg-white dark:bg-[#131d38] rounded-2xl p-4 sm:p-5 border border-rose-200 dark:border-rose-900/60 shadow-md relative overflow-hidden group flex flex-col justify-between"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-rose-500/5 to-transparent pointer-events-none"></div>
                <div className="absolute top-0 left-0 w-1.5 h-full bg-rose-500"></div>

                <div className="flex justify-between items-start mb-3 relative z-10">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 dot-pulse"></span>
                      <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-tight">
                        {unit.name}
                      </h2>
                    </div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {unit.type}
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider">
                      Penyewa
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-[130px]">
                      {activeRental.customer_name}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center py-5 relative z-10 my-1 bg-slate-50/50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-slate-800/80">
                  <div className={`text-4xl sm:text-5xl font-black tabular-nums tracking-tight ${isTimeUp ? 'text-rose-600 animate-pulse' : 'text-rose-600 dark:text-rose-400 timer-glow'}`}>
                    {calculateTimeLeft(activeRental.end_time, currentTime)}
                  </div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                    {isTimeUp ? '⚠️ WAKTU HABIS' : 'Sisa Waktu Sewa'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 mt-4 relative z-10">
                  <button
                    onClick={() => handleTambahJam(activeRental, unit.hourly_rate)}
                    className="flex items-center justify-center gap-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">add</span> Tambah Jam
                  </button>
                  <button
                    onClick={() => handleSelesaikan(activeRental.id, unit.id)}
                    className="flex items-center justify-center gap-1 bg-rose-600 hover:bg-rose-700 text-white py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-colors shadow-xs"
                  >
                    <span className="material-symbols-outlined text-[18px]">stop_circle</span> Selesai
                  </button>
                </div>
              </div>
            );
          }

          // 2. RENDER UNIT RUSAK (MAINTENANCE)
          if (unit.status === 'maintenance') {
            return (
              <div
                key={unit.id}
                className="bg-amber-50/60 dark:bg-[#191e30] rounded-2xl p-4 sm:p-5 border border-amber-300/70 dark:border-amber-800/50 shadow-xs relative flex flex-col justify-between opacity-85"
              >
                <div className="absolute top-0 left-0 w-1.5 h-full bg-amber-500 rounded-l-2xl"></div>
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                      <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-tight">
                        {unit.name}
                      </h2>
                    </div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                      {unit.type}
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider">
                      Status
                    </p>
                    <p className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase">
                      Servis
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center py-6 my-2 bg-amber-100/40 dark:bg-amber-950/20 rounded-xl border border-amber-200/60 dark:border-amber-800/30">
                  <span className="material-symbols-outlined text-4xl text-amber-500 mb-1">build_circle</span>
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-300 text-center">
                    Unit Sedang Diperbaiki<br />(Tidak Bisa Disewa)
                  </p>
                </div>

                <div className="mt-4">
                  <button
                    disabled
                    className="w-full flex items-center justify-center gap-1.5 bg-slate-200/60 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500 py-2.5 rounded-xl font-bold text-xs cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-[18px]">block</span> Unit Nonaktif
                  </button>
                </div>
              </div>
            );
          }

          // 3. RENDER UNIT TERSEDIA (AVAILABLE)
          return (
            <div
              key={unit.id}
              className="bg-white dark:bg-[#131d38] rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs relative group hover:border-primary/50 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div className="absolute top-0 left-0 w-1.5 h-full bg-emerald-500 rounded-l-2xl"></div>
              <div className="flex justify-between items-start mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-tight">
                      {unit.name}
                    </h2>
                  </div>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {unit.type}
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider">
                    Status
                  </p>
                  <p className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                    Tersedia
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center py-5 my-2 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-slate-800/80">
                <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  {formatRupiah(unit.hourly_rate)}
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 ml-1">/jam</span>
                </p>
              </div>

              <div className="mt-4">
                <button
                  onClick={() => openModalSewa(unit)}
                  className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary-container text-white py-3 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-md active:scale-98"
                >
                  <span className="material-symbols-outlined text-[18px]">add_circle</span> Input Sewa
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Input Sewa Modal */}
      {isModalOpen && selectedUnit && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4 sm:p-0 animate-[fade-in_0.2s_ease-out]">
          <div className="bg-white dark:bg-[#0f1a36] w-full sm:w-[420px] rounded-2xl p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-[slide-up_0.3s_ease-out] text-slate-900 dark:text-white">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                Sewa: {selectedUnit.name}
              </h3>
              <button
                onClick={closeModalSewa}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            
            <form onSubmit={handleSewa} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Penyewa
                </label>
                <input
                  required
                  maxLength={100}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                  placeholder="Contoh: Budi Santoso"
                  type="text"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nomor WhatsApp
                </label>
                <input
                  required
                  maxLength={20}
                  inputMode="numeric"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(sanitizeDigitsInput(e.target.value, 20))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                  placeholder="628..."
                  type="tel"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Durasi Sewa (Jam)
                </label>
                <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => setDuration(Math.max(1, duration - 1))}
                    className="px-4 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border-r border-slate-300 dark:border-slate-700 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">remove</span>
                  </button>
                  <input
                    readOnly
                    value={duration}
                    className="w-full text-center py-3 bg-transparent border-none text-base font-extrabold text-slate-900 dark:text-white focus:outline-none"
                    type="number"
                  />
                  <button
                    type="button"
                    onClick={() => setDuration(duration + 1)}
                    className="px-4 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border-l border-slate-300 dark:border-slate-700 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">add</span>
                  </button>
                </div>
              </div>
              
              <div className="bg-slate-100 dark:bg-slate-800/80 rounded-xl p-3.5 flex justify-between items-center border border-slate-200 dark:border-slate-700">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Total Tarif:</span>
                <span className="text-xl font-black text-primary dark:text-inverse-primary">
                  {formatRupiah(duration * selectedUnit.hourly_rate)}
                </span>
              </div>
              
              <div className="mt-6 flex gap-2">
                <button
                  type="button"
                  onClick={closeModalSewa}
                  className="flex-1 py-3 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-3 px-4 rounded-xl bg-primary hover:bg-primary-container text-white font-extrabold text-xs shadow-md transition-all active:scale-98"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Mulai Main'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}