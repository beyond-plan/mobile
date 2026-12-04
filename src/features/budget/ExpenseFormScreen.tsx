import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Button, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft, ArrowRight, Calendar } from '@/components/ui/icons';
import type { ExpenseFieldErrors } from '@/data/expenses';
import { spacing } from '@/theme/tokens';

export type ExpenseFormScreenProps = {
  /** 'view': someone else's expense, opened by the trip's owner (who may delete it but not edit it). */
  mode: 'add' | 'edit' | 'view';
  destination: string;
  /** The trip's currency code, e.g. "INR"; every expense is in it. */
  currency: string;
  amount: string;
  onAmountChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  /** YYYY-MM-DD */
  spentOn: string;
  onSpentOnChange: (value: string) => void;
  fieldErrors: ExpenseFieldErrors | null;
  errorMessage: string | null;
  submitting: boolean;
  onSubmit: () => void;
  onBack: () => void;
  /** Edit mode only. */
  onDelete?: () => void;
  deleting?: boolean;
};

/** Add/edit an expense. Create Trip style, like the activity form (user decision 2026-12-03). */
export function ExpenseFormScreen({
  mode,
  destination,
  currency,
  amount,
  onAmountChange,
  description,
  onDescriptionChange,
  spentOn,
  onSpentOnChange,
  fieldErrors,
  errorMessage,
  submitting,
  onSubmit,
  onBack,
  onDelete,
  deleting = false,
}: ExpenseFormScreenProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const busy = submitting || deleting;
  const viewOnly = mode === 'view';

  return (
    <Screen
      testID="expense-form-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={busy ? undefined : onBack} testID="expense-form-back" />} />}
      footer={
        viewOnly ? undefined : (
          <Button
            label={mode === 'add' ? 'Add expense' : 'Save changes'}
            onPress={onSubmit}
            loading={submitting}
            disabled={deleting}
            radius="full"
            trailingIcon={ArrowRight}
            testID="expense-form-submit"
          />
        )
      }>
      <TitleBlock
        title={mode === 'add' ? 'Add an expense' : viewOnly ? 'Expense' : 'Edit expense'}
        subtitle={
          viewOnly
            ? `Added by another traveller.${onDelete ? ' As the trip’s owner, you can delete it.' : ''}`
            : `For your ${destination} trip.`
        }
      />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="white" testID="expense-form-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <TextField
        label={`Amount (${currency})`}
        labelVariant="labelEmphasis"
        labelTone="white"
        placeholder="e.g. 1500"
        value={amount}
        onChangeText={onAmountChange}
        keyboardType="decimal-pad"
        editable={!busy && !viewOnly}
        error={fieldErrors?.amount}
        testID="expense-form-amount"
      />

      <TextField
        label="What was it for?"
        labelVariant="labelEmphasis"
        labelTone="white"
        placeholder="e.g. Train tickets"
        value={description}
        onChangeText={onDescriptionChange}
        autoCapitalize="sentences"
        editable={!busy && !viewOnly}
        error={fieldErrors?.description}
        testID="expense-form-description"
      />

      <TextField
        label="Date"
        labelVariant="labelEmphasis"
        labelTone="white"
        icon={Calendar}
        placeholder="YYYY-MM-DD"
        value={spentOn}
        onChangeText={onSpentOnChange}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="numbers-and-punctuation"
        editable={!busy && !viewOnly}
        error={fieldErrors?.spentOn}
        testID="expense-form-date"
      />

      {onDelete ? (
        confirmingDelete ? (
          <View style={{ gap: spacing.grid }}>
            <AppText variant="label" tone="white">
              Delete this expense? This can&apos;t be undone.
            </AppText>
            <Button label="Delete expense" variant="dark" onPress={onDelete} loading={deleting} disabled={submitting} testID="expense-form-delete-confirm" />
            <AppText
              variant="label"
              tone="secondary"
              onPress={deleting ? undefined : () => setConfirmingDelete(false)}
              accessibilityRole="button"
              testID="expense-form-delete-cancel">
              Keep it
            </AppText>
          </View>
        ) : (
          <Button label="Delete expense" variant="dark" onPress={() => setConfirmingDelete(true)} disabled={busy} testID="expense-form-delete" />
        )
      ) : null}
    </Screen>
  );
}
