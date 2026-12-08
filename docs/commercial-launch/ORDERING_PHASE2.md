# Functional ordering release

This follows the already-live branded contact websites. It is the functional ordering phase, not a claim that customer ordering has been deployed. Issue [#16](https://github.com/SEM-Admin/twelvespec-platform/issues/16) controls scope. Existing root/www/shop websites and email remain operational while this candidate is prepared.

## Implementation checklist

- [x] Restrict storefront authentication to genuine customer memberships. Operator sessions cannot use public RPCs to bypass Commerce OS Access. Workspace selectors enforce the same boundary.
- [x] Carry the fix and patched dependencies through PR #17 → #18 → #19, without force pushes. Merge these in that order, then the ordering follow-up. Main has not been changed by this work.
- [x] Provision a separate Supabase candidate, canonical migrations 001–019, forced application RLS and a restricted, expiring service login. Never reuse development credentials.
- [x] Export one consistent synthetic snapshot, encrypt it with a separately held key, restore all 122 application/identity tables locally, verify exact contents and binary assets, and validate all 404 foreign keys.
- [x] Native password invitations with digest-only, expiring single-use links, individual accounts, membership checks and revocation. No public signup or shared company password.
- [x] Store administration: private draft creation, slug, welcome copy, branding, private logo, exact approved product/variant assortment, department assignment and removal.
- [x] Catalog uploads: CSV/JSON source evidence, exact variants, quantity breaks, private wholesale/MSRP/inventory evidence and operator review. Unknown facts stay unknown; imported products and supplier offers remain drafts.
- [x] Durable original and sanitized product/variant photography; private company artwork linked to the existing asset registry. Originals never become public catalog images. Artwork remains quarantined for production review.
- [x] Reuse cart → immutable request → Sales review/costing → issued quote → acceptance/order. Prices, costs, margin and internal notes retain their existing customer projections and financial controls.
- [x] Prepare a trusted, one-time operator provisioning command. It cannot reset an existing identity, create a second initial owner or enable public registration.
- [ ] Verify the restricted native TLS connection, commercial entrypoint cold start/restart and hosted customer/operator browser flow on the approved Cloudflare runtime.
- [ ] Enable scheduled durable production backups and verify the provider recovery procedure. The encrypted synthetic restore is evidence of data recoverability, not a managed production-backup claim.
- [ ] Approve and apply the protected OS route, storefront runtime activation and real-data configuration. Perform post-deploy acceptance before inviting real buyers.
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

`scripts/provision-commercial-operator.ts <private-config.json>` is a trusted operator command, not an HTTP registration endpoint. It requires the approved production runtime configuration, `TWELVESPEC_INITIAL_OPERATOR_APPROVED=1`, the restricted `ts_app_server` connection and a regular, non-symlink 0600 JSON file containing `email`, `name` and a strong password. The workspace must already exist. The command prints no credentials and refuses existing accounts. Run it only after the owner approves the identity and data handling. Keep the password outside Git, images and evidence archives; rotate/remove temporary delivery files after handoff.

## Merge and deployment sequence

Review and merge #17, then retarget #18 to main after #17 merges; repeat for #19. Preserve merge ancestry and review CI on each final head. The follow-up depends on all three. Source approval does not authorize deployment or DNS changes.

Deploy the new commercial runtime and OS gateway separately from development previews. The OS gateway requires both a verified Cloudflare Access JWT and native application authentication. Create the Access application/policy before attaching the OS hostname. The existing shop custom-domain mapping can stay in place; update its Worker only after the runtime checks pass. Root/www continue using their current contact-only Worker.

Exact current DNS preconditions, private artifact manifests, costs, API payloads and rollback records belong in the private launch package. Only the OS CNAME is replaced by a Cloudflare Workers Custom Domain. No manual CNAME to workers.dev, nameserver change, apex/www change or email record edit is required. Recheck the full protected-record fingerprint before and after applying the plan.

The full cross-module run passed 441 tests. The new operator-upload/customer-request browser flow and the storefront/operator boundary browser test also passed. The commercial target compiled both Next.js applications successfully. This workspace's 8 GB disk and Docker VFS copying prevented a local container startup/export; that is not native hosted-database evidence. The reviewed GitHub workflow separately verifies the compiled synthetic runtime and closed commercial startup gate. After deployment approval, dispatch `Greenfield verification` on the exact reviewed commit with `export_commercial_image=true`; its one-day artifact contains the tested commercial target. Preview export is a separate input and stays off. Record the exported archive and actual registry manifest digest before deployment; a Docker image/config digest is not a registry manifest digest. Current checks and final browser regression evidence are tracked in [PR #20](https://github.com/SEM-Admin/twelvespec-platform/pull/20).

Rollback shop to its preserved branded contact-only Worker. Keep OS Access protected; restore its prior CNAME only as an explicitly reviewed legacy rollback. Retain the old Vercel deployment during the acceptance window, but the Cloudflare candidate never proxies to it. Roll back compatible application images without dropping, reseeding or downgrading the database. Restore data into an isolated recovery project and validate it before a credential switch. Provider daily backups omit custom-role passwords, so credential recovery/rotation is a separate required step.

The ordering gateway also serves the preserved branded contact homepage on a runtime failure for root GET/HEAD requests. Failed order submissions, health checks, private store pages and administrative requests keep their failure status; they are never replaced by a successful contact page or a false order receipt.
