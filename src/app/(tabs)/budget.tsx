import { router } from 'expo-router';
import { useCallback } from 'react';

import { assembleBudgetProps, fetchBudgetData } from '@/data/budget';
import { BudgetScreen } from '@/features/budget/BudgetScreen';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { localIsoDate } from '@/lib/tripStatus';
import { useFocusLoad } from '@/lib/useFocusLoad';

// No central device-locale wiring exists yet; 'en-IN' matches every other route.
const LOCALE = 'en-IN';

// The status filter stays presentational (no selection, no list filtering); only its counts are real.
export default function BudgetRoute() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  const load = useCallback(async () => {
    const data = await fetchBudgetData(getSupabaseClient(), userId!);
    return assembleBudgetProps(data, LOCALE, localIsoDate());
  }, [userId]);
  const { state, retry } = useFocusLoad(userId ? load : null, "Couldn't load your budget. Please try again.");

  if (state.status === 'loading') return <LoadingScreen title="Budget" testID="budget-loading" />;
  if (state.status === 'error') {
    return <ErrorScreen title="Budget" message={state.message} actionLabel="Try again" onAction={retry} testID="budget-error" />;
  }
  // withAnchor keeps the Trips list beneath the pushed trip screen, as from Home.
  return (
    <BudgetScreen
      {...state.data}
      onOpenTrip={(tripId) => router.push({ pathname: '/trips/[tripId]/budget', params: { tripId } }, { withAnchor: true })}
    />
  );
}
