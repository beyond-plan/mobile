import { useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { fetchAppSettings } from '@/data/appSettings';
import { sendErrorRecord } from '@/data/support';
import { appVersion, platformLabel } from '@/lib/appInfo';
import { refreshAppSettings } from '@/lib/appSettingsStore';
import { noteCrash, setCurrentScreen, setErrorSink } from '@/lib/errorLog';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { hasSupabaseEnv } from '@/lib/supabase/env';

type Handler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsLike = { getGlobalHandler: () => Handler; setGlobalHandler: (handler: Handler) => void };

/** Catches errors nothing else did, then lets the normal handling carry on. */
function watchCrashes(): () => void {
  if (Platform.OS === 'web') {
    const onError = (event: ErrorEvent) => noteCrash(event.error);
    window.addEventListener('error', onError);
    return () => window.removeEventListener('error', onError);
  }
  const utils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (!utils) return () => {};
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    noteCrash(error);
    previous(error, isFatal);
  });
  return () => utils.setGlobalHandler(previous);
}

/** Renders nothing: keeps the settings fresh and gives the error log somewhere to send. */
export function AppServices() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const screen = useSegments().join('/') || 'home';

  useEffect(() => setCurrentScreen(screen), [screen]);

  useEffect(() => watchCrashes(), []);

  // Only signed-in people can record errors.
  useEffect(() => {
    // No clean-up on purpose: if the whole app crashes, this component goes before the crash is noted.
    setErrorSink(
      userId && hasSupabaseEnv() ? (record) => sendErrorRecord(getSupabaseClient(), record, { appVersion: appVersion(), platform: platformLabel() }) : null,
    );
  }, [userId]);

  useEffect(() => {
    if (!hasSupabaseEnv()) return;
    const refresh = () => void refreshAppSettings(() => fetchAppSettings(getSupabaseClient()));
    refresh();
    const listener = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => listener.remove();
  }, []);

  return null;
}
