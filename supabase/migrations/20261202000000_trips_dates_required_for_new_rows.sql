-- PROPOSED — NOT YET APPLIED TO ANY PROJECT. Needs explicit approval before `supabase db push`.
--
-- Enforces at the database level a product decision already enforced at the app layer (2026-11-29,
-- src/data/trips.ts's validateCreateTripInput): every NEW trip must have both start_date and
-- end_date. This is the DB-level option described (not drafted) in supabase/README.md's
-- "Proposed, not approved" §8 — chosen over a trigger, since a plain declarative CHECK constraint is
-- sufficient here and this project has repeatedly preferred avoiding triggers where a constraint or
-- policy can do the same job.
--
-- Handling of the existing Paris trip (confirmed live immediately before drafting this, 2026-12-02):
-- id = '4249815e-b0b3-4e69-b912-a8b83ee08082', destination = 'Paris', start_date/end_date both still
-- null. It is the ONLY row in public.trips right now. A plain `NOT NULL` (or a check requiring dates
-- on every row, with no exception) would reject this file outright, since Paris already violates it —
-- that is exactly why this is a scoped CHECK, not a column-level NOT NULL: it exempts this ONE
-- existing row by its exact id (not by destination name — a future trip also named "Paris" must still
-- provide dates; only this specific already-existing row is grandfathered in), and requires dates on
-- every other row, present or future. Paris's own row is not modified by this migration — no dates
-- are invented for it, and it is not deleted.
--
-- Effect: inserting or updating any trip OTHER than this exact Paris row with a null start_date or
-- end_date is now rejected by the database itself, not just by the app's own form validation — closing
-- the residual gap flagged in supabase/README.md §8 (a future insert path that bypassed `createTrip`
-- would previously have been able to write null dates for a new trip; it no longer can).
alter table public.trips add constraint trips_dates_required_unless_grandfathered
  check (
    id = '4249815e-b0b3-4e69-b912-a8b83ee08082'
    or (start_date is not null and end_date is not null)
  );
