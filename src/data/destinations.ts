/**
 * A small, curated, LOCAL destination list — NOT a place-search integration. No place-search API
 * (free or paid) exists anywhere in this repository (confirmed by search before writing this file:
 * no Places/geocoding dependency, env var, or client). Adding a paid place-search service is its own
 * decision and has not been requested or approved here. This list exists only so the Create Trip
 * destination field can be "pick from known places" rather than unrestricted free text, per product
 * decision (2026-11-28). It intentionally covers a couple dozen well-known places, not the world —
 * never present it as comprehensive place coverage.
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
