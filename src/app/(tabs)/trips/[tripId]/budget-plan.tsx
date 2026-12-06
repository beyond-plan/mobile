import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { BUDGET_CATEGORIES, planFromInput, planTotal, saveBudgetPlan, suggestPlan, validatePlanInput, type BudgetCategory, type BudgetPlan } from '@/data/budgetPlan';
import { fetchTripBudgetData, type TripBudgetSource } from '@/data/expenses';
import { BudgetPlanScreen } from '@/features/budget/BudgetPlanScreen';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { formatAmountInput } from '@/lib/money';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

// No central device-locale wiring exists yet; 'en-IN' matches every other route.
const LOCALE = 'en-IN';

type Values = Partial<Record<BudgetCategory, string>>;

const toValues = (plan: BudgetPlan, currency: string): Values =>
  Object.fromEntries(BUDGET_CATEGORIES.filter((c) => (plan[c.key] ?? 0) > 0).map((c) => [c.key, formatAmountInput(plan[c.key]!, currency)]));

/** Plan the trip's budget by category. The owner edits; everyone else reads. */
export default function BudgetPlanRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const load = useCallback(() => fetchTripBudgetData(getSupabaseClient(), tripId), [tripId]);
  const { state, retry } = useFocusLoad(tripId ? load : null, "Couldn't load this trip's budget. Please try again.", useCacheKey(`trip:${tripId}:budget`));
  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]/budget', params: { tripId } }));

  if (state.status === 'loading') return <LoadingScreen title="Budget plan" testID="budget-plan-loading" />;
  if (state.status === 'error') return <ErrorScreen title="Budget plan" message={state.message} actionLabel="Try again" onAction={retry} testID="budget-plan-load-error" />;
  // Mounted once the data is here, so typing isn't wiped when the screen reloads on focus.
  return <BudgetPlanEditor source={state.data} onBack={onBack} />;
}

function BudgetPlanEditor({ source, onBack }: { source: TripBudgetSource; onBack: () => void }) {
  const userId = useAuth().session?.user.id ?? null;
  const { trip } = source;
  const [values, setValues] = useState<Values>(() => toValues(source.plan ?? {}, trip.currency));
  const [errors, setErrors] = useState<Values | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function onSave() {
    if (saving) return;
    const invalid = validatePlanInput(values, trip.currency);
    setErrors(invalid);
    if (invalid) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      await saveBudgetPlan(getSupabaseClient(), trip.id, planFromInput(values, trip.currency));
      onBack();
    } catch (e) {
      console.warn('Failed to save the budget plan:', e);
      setErrorMessage("Couldn't save the plan. Please try again.");
      setSaving(false);
    }
  }

  return (
    <BudgetPlanScreen
      locale={LOCALE}
      destination={trip.destination}
      currency={trip.currency}
      totalMinor={trip.budgetAllocatedMinor}
      plannedMinor={planTotal(planFromInput(values, trip.currency))}
      values={values}
      errors={errors}
      canEdit={trip.ownerId === userId}
      saving={saving}
      errorMessage={errorMessage}
      onChange={(category, text) => setValues((prev) => ({ ...prev, [category]: text }))}
      onSuggest={() => {
        setValues(toValues(suggestPlan(trip.budgetAllocatedMinor), trip.currency));
        setErrors(null);
      }}
      onSave={onSave}
      onBack={onBack}
    />
  );
}
