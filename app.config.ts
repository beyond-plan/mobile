import type { ExpoConfig } from 'expo/config';

import tokens from './src/theme/tokens.json';

// Android package and iOS bundle identifier. Override with APP_BUNDLE_ID.
const BUNDLE_ID = process.env.APP_BUNDLE_ID ?? 'com.jenny.travel';

// Android permissions the app doesn't need (the document picker needs no storage access). Removed from
// the standalone EAS builds; development builds keep them, since the dev client's overlay uses them.
// User decision 2026-12-04.
const UNNEEDED_ANDROID_PERMISSIONS = [
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
];
const STANDALONE_BUILD = ['preview', 'production'].includes(process.env.EAS_BUILD_PROFILE ?? '');

// Approved Jenny background (dark-theme only), from the single token source.
const BACKGROUND = tokens.colors.background;

const config: ExpoConfig = {
  name: 'Jenny',
  slug: 'jenny',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'jenny',
  userInterfaceStyle: 'dark',
  backgroundColor: BACKGROUND,
  // Temporary placeholder images until Jenny brand assets exist.
  icon: './assets/images/icon.png',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: false, // the design is phone-only (user decision 2026-12-04)
  },
  android: {
    package: BUNDLE_ID,
    blockedPermissions: STANDALONE_BUILD ? UNNEEDED_ANDROID_PERMISSIONS : [],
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
