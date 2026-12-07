import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useId, useRef, useState } from 'react';

import { isConnectionError, loadCache, saveCache } from '@/lib/offlineCache';
import { setStale } from '@/lib/offlineStatus';
import { useSyncedVersion } from '@/lib/outboxStatus';

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  /** savedAt is set when this is a saved copy shown because there's no connection. */
  | { status: 'ready'; data: T; savedAt?: number };

/**
 * Loads data every time the screen gains focus, like the Trips tab (useTripsList.ts), so tab screens
 * kept mounted in the background still show a trip created elsewhere. A refocus refresh keeps the
 * current data on screen until the new result arrives instead of flashing back to loading. Pass
 * `load = null` to wait (e.g. no signed-in user yet). `load` must be memoized by the caller.
 *
 * Pass `cacheKey` (src/lib/offlineCache.ts) to keep a saved copy: with no connection the screen shows the last
 * copy, and Screen tells the person it's a saved copy. Other failures (not allowed, server errors) still show
 * the error. Only for data that survives being saved as text.
 */
export function useFocusLoad<T>(load: (() => Promise<T>) | null, errorMessage: string, cacheKey?: string | null) {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' });
  const id = useId();
  const synced = useSyncedVersion();
  const lastSynced = useRef(synced);

  const run = useCallback(
    (isCancelled: () => boolean) => {
      if (!load) return;
      load()
        .then((data) => {
          if (isCancelled()) return;
          setState({ status: 'ready', data });
          if (cacheKey) void saveCache(cacheKey, data);
        })
        .catch(async (error) => {
          console.warn('Failed to load screen data:', error);
          const saved = cacheKey && isConnectionError(error) ? await loadCache<T>(cacheKey) : null;
          if (isCancelled()) return;
          if (saved) setState({ status: 'ready', data: saved.data, savedAt: saved.savedAt });
          else setState({ status: 'error', message: errorMessage });
        });
    },
    [load, errorMessage, cacheKey],
  );

  const savedAt = state.status === 'ready' ? (state.savedAt ?? null) : null;
  useEffect(() => {
    setStale(id, savedAt);
    return () => setStale(id, null);
  }, [id, savedAt]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      run(() => cancelled);
      return () => {
        cancelled = true;
      };
    }, [run]),
  );

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    run(() => false);
  }, [run]);

  /** Reloads in the background, keeping the current data on screen (e.g. after saving a change). */
  const refresh = useCallback(() => run(() => false), [run]);

  // Changes made offline were just sent: show what the server now has.
  useEffect(() => {
    if (synced === lastSynced.current) return;
    lastSynced.current = synced;
    run(() => false);
  }, [synced, run]);

  /** Changes the loaded data on screen right away (e.g. an instant tick), before or after saving it. */
  const update = useCallback((change: (data: T) => T) => {
    setState((prev) => (prev.status === 'ready' ? { ...prev, data: change(prev.data) } : prev));
  }, []);

  return { state, retry, refresh, update };
}
