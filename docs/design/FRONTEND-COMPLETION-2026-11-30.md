# Frontend functional reconstruction — completion checkpoint 30 November 2026

This record supersedes the 29 November frontend completion claim for the affected modules.
It is a checkpoint, not an owner acceptance or a production-release statement.

## Implemented changes

### Shared functional model

- Added a session ledger (`ui/ledger-store.js`) and derived vouchers from posted invoices,
  bills, receipts/payments, sales/purchase returns and stock COGS. Ledger, trial balance,
  P&L, position, cash flow, party and cash balances now read one document set.
- Added shared settings state (`ui/settings-store.js`); numbering, approval threshold,
  negative stock, manufacturing accounts and company identity drive their workflows.
- Moved invoices/returns under Selling and bills/returns under Buying; statements remain
  under Reports; added standalone Approvals with pending/my/returned/rejected/completed.

### POS

- Configurable payment methods reference existing `CASH_BANK` sub-account codes.
- Profiles bind location, warehouse, users, permitted methods, discount limit, returns and
  price override; changing profile clears stock/tender context.
- Workstation catalogue has image, category, search, barcode scan/enter and stock.
- Split tenders, change only from change-enabled methods, receipt and transaction register.
- Partial/full returns preserve original price/tax/cost, choose cash/bank/credit, restock
  or write off, use the original sale session for cash and create a linked credit/refund.
- Discount rules have scope, profiles, limits, effective dates and override records;
  applied discounts are registered.

### Assets

- Movement-derived register: acquisition, addition, opening depreciation, depreciation,
  revaluation, impairment, impairment reversal, transfer and disposal.
- Original cost is never overwritten; carrying amount is derived; impairment is separate
  from accumulated depreciation.
- Acquisition/capex support generated, linked or register-only treatment and settlement
  account selection; depreciation runs create linked journals; disposal records proceeds,
  costs, settlement and gain/loss; opening import is register-only.
- Dedicated Assets reports destination removed; movement/opening schedules retained.

### Manufacturing

- BOM-free production consumes stock inputs at actual/batch cost, absorbs incurred or
  previously recorded costs, produces a valued batch and posts a balanced journal.
- Optional BOM/routing/work-order/scrap/subcontracting flows retained.

### HR and payroll

- Added working calendars and a dated attendance register; attendance, paid/unpaid leave,
  overtime and working-day policy drive payroll.
- Contract revisions are versioned; mid-period contracts are resolved per working day;
  partial periods, join/separation and unpaid days are prorated and explained.
- Runs show exceptions instead of silently excluding employees; approved runs preserve
  immutable snapshots; approval posts salary/deduction/net-wages journals and payment
  settles from the selected bank account.

### Drive and images

- Personal folders/files with upload, download, inline preview, sharing and removal.
- System attachments are linked to source records, shown in evidence, and cannot be
  removed or modified independently.
- The shared item editor uploads item images as protected attachments; the saved image is
  used by POS and other interfaces. Saving an item stays on the item; cancel does not
  mutate the saved image.

### Approvals, reports and UX

- Approvals has distinct views, full source inspection, remarks, approve/reject/return,
  creator correction/resubmission, versioning and history; approval, posting and
  operational status are separate.
- Reports provide individual trial/P&L/position/cash flow/equity/revenue/ageing
  destinations; trial has head/group/code/name/opening/movement/closing columns,
  hierarchy/subtotals, export and ledger drill-through; cash flow derives cash/bank
  accounts and classification from configured chart data.
- Forms generally save and remain on the saved document; invalid input is retained;
  unsaved-change guards apply; posted/pending records expose only valid actions.
- Responsive and dark-theme checks completed at 390/768/1440 widths.

## Verification

- Native suite: 71/71 pass.
- Plan validation: 269 requirements / 20 families pass.
- JavaScript parse check: 175 files pass.
- Built-route crawl: 122 routes, 0 rendered `undefined`/`NaN`/object leakage/window errors.
- Interaction probes: POS split sale and partial return; invoice approval return/resubmit/
  approve; tax-adjustment approval; asset lifecycle; BOM-free production; payroll
  calculation/approval/payment; item image in POS; Drive upload/remove/protection;
  settings numbering/approval/negative-stock/identity effects; report reconciliation.
- Full record and defect corrections: `AUDIT-2026-11-30.md`.
- Scope reconciliation: `SCOPE-RECONCILIATION-2026-11-30.md`.
- Integration contract: `BACKEND-HANDOVER.md` and
  `contracts/frontend-command-contract-v1.json`.

## Boundaries

The implementation remains browser-session only. It does not persist records, enforce
server permissions, hold real customer data, run statutory payroll or claim full IFRS
asset accounting. Finance and broader BI remain deferred by the latest owner direction;
other approved scope stays in the catalogue and handover. The owner and independent
reviewer must still accept the result.

## Post-implementation re-audit corrections

A fresh three-cycle audit after this checkpoint is recorded in
`REAUDIT-2026-11-30.md`. It corrected the stock-issue crash, invoice/purchase stock and
COGS linkage, tax GL postings, asset revaluation ordering, discount/return arithmetic,
ledger dimensions, item-image attachment lifecycle, invoice tender validation,
manufacturing input/account controls, payroll working-day/contract-gap controls and stale
module links. The verification evidence in that record supersedes the earlier checkpoint
where they differ.

## Independent-review correction pass

Added `ui/transaction.js` with snapshot/rollback registration across mutable stores and
wrapped POS, invoice, return, asset, production, payroll, approval and stock-adjustment
operations. Added frozen accounting snapshots so later item/asset/tax/payment-method
changes cannot rewrite posted history. Advance receipts/applications, stock adjustments,
counts, revaluations and unlinked receipts/issues now reach the ledger; opening stock and
fixed assets reconcile to their control accounts. Added shared item-account rules, period
checks for assets/production/payroll, approval assignment/history, and retained Node and
browser regression tests (`npm run design:test`, `npm run design:browser`). See
`REAUDIT-2026-11-30.md` and `BACKEND-HANDOVER.md`.


## Mandatory reconstruction follow-through — 30 November 2026

The owner's functional/accounting/interface reconstruction supersedes the completion scope
recorded above. The corrected implementation is summarised in
`SYSTEM_LOGIC_MAP.md` §14 and `CONTEXT_HANDOFF.md`; per-destination acceptance conditions
are in `INTERFACE-ACCEPTANCE-2026-11-30.md`. Contract version 2 adds import batches,
posted-only reporting, trial/ageing structure, asset component/life rules and the universal
register/form standard. Retained evidence is the expanded Node suite and the twelve
browser journeys, not the earlier narrative audit.

## Professional ERP access and POS increment — 30 November 2026

The newer owner mandate supersedes the access/POS completion claims above. The implemented
increment is specified in `PROFESSIONAL-ERP-ACCEPTANCE-2026-11-30.md` and
`SYSTEM_LOGIC_MAP.md` §15: deterministic simulated roles/scopes/limits/field restrictions,
a complete People & Access workspace, cashier workstation checkout/settlement/hold/focus,
line-based returns, profile/method/discount editors, POS transaction register and
single/two-stage approval routing. Contract version 3 is the machine-readable handover.
Retained evidence is the expanded Node/browser suites and dated screenshots under
`docs/design/evidence/`.


## Native FBR/PRA e-invoicing and full browser audit — 30 November 2026

A later owner mandate added native FBR Digital Invoicing and PRA e-invoicing. The browser
implementation is a simulation: it records only clearly labelled simulated acknowledgements,
never calls an authority and never fabricates an official number or QR. The separate
Integrations destinations, statutory invoice/POS actions, registers, exceptions,
reconciliation, print formats, permissions/entitlements and research/backend gates are
recorded in `STATUTORY-EINVOICING-INTEGRATIONS.md`, contract version 4 and
`SYSTEM_LOGIC_MAP.md` §16. The whole registered application was revisited through the
browser crawl, mobile light/dark checks, 19 interaction journeys and dated screenshots.


## Dedicated visual and usability gate — 30 November 2026

A separate visual/usability acceptance gate was completed after the statutory increment.
The full page-specific record is `VISUAL-USABILITY-ACCEPTANCE-2026-11-30.md`. It covers
all 181 business destinations and 12 operator/commercial portal pages at 1440/768/390
pixels in light and dark themes, representative interactions, populated records, document
states, permissions, print formats and three audit cycles.

The final cycle passed 1,158 rendered checks with no missing heading, duplicate
page/panel title, duplicated primary action, horizontal page overflow, rendered bad value,
JavaScript error or owner access denial. The shared shell/design system corrections
include navigation grouping, scrollbar theming, duplicate-heading/action suppression,
column-selectable registers, truthful statutory labels, portal context/access, mobile POS
cart reachability and A4/80 mm print layouts.

Visual acceptance does not assert accounting or functional completeness. The control-
account versus open-document receivable difference and missing item-level revenue in sample
data remain explicit. Independent project-supervisor visual review and owner acceptance
remain outstanding.
