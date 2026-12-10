import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

/** Switches we can change without releasing a new version (supabase/migrations/20261216000000). */
export type AppSettings = {
  invitesEnabled: boolean;
  uploadsEnabled: boolean;
  pollsEnabled: boolean;
  /** Off hides every visa and passport hint. */
  visaHintsEnabled: boolean;
  bannerMessage: string | null;
  /** ISO time the banner stops showing; null = until removed. */
  bannerEndsAt: string | null;
  /** Versions older than this are asked to update; null = no forced update. */
  minVersion: string | null;
};

/** Used until settings have been read once, and whenever they can't be: everything on, nothing forced. */
export const DEFAULT_SETTINGS: AppSettings = {
  invitesEnabled: true,
  uploadsEnabled: true,
  pollsEnabled: true,
  visaHintsEnabled: true,
  bannerMessage: null,
  bannerEndsAt: null,
  minVersion: null,
};

export async function fetchAppSettings(supabase: SupabaseClient<Database>): Promise<AppSettings> {
  const { data, error } = await supabase.from('app_settings').select('*').maybeSingle();
  if (error) throw error;
  if (!data) return DEFAULT_SETTINGS;
  return {
    invitesEnabled: data.invites_enabled,
    uploadsEnabled: data.uploads_enabled,
    pollsEnabled: data.polls_enabled,
    visaHintsEnabled: data.visa_hints_enabled,
    bannerMessage: data.banner_message,
    bannerEndsAt: data.banner_ends_at,
    minVersion: data.min_version,
  };
}

export function visibleBanner(settings: AppSettings, now: number = Date.now()): string | null {
  if (!settings.bannerMessage) return null;
  if (settings.bannerEndsAt && Date.parse(settings.bannerEndsAt) <= now) return null;
  return settings.bannerMessage;
}

const parts = (version: string) => (/^\d+\.\d+\.\d+$/.test(version) ? version.split('.').map(Number) : null);

/** True only when both are readable versions and `version` is older: never lock people out on a typo. */
export function isOlderVersion(version: string, minimum: string | null): boolean {
  const a = parts(version);
  const b = minimum ? parts(minimum) : null;
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}

/** The database's answer when a switch is off. */
export const PAUSED_CODE = 'TM001';
