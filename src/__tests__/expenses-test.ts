import {
  addExpense,
  deleteExpense,
  fetchExpenseFormData,
  fetchTripBudgetData,
  spentByDate,
  spentByTrip,
  updateExpense,
  updateTripBudget,
  validateBudgetAmount,
  validateExpenseInput,
  type ExpenseInput,
} from '@/data/expenses';
import { formatAmountInput, parseAmountToMinor } from '@/lib/money';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const INPUT: ExpenseInput = { amount: '1500.5', description: '  Train tickets ', spentOn: '2026-06-10' };

describe('money input helpers', () => {
  it('turns typed amounts into minor units', () => {
    expect(parseAmountToMinor('1500', 'INR')).toBe(150_000);
    expect(parseAmountToMinor(' 1500.5 ', 'INR')).toBe(150_050);
    expect(parseAmountToMinor('1500', 'JPY')).toBe(1_500);
  });

  it('rejects anything that isn’t a plain non-negative number', () => {
    for (const bad of ['', '-5', '1e3', '12abc', '1,500', '.5']) expect(parseAmountToMinor(bad, 'INR')).toBeNull();
  });

  it('turns minor units back into editable text', () => {
    expect(formatAmountInput(150_000, 'INR')).toBe('1500');
    expect(formatAmountInput(150_050, 'INR')).toBe('1500.50');
  });
});

describe('spent totals', () => {
  it('sums expenses per trip and per day', () => {
    const expenses = [
      { trip_id: 'a', spent_on: '2026-06-10', amount_minor: 100 },
      { trip_id: 'a', spent_on: '2026-06-11', amount_minor: 50 },
      { trip_id: 'b', spent_on: '2026-06-10', amount_minor: 7 },
    ];
    expect(Object.fromEntries(spentByTrip(expenses))).toEqual({ a: 150, b: 7 });
    expect(Object.fromEntries(spentByDate(expenses))).toEqual({ '2026-06-10': 107, '2026-06-11': 50 });
  });
});

describe('validateExpenseInput', () => {
  it('accepts a complete expense', () => {
    expect(validateExpenseInput(INPUT, 'INR')).toBeNull();
  });

  it('requires an amount above 0, a description and a valid date', () => {
    expect(validateExpenseInput({ amount: '', description: ' ', spentOn: '' }, 'INR')).toEqual({
      amount: 'Enter an amount.',
      description: 'Enter what it was for.',
      spentOn: 'Select a date.',
    });
    expect(validateExpenseInput({ ...INPUT, amount: '0' }, 'INR')?.amount).toBe('Enter an amount above 0, e.g. 1500.');
    expect(validateExpenseInput({ ...INPUT, amount: '-20' }, 'INR')?.amount).toBe('Enter an amount above 0, e.g. 1500.');
    expect(validateExpenseInput({ ...INPUT, spentOn: '2026-02-30' }, 'INR')?.spentOn).toBe('Enter a valid date (YYYY-MM-DD).');
  });

  it('allows a date outside the trip (e.g. a booking paid in advance)', () => {
    expect(validateExpenseInput({ ...INPUT, spentOn: '2025-01-15' }, 'INR')).toBeNull();
  });
});

describe('validateBudgetAmount', () => {
  it('accepts 0 (no budget yet) and positive amounts, rejects the rest', () => {
    expect(validateBudgetAmount('0', 'INR')).toBeNull();
    expect(validateBudgetAmount('50000', 'INR')).toBeNull();
    expect(validateBudgetAmount('', 'INR')).toBe('Enter an amount, e.g. 50000.');
    expect(validateBudgetAmount('-1', 'INR')).toBe('Enter an amount, e.g. 50000.');
  });
});

describe('expense writes', () => {
  it('adds an expense with trimmed values in minor units, leaving created_by to the database', async () => {
    const { client, calls } = fakeSupabase({ 'expenses.insert': [{ data: { id: 'e1' } }] });
    await expect(addExpense(client, 'trip-1', 'INR', INPUT)).resolves.toBe('e1');
    expect(calls[0].values).toEqual({ trip_id: 'trip-1', amount_minor: 150_050, description: 'Train tickets', spent_on: '2026-06-10' });
  });

  it('treats an edit or delete that changed no row as a failure (not the author, or gone)', async () => {
    const edit = fakeSupabase({ 'expenses.update': [{ data: [] }] });
    await expect(updateExpense(edit.client, 'e1', 'INR', INPUT)).rejects.toThrow('not found or not editable');
    const del = fakeSupabase({ 'expenses.delete': [{ data: [] }] });
    await expect(deleteExpense(del.client, 'e1')).rejects.toThrow('not found or not removable');
  });

  it('succeeds when the row comes back', async () => {
    const edit = fakeSupabase({ 'expenses.update': [{ data: [{ id: 'e1' }] }] });
    await expect(updateExpense(edit.client, 'e1', 'INR', INPUT)).resolves.toBeUndefined();
    expect(edit.calls[0].filters).toEqual([['eq', 'id', 'e1']]);
    const del = fakeSupabase({ 'expenses.delete': [{ data: [{ id: 'e1' }] }] });
    await expect(deleteExpense(del.client, 'e1')).resolves.toBeUndefined();
  });

  it('updates the trip budget, failing when the trip wasn’t changed (not the owner)', async () => {
    const ok = fakeSupabase({ 'trips.update': [{ data: [{ id: 'trip-1' }] }] });
    await updateTripBudget(ok.client, 'trip-1', 5_000_000);
    expect(ok.calls[0].values).toEqual({ budget_allocated_minor: 5_000_000 });
    const denied = fakeSupabase({ 'trips.update': [{ data: [] }] });
    await expect(updateTripBudget(denied.client, 'trip-1', 1)).rejects.toThrow('not found or not editable');
  });
});

describe('expense reads', () => {
  const TRIP_ROW = { id: 'trip-1', owner_id: 'user-1', destination: 'Switzerland', currency: 'INR', budget_allocated_minor: 5_000_000 };

  it('loads the trip budget screen data', async () => {
    const expenses = [{ id: 'e1', trip_id: 'trip-1', amount_minor: 100, description: 'Tea', spent_on: '2026-06-10', created_by: 'user-1', created_at: '' }];
    const { client } = fakeSupabase({ 'trips.select': [{ data: TRIP_ROW }], 'expenses.select': [{ data: expenses }] });
    await expect(fetchTripBudgetData(client, 'trip-1')).resolves.toEqual({
      trip: { id: 'trip-1', ownerId: 'user-1', destination: 'Switzerland', currency: 'INR', budgetAllocatedMinor: 5_000_000 },
      travellerCount: 0,
      expenses,
      plan: {},
    });
  });

  it('loads an expense for editing as form text', async () => {
    const { client } = fakeSupabase({
      'trips.select': [{ data: TRIP_ROW }],
      'expenses.select': [{ data: { id: 'e1', trip_id: 'trip-1', amount_minor: 150_050, description: 'Tea', spent_on: '2026-06-10' } }],
    });
    const result = await fetchExpenseFormData(client, 'trip-1', 'e1', 'user-1');
    expect(result.existing).toEqual({ id: 'e1', input: { amount: '1500.50', foreign: null, description: 'Tea', spentOn: '2026-06-10', split: null } });
  });

  it('passes on the trip owner and the expense author, so the form knows who may edit or delete', async () => {
    const { client } = fakeSupabase({
      'trips.select': [{ data: TRIP_ROW }],
      'expenses.select': [{ data: { id: 'e1', trip_id: 'trip-1', amount_minor: 100, description: 'Tea', spent_on: '2026-06-10', created_by: null } }],
    });
    const result = await fetchExpenseFormData(client, 'trip-1', 'e1', 'user-1');
    expect(result.trip.ownerId).toBe('user-1');
    expect(result.existing?.createdBy).toBeNull();
  });

  it('refuses an expense from a different trip', async () => {
    const { client } = fakeSupabase({
      'trips.select': [{ data: TRIP_ROW }],
      'expenses.select': [{ data: { id: 'e1', trip_id: 'other', amount_minor: 1, description: 'x', spent_on: '2026-06-10' } }],
    });
    await expect(fetchExpenseFormData(client, 'trip-1', 'e1', 'user-1')).rejects.toThrow('does not belong to this trip');
  });
});
