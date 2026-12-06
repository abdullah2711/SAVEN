# SAVEN Rust/PostgreSQL backend handover — Core completion addendum

**Version:** 2026-12-05.1  
**Scope:** authoritative Core services, commands, reads, events, authorization, document actions,
printing and database contracts required by the 5 December 2026 owner mandate.  
**Status:** implementable specification. No production implementation, migration or cutover is
claimed by the browser reference system.

This addendum extends `docs/design/BACKEND-HANDOVER.md` and
`docs/design/STUDIO-BACKEND-HANDOVER-2026-12-03.md`; it does not delete their historical contracts.
Where this addendum is more specific, it governs new backend work.

## 1. Non-negotiable boundaries

- PostgreSQL is the authoritative transactional database. The browser fixture is not a security or
  persistence boundary.
- Rust services own financial validation, transaction execution, inventory valuation, dependent
  recalculation, reporting queries, imports and background processing.
- Every command, read, export, print and scheduled action evaluates authorization server-side.
- Money and quantities use exact decimal types (`numeric` with documented scale, or integer minor
  units). No binary floating point in authoritative calculations.
- Posted financial records are immutable. Corrections are linked cancellation, return, reversal or
  replacement documents.
- Source attribution and correction ancestry are retained for every effect.
- Production deployment, customer migration, DNS/TLS/tunnel changes and live provider activation
  remain separately authorized.

## 2. Canonical command contract

### 2.1 Envelope

```json
{
  "command": "accounting.journal.prepare",
  "commandVersion": 1,
  "identityId": "uuid",
  "businessId": "uuid",
  "membershipId": "uuid",
  "product": "core",
  "origin": "ui|studio|ai|api|import|scheduled",
  "payload": {},
  "source": {
    "type": "core|studio|external|import",
    "applicationId": "",
    "installationId": "",
    "releaseId": "",
    "recordId": "",
    "mappingVersion": "",
    "correlationId": ""
  },
  "idempotencyKey": "opaque",
  "correlationId": "uuid",
  "expectedPreview": "hash",
  "expectedRevision": 0,
  "requestedAt": "RFC3339"
}
```

Every dependent event must validate source/destination identity, effective dates, historical availability, period state and the affected subsequent timeline. A backdated application may not precede its advance or target document, and may not create an impossible historical balance. Ordinary transaction posting must validate and persist only the bounded journal and effects of that transaction. Whole-ledger reconstruction during posting is prohibited; ledger projections are read models rebuilt asynchronously or on demand under a separate bounded job.

Execution order is fixed: validate → resolve principal → membership/business/entitlement/capability
→ exact operation permission → target ownership/state/period → resource scope → fields → amount limit
→ preview hash/revision → execute in one transaction → append effect/event/audit → return stable
result. Authority is rechecked before an idempotent replay.

### 2.2 Required command families

Existing 31 commands remain insufficient for the whole operation catalogue. The catalogue must add, at minimum:

| Family | Required operations |
|---|---|
| Posting/lifecycle | invoice/bill submit, approve, post; journal post; payment allocate/unallocate; document cancel/delete/reverse for each eligible kind; approval submit/resubmit/cancel |
| Sales/purchasing | quotation send/accept/convert; order confirm/partial fulfil/deliver/close; goods receipt; invoice conversion; purchase matching |
| POS | sale, return, void, hold/resume, till open/close, cash count, profile/method/discount administration, receipt |
| Inventory | adjustment, count, revaluation, opening, transfer, batch/serial block, landed cost; recalculate |
| Manufacturing/WIP | production completion, multiple outputs, material issue, scrap, close, WIP opening/correction/recost |
| Assets | addition, revaluation, impairment/reversal, transfer, disposal, opening, policy change, correction |
| Payroll/commissions | employee/contract/attendance/leave, calculate, approve, post, pay, remit, correct; commission plan/assign/accrue/collect/pay/clawback/recalc |
| Tax | adjustment submit/post, closing/settlement, authority/rule configuration, statutory submit/retry/reconcile |
| Settings/access | capability changes, period close/reopen, role/user/scope/limit changes, print formats, custom fields |
| Import | start, validate, preview, commit, retry, reverse-link |
| Reads | typed record/list/ageing/availability/valuation/commitment/report/dashboard/search/approval/import/integration reads |

Each definition must carry: id, version, product, permission (`module.page.action`), allowed origins,
input schema, resource references, field restrictions, amount-limit key, required target states,
period policy, approval policy, preview semantics, effects, error codes, idempotency behaviour,
source/link requirements, audit event types and test ids.

### 2.3 Result contract

```json
{
  "ok": true,
  "status": "accepted|completed|posted|replayed",
  "documents": [{"type": "journal", "id": "uuid", "version": 1}],
  "effects": [{"type": "ledger.posted", "id": "uuid"}],
  "totals": {"debit": "0.00", "credit": "0.00"},
  "correlationId": "uuid",
  "auditId": "uuid",
  "replayed": false
}
```

Denial result: `ok:false`, stable code (`PERMISSION_DENIED`, `RESOURCE_DENIED`, `FIELD_DENIED`,
`LIMIT_EXCEEDED`, `MEMBERSHIP_DENIED`, `ENTITLEMENT_DENIED`, `CAPABILITY_DISABLED`,
`STATE_NOT_ELIGIBLE`, `PERIOD_LOCKED`, `APPROVAL_REQUIRED`, `STALE_PREVIEW`, `TARGET_NOT_FOUND`),
human reason, audit id. A denial performs no effect, allocates no number and writes no idempotency
success.

## 3. Authorization contract

For each request evaluate:

1. authenticated identity and active session;
2. active business membership and business boundary;
3. product entitlement and enabled capability/page;
4. exact action authority (`view/create/edit/submit/approve/post/cancel/reverse/delete/print/export`);
5. target ownership, current state and version;
6. resource scope: company, branch, warehouse, project, cost centre, item group/item, customer,
   supplier, account, cash/bank, employee/department, POS profile, drive folder;
7. field-level restrictions and financial limits;
8. approval assignment/self-approval policy and period lock.

Reads apply the same filters **before** aggregation, totals, export, print, search or drill-through.
A restricted field is omitted or marked restricted, never silently zero. Cache keys include
business, principal, role/scope/field policy version, capability version, definition version,
period/as-at and business revision.

Denial/attempt evidence: `authorization_denials` table with actor, business, origin, operation,
target, requested action, reason code, correlation id, policy version and timestamp. Append-only.

## 4. Read and event contracts

Typed read envelope: read id/version, measure semantics (`record`, `list`, `as_at_balance`,
`period_activity`, `availability`, `valuation`, `commitment`, `report`, `dashboard`), entity,
filters, as-at/period, currency/unit, dimensions, scope, cursor/limit, result state
(`ok|empty|zero|restricted|unavailable|not_applicable|incomplete|unknown`), source version and
drill-through target.

Event envelope: event id/type/version, business, aggregate id, occurred/recorded time, actor/origin,
correlation/causation, source, effect document/line ids, correction ancestry, payload hash and
sequence. Required events include document posted/cancelled/reversed, payment allocated/unallocated,
stock moved/valued/corrected, asset moved/depreciated/disposed, WIP accumulated/released, payroll
calculated/approved/paid, commission accrued/recovered/paid, tax posted/settled, approval decided,
source linked/stale/restricted, entitlement changed and print output generated.

Transactional outbox and inbox are mandatory:

```sql
create table command_inbox (
  business_id uuid not null,
  command_id uuid not null,
  idempotency_key text not null,
  payload_hash text not null,
  status text not null check (status in ('received','applied','denied','failed')),
  result jsonb,
  received_at timestamptz not null default now(),
  primary key (business_id, command_id)
);
create unique index command_inbox_idempotency on command_inbox (business_id, idempotency_key);
```

Outbox rows are written in the same transaction as the effect and delivered at least once; consumers
deduplicate by event id. Unknown outcomes are reconciled, not blindly retried.

## 5. Document action contract

Every saved transaction exposes a server-computed action set from its type, state, dependencies and
effective authority:

```json
{"documentId":"uuid","type":"sales-invoice","state":"posted","version":3,
 "actions":[{"id":"print","enabled":true},{"id":"duplicate","enabled":true},
            {"id":"cancel","enabled":false,"reason":"LINKED_RETURNS"}],
 "printFormats":["PF-...@3"]}
```

The client must not infer actions. Registers open the original editor/read-only view; unsaved forms
offer save/discard/preview; saved drafts offer edit/submit/duplicate/eligible delete/print; pending
offers review/approve/reject/return; posted offers print/effects/duplicate/eligible cancel; cancelled
offers view/print cancelled copy/duplicate/eligible logical deletion.

## 6. Printing contract

### 6.1 Format record (versioned, immutable body)

```json
{
  "formatId": "PF-...","version": 3,"status": "active","businessId": "uuid",
  "documentType": "sales-invoice","audience": "party|internal|authority",
  "paper": {"size":"A4|A5|80mm","orientation":"portrait|landscape","marginsMm":12},
  "identity": {"logoAssetId":"","showTaxId":true,"showContact":true},
  "fields": ["documentNumber","date","dueDate","party","lines","totals","taxBreakup","bank","terms"],
  "lineColumns": ["description","qty","rate","discount","net","tax","total"],
  "totals": ["subtotal","discount","net","tax","withholding","gross","paid","returned","balance"],
  "header": {},"footer": {},"blocks": [],"createdBy":"uuid","createdAt":"RFC3339",
  "changeReason":""
}
```

Format bodies are retained by version. A document print records the exact format id/version and a
frozen render snapshot (values, party identity, currency/decimals, tax break-up, custom fields,
document state/version). `print_outputs` retains mode (`print|pdf|preview`), page count, body/output
hash, actor, time, printer profile and result. Archived formats remain usable for historical
reprints.

### 6.2 Rendering

- One pure renderer consumes the frozen snapshot + format version and produces standalone HTML with
  `@page` size/margins. The application shell is never an input.
- Preview, PDF and physical print consume the same bytes.
- Multi-page: repeated table headers, page counters, no split rows, totals once (or explicit
  carry-forward), orphan/widow control.
- Thermal: 80mm/58mm page rules, compact columns, no page numbers.
- Customer-facing formats must not include internal account codes or cost/margin fields.
- Discounts are computed from the stored discount type/value; printed line values reconcile to
  quantity × price − discount, tax on the net, and the document total. Withholding, payments,
  returns and balance reconcile separately.
- Draft/pending/cancelled status is printed truthfully. Authority QR/reference appears only from a
  real authority response; simulated output is labelled.

### 6.3 Database

```sql
create table print_formats (
  business_id uuid not null, format_id uuid not null, version integer not null,
  document_type text not null, status text not null, body jsonb not null,
  created_by uuid not null, created_at timestamptz not null default now(),
  change_reason text, primary key (business_id, format_id, version)
);
create table print_outputs (
  business_id uuid not null, output_id uuid primary key, document_type text not null,
  document_id uuid not null, document_version integer not null,
  format_id uuid not null, format_version integer not null,
  mode text not null, pages integer, output_hash text not null,
  actor uuid not null, created_at timestamptz not null default now(),
  printer_profile text, result text not null, failure_reason text
);
create index print_outputs_document on print_outputs (business_id, document_id, created_at desc);
```

## 7. Core database additions

Beyond the existing handover tables, provide:

- `allocation_events` (allocation id, invoice/bill, payment/advance/credit, amount, effective date,
  recorded date, status, release date/reason, source) so historical AR/AP is reconstructed from
  dated events rather than current arrays.
- `document_versions` (document id, version, state, payload snapshot, actor, time) for optimistic
  concurrency and print/historical reproduction.
- `authorization_denials` (append-only).
- `settlement_events` (immutable event id, kind, invoice/bill, settlement/advance, amount, effective/recorded date, source) and `settlement_lifecycle` (event id, release/delete, effective date, reason, actor). Reports project as-at from originals plus lifecycle; release is never an update-in-place.
- `document_policy_snapshot` (document id/version, tax-after-discount, rounding, valuation/costing policy, captured at creation/posting) so reprints and historical reads use the original policy.
- `business_revisions` (monotonic revision per business; read caches and dashboards key on it).
- `document_sequences` (business, series, next value) updated only on committed creation.
- `account_classification` (account id, current/non-current, contra, cash, control, statement line,
  effective from/to, version) replacing code-prefix assumptions.
- `exchange_rates` and document currency/base amount fields where multi-currency is enabled.
- Constraints: balanced journal per business/document; posted documents immutable; allocation sum
  never exceeds document outstanding; stock movement effect cannot produce an impossible historical
  balance; unique idempotency key per business; foreign keys to business and document versions.

## 8. Rust service structure

Suggested crates/services:

- `authz`: principal resolution, membership/entitlement/capability/action/scope/field/limit checks,
  denial audit.
- `ledger`: journal validation, posting, trial/statement projections, period locks.
- `ar_ap`: invoices/bills, allocation events, ageing, statements, settlements.
- `inventory`: movements, cost layers, valuation, availability, recalculation.
- `manufacturing_wip`: production, BOM, WIP accumulation/release, capitalization.
- `assets`: movement/policy/depreciation/impairment/disposal/correction.
- `payroll_commissions`: runs, payslips, liabilities, remittances, commission entitlement/recovery.
- `tax`: authorities, ledger components, adjustments, closings, statutory submissions.
- `pos`: sales, returns, tenders, tills, profiles.
- `print`: format resolution, snapshot freeze, rendering, output retention.
- `read_api`: typed reads with scope/field projection and drill-through.
- `command_api`: envelope validation, idempotency, transaction orchestration, outbox.
- `worker`: outbox delivery, imports, recalculation, retention.

Each service exposes typed commands/reads; no service writes another service's tables directly
except through its contract. Cross-domain effects use one database transaction where atomicity is
required, or a durable saga with compensation where not.

## 9. Concurrency, precision and performance

- Optimistic concurrency via `expectedRevision`; stale writes return `STALE_PREVIEW`/`CONFLICT`.
- Idempotency: unique `(business_id, idempotency_key)`; replay returns the retained result only
  after current authority succeeds.
- Decimal scale: money 4 dp storage/2 dp display by currency; quantity per UOM precision; rounding
  documented (half-up at document line, allocation residual policy explicit).
- Indexes: `(business_id, date)`, `(business_id, party_id, date)`, document id/version,
  `(business_id, item_id, warehouse_id, date)`, `(business_id, account_id, date)`, allocation
  invoice/payment, outbox status/next_attempt, print document.
- Pagination via keyset cursors; no unbounded exports; report queries projected and limited.
- Transactions bounded; recalculation is chunked with resumable checkpoints.
- Measure representative workloads (document post, ageing, trial, stock valuation, import batch)
  and record plans/latencies; do not claim Rust performance without measurements.

## 10. Migration, recovery, compatibility

- Additive, versioned migrations with forward-only deployment and tested restore.
- Expand → backfill → verify → contract for schema changes; no destructive rewrite of financial
  history.
- Every migration records before/after counts, control-account reconciliation, foreign-key/orphan
  checks, stock/asset/WIP reconciliation and a rollback or forward-recovery plan.
- Backups include tenant data, control metadata and object storage; restore rehearsals are
  independent and dated.
- API/event versions are additive; deprecation has a published window and compatibility adapter.
- No future product or infrastructure upgrade may silently alter posted financial records.

## 11. Production verification still required

- independent authorization tests against the real server, including read/export/print paths;
- command/read/event conformance and idempotency/concurrency tests;
- financial reconciliation against independently derived balances;
- print PDF/thermal artefacts and multi-page verification;
- restore, migration, failure-injection and performance evidence;
- independent supervisor, accounting and owner acceptance.

The browser fixture and this handover do not constitute that evidence.

## 12. 6 December architectural-closure addendum

This section is authoritative for new backend work from 6 December 2026. It preserves every prior
contract and adds the chronology, bounded-validation, read-model and lifecycle requirements proved
necessary by the independent findings.

### 12.1 Bounded transaction and read-model rule

The authoritative command transaction validates and persists only its own document, lines, effects,
journal, movement/cost-layer changes, settlement/advance events and audit/outbox rows. It may query
bounded source and dependency records by indexed identities and dates. It must not reconstruct the
whole ledger, trial balance or whole-warehouse valuation during ordinary posting.

Ledger, trial balance, statements, ageing, stock balances, WIP, asset carrying, commission and
payroll reads are separate read models. They may be rebuilt from authoritative events under a
bounded job with checkpoints. A read failure is a read failure; it never justifies omitting an
effect from a successfully posted transaction or reporting a misleading posted state.

If a transaction cannot calculate and validate its complete bounded effect, the entire transaction
rolls back. No partial journal, movement, allocation, audit success or document number survives.
There is no "posted with a missing journal" state.

### 12.2 Precise types and core constraints

Use exact decimal types, never binary floating point:

| Value | Type / rule |
|---|---|
| Money | `numeric(20,4)` storage; currency display scale 2; explicit rounding at document line and allocation residual |
| Quantity | `numeric(20,6)` storage; item/UOM precision from `item.quantity_precision`; never round to a universal 2 dp |
| Unit cost / rate | `numeric(20,8)` |
| Tax/commission percentage | `numeric(9,6)` |
| Exchange rate | `numeric(20,10)` with source/date |
| Effective date | `date` |
| Recorded/audit time | `timestamptz` UTC |
| Revision | `bigint` monotonic per aggregate |
| Identity | UUIDv7 or equivalent permanent UUID; numbers are human references, never identity |

Minimum additions/constraints:

```sql
create table stock_movements (
  movement_id uuid primary key,
  business_id uuid not null,
  item_id uuid not null,
  warehouse_id uuid not null,
  effective_date date not null,
  sequence bigint not null,
  qty numeric(20,6) not null check (qty <> 0),
  unit_cost numeric(20,8) not null check (unit_cost >= 0),
  value numeric(20,4) not null,
  source_type text not null,
  source_document_id uuid,
  source_line_no integer,
  batch_id uuid,
  inventory_account_id uuid not null,
  destination_account_id uuid,
  costing_policy text not null,
  correction_of uuid references stock_movements(movement_id),
  cancelled_at date,
  created_at timestamptz not null,
  unique (business_id, item_id, warehouse_id, effective_date, sequence)
);
create index on stock_movements (business_id, item_id, warehouse_id, effective_date, sequence);

create table cost_layers (
  layer_id uuid primary key,
  business_id uuid not null,
  movement_id uuid not null references stock_movements(movement_id),
  item_id uuid not null,
  warehouse_id uuid not null,
  original_qty numeric(20,6) not null,
  remaining_qty numeric(20,6) not null check (remaining_qty >= 0),
  unit_cost numeric(20,8) not null,
  effective_date date not null,
  sequence bigint not null
);

create table allocations (
  allocation_id uuid primary key,
  business_id uuid not null,
  document_id uuid not null,
  settlement_id uuid not null,
  amount numeric(20,4) not null check (amount > 0),
  effective_date date not null,
  source text not null,
  status text not null check (status in ('active','released','deleted')),
  released_at date,
  release_reason text
);
create unique index on allocations (business_id, allocation_id);

create table settlement_lifecycle (
  lifecycle_id uuid primary key,
  business_id uuid not null,
  event_id uuid not null,
  kind text not null check (kind in ('release','delete')),
  effective_date date not null,
  reason text not null,
  actor_id uuid not null,
  recorded_at timestamptz not null
);

create table wip_cost_events (
  cost_id uuid primary key,
  business_id uuid not null,
  cost_object_id uuid not null,
  effective_date date not null,
  amount numeric(20,4) not null check (amount > 0),
  classification text not null,
  source_document_id uuid not null,
  source_line_no integer not null,
  source_key text not null,
  source_amount numeric(20,4) not null,
  source_account_id uuid not null,
  stock_movement_ids uuid[] not null default '{}',
  journal_id uuid not null,
  reversed_at date,
  unique (business_id, source_key, cost_id)
);

create table wip_release_events (
  release_id uuid primary key,
  business_id uuid not null,
  cost_object_id uuid not null,
  effective_date date not null,
  amount numeric(20,4) not null check (amount > 0),
  original_amount numeric(20,4) not null,
  destination_account_id uuid not null,
  output_item_id uuid,
  output_qty numeric(20,6),
  journal_id uuid not null,
  reversed_at date,
  created_at timestamptz not null
);
create table wip_release_history (
  history_id uuid primary key,
  release_id uuid not null references wip_release_events(release_id),
  effective_date date not null,
  before_amount numeric(20,4) not null,
  after_amount numeric(20,4) not null,
  reason text not null,
  actor_id uuid not null
);

create table payroll_runs (
  run_id uuid primary key,
  business_id uuid not null,
  period date not null,
  status text not null,
  cancelled_at date,
  deleted_at timestamptz
);
create unique index payroll_active_period on payroll_runs (business_id, period)
  where status <> 'cancelled' and deleted_at is null;

alter table commission_entitlements add column expense_account_id uuid not null;
alter table commission_entitlements add column payable_account_id uuid not null;
```

Every document/line/allocation/movement/cost-layer/journal/event table carries `business_id`,
permanent identity, source identity, effective date, recorded time, revision/version, actor and
correction/reversal ancestry. Posting-time policy snapshots — tax-after-discount, rounding,
valuation/costing, accounts, dimensions and approval route — are stored with the document or
movement; later reads never substitute current settings.

### 12.3 Chronology and dependency validation

Implement these as transaction-callable functions in the owning service, under the same lock as the
proposed write:

1. **Stock timeline.** Lock the item/warehouse stream (`pg_advisory_xact_lock` on a stable hash or
   `SELECT ... FOR UPDATE` on a stream head). Compute the proposed movement in effective-date and
   sequence order. Reject if any running quantity is below zero (or below the configured negative
   policy) or if a batch/cost layer is insufficient. A backdated issue must have as-at availability
   and leave every later balance valid. A backdated receipt revalues later issues/COGS through
   linked dated corrections; it does not rewrite the original issue journal. Opening-balance imports
   use an explicit opening-equity flag and the designated opening date; they remain authorized,
   audited and non-future-dated, while ordinary commands stay inside open periods.
2. **Settlement capacity.** Lock the target document. Project effective allocations, advance
   applications, returns and lifecycle releases in effective-date order together with the candidate.
   Reject if cumulative allocation/advance settlement exceeds the document net due at any date, or
   if a dependent event precedes its source. A current-balance check is insufficient.
3. **Advance application.** Require application date at or after the advance receipt and target
   document; require historical available advance and document balance; reject if a later receipt
   would be over-allocated. Release is a distinct dated reclassification.
4. **Return.** Require return date at or after the original document; one source line per return
   transaction; remaining quantity per source line; and gross return capacity. Snapshot the original
   discount/tax policy and compute the full-return amount exactly.
5. **WIP.** Require source date and remaining eligible amount; require the complete subsequent
   release/reversal timeline to stay non-negative; inventory-related capitalization must create the
   matching operational issue; a later correction affects only its own effective date onward.
6. **Assets.** Require open period and period-end date for depreciation; require in-service date at
   or after acquisition; one run per period; component movements and corrections are dated.
7. **Payroll/commission.** Reject a second active payroll run for the same period. Commission
   recovery uses the original entitlement's captured expense and payable accounts.

Backdating remains supported where the complete dependent timeline remains valid. If it does not,
the command fails with the exact affected date/identity; a separate governed correction must resolve
the consequence first. No silent repair, spreading or rewriting is permitted.

### 12.4 Command and read additions

- Add `inventory.revalue` (v1) with item, warehouse, effective date, signed amount, reason, optional
  project/reference. It changes value only, posts the linked revaluation journal and is reversible.
- `report.read` must honour `filters.from`, `filters.to`, `filters.asOf`, `filters.kind`,
  `filters.party`, `filters.state`, `filters.item`, `filters.warehouse`, `filters.q` and `limit`.
  It must recheck the permission of the specific report, not only a generic report permission.
- `stock-balances` reads aggregated effective balances by item/warehouse, never raw movements.
- Financial statements use posted journals through the selected end date. P&L is period-bounded;
  position/equity are all-history-through-end. A report cannot mix an undated ledger with a dated
  period.
- Read responses carry `asOf`, filters, business revision and row/amount totals so a caller can
  reproduce the exact projection.

### 12.5 Lifecycle and correction requirements

- Cancellation retains the original document and removes its effective accounting, quantity,
  valuation, allocation, tax, commission and reporting effects only from the governed cancellation
  date. Genuine payments/receipts remain; allocations become unallocated/released; returns remain
  subsequent economic events.
- Release/unallocation is append-only lifecycle evidence. The original voucher is never mutated.
  Each release has a stable identity, effective date and separate reclassification journal.
- Logical deletion is permitted only after cancellation or under the draft policy; it retains the
  row, identity, audit and number.
- A correction identifies the affected movement/document/event, the earliest affected date, the
  before/after values, the destination accounts and the dependent recalculation plan. Inventory,
  COGS, WIP, asset and commission effects are recalculated from that date, or the correction fails
  atomically.
- Closed periods are not silently rewritten. A correction that cannot post its adjustment in a valid
  period requires an authorized reopen or a current-period governed adjustment.

### 12.6 Concurrency, idempotency, outbox and recovery

- Optimistic document revision plus row/advisory locks on the affected stock stream, document
  settlement stream, WIP object, asset and payroll period.
- Idempotency unique `(business_id, idempotency_key, command, version)`; replay returns the
  retained result only after current authority succeeds. A conflicting payload is refused.
- One outbox row per committed business event, written in the same transaction. Delivery is
  at-least-once; consumers deduplicate on event identity. Denials and lifecycle events are audited.
- Backdated corrections and imports use bounded chunks with resumable checkpoints and explicit
  failure evidence. No unbounded whole-ledger scan inside a command.
- Migration/backfill records before/after counts, control-account reconciliation, orphan/FK checks,
  stock/asset/WIP/AR/AP reconciliation and a tested restore or forward-recovery plan.
- Restore rehearsal verifies document numbers, identities, allocation releases, settlement
  lifecycle, stock quantities/values, cost layers, journals, audit and outbox continuity.
- Studio, AI and integrations call these commands and typed reads. They receive no direct table
  access and cannot bypass authorization, period, approval or chronology checks.

### 12.7 Production evidence still required

- PostgreSQL implementation, migrations, RLS/tenant enforcement and Rust services under separate
  authorization.
- Concurrency/permutation tests on all chronology functions, including backdated inventory and
  settlement sequences.
- Independent account-level reconciliation, restore rehearsal, failure injection and performance
  measurement.
- PDF/thermal print evidence and live provider/statutory acceptance remain external.

## 13. Second independent-review corrections — 6 December 2026

### 13.1 One precision contract

The server must resolve precision exactly once per item/UOM:

1. `item.quantity_precision` if explicitly set;
2. legacy `item.qty_decimals`;
3. UOM default.

Quantities are `numeric(20,6)` stored and rounded only to the resolved item precision. Quantities are never converted through a money scale. Money and posted stock values are `numeric(20,4)` stored and rounded to the currency scale (2 dp in the current fixture). Unit costs and rates may retain `numeric(20,8)`/`numeric(20,10)` internally. Return residual allocation uses monetary precision; return quantity/capacity uses quantity precision.

### 13.2 Inventory stream propagation

`inventory.receipt`, `inventory.issue`, `inventory.revalue` and `inventory.transfer` must recalculate subsequent issues in the affected item/warehouse stream in effective-date and sequence order. The transaction:

1. locks the stream (advisory lock keyed by business/item/warehouse or `SELECT ... FOR UPDATE` on a stream head);
2. records the source movement with permanent id/sequence;
3. recalculates later issues from the authoritative costing policy;
4. posts one dated adjustment journal per affected effective date, linked to the source movement and corrected movement;
5. updates the movement value and retained correction history.

The source movement itself is never included as a downstream correction. A same-date later movement is included by sequence. WIP cost movements are fixed-value in ordinary stream recalculation; a separate governed WIP recost is required to change them.

### 13.3 WIP valuation

WIP capitalization of an inventory-related source line must consume quantity through the canonical inventory valuation service (`issueValuation`, cost layers/FIFO, batch cost). The WIP journal, WIP cost event, stock movement value and source relationship use that valuation result. The source line's requested/eligible amount controls how much source expenditure is being capitalised; it must not be used as a substitute stock value. The source quantity/amount, requested amount and canonical capitalised value are retained separately.

### 13.4 Returns and residual allocation

For a source line with original quantity Q, original net N, original tax T and prior returned quantity q, a return of quantity r receives:

```
net = money(N × min(q+r,Q)/Q) − money(N × min(q,Q)/Q)
tax = money(T × min(q+r,Q)/Q) − money(T × min(q,Q)/Q)
```

with the final full quantity taking the exact remaining original amount. Store allocated `net`, `tax`, `gross`, quantity and source line on the return line. Return capacity and remaining quantity use quantity precision. This guarantees a complete lifecycle reconciles exactly to the original document without refusing the final residual return.

### 13.5 Credit balances and reallocation

Add:

```sql
create table credit_applications (
  application_id uuid primary key,
  business_id uuid not null,
  party_id uuid not null,
  kind text not null check (kind in ('sales','purchase')),
  source_document_id uuid not null,
  target_document_id uuid not null,
  amount numeric(20,4) not null check (amount > 0),
  effective_date date not null,
  released_at date,
  release_reason text,
  created_at timestamptz not null,
  unique (business_id, application_id)
);
create unique index credit_application_pair on credit_applications
  (business_id, source_document_id, target_document_id, effective_date)
  where released_at is null;
```

A document's signed open position is:

```
netDue − returned − paid + refunded − creditApplied + creditUsed
```

`balance = max(position,0)`, `credit = max(−position,0)`. Settlement reconciliation reports open and credit separately; expected control is `open − credits`. `payments.credit.allocate` validates same party/kind, source credit at date, target open balance at date, posted state and effective date; it writes a dated application, not cash and not a duplicate control-account journal when both documents share the same control/party. Refunds are separate dated payments linked to a return, reducing the credit. Release of a credit application is a separate dated lifecycle event.

### 13.6 Reporting-date semantics

An as-at read includes only documents with `effective_date <= asOf`, before cancellation/release projection. A trial balance with `from=1 Nov`, `to=30 Nov`, `asOf=10 Nov` reports the 10 Nov position. Return the applied `from`, `to`, `asOf`, filter set, business revision, row totals and control totals. Do not mix a full-month ledger with an earlier as-at date.

### 13.7 Transaction boundaries

Each command remains bounded to its own document, movement, cost-layer changes, journals, settlement/credit events, audit and outbox rows. Stream recalculation is bounded to the affected item/warehouse and subsequent movements; whole-ledger reconstruction during posting remains prohibited. The recalculated source movement, correction ancestry, effective dates and monetary/quantity precision are persisted atomically.

### 13.8 Remaining command work

The additional rules above must be implemented by the Rust services for inventory, WIP, returns and settlements. Native invoice posting/approval, POS lifecycle, manufacturing operation commands, full asset/payroll/tax lifecycle commands, configuration/access/import families and generated read contracts remain on the explicit remaining-work register; the browser fixture is not production evidence.

## 14. Final Core closure contracts — 6 December 2026

This section supersedes narrower statements above where they conflict. It records the contracts
required by the independent findings `DEP-01/02`, `SET-01..04`, `INV-01..04`, `IMP-01`, `JRN-01`,
`CFG-01`, `COM-01` and `PRT-01/02`. The executable reference is the browser fixture; the Rust/
PostgreSQL implementation remains separately authorized.

### 14.1 Bounded valuation and transfer pairs

- A transfer outbound and inbound share one stable pair identity. The inbound value is derived from
  the outbound's current corrected value, not from a stale `baseValue` outside the simulated stream.
- A stream recalculation may resolve a linked movement outside the stream from its current persisted
  value. It must not join an unrelated stream or silently use zero/current settings.
- Correction propagation is deterministic by `(effective_date, sequence, movement_id)`. A transfer
  pair correction recursively recalculates the destination stream from the inbound movement date.
- PostgreSQL: lock the outbound and inbound rows and the affected stream in deterministic order;
  persist the pair identity on both rows; recompute later issue values from the corrected pair; post
  one bounded adjustment per affected effective date. Never rebuild the whole ledger during posting.

### 14.2 WIP cost issues

- `wip-cost-issue` is a normal valued issue. Its valuation, WIP cost record, WIP control posting and
  dependent full release are one dependency set.
- A WIP cost record stores `sourceRequestedAmount` (eligibility) separately from `amount`/carrying
  value. When its stock issue is revalued, update the cost record from the corrected issue values and
  validate the complete WIP timeline from the original cost date.
- If a later release fully consumed the cost, a positive cost correction also increases that release
  and its output/asset value through the governed correction path. A partial release is not
  automatically reallocated.
- A release correction recalculates downstream inventory with WIP cost issues fixed, so a release
  change cannot feed back into the input cost that funded it. The original release, correction
  history and journals remain.
- PostgreSQL: `project_wip_costs(amount numeric(20,4), requested_amount numeric(20,4),
  source_line_id uuid, version bigint, reversed_at date)` and `project_wip_releases(amount,
  original_amount, output_movement_id, asset_code, history jsonb, version bigint)`. The command
  transaction locks the cost, all later releases for the cost object and any output stock/asset rows.

### 14.3 Credit entitlement and applications

Credit funding is derived independently from usage:

```
entitlement = max(0, paid − refunded − (net_due − returned))
target_capacity = max(0, net_due − returned − paid + refunded)
```

An application is effective from its date; its released amount is the sum of dated
`credit_application_releases`. The source entitlement and target capacity are checked at every
subsequent application, receipt, return and cancellation boundary. A payment reversal reduces the
funding entitlement and releases the newest unsupported applications first; a target cancellation
releases applications in which it is source or target.

```sql
create table credit_applications (
  application_id uuid primary key,
  business_id uuid not null,
  kind text not null check (kind in ('sales','purchase')),
  source_document_id uuid not null,
  target_document_id uuid not null,
  party_id uuid not null,
  amount numeric(20,4) not null check (amount > 0),
  effective_date date not null,
  created_at timestamptz not null
);
create table credit_application_releases (
  release_id uuid primary key,
  application_id uuid not null references credit_applications,
  amount numeric(20,4) not null check (amount > 0),
  effective_date date not null,
  reason text not null,
  actor_id uuid not null
);
```

The application and releases are append-only. Never mutate the original amount to hide a release.
A cancelled or fully returned invoice must not invent a receivable merely because a funding payment
was later reversed; releasing the unsupported applications restores the correct party position.

### 14.4 Cancelled inventory and as-at history

- Cancellation writes `cancelled_snapshot` (`qty`, `value`, `unit_cost`, `batch`, `serials`,
  `sequence`, source/reference) before setting effective quantity/value to zero.
- As-at stock, costing, reconciliation, WIP and reports include a cancelled movement at its snapshot
  values when `cancelled_at > asOf`; they exclude it from `cancelled_at <= asOf`.
- Cost layers and average cost use the same snapshot rule. A physical quantity event is never
  silently converted to a value of zero before its cancellation date.

### 14.5 Revaluation, zero value and batch policy

- Revaluation requires positive on-hand quantity in the selected item/warehouse and resulting
  inventory value >= 0. Empty-stream or negative-value adjustments require a separate governed
  non-inventory account and command.
- A zero-value quantity receipt/issue is a valid movement with a valuation note and no monetary
  journal. The posting layer must not manufacture a 0/0 journal; the movement and quantity remain
  auditable.
- Required-batch items require expiry for every ordinary receipt source. Only configured,
  evidenced inherited/opening/transfer/return/import sources may carry inherited batch evidence;
  the exception must be recorded on the batch/movement.

### 14.6 Import period policy

- Ordinary `documents` and `documents-lines` imports use the same `postingProblem(date)` check as
  manual entry, before validation is accepted and again in the imported-invoice adapter.
- Opening/migration types are a separate `source_classification = 'opening-balance'` and require the
  approved opening workflow. They may not be used to bypass an ordinary closed period.
- Import commit remains all-or-nothing with a retained signature, mapping, row results and created
  references. The fixture's import command family remains on the explicit remaining-work register.

### 14.7 Journal lifecycle

- `document.reverse` and UI reversal preparation require a posted source journal and at most one
  active reversal for that source. A draft has no financial effect to reverse.
- Reversal is a linked draft; posting creates the opposing effect. Posting-time capacity is rechecked
  against the source and active reversals.
- Draft updates cannot set `state = posted`; posted rows are immutable. Logical deletion is allowed
  only for a draft or a cancelled journal, retains identity/audit, and never reuses the number.

### 14.8 Configured control accounts

- Resolve `sales.receivableControl` and `purchases.payableControl` at posting time from active,
  configured accounts. Capture the resolved code on the document, posting lines, payment, return,
  advance application and adjustment.
- Historical settlement, returns, refunds and corrections use the captured original control, not the
  current setting. Reconciliation sums every effective control account and reports the mapping.
- A settings change affects new postings only. A fixture document with no captured mapping must be
  classified explicitly rather than silently mapped to a current default.

### 14.9 Commission recipient payment

Order of checks: identity/authority, valid cash account, open period, positive amount, earning-date
chronology, retained idempotency replay, remaining unpaid balance, then post. A replay of the same
fingerprint returns its retained result before consuming balance; a different intent under the same
key is a conflict. Advances must be explicit, never inferred from a negative balance.

### 14.10 Print snapshots

- Capture issued legal identity, tax registration, address, contact and bank particulars at posting;
  a later company-name change does not rewrite a historical reprint. An explicit current-identity
  reissue must be labelled and retained as a new rendering version.
- Withholding totals are calculated from actual records (`rate`, `custom`, `basis`, or explicit
  `amount`) or a supplied authoritative total. Never call `Number(array)`.
- POS subtotal = net + discount; invoice subtotal = net + discount; payable balance = net due less
  paid and returned, or the frozen document balance. Print formats must show the same signed
  tax/withholding/net/gross/paid/credit/change/offset values as the authoritative document.

### 14.11 Operation matrix and remaining gaps

`docs/design/operations/core-operation-matrix.json` is generated by
`tools/core-operation-matrix.mjs` and contains every canonical command/read, direct UI operation,
source consumer, test file, page route and explicit gap. Current counts: 48 definitions (46 commands, 2 reads), 20 direct UI operations and 232 mapped pages (173 built). All direct operations are mapped to a canonical command or a documented bounded read/preview. The import, settings and access paths now use bounded typed commands rather than a generic writer.

## 15. Measurable workload and recovery acceptance plan

These are **planned measurements**, not achieved results. Targets must be agreed with the owner
before production acceptance; no benchmark outcome is claimed by the browser fixture.

| Area | Planned workload and measurement |
|---|---|
| Data scale | At minimum 1 business with 250k journal lines, 100k documents, 100k stock movements, 25k assets/WIP costs, 50k settlements and 10k users/scopes; repeat with a second tenant to test isolation. |
| Posting latency | Measure p50/p95/p99 for invoice post, receipt allocation, inventory issue/transfer, WIP release, depreciation run and journal post at 1, 10, 50 and 100 concurrent writers. |
| Read latency | Trial balance, general ledger, ageing, stock balances, WIP reconciliation, asset register, commission entitlement and payroll liabilities at 10k/100k/1m rows; report filtered totals separately from page rows. |
| Import | 1k/10k/100k-row CSV validation and all-or-nothing commit; measurement includes duplicate-signature check, row errors, memory ceiling and resumable checkpoint behaviour. |
| Recalculation | Backdated receipt/issue/correction across 1k/10k/100k affected movements; measure closure discovery, simulation, posting, lock wait and rollback time. |
| Concurrency | Same-document competing post/cancel/reverse, same-stream backdated movements, same-party allocation/credit applications, same asset depreciation period and same payroll period. Assert one winner, typed conflict, no partial effects. |
| Indexes | Verify query plans for `(business_id,date)`, `(business_id,party_id,date)`, `(business_id,item_id,warehouse_id,date)`, `(business_id,account_id,date)`, settlement/credit identities, outbox status and keyset cursors. |
| Memory | Peak RSS per service and worker under the posting/import/recalculation workloads; define per-job memory ceilings and backpressure. |
| Recovery | RPO target 5 minutes and RTO target 60 minutes for the authoritative PostgreSQL service, subject to owner approval; restore rehearsal must prove tenant-selective restore, document/identity continuity, allocation/settlement lifecycle, stock/cost layers and outbox replay. |
| Outbox | At-least-once delivery under worker crash, duplicate delivery, poison message, retry/backoff and dead-letter inspection; no event loss after committed transaction. |
| Print/export | Standalone A4/A5/80 mm generation for every configured document type, multi-page and long-line cases; record generation latency and artifact hash. |
| Acceptance evidence | Store the dataset seed, query plans, percentile distributions, concurrency schedules, failure injection scripts, restore timestamps and artifact hashes. Do not substitute a successful route crawl or a balanced trial balance for these measurements. |
