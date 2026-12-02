import { hasSupabaseEnv, readSupabaseEnv } from '@/lib/supabase/env';

// `EXPO_PUBLIC_*` references are inlined by babel-preset-expo at TRANSFORM time (Metro, and jest-expo
// shares the same babel config) — not read dynamically at runtime. Mutating process.env in a running
// test has no effect on an already-transformed module, so only the as-transformed (unset, in this
// repo/CI) case can be exercised here. See env.ts's own comment for what this means for real usage.
describe('Supabase env', () => {
  it('is null/false when unset, which is this repo\'s actual state until .env.local is filled in', () => {
    expect(readSupabaseEnv()).toBeNull();
    expect(hasSupabaseEnv()).toBe(false);
  });
});
