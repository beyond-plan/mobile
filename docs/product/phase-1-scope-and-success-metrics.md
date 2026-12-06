# Phase 1 — scope and success metrics

**Status:** draft, compiled from repository state and chat-recorded decisions. Not a product-approved scope document.
**Last updated:** 2026-11-28 (revised — user decisions recorded on Google sign-in, core journeys, sign-out, traveller/document/checklist actions, the success metric, and production Supabase)
**Companion doc:** [phase-1-production-readiness.md](./phase-1-production-readiness.md) — this document covers what's in scope; that one covers readiness to ship it.

## How to read this document

No single Phase 1 charter, goals statement, or metrics target was ever approved in the conversations that produced this repository. This document reconstructs scope from two sources only:

1. **Explicit decisions already on record** — in `CLAUDE.md`, `docs/design/mobile/README.md`, and the chat history for this branch (`prava/f7-supabase-data-integration`). These are cited directly and are not "Product decision needed."
2. **What the repository actually contains today**, verified by inspection on 2026-11-28 (branch `prava/f7-supabase-data-integration`, nothing staged/committed beyond the `main`-branch baseline). This describes *implemented state*, not an approved target — the two are kept distinct throughout.

Anything that is neither an explicit prior decision nor an observable fact about the repo is marked **Product decision needed** or **TBD — product decision**. Nothing in this document should be read as a commitment, deadline, or numeric target unless it is explicitly sourced.

## 1. Phase 1 goals

**Product decision needed:** no goals statement for Phase 1 has been approved anywhere in the record. The items below describe what has actually been built and explicitly scoped so far, offered as a starting draft, not a decision.

- Ship a dark-only, token-driven mobile app shell with four tabs: Home, Trips, Budget, Profile. Explore is explicitly deferred out of Phase 1 (`docs/design/mobile/README.md`, "Product decisions").
- Display approved, hand-designed screens for Home, Trip Overview, Itinerary, and Budget, built from frozen design tokens (`docs/design/mobile/design-tokens.json`) and approved reference screenshots.
- Let a user create an account and sign in with email/password.
- **Let a user sign in with Google — a Phase 1 requirement, reconfirmed by the user on 2026-11-28** ("Keep it in Phase 1, as you previously requested"). Code is implemented; whether the Supabase Google provider is actually configured remains **Unconfirmed** — see the note at the end of this section.
- Keep profile creation provider-independent (one `public.profiles` row per `auth.users` row, regardless of sign-up method) — decided and implemented via a database trigger (see readiness doc).
- **Create a trip with owner membership, edit its itinerary, and record expenses so budget totals update — approved as Phase 1 core journeys by the user on 2026-11-28.** The expense ledger explicitly needs a planned migration and access rules first (per the user's own instruction) — see §3a and `supabase/README.md`'s "Approved, not yet built" section for the drafted plan.
- **Basic functionality for traveller invitations, document uploads, and checklist completion — approved as Phase 1 (basic functions) by the user on 2026-11-28**, since these already appear as active-looking controls in the approved Trip Overview screen. See §3b for the accompanying rule: any of these that end up deferred must be made visibly unavailable, never left looking active while doing nothing.
- **Sign-out — approved as a Phase 1 requirement by the user on 2026-11-28.** Still missing from the UI as of this writing; not implemented as part of this documentation pass.

**Google provider verification — attempted, blocked, needs you.** The user asked Claude to check Supabase Dashboard → Authentication → Providers → Google directly. Claude has no browser tool and no dashboard login in this environment (confirmed: no browser-capable tool is available in this session), so that exact check cannot be performed here. The Supabase CLI's read-only `config diff`/`config pull` commands were tried again and still don't surface `auth.external.google.*` in the installed CLI version (v3.1.0) — the tool's own output recommends upgrading to v3.2.0+/v3.4.0, which may add support for this key, but Claude did not perform that upgrade without asking first. **Status stays Unconfirmed; please check the dashboard yourself and tell Claude the result** (enabled/disabled is enough — no need to share the client secret, which was never requested).

## 2. In scope (decided or implemented)

| Item | Basis |
|---|---|
| Home / Trips / Budget / Profile four-tab shell; Explore deferred | Decided — `docs/design/mobile/README.md` |
| Home, Trip Overview, Itinerary, Budget screens (display-only, sample/fixture data) | Implemented — `src/features/*`, wired from `src/__fixtures__/*` |
| Dark-only Tomo palette, frozen tokens, no gradients/new colors/invented logo | Decided — `CLAUDE.md`, `docs/design/mobile/README.md` |
| Email/password sign-up and sign-in via Supabase Auth | Implemented and live-configured (see readiness doc) |
| Google sign-in via Supabase Auth (PKCE), scopes limited to `openid`/`email`/`profile` — **Phase 1 requirement, reconfirmed by the user 2026-11-28** | Implemented in code. Supabase provider configuration: **Unconfirmed** — checked read-only twice (2026-11-28) via `supabase config diff --remote` and `supabase config pull --dry-run`; neither surfaces `auth.external.google.*` at all (unlike Apple's keys, which this tooling does track as "unmanaged"). The user asked Claude to check the Dashboard directly; Claude has no browser/dashboard access in this environment and could not. **Awaiting the user's own dashboard check.** Live round-trip **not verified** |
| Trip creation with owner membership | **Approved as Phase 1 — user decision, 2026-11-28.** Implemented in code as of 2026-11-28 (`src/data/trips.ts`, `src/features/trips/*`); not yet live-verified with a real account. Both supporting migrations (`trip_members` insert policy, optional dates at the schema level) are applied to `beyond-plan`. **Dates are required again on the Create Trip form itself as of 2026-11-29** (the schema stays nullable only because the dev project's existing Paris trip has none) — see §3a |
| Itinerary editing, budget/expense tracking | **Approved as Phase 1 — user decision, 2026-11-28.** Not started; see §3a |
| Basic traveller invitations, document uploads, checklist completion | **Approved as Phase 1 (basic functionality) — user decision, 2026-11-28.** Not started; see §3b |
| Sign-out | **Approved as Phase 1 — user decision, 2026-11-28.** Not started; missing from the UI |
| Forgot-password flow (email code → `verifyOtp` → new password) | Implemented |
| Email-confirmation-pending state with resend action | Implemented |
| Provider-independent profile bootstrap (`private.handle_new_user` trigger) | Implemented; applied to the live **development** project; end-to-end trigger firing never exercised (no account has been created) |
| Destination photography for the Switzerland and Dubai sample trips (Home Next Trip card + "Your Trips" row thumbnails), with a dark fallback for any destination without a mapped photo | Implemented — see §4 for the exact boundary |
| Apple sign-in | Explicitly deferred — chat decision, not Phase 1 |
| Launch order | **Android first** (user decision 2026-12-04); iOS later, which will need Apple sign-in or no Google sign-in on iOS (App Review 4.8) |
| EAS builds | **Approved 2026-12-04** (reverses the earlier exclusion): configured for builds, none run yet; see `docs/product/native-builds.md` |

### Edit and delete trip (user decisions 2026-12-04)

- Only the owner can edit or delete a trip. Trip Overview's "…" button opens **Edit trip** for the owner; other travellers don't see it (user decision 2026-12-05).
- Editable: destination (suggestion or typed, 2026-12-05), dates, budget, currency.
- **Plan B notes** (user decisions 2026-12-05): an optional text on Edit trip, up to 500 characters (also a database rule), shown to everyone on the trip in the Plan B banner on Trip Overview and Itinerary. Empty means no banner. Nothing is suggested automatically.
- New dates that would leave activities outside the trip are **refused** with a message naming the dates; nothing is deleted. Empty days left outside the new dates are removed.
- The currency is **locked once the trip has expenses** (amounts are never converted).
- Delete is two taps: "Delete trip" on Edit trip, then a confirm screen listing what is removed. It removes the trip and its files for everyone on it.

### Travellers (user decisions 2026-12-04)

- Everyone on a trip sees the others' **display name** only, who owns it, and when they joined. No email addresses.
- The owner can remove anyone else; this also **turns off the invite link**.
- Anyone else can leave. The **owner can leave only by handing the trip** to another traveller in the same step.
- Expenses and documents added by someone who left or was removed **stay on the trip**.

## 3. Out of scope for Phase 1 (decided)

- **Explore tab** — present in the original design references but explicitly deferred (`docs/design/mobile/README.md`).
- **Apple sign-in** — explicitly deferred to "a later step" (chat decision).
- **Gmail/broader Google API access** — explicitly excluded; Google scopes are limited to `openid`, `email`, `profile`.
- **A global/worldwide destination-image system or an image-provider API.** Explicitly rejected twice in chat. What exists is a two-entry fixed map (Switzerland, Dubai) tied to today's sample data — see §4. Do not read the current image code as a step toward a general image system; that would require a new decision.

Note: an earlier chat decision during the auth work said "keep trip-membership bootstrap out of scope for now." That was scoped to *that task* (don't let the auth migration also try to solve trip creation), not a decision that trip creation is out of Phase 1 entirely — the user has since approved it (§3a).

## 3a. Approved core journeys — not yet built

Approved by the user on 2026-11-28. Nothing below is implemented yet — this section records *what*, not *done*.

- **Trip creation with owner membership — now implemented in code (2026-11-28).** `src/data/trips.ts`'s `createTrip()` inserts the trip, then adds the creator to `trip_members`; `CreateTripScreen`/`TripsScreen` provide the UI. The `trip_members` insert-policy gap that previously blocked this is **resolved**: `supabase/migrations/20261128000000_trip_members_owner_insert_policy.sql` is applied to `beyond-plan`, confirmed via a direct read-only `pg_policies` query. A second migration, `20261128000100_trips_optional_dates.sql`, is also applied, making `trips.start_date`/`end_date` nullable at the schema level — confirmed via a direct read-only schema query, and `src/types/database.ts` regenerated to match. **Dates are required again on the Create Trip form as of 2026-11-29** (product decision reversed), and as of 2026-12-02 this is enforced at the database level too: `20261202000000_trips_dates_required_for_new_rows.sql` adds a `CHECK` constraint requiring both dates on every trip except the existing Paris row (exempted by its exact id, not by destination name). The `trips.start_date`/`end_date` columns themselves stay nullable at the schema/column level specifically to allow that one exemption — a plain column-level `NOT NULL` would have rejected the migration outright, since Paris already violates it. **Not yet live-verified**: no real account has exercised this flow end-to-end.
- **Itinerary editing.**
- **Budget/expense tracking, so budget totals update** (the user's own phrasing). **The expense ledger needs a planned migration and access rules** — the user's explicit instruction, not just an engineering observation. `budget_actual_minor`/`budget_allocated_minor` are currently plain columns on `public.trips` (confirmed in `supabase/migrations/20261108120000_init_schema.sql`), not an expense ledger — there is no per-expense record today. `supabase/README.md`'s "Approved, not yet built" section has the drafted migration/RLS shape (table columns, who can insert/read, how trip totals derive from it) — drafted as a plan only; no migration file has been created or applied.

See §5 for these as explicit journeys with draft acceptance criteria, and the readiness doc §1.4a/§2.7/§2.7b for the now-resolved `trip_members`/optional-dates evidence.

## 3b. Approved — basic traveller/document/checklist functions, with a standing fallback rule

Approved by the user on 2026-11-28: "since these are shown as available in approved screens, my recommendation is to implement their basic functions." Covers three currently-inert controls on the Trip Overview screen:

- **Invite a traveller to a trip** (basic: add a member to `trip_members` by some identifier — exact mechanism TBD at build time, not decided here).
- **Upload a trip document** (basic: record a document reference against a trip).
- **Complete a checklist item** (basic: toggle a `checklist_items` row's completion state).

**Standing fallback rule, recorded as a general UX principle for this app, not just these three:** "If you want to defer any, Claude should make them visibly unavailable instead of leaving active-looking controls that do nothing" (user's words, 2026-11-28). Concretely: a control that isn't wired yet must not render in its normal active-looking state (e.g. `TripOverviewScreen.tsx:132`'s "Invite Traveller" tile today has no `onPress` and no visual indication of that) — if any of these three, or anything else, is deferred rather than built, it needs disabled styling or an explicit "coming soon"/unavailable state instead.

**Update 2026-12-05 (user decisions): expense splitting is in Phase 1.** Equal split between chosen travellers; whoever adds the expense picks any traveller as payer; balances with suggested payments, which either of the two people can mark paid or undo; no payments inside the app. Unequal shares, percentages and converting between currencies are not built.

## 4. Image direction — recorded accurately

**Update 2026-12-05 (user decisions), which replaces the curated-only limits described below and in rows above:** any typed destination is allowed (the 20 remain suggestions, each with its photo); every other destination shows one general travel photo on Home and Trip Overview instead of the dark placeholder; 32 currencies with search. Still no image or place-search service.

So this isn't re-litigated or overstated later: the current state is a **fixed bundled-asset map covering the full curated destination list**, not a dynamic photo system.

- `src/features/home/HomeScreen.tsx` defines a literal `Record<string, ImageSourcePropType>` (`DESTINATION_PHOTOS`, exported for testing) with one key per entry in `src/data/destinations.ts`'s curated list (20 names total), each pointing to a `require()`'d local asset.
- It is used in two places: the Home Next Trip card's background, and each "Your Trips" row's 56dp thumbnail.
- Any destination string outside that curated list renders the existing `MissingImageArea` dark placeholder — this fallback is intentional product behavior, not a missing feature. Covered by a dedicated test (`src/__tests__/screens-test.tsx`) using a synthetic non-curated name, plus a test asserting every curated name resolves to a real photo.
- Added 2026-12-06: 184 more city photos (greyscale, from Wikimedia Commons, CC0 / public domain / CC BY) are credited in `assets/images/destinations/CITY-CREDITS.md` and in the app under Profile → Photo credits. Six cities had no acceptable photo and are not suggested (Mathura, Imphal, Itanagar, Raipur, Kota, Mexico City).
- Source images, photographer credit, and license are recorded in `assets/images/destinations/CREDITS.md` — all 20 photos are individually confirmed free "Unsplash License" (not the paid Unsplash+ tier), each verified against its live Unsplash page before download, following the same archival-original + resized-app-use-copy + full-credits process established for the first two (Switzerland, Dubai).
- **Audited 2026-11-29, extended 2026-12-02 (user-approved):** the app's own destination *picker* (`src/data/destinations.ts`) is itself a small curated list (~20 names), not worldwide — its own header already says so. The photo map now matches that same bound exactly, so no destination in the picker falls back to the missing-image placeholder. "Worldwide" photo coverage remains a problem only if the destination picker itself is expanded past this curated list, which is separately unapproved.
- **Still not approved, for a later "worldwide" phase only:** a runtime image-provider API (Unsplash/Pexels require a key, which must never ship inside the client — it would need a server-side proxy, e.g. a Supabase Edge Function; Wikimedia Commons needs no key but has inconsistent per-image licensing/quality needing manual review) plus a small cache table for resolved URLs — a real infrastructure addition requiring its own review before any key or new table is introduced.

## 5. User journeys and acceptance criteria

Status legend: **Live** = exercised against the real Supabase development project in this session. **Implemented, not live-exercised** = code and tests exist; the actual network/account round trip has not been run. **Placeholder** = a route exists but has no real content. **Not started** = no code.

| # | Journey | Status | Acceptance criteria |
|---|---|---|---|
| 1 | Create an account with email + password | Implemented, not live-exercised | Sign-up form collects display name/email/password → Supabase `auth.signUp` called with `emailRedirectTo` set → if email confirmation is pending, a "check your email" state appears with a working resend action → **TBD — product decision**: what the user sees/does immediately after confirming (no post-confirmation screen or copy has been designed) |
| 2 | Confirm email and complete sign-up | Implemented, not live-exercised | Clicking the confirmation link resolves to `/auth/callback` (verified to return HTTP 200, distinct from the not-found page, on web at the configured port) and establishes a session → **not yet run with a real account**, so the trigger firing and the resulting `profiles` row have not been observed end-to-end |
| 3 | Sign in with email + password | Implemented, not live-exercised | Correct credentials → session established → redirected into the tabs; incorrect credentials → inline error message |
| 4 | Sign in with Google (**Phase 1 requirement — explicit user request**) | Implemented, not live-exercised | PKCE code exchanged exactly once even if the OS delivers the redirect through more than one path (unit-tested) → **Unconfirmed**: whether a Google Cloud OAuth client and the Supabase Google provider have actually been configured. Checked read-only on 2026-11-28 (`supabase config diff --remote`, `supabase config pull --dry-run`) — neither exposes `auth.external.google.*` at all, so this cannot be verified from the repository. This was never confirmed back in chat after the setup steps were given either, so the live status is genuinely unknown, not assumed working |
| 5 | Reset a forgotten password | Implemented, not live-exercised | Request → emailed code → `verifyOtp` (recovery) → `updateUser` with new password → **TBD — product decision**: whether the current "code"-based flow (rather than a deep-link flow) is the final approved UX, versus a decision made for technical reliability reasons during this work |
| 6 | View Home (next trip, trip list, global budget) | Implemented with live data (2026-12-03), not live-exercised | Greeting uses the profile's display name → Next Trip is the earliest trip that hasn't ended, any status → trips list earliest first, with Active/Completed decided by dates → global budget sums trips in the first trip's currency → Plan a Trip, Next Trip arrow, trip rows and View All navigate. See readiness doc §1.3 |
| 7 | View Trip Overview / Itinerary / Budget for a trip | Implemented with live data (2026-12-03), not live-exercised | Real trips load live (sample trip ids still show the sample fixtures for visual review) → an itinerary with no days shows "No activities planned yet." → Budget filter lists trips by their date-driven status; Trip Overview's section switcher opens Itinerary, Budget and Documents (2026-12-04) |
| 8a | Create a trip with owner membership | Implemented, not live-exercised — **Approved (§3a)** | `CreateTripScreen`/`TripsScreen` + `src/data/trips.ts`. Both supporting migrations are applied to `beyond-plan` (`trip_members` insert policy; optional dates at the schema level only — see note below). Acceptance criteria: user picks a suggested destination or uses what they typed → **both dates are required** (reversed 2026-11-29; budget stays optional) → end date may not be before start date → a `trips` row is created with `owner_id = auth.uid()` → a matching `trip_members` row makes the owner a member → navigates to that trip's Overview. **Not yet live-exercised**: no real account has run this end-to-end |
| 8b | Edit itinerary (add/edit/remove a day's activities) | Implemented, not live-exercised — **Approved (§3a)** | From Trip Overview (Add Flight / Add Stay / Add Activity) or the Itinerary (Add activity, or tap an activity) → pick a type, enter a title, optional details, a date within the trip and a time (in-app 12-hour picker, 2026-12-05) → the activity appears on that day of the Itinerary, in time order → it can be edited (including moved to another date) or deleted after a confirming second tap. A trip without dates can't have activities (database rule). See readiness doc §1.4b |
| 8c | Track budget/expenses, so budget totals update | Implemented, not live-exercised — **Approved (§3a)** | From Trip Overview's Budget card or a Budget-tab trip row → trip budget screen shows spent vs budget → Add expense: amount (trip's currency), what it was for, date → the expense appears in the list and every spent total (Home, Budget, Trip Overview, Itinerary day card) includes it → the person who added it can edit or delete it → the trip owner can change the total budget in place. See readiness doc §1.4c, §2.7a |
| 8d | Invite a traveller to a trip | Implemented, not live-exercised — **Approved, basic functionality (§3b)**; share link (user decision 2026-12-03) | A trip member taps Invite Traveller → creates a link (valid 7 days, usable by several people) → shares it through the phone's share sheet → the recipient opens it (or pastes it in Trips → Join a trip), signs in if needed, taps Join → becomes a trip member and sees the trip in their Trips list, with the same access as other members (the total budget stays owner-only) → any member can reset the link, which stops the old one. See readiness doc §1.4d |
| 8e | Upload a trip document | Implemented, not live-exercised — **Approved, basic functionality (§3b)**; real file upload (user decision 2026-12-03) | From Trip Overview's Documents card or Home's Documents shortcut → documents screen → Upload a document → pick a PDF or photo up to 10 MB (anything else gets a clear message) → name it (defaults to the file name) → it appears at the top of the list and in Trip Overview's count → tap to open it → the uploader can delete it with a second tap. Files are private: opened only through a short-lived link. Phones need a rebuilt dev client. See readiness doc §1.4e |
| 8f | Complete a checklist item | Implemented, not live-exercised — **Approved, basic functionality (§3b)** | Trip Overview's checklist card (shown for every real trip, "Nothing on the checklist yet." when empty) → checklist screen → add an item → tap it to tick it off (shows instantly) or tap again to untick → remove with a second tap → progress ("x of y done") updates, and so does the card on Trip Overview. Any trip member can change any item. See readiness doc §1.4f |
| 9 | View/edit Profile, sign out | Implemented, not live-exercised (2026-12-05) | Profile shows photo or initials, name and email → Edit: change the name (1–100 characters), add, change or remove a photo → fellow travellers see name and photo on the Travellers page; nobody else can → Privacy policy, Delete account (also removes the photo) and Sign out |
| 10 | Browse Trips tab | Placeholder | `src/app/(tabs)/trips/index.tsx` renders a title and nothing else |

## 6. Success metrics

**Approved primary metric below (user decision, 2026-11-28); every other row remains a product decision.** Columns are filled in only where they describe a current, verifiable fact about the system (e.g. "no analytics SDK exists") — never a number or commitment.

| Metric | Definition | Calculation | Data source | Target |
|---|---|---|---|---|
| **Primary metric — new-user activation** (approved) | Percentage of new users who create a trip, add an itinerary item, **and** set a budget, all within 7 days of sign-up | `count(users meeting all three within 7 days) / count(new users in period)` | Depends entirely on §3a's approved journeys (trip creation, itinerary editing, budget tracking) actually existing and being instrumented — none of which exist yet. No analytics/event tracking is set up today | **TBD, by the user's own decision** — kept open deliberately until there is baseline data to set it against, not an unresolved gap |
| Sign-up completion rate | Share of started sign-ups that reach a confirmed, signed-in account | TBD — product decision | **No analytics/event tracking exists in the app today** (confirmed: no analytics SDK in `package.json`). Supabase Auth logs could provide raw counts of created vs. confirmed users, but this has not been set up or agreed as the source | TBD — product decision |
| Sign-in success rate | Share of sign-in attempts (password or Google) that succeed | TBD — product decision | Same gap as above | TBD — product decision |
| Auth error rate | Rate of thrown/displayed auth errors per attempt | TBD — product decision | Same gap as above; no centralized error logging exists (confirmed: no Sentry/Bugsnag/crash-reporting SDK in `package.json`) | TBD — product decision |
| Time-to-first-trip-view | Time from sign-in to viewing any trip screen | TBD — product decision | Not instrumented | TBD — product decision |
| Crash-free sessions | Share of sessions without a fatal error | TBD — product decision | Not instrumented — no crash reporting SDK is integrated | TBD — product decision |
| Accessibility conformance | e.g. against WCAG 2.1 AA | TBD — product decision | No formal audit has been performed; `docs/design/mobile/accessibility-responsive.md` explicitly lists focus order, screen-reader announcements, reduced-motion behavior, and contrast audit as "remain to be confirmed" | TBD — product decision |

If and when product metrics are agreed, this table is the place to record them — do not let a future session fill in numbers here without an explicit decision to point to.
