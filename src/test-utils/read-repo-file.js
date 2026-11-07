// Test-only helper: read a file relative to the repository root (Jest runs in Node).
// Plain JS so the app's TypeScript config does not need Node type definitions.
const { readFileSync } = require('fs');
const { join } = require('path');

const repoRoot = join(__dirname, '..', '..');

module.exports = {
  readRepoFile: (relativePath) => readFileSync(join(repoRoot, relativePath), 'utf8'),
  repoPath: (relativePath) => join(repoRoot, relativePath),
};
