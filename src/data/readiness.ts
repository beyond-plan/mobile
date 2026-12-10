import type { SupabaseClient } from '@supabase/supabase-js';

import { readinessList, type OfficialSource, type ReadinessSection } from '@/content/readiness';
import { fetchDocumentsData, type DocumentsSource } from '@/data/documents';
import { fetchTravellers, type Traveller } from '@/data/travellers';
import { fetchPassport, type PassportDetails } from '@/data/visaHints';
import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

/** Who has ticked what: one entry per (traveller, item). */
export type Tick = { userId: string; itemKey: string };

export type DocumentsPageData = {
  documents: DocumentsSource;
  travellers: readonly Traveller[];
  ticks: readonly Tick[];
  /** My passport country and expiry, for the entry hint; null if they couldn't be read. */
  passport?: PassportDetails | null;
};

/** Everything the Documents screen shows, in one load. */
export async function fetchDocumentsPageData(supabase: Client, tripId: string, userId: string, locale: string): Promise<DocumentsPageData> {
  const [documents, people, ticksResult, passport] = await Promise.all([
    fetchDocumentsData(supabase, tripId),
    fetchTravellers(supabase, tripId, userId, locale),
    supabase.from('trip_readiness').select('user_id, item_key').eq('trip_id', tripId),
    // A bonus: without it the hint just asks for the passport, and the rest of the screen still works.
    fetchPassport(supabase, userId).catch(() => null),
  ]);
  if (ticksResult.error) throw ticksResult.error;
  return {
    documents,
    travellers: people.travellers,
    ticks: (ticksResult.data ?? []).map((t) => ({ userId: t.user_id, itemKey: t.item_key })),
    passport,
  };
}

/** Ticks or unticks one of your own items. */
export async function setReady(supabase: Client, tripId: string, userId: string, itemKey: string, ready: boolean): Promise<void> {
  if (ready) {
    const { error } = await supabase.from('trip_readiness').insert({ trip_id: tripId, user_id: userId, item_key: itemKey });
    // Already ticked (a second device, or a double tap): the result is what was asked for.
    if (error && error.code !== '23505') throw error;
  } else {
    const { error } = await supabase.from('trip_readiness').delete().eq('trip_id', tripId).eq('user_id', userId).eq('item_key', itemKey);
    if (error) throw error;
  }
}

export type ReadyPerson = { id: string; name: string; photoUrl: string | null; isMe: boolean };

export type ReadinessItemView = {
  key: string;
  label: string;
  hint?: string;
  /** You have ticked it. */
  done: boolean;
  /** Everyone on the trip who has ticked it, you included. */
  readyBy: ReadyPerson[];
};

export type ReadinessSectionView = Omit<ReadinessSection, 'items'> & { items: ReadinessItemView[] };

export type TravellerProgress = ReadyPerson & { done: number; total: number };

export type ReadinessView = {
  sections: ReadinessSectionView[];
  /** You first, then everyone else in the order the trip lists them. */
  progress: TravellerProgress[];
  travellerCount: number;
  source: OfficialSource;
};

/** Joins the destination's list with who has ticked what. Ticks from people who left the trip are ignored. */
export function buildReadinessView(destination: string, travellers: readonly Traveller[], ticks: readonly Tick[]): ReadinessView {
  const list = readinessList(destination);
  const byItem = new Map<string, Set<string>>();
  for (const t of ticks) {
    const set = byItem.get(t.itemKey) ?? new Set<string>();
    set.add(t.userId);
    byItem.set(t.itemKey, set);
  }
  const person = (t: Traveller): ReadyPerson => ({ id: t.id, name: t.name, photoUrl: t.photoUrl, isMe: t.isMe });
  const ordered = [...travellers].sort((a, b) => Number(b.isMe) - Number(a.isMe));

  const sections = list.sections.map((section) => ({
    ...section,
    items: section.items.map((it) => {
      const ticked = byItem.get(it.key) ?? new Set<string>();
      return {
        ...it,
        done: travellers.some((t) => t.isMe && ticked.has(t.id)),
        readyBy: ordered.filter((t) => ticked.has(t.id)).map(person),
      };
    }),
  }));
  const keys = sections.flatMap((s) => s.items.map((i) => i.key));
  const progress = ordered.map((t) => ({
    ...person(t),
    done: keys.filter((k) => byItem.get(k)?.has(t.id)).length,
    total: keys.length,
  }));
  return { sections, progress, travellerCount: travellers.length, source: list.source };
}
