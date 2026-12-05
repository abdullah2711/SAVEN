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

Existing 30 commands are insufficient. The catalogue must add, at minimum:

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
