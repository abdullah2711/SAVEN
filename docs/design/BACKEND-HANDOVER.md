# SAVEN frontend → backend handover specification

**Status:** integration contract for the frontend in `docs/design/save`. The frontend is a
browser-session implementation; this document defines the authoritative behaviour the
backend and database must provide. It is the single functional reference for the modules
present in the active rail. Where the frontend is a fixture, the rule below is the target,
not evidence that persistence exists.

**Scope of this contract:** implemented frontend modules — Accounting, Tax,
Inventory/Items/Batches, Selling, Buying, Assets, Manufacturing, HR/Payroll, POS,
Settings/Roles/Access, Approvals, Administration and the report library. Projects, CRM, Finance, Drive,
Apps, Assistant, Admin, Subscription, Commerce, Operator, Offline and Design remain
planned destinations and are not represented as implemented here.

---

## 1. Non-negotiable system rules

1. Every record belongs to a `company_id` and `branch_id`; every query is scoped before
   count, total, export or search.
2. Money is stored as integer minor units (2 decimals) and JSON/API values are decimal
   strings. Quantities are scaled integers with an explicit UOM; no binary floating point
   in financial calculations.
3. Dates are ISO `YYYY-MM-DD`. Documents use the company/branch business date, not the
   browser clock.
4. Every command has an idempotency key. Repeating the same key and payload returns the
   original result; reusing it with different intent is an error.
5. Posted documents are immutable. Corrections are cancellations, returns, credit notes,
   reversals or replacement documents with retained links.
6. Numbers are allocated from a per-company/type/year series when the document is saved
   or posted as configured. A number is never reused, including after cancellation or
   deletion.
7. Every destructive or financial action writes an audit event with actor, timestamp,
   company/branch, document ID, action, before/after state, reason and correlation ID.
8. Period locks block posting, cancellation, stock and tax effects for their date range.
9. Forms and APIs share the same validations. Hiding a button is not authorization.
10. No document may silently change another document's amount, stock or tax. All links
    are explicit and visible on both records.

## 2. Common document envelope

```text
id                 immutable UUID/ULID
number             human series, unique per company/type/year
company_id, branch_id
kind               journal | invoice | bill | return | payment | advance | quotation |
                   rfq | sales_order | purchase_order | delivery | goods_receipt |
                   tax_voucher | payroll_run | payslip | asset | work_order | ...
status             module lifecycle (section 3)
date, due_date/valid_until
party_id           where applicable
currency, exchange_rate
source_type/id     conversion source
revision           optimistic version
created_at/by, updated_at/by
submitted_at/by, posted_at/by, cancelled_at/by
cancel_reason
totals             net, tax, gross, withheld, paid, balance (minor units)
```

`document_link`: `from_type/id/line`, `to_type/id/line`, `link_type`, quantity/amount,
state (`draft|reserved|posted|cancelled|reversed`). A link is created for every
conversion: quotation→order, order→invoice/bill, order→delivery/receipt,
delivery→invoice, invoice→return/credit, return→stock, payroll→payment/journal.

`audit_event` and `outbox_event` are append-only. `outbox_event` is written in the same
transaction as the financial effect.

## 3. Lifecycles and allowed transitions

| Document | States and transitions | Delete/cancel |
|---|---|---|
| Journal | draft → submitted → pending approval → posted; returned/rejected; cancelled | Cancel only removes ledger effect; delete only after cancellation; both retained |
| Invoice/bill | draft → pending approval → posted; cancelled | Posted immutable; cancel after linked documents handled; delete after cancel |
| Return/credit | draft → posted; cancelled | Cannot exceed original line or unpaid balance; original remains |
| Payment/receipt | draft → posted; cancelled | Cancelled payment releases allocations, retains source |
| Quotation | draft → sent → accepted/rejected/expired; converted/cancelled | Sent quote read-only except status actions |
| RFQ | draft → sent → responses received → closed/awarded; cancelled | Response-award creates PO and closes RFQ |
| Order | draft → confirmed → partly fulfilled/fulfilled → closed; cancelled | Confirm freezes prices; delivery and billing independent |
| Delivery/GRN | draft → posted → invoiced; reversed/cancelled | Reversal only before downstream invoice/bill |
| Batch | open → depleted/expired/blocked; recalled | Never delete with movement or remaining quantity |
| Work order | planned → released → in progress → produced → closed; cancelled | Material/output effects retained |
| Asset | acquired → in service → impaired/revalued/transferred → disposed/cancelled | Lifecycle documents, not status edits |
| Employee | draft → active → on leave/suspended → separated | Retain history |
| Contract | draft → active → ended/cancelled; versioned | Active edits create a new version |
| Leave | draft → submitted → approved/rejected; cancelled | Approval rechecks entitlement and overlap |
| Payroll | draft → calculated → pending approval → approved → paid; reversed/cancelled | Paid/approved immutable |
| Tax voucher | draft → pending → posted; cancelled | Deleting only after cancellation; tax ledger excludes drafts |

## 4. Roles, permissions, approvals and access

### Permission catalogue

`accounting.view`, `journal.draft`, `journal.post`, `journal.approve`, `sales`,
`purchases`, `payments`, `inventory`, `inventory.post`, `inventory.approve`, `tax`,
`assets`, `manufacturing`, `people.view`, `people.manage`, `roles.manage`,
`settings.manage`, `reports.view`, `reports.export`, `periods.manage`, `audit.view`.

A role has `id`, `name`, `description`, `permissions[]`, `scope` (companies/branches/
accounts/items/warehouses), `max_amount_minor`, `requires_independent_review`, and
`protected`. The owner role is immutable with exactly one active holder and cannot be
renamed, deleted, duplicated or granted to a second active person. Custom names grant
nothing beyond explicit permissions.

### Approval policy

Configurable fields: review threshold (amount), self-approval (`not permitted`, `below
threshold`, `with reason`), period lock policy, reopen authority, closed-period posting,
correction route. Frontend settings store this session policy; backend must version it by
effective date and re-evaluate at submission, approval and posting. An approver cannot be
the preparer. Pending, returned, rejected and approved are distinct durable states.

### Approval visibility

The approvals queue returns pending/returned items across journals, invoices/bills and
tax vouchers, with type, source number, party, amount, age and link. Counts are scoped to
the actor. Opening a row opens the exact source; approve/reject/return actions recheck the
payload digest and current authority.

## 5. Accounting

### Journals

Fields: date, reference, narrative, subtype, location, project, cost centre, lines
(account, debit, credit, party/sub-account, project, cost centre), evidence.

Validation: 2–200 lines; each line one positive side; balanced; active accounts; control
accounts require a party/sub-account; tax control accounts cannot be used in general
journals; date in an open, unlocked period; evidence clean and retained; amount within
range; no cross-company/branch account. Posted journals are immutable.

Posting: one journal header + lines, audit + outbox atomically. Cancellation sets no
ledger effect but retains the register record. Reversal creates a linked opposite journal.

### Ledger, trial balance, statements

Only posted journals contribute. Opening balances are the sum of entries before the
from-date. Trial debit/credit must agree. Statements classify every account exactly once
(asset, liability, equity, income, expense); an unclassified account blocks statements.
Exports apply the same scopes and filters as the screen.

### Chart of accounts

Six-digit code; class/group/head; active/archive. Archiving an account with history is
blocked until a reviewed reclassification/migration. New accounts appear immediately in
journals, COA, trial and statements.

### Opening/recurring/period close

Opening domains: receivables, payables, inventory, fixed assets, WIP, tax. Each has a
cutoff, reconciliation and evidence. Recurring journals are versioned schedules with
preview and approval; they never post silently. Period close requires checklist,
sign-off, trial/control reconciliation and an immutable lock snapshot.

## 6. Parties and credit control

Fields: code, name, type (customer/supplier/both), group, terms, credit limit, status
(active/hold/archived), tax ID, contacts, addresses, bank details, projects/locations.

Rules: party code unique; hold blocks new posted invoices/payments; customer credit limit
is checked at posting/confirmation according to policy; supplier invoice reference is
unique per supplier/company; party statement and ageing derive from open documents, not
synthetic spread. A party with history cannot be deleted.

## 7. Tax

Tax rule: code, name, nature (`output|input|withholding_income|withholding_sales|
advance_income|advance_sales`), rate 0–100, price basis `exclusive`, effective from/to,
scope (all/groups/items), projects/locations, active/archive, override allowed.

Tax entry voucher has exactly three types: adjustment (all six natures, increase/decrease,
party/sub-account, authority, offset, reason), withholding payment (bank/cash), closing
(sales return, final sales payment, income tax). Statuses draft/pending/posted/cancelled/
deleted; only posted affects the tax ledger and controls. Filed-on is separate from
effective period-end; future dates and filed-on before period-end are rejected. Decreases
cannot overdraw a control. Withholding cannot exceed the document total. Controls:
output `202001`, input `104001`, final sales payable `202006`, final receivable `102006`;
each authority/party is a sub-account of the control. Tax ledger and control balances must
reconcile.

## 8. Items, inventory and batches

Item: code, barcode, name, group, type (stock/service), base/purchase/sales UOM and
conversions, income/expense/inventory/COGS accounts, sales/purchase tax defaults, batch
policy (`none|optional|required`), batch method (`fifo|fefo`), serial policy, costing
method, reorder point/quantity, lead time, preferred supplier, status, description.

Validation: unique code/barcode; tracked/service consistent; prices ≥ 0; reorder/lead ≥ 0;
batch policy only for tracked items; archived items cannot be used on new lines but
history remains.

Stock movement: receipt/issue/transfer/adjustment/count/return/production/revaluation;
item, warehouse, quantity, unit cost, value, source document/line, batch, project,
location, reason, actor. Negative stock is rejected by policy; warehouse-specific
availability is required. Transfers preserve value and cannot use the same source/
destination. Adjustments/counts require reason and approval per policy.

Batch: id/batch number, item, warehouse, source type/id/line, supplier/customer, received/
manufacture/expiry, original/remaining/reserved quantity, unit cost, status, parent batch,
supplier batch, notes. Enabling tracking on an item with stock creates one opening batch
per item/warehouse at weighted-average cost after preview/audit; disabling hides selection
but keeps history. FIFO/FEFO allocation is two-phase (validate all, then commit).
Expired/blocked/quarantined batches cannot issue without an explicit override + reason.
`sum(batch.remaining)` must equal stock for tracked items/warehouses.

Value adjustment: dated positive/negative value change with reason, no quantity change;
average cost/value update; no GL posting in the fixture, but backend must post inventory
to the adjustment/expense account.

## 9. Selling and buying

Quotation/RFQ: party, date, valid-until, currency, reference, description, lines.
RFQ additionally invites suppliers and accepts one response per supplier per round.
Response: supplier, date, validity, lead time, line prices/tax, notes, attachment.
Award creates a PO from the response and rejects other responses; RFQ closes.

Order: party, date, due, currency, warehouse, ship-to/bill-to, reference, description,
source quote/response. Lines: item, description, qty, UOM, price, discount, tax rule/rate,
account, project, cost centre, warehouse, required date, fulfilled/invoiced/reserved/
cancelled quantities. Confirm only draft; delivery and billing are independent. Partial
delivery and partial invoicing are supported through per-line quantities and links.

Invoice/bill: lines require valid item, active account, qty > 0, price ≥ 0, tax 0–100,
valid dates. Tax-exclusive arithmetic. Posting checks party hold, credit limit, duplicate
supplier reference, period lock and credit approval. Invoice cancellation releases order
reservations; order cancellation requires no posted downstream links.

Delivery/GRN: header order/date/warehouse/party/carrier/tracking; lines with order line,
item, qty, batch, serials, inspection status. Posting writes stock movements atomically;
batch picks are stored. Reversal only before invoicing; after invoicing use returns.

Returns/credits: line-level, capped at original qty/net/tax; tax and revenue/expense and
control accounts reverse; original remains visible; paid amounts require refund/advance
workflow.

## 10. Assets

Asset: code, name, category, serial/tag, supplier, purchase document, acquisition date,
available-for-use date, cost, residual, life/method, cost/accumulated/expense accounts,
location, custodian, warranty, insurance, condition, status, notes.

Category: method (`straight line|reducing balance`), rate/life, accounts. Depreciation:
straight line on actual days or reducing balance, never below residual; monthly run is a
first-class document with period, preview, approval, posting and duplicate-run guard.
Acquisition posts asset cost / payable/bank. Depreciation posts expense / accumulated.
Impairment/revaluation posts expense/reserve. Transfer changes custody/location with
history. Disposal derecognises cost and accumulated, records proceeds, gain/loss and
buyer/payment; partial disposal and cancellation follow policy. No direct edit of
accumulated depreciation after posting.

## 11. Manufacturing

BOM version: finished item, output qty/UOM, components (item, qty, yield/scrap, batch
policy), operations (work centre, setup/run minutes, cost rate), effective dates,
active/approval. Validate tracked items, positive quantities, no cycles, version
immutability after use. Routing derives from operations.

Work order: item, BOM/routing version, planned qty, warehouse, due, status. Material issue
document per component/batch; production receipt per output batch; absorbed cost document
(expense account, amount, reason); scrap/rework document (qty, reason, account, batch);
subcontract document (supplier, component/finished item, sent/received/returned, service
cost, batch).

Cost: material = issued component qty × actual/average cost; labour = operation minutes ×
work-centre rate scaled to output; absorbed cost; WIP = material + labour + overhead −
finished transfers; output batch unit cost = accumulated cost / produced qty. Standard
cost by BOM version; variance split material price/usage, labour rate/efficiency,
overhead. Close only when produced + scrapped = ordered or short-close reason with
authority.

## 11A. Point of sale

POS profile: code, name, warehouse, cash account, card account, active. Till session:
profile, opened/closed timestamps, opening float, cash/card totals, counted cash, variance,
status. Sale: profile, till, date, receipt reference, lines (item, qty, price, discount,
tax), net/tax/gross, tender lines (cash/card/account/amount), change, status, linked
invoice/payment. Return: original sale/line, qty, refund net/tax, reason, stock receipt.
Discount rule: code, name, percent/fixed, scope, active. Cash count: till, expected,
counted, variance, reason.

Checkout rules: item active and available at the profile warehouse; quantity > 0;
batch-tracked items allocate FIFO/FEFO; price ≥ 0; discount within policy; tax from the
item/rule; tender must cover the gross before completion (no credit sale in the fixture);
till must be open; date must be in an open period. Completion creates a posted invoice,
a receipt allocated to it, and the stock issue atomically. Returns are line-capped,
receive stock back into a batch and refund from the till; the target backend must also
create a credit note/refund settlement rather than only a POS record. Cash counts never
change the ledger; closing a till records variance and requires a supervisor reason when
non-zero.

## 12. HR and payroll

Employee: code, name, legal name, ID/CNIC, contacts, address, department, position,
manager, join/probation/separation, status, bank, tax ID, salary reference, cost centre,
documents, notes. Guard manager cycles, separation consistency, unique code/email.

Contract: employee, version, parent version, start/end, type, salary package, frequency,
currency, structure version, leave policy, probation/notice, benefits, description,
status. One active contract per employee/date; active edits create a new version; payroll
uses contract salary, not employee reference.

Pay structure/component: versioned, effective dates, status. Component: type (earning/
deduction/employer contribution/benefit), calculation (fixed/percent/attendance/units/
formula/proration), base, rate/amount/units, formula, taxable, account, sequence,
minimum/maximum, rounding. Formula variables limited to salary/basic/gross/days/units/
rate; parser rejects unknown variables, cycles, division by zero and out-of-range results.

Leave type: annual days, accrual, carry-forward max, paid, approval policy, notice,
max consecutive. Leave balance: employee/type/year, entitlement/accrued/used/pending/
carried/adjustment/available. Leave request: employee/type/from/to/half-days/working days/
reason/attachment, status, approver/decision note, balance snapshot. Approval rechecks
balance, overlap, employee status and no self-approval.

Payroll run: pay group, period start/end/pay date, currency, status, rule-set version,
calculated/approved/paid by/at, payment/journal links. Payslip: employee/contract/version,
structure version, period, inputs (salary, paid/unpaid days, attendance, leave), earnings,
deductions, employer contributions, benefits, taxable gross, gross, net, bank snapshot,
payment reference. Calculation order: earnings + taxable benefits → unpaid leave reduces
taxable gross → deductions/tax → net. Paid/approved runs immutable; correction run/reversal
required. Payslip totals equal run totals; payroll postings use component accounts.

## 13. Settings and handover configuration

Company: legal name, registration/tax IDs, base currency, fiscal year, addresses, contact,
logo, print footer. Branches/locations, currencies/rates, dimensions, numbering series,
document defaults, print templates/letterheads, custom fields, saved views, approval
policy, period policy, people, roles, assignments and access.

Every setting is versioned with effective date, actor, reason and audit. Document defaults
must actually drive forms (accounts, tax, warehouse, terms, print). Changing a default
does not rewrite history.

## 13A. Administration controls

Session record: user, realm, device, started/last-seen, status and revocation actor/time.
Sign-in event: user/identity attempt, event, result, source address, time. Audit event:
actor, action, aggregate/record, before/after, reason, correlation. Export request: scope,
requester, reason, status, row count, expiry and secure download. Backup: id, time, size,
integrity result, foreign-key result, restore rehearsal and retention. Security policy:
session timeout, MFA requirement, password policy, IP allowlist, lockout threshold/window,
owner recovery and support consent; versioned, audited and enforced server-side.

Only owner/authorized administrators may revoke sessions, request a full export, create
or restore a backup, change security policy or view cross-business audit. Every action is
audited. A backup is not valid until integrity, foreign keys and an independent restore
are verified. A browser export is not a complete data export.

## 14. API and integration requirements

Commands use `POST` with `Idempotency-Key`; reads use scoped query parameters
`company`, `branch`, `asOf`, filters and cursor/limit. Response envelope:

```json
{"data": {}, "meta": {"requestId": "...", "asOf": "..."}}
{"error": {"code": "INVALID_STATE", "message": "...", "fields": {...}}}
```

Required endpoints by aggregate:

- `/api/journals`, `/api/journals/{id}`, `/prepare`, `/submit`, `/approve`, `/cancel`,
  `/reverse`, `/api/ledger`, `/api/trial`, `/api/statements`
- `/api/parties`, `/api/items`, `/api/warehouses`, `/api/stock`, `/api/batches`,
  `/api/stock/adjustments`, `/api/stock/counts`, `/api/stock/transfers`
- `/api/quotations`, `/api/rfqs`, `/api/responses`, `/api/orders`, `/api/deliveries`,
  `/api/receipts`, `/api/invoices`, `/api/bills`, `/api/returns`, `/api/payments`,
  `/api/advances`
- `/api/tax/rules`, `/api/tax/authorities`, `/api/tax/entries`, `/api/tax/adjustments`,
  `/api/tax/closings`, `/api/tax/ledger`
- `/api/assets`, `/api/assets/{id}/events`, `/api/depreciation-runs`
- `/api/boms`, `/api/work-orders`, `/api/work-orders/{id}/issues`, `/produce`,
  `/absorb`, `/scrap`, `/subcontracts`
- `/api/employees`, `/api/contracts`, `/api/structures`, `/api/components`,
  `/api/leave`, `/api/payroll/runs`, `/api/payslips`, `/api/benefits`
- `/api/settings`, `/api/roles`, `/api/people`, `/api/approvals`

Every write returns the new state, number, version, linked document IDs and audit
correlation. `409` is used for stale revisions, locked periods, over-allocation, duplicate
references and invalid transitions; `422` for field validation.

## 15. Reporting and reconciliation

Required reports: general ledger, trial balance, P&L, financial position, equity, cash
flow, party statements/ageing, tax ledger/control reconciliation, stock ledger/ageing/
valuation/batch trace, order book, unbilled deliveries, received-not-billed/
billed-not-received, asset movement/depreciation forecast, payroll cost/variance/leave
liability. Every report must expose source-row drill-through and use the same scope and
date filters as its register.

Reconciliation gates: trial debit=credit; AR/AP subledger=control; tax subledger=control;
stock quantity=batch total for tracked items; stock value=inventory control; payroll
gross−deductions=net; asset cost−accumulated=NBV; order line quantities=delivered+
invoiced+remaining+cancelled; no orphan links.

## 16. Open policy decisions requiring owner confirmation

1. Optional batch tracking: auto-create a batch for every receipt, or only when batch
   details are supplied? Current frontend treats optional as batch-tracked on receipt.
2. Opening batch granularity: one per item/warehouse (current) or one global per item.
3. Order → invoice pricing: copy order price/tax by default with override reason (current)
   or reprice at invoicing.
4. Credit control timing: warn at order confirmation and block at posting, or block at
   confirmation.
5. Payroll salary source: contract salary (current) or employee reference.
6. Leave working-day calendar and statutory payroll country pack.
7. Manufacturing batch enforcement scope and costing method.
8. Approval thresholds and which roles may self-approve.

Until these are confirmed, the frontend labels them as configurable policy rather than
statutory behaviour.

## 17. Acceptance scenarios

1. Journal draft → pending → approve/post → ledger/trial/statements; cancel/delete
   retains audit; locked period rejects posting.
2. Invoice with item, discount, tax and withholding → post → payment → return → credit →
   cancel guard; trial/tax/AR reconcile.
3. Purchase bill → payment → supplier credit; duplicate supplier reference rejected.
4. Quote → accepted → order → partial delivery and partial invoices → order close;
   delivery after invoice and invoice after delivery both work.
5. RFQ → two responses → award → PO.
6. Item with existing stock enables batch tracking → one opening batch; receipt creates a
   new batch; FIFO/FEFO issue; expired/blocked batch refused; batch trace and reconciliation.
7. Work order: release → component issue with batches → produce partial batches → absorb
   cost → scrap → close; material/labour/overhead/WIP reconcile.
8. Asset acquisition → depreciation run → impairment → transfer → disposal; schedules and
   gain/loss reconcile.
9. Employee → contract version → leave request → payroll calculation → approval → payment
   → payslip; benefits and unpaid leave affect net; paid run immutable.
10. Role with restricted accounts/items/warehouses cannot read or post outside scope; owner
    transfer leaves exactly one active owner; approval queue shows all pending sources.
11. Settings changes are versioned and drive the corresponding forms; print and exports
    use the selected scope and neutralise spreadsheet formulas.

This specification is intentionally aligned with the frontend labels, field names and
actions. If the frontend changes, this document and the automated acceptance tests must
change in the same commit.
