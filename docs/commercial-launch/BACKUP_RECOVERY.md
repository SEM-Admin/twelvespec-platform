# Low-cost pilot backup and recovery proposal

Prepared December 11, 2026. **Not activated.** Both new Supabase projects remain Free. No R2 subscription/bucket, database backup login, SMTP credential, scheduled workflow or paid recovery target is created by this change. Legacy resources are excluded.

## Recommended service and schedule

Use the existing public GitHub repository's standard Ubuntu runner to export each new database with PostgreSQL 17 `pg_dump`, stream it directly into **Restic**, and store only authenticated, client-encrypted archives in one new private **Cloudflare R2 Standard** bucket. Use separate encrypted repositories, credentials and passphrases for candidate/development. This does not wake the commercial container or add a Worker, replica or application dependency.

| Requirement | Prepared behavior |
| --- | --- |
| Daily | 09:17 UTC, or 03:17 CST / 04:17 CDT; two independent project jobs |
| Retention | Restic keeps the rolling 30-day window; expired unreferenced encrypted chunks are pruned after a successful backup/check |
| Verification | Daily authenticated-data sample; first day of every month a full repository check and fresh PostgreSQL 17 restore |
| Failure | Sanitized owner-only alert through an existing Google Workspace mailbox; GitHub run failure remains visible if SMTP fails |
| Missed runs | Extend the existing independent infrastructure monitor to flag no successful daily job in 30 hours or no monthly restore in 35 days; monitor remains best effort |
| Isolation | Read-only source logins; no application process during restore; no restore over a hosted source |

`infra/backup/pilot-backup.workflow.yml` is an **inactive template outside `.github/workflows`**. Activation requires a reviewed move to that directory, approved main-only protected environments/secrets and `TWELVESPEC_BACKUP_APPROVED=1`. It is never a PR-triggered secret-bearing job. The normal CI backup job uses disposable synthetic local databases and a filesystem repository only.

GitHub schedules can be delayed/dropped, and public-repository schedules stop after 60 days without repository activity. Do not treat a cron entry or a job that never ran as successful protection. The independent monitor must check the actual last successful run, not only whether the workflow file exists. Record first-alert receipt and a missed-run simulation before declaring automation operational. Native GitHub schedule email alone is insufficient: it goes to the actor who last changed the cron syntax.

## Cost estimate and capacity

- Standard GitHub-hosted runners are currently free for this **public** repository; no Actions artifacts/caches containing backup data are published. Do not select larger/paid runners. Repo visibility/runner billing must be rechecked if that changes.
- R2 Standard currently includes 10 GB-month storage, one million Class A operations and ten million Class B operations across the account. R2 egress is free. Current storage rate for a subscription begun before January 1, 2027 is $0.015/GB-month until March 15, 2027; the announced rate is then $0.0185/GB-month. New subscriptions from January 1 use the new rate immediately. Operations retain published rates ($4.50/million A, $0.36/million B); billing units round up.
- Expected incremental pilot expense: **$0–$1/month**, conditional on shared account allowances and measured usage. A conservative, non-deduplicated 30 GB-month example costs about $0.30 currently / $0.37 at the new storage rate after the 10 GB allowance; even without that allowance its storage is about $0.45 / $0.56. Actual archive size/operations must be measured after the first approved upload. These are estimates, not a hard provider cap.
- Recommended initial owner-approved review budget: **$2/month incremental backup expense**. Do not activate R2 billing or accept a different quote without approval. Alert at projected $1 and review before $2; the existing $65 Cloudflare alert/$100 overall review threshold are preserved, not purchasing authority.
- Daily full exports consume Supabase egress even though Restic deduplicates destination storage. Check the existing Free organization egress/DB quota against measured dump sizes and other traffic. At the 500 MB database ceiling, 30 full exports can materially exceed Free egress allowances. Forecast review is required before that point; never silently upgrade the organization or treat the maximum-size example as guaranteed Free operation.
- No new email subscription is proposed. Workspace SMTP must already be permitted for the chosen mailbox. If it is unavailable, pause alert activation and select an existing approved channel; do not create a mail service or DNS record.

Sources checked December 11: [Supabase backup guidance](https://supabase.com/docs/guides/platform/backups), [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [R2 pricing announcement](https://developers.cloudflare.com/changelog/post/2026-12-08-r2-pricing-update/), [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [GitHub schedule limitations](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule), [Restic](https://restic.readthedocs.io/).

## Credentials and encryption keys

1. After approval, provision `ts_backup_reader` separately in only the two new projects. The prepared SQL gives SELECT and explicit SELECT-only RLS policies; FORCE RLS remains on. No superuser, BYPASSRLS, create-role/database, DML, application-role inheritance or public Data API grant. Login/password creation is separate and never committed. Test denied writes plus complete cross-tenant reads. The source preflight also rejects missing SELECT grants, missing SELECT-only backup policies, unexpected role memberships and restrictive policies, so enabled RLS cannot silently turn a table backup into zero rows. Re-run coverage checks after schema changes.
2. Use the session pooler or direct approved project host with certificate/hostname verification (`sslmode=verify-full`, system CA roots). Backup code validates project allowlist, login, TLS and bucket/repository; a failed export cannot count as a completed archive.
3. Use bucket-only R2 Object Read & Write credentials for daily backup/pruning and separately scoped read-only credentials for recovery. No public URL, custom domain, `r2.dev`, CORS or app asset binding. An R2 token must not have account/DNS/Worker administration permissions.
4. Generate separate long random Restic passphrases. Keep them in protected main-only GitHub environment secrets and an owner-controlled password manager/recovery kit outside GitHub/R2. Never send them in chat, logs, repository files, workflow artifacts or alongside a downloaded backup. Restic encrypts contents and filenames before upload; the bucket's server-side encryption is additional protection.
5. Restrict who can edit main/workflows and protected environments. The daily job can read a full source dump and therefore is a privileged backup principal; authenticated encryption does not make leaked runner credentials harmless. Rotate/revoke when access changes; test a replacement recovery key before removing an old one. Keep infrastructure/auth/signing secrets separately in the recovery kit.
6. Configure one approved owner alert recipient and one existing Workspace SMTP sender. Use a dedicated app credential in the notification environment, separate from DB/archive credentials. Alerts contain only a run link and generic failure status, never raw database diagnostics or customer data. Tests mock SMTP; no email has been sent by this change.

Do **not** configure a 30-day R2 object-expiration rule over a Restic repository: an old chunk can still be referenced by a newer retained snapshot. Restic, not an object-age rule, performs retention. The proposed repository is not immutable/WORM storage or an account-compromise recovery guarantee.

## Coverage and recovery procedure

The native application stores approved original/derivative artwork and catalog images in PostgreSQL `bytea`; the dump includes those bytes, public native identity/account/membership data, application rows, migration history, schema, functions, policies and constraints. It excludes Supabase internal Auth/Storage services and external object bytes. Audit confirms these are not the application's active identity/asset storage. Any future external asset storage needs explicit backup coverage before activation. Cloudflare configuration, runtime image, signing/auth secrets and supplier credentials require the separately secured deployment/recovery kit; a DB dump is not a complete cloud-account backup.

Monthly procedure (`verify-restore.sh`): full authenticated Restic check → newest completed snapshot no older than 30 hours → decrypt as a stream into a disposable network-disabled PostgreSQL 17 container backed by temporary memory → strict `pg_restore` → verify canonical migrations, table coverage, forced RLS, validated foreign keys and exact stored-media SHA-256/length → destroy the recovery container. It never connects a test clone to app workers, suppliers, payments or mail, and never overwrites either hosted project. Failure triggers the same owner alert. No plaintext dump is written to disk.

Local drill (`scripts/test-backup.ts`): exact hashes of every public/app table before/after restore, byte assets, rejected source writes, rejected failed export, wrong key, tampered archive and 30-day pruning. The local drill and ordinary CI are synthetic-only; remote R2 upload/download, actual SMTP delivery, monthly scheduling and a hosted disaster cutover remain unverified until separately activated/tested.

Actual incident procedure:

1. Hold new commitments and real activation; retain branded contact pages and preserve the source and last good archives. Do not run setup/seed or reset balances.
2. Select an archive before the incident. Record source project, capture time, data-loss interval and image/migration revision; retain original encrypted bytes.
3. Perform the isolated restore above. Compare customer requests/quote/order history, per-tenant counts, asset bytes, cost/usage ledgers and foreign keys. Identify orders occurring since the checkpoint from the independently retained business records before replaying anything.
4. Prepare an owner-approved hosted recovery target/cutover. Reapply the reviewed restricted runtime role, private public-table policies/grants, tenant isolation and TLS; `--no-owner/--no-privileges` deliberately does not restore login passwords or infrastructure grants. Rebind the retained signing/auth secrets; revoke recovered stale sessions and unused invitation/recovery links. Do not create paid targets, overwrite live data or transfer projects without approval.
5. Re-run native startup, authentication, cross-company denial, media access and synthetic request-to-operator acceptance before reopening. Keep payments/purchasing/customer communications off. An authorized operator reconciles any manual business activity during the incident and authorizes resumption.

Proposed pilot objectives: daily checkpoints imply **up to 24 hours of data loss when jobs run successfully**, and a **one-business-day recovery target**, subject to owner acceptance and Free-plan availability. Delayed/missed jobs widen that interval. Free Supabase has no production SLA; these objectives are not guarantees or managed PITR. A real incident cutover is an owner decision.
