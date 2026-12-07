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

export type Traveller = {
  id: string;
  name: string;
  /** Link to their photo; null if they have none. */
  photoUrl: string | null;
  isOwner: boolean;
  isMe: boolean;
  /** e.g. "Jun 10, 2026" */
  joinedLabel: string;
  /** Emergency contact and medical details this person chose to share with the trip. Never set for you. */
  emergency?: SharedEmergencyInfo;
};

export type TravellersData = { destination: string; travellers: Traveller[] };

export async function fetchTravellers(supabase: Client, tripId: string, userId: string, locale: string): Promise<TravellersData> {
  const [trip, list, shared] = await Promise.all([
    supabase.from('trips').select('destination').eq('id', tripId).single(),
    supabase.rpc('list_trip_travellers', { p_trip_id: tripId }),
    fetchSharedEmergencyInfo(supabase, tripId),
  ]);
  if (trip.error) throw trip.error;
  if (list.error) throw list.error;

  const travellers = await Promise.all((list.data ?? []).map(async (row) => ({
    id: row.user_id,
    name: row.display_name,
    photoUrl: await getPhotoUrl(supabase, row.avatar_path),
    isOwner: row.is_owner,
    isMe: row.user_id === userId,
    joinedLabel: formatDateWithYear(localIsoDate(new Date(row.joined_at)), locale),
    ...(shared[row.user_id] && row.user_id !== userId ? { emergency: shared[row.user_id] } : {}),
  })));
  if (!travellers.some((t) => t.isMe)) throw new Error("You aren't on this trip.");

  return { destination: trip.data.destination, travellers };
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
