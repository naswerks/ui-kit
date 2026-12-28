const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Turns a list of texts into a `<ul>`. The text is escaped. */
export function listToHtml(items: readonly string[]): string {
  return `<ul>${items.map((item) => `<li>${item.replace(/[&<>"']/g, (c) => ESCAPES[c]!)}</li>`).join('')}</ul>`;
}

// The texts of HTML's list items, in document order: each `<li>`'s own text, a list inside it giving items of its own. The HTML is
// parsed into an inert document (`DOMParser`), never into the page, so nothing in it runs or loads: a script, an event attribute or an
// image is markup that comes out as nothing, an entity comes out as its character, and an unclosed tag is closed by the parser. No
// list item, no texts. Needs a DOM: the browser's, or a server's that has `DOMParser`.
/** Reads the list items of some HTML as an array of texts. Nothing in the HTML runs. Needs a browser. */
export function htmlToList(html: string): string[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const items: string[] = [];
  for (const li of doc.querySelectorAll('li')) {
    let text = '';
    const walk = (node: Node): void => {
      for (const child of node.childNodes) {
        if (child.nodeType === 3) text += child.textContent ?? '';
        else if (child.nodeType === 1) {
          const tag = (child as Element).tagName;
          // A nested list's items are items of their own; a script or a style holds no words of the item.
          if (tag !== 'UL' && tag !== 'OL' && tag !== 'SCRIPT' && tag !== 'STYLE' && tag !== 'TEMPLATE') walk(child);
        }
      }
    };
    walk(li);
    items.push(text);
  }
  return items;
}
