import { View } from 'react-native';

import {
  AnnouncedText,
  AppText,
  Button,
  Divider,
  Screen,
  SegmentedFilter,
  TextField,
  TitleBlock,
  Wordmark,
  PhotoSurface,
} from '@/components/ui';
import { GENERAL_TRAVEL_PHOTO } from '@/lib/destinationPhotos';
import { provisional } from '@/theme/provisional';

export type SignInMode = 'sign-in' | 'create-account';

export type SignInScreenProps = {
  mode: SignInMode;
  onModeChange: (mode: SignInMode) => void;
  displayName: string;
  onDisplayNameChange: (value: string) => void;
  email: string;
  onEmailChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  onSubmit: () => void;
  submitting: boolean;
  onGooglePress: () => void;
  googleSubmitting: boolean;
  onForgotPassword: () => void;
  errorMessage: string | null;
  /**
   * Set after a successful sign-up when this project's email-confirmation setting (on, by decision —
   * see AuthProvider) means Supabase returned a created user but no session yet. While set, the form
   * is replaced by a "check your email" message instead of silently doing nothing.
   */
  confirmationPendingEmail: string | null;
  onResendConfirmation: () => void;
  resendingConfirmation: boolean;
  onDismissConfirmationPending: () => void;
  /** Set after a successful resend; cleared on the next resend attempt or on dismiss. */
  resendSuccessMessage: string | null;
};

const MODE_OPTIONS = [
  { key: 'sign-in' as const, label: 'Sign in' },
  { key: 'create-account' as const, label: 'Create account' },
];

/**
 * NEW screen — no approved reference covers sign-in yet (see docs/design/mobile/STATUS.md). Built
 * only from frozen tokens and existing components (Wordmark, SegmentedFilter, Divider) plus the two
 * new primitives this screen needed (Button, TextField). Tagline/legal copy intentionally omitted
 * per product decision. "Continue with Google" is text-only (no homemade mark); swap in an official
 * Google asset later if one is supplied.
 */
export function SignInScreen({
  mode,
  onModeChange,
  displayName,
  onDisplayNameChange,
  email,
  onEmailChange,
  password,
  onPasswordChange,
  onSubmit,
  submitting,
  onGooglePress,
  googleSubmitting,
  onForgotPassword,
  errorMessage,
  confirmationPendingEmail,
  onResendConfirmation,
  resendingConfirmation,
  onDismissConfirmationPending,
  resendSuccessMessage,
}: SignInScreenProps) {
  const busy = submitting || googleSubmitting;

  if (confirmationPendingEmail) {
    return (
      <Screen testID="sign-in-screen">
        <View className="items-center" style={{ marginTop: provisional.stackGap }}>
          <Wordmark />
        </View>

        <TitleBlock title="Check your email" subtitle={`We sent a confirmation link to ${confirmationPendingEmail}. Open it to finish creating your account.`} />

        {errorMessage ? (
          <AnnouncedText variant="caption" tone="negative" testID="sign-in-error">
            {errorMessage}
          </AnnouncedText>
        ) : null}

        {resendSuccessMessage ? (
          <AnnouncedText variant="caption" tone="secondary" testID="sign-in-resend-success">
            {resendSuccessMessage}
          </AnnouncedText>
        ) : null}

        <Button
          label="Resend confirmation email"
          variant="dark"
          onPress={onResendConfirmation}
          loading={resendingConfirmation}
          testID="sign-in-resend-confirmation"
        />

        <AppText
          variant="labelEmphasis"
          tone="ivory"
          onPress={resendingConfirmation ? undefined : onDismissConfirmationPending}
          accessibilityRole="button"
          testID="sign-in-confirmation-back">
          Back to sign in
        </AppText>
      </Screen>
    );
  }

  return (
    <Screen testID="sign-in-screen" edgeToEdge>
      <PhotoSurface source={GENERAL_TRAVEL_PHOTO} imageLabel="Aeroplane wing above the clouds" height={provisional.hero.signIn} rounded={false} blendIntoBackground>
        <View className="flex-1 items-center justify-center">
          <Wordmark layout="stacked" />
        </View>
      </PhotoSurface>
      <View className="px-screen" style={{ gap: provisional.layout.stack }}>
        <SegmentedFilter options={MODE_OPTIONS} value={mode} onChange={busy ? undefined : onModeChange} accessibilityLabel="Sign in or create account" />

        {errorMessage ? (
          <AnnouncedText variant="caption" tone="negative" testID="sign-in-error">
            {errorMessage}
          </AnnouncedText>
        ) : null}

        {mode === 'create-account' ? (
          <TextField
            label="Display name"
            value={displayName}
            onChangeText={onDisplayNameChange}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            editable={!busy}
            testID="sign-in-display-name"
          />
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
          editable={!busy}
          testID="sign-in-email"
        />

        <TextField
          label="Password"
          value={password}
          onChangeText={onPasswordChange}
          secureTextEntry
          autoCapitalize="none"
          autoComplete={mode === 'create-account' ? 'new-password' : 'password'}
          textContentType={mode === 'create-account' ? 'newPassword' : 'password'}
          editable={!busy}
          testID="sign-in-password"
        />

        {mode === 'sign-in' ? (
          <AppText
            variant="labelEmphasis"
            tone="ivory"
            onPress={busy ? undefined : onForgotPassword}
            accessibilityRole="button"
            testID="sign-in-forgot-password">
            Forgot password?
          </AppText>
        ) : null}

        <Button
          label={mode === 'sign-in' ? 'Sign in' : 'Create account'}
          onPress={onSubmit}
          loading={submitting}
          disabled={googleSubmitting}
          testID="sign-in-submit"
        />

        <View className="flex-row items-center" style={{ gap: provisional.stackGap }}>
          <View className="flex-1">
            <Divider />
          </View>
          <AppText variant="caption" tone="secondary">
            or
          </AppText>
          <View className="flex-1">
            <Divider />
          </View>
        </View>

        <Button
          label="Continue with Google"
          variant="dark"
          onPress={onGooglePress}
          loading={googleSubmitting}
          disabled={submitting}
          testID="sign-in-google"
        />
      </View>
    </Screen>
  );
}
