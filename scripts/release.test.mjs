/**
 * The release workflow's decisions: every refusal beside the same facts one step from proceeding, so each test is a pair that
 * changes one fact and must disagree.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { decide, gather, run } from './release.mjs';

const HEAD = 'a'.repeat(40);
const MERGE = 'b'.repeat(40);
const TREE = 'd'.repeat(40);
const GREEN = { id: 21, status: 'completed', conclusion: 'success' };

/** A dispatch that proceeds: the version is the package's, one ready pull request on the head, CI green, main below it. */
const ready = (over = {}) => ({
  event: 'dispatch',
  version: '0.2.0',
  packageVersion: '0.2.0',
  head: HEAD,
  branch: 'topic',
  open: [{ number: 3, head: HEAD, draft: false }],
  merged: [],
  files: ['projects/ui-kit/src/public-api.ts'],
  ci: { id: 11, status: 'completed', conclusion: 'success' },
  mainIsAncestor: true,
  tagCommit: null,
  published: false,
  released: false,
  ...over,
});

/** The same branch after its pull request merged: CI green on its head, and the head, the merge and the dispatch one tree. */
const resumed = (over = {}) =>
  ready({
    open: [],
    merged: [{ number: 3, head: HEAD, mergeCommit: MERGE }],
    files: undefined,
    ci: GREEN,
    trees: { head: TREE, prHead: TREE, merge: TREE },
    ...over,
  });

/** A pushed tag that proceeds: the package's version, on a commit main holds, CI green there, nothing published. */
const tagged = (over = {}) => ({
  event: 'tag',
  version: '0.2.0',
  packageVersion: '0.2.0',
  head: HEAD,
  onMain: true,
  ci: { id: 40, status: 'completed', conclusion: 'success' },
  published: false,
  released: false,
  ...over,
});

/**
 * The world `gather` reads, planted: the branch's pull request #3 merged as MERGE from HEAD, the run dispatched on HEAD, CI's
 * newest run on HEAD ending `conclusion`, and the merge commit's tree `mergeTree`. No tag, no release, nothing published.
 */
function world({ conclusion = 'success', mergeTree = TREE, event = 'workflow_dispatch', ref = 'topic', ancestor = true } = {}) {
  const env = { GITHUB_REPOSITORY: 'owner/kit', GITHUB_EVENT_NAME: event, GITHUB_REF_NAME: ref, VERSION: '0.2.0' };
  const trees = { [HEAD]: TREE, [MERGE]: mergeTree };
  const asked = [];
  return {
    asked,
    env: (name) => env[name],
    packageVersion: () => '0.2.0',
    npmView: () => null,
    run: (file, args) => {
      if (args[0] === 'rev-parse' && args[1] === 'HEAD') return { ok: true, out: HEAD };
      if (args[0] === 'rev-parse') return { ok: true, out: trees[args[1].replace('^{tree}', '')] };
      if (args[0] === 'merge-base') return { ok: ancestor, out: '' };
      return { ok: true, out: '' };
    },
    api: (path) => {
      asked.push(path);
      if (!path.includes('/actions/workflows/ci.yml/runs')) return null;
      const runs = path.includes(`head_sha=${HEAD}`)
        ? [{ id: 31, status: 'completed', conclusion, created_at: '2026-01-02T00:00:00Z' }]
        : [];
      return { workflow_runs: runs };
    },
    apiList: (path) =>
      path.includes('state=closed') ? [{ number: 3, head: { sha: HEAD }, merge_commit_sha: MERGE, merged_at: '2026-01-02T00:00:00Z' }] : [],
  };
}

describe('the release decides', () => {
  it('a ready, green pull request on the dispatched head runs every step', () => {
    const answer = decide(ready());
    assert.equal(answer.refuse, undefined);
    assert.equal(answer.mode, 'release');
    assert.equal(answer.pr, 3);
    assert.deepEqual(answer.steps, { build: true, merge: true, tag: true, publish: true, release: true });
  });

  it('a version unequal to the package is refused; the equal one proceeds', () => {
    assert.match(decide(ready({ version: '9.9.9' })).refuse, /The version 9\.9\.9 is not the package's, 0\.2\.0/);
    assert.equal(decide(ready({ version: '0.2.0' })).refuse, undefined);
  });

  it('a version written with a "v" or as words is refused', () => {
    assert.match(decide(ready({ version: 'v0.2.0' })).refuse, /is not a version/);
    assert.match(decide(ready({ version: 'next' })).refuse, /is not a version/);
  });

  it('a draft is refused; the same pull request marked ready proceeds', () => {
    assert.match(decide(ready({ open: [{ number: 3, head: HEAD, draft: true }] })).refuse, /#3 is a draft: mark it ready/);
    assert.equal(decide(ready({ open: [{ number: 3, head: HEAD, draft: false }] })).refuse, undefined);
  });

  it('a red head is refused, and one still running, and one with no run; a green one proceeds', () => {
    assert.match(decide(ready({ ci: { id: 12, status: 'completed', conclusion: 'failure' } })).refuse, /not green: run 12 ended "failure"/);
    assert.match(decide(ready({ ci: { id: 13, status: 'in_progress', conclusion: null } })).refuse, /is in_progress \(run 13\)/);
    assert.match(decide(ready({ ci: null })).refuse, /has no CI run on its head/);
    assert.equal(decide(ready({ ci: { id: 14, status: 'completed', conclusion: 'success' } })).refuse, undefined);
  });

  it('a head the branch has moved past is refused', () => {
    assert.match(decide(ready({ open: [{ number: 3, head: 'c'.repeat(40), draft: false }] })).refuse, /the branch moved/);
  });

  it('main not below the head is refused, so the merged tree is the checked one', () => {
    assert.match(decide(ready({ mainIsAncestor: false })).refuse, /main is not an ancestor/);
  });

  it('a change to a workflow file is refused, naming the file; the same pull request without it proceeds', () => {
    const files = ['.github/workflows/release.yml', 'scripts/release.mjs'];
    assert.match(decide(ready({ files })).refuse, /changes \.github\/workflows\/release\.yml, and the workflow's own token/);
    assert.equal(decide(ready({ files: ['scripts/release.mjs'] })).refuse, undefined);
  });

  it('two open pull requests, or none and nothing merged from the head, are refused', () => {
    const two = [
      { number: 3, head: HEAD, draft: false },
      { number: 4, head: HEAD, draft: false },
    ];
    assert.match(decide(ready({ open: two })).refuse, /has 2 open pull requests/);
    assert.match(decide(ready({ open: [], merged: [] })).refuse, /no open pull request to main, and none merged/);
  });

  it('a tag or a published version before the merge is refused: nothing is moved or published again', () => {
    assert.match(decide(ready({ tagCommit: 'c'.repeat(40) })).refuse, /exists already, on ccccccc, before the merge/);
    assert.match(decide(ready({ published: true })).refuse, /on the registry already, though pull request #3 is not merged/);
  });

  it('run again after the merge, it resumes only on a head whose checks passed: no merge, then the tag, the publish and the release as they are missing', () => {
    assert.match(decide(resumed({ ci: null })).refuse, /#3 is merged, but its head aaaaaaa has no CI run/);
    const answer = decide(resumed());
    assert.equal(answer.refuse, undefined);
    assert.equal(answer.mode, 'resume');
    assert.equal(answer.mergeCommit, MERGE);
    assert.deepEqual(answer.steps, { build: true, merge: false, tag: true, publish: true, release: true });
  });

  it('a resume refuses a red head, one still running, and one with no run; a green one proceeds', () => {
    assert.match(
      decide(resumed({ ci: { id: 22, status: 'completed', conclusion: 'failure' } })).refuse,
      /not green: run 22 ended "failure"/,
    );
    assert.match(decide(resumed({ ci: { id: 23, status: 'in_progress', conclusion: null } })).refuse, /is in_progress \(run 23\)/);
    assert.match(decide(resumed({ ci: null })).refuse, /has no CI run/);
    assert.equal(decide(resumed({ ci: GREEN })).refuse, undefined);
  });

  it('a resume refuses a merge commit holding another tree than the head CI checked (main moved under the merge); one tree proceeds', () => {
    const moved = { head: TREE, prHead: 'e'.repeat(40), merge: TREE };
    assert.match(decide(resumed({ trees: moved })).refuse, /merge commit bbbbbbb holds another tree than its head aaaaaaa/);
    assert.equal(decide(resumed({ trees: { head: TREE, prHead: TREE, merge: TREE } })).refuse, undefined);
  });

  it('a resume refuses a dispatched head holding another tree than the merge commit, and trees it did not read', () => {
    assert.match(
      decide(resumed({ trees: { head: 'e'.repeat(40), prHead: TREE, merge: TREE } })).refuse,
      /dispatched head aaaaaaa holds another tree/,
    );
    assert.match(decide(resumed({ trees: undefined })).refuse, /were not read/);
  });

  it('a planted red-CI resume, gathered as the workflow gathers it, is refused; the same resume green proceeds', () => {
    const red = world({ conclusion: 'failure' });
    const facts = gather(red);
    assert.deepEqual(facts.ci, { id: 31, status: 'completed', conclusion: 'failure' });
    assert.ok(
      red.asked.some((path) => path.includes(`ci.yml/runs?head_sha=${HEAD}&`)),
      'CI read on the merged head',
    );
    assert.match(decide(facts).refuse, /CI on pull request #3's head aaaaaaa is not green: run 31 ended "failure"/);
    const green = decide(gather(world({ conclusion: 'success' })));
    assert.equal(green.refuse, undefined);
    assert.equal(green.mode, 'resume');
  });

  it("a resume gathered over a merge commit whose tree is not its head's is refused", () => {
    assert.match(decide(gather(world({ mergeTree: 'e'.repeat(40) }))).refuse, /holds another tree than its head/);
  });

  it('resumed from the merge commit itself (the branch fast-forwarded to it), it finds the same pull request', () => {
    assert.equal(decide(resumed({ head: MERGE })).pr, 3);
  });

  it('resumed after the tag, it keeps the tag on the merge commit and never moves one elsewhere', () => {
    assert.equal(decide(resumed({ tagCommit: MERGE })).steps.tag, false);
    assert.match(decide(resumed({ tagCommit: 'c'.repeat(40) })).refuse, /a pushed tag is never moved/);
  });

  it('resumed with everything in place, it does nothing', () => {
    const answer = decide(resumed({ tagCommit: MERGE, published: true, released: true }));
    assert.equal(answer.mode, 'done');
    assert.deepEqual(answer.steps, { build: false, merge: false, tag: false, publish: false, release: false });
  });

  it('a version the registry holds is never published again on a resume; a missing one is', () => {
    assert.equal(decide(resumed({ tagCommit: MERGE, published: true })).steps.publish, false);
    assert.equal(decide(resumed({ tagCommit: MERGE, published: false })).steps.publish, true);
  });

  it('a dispatch with no version is a rehearsal: it builds, and sends nothing', () => {
    const answer = decide({ event: 'dispatch', version: '', packageVersion: '0.2.0', head: HEAD });
    assert.equal(answer.mode, 'rehearsal');
    assert.deepEqual(answer.steps, { build: true, merge: false, tag: false, publish: false, release: false });
  });

  it("a pushed tag publishes unless the registry holds its version, and is refused when it is not the package's", () => {
    assert.deepEqual(decide(tagged()).steps, {
      build: true,
      merge: false,
      tag: false,
      publish: true,
      release: true,
    });
    assert.equal(decide(tagged({ published: true })).mode, 'done');
    assert.match(decide(tagged({ version: '0.3.0' })).refuse, /is not the package's/);
  });

  it('a pushed tag is refused off main, and on a commit CI has not passed; on main and green it proceeds', () => {
    assert.match(decide(tagged({ onMain: false })).refuse, /is on aaaaaaa, which is not on main/);
    assert.match(decide(tagged({ ci: null })).refuse, /CI on the tagged commit aaaaaaa has no run/);
    assert.match(decide(tagged({ ci: { id: 41, status: 'queued', conclusion: null } })).refuse, /is queued \(run 41\)/);
    assert.match(decide(tagged({ ci: { id: 42, status: 'completed', conclusion: 'failure' } })).refuse, /run 42 ended "failure"/);
    assert.equal(decide(tagged()).refuse, undefined);
  });

  it("a pushed tag's facts, gathered as the workflow gathers them: whether main holds its commit, and CI there", () => {
    const facts = gather(world({ event: 'push', ref: 'v0.2.0' }));
    assert.equal(facts.event, 'tag');
    assert.equal(facts.onMain, true);
    assert.deepEqual(facts.ci, { id: 31, status: 'completed', conclusion: 'success' });
    assert.equal(decide(facts).mode, 'tag');
    assert.match(decide(gather(world({ event: 'push', ref: 'v0.2.0', ancestor: false }))).refuse, /not on main/);
    assert.match(decide(gather(world({ event: 'push', ref: 'v0.2.0', conclusion: 'failure' }))).refuse, /not green/);
  });
});

/** What is wrong with the release workflow's two jobs: a write beside an install, or an install beside a write. */
function jobFaults(workflow) {
  const [, pack = '', send = ''] = workflow.split(/^ {2}(?:pack|send):$/m);
  const code = (job) => job.replace(/#.*$/gm, '');
  const faults = [];
  if (!pack || !send) faults.push('the jobs pack and send are not both there');
  if (/: write\b/.test(code(pack))) faults.push('pack holds a write');
  if (/\bnpm (?:ci|install|i|run|exec)\b|\bnpx\b/.test(code(send))) faults.push('send runs an installed package');
  if (!/npm publish .*--ignore-scripts/.test(code(send))) faults.push('send publishes with scripts on');
  if (/secrets\.(?!GITHUB_TOKEN)/.test(code(workflow))) faults.push('a stored secret is read');
  return faults;
}

describe('what the release reads', () => {
  it("a list longer than Node's own limit of 1 MB is read whole", () => {
    const { ok, out } = run(process.execPath, ['-e', "process.stdout.write('x'.repeat(3 * 1024 * 1024))"]);
    assert.equal(ok, true);
    assert.equal(out.length, 3 * 1024 * 1024);
  });

  it('a program that cannot run is named with its reason', () => {
    assert.throws(() => run('no-such-program', ['a']), /no-such-program a: .*ENOENT/);
  });
});

describe('the release workflow', () => {
  const workflow = readFileSync(new URL('../.github/workflows/release.yml', import.meta.url), 'utf8');

  it('installs where nothing can be written, and writes where nothing is installed', () => {
    assert.deepEqual(jobFaults(workflow), []);
  });

  it('is told apart from one that breaks each rule', () => {
    const packWrites = workflow.replace('contents: read\n', 'contents: write\n');
    assert.deepEqual(jobFaults(packWrites), ['pack holds a write']);
    const sendInstalls = workflow.replace('run: node scripts/release.mjs merge', 'run: npm ci && node scripts/release.mjs merge');
    assert.deepEqual(jobFaults(sendInstalls), ['send runs an installed package']);
    assert.deepEqual(jobFaults(workflow.replace(' --ignore-scripts', '')), ['send publishes with scripts on']);
    assert.deepEqual(jobFaults(workflow.replace('${{ github.token }}', '${{ secrets.OTHER }}')), ['a stored secret is read']);
  });
});
