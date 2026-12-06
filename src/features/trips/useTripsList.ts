import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useId, useState } from 'react';

import { assembleTripsListItems, fetchUserTrips, type TripsListItem } from '@/data/trips';
import { cacheKey, isConnectionError, loadCache, saveCache } from '@/lib/offlineCache';
import { setStale } from '@/lib/offlineStatus';
import { getSupabaseClient } from '@/lib/supabase/client';

// No central device-locale wiring exists yet — 'en-IN' matches every fixture and src/lib test in the
// codebase today (see the same note in trips/[tripId]/index.tsx).
const LOCALE = 'en-IN';

export type LoadTripsListResult =
  /** savedAt is set when this is the saved copy shown because there's no connection. */
  | { status: 'ok'; trips: readonly TripsListItem[]; savedAt?: number }
  | { status: 'error'; message: string };

/**
 * Pure (no React) fetch-and-assemble step, exported separately so it's directly unit-testable
 * without rendering — see src/__tests__/trips-route-test.tsx.
 */
export async function loadTripsListPage(userId: string): Promise<LoadTripsListResult> {
  try {
    const rows = await fetchUserTrips(getSupabaseClient(), userId);
    const trips = assembleTripsListItems(rows, LOCALE);
    void saveCache(cacheKey(userId, 'trips'), trips);
    return { status: 'ok', trips };
  } catch (error) {
    console.warn('Failed to load trips:', error);
    const saved = isConnectionError(error) ? await loadCache<TripsListItem[]>(cacheKey(userId, 'trips')) : null;
    if (saved) return { status: 'ok', trips: saved.data, savedAt: saved.savedAt };
    return { status: 'error', message: "Couldn't load your trips. Please try again." };
  }
}

export type UseTripsListResult = {
  /** null while loading; a (possibly empty) list once loaded successfully. */
  trips: readonly TripsListItem[] | null;
  errorMessage: string | null;
  retry: () => void;
};

/**
 * Refetches the signed-in user's trips every time the Trips screen regains FOCUS, not just once on
 * mount. Fixes a live bug found 2026-11-29: a trip created during the same session never appeared on
 * the Trips tab without a full app restart. Root cause — the Trips tab's `index` screen is this
 * stack's anchor (`trips/_layout.tsx`'s `unstable_settings.anchor`), so Expo Router keeps it mounted
 * in the background while Create Trip / Trip Overview are pushed on top of it; a plain `useEffect`
 * only ran once on that first mount, so its one-time fetch had already run before the new trip
 * existed. `useFocusEffect` re-runs every time this screen becomes the focused screen again —
 * including the first time, so a fresh load still works exactly as before.
 *
 * A failed load never sets `trips` to `[]` — it stays `null`, so the caller can never mistake "we
 * don't know yet / it failed" for "we checked and there are zero trips".
 */
export function useTripsList(userId: string | null): UseTripsListResult {
  const [fetchedTrips, setFetchedTrips] = useState<readonly TripsListItem[] | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const id = useId();
  useEffect(() => {
    setStale(id, savedAt);
    return () => setStale(id, null);
  }, [id, savedAt]);

  const load = useCallback(async (uid: string, isCancelled: () => boolean) => {
    const result = await loadTripsListPage(uid);
    if (isCancelled()) return;
    if (result.status === 'ok') {
      setFetchedTrips(result.trips);
      setSavedAt(result.savedAt ?? null);
      setErrorMessage(null);
    } else {
      setErrorMessage(result.message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      load(userId, () => cancelled);
      return () => {
        cancelled = true;
      };
    }, [userId, load]),
  );

  const retry = useCallback(() => {
    if (!userId) return;
    // Clears the error immediately so Retry shows the loading state right away, rather than waiting
    // for the new attempt to resolve before the stale error disappears. Calls `load` directly (not
    // via a focus event) since the screen is already focused.
    setErrorMessage(null);
    load(userId, () => false);
  }, [userId, load]);

  // No session means no trips to fetch — derived directly rather than ever set to `[]` from `load`,
  // so there is nothing to actually fetch in that case.
  return { trips: userId ? fetchedTrips : [], errorMessage, retry };
}
