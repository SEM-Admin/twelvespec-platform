# Commercial candidate verification — December 8, 2026

This is the pre-approval source receipt. The owner subsequently approved phase 1 and the contact shop was deployed successfully. See [the hosted phase-1 receipt](HOSTED_PHASE1_2026-12-08.md) for current deployment status. Other activation requirements below remain in force.

Source branch: `build/corporate-commerce-launch-20261208`, based on main `739cd08335d4903d24599e27401c7228caa19a87`. This receipt covers a bounded issue #16 candidate, not acceptance of the complete V1 platform or authorization to sell through live checkout.

## Implemented and exercised

- A shared React contact landing compiles to a small, database-free Cloudflare Worker. Its exact shop HTTPS origin is allowlisted; transaction/auth/private-product routes are blocked. The owner-approved public enquiry address is `hello@twelvespec.com`.
- The existing stores module supports configurable private slugs, text branding/color/headline, invited-account password access, active eligible membership, operator revocation and department/category/brand filtering. Exact variants, quantities, methods and locations persist in the existing cart/request destination.
- Store/brand identity survives normalization, immutable request lines, quotes, issued revisions and orders. Scoped parent foreign keys reject wrong-store linkage. Membership, campaign window and assignment are rechecked; store-policy operations serialize with acceptance. Customers cannot grant membership or increase their own allowance.
- Anonymous catalog/media readers no longer borrow a development customer. Runtime and CMS-reader RLS enforce private product visibility across staged/published snapshots, variants and referenced derivative bytes. A draft visibility edit cannot publish an older private snapshot. Catalog byte responses are private/no-store.
- Commerce OS provides store configuration, buyer/product/variant selectors, visibility and revoke controls, plus the existing request review/cost/issue/order workflow. The provider-RLS buyer-picker test uses an actual store-administrator membership and denies other workspaces.
- New company cost worksheets pass freight through without markup, retain the target 40% goods/decoration/setup margin and enforce the blended 30% approval floor. Existing unscoped worksheets retain their prior calculation. Prepaid first orders and approved-credit Net 15 remain unchanged. Internal economics are excluded from customer projections.
- Authenticated submission capacity counts actual storefront intake, excluding imported historical rows. Transactional idempotency and scoped locks prevent duplicate requests and serialize the cap.
- Separate commercial gateway, runtime and Docker target require explicit data/release approval, exact origins, isolated production project, restricted TLS database credentials and non-demo workspace. Startup never seeds or migrates production. OS additionally requires signed Access assertions and application password authentication. The default Docker target remains the existing synthetic preview.

## Test evidence

- `npm test`: **414 tests passed across 59 files**, including migration compatibility, recovery, worker scope, price/term controls, private media, private company access, concurrent retries/capacity and provider identity RLS.
- Final edge/runtime/release verification: **11 assertions passed**, covering the approved-host HTTP→HTTPS redirect and restart/credential forwarding after webhook-secret or tenant rotation. The runtime controller test uses a simulated container; actual commercial startup/recovery still requires the production gates. Separate apex/www Worker assets and canonical redirect were also verified locally; neither candidate was deployed.
- `npm run typecheck` and both optimized Next.js application builds passed. Existing legacy dynamic-filesystem tracing warnings remain; contact-only edge delivery does not depend on those readers.
- Compiled contact Worker: desktop 1440×1000 and mobile 390×844 both returned HTTP 200, correct quote email, no forms/scripts, no horizontal overflow, zero page errors and zero detected WCAG A/AA violations. API/private paths and writes were denied.
- A local **production Next.js build** also served the contact landing and health endpoint with a deliberately invalid database URL and empty auth secret; catalog/auth/write/private paths stayed blocked. This proves the fallback has no data/auth-service dependency.
- Actual synthetic company browser flow: password sign-in → Navy/M, quantity 3, embroidery/left chest → persisted request → account reload → owner Sales readback. The request retains its store and exact variant. Mobile department filtering, administrator selectors and zero detected accessibility violations were verified.
- Full browser run exercised 30 scenarios. The existing CMS company-page assertion needed to follow the new collection UI and its cold-login helper needed an explicit auth-readiness wait. The affected CMS/company browser run passed **all 6 scenarios**, including the previously failing private-page scenario and the new company flow. Together with the initial 29 passing scenarios, all 30 have passing evidence. CI also reruns the complete set on the PR head. No permission/content-denial assertion was removed.
- The existing local restore drill also recovered the persistent synthetic database containing private stores, carts, immutable requests and byte-backed media. Complete contents and all foreign keys validated in a fresh database. This is a local synthetic recovery drill; production backup approval remains false.
- Original spec integrity: 85 handoff files intact; all 20 module contracts inventoried (19 active plus Coming Soon). Plan/research/industry/decoration provenance checks pass. These are integrity checks, not proof of live supplier or manufacturing capability.

Only generated/fictitious products, images, identities and transactions were used. Screenshots and JSON receipts are explicit CI artifact entries: `commercial-contact-*`, `company-store-*`, `company-request-*`. Cookies, local environment files, DNS exports, customer drafts and database backups are excluded from the public repository and CI artifact glob.

## Infrastructure observations and integrations

Cloudflare read-only verification found an active full domain zone, current registrar/nameservers, 11 DNS records and no Worker custom domains. Eight non-web records are protected by the private approval plan's fingerprint. Current `os` routing still points to Vercel. The JSON/BIND export, exact record IDs and API change bodies are private artifacts. No DNS, TLS, mail configuration, production deployment or existing infrastructure was changed.

The selected Supabase **development** project reports healthy. Its December 4 persistence/restart receipt remains development evidence. No new remote schema/customer-data changes were made in this work. The new commercial runtime intentionally requires a separate approved production project; no production database connection or production-target cold-start/recovery acceptance is claimed.

Supplier/catalog adapters and purchasing/payment workflows were tested with synthetic/mocked evidence. No newly verified commercial supplier account connection, paid supplier query, live payment, supplier purchase or actual manufacturing output is claimed. Native budget/credit/cache controls and existing activation gates remain in force.

## Remaining activation requirements

| Release | Still required |
| --- | --- |
| Contact-only shop | Explicit approval of the reviewed Worker artifact and new shop custom domain; apply preconditions, activate managed TLS and verify actual external HTTPS |
| Main website replacement | Separate approved apex/www routing phase and canonical-origin artifact |
| Private customer pilot | Approved isolated real-data database/credentials/workspace, secure account provisioning/onboarding, approved logo/artwork, a small exact licensed assortment with durable photographs and reviewed decorated prices |
| Protected OS migration | Separate commercial image/runtime acceptance, new Access app/policy, real-data recovery drill and approved replacement of the existing OS web record |
| Advanced capabilities | Allowance/manager automation, live payment processing, automatic procurement and unimplemented features remain gated/outside this first release |

A private first-customer draft contains 11 unpublished apparel candidates. No unknown SKU, image, availability or price was invented. The draft is not an activated customer store. Keep all original V1 and financial/security/release requirements tracked; unrelated modules do not delay this bounded contact/request pilot.

The environment currently has no external HTTP preview portals. Local browser verification is real, but it does not establish a new user-accessible HTTPS URL. Existing protected hosted development previews were not updated. Do not announce the target production hostnames as working links before the approved deployment and external verification.
