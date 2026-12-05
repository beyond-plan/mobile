/**
 * Splitting arithmetic. Pure; all amounts are whole minor units, so nothing is ever lost to rounding.
 * A split expense is shared equally between the people in `split_between`
 * (supabase/migrations/20261206000000_expense_splitting.sql).
 */

export type ExpenseSplit = { paidBy: string; between: readonly string[] };

export type SplitExpense = { amountMinor: number; split: ExpenseSplit };
export type Repayment = { fromId: string; toId: string; amountMinor: number };
export type Payment = Repayment;

const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Each person's part of an amount. What doesn't divide evenly goes one unit at a time to the first
 * people in id order, so every device gets the same parts and they add up exactly.
 */
export function shares(amountMinor: number, between: readonly string[]): Map<string, number> {
  const people = [...between].sort(byId);
  const base = Math.floor(amountMinor / people.length);
  const left = amountMinor - base * people.length;
  return new Map(people.map((id, i) => [id, base + (i < left ? 1 : 0)]));
}

/** Per person: above 0 means they're owed money, below 0 means they owe it. Always sums to 0. */
export function balances(expenses: readonly SplitExpense[], repayments: readonly Repayment[]): Map<string, number> {
  const net = new Map<string, number>();
  const add = (id: string, amount: number) => net.set(id, (net.get(id) ?? 0) + amount);
  for (const e of expenses) {
    add(e.split.paidBy, e.amountMinor);
    for (const [id, share] of shares(e.amountMinor, e.split.between)) add(id, -share);
  }
  for (const r of repayments) {
    add(r.fromId, r.amountMinor);
    add(r.toId, -r.amountMinor);
  }
  return net;
}

/**
 * Who should pay whom to clear everything, in few payments: the biggest debtor pays the biggest
 * creditor, and so on. Someone may be asked to pay a person they never borrowed from directly.
 */
export function suggestedPayments(net: ReadonlyMap<string, number>): Payment[] {
  const side = (sign: 1 | -1) =>
    [...net]
      .filter(([, amount]) => amount * sign > 0)
      .map(([id, amount]) => ({ id, left: amount * sign }))
      .sort((a, b) => b.left - a.left || byId(a.id, b.id));
  const owed = side(1);
  const owing = side(-1);
  const payments: Payment[] = [];
  let c = 0;
  let d = 0;
  while (c < owed.length && d < owing.length) {
    const amountMinor = Math.min(owed[c].left, owing[d].left);
    payments.push({ fromId: owing[d].id, toId: owed[c].id, amountMinor });
    owed[c].left -= amountMinor;
    owing[d].left -= amountMinor;
    if (owed[c].left === 0) c += 1;
    if (owing[d].left === 0) d += 1;
  }
  return payments;
}
