(function(){'use strict';function apply(){var api=window.google&&window.google.accounts&&window.google.accounts.id;if(!api||typeof api.renderButton!=='function'||api.renderButton.akDarkTheme)return;var original=api.renderButton;function render(parent,options){var local=parent&&parent.closest&&parent.closest('[data-sc-auth]');return original.call(this,parent,local?Object.assign({},options,{theme:'filled_black'}):options)}render.akDarkTheme=true;api.renderButton=render}apply();window.addEventListener('load',function(event){if(event.target&&event.target.id==='elastyc-google-identity')apply()},true)})();
(function () {
  'use strict';
  function mount() {
    var host = document.querySelector('[data-sc-auth]');
    if (!host) return;
    var query = new URLSearchParams(window.location.search);
    var accountMode = query.get('nalog') === '1'
      || /^#(?:forgot$|reset=|link=|confirm-link=)/.test(window.location.hash)
      || /^(?:linked|error|reauthenticated)$/.test(query.get('elastyc_auth') || '')
      || query.has('elastyc_auth_error');
    function fail() {
      host.replaceChildren();
      var message = document.createElement('p'), link = document.createElement('a');
      message.className = 'sc-auth-error'; message.setAttribute('role', 'alert');
      message.textContent = 'Prijava trenutno nije dostupna. Pokušajte ponovo.';
      // Keep provider errors/recovery on the actual login form.
      link.href = '/incKomponente/auth/index.php?return=' + encodeURIComponent(window.location.pathname + window.location.search);
      if (host.dataset.scAuth === 'register') link.href += '&elastyc_registration=1';
      link.textContent = 'Otvori korisnički nalog'; host.append(message, link);
    }
    function start() {
      if (!window.ElastycFrontAuth) { fail(); return; }
      var options = { host: host, title: false, mode: host.dataset.scAuth === 'register' ? 'register' : 'login' };
      function destination(user) {
        if (!user || user.userType !== 'C' || accountMode) return null;
        var language = window.AKSocialI18n ? window.AKSocialI18n.language() : query.get('portal_locale');
        language = language === 'en' ? 'en' : 'sr';
        var release = query.get('release');
        if (window.location.pathname === '/page.php' && query.get('channel') === 'candidate'
          && release === document.body.getAttribute('data-release') && /^r-[0-9]{14}-[a-f0-9]{8}-[a-f0-9]{12}$/.test(release || '')) {
          return '/page.php?channel=candidate&wf_path=%2Fmoj-klub&release=' + encodeURIComponent(release) + '&portal_locale=' + language;
        }
        return '/moj-klub?portal_locale=' + language;
      }
      if (window.parent === window) {
        // The SDK checks unlink/recovery intent before its normal destination hook.
        // Preserve its U backoffice bridge and account controls; do not replace finish().
        var previousDestination = window.elastycLoginDestination;
        window.elastycLoginDestination = function (user) {
          return destination(user) || (user && user.userType !== 'C' && typeof previousDestination === 'function' ? previousDestination(user) : null);
        };
        var sessionRevision = 0;
        options.onSessionChange = function (user, event) {
          var current = ++sessionRevision;
          if (!event || event.reason !== 'initial' || !destination(user)) return;
          // finish() paints account/unlink state synchronously after this notification.
          Promise.resolve().then(function () {
            if (current === sessionRevision && host.getAttribute('data-efa-view') === 'account' && !host.querySelector('.efa-unlink-resume')) {
              window.location.replace(destination(user));
            }
          });
        };
      }
      window.ElastycFrontAuth.init(options);
    }
    if (!document.querySelector('[data-sc-auth-css]')) {
      var css = document.createElement('link'); css.rel = 'stylesheet';
      css.href = '/common/Elastyc/FrontAuth/front-auth.css?v=11-c9aa0cc7d955'; css.setAttribute('data-sc-auth-css', '');
      document.head.insertBefore(css, document.head.querySelector('link[rel="stylesheet"]'));
    }
    if (window.ElastycFrontAuth && window.ElastycFrontAuth.version >= 31) { start(); return; }
    var pending = document.querySelector('script[src="/common/Elastyc/FrontAuth/front-auth.js?v=31-e5572340de72"]');
    if (pending) {
      pending.addEventListener('load', start, { once: true });
      pending.addEventListener('error', fail, { once: true });
      return;
    }
    var script = document.createElement('script'); script.src = '/common/Elastyc/FrontAuth/front-auth.js?v=31-e5572340de72';
    script.onload = start; script.onerror = fail; document.head.appendChild(script);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
