# System logic map — SAVEN accounting and settings

This is the single map of **what the system does, why, and where it was decided**.
Read it before adding anything. If a new instruction contradicts something here, the
conflict is listed in §11 first, so the two can be discussed instead of silently
overridden.

Rule of precedence: **newest explicit owner feedback wins**, and the decision log is
amended to say what it superseded. Nothing is deleted from the log.

Companion documents:

| Document | Purpose |
|---|---|
| `DECISIONS-2026-11-21.md` | every decision, in the order it was made |
| `CONTEXT_HANDOFF.md` | how to resume work in a new session |
| `CHECKPOINT-2026-11-28.md` | full technical checkpoint: tax requirements, behaviour, code map, evidence, gaps |
| `FRONTEND-COMPLETION-AUDIT.md` | basic UI rules, module audit, data models and phased completion plan |
| `AUDIT-2026-11-29.md` | four-category, three-pass audit evidence and honest architecture boundary |
| `REAUDIT-2026-11-29.md` | fresh three-cycle re-audit: cycle findings, regressions and production-oriented acceptance |
| `FRONTEND-COMPLETION-2026-11-29.md` | settings/roles/access, approval visibility, conversion and form-behaviour completion audit |
| `BACKEND-HANDOVER.md` | complete frontend-to-backend functional specification, data, permissions, postings and API contract |
| `SCOPE-RECONCILIATION-2026-11-29.md` | planned-destination reconciliation and acceptance withholding for remaining module scope |
| `MODULE_MAP.md` | module and page descriptions |
| `MODULE_PAGES.md` | generated page register with states |
| `ACCOUNTING_WORKFLOWS.md` | workflow detail |
| `BACKEND_CONTRACT.md` | command, identity and audit contract |
| `FORMS_AND_VIEWS.md` | form and view inventory |

---

## 1. The shape of the product

- One business per session. The business is chosen at **sign-in**; the topbar shows
  its name, never a switcher.
- Books are **company-wide**. Locations and projects are data fields that slice the
  same ledger; they never hold balances of their own.
- Every financial effect is a **balanced journal**; there is no other way to change a
  balance.
- A **control account** is an account whose balance is the sum of its sub-accounts
  (parties, bank accounts, cash custodians). Ordinary accounts have no sub-accounts.
- Two doors to the same data: a **register** lists records, a **form page** creates or
  edits one. There is no inline create form on a register.

---

## 2. Page map and state

### Accounting

| Page | State | Owns |
|---|---|---|
| Dashboard | complete | position, cash trend, ageing, attention, recent journals |
| General ledger | complete | every posting line; filters, columns, totals, export |
| Journal entries | complete | journal register; row opens the journal form |
| Parties | complete | customers and suppliers, statements, access |
| Cash & bank | complete | cash and bank sub-accounts, balances at a date |
| Payment / Receipts | complete | receipts and payments, several methods, oldest-first allocation |
| Advances | complete | customer advances received, supplier advances paid, balances and application to open documents |
| Sales invoices | complete | invoice register with document/payment/inventory status, separate print icon, linked cancel/delete and guarded payment action; returns |
| Purchase bills | complete | bill register with document/payment/inventory status, linked cancel/delete and guarded payment action; returns |
| Chart of accounts | complete | account register and form; heads, groups, controls, balances |
| Reports | complete | revenue, ageing, trial balance, P&L, position, cash flow, equity |

### Taxes

Taxes is a top-level module. Accounting no longer carries a tax page.

| Page | State | Owns |
|---|---|---|
| Rules | complete | system-numbered rule register/form: nature, several item groups or several items, tax-exclusive rate, effective dates; conflicting specific scopes are blocked; no account or authority field |
| Authorities | complete | multi-nature authority register/form; name, registration, frequency, status and natures; six tax tabs plus final sales tax payable; search, balances as at a date, sorting |
| Tax ledger | complete | all entries from invoices, bills, returns, adjustments and closings; filters, sorting; invoice/bill rows open the source, adjustment/closing rows open the prefilled tax-entry form, opening rows open a read-only record |
| Parties | complete | six tax-nature tabs plus final sales payable, as-at balances, no base column, Verified/Unverified |
| Tax entry | complete | three types: adjustment (all six natures, partial/date, authority and offset follow the nature), withholding payment and closing (sales return, final sales payment, income tax); effective vs filed date with filed-on >= period end and no future dates; bank/cash sub-account support; status workflow New → Draft → Pending approval → Posted → Cancelled → Deleted; row opens the prefilled form with only valid actions |
| Default accounts | complete | six control accounts, six default authorities, closing accounts and the sales-tax calculation basis |

### Operations

| Module | State | Covers |
|---|---|---|
| Inventory | working | inventory ledger and new entry form, invoice-linked partial receipts/issues, warehouses, balances, receipts, deliveries, transfers, counts, adjustments, valuation, reorder, reports, settings |
| Manufacturing | working | BOMs, routings, work centres, planning, work orders with release/issue/produce/close, scrap, costing, reports; subcontracting described |
| Assets | working | categories, register, acquisitions, depreciation run, impairment, transfers, disposals, reports |

All three are derived from one stock/asset ledger: balances are computed, never stored,
so the pages cannot disagree. Links: the shared item master, warehouses → accounting
locations, movements carrying project and location, production changing stock value.

### Settings (Workspace settings)

Company · Accounting · People & access · Periods · Forms & fields · Saved views ·
Print & templates.

Settings → Accounting is tabs of registers, each with a form page (or a configuration
form where it edits one object):

| Tab | Kind |
|---|---|
| Numbering | configuration form |
| Control accounts | configuration form |
| Projects | register + form page |
| Locations | register + form page |
| Cost centres | register + form page |
| Party groups | register + form page |
| Item groups | register + form page |
| Approvals | configuration form |

Accounts and accounting groups are not Settings tabs; they live in Accounting → Chart
of accounts. Tax rules, authorities and tax default accounts live in the top-level
Taxes module.

Settings → Periods owns the period lock: closing a past period locks it, and only an
administrator may lock or reopen.

Settings also holds **Inventory** and **Manufacturing** defaults (costing, negative
stock, accounts, warehouses; issue policy, BOM requirement, work centre, accounts) and
a **print register with one template per document**.

`FORM_AUDIT.md` records the form/register audit: every page and editor renders, the
fields added this round, and the bounded items still open.

---

## 3. Registers and forms — the universal interaction

1. A register page shows only the list, with:
   search (instant, caret preserved), filters relevant to that record, a
   **permanent horizontal scroll indicator above the table**, “shown of total” count,
   and a footer total that follows the filters.
2. Creation is the **page action** at the top right. There is no second create button
   inside the panel.
3. **Clicking anywhere on a row** opens that record.
4. The form opens on its **own page**: `mode=editor` and, when editing, `code=<id>`.
   The URL is therefore bookmarkable, refreshable and back-button friendly.
5. Save returns to that record’s register; Cancel returns without saving.
6. One form component serves create and edit — never a separate edit dialog.

State decides the actions:

| Document state | Form | Allowed |
|---|---|---|
| Draft | editable | save, submit, submit for approval, duplicate, delete |
| Returned from approval | editable | same as draft |
| Posted | read-only | cancel, duplicate, delete once cancelled |
| Cancelled | read-only, no ledger effect | delete, duplicate |

---

## 4. Master data — who owns which field

| Record | Fields that matter | Access fields | Notes |
|---|---|---|---|
| Party (customer/supplier) | code, name, type, group, contact, phone, email, currency, terms, credit limit, opening, tax id, status, address, notes | allowed projects, allowed locations | the sub-account of 102001 or 201001 |
| Cash / bank sub-account | code, name, control head, kind, bank, branch, IBAN/reference, currency, opening, status, notes | allowed projects, allowed locations | the sub-account of a bank or cash control |
| Item | code, name, group, unit, description, income head, expense head, tax rule, tracked flag, sale/purchase price, status | — | shared with Inventory; quantity lives there |
| Tax rule | system number, name, nature, rate (tax-exclusive), groups[] or items[], effective from/to, status, line override, description | allowed projects, allowed locations | a default, never a posting; the line price is always net; control account and authority are set per nature in Default accounts; specific scopes must not overlap |
| Project | code, name, manager, state, start, end, budget, description | — | data field, no balance |
| Location | code, name, kind, address, contact, phone, notes | — | a branch is a location kind |
| Accounting head | five classes only: asset, liability, equity, income, expense | — | never a user-created register |
| Accounting group | class, two-digit group number, name, description, state | — | tags accounts for statements; number becomes the code segment |

Access lists are **not** permissions. They narrow what can be picked; they never
restrict the ledger and never change a balance.

---

## 5. Journals

### Header
date, posting time, voucher number, subtype, **one location for the whole voucher**,
narration, evidence, audit strip (created by/at, source, submitted by), custom fields.

### Lines
**account → project → party / sub-account → cost centre → debit / credit.**

- Account is first because it decides whether a party is required and which parties
  are offered.
- Project and location are chosen before the party so the party list can be narrowed
  by what that party is allowed on.
- Cost centre comes after the party; amount last.

### Rules
- A line must have a source account and one positive debit or credit.
- Debits must equal credits before submission.
- **Every control line needs a party or sub-account, with no exception.** Adjustment
  no longer bypasses it (decision 81).
- Party options are filtered by the account kind (customer, supplier, bank, cash) and
  by the party’s allowed projects and locations.
- Changing the project or location clears a party that is no longer allowed.
- Posting guards: no future time, nothing before the business was created, nothing in
  a closed period.
- The number series is frozen after the first document; numbers are never reused.

### Lifecycle
Draft → (submit) → Posted. Submitted for approval → Posted or Returned (editable).
**Cancel** removes the ledger effect and keeps the register row; **Delete** removes it
from the register (draft or cancelled only); **Reversal is optional** and only used
when the correction must stay visible. The audit log keeps everything.

---

## 6. Balances and control accounts

- Balances exist only on accounts.
- A control account’s balance equals the sum of its sub-accounts. The register pages
  show the sub-account detail; the chart shows the head balance.
- **Profit and loss by project or location works** because every line carries the
  dimension.
- **Balances are not sliced by project or location.** That would need the dimension on
  documents and open items, with an unallocated bucket; it is deferred until the party
  subledger is the source (decision 48).
- Cash & bank can be read **at any date**: current, or the close of a chosen day, with
  the current figure kept underneath (decision 82).

---

## 7. Payments, invoices, taxes

- **Returns** are documents against an invoice or bill. A return is numbered `SR-` or
  `PR-`, reduces the original's balance (partially or completely) and leaves the
  original posted with its number. The Returns tab lists them and can create one
  without opening the invoice first.
- **Payments** settle the oldest open documents first; the remainder is an advance.
  A single document may use bank, cash or an existing advance, and an invoice can
  record its own payment while it is created.
- An invoice balance is **gross − returned − paid**; the register shows all three.
- **Invoices and bills** carry party, dates, terms, reference, location, narration,
  lines with quantity and price, and tax at the rule’s rate. They are session records
  until ledger posting exists.
- **Taxes**: rules are defaults (nature, tax-exclusive rate, scope, effective dates,
  access) with a system number. Prices are always tax-exclusive; there is no
  inclusive mode. The authority is set per nature in **Default accounts**; an invoice or
  bill chooses the authority for its output/input tax and defaults to that setting.
  Registers are derived from the tax lines on invoices, bills and returns, plus tax
  adjustments. Withholding is a liability that is never ours; advance tax is our asset.
  **Parties** has six tax-nature party tabs plus final sales payable (one per nature); **Tax entry** has three clear
  types: adjustment, withholding payment and closing. An adjustment works for any of the
  six natures, changes a chosen amount/date and leaves the rest to carry forward. Changing
  the nature rebuilds the authority list and switches the offset between 503002 (asset
  natures) and 403001 (liability natures). A closing works at the effective
  period-end date, closes all open sales tax input/output/advance sales for the authority,
  and moves the net to the **Final sales tax payable** control or the final receivable.
  Final sales payment pays that control; income tax closing applies advance income tax to
  expense/payable. The filed-on date is separate from the effective date. Bank/cash
  sub-accounts are selected where payment is made.

  Tax statistics are three views of the same entries: the **control account** is the
  total for one nature, the **authority sub-account** is the total for one authority,
  and the **party balance** is the total for one party. The six natures are kept
  separate; there is no merged tax balance.
- The fixture records none of the withholding or advance, so those pages show a
  visible gap rather than an invented number.

---

## 8. Reports

Ageing, trial balance, profit & loss, financial position, cash flow and equity are tabs on one page
and are all built from the same ledger, so they cannot disagree with the trial
balance. Statutory presentation, comparatives and indirect cash flow are explicitly
not claimed.

---

## 9. Numbering

- `NUMBERING` in the accounting model is the single source: journal prefix with month
  and year segments, sales, purchase, payment and receipt prefixes, next number and
  padding.
- Journals are generated as `JV-MM-YYYY-0001` (prefix · month · year · padded
  sequence) from those settings.
- Settings → Accounting → Numbering renders and saves the same value. Creating a new
  journal re-reads it. A series is frozen after its first document; numbers are never
  reused.

---

## 10. Settings ↔ documents

- Control accounts, numbering and approval policy are set in Settings. Tax default
  accounts and authorities are set in Taxes. These are what the document forms refer to.
- Custom fields added in Settings → Forms & fields appear on the journal’s **More info**
  tab and save with the draft.
- The company identity prints on every document.
- The period lock in Settings → Periods and the close checklist share one switch.

---

## 11. Conflicts and supersessions

| Item | Earlier decision | Current rule | Decision |
|---|---|---|---|
| Location on journal lines | per line | one location on the voucher header | 35 → 39 |
| Adjustment may omit the party | allowed | **never allowed**; every control line needs a party | 81 |
| Projects/Locations pages | built as pages with dashboards | removed; data fields created in Settings | 42/53 → 69 |
| Setup inside Accounting | accounting page | Settings module, Accounting tab | 54 → 69 |
| Cash & bank statistics strip | four KPI figures | removed for now | 80 |
| Create button inside register | second “New …” in the panel | page action only | 76 |
| Journal row → record page | inline detail page | journal form page, state-aware | 83 |
| GL row → detail dialog | inline expansion | opens the document in its own page | 88 |
| Back to register | always journals | returns to the register being edited | 87 |
| Journal numbering | `JV-MM-YYYY-0001` in the form vs `JE-2026-` in settings | one source: settings define the series, the form composes it | 89 (resolved) |
| Cash & bank statistics | four KPI figures | removed; the cash flow report answers it for this phase | 90 (resolved) |
| Settings registers | tables with inline forms | registers with form pages; groups added | 93/94 (resolved) |
| Taxes in Accounting | taxes page | moved to the top-level Taxes module; the Settings tax tab was removed | 97, 255 (resolved) |
| Period close in Accounting | checklist page | Settings → Periods owns the lock | 99 (resolved) |
| Party statement page | party page with statement | Open leads to the GL with the party filter; row opens the form | 95 (resolved) |
| Cash statement page | rows opened the form only | Open leads to the GL with the sub-account filter | 96 (resolved) |
| Chart and trial | split view + separate trial page | one page, two tabs, register and trial | 98 (resolved) |
| Document cancel/delete | journals only | every document uses the same lifecycle; returns get their own flow later | 91 (resolved) |

### Open questions

None of the recorded conflicts is open. The remaining work is a scope list, not a
disagreement: payments and invoices review, every form reviewed field by field, print
formats, settings pages review, then posting, persistence, bank reconciliation and
permissions. See §100 of the decision log.

---

## 12. Decision index

| Round | Sections | Theme |
|---|---|---|
| 1–2 | 1–21 | shell, module map, accounting scope, ledger, journals, taxes |
| 3 | 22–27 | one picker, sub-account filtering, identity, dimensions explained |
| 4 | 28–32 | selection bug, upload, scrollbar, cancel/delete semantics |
| 5 | 33–37 | line fields, subtype only, location on lines (later superseded) |
| 6 | 38–46 | scroll indicator, header location, company switching, dimension pages |
| 7 | 47–51 | projects and locations as data fields, ledger totals, supplied icons |
| 8 | 52–56 | totals simplified, pages removed, tabbed Setup, membership |
| 9 | 57–63 | cash & bank, items, taxes, reports, chart, trial |
| 10 | 64–69 | control heads as data, parties, payments, invoices, close, Settings |
| 11 | 70–72 | complete and editable forms |
| 12 | 73–76 | register/form separation, single create button |
| 13 | 77–82 | table scrollbars, row editing, control-party rule, balances at a date |
| 14 | 83–85 | journal opens in form, GL party/sub-account, scrollbar on top |
| 15 | 86–88 | journal export, back to register, GL rows open documents |
| 16–17 | 89–100 | numbering, cash statistics, settings registers, taxes, period lock, statements |
| 18–20 | 101–115 | controls, balances at a date, register/form split, one create button |
| 21–24 | 116–132 | scroll tracks, row editing, control-party rule, dimensions as data |
| 25–27 | 133–140 | journal register columns, reversal, party reset, custom columns |
| 28 | 141–146 | journal dates, party form corrections, opening journal, reconciliation register |
| 29 | 147–153 | form dropdown row fix, optional policy fields, policy log, recon header menus, field styling |
| 30 | 154–158 | one custom select component, CB numbering, cash and payments register parity |
| 31 | 159–165 | payment module settles documents, PAY/RCPT numbering, no tax on payments |
| 32 | 166–169 | floating lists escape table cells, cheque removed, invoice balances follow settlements |
| 33 | 170–173 | every list searchable, inner scroll keeps it open, placement stays beside the field |
| 34 | 174–182 | debounced search, invoice registers/form, withholding, uploads, previews, tax defaults |
| 35 | 183–185 | Taxes linked into Accounting, invoice register fits, item row widths |
| 36 | 187–193 | tax account subtype/override, withholding defaults and party register, row layout, payment voucher |
| 37 | 194–196 | per-line discount, tax on discounted or original amount, policy version |
| 38 | 197–199 | payment voucher preview, complete read-only opened documents |
| 39 | 200–208 | item statistics, reports and taxes as modules, advances, returns, stock section, one items page |
| 40 | 210–212 | default item account rules, inventory cost entry, cost-of-sales account |
| 41 | 213–217 | advance balance after application, advance entry previews, ADVA application documents |
| 42 | 220–222 | bill inventory receipt/clearing, advance account filtering, document overflow menu |
| 43 | 223 | duplicate preview removed |
| 44 | 224–225 | return entries, inventory reversal, exact invoice price |
| 45 | 226–228 | payment/stock menu actions, stock editor, return stock movement |
| 46 | 229–231 | full logic sweep, menu/return fixes, verification results |
| 47–49 | 232–237 | item row widths, split payments, full-width workspace and table scroll |
| 50 | 238–239 | single Return action, closeable document menu |
| 51 | 240–246 | chart architecture: six-digit codes, controls, tax authorities, fixed assets |
| 52 | 247–250 | tax controls per type, authorities as sub-accounts, party tax reconciliation |
| 53 | 251–255 | tax module: six natures, authorities tabs, entries, party reconciliation, rules form |
| 54–55 | 256–259 | tax verification, accounting groups in the chart, accounting-heads tab removed |
| 56 | 260–262 | documentation alignment, supersessions, implemented vs target |
| 57 | 263–268 | tax authority form/filters, entry links, reconciliation adjustments, calculation under defaults |
| 58 | 269–272 | tax-exclusive prices, adjustment voucher entry and offset, full reconciliation form |
| 59 | 273–278 | authority defaults, system-numbered rules, merged reconciliation tabs, standard tax registers, authority routing |
| 60 | 279–281 | explicit offset accounts, six party-balance tabs, rule conflict detection |
| 61 | 282–284 | authority jurisdiction removed, party as-at date and base removal, tax closing proposal |
| 62 | 285–286 | separate Adjustments page, Unallocated party, tax-control offset guard |
| 63 | 287–290 | unified Tax entry page, closing settlements, bank/cash sub-accounts |
| 64 | 291–294 | three entry types, final sales payable control, effective/filed dates, sample data |
| 65 | 295–296 | adjustment supports all six natures; authority and offset follow the nature |
| 66 | 297–301 | session checkpoint; all-six adjustment evidence, closing/final payable, gaps |
| 67 | 302–306 | six-digit chart migration, filing-date guard, richer sample data and rules |
| 68 | 307–309 | recorded vouchers open in the full tax-entry form with Save/Delete/Print/Cancel; opening rows open a read-only record |

---

## 13. Pending and incomplete

- Every form needs a field-by-field review, and its effect on register columns.
- Subcontracting flow, standard-cost comparison, module defaults moved into Settings.
- Field-by-field form audit and print formats review.
- Posting from operations to the ledger, persistence, permissions.
- Print formats and the remaining settings pages need review.
- Posting: invoices, payments and tax entries record session documents but do not write
  the ledger.
- Closing entries (adjustment, withholding payment, closing) are built. Tax-period
  snapshots, filing state, lock, annual carry-forward and the full period model remain a
  proposal in `TAX-PERIOD-CLOSING.md`. Final sales tax receivable/refund payment is not
  built.
- Party balances by project/location (deferred, needs the subledger).
- Six-digit account codes and chart migration are implemented in the demo: 40 accounts
  with no four-digit aliases, including 202001/104001/202005/202002/102002/102004/
  202006/102006/202007/503001 and the fixed-asset/WIP accounts. Production-data
  migration remains a separate controlled gate.
- The chart rebuild follows `docs/design/CHART-OF-ACCOUNTS-DESIGN.md`; no code has
  changed for it yet.
- Permission enforcement; settings are not enforced by the server yet.
- Persistence: every record lives in the browser session and is lost on reload.
- Per-line invoice tax override, withholding allocation and negative-stock
  enforcement are not built.
- The invoice form now has item rows, withholding and a record-payment section; what
  remains is invoice numbering, per-item-group tax scope, per-row tax override,
  multi-currency and cancelling a saved invoice. Payments settle documents; advances,
  editing a saved payment, posting and multi-currency remain.
- Cheque tracking, if required, needs an instrument/reference field or clearing
  account; it is deliberately not a payment method (§167).
- Reconciliation is a recording tool; there is no automatic statement matching.


---

## 12. 30 November 2026 functional reconstruction

The source of truth for this increment is `FRONTEND-COMPLETION-2026-11-30.md`,
`SCOPE-RECONCILIATION-2026-11-30.md`, `AUDIT-2026-11-30.md` and
`BACKEND-HANDOVER.md`. The following replaces earlier statements that modules were
independent or that POS/assets/manufacturing/HR/Drive/Approvals were only samples:

- Every posted document derives one balanced voucher. The ledger, trial balance, P&L,
  financial position, cash flow, party and cash balances read that same set. The browser
  derivation is a fixture, not the backend posting architecture.
- Document ownership: Selling owns quotations, orders, deliveries, invoices and returns;
  Buying owns RFQs, orders, receipts, bills and returns; Accounting owns journals/GL and
  payments/receipts; Approvals owns review; Reports owns statements.
- POS is profile/session based. Payment methods reference `CASH_BANK` sub-accounts. One
  checkout transaction produces invoice, receipt, tender allocations, tax, stock and COGS.
  Returns preserve original price/tax/cost, choose a refund method, restock or write off,
  and use the original sale session for cash.
- Assets use a dated movement stream. Carrying amount is derived; impairment and
  revaluation are separate from accumulated depreciation; opening/register-only movements
  are marked; depreciation is a period run; disposal derecognises and records gain/loss.
- Manufacturing supports simple production without a BOM: consume inputs, absorb/incur
  costs, produce a valued batch and post a balanced journal. BOM/work-order flows remain
  optional.
- Payroll consumes calendars, attendance, leave and overtime; resolves contracts per
  working day; prorates partial periods; reports exceptions; posts salary/deduction/net
  wages; preserves approved snapshots.
- Drive distinguishes personal files from source-controlled system attachments. Item images
  are protected Drive attachments shared with POS through the item master.
- Approvals has pending/my/returned/rejected/completed views, source inspection, remarks,
  versioned resubmission and history. Approval, posting and operational states are separate.
- Settings are effective configuration: numbering, approval policy, negative stock,
  default accounts and company identity were exercised against their workflows.
- The build remains session-only and does not claim backend persistence, authorization or
  statutory compliance.

## 13. Independent-review correction pass

- `ui/transaction.js` is the shared simulation boundary. Mutable stores register once;
  operations snapshot all and restore all on error. No module may commit partial financial
  or operational effects.
- Posted history snapshots treatment: invoice/bill lines and accounts, return lines and
  original cost/accounts, payment/refund and advance controls, asset journals, payroll
  snapshots, production journals and tax entries. Master-data changes affect only future
  transactions and explicit previews.
- Advances, stock adjustments/counts/revaluations and unlinked receipts/issues derive
  ledger vouchers. Opening stock and fixed assets reconcile to inventory and fixed-asset
  controls; a balanced trial alone is not treated as proof.
- Shared item-account rules live in `ui/item-accounts.js`. Period checks apply across
  purchase/sale, inventory, assets, production, payroll, tax and POS.
- Approvals carry assignment and retained submitter/approver/version history.
- Retained regressions: `tests/design-transaction.test.mjs`,
  `tests/design-accounting.test.mjs`, `tools/design-regression.mjs`.

## 14. Mandatory reconstruction corrections — 30 November 2026

The owner's functional, accounting and interface reconstruction mandate supersedes the
earlier completion claims. This section records the corrected rules now implemented in the
design fixture. The backend contract remains authoritative for durable behaviour.

### 14.1 Registers and document behaviour

- Every register uses compact rows, meaningful default columns, search/filter, sorting,
  sticky headers, totals, large-record navigation, CSV/print and direct row access.
- Every document form follows the six-part order: identity/status, main information,
  transaction lines, totals/additional information, supporting documents, related
  transactions/history. Master records use searchable selectors.
- Save keeps the saved document open. Posted fields are not editable. Errors preserve
  entered values. Leaving an edited form warns before discarding unsaved work. One primary
  action exists for the current state.

### 14.2 Trial balance and posted-only reporting

- The default trial balance is a flat account register with exactly `Head`, `Group`,
  `Account code`, `Account name`, `Opening Dr`, `Opening Cr`, `Period Dr`, `Period Cr`,
  `Closing Dr`, `Closing Cr`.
- One row per account; no group separator rows or repeated Ledger buttons; row click opens
  the ledger; grand totals; date filters; head/group filters from the chart.
- Full-ledger reconciliation is separate. A filtered subtotal is labelled as such and is
  never called an imbalance.
- General ledger, trial balance, statements, ageing, party statements, account balances and
  dashboards read posted documents only. Drafts, pending approvals, rejected and cancelled
  documents do not enter financial results.

### 14.3 Ageing

- One Ageing destination with horizontal Receivables and Payables tabs; only the selected
  table is shown. The depreciation schedule is removed.
- Summary columns: `Party code`, `Party name`, `Not due`, `1–30 days`, `31–60`,
  `61–90`, `91+`, `Total outstanding`; drill-down columns: `Reference`, `Document date`,
  `Due date`, `Original amount`, `Allocations`, `Adjustments`, `Outstanding`,
  `Days overdue`.
- Figures derive from actual invoices, bills, opening obligations, dated payments,
  allocations, returns, advances and advance applications at the selected as-at date.
  `spread()` and all fabricated party distributions are removed. Unallocated
  receipts/advances and control differences are separately identifiable.
- A dated allocation, return or advance application affects ageing only when its date is on
  or before the selected as-at date. The control-account comparison is recomputed at the
  same date, so a historical view reconciles to its historical control balance.
- The same open-document data feeds party statements, receivable/payable registers, payment
  allocation forms and dashboard balances.

### 14.4 Assets

- The register exposes original cost, additions, revaluation, gross carrying amount,
  accumulated depreciation split by original cost/additions/revaluation, total accumulated
  depreciation, impairment and NBV separately, plus identification, dates, life, method,
  rate and status. Supplier, source document, custodian, serial, residual, disposal date and
  proceeds are available through the column chooser. It supports an as-at date and shows
  explicit register-to-ledger differences rather than forcing them to zero.
- The register and the trial balance/general ledger read the same posted asset journals.
  Each acquisition posts on its own acquisition date, opening accumulated depreciation is a
  separate opening journal, and one period-end run posts the period charge. A remaining
  difference is investigated as a posting or register defect, not accepted as decoration.
- Useful life is stored in years; months are derived (7 years = 84 months). The prior
  seven-months display is corrected.
- Asset detail has Overview, Acquisition and capitalization, Depreciation, Revaluation and
  impairment, Transfers and custody, Accounting entries, and Evidence and history tabs.
- Independent forms cover acquisition, subsequent capital expenditure, capitalised
  borrowing costs, revaluation, impairment/reversal, depreciation, transfer and disposal.
  Generated, linked and register-only treatments prevent duplicate journals.
- Depreciation is tied to one accounting period. A run at any period-end date charges each
  eligible asset once, prorates from the in-service date, considers additions/revaluation/
  impairment/residual/disposal (including charging a disposed asset only to its disposal
  date) and splits the movement across components. Running the same period with another
  date is refused. Register headers sort by identification, financial or status columns.

### 14.5 Import

- A standalone Import module provides New import, Import history, Opening balances, Data
  templates, and Validation/reconciliation.
- Supported types: chart of accounts, customers/suppliers, items/warehouses, opening
  receivables/payables, opening GL, opening inventory/batches, fixed assets/historical
  balances, employees/opening HR data and supported transaction documents.
- The process is select type → upload file → map columns → validate/preview → correct or
  confirm → import/reconcile. Batch number, source filename, mapping, row results, errors,
  created record references, user, timestamp and source signature are retained.
- An identical completed source signature is blocked. Opening GL must balance and share one
  effective date. Valid rows apply in one transaction; any failure rolls the whole batch
  back. Imports use the same validation and posting rules as manual entry.

### 14.6 POS, manufacturing and posting integrity

- POS Profiles has a `New profile` action and payment methods have a `New payment method`
  action; each opens an independent editor page. The profile page no longer offers New Sale.
- Production cost lines require a classification and selected source account: newly
  incurred, previously recorded (source transaction required) or already in WIP. The
  selected source account is credited; WIP is never credited automatically. Repeated
  capitalization of the same source reference is rejected.
- A posted journal ID may not be overwritten. An identical retry returns the original
  journal; conflicting content is rejected and must use a linked correction/reversal.
- Accounting and operational event dates remain distinct. A later delivery/receipt movement
  keeps its own date rather than inheriting an earlier invoice date. Invoice-linked goods
  receipts post inventory against clearing on the receipt date; goods issues post cost of
  sales against inventory on the issue date. Revenue remains on the invoice date.
- Sales returns record custody per tracked line. Sellable goods restock at their original
  cost and reverse inventory/cost of sales. Damaged goods reverse revenue, tax and the
  receivable only; they are not restocked and their cost remains expensed.
- POS sales post inventory relief and cost of sales on the sale date. POS returns reverse
  inventory/cost of sales only for the lines returned as sellable.
- Manual inventory ledger, receipt, issue and transfer commands share the transaction
  boundary with their journals. A failed line leaves neither a stock movement nor an
  orphan journal.
- Configuration history is retained: posting lines, accounts, tax information, dimensions
  and amounts are frozen at posting time.

### 14.7 Retained evidence

`tests/design-transaction.test.mjs`, `design-accounting.test.mjs`,
`design-import.test.mjs`, `design-assets.test.mjs` and
`design-manufacturing.test.mjs` retain Node regressions. `tools/design-regression.mjs`
retains browser journeys for trial columns, ageing tabs/as-at detail, asset register and
detail, import mapping/validation/history/duplicate protection, POS profile/method editors,
draft exclusion, event dates, POS sale/return, invoice stock/return, approval
return/resubmit/approve and failed-operation rollback.

## 15. Professional ERP access and POS increment — 30 November 2026

This section supplements §14. The permanent acceptance conditions are in
`PROFESSIONAL-ERP-ACCEPTANCE-2026-11-30.md`.

### 15.1 Identity and access

- The hardcoded persona is replaced for active navigation and actions by a simulated access
  model (`ui/access-store.js`) with synthetic users, roles, page/action grants, resource
  scopes, financial limits, field restrictions, explicit denials and retained history.
- A role editor is generated from the built page map. It exposes only actions supported by
  each page and groups pages by module. Module-level convenience controls do not replace
  the individual grants.
- Resource scope distinguishes **all eligible** from **explicitly selected**. An empty
  explicit selection denies access; it is not treated as unrestricted. Scopes cover
  company, branch, project, cost centre, warehouse, item group/item, customer, supplier,
  ledger account, cash/bank, employee/department, POS profile and Drive folder.
- Financial authority distinguishes preparation, submission, posting and approval, plus POS
  discount and refund authority. Above-limit documents can route to approval.
- Effective access explains the union of roles, explicit denial, page support, resource
  scope, limits and field restrictions. The protected owner remains all-powerful and cannot
  be denied or acquired by naming a custom role Owner/Administrator.
- Navigation, page rendering, creation actions, exports, approval queues and key posting
  handlers consult the same model. Global search returns allowed actual invoices, bills and
  journals and opens the complete record, in addition to module/workflow matches. Search is limited to visible modules. Department or
  warehouse scopes filter the corresponding registers. Salary/cost field restrictions hide
  the values and are specified for server enforcement on exports/search/reports.
- This is a simulation. Server identity, membership, entitlement, resource and period checks
  are the authoritative boundary.

### 15.2 POS workstation

- Checkout is a purpose-built operating surface: search/barcode, category navigation,
  product cards with images/prices/availability, compact stacked cart, quantity/price/
  discount controls, prominent total, Pay, Hold/Resume and Focus mode.
- Settlement is a distinct interaction. Quick tender allocates the remaining amount; split
  tender, cash received and change are supported. Methods reference Cash & Bank
  sub-accounts. Completing a sale generates linked invoice, receipt, tax, settlement and
  stock/COGS effects.
- Profiles select location/warehouse, methods, item restrictions, discount/refund limits,
  returns and approval, receipt text, session requirement, hold permission and default
  customer. Users only see profiles inside their resource scope.
- Returns use the original sale and selectable lines/quantities, not a numerical line index.
  Condition is per line; damaged goods are not restocked. Refunds use the current authorized
  session/profile; customer credit is available. Returns may occur on a later authorized
  session and preserve original pricing/tax/cost relationships.
- Discount rules have a distinct register/editor and support percentage or fixed amount,
  scope, profiles, effective dates, maximum and approval requirement. Price override and
  discount authority are separate.
- The POS transaction register covers sales and returns with number, date/time, type,
  profile, operator, customer, net, discount, tax, total, settlement, status and linked
  record, with search/filter/export/print.
- Approval policy supports one or two stages, second-stage threshold/approver and
  assignment by configured synthetic user. A first-stage approval advances without posting;
  final approval rechecks authority and limit.

### 15.3 Primary actions and interface quality

- Page-level primary creation actions are specific to the current page: Asset register →
  New asset; POS profiles → New profile; payment methods → New payment method; discount
  rules → New discount rule; Users → New user; Roles → New role; Import history → New
  import; Journal register → New journal; Attendance → Record attendance.
- Duplicate primary creation buttons were removed from the corresponding panels where the
  page header already provides the action.
- Complex interfaces have dated screenshot evidence under `docs/design/evidence/`.


## 16. Native FBR/PRA statutory e-invoicing — 30 November 2026

The research, simulation behaviour and production gates are recorded in
`STATUTORY-EINVOICING-INTEGRATIONS.md`. Implemented rules:

- FBR Digital Invoicing and PRA Electronic Invoicing are separate built-in connectors with
  independent guided setup, registration, environment, credential reference, locations,
  classification, testing, activation, auto-submission and permissions.
- FBR uses the licensed-integrator/PRAL Digital Invoicing API route with bearer-token
  authentication, sandbox/production endpoints, documented invoice/item fields and
  authority-returned IRN/QR. PRA uses e-IMS/Software Fiscal Device onboarding with its own
  POS ID, service category, fiscal-device reference, fiscal invoice number and QR. PRA is
  not a copy of FBR.
- The browser records only simulated acknowledgements. It never calls an authority, never
  claims official success and never draws a fake reference or QR. Print formats carry a clear
  simulation/not-submitted banner.
- One SAVEN invoice remains authoritative. Submission records link attempt, payload
  snapshot, status, response, official reference, QR, user and history without duplicate
  accounting or stock effects. Posted invoices are submit-ready without recreation;
  credit/debit notes retain original-document links.
- Separate FBR/PRA registers, exceptions and reconciliation make unsubmitted, pending,
  rejected, unconfirmed, corrected and simulated states visible. A missing submission is
  never treated as exempt or compliant.
- Reconciliation is performed per authority. FBR and PRA each show their own status, gross
  and difference against the SAVEN invoice. Differences are never netted, so an opposite
  difference in one authority cannot conceal the other.
- Package entitlement is separate from user permissions for view, configure, transmit,
  exception review, correction, printing, registers and reconciliation. Disabling a
  connector preserves historical records.

## 17. Independent accounting-integrity corrections — 1 December 2026

The seven independent acceptance exceptions raised against checkpoint `60a41c1` are
corrected. The detailed record, exact figures and retained evidence are in
`ACCOUNTING-INTEGRITY-CORRECTIONS-2026-12-01.md`. Normative rules added by this increment:

1. **Historical ageing:** every receipt, payment, allocation, return, advance and advance
   application is applied by its own date. The control comparison is recomputed at the same
   as-at date. Seeded receivables are `45,414.60` at 2026-11-10 and `832,609.87` at
   2026-11-30; payables are `493,092.04` and `796,147.89`. Both reconcile with difference
   `0.00`.
2. **Asset reconciliation:** the register and the ledger share the same posted journals.
   Acquisitions post on their own dates (`2026-07-05`, `2026-07-12`, `2026-08-03`,
   `2026-09-15`), opening accumulated depreciation posts on 2026-10-31, and the November
   run posts `42,708.34` on 2026-11-30. Register cost `2,824,400.00` and accumulated
   depreciation `187,200.03` agree with the ledger.
3. **Inventory event dates:** invoice-linked receipts and issues post their financial
   effects on the movement date. Cost of sales follows the delivery date, not the invoice
   date. Operational goods invoices and bills are linked documents, not presentation-only
   rows.
4. **Document types:** accounting and workflow decisions read `docType` and explicit
   relationships. No invoice, return or order branch reads a document-number prefix.
5. **Line-level dimensions:** general ledger, opening balances, journal and invoice
   registers filter and total at transaction-line level for project, location, party,
   account, cost centre and resource scope.
6. **Per-authority statutory reconciliation:** FBR and PRA comparisons are independent,
   with separate status, gross and difference columns and no netting.
7. **Comparable mechanisms:** POS sale/return cost postings, sales-return custody, manual
   inventory atomicity, advance journals and operational tax entries were corrected with
   the same rules. The inventory reconciliation reads the same posted-journal provider as
   the trial balance and compares the full subledger with the control account, not a
   filtered table or a partial seeded ledger.

The seeded business reconciles across general ledger, receivables, payables, inventory,
fixed assets and opening balances. All seeded journals balance; the November trial balance
closing debits and credits are `7,832,297.35`. Retained tests:
`tests/design-accounting-integrity.test.mjs`, `tests/design-transaction.test.mjs` and the
browser journeys in `tools/design-regression.mjs`.

## 18. Capability configuration and revised launch scope — 1 December 2026

The 1 December owner mandate supersedes conflicting scope and UX decisions. The decision
register is `OWNER-MANDATE-2026-12-01.md`; the reconciliation and ordered plan are in
`MANDATE-RECONCILIATION-2026-12-01.md`. Prior accounting controls remain in force.

### 18.1 Four independent layers

1. **Commercial entitlement** — plan, base first user, extra seats, general integration
   upgrade, named AI seats, AI budget and statutory connector allocation. It never grants
   permissions.
2. **Business capability activation** — stable capability IDs, dependencies, defaults,
   presets, effective dates, impact preview, policy version and retained history.
3. **User permissions** — roles, pages/actions, record/resource scope, limits, field
   restrictions, approval authority and assignments. A role never grants a disabled paid
   capability or protected owner authority.
4. **Personal view preferences** — saved views, columns, density, favourites and recents.
   Preferences never grant authority.

The reviewable contract is `contracts/capability-catalog-v1.json`; the generated runtime
module is `docs/design/save/ui/capability-catalog.js` and must match it
(`npm run capability:check`). The store is `ui/capabilities-store.js`.

### 18.2 Capability rules

- Stable IDs and dependencies. Enabling requires entitled, enabled dependencies.
- Accounting core, access core and feature configuration are foundational and cannot be
  disabled; otherwise a business could lock itself out of its books or the configuration
  page.
- Disabling is refused while enabled dependents remain.
- Transitions are classified `visibility-only`, `behavior`, `accounting-sensitive` or
  `entitlement`.
- Accounting-sensitive and behavior changes show open-work impact, require a reason and
  effective date, and accept a future date when current work must be resolved first.
- Historical fields, IDs, links, dimensions, evidence and related records are preserved
  when a capability is disabled. Re-enabling returns eligible defaults and requires explicit
  review; it never replays effects.
- Presets (services, trading, retail, production, projects) combine the same capabilities;
  they are not separate engines. The demo business uses the launch set plus optional POS,
  simple production, basic projects and statutory connectors.
- Subsequent-release capabilities (full HR/payroll, CRM, Finance/BI, advanced manufacturing,
  advanced projects, serials, multi-currency, advanced costing, Studio, offline) remain in
  the catalogue and code but are hidden by default and require explicit review activation.

### 18.3 Navigation, pages and the Features workspace

- Navigation and page entry require both capability and permission. Module visibility uses
  the capability's applicable modules; page visibility uses exact page mappings with module
  fallback.
- A direct route to a disabled capability renders a truthful capability-disabled panel with
  a link to Settings → Features & workflows. It is not shown as an access denial or a broken
  page. Historical records remain readable where the capability preserves read access.
- Settings → Features & workflows shows entitlement (read-only), starter presets, the
  capability catalogue, dependency and impact detail, effective date, reason, actor,
  policy version and configuration history.
- The design review library remains directly reachable but is not a business navigation
  item. Business navigation does not expose developer preview controls.

### 18.4 Launch and subsequent scope

Launch: accounting foundation and reports, party/account subledgers, cash/bank,
payments/advances, bank reconciliation, periods/opening, tax, evidence/audit; selling,
buying, items/inventory, fixed assets, optional POS, simple production with optional
BOM/BOQ and project WIP, basic project accounting; onboarding, Import, Integrations, focused
AI, Company Drive, Settings, access/approvals, documents/print, communication and essential
commerce/operator boundaries.

Subsequent: full HR/payroll, CRM, specialized manufacturing/production planning, advanced
project management, Finance/BI expansion, serials, multi-currency, advanced costing, Studio
and offline companion. Code, data and specifications are retained. These are not launch
acceptance gates and are hidden by default.

### 18.5 Implementation status

Implemented and self-verified in this increment: the capability contract and generated
runtime, the capability store (dependency, entitlement, impact, effective-date, preset,
history and reset rules), Settings → Features & workflows, capability-plus-permission
navigation/page gating, the capability-disabled explanation, and retained Node/browser
regressions. The broader shell/settings/UI rebuild and remaining launch capabilities are
in progress and are not claimed complete.

## 19. Settings information architecture — 1 December 2026

Settings is reconstructed around twelve business categories rather than one long page tab
strip. The shared definition is `ui/settings-ia.js`; the Settings overview and the access
module both use it.

- Categories: Business setup; Features & workflows; Accounting; Sales & purchases;
  Items & production; Assets; Point of sale; Tax; People & access; Documents & print;
  Integrations; Administration.
- `Workspace settings` opens the overview. It shows one card per category, with a short
  purpose, permission-filtered counts or status, and deep links to the applicable settings
  or operational module pages.
- Selecting a settings page shows an `All settings` return action, the category badge and
  only that category's pages. The previous flat fifteen-tab strip is removed.
- Counts such as open invoices, open bills, accounts, items, assets, tax rules, people and
  templates are hidden or labelled `Not in your access scope` when the selected user lacks
  the corresponding view permission. Settings is not a route around record or field access.
- Existing implemented settings remain under their category: Company and Periods under
  Business setup; Features/workflows; Accounting, Forms and Saved views under Accounting;
  Items and Production defaults under Items & production; Users, Roles, Resource access,
  Approval authority, Effective access and Access history under People & access; Print &
  templates under Documents & print.
- Sales & purchases, Assets, POS, Tax, Integrations and Administration cards currently
  deep-link to the operational module settings (for example Asset groups, Tax rules, POS
  profiles, Integrations overview and Admin audit/export). Moving those controls into
  dedicated typed Settings pages with real workflow effects is the next Settings
  increment; the overview must not imply they are already duplicated in Settings.
- The overview is a navigation and status surface, not a new source of financial truth.
  Operational pages remain authoritative for their records and cumulative totals.

Current status: overview, shared category definition, permission-filtered status counts and
category-scoped tabs implemented and verified. Typed Settings pages for sales/purchases,
assets, POS, tax, integrations and administration remain, together with the broader
shell/register/form rebuild.

## 20. Items and stock navigation simplification — 1 December 2026

Inventory primary navigation is now Items, Stock entries, Stock, Stock ledger and Batches.
The capability-gated module still exposes specialist registers by direct route/context, but
the rail does not lead with configuration pages.

- **Stock entries** is one shared surface. Quick issue is the minimum path: date, warehouse,
  item, quantity and an optional reference. The item's average cost and default inventory/
  cost-of-sales accounts are derived; the warehouse location is retained as the dimension.
- Quick issue and the full receipt, issue, transfer, count, adjustment and valuation forms
  use the same movement, batch, valuation, journal, permission, period and atomicity rules.
  Quick issue does not invent a specific cost or bypass negative-stock policy.
- The quick form shows available quantity at the selected warehouse and total on hand. It
  refuses an item or warehouse outside the current user's resource scope.
- Advanced forms remain available from Stock entries for specific cost, party/reference,
  transfer, count, adjustment or valuation work. Configuration moves toward Settings →
  Items & production rather than primary inventory navigation.
- Stock, Stock ledger and Batches remain primary. The stock subledger continues to reconcile
  to the inventory control account after quick and full entries.
- Retained browser regression `stock` verifies the five primary pages, the quick-issue
  on-hand/availability display, posting, ledger visibility, inventory reconciliation and
  over-issue refusal.

Current status: navigation, quick issue and retained regression implemented; final browser,
audit and evidence results follow the current verification run. Broader stock-form
consolidation and Settings → Items & production remain in progress.

## 21. Asset basic and comprehensive views — 1 December 2026

The asset register defaults to a compact basic view and offers the full comprehensive view
without a second calculation path.

- Basic columns: asset code, name, group, acquisition date, in-service date, location, life,
  method, rate, original cost, capitalised additions, gross carrying amount, total accumulated
  depreciation, accumulated impairment, net book value and status. Original cost, additions,
  depreciation and carrying value remain explicit.
- Comprehensive columns add revaluation and accumulated depreciation split by original cost,
  additions and revaluation. The full owner-mandated 20-column register remains available.
- Both views read the same dated movement history and posted asset journals, support the
  as-at date, sorting, column chooser, export, reconciliation and row drill-down.
- Advanced treatment (revaluation, impairment/reversal, components, borrowing costs) remains
  capability-gated for actions and pages; applicable historical columns and detail remain
  visible.
- The retained `assets` browser journey verifies the basic default, the comprehensive toggle,
  both column sets, as-at reconciliation and the existing asset detail controls.

Current status: view switch and retained regression implemented; verified by the current
browser suite and audit.

## 22. Final owner amendment — payroll, commercial, PostgreSQL and AI/R2 — 1 December 2026

The final binding owner amendment supplements §17–21 and supersedes conflicting earlier
decisions. The decision register is `OWNER-MANDATE-2026-12-01.md` §14; the commercial
contract is `contracts/commercial-model-v1.json`; the database ADR is
`docs/pivot-notes/02-adr-postgresql-authoritative-2026-12-01.md`.

### 22.1 Payroll is launch scope

- `PEOPLE-PAYROLL` is a launch, accounting-sensitive capability. It covers employees,
  employment agreements and revisions, salaries/wages, allowances, benefits, advances,
  deductions, withholding, employer contributions, attendance/leave inputs, commissions,
  payroll calculation, registers, payslips, approvals, payments, payroll accounting,
  liabilities, remittances, reconciliation and external HR/payroll integration.
- `HRM-SPECIALIST` is a separate subsequent-release capability. Specialist HRM does not
  gate ordinary payroll.
- Commission plans are configurable by metric (sales, collections, returns, customers
  acquired, leads and other approved metrics), percentage/fixed rate, source and period.
  Only approved commissions for the payroll period enter earnings. A clawback is a linked
  negative commission; prior payroll is never rewritten.
- Employer contributions are an additional payroll expense and liability, not a deduction
  from net pay. The payslip separates earnings, employee deductions, net pay and employer
  cost; the snapshot freezes contract/structure, attendance, leave, commissions and
  contributions.
- Approval posts salaries/commission expense, employer-contribution expense, employee
  deductions, net-pay clearing and employer-contribution liability. Payment settles net pay.
  Remittances settle tax/contribution liabilities with retained reference and reconciliation.
- Payroll remains subject to period locks, permissions, resource scope, approval policy,
  exact arithmetic, duplicate prevention and immutable history.

### 22.2 Commercial model

Prices are indicative owner ranges, not fixed production tariffs: business subscription
including one user PKR 5,000–8,000; additional named user PKR 2,000–4,000; General
Integrations PKR 6,000+ per business; AI PKR 3,000–4,000 per enabled named seat. Commercial
entitlement, capability activation, user permissions and personal preferences remain
independent. Prices are configuration, never constants in ordinary business logic.

### 22.3 PostgreSQL authoritative

PostgreSQL is the adopted authoritative database architecture. Earlier statements that
SQLite is the sole authoritative engine are superseded where they conflict. Existing SQLite
fixtures, historical stores, offline-companion work and tests are retained; no production
migration, cutover or destructive removal is authorized by the frontend assignment.

### 22.4 AI and R2

AI is bounded typed tool calling through canonical SAVEN functions under the requesting
user's effective authority. Providers/models are replaceable; Cloudflare Workers AI is the
authorized development test provider where credentials/allocation permit. R2 is used through
a provider abstraction where an authorized bucket exists; local/deterministic adapters remain
available. Live external verification blockers are recorded separately; simulated operations
are never presented as verified integration.


## 23. Project BOQ, cost accumulation and WIP — 1 December 2026

Project accounting is a launch capability (`PROJ-BASIC`) and uses the canonical journal
model rather than a separate project ledger.

- Bill-of-quantities lines retain project, code, description, unit, quantity, rate, derived
  budget, cost class and status. Actual cost is derived from source-linked project cost
  entries, not a second manual total.
- Project cost entries require a project, date, amount, classification and unique source
  reference. Classifications are:
  - **Capitalise to project WIP** — Dr `103004 Project work in progress`, Cr the selected
    source account (payable, bank or expense reclassification).
  - **Expense in period** — Dr operating expense, Cr the selected source.
  - **Link existing WIP** — records the source allocation without a second journal;
    duplicate source capitalisation is blocked.
- Project WIP is distinct from manufacturing WIP (`103002`) and never creates fictitious
  inventory output for real estate, projects or services.
- Recognition/release debits operating expense/cost of sales and credits project WIP. It
  cannot exceed that project's WIP balance and retains the reason/reference.
- The project WIP subledger (capitalised costs less releases) reconciles to the `103004`
  control account. Differences remain visible and are investigated as posting/linkage
  defects.
- The retained `projects` browser journey verifies BOQ display, capitalised and expense
  costs, linked source uniqueness, WIP release, over-release refusal, reconciliation and
  trial balance.


## 24. Typed Settings controls — 1 December 2026

The Settings category hub now has real category pages rather than only module redirects.

- **Sales & purchases**: default payment terms are editable. Saving updates the terms and
  due date of new sales/purchase drafts; existing posted documents retain their own dates.
- **Assets**: default register view (basic/comprehensive), useful life and method are
  editable. The register uses the configured default view unless the user explicitly toggles
  it in the current session; new asset forms use the default life/method.
- **Point of sale, Tax, Integrations and Administration**: dedicated settings index pages
  present the authoritative status/links for profiles, methods, discounts, sessions, tax
  rules, authorities, defaults, connector setup, logs, reconciliation, audit, export and
  approval records. They do not duplicate those records or claim a second control surface.
- Category-scoped tabs and `All settings` continue to use `ui/settings-ia.js`. Every page
  remains capability-plus-permission gated; settings is not a route around record access.

Current status: typed sales/purchase and asset controls implemented; POS/Tax/Integrations/
Administration are honest indexes to their authoritative module records. Deeper typed
controls, search across settings and communication/mapping configuration remain.

## 25. Document template designer — 1 December 2026

Print formats now use a dedicated versioned designer rather than inline editing of a
template row.

- The register lists document, template, audience, paper/orientation, version, default,
  status and last update. A row opens the dedicated editor; `New template` is the single
  primary action on the register.
- The editor retains template name, document type, audience, paper (A4/A5/80 mm),
  orientation, margins, copies, logo, header/letterhead, footer, visible fields, QR setting
  and default-for-document-type. The live preview updates from unsaved input.
- Saving an existing template creates the next version; standard templates remain
  available, and duplicate creates a custom version. Only one template per document type
  can be default. Archiving retains historical output references and removes the template
  from default selection.
- Official statutory references and QR codes appear only from a real authority
  acknowledgement. Preview output is labelled sample data and never fabricates an official
  reference or verification code.
- The retained `print` browser journey verifies row-to-editor navigation, live preview,
  paper/field changes, version increment, duplication, archiving and the simulation label.
- Backend contract: template identity/version rows, immutable historical version references,
  per-company/default uniqueness, capability and permission checks, and retained
  print/submission evidence. This fixture stores session-only template state.

## 26. Document communications — 1 December 2026

Communications is a Documents & print settings page covering channel configuration,
consent, versioned templates and a retained delivery log.

- **Channels:** Email sender/reply-to, SMTP host/port/security and WhatsApp business,
  sender and provider. These are configuration records only. Credentials belong in the
  server-side secret store; the browser fixture never calls SMTP or a WhatsApp provider.
- **Consent:** recorded per party and channel with basis, evidence source and date.
  Withdrawal affects subsequent messages and never erases the prior record. Marketing
  consent is separate from transactional delivery.
- **Templates:** channel, document, subject/body, consent requirement and version. Only the
  supported placeholders (`number`, `party`, `total`, `due`, `company`) are accepted.
  Saving an existing template records a new version.
- **Compose:** requires a posted sales document, an active template matching channel and
  document, a recipient and recorded/declared consent. Disabled channels, missing
  recipients and withdrawn/absent consent are blocked and retained with a reason.
- **Delivery log:** retains message id, time, channel, template, recipient, document,
  consent, status, attempts, detail and correlation. A retry creates a new attempt linked to
  the failed original. All outcomes in this fixture are simulated and labelled; no external
  provider was contacted.
- **Backend contract:** the adapter must independently recheck identity, company,
  capability, permission, document state, consent/suppression, entitlement, rate limit and
  idempotency; retain provider message IDs/callbacks/bounces; and keep historical attempts
  immutable. WhatsApp Business template approval and opt-in are provider prerequisites.
- The retained `comms` browser journey covers channel save, template versioning, consent
  withdrawal blocking, simulated delivery, failure retry and the delivery log, plus the
  no-consent path.

## 27. External integrations and implementation guidance — 1 December 2026

External integrations are separate from statutory e-invoicing and use synthetic local
sources in the browser fixture.

- **Sources:** Shopify customer export and a bank statement feed, each with a configuration
  reference and server-side secret reference. No Shopify, bank or external endpoint is
  called; every run states this.
- **Mapping:** explicit source → allow-listed SAVEN targets with required flags and
  transforms. Mappings cannot target accounts or posted documents. A required blank target
  blocks the sync.
- **Runs:** append-only with actor, time, received/succeeded/exception counts and
  correlation. Customer sync links/creates staging-master records only. Bank lines match
  only on exact retained receipt/payment reference and amount; unmatched value remains in
  the exception queue and is never spread or auto-posted.
- **Exceptions:** retained with reason/status/resolution evidence. Retry appends a linked
  outcome and never rewrites the original; resolving records reviewer, time and note.
- **Reconciliation:** statement total, matched value and unmatched value remain separate and
  visible.
- **Implementation guide (`settings/onboarding`):** evidence-based readiness across identity,
  calendar, capabilities, control accounts, tax, cash/bank, opening imports, parties, items,
  access, approval policy, print and communications. Each step links to its authoritative page
  and shows current evidence. Opening balances count only from a completed opening import
  batch. Optional steps are excluded when the capability is off. The recommended preset is a
  suggestion routed to Features & workflows, not a hidden configuration change.
- **Go-live checks:** complete sales → receipt → return and purchase → bill → payment cycles;
  reconcile trial balance, debtors, creditors, stock and tax; import masters/openings once;
  confirm tax/statutory/print requirements; treat the browser session as non-production.
- **Backend obligations:** independent identity/company/capability/permission checks, secret
  retrieval, mapping versions, idempotency by source id, rate limits, retained outcomes and
  exceptions, reconciliation and audit.

## 28. Import round-trips and opening controls — 1 December 2026

The import module exports current master records with the same canonical columns used for
import, then re-parses the CSV and compares every header and cell.

- Datasets: chart of accounts, customers/suppliers, items/warehouses, and fixed assets.
- The check proves schema, quoting/escaping, dates, decimals, row count and exported field
  completeness. It does not re-import: duplicate-file protection, row validation and atomic
  commit remain separate controls.
- Template downloads remain blank canonical templates; `Export current` downloads live
  session records. The templates page shows the latest verification result per dataset.
- Opening balances show a ledger balance control (debit/credit and balanced/difference)
  alongside separate receivables, payables, inventory and asset-carrying totals. Opening
  receivables/payables create dated documents, so ageing derives from actual records.
- The retained `roundtrip` browser journey verifies 4/4 identical canonical datasets and the
  opening ledger balance control.

## 29. Contextual assistant — 1 December 2026

The assistant is an optional, capability-gated workspace (`AI-ASSISTANT`, default off,
entitlement `ai-seat`) with a deterministic local adapter.

- **Consent:** company processing is disabled by default and recorded with actor, time, policy
  version and acknowledgement. Disabling blocks reads and proposals immediately; run history
  remains.
- **Tools:** read tools list overdue invoices, summarise one invoice and explain the trial
  balance basis. Write tools draft an accrual journal or a payment reminder. Every tool is
  scoped by the requesting user’s effective permission, company and resource access.
- **Answers:** grounded in scoped posted invoice rows with record citations; unsupported
  questions are declined rather than answered from guesswork. No external model, prompt log
  or private database copy is used.
- **Proposal → confirmation:** a journal proposal is balanced by construction and shows the
  checks performed. Confirmation rechecks consent, permission, period lock, amount limit and
  account state, then posts one balanced journal or nothing. Reminder approval records a
  draft only; the fixture never sends.
- **Exceptions/refusals:** consent, access and validation failures are retained with the run.
- **Blocked:** live Workers AI remains blocked without an authenticated Worker/model or
  verified free allocation; OpenRouter remains blocked without server-side credentials. No
  live inference or model quality is claimed.
- **Backend obligations:** server-side context assembly, identity/permission/field checks,
  consent, budget reservation, typed response validation, proposal storage, fresh
  confirmation checks, audit and retention.

## 30. Provider-neutral object storage — 1 December 2026

- `createBucketProvider(kind, options)` selects the local filesystem adapter or an R2-shaped
  binding adapter. Both expose `put`, `get` and (where supported) `delete`.
- Keys accept only a validated company, UUID object id and SHA-256, namespaced under a
  configured prefix. Content is hashed before write and verified with byte size after read;
  traversal, overwrite, missing and tampered objects fail closed.
- The R2-shaped adapter accepts a Cloudflare binding (`put`/`get`/`delete`) and performs no
  network call itself. `tests/storage.test.mjs` proves the shared contract with a deterministic
  fake binding, including tamper and invalid-key rejection.
- Live R2 verification remains blocked on an authorized bucket/binding/credentials. No live
  object lifecycle, retention rule or provider quota is claimed.

## 31. Expanded platform — Core, Studio, Publisher, AI and Ops — 3 December 2026

- **Products:** Core, Studio, Publisher, AI and Integrations are independently entitled capabilities
  in one shared platform. Studio may operate without Core, a chart of accounts or accounting setup.
- **Portals:** `/` is the Core workspace, `/studio/` is Studio and Publisher, `/operator/` is platform
  operations. `/subscriptions/` is a legacy Ops commercial alias. Contexts share identity,
  memberships, entitlements and audit but not navigation responsibilities.
- **Studio definitions:** versioned entities, typed/reference/calculated fields, relationships, forms,
  registers, workflows, permissions, validations, documents and canonical Core mappings. Stable
  identities, no arbitrary code execution, inspectable formulas and validation.
- **Runtime:** installed applications own isolated records, forms, registers, workflow transitions,
  reports, documents and optional Core commands. Application operation is separate from Builder.
- **Publisher:** Economic Systems and customer-owned definitions, releases, private grants, official
  catalogue, distribution history, upgrade/disable/uninstall/retirement. Releases contain definitions
  and components, never customer records or private configuration.
- **Studio-to-Core:** `sales.invoice.create` and `accounting.journal.prepare` submit canonical
  commands. Core rechecks entitlement, permission, period, approval, limits, valuation, tax,
  settlement and reconciliation. Studio has no second accounting engine.
- **AI:** native to Core and Studio, absent from Ops, independent of Integrations. Named seat,
  consent, permissions, budget and provider policy apply. Core tools cover invoices, trial balance,
  parties, stock, assets, restricted payroll status, approvals, corrections, journal preparation and
  reminders. Studio AI reuses the catalogue first, proposes inspectable definitions and applies only
  to a private draft after confirmation.
- **Ops:** businesses/products, Core entitlements, Studio publication/installation administration, AI
  seats, commercial records, support, recovery, operator authority and log exports. No AI interface
  and no duplicated application builder.
- **Fixture continuity:** sessionStorage serializes registered transaction stores across the three
  product URLs. This is design preview continuity, not production persistence.
- **Backend handover:** `docs/design/STUDIO-BACKEND-HANDOVER-2026-12-03.md` defines identity,
  entitlement, Studio definition/release/installation, application records, form definitions,
  canonical commands, AI, isolation and operational requirements.
- **Business intelligence:** Business Overview contains Overview, Standard dashboards, My dashboards
  and Dashboard designer. Sixteen defaults derive from posted journals, invoice registers, stock and
  asset movements, project BOQ/WIP, payroll, commissions, POS, tax, approvals and imports. Metrics
  use period movements or period-end balances according to their meaning; historical dates and
  comparison honesty are explicit. Dashboard categories, components and sensitive fields are
  permission-gated. Personal layouts are session-only; production persistence and row-level server
  enforcement are backend obligations.
- **Shared visualization:** `dash-ui.js` provides panels, metric tiles, charts, waterfalls, donuts,
  ageing bars, bar lists and tables for Core and Studio. All generated dashboard markup is
  class-based to satisfy the preview Content-Security-Policy. Studio application dashboards use
  application-owned records and configured reports, never Core ledger balances.
- **Dashboard evidence:** `DASHBOARD-SYSTEM-2026-12-04.md` contains metric contracts, access rules,
  designer/Studio/Ops behaviour and backend requirements; dated captures and the manifest live under
  `docs/design/evidence/`.
