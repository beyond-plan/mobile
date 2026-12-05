import { View } from 'react-native';

import { AppText, Button, Card, IconButton, ProgressBar, Screen, ScreenHeader, SectionHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { formatMoney, percentFloor } from '@/lib/money';
import { spacing } from '@/theme/tokens';

export type TripBudgetExpense = {
  id: string;
  description: string;
  /** Display date, e.g. "Jun 10". */
  dateLabel: string;
  amountMinor: number;
  /** How many share it; 0 or omitted when not split. */
  splitCount?: number;
  /** Opens for its author (to edit) and for the trip's owner (to delete); others only see it. */
  canOpen: boolean;
};

export type TripBudgetScreenProps = {
  locale: string;
  destination: string;
  currency: string;
  allocatedMinor: number;
  spentMinor: number;
  /** Newest first. */
  expenses: readonly TripBudgetExpense[];
  onBack: () => void;
  onAddExpense: () => void;
  onOpenExpense: (expenseId: string) => void;
  /** Who owes whom. Omit when there's nobody to split with. */
  onOpenBalances?: () => void;
  /** Budget editing; omit to hide "Edit budget" (only the trip owner may change it). */
  budgetEdit?: {
    editing: boolean;
    draft: string;
    error: string | null;
    saving: boolean;
    onStart: () => void;
    onDraftChange: (value: string) => void;
    onSave: () => void;
    onCancel: () => void;
  };
};

/**
 * A trip's budget and expenses. No approved design exists; built from existing components in the
 * Create Trip style (user decision 2026-12-03). "Spent" is the sum of the trip's expenses.
 */
export function TripBudgetScreen({
  locale,
  destination,
  currency,
  allocatedMinor,
  spentMinor,
  expenses,
  onBack,
  onAddExpense,
  onOpenExpense,
  onOpenBalances,
  budgetEdit,
}: TripBudgetScreenProps) {
  const fmt = (minor: number) => formatMoney(minor, currency, locale);
  const pct = percentFloor(spentMinor, allocatedMinor);

  return (
    <Screen
      testID="trip-budget-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="trip-budget-back" />} />}>
      <TitleBlock title="Trip budget" subtitle={`Your ${destination} trip.`} />

      <Card surface="dark" testID="trip-budget-summary">
        <View style={{ gap: spacing.grid }}>
          <AppText variant="label" tone="secondary">
            Spent
          </AppText>
          <AppText variant="figure" testID="trip-budget-spent">
            {fmt(spentMinor)}
          </AppText>
          {allocatedMinor > 0 ? (
            <>
              <ProgressBar
                value={spentMinor / allocatedMinor}
                accessibilityLabel={`${fmt(spentMinor)} spent of ${fmt(allocatedMinor)}, ${pct} percent`}
              />
              <AppText variant="caption" tone="secondary" testID="trip-budget-of">
                of {fmt(allocatedMinor)} budget · {pct}% used
              </AppText>
            </>
          ) : (
            <AppText variant="caption" tone="secondary" testID="trip-budget-of">
              No budget set yet.
            </AppText>
          )}
        </View>
      </Card>

      {budgetEdit ? (
        budgetEdit.editing ? (
          <View style={{ gap: spacing.grid }}>
            <TextField
              label={`Total budget (${currency})`}
              labelVariant="labelEmphasis"
              labelTone="white"
              placeholder="e.g. 50000"
              value={budgetEdit.draft}
              onChangeText={budgetEdit.onDraftChange}
              keyboardType="decimal-pad"
              editable={!budgetEdit.saving}
              error={budgetEdit.error ?? undefined}
              testID="trip-budget-input"
            />
            <Button label="Save budget" onPress={budgetEdit.onSave} loading={budgetEdit.saving} testID="trip-budget-save" />
            <AppText
              variant="label"
              tone="secondary"
              onPress={budgetEdit.saving ? undefined : budgetEdit.onCancel}
              accessibilityRole="button"
              testID="trip-budget-cancel">
              Cancel
            </AppText>
          </View>
        ) : (
          <AppText variant="label" tone="secondary" onPress={budgetEdit.onStart} accessibilityRole="button" testID="trip-budget-edit">
            Edit budget
          </AppText>
        )
      ) : null}

      {onOpenBalances ? <Button label="Balances: who owes whom" variant="dark" onPress={onOpenBalances} testID="trip-budget-balances" /> : null}

      <View style={{ gap: spacing.grid }}>
        <SectionHeader title="Expenses" />
        {expenses.length === 0 ? (
          // Empty state is undesigned: plain secondary text only.
          <AppText variant="label" tone="secondary" testID="trip-budget-no-expenses">
            No expenses yet.
          </AppText>
        ) : (
          expenses.map((e) => (
            <Card
              key={e.id}
              surface="dark"
              onPress={e.canOpen ? () => onOpenExpense(e.id) : undefined}
              accessibilityLabel={`${e.description}, ${e.dateLabel}, ${fmt(e.amountMinor)}`}
              testID={`trip-budget-expense-${e.id}`}>
              <View className="flex-row items-center" style={{ gap: spacing.grid }}>
                <View className="flex-1">
                  <AppText variant="body" numberOfLines={2}>
                    {e.description}
                  </AppText>
                  <AppText variant="caption" tone="secondary">
                    {e.dateLabel}
                    {e.splitCount ? ` · Split between ${e.splitCount}` : ''}
                  </AppText>
                </View>
                <AppText variant="labelEmphasis">{fmt(e.amountMinor)}</AppText>
              </View>
            </Card>
          ))
        )}
      </View>

      <Button label="Add expense" variant="dark" onPress={onAddExpense} testID="trip-budget-add-expense" />
    </Screen>
  );
}
