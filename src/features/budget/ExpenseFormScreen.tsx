import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Button, CalendarMonth, Card, DateInput, FilterChips, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft, ArrowRight } from '@/components/ui/icons';
import { BUDGET_CATEGORIES } from '@/data/budgetPlan';
import type { ExpenseFieldErrors } from '@/data/expenses';
import { spacing } from '@/theme/tokens';

import { ForeignFields, type ForeignFieldsProps } from './ForeignFields';
import { SplitFields, type SplitFieldsProps } from './SplitFields';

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
  /** The chosen category key, or null for none. Tapping the chosen one again clears it. Omit onCategoryChange to hide the choice. */
  category?: string | null;
  onCategoryChange?: (value: string | null) => void;
  fieldErrors: ExpenseFieldErrors | null;
  errorMessage: string | null;
  submitting: boolean;
  onSubmit: () => void;
  onBack: () => void;
  /** Paying in another currency. Omit to hide it. */
  foreign?: Omit<ForeignFieldsProps, 'tripCurrency' | 'currencyError' | 'rateError' | 'readOnly'>;
  /** Omit on a trip with nobody to split with. */
  split?: Omit<SplitFieldsProps, 'error'>;
  /** Opens the trip's invite screen; shown where splitting is offered. */
  onInviteFriends?: () => void;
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
  category = null,
  onCategoryChange,
  fieldErrors,
  errorMessage,
  submitting,
  onSubmit,
  onBack,
  split,
  foreign,
  onInviteFriends,
  onDelete,
  deleting = false,
}: ExpenseFormScreenProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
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
            ? `Added by another traveller.${onDelete ? ' As the Trail Captain, you can delete it.' : ''}`
            : `For your ${destination} trip.`
        }
      />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="expense-form-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <TextField
        label={`Amount (${foreign?.value?.currency ?? currency})`}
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

      {foreign ? (
        <ForeignFields {...foreign} tripCurrency={currency} currencyError={fieldErrors?.currency} rateError={fieldErrors?.rate} readOnly={busy || viewOnly} />
      ) : null}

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

      <View style={{ gap: spacing.grid }}>
        <DateInput
          label="Date"
          value={spentOn}
          open={dateOpen}
          onToggle={busy || viewOnly ? undefined : () => setDateOpen((open) => !open)}
          error={fieldErrors?.spentOn}
          testID="expense-form-date"
        />
        {dateOpen && !busy && !viewOnly ? (
          <CalendarMonth
            value={spentOn}
            onSelect={(day) => {
              onSpentOnChange(day);
              setDateOpen(false);
            }}
            testID="expense-form-calendar"
          />
        ) : null}
      </View>

      {onCategoryChange ? (
        <View style={{ gap: spacing.grid }}>
          <AppText variant="labelEmphasis">Category (optional)</AppText>
          <FilterChips
            options={BUDGET_CATEGORIES.map((c) => ({ key: c.key, label: c.label }))}
            value={(category ?? '') as (typeof BUDGET_CATEGORIES)[number]['key']}
            onChange={busy || viewOnly ? undefined : (key) => onCategoryChange(key === category ? null : key)}
            accessibilityLabel="Expense category"
          />
        </View>
      ) : null}

      {split ? <SplitFields {...split} error={fieldErrors?.split} readOnly={busy || viewOnly} /> : null}

      {onInviteFriends && !viewOnly ? (
        split ? (
          <AppText variant="labelEmphasis" tone="ivory" onPress={busy ? undefined : onInviteFriends} accessibilityRole="button" accessibilityLabel="Invite more friends to this trip" testID="expense-form-invite">
            Invite more friends
          </AppText>
        ) : (
          <Card surface="dark" style={{ padding: spacing.screenMargin }}>
            <View style={{ gap: spacing.grid }}>
              <AppText variant="heading">Splitting with friends?</AppText>
              <AppText variant="label" tone="secondary">
                Invite them to this trip first. Then you can split any expense between you.
              </AppText>
              <Button label="Invite friends" variant="dark" onPress={onInviteFriends} disabled={busy} testID="expense-form-invite" />
            </View>
          </Card>
        )
      ) : null}

      {onDelete ? (
        confirmingDelete ? (
          <View style={{ gap: spacing.grid }}>
            <AppText variant="label" tone="white">
              Delete this expense? This can&apos;t be undone.
            </AppText>
            <Button label="Delete expense" variant="danger" onPress={onDelete} loading={deleting} disabled={submitting} testID="expense-form-delete-confirm" />
            <AppText
              variant="labelEmphasis"
              tone="ivory"
              onPress={deleting ? undefined : () => setConfirmingDelete(false)}
              accessibilityRole="button"
              testID="expense-form-delete-cancel">
              Keep it
            </AppText>
          </View>
        ) : (
          <Button label="Delete expense" variant="danger" onPress={() => setConfirmingDelete(true)} disabled={busy} testID="expense-form-delete" />
        )
      ) : null}
    </Screen>
  );
}
