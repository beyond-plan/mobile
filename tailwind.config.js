const tokens = require('./src/theme/tokens.json');

const px = (n) => `${n}px`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // Jenny is dark-theme only and uses no dark: variants. 'class' (instead of the default 'media')
  // avoids a NativeWind 4.2.7 web runtime error ("Cannot manually set color scheme, as dark mode
  // is type 'media'") thrown when stylesheets are injected into <head> in dev.
  darkMode: 'class',
  theme: {
    // Replaces Tailwind's default palette: only the approved Jenny colours exist as classes.
    colors: {
      transparent: 'transparent',
      background: tokens.colors.background,
      card: tokens.colors.card,
      'ivory-primary': tokens.colors.ivoryPrimary,
      'ivory-secondary': tokens.colors.ivorySecondary,
      white: tokens.colors.white,
      dark: tokens.colors.darkText,
      secondary: tokens.colors.secondaryText,
      border: tokens.colors.border,
      positive: tokens.colors.positive,
      negative: tokens.colors.negative,
    },
    fontFamily: {
      'manrope-semibold': [tokens.fonts.manropeSemiBold],
      'manrope-bold': [tokens.fonts.manropeBold],
      inter: [tokens.fonts.interRegular],
      'inter-medium': [tokens.fonts.interMedium],
      'inter-semibold': [tokens.fonts.interSemiBold],
    },
    extend: {
      spacing: {
        screen: px(tokens.spacing.horizontalMarginDp),
        touch: px(tokens.spacing.minimumTouchTargetDp),
      },
      minHeight: { touch: px(tokens.spacing.minimumTouchTargetDp) },
      minWidth: { touch: px(tokens.spacing.minimumTouchTargetDp) },
      borderRadius: { card: px(tokens.radius.standardCardDp) },
    },
  },
  plugins: [],
};
