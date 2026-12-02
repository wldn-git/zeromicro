const WIB_TIMEZONE = 'Asia/Jakarta';

const wibDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: WIB_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Mengembalikan tanggal lokal WIB dalam format YYYY-MM-DD.
 * Menghindari new Date().toISOString().slice(0, 10) yang berbasis UTC.
 */
export function toWibDateString(date: Date = new Date()): string {
  return wibDateFormatter.format(date);
}

/**
 * Mengubah string YYYY-MM-DD menjadi epoch UTC tengah malam untuk aritmetika kalender murni.
 */
function parseDateUtcMidnight(dateStr: string): number {
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!year || !month || !day) {
    throw new Error(`Format tanggal tidak valid: ${dateStr}`);
  }
  return Date.UTC(year, month - 1, day);
}

function formatUtcMidnightDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Menambah atau mengurangi hari pada tanggal YYYY-MM-DD secara presisi.
 */
export function addDaysWib(dateStr: string, deltaDays: number): string {
  const ms = parseDateUtcMidnight(dateStr);
  return formatUtcMidnightDate(ms + deltaDays * 86_400_000);
}

/**
 * Mengembalikan indeks hari dalam seminggu dengan Senin = 0 .. Minggu = 6.
 */
export function getDayIndexMonday0(dateStr: string): number {
  const ms = parseDateUtcMidnight(dateStr);
  const utcDay = new Date(ms).getUTCDay(); // 0 = Min, 1 = Sen, ... 6 = Sab
  return (utcDay + 6) % 7;
}

/**
 * Mengembalikan tanggal Senin (awal minggu siklus tantangan) untuk tanggal WIB tertentu.
 */
export function getWeekStartMondayWib(dateStr: string): string {
  const offset = getDayIndexMonday0(dateStr);
  return addDaysWib(dateStr, -offset);
}

/**
 * Mengembalikan 7 tanggal YYYY-MM-DD berurutan dari Senin sampai Minggu.
 */
export function getWeekDaysWib(weekStartMonday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysWib(weekStartMonday, i));
}

export const DAY_LABELS_ID = [
  'Sen',
  'Sel',
  'Rab',
  'Kam',
  'Jum',
  'Sab',
  'Min',
] as const;
