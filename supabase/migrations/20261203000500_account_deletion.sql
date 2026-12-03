-- In-app account deletion (required by Apple and Google Play). Decisions (user, 2026-12-03):
--   * Trips the person created that others have joined are handed to the member who joined earliest;
--     trips nobody else has joined are deleted.
--   * A trip's owner can remove any expense or document on their trip. Without this, items left by a
--     deleted account (their author becomes null) could never be removed.
--
-- How deletion runs:
--   1. The app deletes the stored files of the trips that will be deleted. (Supabase doesn't allow
--      deleting stored files from SQL, so this step can't live in the function below.)
--   2. The app calls delete_my_account(), which hands over or deletes each trip the caller owns, then
--      deletes their sign-in account. Everything linked to the account follows the existing rules:
--      profile and memberships are deleted; expenses, documents and invite links they added stay,
--      with no name attached.

-- ─── Trip owners can remove anything on their trip ───────────────────────────────

create policy "trip owners can delete any expense on their trip"
  on public.expenses for delete
  using (exists (select 1 from public.trips t where t.id = expenses.trip_id and t.owner_id = auth.uid()));

create policy "trip owners can delete any document on their trip"
  on public.documents for delete
  using (exists (select 1 from public.trips t where t.id = documents.trip_id and t.owner_id = auth.uid()));

create policy "trip owners can delete any file on their trip"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'trip-documents'
    and exists (
      select 1 from public.trips t
      where t.id = ((storage.foldername(name))[1])::uuid and t.owner_id = auth.uid()
    )
  );

-- ─── Deleting your own account ─────────────────────────────────────────────────

create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_trip record;
  v_new_owner uuid;
begin
  if v_user_id is null then
    raise exception 'Sign in to delete your account.' using errcode = '28000';
  end if;

  for v_trip in select id from public.trips where owner_id = v_user_id loop
    select user_id into v_new_owner
    from public.trip_members
    where trip_id = v_trip.id and user_id <> v_user_id
    order by joined_at, user_id
    limit 1;

    if v_new_owner is null then
      -- Nobody else is on the trip: delete it (its itinerary, expenses, checklist, documents and
      -- invite link go with it).
      delete from public.trips where id = v_trip.id;
    else
      update public.trips set owner_id = v_new_owner where id = v_trip.id;
    end if;
  end loop;

  delete from auth.users where id = v_user_id;
end;
$$;

comment on function public.delete_my_account() is 'Deletes the signed-in user''s account. Trips others have joined go to the member who joined earliest; trips nobody else joined are deleted.';

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
