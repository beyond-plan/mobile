/**
 * General documents: a person's own files that belong to no trip (supabase/migrations/20261221000000_personal_documents.sql).
 * Private to the account: no sharing. "Add to a trip" copies the file into that trip's documents (private to
 * the person until they share it there), because storage can't copy between buckets.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { buildStoragePath, uploadDocument, type PickedFile, type TripDocument } from '@/data/documents';
import type { Database } from '@/types/database';

type Client = SupabaseClient<Database>;

export const PERSONAL_BUCKET = 'personal-documents';
export const MAX_PERSONAL_DOCUMENTS = 30;

export const PERSONAL_CATEGORIES = [
  { key: 'identity', label: 'Identity' },
  { key: 'insurance', label: 'Insurance' },
  { key: 'health', label: 'Health' },
  { key: 'other', label: 'Other' },
] as const;
export type PersonalCategory = (typeof PERSONAL_CATEGORIES)[number]['key'];

export const categoryLabel = (key: PersonalCategory) => PERSONAL_CATEGORIES.find((c) => c.key === key)?.label ?? 'Other';

export type PersonalDocument = {
  id: string;
  title: string;
  category: PersonalCategory;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  storagePath: string;
};

const isCategory = (value: string): value is PersonalCategory => PERSONAL_CATEGORIES.some((c) => c.key === value);

/** Newest first. */
export async function fetchPersonalDocuments(supabase: Client): Promise<PersonalDocument[]> {
  const { data, error } = await supabase.from('personal_documents').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((d) => ({
    id: d.id,
    title: d.title,
    category: isCategory(d.category) ? d.category : 'other',
    mimeType: d.mime_type,
    sizeBytes: d.size_bytes,
    createdAt: d.created_at,
    storagePath: d.storage_path,
  }));
}

/** Uploads the file into the person's own folder, then records it; if recording fails the file is removed again. */
export async function uploadPersonalDocument(
  supabase: Client,
  userId: string,
  title: string,
  category: PersonalCategory,
  file: PickedFile & { mimeType: string; sizeBytes: number },
  body: Blob | ArrayBuffer,
): Promise<PersonalDocument> {
  const storagePath = buildStoragePath(userId, file.name);
  const upload = await supabase.storage.from(PERSONAL_BUCKET).upload(storagePath, body, { contentType: file.mimeType, upsert: false });
  if (upload.error) throw upload.error;

  const { data, error } = await supabase
    .from('personal_documents')
    .insert({ title: title.trim(), category, storage_path: storagePath, mime_type: file.mimeType, size_bytes: file.sizeBytes })
    .select('*')
    .single();
  if (error) {
    const cleanup = await supabase.storage.from(PERSONAL_BUCKET).remove([storagePath]);
    if (cleanup.error) console.warn('Failed to remove an unrecorded upload:', cleanup.error);
    throw error;
  }
  return {
    id: data.id,
    title: data.title,
    category: isCategory(data.category) ? data.category : 'other',
    mimeType: data.mime_type,
    sizeBytes: data.size_bytes,
    createdAt: data.created_at,
    storagePath: data.storage_path,
  };
}

/** Removes the record first, then the file; a failed file removal leaves an unlisted file and doesn't fail the delete. */
export async function deletePersonalDocument(supabase: Client, doc: Pick<PersonalDocument, 'id' | 'storagePath'>): Promise<void> {
  const { data, error } = await supabase.from('personal_documents').delete().eq('id', doc.id).select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('Document not found.');
  const removal = await supabase.storage.from(PERSONAL_BUCKET).remove([doc.storagePath]);
  if (removal.error) console.warn('Failed to remove a deleted document’s file:', removal.error);
}

/** A link that opens the file for the next minute. */
export async function getPersonalDocumentLink(supabase: Client, storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from(PERSONAL_BUCKET).createSignedUrl(storagePath, 60);
  if (error) throw error;
  return data.signedUrl;
}

/** The part of the stored name people recognise, e.g. "passport.pdf". */
export const fileNameOf = (storagePath: string) => storagePath.slice(storagePath.lastIndexOf('/') + 1).replace(/^\d+-[a-z0-9]+-/, '') || 'file';

/** Copies a general document into a trip's documents. The copy is private to the person until they share it there. */
export async function addPersonalDocumentToTrip(supabase: Client, doc: PersonalDocument, tripId: string): Promise<TripDocument> {
  const url = await getPersonalDocumentLink(supabase, doc.storagePath);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Couldn't read the file (${response.status}).`);
  const body = await response.arrayBuffer();
  return uploadDocument(supabase, tripId, doc.title, { name: fileNameOf(doc.storagePath), mimeType: doc.mimeType, sizeBytes: doc.sizeBytes }, body);
}

/** Removes every general file of this person; used when they delete their account (the rows go with the account). */
export async function removeAllPersonalFiles(supabase: Client): Promise<void> {
  const { data, error } = await supabase.from('personal_documents').select('storage_path');
  if (error) throw error;
  const paths = (data ?? []).map((d) => d.storage_path);
  if (paths.length === 0) return;
  const removed = await supabase.storage.from(PERSONAL_BUCKET).remove(paths);
  if (removed.error) throw removed.error;
}

// ─── Health documents ────────────────────────────────────────────────────────────

/** Health-type documents, newest first: these appear on the Emergency card. */
export const healthDocuments = (docs: readonly PersonalDocument[]) => docs.filter((d) => d.category === 'health');

/** Whether this person has accepted the health documents notice (supabase/migrations/20261222000000_health_notice.sql). */
export async function fetchHealthNoticeAccepted(supabase: Client, userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('profiles').select('health_notice_accepted_at').eq('id', userId).single();
  if (error) throw error;
  return data.health_notice_accepted_at !== null;
}

export async function acceptHealthNotice(supabase: Client): Promise<void> {
  const { error } = await supabase.rpc('accept_health_notice');
  if (error) throw error;
}

/** What the Emergency card keeps for a health document, so it can be listed with no connection. */
export type HealthDocumentSummary = { id: string; title: string; mimeType: string; storagePath: string };
export const summariseHealth = (docs: readonly PersonalDocument[]): HealthDocumentSummary[] =>
  healthDocuments(docs).map((d) => ({ id: d.id, title: d.title, mimeType: d.mimeType, storagePath: d.storagePath }));
