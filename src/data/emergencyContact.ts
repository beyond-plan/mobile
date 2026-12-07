/**
 * Emergency info kept on the person's own profile: a contact, a blood group and medical notes
 * (supabase/migrations/20261210000000_emergency_contact.sql and 20261215000000_emergency_info_sharing.sql).
 * Only they can read it, unless they turn on sharing: then people on the same trips can see the parts they
 * chose, through get_trip_emergency_info. Both switches are off by default.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

export const MAX_CONTACT_NAME_LENGTH = 100;
export const MIN_PHONE_LENGTH = 3;
export const MAX_PHONE_LENGTH = 30;
export const MAX_MEDICAL_NOTES_LENGTH = 500;
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];
const isBloodGroup = (v: string | null): v is BloodGroup => v !== null && (BLOOD_GROUPS as readonly string[]).includes(v);

export type EmergencyContact = { name: string; phone: string };
export type EmergencyContactErrors = { name?: string; phone?: string };

export type EmergencyInfo = EmergencyContact & {
  bloodGroup: BloodGroup | null;
  medicalNotes: string;
  /** People on my trips can see the contact. */
  shareContact: boolean;
  /** People on my trips can see the blood group and notes. */
  shareMedical: boolean;
};
export type EmergencyInfoErrors = EmergencyContactErrors & { medicalNotes?: string };

export const EMPTY_EMERGENCY_INFO: EmergencyInfo = { name: '', phone: '', bloodGroup: null, medicalNotes: '', shareContact: false, shareMedical: false };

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

export function validateEmergencyInfo(input: EmergencyInfo): EmergencyInfoErrors | null {
  const errors: EmergencyInfoErrors = { ...validateEmergencyContact(input) };
  if (Array.from(input.medicalNotes.trim()).length > MAX_MEDICAL_NOTES_LENGTH) errors.medicalNotes = `Use ${MAX_MEDICAL_NOTES_LENGTH} characters or fewer.`;
  return Object.keys(errors).length ? errors : null;
}

export const hasContact = (i: Pick<EmergencyInfo, 'name' | 'phone'>) => Boolean(i.name.trim() && i.phone.trim());
export const hasMedical = (i: Pick<EmergencyInfo, 'bloodGroup' | 'medicalNotes'>) => Boolean(i.bloodGroup || i.medicalNotes.trim());

export async function fetchEmergencyInfo(supabase: Client, userId: string): Promise<EmergencyInfo> {
  const { data, error } = await supabase
    .from('profiles')
    .select('emergency_contact_name, emergency_contact_phone, blood_group, medical_notes, share_emergency_contact, share_medical_info')
    .eq('id', userId)
    .single();
  if (error) throw error;
  const contact = data.emergency_contact_name && data.emergency_contact_phone;
  return {
    name: contact ? data.emergency_contact_name! : '',
    phone: contact ? data.emergency_contact_phone! : '',
    bloodGroup: isBloodGroup(data.blood_group) ? data.blood_group : null,
    medicalNotes: data.medical_notes ?? '',
    shareContact: data.share_emergency_contact,
    shareMedical: data.share_medical_info,
  };
}

/**
 * Empty fields are removed. Sharing can only be on for something that exists (no contact: nothing to share, so
 * that switch is saved off). "No row back" counts as a failure.
 */
export async function saveEmergencyInfo(supabase: Client, userId: string, input: EmergencyInfo): Promise<void> {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const notes = input.medicalNotes.trim();
  const { data, error } = await supabase
    .from('profiles')
    .update({
      emergency_contact_name: name || null,
      emergency_contact_phone: phone || null,
      blood_group: input.bloodGroup,
      medical_notes: notes || null,
      share_emergency_contact: input.shareContact && hasContact(input),
      share_medical_info: input.shareMedical && hasMedical(input),
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Emergency info was not saved.');
}

/** What one person on a trip chose to share. Each part is null when not shared or not filled in. */
export type SharedEmergencyInfo = { contact: EmergencyContact | null; bloodGroup: BloodGroup | null; medicalNotes: string | null };

/** By person. A failure just means nothing is shown; the rest of the screen still works. */
export async function fetchSharedEmergencyInfo(supabase: Client, tripId: string): Promise<Record<string, SharedEmergencyInfo>> {
  const { data, error } = await supabase.rpc('get_trip_emergency_info', { p_trip_id: tripId });
  if (error || !data) return {};
  return Object.fromEntries(
    data.map((r) => [
      r.user_id,
      {
        contact: r.contact_name && r.contact_phone ? { name: r.contact_name, phone: r.contact_phone } : null,
        bloodGroup: isBloodGroup(r.blood_group) ? r.blood_group : null,
        medicalNotes: r.medical_notes?.trim() ? r.medical_notes : null,
      },
    ]),
  );
}

/** A dialler link; spaces and brackets dropped, a leading + kept. */
export function telLink(phone: string): string {
  return `tel:${phone.trim().replace(/(?!^\+)[^\d]/g, '')}`;
}
