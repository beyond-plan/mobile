import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Linking, Share } from 'react-native';

import { telLink } from '@/data/emergencyContact';
import { fetchTravellers, leaveTrip, reminderMessage, removeTraveller, setRsvp, type RsvpAnswer, type Traveller } from '@/data/travellers';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { TravellersScreen } from '@/features/travellers/TravellersScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

// No central device-locale wiring exists yet; 'en-IN' matches every other route.
const LOCALE = 'en-IN';

export default function TravellersRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useAuth().session?.user.id;
  const load = useCallback(() => fetchTravellers(getSupabaseClient(), tripId, userId!, LOCALE), [tripId, userId]);
  const { state, retry, refresh } = useFocusLoad(tripId && userId ? load : null, "Couldn't load this trip's travellers. Please try again.", useCacheKey(`trip:${tripId}:travellers`));
  const [working, setWorking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Guards a second tap landing before the disabled state has rendered.
  const running = useRef(false);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]', params: { tripId } }));

  if (state.status === 'loading') return <LoadingScreen title="Travellers" testID="travellers-loading" />;
  if (state.status === 'error') {
    return <ErrorScreen title="Travellers" message={state.message} actionLabel="Try again" onAction={retry} testID="travellers-load-error" />;
  }

  async function run(action: () => Promise<void>, failure: string, done: () => void) {
    if (running.current) return;
    running.current = true;
    setWorking(true);
    setErrorMessage(null);
    try {
      await action();
      done();
    } catch (error) {
      console.warn(failure, error);
      setErrorMessage(failure);
      // The list may be out of date (e.g. that person already left).
      refresh();
    } finally {
      running.current = false;
      setWorking(false);
    }
  }

  return (
    <TravellersScreen
      {...state.data}
      working={working}
      errorMessage={errorMessage}
      onBack={onBack}
      onCall={(phone) => {
        setErrorMessage(null);
        Linking.openURL(telLink(phone)).catch(() => setErrorMessage("Couldn't open the phone. You can dial the number yourself."));
      }}
      onAnswer={(answer: RsvpAnswer) => run(() => setRsvp(getSupabaseClient(), tripId, answer), "Couldn't save your answer. Please try again.", refresh)}
      onRemind={() => {
        const waiting = state.data.travellers.filter((t) => !t.rsvp).map((t) => t.name);
        Share.share({ message: reminderMessage(state.data.destination, waiting) }).catch((e) => console.warn('Share failed:', e));
      }}
      onInvite={() => router.push({ pathname: '/trips/[tripId]/invite', params: { tripId } })}
      onRemove={(t: Traveller) =>
        run(() => removeTraveller(getSupabaseClient(), tripId, t.id), `Couldn't remove ${t.name}. Please try again.`, refresh)
      }
      onLeave={(newOwnerId) =>
        // The trip is no longer visible afterwards, so go back to the list.
        run(() => leaveTrip(getSupabaseClient(), tripId, newOwnerId), "Couldn't leave this trip. Please try again.", () => router.dismissTo('/trips'))
      }
    />
  );
}
