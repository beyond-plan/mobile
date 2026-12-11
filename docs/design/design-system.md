# Tomo design system handoff

Status: decisions transcribed from the Travel App Product Strategy conversation. This document is not a screen specification and does not approve any missing mockup.

## Canvas and layout

- Reference canvas: 393 × 852 dp; use as a responsive reference, not a fixed device constraint.
- Horizontal screen margin: 20 dp.
- Spacing system: 8 dp grid.
- Standard card radius: 18 dp.
- Minimum touch target: 48 dp.
- Matte surfaces; no default shadows, glassmorphism, or decorative gradients.
- Dark theme only.

## Typography

- Manrope 600 and 700: headings, section titles, financial figures.
- Inter 400, 500, and 600: body text, labels, captions, controls.
- Individual sizes and line heights per screen/component have not been specified here; tune only against original approved exports and request clarification where those are unavailable.

## Colour tokens

Only these eight colours are approved. No additional warning/success/semantic colours or opacity variants are approved.

| Token | Value |
|---|---|
| Background | `#0D0D0D` |
| Card | `#1A1A1A` |
| Ivory 1 | `#F3E6DB` |
| Ivory 2 | `#FAF6EE` |
| White | `#FFFFFF` |
| Dark | `#111111` |
| Secondary | `#A5A5A5` |
| Border | `#333333` |

Warning, success, selected, and disabled states must stay within this palette until additional colours are explicitly approved. Exact state treatments remain unspecified.

## Icons and navigation

- Icon set: Lucide outline icons.
- Active navigation: warm ivory surface with dark icon/text.
- Inactive navigation: transparent/dark surface with secondary white/grey icon/text.
- Exact icon names, sizes, and tab-bar dimensions are not specified in the available handoff.

## Interaction and empty states

Pressed, selected, disabled, focused, and empty states should be reusable and use the approved palette. Their exact visual treatment and screen-specific behavior are not defined in the available approved references. Do not infer them; request the source design or a decision.

## Historical F5 implementation measurements (not the F6 screen spec)

A prior F5 web-validation report records implementation checks for 24 px screen padding, 16 px card padding, 12 px card gap, 12/16 px button padding, 1 px borders, and 16/12/6 px radii, plus type sizes 24/16/14 px. These are explicitly test results for an earlier spike, and differ from the later design handoff's 20 dp margin, 8 dp grid, and 18 dp standard card radius. Do not silently treat the F5 spike measurements as approved screen measurements. Flag this discrepancy if it affects implementation and ask which values govern.

## Redesign additions, 2026-12-05 (user decisions)

| Token | Value | Use |
|---|---|---|
| Positive | `#8FBF9F` | Money left or owed to you |
| Negative | `#E58B7B` | Money owed, over budget, errors, delete |

Type steps for redesigned screens: display 34, amount 40, title 24, heading 18, body 16, label 14, caption and overline 12 (nothing smaller). Space between sections 32, within a section 12. Photos are in colour for upcoming and active trips and greyscale for past trips (user decision 2026-12-11; sign-in, intro and the empty Home state stay greyscale), with a fade to the background behind text.
