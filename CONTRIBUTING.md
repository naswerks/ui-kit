# Contributing

## What belongs in the kit

The kit takes on what is hard to get right or can't be done from outside: focus and the keyboard, accessibility, form events, and IDs that
match between the server and the browser. If an application can do something by itself, without reaching into a component or copying it,
it's a recipe in the guide and not a component.

## Proposing a change

- **A bug, or a gap in the pages:** open an issue with the bug template, or a pull request straight away when the fix is small.
- **A new component, input, output, export or class:** open an issue first with the feature template. A public name is fixed once it is
  released, and the conversation is cheaper before the code exists.
- **A component, or a recipe?** What an application can do by itself, without reaching into a component or copying it, becomes a recipe in the
  guide.
- **A question:** open an issue.
  An answer that was hard to find is a gap in the pages.

Work on a branch and open a pull request against `main`. The template asks for the checks below and for a `CHANGELOG.md` line when
a consumer can see the change. Commit messages say what the change does in the imperative. The maintainers review every pull
request; the repository names no code owners yet. Contributions are accepted under the MIT license of this repository.

## How the kit is made

Much of the code and of the pages is written with AI coding assistants, and a maintainer decides what goes in. Every change passes the same
checks, whoever or whatever wrote it: unit tests, accessibility rules, scripts that use the components in three browsers, and a new application
built with the package.

## Requirements

Node 24 (`.nvmrc`). `npm ci` installs everything; the browser lane needs Playwright's Chromium, Firefox and WebKit
(`npx playwright install chromium firefox webkit`): the scripts that press keys and move focus run in all three, the rest in Chromium.

## See your change

`npm run demo`, then open `http://localhost:4200`. The demo draws the kit's own source and has a page for each component, with every example of
it and a menu of themes. A saved change shows at once; a class no component used before shows after `npm run classes`. An example is a small
component in `projects/ui-kit/examples`: a new one is listed in its `examples.ts`, and the page that shows it names it. A guide's examples are
listed under the guide's own entry (`guide-forms`), and stay small: every row of a table that opens is one more stop for the keyboard.

## Write a page

A page is a Markdown file under `docs/`: a component's in `docs/components`, a guide's in `docs/guide`. Any editor's preview shows the text.
The website that draws the live examples and the tables of names is built elsewhere, so you need not run it.

- Write the way you would explain it to another developer: short, complete sentences, everyday words, American spelling.
- Use the words other component libraries use: component, user, click, returns, text, page layout. Not part, person, press, answers, words or
  frame.
- Say what a component is in one line, then show it. Keep the limits and the inner workings for the few readers who need them.
- Don't compare the kit with other libraries, and don't list what it doesn't do. The one comparison is the Table performance guide:
  it names no other library, every number on it is measured by the script in `bench/`, and it says how to run it.
- An example's caption says what to notice. Code is whole: a reader copies it and it builds.
- Each slot, `data-part` and test id of a component has a line in its page's frontmatter that says what it is.
- A component whose names may still change carries `status: 'experimental'`. No other page has a `status`
  ([Releases](docs/guide/get-started/install.md#upgrading)).
- A component page with an example names the example its card on the website shows, in `card:`: an `example`, and a `scale` when it is too
  big for a card.
- The build also writes each page whole into the package's `docs/` for coding agents (`scripts/agent-pages.mjs`): an example's caption and
  source and a member's doc comment are read there too.
- `npm run check:docs` checks the frontmatter, the links, the names and the order of a component's page.
- A change to a page's text reaches the website with the website's next deploy and waits for no release. Before it builds, the website
  lays this repository's pages over the package it installs (`scripts/pages-over.mjs`), as long as that package is the version `main`
  holds and the library has not changed since that version's tag. The package's own copy of the pages changes with the next release.

## The checks

Run these before a pull request. CI runs every one on the pull request's head and on a push to `main`. A merge the release workflow
makes starts no run of its own: `gh workflow run ci.yml --ref main` runs them there. On any branch,
`-f browser=none` runs every check but the browser lane, and `-f browser="<words>"` the browser tests those words name.
`-f goldens=true` runs no check: it regenerates every golden and generated file and leaves the difference as a patch on the run.

```sh
npm run build          # the package, into dist/ui-kit
npm test               # the unit tests: zoneless, in jsdom, on the stand-ins
npm run lint
npm run format:check
npm run check:pins     # the kit's laws, each with its planted control
npm run check:classes  # the class lists against the templates and class strings
npm run check:api      # the API and hooks goldens against the built package
npm run check:floors   # a fresh app on the oldest version of each peer
npm run check:version  # a moved version against the goldens' difference from the last release, and its changelog
npm run check:docs     # the pages against the package
npm run check:pack     # publint and attw over the packed package, and the pages laid over it again
npm run check:publish  # the publish gate
npm run check:release  # the release workflow's decisions
npm run smoke          # a fresh app installs the packed tarball and builds
npm run browser        # the browser lane: axe, the keys in three browsers, touch, right to left, forced colors
```

`npm run check` runs the first thirteen in order. `npm run check:docs` compiles each `ts` and `html` block of the pages: a fragment
that needs what a reader already has gets it from a comment above it, which no reader sees (`scripts/docs-code.mjs`).

## Goldens and generated files

Some checks hold a reviewed golden; a change that moves one is regenerated by its script and its difference read before it is
committed:

- `npm run classes` writes `styles/classes.txt` and `styles/examples-classes.txt`.
- `npm run examples` writes the examples' generated sources.
- `npm run api:update` writes the API and hooks goldens. The hooks golden reads each `data-part` and test-id suffix the built code
  writes as a literal; one bound by an expression or set through `setInput` is not read.
- `npm run goldens` writes the DOM goldens. Run it after `classes` and `examples`, and before a build. By hand, a golden's spec writes
  `<name>.received.html` beside it, and approving it is a rename.
- `npm run picture` takes the picture at the top of the README from a page of the demo.

Never edit a generated file by hand.

## The comment law

Comments, test names and pages say what the code does, in Angular's, Tailwind's and daisyUI's words. No emoji, no tracking ids and no
history. A pin finds what is missed.

## The changelog

A change a consumer can see gets a line under `Unreleased` in `CHANGELOG.md`: Added, Changed, Fixed or Removed, with a **Breaking**
line for a removed or changed name.

## Releasing

### The number

The difference between the goldens and the last release's (the newest `v*` tag) decides the number, never a judgment:

- `npm run release:diff` prints the difference, the release's list, and the number it calls for. A line removed or changed calls
  for a Breaking release, lines added alone for an addition, and no line moved for a fix.
- Under `0.x` a Breaking release and an addition are the next minor, and a fix the next patch. From `1.0` they are the next major,
  the next minor and the next patch.
- A removed or renamed name is Breaking, and so is a required input added to a component that already existed. So is a widened type a host
  narrows, switches over or writes whole: a union that gains a member, an interface that gains a field.
- The changelog's section for the version has a `### Breaking` section exactly when a line is removed or changed.

`npm run check:version`, inside `npm run check`, refuses a version or a changelog that disagrees, naming the call and the version
that fits. It runs on every pull request's head, so the release workflow, which waits for a green head, carries it too.

### The steps

Before a release, read what a screen reader is given: `npm run a11y:tree` writes each page's Accessibility section beside the
accessibility tree of each of its examples, at rest and with each popup open. A tree that does not keep what its page says is a
defect.

A release is the release workflow, dispatched on the branch whose pull request it releases. First set the version and its changelog
section in one commit (`npm version <x.y.z> --no-git-tag-version` in `projects/ui-kit`, and `## <x.y.z> — <date>` in place of
`## Unreleased`), push, mark the pull request ready and wait for its checks. Then:

```sh
gh workflow run release.yml --ref <branch> -f version=<x.y.z>
```

The workflow refuses unless the version is the package's, the branch's one open pull request to `main` is ready and green on the
dispatched head, and `main` is below that head. It runs no check again: it refuses a commit CI has not passed. Its first job holds
read access alone; it installs, builds and packs the package, and hands over that one file. Its second job installs nothing and asks
for no approval, so the dispatch is the decision to publish. It merges the pull request as a merge commit, tags the merge commit
`v<x.y.z>`, publishes the packed file to npm and writes the GitHub release from the changelog's section. It holds no token for npm:
npm trusts this repository's release workflow (the package's trusted publisher), and each version carries a provenance statement
that names the commit and the run that built it.

Run again on the same version, it resumes from what exists: it never merges twice, never moves a tag and never publishes a version
the registry holds. It resumes only when CI passed on the merged pull request's head, and the merge commit and the dispatched head
hold that head's tree: what it sends is the tree the checks passed.

A release's pull request keeps `.github/workflows/` out, since the workflow's own token may not change a workflow. A change to a
workflow goes in a pull request of its own, merged by a maintainer.

A dispatch with no version is a rehearsal: it builds and packs, and sends nothing. A pushed `v*` tag publishes its version, unless
the registry already holds it. Its commit must be on `main` and green.

## Dependencies

There is no `dependabot.yml` while the repository is private: each of its pull requests spends CI minutes, and Angular, the CDK and
TypeScript move together, in one change. A floor rises only in a release whose
changelog says so on a Breaking line. A floor goes down when `node scripts/smoke.mjs --floor --write` passes on it, which records it in
`consumer/goldens/floors.json` for the publish gate.

CI's browser job runs in Playwright's own image, whose tag in `.github/workflows/ci.yml` is the version of `@playwright/test` in
`package.json`. Raise the two together: the job's first step refuses a mismatch.
