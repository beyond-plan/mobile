/** What the unsent-changes queue is doing right now, so screens can show it (see src/lib/outbox.ts). */
import { useSyncExternalStore } from 'react';

import type { OutboxEntry } from '@/lib/outbox';

type State = { pending: readonly OutboxEntry[]; dropped: number; synced: number };

let state: State = { pending: [], dropped: 0, synced: 0 };
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export const setPendingEntries = (pending: readonly OutboxEntry[]) => set({ pending });
/** Changes the server refused (not allowed, item gone): dropped, and counted so the person is told. */
export const addDropped = (n: number) => n > 0 && set({ dropped: state.dropped + n });
export const clearDropped = () => state.dropped !== 0 && set({ dropped: 0 });
/** Bumped after queued changes were sent, so screens reload what they show. */
export const noteSynced = () => set({ synced: state.synced + 1 });
export const resetOutboxStatus = () => set({ pending: [], dropped: 0 });

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export const usePendingChanges = () => useSyncExternalStore(subscribe, () => state.pending, () => state.pending);
export const useDroppedChanges = () => useSyncExternalStore(subscribe, () => state.dropped, () => 0);
export const useSyncedVersion = () => useSyncExternalStore(subscribe, () => state.synced, () => 0);
