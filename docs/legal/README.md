# Legal: privacy policy

**Status: draft, not in effect.** Drafted 2026-12-03. Not legal advice; have it reviewed before launch.

The text lives in one place, `src/content/privacyPolicy.ts`. The in-app Privacy screen (Profile → Privacy policy, route `/privacy`) and the public website both render it, and `src/__tests__/privacy-policy-test.tsx` checks that every blank is listed.

## Blanks to fill in

**Filled 2026-12-14 (user decisions):** minimum age 13; deletion request by email completed within 30 days; rights wording names India's DPDP Act 2023 and, for people in the EU or UK, the GDPR; email provider is Supabase's built-in sender for now (change it when custom SMTP is chosen). **Still blank:** operator name, country, contact email, effective date.

Fill each in once, in `POLICY_DETAILS` at the top of `src/content/privacyPolicy.ts`; the policy, the app and the website all use it.

| Blank | What to put |
|---|---|
| `[EFFECTIVE DATE]` | The date the policy takes effect |
| `[OPERATOR NAME]` | The person or company that runs Tomo |
| `[COUNTRY]` | Where the operator is based |
| `[CONTACT EMAIL]` | Address for privacy requests (also used for account deletion today) |
| `[EMAIL PROVIDER]` | Whoever sends account emails, once chosen (currently Supabase's built-in sender, which isn't meant for production) |
| `[DELETION PERIOD]` | How quickly a deletion request is completed, e.g. "30 days" |
| `[RIGHTS UNDER APPLICABLE LAW]` | Rights under the laws that apply (e.g. India's DPDP Act, GDPR for EU users); depends on target markets |
| `[MINIMUM AGE]` | Minimum user age, e.g. 13, 16 or 18 depending on markets |

## How each statement maps to the app (as of 2026-12-03)

- **Account data:** Supabase Auth (email/password, Google with `openid`/`email`/`profile` scopes only) and `public.profiles` (display name, optional locale).
- **Trip data:** `trips`, `itinerary_days`/`itinerary_activities`, `expenses`, `checklist_items`, `documents` plus the private `trip-documents` Storage bucket, `trip_members`, `trip_invites` (see `supabase/migrations/`).
- **Who can see it:** every trip table is limited to trip members by row-level security; `profiles` only to its owner; documents open only via one-minute signed links.
- **No analytics or ads, no third-party crash reporting:** none of these SDKs is in `package.json`. **Update the policy before adding any.**
- **Problem reports and error records (2026-12-08):** `problem_reports` and `app_errors` (`supabase/migrations/20261216000000_app_support_and_settings.sql`); what is recorded is in `src/lib/errorLog.ts`. A daily job deletes error records older than 90 days; both are deleted with the account. **Needs legal review** (notice and consent under DPDP/GDPR).
- **Hosting region:** Supabase projects `beyond-plan` (dev) and `prava-production` are both in `ap-south-1` (Mumbai).
- **Deletion:** in-app under Profile → Delete account (`src/data/account.ts`, `delete_my_account()` in `supabase/migrations/20261203000500_account_deletion.sql`). Owned trips others joined pass to the earliest-joined member; owned trips nobody else joined are deleted with their files; `expenses.created_by` and `documents.uploaded_by` become null on shared trips, and trip owners can remove those items.

## Public website (GitHub Pages)

Three pages, built by `scripts/build-site.mjs` from the same content files as the app (`src/content/privacyPolicy.ts`, `src/content/accountDeletion.ts`):

| Page | Purpose | Address once published |
|---|---|---|
| `index.html` | Short description with links | `https://beyond-plan.github.io/mobile/` |
| `privacy.html` | The privacy policy (both stores require a URL) | `https://beyond-plan.github.io/mobile/privacy.html` |
| `delete-account.html` | How to delete an account in the app or by email (Google Play requires a web link) | `https://beyond-plan.github.io/mobile/delete-account.html` |

- **Preview locally:** `npm run site:preview`, then open `site-preview/privacy.html` (git-ignored; marked as a draft).
- **Publishing is blocked while any blank remains:** the build lists the unfilled blanks and stops. Tested in `src/__tests__/site-build-test.js`.
- **To publish (once the blanks are filled and reviewed):**
  1. Push the branch.
  2. One-time setup on GitHub: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.
  3. **Actions → Publish website → Run workflow** (`.github/workflows/pages.yml`). It never runs on its own. GitHub Pages' environment only accepts deployments from the repository's default branch unless that rule is changed, so run it from the default branch.
- The addresses above assume the default `github.io` address for the `beyond-plan/mobile` repo; a custom domain can be added later in the same Pages settings.

## Still needed before launch

1. Fill in the blanks and get the text reviewed.
2. Publish the website (steps above) and put the privacy and deletion addresses in both store listings.
3. Decide whether sign-up should link to the policy. The sign-in screen deliberately omits legal copy (earlier product decision), but stores and users usually expect it there.
