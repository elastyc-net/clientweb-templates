# Social Club account and routing preparation

Updated 13 December 2026. **The web account/root/member flow is published.**
Current public release `r-20261213145736-e537a881-02c74d4426cc` was independently
checked in the user's existing Chrome: real PM initials, signed C root and login
continuation to `/moj-klub`, no fabricated membership, mobile 390px without
horizontal overflow. Anonymous root200, `/pocetna`301 → `/`, member404. Full saved
Draft header8/login10 scripts match this checkout at `9c82e21`; root page3 uses
`/`. Existing account-routing DOM and Social registration-link tests pass.
This verification made no new CMS Save/Build/Publish, auth/policy or account change.
The older preparation notes below record the 12 December baseline and gates;
those web publication gates were completed upstream on 13 December. Do not repeat
installation or reapply the old definitions over current Draft.

Current evidence: [read-only verification](https://github.com/elastyc-net/common/blob/main/docs/qa/auth/socialclub-current-state-2026-12-13.json).
The confirmed Microsoft/email-link account is preserved. The full reset matrix,
separate fresh local-email scenario and native Social C bridge/device acceptance
remain incomplete.

## Exact authoring baseline

Snapshot `792d5913670d0ce5d2394e5632cec476ad40fa2d622c7bcbcb4d4d209be70695`:
header revision 5, footer 1, login/membership 7, Home 8, member component 1,
member layout 1. Pages: `tree-pocetna` 2, `prijava` 2, `registracija` 1,
`moj-klub` 1. Always re-read concurrency state before applying a proposal.
Original complete connector exports and proposal/review bindings are private
local task artifacts, outside Git. Never commit review capabilities or tokens.

`prepare-proposal.mjs SAVED_DEFINITIONS NEW_OUTPUT_DIRECTORY` prepares five
exact definitions for `plan_shared_layout`. It performs no network calls or
CMS/IIS writes. Keep the original exports unchanged and inspect every diff.

- `header.html` preserves the left brand and replaces only the right avatar
  content. `header.js` reads the actual SDK profile, clears the old identity
  before rechecking the server, rejects stale responses, clears on logout,
  and restores retry controls after a failed logout by rechecking the session.
- `header.css` is an **addition** to saved header CSS, never a replacement.
  The existing header styles and atmosphere script remain. The member layout
  inherits this same shared header and marks its body so the old inline top
  account row is hidden. Its main content, provider, access and targets remain.
- On `/` and legacy `/pocetna`, a fresh signed-in C profile replaces the URL
  with `/moj-klub` and the selected locale. Guests stay on public Home. Account,
  recovery, stale responses and logout retain their exceptions. Normal direct
  CMS Candidate root previews continue to the member route pinned to that same
  body release; sandboxed tool previews never read a session or redirect.
- `language.js` retains existing translations and preserves locale on root,
  legacy Home, login, registration and member links.
- `auth.js` retains the saved Google dark button wrapper and uses SDK 31.
  Its existing `elastycLoginDestination` hook sends successful C logins to
  `/moj-klub` with locale after the SDK's recovery/unlink checks. An initial
  signed-in C account continues only after the SDK paints ordinary account
  state, without an unlink resume or account/recovery/link-result exception.
  The SDK `finish()` flow is retained; U users keep its existing account and
  backoffice continuation. No profile role is elevated or inferred from a name.
  Shared form CSS loads even if the header already loaded the SDK; an existing
  pending SDK31 script is reused. Sandboxed previews never redirect/read a
  profile and retain disabled SDK preview controls.
- `footer.html` and existing login/registration back links point to `/`.

The static batch affects all four pages. The typed `page.set_route` proposal
for Home `/pocetna` → `/` is **separate**, as required by current tool contracts.
Saving either invalidates the other's whole-site snapshot. Replan/repreview the
second against the newly saved state and obtain its exact approval; do not
reuse stale approval bindings. Both changes must reach the same final Candidate
before any Production publication. Save/Build alone never publish.

## Prepublication verification history (12 December)

DOM tests cover real-name initials with synthetic profiles, safe text, guest and
logout clearing, identity rechecks, async races, logout failure, preserved brand,
member/account/recovery continuation, form CSS and sandbox behavior. Exact CMS
previews of all four pages have been inspected on desktop and in the tool's
390px mobile frame (373px content plus scrollbar), with no horizontal overflow.
These previews show anonymous/synthetic preview state, never a real C session.

Fresh public checks: `/` HTTP 200 with legacy title `Početna`, `/pocetna` 200,
`/moj-klub` guest 404. Native CMS shows Production
`r-20261129140511-5881ee31-86047012e258` and old Candidate
`r-20261201083804-be6c2c82-108f8df65b6b`; neither was changed or approved.
CMS reports publishing/public access/clean URLs enabled. The SSH account cannot
read private tenant config; no ACL was changed. The installed clean URL rule
excludes root, so an approved CMS route change alone does not prove root cutover.
Prepare/verify the supported tenant root provisioning before publication; do not
create a login shim or silently patch tenant server files.

At that point the remaining gates were explicit approval of the exact static proposal for Save, then exact
route proposal after rebase, final Candidate Build, real authorized C-session
acceptance including `unlinked`, exact Candidate/publicationScope review, and
separate publication approval. Preserve the user's confirmed account, group C,
zero membership, business data and existing member provider.

## Native application boundary

Existing bridge: capacitor `codex/mobile-microsoft-dictation`, commit `288e1e8`,
`www/mobile-sso-login.js` / `mobile-instance-session.js`. Its current contract is
Elastyc tenant, U users and existing Android app IDs. Social's
`net.elastyc.socialclub` C-member contract remains outside it. Native Social
source is dirty and unchanged. Web/mobile targets and a browser viewport check
are not native authentication/device/Store acceptance.
