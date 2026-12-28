#!/usr/bin/env node
/**
 * The version check: a release's number and its changelog held to the difference between the API and hooks goldens and the last
 * release's (the newest `v*` tag), so a release is numbered by what it changes, every time.
 *
 *   node scripts/version.mjs
 *
 * While the package's version is the last release's, nothing is held: no release is being cut. Once the version moves:
 * - the difference calls for a Breaking release (a line removed or changed), an addition (lines added alone) or a fix (no line
 *   moved), and the version must be the one that call gives: under `0.x` a Breaking release and an addition are the next minor and
 *   a fix the next patch; from `1.0` a Breaking release is the next major, an addition the next minor and a fix the next patch.
 *   From `0.x`, `1.0.0` is taken whatever the call: the first stable release is a choice, not a difference;
 * - the changelog has the version's section, and it holds a `### Breaking` part exactly when the difference removes or changes a
 *   line.
 * A refusal names the call and the version that fits it. The goldens read are `contracts/` as committed, which `check:api` holds
 * to the built package, against `contracts/` at the tag.
 *
 * A checkout with no tags (a shallow clone) fetches the `v*` tags first; with none readable it refuses rather than pass unread.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { recordDifference } from './api-record.mjs';
import { sectionOf } from './release-notes.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GOLDENS = ['api.txt', 'hooks.txt'];

/** A version's three numbers, or null for anything but `x.y.z`. */
export function parse(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  return m ? m.slice(1).map(Number) : null;
}

/** What a difference calls for: a removed or changed line is Breaking, an added line alone an addition, nothing a fix. */
export function callOf({ removed, added }) {
  return removed > 0 ? 'breaking' : added > 0 ? 'addition' : 'fix';
}

/** The version a call gives after the last release. */
export function fitting(last, call) {
  const [major, minor, patch] = parse(last);
  if (major === 0) return call === 'fix' ? `0.${minor}.${patch + 1}` : `0.${minor + 1}.0`;
  if (call === 'breaking') return `${major + 1}.0.0`;
  return call === 'addition' ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;
}

const SAID = {
  breaking: 'a Breaking release (a line removed or changed)',
  addition: 'an addition (lines added alone)',
  fix: 'a fix (no line moved)',
};

/**
 * The decision. `section` is the changelog's section for `version` (null when there is none). Returns `{ ok: true, note }` or
 * `{ ok: false, refusals: [...] }`.
 */
export function decideVersion({ last, version, removed, added, section }) {
  if (!parse(version)) return { ok: false, refusals: [`the version ${version} is not x.y.z`] };
  if (version === last) return { ok: true, note: `the version is the last release's (${last}); no release is being cut` };
  const call = callOf({ removed, added });
  const fits = fitting(last, call);
  const [lastMajor] = parse(last);
  const refusals = [];
  const stable = lastMajor === 0 && version === '1.0.0';
  if (version !== fits && !stable) {
    refusals.push(`the difference from ${last} calls for ${SAID[call]}, so the version is ${fits}, not ${version}`);
  }
  if (section === null) {
    refusals.push(`CHANGELOG.md has no section for ${version}`);
  } else {
    const breaking = /^### Breaking\b/m.test(section);
    if (removed > 0 && !breaking) {
      refusals.push(
        `the difference removes or changes ${removed} line(s), so ${version}'s section needs a ### Breaking part, and it has none`,
      );
    }
    if (removed === 0 && breaking) {
      refusals.push(`${version}'s section has a ### Breaking part, and the difference removes or changes no line`);
    }
  }
  return refusals.length ? { ok: false, refusals } : { ok: true, note: `${version} is ${SAID[call]} after ${last}, as its changelog says` };
}

/** The lines removed and added between two copies of the goldens. */
export function difference(before, now) {
  let removed = 0;
  let added = 0;
  for (const name of GOLDENS) {
    const moved = recordDifference(before[name] ?? '', now[name] ?? '');
    removed += moved.removed.length;
    added += moved.added.length;
  }
  return { removed, added };
}

const git = (args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' });

/** The last release: the newest `v*` tag reachable from here, else the newest by version once the tags are fetched. */
function lastRelease() {
  const described = git(['describe', '--tags', '--abbrev=0', '--match', 'v*', 'HEAD']);
  if (described.status === 0) return described.stdout.trim();
  git(['fetch', '--quiet', '--depth=1', 'origin', '+refs/tags/v*:refs/tags/v*']);
  const listed = git(['tag', '--list', 'v*', '--sort=-v:refname']);
  return listed.status === 0 ? (listed.stdout.split('\n').find((tag) => parse(tag.slice(1))) ?? null) : null;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const version = JSON.parse(readFileSync(join(root, 'projects/ui-kit/package.json'), 'utf8')).version;
  const tag = lastRelease();
  if (!tag) {
    console.error('version: no v* tag could be read, so the version cannot be held to a difference; fetch the tags and run again');
    process.exit(1);
  }
  const before = {};
  const now = {};
  for (const name of GOLDENS) {
    const shown = git(['show', `${tag}:contracts/${name}`]);
    before[name] = shown.status === 0 ? shown.stdout.replace(/\r\n/g, '\n') : '';
    const file = join(root, 'contracts', name);
    now[name] = existsSync(file) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
  }
  const { removed, added } = difference(before, now);
  const section = sectionOf(readFileSync(join(root, 'CHANGELOG.md'), 'utf8'), version);
  const verdict = decideVersion({ last: tag.slice(1), version, removed, added, section });
  if (verdict.ok) {
    console.log(`version: ${verdict.note} (against ${tag}: ${removed} line(s) removed or changed, ${added} added)`);
  } else {
    console.error(`version: ${version} is refused, against ${tag} (${removed} line(s) removed or changed, ${added} added):`);
    for (const refusal of verdict.refusals) console.error(`  - ${refusal}`);
    process.exit(1);
  }
}
