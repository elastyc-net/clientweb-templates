# Social Club member profile

The base preserves the exact saved `socialclub-member` component revision 2; see
`provenance.json`. It keeps the existing provider, access, QR asset and membership
views. `member.html`, `member.css` and `member.js` own the changed presentation.
`node build-component.cjs` emits the complete component for an exact CMS proposal.

Missing own birth year, sex or music opens the profile section first. Choices
come from the existing member process metadata, through the registered
`socialclubmembers/member_profile` handler. POST sends only those three fields
and the session-bound CSRF header. Profile completion leaves membership pending.
A complete profile is available through Uredi profil. Inviter, quotas, status,
QR, wallet and identity remain outside this form.

The authoring preview shows the form disabled and performs no profile request.
Production requires the reviewed process handler and the explicitly approved
customer dispatch update. Save/Build/Publish follow the exact CMS review flow;
repository sync alone does not change the published component.

Verification: `node tools/test-socialclub-member-profile.cjs [JSDOM_MODULE_ROOT]`.
The existing account routing test also remains required. The plan and deployment
evidence are maintained only in common/docs/plans/socialclub-membership-onboarding.md.
