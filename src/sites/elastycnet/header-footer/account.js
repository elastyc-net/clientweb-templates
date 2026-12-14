(() => {
  const headers = Array.from(document.querySelectorAll('[data-wf-header]'));
  const accounts = headers.flatMap(header => Array.from(header.querySelectorAll('[data-es-account]')));
  if (accounts.length === 0 || document.querySelector('base[target="_blank"]')) return;

  const query = new URLSearchParams(window.location.search);
  const candidate = window.location.pathname === '/page.php' && query.get('channel') === 'candidate';
  const release = query.get('release') || '';
  const loginPage = window.location.pathname === '/prijava' || (candidate && query.get('wf_path') === '/prijava');
  const english = document.documentElement.lang.toLowerCase().startsWith('en')
    || (loginPage && query.get('portal_locale') === 'en');

  function candidatePage(path, useEnglish = false) {
    const params = new URLSearchParams({ channel: 'candidate', wf_path: path });
    if (/^r-\d{14}-[a-f0-9]{8}-[a-f0-9]{12}$/.test(release)) params.set('release', release);
    if (useEnglish) params.set('portal_locale', 'en');
    return '/page.php?' + params.toString();
  }

  const labels = english
    ? { guest: 'Sign in', account: 'My account', signOut: 'Sign out', error: 'Could not sign out. Try again.' }
    : { guest: 'Prijavi se', account: 'Moj nalog', signOut: 'Odjavi se', error: 'Odjava nije uspela. Pokušajte ponovo.' };

  const languageNames = { sr: 'Srpski', en: 'English' };
  const locale = english ? 'en' : 'sr';
  const otherLocale = english ? 'sr' : 'en';
  const languageLabel = english ? 'Language' : 'Jezik';
  const currentPath = candidate ? query.get('wf_path') : window.location.pathname;
  const translatedPages = [
    ['/resenja/prodaja', '/en/solutions/sales'],
    ['/resenja/nabavka', '/en/solutions/procurement'],
    ['/resenja/podrska', '/en/solutions/support'],
    ['/resenja/projekti', '/en/solutions/projects'],
    ['/resenja/hr', '/en/solutions/hr'],
    ['/resenja/marketing', '/en/solutions/marketing'],
    ['/platforma/ai-asistenti-i-agenti', '/en/platform/ai-assistants-and-agents'],
    ['/platforma/integracije', '/en/platform/integrations'],
    ['/resenja/web-kanali', '/en/solutions/web-channels'],
    ['/resenja/web-kanali/web-shop', '/en/solutions/web-channels/web-shop'],
    ['/resenja/web-kanali/online-help-desk', '/en/solutions/web-channels/online-help-desk'],
    ['/resenja/web-kanali/upiti-i-forme', '/en/solutions/web-channels/enquiries-and-forms']
  ];
  const helpPaths = ['/help-desk', '/en/help-desk'];

  function publicPath(path) {
    return path.replace(/^(\/en)?\/elastyc-ai(?=\/|$)/, '$1') || '/';
  }

  function languageDestination() {
    if (loginPage) {
      return candidate ? candidatePage('/prijava', otherLocale === 'en')
        : otherLocale === 'en' ? '/prijava?portal_locale=en' : '/prijava';
    }

    const path = publicPath(currentPath || '/');
    const index = otherLocale === 'en' ? 1 : 0;
    if (path === '/' || path === '/en') {
      return candidate ? candidatePage(['/elastyc-ai', '/en/elastyc-ai'][index]) : ['/', '/en'][index];
    }

    const applicationRoutes = [['/korisnicki-servis', '/en/customer-portal'], helpPaths];
    const applicationPair = applicationRoutes.find(pair => pair.includes(path));
    if (applicationPair) return candidate ? candidatePage(applicationPair[index]) : applicationPair[index];

    const marketingPair = translatedPages.find(pair => pair.includes(path));
    if (marketingPair) {
      const alternatePath = marketingPair[index];
      const draftPath = index === 1 ? '/en/elastyc-ai' + alternatePath.slice(3) : '/elastyc-ai' + alternatePath;
      return candidate ? candidatePage(draftPath) : alternatePath;
    }

    const selector = '[hreflang="' + otherLocale + '"]';
    const alternate = document.querySelector('link[rel="alternate"]' + selector)
      || document.querySelector('.wf-language-nav a' + selector)
      || document.querySelector('main a[data-language-switch]' + selector);
    const href = alternate?.getAttribute('href');
    if (!href) return null;
    const destination = new URL(href, window.location.origin);
    if (destination.origin !== window.location.origin) return null;
    const route = alternate.getAttribute('data-wf-language-path')
      || (destination.pathname === '/page.php' ? destination.searchParams.get('wf_path') : destination.pathname);
    if (!route || route === '/page.php' || ['/', '/en'].includes(publicPath(route))) return null;
    return candidate ? candidatePage(route) : publicPath(destination.pathname) + destination.search;
  }

  const languageHref = languageDestination();

  function languageNavigation(placement) {
    if (!languageHref) return null;
    const nav = document.createElement('nav');
    nav.className = 'es-language-options es-language-options--' + placement;
    nav.setAttribute('aria-label', languageLabel);
    const label = document.createElement('span');
    label.className = 'es-language-label';
    label.textContent = languageLabel;
    nav.append(label);
    const segmented = placement === 'account' || placement === 'header';
    const options = segmented ? document.createElement('div') : nav;
    if (segmented) {
      options.className = 'es-language-segments';
      nav.append(options);
    }

    for (const code of ['sr', 'en']) {
      const active = code === locale;
      const item = document.createElement(active ? 'span' : 'a');
      item.className = 'es-language-option';
      item.lang = code;
      item.textContent = placement === 'header' ? code.toUpperCase() : languageNames[code];
      item.setAttribute('aria-label', languageNames[code]);
      item.title = languageNames[code];
      if (active) {
        item.setAttribute('aria-current', 'true');
        if (!segmented) {
          const check = document.createElement('span');
          check.textContent = '✓';
          check.setAttribute('aria-hidden', 'true');
          item.append(check);
        }
      } else {
        item.href = languageHref;
        item.hreflang = code;
        item.addEventListener('click', () => {
          if (!candidate) document.cookie = 'wf_language=' + code + '; Max-Age=31536000; Path=/; Secure; SameSite=Lax';
          if (helpPaths.includes(currentPath) && /^#predmet=[a-z0-9-]+$/i.test(window.location.hash)) {
            item.hash = window.location.hash;
          }
        });
      }
      options.append(item);
    }
    return nav;
  }

  const headerLanguages = [];
  for (const header of headers) {
    const actions = header.querySelector('.es-header-actions');
    const desktopLanguage = languageNavigation('header');
    if (actions && desktopLanguage) {
      actions.prepend(desktopLanguage);
      headerLanguages.push(desktopLanguage);
    }
    const panel = header.querySelector('[data-es-nav] .es-nav-panel');
    const mobileLanguage = languageNavigation('mobile');
    if (panel && mobileLanguage) {
      panel.insertBefore(mobileLanguage, panel.querySelector(':scope > .es-nav-mobile-actions'));
      headerLanguages.push(mobileLanguage);
    }
    header.toggleAttribute('data-es-language-placed', !!(desktopLanguage?.isConnected || mobileLanguage?.isConnected || !languageHref));
  }
  if (languageHref && headerLanguages.length) {
    document.documentElement.setAttribute('data-es-language-placed', '');
  }

  function renderAccountName(view, displayName) {
    const name = displayName || labels.account;
    view.name.textContent = name;
    const words = displayName?.normalize('NFC').match(/\p{L}[\p{L}\p{M}]*/gu) || [];
    const first = words[0]?.match(/^\p{L}/u)?.[0] || '';
    const last = words.length > 1 ? words.at(-1).match(/^\p{L}/u)[0] : '';
    const initials = (first + last).toUpperCase();
    view.initials.textContent = initials;
    view.initials.hidden = !initials;
    view.summary.toggleAttribute('data-es-has-initials', !!initials);
    view.status.textContent = name;
  }

  const accountUrl = candidate ? candidatePage('/prijava', english) : english ? '/prijava?portal_locale=en' : '/prijava';

  const views = accounts.map(account => {
    const view = {
      guest: account.querySelector('[data-es-account-guest]'),
      menu: account.querySelector('[data-es-account-menu]'),
      summary: account.querySelector('summary'),
      name: account.querySelector('[data-es-account-label]'),
      status: account.querySelector('[data-es-account-status]'),
      signOut: account.querySelector('[data-es-account-out]'),
      error: account.querySelector('[data-es-account-error]')
    };
    view.guest.textContent = labels.guest;
    view.guest.href = accountUrl;
    const serverName = view.name.textContent.trim();
    view.serverName = serverName === labels.account ? '' : serverName;
    view.initials = document.createElement('span');
    view.initials.className = 'es-account-initials';
    view.initials.setAttribute('aria-hidden', 'true');
    view.summary.append(view.initials);
    view.status.classList.add('es-account-full-name');

    const nav = account.closest('[data-es-nav]');
    const toggle = nav?.querySelector('[data-es-nav-toggle]');
    if (toggle) {
      view.menu.classList.add('es-account-menu--mobile');
      toggle.before(view.menu);
      toggle.addEventListener('click', () => { view.menu.open = false; });
      view.summary.addEventListener('click', () => {
        if (!view.menu.open && toggle.getAttribute('aria-expanded') === 'true') toggle.click();
      });
    }
    renderAccountName(view, view.serverName);
    view.signOut.textContent = labels.signOut;
    return view;
  });

  const catalog = new Map();
  const pageChoices = document.querySelector('[data-es-account-catalog]');
  for (const entry of pageChoices?.content.querySelectorAll('[data-choice]') || []) {
    catalog.set(entry.dataset.choice, entry.dataset);
  }
  const menuSettings = document.querySelector('[data-es-account-settings]');
  const groups = new Map();
  function groupKey(value) {
    return typeof value === 'string' ? value.trim().normalize('NFC').toLowerCase() : '';
  }
  for (const row of menuSettings?.content.querySelectorAll('[data-group]') || []) {
    const key = groupKey(row.dataset.group);
    if (key && !groups.has(key)) groups.set(key, row.dataset);
  }

  function pageFor(choice, group, useEnglish = english) {
    const entry = catalog.get(choice);
    const translated = catalog.get(entry?.translation);
    const page = (useEnglish || entry?.localized) && translated
      && translated.path.startsWith('/en/') === useEnglish ? translated : entry;
    if (page?.allowedGroups && !page.allowedGroups.split('|').some(name => groupKey(name) === groupKey(group.group))) {
      return null;
    }
    return page;
  }

  function pageDestination(page) {
    return candidate && page.reviewPage ? candidatePage(page.path) : page.path;
  }

  if (loginPage) {
    window.elastycLoginDestination = user => {
      if (user?.userType !== 'C') return null;
      const group = groups.get(groupKey(user.userGroup));
      if (!group) return null;
      const page = pageFor(group.start, group);
      return page ? pageDestination(page) : null;
    };
  }

  function pageLink(page, title, className) {
    const link = document.createElement('a');
    link.href = pageDestination(page);
    link.className = className;
    link.textContent = title || page.title;
    return link;
  }

  function renderGroup(menu, group, signedIn) {
    const panel = menu.querySelector('.es-account-panel');
    panel.querySelector('.es-account-pages')?.remove();
    if (!signedIn) return;

    const featured = group ? pageFor(group.featured, group) : null;
    const links = group ? [group.link1, group.link2, group.link3, group.link4].map(choice => pageFor(choice, group)) : [];
    const used = new Set(featured ? [featured.path] : []);
    const content = document.createElement('div');
    content.className = 'es-account-pages';
    if (featured) {
      const draftTitle = english ? group.titleEn : group.titleSr;
      const draftDescription = english ? group.descriptionEn : group.descriptionSr;
      const card = pageLink(featured, draftTitle?.trim(), 'es-account-feature');
      const description = draftDescription?.trim();
      if (description) {
        const copy = document.createElement('span');
        copy.textContent = description;
        card.append(copy);
      }
      content.append(card);
    }
    for (const page of links) {
      if (!page || used.has(page.path)) continue;
      content.append(pageLink(page, '', 'es-account-page'));
      used.add(page.path);
    }
    const accountLink = document.createElement('a');
    accountLink.href = accountUrl;
    accountLink.className = 'es-account-page';
    accountLink.textContent = labels.account;
    content.append(accountLink);
    panel.insertBefore(content, panel.querySelector('.es-language-options--account, [data-es-account-out]'));
  }

  const guestActions = headers.flatMap(header => Array.from(header.querySelectorAll('[data-es-guest-only]')));
  let sessionCheck = 0;
  let signingOut = false;
  let accountGroup = null;
  let accountUser = null;

  function renderSession(signedIn) {
    for (const action of guestActions) action.hidden = signedIn;
    for (const view of views) {
      const focusInAccount = view.menu.contains(document.activeElement);
      view.guest.hidden = signedIn;
      view.menu.hidden = !signedIn;
      const displayName = signedIn ? (accountUser ? accountUser.displayName?.trim() : view.serverName) : '';
      renderAccountName(view, displayName);
      renderGroup(view.menu, accountGroup, signedIn);
      if (!signedIn) {
        view.menu.open = false;
        if (focusInAccount) view.guest.focus();
      }
    }
  }

  async function checkSession() {
    if (signingOut) return;
    const check = ++sessionCheck;
    let signedIn = views.some(view => !view.menu.hidden);
    let currentGroup = accountGroup;
    let currentUser = accountUser;
    try {
      const response = await fetch('/incKomponente/auth/config.php', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      if (response.ok) {
        const session = await response.json();
        if (session.ok === true) {
          signedIn = !!session.user;
          currentUser = session.user || null;
          currentGroup = session.user?.userType === 'C' ? groups.get(groupKey(session.user.userGroup)) || null : null;
        }
      }
    } catch {
      // The normal sign-in link is usable if the check cannot complete.
    }
    if (check === sessionCheck && !signingOut) {
      accountGroup = currentGroup;
      accountUser = currentUser;
      renderSession(signedIn);
    }
  }

  async function signOut(view) {
    if (signingOut) return;
    signingOut = true;
    ++sessionCheck;
    for (const item of views) {
      item.signOut.disabled = true;
      item.error.hidden = true;
    }
    try {
      const response = await fetch('/incKomponente/auth/logout.php', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: '{}'
      });
      if (!response.ok || (await response.json()).ok !== true) throw new Error('Sign-out failed');
      accountGroup = null;
      accountUser = null;
      renderSession(false);
      window.location.replace(english ? '/en' : '/');
      return;
    } catch {
      signingOut = false;
      for (const item of views) item.signOut.disabled = false;
      view.error.textContent = labels.error;
      view.error.hidden = false;
      view.signOut.focus();
    }
  }

  for (const view of views) {
    view.signOut.addEventListener('click', () => signOut(view));
    view.menu.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !view.menu.open) return;
      event.preventDefault();
      event.stopPropagation();
      view.menu.open = false;
      view.summary.focus();
    });
    view.menu.addEventListener('toggle', () => {
      if (view.menu.open) {
        view.error.hidden = true;
        for (const peer of views) if (peer !== view) peer.menu.open = false;
      }
    });
  }
  document.addEventListener('pointerdown', event => {
    for (const view of views) if (!view.menu.contains(event.target)) view.menu.open = false;
  });
  window.addEventListener('pageshow', event => { if (event.persisted) checkSession(); });
  checkSession();
})();
