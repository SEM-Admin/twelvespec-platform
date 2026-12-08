# Domain changes awaiting approval

December 8, 2026 observation: Cloudflare is authoritative for the owner domain (active full zone); registrar is Porkbun. Cloudflare nameservers are already assigned. No nameserver migration is needed. No Worker custom domain is attached. The current OS web record points to Vercel and responds with its login redirect.

Full JSON and BIND exports, record IDs, protected-record fingerprints and exact API payloads are private release artifacts, excluded from Git. Generate a fresh plan using `node --import tsx scripts/prepare-commercial-domain-plan.ts <snapshot.json>`. This command only writes a plan. It cannot change DNS.

| Phase | Hostname | Current web route | Proposed destination | Readiness / approval |
| --- | --- | --- | --- | --- |
| 1 | `shop.twelvespec.com` | No record | New `twelvespec-commercial-shop` Worker Custom Domain | Contact-only compiled Worker; owner deployment/DNS approval required |
| 2 | `twelvespec.com` | A `209.46.30.10` | New `twelvespec-commercial-web` Worker Custom Domain | Separate approval to replace current primary site |
| 2 | `www.twelvespec.com` | CNAME `custom.espwebsites.com` | Same web Worker; canonical redirect to apex | Same phase 2 approval |
| 3 | `os.twelvespec.com` | CNAME `0863ed949f93fd3f.vercel-dns-017.com` | New `twelvespec-commercial-os` Worker Custom Domain, Access and separate runtime | Runtime/data gates and protected acceptance must pass before cutover |

Workers Custom Domains create the managed DNS routing and HTTPS certificate. Do not add a conventional CNAME pointing at a workers.dev preview. Each new Worker disables workers.dev and version-preview URLs. Origin allowlists are exact; there is no wildcard company-domain exposure. Development Workers and their owner-only Access policy remain untouched.

## Email preservation

The snapshot contains 11 records. Only the exact A/CNAME web records above may change in their approved phases. Preserve every MX and TXT record, Google verification, all mail authentication records and both `send`/`rsend` sender CNAMEs. Keep their content, priority, TTL and proxy state byte-for-byte. This includes certificate-verification TXT records; do not delete them as cleanup during cutover.

The Google MX is present. Public checks did not find a DMARC record or a Google DKIM record at the default selector. An unknown/custom DKIM selector cannot be inferred. Confirm Google Admin's actual DKIM selector and mail policy separately; do not fabricate keys or modify email DNS in this release. No email has been sent or email configuration changed.

## Apply only after approval

1. Re-export DNS and Worker custom domains immediately before execution. Compare the complete protected-record fingerprint and each web-record precondition with the approved artifact. Stop on drift; do not overwrite another administrator's changes.
2. Record the approved commit, compiled Worker SHA-256, metadata, gate evidence, prior Worker version/image, DNS snapshot and owner approval. Upload the separate production Worker; disable public workers.dev/version URLs.
3. For an occupied hostname, remove only its approved web A/AAAA/CNAME record, then attach the Worker Custom Domain. Cloudflare controls the new managed record and TLS. Do not modify TXT/MX or zone nameservers. Do not change zone-wide TLS settings as a side effect.
4. Wait for active HTTPS, test the exact hostname from outside the workspace, then verify public/denied routes and the unchanged mail-record fingerprint. Phase 1 must return `contact-only` and disable transactional APIs. Phase 3 must deny unsigned Access assertions and require a real operator password session.
5. Record the resulting custom-domain IDs/certificate state and deploy receipt. Do not announce working browser links until external verification succeeds. Do not remove Vercel resources until protected OS cutover is verified and retirement is separately approved.

## Rollback

Detach only the custom-domain IDs created by the affected phase. Restore the saved prior web record body (name/type/content/TTL/proxy state); leave a newly introduced shop hostname without a record if reverting its first activation. Compare the protected DNS fingerprint, verify existing mail routing records and confirm web responses. Managed certificate caches and prior 600-second TTLs may delay visible routing changes. Leave data unchanged during a routing rollback. An application rollback uses the prior immutable Worker/container version and a backward-compatible schema; never erase requests, downgrade schema blindly or reseed production.

The primary website replacement no longer depends on restoring ASI. Keeping a prior DNS snapshot is a rollback control, not a requirement to retain the legacy site permanently.
