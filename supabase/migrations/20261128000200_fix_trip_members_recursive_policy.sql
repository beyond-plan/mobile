-- PROPOSED — NOT YET APPLIED TO ANY PROJECT. Needs explicit approval before `supabase db push`.
--
-- Fixes a live bug: PostgreSQL error 42P17 "infinite recursion detected in policy for relation
-- trip_members", reported from the deployed app's `/trips` route (HTTP 500) and blocking trip
-- creation end-to-end. Confirmed via a direct read-only `pg_policies` query against beyond-plan
-- (esblpeboaqfoqfulqkdy) — this is NOT something introduced by this session's other migrations; it
-- has been present since the original schema (20261108120000_init_schema.sql) and only started
-- firing once real code began querying trip_members under RLS (fetchUserTrips's embedded join,
-- added this session).
--
-- Root cause — public.trip_members's own SELECT policy subqueries trip_members FROM WITHIN its own
-- USING clause (confirmed live, verbatim):
--   create policy "trip members can read their membership rows"
--     on public.trip_members for select
--     using (exists (
--       select 1 from public.trip_members m where m.trip_id = trip_members.trip_id and m.user_id = auth.uid()
--     ));
-- Evaluating this predicate for a row requires running a SELECT against trip_members, which (because
-- RLS is enabled on trip_members) re-evaluates this SAME policy, which runs the SAME SELECT again —
-- infinite recursion. public.trips's own SELECT policy also subqueries trip_members, so reading trips
-- — directly, or via any embedded join such as `.from('trips').select('*, trip_members!inner(...))')`
-- (exactly what fetchUserTrips/fetchHomeData do) — hits the same recursive policy and fails the same
-- way. That is why /trips returns the error even though the bug lives entirely inside trip_members's
-- own policy; trips's policy is otherwise fine and is NOT changed by this migration.
--
-- What every existing membership-gated read actually needs (confirmed by reading the code, not
-- assumed): itinerary_days/itinerary_activities/documents/checklist_items's own SELECT policies
-- (20261108120000_init_schema.sql) all subquery trip_members the same way, and Trip Overview's
-- traveller-count query (`.from('trip_members').select('user_id', {count:'exact'}).eq('trip_id', tripId)`,
-- src/data/tripOverview.ts) needs to see EVERY trip_members row for a trip the current user belongs
-- to — not just that user's own row. Narrowing trip_members's policy to `user_id = auth.uid()` would
-- stop the recursion but silently break every one of these (e.g. Trip Overview's "4 Members"
-- essential would always read back 1, regardless of the real membership count). The fix below
-- preserves the exact original access rule — a user may read a trip_members row only for a trip they
-- themselves belong to — it only changes how that check is performed, so no wider access is granted
-- than the broken policy already intended.
--
-- Fix: a SECURITY DEFINER helper function in the existing `private` schema (already used for the
-- profile-bootstrap trigger). Takes ONLY `p_trip_id` — it checks `auth.uid()` internally rather than
-- accepting a caller-supplied user id, so nothing can ask "is some OTHER user a member of trip X" by
-- passing an arbitrary id; the function can only ever answer for the actual calling session.
--
-- Read-only evidence gathered before drafting this revision (not assumed):
--   * `private` is not exposed via PostgREST: local `supabase/config.toml` declares
--     `api.schemas = ["public", "graphql_public"]`, and a live `supabase config diff --remote` shows
--     no diff on that key at all (live matches local exactly) — confirmed again just before this
--     revision. A live `pg_namespace` query also confirms the `private` schema exists on the linked
--     project. So this function is unreachable via `/rest/v1/rpc/...` regardless of its own grants.
--   * Function-owner RLS bypass: `db push`'s own cached connection metadata for this exact project
--     (`supabase/.temp/pooler-url`) connects as `postgres.esblpeboaqfoqfulqkdy` — Supabase's pooler
--     convention for authenticating AS the `postgres` role on that project's database. A live,
--     read-only `pg_roles` query against beyond-plan confirms `postgres` has `rolbypassrls = true`
--     (so does `service_role`; `authenticator` does not). Since a function's owner defaults to
--     whichever role ran `CREATE FUNCTION`, and migrations are applied over that same pooler
--     connection, this function should be owned by `postgres` once applied, and its SECURITY DEFINER
--     body should bypass RLS on the tables it queries. This is strong, direct evidence (not general
--     assumption about Supabase), but it was not observed by literally watching `db push` run and
--     reading back `select current_user` in that same session — doing that would mean actually
--     applying a migration, which this investigation does not do. Flagging this as the one inference
--     step that genuinely cannot be closed without either applying this migration or someone with
--     direct database-role access confirming it outside the CLI.
create or replace function private.is_trip_member(p_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trip_members m where m.trip_id = p_trip_id and m.user_id = auth.uid()
  );
$$;

-- `private` schema already has `revoke all ... from public, anon, authenticated` from the
-- profile-bootstrap migration, so `authenticated` needs explicit USAGE to even resolve this
-- function's name, in addition to EXECUTE on the function itself. `anon` is deliberately not granted
-- — no part of this app reads trip data unauthenticated. This grants only what the revised policy
-- below actually calls; nothing broader.
grant usage on schema private to authenticated;
revoke all on function private.is_trip_member(uuid) from public, anon;
grant execute on function private.is_trip_member(uuid) to authenticated;

-- Replaces ONLY the one broken policy with an equivalent, non-recursive check. Every other policy on
-- trip_members, trips, and the itinerary/documents/checklist tables is untouched. Access rule is
-- unchanged: a user may read a trip_members row only for a trip they themselves belong to.
drop policy "trip members can read their membership rows" on public.trip_members;
create policy "trip members can read their membership rows"
  on public.trip_members for select
  using (private.is_trip_member(trip_members.trip_id));

-- Verification plan (for after this is approved and applied — not performed by this file):
-- 1. Read-only: `select policyname, qual from pg_policies where tablename = 'trip_members'` should
--    show the new policy calling `private.is_trip_member(trip_members.trip_id)`, not a trip_members
--    subquery.
-- 2. Read-only: `select has_function_privilege('authenticated', 'private.is_trip_member(uuid)', 'EXECUTE')`
--    should return true; the same for `anon` should return false.
-- 3. Read-only: `select pg_get_userbyid(proowner) from pg_proc where proname = 'is_trip_member'`
--    should show `postgres` — the direct confirmation that the inference above held.
-- 4. Behavioral (needs a real session, not just schema inspection): sign in with a real account and
--    load `/trips` — should return 200, not 500/42P17. The same account creating a trip should
--    complete both inserts (trips, then trip_members) without hitting 42P17 on either one. No
--    disposable test account has been created to run this step — it needs your go-ahead first, per
--    the standing instruction not to create test data without asking.
