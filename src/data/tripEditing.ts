/**
 * Editing and deleting a trip (owner only; user decisions 2026-12-04). The database already limits
 * both to the owner ("trip owner can modify their trips"), so no migration is involved.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { destinationCountry, normalizeDestination } from '@/data/destinations';
import { DOCUMENTS_BUCKET } from '@/data/documents';
import type { CreateTripInput } from '@/data/trips';
import { buildStops, saveTripStops } from '@/data/tripStops';
import { formatShortDate } from '@/lib/dateFormat';
import { currencyExponent } from '@/lib/money';
import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

type DayWithActivities = { id: string; date: string; itinerary_activities: { id: string }[] | null };

export type TripEditSource = {
  id: string;
  ownerId: string;
  /** The saved values, as the form shows them. Dates are blank for a trip saved without them. */
  input: CreateTripInput;
  /** True with expenses or repayments. The currency is then locked: changing it wouldn't convert their amounts. */
  hasExpenses: boolean;
  /** Members other than the owner. */
  otherTravellerCount: number;
};

export const CURRENCY_LOCKED_MESSAGE = "The currency can't be changed because this trip has expenses.";

/** A change that was refused to protect data already on the trip. Nothing has been saved. */
export class TripUpdateBlockedError extends Error {
  constructor(
    readonly field: 'dates' | 'currency',
    message: string,
  ) {
    super(message);
    this.name = 'TripUpdateBlockedError';
  }
}

function toAmountText(minor: number, currency: string): string {
  return minor > 0 ? String(minor / 10 ** currencyExponent(currency)) : '';
}

export async function fetchTripEditData(supabase: Client, tripId: string): Promise<TripEditSource> {
  const { data, error } = await supabase
    .from('trips')
    .select('id, owner_id, destination, start_date, end_date, currency, budget_allocated_minor, plan_b_body, trip_members(user_id), expenses(id), repayments(id), trip_stops(city, country, nights, position)')
    .eq('id', tripId)
    .single();
  if (error) throw error;

  return {
    id: data.id,
    ownerId: data.owner_id,
    input: {
      destination: data.destination,
      startDate: data.start_date ?? '',
      endDate: data.end_date ?? '',
      budgetAmount: toAmountText(data.budget_allocated_minor, data.currency),
      currency: data.currency,
      planB: data.plan_b_body ?? '',
      ...stopFields(data.destination, data.trip_stops ?? []),
    },
    hasExpenses: (data.expenses ?? []).length + (data.repayments ?? []).length > 0,
    otherTravellerCount: (data.trip_members ?? []).filter((m) => m.user_id !== data.owner_id).length,
  };
}

/** The form's country and extra cities from the stored stops (the first stop is the destination itself). */
function stopFields(destination: string, rows: readonly { city: string; country: string | null; nights?: number | null; position: number }[]): Pick<CreateTripInput, 'country' | 'extraStops' | 'firstNights'> {
  const stops = [...rows].sort((a, b) => a.position - b.position);
  const first = stops[0];
  return {
    country: first && destinationCountry(destination) === null ? first.country : null,
    firstNights: first?.nights ?? null,
    extraStops: stops.slice(1).map((s) => ({ city: s.city, country: s.country, nights: s.nights ?? null })),
  };
}

function isOutside(date: string, input: CreateTripInput): boolean {
  return date < input.startDate || date > input.endDate;
}

/**
 * Saves changes to a trip. `input` must already have passed validateCreateTripInput.
 *
 * Reads the trip's days and expenses again just before saving, so something another traveller added
 * while the form was open is still protected:
 *   - dates that would leave activities outside the trip are refused (nothing is deleted);
 *   - a new currency is refused once there are expenses.
 * Itinerary days left outside the new dates with no activities are removed afterwards.
 */
export async function updateTrip(supabase: Client, tripId: string, input: CreateTripInput, locale: string): Promise<void> {
  const current = await supabase
    .from('trips')
    .select('currency, expenses(id), repayments(id), itinerary_days(id, date, itinerary_activities(id))')
    .eq('id', tripId)
    .single();
  if (current.error) throw current.error;

  const money = (current.data.expenses ?? []).length + (current.data.repayments ?? []).length;
  if (input.currency !== current.data.currency && money > 0) {
    throw new TripUpdateBlockedError('currency', CURRENCY_LOCKED_MESSAGE);
  }

  const outside = ((current.data.itinerary_days ?? []) as DayWithActivities[]).filter((d) => isOutside(d.date, input));
  const busy = outside.filter((d) => (d.itinerary_activities ?? []).length > 0).sort((a, b) => a.date.localeCompare(b.date));
  if (busy.length > 0) {
    const dates = busy.map((d) => formatShortDate(d.date, locale)).join(', ');
    throw new TripUpdateBlockedError(
      'dates',
      `There are activities on ${dates}, outside these dates. Move or delete them in the itinerary first.`,
    );
  }

  const budgetMinor = Math.round(Number(input.budgetAmount.trim() || 0) * 10 ** currencyExponent(input.currency));
  const { data, error } = await supabase
    .from('trips')
    .update({
      destination: normalizeDestination(input.destination),
      start_date: input.startDate,
      end_date: input.endDate,
      currency: input.currency,
      budget_allocated_minor: budgetMinor,
      ...(input.planB === undefined ? {} : { plan_b_body: input.planB.trim() || null }),
    })
    .eq('id', tripId)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Trip not found or not editable.');

  // Only the Edit trip form sends the stops; tests and other callers that don't leave them as they are.
  if (input.extraStops !== undefined) {
    await saveTripStops(supabase, tripId, buildStops(input.destination, input.country, input.extraStops, input.firstNights));
  }

  if (outside.length > 0) {
    // The trip is already saved, so a failure here only leaves an empty day behind.
    const removed = await supabase
      .from('itinerary_days')
      .delete()
      .in('id', outside.map((d) => d.id));
    if (removed.error) console.warn('Failed to remove empty days outside the new trip dates:', removed.error);
  }
}

/**
 * Permanently deletes a trip for everyone on it. The database removes the itinerary, expenses,
 * checklist, document records, members and invite link with it; stored files can only be removed
 * through the Storage API, so that happens first. Ownership is checked before touching any file:
 * otherwise someone who isn't the owner could remove their own uploads and then fail to delete the trip.
 * If removing files fails, the trip is untouched and the person can try again.
 */
export async function deleteTrip(supabase: Client, userId: string, tripId: string): Promise<void> {
  const trip = await supabase.from('trips').select('owner_id, documents(storage_path)').eq('id', tripId).single();
  if (trip.error) throw trip.error;
  if (trip.data.owner_id !== userId) throw new Error("Only the Trail Captain can delete this trip.");

  const paths = (trip.data.documents ?? []).map((d) => d.storage_path);
  if (paths.length > 0) {
    const removed = await supabase.storage.from(DOCUMENTS_BUCKET).remove(paths);
    if (removed.error) throw removed.error;
  }

  const { data, error } = await supabase.from('trips').delete().eq('id', tripId).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Trip not found or not deletable.');
}
