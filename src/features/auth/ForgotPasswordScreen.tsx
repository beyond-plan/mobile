import {
  AnnouncedText,
  AppText,
  Button,
  Screen,
  TextField,
  TitleBlock,
  IconButton,
  ScreenHeader,
} from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';

export type ForgotPasswordScreenProps = {
  email: string;
  onEmailChange: (value: string) => void;
  onSubmit: () => void;
  submitting: boolean;
  errorMessage: string | null;
  successMessage: string | null;
  onBackToSignIn: () => void;
};

/** NEW screen — see SignInScreen's header comment; same no-reference-yet caveat applies. */
export function ForgotPasswordScreen({
  email,
  onEmailChange,
  onSubmit,
  submitting,
  errorMessage,
  successMessage,
  onBackToSignIn,
}: ForgotPasswordScreenProps) {
  return (
    <Screen
      testID="forgot-password-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={submitting ? undefined : onBackToSignIn} testID="forgot-password-header-back" />} />}>
      <TitleBlock title="Reset your password" subtitle="We’ll email you a code to reset it." />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="forgot-password-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      {successMessage ? (
        <AnnouncedText variant="caption" tone="white" testID="forgot-password-success">
          {successMessage}
        </AnnouncedText>
      ) : null}

      <TextField
        label="Email"
        value={email}
        onChangeText={onEmailChange}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        editable={!submitting}
        testID="forgot-password-email"
      />

      <Button label="Send reset code" onPress={onSubmit} loading={submitting} testID="forgot-password-submit" />

      <AppText variant="labelEmphasis" tone="ivory" onPress={submitting ? undefined : onBackToSignIn} accessibilityRole="button" testID="forgot-password-back">
        Back to sign in
      </AppText>
    </Screen>
  );
}
