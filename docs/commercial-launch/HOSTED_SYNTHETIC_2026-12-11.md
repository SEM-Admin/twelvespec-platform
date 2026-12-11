# Commercial P0 operating position — December 11, 2026

This receipt updates the deployment status under [issue #16](https://github.com/SEM-Admin/twelvespec-platform/issues/16). It does not close actual customer, financial or full-V1 release gates. Company configuration, screenshots, complete DNS exports, credentials and encrypted snapshots remain in the private launch package.

## Source and deployed scope

PRs #17–#22 are merged. Application main at verification is `d337beb323adc3d25bf0e90fb25ade99ebf0c958`. The native image contains `e0c6c0e43f7a891c7dadaab4e680cb28b50679bc`; comparison of apps, shared packages, scripts, migrations and Dockerfile confirms those native sources are unchanged by the subsequent gateway-only fix.

- Immutable native image manifest: `sha256:e6d00baf6a3f1310b1eca48894708f836ad90d8ac7dd57ac08845fd1d3cfba61`.
- Shop gateway source: `1ca47b016d91c65625ca3f16c997b2922f422c4b`; deployed module SHA-256 `7296212ff3170aee67f6e747e3bc6c6364a5fd4570c3254372176a75b13ffb04`.
- [Reviewed CI](https://github.com/SEM-Admin/twelvespec-platform/actions/runs/48433304645) passed both verification jobs, both optimized Next.js builds, browser acceptance and the container/gate checks. A fresh December 10 backend run passed 451 tests across 67 files.

The public website and shop homepage retain the approved branded email enquiry page. Private company paths use the native Next.js storefront; OS uses its separate protected Cloudflare gateway. Public Worker/version-preview routes are disabled. There is no active Vercel dependency. The runtime remains the approved standard-1 singleton with 30-minute idle shutdown.

The shared operating scope is `synthetic-pilot`, with synthetic approval `1` and both actual commercial/customer-data approval flags `0`. Only reserved `.test` buyers and clearly synthetic store-only publications are permitted. Public signup and anonymous project intake are closed. Payments, actual supplier purchases and automatic customer communications remain disabled.

## Verified behavior

December 10 actual hosted acceptance passed 21 checks: native owner authentication, source-file/product/variant/photo loading, private company logo/artwork, reviewed store-only publication, exact assortment, expiring one-use invitations, buyer password setup, cart/request persistence, duplicate prevention, operator readback, complete reviewed costing, quote issuance/acceptance, prepaid order persistence, repeat-order cart with required repricing, mobile layout and customer/cross-store/workspace denial. Issued quotes and accepted orders excluded wholesale/cost/margin fields. Eleven additional hosted security checks passed. These are synthetic workflow results, not fulfillment or supplier commitments.

December 11 rechecks verified HTTPS contact homepages and email quote links, native cold start/health, OS anonymous Access redirect, private-store denial and closed anonymous real intake. The native commercial bootstrap requires the restricted PostgreSQL TLS connection, all 19 canonical migrations and the approved workspace before starting either application. Candidate persistence and 114 forced-RLS application tables remain verified. All 12 DNS records match the post-cutover baseline; email was preserved.

The approved initial owner already exists. Its credential is held privately; public registration stays disabled and initial provisioning refuses existing identities. The interrupted synthetic audit credential/invitation cleanup was completed and verified on December 11, preserving the approved owner and its sessions. Temporary Access test policies/tokens were revoked.

## Recovery and remaining gates

The new synthetic checkpoint captured December 11 at 20:01 UTC was encrypted with a separately held key and restored into a disposable local database. All 122 application/identity tables, 356 records, exact binary assets and contents matched, and 404 foreign keys validated. Neither hosted database was restored over or reseeded. This is a manual synthetic checkpoint/local drill; scheduled durable off-site backup, provider-managed production recovery and production availability are **not verified**.

Both new Supabase projects remain Free. No Pro purchase, transfer, paid recovery target, legacy modification or new infrastructure service was performed. The existing approved Cloudflare runtime remains usage-based; no exact invoice or guaranteed future cost is asserted.

Actual customer activation still requires:

1. An approved durable backup destination, schedule, retention and recovery procedure, tested before storing actual customer data.
2. A verified customer account-recovery/support path.
3. Approved legal seller, commercial/tax/privacy terms and a small actual assortment with authorized media, exact options, current costs/availability and decoration requirements.
4. Explicit owner approval for the actual private customer pilot.

Manual reviewed requests/quotes are the bounded first-pilot scope. Actual invoice/payment reconciliation, supplier ordering, carrier operations and production-artwork release are not established by the current mock/reference workflows. Automated allowances, comprehensive catalogs, CAD/manufacturing automation and full payment/accounting integrations remain separate work; do not imply they are commercially operational or expand them into this request-pilot release.
