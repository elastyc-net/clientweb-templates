const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const base = path.join(__dirname, '../src/sites/socialclub/account-routing');
const source = name => fs.readFileSync(path.join(base, name), 'utf8');
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
function fixture(html, address = '/prijava', sandbox = false) {
  const dom = new JSDOM(html), document = dom.window.document, events = {}, navigations = [];
  Object.defineProperty(document, 'readyState', { value: 'complete', configurable: true });
  const url = new URL(address, 'https://socialclub.example.test');
  const location = { href: url.href, origin: url.origin, pathname: url.pathname, search: url.search,
    hash: url.hash, assign: value => navigations.push(value), replace: value => navigations.push(value) };
  const window = { location, document, addEventListener(type, fn) { (events[type] ||= []).push(fn); } };
  window.parent = sandbox ? {} : window;
  const context = { window, document, location, URL, URLSearchParams, MutationObserver: dom.window.MutationObserver };
  return { dom, document, window, context, events, navigations };
}
(async () => {
  const f = fixture(source('header.html') + source('footer.html')), pending = [];
  f.window.ElastycFrontAuth = { session: () => new Promise(resolve => pending.push(resolve)), logout: async () => true };
  vm.runInNewContext(source('header.js'), f.context);
  pending.shift()({ displayName: 'Predrag Milovanović' }); await flush();
  assert.equal(f.document.querySelector('.aks-avatar').textContent, 'PM');
  assert.match(f.document.querySelector('summary').getAttribute('aria-label'), /Predrag Milovanović/);
  assert.equal(f.document.querySelectorAll('.aks-brand svg').length, 2, 'brand logos remain');
  assert.equal(f.document.querySelector('.aks-avatar svg'), null, 'account avatar no longer shows the brand');
  f.events.focus[0]();
  assert.equal(f.document.querySelector('.aks-avatar').textContent, '', 'prior identity clears while the current session is checked');
  f.events.focus[0]();
  pending.pop()({ displayName: 'Ana Marija Žunić' }); await flush();
  pending.shift()({ displayName: 'Stale Person' }); await flush();
  assert.equal(f.document.querySelector('.aks-avatar').textContent, 'AŽ', 'latest server session wins');
  f.events.focus[0](); pending.shift()({ displayName: '<img src=x onerror=alert(1)> Test' }); await flush();
  assert.equal(f.document.querySelector('.aks-user img'), null, 'profile text cannot inject markup');
  f.events.focus[0]();
  f.document.querySelector('[data-aks-logout]').click(); await flush();
  pending.shift()({ displayName: 'Late Person' }); await flush();
  assert.equal(f.document.querySelector('.aks-avatar').textContent, '', 'logout removes all profile initials');
  assert.equal(f.document.querySelector('.aks-user').textContent, '', 'late refresh cannot restore logged-out PII');
  assert.equal(f.document.querySelector('.aks-hamburger').hidden, false);
  assert.deepEqual(f.navigations, ['/?portal_locale=sr']);
  assert.equal(f.document.querySelector('[data-aks-member] a').getAttribute('href'), '/moj-klub');
  assert(f.document.querySelector('[data-aks-member] a[href="/prijava?nalog=1"]'));
  for (const brand of f.document.querySelectorAll('.aks-brand')) assert.equal(brand.getAttribute('href'), '/');
  f.dom.window.close();
  const g = fixture(source('header.html'));
  let failSession = false;
  g.window.ElastycFrontAuth = { session: async () => { if (failSession) throw Error('session'); return {displayName:'Ana Žunić'}; }, logout: async () => false };
  vm.runInNewContext(source('header.js'), g.context); await flush();
  g.document.querySelector('[data-aks-logout]').click(); await flush();
  assert.equal(g.document.querySelector('.aks-avatar').textContent, 'AŽ', 'failed logout rechecks the server and restores retry controls');
  assert.match(g.document.querySelector('.aks-status').textContent, /Odjava nije uspela/);
  failSession = true; g.events.focus[0](); await flush();
  assert.equal(g.document.querySelector('.aks-avatar').textContent, '', 'failed session check does not retain profile text');
  assert.equal(g.document.querySelector('.aks-user').textContent, '');
  g.dom.window.close();
  const preview = fixture(source('header.html'), '/', true);
  let reads = 0; preview.window.ElastycFrontAuth = { session() { reads++; } };
  vm.runInNewContext(source('header.js'), preview.context);
  assert.equal(reads, 0, 'sandbox preview never reads a real profile'); preview.dom.window.close();
  const release = 'r-20260101000000-deadbeef-0123456789ab';
  for (const [address, user, expected] of [
    ['/', {userType:'C',displayName:'Example Person'}, '/moj-klub?portal_locale=sr'],
    ['/pocetna?portal_locale=en', {userType:'C',displayName:'Example Person'}, '/moj-klub?portal_locale=en'],
    ['/?return=https://outside.example/', {userType:'C',displayName:'Example Person'}, '/moj-klub?portal_locale=sr'],
    ['/', {userType:'U',displayName:'Administrator'}, null],
    ['/', {displayName:'Unknown role'}, null],
    ['/#registration-provider=synthetic', {userType:'C',displayName:'Example Person'}, null],
    ['/?elastyc_auth=linked', {userType:'C',displayName:'Example Person'}, null],
    ['/?elastyc_auth_error=synthetic', {userType:'C',displayName:'Example Person'}, null],
    ['/', null, null], ['/moj-klub', {displayName:'Example Person'}, null],
    ['/?nalog=1', {displayName:'Example Person'}, null],
    ['/#forgot', {displayName:'Example Person'}, null],
    ['/#reset=synthetic', {displayName:'Example Person'}, null],
    ['/#confirm-link=synthetic', {displayName:'Example Person'}, null],
    ['/#registration=synthetic', {displayName:'Example Person'}, null],
    ['/page.php?channel=candidate&wf_path=%2F&release='+release, {userType:'C',displayName:'Example Person'},
      '/page.php?channel=candidate&wf_path=%2Fmoj-klub&release='+release+'&portal_locale=sr'],
    ['/page.php?channel=candidate&wf_path=%2F&release=invalid', {displayName:'Example Person'}, null]
  ]) {
    const h=fixture(source('header.html'),address);
    h.document.body.setAttribute('data-release',release);
    h.window.ElastycFrontAuth={session:async()=>user};
    vm.runInNewContext(source('header.js'),h.context);await flush();
    assert.deepEqual(h.navigations,expected?[expected]:[],address);
    h.dom.window.close();
  }
  const race=fixture(source('header.html'),'/'), pendingRoot=[];
  race.window.ElastycFrontAuth={session:()=>new Promise(resolve=>pendingRoot.push(resolve)),logout:async()=>false};
  vm.runInNewContext(source('header.js'),race.context);race.events.focus[0]();
  pendingRoot.pop()(null);pendingRoot.shift()({userType:'C',displayName:'Stale Person'});await flush();
  assert.deepEqual(race.navigations,[],'stale root identity cannot redirect a guest');
  race.document.querySelector('[data-aks-logout]').click();await flush();
  pendingRoot.shift()({userType:'C',displayName:'Example Person'});await flush();
  assert.deepEqual(race.navigations,[],'failed logout retains retry controls instead of redirecting');
  race.dom.window.close();
  for (const [address, sandbox, shouldContinue] of [
    ['/prijava?portal_locale=sr', false, true], ['/prijava?nalog=1', false, false],
    ['/prijava#forgot', false, false], ['/prijava#confirm-link=synthetic', false, false],
    ['/prijava#registration=synthetic', false, true], ['/prijava', true, false],
    ['/prijava?elastyc_auth=linked',false,false],
    ['/prijava?elastyc_auth_error=synthetic',false,false],
    ['/prijava?elastyc_auth=reauthenticated',false,false]
  ]) {
    const a = fixture('<div data-sc-auth="login"></div>', address, sandbox); let options;
    a.window.ElastycFrontAuth = { version: 32, init(value) { options = value; } };
    vm.runInNewContext(source('auth.js'), a.context);
    assert.equal(options.onSuccess,undefined,'SDK finish and U/linking sequencing remain in control');
    assert(a.document.querySelector('[data-sc-auth-css]'), 'shared form CSS loads even when the header already loaded the SDK');
    if (!sandbox) {
      const c={userType:'C',displayName:'Example Person'},u={userType:'U',displayName:'Administrator'};
      assert.equal(a.window.elastycLoginDestination(c),shouldContinue?'/moj-klub?portal_locale=sr':null);
      assert.equal(a.window.elastycLoginDestination(u),null);
      options.onSessionChange(c,{reason:'login'});await flush();
      assert.deepEqual(a.navigations,[],'interactive login uses SDK destination after its unlink checks');
      const host=a.document.querySelector('[data-sc-auth]');
      host.innerHTML='<p class="efa-unlink-resume">Resume unlink</p>';
      options.onSessionChange(c,{reason:'initial'});host.setAttribute('data-efa-view','account');await flush();
      assert.deepEqual(a.navigations,[],'existing SDK unlink resume is retained');
      host.replaceChildren();options.onSessionChange(u,{reason:'initial'});await flush();
      assert.deepEqual(a.navigations,[],'U remains with the standard SDK account/backoffice flow');
      options.onSessionChange(c,{reason:'initial'});options.onSessionChange(null,{reason:'logout'});await flush();
      assert.deepEqual(a.navigations,[],'logout cancels a queued initial-session continuation');
      options.onSessionChange(c,{reason:'initial'});await flush();
      assert.deepEqual(a.navigations,shouldContinue?['/moj-klub?portal_locale=sr']:[]);
    } else assert.equal(a.window.elastycLoginDestination,undefined);
    a.dom.window.close();
  }
  console.log('Social header/auth: initials, brand, guest/logout races, signed C root/legacy continuation, U isolation, SDK login/linking/account/recovery sequencing and sandbox checks passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
