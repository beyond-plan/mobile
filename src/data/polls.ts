/**
 * Trip polls (supabase/migrations/20261214000000_trip_polls.sql). Anyone on the trip can ask the group to
 * choose, everyone votes once (and can change it while open), and the creator or trip owner closes it.
 * Writes go through database functions that enforce all of that.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

export const MAX_QUESTION_LENGTH = 120;
export const MAX_OPTION_LENGTH = 80;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

export type PollOption = { id: string; label: string; votes: number };
export type Poll = {
  id: string;
  question: string;
  createdBy: string | null;
  closed: boolean;
  createdAt: string;
  options: PollOption[];
  totalVotes: number;
  /** The option the signed-in person voted for, if any. */
  myVote: string | null;
  /** Option ids ahead of the rest (several when tied); empty until someone has voted. */
  leaders: string[];
};
export type PollsData = { trip: { id: string; destination: string; ownerId: string }; polls: Poll[] };

export type PollErrors = { question?: string; options?: string };

/** Options with blanks dropped; used for both checking and saving. */
export function cleanOptions(options: readonly string[]): string[] {
  return options.map((o) => o.trim()).filter((o) => o.length > 0);
}

export function validatePoll(question: string, options: readonly string[]): PollErrors | null {
  const errors: PollErrors = {};
  const q = question.trim();
  if (!q) errors.question = 'Enter the question.';
  else if (Array.from(q).length > MAX_QUESTION_LENGTH) errors.question = `Use ${MAX_QUESTION_LENGTH} characters or fewer.`;
  const clean = cleanOptions(options);
  if (clean.length < MIN_OPTIONS) errors.options = 'Add at least 2 options.';
  else if (clean.length > MAX_OPTIONS) errors.options = `Use ${MAX_OPTIONS} options or fewer.`;
  else if (clean.some((o) => Array.from(o).length > MAX_OPTION_LENGTH)) errors.options = `Keep each option to ${MAX_OPTION_LENGTH} characters or fewer.`;
  else if (new Set(clean.map((o) => o.toLowerCase())).size !== clean.length) errors.options = 'Each option must be different.';
  return Object.keys(errors).length ? errors : null;
}

/** Pure: the option ids with the most votes (all of them when tied); none when nobody has voted. */
export function leadingOptions(options: readonly { id: string; votes: number }[]): string[] {
  const top = Math.max(0, ...options.map((o) => o.votes));
  return top === 0 ? [] : options.filter((o) => o.votes === top).map((o) => o.id);
}

/** Newest first. */
export async function fetchPollsData(supabase: Client, tripId: string, userId: string): Promise<PollsData> {
  const [trip, polls] = await Promise.all([
    supabase.from('trips').select('id, destination, owner_id').eq('id', tripId).single(),
    supabase.from('trip_polls').select('*').eq('trip_id', tripId).order('created_at', { ascending: false }),
  ]);
  if (trip.error) throw trip.error;
  if (polls.error) throw polls.error;
  const rows = polls.data ?? [];
  const ids = rows.map((p) => p.id);
  const [options, votes] = ids.length
    ? await Promise.all([
        supabase.from('trip_poll_options').select('*').in('poll_id', ids).order('position'),
        supabase.from('trip_poll_votes').select('poll_id, user_id, option_id').in('poll_id', ids),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  if (options.error) throw options.error;
  if (votes.error) throw votes.error;

  return {
    trip: { id: trip.data.id, destination: trip.data.destination, ownerId: trip.data.owner_id },
    polls: rows.map((p) => {
      const pollVotes = (votes.data ?? []).filter((v) => v.poll_id === p.id);
      const opts = (options.data ?? [])
        .filter((o) => o.poll_id === p.id)
        .map((o) => ({ id: o.id, label: o.label, votes: pollVotes.filter((v) => v.option_id === o.id).length }));
      return {
        id: p.id,
        question: p.question,
        createdBy: p.created_by,
        closed: p.closed_at !== null,
        createdAt: p.created_at,
        options: opts,
        totalVotes: pollVotes.length,
        myVote: pollVotes.find((v) => v.user_id === userId)?.option_id ?? null,
        leaders: leadingOptions(opts),
      };
    }),
  };
}

export async function createPoll(supabase: Client, tripId: string, question: string, options: readonly string[]): Promise<string> {
  const { data, error } = await supabase.rpc('create_trip_poll', { p_trip_id: tripId, p_question: question.trim(), p_options: cleanOptions(options) });
  if (error) throw error;
  return data as string;
}

export async function votePoll(supabase: Client, pollId: string, optionId: string): Promise<void> {
  const { error } = await supabase.rpc('vote_in_trip_poll', { p_poll_id: pollId, p_option_id: optionId });
  if (error) throw error;
}

export async function closePoll(supabase: Client, pollId: string): Promise<void> {
  const { error } = await supabase.rpc('close_trip_poll', { p_poll_id: pollId });
  if (error) throw error;
}

/** The creator or trip owner may delete; "no row back" means not allowed. */
export async function deletePoll(supabase: Client, pollId: string): Promise<void> {
  const { data, error } = await supabase.from('trip_polls').delete().eq('id', pollId).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Poll not found or not removable.');
}
