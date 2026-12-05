/** Clock arithmetic for the time picker. Times are stored and passed around as 24-hour 'HH:MM'. */

export type Period = 'AM' | 'PM';
export type ClockTime = { hour: number; minute: number; period: Period };

const TIME_24H = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** "8:05" → "08:05"; returns null for anything that isn't a 24-hour time. */
export function normalizeTime(value: string): string | null {
  const match = TIME_24H.exec(value.trim());
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : null;
}

/** "20:30" → 8, 30, PM. Null for anything that isn't a time. */
export function toClockTime(value: string): ClockTime | null {
  const time = normalizeTime(value);
  if (!time) return null;
  const [hours, minute] = time.split(':').map(Number);
  return { hour: hours % 12 || 12, minute, period: hours < 12 ? 'AM' : 'PM' };
}

/** 12 AM is midnight ("00:00") and 12 PM is noon ("12:00"). */
export function fromClockTime({ hour, minute, period }: ClockTime): string {
  const hours = (hour % 12) + (period === 'PM' ? 12 : 0);
  return `${String(hours).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
