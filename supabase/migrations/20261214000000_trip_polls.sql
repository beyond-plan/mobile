-- Trip polls: anyone on a trip can ask the group to choose ("Which dinner on Friday?"), everyone votes,
-- and the winner can be added to the itinerary from the app.
--
-- Rules (decided 2026-12-07):
--   * Trip members can read polls and votes, create a poll (2 to 6 options), and vote while it is open.
--   * One vote per person per poll; they can change it while the poll is open.
--   * The poll's creator or the trip's owner can close a poll and delete it.
--   * Writes go through the functions below, which check all of this in one place; the tables accept
--     no direct inserts or updates from the app (only the read and delete rules at the bottom).
--   * Votes name the voter. People who leave a trip keep their votes; deleting an account deletes its votes.

create table public.trip_polls (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  question   text not null,
  closed_at  timestamptz,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint trip_polls_question_length check (char_length(btrim(question)) between 1 and 120)
);

create index trip_polls_trip_id_idx on public.trip_polls (trip_id);

create table public.trip_poll_options (
  id       uuid primary key default gen_random_uuid(),
  poll_id  uuid not null references public.trip_polls (id) on delete cascade,
  label    text not null,
  position smallint not null,
  constraint trip_poll_options_label_length check (char_length(btrim(label)) between 1 and 80),
  constraint trip_poll_options_position_range check (position between 1 and 6),
  constraint trip_poll_options_unique_position unique (poll_id, position),
  -- lets a vote prove its option belongs to the same poll
  constraint trip_poll_options_poll_id_id_key unique (poll_id, id)
);

create table public.trip_poll_votes (
  poll_id   uuid not null,
  user_id   uuid not null references auth.users (id) on delete cascade,
  option_id uuid not null,
  voted_at  timestamptz not null default now(),
  primary key (poll_id, user_id),
  foreign key (poll_id, option_id) references public.trip_poll_options (poll_id, id) on delete cascade
);

comment on table public.trip_polls is 'A question put to the people on a trip. Open while closed_at is null.';
comment on table public.trip_poll_votes is 'One vote per person per poll. Removed with the person''s account; kept when they just leave the trip.';

alter table public.trip_polls enable row level security;
alter table public.trip_poll_options enable row level security;
alter table public.trip_poll_votes enable row level security;

-- No direct writes except deleting a poll (rules below).
revoke all on public.trip_polls, public.trip_poll_options, public.trip_poll_votes from anon, authenticated;
grant select on public.trip_polls, public.trip_poll_options, public.trip_poll_votes to authenticated;
grant delete on public.trip_polls to authenticated;

create policy "trip members can read polls"
  on public.trip_polls for select
  using (private.is_trip_member(trip_id));

create policy "trip members can read poll options"
  on public.trip_poll_options for select
  using (exists (select 1 from public.trip_polls p where p.id = trip_poll_options.poll_id and private.is_trip_member(p.trip_id)));

create policy "trip members can read votes"
  on public.trip_poll_votes for select
  using (exists (select 1 from public.trip_polls p where p.id = trip_poll_votes.poll_id and private.is_trip_member(p.trip_id)));

create policy "creator or owner can delete polls"
  on public.trip_polls for delete
  using (
    private.is_trip_member(trip_id)
    and (
      created_by = auth.uid()
      or exists (select 1 from public.trips t where t.id = trip_polls.trip_id and t.owner_id = auth.uid())
    )
  );

-- ─── functions ─────────────────────────────────────────────────────────────────

create function public.create_trip_poll(p_trip_id uuid, p_question text, p_options text[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_poll uuid;
  v_clean text[];
  v_label text;
  v_i int := 0;
begin
  if auth.uid() is null or not private.is_trip_member(p_trip_id) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  select coalesce(array_agg(btrim(o)), '{}') into v_clean from unnest(p_options) o where btrim(o) <> '';
  if cardinality(v_clean) not between 2 and 6 then
    raise exception 'A poll needs 2 to 6 options.' using errcode = '23514';
  end if;
  if (select count(distinct lower(o)) from unnest(v_clean) o) <> cardinality(v_clean) then
    raise exception 'Options must be different.' using errcode = '23514';
  end if;

  insert into public.trip_polls (trip_id, question, created_by) values (p_trip_id, btrim(p_question), auth.uid())
  returning id into v_poll;
  foreach v_label in array v_clean loop
    v_i := v_i + 1;
    insert into public.trip_poll_options (poll_id, label, position) values (v_poll, v_label, v_i);
  end loop;
  return v_poll;
end;
$$;

create function public.vote_in_trip_poll(p_poll_id uuid, p_option_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trip uuid;
begin
  select p.trip_id into v_trip from public.trip_polls p where p.id = p_poll_id and p.closed_at is null;
  if v_trip is null or auth.uid() is null or not private.is_trip_member(v_trip) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  insert into public.trip_poll_votes (poll_id, user_id, option_id) values (p_poll_id, auth.uid(), p_option_id)
  on conflict (poll_id, user_id) do update set option_id = excluded.option_id, voted_at = now();
end;
$$;

create function public.close_trip_poll(p_poll_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_closed int;
begin
  update public.trip_polls p
  set closed_at = now()
  where p.id = p_poll_id and p.closed_at is null and auth.uid() is not null
    and private.is_trip_member(p.trip_id)
    and (p.created_by = auth.uid() or exists (select 1 from public.trips t where t.id = p.trip_id and t.owner_id = auth.uid()));
  get diagnostics v_closed = row_count;
  if v_closed = 0 then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.create_trip_poll(uuid, text, text[]) from public, anon;
revoke all on function public.vote_in_trip_poll(uuid, uuid) from public, anon;
revoke all on function public.close_trip_poll(uuid) from public, anon;
grant execute on function public.create_trip_poll(uuid, text, text[]) to authenticated;
grant execute on function public.vote_in_trip_poll(uuid, uuid) to authenticated;
grant execute on function public.close_trip_poll(uuid) to authenticated;
