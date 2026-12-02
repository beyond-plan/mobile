-- PROPOSED — NOT YET APPLIED TO ANY PROJECT. Needs explicit approval before `supabase db push`.
--
-- Gap this closes: the "Create a trip" product decision (2026-11-28) makes start_date/end_date
-- optional, but the live schema cannot store that today — both columns are `not null`, and
-- `trips_date_range_valid` assumes both are always present:
--   start_date date not null,
--   end_date date not null,
--   constraint trips_date_range_valid check (end_date >= start_date)
-- (see 20261108120000_init_schema.sql). Until this migration is reviewed and applied, the Create Trip
-- form's client-side validation still requires both dates — see src/data/trips.ts's
-- validateCreateTripInput, which explains the same thing inline and points back here.
--
-- Not a trigger, not a policy change — a plain column/constraint adjustment. Drops the two NOT NULL
-- constraints and replaces the check so it only compares the two dates when both are present.
alter table public.trips alter column start_date drop not null;
alter table public.trips alter column end_date drop not null;

alter table public.trips drop constraint trips_date_range_valid;
alter table public.trips add constraint trips_date_range_valid
  check (start_date is null or end_date is null or end_date >= start_date);
