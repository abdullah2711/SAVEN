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


## R2 / provider-neutral object storage — 1 December 2026

- The local filesystem adapter (`LocalBucket`) and an R2-shaped binding adapter (`R2Bucket`)
  now share one contract: validated company/UUID/hash keys, hash-before-write,
  hash/size-after-read, traversal rejection and fail-closed integrity errors.
- `createBucketProvider('local'|'r2', options)` is the selection point. `R2Bucket` accepts a
  Cloudflare R2-shaped binding (`put`/`get`/`delete`) and makes no network call itself.
- `tests/storage.test.mjs` exercises the R2-shaped adapter with a deterministic fake binding,
  including tamper detection, invalid keys and provider selection.
- **Blocked:** no authorized R2 bucket/binding/credentials exist in this environment, so live
  R2 upload/download/lifecycle verification was not performed. The fake binding is not a live
  integration claim.

## Frontend deterministic assistant and communications — 1 December 2026

The frontend now exercises the AI proposal/confirmation and communication delivery
workflows with deterministic local adapters:

- The assistant module is capability-gated (`AI-ASSISTANT`, default off, `ai-seat`
  entitlement). Company consent must be recorded before any read or proposal. Typed tools
  are allow-listed; write tools create proposals only. Confirmation rechecks consent,
  permission, period, limit and account state before posting one balanced journal or
  nothing. Reminder approval records a draft and never sends.
- Every assistant run/refusal is retained in the session with simulated token/cost figures.
  No Workers AI, OpenRouter or other model call is made; no prompt or record leaves the
  browser.
- Communications records channel configuration, consent, versioned templates and a delivery
  log. Delivery/blocked/failed outcomes are simulated and labelled; no SMTP or WhatsApp
  provider is contacted. Retry creates a linked attempt and never rewrites the original.
- External integration journeys use local Shopify/bank fixtures with explicit mapping,
  validation, append-only runs, exceptions and reconciliation. No external endpoint is
  called and no journal is posted by a sync.

These are implemented frontend workflows, not live provider verification. Live Workers AI,
R2 and external provider testing remain blocked on the access dependencies recorded above.
