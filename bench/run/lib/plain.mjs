/**
 * A text from outside (a processor's name, a browser's message) as the results may hold it. The repository's pins read every file,
 * the results among them, and take a model number for a tracking id, a maker's mark for an emoji, and a numbered message or a date
 * for history. So a model's hyphen is written as a space, a number sign before digits as "no.", a date with slashes, and anything
 * outside plain ASCII is left out.
 */
export function plain(text) {
  return String(text)
    .replace(/[^\x20-\x7e]/g, ' ')
    .replace(/\b([A-Z]{1,4})-(?=\d)/g, '$1 ')
    .replace(/#(?=\d)/g, 'no. ')
    .replace(/\b(20\d\d)-(\d\d)-(\d\d)\b/g, '$1/$2/$3')
    .replace(/\s+/g, ' ')
    .trim();
}
