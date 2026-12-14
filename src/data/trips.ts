import type { SupabaseClient } from '@supabase/supabase-js';

import { MAX_DESTINATION_LENGTH, normalizeDestination } from '@/data/destinations';
import { buildStops, saveTripStops, tripLabel, type TripStop } from '@/data/tripStops';
import { isValidCalendarDate } from '@/lib/calendar';
import { formatDateRange } from '@/lib/dateFormat';
import { currencyExponent } from '@/lib/money';
import { isPastTrip, localIsoDate } from '@/lib/tripStatus';
import type { Database } from '@/types/database';

export { isValidCalendarDate };

type TripRow = Database['public']['Tables']['trips']['Row'];

/**
 * F7 core journey #1: create a trip and record its creator as the owning member. Status is not a
 * collected input — no screen has ever exposed a status choice (the schema migration leaves
 * "who/what sets status" as an OPEN DECISION) — so it defaults to 'planning', the most literal
 * reading for a trip that was just created and hasn't started.
 */
export const NEW_TRIP_STATUS = 'planning' as const;

export type CreateTripInput = {
  /** A suggested name or anything the person typed (src/data/destinations.ts). */
  destination: string;
  /**
   * ISO 'YYYY-MM-DD'. Product decision reversed (2026-11-29): both dates are now REQUIRED on Create
   * Trip — the earlier 2026-11-28 "dates are optional" decision no longer applies to new trips (see
   * validateCreateTripInput below). The live schema still allows null here
   * (supabase/migrations/20261128000100_trips_optional_dates.sql, applied 2026-11-28) — that migration
   * is NOT being reverted, because the live dev project already has one real trip (Paris) saved with
   * no dates, and a NOT NULL constraint cannot be reapplied without that existing row satisfying it
   * first. See docs/product/phase-1-production-readiness.md for the full reasoning. The net effect:
   * dates are enforced at the application layer only, for new trips; existing dateless trips (Paris)
   * remain valid and must keep displaying safely (see src/lib/dateFormat.ts).
   */
  startDate: string;
  endDate: string;
  /** Raw text from the budget field. Blank means "no budget" — trips.budget_allocated_minor already
   * defaults to 0 in the live schema, so this needs no migration. */
  budgetAmount: string;
  /** ISO 4217 code from src/data/currencies.ts's curated list. */
  currency: string;
  /** The backup plan shown in the Plan B banner. Only Edit trip has this field; blank removes it. */
  planB?: string;
  /** The destination's country, when the suggestion list doesn't know it and the person chose one. */
  country?: string | null;
  /** More cities after the destination, in order. */
  extraStops?: TripStop[];
  /** Nights in the destination (the first city), if given. */
  firstNights?: number | null;
};

/** Matches the database rule (supabase/migrations/20261207000000_trip_plan_b_length.sql). */
export const MAX_PLAN_B_LENGTH = 500;

export type CreateTripFieldErrors = {
  destination?: string;
  startDate?: string;
  endDate?: string;
  budgetAmount?: string;
  planB?: string;
};

/** Pure, no network. Field-level errors only for what's actually wrong; valid fields are omitted. */
export function validateCreateTripInput(input: CreateTripInput): CreateTripFieldErrors | null {
  const errors: CreateTripFieldErrors = {};
  if (!input.destination.trim()) {
    errors.destination = 'Select a destination.';
  } else if (Array.from(normalizeDestination(input.destination)).length > MAX_DESTINATION_LENGTH) {
    errors.destination = `Use ${MAX_DESTINATION_LENGTH} characters or fewer.`;
  }

  // Dates are required for new trips (product decision reversed 2026-11-29 — see CreateTripInput's
  // own comment on why the schema itself stays nullable regardless, because of the existing Paris
  // trip). A blank field is now its own error, distinct from an invalid one.
  if (!input.startDate.trim()) {
    errors.startDate = 'Select a start date.';
  } else if (!isValidCalendarDate(input.startDate)) {
    errors.startDate = 'Enter a valid date (YYYY-MM-DD).';
  }
  if (!input.endDate.trim()) {
    errors.endDate = 'Select an end date.';
  } else if (!isValidCalendarDate(input.endDate)) {
    errors.endDate = 'Enter a valid date (YYYY-MM-DD).';
  }
  if (!errors.startDate && !errors.endDate && input.endDate < input.startDate) {
    errors.endDate = 'End date must be on or after the start date.';
  }

  if (input.budgetAmount.trim()) {
    const amount = Number(input.budgetAmount);
    if (!Number.isFinite(amount) || amount < 0) errors.budgetAmount = 'Enter a valid amount.';
  }

  // Counted by character, as the database does, so an emoji counts once.
  if (Array.from(input.planB?.trim() ?? '').length > MAX_PLAN_B_LENGTH) errors.planB = `Use ${MAX_PLAN_B_LENGTH} characters or fewer.`;

  return Object.keys(errors).length > 0 ? errors : null;
}

/** Converts the raw budget text to minor units for the given currency; null means "omit the field
 * entirely" so the database's own default (0) applies, rather than writing an explicit 0. */
function toBudgetAllocatedMinor(budgetAmount: string, currency: string): number | null {
  const trimmed = budgetAmount.trim();
  if (!trimmed) return null;
  return Math.round(Number(trimmed) * 10 ** currencyExponent(currency));
}

/**
 * Creates a trip owned by `ownerId`, then records that same user as a trip_members row so every
 * membership-gated policy elsewhere (itinerary/budget/documents/checklist reads) sees them as a
 * member immediately. This is two sequential inserts, not one transaction — the Supabase client API
 * has no multi-table transaction primitive, and a database trigger was explicitly ruled out as a
 * workaround for this journey. If the second insert fails, the first is compensated by deleting the
 * just-created trip (the owner can always delete their own trip, per the existing
 * "trip owner can modify their trips" RLS policy), so a failed create never leaves an orphaned,
 * unusable trip row behind.
 *
 * Requires `public.trip_members` to have an insert policy letting an owner add themselves — see
 * supabase/migrations/20261128000000_trip_members_owner_insert_policy.sql (applied 2026-11-28,
 * verified directly against the live dev project: the policy's `with_check` matches this file exactly).
 */
export async function createTrip(
  supabase: SupabaseClient<Database>,
  ownerId: string,
  input: CreateTripInput,
): Promise<TripRow> {
  const budgetAllocatedMinor = toBudgetAllocatedMinor(input.budgetAmount, input.currency);

  // validateCreateTripInput now requires both dates before submission is allowed, so this should
  // never actually see a blank value in normal use — kept defensively so a blank still becomes a
  // real null (the `date` column rejects '' as malformed) rather than a confusing database error,
  // for any caller that bypasses validation (as some of this file's own tests deliberately do).
  const startDate = input.startDate.trim() ? input.startDate : null;
  const endDate = input.endDate.trim() ? input.endDate : null;

  const { data: trip, error: tripError } = await supabase
    .from('trips')
    .insert({
      owner_id: ownerId,
      destination: normalizeDestination(input.destination),
      start_date: startDate,
      end_date: endDate,
      status: NEW_TRIP_STATUS,
      currency: input.currency,
      ...(budgetAllocatedMinor !== null ? { budget_allocated_minor: budgetAllocatedMinor } : {}),
    })
    .select()
    .single();
  if (tripError) throw tripError;

  const { error: memberError } = await supabase
    .from('trip_members')
    .insert({ trip_id: trip.id, user_id: ownerId, role: 'owner' });

  if (memberError) {
    const { error: cleanupError } = await supabase.from('trips').delete().eq('id', trip.id);
    if (cleanupError) {
      console.warn('Failed to clean up an orphaned trip after a failed membership insert:', cleanupError);
    }
    throw memberError;
  }

  // Only a trip with several cities, or a country the list doesn't know, has anything to save; otherwise the
  // destination is the one stop.
  const stops = buildStops(input.destination, input.country, input.extraStops, input.firstNights);
  if (input.country != null || stops.length > 1) {
    try {
      await saveTripStops(supabase, trip.id, stops);
    } catch (stopsError) {
      const { error: cleanupError } = await supabase.from('trips').delete().eq('id', trip.id);
      if (cleanupError) console.warn('Failed to clean up a trip after its stops failed to save:', cleanupError);
      throw stopsError;
    }
    return { ...trip, destination_label: stops.length > 1 ? tripLabel(stops) : null };
  }

  return trip;
}

export type TripsListItem = { id: string; destination: string; /** Several stops: the name to show (e.g. Vietnam). The destination still picks the photo. */ title?: string; dateRange: string; /** Over: its photo stays black and white. */ past?: boolean };

/** Pure — maps already-fetched trip rows to the Trips tab's minimal list-item shape (id, destination,
 * formatted date range). Used to tell "no trips yet" apart from a populated list. */
export function assembleTripsListItems(trips: readonly TripRow[], locale: string, today: string = localIsoDate()): readonly TripsListItem[] {
  return trips.map((t) => ({
    id: t.id,
    destination: t.destination,
    ...(t.destination_label ? { title: t.destination_label } : {}),
    dateRange: formatDateRange(t.start_date, t.end_date, locale),
    ...(isPastTrip(t, today) ? { past: true } : {}),
  }));
}

/**
 * Every trip the signed-in user is a member of, any status. Requires a live Supabase project — same
 * embedded-resource filter pattern as fetchHomeData (src/data/home.ts), UNVERIFIED without one.
 */
export async function fetchUserTrips(supabase: SupabaseClient<Database>, userId: string): Promise<readonly TripRow[]> {
  const { data, error } = await supabase.from('trips').select('*, trip_members!inner(user_id)').eq('trip_members.user_id', userId);
  if (error) throw error;
  return data ?? [];
}
