-- Trip RSVP: each traveller says In, Maybe or Out for the trip. User decisions, 2026-12-10:
--   * Everyone on the trip sees everyone's answer (and nobody else does).
--   * You answer only for yourself. The owner can't answer for others.
--   * No row means "hasn't answered". The app treats the owner as In until they say otherwise.
--   * An answer goes when its person leaves or is removed.

create table public.trip_rsvps (
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  answer text not null check (answer in ('in', 'maybe', 'out')),
  answered_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);

comment on table public.trip_rsvps is 'One answer per traveller per trip. Written only through set_trip_rsvp, read only through list_trip_rsvps.';

-- Nobody reaches the table directly: no policies, no grants.
alter table public.trip_rsvps enable row level security;
revoke all on public.trip_rsvps from public, anon, authenticated;

-- ─── Answer for yourself ─────────────────────────────────────────────────────────

create function public.set_trip_rsvp(p_trip_id uuid, p_answer text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_trip_member(p_trip_id) then
    raise exception 'You aren''t on this trip.' using errcode = '42501';
  end if;
  if p_answer is null or p_answer not in ('in', 'maybe', 'out') then
    raise exception 'The answer must be in, maybe or out.' using errcode = '23514';
  end if;

  insert into public.trip_rsvps (trip_id, user_id, answer)
  values (p_trip_id, auth.uid(), p_answer)
  on conflict (trip_id, user_id) do update set answer = excluded.answer, answered_at = now();
end;
$$;

comment on function public.set_trip_rsvp(uuid, text) is 'Sets the caller''s own answer (in, maybe or out) for a trip they are on.';

revoke all on function public.set_trip_rsvp(uuid, text) from public, anon;
grant execute on function public.set_trip_rsvp(uuid, text) to authenticated;

-- ─── Everyone's answers ──────────────────────────────────────────────────────────

-- Returns nothing unless the caller is on the trip. Only people still on the trip are listed.
create function public.list_trip_rsvps(p_trip_id uuid)
returns table (user_id uuid, answer text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.user_id, r.answer
  from public.trip_rsvps r
  join public.trip_members m on m.trip_id = r.trip_id and m.user_id = r.user_id
  where r.trip_id = p_trip_id and private.is_trip_member(p_trip_id);
$$;

comment on function public.list_trip_rsvps(uuid) is 'Each traveller''s answer for a trip. Only for people on that trip.';

revoke all on function public.list_trip_rsvps(uuid) from public, anon;
grant execute on function public.list_trip_rsvps(uuid) to authenticated;

-- ─── Leaving or being removed clears the answer ─────────────────────────────────

create function private.clear_rsvp_on_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.trip_rsvps where trip_id = old.trip_id and user_id = old.user_id;
  return old;
end;
$$;

revoke all on function private.clear_rsvp_on_leave() from public, anon, authenticated;

create trigger trip_members_clear_rsvp
  after delete on public.trip_members
  for each row execute function private.clear_rsvp_on_leave();
