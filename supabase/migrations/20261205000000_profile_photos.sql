-- Profile editing: change your name and add a profile photo. User decisions, 2026-12-05:
--   * People can edit their name and add, change or remove a photo.
--   * Fellow travellers on a shared trip see the photo next to the name. Nobody else can see it.
--
-- Adds one column, one name rule and one private Storage bucket, and replaces list_trip_travellers so
-- it also returns the photo's path. No rows are changed. profiles stay readable only by their owner.

-- ─── profiles ──────────────────────────────────────────────────────────────────

alter table public.profiles
  add column avatar_path text,
  -- A profile can only point at a file in its owner's own folder.
  add constraint profiles_avatar_path_in_own_folder check (avatar_path is null or avatar_path like id::text || '/%'),
  add constraint profiles_display_name_length check (char_length(btrim(display_name)) between 1 and 100);

comment on column public.profiles.avatar_path is 'Profile photo in the profile-photos bucket: <user_id>/<file name>. Null: no photo.';

-- ─── Storage bucket for the photos ───────────────────────────────────────────────

-- Private: photos are only reachable through short-lived signed links, never a public URL. The app
-- shrinks and re-saves a photo as JPEG before uploading, which also drops its location data.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-photos',
  'profile-photos',
  false,
  1048576, -- 1 MB per photo
  array['image/jpeg']
);

-- True when the signed-in person is on at least one trip with the person whose id is p_user_id.
-- Takes text so that a folder name never has to be converted to a uuid.
create function private.shares_a_trip_with(p_user_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.trip_members mine
    join public.trip_members theirs on theirs.trip_id = mine.trip_id
    where mine.user_id = auth.uid() and theirs.user_id::text = p_user_id
  );
$$;

revoke all on function private.shares_a_trip_with(text) from public, anon;
grant execute on function private.shares_a_trip_with(text) to authenticated;

-- A photo's first folder is its owner's id. No update policy: a new photo is a new file.
create policy "people can read own and fellow travellers photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'profile-photos'
    and ((storage.foldername(name))[1] = auth.uid()::text or private.shares_a_trip_with((storage.foldername(name))[1]))
  );

create policy "people can upload own photo"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "people can delete own photo"
  on storage.objects for delete to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ─── Who is on the trip: now with the photo ──────────────────────────────────────

-- The result gains a column, so the function has to be dropped and created again. Same rules as
-- before; app versions already installed ignore the extra column.
drop function public.list_trip_travellers(uuid);

create function public.list_trip_travellers(p_trip_id uuid)
returns table (user_id uuid, display_name text, is_owner boolean, joined_at timestamptz, avatar_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id,
         coalesce(p.display_name, 'Traveller'),
         m.user_id = t.owner_id,
         m.joined_at,
         p.avatar_path
  from public.trip_members m
  join public.trips t on t.id = m.trip_id
  left join public.profiles p on p.id = m.user_id
  where m.trip_id = p_trip_id and private.is_trip_member(p_trip_id)
  order by (m.user_id = t.owner_id) desc, m.joined_at, m.user_id;
$$;

comment on function public.list_trip_travellers(uuid) is 'Display names and photo paths of everyone on a trip, owner first. Only for people on that trip.';

revoke all on function public.list_trip_travellers(uuid) from public, anon;
grant execute on function public.list_trip_travellers(uuid) to authenticated;
