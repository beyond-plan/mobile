/**
 * Trip stops: the cities of a trip, in order (supabase/migrations/20261225000000_trip_stops.sql). A trip is one
 * country with its cities (user decision 2026-12-14), though a stop may be in another country.
 *
 * The trip's own `destination` stays the first city, so photos, checklists, visa hints and older app versions keep
 * working; `destination_label` is the name shown on cards when there are several stops. A trip with no stop rows
 * is one stop: its destination.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { destinationCountry, normalizeDestination } from '@/data/destinations';
import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

export type TripStop = { city: string; country: string | null };

/** Matches the database rule: a trip has between 1 and 20 stops. */
export const MAX_STOPS = 20;

const tidy = (text: string) => normalizeDestination(text);

/** The country of a place: the one chosen, else the one the suggestion list knows, else unknown. */
export function stopCountry(stop: TripStop): string | null {
  return stop.country ?? destinationCountry(stop.city);
}

/**
 * The stops to save: the destination first (its country is the one asked for when the list doesn't know it),
 * then any extra cities. An extra city the list doesn't know takes the trip's country, since a trip is one country.
 */
export function buildStops(destination: string, country: string | null | undefined, extra: readonly TripStop[] | undefined): TripStop[] {
  const first: TripStop = { city: tidy(destination), country: country ?? destinationCountry(destination) };
  const rest = (extra ?? [])
    .map((s) => ({ city: tidy(s.city), country: s.country ?? destinationCountry(s.city) ?? first.country }))
    .filter((s) => s.city !== '');
  return [first, ...rest].slice(0, MAX_STOPS);
}

/** The stops of a trip as stored, or its destination as the only stop when none are stored. */
export function stopsOrDestination(destination: string, stored: readonly TripStop[]): TripStop[] {
  return stored.length > 0 ? [...stored] : [{ city: destination, country: destinationCountry(destination) }];
}

/**
 * The name for cards when a trip has several stops: the country ("Vietnam") when they share one, otherwise
 * "Vietnam + 1 more country". Null for one stop: the card then shows the destination as before.
 */
export function tripLabel(stops: readonly TripStop[]): string | null {
  if (stops.length <= 1) return null;
  const first = stops[0];
  const countries: string[] = [];
  for (const s of stops) {
    const c = stopCountry(s) ?? stopCountry(first);
    if (c && !countries.includes(c)) countries.push(c);
  }
  if (countries.length === 0) return `${first.city} + ${stops.length - 1} more`;
  if (countries.length === 1) return countries[0];
  const more = countries.length - 1;
  return `${countries[0]} + ${more} more ${more === 1 ? 'country' : 'countries'}`;
}

export async function fetchTripStops(supabase: Client, tripId: string): Promise<TripStop[]> {
  const { data, error } = await supabase.from('trip_stops').select('city, country, position').eq('trip_id', tripId).order('position');
  if (error) throw error;
  return (data ?? []).map((r) => ({ city: r.city, country: r.country }));
}

/** Replaces the trip's stops and its card name. Only the Trail Captain can; the database refuses anyone else. */
export async function saveTripStops(supabase: Client, tripId: string, stops: readonly TripStop[]): Promise<void> {
  const { error } = await supabase.rpc('set_trip_stops', {
    p_trip_id: tripId,
    p_stops: stops.map((s) => ({ city: s.city, country: s.country })),
    p_label: tripLabel(stops) as string,
  });
  if (error) throw error;
}
