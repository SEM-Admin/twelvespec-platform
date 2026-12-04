# TwelveSpec development previews

Current verification: **December 4, 2026**. The existing Next.js customer storefront and Commerce OS run behind separate protected Cloudflare Workers and one isolated Linux container. Both are connected to the owner's persistent Supabase development project. [The current hosted receipt](HOSTED_VERIFICATION_2026-12-04.md) and [structured evidence](evidence/hosted-preview-2026-12-04.json) identify the exact source, image, migrations, tests and cleanup.

- [Customer Storefront](https://twelvespec-preview-shop.samantha-4ec.workers.dev/)
- [Commerce OS](https://twelvespec-preview-os.samantha-4ec.workers.dev/)
- [Integration Center](https://twelvespec-preview-os.samantha-4ec.workers.dev/supplier)

## Opening the previews

Cloudflare Access first requires the existing authorized owner's email and emailed one-time PIN. The application then uses its separate existing demo credentials: `customer@demo.twelvespec.test` for the customer journey and `owner@demo.twelvespec.test` for administration. Their independently generated preview password is excluded from source and is not embedded in the remote form. This update preserves those credentials.

These are synthetic development environments. The storefront has 40 published synthetic products and 120 original variants. Verification leaves one additional paused test product/variant and clearly labeled synthetic requests, orders, assets and inspections. Provider operations and payment references are simulated. Future modules remain Coming Soon. PSRESTful is prohibited.

## Persistent development state

The approved project is `mtihnarlkprmyahbxlrl`. It is resumed and healthy, with **17 application migrations and 114 business tables in schema app**. In Supabase's Table Editor, choose **app** to see the business tables.

The application connects through the approved Session pooler as the restricted, non-superuser, non-bypass-RLS `ts_app_server` login. Certificate/hostname verification remains enabled. Remote migrations are applied separately from that runtime login. Supabase's security advisor reports no findings.

New Creative originals, safe previews, catalog originals/derivatives and synthetic mockups use the existing private PostgreSQL asset registry. Actual browser uploads, database byte/hash checks and container replacements verify their persistence. Cloudflare may stop the container after thirty minutes of inactivity; the database and these byte-backed files survive its restart. Allow a cold start before retrying.

This does not establish production file readiness. Scanning, retention/deletion, aggregate quotas/capacity, managed backup restoration and inventory/recovery of legacy local files remain open. Large engineering files and manufacturing release are independently gated.

## Deployed source and boundaries

The tested source is `c4f53ce51dadde465127db333a0312530a6056bb`, merged through PR #14 into main at `acc58f083dbe61a79220381a68cdaef5a65db121` with the identical tree. It includes durable private assets, immutable explicit QC and the corrected worker queue discovery.

The final image is pinned to `sha256:6a23de299aeb9ec263ec6433ef7c7b809eb281afd37657bcc1dc7c0704a57981`. Runtime Worker version `54da32e1-4d9c-4424-98f1-0fbb9d69760c` uses it. Both frontend version-preview URLs are disabled; the runtime has no public route. The original namespace, exports, static assets and five stable secret bindings are retained.

The original database/public-sandbox/guarded-account-read flags are restored. Native connections retain independent policy and credential gates. The configured SAGE account remains mock and paused with a USD 0 monthly cap; this verification makes no live supplier reads and adds no supplier receipts. Guest inquiry remains disabled. Existing production applications, DNS, domains, ASI/ESP+ quote routing, supplier orders and real payments are untouched.

## Verification and maintenance

The exact-head GitHub workflows pass 392 backend tests across 52 files, all 29 browser journeys, both builds and the isolated nonroot production-container check. Hosted Chromium verifies customer/operator sign-in, durable artwork and catalog media, saved request/private costing/issued quote, acceptance/mock prepayment, independent artwork gating, failed/pass/reopened QC and blocked shipment. The real worker completes its previously pending mockup and outbox work. Controlled restarts retain sessions, records and exact image hashes.

Temporary one-hour Access test credentials/policy are deleted. Their use now returns HTTP 401; anonymous visits return HTTP 302 to owner Access. Disposable app logins/sessions are disabled; identity rows remain for immutable history and their owner role is removed. Existing demo authentication accounts remain intact.

For future image changes, verify the CI-tested image configuration, then call `POST /containers/image-preparations` with the digest-pinned image and wait for `ready` before activating it. Preserve the existing Durable Object exports/image map/namespace and inherit stable secrets. Keep the frontend asset manifests, `ASSETS` binding and worker-first asset routing if a frontend upload is actually necessary. Read back public/version-preview settings after every upload; leave runtime public/version previews off.

The original `infra/cloudflare/preview-plan.json` records the initial provisioning proposal, not current deployed state. Historical measurements in the [November 18 receipt](supplier-api/HOSTED_VERIFICATION_2026-11-18.md) and earlier dated source documents retain their original scope. Use the current hosted receipt for deployment identity and persistence.

The [implementation checklist](IMPLEMENTATION_CHECKLIST.md), [selling readiness](SELLING_READINESS.md) and original acceptance matrices remain controlling. Working protected previews do not establish full active V1 acceptance or paid production readiness.
