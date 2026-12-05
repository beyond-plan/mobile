/**
 * Suggested destinations: a small, curated, LOCAL list, NOT a place-search integration (no
 * place-search service exists in this repository). People can also use anything they type (user
 * decision 2026-12-05, replacing "pick from this list only"). Spelling isn't checked.
 */
export type Destination = { id: string; name: string };

export const DESTINATIONS: readonly Destination[] = [
  { id: 'switzerland', name: 'Switzerland' },
  { id: 'dubai', name: 'Dubai' },
  { id: 'paris', name: 'Paris' },
  { id: 'london', name: 'London' },
  { id: 'rome', name: 'Rome' },
  { id: 'tokyo', name: 'Tokyo' },
  { id: 'kyoto', name: 'Kyoto' },
  { id: 'bali', name: 'Bali' },
  { id: 'new-york', name: 'New York' },
  { id: 'singapore', name: 'Singapore' },
  { id: 'bangkok', name: 'Bangkok' },
  { id: 'barcelona', name: 'Barcelona' },
  { id: 'amsterdam', name: 'Amsterdam' },
  { id: 'istanbul', name: 'Istanbul' },
  { id: 'maldives', name: 'Maldives' },
  { id: 'sydney', name: 'Sydney' },
  { id: 'cape-town', name: 'Cape Town' },
  { id: 'santorini', name: 'Santorini' },
  { id: 'reykjavik', name: 'Reykjavik' },
  { id: 'marrakesh', name: 'Marrakesh' },
];

/** Pure, case-insensitive substring match on name. Capped so the result list stays short on-screen. */
export function searchDestinations(query: string, limit = 6): readonly Destination[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return DESTINATIONS.filter((d) => d.name.toLowerCase().includes(q)).slice(0, limit);
}

export const MAX_DESTINATION_LENGTH = 80;

/** Tidies a typed destination; one that matches a suggestion takes its spelling ("paris" → "Paris"). */
export function normalizeDestination(text: string): string {
  const tidy = text.trim().replace(/\s+/g, ' ');
  return DESTINATIONS.find((d) => d.name.toLowerCase() === tidy.toLowerCase())?.name ?? tidy;
}
