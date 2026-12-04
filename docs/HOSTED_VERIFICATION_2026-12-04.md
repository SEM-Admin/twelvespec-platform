# Protected development preview verification — December 4, 2026

The owner authorized resuming the isolated Supabase development project and updating both existing protected previews. Migrations 016–017, durable private files and explicit immutable quality inspections are deployed. A hosted background-worker defect was reproduced, corrected in [PR #14](https://github.com/SEM-Admin/twelvespec-platform/pull/14), merged and verified on the same previews. Production applications, databases, DNS, domains, the ASI/ESP+ site and its quote routing remain unchanged.

- [Customer Storefront](https://twelvespec-preview-shop.samantha-4ec.workers.dev/)
- [Commerce OS](https://twelvespec-preview-os.samantha-4ec.workers.dev/)
- [Machine-readable evidence](evidence/hosted-preview-2026-12-04.json)

## Source and deployment identity

The final image contains source `c4f53ce51dadde465127db333a0312530a6056bb`, merged to main as `acc58f083dbe61a79220381a68cdaef5a65db121`. Both have the identical Git tree `ba6f8986be3cb62fc6d0c7cf93cc87a7db44768e`. [PR CI](https://github.com/SEM-Admin/twelvespec-platform/actions/runs/47413698074) and the [approved-image workflow](https://github.com/SEM-Admin/twelvespec-platform/actions/runs/47413704885) pass **392 backend tests across 52 files, all 29 browser journeys, TypeScript, both optimized Next.js builds, integrity checks and the isolated production-container check**. These test counts do not close the original 95 acceptance scenarios or 80 CMS cases.

The exact CI-tested image was transferred and its artifact SHA-256 verified. Its configuration digest matches the CI image receipt and the published registry manifest. It runs as `node`; the isolated CI container has external networking disabled. Cloudflare image preparation reached `ready` before activation.

- Registry image: `twelvespec-preview-runtime@sha256:6a23de299aeb9ec263ec6433ef7c7b809eb281afd37657bcc1dc7c0704a57981`.
- Image configuration: `sha256:22bbef13947ff0aea532b7555f783009377bf4db6e72c21fe97052818458b526`.
- Final runtime Worker version: `54da32e1-4d9c-4424-98f1-0fbb9d69760c`.
- Final deployment: `9863da04-0971-405d-b200-59be8f04f0ff`.

The original Durable Object export, namespace, singleton and all five stable secret bindings were retained. Database, public-sandbox and guarded account-read flags are restored to their original `true` values. Actual accounts retain their independent credential, entitlement, pause and spending gates. Frontend Workers/static-asset manifests were not replaced. Both frontend version-preview URLs remain disabled; the runtime has no public workers.dev or version-preview URL.

## Database and files

Project `mtihnarlkprmyahbxlrl` was paused. Resuming it restored the existing data; no database rebuild or replacement occurred. Before migration it contained 15 application migrations, 114 application tables, 40 products, 120 variants, one request and one quote. The two forward migrations add no tables and drop no business records. The application still uses the restricted `ts_app_server` identity with verified TLS through the approved Session pooler. Supabase's security advisor reports no findings.

After verification there are **17 application migrations, 114 tables in schema `app`, 40 published synthetic products, one paused synthetic test product, 121 variants, two requests, two quotes, two synthetic orders, five byte-backed assets and two explicit QC receipts**. Select schema **app** in Supabase's Table Editor to inspect business tables; the default public-schema view is not the business inventory.

Uploaded Creative and catalog originals, stripped previews/derivatives and the generated mockup are stored privately in the existing PostgreSQL asset registry. All five stored byte hashes and lengths match their metadata. Original/preview binding and customer projections are verified. No public object bucket or new storage service was created.

## Actual hosted workflows

| Workflow | Observed evidence |
| --- | --- |
| Protected browser access | Actual Chromium sign-in for a disposable customer and owner through the two HTTPS origins; anonymous visitors redirect to the existing owner Access login |
| Private artwork | Upload a real generated PNG, save the exact design/proof, reload it and render its stripped private preview; original bytes retained exactly in PostgreSQL |
| File isolation | Customer metadata omits private byte/storage fields; guessed internal derivative returns 404; no app session returns 401; another workspace returns 403 |
| Original-download boundary | The HTTP asset route is preview-only. Adding an `original` query parameter still returns the identical stripped preview, never the original. The original-read domain denial is covered separately in CI |
| Curated photo | Draft derivative returns 404; reviewed publication serves the exact WebP derivative; catalog original returns 404; pausing the test product revokes its public image and restores the original 40-product storefront |
| One quote workflow | Saved cart → customer request → private operator worksheet → reviewed USD 200 quote. Draft prices stay hidden and customer responses exclude internal costs/evidence |
| Order/payment/artwork gates | Customer accepts issued terms and gets an order. Unreconciled prepayment blocks production. A clearly labeled mock payment reconciles, while the independent missing-artwork gate still blocks production |
| Explicit quality workflow | No pass defaults; failed damage/overall checks → rework → explicit new pass → completion → reasoned reinspection of unshipped work. Both operator receipts remain readable; UPDATE and DELETE are rejected by the database |
| Shipment boundary | Reopening clears the active pass; shipment returns `QC_COMPLETE_REQUIRED`. The QC fixture is a separate synthetic blank invoice-order fixture, not evidence that decorated goods or real financial terms were approved |
| Background work | After PR #14, the previously pending saved-image render produces a durable synthetic PNG. All 71 final outbox events are complete; no pending/retry work remains in this fixture set |

The initial privacy harness incorrectly expected HTTP 403 for an unsupported original-download query parameter. It was corrected to assert the route's actual contract: byte-for-byte safe-preview equality, inequality to the original, and independent 404/401 checks. The corrected check passes. This was a test-harness assumption, not an original-file exposure.

## Worker correction and real restart evidence

The deployed restricted login correctly saw no business rows before RLS scope was established. The old worker used unscoped pool reads to discover queues, leaving its render and 69 outbox events pending. [The correction and traceability](WORKER_DATABASE_SCOPE.md) reuse the existing membership, transaction, queue and domain services. No permission broadening, RLS bypass, new queue or schema was introduced. Its regression forks the actual worker under the restricted privilege model in two isolated tenants and verifies work, isolation, duplicate owners, replay and mock-only scheduling. Unmodified main fails that regression; the corrected code passes.

Cloudflare reports actual container placements starting at 19:39:48Z, 20:05:52Z, 20:08:24Z and 20:09:23Z. The latter two were controlled configuration-triggered restarts with account reads temporarily off, then restored. Browser sessions, the saved design, request/order, QC history, published catalog derivative and private original/preview/mockup hashes survive. PostgreSQL originals match their upload hashes after replacement. This establishes recovery for these new byte-backed files; it does not establish recovery of untracked historical local files or a managed backup restore.

## Supplier and credential boundaries

No live supplier read was made during this verification. The native SAGE account is still explicitly mock and paused, with its USD 0 monthly ceiling and unconfirmed entitlement/profile unchanged. Its ledger remains **47 receipts: four successful simulated reservations, 41 cache hits and two blocked receipts; reserved cost USD 0**. Browsing, artwork, quoting, QC and restart testing add no supplier receipt or spending.

A new one-hour Access service token/reusable policy was attached only to the two preview applications. It and its policy are now deleted. Readback shows only the original owner policy on both apps. Both origins reject the revoked credential with HTTP 401 and redirect anonymous visitors to owner Access with HTTP 302.

The two disposable app identities have no authentication accounts or sessions, and their old sessions/passwords are rejected. Their identity/membership rows remain for immutable business-history foreign keys; the temporary owner membership was demoted to staff so the worker continues using an existing owner. The four existing demo authentication accounts and all stable deployment secrets were preserved. Temporary local credential material is removed after verification. No secret, password, session or private supplier data is included in this public receipt.

## Remaining activation requirements

**Paid production orders remain NO-GO.** Full active V1/CMS/CIA acceptance is open. This rollout establishes bounded development behavior, not complete manufacturing, independent quality verification or real selling capability.

- Configure current supplier credentials securely, confirm SAGE entitlement/query weights/credits/fees/provider paid-query stopping behavior, and verify narrow licensed catalog reads before publishing real curated products. Supplier media/templates, precise commercial options, net cost, availability and delivery need their own evidence.
- Complete independent file scanning, retention/deletion and aggregate capacity/quotas; inventory legacy files and perform a managed restore drill. Large engineering files and production file release remain gated.
- Establish production identity/recovery, real seller/privacy/cancellation policies, spam protection and staffed notification/review operations. Hosted guest inquiry remains disabled.
- Validate real payment/tax, producer-specific prepress, purchasing, delivery, returns/remakes and the remaining operational/CIA requirements. Operator-recorded QC and synthetic 2D mockups do not prove physical quality or usable manufacturing output.
- Complete remaining original acceptance work and obtain production/DNS authorization. Existing ASI/ESP+ quote routing stays unchanged until a separately authorized cutover.

Rollback must retain migrations 016–017, stored bytes and immutable inspection history, and use a tested storage/QC-aware image. The same tested image with account reads off is retained in version `734a72e1-5c42-4fb6-8bd6-110915a62c49`. Do not drop/reseed the database, rotate stable secrets, remove guards or restore a legacy filesystem-only binary to bypass a release failure.
