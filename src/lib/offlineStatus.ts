/** Which screens are currently showing a saved copy (and since when), so one notice can say so. */
import { useSyncExternalStore } from 'react';

const stale = new Map<string, number>();
const listeners = new Set<() => void>();
let snapshot: number | null = null;

function publish() {
  // The oldest copy on screen is the honest one to show.
  snapshot = stale.size ? Math.min(...stale.values()) : null;
  listeners.forEach((l) => l());
}

export function setStale(id: string, savedAt: number | null) {
  const had = stale.get(id);
  if (savedAt === null) {
    if (had === undefined) return;
    stale.delete(id);
  } else {
    if (had === savedAt) return;
    stale.set(id, savedAt);
  }
  publish();
}

export function useStaleSince(): number | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => snapshot,
    () => null,
  );
}

export function describeSavedAt(savedAt: number, now: number = Date.now(), locale?: string): string {
  const d = new Date(savedAt);
  const sameDay = new Date(now).toDateString() === d.toDateString();
  const time = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(d);
  return sameDay ? `today at ${time}` : `${new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(d)} at ${time}`;
}
