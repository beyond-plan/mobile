## VORA design references

Before implementing or modifying any VORA screen, read `docs/design/README.md`, `docs/design/design-system.md`, and `docs/design/references/README.md`. The approved original screenshots in `docs/design/mobile/references/` are the visual source of truth for layout and hierarchy; written tokens govern exact values. Reuse the documented components and tokens; do not redesign or fabricate approved screens. If a reference, measurement, or interaction decision is missing or conflicts with another source, flag it and ask before proceeding.

Reference inventory: approved screenshots are present for Home, Trip Overview, Itinerary and Budget. The Trip Overview screen is not implemented; its screenshot was supplied on 2026-11-08. Do not derive dp measurements by scaling screenshots with unknown pixel density.

Work is gated: the user started F6 (tokens, fonts, shared components). Each later step (Home, Itinerary and Budget screens; F7; F8) starts only after the user explicitly approves it.

## VORA mobile design handoff

Before implementing or modifying a VORA mobile screen, read `docs/design/mobile/README.md` and follow its linked specifications and approved references. The handoff freezes the dark-only palette and component direction. Do not redesign approved screens, fabricate missing Trip Overview artwork, create a VORA logo asset, or implement Explore in Phase 1. The Trip Overview reference is now present. Follow the milestone approval gate before implementing it; this handoff does not itself authorize starting a new milestone.


