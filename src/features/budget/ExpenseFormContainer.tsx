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
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { localIsoDate } from '@/lib/tripStatus';

import { ExpenseFormScreen } from './ExpenseFormScreen';

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; source: ExpenseFormSource };

/** Loads once on mount (not on focus), so a background refresh can't overwrite what's being typed. */
export function ExpenseFormContainer({ tripId, expenseId }: { tripId: string; expenseId: string | null }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]/budget', params: { tripId } }));

  useEffect(() => {
    let cancelled = false;
    fetchExpenseFormData(getSupabaseClient(), tripId, expenseId)
      .then((source) => {
        if (!cancelled) setState({ status: 'ready', source });
      })
      .catch((error) => {
        console.warn('Failed to load expense form:', error);
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [tripId, expenseId]);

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
  const { trip, existing } = source;
  // Only the author edits; the trip's owner can still delete someone else's expense.
  const isAuthor = existing !== null && existing.createdBy === userId;
  const isOwner = trip.ownerId === userId;
  const [input, setInput] = useState<ExpenseInput>(existing?.input ?? { amount: '', description: '', spentOn: localIsoDate() });
  const [fieldErrors, setFieldErrors] = useState<ExpenseFieldErrors | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const set = (patch: Partial<ExpenseInput>) => setInput((prev) => ({ ...prev, ...patch }));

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
      console.warn('Failed to save expense:', error);
      setErrorMessage("Couldn't save this expense. Please try again.");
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
      fieldErrors={fieldErrors}
      errorMessage={errorMessage}
      submitting={submitting}
      onSubmit={onSubmit}
      onBack={onBack}
      onDelete={existing && (isAuthor || isOwner) ? onDelete : undefined}
      deleting={deleting}
    />
  );
}
