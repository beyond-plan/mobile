import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

export type ChecklistItem = { id: string; label: string; done: boolean; position: number };
export type ChecklistSource = { trip: { id: string; destination: string }; items: readonly ChecklistItem[] };

/** Items in display order (position, lowest first). */
export async function fetchChecklistData(supabase: SupabaseClient<Database>, tripId: string): Promise<ChecklistSource> {
  const [tripResult, itemsResult] = await Promise.all([
    supabase.from('trips').select('id, destination').eq('id', tripId).single(),
    supabase.from('checklist_items').select('*').eq('trip_id', tripId).order('position', { ascending: true }),
  ]);
  if (tripResult.error) throw tripResult.error;
  if (itemsResult.error) throw itemsResult.error;
  return {
    trip: tripResult.data,
    items: (itemsResult.data ?? []).map((row) => ({ id: row.id, label: row.label, done: row.is_completed, position: row.position })),
  };
}

export function validateChecklistLabel(label: string): string | null {
  return label.trim() ? null : 'Enter an item.';
}

/** New items go to the end of the list. */
export function nextPosition(items: readonly ChecklistItem[]): number {
  return items.reduce((max, item) => Math.max(max, item.position + 1), 0);
}

export async function addChecklistItem(
  supabase: SupabaseClient<Database>,
  tripId: string,
  label: string,
  position: number,
): Promise<ChecklistItem> {
  const { data, error } = await supabase
    .from('checklist_items')
    .insert({ trip_id: tripId, label: label.trim(), position })
    .select('*')
    .single();
  if (error) throw error;
  return { id: data.id, label: data.label, done: data.is_completed, position: data.position };
}

// Row-level security skips rows the user may not change without raising an error, so each write
// returns the changed row and treats "no row back" as a failure.

export async function setChecklistItemDone(supabase: SupabaseClient<Database>, itemId: string, done: boolean): Promise<void> {
  const { data, error } = await supabase.from('checklist_items').update({ is_completed: done }).eq('id', itemId).select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('Checklist item not found or not editable.');
}

export async function deleteChecklistItem(supabase: SupabaseClient<Database>, itemId: string): Promise<void> {
  const { data, error } = await supabase.from('checklist_items').delete().eq('id', itemId).select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('Checklist item not found or not removable.');
}
