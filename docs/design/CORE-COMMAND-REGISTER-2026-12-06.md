# SAVEN Core command, read and event register — 6 December 2026

Status: working implementation register for the Core architectural-closure mandate. It records the
canonical mechanism for each domain, its accounting/operational effects, dependencies, correction
behaviour and consumers. It is not acceptance evidence and does not claim production persistence.

## 1. Envelope and transaction rules

- Every mutation enters through the versioned command catalogue in `business-commands.js`, the
  command service in `core-command-service.js` and the runtime adapters in `app.js`.
- Direct native, POS, order, import, AI, Studio and integration paths call the same domain command
  functions. Competing journal or movement writers are not authoritative.
- Authorization is evaluated before preview and again before execution. Read commands are never
  idempotency-cached.
- A command validates the complete effect before commit: identity, resource scope, period, target
  state, effective dates, historical availability, subsequent timeline capacity, valuation policy,
  accounts, dimensions, approval and amount authority.
- Posting is bounded to the transaction. Whole-ledger reconstruction during posting is prohibited;
  ledger projections and reports are separate bounded reads.
- A projected document that does not balance raises an explicit error. It is never silently omitted
  or shown as successfully posted.
- Posted identities, document/line/allocation/movement/cost-layer/journal/event identities are
  permanent. Corrections are linked dated events, not rewrites.

## 2. Commands

| Command | Authoritative effect | Dependencies validated | Correction behaviour | Consumers |
|---|---|---|---|---|
| `sales.invoice.create` / `purchasing.bill.create` | Draft document, line calculation, captured policy | party, item, account, period, credit limit, source identity | posted documents are cancelled/reversed, never edited | Core forms, orders, imports, Studio, AI |
| `accounting.journal.prepare` | Balanced draft journal | account, party, project, period, source identity | draft edit; posted reversal/cancel | Journal editor, imports, integrations |
| `payments.receipt.allocate` / `payments.payment.allocate` | Dated settlement using net tenders and allocations | invoice/bill date/state/party, historical balance, subsequent settlement capacity, cash scope | cancellation preserves cash, releases allocations and posts dated reclassifications | Payments, POS, orders, imports |
| `payments.advance.create` | Customer/supplier advance control posting | party, cash account, period | cancellation retains history | Advances, POS, Studio |
| `payments.advance.apply` | Dated advance application | advance date/balance, document date/state, historical balance, subsequent capacity | release is a separate dated reclassification; original application remains | Advances, invoices, Studio |
| `inventory.receipt` | Stock receipt, batch/cost layer and balanced posting | item/warehouse scope, period, batch policy, quantity precision, opening/GRNI/equity account | cancellation reverses the ledger and operational quantity; backdated receipts propagate revised issue/COGS values through linked dated corrections | Inventory, buying, orders, imports, POS, Studio |
| `inventory.issue` | Stock issue at historical valuation and destination account | as-at availability, subsequent stock timeline, batch/cost layer, destination account | cancellation/recalculation uses recorded source relationships | Inventory, selling, POS, orders, manufacturing, WIP |
| `inventory.transfer` | Quantity-preserving warehouse transfer | source as-at availability, source and destination timelines, batch | reversal/recalculation | Inventory, manufacturing |
| `inventory.revalue` | Dated value change with no quantity change | period, item/warehouse scope, reason, valuation account | linked reversal/adjustment | Inventory valuation |
| `wip.cost.accumulate` | WIP cost from an eligible source line | source date/availability, total source allocation, WIP control, tracked stock evidence | reversal is dated; earlier history remains | WIP, projects, manufacturing |
| `wip.release` | WIP release to inventory/asset/expense | WIP balance, complete subsequent release timeline, destination policy | correction/reversal posts a linked adjustment without rewriting earlier balances | WIP, projects, assets |
| `manufacturing.order.create` | Work order definition | item/BOM, warehouse, due date | cancellations retain history | Manufacturing |
| `assets.acquire` | Asset register record, acquisition movement and journal | period, category accounts, acquisition/in-service chronology | corrections are linked movements | Assets |
| `assets.depreciation.run` | One period charge per eligible asset and component journal | open period, period end, acquisition/in-service, duplicate-run guard, residual | later corrections are separate movements | Assets, reports |
| `payroll.run.create` | Draft run for one period | period uniqueness, bank account, date | cancel/replacement run; paid runs cannot be erased | Payroll |
| `tax.entry.prepare` | Draft tax adjustment with no effect | authority, offset account, period | submit/post/cancel workflow | Tax |
| `master.party.upsert` / `master.item.upsert` | Master record | identity, duplicate, scope, field authority | retained history/audit | Master data, imports |
| `sales.quote.create` / `sales.order.create` / `purchasing.order.create` | Quotation/order definition | party, item, price, date, scope | lifecycle cancellation | Selling, buying, fulfilment |
| `sales.return.create` / `purchasing.return.create` | Credit note linked to original line(s) | original date/state, source-line uniqueness, remaining quantity, gross capacity, historical discount/tax policy, stock cost | retained return; subsequent corrections are linked | Returns, POS, commission, inventory |
| `document.cancel` | Dated cancellation for eligible documents | linked returns/stock/dependencies, period, source state | cancellation is terminal; settlements become dated unallocated/released evidence | All document registers |
| `document.reverse` | Linked opposing journal | posted source, eligible subtype, period | separate reversal; original retained | Journals |
| `approval.decide` | Approval decision | assigned approver, state, amount/authority, stale version | resubmission creates new decision history | Approvals |
| `communication.send` | Scoped communication | consent, channel, resource scope | retained delivery/denial evidence | Communications |
| `report.read` / `search.read` | Authorized dated read model | page permission, resource scope, filters, limit | read-only; never cached as idempotent | Reports, search, Studio, AI |

## 3. Read models

| Read | Source | Date semantics | Filters honoured |
|---|---|---|---|
| Trial balance / ledger | Posted journals (fixture + session + projected) | opening before `from`; period to `to`; closing at `to` | account, type, group, text |
| Financial position / equity | Dated posted journals through the selected end date | all history through end date | account classification |
| Profit or loss / cash flow | Period journals through the selected end date | period and opening split | report period |
| Ageing / open items | Open invoices/bills + effective settlement events | as-at cutoff; releases excluded from their date | party, date, resource scope |
| Settlement reconciliation | Control account, open documents, unallocated funds | as-at cutoff; allocations/advances/returns projected from dated events | AR/AP, party scope |
| Stock balances | `STOCK_MOVES` effective quantities/values | as-at cutoff; cancelled/reversed excluded | item, warehouse, text |
| Inventory availability | `stockQuantityAt` | as-at cutoff | item/warehouse scope |
| WIP balance | dated costs, releases and correction/reversal history | as-at cutoff | cost object |
| Asset carrying | dated asset movements | as-at cutoff | category, status |
| Commission entitlement | commission allocations, settlements, recoveries | dated events | recipient, plan, period |
| Payroll liabilities | posted payroll journals and run state | period/cutoff | account, run |
| Print | frozen document snapshots | original document date/policy | format, audience |

## 4. Business events

- `business-events.js` appends command, settlement, release, deletion and denial events to the
  transaction-registered outbox.
- Settlement events are immutable and frozen. Release/delete/correction are separate lifecycle
  rows with their own effective date, reason and actor.
- Permanent allocation, movement, journal, cost-layer and document identities are the
  deduplication authority.
- Backfill is idempotent by stable source key and preserves release history. Replaying a retained
  payment cannot resurrect a released allocation.
- Financial events carry source document/line, business, actor, correlation and idempotency
  references. Delivery is not claimed in the browser fixture.

## 5. Domain lifecycle rules

- **Inventory:** a backdated issue must have as-at availability and leave every later balance
  valid. A backdated receipt revalues later issues/COGS through dated correction journals. Batch
  availability is effective-dated; opening batches are topped up idempotently from untracked stock.
- **Settlement:** tendered amount, accepted settlement, change and refund are distinct. Posting
  consumes the POS engine's settled tender results; no ledger-side recalculation by input order.
  Over-tender is capped to accepted settlement.
- **Reclassification:** releasing an allocation/advance never edits the original voucher. It adds a
  separately identified, dated journal; the original remains in historical reads.
- **Returns:** cannot precede the original document; a source line may appear once per transaction;
  remaining quantity is validated per source line; discount/tax policy is snapshotted.
- **WIP:** inventory-related capitalization creates the matching stock issue. A later reversal or
  release correction affects balances only from its own date.
- **Assets:** depreciation is period-end/open-period governed; in-service cannot precede
  acquisition; one charge per period.
- **Payroll:** one active run per period.
- **Commission:** recovery reverses the commission's captured expense/payable accounts, not current
  settings.
- **Reports:** every report uses dated posted data and the requested filters; stock balances are
  aggregated, never raw movements.
- **Authority:** all mutations and reads recheck central authorization; hiding a control is not
  authorization.

## 6. Backend contract

- PostgreSQL transactions are bounded to one command and its declared effects. Ledger/read
  projections are separate read models rebuilt asynchronously or on demand.
- Required tables/constraints and exact types are recorded in
  `BACKEND-HANDOVER-2026-12-05.md` §12.
- Idempotency: unique `(business_id, idempotency_key)`; replay returns the retained result only
  after current authority succeeds.
- Concurrency: optimistic document revision, row locks on stock/cost-layer streams and allocation
  identities, serializable transaction or explicit ordering for backdated inventory/settlement.
- Outbox/inbox, retry and dead-letter handling are durable; the browser event store is evidence of
  intent, not production delivery.
- Studio, AI and integrations call these same commands and typed reads. They do not write Core
  tables directly.

## 7. Second independent-review corrections — 6 December 2026

This section records the authoritative rules added after the independent review of `f213087`.
It supersedes narrower statements above where they conflict.

### 7.1 Added command

| Command | Effect | Dependencies | Consumers |
|---|---|---|---|
| `payments.credit.allocate` | Apply a retained customer/supplier credit balance to another document of the same party and control account | source/target party and kind, effective date, source credit available at date, target open balance, posted state | Credit-note/register actions, settlement commands, future Core UI |

The application is a dated settlement/credit relationship, not a cash receipt and not a second journal. The underlying control account total is unchanged within one party account; the source credit decreases and the target open balance decreases by the same amount.

### 7.2 Inventory valuation propagation

- A backdated receipt, issue, revaluation or transfer invokes `previewStreamValuation` for the affected item/warehouse stream and posts dated adjustments for every later issue/COGS value that changes.
- Source movement identity and sequence are retained so same-date later movements are included and the source movement itself is excluded.
- Stock movement **values** are monetary (2 dp); quantities remain at the item precision. Unit costs may retain higher precision for cost-layer calculation.
- WIP consumption uses the canonical `issueValuation`/`batchIssueCost` result. The source line's requested amount controls eligibility; the WIP journal and cost record use the inventory engine's valuation.

### 7.3 Returns and residual allocation

- Return quantity is rounded only through `quantityPrecision` (explicit, `qtyDecimals`, then UOM), never through currency rounding.
- Return net/tax is allocated by cumulative residual: for source line with original quantity Q, original net N and prior returned quantity q, the current return receives `round2(N × (q+r)/Q) − round2(N × q/Q)` (with the full quantity receiving exactly N). Tax uses the same rule.
- This makes three partial returns of a PKR 299 line sum to 299.00 exactly and permits the final return without over/under-refusing.
- Return records retain the allocated net/tax/gross per line; later corrections use the retained line values.

### 7.4 Credit balances and refunds

- Invoice/bill rows expose `balance` (open debit) and `credit` (unapplied credit) from a signed outstanding position.
- Settlement reconciliation includes `credits`; expected control is `open − credits`, not `open` alone. A paid-and-returned invoice therefore reconciles to a customer credit, not an unexplained negative.
- Refund payments linked to a return reduce `credit`; `refundedFor` is effective-dated.
- `payments.credit.allocate` reallocates a credit to another document of the same party. Reallocation is retained as dated evidence and does not duplicate cash or ledger effects.
- Settlement release/deletion remains append-only lifecycle evidence; credit applications retain their own identity and effective date.

### 7.5 Reporting dates

- An as-at ledger read contains only documents effective on or before the as-at date.
- A trial balance with `from=1 Nov`, `to=30 Nov`, `asOf=10 Nov` reports the 10 Nov historical position, not the full-month closing position.
- `report.read` returns the applied `from`, `to`, `asOf`, filters and totals so callers can reproduce the exact historical projection.

### 7.6 Precision contract

One authoritative quantity-precision function applies to master data, item editors, imports, commands, inventory, WIP, returns, POS and manufacturing:

1. explicit `quantityPrecision` wins;
2. legacy/master `qtyDecimals` next;
3. unit-of-measure default last.

Money is 2 dp at posting/value boundaries. Rates/unit costs may retain higher precision internally. Return quantities, allocations and residuals use quantity precision; return amounts and residual money use monetary precision.

### 7.7 Remaining boundary

The same rules now apply to the Core inventory/settlement paths. Native invoice posting/approval, POS sale/return/void lifecycle, manufacturing operation commands, full asset/payroll/tax lifecycle commands, settings/access/import command families and generated read contracts still require the remaining command consolidation recorded in the completion register.

## 8. Final closure command additions — 6 December 2026

The canonical catalogue now contains 48 definitions: 46 mutating commands and 2 read commands.
Additions after the second review:

| Command | Effect | Dependencies and correction | Consumers |
|---|---|---|---|
| `pos.sale.complete` | One POS sale through invoice, stock, receipt, commission and audit | Profile/till, stock availability, tender settlement/change, open period | POS checkout |
| `pos.return.create` | Line-based return with original price/tax/cost, optional refund and restock | Original posted sale, remaining line quantity, return/refund capacity | POS returns |
| `pos.sale.abort` | Abort an incomplete attempt; refuse a completed sale for governed cancellation | Logical state only before completion | POS checkout |
| `accounting.journal.update` | Edit a draft journal only | Balanced lines, draft state; posted rows immutable | Journal editor |
| `accounting.journal.cancel` | Cancel a posted journal with dependency/date checks | Journal dependencies, period, posted state | Journal register |
| `accounting.journal.delete` | Logically delete a draft/cancelled journal without identity reuse | Cancellation precedes deletion; audit retained | Journal register |
| `accounting.journal.duplicate` | Duplicate into a new draft without posting/approval evidence | Source journal; new identity | Journal register |
| `document.submit` | Submit a draft invoice/bill to the approval workflow | Kind-specific edit authority, document state | Invoice/bill editor |
| `document.delete` | Logically delete a cancelled invoice/bill | Cancellation, no linked cash/stock/return/advance | Invoice/bill register |
| `sales.order.invoice.create` | Convert a confirmed order into a draft document | Source order, party, lines, period | Order register |
| `print.template.save` | Save a versioned print template/rendering policy | Format identity, version history | Print settings |
| `import.commit` | Validate and atomically commit one CSV import batch | Type/schema/mapping, row references, period, duplicate signature, all-or-nothing apply | Import workspace, Studio/integration adapters |
| `settings.update` | Update a bounded typed settings section | Section/key whitelist, primitive values, before/after evidence | Settings forms |
| `access.role.save` | Create/revise a non-protected role | Owner protection, grants, field restrictions, limits | Roles & Access |
| `access.user.save` | Invite/revise a user and access scope | One active owner, roles, scope, limits, field restrictions | Roles & Access |
| `access.admin.delegate` | Delegate named administrative capabilities | Authorized delegator, named capabilities, reason, retained history | Roles & Access |

`npm run operation:matrix` generates the full consumer/test/page matrix and now reports zero unmapped
direct operations. The import commit, typed settings and access role/user/delegation commands close
the former gaps; none is a generic unrestricted writer. The command service evaluates and executes
under the envelope identity, not the currently selected browser persona.
