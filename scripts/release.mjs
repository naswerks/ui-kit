#!/usr/bin/env node
/**
 * The release workflow's steps, as one script its two jobs call, so each decision is code with its own tests
 * (`scripts/release.test.mjs`) rather than shell in the workflow. It loads nothing but Node's own modules: the job that merges,
 * tags and publishes installs no package.
 *
 *   node scripts/release.mjs plan     what this run does: the refusals first, then each step to run or skip
 *   node scripts/release.mjs merge    the pull request merged as a merge commit, its tree held to the checked one
 *   node scripts/release.mjs tag      the annotated version tag on the merge commit, pushed
 *
 * Three ways in, read from the run's environment:
 *   - a dispatch with a `version`: a release. It refuses unless the version is the package's and the branch's one open pull request
 *     to `main` is ready and green on the dispatched head; then it packs, merges, tags, publishes and writes the GitHub release. Run
 *     again on the same version, it resumes from what exists: it never merges twice, never moves a tag and never republishes. A
 *     resume that has anything left to send refuses unless CI passed on the merged pull request's head and the merge commit, and
 *     the dispatched head, hold that head's tree: what it tags and publishes is the tree the checks passed.
 *   - a dispatch with no version: a rehearsal. It builds and packs, and sends nothing.
 *   - a pushed `v*` tag: the tag's version is published, unless the registry already holds it. It refuses a commit that is not on
 *     `main`, or that CI has not passed.
 *
 * No run repeats a check: each refuses a commit CI has not passed.
 *
 * Each step's facts come from `gh api` (with `GH_TOKEN`), `git` and `npm view`; `plan` writes its answer to `$GITHUB_OUTPUT`.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool } from './cli.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE = '@naswerks/ui-kit';
const REGISTRY = 'https://npm.pkg.github.com';
const WORKFLOWS = '.github/workflows/';

/** The steps a run may take, each on or off. */
const NONE = Object.freeze({ build: false, merge: false, tag: false, publish: false, release: false });

/**
 * What a run does, from what it found. A refusal is `{ refuse: <the reason> }`; anything else names the run's mode, the steps it
 * takes, the pull request and the merge commit it acts on, and why each skipped step is skipped.
 *
 * @param {object} facts
 * @param {'dispatch' | 'tag'} facts.event   how the run started
 * @param {string} facts.version             the dispatch's `version` (empty: a rehearsal) or the pushed tag's version
 * @param {string} facts.packageVersion      `projects/ui-kit/package.json`'s version at the run's commit
 * @param {string} facts.head                the commit the run checked out
 * @param {string} [facts.branch]            the dispatched branch
 * @param {readonly object[]} [facts.open]   the branch's open pull requests to `main`: `{ number, head, draft }`
 * @param {readonly object[]} [facts.merged] its merged ones, newest first: `{ number, head, mergeCommit }`
 * @param {readonly string[]} [facts.files]  the open pull request's files
 * @param {object | null} [facts.ci]         `ci.yml`'s newest run on the open pull request's head, on a resume on the merged pull
 *                                           request's head, or on the pushed tag's commit: `{ id, status, conclusion }`
 * @param {object} [facts.trees]             on a resume, the trees of the dispatched head, the merged pull request's head and its
 *                                           merge commit: `{ head, prHead, merge }`
 * @param {boolean} [facts.mainIsAncestor]   `main` is an ancestor of the head
 * @param {boolean} [facts.onMain]           the pushed tag's commit is on `main`
 * @param {string | null} [facts.tagCommit]  the commit the version's tag points at, or null when there is none
 * @param {boolean} [facts.published]        the registry holds the version
 * @param {boolean} [facts.released]         the GitHub release exists
 */
export function decide(facts) {
  const { event, version, packageVersion } = facts;
  if (event === 'dispatch' && !version) {
    return {
      mode: 'rehearsal',
      steps: { ...NONE, build: true },
      skipped: ['merge, tag, publish and release: a rehearsal sends nothing'],
    };
  }
  if (!/^\d+\.\d+\.\d+$/.test(version)) return { refuse: `"${version}" is not a version: write it as 1.2.3, with no "v".` };
  if (version !== packageVersion)
    return {
      refuse: `The version ${version} is not the package's, ${packageVersion}: set it with "npm version ${version} --no-git-tag-version" in projects/ui-kit, commit, push, and dispatch again.`,
    };

  if (event === 'tag') {
    if (facts.published)
      return {
        mode: 'done',
        steps: NONE,
        skipped: [`publish: ${PACKAGE}@${version} is on the registry already, so this tag's run sends nothing`],
      };
    const commit = facts.head.slice(0, 7);
    if (!facts.onMain) return { refuse: `The tag v${version} is on ${commit}, which is not on main: a release is cut from main.` };
    const red = notGreen(facts.ci);
    if (red)
      return {
        refuse: `CI on the tagged commit ${commit} ${red}. Run it there ("gh workflow run ci.yml --ref main"), and run this again once it passes.`,
      };
    return { mode: 'tag', steps: { ...NONE, build: true, publish: true, release: !facts.released }, skipped: [] };
  }

  const open = facts.open ?? [];
  if (open.length > 1)
    return {
      refuse: `The branch ${facts.branch} has ${open.length} open pull requests to main (${open.map((p) => `#${p.number}`).join(', ')}): a release merges one.`,
    };

  if (open.length === 1) {
    const [pr] = open;
    if (pr.head !== facts.head)
      return {
        refuse: `Pull request #${pr.number}'s head is ${pr.head.slice(0, 7)}, not the dispatched ${facts.head.slice(0, 7)}: the branch moved; dispatch again on its head.`,
      };
    if (pr.draft)
      return { refuse: `Pull request #${pr.number} is a draft: mark it ready ("gh pr ready ${pr.number}") and dispatch again.` };
    const ci = facts.ci;
    if (!ci)
      return {
        refuse: `Pull request #${pr.number} has no CI run on its head ${facts.head.slice(0, 7)}: wait for one, then dispatch again.`,
      };
    if (ci.status !== 'completed')
      return {
        refuse: `CI on pull request #${pr.number}'s head is ${ci.status} (run ${ci.id}): wait for it to pass, then dispatch again.`,
      };
    if (ci.conclusion !== 'success')
      return {
        refuse: `CI on pull request #${pr.number}'s head is not green: run ${ci.id} ended "${ci.conclusion}". Fix the head, then dispatch again.`,
      };
    if (!facts.mainIsAncestor)
      return {
        refuse: `main is not an ancestor of ${facts.head.slice(0, 7)}: merge main into the branch first, so the merged tree is the tree the checks ran on.`,
      };
    const workflows = (facts.files ?? []).filter((file) => file.startsWith(WORKFLOWS));
    if (workflows.length > 0)
      return {
        refuse: `Pull request #${pr.number} changes ${workflows.join(', ')}, and the workflow's own token may not merge a change to a workflow file. Merge the pull request by hand, then dispatch again: the run resumes from the merge.`,
      };
    if (facts.tagCommit)
      return {
        refuse: `The tag v${version} exists already, on ${facts.tagCommit.slice(0, 7)}, before the merge: a pushed tag is never moved.`,
      };
    if (facts.published)
      return {
        refuse: `${PACKAGE}@${version} is on the registry already, though pull request #${pr.number} is not merged: a released version is never published again.`,
      };
    return {
      mode: 'release',
      pr: pr.number,
      steps: { build: true, merge: true, tag: true, publish: true, release: !facts.released },
      skipped: facts.released ? [`release: the GitHub release v${version} exists already`] : [],
    };
  }

  const done = mergedFrom(facts.merged, facts.head);
  if (!done)
    return {
      refuse: `The branch ${facts.branch} has no open pull request to main, and none merged from ${facts.head.slice(0, 7)}: open one and dispatch again.`,
    };
  if (facts.tagCommit && facts.tagCommit !== done.mergeCommit)
    return {
      refuse: `The tag v${version} points at ${facts.tagCommit.slice(0, 7)}, not at pull request #${done.number}'s merge commit ${done.mergeCommit.slice(0, 7)}: a pushed tag is never moved.`,
    };
  const steps = { ...NONE, tag: !facts.tagCommit, publish: !facts.published, release: !facts.released };
  steps.build = steps.publish;
  if (steps.tag || steps.publish || steps.release) {
    const unchecked = uncheckedResume(facts, done);
    if (unchecked) return { refuse: unchecked };
  }
  const skipped = [`merge: pull request #${done.number} is merged already, as ${done.mergeCommit.slice(0, 7)}`];
  if (facts.tagCommit) skipped.push(`tag: v${version} is on ${done.mergeCommit.slice(0, 7)} already`);
  if (facts.published) skipped.push(`publish: ${PACKAGE}@${version} is on the registry already`);
  if (facts.released) skipped.push(`release: the GitHub release v${version} exists already`);
  return {
    mode: steps.tag || steps.publish || steps.release ? 'resume' : 'done',
    pr: done.number,
    mergeCommit: done.mergeCommit,
    steps,
    skipped,
  };
}

/** The merged pull request a resume continues: the one merged from the dispatched head, or the one whose merge commit it is. */
export function mergedFrom(merged, head) {
  return (merged ?? []).find((pr) => pr.head === head || pr.mergeCommit === head);
}

/** What a CI run lacks to be a pass, in words that follow "CI on ...", or null when it passed. */
function notGreen(ci) {
  if (!ci) return 'has no run';
  if (ci.status !== 'completed') return `is ${ci.status} (run ${ci.id})`;
  return ci.conclusion === 'success' ? null : `is not green: run ${ci.id} ended "${ci.conclusion}"`;
}

/**
 * Why a resume may not tag or publish, or null when it may: CI passed on the merged pull request's head, the merge commit holds
 * that head's tree (the tree the checks ran on), and so does the dispatched head (the tree the run builds and publishes).
 */
function uncheckedResume(facts, done) {
  const pr = `pull request #${done.number}`;
  const head = done.head.slice(0, 7);
  const ci = facts.ci;
  if (!ci)
    return `Pull request #${done.number} is merged, but its head ${head} has no CI run: a resume tags and publishes only a tree whose checks passed. Run the checks on that head, then dispatch again.`;
  if (ci.status !== 'completed')
    return `CI on ${pr}'s head ${head} is ${ci.status} (run ${ci.id}): a resume waits for it to pass, then dispatch again.`;
  if (ci.conclusion !== 'success')
    return `CI on ${pr}'s head ${head} is not green: run ${ci.id} ended "${ci.conclusion}". A resume tags and publishes only a tree whose checks passed: fix it in a new pull request and a new version.`;
  const trees = facts.trees;
  if (!trees?.head || !trees.prHead || !trees.merge)
    return `The trees of ${pr}'s head, its merge commit and the dispatched head were not read: a resume proves it publishes the checked tree, or sends nothing.`;
  if (trees.prHead !== trees.merge)
    return `Pull request #${done.number}'s merge commit ${done.mergeCommit.slice(0, 7)} holds another tree than its head ${head}, the tree CI checked: main moved under the merge. Release from a branch that merges main before its pull request merges.`;
  if (trees.head !== trees.merge)
    return `The dispatched head ${facts.head.slice(0, 7)} holds another tree than ${pr}'s merge commit ${done.mergeCommit.slice(0, 7)}: a resume builds and publishes the merged tree alone. Dispatch on the merge commit or on the pull request's head.`;
  return null;
}

// ── What the run finds ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The most a program may write: a pull request of hundreds of files is listed in more than Node's own limit of 1 MB. */
const MOST_OUTPUT = 64 * 1024 * 1024;

/** Runs a program with no shell; its standard output, trimmed, or throws with its words. */
export function run(file, args, { allowFail = false } = {}) {
  const result = spawnSync(file, args, { cwd: root, encoding: 'utf8', maxBuffer: MOST_OUTPUT });
  if (result.error) throw new Error(`${file} ${args.slice(0, 4).join(' ')}: ${result.error.message}`);
  if (result.status !== 0 && !allowFail) throw new Error(`${file} ${args.join(' ')}: ${(result.stderr || result.stdout || '').trim()}`);
  return { ok: result.status === 0, out: (result.stdout ?? '').trim(), err: (result.stderr ?? '').trim() };
}

/** A GitHub API read as JSON, or null on a 404. */
function api(path) {
  const result = run('gh', ['api', path], { allowFail: true });
  if (result.ok) return JSON.parse(result.out);
  if (/HTTP 404|Not Found/.test(result.err + result.out)) return null;
  throw new Error(`gh api ${path}: ${result.err || result.out}`);
}

/** Every page of a GitHub API list. */
function apiList(path) {
  const result = run('gh', ['api', '--paginate', '--slurp', path]);
  return JSON.parse(result.out).flat();
}

function env(name) {
  const value = process.env[name];
  if (value === undefined) throw new Error(`release: ${name} is not set`);
  return value;
}

/** What `gather` reads the world through: this process's environment, git, the GitHub API and the registry. */
const PROCESS_IO = {
  env: (name) => process.env[name],
  run,
  api,
  apiList,
  /** The version the registry holds for `spec`, or null. */
  npmView: (spec) => {
    const view = runTool('npm', ['view', spec, 'version', `--registry=${REGISTRY}`], { cwd: root, encoding: 'utf8' });
    return view.status === 0 ? (view.stdout ?? '').trim() : null;
  },
  packageVersion: () => JSON.parse(readFileSync(join(root, 'projects/ui-kit/package.json'), 'utf8')).version,
};

/**
 * The facts `decide` reads, gathered for this run through `io` (this process's by default; a test hands in planted answers, so the
 * gathering is proved as well as the deciding).
 */
export function gather(io = PROCESS_IO) {
  const need = (name) => {
    const value = io.env(name);
    if (value === undefined) throw new Error(`release: ${name} is not set`);
    return value;
  };
  const repo = need('GITHUB_REPOSITORY');
  const owner = repo.split('/')[0];
  const event = io.env('GITHUB_EVENT_NAME') === 'push' ? 'tag' : 'dispatch';
  const head = io.run('git', ['rev-parse', 'HEAD']).out;
  const packageVersion = io.packageVersion();
  const version = event === 'tag' ? need('GITHUB_REF_NAME').replace(/^v/, '') : (io.env('VERSION') ?? '').trim();
  const facts = { event, version, packageVersion, head };
  if (event === 'dispatch' && !version) return facts;

  facts.published = io.npmView(`${PACKAGE}@${version}`) === version;
  facts.released = io.api(`repos/${repo}/releases/tags/v${version}`) !== null;
  /** `ci.yml`'s newest run on a commit, however it started, or null. */
  const ciOn = (sha) => {
    const runs = io.api(`repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${sha}&per_page=20`);
    const newest = [...(runs?.workflow_runs ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    return newest ? { id: newest.id, status: newest.status, conclusion: newest.conclusion } : null;
  };
  if (event === 'tag') {
    io.run('git', ['fetch', '--no-tags', 'origin', 'main']);
    facts.onMain = io.run('git', ['merge-base', '--is-ancestor', 'HEAD', 'FETCH_HEAD'], { allowFail: true }).ok;
    facts.ci = ciOn(head);
    return facts;
  }

  const branch = need('GITHUB_REF_NAME');
  facts.branch = branch;
  const pulls = (state) =>
    io.apiList(`repos/${repo}/pulls?state=${state}&base=main&head=${owner}:${encodeURIComponent(branch)}&per_page=100`);
  facts.open = pulls('open').map((p) => ({ number: p.number, head: p.head.sha, draft: p.draft }));
  facts.merged = pulls('closed')
    .filter((p) => p.merged_at)
    .sort((a, b) => b.merged_at.localeCompare(a.merged_at))
    .map((p) => ({ number: p.number, head: p.head.sha, mergeCommit: p.merge_commit_sha }));
  if (facts.open.length === 1) {
    const [pr] = facts.open;
    facts.files = io.apiList(`repos/${repo}/pulls/${pr.number}/files?per_page=100`).map((f) => f.filename);
    facts.ci = ciOn(pr.head);
    io.run('git', ['fetch', '--no-tags', 'origin', 'main']);
    facts.mainIsAncestor = io.run('git', ['merge-base', '--is-ancestor', 'FETCH_HEAD', 'HEAD'], { allowFail: true }).ok;
  }
  const done = facts.open.length === 0 ? mergedFrom(facts.merged, head) : undefined;
  if (done) {
    // A resume publishes only a tree whose checks passed: CI on the merged head, and the three trees that must be one.
    facts.ci = ciOn(done.head);
    for (const sha of [done.head, done.mergeCommit]) io.run('git', ['fetch', '--no-tags', 'origin', sha], { allowFail: true });
    const tree = (sha) => io.run('git', ['rev-parse', `${sha}^{tree}`]).out;
    facts.trees = { head: tree(head), prHead: tree(done.head), merge: tree(done.mergeCommit) };
  }
  const ref = io.api(`repos/${repo}/git/ref/tags/v${version}`);
  if (!ref) facts.tagCommit = null;
  else if (ref.object.type === 'tag') facts.tagCommit = io.api(`repos/${repo}/git/tags/${ref.object.sha}`).object.sha;
  else facts.tagCommit = ref.object.sha;
  return facts;
}

/** Writes `name=value` lines to the step's outputs (or prints them, run by hand). */
function output(values) {
  const lines = Object.entries(values).map(([name, value]) => `${name}=${value}`);
  const file = process.env.GITHUB_OUTPUT;
  if (file) appendFileSync(file, `${lines.join('\n')}\n`);
  else console.log(lines.join('\n'));
}

// ── The steps ────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function plan() {
  const facts = gather();
  const answer = decide(facts);
  if (answer.refuse) {
    console.error(`release refused: ${answer.refuse}`);
    process.exit(1);
  }
  console.log(
    `release: ${answer.mode}${answer.pr ? `, pull request #${answer.pr}` : ''}, version ${facts.version || facts.packageVersion}`,
  );
  for (const [step, on] of Object.entries(answer.steps)) console.log(`  ${on ? 'runs ' : 'skips'} ${step}`);
  for (const line of answer.skipped) console.log(`  (${line})`);
  if (facts.trees) {
    const ci = facts.ci ? `run ${facts.ci.id} ${facts.ci.status}, ${facts.ci.conclusion}` : 'no run';
    const same = (a, b) => (a === b ? 'the same tree' : 'another tree');
    console.log(`  (the merged head's CI: ${ci}; the merge commit holds ${same(facts.trees.merge, facts.trees.prHead)} as that head,`);
    console.log(`   and the dispatched head ${same(facts.trees.head, facts.trees.merge)} as the merge commit)`);
  }
  output({
    mode: answer.mode,
    version: facts.version || facts.packageVersion,
    pr: answer.pr ?? '',
    merge_commit: answer.mergeCommit ?? '',
    ...answer.steps,
  });
}

/** Merges the pull request as a merge commit on its head, then holds the merge commit's tree to the head's. */
function merge() {
  const repo = env('GITHUB_REPOSITORY');
  const pr = env('PR');
  const head = run('git', ['rev-parse', 'HEAD']).out;
  const merged = JSON.parse(
    run('gh', ['api', '-X', 'PUT', `repos/${repo}/pulls/${pr}/merge`, '-f', 'merge_method=merge', '-f', `sha=${head}`]).out,
  );
  if (!merged.merged) throw new Error(`release: pull request #${pr} did not merge: ${merged.message}`);
  run('git', ['fetch', '--no-tags', 'origin', merged.sha]);
  const tree = (commit) => run('git', ['rev-parse', `${commit}^{tree}`]).out;
  if (tree(merged.sha) !== tree(head))
    throw new Error(
      `release: the merge commit ${merged.sha} holds another tree than the checked head ${head}: the release stops before its tag`,
    );
  console.log(`release: pull request #${pr} merged as ${merged.sha}, its tree the checked one`);
  output({ merge_commit: merged.sha });
}

/** Tags the merge commit with the annotated version tag and pushes it with the workflow's own token. */
function tag() {
  const version = env('VERSION_TO_RELEASE');
  const commit = env('MERGE_COMMIT');
  run('git', ['fetch', '--no-tags', 'origin', commit]);
  run('git', [
    '-c',
    'user.name=github-actions[bot]',
    '-c',
    'user.email=41898282+github-actions[bot]@users.noreply.github.com',
    'tag',
    '-a',
    `v${version}`,
    '-m',
    `v${version}`,
    commit,
  ]);
  run('git', ['push', 'origin', `refs/tags/v${version}`]);
  console.log(`release: v${version} tagged on ${commit} and pushed`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const steps = { plan, merge, tag };
  const step = steps[process.argv[2]];
  if (!step) {
    console.error(`release: name a step: ${Object.keys(steps).join(', ')}`);
    process.exit(2);
  }
  try {
    step();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
