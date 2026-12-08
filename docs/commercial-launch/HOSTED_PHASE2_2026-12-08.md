# Branded public websites — December 8, 2026

**Verified working:** [twelvespec.com](https://twelvespec.com) and [shop.twelvespec.com](https://shop.twelvespec.com). [www.twelvespec.com](https://www.twelvespec.com) redirects to the primary website.

The owner approved the primary website cutover with TwelveSpec branding, then separately approved applying that branding to the existing shop Worker. The deployed contact artifacts come from `10826155e062de2c4dc72272f479ecf00a514007`, reviewed in [PR #19](https://github.com/SEM-Admin/twelvespec-platform/pull/19). Both use the approved white/light-gray, charcoal/vermilion palette and existing mark/wordmark; quote links address `hello@twelvespec.com`.

## Verified integrations and deployment

| Check | Actual result |
| --- | --- |
| Apex / shop HTTPS | 200, expected brand, contact address and canonical URL |
| www | 308 to `https://twelvespec.com/`, followed successfully in Chromium |
| HTTP apex / shop | 308 to the corresponding HTTPS origin |
| Independent TLS checks | System-trusted verification succeeded on all three hostnames |
| Desktop / mobile | Actual public pages opened at 1440×1000 and 390×844; no page errors or horizontal overflow |
| Accessibility | Zero detected WCAG A/AA violations in all four viewport/application checks |
| Contact-only boundaries | Health 200, catalog/platform reads 503, writes 405, private company and invitation paths 404 |
| DNS | Only the approved apex A and www CNAME were replaced; all 10 other records remained unchanged |
| Email / OS / shop DNS | Existing email/sender/verification/challenge records, OS route and shop custom-domain record preserved |
| Alternate Worker exposure | Development subdomains and public version previews disabled for both commercial Workers |

Cloudflare injects its existing platform analytics beacon into browser HTML. The application artifact contains no scripts, and its restrictive CSP remains verified; the live harness explicitly checks this platform-injected script separately from application scripts. No zone-wide analytics or email setting was changed. Browser verification pins only the workspace inspection-proxy CA public key, with independent system-trusted HTTPS checks; there is no blanket certificate bypass.

Immutable Worker digests:

- Primary: `345fa4fb13fbb8abfa9522e286a83533d6c0621f476e58a455e50fed11d5467a`.
- Shop: `3fb590221f30f189c574cec8b78cd7cec136cbeda05f8afbf4ebb9d6ee1dae4f`.

The tested code commit passed both GitHub verification jobs, including the complete unit, browser and container suites. Local final onboarding verification passed **428 tests across 61 files**, both optimized builds, the native-auth restricted-role test and the mobile invitation/request/owner-readback flow. [PR #18](https://github.com/SEM-Admin/twelvespec-platform/pull/18) also passed both full verification jobs. Later receipt-only changes are separately identified by Git history.

## Implemented, simulated and gated

The live websites provide email quote enquiries. They do not expose catalogs, accept online orders, create customer accounts, process payments or connect to a business database. The existing Commerce OS route is unchanged and still awaits its separate approved Cloudflare migration.

Private company collections, exact cart/request identity, reviewed Sales quotes and invitation/password onboarding are implemented and tested using synthetic data. Supplier calls, inventory/cost evidence and business transactions remain simulated in those tests. No newly verified paid supplier account, live payment or supplier purchase is claimed. Unconfirmed first-customer products remain unpublished candidates.

Remaining activation requirements are an approved production database/runtime and recovery drill, real-data authorization, the new OS Access application and cutover approval, and a small supplier-authorized assortment with durable photographs, approved artwork and reviewed decorated prices. A separate production-candidate database was subsequently authorized for schema/synthetic testing only; that authorization does not activate customer data or deploy the OS.

## Recovery and evidence

The private hosted receipt retains exact resource/certificate/version IDs, DNS comparisons, four actual browser screenshots and both immutable artifacts. The original phase-1 approval ZIP is unchanged. The new owner-only hosted evidence ZIP is kept outside Git; it contains no credentials, cookies, customer records or database backups.

For a web-routing rollback, detach only the two newly returned apex/www custom-domain IDs and restore their two saved records. Leave email, OS and shop DNS unchanged. For a presentation regression, restore the retained immutable Worker artifact. See [domain and rollback instructions](DOMAIN_AND_ROLLBACK.md); exact IDs and request bodies remain in the private receipt. No database or production data rollback is involved in this static release.
