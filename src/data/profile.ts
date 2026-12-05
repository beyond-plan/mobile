/**
 * The signed-in person's name and photo (supabase/migrations/20261205000000_profile_photos.sql).
 * Photos live in a private bucket at <user_id>/<file>; fellow travellers can read them, nobody else.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

export const PHOTO_BUCKET = 'profile-photos';
/** Same limit as the bucket. A prepared photo (src/lib/preparePhoto.ts) is far smaller. */
export const MAX_PHOTO_BYTES = 1024 * 1024;
export const MAX_NAME_LENGTH = 100;
/** Long enough to stay valid while a screen is open; screens ask again each time they're shown. */
const LINK_SECONDS = 60 * 60;

export type Profile = { displayName: string; photoPath: string | null; photoUrl: string | null };

/** What saving should do with the photo. `body` is a prepared JPEG. */
export type PhotoChange = { kind: 'keep' } | { kind: 'remove' } | { kind: 'new'; body: ArrayBuffer };

export function validateDisplayName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Enter your name.';
  // Counted as the database counts: characters, not UTF-16 units.
  if (Array.from(trimmed).length > MAX_NAME_LENGTH) return `Use ${MAX_NAME_LENGTH} characters or fewer.`;
  return null;
}

/** A link to a stored photo, or null if there is none or it can't be made (initials are shown then). */
export async function getPhotoUrl(supabase: Client, path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(path, LINK_SECONDS);
  if (error) {
    console.warn('Failed to link a profile photo:', error);
    return null;
  }
  return data?.signedUrl ?? null;
}

export async function fetchProfile(supabase: Client, userId: string): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').select('display_name, avatar_path').eq('id', userId).single();
  if (error) throw error;
  return { displayName: data.display_name, photoPath: data.avatar_path, photoUrl: await getPhotoUrl(supabase, data.avatar_path) };
}

async function removeFile(supabase: Client, path: string, failure: string): Promise<void> {
  const { error } = await supabase.storage.from(PHOTO_BUCKET).remove([path]);
  if (error) console.warn(failure, error);
}

/**
 * Uploads a new photo first, then saves the profile, then removes the photo it replaced. If saving
 * fails, the new upload is removed again and the old photo is untouched. "No row back" is a failure.
 */
export async function saveProfile(
  supabase: Client,
  userId: string,
  change: { displayName: string; photo: PhotoChange; previousPhotoPath: string | null },
  now: number = Date.now(),
  random: string = Math.random().toString(36).slice(2, 10),
): Promise<void> {
  const { photo, previousPhotoPath } = change;
  let uploaded: string | null = null;
  if (photo.kind === 'new') {
    uploaded = `${userId}/${now}-${random}.jpg`;
    const upload = await supabase.storage.from(PHOTO_BUCKET).upload(uploaded, photo.body, { contentType: 'image/jpeg', upsert: false });
    if (upload.error) throw upload.error;
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({
      display_name: change.displayName.trim(),
      updated_at: new Date(now).toISOString(),
      ...(photo.kind === 'keep' ? {} : { avatar_path: uploaded }),
    })
    .eq('id', userId)
    .select('id');
  if (error || !data || data.length === 0) {
    if (uploaded) await removeFile(supabase, uploaded, 'Failed to remove an unused photo:');
    throw error ?? new Error('Profile not found.');
  }

  if (photo.kind !== 'keep' && previousPhotoPath) await removeFile(supabase, previousPhotoPath, 'Failed to remove the old photo:');
}

/** Every file in the person's photo folder, including any left behind by an earlier failed removal. */
export async function removeAllPhotos(supabase: Client, userId: string): Promise<void> {
  const files = await supabase.storage.from(PHOTO_BUCKET).list(userId);
  if (files.error) throw files.error;
  const paths = (files.data ?? []).map((f) => `${userId}/${f.name}`);
  if (paths.length === 0) return;
  const removed = await supabase.storage.from(PHOTO_BUCKET).remove(paths);
  if (removed.error) throw removed.error;
}
