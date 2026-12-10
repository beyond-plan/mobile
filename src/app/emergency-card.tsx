import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform } from 'react-native';

import { countryForDestination } from '@/data/emergencyCard';
import { fetchEmergencyInfo, telLink } from '@/data/emergencyContact';
import { fetchPersonalDocuments, getPersonalDocumentLink, summariseHealth } from '@/data/personalDocuments';
import { fetchProfile } from '@/data/profile';
import { EmergencyCardScreen } from '@/features/emergency/EmergencyCardScreen';
import { loadCardDetails, saveCardDetails, type CardDetails } from '@/lib/emergencyCardStore';
import { listSavedFiles, offlineFilesSupported, openSavedFile, type SavedFiles } from '@/lib/offlineFiles';
import { cacheKey, loadCache, saveCache } from '@/lib/offlineCache';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

/**
 * The emergency card. `tripId` (from Trip Overview) picks that trip's country; opened from Profile there is none.
 * It never waits behind a loading screen: numbers show at once, saved details next, then fresh ones.
 */
export default function EmergencyCardRoute() {
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const { session, initializing } = useAuth();
  const userId = session?.user.id ?? null;
  const [details, setDetails] = useState<CardDetails | null>(null);
  const [tripCountry, setTripCountry] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedFiles, setSavedFiles] = useState<SavedFiles>({});

  const load = useCallback(async (user: string, cancelled: () => boolean) => {
    const saved = await loadCardDetails(user);
    if (saved && !cancelled()) setDetails(saved);
    try {
      const supabase = getSupabaseClient();
      const [profile, info, personal] = await Promise.all([fetchProfile(supabase, user), fetchEmergencyInfo(supabase, user), fetchPersonalDocuments(supabase)]);
      const fresh = { name: profile.displayName, info, health: summariseHealth(personal) };
      if (cancelled()) return;
      setDetails(fresh);
      void saveCardDetails(user, fresh);
    } catch (error) {
      console.warn('Failed to load the emergency card details:', error);
      if (!cancelled() && !saved) setErrorMessage('Your details couldn’t be loaded. The emergency numbers below still work.');
    }
  }, []);

  // On every focus, so changes made under Edit show on return.
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      void load(userId, () => cancelled);
      return () => {
        cancelled = true;
      };
    }, [userId, load]),
  );

  // Health documents kept on this phone open with no signal.
  useFocusEffect(
    useCallback(() => {
      if (!userId || !offlineFilesSupported) return;
      let cancelled = false;
      void listSavedFiles(userId).then((files) => {
        if (!cancelled) setSavedFiles(files);
      });
      return () => {
        cancelled = true;
      };
    }, [userId]),
  );

  async function onOpenHealth(id: string) {
    const doc = details?.health?.find((d) => d.id === id);
    if (!doc) return;
    setErrorMessage(null);
    try {
      const copy = savedFiles[id];
      if (copy) return await openSavedFile(copy);
      // Browsers block tabs opened after a network wait, so on web open it now and point it at the file once the link is ready.
      const webTab = Platform.OS === 'web' ? window.open('', '_blank') : null;
      try {
        const url = await getPersonalDocumentLink(getSupabaseClient(), doc.storagePath);
        if (webTab) webTab.location.href = url;
        else await WebBrowser.openBrowserAsync(url);
      } catch (e) {
        webTab?.close();
        throw e;
      }
    } catch (e) {
      console.warn('Failed to open a health document:', e);
      setErrorMessage('Couldn’t open that document. It needs a connection unless it is saved on this phone (My documents, Save on phone).');
    }
  }

  useEffect(() => {
    if (!userId || !tripId) return;
    let cancelled = false;
    const key = cacheKey(userId, `emergency-card:trip:${tripId}`);
    void (async () => {
      const saved = await loadCache<string>(key);
      if (saved && !cancelled) setTripCountry(countryForDestination(saved.data));
      const { data, error } = await getSupabaseClient().from('trips').select('destination').eq('id', tripId).single();
      if (error || !data || cancelled) return;
      setTripCountry(countryForDestination(data.destination));
      void saveCache(key, data.destination);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, tripId]);

  if (initializing) return null;
  if (!session) return <Redirect href="/sign-in" />;

  return (
    <EmergencyCardScreen
      name={details?.name ?? ''}
      info={details?.info ?? null}
      country={picked ?? tripCountry}
      onCountryChange={setPicked}
      errorMessage={errorMessage}
      health={details?.health ?? []}
      savedHealthIds={new Set(Object.keys(savedFiles))}
      onOpenHealth={onOpenHealth}
      onCall={(phone) => {
        setErrorMessage(null);
        Linking.openURL(telLink(phone)).catch(() => setErrorMessage(`Couldn’t open the phone. Dial ${phone} yourself.`));
      }}
      onEdit={() => router.push('/emergency-contact')}
      onBack={back}
    />
  );
}
