import { Redirect } from 'expo-router';

import { useAuth } from '@/lib/supabase/AuthProvider';

/**
 * Landing target for Supabase's email-confirmation and web OAuth redirects (emailRedirectTo /
 * signInWithGoogle's redirectTo both point here via Linking.createURL('auth/callback')). Lives at
 * (auth)/auth/callback.tsx so the route resolves to /auth/callback — matching that redirect path —
 * while still nesting under the (auth) group's layout. On web, the Supabase client's own
 * detectSessionInUrl (see client.ts) exchanges the code and updates the session before this mounts;
 * the (auth) layout guard above then redirects signed-in users to "/" without this screen ever
 * rendering. This screen only covers what's left: the brief gap while that resolves, and a
 * bad/expired link, where sending back to sign-in is the safe default.
 */
export default function AuthCallbackRoute() {
  const { initializing } = useAuth();
  if (initializing) return null;
  return <Redirect href="/sign-in" />;
}
