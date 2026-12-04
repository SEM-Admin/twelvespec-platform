# Worker queue discovery under the restricted database login

On December 4, 2026, the protected development preview accepted a synthetic mockup job, but the job stayed pending. All 69 existing outbox events were also pending. The application used the approved Supabase development project and its non-superuser, non-bypass-RLS `ts_app_server` login.

The old `apps/worker/src/tick.ts` queried business queues directly through the connection pool before establishing tenant/workspace settings. Forced row security correctly hid those rows. Local tests used the database setup identity and directly invoked domain handlers, so they did not establish that the actual worker could discover work under the deployed login.

The correction keeps the existing worker, outbox, render jobs, mock supplier scheduling and domain services. The trusted server reads only existing owner memberships to discover workspaces, choosing one owner per workspace. Queue discovery then uses the canonical `transaction(actor, ...)` function, which validates membership, enters `ts_runtime` and establishes tenant/workspace/user/role settings. Every business queue read and mutation stays behind that boundary. No schema, database permission, RLS bypass, new service or scheduler is added.

Existing event claim/retry/dead-letter behavior remains in place. Render jobs use the existing locked, idempotent renderer. Automatic supplier scheduling still selects only mock connections and excludes disabled connections; this correction enables no authenticated supplier access, paid calls, messages, purchases, payments or production output. Workspaces without an existing owner are not processed. A dedicated background-service identity, scalable workspace dispatch, event-name reconciliation and the complete automation acceptance remain separate work.

| Requirement | Code | Behavioral evidence |
| --- | --- | --- |
| Discover queued work with the real restricted privilege model | `apps/worker/src/tick.ts` owner discovery and scoped queue reads | `tests/integration/worker-scope.test.ts` forks the actual worker with a temporary non-superuser, non-bypass login, runtime-role membership and the same bootstrap membership policy as development |
| Preserve tenant/workspace isolation | Existing kernel transaction and forced RLS | Unscoped reads see zero render jobs; an authenticated scoped transaction sees only its workspace; independent work in two tenants completes |
| Produce useful durable results | Existing workflow and Creative handlers | Each event creates its own workspace task; a saved image layer produces a PostgreSQL-backed synthetic mockup with production readiness blocked |
| Avoid duplicate effects | Existing event claims, command receipts and locked renderer | Duplicate owners and a second worker tick leave exactly one task, one mockup and one mock sync per fixture |
| Preserve integration boundaries | Existing mock-only discovery predicate | Due sandbox and disabled connections remain unprocessed; only the due mock connection produces a `MOCKED` sync receipt and advances its schedule |

The new regression fails against unmodified `main` because the worker discovers zero render jobs, and passes with the correction. Fresh local verification and exact-head CI pass TypeScript and all **392 backend tests across 52 files**; CI also passes both builds, all 29 browser journeys and the network-isolated production-container check. [PR #14](https://github.com/SEM-Admin/twelvespec-platform/pull/14) is merged. The [December 4 hosted receipt](HOSTED_VERIFICATION_2026-12-04.md) independently verifies the actual worker completing the queued mockup/outbox work and persistence through container replacements. The original active V1/CMS and production-release gates remain open.
