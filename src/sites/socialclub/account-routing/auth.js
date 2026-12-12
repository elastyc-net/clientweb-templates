(function(){'use strict';function apply(){var api=window.google&&window.google.accounts&&window.google.accounts.id;if(!api||typeof api.renderButton!=='function'||api.renderButton.akDarkTheme)return;var original=api.renderButton;function render(parent,options){var local=parent&&parent.closest&&parent.closest('[data-sc-auth]');return original.call(this,parent,local?Object.assign({},options,{theme:'filled_black'}):options)}render.akDarkTheme=true;api.renderButton=render}apply();window.addEventListener('load',function(event){if(event.target&&event.target.id==='elastyc-google-identity')apply()},true)})();
(function () {
  'use strict';
  function mount() {
    var host = document.querySelector('[data-sc-auth]');
    if (!host) return;
    var query = new URLSearchParams(window.location.search);
    var accountMode = query.get('nalog') === '1'
      || /^#(?:forgot$|reset=|link=|confirm-link=)/.test(window.location.hash);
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
      // Use the existing Social member-space contract, including a signed-in direct entry.
      // Account/password/link recovery keeps its controls. Registration confirmation
      // still runs in the SDK, then its successful continuation opens the member area.
      if (!accountMode && window.parent === window) options.onSuccess = function () {
        var language = window.AKSocialI18n ? window.AKSocialI18n.language() : query.get('portal_locale');
        window.location.assign('/moj-klub?portal_locale=' + (language === 'en' ? 'en' : 'sr'));
      };
      window.ElastycFrontAuth.init(options);
    }
    if (!document.querySelector('[data-sc-auth-css]')) {
      var css = document.createElement('link'); css.rel = 'stylesheet';
      css.href = '/common/Elastyc/FrontAuth/front-auth.css?v=11'; css.setAttribute('data-sc-auth-css', '');
      document.head.insertBefore(css, document.head.querySelector('link[rel="stylesheet"]'));
    }
    if (window.ElastycFrontAuth && window.ElastycFrontAuth.version >= 31) { start(); return; }
    var pending = document.querySelector('script[src="/common/Elastyc/FrontAuth/front-auth.js?v=31"]');
    if (pending) {
      pending.addEventListener('load', start, { once: true });
      pending.addEventListener('error', fail, { once: true });
      return;
    }
    var script = document.createElement('script'); script.src = '/common/Elastyc/FrontAuth/front-auth.js?v=31';
    script.onload = start; script.onerror = fail; document.head.appendChild(script);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
