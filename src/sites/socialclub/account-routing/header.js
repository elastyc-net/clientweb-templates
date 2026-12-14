(function () {
  'use strict';
  function tr(sr, en) {
    return window.AKSocialI18n && window.AKSocialI18n.language() === 'en' ? en : sr;
  }
  function initials(name) {
    var words = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '•';
    return Array.from(words[0])[0].toLocaleUpperCase()
      + (words.length > 1 ? Array.from(words[words.length - 1])[0].toLocaleUpperCase() : '');
  }
  function start() {
    var root = document.getElementById('aks-header');
    if (!root || root.dataset.ready) return;
    root.dataset.ready = '1';
    var details = root.querySelector('details'), summary = root.querySelector('summary');
    var guest = root.querySelectorAll('[data-aks-guest]'), member = root.querySelector('[data-aks-member]');
    var name = root.querySelector('.aks-user'), avatar = root.querySelector('.aks-avatar');
    var hamburger = root.querySelector('.aks-hamburger'), status = root.querySelector('.aks-status');
    var logout = root.querySelector('[data-aks-logout]'), revision = 0, signingOut = false, signedName = '', keepAccount = false;
    function label() {
      summary.setAttribute('aria-label', details.open
        ? tr('Zatvori korisnički meni', 'Close account menu')
        : signedName ? tr('Otvori meni naloga za ', 'Open account menu for ') + signedName
          : tr('Otvori korisnički meni', 'Open account menu'));
    }
    function paint(user) {
      var signed = !!user;
      signedName = signed ? String(user.displayName || '').trim() || tr('Član kluba', 'Club member') : '';
      guest.forEach(function (link) { link.hidden = signed; });
      member.hidden = !signed; name.hidden = !signed; avatar.hidden = !signed; hamburger.hidden = signed;
      name.textContent = signedName;
      // textContent removes the former brand SVG and escapes profile text.
      avatar.textContent = signed ? initials(user.displayName) : '';
      avatar.title = signedName;
      label();
    }
    details.addEventListener('toggle', label);
    document.addEventListener('click', function (event) { if (!details.contains(event.target)) details.open = false; });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && details.open) { details.open = false; summary.focus(); }
    });
    root.querySelectorAll('a').forEach(function (link) {
      if (new URL(link.href, location.href).pathname === location.pathname) link.setAttribute('aria-current', 'page');
      link.addEventListener('click', function () { details.open = false; });
    });
    paint(null);
    // Sandboxed authoring previews never read a real session.
    if (window.parent !== window) return;
    function api() { return window.ElastycFrontAuth; }
    function continueMember(user) {
      if (!user || user.userType !== 'C' || signingOut || keepAccount) return;
      var query = new URLSearchParams(window.location.search), path = window.location.pathname;
      if (query.get('nalog') === '1' || /^#(?:forgot$|reset=|link=|confirm-link=|registration(?:-provider)?=|error=)/.test(window.location.hash)
        || /^(?:linked|error|reauthenticated)$/.test(query.get('elastyc_auth') || '') || query.has('elastyc_auth_error')) return;
      // Normal CMS direct preview retains its existing release-pinned route contract.
      var release = query.get('release'), pinned = path === '/page.php'
        && query.get('channel') === 'candidate' && release === document.body.getAttribute('data-release')
        && /^r-[0-9]{14}-[a-f0-9]{8}-[a-f0-9]{12}$/.test(release || '');
      var route = pinned ? query.get('wf_path') : path;
      if (route !== '/' && route !== '/pocetna') return;
      var language = window.AKSocialI18n ? window.AKSocialI18n.language() : query.get('portal_locale');
      language = language === 'en' ? 'en' : 'sr';
      var target = '/moj-klub?portal_locale=' + language;
      if (pinned) target = '/page.php?channel=candidate&wf_path=%2Fmoj-klub&release=' + encodeURIComponent(release) + '&portal_locale=' + language;
      window.location.replace(target);
    }
    function refresh() {
      if (signingOut || !api() || typeof api().session !== 'function') return;
      var current = ++revision;
      // Hide the prior identity while the server checks the current session.
      paint(null);
      api().session().then(function (user) { if (current === revision) { paint(user); continueMember(user); } })
        .catch(function () { if (current === revision) paint(null); });
    }
    function ready() {
      refresh(); window.addEventListener('pageshow', refresh); window.addEventListener('focus', refresh);
      document.querySelectorAll('[data-sc-auth]').forEach(function (host) {
        new MutationObserver(refresh).observe(host, { attributes: true, attributeFilter: ['data-efa-view'] });
      });
    }
    if (api() && typeof api().session === 'function') ready();
    else {
      var script = document.querySelector('script[src*="/FrontAuth/front-auth.js"]');
      if (script) script.addEventListener('load', ready, { once: true });
      else {
        script = document.createElement('script'); script.src = '/common/Elastyc/FrontAuth/front-auth.js?v=32-14f152d575ef';
        script.onload = ready; document.head.appendChild(script);
      }
    }
    logout.addEventListener('click', function () {
      if (signingOut || !api() || typeof api().logout !== 'function') return;
      signingOut = true; keepAccount = true; ++revision; paint(null); logout.disabled = true;
      status.textContent = tr('Odjavljivanje…', 'Logging out…');
      api().logout().then(function (ok) {
        if (!ok) throw new Error('logout');
        paint(null); details.open = false;
        var language = window.AKSocialI18n ? window.AKSocialI18n.language() : 'sr';
        window.location.assign('/?portal_locale=' + (language === 'en' ? 'en' : 'sr'));
      }).catch(function () { status.textContent = tr('Odjava nije uspela. Pokušajte ponovo.', 'Unable to log out. Please try again.'); signingOut = false; refresh(); })
        .finally(function () { signingOut = false; logout.disabled = false; });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
