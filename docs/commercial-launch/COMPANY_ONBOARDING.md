# Private company buyer onboarding

This extends the existing Stores module and Better Auth password/session system. There is no shared company password, public registration or second identity database. Company membership remains scoped to the existing tenant, workspace and store. Production contact-only mode continues to block this workflow.

## Operator workflow

1. Configure a private store URL and approve the store. Only an active private store with a valid slug can issue invitations.
2. In Commerce OS → Company stores → Private buyer invitations, select the company and enter the buyer's name and email. Only an authenticated owner or store administrator in that workspace can issue/revoke invitations.
3. Copy the private, single-use invitation link and deliver it securely to that recipient. **No email is sent.** The link is shown once; the pending list contains no bearer secret. Links expire after 48 hours. A replacement for the same email/store invalidates the old invitation.
4. The buyer opens the link and sets a password of at least 12 characters. An existing account holder must sign in using their existing credentials. An invitation never resets another account's password or changes an existing workspace role.
5. Acceptance atomically grants customer workspace membership when missing and eligible membership in the specific company store. The recipient signs in through native Better Auth and opens the approved collection. Requests reuse the existing cart/request and Sales workflow.
6. Revoke unused links from the invitation panel. Revoke active buyers from Store memberships. A pending invitation cannot undo a later membership revocation; explicitly issuing a new invitation is required.

The buyer's selected workspace is retained in the storefront, validated against membership by the server and cleared on sign-out. An authenticated existing user can accept access to another workspace without losing their prior role. The reserved `/join` workflow cannot be used as a company slug or CMS editorial path.

## Security and operational boundaries

- Random 256-bit bearer secret; only its SHA-256 digest is retained in the existing private auth verification table. No secret is stored in the audit trail or pending list.
- The link uses a URL fragment. The browser removes it immediately and keeps the value only in memory; it is absent from HTTP URLs, referrers and browser storage. Reopen the original link if the setup page is reloaded before acceptance.
- Auth-table writes remain within the restricted authentication service login. The application runtime role and customers receive no auth INSERT grants. Native Better Auth hashing and credential account format are reused.
- The live issuer's authority, private store status/window and subsequent membership revocation are checked at acceptance. Store policy locks serialize acceptance with revoke/reissue operations. The verification row is consumed once, within the same transaction as account/membership creation.
- Same-origin JSON, strict input schemas, 4 KiB streamed body limits and 50 issued invitations per operator/hour apply. The bounded JSON reader is shared with the existing public inquiry endpoint; that endpoint retains its previous limit and spam controls.
- Audit acceptance identifies the actual recipient and records the invitation issuer who authorized the grant. Credentials, raw tokens and private links never enter audit/outbox payloads.
- Development accepts only synthetic `.test` recipient addresses. Real invitations still require the approved production runtime, real-data authorization, production credentials and store setup. No SMTP provider or automatic email delivery is configured by this change.

## Verification

The focused integration suite covers token hashing/expiry/replacement, existing-account protection, cross-workspace roles, concurrency, issuer authority, revocation, streamed body limits, rate caps and a complete native sign-in under a non-superuser/non-bypass service role. It also proves `ts_runtime` cannot insert auth verification rows.

The synthetic browser scenario exercises administrator invitation creation, mobile password setup, native sign-in, the private collection, one-use denial, persisted request and owner Sales readback. Screenshots hide the private link and show only generated identities. Run `npm test` and `npm run test:e2e`; final results are recorded in the dated onboarding verification receipt.

The real-customer pilot still needs approved artwork, supplier-authorized exact SKUs and durable photographs, current inventory/cost evidence, decorated pricing, production database/recovery acceptance, private customer users and the approved Cloudflare OS/runtime rollout. This implementation does not activate payments, supplier purchasing or allowance automation.
