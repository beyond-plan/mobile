// What the live Home screen says needs doing. Rules only, no fetching, so they can be tested.
import type { ErrorGroup, Report, Settings } from './api';

export type Item = { key: string; tone: 'bad' | 'warn' | 'info'; title: string; detail: string; page: 'Support' | 'Controls' };

const DAY = 24 * 60 * 60 * 1000;
/** Errors older than this are history, not something to act on today. */
const RECENT = 2 * DAY;
/** A refused request is often expected (an expired link); several people hitting it is not. */
const PEOPLE_FOR_REQUEST = 3;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function attention({ reports, errors, settings, now }: { reports: Report[] | null; errors: ErrorGroup[] | null; settings: Settings; now: number }): Item[] {
  const items: Item[] = [];

  const open = (reports ?? []).filter((r) => r.status === 'open');
  if (open.length) {
    const days = Math.floor((now - Math.min(...open.map((r) => Date.parse(r.created_at)))) / DAY);
    items.push({
      key: 'reports', tone: days >= 2 ? 'bad' : 'warn', page: 'Support',
      // The server sends at most 200, open ones first.
      title: `${open.length >= 200 ? '200 or more problem reports' : plural(open.length, 'problem report')} open`,
      detail: days >= 1 ? `The oldest has waited ${plural(days, 'day')}.` : 'The oldest arrived today.',
    });
  }

  for (const e of errors ?? []) {
    if (now - Date.parse(e.last_seen) > RECENT) continue;
    if (e.kind === 'request' && e.people < PEOPLE_FOR_REQUEST) continue;
    items.push({
      key: `error|${e.kind}|${e.name}|${e.code}|${e.screen}`, tone: e.kind === 'crash' ? 'bad' : 'warn', page: 'Support',
      title: `${e.kind === 'crash' ? 'Crash' : 'Requests failing'}: ${[e.name, e.code].filter(Boolean).join(' · ')}`,
      detail: `${plural(e.people, 'person', 'people')}, ${e.occurrences}× in 14 days${e.screen ? `, on ${e.screen}` : ''}.`,
    });
  }

  const paused = [!settings.invites_enabled && 'invites', !settings.uploads_enabled && 'document uploads', !settings.polls_enabled && 'polls', !settings.visa_hints_enabled && 'visa hints'].filter(Boolean);
  if (paused.length) items.push({ key: 'paused', tone: 'warn', page: 'Controls', title: `Paused: ${paused.join(', ')}`, detail: 'People can’t use this until you resume it.' });

  if (settings.banner_message && (!settings.banner_ends_at || Date.parse(settings.banner_ends_at) > now)) {
    items.push({ key: 'banner', tone: 'info', page: 'Controls', title: 'A banner is showing', detail: `“${settings.banner_message}”${settings.banner_ends_at ? '' : ' It stays until you remove it.'}` });
  }
  if (settings.min_version) items.push({ key: 'version', tone: 'info', page: 'Controls', title: `Updates required below ${settings.min_version}`, detail: 'Older apps are blocked until updated.' });

  const rank = { bad: 0, warn: 1, info: 2 };
  return items.sort((a, b) => rank[a.tone] - rank[b.tone]);
}
