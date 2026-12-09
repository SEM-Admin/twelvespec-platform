# Commercial deployment candidate

This release has two deliberately different activation levels. The existing protected development previews remain synthetic. Production domain and infrastructure changes are prepared, not applied.

## Contact-only site — first deployable release

Run `npm ci`, `npm run build:contact`, then `npm run test:contact`. The output in `.local/commercial-contact/` includes `worker.mjs`, `worker-metadata.json`, `manifest.json`, HTML and CSS. The Worker embeds the small asset set compiled from the same React component used by the Next.js storefront. It needs no database, container, supplier service, email delivery API or payment processor. The approved public contact is `hello@twelvespec.com`.

Review the manifest's Worker SHA-256 and upload exactly that ES module with its metadata through the Cloudflare API. The metadata fixes the application to shop, the exact HTTPS shop origin and contact-only mode. The Worker serves only the landing page, stylesheet, robots and safe health response. Authentication, forms, legacy synthetic images, corporate paths and transaction APIs remain unavailable. No customer submissions are stored or sent by this fallback; customers compose their own email through the quote link.

The second website phase builds the same component separately with `TWELVESPEC_CONTACT_OUTPUT_DIRECTORY=.local/commercial-web TWELVESPEC_CONTACT_CANONICAL_ORIGIN=https://twelvespec.com npm run build:contact`, then uses separate metadata for `APPLICATION=web`, allowed apex/www origins and canonical apex. Keep each reviewed immutable artifact separately. Never overwrite the reviewed shop artifact and then deploy it as if its hash were unchanged.

Use the phased [domain plan](DOMAIN_AND_ROLLBACK.md). It requires approval before any Worker upload, custom domain or production DNS mutation. Normal account usage can apply; the contact-only site adds no container/database service. New paid services or unexpected account requirements require a separate decision.

## Private quote/order-request pilot — gated

Use the existing Next.js applications in a separate Cloudflare container service. Build `docker build --target commercial -f infra/cloudflare/Dockerfile -t <immutable-approved-tag> .`. The default Docker target remains the original synthetic preview runtime; selecting the commercial target is explicit. Production starts `scripts/commercial-runtime.ts`, never the preview seeder. Startup verifies canonical migrations, a restricted database login and the approved workspace; it does not apply schema or seed demo identities.

Prepare the separate `TwelveSpecCommercial` Durable Object/container application and private runtime service using `infra/cloudflare/commercial-runtime.mjs`. Do not reuse the preview namespace, singleton, database, image configuration or credentials. Attach the reviewed image by immutable digest. The production runtime Worker has no workers.dev/version URL or custom-domain route; only service bindings from the production shop/OS gateways can reach it.

Required runtime configuration (values belong in the secret manager, never Git):

- `COMMERCIAL_RUNTIME_APPROVED=true`, `TWELVESPEC_COMMERCIAL_LIVE_APPROVED=1`, `TWELVESPEC_CUSTOMER_DATA_APPROVED=1` only after the corresponding approvals.
- Separate approved Supabase project in `TWELVESPEC_PRODUCTION_DATABASE_PROJECT`, restricted `ts_app_server` `DATABASE_URL`, verified PostgreSQL TLS and current canonical migrations. The selected synthetic development project is intentionally rejected in commercial mode.
- Approved non-demo `TWELVESPEC_PUBLIC_TENANT_ID` and `TWELVESPEC_PUBLIC_WORKSPACE_ID`.
- `SHOP_ORIGIN=https://shop.twelvespec.com`, `OS_ORIGIN=https://os.twelvespec.com`.
- Independent high-entropy `BETTER_AUTH_SECRET`, `ASSET_SIGNING_KEY`, `WEBHOOK_SIGNING_KEY`.
- No `.env` file, `SEED_AUTH`, demo password or preview flags in the commercial image/environment.

Shop gateway: `APPLICATION=shop`, exact allowed shop origin, `TWELVESPEC_STOREFRONT_MODE=quote-pilot`, both approval flags, private `RUNTIME` service binding. Invite-only password authentication and active store membership protect company data. Public signup is disabled even if a seed flag is supplied. Cookies are secure and host-scoped; production auth trusts only the configured HTTPS application origin. Sign-in is rate-limited. No shared company password is published or embedded in the browser.

OS gateway: `APPLICATION=os`, exact allowed OS origin, same quote-pilot release flags and private `RUNTIME`; additionally `REQUIRE_ACCESS=true`, exact `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`. The issuer value must be the complete HTTPS origin, for example `https://your-team.cloudflareaccess.com`; a bare hostname fails signed-token verification. Create and test the new Access application/policy before routing `os`. Signed JWT validation and application operator authentication are both required. Missing Access configuration or missing release/data approval fails closed. Use the existing owner identity only after confirming its account/policy; do not widen it to all company customers.

Prepare the isolated production database and least-privileged role using the canonical migration/privilege process, with owner approval. Retain backup/restore evidence and encryption secrets. Provision approved operator/customer accounts securely and give each buyer only the intended workspace/store memberships. Real company artwork, exact product variants, supplier prices and media rights must be approved before import/publication. Private draft configuration is stored outside Git. Unconfirmed product candidates never become sellable inventory.

The pilot uses existing carts → immutable requests → Sales reviewed costing → issued quote revisions → acceptance/orders. New company worksheets pass freight through at cost, target 40% on goods/decoration/setup, and retain the blended 30% approval floor. The first two settled orders remain prepaid; subsequent Net 15 still requires explicit credit approval. No live payment processor, automatic supplier purchase or production release is enabled by this deployment recipe. Advanced allowance enforcement/manager automation and unavailable manufacturing features remain gated.

## Verify and rollback

Run the required CI, isolated browser suite and compiled contact Worker checks. Before production activation, rehearse the **commercial target** with an isolated approved database and verify cold start/restart, image bytes, scoped requests, backup recovery and operator access through Access. A successful synthetic/default image check is not commercial-target evidence.

After approved routing, verify the actual HTTPS URLs externally, record certificate status, expected mode, public/denied route behavior and unchanged protected DNS fingerprints. For the first private-store release, the safe public rollback is the contact-only gateway. Do not point a commercial database at pre-company-store code that borrowed demo identities or omitted store authority. Keep OS protected/closed while recovering a compatible commercial runtime. A container/version rollback retains the database and canonical schema; use compatible immutable versions. Stop intake before a data recovery operation, restore into an isolated database and verify it before switching credentials. Never reseed or drop a commercial database as rollback.

Current external blockers: production/data/deployment approvals, an isolated approved production database and restricted credentials, secure account onboarding, verified production backup recovery, Access application for OS, a reviewed real assortment/media/artwork and actual post-deploy HTTPS acceptance. The contact-only release avoids those data-dependent services and can be approved separately.
