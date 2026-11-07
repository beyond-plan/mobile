# Accessibility and responsive constraints

## Confirmed constraints
- Reference canvas is 393 × 852 dp, responsive reference only.
- Horizontal screen margin is 20 dp; spacing follows an 8 dp grid.
- Minimum touch target is 48 dp.
- Dark-only approved colors and specified font families/weights are in `design-tokens.json`.

## Implementation guidance
- Respect OS safe areas and home indicator; ensure scroll content can reach the last item above the persistent navigation.
- Pair icons with visible labels where shown. Provide accessible names for icon-only back, notifications, more, and disclosure buttons.
- Financial values and progress rings need a text equivalent; do not communicate a value by color or ring alone.
- Maintain readable contrast using only the approved palette; do not introduce semantic colors.
- Support system text scaling and narrower/wider screens without clipping or relying on the reference screenshot's pixel dimensions.
- Keep interactive hit areas at least 48 × 48 dp, even where visible glyphs are smaller.

Focus order, screen reader announcements for dynamic filters/dates, reduced motion behavior and detailed contrast audit remain to be confirmed against the implemented states and product requirements.
