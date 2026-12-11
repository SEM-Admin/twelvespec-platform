# Commercial launch candidate — issue 16

Controlling launch scope: [issue #16](https://github.com/SEM-Admin/twelvespec-platform/issues/16) and the owner's December 8 priority update. Reuse this repository, both Next.js interfaces, PostgreSQL, existing stores/catalog/media, private CRM/requests and Sales commitments. The first release may be contact-only or a human-reviewed order-request pilot. Full payments, advanced allowances, automatic purchasing, comprehensive catalogs and unrelated platform work do not block this bounded release.

**The branded contact websites are live at [twelvespec.com](https://twelvespec.com) and [shop.twelvespec.com](https://shop.twelvespec.com).** www redirects to the primary website. Protected Commerce OS is also on Cloudflare. The private request/quote workflow is deployed in synthetic-only scope; actual customer activation remains gated. See the [December 11 operating receipt](HOSTED_SYNTHETIC_2026-12-11.md) and [current Phase 2 checklist](ORDERING_PHASE2.md). The original deployment approvals have already been applied.

The owner now intends to replace the legacy website. Its restoration is not a launch gate. Preserve existing DNS until the exact deployment/DNS diff is approved, and preserve every email/verification record. Prepare separate Cloudflare production resources; do not relabel or unprotect the development previews. Actual customer names, artwork, supplier costs, credentials, DNS exports and orders stay out of this public repository. Tests use fictitious companies and generated data.

## Historical starting point

- Main `739cd08335d4903d24599e27401c7228caa19a87`; December 4 hosted receipt proves the approved development database, private byte-backed artwork, explicit QC and corrected worker. This is development evidence, not production approval.
- The owner domain is an active full Cloudflare zone. Phase 1 added only the approved shop Worker custom domain. The separately approved phase 2 replaced only the two apex/www web records; all 10 other records, including email, OS and shop DNS, were verified unchanged. The OS hostname still points to Vercel; its replacement belongs in the separate approval diff. Private DNS JSON and BIND exports are retained outside Git.
- Existing memberships, assignments and budgets are reused. The candidate replaces the first-12/default-variant program selection with the approved collection, exact variants and department/category/brand filters. Unbound planned-spend claims are removed; automatic allowances remain outside the bounded pilot.
- The starting `safeLines` implementation dropped store/brand identity. This candidate preserves it, adds scoped parent references and revalidates membership/assignment/window at cart, request, costing, issue and acceptance boundaries.
- Anonymous catalog/image reads now use the existing anonymous website-reader role; the borrowed development-customer identity is removed. Private product visibility covers both staged and published data, and catalog images use private/no-store responses.
- Existing public inquiries already provide bounded validation, spam protection, rate limits, idempotency and the private CRM destination, but live activation is deliberately blocked for preview runtimes. Preserve and exercise those controls.

## Requirements → reuse → candidate verification

| ID | Launch requirement | Reuse / implementation boundary | Required evidence |
| --- | --- | --- | --- |
| L01 | Public shop hostname first | Separate production Cloudflare gateway/runtime plan; existing Next.js shop | Exact allowed hosts/TLS/domain diff; no DNS writes before approval |
| L02 | Main website replacement next | Same approved storefront/contact fallback, reviewed apex/www rollout phase | Separate apex/www approval and rollback; no legacy-restoration prerequisite |
| L03 | Protected OS on Cloudflare | Existing OS and Access/JWT boundary, separate production bindings | OS access denial; explicit removal of only the old OS web record; no Vercel runtime dependency |
| L04 | Honest contact-only fallback | Database-independent public landing with approved contact configuration | No database requirement, no synthetic catalog leakage, transaction controls disabled |
| L05 | Reusable private company slug | Existing stores, brand kits, memberships and assignments | Fictitious companies at configured slugs; no client-specific business logic |
| L06 | Private catalog and media | Existing product/variant identity and private asset registry | Anonymous/nonmember/wrong-store denial across HTML, JSON, images and exports |
| L07 | Useful product selection | Exact assigned sizes/colors/quantities, department/category/brand filters | Mobile/desktop selection and consistent cart snapshots |
| L08 | Direct persistent order request | Existing commerce cart/request and protected Sales/CRM destination | Browser → durable receipt → owner readback; no manual reentry |
| L09 | Preserve store authority | Canonical line identity, membership/product/variant/window checks | Revalidation at submit/quote acceptance; revoked membership and forged scope fail |
| L10 | Repeat-safe requests | Existing transactional idempotency and immutable request lines | Concurrent retry creates one request; altered payload conflicts |
| L11 | Human review first | Existing reviewed quote/acceptance, order, invoice/payment-reference and purchasing preparation | An order request never claims payment, supplier submission or production release |
| L12 | Reviewed assortment only | Existing source staging, product/image publication and source rights | Missing images/options/prices/stock stay in an operator draft/review queue |
| L13 | Commercial pricing | Existing Decimal costs, margin/approval rules and issued snapshots | 40% target, 30% approval floor, quantity/decoration/setup and explicit freight treatment; no wholesale leak |
| L14 | Email preservation | Complete current zone export and protected-record fingerprints | Preserve MX/SPF/DKIM/DMARC/verification/sender routes; disclose absent/unverified records without guessing |
| L15 | Production safety and rollback | Existing auth/RLS/assets, migration history and scoped release gates | Real-data approval, restore evidence, secure credentials, TLS and rollback are explicit before live intake |
| L16 | Reviewable delivery | Focused PR, local/browser tests, screenshots and deployment bundle | Separate implemented, verified, blocked and out-of-scope status; no architecture-only completion |
| L17 | Private buyer onboarding | Existing Better Auth credentials/verification and Stores memberships; [operator procedure](COMPANY_ONBOARDING.md) | Native password sign-in, existing-account protection, one-use/race/revocation denial, restricted service-role test and browser request/readback |

## Sequence

1. Build the production-origin/host configuration and honest contact-only fallback, plus a DNS approval/rollback bundle. No production side effects.
2. Extend the existing store workflow with private slug access, exact selections, cart/request persistence and protected operator readback. Test with fictitious companies.
3. Stage the private customer draft and a small authorized assortment. Keep unverified candidates unpublished. Approval of real data, artwork, supplier rights/costs and seller/contact policies is external evidence.
4. Run affected security, idempotency, integration and browser checks, then the repository's required CI. Record a deployable candidate and concrete approval request. New paid infrastructure, DNS, production exposure, live payment or supplier writes require approval.

Original V1/CMS/CIA requirements remain tracked separately. They must not be silently declared complete or expanded into unrelated first-pilot blockers.

## Visible implementation checklist

- [x] Shared contact-only React landing and compiled database-free Cloudflare Worker with the approved public email.
- [x] Exact origin allowlists, no transaction fallback, protected OS gateway and separate gated commercial runtime target.
- [x] Offline DNS approval generator, private complete JSON/BIND exports and phased rollback plan; no production mutations.
- [x] Reusable private slug, text branding/color/headline, invited-account password sign-in and membership checks.
- [x] Exact color/size/quantity/decoration selections, department/category/brand search and mobile layout.
- [x] Canonical carts, immutable requests, operator Sales readback and issued quote/order store linkage.
- [x] Cross-company denial, private published-image bytes, revocation, exact assignment restrictions, idempotency and authenticated capacity controls.
- [x] Customer membership/budget writes denied; existing configured budget controls cannot be silently downgraded.
- [x] New corporate freight-pass-through pricing preserves the 40% target, blended 30% approval floor, prepaid/credit rules and customer cost redaction.
- [x] Nontechnical OS configuration, approved buyer/product/variant selectors, catalog visibility and revoke controls.
- [x] Private first-customer draft; every unconfirmed product remains an unpublished candidate.
- [ ] Approved real logo/artwork, exact authorized assortment and reviewed decorated selling prices. Current browser collection is synthetic.
- [x] Reusable administrator invitations and buyer password setup implemented and verified with synthetic identities; no outbound email.
- [ ] Production account onboarding activation and approved private company users. Demo identities are not authorized customer accounts.
- [x] Separate approved candidate database, restricted credentials and verified native cold start/persistence with an encrypted synthetic local-recovery drill.
- [ ] Scheduled durable production recovery, customer account recovery and actual data authorization.
- [x] Approved phase-1 contact shop deployed; actual custom-domain HTTPS and original DNS preservation verified.
- [x] Separately approved apex/www cutover and consistent TwelveSpec branding externally verified on both public sites.
- [x] Separate commercial runtime in synthetic scope, exact-host OS Access application and approved OS cutover away from Vercel.
- [ ] Actual customer data/ordering activation after the remaining gates pass.
- [ ] Automatic allowance enforcement/manager automation, live payments and automatic purchasing: outside this first pilot and not activated.

See [deployment boundaries](DEPLOYMENT.md), [exact domain/rollback procedure](DOMAIN_AND_ROLLBACK.md) and the dated verification receipt for current results. Source/test completion does not imply that the new hostnames are deployed or that the complete V1 platform is accepted.

## Prepared P0 recovery work

[Customer account recovery](CUSTOMER_RECOVERY.md) describes the existing-account/operator-assisted flow and its automated coverage. [Backup and recovery](BACKUP_RECOVERY.md) contains the inactive daily/30-day/monthly proposal and its owner activation requirements. [Human fulfillment handoffs](HUMAN_FULFILLMENT.md) separates actual external evidence from the still-simulated payment, purchasing and carrier commands. These additions do not themselves deploy an image, enable a backup service or activate actual customers.
