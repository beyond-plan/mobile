# Phase 1 — production readiness checklist

**Status:** draft, compiled from repository state and chat-recorded decisions.
**Last updated:** 2026-11-28 (revised — user decisions recorded on Google sign-in, core journeys, sign-out, traveller/document/checklist actions, the success metric, and production Supabase)
**Companion doc:** [phase-1-scope-and-success-metrics.md](./phase-1-scope-and-success-metrics.md) — read it first for what's actually in scope, including §3a/§3b's now-**approved** core journeys and basic-function controls. This checklist only tracks readiness for what that document lists; it does not expand scope.

## How to read the status column

Three tiers are kept strictly separate throughout this document, per explicit instruction — do not collapse them:

- **Code** — implemented and passing automated tests (`tsc`, lint, Jest) in this working tree. Nothing about this tier says it works against a real backend or a real user.
- **Verified (dev)** — actually exercised against the live Supabase **development** project `beyond-plan` (`esblpeboaqfoqfulqkdy`) in this session, with the specific evidence cited inline. This is still not production, and in several rows below it is a *partial* check (e.g. "the database object exists" is not the same as "a real sign-up exercised it").
- **Verified (production)** — exercised against a production environment. **No row in this document is at this tier.** No production Supabase project, production build, or production deployment has been discussed, named, or created anywhere in this work. Do not infer one exists.

"100% automated-testing-ready" in this document means: every agreed critical user journey and acceptance criterion from the companion scope document has an automated test exercising it — not 100% line coverage. Current test counts are reported as a fact, not as that bar being met (journeys are fixture/sample-data-backed, not live-data-backed — see the scope doc §5).

Priority: **P0** = blocks any release. **P1** = required before a production release. **P2** = should have before a wide release. **P3** = follow-up, not release-blocking.

## 1. Functionality

| # | Item | Priority | Status | Evidence | Completion criteria |
|---|---|---|---|---|---|
| 1.1 | Four-tab shell renders (Home/Trips/Budget/Profile) | P0 | Code | `src/app/(tabs)/_layout.tsx`; Jest suite passes (136/136, see §3) | Already met for current scope |
| 1.2 | Home, Trip Overview, Itinerary, Budget screens render from sample data | P0 | Code | `src/features/*`, `src/__fixtures__/*`; component tests in `src/__tests__/screens-test.tsx` | Already met for current (fixture-backed) scope |
| 1.3 | Home, Trip Overview, Itinerary, Budget screens render from **real** trip data | P1 | Code (2026-12-03) | Home and Budget routes now load only live data (no fixtures); Itinerary and Trip Overview load live data for every real trip, and keep the sample fixtures only for the sample trip ids (visual review against the approved references). Home, Budget and Itinerary refetch on every focus (`src/lib/useFocusLoad.ts`), with plain loading and error-with-retry screens (`src/features/common/RouteStatusScreens.tsx`). Home's Plan a Trip, Next Trip arrow, trip rows and View All are wired. Itinerary shows "No activities planned yet." when a trip has no days. **Status rule (user decision 2026-12-03, `src/lib/tripStatus.ts`):** dates decide Active (today within the dates) and Completed (end date passed); otherwise the stored status shows. **Next trip** = the earliest-starting trip that hasn't ended, whatever its status; Home's "upcoming trips" count uses the same set; trips list earliest first. Tests: `data-test.ts`, `screens-test.tsx`, `useFocusLoad-test.tsx` | Open Home, Budget and a real trip's Itinerary on dev and confirm real data. A read-only "query as this user" check couldn't run (the CLI's read-only role can't assume `authenticated`), but Home and Budget use the same membership filter as the already-working Trips tab |
| 1.4a | Trip creation with owner membership | P1 — **Approved** (user decision 2026-11-28, scope doc §3a) | Code | `src/data/trips.ts` (`createTrip`, `validateCreateTripInput`), `src/features/trips/CreateTripScreen.tsx`/`TripsScreen.tsx`, routes `trips/index.tsx`/`new.tsx`/`[tripId]/index.tsx`. The `trip_members` insert-policy gap below (§2.7) is resolved — `20261128000000_trip_members_owner_insert_policy.sql` is **applied** to `beyond-plan` (confirmed via a direct `pg_policies` read-only query matching this file's `with_check` exactly) | **Exercised live on dev:** the user's own account created the Paris trip on 2026-11-28 21:06 UTC with its owner `trip_members` row (1 trip, 1 membership). That trip predates required dates, so a dated trip created through the current form is still worth one live run |
| 1.4b | Itinerary editing | P1 — **Approved** (user decision 2026-11-28, scope doc §3a) | Code (UI, 2026-12-03); **database Verified (dev)** | **Database:** `20261203000000_itinerary_editing.sql` applied to `beyond-plan` 2026-12-03: `flight`/`activity` kinds; member insert/update/delete policies on days and activities; a day's date must be within its trip's dates (so a dateless trip, i.e. Paris, can't have itinerary days). Verified read-only against the live constraint and policies. **UI:** activity form (`ActivityFormScreen`/`ActivityFormContainer`, routes `trips/[tripId]/activity/new` and `/[activityId]`) in the Create Trip style: type, title, optional details, date (within the trip), 24-hour time; edit; delete with an inline second tap. Opened from Trip Overview's Add Flight / Add Stay / Add Activity (type preselected; afterwards shows the Itinerary) and the Itinerary's "Add activity" (defaults to the selected day) or by tapping an activity. Days are created on first use and removed when their last activity goes (never a day with a budget). Updates/deletes treat "no row returned" as failure, since row-level security skips disallowed rows without an error. The Itinerary card on Trip Overview now opens the Itinerary; Trip Overview refetches on focus. Activities within a day sort by time. Tests: `itinerary-editing-test.ts` (19), `screens-test.tsx`, `data-test.ts` | Live run on dev: add, edit (including moving to another date), delete; then apply the migration to production |
| 1.4c | Budget/expense tracking, so budget totals update | P1 — **Approved** (user decision 2026-11-28, scope doc §3a) | Not started | Budget figures are plain columns on `trips`, not a ledger. **The user explicitly requires a planned migration and access rules before this is built** — see §2.7a below for the drafted (not applied) plan | Review and apply the planned `expenses` migration + RLS (§2.7a), then build + verify. Expect this to be the longest-lead item of the three |
| 1.4d | Invite a traveller | P1 — **Approved, basic functionality** (user decision 2026-11-28, scope doc §3b) | Not started — **marked "Coming soon"** (2026-12-03) | The "Invite Traveller" tile now renders dimmed (`provisional.unavailableOpacity`, the same 0.6 dim the Button uses for disabled), with a "Coming soon" caption, `accessibilityState={{ disabled: true }}` and the label "Invite Traveller, coming soon" (user's choice of treatment, 2026-12-03). Tested in `screens-test.tsx` | Build basic functionality (add a `trip_members` row — needs a new insert policy for inviting someone other than yourself), then remove the `unavailable` flag |
| 1.4e | Upload a document | P1 — **Approved, basic functionality** (user decision 2026-11-28, scope doc §3b) | Not started — **marked "Coming soon"** (2026-12-03) | The Documents card keeps its item count but is dimmed, shows "Coming soon", and drops its chevron (which implied it opens something). `public.documents` RLS is read-only | Build basic functionality (write policy + Storage bucket decision), then remove the flag |
| 1.4f | Complete a checklist item | P1 — **Approved, basic functionality** (user decision 2026-11-28, scope doc §3b) | Not started — **marked "Coming soon"** (2026-12-03) | The checklist half of the checklist/weather card is dimmed with "Coming soon"; progress is still shown and weather is unaffected. `public.checklist_items` RLS is read-only | Build basic functionality (update policy for members), then remove the dimming |
| 1.5 | Sign-up (email/password) | P0 | **Verified (dev)** | `AuthProvider.signUpWithPassword`, `SignInScreen` confirmation-pending state, `auth-screens-test.tsx`. **Correction (checked 2026-12-02 via read-only `auth.users`/`auth.identities` queries):** the user signed up for real on 2026-11-28 — the dev project's one account was created 11:56:11 UTC with an `email` identity, and its confirmation email was sent one second later | Already met on dev (platform not recorded; the native build path has not been exercised on a device in this work) |
| 1.6 | Email confirmation round trip | P0 | **Verified (dev)** | Same account: `email_confirmed_at` 11:57:02 UTC, 50s after the confirmation email was sent, i.e. the link was clicked and accepted. Redirect config: `site_url=http://localhost:8090`, `additional_redirect_urls` includes `http://localhost:8090/auth/callback` and `prava://auth/callback`; `/auth/callback` returns HTTP 200 on web | Already met on dev. The native `prava://` deep-link confirmation path has not been exercised on a device |
| 1.7 | Sign-in (email/password) | P0 | Code — **live test pending (user)** | `AuthProvider.signInWithPassword`. The account has 3 sessions on record, but the data can't distinguish a password sign-in from the post-confirmation and Google sessions | User signs in with email + password in a private window at `http://localhost:8090` (not `127.0.0.1`, where an unrelated local app also listens on 8090) |
| 1.8 | Sign-in (Google) — **Phase 1 requirement, reconfirmed by user 2026-11-28** | P0 | **Verified (dev)** | A `google` identity was linked to the dev account on 2026-11-28 15:42:51 UTC, followed by a sign-in at 15:43:01, so a real Google OAuth round trip completed (the platform isn't recorded in the data). PKCE dedupe logic unit-tested (`authCallback-test.ts`). **Resolved 2026-12-02:** Supabase CLI v3.5.0's read-only `config diff` now surfaces `auth.external.google.*` (v3.1.0 didn't) and reports, for dev (`beyond-plan`), `enabled = true` with a client ID set (presence checked only; the value and secret were not printed). **Not configured on production** (`prava-production`) yet | Live Google sign-in round trip on dev (never run); then configure a Google OAuth client for production with authorized redirect URI `https://equpshtbwqugbyakopri.supabase.co/auth/v1/callback` (the app's `prava://auth/callback` belongs in Supabase's redirect allow-list, already set — see 9.3), and enable the provider on `prava-production` |
| 1.9 | Forgot password | P0 | Code — **live test pending (user); possible bug** | `AuthProvider.requestPasswordReset` / `confirmPasswordReset`, `ForgotPasswordScreen`/`ResetPasswordScreen`. Never exercised: `recovery_sent_at` is null on the only account. **Risk:** the app verifies a typed code (`verifyOtp({ type: 'recovery' })`), but no custom recovery email template is declared in `supabase/config.toml`, and Supabase's default reset email may contain only a link. A dashboard-side template change can't be seen via the CLI | User requests a reset and reports whether the email has a 6-digit code or only a link. If link-only: add a recovery template with `{{ .Token }}` (dev and production) or switch the flow to the link |
| 1.10 | Sign out | P1 — **Approved as a Phase 1 requirement** (user decision 2026-11-28) | Code (2026-12-03) | A "Sign out" button (existing dark `Button`) on the Profile tab, which is otherwise still a placeholder (placement chosen by the user 2026-12-03; no other Profile content invented). `src/features/profile/ProfileScreen.tsx` + route `src/app/(tabs)/profile.tsx` calling `AuthProvider.signOut()`; once the session is null, `(tabs)/_layout.tsx`'s existing redirect sends the user to `/sign-in`. A failure shows an inline error and re-enables the button. Tested in `auth-screens-test.tsx` (press, ignores repeat presses while signing out, error) | Live check: sign out on dev and confirm you land on sign-in and stay signed out after a reload. Not visually verified by Claude (no browser tool in this environment) |
| 1.11 | Destination photos (Home) | P2 | Code, visually unverified by Claude | Switzerland/Dubai photos wired into Next Trip card + trip row thumbnails; fallback tested (`screens-test.tsx`); dev server confirmed serving the route without error | No screenshot/visual tool was available in this session to confirm the rendered result — you confirmed the Switzerland photo visually yourself; Dubai's placement has not been visually confirmed by anyone yet since it isn't the sample next trip |

## 2. Supabase / auth / data security

| # | Item | Priority | Status | Evidence | Completion criteria |
|---|---|---|---|---|---|
| 2.1 | RLS enabled on every table | P0 | Verified (dev) | `supabase/migrations/20261108120000_init_schema.sql`: `enable row level security` on `profiles`, `trips`, `trip_members`, `itinerary_days`, `itinerary_activities`, `documents`, `checklist_items`; confirmed applied (migration `20261108120000` shows matched local/remote in `supabase migration list --remote`) | Already met |
| 2.2 | Profile bootstrap is provider-independent, privilege-minimized | P0 | **Verified (dev)** | `private.handle_new_user()` is `SECURITY DEFINER`; trigger `on_auth_user_created` enabled; execute revoked from `public`/`anon`/`authenticated`. **Firing observed (checked 2026-12-02):** the real 2026-11-28 sign-up produced its `profiles` row (display name set) within a millisecond of the `auth.users` row, and 0 users lack a profile. Linking a Google identity to the same account later didn't create a duplicate | Already met on dev; same function/trigger verified present on production (9.3) |
| 2.3 | `private` schema is not exposed via the API | P0 | Verified (dev) | `supabase config diff --remote` showed zero diff on `api.schemas` (`["public", "graphql_public"]`) | Already met; re-check if `api.schemas` is ever changed |
| 2.4 | Google OAuth requests only `openid`/`email`/`profile` | P0 | Code | No scope-widening call anywhere; Supabase's Google-provider default scopes are used as-is in `AuthProvider.signInWithGoogle` | Confirm the Supabase dashboard's Google provider config doesn't add scopes beyond the default — **Unconfirmed, same gap as 1.8**: Claude has no dashboard/browser access in this environment to check it directly |
| 2.5 | Google/Supabase secrets never in app code or a public env var | P0 | Verified by inspection | No OAuth client secret appears in `.env.example`, `app.config.ts`, or any committed/untracked file reviewed in this work | Already met; keep true going forward |
| 2.6 | Email confirmation required before sign-in | P0 (product-chosen) | Verified (dev) | `auth.email.enable_confirmations = true` confirmed live via `supabase config diff --remote`, and matches local `config.toml` after the deliberate update in this session | Already met |
| 2.7 | `trip_members` insert policy | P1 — prerequisite for trip creation (§1.4a) | **Verified (dev)** | `20261128000000_trip_members_owner_insert_policy.sql` applied to `beyond-plan` on 2026-11-28; confirmed via a direct read-only `pg_policies` query — the live `with_check` text (`user_id = auth.uid() and exists (select 1 from trips t where t.id = trip_members.trip_id and t.owner_id = auth.uid())`) matches the migration file exactly | Already met |
| 2.7b | Trips nullable-dates schema support | P1 (supports reading existing dateless trips) | **Verified (dev)** | `20261128000100_trips_optional_dates.sql` applied to `beyond-plan` on 2026-11-28; confirmed via direct read-only queries: `trips.start_date`/`end_date` show `is_nullable = YES` in `information_schema.columns`, and `trips_date_range_valid`'s regenerated definition is `(start_date IS NULL) OR (end_date IS NULL) OR (end_date >= start_date)`. `src/types/database.ts` regenerated the same day. **Product decision reversed 2026-11-29: `validateCreateTripInput` requires both dates again for new trips** (see `src/data/trips.ts`) — this schema change is kept regardless, because the dev project's existing Paris trip relies on it having no dates, and every date *reader* (Home, Trips list, Trip Overview) still must display that safely | Already met for its real purpose now: supporting the one existing dateless trip, not new ones |
| 2.7c | `trip_members` recursive-policy fix | P0 — live bug, blocked all trip loading/creation | **Verified (dev)** | `20261128000200_fix_trip_members_recursive_policy.sql` fixed a live `42P17` "infinite recursion detected in policy for relation trip_members" error (`trip_members`'s own SELECT policy subqueried itself). Replaced with a `SECURITY DEFINER` helper (`private.is_trip_member`), not a trigger. Applied to `beyond-plan` on 2026-11-28; confirmed via a direct read-only query that the live policy now calls the helper, and that the helper's owner (`postgres`) has `rolbypassrls = true`. Confirmed fixed live by the user creating the real Paris trip afterward | Already met |
| 2.7d | Dates required again for new trips — DB-level enforcement | P1 (defense-in-depth behind the app-layer check, §1.4a) | **Verified (dev)** | `20261202000000_trips_dates_required_for_new_rows.sql` applied to `beyond-plan` on 2026-12-02: a `CHECK` constraint (not a trigger) requires `start_date`/`end_date` on every trip except the one existing Paris row, exempted by its exact id — never by destination name, so a future "Paris" trip still needs dates. Confirmed via a direct read-only `pg_constraint` query matching this file's `CHECK` exactly, and that Paris itself is unmodified (same id, still no dates) | Already met |
| 2.7a | Expense ledger — planned migration and access rules | P1 — **required before 1.4c is built** (user's explicit instruction) | **Planned only — not drafted as a file, not applied** | Nothing exists yet beyond this plan. Draft shape for review: a new `expenses` table (`id`, `trip_id` FK, `amount_minor`, `currency`, `description`, `created_by` FK to `auth.users`, `created_at`), with RLS mirroring the existing `trip_members`-gated read pattern used elsewhere in the schema (select/insert restricted to members of `expenses.trip_id`), and `trips.budget_actual_minor` either kept as a column updated by a trigger on `expenses` insert, or changed to a derived (summed) read — that choice itself needs a decision, not assumed here | Review this plan (or a refined version of it), then draft the actual migration file, apply it to the **development** project only, and verify before any UI work on 1.4c begins |
| 2.8 | Dependency vulnerability scan | P1 | Checked once, not automated | `npm audit --omit=dev` run on 2026-11-28: **21 moderate-severity findings, all in dev-only tooling** (Jest's `glob`/`babel-plugin-istanbul` dependency chain via `@jest/transform`); none reported in the runtime dependency tree shipped in the app bundle | Automate this (CI step, see §3) and re-run before each release; no high/critical findings as of this check |
| 2.9 | Secrets handling / `.env.local` | P1 | Verified by practice, not tooling | `.env.local` was never printed or committed in this work (standing constraint honored throughout); no secret-scanning tool is configured | Add a secret-scanning step (e.g. gitleaks) before a wider team works in this repo |

## 3. Automated tests and CI

| # | Item | Priority | Status | Evidence | Completion criteria |
|---|---|---|---|---|---|
| 3.1 | Type check | P0 | Code, passing | `npx tsc --noEmit` — exit 0 as of 2026-11-28 | Keep passing; add to CI (see 3.4) |
| 3.2 | Lint | P0 | Code, passing | `npx expo lint` — exit 0, no warnings, as of 2026-11-28 | Keep passing; add to CI |
| 3.3 | Unit/component tests | P0 | Code, passing | `npx jest` — **15 suites, 204 tests, all passing**, as of 2026-12-02 (includes focused coverage for trip creation and its now-required dates, the Trips tab's four states and focus-refetch, Trip Overview's consolidated single-request fetch, dateless-trip display across every reader for the one existing Paris trip, and destination-photo mapping coverage for all 20 curated destinations plus the non-curated fallback) | See 3.5 for what this does/doesn't cover |
| 3.4 | CI pipeline | P1 | **Not started** | No `.github/workflows/` directory exists; no other CI config found | Add a CI workflow running typecheck + lint + test (and, once meaningful, `npm audit`) on every PR |
| 3.5 | Coverage of agreed critical journeys | P1 | **Partial, and scope-gated** | Tests cover component rendering/props logic and the auth-callback parsing/dedupe logic in isolation. They do **not** exercise a live Supabase round trip for any journey (sign-up, confirmation, sign-in, Google OAuth) — those are untestable without a live account, which has been deliberately withheld pending your decision | "100% automation-testing-ready" (per the definition at the top of this doc) requires: (a) the scope doc's journey list is finalized/approved, (b) each journey in it has at least one automated test exercising its acceptance criteria. Currently blocked on (a) |
| 3.6 | Android/iOS test runs | P2 | **Not started** | No AVD/simulator/device available in this environment; Android "compiles" per `docs/design/mobile/STATUS.md` but was never rendered or visually verified on-device (that status doc is from 2026-11-08 and predates all auth work — treat it as historical, not current) | Needs a real device or emulator session, outside this environment |

## 4. Error handling and logging

| # | Item | Priority | Status | Evidence | Completion criteria |
|---|---|---|---|---|---|
| 4.1 | Inline error messages (auth screens) | P0 | Code | `errorMessage`/`resendSuccessMessage` props and rendering in `SignInScreen`, `ForgotPasswordScreen`, `ResetPasswordScreen`; tested | Already met for the auth screens built so far |
| 4.2 | Centralized crash/error reporting | P1 | **Not started** | Confirmed by inspection: no Sentry/Bugsnag/Crashlytics/LogRocket/Datadog or similar SDK in `package.json` | Decide on and integrate a crash-reporting SDK before any wider release |
| 4.3 | Native deep-link failure handling | P1 | Code | `AuthProvider`'s Linking listener catches and `console.warn`s a failed callback handling rather than crashing (`authCallback.ts`, tested for success/failure/duplicate-link cases) | `console.warn` is dev-only visibility; route this through 4.2 once a crash/error reporting SDK exists |
| 4.4 | Server-side logging / observability | P2 | **Not assessed** | No server-side code exists in this repo (Supabase is the only backend, and its built-in logs are the only evidence used so far, e.g. via `supabase config diff`/`db query`) | Decide whether Supabase's own dashboard logs are sufficient, or whether additional observability is needed |

## 5. Accessibility

| # | Item | Priority | Status | Evidence | Completion criteria |
|---|---|---|---|---|---|
| 5.1 | Accessible names/roles on interactive elements | P1 | Code, partial | `accessibilityLabel`/`accessibilityRole` used across the codebase (78 occurrences across 10 files, by grep count on 2026-11-28); `docs/design/mobile/accessibility-responsive.md` lists this as "confirmed" guidance, followed in new code | Not independently audited; see 5.3 |
| 5.2 | Minimum touch targets (48dp) | P1 | Code | Token-driven (`spacing.minimumTouchTargetDp = 48`), used by `Button`/interactive components | Not independently measured on a device |
| 5.3 | Formal accessibility audit (contrast, focus order, screen-reader flow, reduced motion) | P1 | **Not started** | `docs/design/mobile/accessibility-responsive.md` explicitly states these "remain to be confirmed" | Needs a real audit pass (manual or tooled) before release — this is pre-existing, acknowledged scope, not new |

## 6. SAST / DAST

| # | Item | Priority | Status | Evidence | Completion criteria |
|---|---|---|---|---|---|
| 6.1 | Static application security testing (SAST) | P1 | **Not started** | No SAST tool (e.g. CodeQL, Semgrep) configured; no `.github` directory at all | Add a SAST scan, at minimum in CI once CI exists (3.4) |
| 6.2 | Dependency/SCA scanning | P1 | Checked once manually | `npm audit` run once in this session (see 2.8); not automated or scheduled | Automate (Dependabot, `npm audit` in CI, or equivalent) |
| 6.3 | Dynamic application security testing (DAST) | P2 | **Not started** | Nothing resembling a DAST scan has been run against the web build or the Supabase API surface | Needs a dedicated pass once there's a stable staging/production target to point it at |

## 7. Penetration testing

| # | Item | Priority | Status | Evidence | Completion criteria |
|---|---|---|---|---|---|
| 7.1 | Independent penetration test | P1 (before production) | **Not started** | No pen test has been performed or commissioned | Commission one before any production release handling real user data |
| 7.2 | RLS/authorization abuse testing | P1 | **Not started** | RLS policies exist and were read, not adversarially tested (e.g. attempting cross-account reads as a real second user) | Needs a dedicated test pass, ideally as part of 7.1 |

## 8. Privacy and compliance review

| # | Item | Priority | Status | Evidence | Completion criteria |
|---|---|---|---|---|---|
| 8.1 | Privacy policy | P0 (before production) | **Not started** | Confirmed by search: no privacy policy or terms-of-service document exists anywhere in the repository | Draft and publish before collecting real user data in production |
| 8.2 | Data retention / deletion policy | P1 | **Not started** | No policy or implementation found (e.g. no account-deletion flow exists) | Needs a product decision, then implementation |
| 8.3 | Third-party data sharing disclosure (Google OAuth) | P1 | **Not started** | Sign-in flow requests only `openid`/`email`/`profile` from Google (confirmed in code), but no user-facing disclosure of this exists | Add to the eventual privacy policy (8.1) |
| 8.4 | Regulatory scope (GDPR/CCPA/etc.) | P1 | **TBD — product decision** | Not discussed anywhere in this work; depends on target markets/users, which is a product decision, not an engineering one | Product decision first |

## 9. Release readiness

| # | Item | Priority | Status | Evidence | Completion criteria |
|---|---|---|---|---|---|
| 9.1 | Native build pipeline | P1 | **Not started** (by explicit choice) | No `eas.json`; EAS builds explicitly excluded from this work so far (local Expo dev-client builds only) | Decide a build/release pipeline (EAS or otherwise) before a store submission |
| 9.2 | App store listing assets/compliance | P2 | **Not started** | No store metadata, screenshots, or listing copy found in the repo | Needs its own workstream, likely after functional scope is settled |
| 9.3 | Production Supabase project | **P0 — release gate** | **Created; database layer Verified (production); auth config not yet production-ready** | Created 2026-12-02: `prava-production` (`equpshtbwqugbyakopri`, ap-south-1, **free tier** by user choice — free projects pause after a week of inactivity and must be upgraded before real users depend on it). All 6 migrations applied via `db push --remote=<ref>` (the working tree stays linked to dev). Read-only checks on production confirmed: RLS on all 7 public tables; `private.handle_new_user` and `private.is_trip_member` are `SECURITY DEFINER`, owned by `postgres` (`rolbypassrls = true`), `anon` execute revoked; `on_auth_user_created` trigger enabled; all 10 policies identical to dev; all 3 `trips` check constraints present (the dev-only Paris id exemption is inert here — no such row); 0 users, 0 trips; `api.schemas` and `enable_confirmations` match local config (no diff). **Auth redirect URLs set (2026-12-02):** Phase 1 is mobile-apps-only (user decision), so production `site_url` and `additional_redirect_urls` are both `prava://auth/callback` — the value `Linking.createURL('auth/callback')` produces in a standalone build with `scheme: 'prava'`. Declared in `supabase/config.toml`'s `[remotes.production]` override block (which also pins production's existing pooler/storage.vector values so a push can't carry dev values over), pushed with `config push --remote=<ref>`, then confirmed by `config diff --remote=<ref>`: no differences. **Still open:** auth emails use Supabase's built-in, heavily rate-limited sender — custom SMTP needed for real users (provider: **deferred by user decision**); Google provider not configured on this project; free-tier upgrade | Configure custom SMTP and the Google provider on this project, upgrade off the free tier, then re-run the config diff |
| 9.4 | Environment separation (dev vs. prod config/secrets) | P0 (before production) | **Not started** | Only one `.env.local`/one linked Supabase project exists in this working tree | Define and implement environment separation before any production release |
| 9.5 | Rollback plan | P2 | **Not started** | Not discussed | Define once a release pipeline (9.1) exists |

## 10. Performance (dev-mode measurements, 2026-11-29)

Investigated a report that opening Trips and Trip Overview feels slow. No performance target has ever
been approved, so nothing below is measured against a number — it's reported as fact only, per the
standing instruction not to invent targets.

| What | Method | Result |
|---|---|---|
| Supabase query execution time (the 5 queries Trip Overview used to issue, individually) | `EXPLAIN ANALYZE` via `supabase db query --read-only --remote` against the live Paris trip | 0.16–0.77ms each — effectively instant |
| Network round-trip per Supabase REST request (this machine → the project's region) | curl timing (`time_total`) against `/rest/v1/trips` | ~100–150ms on a warm/reused connection; ~640ms on a cold first connection (TLS handshake dominates) |
| Those 5 requests fired in parallel (Trip Overview's old pattern) | 5 concurrent curl requests, waited together | ~340ms wall-clock total — genuinely parallel, not serialized |
| Dev-server page load, the very first request of the session (`/`) | curl timing against a freshly started `expo start --web` | **~14.8 seconds** |
| Dev-server page load, every subsequent navigation (`/trips`, `/trips/new`, `/trips/<id>`) | curl timing, repeated requests to each | **~1.7–3.5 seconds every time** — not just the first visit to each route |

**Root cause — identified from Metro's own bundler log, not assumed:** every navigation (Home, Trips,
Create Trip, Trip Overview — regardless of how much Supabase data it fetches) pays an identical
~1.7–2.8s `Web Bundled … node_modules/expo-router/entry.js (1 module)` step, plus a further
~250–350ms `render.js (1 module)` step, logged by Metro on every single request. The route's own code
(e.g. `src/app/(tabs)/trips/[tripId]/index.tsx`) bundles in 5–96ms every time — it is not the slow
part. This matches `app.config.ts`'s `web.output: 'static'` setting: in `expo start --web` dev mode,
Expo Router performs a fresh server-side render pass to generate each route's static HTML shell on
every request. A real `expo export`/production deployment builds each route's HTML once, so this
exact per-navigation cost would not recur there — this measurement is specific to local dev-server
iteration, not a defect in Prava's application code.

**What this means for the "5 separate Supabase requests" pattern:** it was a real, measurable
inefficiency, but never the dominant cost — DB execution was sub-millisecond, and the 5 requests
already ran in parallel, completing in ~340ms total. Combining them saves, at most, a few hundred
milliseconds against a ~2–3 second dev-server cost that dwarfs it. Fixed anyway, since it's a
legitimate, low-risk improvement on its own: `fetchTripOverviewData` (`src/data/tripOverview.ts`) now
issues one request with embedded resources instead of five. **Code tier** — unit-tested against a
mocked client (`src/__tests__/tripOverview-data-test.ts`, 6 tests) — **not yet Verified (dev)**: the
embedded-resource response shape has not been confirmed against a real authenticated session. A
read-only syntax check with the anon key reached PostgREST successfully (no syntax error) but was
rejected by RLS, since the `anon` role has never been granted any access to trip data — expected, not
a new gap.

**Not fixed — flagged for a decision, not changed:** the dev-server's own ~2–3s per-navigation cost.
The only lever found is `app.config.ts`'s `web.output: 'static'` → `'single'` (SPA mode), which would
very likely remove the per-route SSR step in dev mode — but it's a build-configuration change with
production-deployment implications (`docs/design/mobile/STATUS.md` already documents a separate,
existing trade-off of `'static'` output: a dynamic route 404s when opened directly on a static web
export). This needs an explicit decision; it was not changed here.

**Remaining limits:** every measurement above is the web dev server only. Native dev-client load times
were not measured — no device or emulator is available in this environment (same limitation already
noted throughout this document, e.g. §3.6).

## Summary of what this checklist is not

This document does not claim the app is close to production-ready — it claims the opposite in several P0 rows (no privacy policy, no production environment, sign-out unreachable, no CI, no crash reporting). Its purpose is to make the current gap visible and sequenced, not to imply a timeline.
