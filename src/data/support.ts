import type { SupabaseClient } from '@supabase/supabase-js';

import type { ErrorRecord } from '@/lib/errorLog';
import type { Database } from '@/types/database';

export const MAX_REPORT_LENGTH = 2000;

type About = { appVersion: string; platform: string };

export function validateReport(message: string): string | null {
  const text = message.trim();
  if (!text) return 'Tell us what happened.';
  if (text.length > MAX_REPORT_LENGTH) return `Keep it under ${MAX_REPORT_LENGTH} characters.`;
  return null;
}

export async function sendProblemReport(
  supabase: SupabaseClient<Database>,
  report: About & { message: string; screen: string | null; lastError: string | null },
): Promise<void> {
  // No .select(): the app may send reports but not read them.
  const { error } = await supabase.from('problem_reports').insert({
    message: report.message.trim(),
    screen: report.screen,
    app_version: report.appVersion,
    platform: report.platform,
    last_error: report.lastError,
  });
  if (error) throw error;
}

export async function sendErrorRecord(supabase: SupabaseClient<Database>, record: ErrorRecord, about: About): Promise<void> {
  const { error } = await supabase.from('app_errors').insert({ ...record, app_version: about.appVersion, platform: about.platform });
  if (error) throw error;
}
