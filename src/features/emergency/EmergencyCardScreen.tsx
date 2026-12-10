import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Button, Card, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import type { EmergencyInfo } from '@/data/emergencyContact';
import type { HealthDocumentSummary } from '@/data/personalDocuments';
import { emergencyRows, searchCountries } from '@/data/emergencyCard';
import { spacing } from '@/theme/tokens';

export type EmergencyCardScreenProps = {
  /** The signed-in person's name; empty while loading. */
  name: string;
  /** Their own emergency info; null while loading or if it couldn't be read. */
  info: EmergencyInfo | null;
  /** Null: not known, so 112 is shown. */
  country: string | null;
  onCountryChange: (country: string) => void;
  errorMessage: string | null;
  /** Their Health documents, newest first. Empty when none or not yet known. */
  health?: readonly HealthDocumentSummary[];
  /** Ids of the health documents kept on this phone (they open with no signal). */
  savedHealthIds?: ReadonlySet<string>;
  /** Opens a health document: the saved copy if there is one, otherwise it needs signal. */
  onOpenHealth?: (documentId: string) => void;
  onCall: (phone: string) => void;
  /** Opens Emergency info to fill in or change details. */
  onEdit: () => void;
  onBack: () => void;
};

/**
 * Shown to whoever is helping, while the phone is unlocked: local emergency numbers, the emergency contact, and
 * blood group and medical notes behind a tap (user decisions 2026-12-07). The numbers are built into the app, so
 * they show with no connection and before anything loads. No approved design: existing components.
 */
export function EmergencyCardScreen({ name, info, country, onCountryChange, errorMessage, health = [], savedHealthIds, onOpenHealth, onCall, onEdit, onBack }: EmergencyCardScreenProps) {
  const [medicalOpen, setMedicalOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const matches = searchCountries(query);
  const hasContact = Boolean(info?.name && info.phone);
  const hasMedical = Boolean(info?.bloodGroup || info?.medicalNotes);

  return (
    <Screen testID="emergency-card-screen" header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="emergency-card-back" />} />}>
      <TitleBlock title="Emergency card" subtitle={name ? `For ${name}. Show this to a doctor or anyone helping.` : 'Show this to a doctor or anyone helping.'} />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="emergency-card-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <Card surface="dark" testID="emergency-card-numbers">
        <View style={{ gap: spacing.grid }}>
          <AppText variant="heading" testID="emergency-card-country">
            {country ? `Emergency numbers: ${country}` : 'Emergency number'}
          </AppText>
          {emergencyRows(country).map((row) => (
            <View key={row.service} style={{ gap: spacing.grid }}>
              <AppText variant="label" tone="secondary">
                {row.service}
              </AppText>
              {row.numbers.map((n) => (
                <Button key={n} label={`Call ${n}`} accessibilityLabel={`Call ${n}, ${row.service}`} onPress={() => onCall(n)} testID={`emergency-card-call-${row.service}-${n}`} />
              ))}
            </View>
          ))}
          <AppText variant="caption" tone="secondary">
            Numbers can change, so check locally. 112 works from most mobile phones, even where another number is official.
          </AppText>
          <AppText variant="labelEmphasis" tone="ivory" accessibilityRole="button" onPress={() => setPicking((p) => !p)} testID="emergency-card-change-country">
            {country ? 'Change country' : 'Choose the country you are in'}
          </AppText>
          {picking ? (
            <View style={{ gap: spacing.grid }}>
              <TextField label="Search countries" value={query} onChangeText={setQuery} autoCorrect={false} testID="emergency-card-country-search" />
              {matches.map((c) => (
                <Button
                  key={c}
                  label={c}
                  variant="dark"
                  onPress={() => {
                    onCountryChange(c);
                    setPicking(false);
                    setQuery('');
                  }}
                  testID={`emergency-card-country-option-${c}`}
                />
              ))}
            </View>
          ) : null}
        </View>
      </Card>

      <Card surface="dark" testID="emergency-card-contact">
        <View style={{ gap: spacing.grid }}>
          <AppText variant="heading">Emergency contact</AppText>
          {hasContact ? (
            <>
              <AppText variant="body">{info!.name}</AppText>
              <AppText variant="body">{info!.phone}</AppText>
              <Button label={`Call ${info!.name}`} onPress={() => onCall(info!.phone)} testID="emergency-card-call-contact" />
            </>
          ) : (
            <AppText variant="label" tone="secondary">
              {info ? 'No emergency contact saved yet.' : 'Your details aren’t loaded.'}
            </AppText>
          )}
        </View>
      </Card>

      {hasMedical || health.length > 0 ? (
        <Card surface="dark" testID="emergency-card-medical">
          <View style={{ gap: spacing.grid }}>
            <AppText variant="heading">Medical information</AppText>
            {medicalOpen ? (
              <>
                {info?.bloodGroup ? (
                  <AppText variant="body" testID="emergency-card-blood">
                    Blood group: {info?.bloodGroup}
                  </AppText>
                ) : null}
                {info?.medicalNotes ? (
                  <AppText variant="body" testID="emergency-card-notes">
                    {info?.medicalNotes}
                  </AppText>
                ) : null}
                {health.length > 0 ? (
                  <View style={{ gap: spacing.grid }} testID="emergency-card-health">
                    <AppText variant="labelEmphasis">Health documents</AppText>
                    {health.map((d) => {
                      const saved = savedHealthIds?.has(d.id) ?? false;
                      return (
                        <Button
                          key={d.id}
                          label={`${d.title} · ${saved ? 'Saved on phone' : 'Needs signal'}`}
                          accessibilityLabel={`Open ${d.title}, ${saved ? 'saved on this phone' : 'needs a connection'}`}
                          onPress={() => onOpenHealth?.(d.id)}
                          testID={`emergency-card-health-${d.id}`}
                        />
                      );
                    })}
                    <AppText variant="caption" tone="secondary">
                      Tomo doesn&apos;t check these documents. They are the ones this person added.
                    </AppText>
                  </View>
                ) : null}
                <Button label="Hide" variant="dark" onPress={() => setMedicalOpen(false)} testID="emergency-card-medical-hide" />
              </>
            ) : (
              <Button label={hasMedical ? 'Show blood group and medical notes' : 'Show health documents'} variant="dark" onPress={() => setMedicalOpen(true)} testID="emergency-card-medical-show" />
            )}
          </View>
        </Card>
      ) : null}

      <Button label={hasContact || hasMedical ? 'Edit my emergency info' : 'Add my emergency info'} variant="dark" onPress={onEdit} testID="emergency-card-edit" />
      <AppText variant="caption" tone="secondary">
        This card needs your phone unlocked. Also fill in your phone’s own Medical ID (Emergency information), which works from the lock screen.
      </AppText>
    </Screen>
  );
}
