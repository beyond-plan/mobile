/**
 * Budget planner: expense categories, a per-category plan for a trip (supabase/migrations/20261211000000_budget_plan_and_categories.sql),
 * and the day-by-day pace of spending. Only the trip's owner can change the plan; everyone on the trip sees it.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { parseAmountToMinor } from '@/lib/money';
import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

/** share: the starting split, in percent, used by "Suggest a split". A starting point, not advice. */
export const BUDGET_CATEGORIES = [
  { key: 'stay', label: 'Stay', share: 35 },
  { key: 'food', label: 'Food', share: 25 },
  { key: 'transport', label: 'Transport', share: 20 },
  { key: 'activities', label: 'Activities', share: 10 },
  { key: 'shopping', label: 'Shopping', share: 5 },
  { key: 'other', label: 'Other', share: 5 },
] as const;

export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number]['key'];
export type BudgetPlan = Partial<Record<BudgetCategory, number>>;

export const isBudgetCategory = (value: unknown): value is BudgetCategory => BUDGET_CATEGORIES.some((c) => c.key === value);
export const categoryLabel = (key: BudgetCategory) => BUDGET_CATEGORIES.find((c) => c.key === key)!.label;

/** Splits a total by the starting shares; the last category takes the rounding so the parts add up exactly. */
export function suggestPlan(totalMinor: number): Record<BudgetCategory, number> {
  const plan = {} as Record<BudgetCategory, number>;
  let used = 0;
  BUDGET_CATEGORIES.forEach((c, i) => {
    const amount = i === BUDGET_CATEGORIES.length - 1 ? totalMinor - used : Math.floor((totalMinor * c.share) / 100);
    plan[c.key] = amount;
    used += amount;
  });
  return plan;
}

export async function fetchBudgetPlan(supabase: Client, tripId: string): Promise<BudgetPlan> {
  const { data, error } = await supabase.from('trip_budget_plan').select('category, amount_minor').eq('trip_id', tripId);
  if (error) throw error;
  const plan: BudgetPlan = {};
  for (const row of data ?? []) if (isBudgetCategory(row.category)) plan[row.category] = row.amount_minor;
  return plan;
}

/** What was typed for each category (blank = nothing planned). Returns an error per field, or null. */
export function validatePlanInput(input: Partial<Record<BudgetCategory, string>>, currency: string): Partial<Record<BudgetCategory, string>> | null {
  const errors: Partial<Record<BudgetCategory, string>> = {};
  for (const c of BUDGET_CATEGORIES) {
    const text = (input[c.key] ?? '').trim();
    if (!text) continue;
    if (parseAmountToMinor(text, currency) === null) errors[c.key] = 'Enter an amount, e.g. 5000.';
  }
  return Object.keys(errors).length ? errors : null;
}

export function planFromInput(input: Partial<Record<BudgetCategory, string>>, currency: string): BudgetPlan {
  const plan: BudgetPlan = {};
  for (const c of BUDGET_CATEGORIES) {
    const text = (input[c.key] ?? '').trim();
    const minor = text ? parseAmountToMinor(text, currency) : null;
    if (minor && minor > 0) plan[c.key] = minor;
  }
  return plan;
}

export const planTotal = (plan: BudgetPlan) => Object.values(plan).reduce((sum, v) => sum + (v ?? 0), 0);

/** Replaces the plan: categories with an amount are saved, the rest removed. Not allowed unless you own the trip. */
export async function saveBudgetPlan(supabase: Client, tripId: string, plan: BudgetPlan): Promise<void> {
  const rows = BUDGET_CATEGORIES.filter((c) => (plan[c.key] ?? 0) > 0).map((c) => ({ trip_id: tripId, category: c.key, amount_minor: plan[c.key]!, updated_at: new Date().toISOString() }));
  const keep = rows.map((r) => r.category);
  const removal = supabase.from('trip_budget_plan').delete().eq('trip_id', tripId);
  const { error: deleteError } = keep.length ? await removal.not('category', 'in', `(${keep.join(',')})`) : await removal;
  if (deleteError) throw deleteError;
  if (rows.length === 0) return;
  const { data, error } = await supabase.from('trip_budget_plan').upsert(rows, { onConflict: 'trip_id,category' }).select('category');
  if (error) throw error;
  if ((data ?? []).length !== rows.length) throw new Error('Budget plan was not saved.');
}

export type CategoryRow = { key: BudgetCategory | 'uncategorised'; label: string; spentMinor: number; plannedMinor: number };

/** One row per category that has a plan or spending, in the usual order; spending with no category comes last. */
export function summariseByCategory(expenses: readonly { amount_minor: number; category?: string | null }[], plan: BudgetPlan): CategoryRow[] {
  const spent = new Map<string, number>();
  for (const e of expenses) {
    const key = isBudgetCategory(e.category) ? e.category : 'uncategorised';
    spent.set(key, (spent.get(key) ?? 0) + e.amount_minor);
  }
  const rows: CategoryRow[] = BUDGET_CATEGORIES.map((c) => ({ key: c.key, label: c.label, spentMinor: spent.get(c.key) ?? 0, plannedMinor: plan[c.key] ?? 0 })).filter(
    (r) => r.spentMinor > 0 || r.plannedMinor > 0,
  );
  const rest = spent.get('uncategorised') ?? 0;
  if (rest > 0) rows.push({ key: 'uncategorised', label: 'Not categorised', spentMinor: rest, plannedMinor: 0 });
  return rows;
}

export type Pace =
  | { state: 'none' }
  | { state: 'before'; daysUntil: number }
  | { state: 'during'; day: number; days: number; daysLeft: number; leftMinor: number; dailyAllowanceMinor: number; status: 'on-track' | 'fast' | 'over' }
  | { state: 'after' };

const DAY = 86_400_000;
const parse = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/**
 * How spending is going against the budget while the trip is under way. Needs a budget and both dates.
 * "fast": spent more than 10% ahead of an even daily spread (and not yet over). Allowance = what's left
 * divided by the days still to go, today included.
 */
export function budgetPace(input: { budgetMinor: number; spentMinor: number; startDate: string | null; endDate: string | null; today: string }): Pace {
  const { budgetMinor, spentMinor, startDate, endDate, today } = input;
  if (!startDate || !endDate || budgetMinor <= 0) return { state: 'none' };
  const start = parse(startDate);
  const end = parse(endDate);
  const now = parse(today);
  if ([start, end, now].some(Number.isNaN) || end < start) return { state: 'none' };
  if (now < start) return { state: 'before', daysUntil: Math.round((start - now) / DAY) };
  if (now > end) return { state: 'after' };
  const days = Math.round((end - start) / DAY) + 1;
  const day = Math.round((now - start) / DAY) + 1;
  const daysLeft = days - day + 1;
  const leftMinor = budgetMinor - spentMinor;
  const expected = (budgetMinor * (day - 1)) / days; // spent by the start of today, if spread evenly
  const status = spentMinor > budgetMinor ? 'over' : spentMinor > expected * 1.1 && spentMinor > 0 && day > 1 ? 'fast' : 'on-track';
  return { state: 'during', day, days, daysLeft, leftMinor, dailyAllowanceMinor: Math.max(0, Math.floor(leftMinor / daysLeft)), status };
}
