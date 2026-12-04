-- Access hardening, from the access-rules check (supabase/tests/access-rules-check.sql).
--
-- 1. A document record must point at a file in its own trip's folder.
--    Before this, a member of trip A could record a document whose storage_path named a file in trip B's
--    folder. They still couldn't open it (download links are checked against the folder's trip), but the
--    record was misleading and could claim a path trip B later needs (storage_path is unique).
--    The app already builds paths as '<trip id>/<file>' (src/data/documents.ts buildStoragePath).
alter table public.documents
  add constraint documents_storage_path_in_trip_folder
  check (storage_path like trip_id::text || '/%');

-- 2. Signed-out visitors get no table access at all.
--    Row-level security already hid every row from them; this matches the newer tables (expenses,
--    checklist_items, documents, trip_invites), which revoke anon outright. The app reads data only
--    when signed in.
revoke all on public.profiles, public.trips, public.trip_members, public.itinerary_days, public.itinerary_activities
  from anon;
