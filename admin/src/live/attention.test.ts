// Run with `npm test` (Node's own test runner; no extra dependencies).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attention } from './attention.ts';

const now = Date.parse('2027-01-10T12:00:00Z');
const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();
const calm = { invites_enabled: true, uploads_enabled: true, polls_enabled: true, visa_hints_enabled: true, banner_message: null, banner_ends_at: null, min_version: null };
const report = (status: 'open' | 'resolved', days: number) => ({ id: `${status}${days}`, created_at: ago(days), status, message: 'x', screen: null, app_version: null, platform: null, last_error: null, masked_email: 'a•••@x' });
const error = (kind: 'crash' | 'request', people: number, days: number) => ({ kind, name: 'E', code: null, screen: 'home', detail: null, occurrences: 5, people, versions: null, last_seen: ago(days) });

test('nothing to do is an empty list', () => {
  assert.deepEqual(attention({ reports: [report('resolved', 5)], errors: [], settings: calm, now }), []);
});

test('open reports are counted, and turn urgent after two days', () => {
  const [fresh] = attention({ reports: [report('open', 0.5)], errors: [], settings: calm, now });
  assert.equal(fresh.title, '1 problem report open');
  assert.equal(fresh.tone, 'warn');
  const [old] = attention({ reports: [report('open', 0.5), report('open', 3), report('resolved', 9)], errors: [], settings: calm, now });
  assert.equal(old.title, '2 problem reports open');
  assert.equal(old.detail, 'The oldest has waited 3 days.');
  assert.equal(old.tone, 'bad');
});

test('recent crashes show; one-off or old errors do not', () => {
  const items = attention({ reports: [], errors: [error('crash', 1, 1), error('crash', 4, 3), error('request', 2, 0), error('request', 3, 0)], settings: calm, now });
  assert.deepEqual(items.map((i) => i.title), ['Crash: E', 'Requests failing: E']);
});

test('settings that change what people can do are listed', () => {
  const items = attention({ reports: null, errors: null, settings: { ...calm, invites_enabled: false, polls_enabled: false, banner_message: 'Hi', min_version: '2.0.0' }, now });
  assert.deepEqual(items.map((i) => i.key), ['paused', 'banner', 'version']);
  assert.equal(items[0].title, 'Paused: invites, polls');
});

test('a banner that has ended is not listed', () => {
  assert.deepEqual(attention({ reports: [], errors: [], settings: { ...calm, banner_message: 'Hi', banner_ends_at: ago(1) }, now }), []);
});

test('urgent items come first', () => {
  const items = attention({ reports: [report('open', 0)], errors: [error('crash', 1, 0)], settings: { ...calm, banner_message: 'Hi' }, now });
  assert.deepEqual(items.map((i) => i.tone), ['bad', 'warn', 'info']);
});
