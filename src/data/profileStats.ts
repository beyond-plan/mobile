/** The numbers at the top of Profile, worked out from the person's trips. */
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

export type ProfileStats = { trips: number; places: number; daysAway: number };

type TripDates = { destination: string; start_date: string | null; end_date: string | null };

const DAY = 24 * 60 * 60 * 1000;
const parse = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/**
 * trips: every trip you're on. places: different destinations. daysAway: days of trips already under way
 * or finished, counting both the first and last day, and only up to today.
 */
export function computeProfileStats(rows: readonly TripDates[], today: string): ProfileStats {
  const now = parse(today);
  let daysAway = 0;
  for (const r of rows) {
    if (!r.start_date || !r.end_date) continue;
    const start = parse(r.start_date);
    const end = Math.min(parse(r.end_date), now);
    if (Number.isNaN(start) || Number.isNaN(end) || start > now || end < start) continue;
    daysAway += Math.round((end - start) / DAY) + 1;
  }
  return {
    trips: rows.length,
    places: new Set(rows.map((r) => r.destination.trim().toLowerCase())).size,
    daysAway,
  };
}

export async function fetchProfileStats(supabase: SupabaseClient<Database>, today: string): Promise<ProfileStats> {
  const { data, error } = await supabase.from('trips').select('destination, start_date, end_date');
  if (error) throw error;
  return computeProfileStats(data ?? [], today);
}
