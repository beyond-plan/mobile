-- Trip stops, phase 1b: how many nights are spent in each city. User decision 2026-12-14: order plus optional
-- nights, with the days worked out from the trip's start date, so changing the trip's dates moves the days with it.
-- The earlier optional starts_on / ends_on columns stay but are not used.
--
-- A stop with N nights covers N days (the day you arrive up to the day before you leave); the last stop covers
-- the rest of the trip. The app shows "Day 4 · Hoi An" on the Itinerary when every stop but the last has nights.

alter table public.trip_stops add column nights smallint check (nights is null or nights between 1 and 365);

comment on column public.trip_stops.nights is 'Nights spent here (optional). The last stop needs none: it covers the rest of the trip.';

create or replace function public.set_trip_stops(p_trip_id uuid, p_stops jsonb, p_label text)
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
    insert into public.trip_stops (trip_id, position, city, country, starts_on, ends_on, nights)
    values (
      p_trip_id,
      v_i,
      btrim(v_stop ->> 'city'),
      nullif(btrim(coalesce(v_stop ->> 'country', '')), ''),
      nullif(v_stop ->> 'starts_on', '')::date,
      nullif(v_stop ->> 'ends_on', '')::date,
      nullif(v_stop ->> 'nights', '')::smallint
    );
    v_i := v_i + 1;
  end loop;

  update public.trips set destination_label = v_label where id = p_trip_id;
end;
$$;
