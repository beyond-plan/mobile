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
  disabled?: boolean;
};

/**
 * Under the destination on Create and Edit trip: which country (asked only when the list doesn't know the place),
 * and "Add another city" for the rest of the trip. A trip is one country with its cities, so a typed city takes
 * the trip's country. No approved design exists; built from the existing field, chip and card styles.
 */
export function StopsField({ destination, country, onCountryChange, extraStops, onExtraStopsChange, disabled = false }: Props) {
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
