import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import {
  addExpense,
  deleteExpense,
  fetchExpenseFormData,
  updateExpense,
  validateExpenseInput,
  type ExpenseFieldErrors,
  type ExpenseFormSource,
  type ExpenseInput,
} from '@/data/expenses';
import { convertToTripMinor } from '@/data/foreignExpense';
import { shares } from '@/data/splits';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { cacheKey, isConnectionError, loadCache, saveCache } from '@/lib/offlineCache';
import { enqueue, newId } from '@/lib/outbox';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { formatMoney, parseAmountToMinor } from '@/lib/money';
import { getSupabaseClient } from '@/lib/supabase/client';
import { localIsoDate } from '@/lib/tripStatus';

import { ExpenseFormScreen } from './ExpenseFormScreen';

// No central device-locale wiring exists yet; 'en-IN' matches every route.
const LOCALE = 'en-IN';

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; source: ExpenseFormSource };

/** Loads once on mount (not on focus), so a background refresh can't overwrite what's being typed. */
export function ExpenseFormContainer({ tripId, expenseId }: { tripId: string; expenseId: string | null }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]/budget', params: { tripId } }));

  useEffect(() => {
    let cancelled = false;
    if (!userId) return;
    // A saved copy lets you add an expense with no connection; it is sent later (src/lib/outbox.ts).
    const saveKey = cacheKey(userId, `expense-form:${tripId}:${expenseId ?? 'new'}`);
    fetchExpenseFormData(getSupabaseClient(), tripId, expenseId, userId)
      .then((source) => {
        if (cancelled) return;
        setState({ status: 'ready', source });
        void saveCache(saveKey, source);
      })
      .catch(async (error) => {
        console.warn('Failed to load expense form:', error);
        const saved = isConnectionError(error) ? await loadCache<ExpenseFormSource>(saveKey) : null;
        if (cancelled) return;
        setState(saved ? { status: 'ready', source: saved.data } : { status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [tripId, expenseId, userId]);

  const title = expenseId ? 'Edit expense' : 'Add an expense';
  if (state.status === 'loading') return <LoadingScreen title={title} testID="expense-form-loading" />;
  if (state.status === 'error') {
    return (
      <ErrorScreen
        title={title}
        message={expenseId ? "Couldn't load this expense." : "Couldn't load this trip."}
        actionLabel="Back"
        onAction={onBack}
        testID="expense-form-load-error"
      />
    );
  }
  // Saving or deleting returns to the trip budget screen, which reloads on focus.
  return <ExpenseForm source={state.source} userId={userId} onBack={onBack} onDone={onBack} />;
}

function ExpenseForm({
  source,
  userId,
  onBack,
  onDone,
}: {
  source: ExpenseFormSource;
  userId: string | null;
  onBack: () => void;
  onDone: () => void;
}) {
  const { trip, existing, people, travellerIds } = source;
  // Only the author edits; the trip's owner can still delete someone else's expense.
  const isAuthor = existing !== null && existing.createdBy === userId;
  const isOwner = trip.ownerId === userId;
  const [input, setInput] = useState<ExpenseInput>(existing?.input ?? { amount: '', description: '', spentOn: localIsoDate() });
  const [fieldErrors, setFieldErrors] = useState<ExpenseFieldErrors | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const set = (patch: Partial<ExpenseInput>) => setInput((prev) => ({ ...prev, ...patch }));

  const split = input.split ?? null;
  const foreignInput = input.foreign ?? null;
  const converted = foreignInput ? convertToTripMinor(input.amount, foreignInput, trip.currency) : null;
  // What the trip is charged: the converted amount when paid in another currency.
  const amount = foreignInput ? converted : parseAmountToMinor(input.amount, trip.currency);
  const shareLabels = new Map(
    split && split.between.length > 0 && amount !== null && amount > 0
      ? [...shares(amount, split.between)].map(([id, minor]) => [id, formatMoney(minor, trip.currency, LOCALE)] as const)
      : [],
  );
  // Nothing to offer on a trip you're alone on, unless this expense is already split.
  const splitFields =
    userId && (people.length > 1 || split)
      ? {
          people,
          value: split,
          shareLabels,
          onToggleSplit: () => set({ split: split ? null : { paidBy: userId, between: travellerIds } }),
          onPaidByChange: (id: string) => split && set({ split: { ...split, paidBy: id } }),
          onToggleMember: (id: string) =>
            split && set({ split: { ...split, between: split.between.includes(id) ? split.between.filter((x) => x !== id) : [...split.between, id] } }),
        }
      : undefined;

  const foreignFields = {
    value: foreignInput,
    onToggle: () => set({ foreign: foreignInput ? null : { currency: trip.currency === 'USD' ? 'EUR' : 'USD', rate: '' } }),
    onCurrencyChange: (currency: string) => foreignInput && set({ foreign: { ...foreignInput, currency } }),
    onRateChange: (rate: string) => foreignInput && set({ foreign: { ...foreignInput, rate } }),
    convertedLabel: converted === null ? null : formatMoney(converted, trip.currency, LOCALE),
  };

  async function onSubmit() {
    if (submitting || deleting) return;
    const errors = validateExpenseInput(input, trip.currency);
    setFieldErrors(errors);
    if (errors) return;

    setSubmitting(true);
    setErrorMessage(null);
    try {
      if (existing) await updateExpense(getSupabaseClient(), existing.id, trip.currency, input);
      else await addExpense(getSupabaseClient(), trip.id, trip.currency, input);
      onDone();
    } catch (error) {
      if (!existing && userId && isConnectionError(error)) {
        // No connection: keep it and send it when back online. It shows on the budget marked as waiting.
        await enqueue(userId, { type: 'expense.add', tripId: trip.id, currency: trip.currency, expenseId: newId(), input });
        onDone();
        return;
      }
      console.warn('Failed to save expense:', error);
      setErrorMessage(existing && isConnectionError(error) ? 'No connection. Editing an expense needs one.' : "Couldn't save this expense. Please try again.");
      setSubmitting(false);
    }
  }

  async function onDelete() {
    if (!existing || submitting || deleting) return;
    setDeleting(true);
    setErrorMessage(null);
    try {
      await deleteExpense(getSupabaseClient(), existing.id);
      onDone();
    } catch (error) {
      console.warn('Failed to delete expense:', error);
      setErrorMessage("Couldn't delete this expense. Please try again.");
      setDeleting(false);
    }
  }

  return (
    <ExpenseFormScreen
      mode={existing ? (isAuthor ? 'edit' : 'view') : 'add'}
      destination={trip.destination}
      currency={trip.currency}
      amount={input.amount}
      onAmountChange={(amount) => set({ amount })}
      description={input.description}
      onDescriptionChange={(description) => set({ description })}
      spentOn={input.spentOn}
      onSpentOnChange={(spentOn) => set({ spentOn })}
      category={input.category ?? null}
      onCategoryChange={(category) => set({ category })}
      fieldErrors={fieldErrors}
      errorMessage={errorMessage}
      submitting={submitting}
      onSubmit={onSubmit}
      onBack={onBack}
      split={splitFields}
      foreign={foreignFields}
      onInviteFriends={() => router.push({ pathname: '/trips/[tripId]/invite', params: { tripId: trip.id } })}
      onDelete={existing && (isAuthor || isOwner) ? onDelete : undefined}
      deleting={deleting}
    />
  );
}
