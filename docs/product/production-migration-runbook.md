# Production migration runbook (prava-production)

Status: written 2026-12-14. **Nothing has been applied to production.** Production is paused, so the first step is yours.

## Where things stand

- Production is `prava-production` (`equpshtbwqugbyakopri`, ap-south-1, free tier). On 2026-12-14 its status is `INACTIVE`: free projects pause after a week without use, and a paused project refuses every query ("Database is possibly not accessible").
- On 2026-12-04 it had the first 13 migrations, 0 users and 0 trips (docs: `phase-1-production-readiness.md` 9.3). The repository now has 38. **The 25 migrations from `20261204000000_travellers.sql` to `20261227000000_visited_places.sql` are expected to be pending**; this must be confirmed with a dry run once the project is awake.
- Dev (`beyond-plan`) has all 38, the access check passes there (416 checks, 0 failing), and the same check runs in CI on a fresh database on every change under `supabase/`. That fresh-database run is evidence that all 38 apply cleanly in order from an empty schema, which is what production will be, apart from the first 13 already being there.

## Risk

Low while production has no users. About half of the 25 migrations contain `insert`, `update` or `delete` statements (backfills, default rows, settings seeds). With empty tables they do nothing, which is why this is the cheapest moment to do it. After real users exist, the same migrations would need individual review.

Not undoable in one step: the migrations are not reversible. Because production holds no users, the fallback is to wipe and re-run (delete the project's data, or create a fresh project and re-apply from the start). That fallback stops being available once real accounts exist, so finish before launch.

## Steps

1. **Wake the project (you).** In the Supabase dashboard, open `prava-production` and choose Restore project. Free tier: it may take a few minutes. Decide at the same time whether to move off the free tier now (Pro): a free project pauses again after a week of inactivity, and must not be paused when real users arrive.
2. **Connection (you, once).** The CLI's direct database connection needs IPv6, and this network has none. Either pass the project's connection pooler URL (dashboard, Connect, Session pooler; it contains the database password) as `--remote=<url>`, or set the password in the environment variable `SUPABASE_DB_PASSWORD`. Do not paste the password into the chat; run the commands in your own terminal if you prefer and send me the output.
3. **Dry run (me).** `npx supabase db push --remote=<target> --dry-run`: must list exactly the 25 migrations above, in order, and nothing else. Anything different stops the rollout.
4. **Read-only baseline (me).** Row counts of users and trips (expect 0 and 0) and the list of applied migrations. If any real data has appeared, stop and review the data-changing migrations one by one first.
5. **Apply (me, after your explicit "apply it to production").** `npx supabase db push --remote=<target> --yes`.
6. **Verify (me).**
   - Migration list matches dev (38 and 38).
   - Run `supabase/tests/access-rules-check.sql` against production: it rolls back everything it does; expect 416 checks, 0 failing.
   - Types: production's schema compared with dev (columns, policies, functions, grants and the storage buckets `trip-documents`, `personal-documents`, `profile-photos`), as was done on 2026-12-04.
   - Config diff (`supabase config diff --remote=<ref>`): no differences.
7. **Record (me).** Update `phase-1-production-readiness.md` 9.3 and `supabase/README.md` with the date and results.

## Still open for production (not part of the migrations)

These come from `phase-1-production-readiness.md` 1.8 and 9.3 and are untouched by this runbook:

- Google sign-in provider and OAuth client not yet configured on production.
- Custom SMTP for sign-up and password emails (built-in sender is heavily rate-limited; provider decision deferred).
- Off the free tier.
- The same two variables set in each EAS environment, so store builds point at production.
- The admin portal's Owner sign-in and the staff accounts, which are created per project (they don't come with the migrations).
