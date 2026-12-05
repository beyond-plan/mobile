import { AnnouncedText, AppText, Button, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';

export type JoinTripScreenProps = {
  /** True when opened from an invite link (no need to paste one). */
  fromLink: boolean;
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
 * Joining a trip from an invite. No approved design exists; Create Trip style. The trip itself isn't
 * shown before joining: until then the person isn't allowed to see it.
 */
export function JoinTripScreen({ fromLink, pastedLink, onPastedLinkChange, signedIn, joining, errorMessage, onJoin, onSignIn, onBack }: JoinTripScreenProps) {
  return (
    <Screen
      testID="join-trip-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={joining ? undefined : onBack} testID="join-back" />} />}>
      <TitleBlock
        title="Join a trip"
        subtitle={fromLink ? "You've been invited to a trip on Jenny." : 'Paste the invite link someone shared with you.'}
      />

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
          placeholder="jenny://invite/…"
          value={pastedLink}
          onChangeText={onPastedLinkChange}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!joining}
          testID="join-link-input"
        />
      ) : null}

      {signedIn ? (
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
