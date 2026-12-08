import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { loggingFetch } from '@/lib/errorLog';
import type { Database } from '@/types/database';

import { readSupabaseEnv } from './env';

let client: SupabaseClient<Database> | null = null;

/**
 * Lazily creates the singleton Supabase client (never at module-eval time, so importing this file
 * doesn't crash an app that hasn't configured Supabase yet). Throws with a clear message if
 * EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY are missing — callers that want to
 * degrade gracefully (e.g. keep showing sample fixtures) should check `hasSupabaseEnv()` first rather
 * than relying on a caught exception.
 *
 * A development project exists and local environment values are configured, but the migration and live queries have not yet been verified against it (see supabase/README.md).
 */
export function getSupabaseClient(): SupabaseClient<Database> {
  if (client) return client;
  const env = readSupabaseEnv();
  if (!env) {
    throw new Error(
      'Supabase is not configured: set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ' +
        '(copy .env.example to .env.local and fill them in).',
    );
  }
  client = createClient<Database>(env.url, env.publishableKey, {
    // Notes refused requests (status and code only) so faults can be fixed.
    global: { fetch: loggingFetch((input, init) => fetch(input, init)) },
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      // Web needs the client to read the OAuth code/tokens Supabase appends to the page URL on
      // redirect back; native has no URL bar, so AuthProvider.signInWithGoogle handles that leg
      // itself via expo-web-browser + exchangeCodeForSession instead.
      detectSessionInUrl: Platform.OS === 'web',
      flowType: 'pkce',
    },
  });
  return client;
}
