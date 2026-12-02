import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/lib/supabase/AuthProvider';

/** Already-signed-in users land here only transiently (e.g. a stale deep link); send them to the app. */
export default function AuthLayout() {
  const { session, initializing } = useAuth();

  if (initializing) return null;
  if (session) return <Redirect href="/" />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
