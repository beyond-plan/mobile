import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  BUDGET_CATEGORIES,
  budgetPace,
  fetchBudgetPlan,
  planFromInput,
  planTotal,
  saveBudgetPlan,
  suggestPlan,
  summariseByCategory,
  validatePlanInput,
} from '@/data/budgetPlan';
import { addExpense, fetchTripBudgetData, validateExpenseInput } from '@/data/expenses';
import { BudgetPlanScreen, type BudgetPlanScreenProps } from '@/features/budget/BudgetPlanScreen';
import { TripBudgetScreen } from '@/features/budget/TripBudgetScreen';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

describe('suggested split', () => {
  it('adds up to the total exactly, whatever the rounding', () => {
    for (const total of [0, 1, 7, 100_000, 5_000_001, 12_345_678]) {
      const plan = suggestPlan(total);
      expect(planTotal(plan)).toBe(total);
      expect(BUDGET_CATEGORIES.every((c) => plan[c.key] >= 0)).toBe(true);
    }
    expect(suggestPlan(100_000)).toEqual({ stay: 35_000, food: 25_000, transport: 20_000, activities: 10_000, shopping: 5_000, other: 5_000 });
  });
  it('shares add up to 100', () => {
    expect(BUDGET_CATEGORIES.reduce((n, c) => n + c.share, 0)).toBe(100);
  });
});

describe('plan input', () => {
  it('turns what was typed into amounts, skipping blanks and zeros, and flags bad text', () => {
    expect(planFromInput({ stay: '5000', food: '', transport: '0', other: ' 250 ' }, 'INR')).toEqual({ stay: 500_000, other: 25_000 });
    expect(validatePlanInput({ stay: '5000', food: '' }, 'INR')).toBeNull();
    expect(validatePlanInput({ stay: 'lots', food: '10' }, 'INR')).toEqual({ stay: 'Enter an amount, e.g. 5000.' });
  });
});

describe('category totals', () => {
  it('groups spending, shows planned-only rows, and puts the uncategorised last', () => {
    const rows = summariseByCategory(
      [
        { amount_minor: 100, category: 'food' },
        { amount_minor: 50, category: 'food' },
        { amount_minor: 70, category: null },
        { amount_minor: 30, category: 'nonsense' },
      ],
      { food: 500, stay: 1000 },
    );
    expect(rows.map((r) => [r.key, r.spentMinor, r.plannedMinor])).toEqual([
      ['stay', 0, 1000],
      ['food', 150, 500],
      ['uncategorised', 100, 0],
    ]);
    expect(summariseByCategory([], {})).toEqual([]);
  });
});

describe('spending pace', () => {
  const base = { budgetMinor: 70_000, startDate: '2026-06-01', endDate: '2026-06-07' };
  it('gives a daily allowance from what is left over the days still to go, today included', () => {
    expect(budgetPace({ ...base, spentMinor: 20_000, today: '2026-06-03' })).toMatchObject({ state: 'during', day: 3, days: 7, daysLeft: 5, leftMinor: 50_000, dailyAllowanceMinor: 10_000, status: 'on-track' });
  });
  it('warns when spending runs ahead, and when over', () => {
    expect(budgetPace({ ...base, spentMinor: 40_000, today: '2026-06-03' })).toMatchObject({ status: 'fast' });
    expect(budgetPace({ ...base, spentMinor: 80_000, today: '2026-06-03' })).toMatchObject({ status: 'over', dailyAllowanceMinor: 0 });
  });
  it('does not call the first day fast, and handles the last day', () => {
    expect(budgetPace({ ...base, spentMinor: 9_000, today: '2026-06-01' })).toMatchObject({ day: 1, status: 'on-track' });
    expect(budgetPace({ ...base, spentMinor: 60_000, today: '2026-06-07' })).toMatchObject({ daysLeft: 1, dailyAllowanceMinor: 10_000 });
  });
  it('says nothing before or after the trip, or without a budget or dates', () => {
    expect(budgetPace({ ...base, spentMinor: 0, today: '2026-05-30' })).toEqual({ state: 'before', daysUntil: 2 });
    expect(budgetPace({ ...base, spentMinor: 0, today: '2026-06-09' })).toEqual({ state: 'after' });
    expect(budgetPace({ ...base, budgetMinor: 0, spentMinor: 0, today: '2026-06-03' })).toEqual({ state: 'none' });
    expect(budgetPace({ ...base, startDate: null, spentMinor: 0, today: '2026-06-03' })).toEqual({ state: 'none' });
  });
});

describe('saving the plan', () => {
  it('reads the plan, and saves amounts while removing categories left blank', async () => {
    const load = fakeSupabase({ 'trip_budget_plan.select': [{ data: [{ category: 'food', amount_minor: 500 }, { category: 'bogus', amount_minor: 1 }] }] });
    expect(await fetchBudgetPlan(load.client, 't1')).toEqual({ food: 500 });

    const save = fakeSupabase({ 'trip_budget_plan.upsert': [{ data: [{ category: 'food' }, { category: 'stay' }] }] });
    await saveBudgetPlan(save.client, 't1', { food: 500, stay: 1000 });
    const [del, up] = save.calls;
    expect(del).toMatchObject({ table: 'trip_budget_plan', op: 'delete' });
    expect(del.filters).toEqual([['eq', 'trip_id', 't1'], ['not', 'category in', '(stay,food)']]);
    expect(up.op).toBe('upsert');
    expect((up.values as { category: string; amount_minor: number }[]).map((r) => [r.category, r.amount_minor])).toEqual([['stay', 1000], ['food', 500]]);

    const clear = fakeSupabase({});
    await saveBudgetPlan(clear.client, 't1', {});
    expect(clear.calls).toHaveLength(1);
    expect(clear.calls[0].filters).toEqual([['eq', 'trip_id', 't1']]);
  });

  it('fails when nothing came back (not the owner)', async () => {
    const { client } = fakeSupabase({ 'trip_budget_plan.upsert': [{ data: [] }] });
    await expect(saveBudgetPlan(client, 't1', { food: 500 })).rejects.toThrow(/not saved/);
  });
});

describe('expense category and budget loading', () => {
  it('saves a known category, clears with null, and leaves it alone when not given', async () => {
    const withCat = fakeSupabase({ 'expenses.insert': [{ data: { id: 'e1' } }] });
    await addExpense(withCat.client, 't1', 'INR', { amount: '100', description: 'Dinner', spentOn: '2026-06-01', category: 'food' });
    expect(withCat.calls[0].values).toMatchObject({ category: 'food' });
    const bogus = fakeSupabase({ 'expenses.insert': [{ data: { id: 'e1' } }] });
    await addExpense(bogus.client, 't1', 'INR', { amount: '100', description: 'Dinner', spentOn: '2026-06-01', category: 'bogus' });
    expect(bogus.calls[0].values).toMatchObject({ category: null });
    const none = fakeSupabase({ 'expenses.insert': [{ data: { id: 'e1' } }] });
    await addExpense(none.client, 't1', 'INR', { amount: '100', description: 'Dinner', spentOn: '2026-06-01' });
    expect(none.calls[0].values).not.toHaveProperty('category');
    expect(validateExpenseInput({ amount: '100', description: 'x', spentOn: '2026-06-01', category: 'food' }, 'INR')).toBeNull();
  });

  it('loads the plan and trip dates with the budget', async () => {
    const { client } = fakeSupabase({
      'trips.select': [{ data: { id: 't1', owner_id: 'u1', destination: 'Goa', currency: 'INR', budget_allocated_minor: 70000, start_date: '2026-06-01', end_date: '2026-06-07', trip_members: [{ user_id: 'u1' }] } }],
      'expenses.select': [{ data: [] }],
      'trip_budget_plan.select': [{ data: [{ category: 'stay', amount_minor: 30000 }] }],
    });
    const data = await fetchTripBudgetData(client, 't1');
    expect(data.plan).toEqual({ stay: 30000 });
    expect(data.trip).toMatchObject({ startDate: '2026-06-01', endDate: '2026-06-07' });
  });
});

describe('Trip budget screen additions', () => {
  const props = {
    locale: 'en-IN',
    destination: 'Goa',
    currency: 'INR',
    allocatedMinor: 7_000_000,
    spentMinor: 2_000_000,
    expenses: [],
    onBack: jest.fn(),
    onAddExpense: jest.fn(),
    onOpenExpense: jest.fn(),
  };
  it('shows the allowance, the categories and the way to the plan', async () => {
    const onOpenPlan = jest.fn();
    await renderScreen(
      <TripBudgetScreen
        {...props}
        onOpenPlan={onOpenPlan}
        categories={[{ key: 'food', label: 'Food', spentMinor: 150_000, plannedMinor: 100_000 }, { key: 'uncategorised', label: 'Not categorised', spentMinor: 50_000, plannedMinor: 0 }]}
        pace={{ state: 'during', day: 3, days: 7, daysLeft: 5, leftMinor: 5_000_000, dailyAllowanceMinor: 1_000_000, status: 'fast' }}
      />,
    );
    expect(screen.getByTestId('trip-budget-allowance')).toBeTruthy();
    expect(screen.getByText(/Spending is running ahead/)).toBeTruthy();
    expect(screen.getByLabelText(/Food: .* spent of .* planned/)).toBeTruthy();
    expect(screen.getByTestId('trip-budget-category-uncategorised')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('trip-budget-plan'));
    expect(onOpenPlan).toHaveBeenCalled();
  });
  it('shows none of it when there is nothing to show', async () => {
    await renderScreen(<TripBudgetScreen {...props} />);
    expect(screen.queryByTestId('trip-budget-pace')).toBeNull();
    expect(screen.queryByTestId('trip-budget-categories')).toBeNull();
    expect(screen.queryByTestId('trip-budget-plan')).toBeNull();
  });
});

describe('BudgetPlanScreen', () => {
  const base = (o: Partial<BudgetPlanScreenProps> = {}): BudgetPlanScreenProps => ({
    locale: 'en-IN',
    destination: 'Goa',
    currency: 'INR',
    totalMinor: 7_000_000,
    plannedMinor: 3_000_000,
    values: { stay: '30000' },
    errors: null,
    canEdit: true,
    saving: false,
    errorMessage: null,
    onChange: jest.fn(),
    onSuggest: jest.fn(),
    onSave: jest.fn(),
    onBack: jest.fn(),
    ...o,
  });
  it('lets the owner edit, suggest and save', async () => {
    const p = base();
    await renderScreen(<BudgetPlanScreen {...p} />);
    await fireEvent.changeText(screen.getByTestId('budget-plan-food'), '12000');
    expect(p.onChange).toHaveBeenCalledWith('food', '12000');
    await fireEvent.press(screen.getByTestId('budget-plan-suggest'));
    expect(p.onSuggest).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('budget-plan-save'));
    expect(p.onSave).toHaveBeenCalled();
  });
  it('shows others a read-only plan, and warns when planned is over budget', async () => {
    await renderScreen(<BudgetPlanScreen {...base({ canEdit: false, plannedMinor: 8_000_000 })} />);
    expect(screen.queryByTestId('budget-plan-save')).toBeNull();
    expect(screen.queryByTestId('budget-plan-suggest')).toBeNull();
    expect(screen.getByTestId('budget-plan-of').props.children).toMatch(/more than the/);
  });
  it('asks what to do when the plan is over the total, with three ways forward', async () => {
    const p = { ...base({ plannedMinor: 8_000_000, confirmingOver: true }), onRaiseTotal: jest.fn(), onKeepTotal: jest.fn(), onEditAmounts: jest.fn() };
    await renderScreen(<BudgetPlanScreen {...p} />);
    expect(screen.queryByTestId('budget-plan-save')).toBeNull();
    expect(screen.getByTestId('budget-plan-over-message')).toHaveTextContent(/more than your/);
    await fireEvent.press(screen.getByTestId('budget-plan-over-raise'));
    await fireEvent.press(screen.getByTestId('budget-plan-over-keep'));
    await fireEvent.press(screen.getByTestId('budget-plan-over-edit'));
    expect([p.onRaiseTotal, p.onKeepTotal, p.onEditAmounts].map((m) => m.mock.calls.length)).toEqual([1, 1, 1]);
  });
  it('asks for a total budget first when there is none', async () => {
    await renderScreen(<BudgetPlanScreen {...base({ totalMinor: 0, plannedMinor: 0, values: {} })} />);
    expect(screen.getByText(/No total budget set yet/)).toBeTruthy();
    expect(screen.queryByTestId('budget-plan-suggest')).toBeNull();
  });
});
