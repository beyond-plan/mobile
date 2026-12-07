import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Linking } from 'react-native';

import { BalancesChangedError, fetchBalances, recordRepayment, undoRepayment } from '@/data/balances';
import { balanceLines, paymentKey } from '@/features/balances/balanceLines';
import { BalancesScreen } from '@/features/balances/BalancesScreen';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

// No central device-locale wiring exists yet; 'en-IN' matches every other route.
const LOCALE = 'en-IN';

export default function BalancesRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useAuth().session?.user.id;
  const load = useCallback(() => fetchBalances(getSupabaseClient(), tripId, userId!), [tripId, userId]);
  const { state, retry, refresh } = useFocusLoad(tripId && userId ? load : null, "Couldn't load the balances. Please try again.", useCacheKey(`trip:${tripId}:balances`));
  const [working, setWorking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Guards a second tap landing before the disabled state has rendered.
  const running = useRef(false);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]/budget', params: { tripId } }));

  if (state.status === 'loading') return <LoadingScreen title="Balances" testID="balances-loading" />;
  if (state.status === 'error') {
    return <ErrorScreen title="Balances" message={state.message} actionLabel="Try again" onAction={retry} testID="balances-load-error" />;
  }
  const { data } = state;

  async function run(action: () => Promise<void>, failure: string) {
    if (running.current) return;
    running.current = true;
    setWorking(true);
    setErrorMessage(null);
    try {
      await action();
    } catch (error) {
      console.warn(failure, error);
      setErrorMessage(error instanceof BalancesChangedError ? error.message : failure);
    } finally {
      refresh();
      running.current = false;
      setWorking(false);
    }
  }

  return (
    <BalancesScreen
      {...balanceLines(data, userId!, LOCALE)}
      working={working}
      errorMessage={errorMessage}
      onBack={onBack}
      onPayUpi={(link) => {
        setErrorMessage(null);
        Linking.openURL(link).catch(() => setErrorMessage('No UPI app was found on this phone. Pay another way, then tap Mark paid.'));
      }}
      onMarkPaid={(key) => {
        const payment = data.payments.find((p) => paymentKey(p) === key);
        if (payment) run(() => recordRepayment(getSupabaseClient(), tripId, userId!, payment), "Couldn't record that. Please try again.");
      }}
      onUndo={(id) => run(() => undoRepayment(getSupabaseClient(), id), "Couldn't remove that record. Please try again.")}
    />
  );
}
