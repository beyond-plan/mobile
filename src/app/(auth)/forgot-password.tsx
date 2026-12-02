import { useRouter } from 'expo-router';
import { useState } from 'react';

import { ForgotPasswordScreen } from '@/features/auth/ForgotPasswordScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';

function describeAuthError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}

export default function ForgotPasswordRoute() {
  const router = useRouter();
  const { requestPasswordReset } = useAuth();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit() {
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setSuccessMessage('Check your email for a reset code.');
      router.push({ pathname: '/reset-password', params: { email } });
    } catch (error) {
      setErrorMessage(describeAuthError(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ForgotPasswordScreen
      email={email}
      onEmailChange={setEmail}
      onSubmit={handleSubmit}
      submitting={submitting}
      errorMessage={errorMessage}
      successMessage={successMessage}
      onBackToSignIn={() => router.back()}
    />
  );
}
