# Legal: privacy policy

**Status: draft, not in effect.** Drafted 2026-12-03. Not legal advice; have it reviewed before launch.

The text lives in one place, `src/content/privacyPolicy.ts`. The in-app Privacy screen (Profile → Privacy policy, route `/privacy`) renders it, and `src/__tests__/privacy-policy-test.tsx` checks that every blank is listed.

## Blanks to fill in

| Blank | What to put |
|---|---|
| `[EFFECTIVE DATE]` | The date the policy takes effect |
| `[OPERATOR NAME]` | The person or company that runs Prava |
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
- **No analytics, ads or crash reporting:** none of these SDKs is in `package.json`. **Update the policy before adding any** (crash reporting is a planned launch item).
- **Hosting region:** Supabase projects `beyond-plan` (dev) and `prava-production` are both in `ap-south-1` (Mumbai).
- **Deletion:** trips cascade-delete with their owner's account; `expenses.created_by` and `documents.uploaded_by` become null instead. There is **no in-app account deletion yet**; requests go by email.

## Still needed before launch

1. Fill in the blanks and get the text reviewed.
2. **A public URL for the policy.** Both app stores require one in the listing, and Phase 1 has no website yet.
3. **Account deletion in the app.** Apple requires in-app account deletion for apps that let people create accounts, and Google Play requires an in-app path plus a web link to request deletion. Email-only deletion is not enough for the stores.
4. Decide whether sign-up should link to the policy. The sign-in screen deliberately omits legal copy (earlier product decision), but stores and users usually expect it there.
