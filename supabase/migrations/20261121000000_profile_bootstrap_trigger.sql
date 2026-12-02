-- F7 PROPOSED — NOT YET APPLIED. Provider-independent profile bootstrap.
--
-- Creates the matching public.profiles row whenever a new auth.users row is created, for any
-- provider (email/password or Google) via the same code path — no provider branching. Resolves the
-- previously-flagged gap: profiles had no insert policy or trigger, so no client-side path existed
-- to create one.
--
-- Hardened per review:
--   * lives in a non-exposed schema (private) — Supabase's PostgREST API only ever exposes `public`
--     (and `graphql_public`) by default, so this schema is never reachable through the data API
--   * SECURITY DEFINER with search_path = '' — every object reference below is fully schema-qualified
--     (table/function names), so nothing can be redirected by a malicious or unexpected search_path
--   * EXECUTE is revoked from PUBLIC/anon/authenticated — only the trigger mechanism itself can
--     invoke this function; no client can call it directly
--   * runs as the migration role, which owns public.profiles, so it can insert despite profiles
--     having no insert policy for end users (none is added — client-side profile creation stays
--     unsupported by design; only this trigger ever creates a profiles row)
--
-- Display name resolution (provider-independent, never derived from email):
--   1. the name entered on the email/password sign-up form (passed as `options.data.display_name`
--      to supabase.auth.signUp, landing in raw_user_meta_data.display_name)
--   2. Google's `full_name` / `name`, which Supabase's Google provider already populates in
--      raw_user_meta_data on its own
--   3. the literal fallback 'Traveler'
-- Each candidate is trimmed and empty strings are treated as absent; the chosen name is capped at
-- 100 characters before being stored.
create schema if not exists private;

revoke all on schema private from public, anon, authenticated;

create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate_name text;
begin
  candidate_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    'Traveler'
  );

  insert into public.profiles (id, display_name)
  values (new.id, left(candidate_name, 100));

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();
