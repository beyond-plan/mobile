import { DarkTheme, type Theme } from 'expo-router';

import { colors, fonts } from './tokens';

/**
 * Navigation theme built only from approved tokens (dark-only). Replaces React Navigation's default
 * DarkTheme colours, which are not Prava tokens. Font weights map to the loaded families.
 */
export const navigationTheme: Theme = {
  ...DarkTheme,
  dark: true,
  colors: {
    primary: colors.ivoryPrimary,
    background: colors.background,
    card: colors.background,
    text: colors.white,
    border: colors.border,
    notification: colors.ivoryPrimary,
  },
  fonts: {
    regular: { fontFamily: fonts.interRegular, fontWeight: '400' },
    medium: { fontFamily: fonts.interMedium, fontWeight: '500' },
    bold: { fontFamily: fonts.manropeSemiBold, fontWeight: '600' },
    heavy: { fontFamily: fonts.manropeBold, fontWeight: '700' },
  },
};
