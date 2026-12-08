# Invitation onboarding verification — December 8, 2026

This candidate is stacked on PR #17 and adds private buyer onboarding to the existing Stores and Better Auth implementation. The live shop remains the separately approved, pinned contact-only Worker. This change does not authorize real customer data or enable invitations in production contact mode.

- Full final automated suite: **428 tests passed across 61 files**. This includes the 12 invitation integration scenarios and all previous supplier metering, pricing, security, migration, recovery, CMS and cross-module tests.
- Restricted service-role test: native user/credential creation, scoped membership, acceptance audit and actual Better Auth password sign-in passed with a non-superuser/non-bypass role and provider-style auth-table RLS. The customer runtime role's attempt to insert an auth verification row was denied.
- Both optimized Next.js applications built successfully, including the new operator and acceptance APIs. The existing legacy filesystem tracing warnings remain; no new deployment dependency was introduced.
- Synthetic Chromium flow passed: Commerce OS invitation form → one-time private link → mobile password setup → native sign-in → private company collection → persisted request → owner Sales readback. Used links return 410; the pending list does not contain the bearer secret. There were zero page errors, no mobile overflow and zero detected WCAG A/AA violations on the invitation form.
- Existing accounts keep their credentials and workspace roles. A second workspace may be joined with a validated native session. Forged/cross-company actors, changed issuer authority, closed stores, expired/replaced/revoked links and invitations predating a subsequent access revocation are rejected.
- Concurrent acceptance creates exactly one account and company membership. Same-origin JSON, strict schemas, actual streamed byte limits and per-operator issuance caps passed. CMS and store configuration reject the reserved `/join` route.

The first browser attempt exposed an exact-label mismatch for the store selector; the selector now has an explicit accessible name. A second attempt waited only five seconds for a cold-compiled acceptance API; the readiness wait now accounts for local compilation. The final browser flow passed after these corrections. No permission-denial assertion was removed.

The full PR browser/container suites run again in GitHub CI; their final status must be checked on the reviewed commit. Local screenshots/receipts are limited to explicitly named synthetic artifacts (`company-invitation-*`). The private link is hidden before operator screenshots. No email was sent, and no native production account, DNS, supplier or payment service was changed by this implementation.

For the operator procedure and remaining activation requirements, see [private company onboarding](COMPANY_ONBOARDING.md). All original launch and financial gates remain in force.
