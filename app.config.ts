import type { ExpoConfig } from 'expo/config';

import tokens from './src/theme/tokens.json';

// Android package and iOS bundle identifier. Override with APP_BUNDLE_ID.
const BUNDLE_ID = process.env.APP_BUNDLE_ID ?? 'com.tomo.travel';

// Android permissions the app doesn't need (the document picker needs no storage access). Removed from
// the standalone EAS builds; development builds keep them, since the dev client's overlay uses them.
// User decision 2026-12-04.
const UNNEEDED_ANDROID_PERMISSIONS = [
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
];
const STANDALONE_BUILD = ['preview', 'production'].includes(process.env.EAS_BUILD_PROFILE ?? '');

// Approved Tomo background (dark-theme only), from the single token source.
const BACKGROUND = tokens.colors.background;

const config: ExpoConfig = {
  name: 'Tomo',
  slug: 'tomo',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'tomo',
  userInterfaceStyle: 'dark',
  backgroundColor: BACKGROUND,
  // User-supplied Tomo artwork (2026-12-06); see assets/images/README.txt.
  icon: './assets/images/Tomo-iOS-App-Icon-1024.png',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: false, // the design is phone-only (user decision 2026-12-04)
  },
  android: {
    package: BUNDLE_ID,
    blockedPermissions: STANDALONE_BUILD ? UNNEEDED_ANDROID_PERMISSIONS : [],
    adaptiveIcon: {
      backgroundColor: BACKGROUND,
      foregroundImage: './assets/images/Tomo-Android-Foreground-432.png',
      monochromeImage: './assets/images/Tomo-Android-Monochrome-432.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './assets/images/Tomo-iOS-App-Icon-1024.png',
  },
  plugins: [
    'expo-router',
    [
      '@siteed/audio-studio',
      {
        // Listening stops when the app leaves the screen, so no background recording, notifications, phone-state or Bluetooth permissions.
        enableBackgroundAudio: false,
        enableNotifications: false,
        enablePhoneStateHandling: false,
        enableDeviceDetection: false,
        iosConfig: { microphoneUsageDescription: 'Tomo uses the microphone to translate what people around you are saying. Audio is never saved.' },
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/images/Tomo-Android-Foreground-432.png',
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
