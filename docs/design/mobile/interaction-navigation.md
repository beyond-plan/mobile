# Interaction and navigation guidance

## Approved Phase 1 navigation
- Main tabs: Home, Trips, Listen, Budget, Profile (Listen added 2026-12-24, user decision; it was Home, Trips, Budget, Profile before).
- Explore is explicitly deferred. It appears in two supplied screenshot captures, but these are visual references from an earlier scope. Use the four-tab Home reference and written product decision as the Phase 1 navigation contract.
- Itinerary is reached from Home shortcut and relevant trip context; exact route identifiers are not specified here. Follow existing project routes if present.

## Visible affordances
- Chevron/arrow means a visible forward/disclosure affordance; the destination/content is not specified by this pack.
- Filter chips imply category selection, but selected list behavior and persistence are not defined.
- Day/date cards imply date selection, but effects on activity list are not specified beyond the selected visual state.
- Notification, more-actions, View All, Plan B, trip rows, shortcuts are visible controls. Use existing product behavior if already approved; otherwise request behavior decisions before implementing.

## State design
Selected day/filter/tab states should follow the screenshot and approved ivory palette. Pressed, focused, disabled, loading, empty, error, and accessibility announcement patterns lack approved detailed treatment. Do not invent new colors or visuals; flag gaps for product decision.

## Data
All visible names, dates, amounts, percentages and travel copy in the screenshots are sample presentation data. Connect to approved app data models; do not hardcode screenshot values as production data.
