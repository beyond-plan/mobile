# Tomo mobile UI handoff

Claude Code entry point: read this file first, then `CLAUDE.md`, `design-tokens.json`, `component-inventory.md`, `components/`, and `screens/` before implementing any screen.

## Source of truth

The four images in `references/` are the supplied approved visual references. They are preserved PNG originals copied byte-for-byte from conversation attachments. They are the source for visible hierarchy, composition, and component appearance. Written tokens and explicit product decisions define exact values. Flag conflicts rather than silently resolving them.

| Screen | Reference | Source dimensions | Status |
|---|---|---:|---|
| Home | `references/01-home/approved-home.png` | 768 × 1536 px | Approved reference supplied in conversation |
| Trip Overview | `references/02-trip-overview/approved-trip-overview.png` | 887 × 1774 px | Approved reference supplied 2026-11-08; display-only screen implemented (see `STATUS.md`) |
| Itinerary | `references/03-itinerary/approved-itinerary.png` | 887 × 1774 px | Approved reference supplied in conversation |
| Budget | `references/04-budget/approved-budget.png` | 887 × 1774 px | Approved reference supplied in conversation |

No image has been upscaled or redrawn. Source images lack reliable 3× density metadata; do not call them 3× exports. Request original design-tool exports if true 3× assets or exact measurements are needed.

## Product decisions

- Dark-only matte Tomo palette and typography are frozen. See `design-tokens.json` and `design-tokens.md`.
- Reference canvas: 393 × 852 dp; responsive, not a fixed device constraint. 20 dp horizontal margin, 8 dp spacing grid, 18 dp standard card radius, minimum 48 dp touch targets.
- Global bottom navigation was Home / Trips / Budget / Profile in Phase 1; **Listen was added as a fifth tab on 2026-12-24 (user decision): Home / Trips / Listen / Budget / Profile.** Explore is deferred. Explore appears in the supplied screen references; do not implement it in the global Phase 1 bar. The Trip Overview screenshot also shows a separate five-item in-trip selector; see its screen spec and do not conflate it with global navigation.
- No gradients, glassmorphism, decorative artwork, default shadows, unapproved colors, or invented Tomo logo assets.
- Use Lucide outline icons. Exact mappings are in `icon-mapping.md`; verify package exports before coding and do not add dependencies as part of this handoff.

## Files

- `design-tokens.json`, `design-tokens.md`: approved visual tokens and limits.
- `component-inventory.md`, `components/component-specifications.md`: reusable component contracts.
- `icon-mapping.md`: Lucide icon registry and notes about screenshot imagery.
- `screens/`: screen content and layout specifications for all four screens.
- `interaction-navigation.md`: navigation, behavior, and unresolved decisions.
- `asset-naming.md`: asset naming and provenance rules.
- `accessibility-responsive.md`: accessibility and responsive constraints.
- `references/`: original screenshots and provenance.
- `STATUS.md`: implementation status and known limitations.

This design handoff does not itself authorize a new implementation milestone. Follow the repository `CLAUDE.md` approval gates.
