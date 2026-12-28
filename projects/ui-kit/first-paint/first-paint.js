(function () {
  var script = document.currentScript;
  var prefix = (script && script.getAttribute('data-prefix')) || '';
  var themes = script && script.getAttribute('data-themes');
  var root = document.documentElement;
  var all = ['light', 'dark', 'darker'];
  function saved(key) {
    try {
      return JSON.parse(window.localStorage.getItem(prefix + key));
    } catch (e) {
      return null;
    }
  }
  /* A theme's schemes in data-themes, after its id and a colon; all three for an id alone, null for one not named there. */
  function named(id) {
    var entries = (themes || '').split(/\s+/);
    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i].split(':');
      if (id && entry[0] === id) return entry[1] ? entry[1].split(',') : all;
    }
    return null;
  }
  var theme = root.getAttribute('data-theme') || '';
  /* The scheme the page came with is its own theme's, and goes with it. */
  var own = root.getAttribute('data-scheme');
  var chosen = saved('nasLayout.theme');
  if (typeof chosen === 'string' && chosen && chosen !== theme && (!themes || named(chosen))) {
    theme = chosen;
    own = null;
    root.setAttribute('data-theme', theme);
  }
  /* The scheme as the theme's state writes it: the choice where the theme has it, else Dark, else the first it has; with no choice,
     none for a theme that has both Light and Dark, which follows the system. */
  var schemes = named(theme) || (own ? [own] : all);
  var scheme = saved('nasLayout.scheme');
  if (all.indexOf(scheme) < 0) scheme = schemes.indexOf('light') < 0 || schemes.indexOf('dark') < 0 ? 'dark' : null;
  if (scheme && schemes.indexOf(scheme) < 0) scheme = schemes.indexOf('dark') < 0 ? schemes[0] : 'dark';
  if (scheme && theme.indexOf('nas-') === 0) root.setAttribute('data-scheme', scheme);
  else root.removeAttribute('data-scheme');
})();
