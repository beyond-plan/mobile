import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

/** Storage bucket holding the files (supabase/migrations/20261203000300_document_uploads.sql). */
export const DOCUMENTS_BUCKET = 'trip-documents';

/** Same limits as the bucket enforces, checked first so the user gets a clear message. */
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const ALLOWED_DOCUMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp'] as const;

export type TripDocument = {
  id: string;
  title: string;
  mimeType: string;
  sizeBytes: number;
  /** ISO timestamp. */
  createdAt: string;
  uploadedBy: string | null;
  storagePath: string;
  /** False: only the uploader can see it. True: everyone on the trip can. */
  shared: boolean;
};

export type DocumentsSource = {
  trip: { id: string; ownerId: string; destination: string; startDate?: string | null; endDate?: string | null };
  documents: readonly TripDocument[] };

/** Newest first. */
export async function fetchDocumentsData(supabase: SupabaseClient<Database>, tripId: string): Promise<DocumentsSource> {
  const [tripResult, docsResult] = await Promise.all([
    supabase.from('trips').select('id, owner_id, destination, start_date, end_date').eq('id', tripId).single(),
    supabase.from('documents').select('*').eq('trip_id', tripId).order('created_at', { ascending: false }),
  ]);
  if (tripResult.error) throw tripResult.error;
  if (docsResult.error) throw docsResult.error;
  return {
    trip: {
      id: tripResult.data.id,
      ownerId: tripResult.data.owner_id,
      destination: tripResult.data.destination,
      startDate: tripResult.data.start_date ?? null,
      endDate: tripResult.data.end_date ?? null,
    },
    documents: (docsResult.data ?? []).map((d) => ({
      id: d.id,
      title: d.title,
      mimeType: d.mime_type,
      sizeBytes: d.size_bytes,
      createdAt: d.created_at,
      uploadedBy: d.uploaded_by,
      storagePath: d.storage_path,
      shared: d.shared,
    })),
  };
}

/** A file chosen with the document picker. */
export type PickedFile = { name: string; mimeType: string | null; sizeBytes: number | null };

export function validatePickedFile(file: PickedFile): string | null {
  if (!file.mimeType || !(ALLOWED_DOCUMENT_TYPES as readonly string[]).includes(file.mimeType)) {
    return 'Choose a PDF or a photo (JPEG, PNG, HEIC or WebP).';
  }
  if (file.sizeBytes === null || file.sizeBytes <= 0) return 'That file looks empty.';
  if (file.sizeBytes > MAX_DOCUMENT_BYTES) return 'Choose a file up to 10 MB.';
  return null;
}

export function validateDocumentTitle(title: string): string | null {
  return title.trim() ? null : 'Enter a name for this document.';
}

/** "Passport scan.pdf" → "Passport scan": the default title. */
export function titleFromFileName(name: string): string {
  const dot = name.lastIndexOf('.');
  return (dot > 0 ? name.slice(0, dot) : name).trim();
}

/**
 * <trip_id>/<time>-<random>-<safe file name>. The trip id must come first: Storage access rules check
 * membership of that folder. The prefix keeps two uploads of the same file name apart.
 */
export function buildStoragePath(tripId: string, fileName: string, now: number = Date.now(), random: string = Math.random().toString(36).slice(2, 10)): string {
  const safeName = fileName.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'file';
  return `${tripId}/${now}-${random}-${safeName}`;
}

/** e.g. "PDF · 1.2 MB". */
export function describeFile(mimeType: string, sizeBytes: number): string {
  const kind = mimeType === 'application/pdf' ? 'PDF' : 'Photo';
  const size = sizeBytes >= 1024 * 1024 ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
  return `${kind} · ${size}`;
}

/**
 * Uploads the file, then records it. If recording fails, the uploaded file is removed again so no
 * file is left without a row. `body` is the file contents (a web File/Blob, or an ArrayBuffer on
 * native).
 */
export async function uploadDocument(
  supabase: SupabaseClient<Database>,
  tripId: string,
  title: string,
  file: PickedFile & { mimeType: string; sizeBytes: number },
  body: Blob | ArrayBuffer,
): Promise<TripDocument> {
  const storagePath = buildStoragePath(tripId, file.name);
  const upload = await supabase.storage.from(DOCUMENTS_BUCKET).upload(storagePath, body, { contentType: file.mimeType, upsert: false });
  if (upload.error) throw upload.error;

  const { data, error } = await supabase
    .from('documents')
    .insert({ trip_id: tripId, title: title.trim(), storage_path: storagePath, mime_type: file.mimeType, size_bytes: file.sizeBytes })
    .select('*')
    .single();
  if (error) {
    const cleanup = await supabase.storage.from(DOCUMENTS_BUCKET).remove([storagePath]);
    if (cleanup.error) console.warn('Failed to remove an unrecorded upload:', cleanup.error);
    throw error;
  }
  return {
    id: data.id,
    title: data.title,
    mimeType: data.mime_type,
    sizeBytes: data.size_bytes,
    createdAt: data.created_at,
    uploadedBy: data.uploaded_by,
    storagePath: data.storage_path,
    shared: data.shared,
  };
}

/**
 * Removes the record first (so the app never lists a file that's gone), then the file. The uploader
 * or the trip's owner may; "no row back" means not allowed. A failed file removal leaves an unlisted
 * file and doesn't fail the delete.
 */
export async function deleteDocument(supabase: SupabaseClient<Database>, doc: Pick<TripDocument, 'id' | 'storagePath'>): Promise<void> {
  const { data, error } = await supabase.from('documents').delete().eq('id', doc.id).select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('Document not found or not removable.');
  const removal = await supabase.storage.from(DOCUMENTS_BUCKET).remove([doc.storagePath]);
  if (removal.error) console.warn('Failed to remove a deleted document’s file:', removal.error);
}

/** A link that opens the file for the next minute; the bucket is private, so there's no permanent URL. */
export async function getDocumentLink(supabase: SupabaseClient<Database>, storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from(DOCUMENTS_BUCKET).createSignedUrl(storagePath, 60);
  if (error) throw error;
  return data.signedUrl;
}

/** The uploader switches sharing with the rest of the trip on or off. */
export async function setDocumentShared(supabase: SupabaseClient<Database>, documentId: string, shared: boolean): Promise<void> {
  const { data, error } = await supabase.from('documents').update({ shared }).eq('id', documentId).select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('Document not found or not yours to change.');
}
