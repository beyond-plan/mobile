// The only place the portal talks to the server. Every call is a database function that checks the staff
// member, their second factor and their role itself (supabase/migrations/20261217000000_admin_staff_access.sql).
// The key used here is the public one; there is no service key in the browser.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** Null when no project is configured: the portal then runs as the sample-data demo. */
export const supabase = url && key
  ? createClient(url, key, { auth: { storage: window.sessionStorage, detectSessionInUrl: false } }) // signed out when the tab closes
  : null;

const client = () => {
  if (!supabase) throw new Error('No server is configured.');
  return supabase;
};

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().rpc(name, args);
  if (error) throw new Error(error.code === '42501' && error.message.startsWith('permission denied') ? 'Not allowed.' : error.message);
  return data as T;
}

export type ServerRole = 'owner' | 'admin' | 'support' | 'finance' | 'viewer';
export type Me = { name: string; role: ServerRole; permissions: string[] };
export type StaffMember = { user_id: string; name: string; masked_email: string; role: ServerRole; active: boolean; second_factor: boolean; added_at: string };
export type LogRow = { id: number; at: string; actor: string; action: string; target: string | null; reason: string; before_value: string | null; after_value: string | null };

export const whoAmI = () => call<Me | null>('admin_whoami');
export const listStaff = () => call<StaffMember[]>('admin_list_staff');
export const rolePermissions = () => call<{ role: ServerRole; permission: string }[]>('admin_role_permissions');
export const addStaff = (email: string, role: ServerRole, reason: string) => call<void>('admin_add_staff', { p_email: email, p_role: role, p_reason: reason });
export const setStaff = (userId: string, role: ServerRole, active: boolean, reason: string) => call<void>('admin_set_staff', { p_user: userId, p_role: role, p_active: active, p_reason: reason });
export const auditLog = () => call<LogRow[]>('admin_audit_log', { p_limit: 200 });

export type Report = { id: string; created_at: string; status: 'open' | 'resolved'; message: string; screen: string | null; app_version: string | null; platform: string | null; last_error: string | null; masked_email: string };
export type ErrorGroup = { kind: 'crash' | 'request'; name: string; code: string | null; screen: string | null; detail: string | null; occurrences: number; people: number; versions: string | null; last_seen: string };
export type Settings = { invites_enabled: boolean; uploads_enabled: boolean; polls_enabled: boolean; visa_hints_enabled: boolean; banner_message: string | null; banner_ends_at: string | null; min_version: string | null };

export const listReports = () => call<Report[]>('admin_list_reports');
export const errorSummary = () => call<ErrorGroup[]>('admin_error_summary');
export const reporterEmail = (report: string, reason: string) => call<string>('admin_reporter_email', { p_report: report, p_reason: reason });
export const setReportStatus = (report: string, status: Report['status']) => call<void>('admin_set_report_status', { p_report: report, p_status: status });
export const updateSettings = (changes: Partial<Settings>, reason: string) => call<void>('admin_update_settings', { p_changes: changes, p_reason: reason });

/** The settings are public (the app reads them), so no function is needed. */
export async function readSettings(): Promise<Settings> {
  const { data, error } = await client().from('app_settings').select('invites_enabled, uploads_enabled, polls_enabled, visa_hints_enabled, banner_message, banner_ends_at, min_version').single();
  if (error) throw new Error(error.message);
  return data as Settings;
}
