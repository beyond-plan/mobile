# Asset naming and provenance

## Directory pattern
`references/{sequence-screen-name}/approved-{screen-name}.png`

Examples: `references/01-home/approved-home.png`, `references/03-itinerary/approved-itinerary.png`.

## Rules
- Preserve original approved exports byte-for-byte. Do not redraw, recolor, compress, crop, or overwrite.
- Record original attachment filename, pixel dimensions, and approval status in `references/README.md`.
- Do not label a copied source as `@3x` unless source density and intended dp canvas are verified. These three attachments contain no reliable density metadata; no artificial upscaled files are included.
- Use descriptive lowercase kebab-case names for documented components and screen specs. Use exact Lucide component names for icons.
- No VORA logo/vector asset is supplied. The wordmark is shown in the screenshot; do not invent a standalone brand asset.
- Trip destination photography shown inside references has no separately supplied image asset/provenance. Do not extract or substitute it without approval and usage rights.
- The approved Trip Overview screenshot is preserved at `references/02-trip-overview/approved-trip-overview.png`; its separate hero photo asset is still unavailable.

