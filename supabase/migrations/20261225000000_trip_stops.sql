-- Trip stops: the cities of a trip, in order. User decisions, 2026-12-14:
--   * One trip per country, with the cities inside it. A stop may still be in another country.
--   * Everyone on the trip reads the stops; only the Trail Captain (owner) changes them.
--   * The trip's own `destination` stays (it is the first city, so photos, checklists and older app
--     versions keep working). `destination_label` is the name shown on cards when there are several
--     stops (for example "Vietnam"); null means just show the destination.
--   * A trip with no stop rows is treated by the app as one stop, its destination. No backfill needed.

alter table public.trips add column destination_label text check (destination_label is null or char_length(destination_label) between 1 and 80);

comment on column public.trips.destination_label is 'Name shown on cards for a trip with several stops (e.g. Vietnam). Null: show destination.';

create table public.trip_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  position integer not null check (position >= 0),
  city text not null check (btrim(city) <> '' and char_length(city) <= 80),
  country text check (country is null or (btrim(country) <> '' and char_length(country) <= 80)),
  starts_on date,
  ends_on date,
  created_at timestamptz not null default now(),
  unique (trip_id, position),
  check (starts_on is null or ends_on is null or ends_on >= starts_on)
);

comment on table public.trip_stops is 'The cities of a trip, in order. Written only through set_trip_stops; read by people on the trip.';

alter table public.trip_stops enable row level security;
revoke all on public.trip_stops from public, anon, authenticated;
grant select on public.trip_stops to authenticated;

create policy "trip members can read stops"
  on public.trip_stops for select
  using (private.is_trip_member(trip_stops.trip_id));

-- ─── Replace a trip's stops (Trail Captain only) ────────────────────────────────

create function public.set_trip_stops(p_trip_id uuid, p_stops jsonb, p_label text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stop jsonb;
  v_i integer := 0;
  v_label text := nullif(btrim(coalesce(p_label, '')), '');
begin
  if auth.uid() is null or not exists (select 1 from public.trips t where t.id = p_trip_id and t.owner_id = auth.uid()) then
    raise exception 'Only the Trail Captain can change the stops.' using errcode = '42501';
  end if;
  if p_stops is null or jsonb_typeof(p_stops) <> 'array' or jsonb_array_length(p_stops) not between 1 and 20 then
    raise exception 'A trip needs between 1 and 20 stops.' using errcode = '23514';
  end if;
  if v_label is not null and char_length(v_label) > 80 then
    raise exception 'The trip name is too long.' using errcode = '23514';
  end if;

  delete from public.trip_stops where trip_id = p_trip_id;
  for v_stop in select * from jsonb_array_elements(p_stops) loop
    insert into public.trip_stops (trip_id, position, city, country, starts_on, ends_on)
    values (
      p_trip_id,
      v_i,
      btrim(v_stop ->> 'city'),
      nullif(btrim(coalesce(v_stop ->> 'country', '')), ''),
      nullif(v_stop ->> 'starts_on', '')::date,
      nullif(v_stop ->> 'ends_on', '')::date
    );
    v_i := v_i + 1;
  end loop;

  update public.trips set destination_label = v_label where id = p_trip_id;
end;
$$;

comment on function public.set_trip_stops(uuid, jsonb, text) is 'Replaces the trip''s stops and its card name. Trail Captain only.';

revoke all on function public.set_trip_stops(uuid, jsonb, text) from public, anon;
grant execute on function public.set_trip_stops(uuid, jsonb, text) to authenticated;
