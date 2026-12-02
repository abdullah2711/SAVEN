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

- impact arithmetic using corrected closing value versus original closing value;
- whole-collection previews across receipts/issues/transfers before authorization;
- deterministic date + numeric sequence + stable ID ordering;
- batch-level eligibility (consumed batches block unsafe receipt cancellation);
- destination-aware issue classification (COGS, WIP, manufacturing, inventory transfer,
  asset, other expense) rather than treating every issue as COGS;
- preserved original quantity/value/unit cost plus correction history and effective values;
- balanced inventory/destination valuation adjustment journals;
- governed business dates from period state;
- atomic refusal before effects when any stream or batch would become negative.

Retained tests cover arithmetic, whole-collection interaction, destination classification,
batch refusal, posting balance, preservation and deterministic same-date ordering.

Still outstanding: manufacturing multi-stage cost roll-up through positive output movements,
asset/depreciation and commission propagation, FIFO/specific-identification policies,
closed-period correction and external correction workflows. These are not claimed complete.
