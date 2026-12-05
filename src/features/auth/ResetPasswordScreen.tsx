import { AnnouncedText, Button, Screen, TextField, TitleBlock } from '@/components/ui';

export type ResetPasswordScreenProps = {
  email: string;
  code: string;
  onCodeChange: (value: string) => void;
  newPassword: string;
  onNewPasswordChange: (value: string) => void;
  onSubmit: () => void;
  submitting: boolean;
  errorMessage: string | null;
};

/**
 * NEW screen — reached after ForgotPasswordScreen. Takes the verification code Supabase emails (via
 * auth.verifyOtp) rather than a deep link: Supabase's native-deep-linking recovery flow is known to
 * be unreliable on mobile (the redirect frequently never completes the token exchange), so the
 * code-entry path is the more robust option for this app. Requires the Supabase "Reset Password"
 * email template to include {{ .Token }} — see setup notes.
 */
export function ResetPasswordScreen({
  email,
  code,
  onCodeChange,
  newPassword,
  onNewPasswordChange,
  onSubmit,
  submitting,
  errorMessage,
}: ResetPasswordScreenProps) {
  return (
    <Screen testID="reset-password-screen">
      <TitleBlock title="Enter your code" subtitle={`We emailed a code to ${email}.`} />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="reset-password-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <TextField
        label="Code"
        value={code}
        onChangeText={onCodeChange}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        editable={!submitting}
        testID="reset-password-code"
      />

      <TextField
        label="New password"
        value={newPassword}
        onChangeText={onNewPasswordChange}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        editable={!submitting}
        testID="reset-password-new-password"
      />

      <Button label="Reset password" onPress={onSubmit} loading={submitting} testID="reset-password-submit" />
    </Screen>
  );
}
