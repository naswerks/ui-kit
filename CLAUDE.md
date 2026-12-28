# Working in this repository

Read `CONTRIBUTING.md` first; it is the contract. The short form:

- The gate is `npm run check` (build, unit tests, lint, format, pins, classes, API goldens, the version against them, docs, pack,
  publish gate, the release workflow's decisions), then `npm run smoke` and `npm run browser`. Run them before a push; CI runs every one.
- A release is one dispatch of the release workflow on the branch whose pull request it releases (`CONTRIBUTING.md`, Releasing).
- The pins under `scripts/pins/` are tests that hold the package's shape: the comment law, the entries' imports, server safety,
  output names, motion, ARIA id lists, direction, buttons, colors, variables. A red pin is a finding about the change, not about the
  pin; never loosen one to pass.
- A golden moves only through its script (`npm run classes`, `npm run examples`, `npm run api:update`, a DOM golden's received
  file renamed), and its difference is read before it is committed. Never edit a generated file by hand.
- Comments, test names and pages say what the code does: no emoji, no tracking ids, no history.
- A change a consumer can see gets a line under `Unreleased` in `CHANGELOG.md`.
- A release is numbered by the goldens' difference from the last `v*` tag (`npm run release:diff`), and `npm run check:version`
  refuses a version or a changelog that disagrees (`CONTRIBUTING.md`, Releasing).
- What an application can do by itself, without reaching into a part, is a recipe in the guide and not a part
  (`CONTRIBUTING.md`, What belongs in the kit).
