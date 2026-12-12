# Social Club account and routing source preparation

Prepared 12 December 2026. **Not saved to CMS, built or published.** These files
are reviewable source changes based on the public Production assets, not an
export of the current saved Draft. Obtain exact authorized definitions and
revisions before creating a CMS proposal. Do not overwrite a newer Draft.

Files:

- `header.html`, `header.js`, `header.css`: update the existing
  `socialclub-shared-header` component. Keep the left brand, replace only the
  right account SVG with profile initials from the existing SDK session. Clear
  profile text for guests/logout and reject stale asynchronous profile results.
- `footer.html`: existing shared footer, with the brand pointing to `/`.
- `language.js`: published language dictionary, with canonical root and existing
  member route included in locale-preserving links.
- `auth.js`: replace the existing login/registration bootstrap. Normal successful
  and already signed-in entry continue to `/moj-klub`; `?nalog=1`, password and
  link recovery retain account controls. Registration confirmation runs through
  the SDK and its successful continuation also opens the member area.
  Sandboxed preview never redirects.
- `home-links.mjs`: authoring-only change for existing Home, login and registration
  back/anchor links. It changes only `/pocetna` hrefs, preserving query/fragment.
  It does not install redirects or execute a CMS mutation.

The existing member-space source is in Social repo commit `522264f`, on
`codex/socialclub-member-webfront-20261129`, under `webfront-site/member-space/`.
Its page `moj-klub`, component/provider `socialclub-member` and layout
`socialclub-member-layout` declare web/mobile targets and authenticated access.
The provider derives Subject/contact from the verified user; group C never
becomes a backoffice U account. This historical Draft source is evidence of the
intended destination, **not confirmation of today's saved Draft or Production**.
Guest Production `/moj-klub` currently returns 404; the authorized current CMS
definition, dependencies and a real C-session acceptance must be checked before
activating this bootstrap. Publish the functioning destination and navigation
together, not a redirect to an unavailable page.

The eventual review scope is the shared header/footer/language code, Home root
route and preserved `/pocetna` redirect, existing login/registration code and
back links, plus only the reviewed member page/dependencies. Confirm actual
inheritance in `get_site_context` first. The current general managed installation
explicitly leaves the default document unchanged; root `/` presently serves
legacy Login. A CMS route edit alone does not prove IIS root cutover. Inspect the
existing authorized root provisioning and prepare its exact target-bound plan;
do not add a tenant `login.php` shim or manually rewrite a reconnect URL.

Required workflow remains authorized exact-source read → typed proposal →
private preview → explicit proposal approval → save/build → exact Candidate
review and publicationScope → explicit publication approval. These local files
and the synthetic local visual preview cannot authorize a CMS save or publish.
The CMS currently says login is required, and connector reconnect targets a
missing root `login.php`. The canonical server/common fix uses the standard
FrontAuth login and U continuation; install it through the same pinned managed
engine/Auth service package before retrying the connector once.

Native investigation found the existing Elastyc bridge on capacitor
`codex/mobile-microsoft-dictation` (`288e1e8bd968ccc49fac4e6912d144b765d35ebe`):
`www/mobile-sso-login.js` and `mobile-instance-session.js`. It uses the system
browser, bounded state/challenge, one-use redeem and the existing native callback.
It is restricted to `https://elastyc.net`, Android, Store/Test application IDs
and U users. Server sources `efc4f1b` / `caa70b0` have corresponding client and
U-session restrictions on `origin/codex/mobile-store-callbacks` and
`origin/codex/frontauth-mobile-microsoft`; they are not on current server main.
Fresh SSH fetch confirmed capacitor main `8f09811ff7428f847c61a74466845ce1bb547976`
is older and uses `logcheck.php`; the connected GitHub file read returned 404.
Social's `net.elastyc.socialclub` C-member app is outside that bridge's current
contract. Its dirty local source uses logcheck; remote Social main still has
mock authentication. No mobile source or native package was changed. Reuse and
explicitly extend the existing bridge for this app/tenant/C-user contract;
do not invent a second SSO protocol or relax U/backoffice checks.

Validation: `NODE_PATH=<jsdom-26.1.0-node_modules> node
tools/test-socialclub-account-routing.cjs`, JS syntax checks, and a clearly
labeled synthetic local Chrome preview on desktop and 390px. This does not
certify a live CMS Candidate, real authenticated member landing, phone device,
Store build, event/payment flow or root cutover. User's newly confirmed account
was preserved; password policy/minimum length is outside these changes.
