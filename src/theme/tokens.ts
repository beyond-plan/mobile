// Approved Jenny design tokens (typed). Values live in tokens.json, which mirrors
// docs/design/mobile/design-tokens.json. Do not add colours here without explicit approval.
import raw from './tokens.json';

export const colors = {
  background: raw.colors.background,
  card: raw.colors.card,
  ivoryPrimary: raw.colors.ivoryPrimary,
  ivorySecondary: raw.colors.ivorySecondary,
  white: raw.colors.white,
  darkText: raw.colors.darkText,
  secondaryText: raw.colors.secondaryText,
  border: raw.colors.border,
  /** Meaning only (user decision 2026-12-05): money gained or owed to you / money owed, over budget, errors, delete. */
  positive: raw.colors.positive,
  negative: raw.colors.negative,
} as const;

export type ColorToken = keyof typeof colors;

export const spacing = {
  grid: raw.spacing.gridDp,
  screenMargin: raw.spacing.horizontalMarginDp,
  touchTarget: raw.spacing.minimumTouchTargetDp,
} as const;

export const radius = {
  card: raw.radius.standardCardDp,
} as const;

/**
 * Font family names as registered by @expo-google-fonts. Only these five weights are loaded.
 * Manrope 600/700: headings, section titles, financial figures. Inter 400/500/600: body, labels, controls.
 */
export const fonts = {
  manropeSemiBold: raw.fonts.manropeSemiBold,
  manropeBold: raw.fonts.manropeBold,
  interRegular: raw.fonts.interRegular,
  interMedium: raw.fonts.interMedium,
  interSemiBold: raw.fonts.interSemiBold,
} as const;

export type FontToken = keyof typeof fonts;
