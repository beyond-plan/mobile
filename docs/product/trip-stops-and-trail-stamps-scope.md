# Trip stops and Trail Stamps (scope)

Status: proposed 2026-12-14, decisions taken the same day (all recommendations accepted). **Phase 1a built and applied to dev 2026-12-14** (stops, Create and Edit trip, card names; access check 396 checks, 0 failing). **Phase 1b built 2026-12-14** (nights per city and the Itinerary day label); migration `20261226000000_trip_stop_nights.sql` applied to dev (access check 400 checks, 0 failing). **Phase 2 (Trail Stamps page) built 2026-12-14**, no database change. **Phase 3 (Add a place I've been) built 2026-12-14**; migration `20261227000000_visited_places.sql` applied to dev (access check 416 checks, 0 failing). Phase 4 not started.

## The problem

A trip to Vietnam is not a trip to one city. Someone visiting Hanoi, Hoi An and Da Nang would not make three trips, but
today a trip has exactly one destination, so they must either type "Vietnam" (and get the general photo and checklist) or
pick one city (and lose the others). People also have no place to see where they have been: Profile shows a count of
"places", which is only the number of different destination texts.

Decision, 2026-12-14: **one trip per country, with the cities inside it.** Visiting several countries means several
trips. Separately: a dedicated page that shows the countries and cities a person has travelled.

## Part 1: Trip stops

### What we build

1. **A trip has a country and an ordered list of cities ("stops").** Vietnam is the trip; Hanoi, Hoi An and Da Nang are
   its stops. A single-city trip is one stop, and looks and works as it does today.
2. **Create Trip:** choose the destination as today (search suggestions or typed). A small "Add another city" link under
   it, closed by default, adds more as removable chips, in order. The first stop is the trip's headline.
3. **Country first, when it isn't known.** A typed place Tomo doesn't recognise asks one question, "Which country?"
   (a searchable list), so the checklist, visa hints and the Trail Stamps page always have a country.
4. **A stop may be in another country.** The screen assumes one country and doesn't offer it up front, but a stop in a
   different country is allowed (Europe trips such as Paris, Rome and Barcelona are natural). Everything keys off each
   stop's own country, so nothing breaks.
5. **Names on cards:** "Vietnam" when the trip has several cities in one country; the city name for a single stop;
   "Vietnam + 1 more country" when stops span countries. The photo comes from the first stop (or the country if the
   first stop has none).
6. **Itinerary:** each day shows the city it falls in ("Day 4 · Hoi An") when the trip has more than one stop. Stops have
   an order and optional nights; the days of each stop are worked out from those, and the person can override a day.
   A trip with one stop shows no extra label.
7. **Edit trip:** the same list, editable by the Trail Captain. Removing a stop doesn't delete its activities; they stay
   on their day.
8. **Existing trips** each get one stop built from their current destination text (country from the destination list;
   unknown places get the "Which country?" question the next time the Trail Captain opens the trip).

Not in scope: per-traveller routes (one person going to a different city), travel-time or route calculation, a route
map, stop-level budgets.

### Effect on other features

- **Ready to go checklist, emergency card, visa hints:** use the trip's first stop's country; when stops span countries,
  the checklist merges the countries and a visa hint is shown per country, using the days between its stops (needs the
  stop dates). Same-country trips (most trips) keep today's behaviour exactly.
- **Profile stats:** "places" becomes "cities" (distinct stops) and a new "countries" figure; both come from the same
  data as Trail Stamps.
- **Invites, Home and Trips cards, Trip Overview:** show the new headline name; nothing else changes. The trip's
  `destination` text stays and holds the headline, so installed app versions keep working.

### Data model (needs approval before it is applied to dev)

- New table `trip_stops`: `id`, `trip_id` (cascade-deleted with the trip), `position` (order), `city text` (the place
  as shown), `country_code text` (two-letter ISO code), `starts_on date`, `ends_on date` (both optional, inside the
  trip's dates), `created_at`. Unique (trip_id, position).
- Row security: people on the trip read; the Trail Captain adds, edits and removes (same rule as editing a trip). No
  access for anyone else.
- A country list (about 195 names with ISO codes and flags) kept in the app as content, plus the country in
  `destinations.ts` mapped to codes. No new service.
- Backfill: one stop per existing trip, from `trips.destination` where the destination list knows the place; the rest get
  a stop with an empty country that the app asks about.

Access-check cases: non-members and anon can't read or write stops; a traveller who isn't the Trail Captain can't change
them; a stop outside the trip's dates is refused; stops disappear with the trip.

## Part 2: Trail Stamps (the "countries I have travelled" page)

Name decided: **Trail Stamps**, one stamp per country (it echoes "Trail Captain", and "Passport" is already used for the
passport details screen).

### Where it lives

A card on Profile, "Trail Stamps · 5 countries", opens the page. No new tab, so nothing gets more crowded.

### What it shows (sketch, no approved design; flagged for your review)

```
 Trail Stamps
 5 countries · 14 cities · 3% of the world        ← one header line

 [ 🇻🇳  Vietnam              2026 ]               ← country card: flag, photo, year
 [  photo of Hanoi, colour       ]
 [  Hanoi · Hoi An · Da Nang      ]                ← the cities as chips

 [ 🇹🇭  Thailand             2025 ]
 ...

 Up next                                            ← planned trips, dimmed
 [ 🇯🇵  Japan   Mar 2027  ]

 ( Add a place I've been )                          ← manual entry button
```

- **Counts only places already visited:** a trip counts once its end date has passed (the same rule as past-trip
  photos). Trips still ahead show dimmed under "Up next".
- **Flags** are emoji, which work on Android and iPhone, so no artwork is needed. Photos come from the existing
  destination photos (colour); a country with no photo uses the general one.
- **Percent of the world:** countries visited out of 195, rounded down; shown only from one country on.
- **Order:** most recent first. Tapping a card opens its trips.

### Add a place I've been

So the page isn't empty for a new user, a person can add countries and cities from before they used Tomo: a country
(searchable list), optional cities, an optional year. These are shown with a small "Added by you" label and can be edited
or removed. They are private to the person.

### Where the data comes from

- **Automatic:** stops of completed trips the person is on (created or joined). Leaving a trip removes it from their page.
- **Manual:** places added by hand (table below).
- **The same country appearing in both** is shown once, with cities merged and the most recent year.

### Data model (needs approval before it is applied to dev)

- New table `visited_places`: `id`, `user_id`, `country_code`, `city text` (optional), `year smallint` (optional),
  `created_at`. Row security: only the person reads, adds, edits and removes their own. Cascade-deleted with the account.
  A cap of 300 rows per person, enforced by the database.
- Trail Stamps itself needs no table: it is worked out from `trip_stops` and `visited_places`.

Access-check cases: nobody else can read, add, edit or remove someone's places; invalid country codes and the 301st row
are refused; deleting the account removes them.

### Privacy

Everything on the page is the person's own travel history. It is visible only to them. Sharing (a picture or a link) is
a later step with its own switch, off by default. Add a line to the privacy policy (places you add yourself) and note
that completed trips contribute to your own page. Account deletion removes the manual places.

## Later (not in the first version)

- A world map with visited countries highlighted, and a shareable picture of Trail Stamps. Both are bigger design jobs
  and need a map asset decision.
- Sharing the page with other people, behind a switch (default off).

## Phasing

1. **Stops and countries:** the stops table, the country list, Create Trip and Edit Trip changes, the backfill, the
   headline names, the itinerary day labels, and the country uses in the checklist, visa hints and emergency card.
2. **Trail Stamps page:** Profile card, stats, country cards, "Up next".
3. **Add a place I've been.**
4. **Map and share picture:** only if you want them.

Each phase is approved and applied separately. Database changes are shown to you first, as usual.

## Decisions, with my recommendation

1. **One trip per country:** yes (your decision). Stops in another country are allowed but not offered up front.
2. **Stops have order and optional dates.** Dates are optional, because many people don't know them early; the
   itinerary label uses them when present.
3. **Name:** Trail Stamps.
4. **Manual past places in version 1:** yes.
5. **Map and share picture:** later.
6. **Country list:** ISO names and flags kept in the app (about 195 entries), including a few territories people expect
   (for example Hong Kong, as already used in the visa list).

## Tests and docs

Data tests (stop ordering and day labels, backfill from the destination list, headline names, country merging and
"counts once the end date has passed", the 195 percentage, the 300 cap), screen tests (Create Trip chips, the "Which
country?" question, Trail Stamps cards and Up next, manual add and delete), accessibility labels (flags are read as the
country name), access-check SQL, privacy policy and help text, STATUS.md.

## As built in phase 1a (differences from the plan above)

- **Country is stored by name** (for example "Vietnam"), from the app's existing country list (the one the Emergency card and Passport screens use), not as an ISO code. Flag codes are added in phase 2, when Trail Stamps needs them.
- **No backfill.** A trip with no stop rows is treated as one stop, its destination, so existing trips need no data change.
- **`trips.destination` stays the first city** and keeps picking the photo, checklist, visa hint and emergency numbers; the new `trips.destination_label` (for example "Vietnam") is the name shown on the Home, Trips, Trip Overview and Budget cards when there are several cities. Other screens (invite preview, balances, documents) still show the first city.
- **"Which country?" is optional.** It only appears for a place the list doesn't know, and it can be skipped.
- **An extra city the list doesn't know takes the trip's country.** A suggested city in another country keeps its own.
- **Hoi An was added** to the suggested destinations (it was missing).
- **Deferred to phase 1b:** stop dates and the itinerary day labels ("Day 4 · Hoi An"); per-country checklist merging and per-country visa hints for trips that span countries (such trips use the first stop's country for now).

## As built in phase 1b

- **Nights, not dates.** Each city except the last has an optional number of nights (a small minus, the number and a plus, under "How many nights in each?"; it appears once there is a second city). The last city is the rest of the trip. Days are worked out from the trip's start date, so changing the trip's dates moves the days with it.
- **How days map to cities:** a city with N nights covers N days from the day you arrive; the last city covers the rest. Hanoi 3 nights from June 10 means Hanoi on June 10 to 12 and the next city from June 13.
- **Itinerary:** under the day selector, "Day 4 · Hoi An" in ivory. It shows only when the trip has several cities, a start date, and every city but the last has nights. Otherwise nothing changes.
- **Database:** one new optional column `trip_stops.nights` (1 to 365) and the same `set_trip_stops` function accepting it. The older `starts_on` / `ends_on` columns stay but are unused.
- **Still deferred:** per-country checklist merging and per-country visa hints for a trip that spans countries (it uses the first city's country), and a separate "which city" when adding an activity (a new activity just takes its day).

## As built in phase 2

- **Where:** a "Trail Stamps" card on Profile under the numbers (summary line and up to five flags) opens the page (`src/app/trail-stamps.tsx`). No database change: it is worked out from the person's trips and their stops.
- **Counts:** a trip counts once its end date has passed. Each country gets one card (most recent first) with the cities in visit order, the year of the latest trip, and a colour photo (first city with its own photo, else the country's, else the general photo). Tapping opens the trip, or the Trips tab when several trips share the country. Trips still ahead (or with no end date) show under "Up next", earliest first, with month and year.
- **Header line:** "5 countries · 14 cities · 3% of the world". The percent is rounded down and left out below 1% (one country is 0.5%, so it shows from 2 countries). It divides by 195; the country list has 194 of them (North Korea is not in it) plus territories, and territories (for example Hong Kong, Puerto Rico) get a stamp but are not counted in the percent (`src/data/countryCodes.ts`).
- **Cities as a line, not chips** ("Hanoi · Hoi An · Da Nang" on the photo), to keep the Trips card style. A place the list doesn't know and has no country is left off until a country is set (the Trail Captain can set one in Edit trip).
- **Profile numbers:** "Places" became "Countries" and "Cities" (both from finished trips, the same as Trail Stamps), next to Trips and Days away.
- **Flags** are emoji from a country-name to two-letter-code list; places with no flag (Abkhazia, Northern Cyprus, South Ossetia, Transnistria, Akrotiri and Dhekelia) show a stamp without one.
- **Privacy policy:** no change needed yet (only data you already have); phase 3 adds the line about places you add yourself.

## As built in phase 3

- **Table `visited_places`:** country (by name, from the app's list), optional city, optional year (1900 to the current year), private to the person (read, add, change, remove only your own; owner column can't be changed), 300 per person, deleted with the account. No staff access.
- **Page:** a pinned "Add a place I've been" button on Trail Stamps opens a form (country search, city, year). Added places join the same country's stamp (cities merged, newest year) or make their own, labelled "Added by you" when no finished trip is there. A "Places you added" list under the cards has a Remove button on each.
- **Edit:** by removing and adding again (no separate edit form yet).
- **Counts:** they count in the page header and the Profile Countries and Cities numbers. If they can't be read, the page still works from trips.
- **Privacy policy and the Delete account list** now mention them.
