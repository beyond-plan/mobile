/**
 * The public website build (scripts/build-site.mjs): it must refuse to publish while the privacy
 * policy has blanks, and its pages must carry the same text as the app.
 */
// Plain JavaScript on purpose: this app's TypeScript setup has no Node.js types, and this test runs a
// Node script.
import { afterEach, beforeEach, expect, it } from '@jest/globals';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { ACCOUNT_DELETION_EFFECTS } from '@/content/accountDeletion';
import { PRIVACY_POLICY, PRIVACY_POLICY_BLANKS } from '@/content/privacyPolicy';

// Jest runs from the project root.
const script = path.join(process.cwd(), 'scripts', 'build-site.mjs');
const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });

let outDir;
beforeEach(() => {
  outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jenny-site-'));
});
afterEach(() => {
  fs.rmSync(outDir, { recursive: true, force: true });
});

it('refuses to publish while any policy blank is unfilled, writing nothing', () => {
  expect(PRIVACY_POLICY_BLANKS.length).toBeGreaterThan(0);
  const publishDir = path.join(outDir, 'publish');
  const result = run('--out', publishDir);
  expect(result.status).toBe(1);
  for (const blank of PRIVACY_POLICY_BLANKS) expect(result.stderr).toContain(blank);
  expect(fs.existsSync(publishDir)).toBe(false);
});

it('builds a marked draft preview with the app’s own text', () => {
  const result = run('--out', outDir, '--draft');
  expect(result.status).toBe(0);
  expect(fs.readdirSync(outDir).sort()).toEqual(['.nojekyll', 'delete-account.html', 'index.html', 'privacy.html']);

  const privacy = fs.readFileSync(path.join(outDir, 'privacy.html'), 'utf8');
  expect(privacy).toContain('Draft preview. Not yet in effect.');
  for (const section of PRIVACY_POLICY) expect(privacy).toContain(`<h2>${section.heading}</h2>`);

  const deletion = fs.readFileSync(path.join(outDir, 'delete-account.html'), 'utf8');
  expect(deletion).toContain('Profile → Delete account');
  for (const effect of ACCOUNT_DELETION_EFFECTS) expect(deletion).toContain(effect);
});
