import { Redirect, router } from 'expo-router';
import { useCallback } from 'react';

import { fetchMyDocuments } from '@/data/myDocuments';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { MyDocumentsScreen } from '@/features/profile/MyDocumentsScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

/** Outside the tabs so it opens from Profile; reloads each time it's shown so ticks made on a trip are up to date. */
export default function MyDocumentsRoute() {
  const { session, initializing } = useAuth();
  const userId = session?.user.id ?? null;
  const locale = Intl.DateTimeFormat().resolvedOptions().locale;
  const load = useCallback(() => fetchMyDocuments(getSupabaseClient(), userId!, locale), [userId, locale]);
  const { state, retry } = useFocusLoad(userId ? load : null, "Couldn't load your documents. Please try again.", useCacheKey(`my-documents`));

  if (initializing) return null;
  if (!session) return <Redirect href="/sign-in" />;
  if (state.status === 'loading') return <LoadingScreen title="My documents" testID="my-documents-loading" />;
  if (state.status === 'error') {
    return <ErrorScreen title="My documents" message={state.message} actionLabel="Try again" onAction={retry} testID="my-documents-load-error" />;
  }
  return (
    <MyDocumentsScreen
      trips={state.data}
      onOpenTrip={(tripId) => router.push({ pathname: '/trips/[tripId]/documents', params: { tripId } })}
      onBack={back}
    />
  );
}
