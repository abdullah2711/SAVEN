# Frontend completion audit and module plan — 29 November 2026

**Scope:** the fixture frontend in `docs/design/save` on branch
`opencode/design-theme-v1`. This is a design/logic build, not a backend release.

This document records the agreed basic UI rules, the current audit of accounting, tax,
items/inventory, assets and manufacturing, and the exact plan for the missing buying,
selling, HRM and batch-tracking work. It is the working contract for the completion
phase.

## 1. Basic UI rules already agreed

These apply to every module and every register. A screen that breaks them is incomplete.

1. **A register row opens its source document or its form.** No dead rows. If a row is a
   derived line with no document, it opens a read-only record that says so.
2. **Register and form are separate pages.** A row opens the form; save/cancel returns
   to that register. The form is never an inline row editor.
3. **Every form has a status in its header.** At minimum: New, Draft, Pending approval,
   Posted/Posted? (module-specific), Cancelled, Deleted. The badge is visible.
4. **Print is a separate header icon.** The three-dot menu contains only document
   actions. Print is never buried inside the menu.
5. **The three-dot menu contains only valid actions for the current status.** New/draft:
   save draft, submit, submit for approval, cancel entry. Posted: cancel. Cancelled:
   delete. Approval: approve & post or cancel.
6. **Delete is only after cancellation.** The row stays in the register while cancelled;
   the audit log remains after delete. Numbers are never reused.
7. **A posted document is read-only.** Cancel keeps it in the register without effect;
   corrections are linked vouchers/reversals, not silent edits.
8. **Linked documents must be handled first.** A payment, inventory movement, return or
   advance linked to an invoice/bill is listed before cancellation and removed only after
   explicit confirmation. Shared payments stop the process until the allocation is
   corrected.
9. **Control accounts need a party/sub-account.** Tax control lines are posted only
   through Tax → Tax entry. The general journal blocks them.
10. **Prices are tax-exclusive.** Tax is added; there is no inclusive-price mode.
11. **Every line that represents a real item must have an item.** No free-text invoice or
    bill line. Description-only lines are not allowed in the item-based sales/purchase
    document form.
12. **Money is decimal, two places.** Dates are ISO in data and short in tables.
13. **No dead actions and no placeholder-only pages.** A planned page must say planned,
    name the missing contract and not pretend to save.
14. **Every destructive action has a reason/audit record.** At minimum action, actor,
    timestamp, document ID and detail.
15. **The chart is six digits.** Account forms require six digits. No four-digit aliases
    in active code.
16. **Items are the shared master.** Accounting, inventory, buying, selling, POS and
    manufacturing use the same item ID. Quantity and valuation live in inventory.

## 2. Current implementation audit

### 2.1 Accounting

| Area | State | Gaps / risks |
|---|---|---|
| Dashboard, GL, journals, trial balance, statements | Built fixture UI | No real posting; journal cancellation/deletion is session-only; no period snapshots |
| Parties | Built | No full customer/supplier credit control; statements are derived, not open-item ageing |
| Cash/bank | Built | No statement import/matching, no FX, no cheque clearing |
| Payments/receipts | Built | Partial/multiple allocation works; cancellation removes effect only in session; no payment approval workflow |
| Sales invoices/bills | Built | Item is now required; status/payment/inventory columns added; fixture documents read-only; no order conversion yet |
| Chart | Built, 40 six-digit accounts | Production migration not done; group catalogue and control flags are demo-level |
| Opening/recurring | Built setup forms | Preview only; no real import or scheduler |
| Period close | Built UI | Checklist/lock is a session switch; no immutable close snapshot |

### 2.2 Tax

| Area | State | Gaps |
|---|---|---|
| Rules/authorities/defaults | Built | No jurisdiction packs, no rate tables by date beyond basic effective dates, no authority filing adapter |
| Tax ledger/parties | Built | Only posted vouchers appear; no period snapshot/return workpaper |
| Tax entry | Built status workflow | No server approval identity, no real GL posting, no final sales receivable/refund flow |
| Closings | Built sales/final/income/withholding | No filing evidence upload, no period lock, no annual carry-forward |
| Audit | Session `TAX_AUDIT` | Not server-persisted; no export/retention policy |

### 2.3 Items and inventory

| Area | State | Gaps |
|---|---|---|
| Item master | Basic | Only 4 demo items; no UOM conversions, variants, images, barcode history, item-specific tax/account defaults beyond simple fields, no batch policy, no serial policy |
| Item groups | Basic | No group hierarchy or group-level defaults beyond item account rules |
| Warehouses | Built | No bins/zone-level balances, no negative-stock enforcement |
| Inventory ledger | Built | New entry form and invoice-linked partial movements exist; no transfer costing beyond average, no batch/lot selection |
| Balances/valuation | Built | Average cost only; no FIFO layers, landed cost, NRV, revaluation, negative-stock guard |
| Counts/adjustments | Basic | Count sheet UI is generic; no variance approval/evidence trail |
| Reorder | Basic | No lead-time/order policy or purchase-order generation |
| **Batches** | **Missing** | No purchase batch, expiry, remaining quantity, FIFO/FEFO issue or batch traceability. This is a P0 gap. |

### 2.4 Assets

| Area | State | Gaps |
|---|---|---|
| Register/categories | Built fixture | Depreciation is illustrative; no real schedules, component accounting, revaluation/impairment postings, custody, insurance or disposal approval |
| Acquisition/CWIP | Built fixture | No supplier bill link/vendor reconciliation beyond demo |
| Transfers/disposals | Built fixture | No gain/loss posting, no linked payment/receipt, no asset audit trail |
| Reports | Basic | No asset movement schedule, depreciation forecast, tax vs book, impairment sensitivity |

### 2.5 Manufacturing

| Area | State | Gaps |
|---|---|---|
| BOM/routing/work centres | Built fixture | No version/approval; no yield/scrap controls beyond demo |
| Work orders | Built fixture | No material issue/reservation, batch consumption, output batch, cost absorption, WIP reconciliation |
| Costing | Basic | No actual vs standard, labour/overhead absorption, expense-account transfer to production batch |
| Subcontracting | Page/fixture | No supplier flow, no material sent/received reconciliation |
| **Batch traceability** | **Missing** | Manufacturing must always consume/produce batches. |

### 2.6 Selling and buying

| Area | State | Notes |
|---|---|---|
| Quotations and RFQs | Built session module | Draft/sent/accepted/closed/cancelled; convert accepted quote or closed RFQ to an order |
| Sales and purchase orders | Built session module | Confirmed orders, partial fulfilment, partial invoicing, cancellation guards |
| Order → invoice/bill | Built | Creates a draft in the Accounting invoice/bill form for review and posting |
| Order → delivery/receipt | Built | Issues or receives stock; batch-aware; partial quantities; updates fulfilment |
| Order registers | Built | Row opens the document; invoice and fulfilment status shown |
| Durable order persistence | Not present | Session fixtures only; the server contract is still required |

### 2.7 HRM and payroll

| Area | State | Notes |
|---|---|---|
| Employees | Built session module | Master data, department, manager, join/separation, bank and salary |
| Contracts | Built | Versioned dates, structure, leave entitlement, benefits and description |
| Pay structures | Built | Fixed, percent, attendance, units and safe custom formulas |
| Leave | Built | Types, entitlement, overlap guard, submit, approve, reject, cancel, delete |
| Payroll | Built | Draft → calculated → approved → paid; payslips from active contracts |
| Payslips and benefits | Built | Earnings, deductions, gross/net; dated contract benefits |
| Statutory payroll | Not claimed | No country pack, filing or statutory correctness claim |

### 2.8 Assets and manufacturing depth

| Area | State | Notes |
|---|---|---|
| Asset register | Built | Serial, supplier, purchase document, warranty, insurance, condition, custodian and history |
| Depreciation | Built | Monthly charge guarded once per period; updates accumulated depreciation and event history |
| Impairment, transfer, disposal | Built | Validation, residual guard, gain/loss, transfer history and disposal lock |
| Asset controls | Partial | No general-ledger posting, component accounting or approval identity |
| BOM/routing | Built | Multi-line components and operations; no destructive single-line overwrite |
| Work orders | Built | Release, guarded material issue, batch output, close; material and absorbed cost |
| Cost absorption | Built | Expense account, amount and reason move into production cost |
| Subcontracting | Built | Send components, receive finished item into a batch, close |
| Manufacturing controls | Partial | No GL/WIP journal, capacity scheduling or approval identity |

### 2.9 Missing modules

| Module | Current state | Required minimum |
|---|---|---|
| Selling | Not in page map | Customers, quotations, sales orders, order lines, confirmation, partial fulfilment, conversion to invoice, cancellation/audit |
| Buying | Not in page map | Suppliers, RFQs, purchase orders, confirmation, receipts, conversion to bill, partial fulfilment, cancellation/audit |
| HRM/People | Pages planned | Employees, contracts, positions, pay structures, pay components, payroll runs, payslips, benefits, leave types/balances/requests, attendance, separation, reports |
| POS | Planned | Till/shift, checkout, tenders, discounts, returns, cash counts, profiles |
| Finance/Reports/Drive/Apps/AI | Mixed | Broader later scope; must not be described as complete |

## 3. New module data models

### 3.1 Item and batch model

```
item:
  id, code, name, type (stock|service), group, base_uom, purchase_uom, sales_uom,
  uom_conversions[], barcode, description, status,
  income_account, expense_account, inventory_account, cogs_account,
  sales_tax_rule, purchase_tax_rule,
  batch_policy (none|optional|required), serial_policy (none|optional|required),
  costing_method (average|fifo|specific), reorder_point, reorder_qty, lead_time,
  preferred_supplier, status, created/updated audit
```

```
inventory_batch:
  id, item, warehouse, source_document (bill/receipt/production),
  supplier/customer, received_date, expiry_date,
  original_qty, remaining_qty, unit_cost, status (open|depleted|expired|blocked),
  parent_batch (split/repack), notes, audit
```

Rules:

- Enabling batch tracking on an item with existing stock creates **one opening batch**
  for the existing quantity and value. Future purchases create new batches.
- Disabling batch tracking keeps historical batches but hides batch selection; existing
  quantity remains traceable. Re-enabling does not invent history.
- Manufacturing always requires batches for raw materials and finished output.
- Sales/inventory issues select batches by FIFO/FEFO when required; the selected batch
  is stored on the movement and invoice line.
- A batch cannot be deleted while it has remaining quantity or movement history.
- Expired/blocked batches cannot be issued without an explicit override reason.

### 3.2 Selling and buying

```
quotation / rfq:
  id, type (quote|rfq), party, date, valid_until, currency, lines, status
  (draft|sent|accepted|rejected|expired|cancelled), notes, audit

sales_order / purchase_order:
  id, party, date, due_date, reference, lines (item, qty, price, discount, tax,
  warehouse, required_date), status (draft|confirmed|partially_fulfilled|fulfilled|
  closed|cancelled), source_quote, notes, audit

order_fulfilment:
  id, order, date, warehouse, lines (item, qty, batch), status,
  invoice/bill reference, audit
```

Conversion rules:

- Quotation → order keeps lines and prices; accepted quote only.
- Order → invoice/bill only for confirmed lines; partial invoicing allowed; quantity
  cannot exceed ordered-minus-invoiced.
- Order → receipt/delivery creates inventory movement; partial receipts/issues allowed.
- Cancel/delete follows the same cancel-before-delete and linked-document rules.
- Price/tax recalculated at invoice time only with an explicit reason; otherwise copied
  from the order.

### 3.3 HRM/payroll

```
employee: id, code, name, CNIC/ID, contact, address, department, position,
  manager, join_date, separation_date, status, bank details, cost centre,
  photo/notes, audit

contract: employee, version, start/end, salary structure, pay frequency,
  currency, probation, notice, leave entitlement, benefits[], description,
  status (draft|active|ended|cancelled), audit

salary_structure: name, components[], effective dates, status
pay_component: code, name, type (earning|deduction|benefit|employer contribution),
  calculation (fixed|percent|formula|attendance|units), taxable, account,
  formula/limits, sequence
payroll_run: period, structure, status (draft|calculated|approved|paid|cancelled),
  totals, journal/audit links
payslip: run, employee, earnings[], deductions[], employer contributions[],
  gross, net, payment reference, status
leave_type: name, annual entitlement, carry-forward, approval policy
leave_request: employee, type, from, to, days, reason, status (draft|submitted|
  approved|rejected|cancelled), approver, audit
attendance: employee, date, in/out, hours, source, status
benefit: employee/contract, type, amount/rate, effective dates, status
```

Custom salary rules must be versioned and evaluated server-side in the real build.
The fixture can show fixed/percent/attendance/units rules.

### 3.4 Manufacturing extensions

```
production_order:
  id, item, bom_version, routing_version, qty, warehouse, due, status,
  material_issues[] (item, batch, qty, cost), operations[] (centre, time, cost),
  absorbed_costs[] (expense account, amount, reason), output_batches[],
  scrap/rework, actual_cost, standard_cost, variance, audit
```

- Material issues consume selected batches.
- Output creates a new batch with accumulated material + labour + absorbed cost.
- Expense absorption moves cost from a chosen expense account to WIP/production batch.
- Closing a production order reconciles WIP and posts the finished batch value.

## 4. Delivery sequence

### Phase A — correctness first (P0)

1. Require an item on every invoice/bill line; validate account, quantity, price, tax
   rate, dates, party and tax authority.
2. Complete invoice/bill linked cancellation, payment guards, status columns and
   print/menu pattern.
3. Fix every dead register row and form action; no fixture row should pretend to open.
4. Add a shared audit log for invoice/bill/payment/stock actions.
5. Inventory ledger: batch-aware stock movements, negative-stock policy, movement
   reversal, count/adjustment approval.

### Phase B — items and batches (P1)

1. Expand item model and form: type, UOM conversions, batch/serial policy, accounts,
   tax defaults, reorder/lead time.
2. Batch register and batch selection in receipts/issues; opening batch on enable.
3. Purchase batch report and expiry/blocked controls.
4. Item dashboard/status and on-hand by warehouse/batch.

### Phase C — selling and buying (P1)

1. Quotations/RFQs and orders, with statuses and audit.
2. Order confirmation and partial fulfilment.
3. Convert to invoice/bill, receipt/delivery, with quantity guards.
4. Order cancellation/linked-document rules.

### Phase D — HRM (P1/P2)

1. Employees, contracts and org structure.
2. Pay structures/components, effective dates and custom rules.
3. Leave types/balances/requests/approval.
4. Payroll run calculation, payslips, payment and journal preview.
5. Separation and reports.

### Phase E — assets and manufacturing depth (P2)

1. Asset schedules, component accounting, revaluation/impairment, custody and disposal
   linking to payments.
2. Production material issues/reservations, batch consumption/output, cost absorption,
   WIP reconciliation, scrap/rework and actual-vs-standard.

### Phase F — POS, finance, drive, apps, AI (later)

Do not claim these are complete before their own contracts and tests.

## 5. Verification gates (five passes)

Every phase must pass all five before it is called complete:

1. **Static:** every JS file parses; no duplicate function names; all route IDs exist.
2. **Data:** fixtures balance; every control/subledger reconciles; no orphan links.
3. **Workflow:** create → draft → submit/approve → post → cancel → delete; invalid
   transitions rejected; linked documents handled.
4. **UI/accessibility:** every register row opens; every form has status, print icon and
   valid menu; keyboard focus, labels and errors work; no dead buttons.
5. **Regression:** full page smoke, tax/invoice/payment/inventory scenario, generated
   docs and plan validation.

## 6. Current P0 fixes applied in this increment

- Invoice/bill line must have a valid item; free-text lines are rejected.
- Invoice/bill date and due-date ordering checked.
- Line quantity, price, tax rate and account validated.
- Inventory issues are blocked when the requested quantity exceeds stock on hand.
- Invoice/bill header has a separate print icon and three-dot menu.
- Session documents have cancel/delete; fixture documents stay read-only.
- Linked payment/stock/return/advance prompt and cleanup implemented.
- Duplicate full payment blocked; payment form only offers open balances.
- Document, payment/receipt and inventory status columns added; services show N/A.
- Inventory recording moved to Inventory → Inventory ledger; partial invoice-linked
  movements and a manual new-entry form exist.
- Shared stock-movement ledger used by invoices and Inventory.
- Shared posting-period state: locked periods block invoices, bills, payments, returns,
  journals and stock, and the fixture business date is 30 November 2026.
- Invoice/bill workflow now has a real draft save and a separate post action; posted
  documents are read-only.
- Credit-hold parties, customer credit limits and duplicate supplier invoice numbers are
  checked before posting.
- Tax rule rates/dates are validated, invoice tax defaults respect effective dates,
  withholding is bounded, and a tax decrease cannot overdraw its control balance.
- Payments open items are net of returns, so a returned invoice cannot be paid twice.
- Cancelling an invoice reverses batch quantities before removing linked movements.
- Purchase/production batch model: optional or required per item, opening batches for
  existing stock, FIFO/FEFO issue allocation, batch register, expiry and blocked status,
  and batch references on every movement. Seeded stock no longer starts negative.
- Invoice/bill activity and inventory movement audit logs are shown in their registers.
- Journal submit now validates the draft and adds a posted session journal; cancelled/deleted
  journals are excluded from the accounting trial/COA/statements data source.
- Fixed the asset dashboard header/row column mismatch found during the audit.
- Return-register rows open their return; inventory-ledger rows open a read-only movement record.
- Cancelled payments no longer settle invoices; cancelled/draft invoices are excluded from
  tax entries, revenue and payment open-item lists.
- COA/trial/statements now use the live account list; the chart editor enforces six digits.
- Inventory adjustment form repaired; stock checks are warehouse-specific; transfers
  block the same source and destination and insufficient stock.

## 7. Open decisions needed from the owner

1. Should invoice/bill lines allow a free-text service description with no item, or is
   every line always an item? Current answer: item required.
2. Batch policy default for new items: none, optional or required?
3. When batch tracking is turned off with open batches, should issue selection be hidden
   and history retained? Current plan: retained, hidden.
4. Costing method default: average or FIFO? Batch tracking suggests FIFO/FEFO option.
5. Order → invoice pricing: copy order price or reprice at invoice? Current plan: copy,
   with an explicit override reason.
6. Payroll: which components are statutory vs configurable? No statutory claims without
   a country pack.
7. Asset capitalization threshold and depreciation conventions.
8. Which HRM data is confidential and who may see salary/contract data?

Until these are answered, the UI must label them as configurable policy, not statutory
behavior.
