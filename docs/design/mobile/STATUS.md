# Prava implementation status

Last updated: 2026-11-08

## Completed

- F5 foundation: NativeWind 4.2.7 web compatibility spike is the current committed baseline.
- F6: frozen design tokens, approved fonts, shared display components, and temporary design-system gallery are implemented.
- Display-only Home, Itinerary, Budget, and Trip Overview screens are implemented in the Phase 1 four-tab shell (Home / Trips / Budget / Profile).
- Budget status filter is presentational until F7; Itinerary returns to the Trips tab. Trip Overview's in-trip selector (Overview / Itinerary / Budget / Travellers / Documents) is also presentational, fixed to Overview; its destinations are not implemented.
- Trip Overview route: `src/app/(tabs)/trips/[tripId]/index.tsx`, sample fixture only, reachable by trip id but not yet linked from any trip row/card.
- Three Lucide icons were added beyond the original icon-mapping handoff for Trip Overview (`MapPin` for Add Activity, `UserRoundPlus` for Invite Traveller, `CloudSun` for weather) — flagged in `icon-mapping.md` as unconfirmed additions, pending product sign-off.
- The implementation session reported `tsc --noEmit` and `expo lint` passing, with Jest passing all 91 tests across 6 suites after the latest refinements. The 393 dp browser review also reported no clipping. Android device rendering and pixel-exact overlay comparison remain unverified.

## Known limitations

- Android compiles, but no screen has been rendered or visually verified on an Android device or emulator. Do not claim Android UI compatibility as verified.
- The static web export returns 404 when opening a dynamic `/trips/<id>/itinerary` or `/trips/<id>` URL directly. In-app navigation works. This is deferred for follow-up.
- The local Trip Overview page was visually checked in a browser at 393 dp after the latest text and icon refinements. No device rendering or pixel-exact overlay comparison was performed.
- Values in `src/theme/provisional.ts` are provisional and were not measured from screenshot pixels. No screenshot density was known. Trip Overview now has separate provisional hero, quick-action, and compact-card values.
- Standalone destination photography was not supplied. The Trip Overview sample uses `assets/images/switzerland-trip-overview-reference-crop.png`, a user-authorized crop from its reference screenshot for prototype use only; it is not a production photo. Other missing image areas remain plain charcoal.
- No EAS build has been requested or run for this UI milestone.

## Not started

- F7 (Supabase/data integration and real status behavior).
- F8 route-skeleton milestone.
- Wiring Trip Overview's in-trip selector, quick actions, Trip Essentials chevrons, or checklist/weather disclosure to real destinations.
- Linking any trip row/card elsewhere (Home, Budget) to the new Trip Overview route.

Keep milestone approval gates intact. Do not start a later phase or claim unverified Android rendering without explicit authorization and device verification.


