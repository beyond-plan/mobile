# VORA mobile UI handoff

Claude Code entry point: read this file first, then `CLAUDE.md`, `design-tokens.json`, `component-inventory.md`, `components/`, and `screens/` before implementing any screen.

## Source of truth

The three images in `references/` are the supplied approved visual references. They are preserved PNG originals copied byte-for-byte from the current conversation attachments. They are the source for visible hierarchy, composition, and component appearance. Written tokens and explicit product decisions define their exact values. Flag conflicts rather than silently resolving them.

| Screen | Reference | Source dimensions | Status |
|---|---|---:|---|
| Home | `references/01-home/approved-home.png` | 768 × 1536 px | Approved reference supplied in this conversation |
| Itinerary | `references/03-itinerary/approved-itinerary.png` | 887 × 1774 px | Approved reference supplied in this conversation |
| Budget | `references/04-budget/approved-budget.png` | 887 × 1774 px | Approved reference supplied in this conversation |
| Trip Overview | `references/02-trip-overview/MISSING-REFERENCE.md` | — | Screenshot not supplied; do not fabricate |

No image has been upscaled or redrawn. Source images lack reliable pixel-density metadata; do not call them 3× exports. Request original design-tool exports if true 3× assets or exact measurements are needed. Original conversation attachment filenames are recorded in `references/README.md`.

## Product decisions

- Dark-only matte VORA palette and typography are frozen. See `design-tokens.json` and `design-tokens.md`.
- Reference canvas: 393 × 852 dp; responsive, not a fixed device constraint. 20 dp horizontal margin, 8 dp spacing grid, 18 dp standard card radius, minimum 48 dp touch targets.
- Phase 1 bottom navigation is exactly Home / Trips / Budget / Profile. Explore is deferred. The five-tab bars visible in Itinerary and Budget screenshots are historical visual references; do not implement Explore or change product scope. Home shows the approved four-tab Phase 1 navigation.
- No gradients, glassmorphism, decorative artwork, default shadows, unapproved colors, or invented VORA logo assets.
- Use Lucide outline icons. Exact mappings are in `icon-mapping.md`; confirm installed package availability before coding, and do not add dependencies as part of this handoff.

## Files

- `design-tokens.json`, `design-tokens.md`: approved visual tokens and limits.
- `component-inventory.md`, `components/component-specifications.md`: reusable component contracts.
- `icon-mapping.md`: Lucide icon registry and notes about screenshot imagery.
- `screens/`: screen content and layout specifications, including the missing Trip Overview note.
- `interaction-navigation.md`: navigation, behavior, and unresolved decisions.
- `asset-naming.md`: asset naming and provenance rules.
- `accessibility-responsive.md`: accessibility and responsive constraints.
- `references/`: original screenshots and provenance.

This is a design handoff only. It does not authorize F6 implementation or change application source/dependencies.

## Platform verification status

- **Web:** Home, Itinerary, Budget and the F6 component gallery have been rendered and checked in a browser (Expo web dev server and static export).
- **Android:** the app builds (Android bundle exports successfully), but it has **not been rendered or visually verified on a device or emulator**. Do not treat web results or a successful build as evidence of Android visual correctness; verify on Expo Go or a local emulator at a later integrated milestone (no EAS builds for routine testing).
- **iOS:** not tested.

Current implementation status and limitations are recorded in [STATUS.md](STATUS.md).

