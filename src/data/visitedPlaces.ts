/**
 * Places I've been: countries and cities from before using the app, shown on the person's Trail Stamps page
 * (supabase/migrations/20261227000000_visited_places.sql). Private to the person; the database lets nobody else read
 * or change them. Country is stored by name from the app's country list.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { COUNTRIES } from '@/data/emergencyCard';
import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

export type VisitedPlace = { id: string; country: string; city: string | null; year: number | null };

/** Matches the database rule: 300 places per person. */
export const MAX_VISITED_PLACES = 300;

export type VisitedPlaceInput = { country: string; city: string; year: string };
export type VisitedPlaceErrors = { country?: string; city?: string; year?: string };

/** Checks what was typed. Country must come from the list; city and year are optional; the year can't be in the future. */
export function validateVisitedPlace(input: VisitedPlaceInput, thisYear: number): { errors: VisitedPlaceErrors; value: { country: string; city: string | null; year: number | null } | null } {
  const errors: VisitedPlaceErrors = {};
  const country = COUNTRIES.find((c) => c === input.country.trim());
  if (!country) errors.country = 'Choose a country from the list.';
  const city = input.city.trim().replace(/\s+/g, ' ');
  if (city.length > 80) errors.city = 'Keep the city name under 80 characters.';
  const yearText = input.year.trim();
  let year: number | null = null;
  if (yearText !== '') {
    year = /^\d{4}$/.test(yearText) ? Number(yearText) : NaN;
    if (!(year >= 1900 && year <= thisYear)) errors.year = `Enter a year from 1900 to ${thisYear}, or leave it empty.`;
  }
  if (Object.keys(errors).length > 0) return { errors, value: null };
  return { errors, value: { country: country!, city: city || null, year } };
}

export async function fetchVisitedPlaces(supabase: Client): Promise<VisitedPlace[]> {
  const { data, error } = await supabase.from('visited_places').select('id, country, city, year').order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r) => ({ id: r.id, country: r.country, city: r.city, year: r.year }));
}

export async function addVisitedPlace(supabase: Client, place: { country: string; city: string | null; year: number | null }): Promise<void> {
  const { error } = await supabase.from('visited_places').insert({ country: place.country, city: place.city, year: place.year });
  if (error) throw error;
}

export async function removeVisitedPlace(supabase: Client, id: string): Promise<void> {
  const { error } = await supabase.from('visited_places').delete().eq('id', id);
  if (error) throw error;
}
