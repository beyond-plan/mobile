import type { SupabaseClient } from '@supabase/supabase-js';
import type { ImageSourcePropType } from 'react-native';

import type { TripChecklist, TripOverviewScreenProps } from '@/features/trip-overview/TripOverviewScreen';
import { formatDateRange, formatDurationLabel } from '@/lib/dateFormat';
import { statusDisplay } from '@/lib/statusDisplay';
import type { Database, TripStatus } from '@/types/database';

type TripRow = Database['public']['Tables']['trips']['Row'];
type ChecklistItemRow = Database['public']['Tables']['checklist_items']['Row'];

export type TripOverviewSourceData = {
  trip: TripRow;
  itineraryActivityCount: number;
  travellerCount: number;
  documentCount: number;
  checklistItems: readonly ChecklistItemRow[];
  /**
   * Weather is NOT Supabase data (see supabase/migrations/20261108120000_init_schema.sql) — it is a
   * live external source. Passed in by the caller, who is responsible for fetching it separately; null
   * when unavailable (the screen already renders without a weather block in that case).
   */
  weather: { tempC: number; location: string } | null;
};

/** Pure — maps already-fetched rows to TripOverviewScreen's props. Unit-tested without a live project. */
export function assembleTripOverviewProps(data: TripOverviewSourceData, locale: string): Omit<TripOverviewScreenProps, 'onBack'> {
  const { trip, itineraryActivityCount, travellerCount, documentCount, checklistItems, weather } = data;

  const checklist: TripChecklist | null =
    checklistItems.length > 0
      ? { completed: checklistItems.filter((i) => i.is_completed).length, total: checklistItems.length }
      : null;

  // The prototype-only reference crop (assets/images/switzerland-trip-overview-reference-crop.png) is
  // never used here: it is a local, bundled sample asset, not production data. A real hero photo only
  // ever comes from trip.hero_image_url.
  const heroImageSource: ImageSourcePropType | undefined = trip.hero_image_url ? { uri: trip.hero_image_url } : undefined;

  return {
    locale,
    destination: trip.destination,
    heroImageSource,
    dateRange: formatDateRange(trip.start_date, trip.end_date, locale),
    durationLabel: formatDurationLabel(trip.start_date, trip.end_date),
    status: statusDisplay(trip.status as TripStatus), // the DB check constraint already limits this to TripStatus's values
    essentials: {
      itinerary: { activityCount: itineraryActivityCount },
      budget: { actualMinor: trip.budget_actual_minor, allocatedMinor: trip.budget_allocated_minor, currency: trip.currency },
      travellers: { memberCount: travellerCount },
      documents: { itemCount: documentCount },
    },
    checklist,
    weather,
    planB: trip.plan_b_body ? { title: 'Plan B', body: trip.plan_b_body } : null,
  };
}

/** The shape `fetchTripOverviewData`'s embedded-resource select returns, beyond plain TripRow columns
 * — supabase-js can't infer this from a dynamic select string, so it's asserted explicitly below. */
type TripWithEmbeds = TripRow & {
  documents: { id: string }[] | null;
  trip_members: { user_id: string }[] | null;
  checklist_items: ChecklistItemRow[] | null;
  itinerary_days: { itinerary_activities: { id: string }[] | null }[] | null;
};

/**
 * Requires a live Supabase project — UNVERIFIED, there is none yet (see supabase/README.md). Does NOT
 * fetch weather; pass it in separately (see TripOverviewSourceData).
 *
 * One request with embedded resources, not five separate ones (changed 2026-11-29). Measured via
 * `EXPLAIN ANALYZE` against the live dev project (see docs/product/phase-1-production-readiness.md
 * §10 for the exact numbers and the fuller investigation): each of the five original queries executed
 * in well under 1ms — the real cost was network round-trip overhead repeated five times, not query
 * time, and it was not the dominant bottleneck found either way. Counts come from each embedded
 * array's length (fetching only the minimal `id`/`user_id` column for the count-only embeds) rather
 * than PostgREST's newer aggregate-in-embed syntax, to stay on long-documented, unambiguous embedding
 * behavior that doesn't depend on this project's exact PostgREST version. Not yet Verified (dev): the
 * response shape hasn't been confirmed against a real authenticated session (no test account exists).
 */
export async function fetchTripOverviewData(
  supabase: SupabaseClient<Database>,
  tripId: string,
  weather: { tempC: number; location: string } | null,
): Promise<TripOverviewSourceData> {
  const { data, error } = await supabase
    .from('trips')
    .select('*, documents(id), trip_members(user_id), checklist_items(*), itinerary_days(itinerary_activities(id))')
    .eq('id', tripId)
    .single();
  if (error) throw error;

  const trip = data as TripWithEmbeds;
  const itineraryActivityCount = (trip.itinerary_days ?? []).reduce(
    (sum, day) => sum + (day.itinerary_activities?.length ?? 0),
    0,
  );

  return {
    trip,
    itineraryActivityCount,
    travellerCount: trip.trip_members?.length ?? 0,
    documentCount: trip.documents?.length ?? 0,
    checklistItems: trip.checklist_items ?? [],
    weather,
  };
}
