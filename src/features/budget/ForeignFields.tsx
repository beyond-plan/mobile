import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Card, Icon, PressableOpacity, TextField } from '@/components/ui';
import { Circle, CircleCheck } from '@/components/ui/icons';
import { CURRENCY_OPTIONS, currencyText, searchCurrencies } from '@/data/currencies';
import type { ForeignInput } from '@/data/foreignExpense';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type ForeignFieldsProps = {
  /** The trip's currency, e.g. "INR". */
  tripCurrency: string;
  /** Null: paid in the trip's currency. */
  value: ForeignInput | null;
  onToggle: () => void;
  onCurrencyChange: (currency: string) => void;
  onRateChange: (rate: string) => void;
  /** What it comes to in the trip's currency, formatted; null until the amount and rate are usable. */
  convertedLabel: string | null;
  currencyError?: string;
  rateError?: string;
  readOnly?: boolean;
};

/**
 * "Paid in another currency": pick the currency, type the rate you got, and see what it comes to in the trip's
 * currency. The rate is whatever the card or exchange gave you; it is saved with the expense and never changes.
 * No approved design: existing components (user asked for existing components, 2026-12-07).
 */
export function ForeignFields({ tripCurrency, value, onToggle, onCurrencyChange, onRateChange, convertedLabel, currencyError, rateError, readOnly = false }: ForeignFieldsProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const checked = value !== null;
  const matches = searchCurrencies(query).filter((c) => c.key !== tripCurrency);
  const chosen = value ? CURRENCY_OPTIONS.find((c) => c.key === value.currency) : undefined;

  return (
    <View style={{ gap: spacing.grid }}>
      <PressableOpacity
        onPress={readOnly ? undefined : onToggle}
        accessibilityRole="checkbox"
        accessibilityLabel="Paid in another currency"
        accessibilityState={{ checked }}
        testID="expense-foreign-toggle"
        className="min-h-touch flex-row items-center"
        style={{ gap: provisional.layout.group }}>
        <Icon icon={checked ? CircleCheck : Circle} tone={checked ? 'ivoryPrimary' : 'secondaryText'} size={provisional.icon.smallSize} />
        <AppText variant="labelEmphasis">Paid in another currency</AppText>
      </PressableOpacity>

      {value ? (
        <View style={{ gap: spacing.grid }}>
          <PressableOpacity
            onPress={readOnly ? undefined : () => setOpen((o) => !o)}
            accessibilityRole="button"
            accessibilityLabel={`Currency paid in: ${chosen ? chosen.label : value.currency}`}
            testID="expense-foreign-currency-toggle"
            className="min-h-touch justify-center rounded-card border border-border bg-card px-4">
            <AppText variant="control">{chosen ? `${currencyText(chosen)} · ${chosen.name}` : value.currency}</AppText>
          </PressableOpacity>
          {currencyError ? (
            <AppText variant="caption" tone="negative" testID="expense-foreign-currency-error">
              {currencyError}
            </AppText>
          ) : null}
          {open && !readOnly ? (
            <View style={{ gap: spacing.grid }}>
              <TextField label="Search currencies" placeholder="Code or name, e.g. yen" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} testID="expense-foreign-search" />
              {matches.map((c) => (
                <Card
                  key={c.key}
                  onPress={() => {
                    onCurrencyChange(c.key);
                    setOpen(false);
                    setQuery('');
                  }}
                  testID={`expense-foreign-option-${c.key}`}>
                  <AppText variant="body">
                    {currencyText(c)} · {c.name}
                  </AppText>
                </Card>
              ))}
            </View>
          ) : null}
          <TextField
            label={`Exchange rate: 1 ${value.currency} = ? ${tripCurrency}`}
            labelVariant="labelEmphasis"
            labelTone="white"
            placeholder="e.g. 83.5"
            value={value.rate}
            onChangeText={onRateChange}
            keyboardType="decimal-pad"
            editable={!readOnly}
            error={rateError}
            testID="expense-foreign-rate"
          />
          <AppText variant="caption" tone="secondary" testID="expense-foreign-converted">
            {convertedLabel ? `Adds ${convertedLabel} to this trip.` : `Use the rate your card or exchange gave you. It is saved with this expense and won’t change.`}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}
