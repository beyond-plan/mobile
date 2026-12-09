# Web invite: scope

**Status:** approved 2026-12-09 with the recommended answers to all five decisions. Steps 1 and 2 are built; the migration is applied to dev only and nothing is published. Background: [market research](market-research.md), use case 1.

## Problem

The invite link is `tomo://invite/<token>`. It does nothing without the app installed, and chat apps usually don't make it tappable, so the shared message asks people to copy and paste it into Tomo.

**Success:** a friend taps a link in WhatsApp and is on the trip within a minute, on whatever they have: the app if installed, the browser if not.

## What exists already

- The app runs on the web, including `/invite/<token>`, sign-in, joining, the itinerary and voting.
- Joining rules are in the database: one link per trip, 7 days, any number of people, any member can reset it. These stay.
- The app already reads a token out of any pasted link, so old and new links both work.

So this is mainly **publishing and wiring**, not a new product.

## The flow

```
WhatsApp: https://<domain>/invite/<token>
   │
   ├─ app installed ──► opens in Tomo ──► sign in if needed ──► Join ──► trip
   │
   └─ not installed ──► web page: "Asha invited you to Goa · 12–16 Jan · 4 going"
                           ├─ Continue in browser ──► Continue with Google ──► Join ──► trip
                           └─ Get the Android app   (once the Play listing is live)
```

## Delivered in two parts

| Part | Delivers | Size |
|---|---|---|
| **A. A real link** | `https` invite link; page with trip preview; opens the app when installed; WhatsApp preview card | S (a few days) |
| **B. Join in the browser** | The web app published, so "Continue in browser" works end to end; layout checked on phone and desktop browsers | M (about a week with testing) |

A without B is only useful once the Play listing is live. **Do both before inviting real testers.**

## Changes

**Database (one migration):** `get_invite_preview(token)`, callable without signing in. Returns only destination, dates, the inviter's first name and how many are going. Nothing for an unknown or expired link, or while invites are paused. No itinerary, money, documents, people's names beyond the inviter, or emergency details.

**App:**
- Invite screen shares the `https` link; the "copy and paste" line goes.
- The invite route shows the preview before sign-in.
- Android App Links for the domain. This needs **a new Android build**, which you start.

**Web:**
- Publish the web app (Expo static export) to a static host, with a rule so `/invite/<token>` resolves.
- `/.well-known/assetlinks.json` with the signing fingerprint of each Android build.
- A generic WhatsApp preview ("You're invited to a trip on Tomo"), so the chat preview gives nothing away.

**Settings and documents:** add the web address to Supabase's allowed sign-in redirects; update the privacy policy (web version, preview contents, hosting provider).

## Not included

- **Voting or "I'm in" without an account.** It invites spam and impersonation and complicates deletion. Google sign-in is one tap.
- "In / maybe / out" for members (use case 2, separate).
- Remembering the invite through a Play Store install: after installing, the person taps the link again.
- Full desktop design. The design is phone-only; on a wide screen the app stays a centred column.
- iOS app links (later iOS release; the web page works on iPhones).

## Risks

| Risk | Handling |
|---|---|
| A forwarded link lets a stranger join and see the trip, its expenses and members' UPI IDs. Already true today, but a web link travels further | 7-day expiry, reset button, owner can remove people. Decision 3 below |
| Email sign-up sends a confirmation email, and Supabase's built-in sender is heavily rate-limited and not meant for production | Lead with Google on web; set up an email provider before real users |
| Google sign-in is refused inside some in-app browsers (for example Instagram's) | Test from WhatsApp on real phones; show "open in your browser" where needed |
| Google's consent screen still says "Prava" | Rename it before sharing links |
| The host's logs contain invite links | Short expiry; no third-party scripts; referrer turned off |
| Web layout or a feature (upload, share) misbehaves in a mobile browser | Part B includes a pass over every screen reached from a join |

## Decisions needed

| # | Question | Recommendation |
|---|---|---|
| 1 | **Address.** A free host subdomain, or your own domain? | Free subdomain while testing on dev; own domain before production (a yearly fee). Changing it later needs a new app build |
| 2 | **Host.** | Cloudflare Pages: supports the routing rule and has a free tier. Check its current terms. GitHub Pages stays for the privacy pages |
| 3 | **Who can join with a link?** Anyone, as now, or the owner approves each person? | Keep "anyone" for now; approval adds waiting, which is the problem being solved |
| 4 | **Preview before sign-in:** are destination, dates, inviter's first name and head count all right to show? | Yes |
| 5 | **Link life:** stays 7 days? | Yes; revisit if testers hit expired links |

## Order of work

1. Preview function and access checks (migration shown before applying).
2. Invite screen and route changes, with tests.
3. Publish the web app to a test address pointing at dev. **Needs your hosting account.**
4. App Links, then an Android build **when you approve it**.
5. Try it from WhatsApp on a phone with the app, and one without.

## Done when

- A phone without Tomo joins a trip from a WhatsApp tap, in the browser.
- A phone with Tomo opens the same link in the app.
- An expired or reset link says so plainly.
- The access check shows the preview returns only the four fields.

## Update 2026-12-09: what publishing showed

- The first upload became a Cloudflare **Worker** (`nameless-forest-c885.beyond-plan-official.workers.dev`), not a Pages site. Workers turns the routing rules into redirects that drop the id, so `/invite/<token>` broke. **Invite links are now `/invite?t=<token>`**, which needs no rules on any host.
- On this host, reloading a trip page (`/trips/<id>`) is not supported; moving through the app works. Cloudflare Pages (`npm run web:build -- --host pages`) or a small Worker script would fix that. Not needed for testing.
- The address is an auto-generated test address. It is built into invite links, so it changes only with a new build. Use an own domain before real users.
- `npm run web:build -- --url <address> --out web-dist` builds against the development database only and checks the result. A plain `expo export` picks up the production settings.
- Publishing is by hand (upload the `web-dist` folder). Sign-in on the web: the address was added to dev's allowed redirects. Not yet done: App Links, publishing automation, trying it from a phone.
