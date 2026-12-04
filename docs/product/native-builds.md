# Native builds (Android and iOS)

Builds use **EAS Build** (user decision 2026-12-04, replacing the earlier "no cloud builds" exclusion). Set up in the repo; **no build has been run yet**.

## Profiles (`eas.json`)

| Profile | What it makes | Database | Who gets it |
|---|---|---|---|
| `development` | Dev client for day-to-day work (connects to your local dev server); Android APK | dev (`beyond-plan`) | You, installed directly |
| `preview` | Standalone app for testing; Android APK | dev (`beyond-plan`) | Testers, installed directly from a link |
| `production` | Store build (Android AAB, iOS); build numbers increase automatically | production (`prava-production`) | Google Play / App Store |

All three use the same app id (`com.prava.travel`), so a phone holds only one of them at a time.

## One-time setup (you)

1. **Expo account** (free) at expo.dev. Then in the project folder:
   ```
   npx eas-cli login
   npx eas-cli init
   ```
   `init` prints a project ID and, because the config is a TypeScript file, asks for it to be added by hand: add `extra: { eas: { projectId: '<id>' } }` to `app.config.ts` (the ID isn't secret).
2. **Supabase variables for each EAS environment.** Builds never receive your `.env` files. Use the same two values as `.env.local` (development and preview) and `.env.production.local` (production). **Publishable key only, never the secret or service-role key.**
   ```
   npx eas-cli env:set --environment development --name EXPO_PUBLIC_SUPABASE_URL --value <dev URL> --visibility plaintext
   npx eas-cli env:set --environment development --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value <dev publishable key> --visibility plaintext
   ```
   Repeat both for `preview` (dev values) and `production` (production values).
3. Before the first build the check `scripts/check-build-env.mjs` runs on the build machine and stops it if a variable is missing, points at the wrong project, or holds a secret key.

## Building

```
npx eas-cli build --profile development --platform android
npx eas-cli build --profile preview --platform android
npx eas-cli build --profile production --platform all
npx eas-cli submit --profile production --platform android
```

A development build is needed now anyway: the document picker added a native module that older dev clients don't contain.

## Test APK from GitHub (no Expo account needed)

`.github/workflows/android.yml` builds an installable test APK on GitHub, against the dev database, and fails if the package name or permissions are wrong. It is signed with a debug key: **testing only**.

1. One time: repo **Settings → Secrets and variables → Actions → Variables** → add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` with the values from `.env.local` (publishable key only).
2. **Actions → Android test build → Run workflow.**
3. When it finishes, download `prava-test-apk` from the run page, unzip it, and open the APK on your phone (allow installing from that source). Uninstall any other Prava build first.

## Costs and accounts

- EAS has a free tier with a limited number of builds per month and slower queues; check expo.dev/pricing.
- **Google Play:** developer account (one-time fee). New personal accounts must run a closed test with a minimum number of testers before publishing publicly; check the current rule in the Play Console.
- **iOS:** any build for a real iPhone, including development, needs an Apple Developer Program membership (yearly fee).

## Decide before the first store upload

- **App id `com.prava.travel`.** It can't be changed once an app is published under it. Confirm you're happy with it (ideally matching a domain you control).
- **Icon and splash artwork** are still placeholders.
- **Store listings, privacy policy URL and account-deletion URL:** see `docs/legal/README.md`.

## Not covered yet

- Over-the-air updates (`expo-updates` isn't installed): every change ships as a new build.
- Automatic builds from GitHub: builds are started by hand.
- Rollback steps (readiness 9.5).
