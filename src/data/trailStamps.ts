/**
 * Trail Stamps: the countries and cities a person has travelled, worked out from the trips they are on and those
 * trips' stops (no table of its own). A trip counts once its end date has passed, the same rule as past-trip photos
 * (user decision 2026-12-14). Trips still ahead are listed as "Up next". Only the person's own trips are read; leaving
 * a trip takes it off the page.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { COUNTRY_CODES, NOT_COUNTED_AS_COUNTRIES } from '@/data/countryCodes';
import { normalizeDestination } from '@/data/destinations';
import type { VisitedPlace } from '@/data/visitedPlaces';
import { stopCountry, stopsOrDestination, tripLabel, type TripStop } from '@/data/tripStops';
import { fetchVisitedPlaces } from '@/data/visitedPlaces';
import { hasTripEnded } from '@/lib/tripStatus';
import type { Database } from '@/types/database';

export type StampTrip = {
  id: string;
  destination: string;
  destination_label: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
};

export type StampStop = TripStop & { trip_id: string };

export type CountryStamp = {
  country: string;
  /** Flag emoji, or null for a place that has none. */
  flag: string | null;
  /** Cities in the order they were visited, most recent trip first, without repeats. */
  cities: string[];
  /** The year of the most recent finished trip there. */
  year: number | null;
  /** The finished trips that touched this country, most recent first. */
  tripIds: string[];
  /** The city whose photo the card uses (the first one that has its own photo is picked by the screen). */
  photoCities: string[];
  /** True when the stamp comes only from places the person added by hand (no finished trip). */
  addedByYou: boolean;
};

export type UpNext = { tripId: string; title: string; flag: string | null; when: string | null };

export type TrailStamps = {
  stamps: CountryStamp[];
  upNext: UpNext[];
  /** The places added by hand, newest first, so they can be removed. */
  added: VisitedPlace[];
  countries: number;
  cities: number;
  /** Whole percent of the 195 countries, rounded down. Null until it reaches 1%. */
  percentOfWorld: number | null;
};

export const COUNTRIES_IN_THE_WORLD = 195;

/** The flag emoji for a country name, or null when it has none. */
export function flagFor(country: string | null | undefined): string | null {
  const code = country ? COUNTRY_CODES[country] : undefined;
  if (!code) return null;
  return String.fromCodePoint(...[...code].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Mar 2027" from a YYYY-MM-DD date. */
export function monthYear(iso: string | null): string | null {
  if (!iso) return null;
  const [y, m] = iso.split('-').map(Number);
  return y && m >= 1 && m <= 12 ? `${MONTHS[m - 1]} ${y}` : null;
}

const cityKey = (city: string) => normalizeDestination(city).toLowerCase();

/** A stop's country; a stop the list doesn't know takes the country of the trip's first stop. */
function countryOfStop(stop: TripStop, first: TripStop): string | null {
  return stopCountry(stop) ?? stopCountry(first);
}

export function buildTrailStamps(trips: readonly StampTrip[], stops: readonly StampStop[], today: string, places: readonly VisitedPlace[] = []): TrailStamps {
  const stopsByTrip = new Map<string, TripStop[]>();
  for (const s of stops) {
    const list = stopsByTrip.get(s.trip_id) ?? [];
    list.push({ city: s.city, country: s.country, nights: s.nights });
    stopsByTrip.set(s.trip_id, list);
  }

  // Finished trips, most recent first, so the first city seen for a country is its most recent one.
  const finished = trips.filter((t) => hasTripEnded(t, today)).sort((a, b) => (b.end_date ?? '').localeCompare(a.end_date ?? ''));
  const byCountry = new Map<string, CountryStamp>();
  const allCities = new Set<string>();

  for (const trip of finished) {
    const tripStops = stopsOrDestination(trip.destination, stopsByTrip.get(trip.id) ?? []);
    for (const stop of tripStops) {
      const country = countryOfStop(stop, tripStops[0]);
      if (!country) continue; // no country known: nothing to stamp
      allCities.add(`${country}|${cityKey(stop.city)}`);
      let stamp = byCountry.get(country);
      if (!stamp) {
        stamp = { country, flag: flagFor(country), cities: [], year: null, tripIds: [], photoCities: [], addedByYou: false };
        byCountry.set(country, stamp);
      }
      if (!stamp.cities.some((c) => cityKey(c) === cityKey(stop.city))) stamp.cities.push(normalizeDestination(stop.city));
      if (!stamp.tripIds.includes(trip.id)) stamp.tripIds.push(trip.id);
      if (stamp.year === null) stamp.year = Number((trip.end_date ?? '').slice(0, 4)) || null;
    }
  }
  // Places added by hand join the same country, or make a stamp of their own.
  for (const place of places) {
    let stamp = byCountry.get(place.country);
    if (!stamp) {
      stamp = { country: place.country, flag: flagFor(place.country), cities: [], year: null, tripIds: [], photoCities: [], addedByYou: true };
      byCountry.set(place.country, stamp);
    }
    if (place.city) {
      allCities.add(`${place.country}|${cityKey(place.city)}`);
      if (!stamp.cities.some((c) => cityKey(c) === cityKey(place.city!))) stamp.cities.push(normalizeDestination(place.city));
    }
    if (place.year !== null && (stamp.year === null || place.year > stamp.year)) stamp.year = place.year;
  }
  for (const stamp of byCountry.values()) stamp.photoCities = [...stamp.cities];

  // Most recent year first (no year last); countries with the same year keep the order they were reached.
  const stamps = [...byCountry.values()]
    .map((stamp, index) => ({ stamp, index }))
    .sort((a, b) => (b.stamp.year ?? -1) - (a.stamp.year ?? -1) || a.index - b.index)
    .map(({ stamp }) => stamp);

  const upNext = trips
    .filter((t) => !hasTripEnded(t, today))
    .sort((a, b) => (a.start_date ?? '9999').localeCompare(b.start_date ?? '9999'))
    .map((t): UpNext => {
      const tripStops = stopsOrDestination(t.destination, stopsByTrip.get(t.id) ?? []);
      return {
        tripId: t.id,
        title: t.destination_label ?? tripLabel(tripStops) ?? t.destination,
        flag: flagFor(countryOfStop(tripStops[0], tripStops[0])),
        when: monthYear(t.start_date),
      };
    });

  const counted = stamps.filter((s) => !NOT_COUNTED_AS_COUNTRIES.has(s.country) && COUNTRY_CODES[s.country]).length;
  const percent = Math.floor((counted / COUNTRIES_IN_THE_WORLD) * 100);
  return { stamps, upNext, added: [...places], countries: stamps.length, cities: allCities.size, percentOfWorld: percent >= 1 ? percent : null };
}

export async function fetchTrailStamps(supabase: SupabaseClient<Database>, today: string): Promise<TrailStamps> {
  const [trips, stops] = await Promise.all([
    supabase.from('trips').select('id, destination, destination_label, start_date, end_date, status'),
    supabase.from('trip_stops').select('trip_id, city, country, nights, position').order('position'),
  ]);
  if (trips.error) throw trips.error;
  // Stops are an extra: without them each trip is one stop, its destination.
  const stopRows = stops.error ? [] : (stops.data ?? []);
  // Places added by hand are an extra too: the page still works without them.
  const places = await fetchVisitedPlaces(supabase).catch(() => []);
  return buildTrailStamps(trips.data ?? [], stopRows, today, places);
}

/** One line for Profile and the page header: "5 countries · 14 cities". */
export function stampsSummary(t: Pick<TrailStamps, 'countries' | 'cities'>): string {
  return `${t.countries} ${t.countries === 1 ? 'country' : 'countries'} · ${t.cities} ${t.cities === 1 ? 'city' : 'cities'}`;
}
