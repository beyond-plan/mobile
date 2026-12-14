import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Card, PressableOpacity, TextField } from '@/components/ui';
import { MapPin } from '@/components/ui/icons';
import { destinationCountry, normalizeDestination, searchDestinations } from '@/data/destinations';
import { searchCountries } from '@/data/emergencyCard';
import { MAX_STOPS, type TripStop } from '@/data/tripStops';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

type Props = {
  /** The confirmed destination: the trip's first city. */
  destination: string;
  /** The country chosen when the suggestion list doesn't know the destination. */
  country: string | null;
  onCountryChange: (country: string | null) => void;
  /** More cities after the destination, in order. */
  extraStops: readonly TripStop[];
  onExtraStopsChange: (stops: TripStop[]) => void;
  /** Nights in the destination (the first city). */
  firstNights: number | null;
  onFirstNightsChange: (nights: number | null) => void;
  disabled?: boolean;
};

/**
 * Under the destination on Create and Edit trip: which country (asked only when the list doesn't know the place),
 * and "Add another city" for the rest of the trip. A trip is one country with its cities, so a typed city takes
 * the trip's country. No approved design exists; built from the existing field, chip and card styles.
 */
export function StopsField({ destination, country, onCountryChange, extraStops, onExtraStopsChange, firstNights, onFirstNightsChange, disabled = false }: Props) {
  const [countryQuery, setCountryQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [cityQuery, setCityQuery] = useState('');

  const listed = destinationCountry(destination);
  const askCountry = listed === null;
  const countryMatches = country ? [] : searchCountries(countryQuery);

  const cityResults = adding ? searchDestinations(cityQuery).filter((d) => d.name !== destination && !extraStops.some((s) => s.city === d.name)) : [];
  const typed = adding ? normalizeDestination(cityQuery) : '';
  const offerTyped = typed !== '' && typed !== destination && !extraStops.some((s) => s.city === typed) && !cityResults.some((d) => d.name === typed);

  function add(stop: TripStop) {
    onExtraStopsChange([...extraStops, stop]);
    setAdding(false);
    setCityQuery('');
  }

  return (
    <View style={{ gap: spacing.grid }} testID="stops-field">
      {askCountry ? (
        <View style={{ gap: spacing.grid }}>
          {country ? (
            <View className="flex-row items-center" style={{ gap: spacing.grid }}>
              <AppText variant="body" className="flex-1" testID="stops-country">
                Country: {country}
              </AppText>
              <AppText variant="labelEmphasis" tone="ivory" onPress={disabled ? undefined : () => onCountryChange(null)} accessibilityRole="button" testID="stops-country-change">
                Change
              </AppText>
            </View>
          ) : (
            <>
              <TextField
                label="Which country?"
                labelVariant="labelEmphasis"
                labelTone="white"
                icon={MapPin}
                placeholder="Optional. Helps with the checklist and visa hints"
                value={countryQuery}
                onChangeText={setCountryQuery}
                autoCapitalize="words"
                editable={!disabled}
                testID="stops-country-search"
              />
              {countryMatches.map((c) => (
                <Card
                  key={c}
                  onPress={() => {
                    onCountryChange(c);
                    setCountryQuery('');
                  }}
                  testID={`stops-country-option-${c}`}>
                  <AppText variant="body">{c}</AppText>
                </Card>
              ))}
            </>
          )}
        </View>
      ) : null}

      {extraStops.length > 0 ? (
        <View className="flex-row flex-wrap" style={{ gap: spacing.grid }} testID="stops-list">
          {extraStops.map((s, i) => (
            <PressableOpacity
              key={`${s.city}-${i}`}
              onPress={disabled ? undefined : () => onExtraStopsChange(extraStops.filter((_, j) => j !== i))}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${s.city}`}
              testID={`stops-remove-${i}`}
              className="min-h-touch flex-row items-center rounded-full border border-border bg-card px-4"
              style={{ gap: provisional.stackGap }}>
              <AppText variant="label">{s.city}</AppText>
              <AppText variant="label" tone="secondary" aria-hidden>
                ×
              </AppText>
            </PressableOpacity>
          ))}
        </View>
      ) : null}

      {extraStops.length > 0 ? (
        <View style={{ gap: spacing.grid }} testID="stops-nights">
          <AppText variant="labelEmphasis" tone="white">
            How many nights in each? (optional)
          </AppText>
          <NightsRow city={destination} nights={firstNights} onChange={onFirstNightsChange} disabled={disabled} testID="stops-nights-0" />
          {extraStops.slice(0, -1).map((s, i) => (
            <NightsRow
              key={`${s.city}-${i}`}
              city={s.city}
              nights={s.nights ?? null}
              onChange={(nights) => onExtraStopsChange(extraStops.map((x, j) => (j === i ? { ...x, nights } : x)))}
              disabled={disabled}
              testID={`stops-nights-${i + 1}`}
            />
          ))}
          <AppText variant="caption" tone="secondary">
            {extraStops[extraStops.length - 1].city} is the rest of the trip. With nights set, the Itinerary shows which city each day is in.
          </AppText>
        </View>
      ) : null}

      {adding ? (
        <View style={{ gap: spacing.grid }}>
          <TextField
            label="Another city"
            labelVariant="labelEmphasis"
            labelTone="white"
            icon={MapPin}
            placeholder="Which city is next?"
            value={cityQuery}
            onChangeText={setCityQuery}
            autoCapitalize="words"
            editable={!disabled}
            testID="stops-city-search"
          />
          {cityResults.map((d) => (
            <Card key={d.id} onPress={() => add({ city: d.name, country: d.country })} testID={`stops-city-option-${d.id}`}>
              <AppText variant="body">{d.name}</AppText>
            </Card>
          ))}
          {offerTyped ? (
            <Card onPress={() => add({ city: typed, country: null })} testID="stops-city-use-typed">
              <AppText variant="body">Use “{typed}”</AppText>
            </Card>
          ) : null}
          <AppText variant="labelEmphasis" tone="ivory" onPress={() => { setAdding(false); setCityQuery(''); }} accessibilityRole="button" testID="stops-city-cancel">
            Cancel
          </AppText>
        </View>
      ) : extraStops.length + 1 < MAX_STOPS ? (
        <AppText variant="labelEmphasis" tone="ivory" onPress={disabled ? undefined : () => setAdding(true)} accessibilityRole="button" testID="stops-add">
          Add another city
        </AppText>
      ) : null}
    </View>
  );
}

/** A city with a small minus, the nights and a plus. Minus on one night clears it. */
function NightsRow({ city, nights, onChange, disabled, testID }: { city: string; nights: number | null; onChange: (nights: number | null) => void; disabled: boolean; testID: string }) {
  const step = (by: number) => {
    const next = (nights ?? 0) + by;
    onChange(next < 1 ? null : Math.min(next, 365));
  };
  return (
    <View className="flex-row items-center" style={{ gap: spacing.grid }} testID={testID}>
      <AppText variant="body" className="flex-1">
        {city}
      </AppText>
      <PressableOpacity
        onPress={disabled || nights === null ? undefined : () => step(-1)}
        accessibilityRole="button"
        accessibilityLabel={`Fewer nights in ${city}`}
        testID={`${testID}-minus`}
        className="min-h-touch min-w-touch items-center justify-center rounded-full border border-border">
        <AppText variant="labelEmphasis">−</AppText>
      </PressableOpacity>
      <AppText variant="label" tone={nights === null ? 'secondary' : 'white'} testID={`${testID}-value`}>
        {nights === null ? 'Not set' : `${nights} ${nights === 1 ? 'night' : 'nights'}`}
      </AppText>
      <PressableOpacity
        onPress={disabled ? undefined : () => step(1)}
        accessibilityRole="button"
        accessibilityLabel={`More nights in ${city}`}
        testID={`${testID}-plus`}
        className="min-h-touch min-w-touch items-center justify-center rounded-full border border-border">
        <AppText variant="labelEmphasis">+</AppText>
      </PressableOpacity>
    </View>
  );
}
