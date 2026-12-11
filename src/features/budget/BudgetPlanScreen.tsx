import { View } from 'react-native';

import { AnnouncedText, AppText, Button, Card, IconButton, ProgressBar, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { BUDGET_CATEGORIES, type BudgetCategory } from '@/data/budgetPlan';
import { formatMoney } from '@/lib/money';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type BudgetPlanScreenProps = {
  locale: string;
  destination: string;
  currency: string;
  /** The trip's total budget; 0 means none set yet. */
  totalMinor: number;
  /** What's planned right now, from what was typed. */
  plannedMinor: number;
  values: Partial<Record<BudgetCategory, string>>;
  errors: Partial<Record<BudgetCategory, string>> | null;
  /** Only the trip's owner can change the plan; everyone else sees it. */
  canEdit: boolean;
  saving: boolean;
  errorMessage: string | null;
  onChange: (category: BudgetCategory, text: string) => void;
  onSuggest: () => void;
  onSave: () => void;
  /** True after Save was tapped while the plan adds up to more than the total: asks what to do about it. */
  confirmingOver?: boolean;
  /** Saves the plan and raises the trip's total budget to what's planned. */
  onRaiseTotal?: () => void;
  /** Saves the plan and leaves the total as it is. */
  onKeepTotal?: () => void;
  /** Closes the question so the amounts can be changed. */
  onEditAmounts?: () => void;
  onBack: () => void;
};

/**
 * Plan how the trip's budget is spent, by category. No approved design exists: Create Trip style fields
 * and the existing progress bar (user decision 2026-12-07: "build it with existing components").
 */
export function BudgetPlanScreen({
  locale,
  destination,
  currency,
  totalMinor,
  plannedMinor,
  values,
  errors,
  canEdit,
  saving,
  errorMessage,
  onChange,
  onSuggest,
  onSave,
  confirmingOver = false,
  onRaiseTotal,
  onKeepTotal,
  onEditAmounts,
  onBack,
}: BudgetPlanScreenProps) {
  const fmt = (minor: number) => formatMoney(minor, currency, locale);
  const over = totalMinor > 0 && plannedMinor > totalMinor;

  return (
    <Screen
      testID="budget-plan-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={saving ? undefined : onBack} testID="budget-plan-back" />} />}
      footer={
        canEdit ? (
          confirmingOver ? (
            <View style={{ gap: spacing.grid }} testID="budget-plan-over-panel">
              <AnnouncedText variant="labelEmphasis" tone="white" testID="budget-plan-over-message">
                {`Your categories add up to ${fmt(plannedMinor)}, which is ${fmt(plannedMinor - totalMinor)} more than your ${fmt(totalMinor)} budget. Raise the total budget to ${fmt(plannedMinor)}?`}
              </AnnouncedText>
              <Button label={`Raise total to ${fmt(plannedMinor)}`} onPress={onRaiseTotal} loading={saving} radius="full" testID="budget-plan-over-raise" />
              <Button label="Save, keep the total" variant="dark" onPress={onKeepTotal} disabled={saving} radius="full" testID="budget-plan-over-keep" />
              <Button label="Change the amounts" variant="dark" onPress={onEditAmounts} disabled={saving} radius="full" testID="budget-plan-over-edit" />
            </View>
          ) : (
            <Button label="Save plan" onPress={onSave} loading={saving} radius="full" testID="budget-plan-save" />
          )
        ) : undefined
      }>
      <TitleBlock
        title="Budget plan"
        overline={destination}
        subtitle={canEdit ? 'Decide roughly how much goes to each part of the trip. You can leave any blank.' : 'How the Trail Captain plans to spend the budget.'}
      />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="budget-plan-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <Card surface="dark" style={{ padding: spacing.screenMargin }} testID="budget-plan-summary">
        <View style={{ gap: provisional.layout.group }}>
          {totalMinor > 0 ? (
            <>
              <View>
                <AppText variant="overline" tone="secondary">
                  Planned
                </AppText>
                <AppText variant="figureLarge" tone={over ? 'negative' : 'white'} testID="budget-plan-planned">
                  {fmt(plannedMinor)}
                </AppText>
              </View>
              <ProgressBar
                value={Math.min(plannedMinor / totalMinor, 1)}
                tone={over ? 'negative' : 'ivory'}
                accessibilityLabel={`${fmt(plannedMinor)} planned of ${fmt(totalMinor)}`}
              />
              <AppText variant="label" tone={over ? 'negative' : 'secondary'} testID="budget-plan-of">
                {over ? `${fmt(plannedMinor - totalMinor)} more than the ${fmt(totalMinor)} budget` : `of ${fmt(totalMinor)} budget · ${fmt(totalMinor - plannedMinor)} not planned yet`}
              </AppText>
            </>
          ) : (
            <AppText variant="label" tone="secondary" testID="budget-plan-of">
              No total budget set yet. Set one on the trip budget page and a plan can start from it.
            </AppText>
          )}
        </View>
      </Card>

      {canEdit && totalMinor > 0 ? <Button label="Suggest a split" variant="dark" onPress={onSuggest} disabled={saving} testID="budget-plan-suggest" /> : null}

      <View style={{ gap: provisional.layout.group }}>
        {BUDGET_CATEGORIES.map((c) => (
          <TextField
            key={c.key}
            label={`${c.label} (${currency})`}
            labelVariant="labelEmphasis"
            labelTone="white"
            placeholder="e.g. 5000"
            value={values[c.key] ?? ''}
            onChangeText={(text) => onChange(c.key, text)}
            keyboardType="decimal-pad"
            editable={canEdit && !saving}
            error={errors?.[c.key]}
            testID={`budget-plan-${c.key}`}
          />
        ))}
      </View>

      {canEdit && totalMinor > 0 ? (
        <AppText variant="caption" tone="secondary">
          “Suggest a split” is only a starting point: about 35% stay, 25% food, 20% transport, 10% activities, 5% shopping and 5% other. Change any of it.
        </AppText>
      ) : null}
    </Screen>
  );
}
