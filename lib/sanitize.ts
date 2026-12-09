const MYSQL_INT_MAX = 2147483647;

export interface SanitizeTextOptions {
  maxLength?: number;
  fallback?: string;
}

/**
 * Membersihkan input teks dari karakter kontrol, tag HTML, dan spasi berlebih.
 */
export function sanitizeText(value: unknown, options: SanitizeTextOptions = {}): string {
  const { maxLength = 255, fallback = '' } = options;
  if (typeof value !== 'string') return fallback;

  let cleaned = value
    .replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (maxLength > 0 && cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength).trim();
  }

  return cleaned || fallback;
}

/**
 * Membersihkan nomor telepon sehingga hanya berisi digit (maksimal 20 digit).
 */
export function sanitizePhone(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const digits = String(value).replace(/\D/g, '').slice(0, 20);
  return digits.length > 0 ? digits : null;
}

/**
 * Helper input UI untuk memastikan field hanya menerima digit.
 */
export function sanitizeDigitsInput(value: string, maxLength = 20): string {
  return value.replace(/\D/g, '').slice(0, maxLength);
}

/**
 * Memvalidasi dan memparsing bilangan bulat dalam rentang aman MySQL INT.
 */
export function sanitizePositiveInt(
  value: unknown,
  options: { min?: number; max?: number } = {}
): number | null {
  const { min = 0, max = MYSQL_INT_MAX } = options;
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'boolean') return null;

  const num = typeof value === 'string' ? Number(value.trim()) : Number(value);
  if (!Number.isFinite(num)) return null;

  const intVal = Math.floor(num);
  if (intVal < min || intVal > max) return null;

  return intVal;
}

/**
 * Memvalidasi ID numerik positif (>= 1).
 */
export function sanitizeId(value: unknown): number | null {
  return sanitizePositiveInt(value, { min: 1, max: MYSQL_INT_MAX });
}

/**
 * Memvalidasi nilai terhadap daftar enum yang diizinkan.
 */
export function sanitizeEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback?: T
): T | null {
  if (typeof value !== 'string') return fallback ?? null;
  const trimmed = value.trim() as T;
  if (allowed.includes(trimmed)) return trimmed;
  return fallback ?? null;
}

/**
 * Memvalidasi URL gambar agar hanya menerima path upload lokal yang aman atau URL HTTP/HTTPS.
 */
export function sanitizeImageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!cleaned || cleaned.length > 255) return null;

  if (cleaned.startsWith('/uploads/')) {
    if (cleaned.includes('..') || cleaned.includes('\\')) return null;
    return cleaned;
  }

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 255);
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Mengamankan wildcard karakter khusus pada query SQL LIKE.
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Mengamankan nilai sel CSV dari risiko CSV/Formula Injection.
 */
export function sanitizeCsvCell(value: string | number): string {
  const str = String(value ?? '').replace(/[\r\n]+/g, ' ');
  const neutralized = /^[=+\-@\t]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
