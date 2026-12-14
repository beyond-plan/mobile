import type { SupabaseClient } from '@supabase/supabase-js';

import type { FilterOption } from '@/components/ui';
import { spentByTrip } from '@/data/expenses';
import type { BudgetFilterKey, BudgetScreenProps, BudgetTotals, BudgetTrip } from '@/features/budget/BudgetScreen';
import { formatDateRange } from '@/lib/dateFormat';
import { effectiveTripStatus } from '@/lib/tripStatus';
import type { Database } from '@/types/database';

type TripRow = Database['public']['Tables']['trips']['Row'];

export type BudgetSourceData = {
  trips: readonly TripRow[];
  /** Every expense on those trips; a trip's "spent" is the sum of its expenses. */
  expenses: readonly { trip_id: string; amount_minor: number }[];
  /**
   * OPEN DECISION: no computation rule is evidenced anywhere for this screen-wide (not per-trip)
   * banner. Pass authored content when one exists; omit (null) until a rule or copy is confirmed —
   * do not synthesize a message here.
   */
  insight: { title: string; body: string } | null;
};

/** A trip still being planned hasn't started, so it sits under Upcoming (user report 2026-12-07: new trips showed under no filter). */
const filterStatus = (status: string) => (status === 'planning' ? 'upcoming' : status);

function toBudgetTrip(row: TripRow, locale: string, spentMinor: number, today: string): BudgetTrip {
  return {
    id: row.id,
    destination: row.destination,
    ...(row.destination_label ? { title: row.destination_label } : {}),
    dateRange: formatDateRange(row.start_date, row.end_date, locale),
    actualMinor: spentMinor,
    allocatedMinor: row.budget_allocated_minor,
    currency: row.currency,
    status: filterStatus(effectiveTripStatus(row, today)) as BudgetTrip['status'],
  };
}

/**
 * NOTE: BudgetFilterKey ('all' | 'active' | 'upcoming' | 'completed') has no 'planning' option, but
 * trips.status does include 'planning' (see supabase/migrations). A 'planning' trip is counted only
 * in the 'all' total here — it has nowhere else to go until this mismatch is resolved. Counts use the
 * date-driven status (src/lib/tripStatus.ts), so a planning trip moves to Active/Completed by date.
 */
function countByFilter(trips: readonly TripRow[], key: BudgetFilterKey, today: string): number {
  if (key === 'all') return trips.length;
  return trips.filter((t) => filterStatus(effectiveTripStatus(t, today)) === key).length;
}

/** Pure — maps already-fetched rows to BudgetScreen's props. `today` is YYYY-MM-DD. */
export function assembleBudgetProps(data: BudgetSourceData, locale: string, today: string): BudgetScreenProps {
  const { trips, insight } = data;
  const spent = spentByTrip(data.expenses);

  // OPEN DECISION (same as Home): assumes one shared currency; trips in a different currency than the
  // first trip's are excluded from totals rather than summed across currencies.
  const currency = trips[0]?.currency ?? 'INR'; // arbitrary fallback only for an empty trip list
  const sameCurrency = trips.filter((t) => t.currency === currency);

  const totals: BudgetTotals = {
    allocatedMinor: sameCurrency.reduce((sum, t) => sum + t.budget_allocated_minor, 0),
    actualMinor: sameCurrency.reduce((sum, t) => sum + (spent.get(t.id) ?? 0), 0),
    committedMinor: sameCurrency.reduce((sum, t) => sum + t.budget_committed_minor, 0),
    availableMinor: 0,
  };
  totals.availableMinor = totals.allocatedMinor - totals.actualMinor - totals.committedMinor;
  const otherCurrencyTrips = trips.length - sameCurrency.length;

  const filters: FilterOption<BudgetFilterKey>[] = [
    { key: 'all', label: 'All Trips' },
    { key: 'active', label: `Active (${countByFilter(trips, 'active', today)})` },
    { key: 'upcoming', label: `Upcoming (${countByFilter(trips, 'upcoming', today)})` },
    { key: 'completed', label: `Completed (${countByFilter(trips, 'completed', today)})` },
  ];

  return {
    locale,
    currency,
    totals,
    ...(otherCurrencyTrips > 0 ? { otherCurrencyTrips } : {}),
    filters,
    selectedFilter: 'all', // the starting choice; the route keeps the user's selection
    trips: trips.map((t) => toBudgetTrip(t, locale, spent.get(t.id) ?? 0, today)),
    insight,
  };
}

/** Same `trip_members!inner` membership filter as `fetchUserTrips` (src/data/trips.ts). */
export async function fetchBudgetData(supabase: SupabaseClient<Database>, userId: string): Promise<BudgetSourceData> {
  const [tripsResult, expensesResult] = await Promise.all([
    supabase.from('trips').select('*, trip_members!inner(user_id)').eq('trip_members.user_id', userId),
    // Row-level security already limits this to expenses on the user's trips.
    supabase.from('expenses').select('trip_id, amount_minor'),
  ]);
  if (tripsResult.error) throw tripsResult.error;
  if (expensesResult.error) throw expensesResult.error;
  // insight has no source yet (see BudgetSourceData); left null until that decision is made.
  return { trips: tripsResult.data ?? [], expenses: expensesResult.data ?? [], insight: null };
}
