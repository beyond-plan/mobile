# Component specifications

## Screen shell
- Background `#0D0D0D`; horizontal inset 20 dp; responsive to safe areas and viewport size.
- Keep content scrollable above a persistent bottom navigation area where applicable. Respect device insets; never overlap system status/home indicators.
- Use Manrope 600/700 for titles and prominent money; Inter 400/500/600 for supporting copy and controls.

## Bottom navigation (Phase 1)
- Exactly four destinations: Home, Trips, Budget, Profile.
- Use Lucide `House`, `BriefcaseBusiness`, `Layers2`, and `UserRound` icons respectively (confirm names against installed Lucide version).
- Active state: warm ivory surface `#F3E6DB`, dark text/icon `#111111`. Inactive: transparent/dark surface with white or secondary icon/text.
- 48 dp minimum hit region. Labels remain visible. Explore is deferred; screenshots with five tabs are not Phase 1 scope.

## Summary card
- Use ivory `#F3E6DB` or `#FAF6EE`, dark text `#111111`; standard radius 18 dp.
- Group title/value/indicators with clear hierarchy and separators only where shown.
- Preserve legibility and avoid decorative shadows. Data values shown in screenshots are examples, not required production copy.

## Trip card
- Use `#1A1A1A` with `#333333` divider/border only if needed. Show destination and dates, then only status/progress/budget information present in the relevant screen reference.
- Destination thumbnails in screenshots are destination photography. No corresponding approved source assets were supplied; do not fabricate substitutes or assume licensed assets exist. Keep image slot empty/omitted until approved assets are provided.

## Shortcut tile
- Dark card with an icon well, short title and supporting label, left-aligned; shown as a 2 × 2 grid on Home: Plan a Trip, Itinerary, Expenses, Documents (user decision 2026-12-05, replacing the four ivory tiles in the Home reference).
- Make the entire tile operable with minimum 48 dp target. Route behavior follows existing app architecture and product decisions; do not add flows as part of this asset handoff.

## Budget ring
- Ring communicates the same value as visible percentage and spent label. Provide an accessible text alternative; do not rely on stroke/color alone.
- Use only approved ivory/dark/secondary palette. No extra semantic colors.

## Itinerary day selector and activity
- Day selector: horizontal sequence of day + date cards; selected date shown on ivory surface.
- Timeline activity rows: linked vertical line and nodes, icon well, time, title, optional subtitle, disclosure indicator. Do not infer drag/reorder or edit actions.

## Insight / Plan B banner
- Ivory information banner with icon, title, concise supporting sentence and optional action affordance only when specified.
- Budget Insight and Itinerary Plan B are distinct screen content variants of a shared container; do not imply automated recommendations or additional behaviors without confirmation.
