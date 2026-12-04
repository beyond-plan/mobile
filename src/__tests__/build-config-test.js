/**
 * Native build setup: eas.json and the pre-build check (scripts/check-build-env.mjs) that stops a
 * build pointing at the wrong database or carrying a secret key.
 */
// Plain JavaScript on purpose, like site-build-test.js: this runs a Node script.
import { expect, it } from '@jest/globals';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd(); // Jest runs from the project root
const script = path.join(root, 'scripts', 'check-build-env.mjs');
const eas = JSON.parse(fs.readFileSync(path.join(root, 'eas.json'), 'utf8'));

const DEV = 'https://esblpeboaqfoqfulqkdy.supabase.co';
const PROD = 'https://equpshtbwqugbyakopri.supabase.co';
const jwt = (role) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.sig`;

const check = (profile, url, key) => {
  const env = { ...process.env, EAS_BUILD_PROFILE: profile, EXPO_PUBLIC_SUPABASE_URL: url, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key };
  for (const [name, value] of Object.entries(env)) if (value === undefined) delete env[name];
  return spawnSync(process.execPath, [script], { encoding: 'utf8', env });
};

it('runs the check before every EAS build', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  expect(pkg.scripts['eas-build-pre-install']).toBe('node scripts/check-build-env.mjs');
});

it('gives each build profile its own EAS environment, and only production goes to the stores', () => {
  for (const name of ['development', 'preview', 'production']) expect(eas.build[name].environment).toBe(name);
  expect(eas.build.development.developmentClient).toBe(true);
  expect(eas.build.preview.distribution).toBe('internal');
  expect(eas.build.production.distribution).toBe('store');
});

it('never stores values in eas.json', () => {
  expect(JSON.stringify(eas)).not.toMatch(/supabase|sb_|eyJ/i);
});

it.each([
  ['development', DEV, 'sb_publishable_x'],
  ['preview', DEV, jwt('anon')],
  ['production', `${PROD}/`, 'sb_publishable_x'],
])('accepts a correct %s environment', (profile, url, key) => {
  expect(check(profile, url, key).status).toBe(0);
});

it.each([
  ['missing variables', 'production', undefined, undefined, 'is not set'],
  ['production pointing at dev', 'production', DEV, 'sb_publishable_x', PROD],
  ['preview pointing at production', 'preview', PROD, 'sb_publishable_x', DEV],
  ['a secret key', 'production', PROD, 'sb_secret_x', 'secret key'],
  ['a service-role key', 'production', PROD, jwt('service_role'), 'secret key'],
  ['an unknown profile', 'staging', DEV, 'sb_publishable_x', 'Unknown build profile'],
])('stops a build with %s, without echoing the key', (_name, profile, url, key, message) => {
  const result = check(profile, url, key);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(message);
  if (key) expect(result.stderr + result.stdout).not.toContain(key);
});

it('does nothing outside EAS', () => {
  expect(check(undefined, undefined, undefined).status).toBe(0);
});
