-- Shared photo albums: a trip can list links to albums kept in Google Photos, iCloud, Dropbox etc.
-- Tomo stores only the link and a name (no photos), so it costs nothing to keep.
--
-- Trip members can see and add albums. Whoever added a link can delete it, and so can the trip's owner.

create table public.trip_albums (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  url        text not null,
  title      text not null,
  added_by   uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint trip_albums_title_not_blank check (btrim(title) <> ''),
  constraint trip_albums_title_length check (char_length(title) <= 60),
  constraint trip_albums_url_length check (char_length(url) <= 500),
  constraint trip_albums_url_https check (url ~* '^https://[^[:space:]]+$')
);

create index trip_albums_trip_id_idx on public.trip_albums (trip_id);

comment on table public.trip_albums is 'Links to shared photo albums for a trip (Google Photos, iCloud, etc.). Only the link is stored.';
comment on column public.trip_albums.url is 'An https link to the album.';
comment on column public.trip_albums.added_by is 'Who added the link. Null if their account is deleted.';

alter table public.trip_albums enable row level security;
revoke all on public.trip_albums from anon;

create policy "trip members can read albums"
  on public.trip_albums for select
  using (private.is_trip_member(trip_id));

create policy "trip members can add albums"
  on public.trip_albums for insert
  with check (private.is_trip_member(trip_id) and added_by = auth.uid());

create policy "adder or owner can delete albums"
  on public.trip_albums for delete
  using (
    private.is_trip_member(trip_id)
    and (
      added_by = auth.uid()
      or exists (select 1 from public.trips t where t.id = trip_albums.trip_id and t.owner_id = auth.uid())
    )
  );
