import { AnnouncedText, AppText, Button, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import type { InvitePreview } from '@/data/invites';
import { formatDateRange } from '@/lib/dateFormat';

export type JoinTripScreenProps = {
  /** True when opened from an invite link (no need to paste one). */
  fromLink: boolean;
  /** What the link leads to. Null while loading, in paste mode, or if it couldn't be read. */
  preview?: InvitePreview | 'gone' | 'paused' | null;
  /** Paste mode only. */
  pastedLink: string;
  onPastedLinkChange: (value: string) => void;
  /** False while signed out: the button signs in first. */
  signedIn: boolean;
  joining: boolean;
  errorMessage: string | null;
  onJoin: () => void;
  onSignIn: () => void;
  onBack: () => void;
};

/**
 * Joining a trip from an invite. No approved design exists; Create Trip style. Before joining, only the
 * link's preview is shown (destination, dates, who invited, how many are going).
 */
export function JoinTripScreen({ fromLink, preview = null, pastedLink, onPastedLinkChange, signedIn, joining, errorMessage, onJoin, onSignIn, onBack }: JoinTripScreenProps) {
  const trip = preview && typeof preview === 'object' ? preview : null;
  const subtitle = !fromLink
    ? 'Paste the invite link someone shared with you.'
    : trip
      ? trip.inviterName
        ? `${trip.inviterName} invited you to ${trip.destination}.`
        : `You've been invited to ${trip.destination}.`
      : "You've been invited to a trip on Tomo.";
  return (
    <Screen
      testID="join-trip-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={joining ? undefined : onBack} testID="join-back" />} />}>
      <TitleBlock title="Join a trip" subtitle={subtitle} />

      {trip ? (
        <AppText variant="body" testID="join-preview">
          {formatDateRange(trip.startDate, trip.endDate, 'en-IN')} · {trip.going} going
        </AppText>
      ) : null}
      {preview === 'gone' ? (
        <AnnouncedText variant="caption" tone="negative" testID="join-gone">
          This invite link has expired or was reset. Ask for a new one.
        </AnnouncedText>
      ) : null}
      {preview === 'paused' ? (
        <AnnouncedText variant="caption" tone="negative" testID="join-paused">
          Invites are paused for the moment. Please try again later.
        </AnnouncedText>
      ) : null}

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="join-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      {!fromLink ? (
        <TextField
          label="Invite link"
          labelVariant="labelEmphasis"
          labelTone="white"
          placeholder="Paste the link here"
          value={pastedLink}
          onChangeText={onPastedLinkChange}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!joining}
          testID="join-link-input"
        />
      ) : null}

      {preview === 'gone' && !signedIn ? null : signedIn ? (
        <Button label="Join trip" onPress={onJoin} loading={joining} testID="join-submit" />
      ) : (
        <>
          <AppText variant="label" tone="secondary">
            Sign in or create an account first; you&apos;ll come back here afterwards.
          </AppText>
          <Button label="Sign in to join" onPress={onSignIn} testID="join-sign-in" />
        </>
      )}
    </Screen>
  );
}
