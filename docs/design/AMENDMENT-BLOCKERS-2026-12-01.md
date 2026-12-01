# Amendment blockers and external verification status — 1 December 2026

This record distinguishes implemented frontend/domain work from external services that
could not be exercised in this environment. No simulated operation is presented as verified
external integration.

## Cloudflare Workers AI

**Status:** blocked for live inference; deterministic tests available.

- `wrangler.jsonc` defines the `AI` binding and `AI_BUDGET` Durable Object.
- `src/edge-assistant.mjs` implements consent, daily budget/reservation, typed response
  validation, canonical backend calls and provider-failure handling. Tests exercise these
  paths with deterministic adapters.
- This environment has no authenticated Cloudflare account/session or approved deployment
  authorization for the Worker, and no verified free-allocation AI invocation is available
  here. Deploying or changing production is separately prohibited.
- No paid fallback, model change, credential acquisition or consumption charge was made.
- Resume condition: authorized development credentials and an approved test Worker/model
  are available. Then run the representative onboarding, import, accounting, inventory,
  payroll, integration, permission, ambiguity, invalid-argument and provider-failure cases;
  measure correctness, tool-call reliability, latency, cost and recovery.

## Cloudflare R2 object storage

**Status:** blocked for live external verification; local storage adapter and provider
contract available.

- The repository uses a provider-neutral object store; the active local adapter is
  `LocalBucket`. No R2 bucket binding, bucket name, account ID, API token or authorized
  development bucket is present in this environment.
- No R2 bucket was created or modified; no production object was touched.
- The provider contract requires tenant/company key isolation, hash/integrity, scan state,
  metadata/source links, permission-aware access, lifecycle/retention and no public
  confidential objects.
- Resume condition: an authorized free-tier R2 bucket and scoped development credentials.
  Then exercise attachments, Drive, item images, import files, generated documents,
  previews/downloads, protected attachments, permission-aware access and lifecycle metadata
  with synthetic data only.

## PostgreSQL authority and migration

**Status:** documentation direction updated; production migration/cutover not authorized.

- PostgreSQL is now the adopted authoritative architecture; SQLite fixtures/history/offline
  work are retained.
- No live data movement, schema deployment, cutover, decommissioning or destructive removal
  was performed by this frontend assignment.
- Existing PostgreSQL code/migrations/tests remain the basis for later parity and recovery
  evidence. Any migration requires separate authorization and reconciliation/restore gates.

## External HR/payroll and other specialist integrations

**Status:** contract and capability boundaries only; no provider credentials.

- Payroll supports external HR/payroll integration through the canonical integration
  contract; no vendor connector or production credential is configured in this fixture.
- The same applies to external CRM/POS/project/ecommerce connectors; representative
  synthetic integration journeys remain to be completed.

## Commercial policy

- The owner supplied indicative price ranges and allocation rules. Actual production
  prices, statutory connector packaging, AI provider/budget policy and data-processing
  terms remain owner/commercial decisions. No billing or paid fallback is activated.

## Continuation rule

These blockers do not stop independent frontend/domain work. Continue the remaining
requirement register, deterministic tests, local adapters and documentation. Revisit each
blocked item when the required access is available.
