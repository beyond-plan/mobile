// Builds the public Prava website (GitHub Pages): a home page, the privacy policy and the
// account-deletion page the app stores require. The text comes from the same files the app uses
// (src/content/*.ts), so the site and the app can't drift apart.
//
//   node scripts/build-site.mjs --out <dir>           publish build: fails while any [BLANK] remains
//   node scripts/build-site.mjs --out <dir> --draft   local preview: builds anyway, marked as a draft
//
// Published by .github/workflows/pages.yml, which only runs when started by hand.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const draft = args.includes('--draft');
const outIndex = args.indexOf('--out');
if (outIndex === -1 || !args[outIndex + 1]) {
  console.error('Usage: node scripts/build-site.mjs --out <dir> [--draft]');
  process.exit(2);
}
const outDir = path.resolve(args[outIndex + 1]);

/** Loads one of the app's plain content modules (no imports) by compiling it to CommonJS. */
function loadContent(relativePath) {
  const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  const module = { exports: {} };
  vm.runInNewContext(outputText, { module, exports: module.exports });
  return module.exports;
}

const policy = loadContent('src/content/privacyPolicy.ts');
const deletion = loadContent('src/content/accountDeletion.ts');
const details = policy.POLICY_DETAILS;

const escapeHtml = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

// Prava's dark-only palette (src/theme/tokens.json).
const STYLE = `
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; background: #0D0D0D; color: #FFFFFF; font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
main { max-width: 720px; margin: 0 auto; padding: 32px 16px 64px; }
h1 { font-size: 28px; line-height: 1.25; margin: 0 0 4px; }
h2 { font-size: 19px; margin: 32px 0 8px; }
p, li { color: #A5A5A5; }
a { color: #F3E6DB; }
.subtitle { margin: 0 0 24px; }
.draft { background: #F3E6DB; color: #111111; border-radius: 12px; padding: 12px 16px; margin-bottom: 24px; font-weight: 600; }
.card { background: #1A1A1A; border: 1px solid #333333; border-radius: 18px; padding: 16px 20px; margin: 16px 0; }
nav { margin-top: 40px; display: flex; gap: 20px; flex-wrap: wrap; }
`;

function page(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · Prava</title>
<style>${STYLE}</style>
</head>
<body>
<main>
${draft ? '<p class="draft">Draft preview. Not yet in effect.</p>\n' : ''}${body}
<nav><a href="./">Prava</a><a href="privacy.html">Privacy policy</a><a href="delete-account.html">Delete your account</a></nav>
</main>
</body>
</html>
`;
}

const paragraphs = (items) => items.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');

const pages = {
  'index.html': page(
    'Prava',
    `<h1>Prava</h1>
<p class="subtitle">A travel planning app for trips, itineraries, budgets and documents, shared with the people you travel with.</p>
<div class="card"><p><a href="privacy.html">Privacy policy</a>: what we collect and why.</p>
<p><a href="delete-account.html">Delete your account</a>: how to delete your account and data.</p></div>`,
  ),
  'privacy.html': page(
    policy.PRIVACY_POLICY_TITLE,
    `<h1>${escapeHtml(policy.PRIVACY_POLICY_TITLE)}</h1>
<p class="subtitle">${escapeHtml(policy.PRIVACY_POLICY_EFFECTIVE)}</p>
${policy.PRIVACY_POLICY.map((s) => `<h2>${escapeHtml(s.heading)}</h2>\n${paragraphs(s.paragraphs)}`).join('\n')}`,
  ),
  'delete-account.html': page(
    'Delete your account',
    `<h1>Delete your Prava account</h1>
<p class="subtitle">Prava is run by ${escapeHtml(details.operatorName)}.</p>
<h2>In the app</h2>
<p>Open Prava, go to <strong>Profile → Delete account</strong>, type DELETE and confirm. It takes effect straight away.</p>
<h2>Without the app</h2>
<p>Email ${escapeHtml(details.contactEmail)} from the email address you use for Prava, with the subject “Delete my account”. We will delete your account within ${escapeHtml(details.deletionPeriod)}.</p>
<h2>What gets deleted</h2>
<ul>${deletion.ACCOUNT_DELETION_EFFECTS.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}</ul>
<p>See the <a href="privacy.html">privacy policy</a> for details.</p>`,
  ),
};

const blanks = [...new Set(Object.values(pages).join('\n').match(/\[[A-Z][A-Z ]+\]/g) ?? [])];
if (blanks.length > 0 && !draft) {
  console.error(`Not publishing: fill in these blanks first (POLICY_DETAILS in src/content/privacyPolicy.ts):\n  ${blanks.join('\n  ')}`);
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
for (const [file, html] of Object.entries(pages)) fs.writeFileSync(path.join(outDir, file), html);
// GitHub Pages: serve files as-is.
fs.writeFileSync(path.join(outDir, '.nojekyll'), '');
console.log(`Built ${Object.keys(pages).length} pages in ${outDir}${draft ? ` (draft; ${blanks.length} blanks remain)` : ''}`);
