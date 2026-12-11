import type { TripStatus } from '@/types/database';

type DatedTrip = { status: string; start_date: string | null; end_date: string | null };

/** Today as YYYY-MM-DD in the device's local time zone; trip dates are plain calendar dates. */
export function localIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Status rule (user decision 2026-12-03): dates decide Active and Completed; otherwise the stored
 * status stands. Planning vs Upcoming can't come from dates (the approved Home reference shows both
 * with complete dates), so those remain whatever is stored. A trip without both dates keeps its
 * stored status.
 */
export function effectiveTripStatus(trip: DatedTrip, today: string): TripStatus {
  if (trip.start_date && trip.end_date) {
    if (trip.end_date < today) return 'completed';
    if (trip.start_date <= today) return 'active';
  }
  return trip.status as TripStatus; // the DB check constraint limits this to TripStatus's values
}

/** A trip that is over: photos for these are shown in black and white, upcoming and current ones in colour. */
export function isPastTrip(trip: DatedTrip, today: string): boolean {
  return effectiveTripStatus(trip, today) === 'completed';
}

/** True once a trip's end date is in the past. A trip with no end date never counts as ended. */
export function hasTripEnded(trip: DatedTrip, today: string): boolean {
  return trip.end_date !== null && trip.end_date < today;
}
