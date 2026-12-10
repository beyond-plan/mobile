import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Button, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { searchCountries } from '@/data/emergencyCard';
import type { PassportErrors } from '@/data/visaHints';
import { spacing } from '@/theme/tokens';

export type PassportScreenProps = {
  country: string;
  onCountryChange: (value: string) => void;
  /** YYYY-MM-DD, or empty. */
  expiresOn: string;
  onExpiresOnChange: (value: string) => void;
  errors: PassportErrors;
  saving: boolean;
  errorMessage: string | null;
  onSave: () => void;
  onBack: () => void;
};

/**
 * Passport country and expiry date, so a trip's Documents can show what the passport usually needs to enter and warn about a
 * passport that expires too soon. Both are optional and private. No approved design: existing components; the date is
 * typed (year-month-day) because a calendar would mean paging through years.
 */
export function PassportScreen({ country, onCountryChange, expiresOn, onExpiresOnChange, errors, saving, errorMessage, onSave, onBack }: PassportScreenProps) {
  const [query, setQuery] = useState('');
  const [changing, setChanging] = useState(!country);
  const matches = searchCountries(query);

  return (
    <Screen
      testID="passport-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={saving ? undefined : onBack} testID="passport-back" />} />}
      footer={<Button label="Save" onPress={onSave} loading={saving} radius="full" testID="passport-save" />}>
      <TitleBlock title="Passport" subtitle="So a trip's Documents can show what your passport usually needs to enter, and warn you if it expires too soon." />
      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="passport-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <View style={{ gap: spacing.grid }}>
        <AppText variant="labelEmphasis">Passport country</AppText>
        {country && !changing ? (
          <View style={{ gap: spacing.grid }}>
            <AppText variant="body" testID="passport-country">
              {country}
            </AppText>
            <Button label="Change country" variant="dark" onPress={() => setChanging(true)} disabled={saving} testID="passport-change-country" />
            <Button
              label="Remove it"
              variant="dark"
              onPress={() => {
                onCountryChange('');
                setChanging(true);
              }}
              disabled={saving}
              testID="passport-clear-country"
            />
          </View>
        ) : (
          <View style={{ gap: spacing.grid }}>
            <TextField label="Search countries" value={query} onChangeText={setQuery} autoCorrect={false} editable={!saving} error={errors.country} testID="passport-country-search" />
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
                testID={`passport-country-option-${c}`}
              />
            ))}
          </View>
        )}
      </View>

      <TextField
        label="Passport expiry date"
        labelVariant="labelEmphasis"
        labelTone="white"
        placeholder="2031-04-18"
        value={expiresOn}
        onChangeText={onExpiresOnChange}
        keyboardType="numbers-and-punctuation"
        autoCorrect={false}
        autoCapitalize="none"
        editable={!saving}
        error={errors.expiresOn}
        testID="passport-expiry"
      />
      <AppText variant="caption" tone="secondary">
        Write it as year-month-day, like 2031-04-18. Only you see this. It is not shown to anyone on your trips, and it is deleted with your account. Leave a field empty to remove it.
      </AppText>
    </Screen>
  );
}
