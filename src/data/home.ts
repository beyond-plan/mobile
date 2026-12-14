import type { SupabaseClient } from '@supabase/supabase-js';

import { spentByTrip } from '@/data/expenses';
import { getPhotoUrl } from '@/data/profile';
import type { HomeNextTrip, HomeScreenProps, HomeTrip } from '@/features/home/HomeScreen';
import { formatDateRange, formatDurationLabel } from '@/lib/dateFormat';
import { statusDisplay } from '@/lib/statusDisplay';
import { effectiveTripStatus, hasTripEnded, isPastTrip } from '@/lib/tripStatus';
import type { Database } from '@/types/database';

type TripRow = Database['public']['Tables']['trips']['Row'];
type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export type HomeSourceData = {
  profile: ProfileRow;
  /** A link to the profile photo, when there is one. */
  photoUrl?: string | null;
  /** Every trip the signed-in user is a member of, any status. */
  trips: readonly TripRow[];
  /** Every expense on those trips; "spent" is their sum. */
  expenses: readonly { trip_id: string; amount_minor: number }[];
};

function toHomeTrip(row: TripRow, locale: string, today: string): HomeTrip {
  return {
    id: row.id,
    destination: row.destination,
    ...(row.destination_label ? { title: row.destination_label } : {}),
    dateRange: formatDateRange(row.start_date, row.end_date, locale),
    status: statusDisplay(effectiveTripStatus(row, today)),
    ...(isPastTrip(row, today) ? { past: true } : {}),
  };
}

/** A trip without a start date (only the dev project's grandfathered Paris trip) sorts last. */
function compareByStartDate(a: TripRow, b: TripRow): number {
  if (a.start_date === null && b.start_date === null) return 0;
  if (a.start_date === null) return 1;
  if (b.start_date === null) return -1;
  return a.start_date.localeCompare(b.start_date);
}

/** Trips that still lie ahead or are under way: not ended and not marked completed. */
function openTrips(trips: readonly TripRow[], today: string): TripRow[] {
  return trips.filter((t) => !hasTripEnded(t, today) && effectiveTripStatus(t, today) !== 'completed');
}

/**
 * Next trip (user decision 2026-12-03): the earliest-starting trip that hasn't ended, whatever its
 * status — so a newly created (Planning) trip shows up here.
 */
function pickNextTrip(trips: readonly TripRow[], today: string): TripRow | null {
  return [...openTrips(trips, today)].sort(compareByStartDate)[0] ?? null;
}

/** How far off a trip that hasn't ended is. Both dates are plain YYYY-MM-DD calendar dates. */
function countdownLabel(startDate: string, today: string): string {
  const days = Math.round((Date.parse(startDate) - Date.parse(today)) / 86_400_000);
  if (days <= 0) return 'Happening now';
  return days === 1 ? 'Tomorrow' : `In ${days} days`;
}

/**
 * Pure — maps already-fetched rows to HomeScreen's props. `today` is YYYY-MM-DD (see
 * `localIsoDate`), passed in so status and next-trip logic are testable.
 */
export function assembleHomeProps(
  data: HomeSourceData,
  locale: string,
  today: string,
): Omit<HomeScreenProps, 'onOpenItinerary' | 'onPlanTrip' | 'onOpenTrip'> {
  const { profile, trips } = data;
  const spent = spentByTrip(data.expenses);
  const next = pickNextTrip(trips, today);

  const nextTrip: HomeNextTrip | null = next
    ? {
        id: next.id,
        destination: next.destination,
        ...(next.destination_label ? { title: next.destination_label } : {}),
        dateRange: formatDateRange(next.start_date, next.end_date, locale),
        durationLabel: formatDurationLabel(next.start_date, next.end_date),
        ...(next.start_date ? { countdownLabel: countdownLabel(next.start_date, today) } : {}),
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
      actualMinor: sameCurrency.reduce((sum, t) => sum + (spent.get(t.id) ?? 0), 0),
      allocatedMinor: sameCurrency.reduce((sum, t) => sum + t.budget_allocated_minor, 0),
      currency,
      ...(sameCurrency.length < trips.length ? { otherCurrencyTrips: trips.length - sameCurrency.length } : {}),
    };
  }

  return {
    locale,
    greetingName: profile.display_name,
    avatarUrl: data.photoUrl ?? null,
    upcomingTripCount: openTrips(trips, today).length,
    nextTrip,
    trips: [...trips].sort(compareByStartDate).map((t) => toHomeTrip(t, locale, today)),
    globalBudget,
  };
}

/** Same `trip_members!inner` membership filter as `fetchUserTrips` (src/data/trips.ts). */
export async function fetchHomeData(supabase: SupabaseClient<Database>, userId: string): Promise<HomeSourceData> {
  const [profileResult, tripsResult, expensesResult] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase.from('trips').select('*, trip_members!inner(user_id)').eq('trip_members.user_id', userId),
    // Row-level security already limits this to expenses on the user's trips.
    supabase.from('expenses').select('trip_id, amount_minor'),
  ]);
  if (profileResult.error) throw profileResult.error;
  if (tripsResult.error) throw tripsResult.error;
  if (expensesResult.error) throw expensesResult.error;
  const photoUrl = await getPhotoUrl(supabase, profileResult.data.avatar_path);
  return { profile: profileResult.data, photoUrl, trips: tripsResult.data ?? [], expenses: expensesResult.data ?? [] };
}
