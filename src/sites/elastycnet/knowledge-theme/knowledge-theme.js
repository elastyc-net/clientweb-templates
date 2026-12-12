(function () {
  'use strict';
  var readers = document.querySelectorAll('.wf-kb-reading');
  if (!readers.length || document.querySelector('[data-es-kb-appearance]')) return;
  var root = document.documentElement;
  var key = 'elastyc.kb.appearance.v1';
  var english = /^en(?:-|$)/i.test(root.lang);
  var urlChoice = new URL(window.location.href).searchParams.get('kb_theme');
  var choice = urlChoice === 'light' || urlChoice === 'dark' ? urlChoice : null;
  try { var saved = localStorage.getItem(key); if (!choice && (saved === 'light' || saved === 'dark')) choice = saved; } catch (_) {}
  var system = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var buttons = [];
  var links = [];
  var images = [];
  var logos = Array.prototype.filter.call(document.querySelectorAll('.wf-site-header .es-brand img'), function (img) {
    return /^https:\/\/elastyc\.net\/common\/Elastyc\/Forms\/Main\/assets\/elastyc-logo-(light|dark)\.svg$/.test(img.src);
  });
  // Verified pairs are inserted by prepare.mjs; no guessing based on filenames.
  var pairs = __ELASTYC_KB_IMAGE_PAIRS__;
  readers.forEach(function (reader) {
    var article = reader.querySelector('.wf-kb-reading__article');
    if (!article) return;
    var group = document.createElement('div');
    group.className = 'es-kb-appearance';
    group.setAttribute('data-es-kb-appearance', '');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', english ? 'Reading theme' : 'Tema prikaza');
    ['light', 'dark'].forEach(function (theme) {
      var button = document.createElement('button');
      button.type = 'button';
      var label = english ? (theme === 'light' ? 'Light theme' : 'Dark theme') : (theme === 'light' ? 'Svetla tema' : 'Tamna tema');
      button.setAttribute('aria-label', label);
      button.title = label;
      var icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('aria-hidden', 'true');
      if (theme === 'light') {
        var circle = document.createElementNS(icon.namespaceURI, 'circle');
        circle.setAttribute('cx', '12'); circle.setAttribute('cy', '12'); circle.setAttribute('r', '4');
        icon.appendChild(circle);
      }
      var path = document.createElementNS(icon.namespaceURI, 'path');
      path.setAttribute('d', theme === 'light' ? 'M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42' : 'M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z');
      icon.appendChild(path); button.appendChild(icon);
      button.appendChild(document.createTextNode(english ? (theme === 'light' ? 'Light' : 'Dark') : (theme === 'light' ? 'Svetla' : 'Tamna')));
      button.addEventListener('click', function () {
        choice = theme;
        var remembered = false;
        try { localStorage.setItem(key, theme); remembered = localStorage.getItem(key) === theme; } catch (_) {}
        apply();
        // The protected Candidate is intentionally opaque. Keep its preference
        // in the existing page URL when browser storage/history are denied.
        var target = new URL(window.location.href);
        target.searchParams.set('kb_theme', theme);
        try { window.history.replaceState(window.history.state, '', target.toString()); }
        catch (_) { if (!remembered && target.toString() !== window.location.href) window.location.replace(target.toString()); }
      });
      buttons.push({button: button, theme: theme}); group.appendChild(button);
    });
    article.insertBefore(group, article.firstChild);
    reader.querySelectorAll('a[href]').forEach(function (link) {
      if (link.getAttribute('href').charAt(0) === '#') return;
      var target = new URL(link.href, window.location.href);
      if (target.origin !== window.location.origin) return;
      var route = target.pathname === '/webfront-admin-preview.php' ? target.searchParams.get('wf_path') || '' : target.pathname;
      if (/^\/(elastyc-ai\/baza-znanja|en\/elastyc-ai\/knowledge-base)(\/|$)/.test(route)) links.push({link:link, url:target});
    });
    reader.querySelectorAll('img').forEach(function (img) {
      pairs.forEach(function (pair) {
        if (img.src === pair.light || img.src === pair.dark) images.push({img: img, pair: pair});
      });
    });
  });
  // Search results can be created after initialization. Apply the current
  // preference before their existing navigation handlers read the link.
  function prepareClickedLink(event) {
    if (!choice || !event.target.closest) return;
    var link = event.target.closest('a[href]');
    if (!link || link.getAttribute('href').charAt(0) === '#') return;
    var target = new URL(link.href, window.location.href);
    var route = target.pathname === '/webfront-admin-preview.php' ? target.searchParams.get('wf_path') || '' : target.pathname;
    if (target.origin !== window.location.origin || !/^\/(elastyc-ai\/baza-znanja|en\/elastyc-ai\/knowledge-base)(\/|$)/.test(route)) return;
    target.searchParams.set('kb_theme', choice);
    link.href = target.toString();
  }
  document.addEventListener('click', prepareClickedLink, true);
  document.addEventListener('auxclick', prepareClickedLink, true);
  function apply() {
    var theme = choice || (system && system.matches ? 'dark' : 'light');
    root.setAttribute('data-elastyc-kb-theme', theme);
    if (choice) links.forEach(function (entry) { entry.url.searchParams.set('kb_theme', theme); entry.link.href = entry.url.toString(); });
    buttons.forEach(function (entry) { entry.button.setAttribute('aria-pressed', String(entry.theme === theme)); });
    images.forEach(function (entry) { if (entry.img.isConnected) entry.img.src = entry.pair[theme]; });
    document.dispatchEvent(new CustomEvent('es-kb-theme-change', {detail:{theme:theme}}));
    logos.forEach(function (img) { img.src = img.src.replace(/elastyc-logo-(light|dark)\.svg$/, 'elastyc-logo-' + theme + '.svg'); });
  }
  if (system) {
    var onSystem = function () { if (!choice) apply(); };
    if (system.addEventListener) system.addEventListener('change', onSystem);
    else if (system.addListener) system.addListener(onSystem);
  }
  window.addEventListener('storage', function (event) {
    if (event.key !== key && event.key !== null) return;
    choice = event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : null;
    apply();
  });
  apply();
})();
