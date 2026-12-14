import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Button, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { searchCountries } from '@/data/emergencyCard';
import type { VisitedPlaceErrors } from '@/data/visitedPlaces';
import { spacing } from '@/theme/tokens';

export type AddVisitedPlaceScreenProps = {
  country: string;
  onCountryChange: (value: string) => void;
  city: string;
  onCityChange: (value: string) => void;
  /** Four digits, or empty. */
  year: string;
  onYearChange: (value: string) => void;
  errors: VisitedPlaceErrors;
  saving: boolean;
  errorMessage: string | null;
  onSave: () => void;
  onBack: () => void;
};

/**
 * "Add a place I've been": a country from the list, an optional city and an optional year, for travel from before using
 * the app. Private to the person. No approved design: the Passport screen's country search and the standard fields.
 */
export function AddVisitedPlaceScreen({ country, onCountryChange, city, onCityChange, year, onYearChange, errors, saving, errorMessage, onSave, onBack }: AddVisitedPlaceScreenProps) {
  const [query, setQuery] = useState('');
  const [changing, setChanging] = useState(!country);
  const matches = searchCountries(query);

  return (
    <Screen
      testID="add-visited-place-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={saving ? undefined : onBack} testID="add-visited-place-back" />} />}
      footer={<Button label="Add to Trail Stamps" onPress={onSave} loading={saving} radius="full" testID="add-visited-place-save" />}>
      <TitleBlock title="Add a place I've been" subtitle="For trips from before you used Tomo. They go on your Trail Stamps." />
      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="add-visited-place-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <View style={{ gap: spacing.grid }}>
        <AppText variant="labelEmphasis">Country</AppText>
        {country && !changing ? (
          <View style={{ gap: spacing.grid }}>
            <AppText variant="body" testID="add-visited-place-country">
              {country}
            </AppText>
            <Button label="Change country" variant="dark" onPress={() => setChanging(true)} disabled={saving} testID="add-visited-place-change-country" />
          </View>
        ) : (
          <View style={{ gap: spacing.grid }}>
            <TextField label="Search countries" value={query} onChangeText={setQuery} autoCorrect={false} editable={!saving} error={errors.country} testID="add-visited-place-country-search" />
            {matches.map((c) => (
              <Button
                key={c}
                label={c}
                variant="dark"
                onPress={() => {
                  onCountryChange(c);
                  setChanging(false);
                  setQuery('');
                }}
                testID={`add-visited-place-country-option-${c}`}
              />
            ))}
          </View>
        )}
      </View>

      <TextField label="City (optional)" labelVariant="labelEmphasis" labelTone="white" value={city} onChangeText={onCityChange} autoCorrect={false} editable={!saving} error={errors.city} testID="add-visited-place-city" />
      <TextField
        label="Year (optional)"
        labelVariant="labelEmphasis"
        labelTone="white"
        placeholder="2019"
        value={year}
        onChangeText={onYearChange}
        keyboardType="number-pad"
        autoCorrect={false}
        autoCapitalize="none"
        editable={!saving}
        error={errors.year}
        testID="add-visited-place-year"
      />
      <AppText variant="caption" tone="secondary">
        Only you see this. It is not shown to anyone on your trips, and it is deleted with your account.
      </AppText>
    </Screen>
  );
}
