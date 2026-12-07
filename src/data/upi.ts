/**
 * UPI IDs for settling up (supabase/migrations/20261212000000_upi_id.sql). A person saves their own;
 * people on the same trip can read it only to pay them. The app opens the payer's own UPI app with the
 * amount filled in; no money moves through Tomo and nothing here confirms a payment.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

// Same shape the database enforces: name@handle.
const UPI_ID = /^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9]{1,31}$/;

/** Null when fine (empty is fine: it removes the saved one). */
export function validateUpiId(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  return UPI_ID.test(value) ? null : 'Enter a UPI ID like name@bank.';
}

export async function fetchUpiId(supabase: Client, userId: string): Promise<string> {
  const { data, error } = await supabase.from('profiles').select('upi_id').eq('id', userId).single();
  if (error) throw error;
  return data.upi_id ?? '';
}

/** Empty removes it. "No row back" counts as a failure. */
export async function saveUpiId(supabase: Client, userId: string, input: string): Promise<void> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ upi_id: input.trim() || null, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('UPI ID was not saved.');
}

/** Who on the trip has saved one. A failure just means no Pay with UPI buttons; settling up still works. */
export async function fetchTripUpiIds(supabase: Client, tripId: string): Promise<Record<string, string>> {
  const { data, error } = await supabase.rpc('get_trip_upi_ids', { p_trip_id: tripId });
  if (error || !data) return {};
  return Object.fromEntries(data.map((r) => [r.user_id, r.upi_id]));
}

/** The link that opens a UPI app ready to pay. Rupees only: UPI does not work in other currencies. */
export function upiPayLink(upiId: string, payeeName: string, amountMinor: number): string {
  const rupees = (amountMinor / 100).toFixed(2);
  const part = (v: string) => encodeURIComponent(v).replace(/%40/g, '@');
  return `upi://pay?pa=${part(upiId)}&pn=${part(payeeName)}&am=${rupees}&cu=INR&tn=${part('Tomo trip settle-up')}`;
}
