# Functional ordering release

December 11 operating position: the branded contact websites, protected Cloudflare OS and native private-store workflow are deployed in **synthetic-pilot** scope. Actual customer ordering remains closed. Issue [#16](https://github.com/SEM-Admin/twelvespec-platform/issues/16) controls scope. Root/www/shop contact pages and email are preserved. The [current hosted receipt](HOSTED_SYNTHETIC_2026-12-11.md) supersedes the preparation-only deployment statements below; remaining real-customer gates stay open.

## Implementation checklist

- [x] Restrict storefront authentication to genuine customer memberships. Operator sessions cannot use public RPCs to bypass Commerce OS Access. Workspace selectors enforce the same boundary.
- [x] Merge the reviewed sequence #17 → #18 → #19 → #20, followed by the synthetic-scope and public-contact fixes #21 → #22. Main includes these changes; no force push was used.
- [x] Provision a separate Supabase candidate, canonical migrations 001–019, forced application RLS and a restricted, expiring service login. Never reuse development credentials.
- [x] Export one consistent synthetic snapshot, encrypt it with a separately held key, restore all 122 application/identity tables locally, verify exact contents and binary assets, and validate all 404 foreign keys.
- [x] Native password invitations with digest-only, expiring single-use links, individual accounts, membership checks and revocation. No public signup or shared company password.
- [x] Store administration: private draft creation, slug, welcome copy, branding, private logo, exact approved product/variant assortment, department assignment and removal.
- [x] Catalog uploads: CSV/JSON source evidence, exact variants, quantity breaks, private wholesale/MSRP/inventory evidence and operator review. Unknown facts stay unknown; imported products and supplier offers remain drafts.
- [x] Durable original and sanitized product/variant photography; private company artwork linked to the existing asset registry. Originals never become public catalog images. Artwork remains quarantined for production review.
- [x] Reuse cart → immutable request → Sales review/costing → issued quote → acceptance/order. Prices, costs, margin and internal notes retain their existing customer projections and financial controls.
- [x] Prepare a trusted, one-time operator provisioning command. It cannot reset an existing identity, create a second initial owner or enable public registration.
- [x] Verify restricted native TLS, commercial startup/restart, persistence and the hosted customer/operator workflow with synthetic data. December 10 acceptance covered repeat ordering and cross-store/workspace denial; December 11 native cold start and protected HTTPS checks passed.
- [ ] Enable scheduled durable production backups and verify the provider recovery procedure. The encrypted synthetic restore is evidence of data recoverability, not a managed production-backup claim.
- [x] Apply the approved protected OS route and synthetic storefront runtime; verify native post-deployment acceptance while preserving all other DNS/email records.
- [ ] Approve real-data configuration and actual private customer activation after the outstanding business, recovery and security requirements pass. Synthetic deployment approval does not satisfy this gate.
- [ ] Review actual company branding/artwork, a small authorized assortment and current commercial facts before customer activation. Unconfirmed products stay drafts.

## Operator workflow

1. In **Company stores**, create a draft. Configure the private URL and branding. Confirm rights before uploading its approved logo or private artwork. A logo is sanitized; customer artwork remains a private original requiring production review.
2. In **Products**, stage an authorized file using the [CSV template](templates/authorized-catalog.csv). Use one row per exact variant or quantity break. Repeat the same supplier/externalId and consistent product facts. Numeric prices exclude currency symbols; supply currency explicitly. Blank values remain unknown. Conflicting product facts and invalid prices reject the entire import.
3. Open the staged source and inspect its private commercial evidence. Create the product draft, confirm its MOQ, lead time, methods, locations, media rights and exact color/size combinations. Upload approved local photographs. Source URLs are references; they are never fetched automatically or treated as a license.

Authorized catalog operators can inspect sanitized draft-photo previews inside Commerce OS. The public storefront still requires the exact published snapshot; the operator preview never exposes originals or grants public draft access.
4. Save reviewed variants, run publication checks, and publish only after an explicit review note. Production publication has a separate approval flag and retains preview-hash/idempotency checks. It does not activate checkout or supplier orders.
5. Return to **Company stores**, select published products and exact allowed variants, assign departments and open the private collection. Create personal buyer invitations and share each link securely. The application sends no invitation email automatically.
6. A member accepts the invitation, sets their own password, signs in, chooses exact variants and submits a saved request. The same request appears in **Quotes & requests** with immutable selections and delivery brief. Staff verify current costs, decoration, freight, availability and delivery before issuing a quote.

Target margin remains 40%; the existing 30% approval floor, first-two-orders prepaid rule and approved Net 15 eligibility remain. Manager/allowance handling is human-reviewed in this pilot. No online payment, automatic supplier purchase, calibrated manufacturing output or automatic fulfillment is enabled.

## Account provisioning

The approved initial owner already exists and its native login was verified. Preserve that identity and the privately delivered credential; do not rerun initial provisioning or reset an existing account to satisfy an outdated checklist. Missing customer account recovery remains a separate commercial-readiness item.

`scripts/provision-commercial-operator.ts <private-config.json>` is a trusted operator command, not an HTTP registration endpoint. It requires the approved production runtime configuration, `TWELVESPEC_INITIAL_OPERATOR_APPROVED=1`, the restricted `ts_app_server` connection and a regular, non-symlink 0600 JSON file containing `email`, `name` and a strong password. The workspace must already exist. The command prints no credentials and refuses existing accounts. Run it only after the owner approves the identity and data handling. Keep the password outside Git, images and evidence archives; rotate/remove temporary delivery files after handoff.

## Merge and deployment sequence

The original sequence #17–#20 is complete; #21 and #22 are also merged. Preserve the existing reviewed application/image rather than redeploying preparation artifacts. Source approval alone does not authorize future deployment, DNS or actual customer activation changes.

Deploy the new commercial runtime and OS gateway separately from development previews. The OS gateway requires both a verified Cloudflare Access JWT and native application authentication. Create the Access application/policy before attaching the OS hostname. The existing shop custom-domain mapping can stay in place; update its Worker only after the runtime checks pass. Root/www continue using their current contact-only Worker.

Exact current DNS preconditions, private artifact manifests, costs, API payloads and rollback records belong in the private launch package. Only the OS CNAME is replaced by a Cloudflare Workers Custom Domain. No manual CNAME to workers.dev, nameserver change, apex/www change or email record edit is required. Recheck the full protected-record fingerprint before and after applying the plan.

Current evidence supersedes the original 441-test preparation checkpoint: 451 tests passed on December 10, along with 21 actual hosted ordering checks and 11 hosted security checks. The image is deployed by immutable registry manifest digest and the restricted native candidate connection is verified. The December 11 encrypted snapshot/local restore recovered 122 tables, 356 records and exact binary assets with 404 validated foreign keys. This local drill is not scheduled durable production recovery. See the [dated source/deployment and verification receipt](HOSTED_SYNTHETIC_2026-12-11.md). Rebuilding/exporting the same reviewed image is unnecessary for owner acceptance; any future image must retain its own source, CI and digest evidence.

Rollback shop to its preserved branded contact-only Worker. Keep OS Access protected; restore its prior CNAME only as an explicitly reviewed legacy rollback. The Cloudflare application does not proxy to Vercel. Roll back compatible application images without dropping, reseeding or downgrading the database. Validate data recovery in an isolated target before a credential switch. The current owner decision keeps both new projects Free: no Pro purchase, project transfer or paid recovery project is authorized. Provider-managed production backups are not verified; custom-role credential recovery/rotation is a separate required step.

The ordering gateway also serves the preserved branded contact homepage on a runtime failure for root GET/HEAD requests. Failed order submissions, health checks, private store pages and administrative requests keep their failure status; they are never replaced by a successful contact page or a false order receipt.
