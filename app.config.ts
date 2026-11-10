import type { ExpoConfig } from 'expo/config';

import tokens from './src/theme/tokens.json';

// Android package and iOS bundle identifier. Override with APP_BUNDLE_ID.
const BUNDLE_ID = process.env.APP_BUNDLE_ID ?? 'com.prava.travel';

// Approved Prava background (dark-theme only), from the single token source.
const BACKGROUND = tokens.colors.background;

const config: ExpoConfig = {
  name: 'Prava',
  slug: 'prava',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'prava',
  userInterfaceStyle: 'dark',
  backgroundColor: BACKGROUND,
  // Temporary placeholder images until Prava brand assets exist.
  icon: './assets/images/icon.png',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: true,
  },
  android: {
    package: BUNDLE_ID,
    adaptiveIcon: {
      backgroundColor: BACKGROUND,
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash-icon.png',
        resizeMode: 'contain',
        backgroundColor: BACKGROUND,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
