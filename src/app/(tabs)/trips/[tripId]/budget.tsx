import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { budgetPace, summariseByCategory } from '@/data/budgetPlan';
import { pendingExpenseRow, fetchTripBudgetData, updateTripBudget, validateBudgetAmount } from '@/data/expenses';
import { foreignSummary } from '@/data/foreignExpense';
import { TripBudgetScreen } from '@/features/budget/TripBudgetScreen';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { pendingExpenses } from '@/lib/outbox';
import { usePendingChanges } from '@/lib/outboxStatus';
import { formatShortDate } from '@/lib/dateFormat';
import { formatAmountInput, parseAmountToMinor } from '@/lib/money';
import { localIsoDate } from '@/lib/tripStatus';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

// No central device-locale wiring exists yet; 'en-IN' matches every other route.
const LOCALE = 'en-IN';

/** A trip's budget and expenses. Reloads on focus, so a saved or deleted expense shows straight away. */
export default function TripBudgetRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  const waiting = usePendingChanges();
  const load = useCallback(() => fetchTripBudgetData(getSupabaseClient(), tripId), [tripId]);
  const { state, retry, refresh } = useFocusLoad(tripId ? load : null, "Couldn't load this trip's budget. Please try again.", useCacheKey(`trip:${tripId}:budget`));

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]', params: { tripId } }));

  if (state.status === 'loading') return <LoadingScreen title="Trip budget" testID="trip-budget-loading" />;
  if (state.status === 'error') {
    return <ErrorScreen title="Trip budget" message={state.message} actionLabel="Try again" onAction={retry} testID="trip-budget-error" />;
  }

  const { trip, travellerCount, plan } = state.data;
  // Expenses added offline show straight away, marked, until they are sent.
  const sentIds = new Set(state.data.expenses.map((e) => e.id));
  const unsent = pendingExpenses(tripId, waiting).filter((p) => !sentIds.has(p.expenseId));
  const unsentIds = new Set(unsent.map((p) => p.expenseId));
  const expenses = [...unsent.map((p) => pendingExpenseRow(p, tripId, userId)).reverse(), ...state.data.expenses];
  const canSplit = travellerCount > 1 || expenses.some((e) => e.split_between);

  async function onSaveBudget() {
    if (saving) return;
    const error = validateBudgetAmount(draft, trip.currency);
    setBudgetError(error);
    if (error) return;
    setSaving(true);
    try {
      await updateTripBudget(getSupabaseClient(), trip.id, parseAmountToMinor(draft, trip.currency)!);
      setEditing(false);
      refresh();
    } catch (e) {
      console.warn('Failed to update budget:', e);
      setBudgetError("Couldn't save the budget. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <TripBudgetScreen
      locale={LOCALE}
      destination={trip.destination}
      currency={trip.currency}
      allocatedMinor={trip.budgetAllocatedMinor}
      spentMinor={expenses.reduce((sum, e) => sum + e.amount_minor, 0)}
      expenses={expenses.map((e) => ({
        id: e.id,
        description: e.description,
        dateLabel: formatShortDate(e.spent_on, LOCALE),
        amountMinor: e.amount_minor,
        ...(e.original_amount_minor && e.original_currency && e.exchange_rate
          ? { paidNote: foreignSummary({ originalAmountMinor: e.original_amount_minor, originalCurrency: e.original_currency, exchangeRate: e.exchange_rate }, trip.currency, LOCALE) }
          : {}),
        splitCount: e.split_between?.length ?? 0,
        canOpen: !unsentIds.has(e.id) && (e.created_by === userId || trip.ownerId === userId),
        ...(unsentIds.has(e.id) ? { pending: true } : {}),
      }))}
      onBack={onBack}
      onAddExpense={() => router.push({ pathname: '/trips/[tripId]/expense/new', params: { tripId } })}
      onOpenExpense={(expenseId) => router.push({ pathname: '/trips/[tripId]/expense/[expenseId]', params: { tripId, expenseId } })}
      onOpenPlan={() => router.push({ pathname: '/trips/[tripId]/budget-plan', params: { tripId } })}
      categories={summariseByCategory(expenses, plan ?? {})}
      pace={budgetPace({ budgetMinor: trip.budgetAllocatedMinor, spentMinor: expenses.reduce((sum, e) => sum + e.amount_minor, 0), startDate: trip.startDate, endDate: trip.endDate, today: localIsoDate() })}
      onOpenBalances={canSplit ? () => router.push({ pathname: '/trips/[tripId]/balances', params: { tripId } }) : undefined}
      budgetEdit={
        trip.ownerId === userId
          ? {
              editing,
              draft,
              error: budgetError,
              saving,
              onStart: () => {
                setDraft(trip.budgetAllocatedMinor > 0 ? formatAmountInput(trip.budgetAllocatedMinor, trip.currency) : '');
                setBudgetError(null);
                setEditing(true);
              },
              onDraftChange: setDraft,
              onSave: onSaveBudget,
              onCancel: () => setEditing(false),
            }
          : undefined
      }
    />
  );
}
