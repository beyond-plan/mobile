import type { SupabaseClient } from '@supabase/supabase-js';

import { convertToTripMinor, parseRate, type ForeignInput } from '@/data/foreignExpense';
import { isBudgetCategory, type BudgetPlan } from '@/data/budgetPlan';
import { namePeople, type Person } from '@/data/people';
import type { ExpenseSplit } from '@/data/splits';
import { isValidCalendarDate } from '@/data/trips';
import { formatAmountInput, parseAmountToMinor } from '@/lib/money';
import type { Database } from '@/types/database';

type ExpenseRow = Database['public']['Tables']['expenses']['Row'];

/**
 * Spent totals. A trip's spent amount is the sum of its expenses (no stored total), and a day's is
 * the sum of expenses dated that day. See supabase/migrations/20261203000100_expenses.sql.
 */
export function spentByTrip(expenses: readonly { trip_id: string; amount_minor: number }[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const e of expenses) totals.set(e.trip_id, (totals.get(e.trip_id) ?? 0) + e.amount_minor);
  return totals;
}

export function spentByDate(expenses: readonly { spent_on: string; amount_minor: number }[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const e of expenses) totals.set(e.spent_on, (totals.get(e.spent_on) ?? 0) + e.amount_minor);
  return totals;
}

// ─── Trip budget screen ─────────────────────────────────────────────────────────

export type TripBudgetSource = {
  trip: { id: string; ownerId: string; destination: string; currency: string; budgetAllocatedMinor: number; startDate: string | null; endDate: string | null };
  travellerCount: number;
  /** Newest first. */
  expenses: readonly ExpenseRow[];
  /** What the trip plans to spend per category; empty until the owner sets one. */
  plan: BudgetPlan;
};

export async function fetchTripBudgetData(supabase: SupabaseClient<Database>, tripId: string): Promise<TripBudgetSource> {
  const [tripResult, expensesResult, planResult] = await Promise.all([
    supabase.from('trips').select('id, owner_id, destination, currency, budget_allocated_minor, start_date, end_date, trip_members(user_id)').eq('id', tripId).single(),
    supabase
      .from('expenses')
      .select('*')
      .eq('trip_id', tripId)
      .order('spent_on', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase.from('trip_budget_plan').select('category, amount_minor').eq('trip_id', tripId),
  ]);
  if (tripResult.error) throw tripResult.error;
  if (expensesResult.error) throw expensesResult.error;
  if (planResult.error) throw planResult.error;
  const plan: BudgetPlan = {};
  for (const row of planResult.data ?? []) if (isBudgetCategory(row.category)) plan[row.category] = row.amount_minor;
  const t = tripResult.data;
  return {
    trip: { id: t.id, ownerId: t.owner_id, destination: t.destination, currency: t.currency, budgetAllocatedMinor: t.budget_allocated_minor, startDate: t.start_date, endDate: t.end_date },
    travellerCount: (t.trip_members ?? []).length,
    expenses: expensesResult.data ?? [],
    plan,
  };
}

/** Sets the trip's total budget. Only the owner may (existing trips policy); "no row back" means not allowed. */
export async function updateTripBudget(supabase: SupabaseClient<Database>, tripId: string, budgetAllocatedMinor: number): Promise<void> {
  const { data, error } = await supabase.from('trips').update({ budget_allocated_minor: budgetAllocatedMinor }).eq('id', tripId).select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('Trip not found or not editable.');
}

/** Returns an error message, or null when the text is a valid total budget (0 allowed: "no budget yet"). */
export function validateBudgetAmount(text: string, currency: string): string | null {
  return parseAmountToMinor(text, currency) === null ? 'Enter an amount, e.g. 50000.' : null;
}

// ─── Expense form ───────────────────────────────────────────────────────────────

/**
 * Form values as typed. With `foreign`, `amount` is what was paid in that currency and the trip-currency amount is
 * worked out from the rate; null clears it, undefined leaves it alone.
 */
export type ExpenseInput = { amount: string; foreign?: ForeignInput | null; description: string; spentOn: string; split?: ExpenseSplit | null; /** Optional: stay, food, transport, activities, shopping or other. */ category?: string | null };
export type ExpenseFieldErrors = { amount?: string; currency?: string; rate?: string; description?: string; spentOn?: string; split?: string };

export function validateExpenseInput(input: ExpenseInput, currency: string): ExpenseFieldErrors | null {
  const errors: ExpenseFieldErrors = {};
  const paidIn = input.foreign?.currency ?? currency;
  const amount = parseAmountToMinor(input.amount, paidIn);
  if (!input.amount.trim()) errors.amount = 'Enter an amount.';
  else if (amount === null || amount <= 0) errors.amount = 'Enter an amount above 0, e.g. 1500.';
  if (input.foreign) {
    if (input.foreign.currency === currency) errors.currency = `Pick a currency other than ${currency}.`;
    if (!input.foreign.rate.trim()) errors.rate = 'Enter the exchange rate.';
    else if (parseRate(input.foreign.rate) === null) errors.rate = 'Enter a rate above 0 with up to 6 decimals, e.g. 83.5.';
    else if (!errors.amount && convertToTripMinor(input.amount, input.foreign, currency) === null) errors.amount = 'That comes to nothing in the trip’s currency. Check the amount and rate.';
  }
  if (!input.description.trim()) errors.description = 'Enter what it was for.';
  if (!input.spentOn.trim()) errors.spentOn = 'Select a date.';
  else if (!isValidCalendarDate(input.spentOn.trim())) errors.spentOn = 'Enter a valid date (YYYY-MM-DD).';
  if (input.split && input.split.between.length === 0) errors.split = 'Pick at least one person to share it.';
  return Object.keys(errors).length > 0 ? errors : null;
}

function toExpenseValues(input: ExpenseInput, currency: string) {
  return {
    // Validated before any write. With a foreign currency the stored amount is the converted one.
    amount_minor: input.foreign ? convertToTripMinor(input.amount, input.foreign, currency)! : parseAmountToMinor(input.amount, currency)!,
    ...(input.foreign === undefined
      ? {}
      : input.foreign
        ? { original_amount_minor: parseAmountToMinor(input.amount, input.foreign.currency)!, original_currency: input.foreign.currency, exchange_rate: parseRate(input.foreign.rate)! }
        : { original_amount_minor: null, original_currency: null, exchange_rate: null }),
    description: input.description.trim(),
    spent_on: input.spentOn.trim(),
    // null clears it; left out when the form had nothing to say about it.
    ...(input.category === undefined ? {} : { category: isBudgetCategory(input.category) ? input.category : null }),
    // Left out entirely when the form had nothing to say about splitting.
    ...(input.split === undefined ? {} : { paid_by: input.split?.paidBy ?? null, split_between: input.split ? [...input.split.between] : null }),
  };
}

export type ExpenseFormSource = {
  trip: { id: string; ownerId: string; destination: string; currency: string };
  /** The trip's travellers, plus anyone named on this expense who has since left. */
  people: readonly Person[];
  /** The trip's travellers now: who a new split starts with. */
  travellerIds: readonly string[];
  /** Present when editing. `createdBy` is null once its author's account is deleted. */
  existing: { id: string; createdBy: string | null; input: ExpenseInput } | null;
};

export async function fetchExpenseFormData(
  supabase: SupabaseClient<Database>,
  tripId: string,
  expenseId: string | null,
  userId: string,
): Promise<ExpenseFormSource> {
  const [tripResult, members] = await Promise.all([
    supabase.from('trips').select('id, owner_id, destination, currency').eq('id', tripId).single(),
    supabase.rpc('list_trip_travellers', { p_trip_id: tripId }),
  ]);
  if (tripResult.error) throw tripResult.error;
  if (members.error) throw members.error;
  const travellers = members.data ?? [];
  const travellerIds = travellers.map((m) => m.user_id);
  const t = tripResult.data;
  const trip = { id: t.id, ownerId: t.owner_id, destination: t.destination, currency: t.currency };
  if (!expenseId) return { trip, people: namePeople([], travellers, userId), travellerIds, existing: null };

  const expenseResult = await supabase.from('expenses').select('*').eq('id', expenseId).single();
  if (expenseResult.error) throw expenseResult.error;
  const e = expenseResult.data;
  if (e.trip_id !== tripId) throw new Error('Expense does not belong to this trip.');
  const split = e.paid_by && e.split_between ? { paidBy: e.paid_by, between: e.split_between } : null;
  const foreign = e.original_amount_minor && e.original_currency && e.exchange_rate ? { currency: e.original_currency, rate: String(e.exchange_rate), amountMinor: e.original_amount_minor } : null;
  return {
    trip,
    people: namePeople(split ? [split.paidBy, ...split.between] : [], travellers, userId),
    travellerIds,
    existing: {
      id: e.id,
      createdBy: e.created_by,
      input: { amount: formatAmountInput(foreign ? foreign.amountMinor : e.amount_minor, foreign ? foreign.currency : trip.currency), foreign: foreign ? { currency: foreign.currency, rate: foreign.rate } : null, description: e.description, spentOn: e.spent_on, split, category: e.category },
    },
  };
}

/** `id` is given for an expense saved later from the offline queue, so sending it twice can't add it twice. */
export async function addExpense(supabase: SupabaseClient<Database>, tripId: string, currency: string, input: ExpenseInput, id?: string): Promise<string> {
  // created_by defaults to the signed-in user in the database; the insert policy requires exactly that.
  const { data, error } = await supabase
    .from('expenses')
    .insert({ trip_id: tripId, ...(id ? { id } : {}), ...toExpenseValues(input, currency) })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

/** An expense added offline and not yet sent, shaped like a saved one so lists and totals can include it. */
export function pendingExpenseRow(p: { expenseId: string; currency: string; input: ExpenseInput; queuedAt: number }, tripId: string, userId: string | null): ExpenseRow {
  const values = toExpenseValues(p.input, p.currency);
  return {
    id: p.expenseId,
    trip_id: tripId,
    amount_minor: values.amount_minor,
    description: values.description,
    spent_on: values.spent_on,
    category: 'category' in values ? (values.category ?? null) : null,
    paid_by: 'paid_by' in values ? (values.paid_by ?? null) : null,
    split_between: 'split_between' in values ? (values.split_between ?? null) : null,
    original_amount_minor: 'original_amount_minor' in values ? (values.original_amount_minor ?? null) : null,
    original_currency: 'original_currency' in values ? (values.original_currency ?? null) : null,
    exchange_rate: 'exchange_rate' in values ? (values.exchange_rate ?? null) : null,
    created_by: userId,
    created_at: new Date(p.queuedAt).toISOString(),
  };
}

/** Only the author may edit (row-level security); "no row back" means it wasn't changed. */
export async function updateExpense(supabase: SupabaseClient<Database>, expenseId: string, currency: string, input: ExpenseInput): Promise<void> {
  const { data, error } = await supabase.from('expenses').update(toExpenseValues(input, currency)).eq('id', expenseId).select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('Expense not found or not editable.');
}

/** The author or the trip's owner may delete; "no row back" means not allowed. */
export async function deleteExpense(supabase: SupabaseClient<Database>, expenseId: string): Promise<void> {
  const { data, error } = await supabase.from('expenses').delete().eq('id', expenseId).select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('Expense not found or not removable.');
}
