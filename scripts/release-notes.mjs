#!/usr/bin/env node
/**
 * A release's notes: the CHANGELOG's section for one version, printed as it stands.
 *
 *   node scripts/release-notes.mjs v0.1.0      (or 0.1.0, or Unreleased)
 *
 * Fails when the CHANGELOG has no such section, or the section is empty.
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** The body of a version's `##` section, between its heading and the next. */
export function sectionOf(changelog, version) {
  const name = version.replace(/^v(?=\d)/, '');
  const lines = changelog.split(/\r?\n/);
  const heading = (line) => /^## /.test(line);
  const named = (line) => {
    const title = line.replace(/^## /, '').replace(/[[\]]/g, '').trim();
    return title === name || title.startsWith(`${name} `);
  };
  const start = lines.findIndex((line) => heading(line) && named(line));
  if (start < 0) return null;
  const end = lines.findIndex((line, i) => i > start && heading(line));
  return lines
    .slice(start + 1, end < 0 ? undefined : end)
    .join('\n')
    .trim();
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const version = process.argv[2];
  if (!version) {
    console.error('release notes: name a version (v0.1.0, 0.1.0 or Unreleased)');
    process.exit(2);
  }
  const notes = sectionOf(readFileSync(join(root, 'CHANGELOG.md'), 'utf8'), version);
  if (!notes) {
    console.error(`release notes: CHANGELOG.md has no section for ${version}, or it is empty`);
    process.exit(1);
  }
  console.log(notes);
}
