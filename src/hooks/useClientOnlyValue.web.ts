import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

// Returns `server` during static/server rendering and hydration, then `client` in the browser.
// useSyncExternalStore re-renders after hydration without calling setState inside an effect.
export function useClientOnlyValue<S, C>(server: S, client: C): S | C {
  const isClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );

  return isClient ? client : server;
}
