import { useState } from 'react';
import { View } from 'react-native';

import {
  AnnouncedText,
  AppText,
  Button,
  Card,
  IconButton,
  Screen,
  ScreenHeader,
  TitleBlock,
  IconWell,
} from '@/components/ui';
import { ArrowLeft, UserRoundPlus } from '@/components/ui/icons';
import { useAppSettings } from '@/lib/appSettingsStore';
import { spacing } from '@/theme/tokens';

export type InviteScreenProps = {
  destination: string;
  /** The current link, or null when the trip has no working link yet. */
  link: string | null;
  /** e.g. "Jun 10". */
  expiresLabel: string | null;
  working: boolean;
  errorMessage: string | null;
  onCreate: () => void;
  onShare: () => void;
  onReset: () => void;
  onBack: () => void;
};

/**
 * Invite travellers with a share link. No approved design exists; built from existing components in
 * the Create Trip style (user decision 2026-12-03). Resetting asks for a second tap because it stops
 * the old link working.
 */
export function InviteScreen({ destination, link, expiresLabel, working, errorMessage, onCreate, onShare, onReset, onBack }: InviteScreenProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  // Resetting deletes the old link before making a new one, so it must be off too.
  const paused = !useAppSettings().invitesEnabled;

  return (
    <Screen
      testID="invite-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="invite-back" />} />}>
      <TitleBlock title="Invite travellers" subtitle={`Share a link to let others join your ${destination} trip.`} />

      {paused ? (
        <AnnouncedText variant="caption" tone="negative" testID="invite-paused">
          Invites are paused for the moment. Links can’t be created or used until we turn them back on.
        </AnnouncedText>
      ) : null}

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="invite-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      {link ? (
        <>
          <Card surface="dark" testID="invite-link-card" style={{ padding: spacing.screenMargin }}>
            <View style={{ gap: spacing.grid }}>
              <IconWell icon={UserRoundPlus} />
              <AppText variant="overline" tone="secondary">
                Invite link
              </AppText>
              <AppText variant="body" selectable testID="invite-link">
                {link}
              </AppText>
              <AppText variant="caption" tone="secondary" testID="invite-expiry">
                Anyone with this link can join until {expiresLabel}.
              </AppText>
            </View>
          </Card>
          <Button label="Share invite link" onPress={onShare} disabled={working || paused} testID="invite-share" />
          <AppText
            variant="labelEmphasis"
            tone="negative"
            accessibilityRole="button"
            onPress={
              working || paused
                ? undefined
                : () => {
                    if (confirmingReset) {
                      setConfirmingReset(false);
                      onReset();
                    } else {
                      setConfirmingReset(true);
                    }
                  }
            }
            testID="invite-reset">
            {confirmingReset ? 'Tap again: the current link will stop working' : 'Reset link'}
          </AppText>
        </>
      ) : (
        <Button label="Create invite link" onPress={onCreate} loading={working} disabled={paused} testID="invite-create" />
      )}
    </Screen>
  );
}
