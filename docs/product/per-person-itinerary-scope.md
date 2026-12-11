# Per-person itinerary: "who's doing what" (scope)

Status: approved, built and applied to the dev database 2026-12-11 (`20261224000000_activity_audience.sql`; access check 383 checks, 0 failing).

## The problem

On a group trip people split up: one dives, one takes a cooking class, two sleep in. Today an itinerary is a single list
that everyone is assumed to follow, so the plan is wrong for someone every day, and the group falls back to WhatsApp to
say who is going where. People still need to see *every* option (they may join later, and they want to know where their
friends are), so hiding what you're not doing is not the answer. The page has to stay calm when a day has many plans.

Decision made 2026-12-11: Tomo will **not** open trips to outside travellers. This scope is only about the people already
on the trip.

## What we build

1. **Each activity has an audience.**
   - **Everyone** (the default, and what every existing activity is): the whole group is assumed to be going.
   - **Optional**: nobody is assumed to be going; people choose. The person who adds it is in automatically.
2. **Every traveller chooses for themselves, with one tap.** On an Everyone activity you can **Skip**; on an Optional
   one you can **Join**. You can change your mind at any time. **Any traveller can do this, not only the trip owner**,
   and nobody (owner included) can choose for someone else.
3. **Everyone on the trip sees who is going** to each activity, as small avatars on the row.
4. **A calmer Itinerary page** (below).
5. **Who is going** is listed on the activity's own page, with Join / Skip there too.

Out of scope for this step: push notifications about changes (the app sends none), budgets per person (decided 2026-12-11: the budget is unchanged by who is going), end times and clash
detection (activities have a start time only), assigning someone else to an activity, a separate "day by person" grid.

## The Itinerary page (design proposal, no approved reference)

Principle: **an activity everyone is going to looks exactly like today.** Extra detail appears only when a plan is
split, so a normal trip is not any busier.

```
 Itinerary
 [ Thu 12 ][ Fri 13 ][ Sat 14 ]          ← day selector, unchanged
 Fri 13 · 5 plans · you're in 3          ← one line of summary
 ( All )  ( Mine )                       ← two filter chips

 08:00  Breakfast at the hotel           ← everyone: unchanged row
 │
 10:00  ── Same time ─────────────────
 │      ● Scuba diving      You · Ravi   [Going ✓]    ← mine: full weight
 │      ○ Cooking class     Meera        [ Join ]     ← not mine: quieter
 │
 13:00  Lunch on the beach               ← everyone
 │
 16:00  ○ Sunset kayak       No one yet   [ Join ]
```

- **Rows I'm going to:** as today, full weight, solid dot. For split plans, my avatar is included.
- **Rows I'm not going to:** one line shorter, secondary text colour, hollow dot, with the avatars of who *is* going and a
  **Join** button. They are still readable and tappable, just quieter, so a long day stays scannable.
- **Same time:** activities that start at the same time and are split sit together under one "Same time" label, so
  parallel choices read as choices instead of a long list.
- **Avatars:** at most three, then "+2". Never shown on Everyone activities when nobody has skipped (no clutter).
- **Mine** chip hides what I'm not going to and shows "Show 3 others" at the bottom. **All** is the default.
- One-line day summary replaces nothing; the existing day budget card and Plan B banner stay where they are.

The activity form gets one control: "Who is this for?" with **Everyone** or **Optional, people choose**. New activities
default to Everyone.

Reuses: Timeline rows, the avatar used on the Travellers screen, `Button`, the chip style used elsewhere in the app. No
new screens, no new tabs. **No approved design exists for this layout; please review the sketch (CLAUDE.md rule).** I won't
invent colours or sizes: all values come from the existing tokens, and anything missing will be flagged.

## Data model (needs approval before it is applied to dev)

- `itinerary_activities.audience text not null default 'everyone' check (audience in ('everyone','optional'))`. Existing
  rows become Everyone, so nothing changes for current trips or installed app versions.
- New table `activity_choices`: `activity_id`, `user_id`, `going boolean`, `chosen_at`; primary key
  (activity_id, user_id); cascade-deleted with the activity. No direct client access, same pattern as `trip_rsvps`.
- `set_activity_choice(p_activity_id, p_going)`: caller must be on the activity's trip; writes **only the caller's own
  row** (no user argument).
- `list_activity_choices(p_trip_id)`: members only; returns activity_id, user_id, going.
- Meaning of a person's state: an explicit row wins; no row means going for Everyone and not going for Optional. So people
  who join the trip later are automatically in the group plans.
- The person who adds an Optional activity gets a going row automatically.
- Switching an activity from Optional to Everyone, or back, **clears its choices** (the app asks first), so old answers
  never mean something different.
- Leaving or being removed from the trip deletes that person's choices (trigger on `trip_members`, same as RSVP).

Access-check cases: non-member and anon blocked for set and list; a member can't set for someone else (no argument to do
it); invalid activity refused; removed traveller's choices gone; audience only accepts the two values; list shows nothing
for other trips.

## Privacy

Who is going where is visible only to people on the same trip, like the traveller list and RSVP answers. No new category
of personal data; one line added to the privacy policy and help text.

## Who can do what, and the name "Trail Captain"

The trip owner is called **Trail Captain** in the app (decided 2026-12-11). This is a wording change only: the database
and code keep "owner". The Trail Captain has no special role in choosing activities. Any traveller can add and edit
activities today (existing rule), and any traveller can join or skip for themselves.

Places that say "owner" today and would change: the Travellers label and the new-owner picker ("Choose the new Trail
Captain", "Make Asha the Trail Captain"), the budget plan subtitle, error messages, the privacy policy and help text.
Nothing else about what the owner can do changes. I would do this rename in the same step so the app never says both.

## Decisions, with my recommendation

1. **Default audience:** Everyone, so a normal trip looks and works as it does today. Yes.
2. **Two audiences, not per-person assignment:** Everyone (skip) and Optional (join). Simpler than "pick the people" for
   every activity. Yes.
3. **Hidden or visible when not going:** always visible, quieter, with a Mine filter. As you asked.
4. **Offline:** the first version needs a connection to join or skip (clear message if there isn't one). Queueing it like
   checklist ticks is possible later. Recommended: online only for now, to keep this small.
5. **Budget:** not part of this. The trip budget works as it does today.
6. **Clash warnings:** not possible without end times; the "Same time" grouping covers the main case.

## Tests and docs

Data tests (state rules, join and skip, later joiner is in group plans, switching audience clears choices), screen tests
(row states, Same time grouping, Mine filter, Join and Skip by a non-owner, avatar overflow), accessibility labels
("Scuba diving, you're going, Ravi is going. Double tap to skip."), access-check SQL, privacy policy and help text,
STATUS.md.

## As built (differences from the sketch above)

- Avatars **and** a count are shown on split plans: up to three faces, then "+2", then "3/5" (people going of people on the trip). Plans the whole group is going to show neither.
- The one-line day summary and the All / Mine chips appear **only on a day that has a split plan**, so a normal day looks exactly as before.
- Skipping an Everyone plan is done on the activity's own page ("Skip this one"), where everyone's state is listed. Rows show **Join** for a plan you skipped or didn't join, and **Going** (tap to skip) for an Optional plan you joined.
- Changing "Who is this for?" on an existing activity shows a warning line ("Saving this clears who has joined or skipped") rather than a pop-up; the database clears the choices when it is saved.
- "Owner" is now **Trail Captain** in the app text, the privacy policy and error messages. The admin portal's staff "Owner" role is a different thing and is unchanged.
