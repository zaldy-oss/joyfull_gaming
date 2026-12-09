'use client';

import { useEffect, useState } from 'react';
import type { Unit, UnitType, UnitStatus } from '@/types';
import { formatRupiah } from '@/lib/utils';
import { sanitizePositiveInt, sanitizeText } from '@/lib/sanitize';

export default function UnitsPage() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);

  // State Modal Tambah
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('PS4');
  const [hourlyRate, setHourlyRate] = useState<number | ''>(8000);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // State Modal Edit
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | string>('');
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState('PS4');
  const [editHourlyRate, setEditHourlyRate] = useState<number | ''>(8000);
  const [editStatus, setEditStatus] = useState<UnitStatus>('available');

  const fetchUnits = async () => {
    try {
      const res = await fetch('/api/units');
      const json = await res.json();
      if (json.success && json.data) {
        setUnits(json.data);
      }
    } catch (err) {
      console.error('Gagal mengambil data unit:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUnits();
    const interval = setInterval(fetchUnits, 5000);
    return () => clearInterval(interval);
  }, []);

  const toggleModal = () => setIsModalOpen(!isModalOpen);
  const closeEditModal = () => setIsEditModalOpen(false);

  const openEditModal = (unit: Unit) => {
    setEditId(unit.id);
    setEditName(unit.name);
    setEditType(unit.type);
    setEditHourlyRate(unit.hourly_rate);
    setEditStatus(unit.status);
    setIsEditModalOpen(true);
  };

  const handleTambahUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(name, { maxLength: 100 });
    const cleanRate = sanitizePositiveInt(hourlyRate === '' ? 0 : hourlyRate, { min: 0 });
    if (!cleanName) return alert('Nama unit tidak boleh kosong.');
    if (cleanRate === null) return alert('Tarif per jam tidak valid.');

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/units', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          type,
          hourly_rate: cleanRate,
          status: 'available',
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal menambah unit');
      toggleModal();
      setName(''); setType('PS4'); setHourlyRate(8000);
    } catch (error: any) {
      alert('Gagal menambah unit: ' + error.message);
    } finally {
      setIsSubmitting(false);
      fetchUnits();
    }
  };

  const handleUpdateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(editName, { maxLength: 100 });
    const cleanRate = sanitizePositiveInt(editHourlyRate === '' ? 0 : editHourlyRate, { min: 0 });
    if (!cleanName) return alert('Nama unit tidak boleh kosong.');
    if (cleanRate === null) return alert('Tarif per jam tidak valid.');

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/units', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editId,
          name: cleanName,
          type: editType,
          hourly_rate: cleanRate,
          status: editStatus,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal mengupdate unit');
      closeEditModal();
    } catch (error: any) {
      alert('Gagal mengupdate unit: ' + error.message);
    } finally {
      setIsSubmitting(false);
      fetchUnits();
    }
  };

  const handleHapusUnit = async (unit: Unit) => {
    if (unit.status === 'in_use') {
      alert(`Unit "${unit.name}" sedang digunakan untuk sewa aktif. Selesaikan sewa di Dashboard Kasir terlebih dahulu.`);
      return;
    }
    const confirm = window.confirm(`Yakin ingin menghapus ${unit.name}?`);
    if (!confirm) return;
    try {
      const res = await fetch(`/api/units?id=${unit.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal menghapus unit');
    } catch (error: any) {
      alert(error.message || 'Gagal menghapus unit.');
    } finally {
      fetchUnits();
    }
  };

  if (loading) {
    return <div className="p-8 text-center font-bold text-slate-500">Memuat inventaris unit...</div>;
  }

  return (
    <>
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-3 mt-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-3xl">videogame_asset</span>
            Data Unit
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Kelola inventaris PlayStation, tarif per jam, dan kondisi mesin.
          </p>
        </div>
        <button
          onClick={toggleModal}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-primary hover:bg-primary-container text-white px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md transition-all active:scale-95"
        >
          <span className="material-symbols-outlined text-[18px]">add_circle</span>
          <span>Tambah Unit Baru</span>
        </button>
      </div>

      {/* Inventory List */}
      <div className="flex flex-col gap-3 sm:gap-4">
        {units.length === 0 ? (
          <div className="bg-white dark:bg-[#131d38] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-slate-500 dark:text-slate-400">
            Belum ada unit yang terdaftar. Klik &quot;Tambah Unit Baru&quot; di atas.
          </div>
        ) : (
          units.map((unit) => {
            let statusColor = '';
            let statusDotColor = '';
            let statusText = '';
            
            if (unit.status === 'available') {
              statusColor = 'text-emerald-600 dark:text-emerald-400';
              statusDotColor = 'bg-emerald-500';
              statusText = 'Ready (Tersedia)';
            } else if (unit.status === 'in_use') {
              statusColor = 'text-primary dark:text-inverse-primary';
              statusDotColor = 'bg-primary animate-pulse';
              statusText = 'Sedang Disewa';
            } else {
              statusColor = 'text-amber-600 dark:text-amber-400';
              statusDotColor = 'bg-amber-500';
              statusText = 'Servis / Rusak';
            }

            const isVIP = unit.name.toLowerCase().includes('vip');

            return (
              <div
                key={unit.id}
                className="bg-white dark:bg-[#131d38] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xs hover:border-primary/40 hover:shadow-sm transition-all"
              >
                {/* Info Kiri */}
                <div className="flex items-center gap-3.5 w-full md:w-auto">
                  <div
                    className={`w-12 h-12 rounded-xl ${
                      unit.status === 'maintenance'
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                        : 'bg-primary/10 dark:bg-primary/20 text-primary dark:text-inverse-primary'
                    } flex items-center justify-center shrink-0`}
                  >
                    <span className="material-symbols-outlined text-2xl">
                      {unit.status === 'maintenance' ? 'build' : 'sports_esports'}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                      {unit.name}
                    </h3>
                    <div className="flex gap-2 mt-1">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold">
                        {unit.type}
                      </span>
                      {isVIP && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-bold">
                          VIP Room
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Info Kanan (Tarif, Status, Aksi) */}
                <div className="flex flex-row items-center justify-between md:justify-end gap-4 md:gap-8 w-full md:w-auto border-t md:border-t-0 pt-3 md:pt-0 border-slate-100 dark:border-slate-800">
                  <div className="flex flex-col">
                    <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                      Tarif / Jam
                    </span>
                    <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      {formatRupiah(unit.hourly_rate)}
                    </span>
                  </div>

                  <div className="flex flex-col min-w-[130px]">
                    <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                      Status
                    </span>
                    <span className={`flex items-center gap-1.5 ${statusColor} text-xs sm:text-sm font-bold`}>
                      <span className={`w-2 h-2 rounded-full ${statusDotColor}`}></span>
                      {statusText}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 ml-auto md:ml-0">
                    <button
                      onClick={() => openEditModal(unit)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors shadow-xs"
                      title="Edit Unit"
                    >
                      <span className="material-symbols-outlined text-[18px]">edit</span>
                    </button>
                    <button
                      onClick={() => handleHapusUnit(unit)}
                      disabled={unit.status === 'in_use'}
                      className={`p-2 rounded-xl transition-colors shadow-xs ${
                        unit.status === 'in_use'
                          ? 'bg-slate-100 dark:bg-slate-800/60 text-slate-300 dark:text-slate-600 cursor-not-allowed'
                          : 'bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900 text-rose-600 dark:text-rose-400'
                      }`}
                      title={unit.status === 'in_use' ? 'Unit sedang disewa (tidak bisa dihapus)' : 'Hapus Unit'}
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal Tambah Unit */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-[fade-in_0.2s_ease-out]">
          <div className="bg-white dark:bg-[#0f1a36] w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 animate-[scale-in_0.2s_ease-out] text-slate-900 dark:text-white">
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Tambah Unit Baru</h3>
              <button
                onClick={toggleModal}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleTambahUnit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Nama Unit</label>
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                  placeholder="Contoh: PS4 - 05"
                  type="text"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tipe Konsol</label>
                <select
                  required
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-colors"
                >
                  <option value="PS3">PlayStation 3</option>
                  <option value="PS4">PlayStation 4</option>
                  <option value="PS5">PlayStation 5</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tarif per Jam (Rp)</label>
                <input
                  required
                  min={0}
                  value={hourlyRate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHourlyRate(val === '' ? '' : Math.max(0, parseInt(val) || 0));
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                  placeholder="8000"
                  type="number"
                />
              </div>
              <div className="mt-6 flex gap-2">
                <button
                  type="button"
                  onClick={toggleModal}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-container text-white font-extrabold text-xs shadow-md transition-all active:scale-98"
                >
                  Simpan Unit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Unit */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-[fade-in_0.2s_ease-out]">
          <div className="bg-white dark:bg-[#0f1a36] w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 animate-[scale-in_0.2s_ease-out] text-slate-900 dark:text-white">
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Edit Unit</h3>
              <button
                onClick={closeEditModal}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            
            <form onSubmit={handleUpdateUnit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Nama Unit</label>
                <input
                  required
                  maxLength={100}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                  type="text"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tipe</label>
                  <select
                    required
                    value={editType}
                    onChange={(e) => setEditType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-colors"
                  >
                    <option value="PS3">PS 3</option>
                    <option value="PS4">PS 4</option>
                    <option value="PS5">PS 5</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tarif / Jam</label>
                  <input
                    required
                    min={0}
                    value={editHourlyRate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditHourlyRate(val === '' ? '' : Math.max(0, parseInt(val) || 0));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                    type="number"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Kondisi / Status Unit</label>
                <select
                  required
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-colors"
                >
                  <option value="available">🟢 Tersedia (Ready)</option>
                  <option value="in_use" disabled>🔵 Sedang Disewa</option>
                  <option value="maintenance">🟠 Servis / Rusak (Maintenance)</option>
                </select>
              </div>
              
              <div className="mt-6 flex gap-2">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-container text-white font-extrabold text-xs shadow-md transition-all active:scale-98"
                >
                  Update Unit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}