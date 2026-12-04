/**
 * Derives the display strings the screens already expect (e.g. "Jun 10 – Jun 20", "10 Days", "Tue")
 * from stored dates, instead of storing those strings. Dates are Postgres `date` values (YYYY-MM-DD,
 * no time component); parsing them as UTC avoids the day shifting under a non-UTC local timezone.
 */

function parseDateOnly(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

/**
 * "Jun 10" style, month name before day number. Built by hand (not `Intl.DateTimeFormat`'s default
 * `{month, day}` ordering) because that ordering is locale-dependent — under 'en-IN' it produces
 * "10 Jun", which does not match the month-first style shown in every approved reference screenshot.
 * The month NAME is still localized via Intl; only the token order is fixed.
 */
function formatMonthDay(date: Date, locale: string): string {
  const month = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(date);
  return `${month} ${date.getUTCDate()}`;
}

/**
 * e.g. "Jun 10 – Jun 20", matching every approved reference's separator and date style. Dates are
 * optional (product decision, 2026-11-28 — supabase/migrations/20261128000100_trips_optional_dates.sql,
 * applied the same day). No approved reference shows a trip with a missing date, so the partial/no-date
 * copy below is an undesigned placeholder, flagged rather than silently invented as final: confirm
 * before treating "From Jun 10" / "Until Jun 20" / "Dates not set" as approved copy.
 */
export function formatDateRange(startISO: string | null, endISO: string | null, locale: string): string {
  if (startISO && endISO) return `${formatMonthDay(parseDateOnly(startISO), locale)} – ${formatMonthDay(parseDateOnly(endISO), locale)}`;
  if (startISO) return `From ${formatMonthDay(parseDateOnly(startISO), locale)}`;
  if (endISO) return `Until ${formatMonthDay(parseDateOnly(endISO), locale)}`;
  return 'Dates not set';
}

/**
 * e.g. "10 Days" for Jun 10 – Jun 20 (exclusive day count: end − start, not inclusive). Matches the
 * approved Home/Trip Overview fixture value exactly; an inclusive count would read "11 Days". Returns
 * null — not a guessed string — when either date is missing, since a duration genuinely can't be
 * computed from one date alone; callers omit the duration rather than show a fabricated value.
 */
export function formatDurationLabel(startISO: string | null, endISO: string | null): string | null {
  if (!startISO || !endISO) return null;
  const days = Math.round((parseDateOnly(endISO).getTime() - parseDateOnly(startISO).getTime()) / 86_400_000);
  return `${days} Day${days === 1 ? '' : 's'}`;
}

/** e.g. "Tue" for the Itinerary day selector. */
export function formatWeekday(dateISO: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(parseDateOnly(dateISO));
}

/** e.g. "Jun 10" for the Itinerary day selector. */
export function formatShortDate(dateISO: string, locale: string): string {
  return formatMonthDay(parseDateOnly(dateISO), locale);
}

/** e.g. "08:00 AM" for an Itinerary activity, from a Postgres `time` value ("08:00:00"). */
export function formatTimeOfDay(time: string, locale: string): string {
  const [hours, minutes] = time.split(':');
  const d = new Date(Date.UTC(2000, 0, 1, Number(hours), Number(minutes)));
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(d);
}

/** e.g. "Jun 10, 2026", for a date field, where the year matters. */
export function formatDateWithYear(dateISO: string, locale: string): string {
  const date = parseDateOnly(dateISO);
  return `${formatMonthDay(date, locale)}, ${date.getUTCFullYear()}`;
}

/** e.g. "June 2026", the calendar's heading, from 'YYYY-MM'. */
export function formatMonthTitle(month: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parseDateOnly(`${month}-01`));
}

/** e.g. "Wednesday, 10 June 2026", how a calendar day is read aloud. */
export function formatSpokenDate(dateISO: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parseDateOnly(dateISO));
}
