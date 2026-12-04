import type { SupabaseClient } from '@supabase/supabase-js';

import { spentByDate } from '@/data/expenses';
import { isValidCalendarDate } from '@/data/trips';
import type { ActivityKind, ItineraryActivity, ItineraryDay, ItineraryScreenProps } from '@/features/itinerary/ItineraryScreen';
import { formatDateRange, formatShortDate, formatTimeOfDay, formatWeekday } from '@/lib/dateFormat';
import { percentFloor } from '@/lib/money';
import type { Database } from '@/types/database';

type TripRow = Database['public']['Tables']['trips']['Row'];
type DayRow = Database['public']['Tables']['itinerary_days']['Row'];
type ActivityRow = Database['public']['Tables']['itinerary_activities']['Row'];

export type ItinerarySourceData = {
  trip: TripRow;
  days: readonly DayRow[];
  /** Every activity for every day above; grouped by day_id in assembleItineraryProps. */
  activities: readonly ActivityRow[];
  /** The trip's expenses; a day's spent amount is the sum of those dated that day. */
  expenses: readonly { spent_on: string; amount_minor: number }[];
};

function toActivity(row: ActivityRow, locale: string): ItineraryActivity {
  return {
    id: row.id,
    time: formatTimeOfDay(row.time, locale),
    title: row.title,
    subtitle: row.subtitle ?? undefined,
    kind: row.kind as ActivityKind, // the DB check constraint already limits this to ActivityKind's values
  };
}

/** Pure — maps already-fetched rows to ItineraryScreen's props. Unit-tested without a live project. */
export function assembleItineraryProps(
  data: ItinerarySourceData,
  locale: string,
): Omit<ItineraryScreenProps, 'onBack' | 'onAddActivity' | 'onOpenActivity'> {
  const { trip, days, activities } = data;
  const spentOn = spentByDate(data.expenses);
  const sortedDays = [...days].sort((a, b) => a.date.localeCompare(b.date));

  const mappedDays: ItineraryDay[] = sortedDays.map((day) => {
    // Time order first, so an activity added later at an earlier time still lands in place.
    const dayActivities = activities
      .filter((a) => a.day_id === day.id)
      .sort((a, b) => a.time.localeCompare(b.time) || a.position - b.position)
      .map((a) => toActivity(a, locale));

    // The day budget card shows only for a day that has a budget; spent comes from that day's expenses.
    const daySpent = spentOn.get(day.date) ?? 0;
    const budget =
      day.day_budget_minor != null
        ? {
            dayBudgetMinor: day.day_budget_minor,
            remainingMinor: day.day_budget_minor - daySpent,
            spentPercent: percentFloor(daySpent, day.day_budget_minor),
            currency: trip.currency,
          }
        : null;

    return {
      key: day.id,
      weekday: formatWeekday(day.date, locale),
      date: formatShortDate(day.date, locale),
      isoDate: day.date,
      budget,
      activities: dayActivities,
    };
  });

  // OPEN DECISION: no spec states which day opens first. Proposed: the earliest day (sortedDays[0]),
  // matching every existing fixture (always the first/only populated day). Confirm if "today's date"
  // should take precedence when the itinerary spans the current date.
  const initialDayKey = mappedDays[0]?.key ?? '';

  return {
    locale,
    days: mappedDays,
    initialDayKey,
    planB: trip.plan_b_body ? { title: 'Plan B', body: trip.plan_b_body } : null,
  };
}

export async function fetchItineraryData(supabase: SupabaseClient<Database>, tripId: string): Promise<ItinerarySourceData> {
  const [tripResult, daysResult, expensesResult] = await Promise.all([
    supabase.from('trips').select('*').eq('id', tripId).single(),
    supabase.from('itinerary_days').select('*').eq('trip_id', tripId),
    supabase.from('expenses').select('spent_on, amount_minor').eq('trip_id', tripId),
  ]);
  if (tripResult.error) throw tripResult.error;
  if (daysResult.error) throw daysResult.error;
  if (expensesResult.error) throw expensesResult.error;
  const days = daysResult.data ?? [];
  const expenses = expensesResult.data ?? [];
  // No days means no activities; skip the query rather than send an empty `in` filter.
  if (days.length === 0) return { trip: tripResult.data, days, activities: [], expenses };

  const activitiesResult = await supabase
    .from('itinerary_activities')
    .select('*')
    .in(
      'day_id',
      days.map((d) => d.id),
    );
  if (activitiesResult.error) throw activitiesResult.error;

  return { trip: tripResult.data, days, activities: activitiesResult.data ?? [], expenses };
}

// ─── Editing (add / edit / remove activities) ──────────────────────────────────

/** Choices in the activity form, in display order. `hotel` is labelled "Stay" (Trip Overview's Add Stay). */
export const ACTIVITY_KIND_OPTIONS: readonly { key: ActivityKind; label: string }[] = [
  { key: 'activity', label: 'Activity' },
  { key: 'flight', label: 'Flight' },
  { key: 'hotel', label: 'Stay' },
  { key: 'train', label: 'Train' },
  { key: 'food', label: 'Food' },
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'mountain', label: 'Mountain' },
];

export function isActivityKind(value: string | undefined): value is ActivityKind {
  return ACTIVITY_KIND_OPTIONS.some((o) => o.key === value);
}

/** Form values as typed: date is YYYY-MM-DD, time is 24-hour H:MM or HH:MM. */
export type ActivityInput = { kind: ActivityKind; title: string; subtitle: string; date: string; time: string };
export type ActivityFieldErrors = { title?: string; date?: string; time?: string };
export type ActivityTrip = { id: string; destination: string; startDate: string | null; endDate: string | null };

const TIME_24H = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** "8:05" → "08:05"; returns null for anything that isn't a 24-hour time. */
export function normalizeTime(value: string): string | null {
  const match = TIME_24H.exec(value.trim());
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : null;
}

/** Mirrors the database rule that a day must fall within its trip's dates. */
export function validateActivityInput(input: ActivityInput, trip: ActivityTrip, locale: string): ActivityFieldErrors | null {
  const errors: ActivityFieldErrors = {};
  if (!input.title.trim()) errors.title = 'Enter a title.';

  const date = input.date.trim();
  if (!trip.startDate || !trip.endDate) {
    errors.date = 'This trip needs dates before you can plan its days.';
  } else if (!date) {
    errors.date = 'Select a date.';
  } else if (!isValidCalendarDate(date)) {
    errors.date = 'Enter a valid date (YYYY-MM-DD).';
  } else if (date < trip.startDate || date > trip.endDate) {
    errors.date = `Pick a date within your trip (${formatDateRange(trip.startDate, trip.endDate, locale)}).`;
  }

  if (!input.time.trim()) errors.time = 'Enter a time.';
  else if (!normalizeTime(input.time)) errors.time = 'Enter a 24-hour time (HH:MM).';

  return Object.keys(errors).length > 0 ? errors : null;
}

function toActivityValues(input: ActivityInput) {
  return {
    kind: input.kind,
    title: input.title.trim(),
    subtitle: input.subtitle.trim() || null,
    time: normalizeTime(input.time)!, // validated before any write
  };
}

export type ActivityFormSource = {
  trip: ActivityTrip;
  /** Present when editing an existing activity. */
  existing: { id: string; dayId: string; input: ActivityInput } | null;
};

/** Loads what the activity form needs: the trip's dates, and the activity itself when editing. */
export async function fetchActivityFormData(
  supabase: SupabaseClient<Database>,
  tripId: string,
  activityId: string | null,
): Promise<ActivityFormSource> {
  const tripResult = await supabase.from('trips').select('id, destination, start_date, end_date').eq('id', tripId).single();
  if (tripResult.error) throw tripResult.error;
  const trip: ActivityTrip = {
    id: tripResult.data.id,
    destination: tripResult.data.destination,
    startDate: tripResult.data.start_date,
    endDate: tripResult.data.end_date,
  };
  if (!activityId) return { trip, existing: null };

  const activityResult = await supabase.from('itinerary_activities').select('*').eq('id', activityId).single();
  if (activityResult.error) throw activityResult.error;
  const activity = activityResult.data;
  const dayResult = await supabase.from('itinerary_days').select('id, date, trip_id').eq('id', activity.day_id).single();
  if (dayResult.error) throw dayResult.error;
  if (dayResult.data.trip_id !== tripId) throw new Error('Activity does not belong to this trip.');

  return {
    trip,
    existing: {
      id: activity.id,
      dayId: activity.day_id,
      input: {
        kind: activity.kind as ActivityKind, // the DB check constraint limits this to ActivityKind's values
        title: activity.title,
        subtitle: activity.subtitle ?? '',
        date: dayResult.data.date,
        time: activity.time.slice(0, 5), // Postgres returns HH:MM:SS
      },
    },
  };
}

/** A trip has one itinerary_days row per date (unique trip_id+date); create it the first time it's needed. */
async function findOrCreateDay(supabase: SupabaseClient<Database>, tripId: string, date: string): Promise<string> {
  const find = () => supabase.from('itinerary_days').select('id').eq('trip_id', tripId).eq('date', date).maybeSingle();
  const existing = await find();
  if (existing.error) throw existing.error;
  if (existing.data) return existing.data.id;

  const created = await supabase.from('itinerary_days').insert({ trip_id: tripId, date }).select('id').single();
  if (!created.error) return created.data.id;
  // 23505 = unique violation: another save created the same day first, so use that one.
  if (created.error.code === '23505') {
    const retry = await find();
    if (retry.error) throw retry.error;
    if (retry.data) return retry.data.id;
  }
  throw created.error;
}

/**
 * Removes a day once its last activity is gone, so the day selector doesn't keep empty days. Never
 * removes a day that has a budget. Best effort: a failure here leaves a harmless empty day and must
 * not fail the user's edit, which has already succeeded.
 */
async function removeDayIfEmpty(supabase: SupabaseClient<Database>, dayId: string): Promise<void> {
  try {
    const { count, error } = await supabase.from('itinerary_activities').select('id', { count: 'exact', head: true }).eq('day_id', dayId);
    if (error) throw error;
    if ((count ?? 0) > 0) return;
    const { error: deleteError } = await supabase.from('itinerary_days').delete().eq('id', dayId).is('day_budget_minor', null);
    if (deleteError) throw deleteError;
  } catch (error) {
    console.warn('Failed to remove an empty itinerary day:', error);
  }
}

export async function addActivity(supabase: SupabaseClient<Database>, tripId: string, input: ActivityInput): Promise<string> {
  const dayId = await findOrCreateDay(supabase, tripId, input.date.trim());
  const { data, error } = await supabase
    .from('itinerary_activities')
    .insert({ day_id: dayId, ...toActivityValues(input) })
    .select('id')
    .single();
  if (error) {
    // The day may have been created just for this activity; don't leave it behind empty.
    await removeDayIfEmpty(supabase, dayId);
    throw error;
  }
  return data.id;
}

export async function updateActivity(
  supabase: SupabaseClient<Database>,
  tripId: string,
  activityId: string,
  previousDayId: string,
  input: ActivityInput,
): Promise<void> {
  const dayId = await findOrCreateDay(supabase, tripId, input.date.trim());
  // `.select` returns the changed row: row-level security skips rows the user may not change
  // without raising an error, so "no row back" is the only sign the edit didn't happen.
  const { data, error } = await supabase
    .from('itinerary_activities')
    .update({ day_id: dayId, ...toActivityValues(input) })
    .eq('id', activityId)
    .select('id');
  if (error || data.length === 0) {
    if (dayId !== previousDayId) await removeDayIfEmpty(supabase, dayId);
    throw error ?? new Error('Activity not found or not editable.');
  }
  if (dayId !== previousDayId) await removeDayIfEmpty(supabase, previousDayId);
}

export async function deleteActivity(supabase: SupabaseClient<Database>, activityId: string, dayId: string): Promise<void> {
  const { data, error } = await supabase.from('itinerary_activities').delete().eq('id', activityId).select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('Activity not found or not removable.');
  await removeDayIfEmpty(supabase, dayId);
}
