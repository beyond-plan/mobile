-- PROPOSED — NOT YET APPLIED TO ANY PROJECT. Needs explicit approval before `supabase db push`.
--
-- Gap this closes: public.trip_members has NO insert policy at all (confirmed by reading
-- 20261108120000_init_schema.sql — only a select policy exists). public.trips does allow an owner to
-- insert a trip (`trip owner can modify their trips`, `for all` using/with check `owner_id = auth.uid()`),
-- but with no way to insert the matching trip_members row, that trip could never become a *usable*
-- trip: every other membership-gated table (itinerary_days, documents, checklist_items, and
-- trip_members' own select policy) requires a trip_members row to read anything about the trip at all.
--
-- Deliberately NOT a trigger: the user's instructions for this journey explicitly rule out reaching
-- for a database trigger as the fix. This is the smallest additive policy that unblocks the client
-- performing two sequential inserts itself (trips, then trip_members) — see
-- src/data/trips.ts's createTrip() for the exact call sequence and its compensating cleanup if the
-- second insert fails.
--
-- Scope is deliberately narrow: an authenticated user may insert a trip_members row for themselves
-- (`user_id = auth.uid()`) only into a trip they already own (`trips.owner_id = auth.uid()`). This
-- covers owner self-membership only — it does NOT let anyone add a different user (that's traveller
-- invitation, a separate approved-but-not-yet-built journey; see
-- docs/product/phase-1-scope-and-success-metrics.md §3b, which will need its own, differently-scoped
-- policy later).
create policy "trip owner can add themselves as a member"
  on public.trip_members for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.trips t where t.id = trip_members.trip_id and t.owner_id = auth.uid()
    )
  );
