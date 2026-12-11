# Performance, app size and load test (plan)

Status: proposed 2026-12-11, decisions answered the same day. Starts with the photo samples; no build or load test has run yet. Nothing changed yet. Goal: a fast start, a small download and proof
that the backend holds up before the Play Store launch.

## What I measured today (and what I haven't)

- **Photos:** 205 destination photos are bundled, **24 MB** in total, most 60 to 150 KB each (4 over 300 KB, the largest
  474 KB). The 21 `-original.jpg` files (81 MB) are **not** bundled; they only bloat the repository.
- **Dependencies:** 27 runtime packages, nothing obviously heavy. `expo-dev-client` is in the production dependencies
  (it is a developer tool).
- **Builds:** the `production` profile is a store build (an Android App Bundle), the `preview` profile makes an APK.
- **Loading:** every screen fetches on open (`useFocusLoad`) with a saved copy for offline. Several screens make 3 to 6
  requests in parallel (the Itinerary now also fetches travellers and choices).
- **Not measured yet:** the real download size, start-up time and memory on a phone. Those need a real build, which only you
  start. The plan below begins with measuring them, so we fix what is actually slow instead of guessing.

## Part 1: app size (download)

Expected result: a smaller download and less memory, without changing how anything looks.

**Correction, 2026-12-11 (samples made):** the photos are already compact JPEGs, so WebP saves far less than first estimated: about 5% at quality 80, 20% at 75 and 24% at 70 (24.1 MB down to 23.0, 19.4 and 18.4 MB); resizing the 13 oversized photos adds little. Realistic saving is about 5 to 6 MB. At quality 80 the WebP is indistinguishable from the JPEG at 100% zoom. **Decision: do nothing to the photos until the baseline build shows where the download weight really is.** Samples are kept in the session scratchpad only.

1. **Measure first:** build an App Bundle (production profile) and read the "download size" Google shows for it; also the
   APK from the preview build as a comparison. Record both as the baseline.
2. **Photos (the largest controllable part, about 24 MB):**
   - Re-save the 205 photos as **WebP** at the size they are actually shown (cards are about 400 dp wide; today they are
     1000 px). Expected saving: roughly half, so about 10 to 12 MB, with no visible change. Keep greyscale-on-screen for past trips as is.
   - Keep the 20 first photos at higher quality for the large Home card, since they are shown biggest.
   - Move the 21 originals out of the repository (they are credited and recoverable from Wikimedia/Unsplash).
3. **Remove what production doesn't need:** drop `expo-dev-client` from production dependencies if no store build uses it;
   check for unused packages and unused fonts (only the weights the design uses).
4. **Android build settings:** turn on code shrinking and resource shrinking for release builds, and make sure Hermes is
   on (it is the default). Verify nothing breaks with a full test pass and one preview build.
5. **Later, if still large:** download the 184 city photos on demand from storage instead of bundling them (only the
   photos for the trips a person has). This is a bigger change and needs a connection, so I would only do it if the
   numbers say it is worth it.

## Part 2: speed (start-up and loading)

1. **Measure:** time to first screen on a mid-range Android phone (cold start), and time for Home, Trips, Itinerary and
   Budget to show data on a normal and a slow connection. Add simple timing logs in a debug build only.
2. **Show something instantly:** screens already keep a saved copy; make the first paint use it right away and refresh in
   the background (no spinner when a copy exists). Check this is true for every list screen.
3. **Fewer and lighter requests:** combine the parallel requests of the heaviest screens (Home, Itinerary, Budget) into
   one database function each where it helps; select only the columns used; add missing database indexes (the check
   will use the database's own query plans on realistic data).
4. **Images:** decode at display size (the WebP change helps), avoid loading all card photos at once on long lists, and
   reuse profile photo links instead of re-signing them on every screen.
5. **Start-up work:** delay anything not needed for the first screen (for example the version check, outbox sync and
   admin settings) until after it has drawn.
6. **Lists:** confirm long lists (trips, expenses) are virtualised and don't re-render everything on a change.

Targets to agree (proposal): cold start under 2.5 s on a mid-range phone, a screen with a saved copy under 300 ms, a
screen with no copy under 1.5 s on 4G.

## Part 3: load test

**What we are testing:** the backend (Supabase: database, sign-in, storage) under many people using the app at once. The
phone app itself isn't load-tested; it is covered by Part 2.

1. **Where to run it (decided 2026-12-11: no new project):**
   - **Step 1, on dev:** write and debug the scripts at small and medium size. Every fake user has a marker email domain
     and everything they create is tagged, so deleting those users removes it all. Caveats: it slows dev while it runs, dev's
     size may differ from production's (so its numbers are only indicative), and it adds fake rows to the admin counts until cleaned up.
   - **Step 2, on the production project (`prava-production`) just before launch:** the one full-size run, while it has no real
     users and has the real compute size. Apply the migrations, run the test, delete all test data, check the access rules,
     and only then open it to people. Never run it once real users exist.
   - Supabase's own rules on load testing and its plan limits must be checked first (some plans limit connections and
     requests, and Supabase may need notice before heavy tests). I haven't verified the current terms, so that is the first step.
2. **Tool:** k6 (free, scriptable, runs from a laptop or CI) calling the same REST and function endpoints the app uses,
   signed in as many fake users.
3. **Scenarios** (weighted like real use): open Home; open a trip; open Itinerary; add and edit an activity; join and
   skip an activity; add an expense and see balances; upload a document; vote in a poll; join a trip from an invite link;
   sign-in bursts (the invite link web page too).
4. **Sizes:** 100, 500 and 2,000 simultaneous users, then a spike (sudden jump) and a soak (steady load for an hour). For
   launch, 500 concurrent is already far above what a new app will see; I'd treat 2,000 as the stretch.
5. **What counts as passing:** under 1% errors, 95% of requests under 800 ms (reads) and 1.5 s (writes), no database
   connection exhaustion, no slow queries over 1 s. The access-rules check also runs after the test to prove no rule
   weakened under load.
6. **Output:** a short report (numbers, slowest endpoints, what to fix) kept in `docs/product/`, and a re-run before
   each release that changes the database.
7. **Also before launch (not a load test, but related):** Play Console's pre-launch report on a real device farm, and
   Android vitals (crashes and slow start) watched during the staged rollout.

## Suggested order

1. Build once and record the baseline numbers (you start the build).
2. Photo shrink to WebP and remove unneeded packages (largest, safest win).
3. Speed work guided by the measurements.
4. Set up the load-test project and run the scenarios; fix what it finds.
5. Final build, Play pre-launch report, staged rollout.

## Decisions for you

1. **Photos in WebP at display size:** WebP at about quality 80 at the displayed size looks the same; the biggest Home photos stay higher quality. Android has supported WebP for years and iOS 14 or newer does, so a photo failing to load is not a realistic risk. Before anything is replaced you review old and new side by side; if you dislike them, fall back to resized, recompressed JPEG (saves less, about 35 to 40%). **Decision: go ahead with samples first.**
2. **Load-test project:** none needed (see Part 3). **Decided.**
3. **Targets:** accepted as proposed (cold start under 2.5 s, saved-copy screens under 300 ms, no-copy screens under 1.5 s on 4G). **Decided.**
4. **Reference phone:** a mid-range Android phone about 2 to 3 years old on Android 12 or 13 (so the greyscale past-trip photos can be checked too), plus an older low-memory phone if available. **Waiting for you to name the model and Android version.**

## Later: Apple App Store (separate scope)

Android first. iOS is doable and needs its own step: Apple Developer account ($99 a year; an organisation account needs a
D-U-N-S number), cloud builds with EAS (no Mac needed, but an iPhone or TestFlight for real-device testing), Sign in with
Apple alongside Google sign-in (guideline 4.8), the App Privacy questionnaire, photo-library permission wording, universal
links for invites (needs your own domain, like Android App Links), a way to report offensive names or photos from other
users, and extra review attention on the health features (the pending legal review matters here too). Allow for 1 to 3 days
of review and a possible first rejection. Photo colour and greyscale must be checked on an iPhone.
