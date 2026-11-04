/**
 * Format angka ke format mata uang Rupiah (contoh: Rp 15.000)
 */
export function formatRupiah(amount: number): string {
  return `Rp ${(Number(amount) || 0).toLocaleString('id-ID')}`;
}

/**
 * Parse string tanggal (MySQL DATETIME / ISO) menjadi objek Date secara aman dan kompatibel
 */
export function parseDate(dateOrStr: Date | string): Date {
  if (dateOrStr instanceof Date) return dateOrStr;
  if (!dateOrStr) return new Date();
  const normalized = typeof dateOrStr === 'string' && dateOrStr.includes(' ') && !dateOrStr.includes('T')
    ? dateOrStr.replace(' ', 'T')
    : dateOrStr;
  return new Date(normalized);
}

/**
 * Format Date ke format MySQL DATETIME (YYYY-MM-DD HH:mm:ss) menggunakan waktu lokal
 */
export function formatMySQLDateTime(dateOrIso: Date | string): string {
  if (!dateOrIso) return '';
  const d = parseDate(dateOrIso);
  if (isNaN(d.getTime())) return '';

  const pad = (n: number) => n.toString().padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const date = pad(d.getDate());
  const hours = pad(d.getHours());
  const mins = pad(d.getMinutes());
  const secs = pad(d.getSeconds());

  return `${year}-${month}-${date} ${hours}:${mins}:${secs}`;
}

/**
 * Format tanggal ke format lokal Indonesia (contoh: 24 Oktober 2026, 14:00)
 */
export function formatIndoDateTime(dateOrIso: Date | string): string {
  if (!dateOrIso) return '-';
  const d = parseDate(dateOrIso);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Hitung sisa waktu sewa dalam format HH:mm:ss
 */
export function calculateTimeLeft(endTimeString: string, currentTime: Date = new Date()): string {
  if (!endTimeString) return '00:00:00';
  const endTime = parseDate(endTimeString).getTime();
  const now = currentTime.getTime();

  if (isNaN(endTime)) return '00:00:00';

  const difference = endTime - now;

  if (difference <= 0) return '00:00:00';

  const totalSeconds = Math.floor(difference / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}
