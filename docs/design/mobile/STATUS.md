# Tomo implementation status

Last updated: 2026-11-28

**Product scope, journey status, and release readiness are tracked in `docs/product/phase-1-scope-and-success-metrics.md` and `docs/product/phase-1-production-readiness.md` — those are the source of truth for what's in scope, what's live-verified against Supabase, and what's still blocked or awaiting a product decision. This file keeps only design/implementation-specific technical notes that aren't duplicated there.**

## Completed

- F5 foundation: NativeWind 4.2.7 web compatibility spike is the current committed baseline.
- F6: frozen design tokens, approved fonts, shared display components, and temporary design-system gallery are implemented.
- Display-only Home, Itinerary, Budget, and Trip Overview screens are implemented in the Phase 1 four-tab shell (Home / Trips / Budget / Profile).
- Since 2026-12-04 the Budget status filter lists matching trips, and Trip Overview's in-trip selector opens Itinerary, Budget and Documents (Travellers is "Coming soon"). Itinerary returns to the Trips tab.
- Trip Overview route: `src/app/(tabs)/trips/[tripId]/index.tsx`, sample fixture only, reachable by trip id but not yet linked from any trip row/card.
- Three Lucide icons were added beyond the original icon-mapping handoff for Trip Overview (`MapPin` for Add Activity, `UserRoundPlus` for Invite Traveller, `CloudSun` for weather) — flagged in `icon-mapping.md` as unconfirmed additions, pending product sign-off.
- F7 (Supabase/data integration groundwork) and sign-in (email/password + Google, forgot password) are implemented on branch `prava/f7-supabase-data-integration` — see `supabase/README.md` for the data-layer specifics, and `docs/product/phase-1-production-readiness.md` §1–§2 for exactly what's been verified against the live development project versus what's only implemented in code (they're kept strictly separate there, and should not be assumed equivalent). **No approved visual reference exists for the sign-in screen** (approved via chat 2026-11-20/21, not a supplied screenshot); it reuses only frozen tokens plus two new primitives (`Button`, `TextField` — see `component-inventory.md`). The four approved screens (Home, Trip Overview, Itinerary, Budget) remain untouched by that work.
- Destination photography exists for exactly two sample trips — Switzerland and Dubai — used on the Home Next Trip card and "Your Trips" row thumbnails, with a dark fallback for any other destination. See `docs/product/phase-1-scope-and-success-metrics.md` §4 for the exact (deliberately small) scope of this: it is a two-entry fixed map, not a general image system, and extending it needs a product decision.
- Trip creation with owner membership (Create Trip screen + a wired Trips tab) is implemented on branch `prava/f7-supabase-data-integration` as of 2026-11-28 — see `supabase/README.md`'s "Built" section and `docs/product/phase-1-production-readiness.md` §1.4a/§2.7/§2.7b. Both supporting migrations are **applied** to the development project `beyond-plan`: the `trip_members` owner-insert policy, and the schema change making `trips.start_date`/`end_date` nullable (dates are optional on Create Trip). `src/types/database.ts` has been regenerated against the live schema to match. None of this has been live-exercised with a real account yet.
- Current `tsc`/lint/Jest pass counts, and what they do and don't cover, are tracked in `docs/product/phase-1-production-readiness.md` §3 rather than here — that number changes with nearly every session, and this file was previously left stale after it did (see "Last updated" history: this note was 91 tests/6 suites as of 2026-11-08; it is materially higher now, but the current count belongs in the readiness doc, not here).

## Known limitations (design/implementation-specific)

- Android compiles, but no screen has been rendered or visually verified on an Android device or emulator. Do not claim Android UI compatibility as verified.
- The static web export returns 404 when opening a dynamic `/trips/<id>/itinerary` or `/trips/<id>` URL directly. In-app navigation works. This is deferred for follow-up.
- The local Trip Overview page was visually checked in a browser at 393 dp after the 2026-11-08 text and icon refinements. No device rendering or pixel-exact overlay comparison was performed.
- Values in `src/theme/provisional.ts` are provisional and were not measured from screenshot pixels. No screenshot density was known. Trip Overview now has separate provisional hero, quick-action, and compact-card values.
- The Trip Overview sample uses `assets/images/switzerland-trip-overview-reference-crop.png`, a user-authorized crop from its reference screenshot for **prototype use only**; it is not a production photo. This is a separate asset from the Switzerland/Dubai destination photos added later for the Home screen — the two must not be confused or reused for each other (explicit product instruction).
- No EAS build has been requested or run for this UI milestone, or for any later one — see `docs/product/phase-1-production-readiness.md` §9 for the current build/release-pipeline status, including why a separate production Supabase project (not yet created) is a release gate.

## Not started (design/implementation-specific)

- F8 route-skeleton milestone.
- Wiring Trip Overview's in-trip selector, quick actions, Trip Essentials chevrons, or checklist/weather disclosure to real behavior. As of 2026-12-03, nothing is marked "Coming soon" (see `component-inventory.md`); Add Flight, Add Stay, Add Activity, Invite Traveller and the Itinerary, Budget, checklist and Documents cards are wired for real trips, as are the Budget and Trips tabs' trip rows and Home's Documents shortcut; the More-actions button (since 2026-12-04 it opens Edit trip for a trip's owner), the in-trip selector, the Travellers chevron and the Plan B arrow still render as active-looking with no behavior (`docs/product/phase-1-production-readiness.md` §1.4b, §1.4d–1.4f). Per the user (2026-12-03), whatever is still unbuilt gets "Coming soon" at the end, after the important features.
- Linking any trip row/card elsewhere (Home, Budget) to the new Trip Overview route.

Keep milestone approval gates intact. Do not start a later phase, claim unverified Android rendering, or treat anything in `docs/product/` as approved scope without explicit authorization — those documents record recommendations and draft status pending your decisions, not sign-off.

**Update 2026-12-05 (user decision):** controls for unbuilt features (notifications bell, "…" where it did nothing, Plan B arrow) are no longer shown. This replaces the "Coming soon" notes above.

## 2026-12-05: whole-app redesign

Home, Trip Overview, Budget and the tab bar were redesigned and approved; the same style was then applied to every other page. Not yet checked on a phone or signed in: no build has been made since the redesign.

## 2026-12-06: named Tomo, new logo

Renamed Prava, then Jenny, then **Tomo**. App id `com.tomo.travel`, link scheme `tomo://`, logo: the user-supplied apple-leaf T beside the name (lockups, icon and splash all use user-supplied artwork). `tomo://auth/callback` was added to the development sign-in settings on 2026-12-06 (user-approved; `config push`, only that list changed; `jenny://` and `prava://` kept for earlier test builds). Production needs the `tomo://` link at release. No build has been made since the rename.

## 2026-12-06: shared album links, "Ready to go" and private documents

- **Photos (album links):** each trip lists links to shared albums (Google Photos, iCloud, Dropbox, OneDrive, Drive and a few others). Tomo stores only the link. Applied to dev: `20261208000000_trip_albums.sql`.
- **Documents is now two sections** (user decisions 2026-12-06). *Ready to go*: a per-destination list (identity, visa and entry, money, health, things to carry) that each traveller ticks for themselves; everyone sees who has ticked what, never a document. *My files*: uploads are private to the uploader unless they choose "Share with trip". The lists live in `src/content/readiness.ts`; places come from `src/data/destinations.ts` (country and kind of place pick the list). Visa and entry content is general guidance plus a link to the official site, never a promise of what a passport needs. Migration: `20261209000000_private_documents_and_readiness.sql` (draft, not applied until approved). Files uploaded before it stay shared.
- **Account deletion** now also removes the person's private files on other trips.
- No approved design exists for these screens; they are built from existing components in the Create Trip style. The `Images` and `ExternalLink` icons are additions to the icon mapping, to be confirmed.

## 2026-12-06: city photos

- Suggested destinations grew from 20 to 204 (about 104 in India). Each new city has a photo (colour; greyscale on screen for past trips) from Wikimedia Commons (CC0, public domain or CC BY only; no ShareAlike), listed in `assets/images/destinations/CITY-CREDITS.md` and shown in Profile → Photo credits.
- Not included for lack of an acceptable photo: Mathura, Imphal, Itanagar, Raipur, Kota, Mexico City (typing them still works and gets the general photo). Some picks are older or less iconic photos (for example Hyderabad, Lucknow, Surat, Patna).

## 2026-12-06: Profile Phase 1

- Scope as agreed ("go with your suggested scope"): travel numbers (trips, places, days away) under the photo and name; groups **Your travel** (My documents, Emergency contact), **Help and about** (How Tomo works, Help and support, About Tomo, Privacy policy, Photo credits), **Account** (Delete account); Sign out.
- My documents lists every trip with your "ready to go" progress and file count and opens that trip's Documents. Emergency contact is stored on your own profile (migration `20261210000000_emergency_contact.sql`, dry-run shown, **not yet applied**); only you can read it.
- No approved design exists for any of this: it uses the existing dark cards, section titles and list rows. Needs a design reference if you want a different look.
- Help and support has questions and answers only. The "Email support" button stays hidden until a real address is put in `src/content/help.ts` (`SUPPORT_EMAIL`). About has the version and privacy/credits links; Terms of service are not written yet, so none are linked.
- Not built yet: **In memory of Jenny** (waiting for your words and photos). Phase 2 and later items from the scoping list are untouched.

## 2026-12-07: offline (Phase 2, step 1)

- Trips, Home, Budget, itinerary, overview, balances, checklist, documents, people, photos and My documents keep a saved copy and show it with a one-line notice when there is no connection. Documents have **Save on phone** (not on the web). See `docs/product/phase-2-scope.md`.
- The notice and the Save on phone link are new, with no approved design: plain caption text and the existing action-link style, flagged for review.
- New native modules (`expo-file-system`, `expo-sharing`): a new Android build is needed to try Save on phone.

## 2026-12-07: budget planner (Phase 2, step 2)

- **Expense category** (Stay, Food, Transport, Activities, Shopping, Other; optional) on the expense form.
- **Budget plan** screen (owner edits, everyone sees): an amount per category, a running "planned vs total budget", and "Suggest a split" (about 35/25/20/10/5/5, a starting point only).
- **Trip budget** now shows, while a trip is under way, "a day left to spend" and a warning when spending runs ahead of an even spread; and a **By category** list of spent vs planned.
- Expenses were already tied to itinerary days by date (the day budget card), so no new link was added. Not built yet from the Phase 2 list: an optional cost per activity feeding a forecast, destination cost estimates, and a "save per month until departure" countdown.
- Migration `20261211000000_budget_plan_and_categories.sql` (adds `expenses.category` and `trip_budget_plan`); dry-run shown, **not yet applied**. No approved design: existing components only, for your review.


- Bug-fix pass (2026-12-07, uncommitted): screens keep clear of the phone back/home/tabs buttons (Screen bottom inset, skipped under the tab bar); Budget trip filters now show planning trips under Upcoming; Documents checklist sections are collapsed by default with a Done / "N of M" status; the visa section now has country-specific arrival items with a generic fallback.

- **UPI settle-up** (2026-12-07): Profile > UPI ID; "Pay with UPI" on Balances for rupee trips when the person to pay has saved one (opens the payer's own UPI app; "Mark paid" stays manual). Migration `20261212000000_upi_id.sql` applied to dev; access check 219/0. Not tried on a real phone yet. No approved design: existing components.

- **Multi-currency expenses** (2026-12-07): an expense can be paid in another currency with a typed, locked exchange rate; stored amount stays in the trip currency so totals, budgets and splits are unchanged. Migrations `20261213000000` and `20261213000100` applied to dev; access check 223/0. Rates are typed by hand (no rate service). Existing components, no approved design.

- **Polls** (2026-12-07): Trip Overview > Polls. Anyone on the trip starts a poll (2-6 options) and votes once (changeable while open); the creator or trip owner closes or deletes it and can add the winner to the itinerary (opens the existing Add activity form pre-filled). Migration `20261214000000_trip_polls.sql` (applied to dev; access check 246/0). Existing components, no approved design.

- **Offline B** (2026-12-07): ticks (checklist and ready-to-go) and new expenses made with no connection are queued on the phone and sent when back online; shown immediately, with a "waiting to send" notice. No migration. Details: `docs/product/phase-2-scope.md`. Not tried on a real phone.

- **Emergency info sharing** (2026-12-07): Profile > Emergency info now holds the contact, a blood group and medical notes, with two switches (share contact / share medical details), both off by default. People on the same trip see what is shared on the Travellers screen, with a Call button for the contact. Migration `20261215000000_emergency_info_sharing.sql` (applied to dev; access check 257/0). Blood group and notes are health data: **needs legal review (consent wording, DPDP/GDPR special-category rules) before production.** Solo travellers: nobody else can see it, so Help points them to the phone's own Medical ID.

- **Emergency card** (2026-12-07): from Trip Overview (that trip's country) and Emergency info. Local police/ambulance/fire numbers for 245 countries with a country picker, 112 when unknown; the emergency contact with Call; blood group and notes hidden behind a tap; works offline (numbers bundled, own details saved on the phone). Numbers come from Wikipedia (`src/content/emergencyNumbers.ts`, retrieved 2026-12-07), **not verified against government sources: spot-check the main destinations before release.** No migration. Existing components, `Phone` icon added to the mapping.

- **Admin groundwork, step 1** (2026-12-08): Help > Report a problem; a minimal error log (codes and screen names, signed-in only, 90 days); settings read at start and on return (pause invites, uploads or polls; banner; minimum version, with the emergency card still reachable). Migration `20261216000000_app_support_and_settings.sql` (applied to dev 2026-12-08; access check 279/0; production not migrated). No approved design for Report a problem, Update required, the banner or the paused notices: existing components. Privacy policy wording changed and needs legal review. Not tried on a real phone.

- **Admin groundwork, step 2** (2026-12-08): staff sign-in with an authenticator code, five fixed roles enforced in the database, append-only audit log; Team & access and Audit log in `admin/` use real data. Migration `20261217000000_admin_staff_access.sql` (applied to dev 2026-12-09; access check 308/0; production not migrated). Sign-in not yet tried with a real account. No mobile app changes.

- **Admin step 3** (2026-12-09): Support (problem reports and 14-day app errors) and Controls (pause invites, uploads, polls; banner; minimum version) in `admin/` use real data. Migration `20261218000000_admin_support_controls.sql` (applied to dev 2026-12-09; access check 325/0; production not migrated). Not tried with a real staff sign-in. No mobile app changes.

- **Admin Home** (2026-12-09): live "needs your attention" list and recent changes, from existing functions. No migration, no mobile app changes. Not tried with a real staff sign-in.

- **Web invite, steps 1–2** (2026-12-09): the Join screen shows destination, dates, inviter and head count from the link, before sign-in; invite links use `https` once `EXPO_PUBLIC_WEB_URL` is set (not yet). Migration `20261219000000_invite_preview.sql` (applied to dev 2026-12-09; access check 331/0; production not migrated). Preview lines use existing components, no approved design. Web version not published; no App Links yet. Scope: `docs/product/web-invite-scope.md`.

- **Web version test site** (2026-12-09): built with `npm run web:build`, uploaded by hand to a Cloudflare Worker test address, pointing at the dev database. Invite links are `/invite?t=<token>`. Web sign-in allowed on dev (redirect address pushed to Supabase 2026-12-09). Not tried from a phone.

- **Trip RSVP** (2026-12-10): each traveller answers In / Maybe / Can't go on the Travellers screen; everyone on the trip sees answers; the owner can share a reminder through the share sheet (no push). Migration `20261220000000_trip_rsvp.sql` applied to dev only. Not an approved design: reuses existing components, needs your review. Scope: `docs/product/trip-rsvp-scope.md`.

- **General documents** (2026-12-10): My documents now has a General tab (files kept for every trip: passport, ID, insurance, health) and a Trip documents tab. "Add to a trip" copies the file into that trip, private to the person until shared. Private bucket + table `personal_documents` (migration `20261221000000_personal_documents.sql`, applied to dev only). Not an approved design: reuses existing components, needs your review. Scope: `docs/product/my-documents-scope.md`.

- **Health documents** (2026-12-10): Health-type general documents show on the Emergency card behind the medical tap, can be kept on the phone for no-signal use, and need a one-time notice before the first one (date kept on the profile). Migration `20261222000000_health_notice.sql` applied to dev only. Not an approved design; legal review of health-data consent is still pending, so not for real users yet. Scope: `docs/product/health-card-scope.md`.

- **Visa and passport hints** (2026-12-11): optional private passport country and expiry under Profile, Passport; an "Entry for your passport" card in a trip's Documents (Ready to go) with stay-length logic, passport-expiry caution, 90-day staleness and an admin off-switch. **No hint is shown yet: every rule row is an unverified draft** until the owner checks it (`docs/product/visa-rules-checklist.md`). Migration `20261223000000_visa_hints.sql` applied to dev only. Not an approved design; wording belongs in the pending legal review. Scope: `docs/product/visa-hints-scope.md`.

- **Photo colour** (2026-12-11): destination photos are in colour for upcoming and active trips and greyscale for past trips (runtime filter; needs Android 12+ for the greyscale, older Android shows colour). Sign-in, intro and the empty Home state are in colour too (user decision 2026-12-11). Replaces the 2026-12-05 "all greyscale" decision.

- **Per-person itinerary** (2026-12-11): each activity is for Everyone or Optional; any traveller joins or skips for themselves; split plans show up to three faces and a count ("3/5"), plans you're not in are quieter with a Join button, same-start plans are grouped, and a day with split plans gets a summary line and All / Mine chips. "Owner" is now called Trail Captain in the app. Applied to dev (`20261224000000_activity_audience.sql`). Scope: `docs/product/per-person-itinerary-scope.md`.

- **Trip stops** (2026-12-14, phase 1a): a trip can have several cities in one country; Create and Edit trip get "Add another city" and, for a place the list doesn't know, an optional "Which country?". Cards show the country name (for example "Vietnam") when there are several cities. Migration `20261225000000_trip_stops.sql` applied to dev. Scope: `docs/product/trip-stops-and-trail-stamps-scope.md`.

- **Trip stops, phase 1b** (2026-12-14): optional nights per city on Create and Edit trip, and a "Day 4 · Hoi An" label under the Itinerary day selector when every city but the last has nights. Migration `20261226000000_trip_stop_nights.sql` applied to dev.
- 2026-12-14: Trail Stamps (phase 2) built: Profile card and `/trail-stamps` page (country photo cards, Up next), Profile numbers now Countries and Cities. No approved design; Trips card style reused. Awaiting review.
- 2026-12-14: Trail Stamps phase 3: "Add a place I've been" form, "Added by you" stamps and a remove list; `visited_places` applied to dev. Awaiting review.
- 2026-12-16: New Route Buddy logo and icons replace the apple-leaf T; launch animation added (`LaunchAnimation`, plays on every launch, tap to skip). Awaiting review on a phone (new build needed for the icon and splash).
- 2026-12-24: Tomo Listen phase 2: new Listen tab and screens (start, listening, paused, ended, error) with sample translations; session manager, sentence cutting and tests. No audio, provider or backend yet (phases 3 and 4). No approved design; awaiting review.
