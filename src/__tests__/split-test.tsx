import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BalancesChangedError, fetchBalances, recordRepayment, undoRepayment } from '@/data/balances';
import { assembleBudgetProps } from '@/data/budget';
import { addExpense, fetchExpenseFormData, validateExpenseInput } from '@/data/expenses';
import { namePeople } from '@/data/people';
import { balances, shares, suggestedPayments } from '@/data/splits';
import { balanceLines } from '@/features/balances/balanceLines';
import { BalancesScreen, type BalancesScreenProps } from '@/features/balances/BalancesScreen';
import { ExpenseFormContainer } from '@/features/budget/ExpenseFormContainer';
import { excludedTripsNote } from '@/lib/money';
import { getSupabaseClient } from '@/lib/supabase/client';
import { fakeSupabase } from '@/test-support/fakeSupabase';

jest.mock('@/lib/supabase/client', () => ({ getSupabaseClient: jest.fn() }));
jest.mock('@/lib/supabase/AuthProvider', () => ({ useAuth: () => ({ session: { user: { id: 'a' } } }) }));

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const MEMBERS = { data: [{ user_id: 'a', display_name: 'Asha' }, { user_id: 'b', display_name: 'Ben' }] };
const TRIP = { data: { id: 't', owner_id: 'a', destination: 'Paris', currency: 'INR' } };
const SPLIT_ROW = { amount_minor: 1000, paid_by: 'a', split_between: ['a', 'b'] };
const balanceQueue = (repayments: unknown[] = []) => ({
  'trips.select': [TRIP],
  'rpc.list_trip_travellers': [MEMBERS],
  'expenses.select': [{ data: [SPLIT_ROW, { amount_minor: 99, paid_by: null, split_between: null }] }],
  'repayments.select': [{ data: repayments }],
});
const REPAID = { id: 'r1', from_user: 'b', to_user: 'a', amount_minor: 500, created_at: '2026-12-05T10:00:00Z' };

describe('splitting arithmetic', () => {
  it('shares equally, giving what is left over to the first ids so the parts add up', () => {
    expect(Object.fromEntries(shares(100, ['c', 'a', 'b']))).toEqual({ a: 34, b: 33, c: 33 });
    expect(Object.fromEntries(shares(1, ['b', 'a']))).toEqual({ a: 1, b: 0 });
  });

  it('nets what was paid against what was shared and repaid', () => {
    const net = balances(
      [{ amountMinor: 900, split: { paidBy: 'a', between: ['a', 'b', 'c'] } }],
      [{ fromId: 'b', toId: 'a', amountMinor: 300 }],
    );
    expect(Object.fromEntries(net)).toEqual({ a: 300, b: 0, c: -300 });
  });

  it('suggests payments that clear every balance', () => {
    const net = new Map([['a', 700], ['b', -200], ['c', -500], ['d', 0]]);
    expect(suggestedPayments(net)).toEqual([
      { fromId: 'c', toId: 'a', amountMinor: 500 },
      { fromId: 'b', toId: 'a', amountMinor: 200 },
    ]);
  });

  it('names travellers, and numbers people who have left', () => {
    expect(namePeople(['z', 'y', 'a'], MEMBERS.data, 'a').map((p) => p.name)).toEqual(['Asha (you)', 'Ben', 'Someone who left 1', 'Someone who left 2']);
  });
});

describe('balances data', () => {
  it('counts only split expenses, and writes them from your side', async () => {
    const data = await fetchBalances(fakeSupabase(balanceQueue()).client, 't', 'a');
    expect(data.payments).toEqual([{ fromId: 'b', toId: 'a', amountMinor: 500 }]);
    const lines = balanceLines(data, 'a', 'en-IN');
    expect(lines.payments).toEqual([{ key: 'b-a', text: 'Ben pays you ₹5', canMark: true }]);
    expect(lines.people.map((p) => p.summary)).toEqual(['You get back ₹5', 'Owes ₹5']);
    expect(balanceLines(data, 'z', 'en-IN').payments[0].canMark).toBe(false);
  });

  it('records a payment that is still due', async () => {
    const { client, calls } = fakeSupabase(balanceQueue());
    await recordRepayment(client, 't', 'a', { fromId: 'b', toId: 'a', amountMinor: 500 });
    expect(calls.find((c) => c.op === 'insert')?.values).toEqual({ trip_id: 't', from_user: 'b', to_user: 'a', amount_minor: 500 });
  });

  it('saves nothing when the other person has already recorded it', async () => {
    const { client, calls } = fakeSupabase(balanceQueue([REPAID]));
    await expect(recordRepayment(client, 't', 'a', { fromId: 'b', toId: 'a', amountMinor: 500 })).rejects.toBeInstanceOf(BalancesChangedError);
    expect(calls.some((c) => c.op === 'insert')).toBe(false);
  });

  it('treats an undo that removed nothing as a failure', async () => {
    await expect(undoRepayment(fakeSupabase({ 'repayments.delete': [{ data: [] }] }).client, 'r1')).rejects.toThrow('not removable');
  });
});

describe('balances screen', () => {
  const props = (o: Partial<BalancesScreenProps> = {}): BalancesScreenProps => ({
    destination: 'Paris',
    started: true,
    people: [],
    payments: [{ key: 'b-a', text: 'Ben pays you ₹5', canMark: true }],
    repayments: [],
    working: false,
    errorMessage: null,
    onMarkPaid: jest.fn(),
    onUndo: jest.fn(),
    onBack: jest.fn(),
    ...o,
  });

  it('asks for a second tap before recording', async () => {
    const onMarkPaid = jest.fn();
    await renderScreen(<BalancesScreen {...props({ onMarkPaid })} />);
    await press('payment-mark-b-a');
    expect(onMarkPaid).not.toHaveBeenCalled();
    await press('payment-mark-b-a-confirm');
    expect(onMarkPaid).toHaveBeenCalledWith('b-a');
  });

  it('offers no button on a payment between other people', async () => {
    await renderScreen(<BalancesScreen {...props({ payments: [{ key: 'b-c', text: 'Ben pays Cara ₹5', canMark: false }] })} />);
    expect(screen.queryByTestId('payment-mark-b-c')).toBeNull();
  });

  it('explains itself before anything is split, and says when all is settled', async () => {
    const view = await renderScreen(<BalancesScreen {...props({ started: false, payments: [] })} />);
    expect(screen.getByTestId('balances-empty')).toBeTruthy();
    await view.unmount();
    await renderScreen(<BalancesScreen {...props({ payments: [] })} />);
    expect(screen.getByTestId('balances-settled')).toBeTruthy();
  });
});

describe('splitting an expense', () => {
  it('needs at least one person', () => {
    const input = { amount: '10', description: 'Taxi', spentOn: '2026-06-10', split: { paidBy: 'a', between: [] } };
    expect(validateExpenseInput(input, 'INR')).toEqual({ split: 'Pick at least one person to share it.' });
  });

  it('saves who paid and who shares, clears both when turned off, and otherwise leaves them alone', async () => {
    const base = { amount: '10', description: 'Taxi', spentOn: '2026-06-10' };
    const { client, calls } = fakeSupabase({ 'expenses.insert': [{ data: { id: '1' } }, { data: { id: '2' } }, { data: { id: '3' } }] });
    await addExpense(client, 't', 'INR', { ...base, split: { paidBy: 'b', between: ['a'] } });
    await addExpense(client, 't', 'INR', { ...base, split: null });
    await addExpense(client, 't', 'INR', base);
    expect(calls[0].values).toMatchObject({ paid_by: 'b', split_between: ['a'] });
    expect(calls[1].values).toMatchObject({ paid_by: null, split_between: null });
    expect(calls[2].values).not.toHaveProperty('paid_by');
  });

  it('keeps naming someone who has left on an old split', async () => {
    const row = { id: 'e', trip_id: 't', amount_minor: 100, description: 'Tea', spent_on: '2026-06-10', created_by: 'a', paid_by: 'gone', split_between: ['a'] };
    const { client } = fakeSupabase({ 'trips.select': [TRIP], 'rpc.list_trip_travellers': [MEMBERS], 'expenses.select': [{ data: row }] });
    const source = await fetchExpenseFormData(client, 't', 'e', 'a');
    expect(source.people.map((p) => p.name)).toEqual(['Asha (you)', 'Ben', 'Someone who left']);
    expect(source.travellerIds).toEqual(['a', 'b']);
    expect(source.existing?.input.split).toEqual({ paidBy: 'gone', between: ['a'] });
  });

  it('is off to begin with; turning it on shares with everyone, paid by you', async () => {
    const { client, calls } = fakeSupabase({ 'trips.select': [TRIP], 'rpc.list_trip_travellers': [MEMBERS] });
    jest.mocked(getSupabaseClient).mockReturnValue(client);
    await renderScreen(<ExpenseFormContainer tripId="t" expenseId={null} />);
    await waitFor(() => expect(screen.getByTestId('expense-form-split-toggle')).toBeTruthy());
    expect(screen.queryByTestId('expense-form-paid-by-a')).toBeNull();
    await press('expense-form-split-toggle');
    await fireEvent.changeText(screen.getByLabelText(/amount/i), '10');
    expect(screen.getAllByText('₹5')).toHaveLength(2);
    await press('expense-form-share-b');
    expect(screen.getByText('₹10')).toBeTruthy();
    expect(calls.some((c) => c.op === 'insert')).toBe(false);
  });

  it('isn’t offered on a trip you are alone on', async () => {
    jest.mocked(getSupabaseClient).mockReturnValue(
      fakeSupabase({ 'trips.select': [TRIP], 'rpc.list_trip_travellers': [{ data: [MEMBERS.data[0]] }] }).client,
    );
    await renderScreen(<ExpenseFormContainer tripId="t" expenseId={null} />);
    await waitFor(() => expect(screen.getByLabelText(/amount/i)).toBeTruthy());
    expect(screen.queryByTestId('expense-form-split')).toBeNull();
  });
});

describe('totals across currencies', () => {
  it('words the note', () => {
    expect(excludedTripsNote(1)).toBe('1 trip in another currency not included.');
    expect(excludedTripsNote(2)).toBe('2 trips in another currency not included.');
  });
});

it('says when the Budget screen leaves a trip out of the totals', () => {
  const row = (id: string, currency: string) =>
    ({ id, currency, destination: id, start_date: null, end_date: null, status: 'planning', budget_allocated_minor: 100, budget_committed_minor: 0 }) as never;
  const result = assembleBudgetProps({ trips: [row('a', 'INR'), row('b', 'USD')], expenses: [], insight: null }, 'en-IN', '2026-05-01');
  expect(result.otherCurrencyTrips).toBe(1);
  expect(result.trips.map((t) => t.currency)).toEqual(['INR', 'USD']);
});
