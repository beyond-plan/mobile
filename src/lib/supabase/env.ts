export type SupabaseEnv = { url: string; publishableKey: string };

/**
 * Reads EXPO_PUBLIC_* env vars (see .env.example — copy to .env.local, which is gitignored, and fill
 * in). Returns null rather than throwing so callers can decide how to degrade (e.g. keep showing
 * sample fixtures) when Supabase isn't configured yet.
 *
 * IMPORTANT: babel-preset-expo inlines `process.env.EXPO_PUBLIC_*` references at TRANSFORM time, not
 * at runtime — so after creating/editing .env.local you must restart the Metro dev server (and Jest,
 * if running) for the new values to take effect. This also means this function cannot be meaningfully
 * unit-tested for the "configured" case by mutating process.env at test runtime; see
 * src/__tests__/supabase-env-test.ts.
 */
export function readSupabaseEnv(): SupabaseEnv | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

export function hasSupabaseEnv(): boolean {
  return readSupabaseEnv() !== null;
}
