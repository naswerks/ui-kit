---
title: 'Accordion'
description: "Sections that open and close, built with native details elements and daisyUI's collapse class."
order: 15
keywords:
  - 'accordion'
  - 'collapse'
  - 'details'
  - 'summary'
  - 'disclosure'
  - 'expand'
  - 'faq'
classnames:
  component:
    - class: 'collapse'
      desc: 'A section that opens and closes.'
  part:
    - class: 'collapse-title'
      desc: 'The title, which is always visible.'
    - class: 'collapse-content'
      desc: 'The content, which shows when the section is open.'
  modifier:
    - class: 'collapse-arrow'
      desc: 'Adds an arrow to the title.'
    - class: 'collapse-plus'
      desc: 'Adds a plus sign to the title.'
kind: 'class'
since: '0.1.0'
card:
  example: 'class-accordion-faq'
  scale: 0.85
---

## Accordion

Sections that open and close. Each one is a native `<details>` with daisyUI's `collapse` class.

```example
class-accordion-faq
```

Give several the same `name` to keep only one open at a time. [daisyUI's collapse](https://daisyui.com/components/collapse/) lists every
class.
