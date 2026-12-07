/** What the emergency card shows for a place (numbers: src/content/emergencyNumbers.ts). */
import { EMERGENCY_NUMBERS } from '@/content/emergencyNumbers';
import { destinationCountry } from '@/data/destinations';

/** Most mobile networks pass 112 to the local emergency service, so it is the answer when the country is unknown. */
export const FALLBACK_NUMBER = '112';

export const COUNTRIES: readonly string[] = Object.keys(EMERGENCY_NUMBERS);

/** The country of a trip's destination: a listed place, or a destination that is itself a country's name. */
export function countryForDestination(destination: string | null | undefined): string | null {
  if (!destination?.trim()) return null;
  const listed = destinationCountry(destination);
  if (listed && EMERGENCY_NUMBERS[listed]) return listed;
  const name = destination.trim().toLowerCase();
  return COUNTRIES.find((c) => c.toLowerCase() === name) ?? null;
}

export type NumberRow = { service: string; numbers: readonly string[] };

/** One row when all three services share the same numbers; the fallback when the country isn't known. */
export function emergencyRows(country: string | null): NumberRow[] {
  const entry = country ? EMERGENCY_NUMBERS[country] : undefined;
  if (!entry) return [{ service: 'Emergency', numbers: [FALLBACK_NUMBER] }];
  const [police, ambulance, fire] = entry;
  if (police.join() === ambulance.join() && ambulance.join() === fire.join() && police.length) {
    return [{ service: 'Police, ambulance and fire', numbers: police }];
  }
  const rows = [
    { service: 'Police', numbers: police },
    { service: 'Ambulance', numbers: ambulance },
    { service: 'Fire', numbers: fire },
  ].filter((r) => r.numbers.length > 0);
  // A service the source has no number for: offer the fallback so nothing is left without one.
  return rows.length === 3 ? rows : [...rows, { service: 'Any emergency', numbers: [FALLBACK_NUMBER] }];
}

/** Countries whose name contains the text, names starting with it first. Nothing typed: nothing listed. */
export function searchCountries(query: string, limit = 8): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts = COUNTRIES.filter((c) => c.toLowerCase().startsWith(q));
  const contains = COUNTRIES.filter((c) => !c.toLowerCase().startsWith(q) && c.toLowerCase().includes(q));
  return [...starts, ...contains].slice(0, limit);
}
