# Jenny mobile design tokens

The eight colors, font families/weights, 393 × 852 dp responsive reference canvas, 20 dp horizontal margin, 8 dp grid, 18 dp standard card radius, 48 dp touch target, and matte dark-only direction are explicitly approved. Exact font sizes, line heights, icon sizes, and per-component dimensions are not supplied; calibrate against the original screenshot in a design tool or request measurements. Do not infer screenshot pixel-to-dp scaling.

| Role | Value |
|---|---|
| Background | `#0D0D0D` |
| Card | `#1A1A1A` |
| Primary ivory | `#F3E6DB` |
| Secondary ivory | `#FAF6EE` |
| White | `#FFFFFF` |
| Dark text | `#111111` |
| Secondary text | `#A5A5A5` |
| Border | `#333333` |

Manrope 600/700 is for headings and financial figures. Inter 400/500/600 is for body, labels, captions, and controls. Dark mode only. Use no added semantic colors or alpha variants without approval. No gradients, glass effects, decorative artwork, or default shadows. Active tab treatment is ivory with dark icon/text; inactive treatment is dark/transparent with light secondary icon/text. See `design-tokens.json` for machine-readable values.

**2026-12-05 (user decisions, redesign):** added positive `#8FBF9F` and negative `#E58B7B`, for meaning only; one fade behind text on photos is allowed.
