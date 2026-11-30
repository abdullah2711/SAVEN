# Design session handoff — SAVEN accounting UI

Paste this file at the start of a new session. It is the whole context.

## What this is

A working design build of the SAVEN/SA7EN accounting UI, served from the owner's
machine. No database, no backend, no posting. Fixtures only. The owner reviews it
through the live tunnel and gives feedback; every decision is recorded here and in
`DECISIONS-2026-11-21.md`.

- Repository: `/home/esc/saven/wt-design-theme`, branch **`opencode/design-theme-v1`**
  (never merge; push to origin after every change).
- App: `docs/design/save/` — the **exact** saventesting build (shell, rail, search,
  theme toggle, dialogs, toasts) plus added screens.
- Library: `docs/design/docs/` — module catalogue, rendered at savenui.
- Live: **https://savenuitest.economicsystems.cc** (app) and
  **https://savenui.economicsystems.cc** (library), through a Cloudflare tunnel
  (`savenui-design`, config `~/.cloudflared/savenui-design.yml`, origin
  `127.0.0.1:8795`, server `~/saven-preview/server.mjs`).

Run locally: `node /home/esc/saven-preview/server.mjs`, then
`http://savenuitest.localhost:8795/`. Host routing picks the root: `Host:
savenuitest.localhost` → `docs/design/save`.

## Current continuation checkpoint — 30 November 2026

**Authoritative entry point for continuation.** Read `AGENTS.md` and
`docs/ENGINEERING-STANDARDS.md` first, then this checkpoint, then the documents below.
Reconcile this checkpoint with the actual repository before acting.

### Assignment and scope

The owner's mandatory functional, accounting and interface reconstruction is implemented
on `opencode/design-theme-v1` for the current MVP modules. The deliverable is the corrected
application and its retained tests/contracts, not another audit narrative. This remains a
browser-session functional prototype; backend/database authority is not claimed.

### Repository state

- Branch: `opencode/design-theme-v1`. Never merge or deploy from this session.
- Previous base: `65f5282` (`docs: align continuation checkpoint with transactional
  correction commit`). Reconstruction implementation commit: `97d34de`
  (`feat(frontend): complete accounting and interface reconstruction`).
- Working tree: clean apart from any subsequent documentation/verification commit; inspect
  `git status` before editing and do not discard the reconstruction.
- Live preview is served locally at `savenuitest.localhost:8795`; no production change.
- Design server: `node ~/saven-preview/server.mjs`; Firefox/geckodriver is needed for the
  browser suite.

### Governing documents

- `AGENTS.md` — owner rules plus permanent engineering standards.
- `docs/ENGINEERING-STANDARDS.md` — unified logic, authoritative information, transactional
  integrity, traceability, historical preservation, controlled flexibility, mandatory
  self-audit, documentation, handover and continuity.
- `docs/design/BACKEND-HANDOVER.md` and `contracts/frontend-command-contract-v1.json` —
  integration contract (contract version 2 adds import batches, reporting structure,
  interface standard, posted-only rules and asset component/life rules).
- `docs/design/SYSTEM_LOGIC_MAP.md` §14 — the corrected rules in this increment.
- `docs/design/FRONTEND-COMPLETION-2026-11-30.md`, `SCOPE-RECONCILIATION-2026-11-30.md`,
  `AUDIT-2026-11-30.md` and `REAUDIT-2026-11-30.md` — prior scope and audit evidence.
- `docs/design/DECISIONS-2026-11-21.md` — decision history.

### Completed and verified in this increment

- Universal registers/forms: compact registers with chooser/search/filters/totals/export/
  print/row access; six-part document forms; save keeps the saved record open; posted
  fields read-only; errors preserve input.
- Trial balance is a flat account register with the exact mandated column order, one row
  per account, grand totals, date/head/group filters and row-to-ledger access. Full-ledger
  reconciliation is separate from a filtered view.
- Ageing is tabbed Receivables/Payables, as-at dated, derived from actual open documents
  and dated allocations/adjustments. Party drill-down uses the mandated columns.
  `spread()` and the depreciation schedule are removed. Unallocated advances/control
  differences are separate.
- Assets: mandated 20-column register plus optional chooser columns, as-at date, explicit
  ledger reconciliation, original cost/additions/revaluation/depreciation components/
  impairment/NBV separation, years-based life (7 years = 84 months), seven-tab detail page,
  independent acquisition/capex/borrowing-cost/revaluation/impairment/depreciation/
  transfer/disposal forms, and one-run-per-period component depreciation.
- Import: standalone nav module with New import, history, opening balances, templates and
  validation/reconciliation; ten supported types; mapping, row-level validation, numbered
  batches, retained errors/created references, duplicate-source blocking, balanced
  single-date opening GL and all-or-nothing commit. Opening AR/AP create posted documents
  that flow into ageing/payment allocation. Imported CoA rows add to the live chart.
- POS: independent payment-method and profile editor pages; Profiles primary action is
  `New profile`; no inline create form under the registers.
- Manufacturing: cost rows require newly incurred / previously recorded / already-in-WIP
  classification and a selected source account; the selected account is credited, WIP is
  never automatic, and repeated source capitalization is blocked. Work-order absorption
  posts Dr WIP / Cr selected source.
- Posted-only financial dataset across ledger/trial/statements/ageing/party statements/
  balances/dashboards. Posted journal IDs cannot be overwritten; identical retries return
  the original, conflicting content is rejected. Earlier return/delivery event dates are
  retained independently.
- Tests expanded to 28 Node regressions and 13 browser journeys.

### Verification evidence (this pass)

- `npm run design:test` — 28/28.
- `npm run design:browser` — 13/13 journeys: POS, invoice stock/return, trial columns,
  ageing tabs/as-at/detail, asset register/detail/life, import mapping/validation/history/
  duplicate, POS profile editor, production source-account treatment, draft exclusion, event dates, approval, failed stock issue
  and posted-history preservation.
- `npm run check` — 180 JavaScript files parsed, manifest valid.
- Generated page register — 25 modules, 182 pages, 127 built; the Import module added five
  built destinations.
- Browser route crawl — 182 module destinations, no missing heading or rendered
  `undefined`/`NaN`/`[object Object]`; key pages checked at 390px dark with no horizontal
  page overflow.
- `python3 tools/validate_plan.py` — 269 unique requirements, 20 families, dependencies,
  scope and links pass.
- `npm run native:test` — 71/71 (unchanged native baseline; the frontend increment does not
  modify backend behaviour).
- Three comprehensive verification cycles completed after implementation. Each cycle ran
  the Node design suite, all thirteen browser journeys, JavaScript check, plan validation,
  native suite and the 182-route crawl; the final cycle also checked filtered-trial wording,
  asset as-at totals and header sorting. Corrections found during the cycles were fixed and
  re-verified: disposal-date depreciation proration, stale import mapping after a completed
  batch, and asset-register sortable headers.
- Full `npm test` remains unusable locally because Node 22 lacks `node:crypto.argon2` and
  PostgreSQL tests need a disposable cluster; the native suite above is the retained
  substitute for this environment.

### Outstanding work in execution order

1. Run the three final verification cycles after the last edit: design tests, browser
   journeys, check, plan validation, native suite where the environment supports it, and
   route crawl.
2. Update this checkpoint and `docs/BUILD_STATE.md` with the final commit hash and exact
   evidence; commit and push without merging or deploying.
3. Continue the separate native Accounting/Inventory operational work against this
   corrected handover, preserving existing PostgreSQL code/data/services/tests until the
   SQLite parity and cutover gates are satisfied.

### Boundaries and dependencies

Browser state resets on reload. Server authorization, persistence, object storage,
idempotency/concurrency, statutory payroll, full IFRS component accounting, automated bank
matching, BOM standard costing and print-designer depth remain backend/subsequent work.
Finance and broader BI remain deferred by the latest owner direction. No owner acceptance
is asserted.

## Previous checkpoint — 28 November 2026

Read **`CHECKPOINT-2026-11-28.md`** for the complete technical record of the tax
workflow: owner requirements, implemented behaviour, code map, probe evidence and
known gaps.

- Branch `opencode/design-theme-v1`; application commits `b6da420`, `3df1e5e`, `736c22d`, `5f2ab37`, `fc1aba6`, `c566434`, `3cf88a7`, `b16a4ab`, `c8d5bcd`, `2ab7f5b`, `eca93d2`, `77c5cd1`,
  `bf4a9ea`, `08ab592`. This worktree is a fixture UI, not `main`, the live native app,
  the database or a client record.
- Tax entry has exactly three types: **Adjustment**, **Withholding payment**,
  **Closing** (sales tax return, final sales payment, income tax closing).
- Adjustment works for all six tax natures. The authority list and the default offset
  follow the selected nature; the custom dropdown display is kept in sync.
- Sales tax closing uses the effective period-end date, closes all open input/output/
  advance sales after adjustments, and moves the net to **202006 Final sales tax
  payable** or **102006 Final sales tax receivable**. Filed-on date is retained
  separately. Final sales payment pays 202006 from bank/cash.
- The chart is fully six-digit: 40 accounts, no four-digit aliases; the account form
  requires six digits.
- Closing rejects a filed-on date before the period end and any future period end or
  filed-on date. Valid example: period end 30 June, filed 5 July.
- Tax sample data has 193 ledger entries across all six natures, three authorities and
  January–November 2026, plus six seeded adjustments and eight rules. SRB June remains
  output 34,000, input 14,000, advance sales 10,000 and a 10,000 final payable.
- Invoice/bill lines now require a valid item; negative inventory issues are blocked;
  invoice and inventory activity audit panels were added. The complete audit and the
  next phases are in `FRONTEND-COMPLETION-AUDIT.md`.

## Hard rules

- The shell is the owner's: do not restyle it. Change screens inside it.
- No inline `style=` attributes: the build's CSP (`style-src 'self'`) blocks them.
  All layout lives in `theme.css` classes. (Exceptions already in the build are the
  design-system's own.)
- No placeholder copy ("sample", "design example"). Real values only.
- Money: decimal, two places, right-aligned and tabular. Dates ISO in data, short in
  tables.
- Every figure must derive from the fixture; if it cannot, say so on screen.
- Document decisions as they are made (this folder). The docs are the contract.
- Never claim a fixture behaviour is production functionality.
- Chat attachments cannot be read from this session. Files must be placed in the
  repository, or their markup pasted as text. The two supplied Flaticon glyphs
  (print, vertical menu) now live in `docs/design/save/ui/icons/` and are inlined
  in `ui/icons.js`; attribution is in `docs/design/ASSETS.md`.

## Where things live

**Start with `SYSTEM_LOGIC_MAP.md`** — it maps the pages, the rules, the conflicts and
the decision index in one place.

| Path | Contents |
|---|---|
| `docs/design/save/ui/app.js` | shell, rail, routing, page map wiring |
| `docs/design/save/ui/accounting-ui.js` | chart, journal register/editor, trial balance, statements, setup routing, single-select picker (`ss`) |
| `docs/design/save/ui/ops-model.js` | warehouses, stock movements, BOMs, work orders, work centres, asset categories and assets |
| `docs/design/save/ui/inventory.js` | inventory module: views, forms and binds |
| `docs/design/save/ui/manufacturing.js` | manufacturing module |
| `docs/design/save/ui/assets.js` | assets module |
| `docs/design/save/ui/accounting-setup.js` | opening balances, recurring journals |
| `docs/design/save/ui/screens.js` | dashboard, ledger, journal register + record, projects/locations pages, parties, taxes, setup, multi-select (`ms`) |
| `docs/design/save/ui/accounting-model.js` | fixture ledger (~199 documents), chart, numbering, projects, locations, cost centres |
| `docs/design/save/ui/pages-map.js` | module → page map, single source for rail and docs |
| `docs/design/save/ui/theme.css` | their stylesheet plus our component classes at the end |
| `docs/design/CHECKPOINT-2026-11-28.md` | full tax-session checkpoint: owner requirements, code map, evidence, gaps, resume order |
| `docs/design/FRONTEND-COMPLETION-AUDIT.md` | agreed UI rules, complete module audit, item/batch/order/HRM data models and phased plan |
| `docs/design/*.md` | decision log, module map, workflows, backend contract, forms/views, page register |

## Chart of accounts — six-digit codes implemented

Read `docs/design/CHART-OF-ACCOUNTS-DESIGN.md` before touching the chart. Six-digit
codes `D GG AAA` are implemented in the fixture (40 accounts, including fixed assets,
WIP, raw materials and labour clearing); groups are tagged in Chart of accounts →
Accounting groups; one AR and one AP control; controls for
cash, bank, inventory, fixed-asset cost/accumulated, advances and clearing; **no sales
control**; statistics from line dimensions and subledgers. Tax has one control per nature
(input, output, advance income, advance sales, withholding income, withholding sales)
with tax authorities as **sub-accounts**, not separate controls. The Tax module pages
are Rules, Authorities (seven tabs: six tax natures plus final sales tax payable),
Tax ledger (all tax entries), Parties (six tax-nature tabs plus final sales payable),
Tax entry (adjustment/withholding/closing) and Default accounts
(accounts, authorities and calculation basis). Prices are always tax-exclusive.
Rules apply to all items (fallback), several item groups, or several specific items;
specific scopes must not overlap for the same nature and effective period. Tax entries
open their document; party tax balances are reconciled by party/kind without a tax
sub-account. Party tax claims are dimensions
on tax entries, reconciled against authority data and certificates. The old four-digit
demo codes are fully remapped; the chart register and account form use six digits only.

## Current state

**Built and working**

- Accounting dashboard: KPI cards, cash chart, ageing, attention list, recent
  journals.
- General ledger: multi-select filters with search in every dropdown, column
  chooser, sorting, row expand, CSV, and a totals strip above the table (lines
  shown, total debit, total credit, and a net figure labelled net debit or net
  credit depending on the side).
- Journal register: columns mirror the form, filters, sorting; a row opens the
  journal form. Drafts are editable, posted entries are read-only with
  cancel/duplicate/delete.
- Journal form: auto-numbering (`JV-MM-YYYY-0001`), posting time, guards (no future,
  no date before business start, no closed period), subtype, one **header location**,
  party/sub-account filtered by account kind, project, cost centre, review panel,
  evidence drop zone, print + overflow menu, always-visible horizontal scroll track.
- Cash & bank: register of sub-accounts with balances and a create form carrying the
  allowed projects and locations.
- Items: register and create form with income/expense heads, tax default and tracked
  flag.
- Chart of accounts: group totals, per-head closing balance (Dr/Cr), control badges.
- Trial balance: totals strip, formatted amounts, drill to the ledger.
- Reports: ageing, profit & loss, financial position, cash flow, equity.
- Taxes: Rules (system-numbered), Authorities (seven tabs), Tax ledger, Parties (six
  tax-nature tabs plus final sales payable), Tax entry (adjustment/withholding/closing
  register and form) and Default accounts (six control accounts, six default
  authorities, closing accounts and the calculation basis). Prices are tax-exclusive.
  Adjustment exposes all six tax natures; changing the nature rebuilds the active
  authority list, selects the nature default and switches the offset between **503002
  Tax adjustment expense** (asset natures) and **403001 Tax adjustment income** (liability
  natures). The custom select display is refreshed when the value changes
  programmatically. Closing rejects a filed-on date before the period end, a period end
  after today and a filed-on date after today. The chart is fully six-digit and the tax
  sample data has 193 ledger entries across all six natures, three authorities and
  January–November 2026.
- **Settings** is a separate module with seven pages: Company, Accounting,
  People & access, Periods, Forms & fields, Saved views, Print & templates.
  Accounting holds numbering, control accounts, projects & locations and approvals.
  Tax rules, authorities and tax default accounts live in the Taxes module.
  Accounts and accounting groups live in the Chart page; heads are the five classes.
- **Parties**: register and party page. Party numbers are system generated
  (`Party-0001`), the group comes from Settings party groups, the control account is
  restricted to receivable heads for customers and payable heads for suppliers,
  terms and credit limit are optional and their changes are logged. An opening
  balance posts an opening journal against 301002 Opening balance equity, keyed by
  party code so an edit replaces rather than duplicates it.
- **Reconciliations**: cash and party tabs each have a register (search, dates,
  column menus, click a row to open) and a form whose difference rows use the full
  width. Saved records can be cancelled (stay with a badge) or deleted.
- **Advances**: register of customer advances received and supplier advances paid,
  separate ADV vouchers, and an adjustment panel that applies an advance to one of
  that party's open documents. Applications reduce both balances.
- **Payments**: register with From/To, search and the common column menus. The form
  settles named invoices or bills: one row per document with the method
  (bank transfer, cheque, cash), the matching cash or bank sub-account, the system
  outstanding and an editable amount, so partial, full and combined settlements are
  all possible. Methods are bank transfer and cash only; a cheque is deposited or
  cashed, not a third channel. A settlement reduces the invoice register's Paid and
  Balance. No tax fields and no header reference. Receipts are numbered
  `RCPT-MM-YYYY-0001` and payments `PAY-MM-YYYY-0001` in separate series.
- **Sales invoices and Bills**: main and returns registers with search, dates and the
  common column menus; rows open the document. The form uses one description and a
  location, item-based rows (item, account, project, qty, price, discount, total, tax %
  and total after tax), totals under the columns (original, discount, net, tax and
  invoice total), gross receivable/payable, withholding rows
  (type, rate or custom, basis, amount), net due after withholding, optional record
  payment rows with total and difference, evidence, and a balanced illustrative entry.
  With a recorded payment, a second preview shows the separate receipt/payment voucher
  entry. Registers show Document status, Payment / receipt and Inventory status; services
  show N/A for inventory. Session documents have a separate Print icon and a three-dot
  menu with Cancel document (and Delete only after cancellation). Cancelling checks
  linked payments, inventory movements, returns and advances and removes them after
  confirmation. A settled document cannot be paid again. Fixture documents remain
  read-only reference documents.
- **Period close**: checklist, sign-off and a session lock shared with Settings →
  Periods.
- Supplied print and vertical-menu glyphs wired into the journal header.
- Every accounting `<select>` is enhanced into one dropdown component: the native
  select keeps the value, validation and FormData, while the visible control and list
  are ours (chevron, tick on the current option, a search box on every list,
  placement capped to the room above or below the field). Scrolling inside the list
  does not close it; a page scroll or window resize does. The shell top bar and
  dialogs stay native.
- Every master-data form is create-or-edit with an Edit action per row; every form
  carries its full field set (see decision log round 11). Settings custom fields
  show on the journal More info tab.
- Registers and forms are separate pages: `mode=editor&code=…` opens the form, Save
  returns to that register, and “Back to register” respects the page. Journal, cash &
  bank, parties, items, tax rules, payments and invoices all work this way. The journal
  register also exports CSV; a GL row opens the document it belongs to.
- Every register has instant search and its own filters. The ledger, journal, party
  and reconciliation registers share one pattern: a top bar with text search, the
  relevant date (From/To, or balances as at) and reset, plus a per-column menu with a
  single sort toggle, value search, select all/clear, checkbox values and **Apply
  filter**. Type, status and balance live in the column menus, not the top bar. The
  state lives outside the page and survives navigation.
- **Taxes** (top-level module; Accounting no longer carries it): **Rules** (system
  number `TAX-0001`, name, nature, rate, several item groups or several items;
  **tax-exclusive** prices, no inclusive mode), **Authorities** (seven tabs: the six tax natures plus final sales tax payable),
  **Tax ledger** (all entries, filterable; an invoice/bill row opens its source, an
  adjustment or closing opens its status-aware prefilled form, and an opening entry opens
  a read-only record; drafts, pending and cancelled vouchers are not tax entries),
  **Parties** (six tax-nature party tabs plus final sales payable with as-at balances and Verified/Unverified),
  **Tax entry** (adjustment, withholding payment and closing) and **Default accounts**
  (six control accounts, six default authorities, closing accounts and the sales-tax
  calculation basis).
  Rules do **not** carry an authority or account. The control account and default
  authority for each nature are set in Default accounts; an invoice or bill chooses the
  authority for its output/input tax and defaults to that setting. Rules support
  **several item groups** or several specific items. **All items** is a fallback;
  specific group/item rules must not overlap another active specific rule of the same
  nature and overlapping effective dates. A conflict blocks saving and names the rule
  and the overlapping group/item.
  Authorities have a multi-nature register/form (name, registration, frequency, status
  and natures; no jurisdiction) and filters with balances as at a date.
  **Parties → Party balances** has one tab for each of the six tax natures plus final
  sales payable; each tab shows that control account, parties, entries and net tax
  balance, with a **Balances as at** date and Verified/Unverified only. There is no Base
  column.
  Tax entry has three types: **adjustment** (all six natures, partial amount and chosen
  date; the rest carries forward), **withholding payment** (pays open withholding from
  bank/cash) and **closing** (sales tax return, final sales payment or income tax
  closing). A sales tax closing closes all open input, output and advance sales up to the
  effective period-end date and moves the net to the **Final sales tax payable** control
  (authority sub-account, Unallocated party) or the final receivable. It records both the
  effective date and the filed-on date, so balances zero from the period end, not the
  filing date. Final sales payment pays that control from bank/cash. Income tax closing
  applies advance income tax to income tax expense/payable. Bank/cash sub-accounts are
  selected where payment is made. Changing the adjustment nature also changes the
  authority list and offset default; see `CHECKPOINT-2026-11-28.md` for the exact
  six-nature table and test evidence. **Unallocated** is a system party for authority-level
  differences; it appears as a row in party balances. Authorities are sub-accounts of the tax-nature
  control in the design; the demo derives their balances from tax entries. Party
  balances are reconciled by party/kind without a tax sub-account. All tax registers use
  the standard register top bar and per-column filter menus. Synthetic opening tax data
  covers June/July 2026 across all six natures so closing, withholding payment and
  advance-income application can be tested.
  21 modules and 154 pages mapped; planned pages render their specification.
- **Reports** (top-level module): Revenue (dashboard plus By customer / By item
  registers), Ageing, Trial balance, Profit or loss, Financial position, Cash flow and
  Equity, each a page rather than a tab. Revenue aggregates saved invoice lines by item
  and customer; fixture invoices have no item codes, so item statistics start empty.
- **Items / Inventory ledger**: the Inventory module uses the shared item master/form,
  shows on-hand quantity and N/A for services, and has an Inventory ledger with a New
  inventory entry form. Invoice-linked receipts/issues are recorded there; partial
  quantities are allowed and the invoice stays Partial until fully moved. The separate
  Accounting inventory-recording route is retired.

**Known gaps**: automatic bank statement matching (the reconciliation is a recording
tool); posting from invoices, payments and tax entries into the ledger; tax period
snapshots, filing state, lock and annual carry-forward (closing entries exist; the
period model is still a proposal in `docs/design/TAX-PERIOD-CLOSING.md`); final sales
tax receivable/refund payment; cancelling or reversing a tax voucher; invoice numbering
and cancelling a saved invoice; per-item-group rule resolution; evidence bytes, hashing
and scanning; advances inside the payments form; permissions enforcement; persistence
(reload returns to fixtures). `TAX_SETTLEMENTS` remains as legacy state and is not
created by the current form.

## Decisions already made (do not re-litigate)

- **Location** is one field on the journal header — where the entry was made. A
  **branch is a location with kind `branch`**; there is no separate branch concept.
  Moving balance between locations is two entries.
- **Project and location are plain data fields**: created in Setup, chosen on the
  journal (project per line, one location per voucher), used to slice reports.
  Accounts stay generic; dimensions never carry a balance. They have no pages.
- **Membership lives on the party or sub-account form** (allowed projects and
  locations, blank = all), not in Setup. Journal order is account → project →
  party/sub-account → cost centre → amount, and the party list follows the account
  kind plus the allowed project and location. Changing project/location clears an
  invalid party.
- **Balances are not sliced by project/location.** P&L by dimension works from
  tagged lines. A control balance can only be sliced from the party/open-item
  subledger, with an unallocated bucket — deferred until that subledger exists.
  Parties and sub-accounts may record which projects/locations they belong to
  (blank = all); it is a data field, not a balance and not access control.
- **No entry type.** A voucher is a journal entry; the **subtype** classifies it
  (bank, cash, contra, expense, debit/credit note, depreciation, accrual,
  prepayment, write off, opening, adjustment, reversal).
- **Every control line needs a party, with no exception.** Adjustment no longer
  bypasses it. Enforced in the line, the review panel, save/submit and the model
  validation.
- **Cancel / delete / reverse.** Cancel removes the ledger effect but keeps the
  register row; delete removes it from the register (draft or cancelled only);
  numbers are never reused; the audit log is the permanent record; reversal is
  optional, used only when the correction must stay visible.
- **Identity fields.** Created by / created at / source (User or AI) and submitted
  by are separate; more than one person may be involved.
- **Accounting heads are the five classes** (asset, liability, equity, income,
  expense). **Accounting groups** are created in Chart of accounts → Accounting groups,
  tagged to accounts and used for statements. Control accounts require a party or the
  appropriate sub-account on every line.
- **Prices are always tax-exclusive.** The line price is net; tax is added. There is no
  inclusive-price mode. The only tax-base policy is the discount setting under Taxes →
  Default accounts.
- **The authority belongs to the document, not the rule.** The default authority for
  each nature is set under Default accounts; an invoice or bill shows that authority and
  can change it. A rule is system-numbered and has no authority field.
- **Parties and Tax entry are separate pages.** Parties has six tax-nature tabs plus
  final sales payable; Tax entry has adjustment, withholding payment and closing.
  Verification is only Verified or Unverified. **Unallocated** is the system party for
  authority-level differences.
- **A tax entry is a separate voucher**, never an edit of the source document. An
  adjustment works for any of the six natures (control account, party, authority) and
  asks for an explicit offset account; the authority list and offset default follow the
  selected nature. A closing settles open entries and creates negative
  tax entries per source. The tax control line carries the authority; every line carries
  the party or Unallocated. Tax control accounts are blocked in the general journal and
  must be posted through Tax → Tax entry.
- **Tax balances have three views of the same entries:** the nature control account is
  the total for that nature, the authority sub-account is the total for that authority,
  and the party balance is the total for that party. The six natures are never merged.
- **Sales tax closing uses an effective period-end date and a filed-on date.** Balances
  zero from the period end; the filing date is retained on the record.
- **Final sales tax payable is a control account** with its own authority tab; the pooled
  net uses the Unallocated party. Withholding payment remains a separate bank/cash entry.
- **Business switching happens at sign-in.** The topbar shows the active business as
  text, never a dropdown.
- Posting guards: no future time, nothing before business creation, nothing in a
  closed period.

## How to verify a change

1. `node --check` every edited file.
2. Screenshot:
   `firefox --headless --window-size=1440,1200 --screenshot out.png "http://savenuitest.localhost:8795/#module=accounting&tab=journals&mode=editor"`.
3. For behaviour, build a probe page in `docs/design/save/` that imports the module,
   drives the DOM and prints results into a fixed `<pre>`, screenshot it, then delete
   the probe. This is how the dropdown bug and the setup/membership flows were
   verified.
4. `node docs/design/build/make-page-docs.mjs` after touching the page map. Run the
   full generator set before checkpointing: `make-page-docs.mjs`,
   `tools/build_design_library.py`, `annotate-inventory.mjs`, `make-catalog.mjs`,
   `tools/build_feature_catalog.py`, then `tools/validate_plan.py`.
5. Commit and push. Record the exact result in `CHECKPOINT-2026-11-28.md` or a newer
   checkpoint file; do not leave the evidence only in chat.

Known traps:

- Duplicate function definitions silently win (the later one overrides). Check with
  `grep -c "function editor"`. Also `grep` for the old identifier after a rename.
- Every `<select>` is wrapped by `enhanceSelects()`. The native select holds the
  value; the visible `.ss-text` only refreshes on `change`. Any programmatic
  `select.value = ...` that must be visible has to dispatch `change`, as
  `syncAdjustmentAuthority()` does for the authority and offset.
- The server serves the working tree directly. A browser that already loaded the
  module keeps the old code until a reload; use Ctrl+Shift+R when reviewing.

## Next

The completion program and its evidence are in `FRONTEND-COMPLETION-AUDIT.md`,
`AUDIT-2026-11-29.md`, the fresh three-cycle `REAUDIT-2026-11-29.md`, the
frontend completion audit `FRONTEND-COMPLETION-2026-11-29.md`, the scope reconciliation
`SCOPE-RECONCILIATION-2026-11-29.md` and the integration contract `BACKEND-HANDOVER.md`. Latest commits: `fbd56c5`, `7143ec1`, `0cf40fb`, `e073dee`.
The working tree and `origin/opencode/design-theme-v1` should be clean and equal.

Completed frontend increments:

1. **P0 correctness** — item validation, linked cancellation/payment guards,
   negative-stock guard, audit panels, dead-row/form audit.
2. **Items and batches** — item master, batch policy, opening batches, batch register,
   FEFO/FIFO issue, expiry/blocked controls.
3. **Selling and buying** — quotations/RFQs, orders, partial fulfilment, conversion to
   invoice/bill and receipt/delivery.
4. **HRM** — employees, contracts, pay structures/components, leave, payroll runs,
   payslips, benefits.
5. **Assets and manufacturing** — asset history, guarded depreciation, impairment,
   transfer, disposal; multi-line BOM/routing, batch issues/output, cost absorption,
   subcontract send/receive.

Remaining broader market modules are POS, broader finance/reporting, Drive, Apps and AI.
They are not part of the completed frontend increment and must not be described as
complete.

The fixture remains browser-session only. Production requires the server contract,
durable audit, permissions, database transactions and migration/restore evidence. Do
not call a module production-complete because a page exists.
