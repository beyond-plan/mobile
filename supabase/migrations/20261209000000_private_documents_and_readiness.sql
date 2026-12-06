-- 1. Documents are private to whoever uploaded them, unless they choose to share one with the trip.
-- 2. "Ready to go": each traveller ticks off the documents and things they need for the trip. Everyone on
--    the trip can see who has ticked what (so the group knows who is ready), but a tick is only a tick:
--    it holds no file and no details.
--
-- Files uploaded before this change were visible to the whole trip, so they stay shared (shared = true).

-- ─── Private documents ───────────────────────────────────────────────────────────

alter table public.documents add column shared boolean not null default false;
update public.documents set shared = true;

comment on column public.documents.shared is 'False: only the uploader can see and open the file. True: everyone on the trip can.';

drop policy "trip members can read documents" on public.documents;

create policy "uploaders and sharing members can read documents"
  on public.documents for select
  using (
    private.is_trip_member(trip_id)
    and (uploaded_by = auth.uid() or shared)
  );

-- The uploader can switch sharing on or off, and nothing else about the record changes.
revoke update on public.documents from anon, authenticated;
grant update (shared) on public.documents to authenticated;

create policy "uploaders can change sharing"
  on public.documents for update
  using (uploaded_by = auth.uid() and private.is_trip_member(trip_id))
  with check (uploaded_by = auth.uid() and private.is_trip_member(trip_id));

-- The same rule for the files themselves (the first folder of a file's path is its trip id).
drop policy "trip members can read trip documents" on storage.objects;

create policy "uploaders and sharing members can read trip documents"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'trip-documents'
    and private.is_trip_member(((storage.foldername(name))[1])::uuid)
    and (
      owner_id = auth.uid()::text
      or exists (
        select 1 from public.documents d
        where d.storage_path = storage.objects.name and d.shared and d.trip_id = ((storage.foldername(name))[1])::uuid
      )
    )
  );

-- ─── Ready to go ─────────────────────────────────────────────────────────────────

create table public.trip_readiness (
  trip_id    uuid not null references public.trips (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_key   text not null,
  created_at timestamptz not null default now(),
  primary key (trip_id, user_id, item_key),
  constraint trip_readiness_item_key_format check (item_key ~ '^[a-z0-9._-]{1,60}$')
);

comment on table public.trip_readiness is 'A traveller has ticked off one item of the trip''s "ready to go" list. A row means done.';
comment on column public.trip_readiness.item_key is 'Which item, as named in the app''s lists (for example passport-valid).';

alter table public.trip_readiness enable row level security;
revoke all on public.trip_readiness from anon;

create policy "trip members can see who is ready"
  on public.trip_readiness for select
  using (private.is_trip_member(trip_id));

create policy "travellers tick their own items"
  on public.trip_readiness for insert
  with check (private.is_trip_member(trip_id) and user_id = auth.uid());

create policy "travellers untick their own items"
  on public.trip_readiness for delete
  using (private.is_trip_member(trip_id) and user_id = auth.uid());
