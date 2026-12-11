# Regression testing: closing the gaps before launch (scope)

Status: approved 2026-12-11 (all recommendations accepted). Built so far: (1) the access check runs in CI (`.github/workflows/database.yml`, proven to fail on a deliberately wrong rule); (2) the Maestro test account exists on dev and the pipeline (`.github/workflows/e2e.yml`) plus the first flow (`.maestro/flows/01-sign-in.yaml`) are written but not yet run. More flows are added once the pipeline runs green.

## Where we are

What runs automatically on every push today (GitHub Actions `ci.yml`): type check, lint, the app's Jest tests
(54 files, 782 tests), the admin portal's tests (6), a dependency security audit, and CodeQL code scanning.

What we run by hand: the database access check (`supabase/tests/access-rules-check.sql`, 383 cases) against dev after each
database change, and manual testing of builds on a phone.

What is missing:

1. **Nothing runs the real app.** The Jest tests use a simulated screen and a fake database. They can't catch a native
   crash, a layout cut off on a real phone, a permission prompt, the greyscale filter's Android 12+ limit, a screen that
   never finishes loading against the real backend, or a bad build.
2. **The access check is manual.** A forgotten run after a database change could let a security hole through unnoticed.
3. **No visual regression checks.** Nothing notices an accidental design change.
4. **No coverage report.** We can't see which code no test touches.
5. **No performance or load tests** (covered by `performance-and-load-test-plan.md`).

## What we build, in order

### 1. Run the access check in CI (small, highest value)

- A CI job starts a local Postgres through the Supabase CLI (`supabase start`, needs Docker, which GitHub's runners
  have), applies every migration in `supabase/migrations/`, then runs `access-rules-check.sql` and fails the push unless it
  reports 0 not passing.
- It also fails if any migration doesn't apply from scratch, which proves a new project can be built from the repo.
- No secrets and no cloud database involved. Runs only when `supabase/**` changes, to save time.
- The by-hand run against dev stays as an extra check after applying a migration.

### 2. End-to-end tests on the real app (Maestro)

- **Tool:** Maestro: free command-line tool, flows written as short readable YAML files, drives a real Android build on
  an emulator. (Maestro's paid cloud service isn't needed. I would not add one.)
- **Where the tests run:** on a GitHub Android emulator, against the **dev** database with one dedicated test account and
  one test trip that the flows create and delete themselves, so runs don't pile up data. A scheduled nightly run plus a
  manual "run before release" button; not on every push, because an emulator run takes 10 to 20 minutes.
- **The build under test:** the existing "Android test build" workflow already builds an APK on GitHub (no EAS). The test
  job downloads that APK. **No build starts without your approval**, so running it stays a button you press, or a
  schedule you agree to.
- **Test hooks:** the app already has test ids on most controls. Where a flow needs one that is missing, I add it. No
  behaviour change and no test-only code paths shipped to users.
- **The first flows** (roughly 8 to 10, each under 2 minutes):
  1. Sign in with the test account, see Home.
  2. Create a trip, see it in Trips.
  3. Add an itinerary activity, see it on the Itinerary.
  4. Make an activity Optional, join and skip it, see the count change.
  5. Add an expense and see the balances.
  6. Add a checklist item and tick it.
  7. Upload a document and open it.
  8. Open an invite link in a second session, join the trip, see two travellers.
  9. Change the profile name and photo prompt (cancel the system picker).
  10. Delete the account (a throwaway account created for that flow).
- **Sign-in:** the flows use email and password. Google sign-in can't be automated reliably, so it stays a manual check
  with every release.
- **Failure output:** a screen recording and screenshot of the failing step, attached to the run.

### 3. Real-device checks before each store release

- **Google Play pre-launch report:** Play runs the uploaded app on real devices and reports crashes and layout problems
  automatically; we read it before every rollout.
- **Manual checklist** (one page, `docs/product/release-checklist.md`) for what automation can't judge: Google sign-in,
  the Android 13 reference phone, past-trip greyscale photos, share sheet and file pickers, offline mode, an update
  installed over the previous version, and the first screen a brand-new user sees. I write it; you tick it.

### 4. Coverage report

- Jest's coverage output added to CI as a report (not a pass mark at first), shown in the run summary, so gaps are
  visible. After a month we can pick a floor for the files that matter most (money, splitting, access rules).

### 5. Visual regression (later, only if it earns its place)

- Maestro can take screenshots and compare them with saved ones. It is noisy (fonts, emulator differences) and needs
  re-approving after every deliberate design change. I'd hold off until the design settles and only cover a handful of
  stable screens (Home, Trips, Budget). Not in the first round.

## What this will and won't give you

- **Will catch:** a broken sign-in, a screen that crashes or never loads, a migration that doesn't apply, a security rule
  that quietly weakened, a build that doesn't start, a feature regressing in a core flow.
- **Won't catch:** whether something looks good, odd phone-specific problems on devices we don't run, Google sign-in
  problems, or heavy-load behaviour (that is the load test).

## Cost and effort

All free tools: Maestro CLI, Supabase CLI, GitHub Actions (emulator minutes count against the plan's free allowance; a
nightly 20-minute run is well within it for a private repo on the free tier, but I'll check the current allowance).
Effort, roughly: access check in CI about half a day, the Maestro set-up and first flows 2 to 3 days, release
checklist and coverage report half a day each.

## Decisions, with my recommendation

1. **Order:** access check in CI first, then Maestro, then the checklist and coverage. Yes.
2. **When Maestro runs:** nightly plus on demand before a release, not on every push. Yes.
3. **Test data:** dev database with one dedicated test account that the flows clean up after themselves. **Done:** created through the auth admin API with a made-up address; its email and password are stored only as the `E2E_EMAIL` and `E2E_PASSWORD` repository secrets (added by you).
   The end-to-end workflow is manual-only for now (it builds the app); a nightly schedule is switched on only after you agree.
4. **Visual regression:** postpone. Yes.
5. **Google sign-in:** stays a manual release check. Yes.

## Tests and docs

This scope is about tests, so its own checks are: the CI access-check job fails when I deliberately break a rule (verified
once, then reverted), each Maestro flow passes twice in a row and fails when its feature is deliberately broken, and the
checklist is exercised once on your phone. Docs: STATUS.md line, `release-checklist.md`, and a short "how to run the
end-to-end tests" section in `docs/product/native-builds.md`.
