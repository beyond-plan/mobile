/**
 * Offline B: changes made with no connection wait here and are sent, in order, when the phone is back online.
 * Kept per signed-in person in the app's own storage, and removed on sign-out and account deletion (sign-out
 * first tries to send them, and stops if it can't).
 *
 * Only changes that are safe to send later are queued: ticking a checklist item, ticking a "ready to go" item,
 * and adding an expense. Each is written so sending twice or late does no harm (a tick says "set to X", not
 * "flip"; an expense has its own id, so a repeat is recognised). Edits and deletes still need a connection.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ExpenseInput } from '@/data/expenses';
import { isConnectionError } from '@/lib/offlineCache';
import { addDropped, noteSynced, setPendingEntries } from '@/lib/outboxStatus';

export type OutboxOp =
  | { type: 'checklist.done'; itemId: string; done: boolean }
  | { type: 'ready.set'; tripId: string; itemKey: string; ready: boolean }
  | { type: 'expense.add'; tripId: string; currency: string; expenseId: string; input: ExpenseInput };

export type OutboxEntry = { id: string; op: OutboxOp; queuedAt: number };

// Inside the "tomo.cache." family so clearOfflineCache removes it with everything else.
const key = (userId: string) => `tomo.cache.outbox:${userId}`;

/** A random v4 id, made here so it works on every platform. */
export function newId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// One write at a time, so two quick taps can't overwrite each other's queue.
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(work: () => Promise<T>): Promise<T> {
  const next = chain.then(work, work);
  chain = next.catch(() => undefined);
  return next;
}

export async function loadOutbox(userId: string): Promise<OutboxEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    const parsed = raw ? (JSON.parse(raw) as OutboxEntry[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function save(userId: string, entries: OutboxEntry[]): Promise<void> {
  try {
    if (entries.length === 0) await AsyncStorage.removeItem(key(userId));
    else await AsyncStorage.setItem(key(userId), JSON.stringify(entries));
  } catch (error) {
    console.warn("Couldn't save the unsent changes:", error);
  }
  setPendingEntries(entries);
}

/** The same thing set again replaces the earlier entry (tick, untick, tick again sends one tick). */
const sameTarget = (a: OutboxOp, b: OutboxOp) =>
  (a.type === 'checklist.done' && b.type === 'checklist.done' && a.itemId === b.itemId) ||
  (a.type === 'ready.set' && b.type === 'ready.set' && a.tripId === b.tripId && a.itemKey === b.itemKey);

export function enqueue(userId: string, op: OutboxOp, now: number = Date.now()): Promise<OutboxEntry> {
  return serial(async () => {
    const entry: OutboxEntry = { id: newId(), op, queuedAt: now };
    const kept = (await loadOutbox(userId)).filter((e) => !sameTarget(e.op, op));
    await save(userId, [...kept, entry]);
    return entry;
  });
}

/** Reads what is waiting into the status store (on start and sign-in). */
export function refreshOutboxStatus(userId: string): Promise<void> {
  return serial(async () => setPendingEntries(await loadOutbox(userId)));
}

export type FlushResult = { sent: number; dropped: number; remaining: number };

/**
 * Sends what is waiting, oldest first. A "no connection" failure stops and keeps everything left. Any other
 * failure (not allowed, the item is gone) drops just that change and goes on, and is counted so the person is told.
 */
export function flushOutbox(userId: string, execute: (op: OutboxOp) => Promise<void>): Promise<FlushResult> {
  return serial(async () => {
    const entries = await loadOutbox(userId);
    let sent = 0;
    let dropped = 0;
    let index = 0;
    for (; index < entries.length; index++) {
      try {
        await execute(entries[index].op);
        sent++;
      } catch (error) {
        if (isConnectionError(error)) break;
        console.warn('A queued change was refused and dropped:', error);
        dropped++;
      }
    }
    const remaining = entries.slice(index);
    if (sent + dropped > 0) await save(userId, remaining);
    else setPendingEntries(remaining);
    addDropped(dropped);
    if (sent > 0) noteSynced();
    return { sent, dropped, remaining: remaining.length };
  });
}

// ─── Showing waiting changes on screen ──────────────────────────────────────────

/** Checklist items as the person left them, including ticks that haven't been sent. */
export function withPendingChecklist<T extends { id: string; done: boolean }>(items: readonly T[], pending: readonly OutboxEntry[]): T[] {
  const done = new Map<string, boolean>();
  for (const e of pending) if (e.op.type === 'checklist.done') done.set(e.op.itemId, e.op.done);
  return items.map((i) => (done.has(i.id) ? { ...i, done: done.get(i.id)! } : i));
}

/** Ready-to-go ticks of one person on one trip, including ticks that haven't been sent. */
export function withPendingTicks(
  ticks: readonly { userId: string; itemKey: string }[],
  tripId: string,
  userId: string,
  pending: readonly OutboxEntry[],
): { userId: string; itemKey: string }[] {
  const mine = new Map<string, boolean>();
  for (const e of pending) if (e.op.type === 'ready.set' && e.op.tripId === tripId) mine.set(e.op.itemKey, e.op.ready);
  const kept = ticks.filter((t) => !(t.userId === userId && mine.has(t.itemKey)));
  const added = [...mine].filter(([, ready]) => ready).map(([itemKey]) => ({ userId, itemKey }));
  return [...kept, ...added];
}

/** Expenses added offline for a trip, oldest first, to show until they are sent. */
export function pendingExpenses(tripId: string, pending: readonly OutboxEntry[]): { expenseId: string; currency: string; input: ExpenseInput; queuedAt: number }[] {
  return pending.flatMap((e) => (e.op.type === 'expense.add' && e.op.tripId === tripId ? [{ expenseId: e.op.expenseId, currency: e.op.currency, input: e.op.input, queuedAt: e.queuedAt }] : []));
}
