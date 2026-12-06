import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { SignInScreen, type SignInMode } from '@/features/auth/SignInScreen';
import { hasSeenOnboarding } from '@/lib/onboarding';
import { useAuth } from '@/lib/supabase/AuthProvider';

function describeAuthError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}

export default function SignInRoute() {
  const router = useRouter();
  const { signInWithPassword, signUpWithPassword, signInWithGoogle, resendSignUpConfirmation } = useAuth();

  const [mode, setMode] = useState<SignInMode>('sign-in');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationPendingEmail, setConfirmationPendingEmail] = useState<string | null>(null);
  const [resendingConfirmation, setResendingConfirmation] = useState(false);
  const [resendSuccessMessage, setResendSuccessMessage] = useState<string | null>(null);

  // The first time the app opens on this phone, the intro pages come before sign-in.
  const [introChecked, setIntroChecked] = useState(false);
  useEffect(() => {
    let current = true;
    hasSeenOnboarding().then((seen) => {
      if (!current) return;
      if (seen) setIntroChecked(true);
      else router.replace('/onboarding');
    });
    return () => {
      current = false;
    };
  }, [router]);

  function changeMode(nextMode: SignInMode) {
    setMode(nextMode);
    setErrorMessage(null);
  }

  async function handleSubmit() {
    setErrorMessage(null);
    setSubmitting(true);
    try {
      if (mode === 'sign-in') {
        await signInWithPassword(email, password);
        // On success, the (tabs)/(auth) layout guards redirect automatically once the session updates.
      } else {
        const { confirmationRequired } = await signUpWithPassword({ email, password, displayName });
        if (confirmationRequired) {
          setConfirmationPendingEmail(email);
        }
        // Else: this project has email confirmations on, so this branch isn't expected in practice;
        // if it ever isn't required, the layout guard redirects once the session updates, same as sign-in.
      }
    } catch (error) {
      setErrorMessage(describeAuthError(error));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendConfirmation() {
    if (!confirmationPendingEmail) return;
    setErrorMessage(null);
    setResendSuccessMessage(null);
    setResendingConfirmation(true);
    try {
      await resendSignUpConfirmation(confirmationPendingEmail);
      setResendSuccessMessage('Confirmation email sent.');
    } catch (error) {
      setErrorMessage(describeAuthError(error));
    } finally {
      setResendingConfirmation(false);
    }
  }

  async function handleGooglePress() {
    setErrorMessage(null);
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      setErrorMessage(describeAuthError(error));
    } finally {
      setGoogleSubmitting(false);
    }
  }

  if (!introChecked) return null;

  return (
    <SignInScreen
      mode={mode}
      onModeChange={changeMode}
      displayName={displayName}
      onDisplayNameChange={setDisplayName}
      email={email}
      onEmailChange={setEmail}
      password={password}
      onPasswordChange={setPassword}
      onSubmit={handleSubmit}
      submitting={submitting}
      onGooglePress={handleGooglePress}
      googleSubmitting={googleSubmitting}
      onForgotPassword={() => router.push('/forgot-password')}
      errorMessage={errorMessage}
      confirmationPendingEmail={confirmationPendingEmail}
      onResendConfirmation={handleResendConfirmation}
      resendingConfirmation={resendingConfirmation}
      resendSuccessMessage={resendSuccessMessage}
      onDismissConfirmationPending={() => {
        setConfirmationPendingEmail(null);
        setResendSuccessMessage(null);
        setErrorMessage(null);
        setMode('sign-in');
      }}
    />
  );
}
