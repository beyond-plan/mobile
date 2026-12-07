-- UPI ID on the profile, for "Pay with UPI" when settling up a trip.
-- profiles stay readable only by their owner. A person's UPI ID is shared ONLY with people on a trip
-- they are on, through get_trip_upi_ids below, and only if they chose to save one. The app opens the
-- payer's own UPI app with the amount filled in; no money moves through this app.
alter table public.profiles
  add column upi_id text;

alter table public.profiles
  add constraint profiles_upi_id_format
    check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9]{1,31}$');

comment on column public.profiles.upi_id is 'UPI ID (like name@bank) others on a shared trip can pay. Null: none saved.';

create function public.get_trip_upi_ids(p_trip_id uuid)
returns table (user_id uuid, upi_id text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, p.upi_id
  from public.trip_members m
  join public.profiles p on p.id = m.user_id
  where m.trip_id = p_trip_id and p.upi_id is not null and private.is_trip_member(p_trip_id);
$$;

comment on function public.get_trip_upi_ids(uuid) is 'UPI IDs of people on a trip who saved one. Only for people on that trip.';

revoke all on function public.get_trip_upi_ids(uuid) from public, anon;
grant execute on function public.get_trip_upi_ids(uuid) to authenticated;
