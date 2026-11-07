# Trip Overview — approved reference supplied; implementation pending

Reference: `../references/02-trip-overview/approved-trip-overview.png` ($dims). The screenshot is preserved as supplied. It establishes this screen's visual composition; the unknown screenshot density means pixel values must not be converted to dp by scaling.

## Visible hierarchy
1. Header with back control, VORA wordmark and more-actions control.
2. Trip Overview title and supporting subtitle.
3. Destination hero with Switzerland, date range, duration and Upcoming pill over a destination photograph.
4. In-trip selector: Overview / Itinerary / Budget / Travellers / Documents; Overview selected.
5. Four quick actions: Add Flight, Add Stay, Add Activity, Invite Traveller.
6. Trip Essentials in a two-column group: Itinerary (12 Activities), Budget (₹1,32,500 / ₹2,40,000), Travellers (4 Members), Documents (6 Items).
7. Trip Checklist with 6 of 8 completed and 75% progress; weather summary shows 12°C, Interlaken, CH.
8. Plan B banner with bad-weather suggestion.
9. Global bottom navigation in the screenshot shows Home / Trips / Budget / Explore / Profile. Phase 1 global navigation remains four tabs Home / Trips / Budget / Profile; Explore is deferred.

## Conflicts and limits to resolve before implementation
- The earlier written Trip Overview outline mentioned summary tiles for days/cities/bookings and a Bookings section. This screenshot instead shows quick actions, Trip Essentials, a checklist/weather card, and Plan B; it does not show those earlier summary tiles or a Bookings section. Treat the screenshot as the approved visual reference and flag this content discrepancy for product review before deciding whether to add omitted content.
- The screenshot's in-trip selector is distinct from the global bottom navigation. Its navigation behavior and destinations have not been specified.
- The hero photograph is embedded in the screenshot, but no standalone image asset or usage rights were supplied. Do not extract or substitute a photo; use the documented missing-image treatment until an approved asset is provided.
- Buttons, cards, counts, checklist behavior, weather source, and Plan B actions are visible, but exact interaction/data behavior is not defined here. Follow existing approved routes/data where present; otherwise leave presentational until approved.
- Screenshot sample values are not production data. Exact sizes remain provisional unless separately measured/approved.

Trip Overview implementation has not started. Follow the repository's explicit milestone approval gates before coding.
