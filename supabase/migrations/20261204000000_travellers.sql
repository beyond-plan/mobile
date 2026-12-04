-- Travellers: see who is on a trip, leave it, and (owner) remove someone. User decisions, 2026-12-04:
--   * Travellers see each other's display name only, never email addresses.
--   * Whatever a person added (expenses, documents) stays on the trip when they leave or are removed.
--   * Removing someone also turns off the trip's invite link, so they can't use it to come back.
--   * The owner can leave only by handing the trip to another traveller.
--
-- Three database functions, and no new table rules: profiles stay readable only by their owner, and
-- trip_members still can't be edited or deleted directly. No table or data changes.

-- ─── Who is on the trip ──────────────────────────────────────────────────────────

-- Returns nothing unless the caller is on the trip. Gives out the display name only.
create function public.list_trip_travellers(p_trip_id uuid)
returns table (user_id uuid, display_name text, is_owner boolean, joined_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id,
         coalesce(p.display_name, 'Traveller'),
         m.user_id = t.owner_id,
         m.joined_at
  from public.trip_members m
  join public.trips t on t.id = m.trip_id
  left join public.profiles p on p.id = m.user_id
  where m.trip_id = p_trip_id and private.is_trip_member(p_trip_id)
  order by (m.user_id = t.owner_id) desc, m.joined_at, m.user_id;
$$;

comment on function public.list_trip_travellers(uuid) is 'Display names of everyone on a trip, owner first. Only for people on that trip.';

revoke all on function public.list_trip_travellers(uuid) from public, anon;
grant execute on function public.list_trip_travellers(uuid) to authenticated;

-- ─── The owner removes someone ───────────────────────────────────────────────────

create function public.remove_trip_traveller(p_trip_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  -- Locking the trip keeps this from overlapping a hand-over of the same trip.
  select owner_id into v_owner from public.trips where id = p_trip_id for update;

  if auth.uid() is null or v_owner is distinct from auth.uid() then
    raise exception 'Only the trip''s owner can remove a traveller.' using errcode = '42501';
  end if;
  if p_user_id = v_owner then
    raise exception 'The owner can''t be removed.' using errcode = '42501';
  end if;

  delete from public.trip_members where trip_id = p_trip_id and user_id = p_user_id;
  if not found then
    raise exception 'That person isn''t on this trip.' using errcode = 'P0002';
  end if;

  delete from public.trip_invites where trip_id = p_trip_id;
end;
$$;

comment on function public.remove_trip_traveller(uuid, uuid) is 'Owner only: removes a traveller and turns off the invite link. What they added stays on the trip.';

revoke all on function public.remove_trip_traveller(uuid, uuid) from public, anon;
grant execute on function public.remove_trip_traveller(uuid, uuid) to authenticated;

-- ─── Leaving ─────────────────────────────────────────────────────────────────────

-- A traveller leaves with p_new_owner null. The owner must name another traveller, who becomes the
-- owner in the same step.
create function public.leave_trip(p_trip_id uuid, p_new_owner uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_owner uuid;
begin
  select owner_id into v_owner from public.trips where id = p_trip_id for update;

  if v_user_id is null or not exists (
    select 1 from public.trip_members where trip_id = p_trip_id and user_id = v_user_id
  ) then
    raise exception 'You aren''t on this trip.' using errcode = 'P0002';
  end if;

  if v_owner = v_user_id then
    if p_new_owner is null or p_new_owner = v_user_id or not exists (
      select 1 from public.trip_members where trip_id = p_trip_id and user_id = p_new_owner
    ) then
      raise exception 'Choose another traveller as the new owner first.' using errcode = '42501';
    end if;
    update public.trips set owner_id = p_new_owner where id = p_trip_id;
    update public.trip_members set role = 'owner' where trip_id = p_trip_id and user_id = p_new_owner;
  elsif p_new_owner is not null then
    raise exception 'Only the owner can hand over a trip.' using errcode = '42501';
  end if;

  delete from public.trip_members where trip_id = p_trip_id and user_id = v_user_id;
end;
$$;

comment on function public.leave_trip(uuid, uuid) is 'Removes the caller from a trip. The owner must hand it to another traveller. What they added stays.';

revoke all on function public.leave_trip(uuid, uuid) from public, anon;
grant execute on function public.leave_trip(uuid, uuid) to authenticated;
