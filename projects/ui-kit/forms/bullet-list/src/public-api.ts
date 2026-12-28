/*
 * @naswerks/ui-kit/forms/bullet-list — a list of short texts edited one box per item, and the two helpers that map it to HTML of list
 * items and back. An entry of its own, so a page that never shows it never loads it (it carries the CDK's drag and drop).
 */
export { NasBulletList, NasBulletSlot, type NasBulletSlotContext } from './bullet-list';
export { htmlToList, listToHtml } from './list-html';
