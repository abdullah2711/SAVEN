# SAVEN frontend → backend handover specification

**Status:** integration contract for the frontend in `docs/design/save`. The frontend is a
browser-session implementation; this document defines the authoritative behaviour the
backend and database must provide. It is the single functional reference for the modules
present in the active rail. Where the frontend is a fixture, the rule below is the target,
not evidence that persistence exists.

**Scope of this contract:** implemented frontend modules — Accounting, Tax,
Inventory/Items/Batches, Selling (quotations, orders, invoices, returns), Buying (RFQs,
orders, bills, returns), Payments/Receipts, Cash & Bank, Assets, Manufacturing, HR/Payroll,
POS, Import, Settings/Roles/Access, Approvals, Drive/attachments, Administration and the
report library. Projects, CRM, Finance, Apps, Assistant, Subscription, Commerce, Operator, Offline
and Design remain planned destinations and are not represented as implemented here.

**Implementation boundary:** the browser fixture is session-only. It demonstrates
workflows, validation, derived postings and failure states; it does not claim persistence,
server authorization, statutory compliance or production reconciliation. The backend and
database agents must implement the authoritative behaviour below, including enforcement,
transaction boundaries, idempotency, audit and storage.

---

## 0. Authoritative database and storage direction

PostgreSQL is the adopted authoritative database architecture under the owner amendment of
1 December 2026. Existing SQLite fixtures, historical stores, offline-companion work and
tests are retained as reference/local components and must not be destructively removed
merely because the target changed. No production migration, cutover or live-data movement
is authorized by this frontend assignment.

The backend handover must therefore describe engine-neutral command, validation, posting,
approval, audit and reconciliation behaviour, plus an explicit PostgreSQL mapping for
tenant/company/branch scope, exact money/quantity, immutable posted rows, idempotency,
outbox, RLS and restore. SQLite mappings remain historical/reference implementations.

Object storage is accessed through a provider abstraction (Cloudflare R2 where authorized,
other approved providers, or a local deterministic adapter). A simulated upload is never
evidence of external integration.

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

### Permission catalogue and editor

Page actions are `view`, `create`, `edit draft`, `submit`, `approve`, `cancel`, `delete
eligible draft`, `export`. A role has `id`, `name`, `description`, page/action grants,
resource scopes, field restrictions, financial limits, `requires_independent_review` and
`protected`. The protected owner role is immutable, has exactly one active holder and cannot
be renamed, deleted, duplicated or granted to a second active person. A custom role named
Owner or Administrator grants nothing beyond its explicit grants. A role editor is generated
from the registered page map and only exposes actions the page supports.

Resource scope covers company, branch/location, project, cost centre, warehouse, item group,
item, customer, supplier, ledger account, Cash & Bank sub-account, employee/department, POS
profile and Drive folder. Every scope distinguishes `all_eligible` from `selected[]`. An
empty selected set denies access; it is never interpreted as unrestricted. Module/page view
grants do not imply access to every record.

Limits distinguish preparation, submission, direct posting and approval, and include POS
discount percentage/refund amount. Blank may mean unlimited only where the policy explicitly
allows it; zero denies. Currency and calculation basis are stored with the policy. An amount
above the actor's limit is routed to an authorized approval when configured, not silently
posted or universally rejected.

Field-level restrictions apply to sensitive costs, margins, salary, bank details and payroll
amounts. They must be enforced on forms, registers, totals, exports, global search previews,
report drill-through and APIs. Hiding a field in the browser is never sufficient.

### Effective access

The backend must compute effective access from trusted identity, active membership,
entitlement, assigned roles, page support, explicit denial, resource scope, financial limits,
field restrictions and period/approval state. Explicit denial wins; protected owner cannot be
denied. The UI presents the same deterministic explanation for a selected synthetic user and
a proposed operation. It is a simulation, not the security boundary.

### Approval policy

Configurable fields: review threshold, self-approval (`not permitted`, `below threshold`,
`with reason`), approval mode (single or two-stage), second-stage threshold, second approver,
period-lock policy, reopen authority, closed-period posting and correction route. Frontend
settings store this session policy; the backend must version it by effective date and
re-evaluate at submission, each approval stage and final posting. Work is assigned to the
configured approver, not a hardcoded identity. Pending, returned, rejected, stage-advanced
and approved are distinct durable states. Final approval rechecks document version, amount,
limit, self-approval, period and assignment before posting the source.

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

### 10.1 Register and movement history

`asset` is the stable identity. Financial and operational history is an append-only
`asset_movement` stream; carrying amount is never stored as an editable balance.

| Asset field | Type / rule |
|---|---|
| `asset_id` | immutable UUID/ULID |
| `code` | unique per company; immutable after use |
| `name`, `serial_tag` | text, unique serial where supplied |
| `category_id` | FK asset category; defaults method/rate/life/accounts |
| `location_id`, `custodian` | current operational state; transfers append history |
| `acquisition_date`, `in_service_date` | ISO dates; in-service ≥ acquisition |
| `original_cost` | decimal money, > 0, never overwritten |
| `residual_value` | ≥ 0 and < original cost for depreciable assets |
| `useful_life_years`, `method`, `rate` | asset-level, may override category; months are derived as years × 12 and are never used as the stored life unit |
| `status` | `in_use`, `idle`, `disposed`, `written_off` |
| `opening_imported` | boolean; register-only provenance |

`asset_movement` fields: `movement_id`, `asset_id`, `effective_date`, `type`, `amount`,
`units`, `from_location`, `to_location`, `source_type`, `source_id`, `reference`,
`journal_id`, `evidence_ids[]`, `reason`, `created_by/at`, `reversal_of`,
`accounting_mode` (`generated`, `linked_existing`, `register_only`), `reconciled_at/by`.
Types: `acquisition`, `opening_depreciation`, `addition`, `revaluation`, `impairment`,
`impairment_reversal`, `depreciation`, `transfer`, `disposal`.

Derived values (authoritative query, not editable columns):

```text
original_cost    = sum(acquisition movements)
additions        = sum(addition movements)
revaluation      = sum(revaluation movements, signed)
gross_carrying   = original_cost + additions + revaluation
dep_original     = depreciation component attributable to original cost
dep_additions    = depreciation component attributable to additions
dep_revaluation  = depreciation component attributable to revaluation
accumulated_dep  = dep_original + dep_additions + dep_revaluation
impairment       = sum(impairment) − sum(impairment_reversal)
carrying_amount  = gross_carrying − accumulated_dep − impairment
```

Each depreciation movement retains its component split. The register shows original cost,
additions, revaluation, gross carrying amount, the three accumulated-depreciation
components, total accumulated depreciation, impairment and net book value separately. It
supports an as-at date and a column chooser; the default column order is specified in
`contracts/frontend-command-contract-v1.json` under `reporting.assetRegister`.

Depreciation never takes carrying below residual. A movement is dated; reports select by
date. Revaluation decrease first reverses prior revaluation surplus for that asset, then
recognises the excess in profit or loss. Impairment reversal cannot exceed the impairment
still carried and must not exceed recoverable amount.

### 10.2 Acquisition, capex, opening and posting

Acquisition form captures supplier, purchase document, category, dates, cost, residual,
life/method/rate, location/custodian and accounting treatment. Treatment:
`generated` (create a balanced journal), `linked_existing` (attach an existing invoice,
journal or payment and create no second journal), or `register_only` (opening or separately
recorded; visible for reconciliation).

Subsequent capital expenditure creates an `addition` movement with date, amount, source
reference, reason and evidence. The API rejects duplicate capitalisation of the same source
line or an amount already linked to an asset. Capitalised borrowing costs require a
qualifying-asset flag, capitalization period and calculation evidence.

Generated postings:

- Acquisition/addition: Dr category asset account; Cr cash/bank/payable/other eligible
  settlement account. Control-account credits require the sub-account or party.
- Depreciation: Dr category depreciation expense; Cr accumulated depreciation account.
- Impairment: Dr impairment loss; Cr accumulated impairment account (separate from
  accumulated depreciation).
- Impairment reversal: Dr accumulated impairment; Cr impairment loss/reversal income.
- Revaluation increase: Dr asset cost; Cr revaluation surplus.
- Revaluation decrease: Dr revaluation surplus up to prior surplus; Dr loss for excess;
  Cr asset cost.
- Disposal: Dr accumulated depreciation; Dr accumulated impairment; Dr proceeds
  settlement/receivable; Dr loss or Cr gain; Cr asset cost plus revaluation.

Every generated journal links back to the movement and asset. `register_only` movements
carry no journal but must be included in the reconciliation schedule.

### 10.3 Depreciation runs, transfers and disposal

A depreciation run is a document tied to one accounting period: `run_id`, period start/end or effective date, policy set,
preview lines per asset, total, status (`draft`, `preview`, `approved`, `posted`,
`cancelled`), approver and journal links. One run per accounting period; a run at any other date in the same period cannot duplicate the charge. Charge is prorated for the eligible service days in the period and considers additions, revaluation, impairment, residual and disposal. Posting is atomic and movement components are retained.
Preview is recalculated server-side against the current movement stream; stale previews
are rejected. Corrections are a linked adjustment or reversal, not a silent rewrite.

Transfers update current location/custodian and append a movement; no accounting entry.
Disposals capture date, proceeds, selling costs, buyer, settlement account, evidence and
gain/loss, derecognise the asset and retain the full history. Partial disposal is a
separate movement with the disposed proportion and retained carrying amount.

### 10.4 Opening assets

Opening import accepts rows with cost, opening accumulated depreciation, opening
revaluation, opening impairment, in-service date, life/method/rate and residual. Import
creates dated opening movements with the same component structure as manual entry and
marks each row as opening-imported. The centralized Import module may post a balanced
opening journal where the source already exists; a register-only import never posts a
second opening journal. The import must
reconcile to the opening asset control accounts without posting a second opening journal.
The reconciliation report shows register cost/depreciation/impairment/carrying against the
GL opening balances and explains each difference. No dedicated Assets report module is
required in MVP1; movement schedules remain available from the register.

## 11. Manufacturing

Simple production is a first-class transaction and does not require a BOM, routing or work
order. It consumes inventory, absorbs eligible costs and receives finished inventory.

`production` fields: `production_id`, date, output item, output quantity/UOM, output
warehouse, input lines (`item`, `warehouse`, `quantity`, `batch_picks[]`, actual unit cost),
cost lines (`account`, `amount`, `source_type/id`, `treatment` = `incur_now` or
`already_recorded`, evidence), description, status (`draft`, `completed`, `reversed`),
journal/WIP/batch links.

Validation: tracked output and inputs; positive quantities; available stock (or configured
negative-stock policy); period open; batch policy respected; no duplicate source cost.
Completion, in one transaction:

1. issues each input at its actual batch/average cost and records stock movements;
2. recognises declared incurred costs (expense/accrual) or absorbs previously recorded costs
   from WIP without double-posting;
3. values output = (actual material + absorbed/incurred cost) / produced quantity;
4. creates the finished batch and stock receipt;
5. posts Dr finished inventory; Cr raw materials; Cr cost accounts or WIP clearing;
6. writes production, cost, stock, journal and audit links.

Partial production, waste, scrap, by-products and rework are separate movements/documents
with reason, quantity and valuation treatment. Reversal is allowed only before downstream
sale/consumption, otherwise use a linked correction. Theoretical routing rates are not
financial costs until an absorption document recognises them. BOMs, routings, work centres,
work orders, subcontracting and standard-cost variance remain available as optional
structured workflows.

## 11A. Point of sale

### 11A.1 Configuration objects

`pos_payment_method`: id, name, type (`cash`, `bank`, `card_settlement`, `other`),
`cash_bank_account_id` (must reference an existing active `CASH_BANK` sub-account),
`change_allowed`, active, effective dates. Historical settlements keep the method/account
identity used at the time; deactivation never deletes it.

`pos_profile`: id/code, name, location, warehouse, authorized users/roles,
permitted `payment_method_ids[]`, item group/item restrictions, discount maximum, refund
maximum, returns allowed, return approval requirement, price-override permission, receipt
header/footer, tax defaults, cash-session requirement, hold/resume permission, default
customer and active state. A session is bound to one profile; stock, settlement, receipt
identity and permissions cannot be mixed across profiles. A user can only select a profile
inside the effective resource scope. No separate till master is required.

`pos_session`: id, profile, opened/closed at/by, opening float, expected cash, counted cash,
variance, status, supervisor note. No separate till master is required; operational tills
are sessions.

`pos_discount_rule`: code, name, percent/fixed amount, scope (`all`, category, item),
profile scope, minimum/maximum, effective dates, permission/approval requirement, active.
`pos_discount_application`: sale/line, rule or override, percent/amount, operator,
approver, reason, timestamp.

### 11A.2 Sale transaction

A POS sale is one command and one database transaction. Required result:
posted session invoice, receipt, payment allocation per tender, tax entries, stock issue and
COGS, session totals, discount applications, audit and outbox events. If any part fails,
none is committed. The cashier submits no separate voucher.

Rules: sale date open; session open; profile active; lines active and available at profile
warehouse; quantity > 0; price ≥ 0; discount valid for profile/item/date and within limits;
tax from configured rules; tender total ≥ gross before completion; change only from a
`change_allowed` method; split tenders allocated to gross before change is returned.

Settlement: each tender references its payment method and Cash & Bank sub-account. The
receipt amount is the gross settled, not the cash tendered. Change is a separate tender
adjustment. The invoice's receivable is cleared by the receipt allocation; no customer
credit arises unless the profile explicitly permits it.

### 11A.3 Returns

Return selects the original sale and eligible line quantities. It preserves original price,
discount, tax rate, tax amount and actual inventory cost. Partial/full returns are allowed
up to remaining quantity/value. The refund method is chosen from active methods or customer
credit using the **current** authorized profile/session, not blindly the original profile.
A later authorized session may process a legitimate return. A cash refund reduces the
current session cash; a bank refund settles through the chosen bank account; customer credit
leaves a party credit. Damaged/non-restockable condition is per line.
Restocked goods return to available stock in a new/identified batch at original cost.
Damaged/non-restockable goods are never returned to available stock. Their original cost remains expensed (the sale issue already removed inventory); a separate loss/reclassification entry may be required by policy, but the return must not credit inventory or reverse COGS a second time.
Return creates a credit note/sales return, tax reversal, receivable/refund settlement,
inventory/COGS reversal, links to the original sale and keeps audit history.

### 11A.4 POS acceptance invariants

- One sale produces exactly one invoice, one receipt, one stock issue line set and balanced
  journals; retries with the same idempotency key return the same IDs.
- Sum of tender allocations = gross; sum of applied discounts = discount total.
- Session expected cash = opening float + cash receipts − cash refunds.
- Payment account must belong to the profile's permitted method set.
- Return refund amount = returned net + returned tax; refund settlement equals it.
- No return quantity exceeds original quantity less prior returns.

## 12. HR and payroll

### 12.1 People and contracts

`employee`: stable ID, code, legal/display name, contacts, address, department, position,
manager, join/separation dates, status, bank reference (restricted), tax ID, calendar,
pay structure, documents, notes. Guard manager cycles, separation ≥ join, unique code/email.

`employment_contract`: id, employee, version, parent version, start/end, type, salary,
frequency, currency, structure version, leave policy, probation/notice, benefits, status.
One active contract per employee at a date; revisions create a new version and close the
prior version the day before. Payroll always reads the contract version effective in the
period, not the employee reference salary.

`pay_structure`, `pay_component`: versioned; component type earning/deduction/employer
contribution/benefit; calculation fixed/percent/attendance/units/formula/proration; base,
rate/amount/units, formula, taxable, account, sequence, min/max, rounding. Formula variables
are limited to `salary,basic,gross,days,units,rate`; parse arithmetic only; reject unknown
names, cycles, division by zero and non-finite results.

### 12.2 Attendance, calendars, leave and overtime

`work_calendar`: code, name, working weekdays, hours/day, effective dates. `attendance`:
employee/date unique, status (`present`, `half_day`, `paid_leave`, `unpaid_leave`,
`absent`), hours, overtime hours, source, notes, approved_by. `leave_request`: employee,
type, from/to, days/half-days, paid flag from type, reason, evidence, status, approver,
decision note, balance snapshot. Approval rechecks entitlement, overlap, employment and
self-approval policy.

Payroll input resolution for each working date in the employment period: approved leave
takes precedence over attendance; paid leave is paid, unpaid leave deducted; otherwise
attendance present/half-day counts, absent/no record is unpaid. Attendance/leave conflicts
are reported as exceptions. Overtime hours come from approved attendance/overtime records.

### 12.3 Payroll run and payslips

`payroll_run`: id, period, pay date, pay group, status (`draft`, `calculated`, `approved`,
`paid`, `cancelled`), rule-set version, calculated/approved/paid by/at, bank account,
exceptions[], totals, journal links. `payslip`: employee, contract/version, structure
version, period, inputs snapshot (monthly salary, payable/full working days, present,
paid/unpaid leave, absent, overtime), earnings, deductions, employer contributions,
benefits, taxable gross, gross, deductions total, net, bank snapshot, payment reference.

Calculation order: prorated salary = contract monthly salary × payable working days / full
working days; earnings/components; taxable benefits; overtime at full daily rate; unpaid
leave/absence deducted at full daily rate; deductions; net. Totals reconcile to run totals.
Every calculated result carries an explanation and exceptions; zero/invalid results are
never silently omitted. Approved runs and payslips are immutable; later contract/rate/
calendar changes do not rewrite them. Corrections are a new run or linked adjustment.

### 12.4 Commissions and variable compensation

`commission_plan`: code, name, metric (`sales`, `collections`, `returns`,
`customers_acquired`, `leads`, other approved metric), basis (`percent` or `fixed`), rate,
source definition, applicable profiles/roles, effective dates, active state.
`commission`: employee, plan, period, metric base, source reference, calculated/overridden
amount, status (`draft`, `approved`, `paid`, `clawed`, `cancelled`), approver and history.
Attribution requires an employee, plan, metric, period and source evidence. Approval is
required before payroll includes it. Only approved commissions for the payroll period enter
earnings. A clawback is a linked negative commission with its own source/approval; it never
rewrites prior payroll. Deduplicate stable source events and prevent duplicate attribution.

### 12.5 Payroll liabilities and remittances

Track net wages payable, income-tax withholding, employee contributions, employer
contributions and any configured payroll liability separately. `payroll_remittance`: id,
liability account, amount, date, bank/cash account, reference, notes, actor. A remittance
must not exceed the outstanding liability and posts Dr liability / Cr bank/cash. Outstanding
is accrued payroll postings less retained remittances, reconciled to the GL. Payroll
approval posts: Dr salary/commission expense and employer-contribution expense; Cr employee
deduction liabilities, employer-contribution liability and net wages payable. Payment posts:
Dr net wages payable; Cr bank/cash. Cancel reverses only while allowed; paid runs require a
correcting run. Jurisdiction statutory rules are configurable packs; do not invent rates or
labour-law assumptions.

### 12.6 External HR/payroll integration

External HR/payroll systems submit approved journals, payslip summaries and evidence through
the canonical integration commands, with source IDs, schema version, correlation, expected
revision, idempotency and authorization. They never write directly to payroll tables or
invent net pay/tax/contribution amounts. Missing essential fields become actionable
exceptions; optional fields use versioned connection defaults.

## 13. Settings, roles, access and configuration

Settings are versioned, effective-dated and audited: company identity/contact/logo, base
currency, fiscal year, current period, time zone/date format, branches/locations, currencies
and rates, dimensions, numbering series, control/default accounts, tax defaults, inventory
defaults, manufacturing defaults, approval policy, period policy, people, roles, scopes,
print templates, custom fields, saved views.

The following settings must drive actual behaviour, not only display:

| Setting | Required effect |
|---|---|
| Numbering series/next/padding | Next document ID for that type; no reuse |
| Approval threshold/self-approval | Invoice/journal submission and decision guard |
| Direct posting policy | Authorized roles may post without review; others cannot |
| Negative stock | Block, warn, or allow issues consistently |
| Default warehouse/accounts | Prefill forms and generated postings |
| Inventory costing | Issue valuation method for new layers |
| Manufacturing WIP/labour/overhead accounts | Production journals |
| Company identity/currency/date format | Documents, receipts, print, reports |
| Print template | Receipt/invoice print layout and footer |
| Period lock | Reject posting/cancel/stock/tax effects in the period |
| Role permissions/scope | Server-side allow/deny on read, write, approval, export |

The frontend persona selector is a demonstration aid, not authorization. The server must
derive actor/tenant/company/branch/permissions from the authenticated session and enforce
every decision independently of payload fields or hidden buttons. Exactly one active
principal holds the immutable ultimate-owner role; transfer is an audited two-step action.
Custom role names never grant protected authority.

## 13A. Administration controls

Session record, sign-in event, audit event, export request, backup and security policy as
previously specified. Only authorized administrators may revoke sessions, export complete
data, create/restore backups or change security policy. Every action is attributed and
audited. A backup is valid only after integrity, foreign-key and independent restore
verification. A browser CSV is not a complete export.

## 13B. Drive and attachment management

`drive_folder`: id, name, parent, owner, access scope, system flag, retention policy.
`drive_object`: opaque immutable object ID, version, name, MIME type, size, checksum,
storage key, scan state (`quarantine`, `clean`, `rejected`), owner, folder, created/updated,
retention policy, legal hold, deleted_at/by. `attachment_link`: object/version, linked
record type/id, purpose (`item_image`, invoice evidence, asset evidence, contract, ...),
source-controlled flag, created_by/at.

Personal files are user-managed: owners/authorized sharers may rename, share, move or
delete subject to retention. System-managed attachments follow their source record: they
cannot be deleted or replaced independently from Drive; replacement creates a new version
and retains history. Item images use the shared item editor and one attachment per current
item image; POS and every other interface read the same item record, never a duplicate
image store.

Uploads: type/size allowlist, malware scan, quarantine before availability, checksum,
duplicate detection, quota reservation, resumable upload for large files. Downloads and
previews require authorization and produce an audit event. Retention/legal hold blocks
deletion. Object references are opaque; no public bucket URL is stored on business records.

## 13C. Approvals

Approvals is a standalone module; its records are not drafts. `approval_request`: id,
document type/id/version, company/branch, amount, submitter, submitted_at, status
(`pending`, `returned`, `rejected`, `approved`, `cancelled`), current approver/policy,
posting status (`unposted`, `posted`), operational status, version, remarks[],
history[], source snapshot/links.

Views: pending (assigned to current approver), my submissions, returned, rejected,
completed, policy. Drafts never appear as pending; returned/rejected requests are not
counted as awaiting a decision. Submitting a document creates the request under the
applicable policy. Approvers inspect the complete source and relationships, add remarks,
then approve, reject or return. Return/reject preserves the request and history; the
creator corrects the source and resubmits as a new version. Approval, posting and
operational status remain separate. Authorized direct posting is preserved where policy
does not require review; approval never silently performs delivery, settlement or other
operational steps.

Server rules: no self-approval when policy forbids it; decision requires current version,
policy version, permission and separation of duties; concurrent decisions use optimistic
locking; repeated decisions are idempotent; every decision writes actor, timestamp, note,
version and audit/outbox event.

## 13D. Session ledger and cross-module consistency

The browser fixture derives one balanced voucher per posted session document so the
registers, ledger and reports cannot disagree. The backend must replace this with durable
postings, not copy the derivation. Rules:

- Posted invoice/bill: Dr receivable/payable net due; Cr revenue/expense lines; Cr output/
  Dr input tax; withholding accounts as configured. Sales stock issues additionally
  Dr COGS / Cr inventory at actual cost.
- Receipt/payment: Dr/Cr the referenced Cash & Bank control with its sub-account; Cr/Dr
  receivable/payable. Split tenders create one allocation per method. Refunds reverse the
  control and cash/bank sides.
- Sales return: Dr sales returns + output tax; Cr receivable; reverse inventory/COGS at
  original cost. Purchase return mirrors it.
- Asset/production/payroll journals: as sections 10–12.
- One source document may have several linked vouchers (invoice, receipt, return, refund);
  each is independently numbered and traceable. No module maintains a second balance that
  is not derived from these postings.
- Every posting is atomic with its source document and outbox event. Reversal/cancel writes
  linked records; posted rows are immutable.

### 13D.1 Tax vouchers, stock costs and dimensions

Posted tax adjustments and tax closings are first-class balanced vouchers. A tax adjustment
debits or credits its configured tax control account against the selected offset account;
a closing applies the authority allocation and either the final payable/receivable account
or the selected bank/cash sub-account. They must appear in the general ledger and trial
balance, not only in the tax register, and remain linked to the tax record and approval.

Invoice and bill postings carry project and location dimensions on line-level ledger rows.
A sales invoice stock issue posts COGS against inventory at the actual issue cost; a
purchase bill for a tracked item debits inventory (not the selected expense account) at the
net line cost. Partial invoice-linked movements keep source references. Sales/purchase
returns reverse inventory and COGS at the original issue/receipt cost, not merely the latest
average cost.

### 13D.2 Historical configuration and shared controls

Authoritative posted history is immutable. Invoice/bill posting lines, return lines,
payment-method account controls, advance vouchers, asset movement journals, payroll
snapshots, production journals and tax entries must snapshot the accounts, tax treatment,
rates, dimensions and source references used at posting. Later changes to item defaults,
asset categories, tax defaults, payment methods or settings must affect only subsequent
transactions and explicitly labelled previews.

Every module uses the same period, lifecycle, approval, account-eligibility and permission
checks. A module may add stricter domain validation but may not implement a weaker local
version. The machine-readable contract now lists `controlRequirements`,
`transactionBoundary`, `historicalAccounting` and commands for advances, stock
adjustments/transfers, tax adjustments/closings, asset movements/disposals, opening
balances, attendance, payroll approval/payment, approval resubmission and reconciliation.

### 13D.3 Simulated transaction boundary and retained regression tests

The browser fixture uses `ui/transaction.js`. Modules register every mutable store;
`runTransaction` snapshots all registered stores, executes a complete operation, and
restores every store if any part throws. POS sale/return, invoice posting, sale/purchase
returns, asset acquisition/capex/depreciation/valuation/disposal, production, payroll
approval/payment, approval decisions and stock adjustments/counts use this boundary. Failed
operations must preserve prior records, cart/session state and numbering.

Retained automated checks in this repository:

```text
npm run design:test       # Node domain tests: transaction rollback, ledger, assets, stock
npm run design:browser    # Firefox/geckodriver journeys: POS, invoice stock/return,
                          # approval return/resubmit/approve, failed stock issue
```

`tests/design-transaction.test.mjs`, `design-accounting.test.mjs`, `design-import.test.mjs`,
`design-assets.test.mjs` and `design-manufacturing.test.mjs` are retained Node regressions.
`tools/design-regression.mjs` is the browser runner; it covers trial columns, ageing tabs
and as-at detail, asset register/detail, all import stages and duplicate protection, POS
profile/method forms, draft exclusion, event dates and the original POS/invoice/approval/
failure histories. They exercise
expected outcomes and failure rollback, not merely page rendering. Backend tests must
replace fixture snapshots with database transactions and idempotency/outbox.

## 14. API and integration requirements

Commands use `POST` with `Idempotency-Key`; reads use scoped query parameters
`company`, `branch`, `asOf`, filters and cursor/limit. Response envelope:

```json
{"data": {}, "meta": {"requestId": "...", "asOf": "...", "version": 7}}
{"error": {"code": "INVALID_STATE", "message": "...", "fields": {...}, "retryable": false}}
```

Every write returns new state, number, version, linked document IDs and audit correlation.
`409` for stale revision, locked period, over-allocation, duplicate reference, invalid
transition or concurrent decision; `422` for field validation; `403` for permission/scope;
`404` for records outside scope (do not leak existence); `429` with retry-after for limits.

Required endpoints by aggregate:

- Journals/ledger: `/api/journals`, `/{id}`, `/prepare`, `/submit`, `/approve`, `/reject`,
  `/return`, `/cancel`, `/reverse`; `/api/ledger`, `/api/trial`, `/api/statements`.
- Parties/items/stock: `/api/parties`, `/api/items`, `/api/warehouses`, `/api/stock`,
  `/api/batches`, `/api/stock/adjustments`, `/api/stock/counts`, `/api/stock/transfers`.
- Selling/buying: `/api/quotations`, `/api/rfqs`, `/api/responses`, `/api/orders`,
  `/api/deliveries`, `/api/receipts`, `/api/invoices`, `/api/bills`, `/api/returns`,
  `/api/payments`, `/api/advances`.
- Tax: `/api/tax/rules`, `/api/tax/authorities`, `/api/tax/entries`,
  `/api/tax/adjustments`, `/api/tax/closings`, `/api/tax/ledger`.
- Assets: `/api/assets`, `/api/assets/{id}/movements`, `/api/asset-categories`,
  `/api/depreciation-runs`, `/api/opening-assets/import`, `/api/opening-assets/reconcile`.
- Manufacturing: `/api/boms`, `/api/routings`, `/api/work-orders`, `/api/productions`,
  `/api/work-orders/{id}/issues`, `/produce`, `/absorb`, `/scrap`, `/subcontracts`.
- HR: `/api/employees`, `/api/contracts`, `/api/structures`, `/api/components`,
  `/api/calendars`, `/api/attendance`, `/api/leave`, `/api/payroll/runs`,
  `/api/payslips`, `/api/benefits`.
- POS: `/api/pos/methods`, `/api/pos/profiles`, `/api/pos/sessions`, `/api/pos/sales`,
  `/api/pos/returns`, `/api/pos/discount-rules`, `/api/pos/counts`.
- Drive: `/api/drive/objects` (initiate/complete upload), `/{id}/versions`,
  `/{id}/download`, `/{id}/preview`, `/api/drive/links`, `/api/drive/folders`.
- Approvals: `/api/approvals`, `/{id}`, `/{id}/approve|reject|return|resubmit`,
  `/api/approvals/policy`.
- Settings/admin: `/api/settings`, `/api/roles`, `/api/people`, `/api/sessions`,
  `/api/audit`, `/api/exports`, `/api/backups`.

Representative command bodies and state machines are machine-readable in
`contracts/frontend-command-contract-v1.json`. Field validation is enforced server-side;
client-side validation is advisory and must not be the only guard.

Concurrency: optimistic `revision` on every mutable document; `If-Match` or expected
version on writes. Idempotency keys are scoped to actor/company/command and expire only
after durable retention. Long operations return a durable operation ID; polling returns
committed/rejected/unknown, and unknown is never retried with a new idempotency key.

## 15. Reporting and reconciliation

Individual report destinations: trial balance, profit and loss, balance sheet/financial
position, cash flow, equity, revenue, ageing, tax ledger, stock, asset movement, payroll
cost and the report library.

Trial balance is a flat account-level register with the exact default columns `Head`,
`Group`, `Account code`, `Account name`, `Opening Dr`, `Opening Cr`, `Period Dr`,
`Period Cr`, `Closing Dr`, `Closing Cr`. There is one row per account, no default group
separator or repeated Ledger buttons, a grand total, date selection, and head/group
filters derived from the chart. Clicking a row opens that account's ledger. Reconciliation
is established across the full ledger; a filtered subtotal is explicitly labelled and is
never described as an accounting imbalance. An optional grouped presentation may exist but
must not replace the flat default.

Ageing is one destination with horizontal Receivables and Payables tabs. The summary
columns are `Party code`, `Party name`, `Not due`, `1–30 days`, `31–60`, `61–90`, `91+`
and `Total outstanding`; clicking a party shows `Reference`, `Document date`, `Due date`,
`Original amount`, `Allocations`, `Adjustments`, `Outstanding` and `Days overdue`. It
supports an as-at date. Every figure derives from actual invoices, bills, opening
obligations, dated payments/allocations and credit notes. Unallocated receipts, advances,
credits and control-account differences are identifiable separately and are never
distributed across parties. The same dataset feeds party statements, receivable/payable
registers, payment allocation forms and dashboard balances.

All financial reports read the same posted ledger and scope. Cash flow derives cash/bank
accounts from the configured chart (cash/bank control or subtype), not hardcoded codes;
classification uses configured account groups (operating, investing, financing) and
explains unmapped accounts rather than silently excluding them. Financial position includes
all history through the end date; P&L uses the period.

Reconciliation gates: trial debit=credit; AR/AP subledger=control; tax subledger=control;
stock quantity=batch total for tracked items; stock value=inventory control; payroll
gross−deductions=net and run=payslip totals; asset original cost+additions+revaluation−component accumulated depreciation−
impairment=carrying; invoice balance=gross−returns−settlements; POS tender allocations=
gross and refunds=return value; no orphan links; no document posted without balanced
vouchers.

## 16. Open policy decisions requiring owner confirmation

1. Optional batch tracking: auto-create a batch for every receipt, or only when batch
   details are supplied? Current frontend creates opening batches on first use.
2. Opening batch granularity: one per item/warehouse (current) or one global per item.
3. Order → invoice pricing: copy order price/tax by default with override reason (current)
   or reprice at invoicing.
4. Credit control timing: warn at order confirmation and block at posting (current), or
   block at confirmation.
5. Payroll salary source: effective contract (current) or employee reference.
6. Jurisdiction-specific statutory payroll packs; no rates are asserted by this frontend.
7. Depreciation convention: full month in month of acquisition/disposal vs daily/month-end.
8. Revaluation/impairment policy detail and component depreciation.
9. POS return restock defaults and damaged-goods approval.
10. Approval thresholds, self-approval and which roles may post directly.
11. Drive retention periods and legal-hold policy per document class.

Until confirmed, the frontend labels these as configurable policy rather than statutory
behaviour.

## 17. Acceptance scenarios

1. Journal draft → pending → return with remark → correct → resubmit → approve → ledger/
   trial/statements; cancel/delete retains audit; locked period rejects posting.
2. Sales invoice above policy threshold → pending → approvals return → source correction →
   resubmit → approve → AR/revenue/tax in trial and P&L; direct posting preserved below
   threshold.
3. Invoice with item, discount, tax and withholding → post → split receipt → partial return
   → bank refund → trial/AR/tax/COGS reconcile; cancel guard preserves links.
4. Quote → order → full invoice opens directly prepopulated → partial delivery/partial
   invoice from the order; source links and quantities reconcile.
5. RFQ → responses → PO → goods receipt → bill; duplicate supplier reference rejected.
6. Item with existing stock enables batch tracking → opening batch; receipt creates batch;
   FIFO/FEFO issue; expired/blocked batch refused; batch trace reconciles.
7. POS: configure bank method → add to profile → split cash/bank sale with change → receipt
   → partial return by bank → stock/cost/refund/till effects reconcile; damaged return does
   not restock; cash return uses the sale session.
8. Asset: acquisition with linked journal → capex → capitalised borrowing cost →
   depreciation run at period end → repeat run in the same period rejected → impairment
   and reversal → transfer without journal → disposal with proceeds/gain-loss; original
   cost, additions, revaluation and depreciation components stay separate; as-at changes
   exclude later movements; opening import is register-only or posts one reconciled
   opening journal, never both.
9. Simple production without BOM: issue material → incur labour → receive finished batch →
   journal balances. A previously recorded cost credits the explicitly selected source
   account, not WIP automatically; an already-in-WIP line is allowed only when explicitly
   classified; the same source reference cannot be capitalised twice.
10. Import: chart, parties, items, opening AR/AP, opening GL, opening inventory, assets,
    employees and documents go through select → upload → map → validate → confirm;
    mapping and row errors are retained; an identical completed signature is rejected;
    opening GL must balance on one effective date; imported opening receivables appear in
    ageing and payment allocation.
11. Payroll: employee joins mid-period → contract → attendance/paid and unpaid leave →
    calculate prorated payroll → run exceptions → approve → payslip snapshot → pay from
    bank; later contract change does not alter approved payslip.
12. Drive: upload personal file, preview/download/share/remove; upload item image through
    the shared item editor, see it in POS, find the protected system attachment in Drive,
    attempt independent removal and be refused.
13. Settings: change numbering series → next invoice uses it; change approval threshold →
    next invoice routes to approval; change negative-stock setting → issue behaves
    accordingly; change company trading name → header/print identity changes; permission
    check shows configured allow/deny.
14. Role with restricted scope cannot read/post outside it; owner transfer leaves exactly
    one active owner; approval queue separates pending/returned/rejected/completed.
15. Reports: complete a sale and a purchase; trial, P&L, balance sheet and cash flow reflect
    the same postings; drill-through reaches the source voucher; cash flow uses configured
    cash accounts and classifications.

This specification is intentionally aligned with the frontend labels, field names and
actions. If the frontend changes, this document, the machine-readable contract and the
acceptance tests must change in the same commit. Nothing in this document asserts that the
browser fixture is a production system or that the backend implementation is complete.


## 18. Native FBR and PRA statutory e-invoicing

The complete acceptance and research record is
`docs/design/STATUTORY-EINVOICING-INTEGRATIONS.md`. The active frontend is a simulation and
never calls an authority or invents an official reference/QR.

### 18.1 Official routes and constraints

- **FBR Digital Invoicing** is integrated through an FBR-licensed integrator/PRAL route with
  bearer authentication. API v1.12 documents sandbox
  `https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata_sb`, production
  `https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata` and validation
  `https://gw.fbr.gov.pk/di_data/v1/di/validateinvoicedata`. The payload contains seller and
  buyer registration/address/province, invoice type/date/reference, scenario and item
  HS code, description, rate, UoM, quantity, value, sales tax, further/extra tax, SRO,
  discount and sale type. Production requires authority-registered credentials, scenario
  testing and the applicable licensed-integrator arrangement. The server stores bearer
  tokens only in a secret manager.
- **PRA Electronic Invoicing** uses PRA e-IMS / Software Fiscal Device onboarding. PRA
  registration, POS ID, service category, fiscal-device reference and credentials are issued
  by PRA; the exact endpoint/message specification must be taken from the current PRA
  onboarding/SFD package. FBR credentials and payloads must never be reused for PRA.

### 18.2 Configuration and entitlements

Independent connector configuration for FBR and PRA: environment, company registration,
locations, authorized connection/integrator reference, credential reference, item/service
classification, automatic-submission switch, test result and activation. Raw secrets are
not accepted by the frontend. Package entitlement is separate from user permission and
controls connector availability. Disabling an integration or changing a package preserves
all historical submissions, official references and accounting evidence.

Permissions are separate for viewing integrations, managing configuration, transmitting,
reviewing exceptions, permitted corrections, printing electronic invoices and statutory
registers/reconciliation. The server rechecks identity, entitlement, permission, connector
state, invoice state, period, duplicate submission and classification on every command.

### 18.3 Submission relationship and statuses

One SAVEN document remains authoritative. A statutory submission is a linked record with
attempt, payload snapshot, authority response, official reference, verification/QR data,
correlation ID and evidence. It creates no duplicate revenue, receivable, payment, tax,
stock or COGS. A posted invoice may be submitted without recreation. Credit/debit notes are
distinct linked documents. Statuses are `not submitted`, `pending`, `simulated-acknowledged`
(fixture only), `submitted/acknowledged` (production), `rejected`, `unconfirmed`,
`corrected` and explicit `not applicable`. A missing submission is never treated as exempt.

Duplicate prevention: an identical retry for the same invoice/authority/environment returns
the retained submission; a new attempt requires an unconfirmed/rejected outcome or an
authorized correction and a new idempotency key. Unknown outcomes are reconciled, not
blindly retried. Official references and QR payloads are stored exactly as returned; no
number or QR may be synthesized.

### 18.4 Renders and printing

Registers are separate for FBR and PRA and include SAVEN invoice, type, date, customer,
registration, net, tax, gross, authority reference, submitted date and status, with filters,
search, exports, print and source drill-through. Standard, FBR and PRA print formats and POS
receipt formats are available from the source document. Until a real authority
acknowledgement exists, the statutory formats display the simulation/not-submitted banner
and do not draw a verification QR.

### 18.5 Required production adapters

FBR adapter: environment/endpoint selection, token acquisition/rotation, canonical payload
mapping, scenario validation, post/validate, error/rate-limit/timeout handling, response and
QR retention, duplicate/idempotency checks, credit-note correction handling, reconciliation.
PRA adapter: e-IMS/SFD registration data, POS ID/service category mapping, issued device
messages, fiscal-number/QR retention, verification and reconciliation. Both adapters require
secret storage, egress allow-listing, audit, retry lineage and operational monitoring.
