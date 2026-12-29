#!/usr/bin/env node
/**
 * This checkout's pages over a copy of the package: what the documentation website runs before it builds, so that a change to a
 * page's text reaches the website with its next deploy and waits for no release.
 *
 *   node scripts/pages-over.mjs --package <folder>
 *
 * `<folder>` is the package as it was built or installed. Its pages/ become docs/ as this checkout holds it, written without
 * contexts, and its finished pages, docs/llms.txt and skills/ are written again from them (scripts/agent-pages.mjs). The entries,
 * the typings, the examples' manifest and the changelog stay the package's.
 *
 * The pages are laid over a package they describe and no other: one of the version this checkout holds, whose library is the one
 * that version's tag holds (projects/ui-kit has no difference from `v<version>`). A package of another version, and any package
 * once the library has changed, keeps the pages it came with, and the reason is printed: pages written for a library that is not
 * released yet name what that package does not have. A checkout that cannot read the tag is an error, since nothing could be
 * compared.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withoutContexts } from './docs-code.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** A package's pages/ as a folder of pages holds them now: every file, each page written without its contexts. */
export function pagesInto(docs, dist) {
  const pages = join(dist, 'pages');
  rmSync(pages, { recursive: true, force: true });
  cpSync(docs, pages, { recursive: true });
  for (const name of readdirSync(pages, { recursive: true })) {
    if (name.endsWith('.md')) writeFileSync(join(pages, name), withoutContexts(readFileSync(join(pages, name), 'utf8')));
  }
}

/** Git, run in a checkout: its exit status and what it printed. */
const gitIn = (cwd) => (args) => {
  const { status, stdout } = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return { status, text: (stdout ?? '').trim() };
};

/**
 * Whether a checkout's pages describe a package: `{ ok: true }`, or `{ ok: false, reason }` for a package that keeps its own.
 * `held` is the library's manifest in the checkout, `shipped` the package's, and `git` runs git there. It throws when the tag of
 * the version cannot be read.
 */
export function describes(held, shipped, git) {
  if (shipped.name !== held.name) return { ok: false, reason: `it is ${shipped.name}, and these are the pages of ${held.name}` };
  if (shipped.version !== held.version) {
    return { ok: false, reason: `it is version ${shipped.version}, and this checkout holds ${held.version}` };
  }
  const tag = `v${held.version}`;
  if (git(['rev-parse', '--quiet', '--verify', `refs/tags/${tag}^{commit}`]).status !== 0) {
    throw new Error(`this checkout has no tag ${tag} to hold its library to: fetch the tags, with the history they name`);
  }
  const changed = git(['diff', '--quiet', tag, '--', 'projects/ui-kit']).status;
  if (changed === 1) return { ok: false, reason: `the library has changed since ${tag}, and that package is ${tag}` };
  if (changed !== 0) throw new Error(`git could not compare projects/ui-kit with ${tag}`);
  return { ok: true };
}

/** The checkout's pages and the finished pages made from them, in a package. Returns the status of the finished pages' run. */
export function layOver(dist, checkout = root) {
  pagesInto(join(checkout, 'docs'), dist);
  return spawnSync(process.execPath, [join(checkout, 'scripts/agent-pages.mjs'), '--package', dist], { cwd: checkout, stdio: 'inherit' })
    .status;
}

// ── The command line ─────────────────────────────────────────────────────────────
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf('--package');
  const dist = at > 0 && process.argv[at + 1] ? resolve(process.argv[at + 1]) : null;
  if (!dist || !existsSync(join(dist, 'package.json'))) {
    console.error('pages-over: --package <folder> names the package to write the pages into, and that folder holds no package.json');
    process.exit(2);
  }
  const manifest = (folder) => JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
  const git = gitIn(root);
  let verdict;
  try {
    verdict = describes(manifest(join(root, 'projects/ui-kit')), manifest(dist), git);
  } catch (error) {
    console.error(`pages-over: ${error.message}`);
    process.exit(1);
  }
  if (!verdict.ok) {
    console.log(`pages-over: the package keeps its own pages: ${verdict.reason}`);
    process.exit(0);
  }
  const status = layOver(dist);
  if (status !== 0) process.exit(status ?? 1);
  console.log(
    `pages-over: the package holds the pages of this checkout, ${git(['rev-parse', '--short', 'HEAD']).text || 'at no commit git can name'}`,
  );
}
