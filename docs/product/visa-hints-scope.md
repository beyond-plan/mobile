# Visa and passport hints (scope)

Status: proposed 2026-12-11, waiting for approval. Nothing built, no database change applied.

## The problem

"Do I need a visa, and for how long can I stay?" is the first thing people check when a trip is planned, and it
changes by passport and by length of stay (an Indian passport holder can usually visit Thailand for a short stay without
a visa, and needs one for a long stay). Today Tomo's "Ready to go" list names an official site per country, but it
doesn't know the passport, so it can only say "check what your passport needs".

## What we build

1. **Passport country** on the profile (optional, private). Not "nationality": entry rules follow the passport.
2. **Passport expiry date** (optional, private), for one extra check: many countries want the passport valid for months
   beyond the stay.
3. **An entry hint on the trip's Documents screen** (the visa part of "Ready to go"), for the person's own passport:
   - Length of stay is taken from the trip dates.
   - Examples of what it says, always with the date it was checked and a link to the official site:
     "Usually no visa for stays up to 60 days. Your trip is 20 days." /
     "Your trip (40 days) is longer than the usual 30 days without a visa. A visa is likely needed." /
     "e-Visa, apply online before you fly." / "Visa needed, apply in advance."
   - Passport check: "Your passport expires on Mar 4, 2027, less than 6 months after this trip ends. Many countries
     refuse entry in that case. Check the rule for your destination."
   - If no passport country is set: a prompt to add it in Edit profile. If we have no verified rule for that
     passport and country: the current generic text and official link.
4. Each traveller sees only their own hint. The organiser can't see anyone else's passport details.

It is information to prepare, never a decision: every hint says "Rules change. Check the official site before you
book" and carries the official link.

## Where the rules come from, and who keeps them true

This is the real risk, so it shapes the design:

- **A reviewed table inside the app**, `src/content/visaRules.ts`: one row per passport country and destination
  country: kind (visa-free with a maximum number of days, e-visa, visa on arrival, electronic authorisation, visa
  required), a short condition, the official URL, and the date a person checked it against that official source.
- **Only rows marked verified are shown.** I can draft rows, but a draft is not shown to anyone until a person has
  checked it against the official site and marked it. I won't present my own draft as checked.
- **Starts with Indian passports and about 20 popular destinations** (Thailand, UAE, Singapore, Malaysia, Indonesia,
  Sri Lanka, Nepal, Bhutan, Maldives, Vietnam, Japan, United Kingdom, United States, Schengen countries, Turkey, Egypt,
  Mauritius, Georgia, Hong Kong, Qatar and similar). Everything else keeps today's generic text.
- **Stale rows hide themselves:** a row checked more than 90 days ago is shown as "This may be out of date. Check the
  official site" with no verdict.
- **A switch in the admin portal** (Controls) can turn visa hints off for everyone at once, if a rule changes suddenly
  or a mistake is found. Needs one small database change.
- **An owner for the table.** Someone has to re-check the rows every quarter and when news breaks. Proposed: you (the
  product owner), with a checklist generated from the table (row, official link, last checked).

## Data model (needs approval before it is applied to dev)

- `profiles.passport_country text` and `profiles.passport_expires_on date`, both optional, readable and writable only by
  the person (like the other profile fields; never returned by the traveller list, the emergency functions or the
  admin portal).
- `app_settings.visa_hints_enabled boolean not null default true`, with a Controls switch in the admin portal.

Access-check cases: trip-mates and anon can't read either field; the traveller list still returns neither; staff
functions don't expose them.

## Privacy and legal

- A passport country and expiry date are personal data. They stay private to the person, deleted with the account, and
  are added to the privacy policy.
- Tomo does not give immigration or legal advice and can't promise a rule is current. The wording is cautious ("usually",
  "likely", "check") and **the wording and the disclaimer should be part of the legal review you already have pending.**

## Screens and design

No approved design. Reuse: the Edit profile fields (a country search like the Emergency card's country picker and a
date field), and a card with text and a link in the Documents readiness panel. Flagged per CLAUDE.md for review.

## Decisions, with my recommendation

1. **Field:** "Passport country", not nationality. Yes.
2. **Where rules live:** in-app table for now, with the 90-day expiry and an admin off-switch. Moving it to the server
   later is possible if updates must reach people faster than app updates.
3. **Starting coverage:** Indian passport, about 20 destinations, verified rows only. You (or someone you name) verifies
   the rows against official sites before they go live. I draft them and give you the checklist.
4. **Passport expiry check:** include it, optional.
5. **Where it shows:** only in the trip's Documents, visa part. Not on Home or Trip Overview.
6. **Wording:** "usually", the checked date, and the official link, always.

## Tests and docs

Unit tests for the stay-length logic (exactly the limit, one day over, same-day trips, unknown or unverified or stale
rows, expiry boundary), screen and profile tests, accessibility entries, access-check SQL, privacy policy and help
text, STATUS.md.
