/**
 * The latest settings, readable from any screen. The last copy is kept on the phone so a pause or a forced
 * update still applies with no signal. Not part of the per-person offline cache: it holds nothing personal.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { DEFAULT_SETTINGS, type AppSettings } from '@/data/appSettings';

const KEY = 'tomo.settings.v1';

let current: AppSettings = DEFAULT_SETTINGS;
const listeners = new Set<() => void>();

export function setAppSettings(next: AppSettings): void {
  current = next;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const getAppSettings = () => current;
export const useAppSettings = () => useSyncExternalStore(subscribe, getAppSettings, getAppSettings);

/** Shows the saved copy at once, then the fresh one. A failure keeps whatever we have. */
export async function refreshAppSettings(fetch: () => Promise<AppSettings>): Promise<void> {
  try {
    if (current === DEFAULT_SETTINGS) {
      const raw = await AsyncStorage.getItem(KEY);
      if (raw) setAppSettings({ ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) });
    }
    const fresh = await fetch();
    setAppSettings(fresh);
    await AsyncStorage.setItem(KEY, JSON.stringify(fresh));
  } catch (error) {
    console.warn("Couldn't read the app settings:", error);
  }
}
