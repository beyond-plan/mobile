# Store listing and privacy forms

**Status: draft for review, 2026-12-04. Nothing has been submitted.** **Android launches first** (user decision 2026-12-04); the Apple items are kept for the later iOS release. The copy describes only what the app does today. Update this file whenever a feature, SDK or kind of data changes.

## Blockers to resolve before submitting

| # | Blocker | Store | Why |
|---|---|---|---|
| 1 | **(iOS release only) Sign-in rule 4.8:** offering Google sign-in means also offering an equivalent login service that limits data to name and email and lets users hide their email (in practice, Sign in with Apple), or removing Google sign-in on iOS. Email and password alone may not satisfy it | Apple | Not blocking the Android launch. Apple sign-in is currently deferred. [App Review Guidelines 4.8](https://developer.apple.com/app-store/review/guidelines/#login-services) |
| 2 | **Closed test:** personal developer accounts created after 13 November 2023 need at least 12 testers opted in for 14 days in a row before applying for production access | Google | Plan about three weeks. [Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465) |
| 3 | **Privacy policy and account-deletion web pages** must be live | Both | Blanks unfilled; see `docs/legal/README.md` |
| 4 | **Artwork:** icon and splash updated to the Route Buddy mascot (user-supplied, 2026-12-16); no screenshots or feature graphic | Both | See "Artwork" below |
| 5 | **Reviewer login:** a working demo account with a sample trip in production | Both | Create it shortly before submitting |

**Fixed 2026-12-04** (user-approved): the placeholder line on Profile is gone; tablet support is off (`supportsTablet: false`); `preview` and `production` builds remove the external-storage and "display over other apps" permissions (resolved config checked: only Internet and Vibrate remain). **Still to check on a phone:** document upload in a `preview` build.

## Listing copy

Name under the icon: `Tomo`. Listing title: `Tomo: The Travel Partner`.

**Name check, 2026-12-06 (web search only, not a legal check):** several apps use the same or a similar name: Tomo Japan (a Japan travel guide, App Store), "Tomo: Plan, Run, Friend" (App Store), Viatomo (a group trip planner, Google Play) and Tabitomo (a travel app for Japan, the US and Mexico). `com.tomo.travel` had no Google Play page. Trademark registers have **not** been searched; do that before publishing. The title adds "The Travel Partner" to stand apart, which helps people find the app but gives no trademark rights.

### Google Play

- **App name** (30): `Tomo: The Travel Partner`
- **Short description** (80): `Plan trips together: itinerary, budget, checklist and documents in one place.`
- **Category:** Travel & Local

### Apple App Store

- **Name** (30): `Tomo: The Travel Partner`
- **Subtitle** (30): `Itinerary, budget & documents`
- **Promotional text** (170): `Keep your whole trip in one place: day-by-day plans, spending against your budget, a shared checklist and your travel documents.`
- **Keywords** (100): `travel,trip,planner,itinerary,budget,expenses,checklist,documents,vacation,holiday,group`
- **Category:** Travel

### Full description (both, 4000)

```
Tomo keeps your whole trip in one place.

PLAN THE DAYS
Build a day-by-day itinerary with flights, stays, meals, trains and activities, each with its time. Keep a Plan B note for when things change.

STAY ON BUDGET
Set a budget for each trip, add what you spend, and see how much is left. See your totals across trips too. Split shared costs equally, see who owes whom, and mark when someone has paid back.

DON'T FORGET ANYTHING
Keep a checklist for each trip and tick things off as you go.

KEEP DOCUMENTS HANDY
Upload tickets and bookings as PDFs or photos (up to 10 MB each).

PLAN TOGETHER
Invite fellow travellers with a link. Everyone on the trip sees the same itinerary, expenses, checklist and documents.

Plan a trip anywhere, with budgets in about 30 currencies including INR, USD, EUR, GBP, AED, THB, SGD and JPY.

No ads.
```

Not claimed because it isn't built: unequal splits, paying inside the app, notifications, weather, offline use. Splitting needs its database migration on production before release.

Note on the product itself: About 205 suggested cities (about 105 in India) have their own black-and-white photo from Wikimedia Commons or Unsplash; others share one general travel photo. Typed destinations aren't spell-checked.

## Google Play: Data safety form

**Overview answers:** collects data: yes. Shares data with third parties: no (Supabase is a service provider; trip members see data only because the user invited them; Google sign-in is started by the user). Encrypted in transit: yes. Users can request deletion: yes (in the app, and at the account-deletion web page).

| Data type (Play's names) | What it is in Tomo | Collected | Required or optional | Purposes |
|---|---|---|---|---|
| Personal info: Name | Display name, or Google name | Yes | Required | App functionality, Account management |
| Personal info: Email address | Sign-in | Yes | Required | App functionality, Account management |
| Personal info: User IDs | Account ID | Yes | Required | App functionality, Account management |
| Personal info: Other info | Google profile picture link (Google sign-in only) | Yes | Optional | Account management |
| Financial info: Other financial info | Trip budgets and expenses the user types | Yes | Optional | App functionality |
| Photos and videos: Photos | Profile photo, and photos uploaded as documents | Yes | Optional | App functionality |
| Files and docs | PDFs uploaded as documents | Yes | Optional | App functionality |
| App activity: Other user-generated content | Trips, itinerary, checklist, problem reports | Yes | Optional | App functionality |
| App info and performance: Crash logs | Error type, code, screen, app version (our own database) | Yes | Required | App functionality, Analytics |
| App info and performance: Diagnostics | Refused requests: status and code | Yes | Required | App functionality, Analytics |
| Health and fitness: Health info | Blood group and medical notes, if the user adds them | Yes | Optional | App functionality |

Not collected: location, contacts, messages, audio, calendar, web history, device or advertising IDs, usage analytics.

## Apple: App Privacy answers

All items below are **linked to the user**, **not used for tracking**, purpose **App Functionality**.

| Apple category | Data type | What it is in Tomo |
|---|---|---|
| Contact Info | Name | Display name |
| Contact Info | Email Address | Sign-in |
| Identifiers | User ID | Account ID |
| Financial Info | Other Financial Info | Budgets and expenses |
| User Content | Photos or Videos | Profile photo, and photos uploaded as documents |
| User Content | Other User Content | Trips, itinerary, checklist, uploaded PDFs |
| Other Data | Other Data Types | Google profile picture link |
| Health & Fitness | Health | Blood group and medical notes, if added |
| Diagnostics | Crash Data | Error type, code and screen |
| Diagnostics | Other Diagnostic Data | Refused requests: status and code |

Tracking: **No**. Privacy policy URL: the published `privacy.html`.

Users may upload passport or visa copies (the privacy policy says so). Neither form has a separate "government ID" file type; they're covered by files and photos.

**Before adding a crash-reporting service or analytics**, update both tables and the privacy policy.

## Content rating and audience

- No ads, purchases, gambling, violence or mature content.
- Users can see content added by other members of trips they were invited to; there is no public content, chat or user discovery. Answer the rating questionnaires' interaction questions accordingly.
- Target age: must match the minimum age chosen for the privacy policy.

## App review notes (draft)

> Sign in with the demo account below. It has a sample trip with an itinerary, expenses, a checklist and a document. Account deletion: Profile → Delete account. Invitations: open a trip, then Invite Traveller, to create a link.

## Artwork (needed from you)

| Item | Size / note |
|---|---|
| App icon | **Done** 2026-12-06 (user-supplied artwork, `assets/images/Tomo-iOS-App-Icon-1024.png`; also used to make Play's 512 × 512) |
| Splash image | **Done** 2026-12-06 (the Android foreground mark on the app background) |
| Play feature graphic | 1024 × 500 |
| Phone screenshots | Play: at least 2. Apple: the largest iPhone size it currently requires (check App Store Connect) |
| Support URL and contact email | Apple requires a support URL |

Take screenshots from a real build using a sample account, not real personal data.
