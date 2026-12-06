/** "My documents": for every trip you're on, how far along your "ready to go" list is and how many files you've added. */
import type { SupabaseClient } from '@supabase/supabase-js';

import { readinessList } from '@/content/readiness';
import { formatDateRange } from '@/lib/dateFormat';
import type { Database } from '@/types/database';

export type MyDocumentsTrip = {
  tripId: string;
  destination: string;
  dates: string;
  done: number;
  total: number;
  files: number;
};

export async function fetchMyDocuments(supabase: SupabaseClient<Database>, userId: string, locale: string): Promise<MyDocumentsTrip[]> {
  const [trips, ticks, files] = await Promise.all([
    supabase.from('trips').select('id, destination, start_date, end_date').order('start_date', { ascending: true, nullsFirst: false }),
    supabase.from('trip_readiness').select('trip_id, item_key').eq('user_id', userId),
    supabase.from('documents').select('trip_id').eq('uploaded_by', userId),
  ]);
  if (trips.error) throw trips.error;
  if (ticks.error) throw ticks.error;
  if (files.error) throw files.error;

  const ticked = new Map<string, Set<string>>();
  for (const t of ticks.data ?? []) ticked.set(t.trip_id, (ticked.get(t.trip_id) ?? new Set()).add(t.item_key));
  const fileCount = new Map<string, number>();
  for (const f of files.data ?? []) fileCount.set(f.trip_id, (fileCount.get(f.trip_id) ?? 0) + 1);

  return (trips.data ?? []).map((t) => {
    // Only items still on the list count, so an old tick can't push the figure past the total.
    const keys = readinessList(t.destination).sections.flatMap((section) => section.items.map((item) => item.key));
    const mine = ticked.get(t.id);
    return {
      tripId: t.id,
      destination: t.destination,
      dates: formatDateRange(t.start_date, t.end_date, locale),
      done: mine ? keys.filter((k) => mine.has(k)).length : 0,
      total: keys.length,
      files: fileCount.get(t.id) ?? 0,
    };
  });
}
