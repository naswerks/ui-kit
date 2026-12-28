import type { NasGlyphDrawing, NasGlyphPath } from '../ui-kit/ui-kit';

/** The names of the kit's icons. */
export type NasGlyphName =
  | 'chevronDown'
  | 'check'
  | 'copy'
  | 'cross'
  | 'close'
  | 'pencil'
  | 'more'
  | 'error'
  | 'info'
  | 'warning'
  | 'success'
  | 'tooltip'
  | 'clock'
  | 'first'
  | 'previous'
  | 'next'
  | 'last'
  | 'back'
  | 'menu'
  | 'sidebar'
  | 'sun'
  | 'moon'
  | 'palette'
  | 'grip'
  | 'upload';

const line = (d: string, strokeWidth = 2): NasGlyphPath => ({ d, strokeWidth, linecap: 'round', linejoin: 'round' });
const drawing = (...paths: NasGlyphPath[]): NasGlyphDrawing => ({ viewBox: '0 0 24 24', paths });

/** A circle of radius 9 around the grid's center, as one path. */
const RING = 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18z';

/** The kit's icons. Replace them with `provideUiKit({ glyphs })`. */
export const NAS_GLYPHS: Readonly<Record<NasGlyphName, NasGlyphDrawing>> = {
  chevronDown: drawing(line('M7 10l5 5 5-5', 1.75)),
  check: drawing(line('M6 12.75l3.75 3.75L18 8.25', 1.75)),
  copy: drawing(
    line('M9.5 8.5h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1z', 1.75),
    line('M15.5 6V4.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1H7', 1.75),
  ),
  cross: drawing(line('M6 6l12 12M18 6 6 18', 1.75)),
  close: drawing(line('M7 7l10 10M17 7 7 17', 1.75)),
  pencil: drawing(line('M4.5 19.5h4l10-10-4-4-10 10v4z', 1.75), line('M13 7.5l3.5 3.5', 1.75)),
  more: drawing(line('M5.5 12h.01M12 12h.01M18.5 12h.01', 3.5)),
  error: drawing(line(RING), line('M9.25 9.25l5.5 5.5M14.75 9.25l-5.5 5.5')),
  info: drawing(line(RING), line('M12 11v5.5M12 7.75h.01')),
  warning: drawing(line('M12 3.75l9.25 16H2.75zM12 9.5v4M12 16.75h.01')),
  success: drawing(line(RING), line('M8.5 12.25l2.5 2.5 4.75-5')),
  tooltip: drawing(line('M12 3.75a8.25 8.25 0 1 1 0 16.5a8.25 8.25 0 1 1 0-16.5zM12 11v5.25M12 7.75h.01', 1.75)),
  clock: drawing(line(RING), line('M12 7v5.25l3.5 2')),
  first: drawing(line('M12.5 6.5 7 12l5.5 5.5M18 6.5 12.5 12l5.5 5.5')),
  previous: drawing(line('M14.75 6.5 9.25 12l5.5 5.5')),
  next: drawing(line('M9.25 6.5l5.5 5.5-5.5 5.5')),
  last: drawing(line('M6 6.5l5.5 5.5L6 17.5M11.5 6.5 17 12l-5.5 5.5')),
  back: drawing(line('M14.75 6.5 9.25 12l5.5 5.5')),
  menu: drawing(line('M4.5 7h15M4.5 12h15M4.5 17h15', 1.75)),
  sidebar: drawing(line('M4.5 5.5h15v13h-15zM9.5 5.5v13', 1.75), line('M15.25 10l-2 2 2 2', 1.75)),
  sun: drawing(
    line('M12 8a4 4 0 1 1 0 8a4 4 0 1 1 0-8z', 1.75),
    line(
      'M12 2.75v2M12 19.25v2M2.75 12h2M19.25 12h2M5.46 5.46l1.41 1.41M17.13 17.13l1.41 1.41M5.46 18.54l1.41-1.41M17.13 6.87l1.41-1.41',
      1.75,
    ),
  ),
  moon: drawing(line('M19.5 14.25A7.75 7.75 0 1 1 9.75 4.5a6.25 6.25 0 0 0 9.75 9.75z', 1.75)),
  palette: drawing(
    line(
      'M12 3.75a8.25 8.25 0 0 0 0 16.5c.85 0 1.5-.65 1.5-1.5c0-.4-.15-.75-.4-1.05c-.25-.3-.4-.65-.4-1.05c0-.85.7-1.5 1.55-1.5h1.8a4.2 4.2 0 0 0 4.2-4.2c0-3.95-3.7-7.2-8.25-7.2z',
      1.75,
    ),
    line('M7.75 11.75h.01M9.5 7.75h.01M14.5 7.75h.01', 2.75),
  ),
  grip: drawing(line('M9 6.5h.01M15 6.5h.01M9 12h.01M15 12h.01M9 17.5h.01M15 17.5h.01', 3)),
  upload: drawing(
    line('M12 15.5V4.5M7.5 9 12 4.5 16.5 9', 1.75),
    line('M4.5 15v3.25a1.25 1.25 0 0 0 1.25 1.25h12.5a1.25 1.25 0 0 0 1.25-1.25V15', 1.75),
  ),
};

/** The glyphs that point along the line: they turn over on a right-to-left page. */
export const NAS_GLYPHS_ALONG_THE_LINE: ReadonlySet<string> = new Set(['first', 'previous', 'next', 'last', 'back', 'sidebar']);
