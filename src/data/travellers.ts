/**
 * Who is on a trip, leaving it, and removing someone. All three go through database functions
 * (supabase/migrations/20261204000000_travellers.sql, photo added in 20261205000000), which hold the
 * rules: names and photos only,
 * only the owner removes people, and the owner can leave only by handing the trip to someone else.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { fetchSharedEmergencyInfo, type SharedEmergencyInfo } from '@/data/emergencyContact';
import { getPhotoUrl } from '@/data/profile';
import { formatDateWithYear } from '@/lib/dateFormat';
import { localIsoDate } from '@/lib/tripStatus';
import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

export type RsvpAnswer = 'in' | 'maybe' | 'out';
const ANSWERS: readonly string[] = ['in', 'maybe', 'out'];

export type Traveller = {
  id: string;
  name: string;
  /** Link to their photo; null if they have none. */
  photoUrl: string | null;
  isOwner: boolean;
  isMe: boolean;
  /** e.g. "Jun 10, 2026" */
  joinedLabel: string;
  /** Their answer for the trip; the owner counts as in until they say otherwise. Absent = hasn't answered. */
  rsvp?: RsvpAnswer;
  /** Emergency contact and medical details this person chose to share with the trip. Never set for you. */
  emergency?: SharedEmergencyInfo;
};

export type TravellersData = { destination: string; travellers: Traveller[] };

export async function fetchTravellers(supabase: Client, tripId: string, userId: string, locale: string): Promise<TravellersData> {
  const [trip, list, rsvps, shared] = await Promise.all([
    supabase.from('trips').select('destination').eq('id', tripId).single(),
    supabase.rpc('list_trip_travellers', { p_trip_id: tripId }),
    supabase.rpc('list_trip_rsvps', { p_trip_id: tripId }),
    fetchSharedEmergencyInfo(supabase, tripId),
  ]);
  if (trip.error) throw trip.error;
  if (list.error) throw list.error;
  // The answers are a bonus: if they can't load, show the list without them.
  const answers = new Map<string, RsvpAnswer>();
  for (const r of rsvps.error ? [] : rsvps.data ?? []) if (ANSWERS.includes(r.answer)) answers.set(r.user_id, r.answer as RsvpAnswer);

  const travellers = await Promise.all((list.data ?? []).map(async (row) => ({
    id: row.user_id,
    name: row.display_name,
    photoUrl: await getPhotoUrl(supabase, row.avatar_path),
    isOwner: row.is_owner,
    isMe: row.user_id === userId,
    joinedLabel: formatDateWithYear(localIsoDate(new Date(row.joined_at)), locale),
    ...(answers.get(row.user_id) ?? (row.is_owner ? 'in' : undefined) ? { rsvp: answers.get(row.user_id) ?? ('in' as const) } : {}),
    ...(shared[row.user_id] && row.user_id !== userId ? { emergency: shared[row.user_id] } : {}),
  })));
  if (!travellers.some((t) => t.isMe)) throw new Error("You aren't on this trip.");

  return { destination: trip.data.destination, travellers };
}

/** Sets your own answer; the database refuses for anyone not on the trip. */
export async function setRsvp(supabase: Client, tripId: string, answer: RsvpAnswer): Promise<void> {
  const { error } = await supabase.rpc('set_trip_rsvp', { p_trip_id: tripId, p_answer: answer });
  if (error) throw error;
}

export const RSVP_LABEL: Record<RsvpAnswer, string> = { in: 'In', maybe: 'Maybe', out: "Can't go" };

export type RsvpSummary = { in: number; maybe: number; out: number; waiting: number };

export function summariseRsvps(travellers: readonly Traveller[]): RsvpSummary {
  const s: RsvpSummary = { in: 0, maybe: 0, out: 0, waiting: 0 };
  for (const t of travellers) s[t.rsvp ?? 'waiting'] += 1;
  return s;
}

/** e.g. "3 in, 1 maybe, 1 can't go, 2 haven't answered"; null when nobody is on the trip. */
export function summaryLine(s: RsvpSummary): string {
  const parts = [`${s.in} in`, `${s.maybe} maybe`, `${s.out} can't go`, `${s.waiting} haven't answered`].filter((_, i) => [s.in, s.maybe, s.out, s.waiting][i] > 0);
  return parts.join(', ');
}

/** The message the owner sends on to the group; Tomo sends nothing itself. */
export function reminderMessage(destination: string, waitingNames: readonly string[]): string {
  return `Hi all! Are you in for ${destination}? Please open Tomo, go to the trip's Travellers and tap I'm in, Maybe or Can't go. Still waiting on: ${waitingNames.join(', ')}.`;
}

export async function removeTraveller(supabase: Client, tripId: string, travellerId: string): Promise<void> {
  const { error } = await supabase.rpc('remove_trip_traveller', { p_trip_id: tripId, p_user_id: travellerId });
  if (error) throw error;
}

/** `newOwnerId` is required when the owner leaves, and must be left out otherwise. */
export async function leaveTrip(supabase: Client, tripId: string, newOwnerId?: string): Promise<void> {
  const { error } = await supabase.rpc('leave_trip', {
    p_trip_id: tripId,
    ...(newOwnerId ? { p_new_owner: newOwnerId } : {}),
  });
  if (error) throw error;
}
