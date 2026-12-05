-- Plan B notes (user decisions 2026-12-05): the trip owner writes a backup plan on Edit trip. The
-- column already exists (init schema) and only the owner can change a trip; this adds the length rule.

alter table public.trips
  add constraint trips_plan_b_body_length
  check (plan_b_body is null
         or char_length(plan_b_body) between 1 and 500);
