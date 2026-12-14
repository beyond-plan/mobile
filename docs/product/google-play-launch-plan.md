# Google Play launch plan

Status: started 2026-12-14. **Nothing submitted, no build run, no Play account confirmed.** Detail lives in `store-listing.md` (copy, data safety answers, blockers), `native-builds.md` (EAS) and `docs/legal/README.md` (policy and website).

## The critical path

A **personal** developer account created after 13 Nov 2023 must run a **closed test with at least 12 testers opted in for 14 days in a row** before it can apply for production access; then Google reviews the application (days). An **organisation** account (needs a D-U-N-S number) is exempt. Everything else can happen while that 14 days runs, so the order is:

1. Developer account created and verified (identity check can take days).
2. First production build (AAB) uploaded to a **closed testing** track.
3. 12 or more testers opted in and staying opted in, 14 days in a row.
4. Apply for production access, fix whatever review finds, then release.

Plan about **4 to 5 weeks** from the day the account is verified. Every day saved at step 1 and 2 is a day off the launch.

## What must be ready before the first upload to closed testing

| # | Item | Who | State |
|---|---|---|---|
| 1 | Play developer account (personal or organisation) and the one-time fee; identity verification | You | Not confirmed |
| 2 | Decide **account type**. Personal: 12-tester/14-day rule applies. Organisation: no rule, but needs a registered organisation and D-U-N-S | You | Open |
| 3 | Production database ready: **25 migrations pending** and the project is paused (`production-migration-runbook.md`) | You restore, I apply | Blocked on you |
| 4 | Production auth: Google sign-in provider and OAuth client, custom SMTP, off the free tier | You (accounts), me (config) | Open |
| 5 | Expo (EAS) account, project id in `app.config.ts`, the two Supabase variables set for the `production` environment | You, then me | Not done |
| 6 | Fill in the privacy policy blanks (operator name, country, contact email, effective date, deletion period, rights under law, minimum age, email provider) and get it reviewed | You | Open |
| 7 | Publish the website (privacy and delete-account pages) and put the two addresses in the listing | Me, after 6 | Blocked on 6 |
| 8 | **App id `com.tomo.travel` confirmed** (cannot change after publishing) and the Tomo name checked (trademark search not done) | You | Open |
| 9 | Store graphics: 512 px icon, 1024x500 feature graphic, at least 2 phone screenshots (I can capture screenshots from the app on an emulator once you pick the screens) | You and me | Not made |
| 10 | Play Console forms: Data safety (answers drafted), content rating, target audience (not for children), ads declaration (no ads), app access (reviewer login) | Me drafts, you enter and submit | Drafted in `store-listing.md`; needs refresh for features added since (itinerary choices, trip stops, Trail Stamps) |
| 11 | Reviewer demo account with a sample trip on production | Me, shortly before submitting | Not made |
| 12 | The first production AAB: `eas build --profile production --platform android` | **You approve** each build, then me | Not run |
| 13 | Play App Signing (Google holds the final signing key; EAS holds the upload key) | Set up at first upload | Not done |

## Before testers get the build

- Device check of the current features on your Android 13 phone (itinerary choices, trip stops, Trail Stamps, photo colour) and the document upload in a `preview` build, the two things still marked "to check on a phone".
- A first baseline: AAB and download size, cold start time (`performance-and-load-test-plan.md`).
- The end-to-end test run (needs the two GitHub secrets).

## Recruiting the 12 testers (personal account)

Testers join with a Google account via a Play testing link and **must stay opted in for the whole 14 days**; people dropping out resets nothing but can take you under 12, so recruit about 20. Friends, family and colleagues on Android are enough. Ask them to open the app a few times and send feedback through "Report a problem".

## What I can do now, without any approval from you

- Refresh `store-listing.md` and the Data safety draft for features added since 2026-12-04.
- Draft the content rating, target audience and app-access answers.
- Check the resolved Android config (permissions, package name, versions) the way `android.yml` does.
- Write the tester invitation text and the closed-test checklist.

## What I will not do without your explicit go-ahead

Run any EAS or Android build, apply anything to the production database, submit to Google, or publish the website.
