// Builds the web version of Tomo for static hosting (Cloudflare Pages).
//
//   node scripts/build-web.mjs --url https://<address> --out <dir> [--host pages]
//
// Why a script: `expo export` is a production build, so it silently prefers .env.production.local and
// would point a test site at the production database. This reads the DEVELOPMENT project from .env.local,
// refuses anything else, and checks the finished files. A production web build needs its own decision.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEV_PROJECT = 'esblpeboaqfoqfulqkdy'; // beyond-plan
const PRODUCTION_PROJECT = 'equpshtbwqugbyakopri'; // prava-production

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const webUrl = arg('--url');
const outArg = arg('--out');
if (!webUrl?.startsWith('https://') || !outArg) {
  console.error('Usage: node scripts/build-web.mjs --url https://<address> --out <dir>');
  process.exit(2);
}
const outDir = path.resolve(outArg);

function readEnvFile(file) {
  const values = {};
  for (const line of fs.readFileSync(path.join(root, file), 'utf8').split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match) values[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
  return values;
}

const local = readEnvFile('.env.local');
const url = local.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = local.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
if (!url.includes(DEV_PROJECT)) {
  console.error(`.env.local must point at the development project (${DEV_PROJECT}).`);
  process.exit(1);
}
if (!key.startsWith('sb_publishable_')) {
  console.error('.env.local must hold the publishable key (sb_publishable_…), never a secret key.');
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
// Real environment variables win over the .env files, including .env.production.local.
const built = spawnSync(process.execPath, [path.join(root, 'node_modules', 'expo', 'bin', 'cli'), 'export', '-p', 'web', '--output-dir', outDir], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_SUPABASE_URL: url, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key, EXPO_PUBLIC_WEB_URL: webUrl },
});
if (built.status !== 0) process.exit(built.status ?? 1);

// Developer-only pages are not published.
for (const page of ['design-system.html', 'nativewind-spike.html', '_sitemap.html']) fs.rmSync(path.join(outDir, page), { force: true });

// Pages whose address contains an id are exported once as "[name].html". Cloudflare Pages can serve every address
// of that shape from that file (--host pages). Cloudflare Workers can't: it turns the rules into redirects that
// lose the id. So by default no rules are written, and reloading a trip page on a Workers site is not supported.
// Invite links don't need them: they are /invite?t=<token>.
if (arg('--host') === 'pages') {
  fs.writeFileSync(
    path.join(outDir, '_redirects'),
    [
      '/trips/:tripId/expense/new /trips/[tripId]/expense/new 200',
      '/trips/:tripId/activity/new /trips/[tripId]/activity/new 200',
      '/trips/:tripId/expense/:expenseId /trips/[tripId]/expense/[expenseId] 200',
      '/trips/:tripId/activity/:activityId /trips/[tripId]/activity/[activityId] 200',
      '/trips/:tripId/:page /trips/[tripId]/:page 200',
      '/trips/:tripId /trips/[tripId] 200',
      '',
    ].join('\n'),
  );
}

// Invite links are secrets: never send them on as a referrer.
fs.writeFileSync(
  path.join(outDir, '_headers'),
  [
    '/*',
    '  Referrer-Policy: no-referrer',
    '  X-Content-Type-Options: nosniff',
    '  X-Frame-Options: DENY',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
    '/_expo/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
  ].join('\n'),
);

// Check the result rather than trust it.
const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (full.includes(`${path.sep}_expo${path.sep}`) && full.endsWith('.js')) files.push(full);
  }
})(outDir);
const bundle = files.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
const problems = [];
if (bundle.includes(PRODUCTION_PROJECT)) problems.push('the production project address is in the build');
if (!bundle.includes(DEV_PROJECT)) problems.push('the development project address is missing');
if (!bundle.includes(webUrl)) problems.push('the web address is missing');
if (/sb_secret_[A-Za-z0-9_-]{10,}/.test(bundle)) problems.push('a secret key is in the build');
if (!fs.existsSync(path.join(outDir, 'invite', 'index.html')) && !fs.existsSync(path.join(outDir, 'invite.html'))) problems.push('the invite page is missing');
if (problems.length) {
  console.error(`Build rejected:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Web build ready in ${outDir}\nDatabase: development (${DEV_PROJECT}). Address baked into invite links: ${webUrl}`);
