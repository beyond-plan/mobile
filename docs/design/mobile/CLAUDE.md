# Claude Code instructions — Tomo mobile UI

Before changing any Tomo screen, read `../README.md`, `../design-tokens.md`, `../component-inventory.md`, `../icon-mapping.md`, `../interaction-navigation.md`, `../accessibility-responsive.md`, all relevant files under `../screens/`, and inspect the matching original image under `../references/`.

Rules:

1. Treat supplied screenshots as approved source material. Never redraw, regenerate, crop destructively, recolor, or replace them. They are visual references, not assets to embed as the finished app screen.
2. Implement only explicitly approved scope. The Trip Overview screenshot and display-only screen are now present. Preserve the prototype-only status of its cropped hero image, and do not proceed to F7/F8 without explicit approval.
3. Preserve the frozen dark-only palette, fonts, spacing, and component constraints. No gradients, glassmorphism, decorative artwork, default shadows or new colors beyond those recorded in `../README.md`; the only logo is the user-supplied apple-leaf T logo.
4. Phase 1 bottom navigation is Home / Trips / Budget / Profile. Explore is deferred even though the Itinerary and Budget reference captures show a five-item bar. Do not silently change scope.
5. Use exact Lucide names in `icon-mapping.md`; verify the installed package/API before implementation. This handoff adds no dependency.
6. Where screenshots, written tokens, and explicit decisions conflict, report the conflict before coding. Do not guess unspecified text sizes, interactions, state designs, or content.
7. These are pixel references, not verified 3× exports. Do not claim exact dp measurements can be derived from screenshot pixels without known capture density.

Repository root `CLAUDE.md` and `docs/design/` remain authoritative for project-specific implementation constraints. This file extends them for the mobile UI handoff.

