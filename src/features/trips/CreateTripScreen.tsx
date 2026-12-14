import { useState } from 'react';
import { TextInput, View } from 'react-native';

import {
  AnnouncedText,
  AppText,
  Button,
  CalendarMonth,
  Card,
  DateInput,
  Divider,
  Icon,
  IconButton,
  PressableOpacity,
  Screen,
  ScreenHeader,
  TextField,
  TitleBlock,
} from '@/components/ui';
import { ArrowLeft, ArrowRight, ChevronDown, MapPin } from '@/components/ui/icons';
import { CURRENCY_OPTIONS, currencyText, searchCurrencies } from '@/data/currencies';
import { normalizeDestination, searchDestinations } from '@/data/destinations';
import type { CreateTripFieldErrors } from '@/data/trips';
import type { TripStop } from '@/data/tripStops';
import { provisional } from '@/theme/provisional';

import { StopsField } from './StopsField';
import { spacing } from '@/theme/tokens';
import tokens from '@/theme/tokens.json';

export type CreateTripScreenProps = {
  destinationQuery: string;
  onDestinationQueryChange: (value: string) => void;
  /** True once a result from the curated list was tapped; false while still searching/typing. */
  destinationConfirmed: boolean;
  onSelectDestination: (name: string) => void;
  /** Re-opens search (clears the confirmed selection). */
  onChangeDestination: () => void;
  /** 'YYYY-MM-DD' from the calendar, or ''; required (product decision reversed 2026-11-29) — see
   * src/data/trips.ts's CreateTripInput for why the underlying schema column stays nullable anyway. */
  startDate: string;
  onStartDateChange: (value: string) => void;
  endDate: string;
  onEndDateChange: (value: string) => void;
  budgetAmount: string;
  onBudgetAmountChange: (value: string) => void;
  currency: string;
  onCurrencyChange: (value: string) => void;
  fieldErrors: CreateTripFieldErrors | null;
  errorMessage: string | null;
  submitting: boolean;
  onSubmit: () => void;
  onBack: () => void;
  /** Which country, and more cities after the destination. Omit to hide the cities section. */
  stops?: {
    country: string | null;
    onCountryChange: (country: string | null) => void;
    extra: TripStop[];
    onExtraChange: (stops: TripStop[]) => void;
    firstNights: number | null;
    onFirstNightsChange: (nights: number | null) => void;
  };
  /** The next six are for Edit trip, which uses this same form; Create Trip passes none of them. */
  testID?: string;
  title?: string;
  subtitle?: string;
  submitLabel?: string;
  /** Set when the currency can't be changed; says why. */
  currencyLockedMessage?: string;
  /** Shows "Delete trip" under the form. */
  onDeleteTrip?: () => void;
  /** Shows the "Plan B" notes field. */
  planB?: { value: string; onChange: (value: string) => void };
};

/**
 * Built to match the approved Create Trip mockup (shared 2026-11-28, saved at
 * C:\Users\sambi\.codex\generated_images\01a1b6a9-03be-7a43-b675-c099433d1aec\exec-d997a936-efbd-4509-8f6e-f066ea47bc3f.png)
 * — restrained typography, compact spacing, bold white field labels, and the pill-shaped trailing-
 * arrow submit button. Uses only frozen tokens and existing primitives (Button, TextField, Card,
 * Divider), extended with a couple of backward-compatible optional props (TextField's `icon`/label
 * overrides, Button's `radius`/`trailingIcon`) rather than new one-off components — see each
 * primitive's own doc comment. One interaction choice the still image doesn't show, flagged rather
 * than guessed silently: the currency chip opens an inline list of the curated options below the
 * budget field (same expand-in-place pattern as the destination search results), instead of a native
 * picker or a modal sheet — neither of which exists anywhere else in this codebase yet.
 */
export function CreateTripScreen({
  destinationQuery,
  onDestinationQueryChange,
  destinationConfirmed,
  onSelectDestination,
  onChangeDestination,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  budgetAmount,
  onBudgetAmountChange,
  currency,
  onCurrencyChange,
  fieldErrors,
  errorMessage,
  submitting,
  onSubmit,
  onBack,
  testID = 'create-trip-screen',
  title = 'Create a trip',
  subtitle = 'Start planning somewhere new.',
  submitLabel = 'Create trip',
  currencyLockedMessage,
  onDeleteTrip,
  planB,
  stops,
}: CreateTripScreenProps) {
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [currencyQuery, setCurrencyQuery] = useState('');
  const [openDate, setOpenDate] = useState<'start' | 'end' | null>(null);
  const toggleDate = (field: 'start' | 'end') => () => setOpenDate((open) => (open === field ? null : field));

  function pickStartDate(date: string) {
    onStartDateChange(date);
    // An end date before the new start can't stand; ask for it next, as when it was never set.
    const endStillValid = endDate !== '' && endDate >= date;
    if (!endStillValid && endDate !== '') onEndDateChange('');
    setOpenDate(endStillValid ? null : 'end');
  }
  const results = destinationConfirmed ? [] : searchDestinations(destinationQuery);
  const typed = destinationConfirmed ? '' : normalizeDestination(destinationQuery);
  // Anything typed can be used; not offered when it is one of the suggestions already listed.
  const offerTyped = typed !== '' && !results.some((d) => d.name === typed);
  const currencyMatches = searchCurrencies(currencyQuery);
  const selectedCurrency = CURRENCY_OPTIONS.find((c) => c.key === currency) ?? CURRENCY_OPTIONS[0];

  return (
    <Screen
      testID={testID}
      header={
        <ScreenHeader
          left={
            <IconButton
              icon={ArrowLeft}
              accessibilityLabel="Back"
              onPress={submitting ? undefined : onBack}
              testID="create-trip-back"
            />
          }
        />
      }
      footer={<Button label={submitLabel} onPress={onSubmit} loading={submitting} radius="full" trailingIcon={ArrowRight} testID="create-trip-submit" />}>
      <TitleBlock title={title} subtitle={subtitle} />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="create-trip-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      {destinationConfirmed ? (
        <View>
          <TextField
            label="Destination"
            labelVariant="labelEmphasis"
            labelTone="white"
            icon={MapPin}
            value={destinationQuery}
            editable={false}
            error={fieldErrors?.destination}
            testID="create-trip-destination-search"
          />
          <AppText
            variant="labelEmphasis"
            tone="ivory"
            onPress={submitting ? undefined : onChangeDestination}
            accessibilityRole="button"
            style={{ marginTop: provisional.textField.errorGap }}
            testID="create-trip-destination-change">
            Change destination
          </AppText>
        </View>
      ) : (
        <View style={{ gap: spacing.grid }}>
          <TextField
            label="Destination"
            labelVariant="labelEmphasis"
            labelTone="white"
            icon={MapPin}
            placeholder="Where are you going?"
            value={destinationQuery}
            onChangeText={onDestinationQueryChange}
            autoCapitalize="words"
            editable={!submitting}
            error={fieldErrors?.destination}
            testID="create-trip-destination-search"
          />
          {results.length > 0 || offerTyped ? (
            <View style={{ gap: spacing.grid }}>
              {results.map((d) => (
                <Card key={d.id} onPress={() => onSelectDestination(d.name)} testID={`create-trip-destination-option-${d.id}`}>
                  <AppText variant="body">{d.name}</AppText>
                </Card>
              ))}
              {offerTyped ? (
                <Card onPress={submitting ? undefined : () => onSelectDestination(typed)} testID="create-trip-destination-use-typed">
                  <AppText variant="body">Use “{typed}”</AppText>
                </Card>
              ) : null}
            </View>
          ) : null}
        </View>
      )}

      {stops && destinationConfirmed ? (
        <StopsField
          destination={destinationQuery}
          country={stops.country}
          onCountryChange={stops.onCountryChange}
          extraStops={stops.extra}
          onExtraStopsChange={stops.onExtraChange}
          firstNights={stops.firstNights}
          onFirstNightsChange={stops.onFirstNightsChange}
          disabled={submitting}
        />
      ) : null}

      <View style={{ gap: spacing.grid }}>
        <View className="flex-row" style={{ gap: spacing.grid }}>
          <View className="flex-1">
            <DateInput
              label="Start date"
              value={startDate}
              open={openDate === 'start'}
              onToggle={submitting ? undefined : toggleDate('start')}
              error={fieldErrors?.startDate}
              testID="create-trip-start-date"
            />
          </View>
          <View className="flex-1">
            <DateInput
              label="End date"
              value={endDate}
              open={openDate === 'end'}
              onToggle={submitting ? undefined : toggleDate('end')}
              error={fieldErrors?.endDate}
              testID="create-trip-end-date"
            />
          </View>
        </View>
        {openDate === 'start' && !submitting ? (
          <CalendarMonth key="start" value={startDate} onSelect={pickStartDate} testID="create-trip-start-calendar" />
        ) : null}
        {openDate === 'end' && !submitting ? (
          <CalendarMonth
            key="end"
            value={endDate}
            min={startDate || null}
            onSelect={(date) => {
              onEndDateChange(date);
              setOpenDate(null);
            }}
            testID="create-trip-end-calendar"
          />
        ) : null}
      </View>

      <View>
        <AppText variant="labelEmphasis" tone="white" style={{ marginBottom: provisional.textField.labelGap }}>
          Total budget
        </AppText>
        <View
          className={`min-h-touch flex-row items-stretch rounded-card border bg-card ${
            fieldErrors?.budgetAmount ? 'border-white' : 'border-border'
          }`}>
          <PressableOpacity
            onPress={submitting || currencyLockedMessage ? undefined : () => setCurrencyOpen((open) => !open)}
            accessibilityLabel={`Currency: ${selectedCurrency.label}${currencyLockedMessage ? ', locked' : ''}`}
            accessibilityRole={currencyLockedMessage ? undefined : 'button'}
            testID="create-trip-currency-toggle"
            className="min-h-touch flex-row items-center px-4"
            style={{ gap: spacing.grid }}>
            <AppText variant="control">{currencyText(selectedCurrency)}</AppText>
            {currencyLockedMessage ? null : <Icon icon={ChevronDown} tone="secondaryText" size={provisional.icon.smallSize} />}
          </PressableOpacity>
          <Divider orientation="vertical" surface="onDark" />
          <TextInput
            value={budgetAmount}
            onChangeText={onBudgetAmountChange}
            placeholder="Enter amount"
            placeholderTextColor={tokens.colors.secondaryText}
            keyboardType="decimal-pad"
            editable={!submitting}
            accessibilityLabel="Budget amount"
            testID="create-trip-budget"
            className="flex-1 px-4 font-inter text-white"
          />
        </View>
        {currencyOpen ? (
          <View style={{ marginTop: spacing.grid, gap: spacing.grid }}>
            <TextField
              label="Search currencies"
              placeholder="Code or name, e.g. yen"
              value={currencyQuery}
              onChangeText={setCurrencyQuery}
              autoCapitalize="none"
              autoCorrect={false}
              testID="create-trip-currency-search"
            />
            {currencyMatches.map((c) => (
              <Card
                key={c.key}
                onPress={() => {
                  onCurrencyChange(c.key);
                  setCurrencyOpen(false);
                  setCurrencyQuery('');
                }}
                testID={`create-trip-currency-option-${c.key}`}>
                <AppText variant="body">
                  {currencyText(c)} · {c.name}
                </AppText>
              </Card>
            ))}
            <AppText variant="caption" tone="secondary" testID="create-trip-currency-hint">
              {currencyMatches.length === 0
                ? 'No currency matches that.'
                : currencyQuery.trim()
                  ? ''
                  : `Search to see all ${CURRENCY_OPTIONS.length} currencies.`}
            </AppText>
          </View>
        ) : null}
        {fieldErrors?.budgetAmount ? (
          <AnnouncedText variant="caption" tone="negative" style={{ marginTop: provisional.textField.errorGap }} testID="create-trip-budget-error">
            {fieldErrors.budgetAmount}
          </AnnouncedText>
        ) : null}
        <AppText variant="caption" tone="secondary" style={{ marginTop: spacing.grid }}>
          {currencyLockedMessage ?? 'You can update this anytime.'}
        </AppText>
      </View>

      {planB ? (
        <View>
          <TextField
            label="Plan B (optional)"
            labelVariant="labelEmphasis"
            labelTone="white"
            placeholder="e.g. If it rains, visit the museum"
            value={planB.value}
            onChangeText={planB.onChange}
            multiline
            autoCapitalize="sentences"
            editable={!submitting}
            error={fieldErrors?.planB}
            testID="edit-trip-plan-b"
          />
          <AppText variant="caption" tone="secondary" style={{ marginTop: spacing.grid }}>
            Everyone on the trip sees this. Leave it empty to hide it.
          </AppText>
        </View>
      ) : null}

      {onDeleteTrip ? (
        <Button label="Delete trip" variant="danger" onPress={onDeleteTrip} disabled={submitting} testID="edit-trip-delete" />
      ) : null}
    </Screen>
  );
}
