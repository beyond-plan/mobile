# F7 — Supabase data integration

**Product scope, journey status, and release readiness are tracked in `docs/product/phase-1-scope-and-success-metrics.md` and `docs/product/phase-1-production-readiness.md` — those are the source of truth for what's decided, what's recommended-but-unapproved, and what's verified against Supabase versus only implemented in code. This file keeps only the technical specifics of what's in this directory and in `src/lib/supabase/`, `src/types/database.ts`, and `src/data/`.**

This directory and the matching code are the data-layer and auth prep for F7. As of 2026-12-02, verified directly against the live development project `beyond-plan` (`esblpeboaqfoqfulqkdy`): the Supabase CLI **is** linked (`supabase/.temp` exists; `supabase migration list --remote` and other commands operate against it directly), and the first **thirteen** migrations below have been applied (the four newest, travellers, profile photos, expense splitting and the Plan B length rule, are covered in their own bullets: dev only) — confirmed via `supabase migration list --remote` (all thirteen show matched `local`/`remote` entries; `prava-production` has all thirteen too, applied 2026-12-04) and direct read-only queries against the live schema/policies (see each migration's own bullet below for its specific evidence). See `docs/product/phase-1-production-readiness.md` §1–§2 for the fuller evidence trail — this file doesn't restate all of it.

## What's here

- `migrations/20261108120000_init_schema.sql` — the schema migration. **Applied** to `beyond-plan`. Every table's comment says which screen/field it backs and cites the evidence for its shape; anywhere a screen shows a value with no evidenced computation/ownership rule, the file says so explicitly (`OPEN DECISION`) instead of guessing. Read the file's own header before changing anything here.
- `migrations/20261121000000_profile_bootstrap_trigger.sql` — the provider-independent profile-bootstrap trigger (`private.handle_new_user`, `SECURITY DEFINER`, revoked execute from `public`/`anon`/`authenticated`). **Applied** to `beyond-plan`; the function and trigger's *existence* was confirmed with a direct read-only query, but the trigger has never actually fired on a real sign-up (no account has been created yet) — see the readiness doc §2.2 for that distinction.
- `migrations/20261128000000_trip_members_owner_insert_policy.sql` — the `trip_members` insert policy that unblocks trip creation (an owner may insert only themselves, only into a trip they own). **Applied** to `beyond-plan` on 2026-11-28; confirmed via a direct read-only `pg_policies` query showing the policy's `with_check` text matches this file exactly. No trigger was used, per the user's explicit instruction for this journey.
- `migrations/20261128000100_trips_optional_dates.sql` — drops the `NOT NULL` constraint on `trips.start_date`/`end_date` and relaxes `trips_date_range_valid` to only compare the two dates when both are present. **Applied** to `beyond-plan` on 2026-11-28; confirmed via a direct read-only `information_schema.columns` query (`is_nullable = YES` for both columns) and the constraint's regenerated definition.
- `migrations/20261128000200_fix_trip_members_recursive_policy.sql` — fixes a live `42P17` infinite-recursion bug in `trip_members`'s own SELECT policy (it subqueried itself) via a `SECURITY DEFINER` helper function in the existing `private` schema. **Applied** to `beyond-plan` on 2026-11-28; confirmed via a direct read-only query showing the live policy now calls the helper, and that the helper's owner (`postgres`) has `rolbypassrls = true`.
- `migrations/20261202000000_trips_dates_required_for_new_rows.sql` — re-enforces "both dates required" at the database level (the app layer already requires them again, 2026-11-29 — see `src/data/trips.ts`) via a `CHECK` constraint, not a trigger: every `trips` row must have both dates **except** the one existing Paris trip, exempted by its exact row id (`4249815e-b0b3-4e69-b912-a8b83ee08082`), never by destination name — a *future* trip also named "Paris" still needs dates. **Applied** to `beyond-plan` on 2026-12-02; confirmed via a direct read-only `pg_constraint` query matching this file's `CHECK` exactly, and that the Paris row itself is unmodified (same id, still no dates).
- `migrations/20261203000000_itinerary_editing.sql` — itinerary editing: adds the `flight` and `activity` activity kinds (user decision 2026-12-03), and insert/update/delete policies on `itinerary_days`/`itinerary_activities` for trip members (via `private.is_trip_member`, so no recursion), with a day's date required to fall within its trip's dates. **Applied** to `beyond-plan` on 2026-12-03; confirmed via read-only `pg_constraint`/`pg_policies` queries matching the file, 0 itinerary rows before and after, Paris unchanged. Applied to `prava-production` 2026-12-04.
- `migrations/20261203000100_expenses.sql` — the `expenses` table (amount in the trip's currency, description, date spent, who added it), with comments on the table and columns; members read/add, authors edit/delete; drops the stored `trips.budget_actual_minor` and `itinerary_days.day_spent_minor` (all 0) since spent is now summed from expenses (user decisions 2026-12-03). **Applied** to `beyond-plan` 2026-12-03; confirmed read-only: columns, both checks, RLS on, `anon` has no access, all four policies, table comment, the two old columns gone, Paris unchanged. Applied to `prava-production` 2026-12-04.
- `migrations/20261203000200_checklist_editing.sql` — lets trip members add, tick and remove checklist items (the table already had everything else), adds a non-blank label check and table/column comments, and revokes `anon` access. **Applied** to `beyond-plan` 2026-12-03; confirmed read-only: three new policies, existing read policy unchanged, check in place, `anon` revoked, 0 rows. Applied to `prava-production` 2026-12-04.
- `migrations/20261203000300_document_uploads.sql` — real document uploads: file details on `documents` (`storage_path`, `mime_type`, `size_bytes`, `uploaded_by`), the private `trip-documents` Storage bucket (10 MB; PDF and common photo types), and matching rules on the table and on `storage.objects` (members see/open/upload, uploader deletes), with table/column comments and `anon` revoked. **Applied** to `beyond-plan` 2026-12-03; confirmed read-only: columns and checks, three table policies, three Storage policies, private bucket with its limits, 0 rows. Applied to `prava-production` 2026-12-04.
- `migrations/20261203000400_trip_invites.sql` — invite links: the `trip_invites` table (one link per trip; token, expiry and creator always set by the database) with member rules, and `public.join_trip_with_invite(token)`, a function the app calls directly. **Applied** to `beyond-plan` 2026-12-03; confirmed read-only: columns and defaults, RLS on, three policies, `authenticated` may insert only `trip_id` and can't update, `anon` has no access, function is `SECURITY DEFINER` with an empty `search_path`, owned by `postgres`, executable only by `authenticated`. Applied to `prava-production` 2026-12-04.
- `migrations/20261203000500_account_deletion.sql` — lets trip owners delete any expense, document or stored file on their trip, and adds `public.delete_my_account()`, which hands each trip the caller owns to the member who joined earliest (or deletes it if nobody else joined) and then deletes the caller's sign-in account. **Applied** to `beyond-plan` 2026-12-03; confirmed read-only: three owner delete policies, function `SECURITY DEFINER` with an empty `search_path`, owned by `postgres`, executable only by `authenticated`; the one dev account and Paris unchanged. Applied to `prava-production` 2026-12-04.
- `migrations/20261203000600_access_hardening.sql` — from the access-rules check: a document record's file path must be inside its own trip's folder (`documents_storage_path_in_trip_folder`), and signed-out visitors (`anon`) lose the table rights they still had on `profiles`, `trips`, `trip_members`, `itinerary_days` and `itinerary_activities` (RLS already hid every row). **Applied** to `beyond-plan` 2026-12-04 (0 document rows at the time); access-rules check re-run 107/107. Applied to `prava-production` 2026-12-04.
- `migrations/20261204000000_travellers.sql` — travellers: `list_trip_travellers` (display names, only for people on the trip), `remove_trip_traveller` (owner only; also turns off the invite link) and `leave_trip` (the owner must name another traveller as new owner). No table or data changes; what a person added stays on the trip. **Applied** to dev 2026-12-04 (user-approved; access check 127/127, rolled back). **Not yet on production.**
- `migrations/20261205000000_profile_photos.sql` — profile editing: `profiles.avatar_path` (only inside the owner's folder), a 1–100 character name rule, the private `profile-photos` Storage bucket (JPEG, 1 MB; own and fellow travellers' photos readable, only your own writable) and `list_trip_travellers` re-created to also return the photo path. No rows changed. **Applied** to dev 2026-12-05 (user-approved; access check 141/141, rolled back). **Not yet on production**, and the app's Profile and Travellers pages need it.
- `migrations/20261206000000_expense_splitting.sql` — expense splitting: `expenses.paid_by` and `split_between` (both or neither; newly named people must be on the trip) and the `repayments` table (members read; only the two people involved record or delete one; no edits). No rows changed. **Applied** to dev 2026-12-05 (user-approved; access check 163/163, rolled back). **Not yet on production**, and the app's expense and Balances pages need it.
- `migrations/20261207000000_trip_plan_b_length.sql` — Plan B notes: `trips.plan_b_body` must be empty (null) or 1–500 characters. No rows changed. **Applied** to dev 2026-12-05 (user-approved; access check 168/168, rolled back). **Not yet on production.**
- `src/types/database.ts` — **generated**, not hand-authored (its own header states it was produced by `supabase gen types typescript --remote --schema public`). Regenerated twice: once against `20261108120000`, and again on 2026-11-28 after the two migrations above, so `trips.start_date`/`end_date` are now typed `string | null` throughout (Row/Insert/Update). Regenerate it the same way after any future migration that changes the `public` schema; the profile-bootstrap migration didn't need it, since it only adds a trigger/function in a separate `private` schema.
- `src/lib/supabase/client.ts`, `env.ts` — a lazy Supabase client singleton reading
  `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (see `.env.example`, already
  present in the repo from F4). Throws a clear error if those aren't set rather than silently no-op'ing.
- `src/lib/supabase/AuthProvider.tsx`, `authCallback.ts` — Supabase Auth (email/password + Google via PKCE), the native cold/warm deep-link handling for the email-confirmation and OAuth redirects, and the shared PKCE-code dedupe logic. See the readiness doc §1.5–§1.10 for exactly what's live-verified versus code-only here. In particular: whether the Google provider is actually configured is **Unconfirmed** — not checkable via the Supabase CLI's read-only commands in the installed version, and Claude has no browser/dashboard access in this environment to check Authentication → Providers → Google directly. Needs the user to check the dashboard themselves.
- `src/lib/dateFormat.ts`, `src/lib/statusDisplay.ts` — pure helpers the data layer uses to derive
  display strings (date ranges, durations, weekday labels, status pill tone) from stored values instead
  of storing redundant text.
- `src/data/home.ts`, `budget.ts`, `itinerary.ts`, `tripOverview.ts` — one file per screen, each split
  into:
  - an `assemble*Props` function: **pure**, maps already-fetched DB rows to that screen's existing
    prop type exactly (`HomeScreenProps`, `BudgetScreenProps`, etc.). Unit-tested in
    `src/__tests__/data-test.ts` with literal row objects — these tests need no live project.
  - a `fetch*Data` function: calls the Supabase client, then calls the matching `assemble*Props`. Each
    takes an explicit `userId`/`tripId` parameter rather than reading the session internally — true
    before auth existed and still true now that it does; this is a data-layer design choice, not a
    gap caused by auth being unfinished. **Still not runnable or tested here** — no route calls these
    yet (see below).

Sample UI fixtures in `src/__fixtures__/` are untouched and still what Home, Budget, and Itinerary use for trip/budget/itinerary data. Two exceptions, both added 2026-11-28: the Trips tab (`src/app/(tabs)/trips/index.tsx`) is wired to live data, not fixtures — see "Built" below — and `trips/[tripId]/index.tsx` now falls back to a live fetch for any trip id that isn't one of the four sample fixtures (e.g. a trip just created). Auth routes (`src/app/(auth)/`) are the other part of the app wired to live Supabase — see the readiness doc for what "wired" does and doesn't mean here (code-complete vs. live-exercised vs. production).

## Built — trip creation with owner membership (code; not yet live-verified with a real account)

The user approved this as Phase 1 scope on 2026-11-28 (see `docs/product/phase-1-scope-and-success-metrics.md` §3a). The `trip_members` insert-policy gap below is now **resolved** — both migrations above are applied — and the journey is implemented in code:

- `src/data/trips.ts` — `createTrip()` (two sequential inserts: `trips`, then `trip_members`, with compensating cleanup if the second fails), `validateCreateTripInput()` (destination from the curated list, dates genuinely optional, budget optional, end date not before start date when both are given), `fetchUserTrips()`/`assembleTripsListItems()` for the Trips tab's list.
- `src/features/trips/CreateTripScreen.tsx`, `TripsScreen.tsx`, and the routes `src/app/(tabs)/trips/index.tsx`/`new.tsx`/`[tripId]/index.tsx` — the searchable-destination create form, the Trips tab's loading/error/empty/list states, and real-data Trip Overview for a freshly created trip.
- Not yet done: exercising this against the live project with a real, disposable test account (no account has been created in this work) — see the readiness doc §1.4a for the exact status tier.

## How budgets and spending work

- **Budget:** `trips.budget_allocated_minor`, the trip's total budget. Set on Create Trip; the owner can change it on the trip budget screen.
- **Spent:** never stored. A trip's spent amount is the sum of its `expenses.amount_minor`; a day's is the sum of expenses with that `spent_on` date (`src/data/expenses.ts`).
- **Currency:** every amount is in the trip's `currency`, in minor units (paise for INR).
- **Who can do what:** trip members can see and add expenses; only whoever added an expense can edit or delete it; only the trip owner can change the budget.
- Still stored but nothing sets them yet: `trips.budget_committed_minor` (Budget screen's "Committed") and `itinerary_days.day_budget_minor` (Itinerary's day budget card).

## How documents work

- The file lives in the private Storage bucket `trip-documents` at `<trip_id>/<time>-<random>-<file name>`; the trip id comes first because the Storage rules check membership of that folder.
- Each file has one row in `documents` (title, type, size, who uploaded it, where it's stored).
- Files are never public: the app opens them through a link that works for one minute (`src/data/documents.ts`).
- Trip members can see, open and upload; only the uploader can delete (both the row and the file).

## How invites work

- A trip has at most one invite link: a row in `trip_invites` with a random token and a 7-day expiry. The database always sets those; the app only says which trip.
- Any trip member can create or reset it (reset = delete + create, so the old link stops working at once).
- The link is `jenny://invite/<token>` (on the web dev server, `/invite/<token>`). Opening it, or pasting it under Trips → Join a trip, calls `join_trip_with_invite(token)`, which adds the signed-in person to `trip_members`.
- A new member has the same access as any member; only the owner changes the trip's total budget. Removing members and leaving a trip aren't built yet.

## How account deletion works

- Profile → Delete account (type DELETE). The app first deletes the stored files of trips that will be deleted (Supabase doesn't allow deleting stored files from SQL), then calls `delete_my_account()`.
- `delete_my_account()` gives each trip the person owns to the member who joined earliest, or deletes it if nobody else joined, then deletes their sign-in account.
- What follows from existing rules: their profile and memberships are deleted; expenses, documents and invite links they added stay, with no name attached, and the trip's owner can remove them.
- The function only ever acts on the signed-in caller's own account.

## Production

- 2026-12-04: migrations 7–13 applied to `prava-production` (`db push --remote=equpshtbwqugbyakopri`, user-approved; it had 0 users and 0 trips). Read-only comparison with dev afterwards: identical columns, constraints, policies, functions (including bodies and grants), table privileges and the `trip-documents` bucket; access-rules check 107/107, nothing left behind.
- Auth settings and the dashboard were not touched.
- `20261204000000_travellers.sql` is on dev only. Apply it to production before releasing a build that has the Travellers page.

## How to check the access rules

- `tests/access-rules-check.sql` signs in three made-up users (a trip owner, a member who joined, an outsider) and a signed-out visitor, the same way the API does, and tries 107 reads and writes, each expected to be allowed or refused.
- It runs in one transaction that always ends in an error, so nothing it creates is kept; the report is the error text. Every line should start with PASS.
- Run: `npx supabase db query --remote --yes -f supabase/tests/access-rules-check.sql` (dev; the CLI asks for `--yes` because the script writes before rolling back). For production add `--remote=equpshtbwqugbyakopri`.
- The API cuts long messages short, so any line that didn't pass is listed first.
- Add checks to it whenever a table, policy or function changes.

## Proposed, not approved

Everything below is still genuinely undecided — search the migration and `src/data/*.ts` for `OPEN DECISION` to find each one inline:

1. **Trip status — partly resolved (user decision 2026-12-03).** Dates now decide Active and
   Completed at read time (`src/lib/tripStatus.ts`); Planning vs Upcoming still can't come from dates
   (the Home reference shows both with complete dates), and nothing in the app sets Upcoming yet.
2. **Only two of four status→tone mappings are evidenced** (`upcoming`→emphasis, `planning`→muted).
   `active`/`completed` default to `muted` in `src/lib/statusDisplay.ts` pending confirmation.
3. **Cross-trip budget totals (Home, Budget) assume one shared currency.** Trips in a different
   currency are excluded from the total rather than summed incorrectly across currencies.
4. **"Next trip" selection rule — resolved (user decision 2026-12-03):** the earliest-starting trip
   that hasn't ended, whatever its status (`src/data/home.ts`).
5. **Budget's filter keys have no `planning` option**, but `trips.status` does. A `planning` trip is
   only counted in the "All Trips" total; this mismatch is unresolved.
6. **Weather is explicitly out of scope for this schema** — it's a live external source, not product
   data. `fetchTripOverviewData` takes it as a parameter rather than fetching it.
7. **Budget's global "Budget Insight" banner** has no evidenced computation rule; `insight` is passed
   through as `null` until one is decided (authored copy vs. a real rule).

## What's still blocked

- Running any `fetch*Data`/`fetchUserTrips` function against a real account, and therefore confirming
  the PostgREST embedded-resource filter syntax used in a few of them (e.g.
  `.eq('trip_members.user_id', userId)`) actually behaves as documented end-to-end — not yet done,
  since no account has been created in this work (`fetchUserTrips` and the Trips tab's create flow are
  Code-tier per the readiness doc, not Verified (dev)).
- Wiring Home/Trip Overview/Itinerary/Budget's remaining routes to this data layer instead of the
  sample fixtures — left alone deliberately so the app that currently works keeps working until
  there's something real to verify it against. (The Trips tab itself is the one exception: it's wired
  to live data as of 2026-11-28.)
- Drafting and applying the expense-ledger migration above, and deciding the still-open
  "Proposed, not approved" items.
