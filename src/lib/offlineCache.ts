/**
 * A saved copy of what each screen last loaded, so trips, the itinerary, "Ready to go" and the rest can still be
 * read with no signal. Kept per signed-in person on this phone only, and wiped on sign-out and account deletion.
 * Plain text in the app's own storage: it holds trip details, never document files.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { clearOfflineFiles } from '@/lib/offlineFiles';

const PREFIX = 'tomo.cache.v2:';
// Older versions' copies may have a different shape, so a new version starts clean; clearing removes every version.
const ANY_VERSION = 'tomo.cache.';

type Saved = { savedAt: number; json: string };

// Maps and Sets (some screens build them) survive the round trip as tagged arrays.
function replacer(_key: string, value: unknown): unknown {
  if (value instanceof Map) return { __map: [...value.entries()] };
  if (value instanceof Set) return { __set: [...value.values()] };
  return value;
}
function reviver(_key: string, value: unknown): unknown {
  if (value && typeof value === 'object') {
    const v = value as { __map?: [unknown, unknown][]; __set?: unknown[] };
    if (Array.isArray(v.__map)) return new Map(v.__map);
    if (Array.isArray(v.__set)) return new Set(v.__set);
  }
  return value;
}

export const cacheKey = (userId: string, name: string) => `${PREFIX}${userId}:${name}`;

/** Never throws: if the phone's storage fails, the screen simply has no saved copy. */
export async function saveCache(key: string, data: unknown, now: number = Date.now()): Promise<void> {
  try {
    const saved: Saved = { savedAt: now, json: JSON.stringify(data, replacer) };
    await AsyncStorage.setItem(key, JSON.stringify(saved));
  } catch (error) {
    console.warn("Couldn't save an offline copy:", error);
  }
}

export async function loadCache<T>(key: string): Promise<{ data: T; savedAt: number } | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Saved;
    return { data: JSON.parse(saved.json, reviver) as T, savedAt: saved.savedAt };
  } catch {
    return null;
  }
}

export async function clearOfflineCache(): Promise<void> {
  await clearOfflineFiles();
  try {
    const keys = await AsyncStorage.getAllKeys();
    const mine = keys.filter((k) => k.startsWith(ANY_VERSION));
    if (mine.length > 0) await AsyncStorage.multiRemove(mine);
  } catch (error) {
    console.warn("Couldn't clear the offline copies:", error);
  }
}

/** True for "no connection" style failures, not for "you aren't allowed" or "bad request" ones. */
export function isConnectionError(error: unknown): boolean {
  const text = `${(error as { message?: string })?.message ?? ''} ${String(error)}`.toLowerCase();
  return /network request failed|failed to fetch|fetch failed|network error|timed out|timeout|offline|internet|econn|enotfound/.test(text);
}
