import { View } from 'react-native';

import { AppText, Button, Card, CardList, EmptyState, IconButton, ListRow, PressableOpacity, ProgressBar, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft, Coins, Wallet } from '@/components/ui/icons';
import type { CategoryRow, Pace } from '@/data/budgetPlan';
import { formatMoney, percentFloor } from '@/lib/money';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type TripBudgetExpense = {
  id: string;
  description: string;
  /** Display date, e.g. "Jun 10". */
  dateLabel: string;
  amountMinor: number;
  /** When paid in another currency: what was paid and the rate, e.g. "US$50 · 1 USD = 83.5 INR". */
  paidNote?: string;
  /** Added with no connection and not sent yet. */
  pending?: boolean;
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
  /** Opens the budget plan (by category). Omit to hide the row. */
  onOpenPlan?: () => void;
  /** Spending vs plan per category. Omit or leave empty to hide the section. */
  categories?: readonly CategoryRow[];
  /** How spending is going while the trip is under way. */
  pace?: Pace;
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
 * A trip's budget and expenses, redesigned 2026-12-05: one large "spent" card, the way to balances,
 * then the expenses grouped in one list with "Add expense" pinned at the bottom. "Spent" is the sum of
 * the trip's expenses.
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
  onOpenPlan,
  categories = [],
  pace,
  budgetEdit,
}: TripBudgetScreenProps) {
  const fmt = (minor: number) => formatMoney(minor, currency, locale);
  const pct = percentFloor(spentMinor, allocatedMinor);

  const over = allocatedMinor > 0 && spentMinor > allocatedMinor;

  return (
    <Screen
      testID="trip-budget-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="trip-budget-back" />} />}
      footer={<Button label="Add expense" onPress={onAddExpense} testID="trip-budget-add-expense" />}>
      <TitleBlock title="Trip budget" overline={destination} />

      <Card surface="dark" testID="trip-budget-summary" style={{ padding: spacing.screenMargin }}>
        <View style={{ gap: provisional.layout.group }}>
          <View>
            <AppText variant="overline" tone="secondary">
              Spent
            </AppText>
            <AppText variant="amountHero" testID="trip-budget-spent" adjustsFontSizeToFit numberOfLines={1}>
              {fmt(spentMinor)}
            </AppText>
          </View>
          {allocatedMinor > 0 ? (
            <>
              <ProgressBar
                value={spentMinor / allocatedMinor}
                tone={over ? 'negative' : 'ivory'}
                accessibilityLabel={`${fmt(spentMinor)} spent of ${fmt(allocatedMinor)}, ${pct} percent`}
              />
              <AppText variant="label" tone="secondary" testID="trip-budget-of">
                of {fmt(allocatedMinor)} budget · {pct}% used
              </AppText>
              <AppText variant="heading" tone={over ? 'negative' : 'positive'}>
                {over ? `${fmt(spentMinor - allocatedMinor)} over budget` : `${fmt(allocatedMinor - spentMinor)} left`}
              </AppText>
            </>
          ) : (
            <AppText variant="label" tone="secondary" testID="trip-budget-of">
              No budget set yet.
            </AppText>
          )}
          {budgetEdit && !budgetEdit.editing ? (
            <PressableOpacity onPress={budgetEdit.onStart} accessibilityLabel="Edit budget" testID="trip-budget-edit" className="min-h-touch justify-center self-start">
              <AppText variant="labelEmphasis" tone="ivory">
                Edit budget
              </AppText>
            </PressableOpacity>
          ) : null}
        </View>
      </Card>

      {budgetEdit?.editing ? (
        <View style={{ gap: provisional.layout.group }}>
          <TextField
            label={`Total budget (${currency})`}
            placeholder="e.g. 50000"
            value={budgetEdit.draft}
            onChangeText={budgetEdit.onDraftChange}
            keyboardType="decimal-pad"
            editable={!budgetEdit.saving}
            error={budgetEdit.error ?? undefined}
            testID="trip-budget-input"
          />
          <Button label="Save budget" onPress={budgetEdit.onSave} loading={budgetEdit.saving} testID="trip-budget-save" />
          <Button label="Cancel" variant="dark" onPress={budgetEdit.onCancel} disabled={budgetEdit.saving} testID="trip-budget-cancel" />
        </View>
      ) : null}

      {pace?.state === 'during' ? (
        <Card surface="dark" testID="trip-budget-pace" style={{ padding: spacing.screenMargin }}>
          <View style={{ gap: spacing.grid / 2 }}>
            <AppText variant="overline" tone="secondary">
              {`Day ${pace.day} of ${pace.days}`}
            </AppText>
            {pace.status === 'over' ? (
              <AppText variant="labelEmphasis" tone="negative">
                You are over budget with {pace.daysLeft} {pace.daysLeft === 1 ? 'day' : 'days'} to go.
              </AppText>
            ) : (
              <>
                <AppText variant="heading" testID="trip-budget-allowance">
                  {`${fmt(pace.dailyAllowanceMinor)} a day left to spend`}
                </AppText>
                <AppText variant="label" tone={pace.status === 'fast' ? 'negative' : 'secondary'}>
                  {pace.status === 'fast'
                    ? `Spending is running ahead of the plan. About ${fmt(pace.dailyAllowanceMinor)} a day for the last ${pace.daysLeft} ${pace.daysLeft === 1 ? 'day' : 'days'} keeps you within budget.`
                    : 'On track so far.'}
                </AppText>
              </>
            )}
          </View>
        </Card>
      ) : null}

      {onOpenBalances || onOpenPlan ? (
        <CardList>
          {onOpenPlan ? <ListRow icon={Wallet} title="Budget plan" detail="Plan spending by category" onPress={onOpenPlan} testID="trip-budget-plan" /> : null}
          {onOpenBalances ? <ListRow icon={Coins} title="Balances" detail="Who owes whom" onPress={onOpenBalances} testID="trip-budget-balances" /> : null}
        </CardList>
      ) : null}

      {categories.length > 0 ? (
        <View style={{ gap: provisional.layout.group }}>
          <AppText variant="heading" accessibilityRole="header">
            By category
          </AppText>
          <CardList testID="trip-budget-categories">
            {categories.map((c) => {
              const overCategory = c.plannedMinor > 0 && c.spentMinor > c.plannedMinor;
              return (
                <View
                  key={c.key}
                  accessible
                  accessibilityLabel={c.plannedMinor > 0 ? `${c.label}: ${fmt(c.spentMinor)} spent of ${fmt(c.plannedMinor)} planned` : `${c.label}: ${fmt(c.spentMinor)} spent`}
                  testID={`trip-budget-category-${c.key}`}
                  style={{ paddingVertical: provisional.layout.group, gap: spacing.grid / 2 }}>
                  <View className="flex-row items-center justify-between">
                    <AppText variant="labelEmphasis">{c.label}</AppText>
                    <AppText variant="label" tone={overCategory ? 'negative' : 'secondary'}>
                      {c.plannedMinor > 0 ? `${fmt(c.spentMinor)} of ${fmt(c.plannedMinor)}` : fmt(c.spentMinor)}
                    </AppText>
                  </View>
                  {c.plannedMinor > 0 ? <ProgressBar value={Math.min(c.spentMinor / c.plannedMinor, 1)} tone={overCategory ? 'negative' : 'ivory'} accessibilityLabel={`${c.label}: ${fmt(c.spentMinor)} of ${fmt(c.plannedMinor)}`} /> : null}
                </View>
              );
            })}
          </CardList>
        </View>
      ) : null}

      <View style={{ gap: provisional.layout.group }}>
        <AppText variant="heading" accessibilityRole="header">
          Expenses
        </AppText>
        {expenses.length === 0 ? (
          <EmptyState icon={Wallet} title="No expenses yet." testID="trip-budget-no-expenses" />
        ) : (
          <CardList>
            {expenses.map((e) => (
              <PressableOpacity
                key={e.id}
                onPress={e.canOpen ? () => onOpenExpense(e.id) : undefined}
                accessibilityLabel={`${e.description}, ${e.dateLabel}, ${fmt(e.amountMinor)}${e.paidNote ? `, paid ${e.paidNote}` : ''}${e.pending ? ', waiting to send' : ''}`}
                testID={`trip-budget-expense-${e.id}`}
                className="min-h-touch flex-row items-center"
                style={{ gap: provisional.layout.group, paddingVertical: provisional.layout.group }}>
                <View className="flex-1">
                  <AppText variant="labelEmphasis" numberOfLines={2}>
                    {e.description}
                  </AppText>
                  <AppText variant="caption" tone="secondary">
                    {e.dateLabel}
                    {e.pending ? ' · Waiting to send' : ''}
                    {e.paidNote ? ` · ${e.paidNote}` : ''}
                    {e.splitCount ? ` · Split between ${e.splitCount}` : ''}
                  </AppText>
                </View>
                <AppText variant="heading">{fmt(e.amountMinor)}</AppText>
              </PressableOpacity>
            ))}
          </CardList>
        )}
      </View>
    </Screen>
  );
}
