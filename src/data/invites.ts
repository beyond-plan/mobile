import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

/** A trip's current invite link (supabase/migrations/20261203000400_trip_invites.sql). */
export type TripInvite = { token: string; expiresAt: string };
export type InviteSource = { trip: { id: string; destination: string }; invite: TripInvite | null };

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

function isExpired(invite: TripInvite, now: Date): boolean {
  return new Date(invite.expiresAt).getTime() <= now.getTime();
}

/** The trip and its invite link, if one exists and hasn't expired. */
export async function fetchInviteData(supabase: SupabaseClient<Database>, tripId: string, now: Date = new Date()): Promise<InviteSource> {
  const [tripResult, inviteResult] = await Promise.all([
    supabase.from('trips').select('id, destination').eq('id', tripId).single(),
    supabase.from('trip_invites').select('token, expires_at').eq('trip_id', tripId).maybeSingle(),
  ]);
  if (tripResult.error) throw tripResult.error;
  if (inviteResult.error) throw inviteResult.error;
  const invite = inviteResult.data ? { token: inviteResult.data.token, expiresAt: inviteResult.data.expires_at } : null;
  return { trip: tripResult.data, invite: invite && !isExpired(invite, now) ? invite : null };
}

/**
 * Replaces the trip's invite link with a fresh one (or creates the first). The old link stops working
 * at once. The database generates the token and 7-day expiry; the app only says which trip.
 */
export async function createInviteLink(supabase: SupabaseClient<Database>, tripId: string): Promise<TripInvite> {
  const removed = await supabase.from('trip_invites').delete().eq('trip_id', tripId);
  if (removed.error) throw removed.error;

  const created = await supabase.from('trip_invites').insert({ trip_id: tripId }).select('token, expires_at').single();
  if (!created.error) return { token: created.data.token, expiresAt: created.data.expires_at };

  // 23505 = another member created a link in the same moment; use theirs.
  if (created.error.code === '23505') {
    const existing = await supabase.from('trip_invites').select('token, expires_at').eq('trip_id', tripId).single();
    if (existing.error) throw existing.error;
    return { token: existing.data.token, expiresAt: existing.data.expires_at };
  }
  throw created.error;
}

/** Finds the invite token in a pasted link ("tomo://invite/<token>", a web link) or a bare token. */
export function parseInviteToken(text: string): string | null {
  const match = UUID.exec(text);
  return match ? match[0].toLowerCase() : null;
}

/**
 * The https invite link, once the web version has an address (EXPO_PUBLIC_WEB_URL). Null until then, and the
 * caller falls back to the app link.
 */
export function webInviteLink(webUrl: string | undefined, token: string): string | null {
  const base = webUrl?.trim().replace(/\/+$/, '');
  return base?.startsWith('https://') ? `${base}/invite?t=${token}` : null;
}

/** The message shared with the link; the "paste" line covers chat apps that don't make app links tappable. */
export function inviteMessage(destination: string, link: string): string {
  const message = `Join my ${destination} trip on Tomo: ${link}`;
  return link.startsWith('https://') ? message : `${message}\n\nIf the link doesn't open, copy it and paste it in Tomo under Trips → Join a trip.`;
}

/** What a link shows before joining (supabase/migrations/20261219000000_invite_preview.sql). */
export type InvitePreview = { destination: string; startDate: string; endDate: string; inviterName: string | null; going: number };

/** 'gone' = expired, reset or never existed; 'paused' = invites are switched off. Throws when it can't tell. */
export async function fetchInvitePreview(supabase: SupabaseClient<Database>, token: string): Promise<InvitePreview | 'gone' | 'paused'> {
  const { data, error } = await supabase.rpc('get_invite_preview', { p_token: token });
  if (error) {
    if (error.code === 'TM001') return 'paused';
    throw error;
  }
  const row = data?.[0];
  if (!row) return 'gone';
  return { destination: row.destination, startDate: row.start_date, endDate: row.end_date, inviterName: row.inviter_first_name, going: row.going };
}

export class InviteJoinError extends Error {}

/** Adds the signed-in user to the invite's trip and returns its id. Joining a trip you're on does nothing. */
export async function joinTripWithInvite(supabase: SupabaseClient<Database>, token: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_trip_with_invite', { p_token: token });
  if (error) {
    // P0002 is raised by the function for an unknown or expired token.
    if (error.code === 'P0002') throw new InviteJoinError('This invite link is invalid or has expired. Ask for a new one.');
    // Invites are switched off for everyone (app settings).
    if (error.code === 'TM001') throw new InviteJoinError('Invites are paused for the moment. Please try again later.');
    throw error;
  }
  return data;
}
