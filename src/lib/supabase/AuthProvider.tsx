import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { clearOfflineCache } from '@/lib/offlineCache';

import { createAuthCallbackHandler, parseAuthCallbackUrl } from './authCallback';
import { getSupabaseClient } from './client';

// Required once per app for the native OAuth browser session to close itself and hand control back
// to the app after redirecting — has no effect on web, where Supabase's own page-reload flow applies.
WebBrowser.maybeCompleteAuthSession();

export type SignUpInput = { email: string; password: string; displayName: string };
export type SignUpResult = { confirmationRequired: boolean };

export type AuthContextValue = {
  session: Session | null;
  /** True until the initial session lookup resolves; callers should not render auth-gated UI yet. */
  initializing: boolean;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  /**
   * This project has email confirmations enabled (confirmed against the live project's config), so
   * Supabase returns a created user but no session until the address is confirmed. Callers must check
   * `confirmationRequired` rather than assume a successful call means the user is now signed in.
   */
  signUpWithPassword: (input: SignUpInput) => Promise<SignUpResult>;
  /**
   * Opens Google's sign-in in the system browser (native) or redirects the page (web). Scopes are
   * Supabase's Google-provider default (openid, email, profile) — nothing extra is requested.
   */
  signInWithGoogle: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  /** Verifies the emailed recovery code, then sets the new password. See ResetPasswordScreen. */
  confirmPasswordReset: (email: string, code: string, newPassword: string) => Promise<void>;
  /** Re-sends the sign-up confirmation email. See SignInScreen's confirmation-pending state. */
  resendSignUpConfirmation: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  // getSupabaseClient() (and the storage it touches) must never run during server-side rendering of
  // the web build — Expo Router's web output prerenders this provider on Node, where `window` does
  // not exist. useEffect never runs during that prerender, so creating the client here (not in the
  // component body) keeps it client-only; actions below are only ever invoked by user interaction,
  // which is also always client-side.
  const clientRef = useRef<ReturnType<typeof getSupabaseClient> | null>(null);
  const callbackHandlerRef = useRef<ReturnType<typeof createAuthCallbackHandler> | null>(null);

  const getClient = useCallback(() => {
    if (!clientRef.current) clientRef.current = getSupabaseClient();
    return clientRef.current;
  }, []);

  const getCallbackHandler = useCallback(() => {
    if (!callbackHandlerRef.current) callbackHandlerRef.current = createAuthCallbackHandler(getClient);
    return callbackHandlerRef.current;
  }, [getClient]);

  useEffect(() => {
    const supabase = getClient();
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitializing(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => listener.subscription.unsubscribe();
  }, [getClient]);

  useEffect(() => {
    // Web's redirect is handled by the client itself (detectSessionInUrl, see client.ts). Native has
    // no such mechanism, so the app must catch the confirmation/OAuth redirect itself: once if the
    // app is already running (the "url" event) and once if the link cold-launched it (getInitialURL).
    // Both can fire for the same link on some OS/version combinations; getCallbackHandler()'s dedupe
    // (shared with signInWithGoogle below) makes that safe.
    if (Platform.OS === 'web') return;

    function onUrl(url: string) {
      getCallbackHandler()
        .handleUrl(url)
        .catch((error) => console.warn('Failed to complete sign-in from link:', error));
    }

    Linking.getInitialURL().then((url) => {
      if (url) onUrl(url);
    });
    const subscription = Linking.addEventListener('url', ({ url }) => onUrl(url));
    return () => subscription.remove();
  }, [getCallbackHandler]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      initializing,

      async signInWithPassword(email, password) {
        const { error } = await getClient().auth.signInWithPassword({ email, password });
        if (error) throw error;
      },

      async signUpWithPassword({ email, password, displayName }) {
        const { data, error } = await getClient().auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName }, emailRedirectTo: Linking.createURL('auth/callback') },
        });
        if (error) throw error;
        // With email confirmations on (this project's setting), signUp succeeds but returns no
        // session until the address is confirmed — only a created (unconfirmed) user.
        return { confirmationRequired: !data.session };
      },

      async signInWithGoogle() {
        const supabase = getClient();
        const redirectTo = Linking.createURL('auth/callback');

        if (Platform.OS === 'web') {
          const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
          if (error) throw error;
          // The page navigates away here; on return, detectSessionInUrl (web-only, see client.ts)
          // exchanges the code and onAuthStateChange above picks up the new session.
          return;
        }

        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo, skipBrowserRedirect: true },
        });
        if (error) throw error;
        if (!data?.url) throw new Error('Supabase did not return a Google authorization URL.');

        const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
        if (result.type === 'cancel' || result.type === 'dismiss') return;
        if (result.type !== 'success' || !result.url) {
          throw new Error('Google sign-in did not complete.');
        }

        // Routed through the same handler/dedupe as the native email-confirmation deep link (see the
        // Linking effect above), since some OS/version combinations also fire a standard "url" event
        // for this same redirect alongside expo-web-browser's own result.
        const parsed = parseAuthCallbackUrl(result.url);
        if (parsed.kind === 'error') throw new Error(parsed.message);
        if (parsed.kind !== 'code') throw new Error('Google sign-in did not return a session.');

        await getCallbackHandler().exchangeCode(parsed.code);
      },

      async requestPasswordReset(email) {
        const { error } = await getClient().auth.resetPasswordForEmail(email);
        if (error) throw error;
      },

      async confirmPasswordReset(email, code, newPassword) {
        const { error: verifyError } = await getClient().auth.verifyOtp({ email, token: code, type: 'recovery' });
        if (verifyError) throw verifyError;
        const { error: updateError } = await getClient().auth.updateUser({ password: newPassword });
        if (updateError) throw updateError;
      },

      async resendSignUpConfirmation(email) {
        const { error } = await getClient().auth.resend({
          type: 'signup',
          email,
          options: { emailRedirectTo: Linking.createURL('auth/callback') },
        });
        if (error) throw error;
      },

      async signOut() {
        const { error } = await getClient().auth.signOut();
        if (error) throw error;
        await clearOfflineCache();
      },
    }),
    [session, initializing, getClient, getCallbackHandler],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
