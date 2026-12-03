-- Trip documents: upload real files (PDFs and photos) to a trip.
-- (Phase 1 basic documents, approved 2026-11-28; real file upload chosen by the user 2026-12-03.)
--
-- How it fits together:
--   * The file itself lives in the private Storage bucket "trip-documents", at <trip_id>/<file name>.
--   * Each file has one row in public.documents saying what it is (title, type, size, who uploaded it).
--   * Trip members can see, open and upload a trip's documents. Only the uploader can delete one,
--     same rule as expenses.
-- The documents table has 0 rows on dev and production, so the new required columns need no defaults.

-- ─── documents table ───────────────────────────────────────────────────────────

alter table public.documents
  add column storage_path text not null unique,
  add column mime_type    text not null,
  add column size_bytes   bigint not null check (size_bytes > 0),
  add column uploaded_by  uuid default auth.uid() references auth.users (id) on delete set null,
  add constraint documents_title_not_blank check (btrim(title) <> '');

comment on table public.documents is 'Files attached to a trip (tickets, visas, bookings). The file is in the trip-documents Storage bucket.';
comment on column public.documents.title is 'Name shown in the app. Defaults to the file name.';
comment on column public.documents.storage_path is 'Where the file is in the trip-documents bucket: <trip_id>/<file name>.';
comment on column public.documents.uploaded_by is 'Who uploaded it; only they can delete it. Null if their account is deleted.';

revoke all on public.documents from anon;

-- The existing "trip members can read documents" policy stays as it is.
create policy "trip members can add documents"
  on public.documents for insert
  with check (private.is_trip_member(trip_id) and uploaded_by = auth.uid());

create policy "uploaders can delete their documents"
  on public.documents for delete
  using (uploaded_by = auth.uid() and private.is_trip_member(trip_id));

-- ─── Storage bucket for the files ────────────────────────────────────────────────

-- Private: files are only reachable through short-lived signed links, never a public URL.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'trip-documents',
  'trip-documents',
  false,
  10485760, -- 10 MB per file
  array['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp']
);

-- A file's first folder is its trip id, so access follows trip membership. No update policy:
-- files are never replaced in place.
create policy "trip members can read trip documents"
  on storage.objects for select to authenticated
  using (bucket_id = 'trip-documents' and private.is_trip_member(((storage.foldername(name))[1])::uuid));

create policy "trip members can upload trip documents"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'trip-documents' and private.is_trip_member(((storage.foldername(name))[1])::uuid));

create policy "uploaders can delete trip documents"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'trip-documents'
    and owner_id = auth.uid()::text
    and private.is_trip_member(((storage.foldername(name))[1])::uuid)
  );
