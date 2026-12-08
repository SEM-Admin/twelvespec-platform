# Approved contact storefront — December 8, 2026

**Live:** https://shop.twelvespec.com

The owner explicitly approved phase 1 after reviewing PR #17 and the private deployment/DNS package. The deployed source is `901664a1798a1974d83f8f0d4822c67cbb4abec9`; this is a database-free contact site, with quote enquiries addressed to `hello@twelvespec.com`. It does not accept online orders, create customer accounts, publish company catalogs or process payments.

| Verification | Observed result |
| --- | --- |
| Actual public HTTPS homepage | 200; expected TwelveSpec content and approved contact address |
| HTTP routing | 308 to the same approved HTTPS hostname |
| Desktop / mobile Chromium | 1440×1000 and 390×844; correct quote links, no page errors or horizontal overflow |
| Accessibility scan | Zero detected WCAG A/AA violations at both viewports |
| Health | 200, `contact-only` |
| Catalog / platform API | 503; transactional intake remains disabled |
| Private company path | 404; no customer collection activated |
| Platform write | 405 |
| DNS preservation | All 11 original records unchanged; one new proxied shop record only |
| Email | Existing MX, sender, SPF, verification and challenge records unchanged |
| Alternate exposure | Worker development subdomain and version previews disabled |
| Source CI | Both `verify` and `verify-container` succeeded on PR #17 |

The browser runner pins the workspace inspection proxy's CA public key; it does not disable certificate verification globally. A separate HTTPS request verified the system-trusted certificate chain successfully. The private deployment receipt contains screenshots, exact Cloudflare resource/version IDs, DNS comparisons and the external checks at 18:33 UTC. Neither session secrets nor DNS exports belong in this public repository.

Cloudflare service: `twelvespec-commercial-shop`. Reviewed Worker SHA-256: `8f06bfd1044a9e3e2c63c49363554a38fe068baa70aab9ca7ed53a350050b6ab`.

The original approval ZIP is retained unchanged. No apex/www cutover, Commerce OS migration, production database activation, real customer data, supplier purchase or payment processing was included in this approval. Those phases still require their documented acceptance and separate approval. The older [candidate receipt](VERIFICATION_2026-12-08.md) records the state before this approval; this hosted receipt supersedes its phase-1 deployment status only.

Rollback is limited to this new shop custom domain and Worker version. Prefer restoring the pinned contact artifact for a content regression. If the hostname must be withdrawn, detach only its returned custom-domain ID and remove only the record created for this phase. Recompare the original DNS snapshot; never replace the zone or alter unrelated records. Full owner-only IDs and API bodies are in the private deployment receipt and [domain procedure](DOMAIN_AND_ROLLBACK.md).
