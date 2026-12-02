import type { SupabaseClient } from '@supabase/supabase-js';

import type { HomeNextTrip, HomeScreenProps, HomeTrip } from '@/features/home/HomeScreen';
import { formatDateRange, formatDurationLabel } from '@/lib/dateFormat';
import { statusDisplay } from '@/lib/statusDisplay';
import type { Database, TripStatus } from '@/types/database';

type TripRow = Database['public']['Tables']['trips']['Row'];
type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export type HomeSourceData = {
  profile: ProfileRow;
  /** Every trip the signed-in user is a member of, any status. */
  trips: readonly TripRow[];
};

function toHomeTrip(row: TripRow, locale: string): HomeTrip {
  return {
    id: row.id,
    destination: row.destination,
    dateRange: formatDateRange(row.start_date, row.end_date, locale),
    status: statusDisplay(row.status as TripStatus), // the DB check constraint already limits this to TripStatus's values
  };
}

/**
 * OPEN DECISION: no screen or spec states the "next trip" rule explicitly. Proposed here as the
 * earliest-starting trip with status 'upcoming' or 'active' ('planning'/'completed' trips are never
 * the next trip). Confirm before relying on this.
 *
 * Dates are optional (2026-11-28); a trip with no start_date has no evidenced position in "earliest
 * first", so it sorts after every dated candidate rather than first (which `''.localeCompare` would
 * otherwise produce) — flagged the same way as the rule above, not a given.
 */
function compareByStartDate(a: TripRow, b: TripRow): number {
  if (a.start_date === null && b.start_date === null) return 0;
  if (a.start_date === null) return 1;
  if (b.start_date === null) return -1;
  return a.start_date.localeCompare(b.start_date);
}

function pickNextTrip(trips: readonly TripRow[]): TripRow | null {
  const candidates = trips.filter((t) => t.status === 'upcoming' || t.status === 'active');
  if (candidates.length === 0) return null;
  return [...candidates].sort(compareByStartDate)[0];
}

/** Pure — maps already-fetched rows to HomeScreen's props. Unit-tested without a live project. */
export function assembleHomeProps(data: HomeSourceData, locale: string): Omit<HomeScreenProps, 'onOpenItinerary'> {
  const { profile, trips } = data;
  const next = pickNextTrip(trips);

  const nextTrip: HomeNextTrip | null = next
    ? {
        id: next.id,
        destination: next.destination,
        dateRange: formatDateRange(next.start_date, next.end_date, locale),
        durationLabel: formatDurationLabel(next.start_date, next.end_date),
      }
    : null;

  // OPEN DECISION: summing budget across trips assumes one shared currency. Trips whose currency
  // differs from the first trip's are EXCLUDED here rather than summed across currencies (which would
  // silently produce a wrong total), pending a real multi-currency rule.
  let globalBudget: HomeScreenProps['globalBudget'] = null;
  if (trips.length > 0) {
    const currency = trips[0].currency;
    const sameCurrency = trips.filter((t) => t.currency === currency);
    globalBudget = {
      actualMinor: sameCurrency.reduce((sum, t) => sum + t.budget_actual_minor, 0),
      allocatedMinor: sameCurrency.reduce((sum, t) => sum + t.budget_allocated_minor, 0),
      currency,
    };
  }

  return {
    locale,
    greetingName: profile.display_name,
    upcomingTripCount: trips.filter((t) => t.status === 'upcoming' || t.status === 'active').length,
    nextTrip,
    trips: trips.map((t) => toHomeTrip(t, locale)),
    globalBudget,
  };
}

/**
 * Requires a live Supabase project — UNVERIFIED, there is none yet (see supabase/README.md). The
 * embedded-resource filter (`trip_members.user_id`) follows PostgREST's documented syntax for
 * filtering on an inner-joined table; re-check it against the real API once a project exists.
 */
export async function fetchHomeData(supabase: SupabaseClient<Database>, userId: string): Promise<HomeSourceData> {
  const [profileResult, tripsResult] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase.from('trips').select('*, trip_members!inner(user_id)').eq('trip_members.user_id', userId),
  ]);
  if (profileResult.error) throw profileResult.error;
  if (tripsResult.error) throw tripsResult.error;
  return { profile: profileResult.data, trips: tripsResult.data ?? [] };
}
