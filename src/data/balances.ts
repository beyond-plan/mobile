/** Who owes whom on a trip, and recording repayments made outside the app. */
import type { SupabaseClient } from '@supabase/supabase-js';

import { fetchTripUpiIds } from '@/data/upi';
import { namePeople, type Person } from '@/data/people';
import { balances, suggestedPayments, type Payment, type SplitExpense } from '@/data/splits';
import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

export type RecordedRepayment = Payment & { id: string; createdAt: string };

export type BalancesData = {
  destination: string;
  currency: string;
  /** Everyone on the trip, plus anyone who left but is still on a split. */
  people: (Person & { netMinor: number })[];
  payments: Payment[];
  /** Newest first. */
  repayments: RecordedRepayment[];
  hasSplits: boolean;
  /** UPI IDs people on the trip have saved, by person. */
  upiIds: Record<string, string>;
};

export async function fetchBalances(supabase: Client, tripId: string, userId: string): Promise<BalancesData> {
  const [trip, members, expenses, repayments, upiIds] = await Promise.all([
    supabase.from('trips').select('destination, currency').eq('id', tripId).single(),
    supabase.rpc('list_trip_travellers', { p_trip_id: tripId }),
    supabase.from('expenses').select('amount_minor, paid_by, split_between').eq('trip_id', tripId),
    supabase.from('repayments').select('*').eq('trip_id', tripId).order('created_at', { ascending: false }),
    fetchTripUpiIds(supabase, tripId),
  ]);
  if (trip.error) throw trip.error;
  if (members.error) throw members.error;
  if (expenses.error) throw expenses.error;
  if (repayments.error) throw repayments.error;

  const split: SplitExpense[] = (expenses.data ?? []).flatMap((e) =>
    e.paid_by && e.split_between ? [{ amountMinor: e.amount_minor, split: { paidBy: e.paid_by, between: e.split_between } }] : [],
  );
  const recorded = (repayments.data ?? []).map((r) => ({
    id: r.id,
    fromId: r.from_user,
    toId: r.to_user,
    amountMinor: r.amount_minor,
    createdAt: r.created_at,
  }));
  const net = balances(split, recorded);

  return {
    destination: trip.data.destination,
    currency: trip.data.currency,
    people: namePeople([...net.keys()], members.data ?? [], userId).map((p) => ({ ...p, netMinor: net.get(p.id) ?? 0 })),
    payments: suggestedPayments(net),
    repayments: recorded,
    hasSplits: split.length > 0,
    upiIds,
  };
}

export class BalancesChangedError extends Error {
  constructor() {
    super('The balances changed. Check them and try again.');
    this.name = 'BalancesChangedError';
  }
}

/**
 * Records a suggested payment as made. The balances are read again first: if the other person has
 * just recorded it too, or an expense changed, nothing is saved rather than counting it twice.
 */
export async function recordRepayment(supabase: Client, tripId: string, userId: string, payment: Payment): Promise<void> {
  const current = await fetchBalances(supabase, tripId, userId);
  const stillDue = current.payments.some(
    (p) => p.fromId === payment.fromId && p.toId === payment.toId && p.amountMinor === payment.amountMinor,
  );
  if (!stillDue) throw new BalancesChangedError();
  const { error } = await supabase
    .from('repayments')
    .insert({ trip_id: tripId, from_user: payment.fromId, to_user: payment.toId, amount_minor: payment.amountMinor });
  if (error) throw error;
}

/** Either of the two people may undo it; "no row back" means it wasn't removed. */
export async function undoRepayment(supabase: Client, repaymentId: string): Promise<void> {
  const { data, error } = await supabase.from('repayments').delete().eq('id', repaymentId).select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('Repayment not found or not removable.');
}
