-- Per-person itinerary: who is doing which activity. User decisions, 2026-12-11:
--   * An activity is for Everyone (the default; everyone is assumed to go) or Optional (people choose).
--   * Each traveller chooses for themselves only. The Trail Captain (owner) can't choose for others.
--   * Everyone on the trip sees who is going.
--   * Switching an activity's audience clears its choices, so an old answer never means something else.
--   * Leaving or being removed from the trip clears that person's choices.
-- Meaning of a person's state: an explicit row wins; no row means going for Everyone, not going for Optional.

alter table public.itinerary_activities
  add column audience text not null default 'everyone' check (audience in ('everyone', 'optional'));

comment on column public.itinerary_activities.audience is 'everyone: assumed going unless skipped. optional: only people who joined.';

create table public.activity_choices (
  activity_id uuid not null references public.itinerary_activities (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  going boolean not null,
  chosen_at timestamptz not null default now(),
  primary key (activity_id, user_id)
);

comment on table public.activity_choices is 'One join or skip per traveller per activity. Written only through set_activity_choice, read only through list_activity_choices.';

-- Nobody reaches the table directly: no policies, no grants.
alter table public.activity_choices enable row level security;
revoke all on public.activity_choices from public, anon, authenticated;

-- ─── Choose for yourself ─────────────────────────────────────────────────────────

create function public.set_activity_choice(p_activity_id uuid, p_going boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trip uuid;
begin
  if p_going is null then
    raise exception 'Say whether you are going.' using errcode = '23514';
  end if;

  select d.trip_id into v_trip
  from public.itinerary_activities a
  join public.itinerary_days d on d.id = a.day_id
  where a.id = p_activity_id;

  -- The same answer for "no such activity" and "not your trip", so nothing leaks about other trips.
  if auth.uid() is null or v_trip is null or not private.is_trip_member(v_trip) then
    raise exception 'You aren''t on this trip.' using errcode = '42501';
  end if;

  insert into public.activity_choices (activity_id, user_id, going)
  values (p_activity_id, auth.uid(), p_going)
  on conflict (activity_id, user_id) do update set going = excluded.going, chosen_at = now();
end;
$$;

comment on function public.set_activity_choice(uuid, boolean) is 'Sets the caller''s own join or skip for an activity on a trip they are on.';

revoke all on function public.set_activity_choice(uuid, boolean) from public, anon;
grant execute on function public.set_activity_choice(uuid, boolean) to authenticated;

-- ─── Everyone's choices ──────────────────────────────────────────────────────────

-- Returns nothing unless the caller is on the trip. Only people still on the trip are listed.
create function public.list_activity_choices(p_trip_id uuid)
returns table (activity_id uuid, user_id uuid, going boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select c.activity_id, c.user_id, c.going
  from public.activity_choices c
  join public.itinerary_activities a on a.id = c.activity_id
  join public.itinerary_days d on d.id = a.day_id
  join public.trip_members m on m.trip_id = d.trip_id and m.user_id = c.user_id
  where d.trip_id = p_trip_id and private.is_trip_member(p_trip_id);
$$;

comment on function public.list_activity_choices(uuid) is 'Each traveller''s join or skip for the trip''s activities. Only for people on that trip.';

revoke all on function public.list_activity_choices(uuid) from public, anon;
grant execute on function public.list_activity_choices(uuid) to authenticated;

-- ─── Audience changes and new optional activities ───────────────────────────────

-- A new Optional activity starts with its creator going. Changing the audience clears every choice
-- (the app asks first); a switch to Optional then starts with the person who made the change going.
create function private.activity_audience_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    delete from public.activity_choices where activity_id = new.id;
  end if;
  if new.audience = 'optional' and auth.uid() is not null then
    insert into public.activity_choices (activity_id, user_id, going) values (new.id, auth.uid(), true)
    on conflict (activity_id, user_id) do update set going = true, chosen_at = now();
  end if;
  return new;
end;
$$;

revoke all on function private.activity_audience_changed() from public, anon, authenticated;

create trigger itinerary_activities_audience_insert
  after insert on public.itinerary_activities
  for each row when (new.audience = 'optional')
  execute function private.activity_audience_changed();

create trigger itinerary_activities_audience_update
  after update of audience on public.itinerary_activities
  for each row when (old.audience is distinct from new.audience)
  execute function private.activity_audience_changed();

-- ─── Leaving or being removed clears the choices ────────────────────────────────

create function private.clear_activity_choices_on_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.activity_choices c
  using public.itinerary_activities a, public.itinerary_days d
  where c.user_id = old.user_id
    and a.id = c.activity_id
    and d.id = a.day_id
    and d.trip_id = old.trip_id;
  return old;
end;
$$;

revoke all on function private.clear_activity_choices_on_leave() from public, anon, authenticated;

create trigger trip_members_clear_activity_choices
  after delete on public.trip_members
  for each row execute function private.clear_activity_choices_on_leave();
