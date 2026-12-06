/**
 * Suggested destinations: a curated, LOCAL list of cities and places (about 20), NOT a place-search integration
 * (no place-search service exists in this repository). People can also type anything else (user decision
 * 2026-12-05); it gets the general travel photo and the general "ready to go" list. Spelling isn't checked.
 *
 * country and tags choose the "ready to go" list for a trip (src/content/readiness.ts). Photos:
 * src/lib/destinationPhotos.ts. Generated from the destination research in 2026-12; edit by hand from now on.
 */
export type DestinationTag = 'beach' | 'hills' | 'snow' | 'desert' | 'temples' | 'city';
export type Destination = { id: string; name: string; country: string; tags: readonly DestinationTag[] };

export const DESTINATIONS: readonly Destination[] = [
  { id: 'switzerland', name: 'Switzerland', country: 'Switzerland', tags: ['hills', 'snow'] },
  { id: 'dubai', name: 'Dubai', country: 'United Arab Emirates', tags: ['desert', 'city'] },
  { id: 'paris', name: 'Paris', country: 'France', tags: ['city'] },
  { id: 'london', name: 'London', country: 'United Kingdom', tags: ['city'] },
  { id: 'rome', name: 'Rome', country: 'Italy', tags: ['city'] },
  { id: 'tokyo', name: 'Tokyo', country: 'Japan', tags: ['city'] },
  { id: 'kyoto', name: 'Kyoto', country: 'Japan', tags: ['temples'] },
  { id: 'bali', name: 'Bali', country: 'Indonesia', tags: ['beach', 'temples'] },
  { id: 'new-york', name: 'New York', country: 'United States', tags: ['city'] },
  { id: 'singapore', name: 'Singapore', country: 'Singapore', tags: ['city'] },
  { id: 'bangkok', name: 'Bangkok', country: 'Thailand', tags: ['temples', 'city'] },
  { id: 'barcelona', name: 'Barcelona', country: 'Spain', tags: ['city'] },
  { id: 'amsterdam', name: 'Amsterdam', country: 'Netherlands', tags: ['city'] },
  { id: 'istanbul', name: 'Istanbul', country: 'Turkey', tags: ['temples'] },
  { id: 'maldives', name: 'Maldives', country: 'Maldives', tags: ['beach'] },
  { id: 'sydney', name: 'Sydney', country: 'Australia', tags: ['beach', 'city'] },
  { id: 'cape-town', name: 'Cape Town', country: 'South Africa', tags: ['beach'] },
  { id: 'santorini', name: 'Santorini', country: 'Greece', tags: ['beach'] },
  { id: 'reykjavik', name: 'Reykjavik', country: 'Iceland', tags: ['snow'] },
  { id: 'marrakesh', name: 'Marrakesh', country: 'Morocco', tags: ['desert'] },
];

/**
 * Case-insensitive match on name, then country ("india" lists Indian places). Names that start with the
 * text come first. Capped so the result list stays short on-screen.
 */
export function searchDestinations(query: string, limit = 6): readonly Destination[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts = DESTINATIONS.filter((d) => d.name.toLowerCase().startsWith(q));
  const contains = DESTINATIONS.filter((d) => !d.name.toLowerCase().startsWith(q) && d.name.toLowerCase().includes(q));
  const byCountry = DESTINATIONS.filter((d) => !d.name.toLowerCase().includes(q) && d.country.toLowerCase().startsWith(q));
  return [...starts, ...contains, ...byCountry].slice(0, limit);
}

export const MAX_DESTINATION_LENGTH = 80;

/** Tidies a typed destination; one that matches a suggestion takes its spelling ("paris" → "Paris"). */
export function normalizeDestination(text: string): string {
  const tidy = text.trim().replace(/\s+/g, ' ');
  return DESTINATIONS.find((d) => d.name.toLowerCase() === tidy.toLowerCase())?.name ?? tidy;
}

function find(destination: string): Destination | undefined {
  const name = destination.trim().toLowerCase();
  return DESTINATIONS.find((d) => d.name.toLowerCase() === name);
}

/** The country of a suggested destination; null for anything typed freely. */
export function destinationCountry(destination: string): string | null {
  return find(destination)?.country ?? null;
}

/** What kind of place it is, for packing lists; empty for anything typed freely. */
export function destinationTags(destination: string): readonly DestinationTag[] {
  return find(destination)?.tags ?? [];
}
