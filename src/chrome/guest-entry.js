// Guest entry is display only. Existing profile/session handlers remain authoritative.
(function () {
  'use strict';
  document.querySelectorAll('.wfmenu-nav[data-wfmenu-guest-auth]').forEach(function (nav) {
    var top = nav.querySelector('[data-wfmenu-guest-auth-top]');
    if (!top || nav.dataset.wfmenuGuestEntryReady) return;
    nav.dataset.wfmenuGuestEntryReady = 'true';
    var header = nav.closest('[data-wf-header]') || nav.closest('.wfcr-header') || nav;
    var avatar = header.querySelector('[data-wfmenu-avatar]');
    var registration = nav.querySelector('[data-wfmenu-register-drawer]');
    var enabled = nav.dataset.wfmenuGuestAuth === 'true', checking = false, observer = null;
    if (!enabled) { top.hidden = true; if (registration) registration.hidden = true; return; }
    function paint(authenticated) {
      top.hidden = !enabled || authenticated;
      if (registration) registration.hidden = !enabled || authenticated;
    }
    function current() { if (!nav.isConnected) { if (observer) observer.disconnect(); return; } if (checking) return; paint(!!(avatar && !avatar.hidden) || document.documentElement.dataset.wfShopAuthenticated === 'true'); }
    current();
    if (avatar && window.MutationObserver) { observer = new MutationObserver(current); observer.observe(avatar, {attributes:true,attributeFilter:['hidden']}); }
    window.addEventListener('elastyc:commerce-profile', function (event) {
      if (event.detail && typeof event.detail.authenticated === 'boolean') { checking = false; if (!event.detail.authenticated && avatar) avatar.hidden = true; paint(event.detail.authenticated); }
    });
    window.addEventListener('elastyc:commerce-auth-changed', function () { checking = true; top.hidden = true; if (registration) registration.hidden = true; if (avatar) avatar.hidden = true; });
  });
})();
