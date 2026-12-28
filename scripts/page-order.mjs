/**
 * The order of a component page's body, which the docs check holds: the callouts first; then the sections, each a `##` heading, the
 * first of them with an example, so a reader sees the part before its details; then a part's `## Keyboard` and `## Accessibility`,
 * in that order, last. A page with no example at all may have sections of words alone. A part's or a class's example is an ```example
 * fence naming one of the kit's examples; an api page's is its code, a fence of any language. Every part page says what a reader
 * of assistive technology meets, under `## Accessibility`.
 *
 * `orderFindings(kind, text)` returns each breach as `{ line, message }`, its line counted in the text.
 */
export function orderFindings(kind, text) {
  const findings = [];
  const sections = [];
  let fence = false;
  text.split(/\r?\n/).forEach((written, i) => {
    const line = i + 1;
    if (written.startsWith('```')) {
      const language = written.slice(3).trim().split(/\s/)[0];
      if (!fence && sections.length && (language === 'example' || (kind === 'api' && language))) sections.at(-1).example = true;
      fence = !fence;
      return;
    }
    if (fence) return;
    const heading = /^## (.+)$/.exec(written);
    if (heading) sections.push({ title: heading[1].trim(), line, example: false });
    else if (/^> \[!\w+\]/.test(written) && sections.length)
      findings.push({ line, message: `a callout under ## ${sections.at(-1).title}: the callouts come before the first example` });
  });
  const keyboard = sections.findIndex((s) => s.title === 'Keyboard');
  const accessibility = sections.findIndex((s) => s.title === 'Accessibility');
  const body = sections.filter((s) => s.title !== 'Keyboard' && s.title !== 'Accessibility');
  if (body.some((s) => s.example) && !body[0].example)
    findings.push({ line: body[0].line, message: `## ${body[0].title} holds no example: a page's first section shows one` });
  sections.forEach((section, j) => {
    if (section.title === 'Keyboard' || section.title === 'Accessibility') return;
    if ((keyboard >= 0 && j > keyboard) || (accessibility >= 0 && j > accessibility))
      findings.push({ line: section.line, message: `## ${section.title} comes after Keyboard or Accessibility, which close the page` });
  });
  if (keyboard >= 0 && accessibility >= 0 && accessibility < keyboard)
    findings.push({ line: sections[accessibility].line, message: '## Accessibility comes before ## Keyboard' });
  if (kind === 'part' && accessibility < 0) findings.push({ line: 1, message: 'a part page has no ## Accessibility' });
  return findings;
}
