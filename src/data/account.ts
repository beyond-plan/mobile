import type { SupabaseClient } from '@supabase/supabase-js';

import { DOCUMENTS_BUCKET } from '@/data/documents';
import { removeAllPersonalFiles } from '@/data/personalDocuments';
import { removeAllPhotos } from '@/data/profile';
import { clearOfflineCache } from '@/lib/offlineCache';
import type { Database } from '@/types/database';

/** Typed on the confirmation screen to enable the final button. */
export const DELETE_CONFIRMATION_WORD = 'DELETE';

export function isDeleteConfirmed(text: string): boolean {
  return text.trim() === DELETE_CONFIRMATION_WORD;
}

/**
 * Deletes the signed-in user's account (supabase/migrations/20261203000500_account_deletion.sql):
 *   1. Removes the stored files of trips that will be deleted, i.e. trips they own that nobody else
 *      has joined, their private documents on other trips (nobody else can see those, so they must not
 *      be left behind), their general documents, and their profile photo. Supabase doesn't allow deleting stored files from SQL, so
 *      this happens here first.
 *   2. Calls delete_my_account(), which hands over or deletes each owned trip, then the account.
 *   3. Clears the session on this device only (the account no longer exists on the server).
 * If step 1 fails, nothing has been deleted from the database and the person can simply try again.
 */
export async function deleteMyAccount(supabase: SupabaseClient<Database>, userId: string): Promise<void> {
  const owned = await supabase.from('trips').select('id, trip_members(user_id)').eq('owner_id', userId);
  if (owned.error) throw owned.error;
  const soloTripIds = (owned.data ?? [])
    .filter((t) => (t.trip_members ?? []).every((m) => m.user_id === userId))
    .map((t) => t.id);

  const paths: string[] = [];
  if (soloTripIds.length > 0) {
    const docs = await supabase.from('documents').select('storage_path').in('trip_id', soloTripIds);
    if (docs.error) throw docs.error;
    paths.push(...(docs.data ?? []).map((d) => d.storage_path));
  }
  const mine = await supabase.from('documents').select('id, storage_path').eq('uploaded_by', userId).eq('shared', false);
  if (mine.error) throw mine.error;
  const privateDocs = mine.data ?? [];
  paths.push(...privateDocs.map((d) => d.storage_path));
  if (paths.length > 0) {
    const removed = await supabase.storage.from(DOCUMENTS_BUCKET).remove([...new Set(paths)]);
    if (removed.error) throw removed.error;
  }
  if (privateDocs.length > 0) {
    const records = await supabase.from('documents').delete().in('id', privateDocs.map((d) => d.id));
    if (records.error) throw records.error;
  }

  await removeAllPersonalFiles(supabase);
  await removeAllPhotos(supabase, userId);

  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;

  await supabase.auth.signOut({ scope: 'local' });
  await clearOfflineCache();
}
