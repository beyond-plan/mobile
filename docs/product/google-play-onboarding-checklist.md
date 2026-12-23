# Google Play onboarding checklist (Tomo, personal account)

Written 2026-12-16. Tick as you go. **Who:** you = [You], me = [Claude]. Plan and reasons: `google-play-launch-plan.md`. Copy and form answers: `store-listing.md`.

**The rule that sets the timeline.** A personal account created after 13 Nov 2023 must run a closed test with **at least 12 testers opted in for 14 days in a row** before it can apply for production access ([Google's rule](https://support.google.com/googleplay/android-developer/answer/14151465)). Developer reports say a tester leaving can restart the clock and that a rejected application restarts the test; Google's page doesn't confirm either, so recruit about 20 and check the Play Console wording. Plan 4 to 5 weeks start to finish. New apps must also target Android 16 (API 36): our build targets 36 already.

## Phase 0: Before anything else

- [ ] [You] Create the Google Play developer account at play.google.com/console, pay the one-time fee, finish identity verification (can take days). Use a Google account you will keep long-term; it can't be moved later.
- [ ] [You] Restore `prava-production` in Supabase, rename it `tomo-production`, tell me Free or Pro.
- [ ] [You] Tell me the operator name, country and contact email for the privacy policy. [Claude] fills them in.
- [ ] [You] Confirm the app id `com.tomo.travel` (permanent once published). Search for the Tomo name as a trademark.
- [ ] [You] Rename the GitHub default branch to `tomo/f7-supabase-data-integration`. [Claude] then updates CodeQL and the docs.

## Phase 1: Make the app ready for production

- [ ] [Claude] Apply the 25 pending migrations to production (dry run first, your explicit "apply it to production"), run the access check, compare with dev. See `production-migration-runbook.md`.
- [ ] [You] Production sign-in: set up Google sign-in for production (Google Cloud OAuth client, add its redirect address to the project). [Claude] configures it and checks it.
- [ ] [You] Choose an email provider for sign-up and password emails (Supabase's built-in sender is heavily rate-limited). [Claude] configures custom SMTP.
- [ ] [You] Create an Expo account (expo.dev), then run `npx eas-cli login` and `npx eas-cli init` in the project folder and send me the project id. [Claude] adds it to `app.config.ts`.
- [ ] [You] Set the two Supabase variables for the EAS `production` environment (commands in `native-builds.md`, publishable key only). [Claude] checks them.
- [ ] [You] Try the test APK on your Android phone: new logo and animation, trip stops, itinerary choices, Trail Stamps, document upload. Tell me anything wrong.
- [ ] [You] Record the baseline numbers (APK/AAB size, cold start time).
- [ ] [Claude] Create the reviewer demo account with a sample trip on production, shortly before submitting.

## Phase 2: Website, policy and store assets

- [ ] [Claude] Fill the policy blanks, have the policy reviewed (ideally by a lawyer or the platform's template check), publish the website (privacy and delete-account pages) from the default branch.
- [ ] [You] Enable GitHub Pages (repo Settings, Pages, Source: GitHub Actions), then run "Publish website". [Claude] verifies both addresses open.
- [ ] [You] Store graphics: 512 px icon (from the kit), 1024 x 500 feature graphic, at least 2 phone screenshots (4 to 8 is better). [Claude] can capture screenshots from the app on an emulator once you pick the screens. The kit's wordmark is low resolution: don't use it large.
- [ ] [Claude] Refresh the store listing and Data safety answers for the new features (itinerary choices, trip stops, Trail Stamps, places you add).

## Phase 3: Create the app in Play Console

- [ ] [You] Create app: name `Tomo: The Travel Partner`, default language, app (not game), free, accept the declarations.
- [ ] [You] Set up the store listing: short and full description from `store-listing.md`, icon, feature graphic, screenshots, category Travel & Local, contact email, privacy policy URL.
- [ ] [You] Complete "App content": privacy policy, ads (none), app access (give the reviewer login), content rating questionnaire, target audience (13+, not for children), Data safety form (answers in `store-listing.md`), news app (no), financial features (none), health apps declaration (no).
- [ ] [You] Account deletion: enter the web page address in the Data safety form's deletion section.

## Phase 4: First build and the closed test

- [ ] [You] Approve the build ("go ahead and build"). [Claude] runs `eas build --profile production --platform android` (AAB). Play App Signing is accepted at first upload: Google holds the final key, EAS holds the upload key.
- [ ] [You] Play Console, Testing, **Closed testing**, create a track, upload the AAB, add release notes, add a tester list (emails of Google accounts) or a Google Group, save and publish to the closed track (Google runs a short review of the first release).
- [ ] [You] Copy the opt-in link from the track's Testers tab and send it with the message below.

## Phase 5: The 12 testers (14 days)

- [ ] Recruit **about 20** people with Android phones (family, friends, colleagues). Each needs a Google account email on the tester list.
- [ ] Each tester: open the opt-in link, tap "Become a tester", install from Play, open the app.
- [ ] Confirm in Play Console that **12 or more are opted in** (Testers tab) and note the date the count first reached 12.
- [ ] Keep them opted in for **14 days in a row**. Check the count every few days; replace anyone who leaves straight away.
- [ ] Ask testers to use the app for real (create a trip, add activities and expenses, invite each other, upload a document) and send problems with "Report a problem" in Profile. Collect feedback; fix serious problems and release a new build to the same track (this does not restart the clock).

**Message to send testers**

> Hi! I'm testing my travel app, Tomo. It would help a lot if you could:
> 1. Open this link on your Android phone: [opt-in link] and tap "Become a tester".
> 2. Install Tomo from the Play Store page that opens.
> 3. Use it for the next two weeks: make a trip, add activities and expenses, and try inviting someone.
> 4. Please don't opt out until I say so, it needs 12 people for 14 days in a row.
> If anything breaks, use Profile, Help and support, Report a problem. Thank you!

## Phase 6: Apply for production and release

- [ ] [You] In Play Console, Dashboard, "Apply for production" once the 14 days are met. Answer the questions about how testing went (what you tested, feedback you collected, changes you made). Google reviews it (usually a few days).
- [ ] [You] When approved: Production, create a release, upload the same or a newer AAB, choose countries, roll out (a staged rollout of 10 to 20% first is wise).
- [ ] [You] Google's app review (first release can take several days). Fix anything flagged and resubmit.
- [ ] [Claude] Watch the production database and error records after launch (`app_errors`, `problem_reports`); run the load test plan before opening to the public.

## Easy ways to lose time

- A tester drops out and you fall under 12: keep a spare group of about 8.
- A policy blank or the deletion URL is missing when you fill "App content".
- The first build points at the dev database or a paused production project: finish Phase 1 first.
- Changing the app id or name after upload: not possible, decide before Phase 3.
