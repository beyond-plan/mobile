-- Itinerary editing (Phase 1 core journey, approved 2026-11-28; build order and activity types decided
-- by the user 2026-12-03).
--
-- 1. Two new activity kinds, 'flight' and 'activity', for Trip Overview's Add Flight and Add Activity
--    quick actions (Add Stay uses the existing 'hotel'). Replaces the inline check from
--    20261108120000_init_schema.sql (live name confirmed read-only on dev: itinerary_activities_kind_check).
--    Existing rows are unaffected: the new set is a superset of the old one.
--
-- 2. Write policies. Until now itinerary_days/itinerary_activities had SELECT policies only, so the
--    app could read but never add, edit or remove anything. Who may edit: any member of the trip,
--    matching who may read. Today only the trip's owner is ever a member (inviting travellers isn't
--    built), so in practice this is owner-only; revisit when invites add other members.
--    Membership is checked with private.is_trip_member (20261128000200), not a trip_members
--    subquery, so these policies can't hit the recursion bug that migration fixed.
--    The `authenticated` role already has table-level INSERT/UPDATE/DELETE on both tables (confirmed
--    read-only on dev); these policies are what narrows that to members.
--
-- 3. A day's date must fall within its trip's dates (checked on insert/update of a day). A trip
--    without dates therefore can't have itinerary days. Days created before a trip's dates change are
--    not removed.
--
-- No trigger, no new function, no change to existing SELECT policies, no data changes (dev has 0
-- itinerary days and 0 activities).

alter table public.itinerary_activities drop constraint itinerary_activities_kind_check;
alter table public.itinerary_activities add constraint itinerary_activities_kind_check
  check (kind in ('breakfast', 'food', 'train', 'hotel', 'mountain', 'flight', 'activity'));

-- itinerary_days ────────────────────────────────────────────────────────────────

create policy "trip members can add itinerary days"
  on public.itinerary_days for insert
  with check (
    private.is_trip_member(itinerary_days.trip_id)
    and exists (
      select 1 from public.trips t
      where t.id = itinerary_days.trip_id and itinerary_days.date between t.start_date and t.end_date
    )
  );

-- USING guards which rows can be edited; WITH CHECK guards the result, so a day can't be moved to a
-- trip the user isn't a member of, or outside its trip's dates.
create policy "trip members can edit itinerary days"
  on public.itinerary_days for update
  using (private.is_trip_member(itinerary_days.trip_id))
  with check (
    private.is_trip_member(itinerary_days.trip_id)
    and exists (
      select 1 from public.trips t
      where t.id = itinerary_days.trip_id and itinerary_days.date between t.start_date and t.end_date
    )
  );

-- Deleting a day also deletes its activities (on delete cascade, unchanged).
create policy "trip members can remove itinerary days"
  on public.itinerary_days for delete
  using (private.is_trip_member(itinerary_days.trip_id));

-- itinerary_activities ──────────────────────────────────────────────────────────

create policy "trip members can add itinerary activities"
  on public.itinerary_activities for insert
  with check (exists (
    select 1 from public.itinerary_days d
    where d.id = itinerary_activities.day_id and private.is_trip_member(d.trip_id)
  ));

-- WITH CHECK also covers moving an activity to another day: the new day must be on a trip the user
-- belongs to.
create policy "trip members can edit itinerary activities"
  on public.itinerary_activities for update
  using (exists (
    select 1 from public.itinerary_days d
    where d.id = itinerary_activities.day_id and private.is_trip_member(d.trip_id)
  ))
  with check (exists (
    select 1 from public.itinerary_days d
    where d.id = itinerary_activities.day_id and private.is_trip_member(d.trip_id)
  ));

create policy "trip members can remove itinerary activities"
  on public.itinerary_activities for delete
  using (exists (
    select 1 from public.itinerary_days d
    where d.id = itinerary_activities.day_id and private.is_trip_member(d.trip_id)
  ));
