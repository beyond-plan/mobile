# Asset naming and provenance

## Directory pattern
`references/{sequence-screen-name}/approved-{screen-name}.png`

Examples: `references/01-home/approved-home.png`, `references/03-itinerary/approved-itinerary.png`.

## Rules
- Preserve original approved exports byte-for-byte. Do not redraw, recolor, compress, crop, or overwrite.
- Record original attachment filename, pixel dimensions, and approval status in `references/README.md`.
- Do not label a copied source as `@3x` unless source density and intended dp canvas are verified. These three attachments contain no reliable density metadata; no artificial upscaled files are included.
- Use descriptive lowercase kebab-case names for documented components and screen specs. Use exact Lucide component names for icons.
- No Prava logo/vector asset is supplied. The wordmark is shown in the screenshot; do not invent a standalone brand asset.
- The approved Trip Overview screenshot is preserved unchanged at `references/02-trip-overview/approved-trip-overview.png`.
- `assets/images/switzerland-trip-overview-reference-crop.png` is a direct crop from that screenshot, authorized by the user on 2026-11-08 for the Trip Overview prototype only. It is not a standalone licensed production photo. Do not use it as a general destination asset or alter the preserved screenshot.

