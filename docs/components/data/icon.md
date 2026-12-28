---
title: 'Icon'
description: "Shows one of the kit's icons, or one of your own."
order: 11
keywords:
  - 'icon'
  - 'glyph'
  - 'svg'
  - 'chevron'
api:
  - 'NasGlyph'
  - 'NasGlyphName'
  - 'NAS_GLYPHS'
  - 'NasGlyphDrawing'
  - 'NasGlyphPath'
  - 'NasGlyphValue'
  - 'NasGlyphRegistration'
kind: 'part'
since: '0.1.0'
changed: '0.2.0'
card:
  example: 'glyph-names'
  scale: 0.4
---

> [!NOTE]
> To replace an icon or add your own, use `provideUiKit({ glyphs })` with an SVG path or an icon component. The kit's
> arrows flip in right-to-left languages. Icons you add under a new name don't.

## All icons

The label is the `name` of each icon.

```example
glyph-names
```

If your icon is a text character, such as `›`, register it as `{ component, inline: true }` so it keeps its own width.

## Accessibility

Icons are hidden from screen readers, so the button around them needs its own label.
