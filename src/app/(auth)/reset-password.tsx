import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { ResetPasswordScreen } from '@/features/auth/ResetPasswordScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';

function describeAuthError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}

export default function ResetPasswordRoute() {
  const router = useRouter();
  const { email: emailParam } = useLocalSearchParams<{ email: string }>();
  const email = emailParam ?? '';
  const { confirmPasswordReset } = useAuth();

  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit() {
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await confirmPasswordReset(email, code, newPassword);
      // Verifying the code establishes a session, so the (tabs) guard takes it from here.
      router.replace('/');
    } catch (error) {
      setErrorMessage(describeAuthError(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ResetPasswordScreen
      email={email}
      code={code}
      onCodeChange={setCode}
      newPassword={newPassword}
      onNewPasswordChange={setNewPassword}
      onSubmit={handleSubmit}
      submitting={submitting}
      errorMessage={errorMessage}
    />
  );
}
