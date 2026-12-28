---
title: 'Coding agents'
description: 'Give a coding agent the documentation of the version you installed.'
order: 3
keywords:
  - 'coding agent'
  - 'AI'
  - 'assistant'
  - 'llms.txt'
  - 'AGENTS.md'
  - 'CLAUDE.md'
  - 'agent skills'
  - 'skill'
  - 'offline'
---

The package includes its documentation as Markdown. A coding agent can read the pages for the version you installed, without going online.

## What's in the package

| Path                                                   | What it is                                                                                             |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `node_modules/@naswerks/ui-kit/docs/`                  | A page for each guide and each component, with the code of each example and the API of each component. |
| `node_modules/@naswerks/ui-kit/docs/llms.txt`          | An index with a line for each page: its title, path and description.                                   |
| `node_modules/@naswerks/ui-kit/skills/ui-kit/SKILL.md` | A skill in the Agent Skills format. It says what to use for common needs and which page to read first. |

## Point your agent at the docs

Add this line to the `AGENTS.md` or `CLAUDE.md` file in the root of your project:

```md
Before you write or change UI, read `node_modules/@naswerks/ui-kit/docs/llms.txt`, then the page it lists for what you need.
```

The index starts with the rules that always apply, such as what to import from where. The agent then reads only the page it needs.

## Install the skill

Copy the folder `node_modules/@naswerks/ui-kit/skills/ui-kit` into your agent's skills folder. Your agent's documentation says where that
folder is. The skill is a copy, so copy it again when you update the package.
