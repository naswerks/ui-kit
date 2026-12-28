import { htmlToList, listToHtml } from './list-html';

/**
 * THE LIST HELPERS, AGAINST HOSTILE INPUT: whatever comes in, `htmlToList` hands back the items' text alone, and `listToHtml` writes
 * every text as text. Their inertness in a browser (nothing in the HTML runs or loads) is the browser lane's.
 */
describe('listToHtml and htmlToList', () => {
  it('listToHtml writes a ul and an li per item, each text escaped', () => {
    expect(listToHtml(['<script>alert("x")</script>', "Tom's & Jerry's"])).toBe(
      '<ul><li>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</li><li>Tom&#39;s &amp; Jerry&#39;s</li></ul>',
    );
    expect(listToHtml([])).toBe('<ul></ul>');
  });

  it('a script inside an item is no word of it', () => {
    expect(htmlToList('<ul><li>Keep<script>document.title = "taken"</script> this</li></ul>')).toEqual(['Keep this']);
  });

  it('an event attribute is markup, never text: the item is its words alone', () => {
    expect(htmlToList('<ul><li><img src="x" onerror="document.title = \'taken\'">Plain <b onclick="x()">words</b></li></ul>')).toEqual([
      'Plain words',
    ]);
  });

  it('an unclosed tag is closed by the parser; an entity is its character', () => {
    expect(htmlToList('<ul><li>One<li>Two &amp; &lt;three&gt; &quot;four&quot;')).toEqual(['One', 'Two & <three> "four"']);
  });

  it("a nested list's items are items of their own, in document order; markup with no list item is no items", () => {
    expect(htmlToList('<ul><li>Fruit<ul><li>Apple</li><li>Pear</li></ul></li><li>Bread</li></ul>')).toEqual([
      'Fruit',
      'Apple',
      'Pear',
      'Bread',
    ]);
    expect(htmlToList('<p>No list here</p>')).toEqual([]);
  });

  it('a list round-trips through both, byte for byte: spaces leading, trailing and repeated, an empty item, a tab', () => {
    const items = ['  two leading', 'two trailing  ', 'three   inside', '', 'a\ttab', '<b>"bold"</b> & more'];
    expect(htmlToList(listToHtml(items))).toEqual(items);
  });
});
