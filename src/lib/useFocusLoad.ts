import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T };

/**
 * Loads data every time the screen gains focus, like the Trips tab (useTripsList.ts), so tab screens
 * kept mounted in the background still show a trip created elsewhere. A refocus refresh keeps the
 * current data on screen until the new result arrives instead of flashing back to loading. Pass
 * `load = null` to wait (e.g. no signed-in user yet). `load` must be memoized by the caller.
 */
export function useFocusLoad<T>(load: (() => Promise<T>) | null, errorMessage: string) {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' });

  const run = useCallback(
    (isCancelled: () => boolean) => {
      if (!load) return;
      load()
        .then((data) => {
          if (!isCancelled()) setState({ status: 'ready', data });
        })
        .catch((error) => {
          console.warn('Failed to load screen data:', error);
          if (!isCancelled()) setState({ status: 'error', message: errorMessage });
        });
    },
    [load, errorMessage],
  );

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

  /** Changes the loaded data on screen right away (e.g. an instant tick), before or after saving it. */
  const update = useCallback((change: (data: T) => T) => {
    setState((prev) => (prev.status === 'ready' ? { status: 'ready', data: change(prev.data) } : prev));
  }, []);

  return { state, retry, refresh, update };
}
