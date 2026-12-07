import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { executeOutboxOp } from '@/data/outboxExecute';
import { addExpense, pendingExpenseRow } from '@/data/expenses';
import { Screen } from '@/components/ui';
import { clearOfflineCache } from '@/lib/offlineCache';
import { enqueue, flushOutbox, loadOutbox, newId, pendingExpenses, refreshOutboxStatus, withPendingChecklist, withPendingTicks, type OutboxOp } from '@/lib/outbox';
import { addDropped, clearDropped, resetOutboxStatus } from '@/lib/outboxStatus';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const offline = () => Object.assign(new Error('Network request failed'), {});
const tick = (itemId: string, done: boolean): OutboxOp => ({ type: 'checklist.done', itemId, done });
const EXPENSE = { amount: '250', description: 'Taxi', spentOn: '2026-06-10' };

beforeEach(async () => {
  await AsyncStorage.clear();
  resetOutboxStatus();
  clearDropped();
});

describe('the unsent-changes queue', () => {
  it('keeps changes per person, in order, and a repeat of the same tick replaces the earlier one', async () => {
    await enqueue('u1', tick('i1', true));
    await enqueue('u1', { type: 'ready.set', tripId: 't', itemKey: 'passport', ready: true });
    await enqueue('u1', tick('i1', false)); // tick then untick the same item: one entry, latest wins
    await enqueue('u2', tick('i9', true));
    expect((await loadOutbox('u1')).map((e) => e.op)).toEqual([{ type: 'ready.set', tripId: 't', itemKey: 'passport', ready: true }, tick('i1', false)]);
    expect(await loadOutbox('u2')).toHaveLength(1);
  });

  it('sends oldest first and empties the queue', async () => {
    await enqueue('u1', tick('a', true));
    await enqueue('u1', tick('b', true));
    const sent: string[] = [];
    const result = await flushOutbox('u1', async (op) => void sent.push((op as { itemId: string }).itemId));
    expect(sent).toEqual(['a', 'b']);
    expect(result).toEqual({ sent: 2, dropped: 0, remaining: 0 });
    expect(await loadOutbox('u1')).toEqual([]);
  });

  it('stops at the first connection failure and keeps everything left, in order', async () => {
    await enqueue('u1', tick('a', true));
    await enqueue('u1', tick('b', true));
    await enqueue('u1', tick('c', true));
    let calls = 0;
    const result = await flushOutbox('u1', async () => {
      if (++calls === 2) throw offline();
    });
    expect(result).toEqual({ sent: 1, dropped: 0, remaining: 2 });
    expect((await loadOutbox('u1')).map((e) => (e.op as { itemId: string }).itemId)).toEqual(['b', 'c']);
  });

  it('drops a change the server refuses, carries on, and says so', async () => {
    await enqueue('u1', tick('gone', true));
    await enqueue('u1', tick('ok', true));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const result = await flushOutbox('u1', async (op) => {
      if ((op as { itemId: string }).itemId === 'gone') throw new Error('Checklist item not found or not editable.');
    });
    warn.mockRestore();
    expect(result).toEqual({ sent: 1, dropped: 1, remaining: 0 });
    expect(await loadOutbox('u1')).toEqual([]);
  });

  it('is wiped by clearing the offline copies (sign-out)', async () => {
    await enqueue('u1', tick('a', true));
    await clearOfflineCache();
    expect(await loadOutbox('u1')).toEqual([]);
  });

  it('makes ids that look like v4 uuids and differ', () => {
    expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newId()).not.toBe(newId());
  });
});

describe('showing waiting changes', () => {
  it('overlays unsent checklist ticks', async () => {
    await enqueue('u1', tick('i2', true));
    const pending = await loadOutbox('u1');
    const items = [{ id: 'i1', done: false }, { id: 'i2', done: false }];
    expect(withPendingChecklist(items, pending)).toEqual([{ id: 'i1', done: false }, { id: 'i2', done: true }]);
    expect(withPendingChecklist(items, [])).toEqual(items);
  });

  it('overlays your unsent ready ticks, adding and removing, for that trip only', async () => {
    await enqueue('u1', { type: 'ready.set', tripId: 't', itemKey: 'visa', ready: true });
    await enqueue('u1', { type: 'ready.set', tripId: 't', itemKey: 'passport', ready: false });
    await enqueue('u1', { type: 'ready.set', tripId: 'other', itemKey: 'tickets', ready: true });
    const ticks = [{ userId: 'u1', itemKey: 'passport' }, { userId: 'u2', itemKey: 'passport' }];
    const result = withPendingTicks(ticks, 't', 'u1', await loadOutbox('u1'));
    expect(result).toEqual(expect.arrayContaining([{ userId: 'u2', itemKey: 'passport' }, { userId: 'u1', itemKey: 'visa' }]));
    expect(result).toHaveLength(2);
  });

  it('turns an unsent expense into a row the budget can list, converted if paid in another currency', async () => {
    await enqueue('u1', { type: 'expense.add', tripId: 't', currency: 'INR', expenseId: 'e-1', input: { ...EXPENSE, category: 'transport' } }, 1000);
    await enqueue('u1', { type: 'expense.add', tripId: 't', currency: 'INR', expenseId: 'e-2', input: { amount: '10', description: 'Coffee', spentOn: '2026-06-10', foreign: { currency: 'USD', rate: '83' } } }, 2000);
    const mine = pendingExpenses('t', await loadOutbox('u1'));
    expect(mine.map((p) => p.expenseId)).toEqual(['e-1', 'e-2']);
    expect(pendingExpenses('other', await loadOutbox('u1'))).toEqual([]);
    expect(pendingExpenseRow(mine[0], 't', 'u1')).toMatchObject({ id: 'e-1', trip_id: 't', amount_minor: 25000, category: 'transport', created_by: 'u1', paid_by: null });
    expect(pendingExpenseRow(mine[1], 't', 'u1')).toMatchObject({ amount_minor: 83000, original_currency: 'USD', original_amount_minor: 1000 });
  });

  it('shows a notice on screens while changes wait, and tells you about dropped ones', async () => {
    const view = await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <Screen>
          <></>
        </Screen>
      </SafeAreaProvider>,
    );
    expect(screen.queryByTestId('pending-notice')).toBeNull();
    await act(async () => {
      await enqueue('u1', tick('a', true));
    });
    expect(screen.getByTestId('pending-notice').props.children).toMatch(/^1 change is waiting to send\./);
    await act(async () => {
      await enqueue('u1', tick('b', true));
    });
    expect(screen.getByTestId('pending-notice').props.children).toMatch(/^2 changes are waiting/);
    await act(async () => addDropped(1));
    expect(screen.getByText(/^1 change made offline couldn’t be saved/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('dropped-notice')); // tapping dismisses it
    expect(screen.queryByTestId('dropped-notice')).toBeNull();
    await act(async () => {
      await flushOutbox('u1', async () => undefined);
    });
    expect(screen.queryByTestId('pending-notice')).toBeNull();
    await view.unmount();
  });

  it('reads what is waiting at start-up', async () => {
    await enqueue('u1', tick('a', true));
    resetOutboxStatus();
    await refreshOutboxStatus('u1');
    const view = await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <Screen>
          <></>
        </Screen>
      </SafeAreaProvider>,
    );
    expect(screen.getByTestId('pending-notice')).toBeTruthy();
    await view.unmount();
  });
});

describe('sending a queued change', () => {
  it('runs each kind through the same data calls the screens use', async () => {
    const { client, calls } = fakeSupabase({
      'checklist_items.update': [{ data: [{ id: 'i1' }] }],
      'trip_readiness.insert': [{ data: null }],
      'expenses.insert': [{ data: { id: 'e-1' } }],
    });
    await executeOutboxOp(client, 'u1', tick('i1', true));
    await executeOutboxOp(client, 'u1', { type: 'ready.set', tripId: 't', itemKey: 'visa', ready: true });
    await executeOutboxOp(client, 'u1', { type: 'expense.add', tripId: 't', currency: 'INR', expenseId: 'e-1', input: EXPENSE });
    expect(calls.map((c) => `${c.table}.${c.op}`)).toEqual(['checklist_items.update', 'trip_readiness.insert', 'expenses.insert']);
    expect(calls[2].values).toMatchObject({ id: 'e-1', trip_id: 't', amount_minor: 25000, description: 'Taxi' });
  });

  it('treats an expense that was already saved (same id) as done, but not other failures', async () => {
    const dup = fakeSupabase({ 'expenses.insert': [{ error: { code: '23505', message: 'duplicate key' } }] });
    await expect(executeOutboxOp(dup.client, 'u1', { type: 'expense.add', tripId: 't', currency: 'INR', expenseId: 'e-1', input: EXPENSE })).resolves.toBeUndefined();
    const denied = fakeSupabase({ 'expenses.insert': [{ error: { code: '42501', message: 'denied' } }] });
    await expect(executeOutboxOp(denied.client, 'u1', { type: 'expense.add', tripId: 't', currency: 'INR', expenseId: 'e-1', input: EXPENSE })).rejects.toBeTruthy();
  });

  it('adding an expense normally leaves the id to the database', async () => {
    const { client, calls } = fakeSupabase({ 'expenses.insert': [{ data: { id: 'new' } }] });
    await addExpense(client, 't', 'INR', EXPENSE);
    expect(calls[0].values).not.toHaveProperty('id');
  });
});
