/** The numbers at the top of Profile, worked out from the person's trips. */
import type { SupabaseClient } from '@supabase/supabase-js';

import { buildTrailStamps, type StampStop, type StampTrip } from '@/data/trailStamps';
import { fetchVisitedPlaces, type VisitedPlace } from '@/data/visitedPlaces';
import type { Database } from '@/types/database';

export type ProfileStats = {
  trips: number;
  /** Countries and cities of finished trips: the same figures as Trail Stamps. */
  countries: number;
  cities: number;
  daysAway: number;
  /** Flags of the most recent countries, for the Trail Stamps card. */
  flags: string[];
};

const DAY = 24 * 60 * 60 * 1000;
const parse = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/**
 * trips: every trip you're on. countries and cities: places of trips that have ended (Trail Stamps). daysAway: days
 * of trips already under way or finished, counting both the first and last day, and only up to today.
 */
export function computeProfileStats(rows: readonly StampTrip[], stops: readonly StampStop[], today: string, places: readonly VisitedPlace[] = []): ProfileStats {
  const now = parse(today);
  let daysAway = 0;
  for (const r of rows) {
    if (!r.start_date || !r.end_date) continue;
    const start = parse(r.start_date);
    const end = Math.min(parse(r.end_date), now);
    if (Number.isNaN(start) || Number.isNaN(end) || start > now || end < start) continue;
    daysAway += Math.round((end - start) / DAY) + 1;
  }
  const trail = buildTrailStamps(rows, stops, today, places);
  return {
    trips: rows.length,
    countries: trail.countries,
    cities: trail.cities,
    daysAway,
    flags: trail.stamps.flatMap((s) => (s.flag ? [s.flag] : [])).slice(0, 5),
  };
}

export async function fetchProfileStats(supabase: SupabaseClient<Database>, today: string): Promise<ProfileStats> {
  const [trips, stops] = await Promise.all([
    supabase.from('trips').select('id, destination, destination_label, start_date, end_date, status'),
    supabase.from('trip_stops').select('trip_id, city, country, nights, position').order('position'),
  ]);
  if (trips.error) throw trips.error;
  const places = await fetchVisitedPlaces(supabase).catch(() => []);
  return computeProfileStats(trips.data ?? [], stops.error ? [] : (stops.data ?? []), today, places);
}
