# Trip RSVP: scope

Status: proposed 2026-12-09, waiting for approval. Nothing built, no database change applied.

## The problem

From `market-research.md` (use cases 2 and 4): group trips stall on "is this actually happening?". People join the
invite, then go quiet. The organiser keeps asking in WhatsApp, can't tell who is in, and can't book anything until
they know the head count. Tomo already knows who has *joined*, but joining is not the same as committing.

## What we build

1. **Each traveller answers for themselves**: In, Maybe or Out. Changeable at any time.
2. **Everyone on the trip sees the answers** on the Travellers screen: a small label next to each name, and a
   one-line summary at the top ("3 in, 1 maybe, 2 haven't answered").
3. **Organiser nudge**: the owner sees a "Remind people" button when anyone hasn't answered. It opens the phone's
   share sheet with a ready-written message (trip name, dates, the invite link, the names still to answer). Tomo
   sends nothing itself. No push notifications.
4. **New joiners** start as "hasn't answered". The owner starts as In.

Not in scope: deadlines, auto-removing people who say Out, payment commitments, push or email reminders, per-activity
RSVPs.

## Data model (needs approval before it is applied to dev)

New table `trip_rsvps`: `trip_id`, `user_id`, `answer` (`in` | `maybe` | `out`), `answered_at`. Primary key
(trip_id, user_id), cascade-deleted with the trip. No direct client writes, same pattern as `trip_members`.

- `set_trip_rsvp(p_trip_id, p_answer)`: security definer; caller must be on the trip; upserts their own row only.
- `list_trip_rsvps(p_trip_id)`: security definer; only people on the trip; returns user_id + answer.
- Removing a traveller or leaving deletes that person's row (trigger on `trip_members` delete).
- A separate list function means the existing `list_trip_travellers` and installed app versions are untouched.

Access-check cases to add: non-member can't set or list; member can't set for someone else (the function has no
user argument); invalid answer refused; removed traveller's answer is gone; anon blocked.

## Privacy

An answer is visible only to people on the same trip, same as the traveller list. It is one word per person. Add one
line to the privacy policy and the help text. No new personal data category.

## Screens and design

There is no approved design for this. I would reuse existing components only: a text chip next to each name in
`TravellersScreen`, a three-button row ("I'm in / Maybe / Can't go") above the list for my own answer, and the
existing `Button` for the reminder. Flagging that this is not an approved screen, per CLAUDE.md; you may want to
review the result before it ships.

## Decisions, with my recommendation

1. **Everyone sees everyone's answer?** Yes (a group trip is a group decision; hiding answers defeats the point).
2. **Owner starts as "In"?** Yes, with no prompt.
3. **Can the owner set answers for others?** No. Only you answer for you; the owner can remove someone.
4. **Reminder channel?** Share sheet only (WhatsApp in practice), no push.
5. **Where does my own answer live?** Top of the Travellers screen, plus a one-time prompt right after joining via an
   invite.

## Tests and docs

Data-layer tests, Travellers screen tests (my answer, labels, summary, reminder text, owner-only button), accessibility
audit entries, access-check SQL cases, privacy and help text, STATUS.md line.
