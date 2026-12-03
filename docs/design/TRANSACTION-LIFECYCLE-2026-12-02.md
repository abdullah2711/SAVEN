# Universal transaction lifecycle and dependent recalculation

Date: 2 December 2026. Status: governing frontend architecture and backend contract. Partially
implemented in the browser fixture; PostgreSQL execution remains a backend obligation.

## 1. Lifecycle states

- **Draft** — editable, no effective accounting or operational effect.
- **Submitted / pending approval** — immutable document version awaiting a decision.
- **Posted** — effective accounting and operational effects.
- **Cancelled** — invalidated erroneous transaction. The original remains visible, marked
  Cancelled, and contributes no effective balance, quantity, valuation, allocation, tax,
  commission or statistic. Internal compensating events preserve evidence.
- **Deleted** — logical deletion only after a valid cancellation or for an eligible unposted
  draft. Hidden from ordinary registers, search, selectors, reports and navigation. Original
  rows, identities, audit and relationships remain; numbers are never reused.
- **Reversed** — a linked opposing transaction for an eligible accounting event. Distinct from
  cancellation; not offered indiscriminately.

Returns, credit notes, refunds, write-offs, reclassifications and settlement adjustments are
genuine subsequent economic events. They are not cancellation of a valid original transaction.

## 2. Dependency model

Every canonical command retains a document identity, line identities, source relationships,
economic event, posting date, policy/config version, operational effects, accounting effects,
authority, settlement and correction links. The shared dependency registry classifies:

| Dependency | Examples | Correction approach |
|---|---|---|
| Accounting | journal lines, controlled accounts | linked reversal or internal compensation; period rules |
| Receivable/payable | invoice balance, allocations | recalculate open balance; preserve cash |
| Settlement | receipts, payments, advances | unallocate and retain as party funds; reallocate/refund |
| Inventory quantity | receipts, issues, transfers, counts | reverse/mark cancelled; validate subsequent availability |
| Inventory valuation | cost layers, average/FIFO pools | chronological recalculation from earliest affected movement |
| Manufacturing/WIP | consumption, output, cost allocation | recompute affected output/WIP; preserve released portions |
| Assets | acquisition, capitalization, depreciation | adjust cost/depreciation prospectively or via authorized restatement |
| Payroll/commission | approved runs, earned/collected commission | recompute affected accrual; never double-recognize |
| Tax/statutory | tax lines, authority submissions | independent correction state; never claim authority acceptance |
| External | source IDs, acknowledgements | retain external identity; correction remains internal unless connector confirms |

## 3. Cancellation rules

1. Analyse direct and indirect dependants before execution.
2. Present a business-language impact preview: affected documents, quantity/value changes,
   COGS/WIP/asset/depreciation/settlement/tax/commission effects and period restrictions.
3. Refuse cancellation when an irreversible dependency or closed-period/statutory boundary
   prevents a valid correction; provide the resolution path.
4. Preserve genuine payments. Unallocate the cancelled document and retain the cash/bank
   movement as party funds or an advance.
5. Preserve genuine returns; require them to be resolved as subsequent events.
6. Reverse inventory effects and protect availability. If reversal produces an impossible
   historical stock position, identify date/item/warehouse/quantity and stop safely.
7. Mark the original Cancelled; retain its original values, source links and audit.
8. Recalculate affected derived values from the earliest affected date through the necessary
   range, not the entire company history.

## 4. Deletion rules

- Cancellation must succeed before deletion of a posted transaction.
- Eligible drafts follow their own draft-deletion policy.
- Set a durable deleted marker; do not physically remove the source row.
- Exclude deleted records from ordinary registers, searches, selectors, reports and workflows.
- Retain the document number permanently; never reuse it.
- Deletion after cancellation creates no additional financial effect.

## 5. Reversal rules

- Reversal is a separate linked opposing journal/transaction for legitimate accounting
  correction or subsequent adjustment.
- The original remains Posted and immutable.
- Reversal date, reason, actor, source and approval are retained.
- Cancellation internally compensates where necessary but does not present itself as a
  user-facing reversal document.

## 6. Recalculation contract

The backend must identify the earliest affected transaction and all downstream calculations,
then perform one governed operation:

- stable sequencing and source IDs;
- quantity and valuation recalculation under the configured policy;
- allocation/commission/tax/WIP/asset propagation;
- period and statutory checks;
- exact decimal arithmetic;
- idempotency and optimistic/pessimistic concurrency control;
- all-or-nothing durable transaction, with previous state preserved on failure;
- bounded/progress-tracked processing for large ranges;
- retained before/after values, correction event and reconciliation evidence.

A balanced journal or a changed status is not sufficient. Subledgers and control accounts must
reconcile after correction, and unaffected transactions must not be rewritten.

## 7. Implemented frontend behaviour

- Journal cancellation removes ledger effect while retaining the register entry; deletion is
  logical; reversal creates a linked opposing journal.
- Invoice cancellation now previews settlements, stock and advance effects; preserves genuine
  payments as unallocated funds; releases advances; reverses linked stock; blocks while returns
  exist; and marks the invoice Cancelled. It no longer deletes payments or returns.
- Invoice deletion is a logical marker; deleted documents are excluded from session registers.
- WIP releases now create real stock/batch or asset/acquisition effects atomically with the
  control journal; reconciliation is calculated against posted `103004`.
- Server contracts require the dependency/recalculation engine described above.

## 8. Acceptance scenarios

Minimum retained scenarios:

1. Fictitious purchase followed by a valid sale: purchase cancelled, sale retained, stock and
   valuation corrected.
2. Incorrect historical purchase price/quantity: downstream valuations and COGS corrected.
3. Cancellation causing insufficient stock: safe refusal or guided resolution.
4. Incorrect material cost followed by manufacturing and sale: WIP/output/COGS corrected.
5. Incorrect expense allocated into WIP: source and allocations corrected.
6. Incorrect WIP release to inventory or asset: operational and accounting consequences corrected.
7. Incorrect receipt affecting commission: commission recalculated.
8. Cancelled settled invoice: genuine settlement preserved/unallocated.
9. Closed-period correction: controls enforced.
10. Repeated cancellation/deletion/reversal: no duplicate effects.
11. Logical deletion: hidden from ordinary views, history retained.
12. Reversal of eligible journal: linked opposing journal.
13. Failed downstream recalculation: no partial correction.
14. External correction: internal and external states distinguished.

The frontend now includes a shared weighted-average inventory recalculation engine
(`ui/recalc-engine.js`). Corrections include:

- impact arithmetic using corrected closing value versus the **recorded** closing value;
  a separately recalculated baseline is reported for diagnosis and cannot hide an existing
  difference;
- whole-collection previews across receipts/issues/transfers before authorization;
- deterministic business date + numeric event sequence + stable ID ordering;
- combined batch projection across the whole correction, serial ownership checks and
  refusal when a batch or serial cannot be reversed safely;
- destination-aware classification from recorded source relationships and account snapshots
  (COGS, manufacturing/WIP, inventory transfer, asset, other expense); unknown relationships
  are refused rather than guessed from prose;
- preserved original quantity/value/unit cost, correction history, effective values,
  project/location/cost-centre dimensions and source document/line relationships;
- cancellation of the original movement's own inventory/control posting plus downstream
  valuation adjustments, in one balanced journal;
- governed business dates from period state and unit-of-measure precision helpers;
- atomic refusal before effects when any stream, batch, serial or posting would fail;
- incremental output contributions against the previously effective source values, so successive
  legitimate corrections never repeat earlier financial effects;
- a dependency-closure scope that follows selected movements through production outputs,
  transfers, subsequent issues, manufacturing and COGS across items and warehouses;
- weighted-average, FIFO-layer and specific-identification issue costing from recorded layers;
- idempotent journal creation with a content fingerprint; a reused correction identity replays
  only the same payload and is refused for a conflicting payload.

Canonical commands now include:

- `recalculateInventory` — period validation, atomic rollback, idempotent replay and an
  explicit external-correction path that retains the external reference and posts only in the
  open period;
- `recalculateAssetDepreciationRange` — date-aware multi-period charges across additions,
  revaluation, impairment, disposal and prior charges, with closed-period restrictions and an
  explicit external historical authority; `recalculateAssetDepreciation` and `adjustAssetCost`
  retain linked single-event corrections;
- `recalculateCommission`, `accrueCommissionForInvoice`, `settleCommissionsForPayment`,
  `recoverCommissionForReturn`, `reverseCommissionForSource` and
  `reverseCommissionsForPayment` — commission accrual, settlement, return recovery and
  cancellation recovery with capped amounts and external-agent ownership;
- `recalculateWipRelease` — linked correction of inventory or asset WIP releases, then shared
  dependency recalculation of downstream issues, transfers, manufacturing and COGS;
- `cancelPaymentRecord` and `deletePaymentRecord` — cancellation and logical deletion that keep
  allocations and audit, with linked commission recovery.

Production, WIP and transfer propagation now use explicit cost links. A corrected material
issue updates the linked production output, and a corrected transfer-out updates its
transfer-in counterpart. Asset and commission corrections retain their own linked journals.

Retained tests cover exact debit/credit direction, control-account reconciliation, recorded
versus baseline arithmetic, dimensions and source-line retention, combined batch and serial
operations, canonical idempotency/atomicity/period rules, successive corrections, cross-item and
cross-warehouse dependency closure, FIFO/specific identification, multi-stage manufacturing,
transfer pairs, multi-period asset cost/depreciation, payment cancellation/logical deletion and
commission accrual/settlement/recovery.

The WIP release register now exposes a correction editor. Inventory, invoice, payment, POS
transaction and journal registers page 50 rows at a time with an explicit range, total and page
count; the inventory ledger exposes optional columns. A single topbar print action uses the
retained print layout for the current view. Payments, payroll runs, leave requests,
reconciliations, orders and Drive files retain logical deletion markers instead of physical
source-record removal.

Still outstanding: live external/statutory connectors and credentials, complete form/register
customisation beyond the implemented column controls, pagination for the remaining specialist
registers and production PostgreSQL concurrency, bounded-processing and migration evidence.
These are not claimed complete.

## Studio-originated transactions and release migration (4 December 2026)

- A Studio record that has produced a Core transaction retains the Core reference and locks the
  mapped financial fields and their calculated dependencies. The lock is visible in the record form
  and enforced by record updates, workflow transitions and deletion.
- Corrections must use the Core cancellation, return, reversal or replacement path. The Studio record
  remains historically traceable; issuing a replacement Studio record is a separate action.
- A command preview must use the same authoritative operation and be revalidated after any material
  state change. Settlement allocations are checked collectively.
- Release upgrades validate existing records against the target definition. Incompatible mandatory
  fields, types, uniqueness, references, workflow states or roles block activation until an explicit
  migration mapping is supplied. Refusal preserves the prior release and operational data.
- Automation actions create retained notifications or queue integration payloads. Failed actions
  retain attempts and may be retried idempotently; production scheduling and external delivery remain
  backend responsibilities.
