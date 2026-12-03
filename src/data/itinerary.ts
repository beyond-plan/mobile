import type { SupabaseClient } from '@supabase/supabase-js';

import type { ActivityKind, ItineraryActivity, ItineraryDay, ItineraryScreenProps } from '@/features/itinerary/ItineraryScreen';
import { formatShortDate, formatTimeOfDay, formatWeekday } from '@/lib/dateFormat';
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
export function assembleItineraryProps(data: ItinerarySourceData, locale: string): Omit<ItineraryScreenProps, 'onBack'> {
  const { trip, days, activities } = data;
  const sortedDays = [...days].sort((a, b) => a.date.localeCompare(b.date));

  const mappedDays: ItineraryDay[] = sortedDays.map((day) => {
    const dayActivities = activities
      .filter((a) => a.day_id === day.id)
      .sort((a, b) => a.position - b.position)
      .map((a) => toActivity(a, locale));

    const budget =
      day.day_budget_minor != null && day.day_spent_minor != null
        ? {
            dayBudgetMinor: day.day_budget_minor,
            remainingMinor: day.day_budget_minor - day.day_spent_minor,
            spentPercent: percentFloor(day.day_spent_minor, day.day_budget_minor),
            currency: trip.currency,
          }
        : null;

    return {
      key: day.id,
      weekday: formatWeekday(day.date, locale),
      date: formatShortDate(day.date, locale),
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
  const [tripResult, daysResult] = await Promise.all([
    supabase.from('trips').select('*').eq('id', tripId).single(),
    supabase.from('itinerary_days').select('*').eq('trip_id', tripId),
  ]);
  if (tripResult.error) throw tripResult.error;
  if (daysResult.error) throw daysResult.error;
  const days = daysResult.data ?? [];
  // No days means no activities; skip the query rather than send an empty `in` filter.
  if (days.length === 0) return { trip: tripResult.data, days, activities: [] };

  const activitiesResult = await supabase
    .from('itinerary_activities')
    .select('*')
    .in(
      'day_id',
      days.map((d) => d.id),
    );
  if (activitiesResult.error) throw activitiesResult.error;

  return { trip: tripResult.data, days, activities: activitiesResult.data ?? [] };
}
