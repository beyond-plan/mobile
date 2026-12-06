/**
 * An emergency contact kept on the person's own profile (supabase/migrations/20261210000000_emergency_contact.sql).
 * Only they can read it. Nothing here is shared with trip-mates.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

export const MAX_CONTACT_NAME_LENGTH = 100;
export const MIN_PHONE_LENGTH = 3;
export const MAX_PHONE_LENGTH = 30;

export type EmergencyContact = { name: string; phone: string };
export type EmergencyContactErrors = { name?: string; phone?: string };

/** Both or neither: a name without a number (or the reverse) can't be used in an emergency. */
export function validateEmergencyContact(input: EmergencyContact): EmergencyContactErrors | null {
  const name = input.name.trim();
  const phone = input.phone.trim();
  if (!name && !phone) return null;
  const errors: EmergencyContactErrors = {};
  if (!name) errors.name = 'Enter their name.';
  else if (Array.from(name).length > MAX_CONTACT_NAME_LENGTH) errors.name = `Use ${MAX_CONTACT_NAME_LENGTH} characters or fewer.`;
  if (!phone) errors.phone = 'Enter their phone number.';
  else if (!/^[+()\-.\s\d]+$/.test(phone) || phone.replace(/\D/g, '').length < MIN_PHONE_LENGTH) errors.phone = 'Enter a phone number, like +91 98765 43210.';
  else if (phone.length > MAX_PHONE_LENGTH) errors.phone = `Use ${MAX_PHONE_LENGTH} characters or fewer.`;
  return Object.keys(errors).length ? errors : null;
}

export async function fetchEmergencyContact(supabase: SupabaseClient<Database>, userId: string): Promise<EmergencyContact | null> {
  const { data, error } = await supabase.from('profiles').select('emergency_contact_name, emergency_contact_phone').eq('id', userId).single();
  if (error) throw error;
  return data.emergency_contact_name && data.emergency_contact_phone
    ? { name: data.emergency_contact_name, phone: data.emergency_contact_phone }
    : null;
}

/** Empty name and phone remove the contact. "No row back" counts as a failure. */
export async function saveEmergencyContact(supabase: SupabaseClient<Database>, userId: string, input: EmergencyContact): Promise<void> {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const { data, error } = await supabase
    .from('profiles')
    .update({ emergency_contact_name: name || null, emergency_contact_phone: phone || null, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Emergency contact was not saved.');
}
