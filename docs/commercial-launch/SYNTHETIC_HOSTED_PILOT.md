# Hosted synthetic ordering pilot

The owner has approved validating the commercial system on the existing Free candidate database before buying production reliability services. This is a separate operating scope from real customer activation. Development, the candidate project and legacy systems retain their existing identities; no Supabase subscription or transfer is included.

The native applications and Cloudflare gateways share one approval decision. Hosted synthetic mode requires all of:

```text
TWELVESPEC_STOREFRONT_MODE=synthetic-pilot
TWELVESPEC_SYNTHETIC_PILOT_APPROVED=1
TWELVESPEC_COMMERCIAL_LIVE_APPROVED=0
TWELVESPEC_CUSTOMER_DATA_APPROVED=0
```

Conflicting or incomplete approval flags fail closed. Production authentication, verified PostgreSQL TLS, restricted service roles, isolated project/workspace validation, no automatic seeding, private assets and Access protection remain required.

Synthetic customer access accepts reserved `.test` identities only. The invitation service refuses new non-test recipients and blocks redeeming pre-existing non-test invitations. Authenticated storefront access also rejects non-test customer identities; the separately approved operator identity is allowed only through Commerce OS. Anonymous project-inquiry submissions are closed in this scope. Public password signup stays disabled.

The public shop homepage, stylesheet and robots continue to use the approved branded contact assets and `hello@twelvespec.com` email quote link. These static paths do not start the container. Private company paths, invitation redemption, carts, accounts and native health checks use the gated applications. This preserves real business enquiries while customer ordering remains restricted to synthetic verification.

Reviewed catalog publication remains a separate operator approval. In hosted synthetic mode it permits only clearly `SYNTHETIC`-labeled, `STORE_ONLY` products. Actual merchandise and public sellable inventory remain outside this pilot. Customer order requests, quotes and acceptance may be exercised with those private synthetic fixtures; no payment, supplier purchase or automatic customer communication is activated.

The runtime controller forwards the same scope into both native applications and restarts on approval/scope changes. Switching to an actual customer release still requires the existing `quote-pilot` approvals and the owner's separate activation decision after backup, recovery, security, product/media rights and commercial readiness gates pass. Changing a flag is not evidence that those gates passed.

Free-plan monitoring and encrypted synthetic checkpoints are useful for validation. They do not establish managed production backup/recovery or continuous availability. Pro, extra projects, larger instances, extra replicas and paid integrations require a later owner decision.
