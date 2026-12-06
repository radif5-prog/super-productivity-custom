/**
 * Tells whether the only change in package-lock.json is the `libc` noise npm
 * adds/removes on this machine for the optional native packages.
 *
 * Used by npm-install.cmd: a routine `npm install` drops those `libc` fields
 * without changing a single dependency, and that has no business showing up as
 * a diff. A real dependency update would fail this check, so its lockfile
 * change is kept.
 *
 * Exit codes: 0 = only libc noise (safe to restore), 1 = anything else.
 */
const { execFileSync } = require('child_process');

const LOCK = 'package-lock.json';

/** Removes `"libc": [...]` / `"libc": "..."` members, whatever their value. */
const stripLibc = (json) => {
  const walk = (node) => {
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (node && typeof node === 'object') {
      delete node.libc;
      Object.values(node).forEach(walk);
    }
  };
  walk(json);
  return json;
};

const readJson = (text, label) => {
  try {
    return JSON.parse(text);
  } catch (err) {
    console.log(`[sp-lock-noise-check] cannot parse ${label}: ${err.message}`);
    process.exit(1);
  }
};

let head;
try {
  head = execFileSync('git', ['show', `HEAD:${LOCK}`], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
} catch (err) {
  console.log(`[sp-lock-noise-check] cannot read HEAD:${LOCK}: ${err.message}`);
  process.exit(1);
}

const worktree = require('fs').readFileSync(LOCK, 'utf8');

const a = JSON.stringify(stripLibc(readJson(head, `HEAD:${LOCK}`)));
const b = JSON.stringify(stripLibc(readJson(worktree, LOCK)));

if (a === b) {
  console.log('[sp-lock-noise-check] diff is libc-only');
  process.exit(0);
}

console.log('[sp-lock-noise-check] diff is a real dependency change');
process.exit(1);
