import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const appVersion = (): string => Constants.expoConfig?.version ?? '0.0.0';

/** e.g. "android 35". */
export const platformLabel = (): string => `${Platform.OS} ${Platform.Version ?? ''}`.trim().slice(0, 40);
