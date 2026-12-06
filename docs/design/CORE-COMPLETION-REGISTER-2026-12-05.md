# SAVEN Core completion register — 5 December 2026

Status: **current governing implementation register** for the owner mandate of 5 December 2026.
It supersedes the 4 December closure register as the working checklist but preserves that register
and its evidence as history. It is not acceptance evidence by itself and does not claim production
readiness.

## 1. Authority and repository state

- Governing direction: the owner's **Final Core Completion, Architectural Consolidation and
  Engineering Acceptance Mandate**, 5 December 2026 (recorded in the session and summarised in
  `docs/design/MANDATE-2026-12-05.md`).
- Previous implementation checkpoint: `2812c09`; selected-module accent removal `64d77d9`.
- Working branch: `opencode/design-theme-v1`. Implementation commits: `ce0cade` (document/print/authorization), `1d6d1ed` (report printing), `017c079` (historical settlement history), `9647ffd` (settlement/reconciliation foundation), `5361341` (immutable lifecycle and policy snapshots), `8e5dd64` (effective-dated history and policy finalization), `f8ca95f` (allocation identity authority and lifecycle rollback), `c49494e` (populated replay, preview immutability, dated WIP/batches, POS print), `fa78f50` (journal/WIP/POS/batch corrections), `bbbd92e` (backdated WIP/batch timelines, canonical native WIP forms).
- Precedence: newest owner direction > `AGENTS.md` > engineering standards > this register.
  Existing valid accounting, lifecycle, access and Studio scope is retained; advanced dashboards,
  full Studio and general integration expansion are deferred, not deleted.
- PostgreSQL remains the authoritative production database; Rust is the preferred language for new
  authoritative backend services. The active assignment is the Core reference implementation and
  the implementable backend handover, not a production deployment.

## 2. Five foundational principles — implementation position

| Principle | Position |
|---|---|
| One financial truth | Posted journal/ledger remains the only accounting authority. Reports, print, dashboards and commands read the same ledger/settlement stores. Parallel dashboard arithmetic was reduced in the 4 Dec correction; remaining dashboard work is deferred per the new mandate. |
| One command architecture | Canonical command envelope, preview, idempotency, source attribution and the Core command service remain the shared path for Studio, AI, integrations and native adapters. Catalogue breadth remains incomplete (see §5). |
| One authorization model | Central `authorize`/`requireAuthorized`, UI write guard, envelope-identity command checks, service-level guards on journal, invoice, payment, payroll, import and Ops/Studio mutations. Production enforcement remains backend work. |
| One interface system | Shared shell, registers, document toolbar patterns, print engine and status/currency components. Legacy print designer is now synchronised to the engine format store. |
| One extensible platform | Stable format IDs, command IDs, source links, installation/release validation and optional capabilities. |

## 3. Core service map

| Domain | Authoritative implementation | Consumers |
|---|---|---|
| Ledger/journal | `ledger-store.js`, `accounting-model.js` (`trial`, `statements`, `ledger`), `screens.js` journal functions | Registers, trial/P&L/position/cash flow, dashboards, print, commands |
| Parties/AR/AP | `PARTIES`, `invoiceRows`, `openDocuments`, `ageingSummary`, payment allocation store | Sales/purchasing, ageing, statements, dashboards, commands |
| Cash/bank | `CASH_BANK`, cash editors, reconciliation, payment lifecycle | Payments, cash flow, POS, print |
| Sales/purchasing | `screens.js` invoice editors/postings, `orders.js` quotations/orders/fulfilment | Registers, stock, commissions, tax, print |
| Inventory/costing | `ops-model.js`, `inventory.js`, `costing.js`, `recalc-engine.js` | Stock registers, COGS, manufacturing, WIP, dashboards |
| Manufacturing/WIP | `manufacturing.js`, `wip.js`, `wip-recalc.js` | Production, work orders, project/asset capitalization |
| Projects/dimensions | `screens.js` project/BOQ stores, dimension fields | Invoices, journals, WIP, reports |
| Assets | `ops-model.js` canonical asset movement readers, `assets.js`, `asset-recalc.js` | Register, depreciation, dashboards, print, commands |
| Payroll/commissions | `hrm.js`, `commission-store.js`, `commission-entitlement.js`, `commission-recalc.js` | Payslips, liabilities, dashboards, commands |
| Tax | `screens.js` tax ledger/entry/closing stores, `integrations-store.js` statutory submissions | Tax pages, reports, dashboards, print, commands |
| POS | `pos.js`, `pos-model` stores, costing | Checkout, receipts, returns, till sessions, print |
| Approvals | `screens.js` approval request/decision functions | Approvals queue, documents, commands |
| Configuration | `settings-store.js`, `capabilities-store.js`, `access-store.js`, `custom-fields.js` | All modules |
| Reporting/reads | Posted-ledger reports plus page reads; typed read catalogue still incomplete | Registers, reports, dashboards, print |
| Authorization/audit | `access-store.js`, `write-guard.js`, command audit, `AUTH_DENIALS`, module audit arrays | All commands, reads, print, exports |
| Document output | `print-engine.js`, `print.css`, format store, contextual print dialogs | Invoices, bills, POS, journals, advances, payments, orders, stock, assets, payroll, reports |
| Platform/Studio | `studio-model.js`, `studio.js`, `platform-store.js` | Studio applications, Ops administration |

## 4. Implemented in this 5 December increment

### 4.1 Universal document actions and print

- Journal editor print icon now opens the governed print preview; it no longer opens the
  "Accounting workflow contract" dialog.
- Journal register, general ledger, ageing, trial balance, advance voucher, customer/supplier
  receipt/payment, sales order, stock movement, asset record, tax entry/detail, payroll run,
  payslip and POS receipt have contextual print actions.
- The journal voucher prints debit/credit columns and totals, not sales quantity/rate columns.
- Invoice print line arithmetic now includes the actual percentage/fixed discount, net after
  discount, tax on the discounted net and the correct total. This corrects the reported defect.
- A single print dialog presents the format picker, live iframe preview rendered by the same engine
  as the output, and a print/PDF action; the application shell is never the print target.
- Draft/pending/cancelled documents show truthful status banners; authority formats retain the
  simulated-acknowledgement truthfulness rules.
- The legacy print-template designer now synchronises saved, duplicated and archived templates into
  `PRINT_FORMATS` versioned format bodies. The engine uses those formats for output. The designer UI
  itself is retained; its full replacement by a format-first designer remains pending.

### 4.2 Service-level authorization

- Journal update/cancel/delete/reverse/duplicate functions now recheck page authority and refuse
  direct calls by a read-only auditor before changing state.
- Invoice cancel/delete check the target document's kind and page authority.
- Payment cancel/delete lifecycle functions require `accounting/payments` authority.
- Payroll/commission/leave save and lifecycle actions require the corresponding `people` page and
  exact action (create/edit/approve/submit/cancel/delete).
- Import commit requires `import/new:create`.
- Ops entitlement/seat and operator status changes require a named MFA platform identity with an
  active platform-business membership; Studio publication requires Publisher authority.
- The UI capture-phase write guard remains a supplementary usability control, not the authority.

### 4.3 Document/register consistency

- Registers open the original editor or read-only document view; advances open the original advance
  voucher with print, apply and close actions.
- Journal and tax menus expose only lifecycle-valid actions; the journal menu is browser-tested.
- Print previews are document renderings, not screenshots of the application.

## 5. Requirement status

Status vocabulary: `verified fixture`, `implemented fixture`, `partial`, `open`, `external dependency`,
`deferred by 5 Dec mandate`.

| Area | Status | Evidence / gap |
|---|---|---|
| Core shell/navigation | Implemented fixture | 54 browser journeys; sidebar, mobile, focus, scroll, multi-expand |
| Registers/search/filters | Implemented fixture, partial breadth | Existing register journeys; resource-scoped search still partial |
| Forms/document editors | Implemented fixture, partial consistency | Invoice/journal/payment/order/stock/asset/payroll editors; some legacy forms remain |
| Document toolbar/actions | Implemented for key documents | Journal, invoice, payment, order, stock, asset, payroll, tax; browser `document-actions` |
| Printing | Implemented fixture for key documents; partial breadth | 10 engine renderings; POS discounted lines/tax/totals authoritative; every document type in the addendum not yet wired; PDF not generated here |
| Print designer consolidation | Partial | Designer edits sync into engine formats; UI is still the legacy designer |
| Accounting truth/classification | Implemented fixture, partial | Ledger authority; configured account metadata; effective-dated invoice/journal history and finalized document policy; broader historical event coverage still incomplete |
| AR/AP/cash/tax | Implemented fixture, partial | Immutable dated settlement/lifecycle ledger, permanent allocation identities authoritative for projection/deduplication, multi-invoice-safe cancellation, advance applications in historical settlement, historical unallocated balances, effective-dated invoice/journal state, idempotent projection, captured/finalized accounting policy, cross-ledger reconciliation; unallocation/write-off breadth and tax depth remain |
| Inventory/costing/manufacturing/WIP | Implemented fixture, partial | Effective-dated batch availability and subsequent-timeline validation, item/UOM precision, WIP source over-allocation/date/timeline validation, canonical native WIP forms, signed/WIP separation; correction breadth remains |
| Payroll/commissions | Implemented fixture, partial | Eligibility, liabilities, canonical commission summary; lifecycle service guards |
| Approvals/lifecycle | Implemented fixture, partial | Decision guards, cancellation/reversal; not every document kind has a governed command |
| Authorization | Implemented fixture | Auditor denial matrix, service guards, print authorization, envelope/source checks; production enforcement external |
| Command catalogue | Partial | 30 commands; posting/fulfilment/POS/payroll lifecycle/commissions/settings/import/access/statutory missing |
| Read catalogue | Partial | Page reads plus `report.read`/`search.read`; no complete typed read contract |
| Event/outbox/inbox | Partial (append-only fixture outbox) | Versioned command/settlement/lifecycle events retained; durable delivery/inbox remains external |
| Dashboard | Deferred (basic corrections retained) | 4 Dec corrections remain; advanced designer/BI deferred |
| Studio/Publisher | Deferred (existing work retained) | No new breadth in this increment |
| AI/general integrations | Deferred | No new breadth in this increment |
| Rust/PostgreSQL | External dependency | Versioned handover added 5 Dec; no production implementation/deployment |
| Three distinct audits | Done for this increment | See `CORE-COMPLETION-EVIDENCE-2026-12-05.md` |
| Independent review | External dependency | Not obtained |

## 6. Known defects and unsupported depth (honest)

- Not every printable document type has a contextual action; receipts/payments, production/material
  consumption, asset disposal/movement, payroll register and some reports still need direct wiring.
- The legacy print designer remains a separate screen even though it writes the engine format store;
  full screen consolidation is pending.
- PDF generation was not performed in this environment; retained evidence is standalone HTML plus
  browser renderings, explicitly labelled. Physical thermal output is unverified.
- The command/read/event catalogue is incomplete and lacks a generated conformance test for every
  operation.
- Historical AR/AP reconstruction still depends on the retained allocation model; a fully dated
  allocation event ledger and write-off/unallocation workflows remain.
- Dashboard resource scope, component export authorization and the declarative designer remain.
- PostgreSQL row-level authorization, durable outbox/inbox, migration and production reconciliation
  are not implemented in this reference system.
- No production deployment, DNS/TLS/tunnel change, customer migration, live provider activation or
  owner/independent acceptance is claimed.

## 7. Exact next actions

1. Add contextual print actions and format renderers for every remaining transaction type; replace
   the legacy designer screen with the engine-format editor; generate PDF/thermal output where a
   print runtime is available.
2. Complete the command catalogue for posting, fulfilment, POS, payroll lifecycle, commissions,
   settings, import, access and statutory operations; generate registry/schema conformance tests.
3. Add the typed read catalogue and a dated allocation/credit/event model for historical AR/AP.
4. Extend service-level authorization to every exported mutation and every read/export/print path,
   with denial/no-state-change tests per operation.
5. Complete the Rust/PostgreSQL handover for the new contracts and implement backend enforcement
   under separate authorization.
6. Run three fresh cycles after the next correction, then submit the exact commit for independent
   supervisor review.

## 8. 6 December 2026 architectural-closure addendum

Governing direction: the independent supervisor mandate of 6 December 2026. The register above is
retained as history; this section records the current implementation position. No acceptance is
claimed.

Repository checkpoint at the start of this increment: `d5785c7`. Final implementation checkpoint:
`4786c4e` (pushed; substantive closure commit `2fbaf37`). Work remains on
`opencode/design-theme-v1`; this documentation checkpoint
follows.

### 8.1 Independently reproduced findings and correction position

| # | Finding | Position | Evidence |
|---|---|---|---|
| 1 | Backdated issues before available stock | Corrected: issue uses as-at availability and full subsequent stock timeline | architecture test `backdated inventory issues...` |
| 2 | Backdated issue makes later balance negative | Corrected: shared `stockTimelineProblem` rejects the proposal | same |
| 3 | Backdated receipt does not propagate COGS | Corrected: receipt triggers dated valuation corrections; issue/COGS and linked journals update | `a backdated receipt revalues...` |
| 4 | Three-decimal quantities rounded to 2 dp | Corrected: canonical commands use `roundQuantity` and item/UOM precision | `canonical inventory commands retain...` |
| 5 | Invoice cancellation removes earlier advance application | Corrected: original application remains; release is a separate dated reclassification | `advance release is a separate...` |
| 6 | Backdated advance over-allocates after later receipts | Corrected: shared settlement-capacity timeline rejects it | `a backdated advance application cannot...` |
| 7 | Returns before original invoice | Corrected: shared chronology guard in canonical and native returns | `returns cannot precede...` |
| 8 | Full return of discounted invoice refused | Corrected: historical net/tax snapshot; full return posts exact 180/18/198 in the oracle | `a full return of a discounted invoice...` |
| 9 | Duplicate return source line over-returns one line | Corrected: one source line per return transaction; remaining quantity per line | `returns cannot precede...` |
| 10 | WIP inventory capitalization lacks stock effects | Corrected: canonical WIP cost creates the matching issue; WIP/control reconciles | `WIP capitalisation from inventory...` |
| 11 | Later WIP reversals remove earlier history | Corrected: dated cost/release effects; later reversal affects only its date onward | same plus `a later WIP release correction...` |
| 12 | Depreciation outside open/future periods | Corrected: canonical run calls period/future guard before posting | `canonical depreciation rejects...` |
| 13 | Acquisition/in-service chronology | Corrected: in-service cannot precede acquisition; canonical, native and import validation | same; `import-store` rule |
| 14 | Duplicate payroll runs | Corrected: canonical and native reject a second active run for a period | `canonical payroll creation refuses...` |
| 15 | Commission recovery uses current accounts | Corrected: commission snapshots expense/payable accounts; recovery reverses them | `commission recovery reverses...` |
| 16 | Statements mix dated/undated projections | Corrected: position/equity/statements read posted journals through the selected end date | `financial position and canonical report reads...` |
| 17 | Report filters ignored | Corrected: `report.read` honours from/to/asOf/kind/party/state/item/warehouse/q/limit and report-specific permission | same |
| 18 | Stock-balances returns raw movements | Corrected: aggregated effective balances by item/warehouse | same |

### 8.2 Architectural consolidation added

- `event-chronology.js`: shared ISO-date, source-date and settlement-capacity validation.
- `ops-model.js`: as-at stock balances/quantity/availability, shared stock timeline, idempotent
  opening-batch top-up, batch historical baseline, precision-preserving quantities.
- `inventory.js`: canonical receipt/issue/transfer/revalue; native inventory, invoice-stock, POS and
  order fulfilment now call them. Destination/credit accounts and posting-time source relationships
  are retained on movements.
- `recalc-engine.js`: backdated receipt corrections are posted by affected movement date; WIP cost
  movements are fixed-value in general valuation recalculation.
- `settlement-events.js`: backfill preserves allocation/advance release history and cannot
  resurrect a released allocation.
- `wip.js`/`wip-recalc.js`: inventory-related capitalization stock effects; dated reversal and
  release-correction history; WIP balances as-at faithful to original and corrected amounts.
- `assets.js`: canonical depreciation from the native form; open-period/future/duplicate guards.
- `hrm.js`: duplicate period guard.
- `commission-entitlement.js`: historical expense/payable snapshot for recovery.
- `screens.js`: session projections now throw on an unbalanced document; report reads are dated,
  filtered, permission-specific and aggregated; native invoice/bill returns call the canonical command; POS returns still use the retained POS return path.
- Command catalogue now has 31 commands including `inventory.revalue`; machine-readable command and
  frontend contracts were updated.

### 8.3 Verification position

- `npm run design:test`: **307 tests / 307 pass / 0 fail**.
- `npm run check`: 212 JavaScript files parsed; capability contract matches.
- `npm run native:test`: 71/71 pass (retained native scope).
- `python3 tools/validate_plan.py`: PASS, 269 requirements.
- Full browser suite: 54/54 journeys pass (Core, Studio, Ops, mobile, light/dark, print, document
  actions, authorization, sidebar).
- `npm run design:audit`: 220 business routes / 1,320 checks; 102 portal routes; 0 failures at
  1440/768/390, light/dark.
- Three self-audit cycles: discovery/correction, challenge/regression and full acceptance. Evidence
  and boundaries are recorded in `CORE-COMPLETION-EVIDENCE-2026-12-05.md` §6 and the architecture
  test file.

### 8.4 Remaining gaps

- The command catalogue is still not the complete operation catalogue (invoice posting/approval,
  POS sale/return/void, full lifecycle, settings/access/import/statutory families remain partial).
- Typed read contracts are not generated for every page; report read coverage is still narrower than
  the page set.
- Manufacturing production, asset additions/impairments/disposals and several native payroll/tax
  paths retain direct domain functions rather than a complete command-per-operation set.
- The browser fixture is not production persistence; PostgreSQL/Rust enforcement, durable outbox,
  RLS, migrations, restore and concurrency proof remain external.
- No production deployment, DNS/TLS/tunnel change, migration/cutover, live provider activation,
  owner acceptance or independent supervisor acceptance is claimed.

## 9. Second independent-review corrections — 6 December 2026

Governing direction: the independent supervisor's second review of `f213087` / implementation
`4786c4e`. The prior register is retained as history.

### 9.1 Findings and correction position

| # | Independent finding | Correction | Retained evidence |
|---|---|---|---|
| 1 | Backdated issue does not recalculate later weighted-average issue values | Canonical issues now invoke sequence-aware bounded stream propagation; later issue values and COGS adjustment journals are recalculated | `a backdated issue recalculates every later issue...` |
| 2 | Backdated revaluation does not propagate to later issues | `inventory.revalue` propagates revised pool values through later issue valuations with dated adjustments | `a backdated revaluation recalculates later issue...` |
| 3 | Paid-document return creates unexplained negative AR | Signed outstanding now exposes `credit`; reconciliation expects `open − credits`; refunds and credit reallocation are dated settlement evidence | `a fully settled invoice return...`, refund and reallocation tests |
| 4 | WIP consumption uses source-line amount instead of inventory valuation | WIP uses canonical `issueValuation`/`batchIssueCost`; requested source amount and capitalised inventory value are retained separately | `WIP inventory consumption uses the canonical...` |
| 5 | Three returns of PKR 299 each calculate 99.67 and refuse the final return | Cumulative residual allocation: each return gets the difference between cumulative rounded net/tax at prior and current quantities; final quantity receives exact residual | `partial returns use cumulative residual...` |
| 6 | 0.025 return from 0.125 leaves 0.095 | Return quantities use only item/UOM precision; no currency rounding in prior-quantity or remaining-quantity calculations | `partial-return quantities are never...` |
| 7 | `qtyDecimals`, `quantityPrecision` and UOM defaults disagree | One contract: explicit `quantityPrecision`, then `qtyDecimals`, then UOM default. Master forms, command upsert, imports and inventory all consume it | `quantity precision has one...` |
| 8 | Trial balance with 1–30 Nov and as-at 10 Nov returns full-month balances | As-at ledger reads exclude later documents; report returns applied from/to/asOf and historical totals | `an explicit report as-at date...` |

### 9.2 System-wide rules added

- Inventory valuation propagation is bounded to the affected item/warehouse stream, sequence-aware
  for same-date movements, and posts corrections at each affected issue date. The source movement is
  excluded; later movements are recalculated from the authoritative costing policy.
- WIP inventory consumption always uses the canonical inventory valuation result. The source line's
  requested amount controls source eligibility; it is not a substitute stock cost.
- Return net/tax uses cumulative residual allocation; return quantity and capacity use quantity
  precision only.
- Settlement positions are signed: open debit and credit balance are separate. Reconciliation is
  `open − credits`. Refunds and credit applications are dated, linked settlement evidence.
- `payments.credit.allocate` adds dated same-party credit reallocation without duplicating cash or
  control-account effects; cancellation releases the application as lifecycle evidence.
- `journalDocs(asOf)` and `postedDocs(asOf)` exclude later-dated documents. Reports expose the applied
  dates, filters and totals.
- Stock movement values are monetary; quantities retain item precision. Unit costs may retain higher
  precision internally.

### 9.3 Verification position

- `npm run design:test`: **319 tests / 319 pass / 0 fail**.
- Retained architecture regressions: 28 tests.
- Command catalogue: 32 commands, including `payments.credit.allocate` and `inventory.revalue`.
- Second-review main implementation `89223e2`; final code/verification checkpoint `7286fe7` (pushed);
  documentation checkpoint follows.
- `npm run check`: PASS; plan validation PASS; native scope 71/71 pass.
- Full browser suite: **54/54 journeys pass at `89223e2`; 11 targeted journeys pass after the final
  `7286fe7` changes.**
- `npm run design:audit`: 220 business routes / 1,320 checks; 102 portal routes; 0 failures at
  1440/768/390 light/dark.

### 9.4 Remaining gap

The Core command/read catalogue is still not complete. Native invoice posting/approval, POS
sale/return/void lifecycle, manufacturing operation commands, asset/payroll/tax lifecycle commands,
configuration/access/import command families, generated typed reads and Rust/PostgreSQL production
enforcement remain. No acceptance or production deployment is claimed.

## Final Core closure correction register — 6 December 2026

Baseline reviewed: `319d1da` (implementation `89223e2`, checkpoint `7286fe7`). This section records
the findings reproduced by the independent review and their actual executable oracles. It does not
claim independent acceptance or production readiness.

| Finding | Correction | Retained oracle |
|---|---|---|
| DEP-01 | Cross-stream cost links resolve the linked movement's current authoritative value; transfer outbound/inbound are propagated as a pair; destination stream recalculated from the inbound date | `design-core-architecture.test.mjs`: out −100, in −100, destination issue −40 after backdated receipt |
| DEP-02 | Removed `wip-cost-issue` fixed-value exemption; WIP cost record follows corrected issue; full release follows a cost increase; release corrections isolate WIP input costs | WIP cost 100, release 100, WIP residual 0; release correction browser journey passes |
| SET-01 | Source entitlement is derived from funding, not usage; a backdated 200 against a later 400 allocation is refused | Design oracle: 600 used against 500 entitlement refused |
| SET-02 | Released credit amounts are projected from dated `releaseHistory`; earlier as-at position is not rewritten | Nov 20 source credit 300, target balance 100 after Nov 25 cancellation |
| SET-03 | Payment cancellation releases unsupported credit applications; returns do not create a fabricated receivable | Fully returned 500 invoice balance 0, target 500 due, AR difference 0 |
| SET-04 | Target capacity is checked at every later receipt/return boundary | Backdated 200 against target with later 400 receipt refused |
| INV-01 | Cancelled movement snapshot is used in as-at stock/costing/reconciliation | Nov 20 quantity 7, value 70; Nov 30 quantity 10 |
| INV-02 | Empty-stream and negative-value revaluations refused | Both commands throw; stream unchanged |
| INV-03 | Zero-value quantity movements retain operational evidence without a journal | Zero-cost receipt/issue succeed; no `GL-` journal |
| INV-04 | Required-batch expiry applies to every ordinary receipt source with evidenced inherited exceptions | Default receipt refused; opening import accepted |
| IMP-01 | Ordinary import validation and imported-invoice adapter enforce the open period; opening remains a separate classification | October sale invalid; opening receivable valid; direct adapter leaves no invoice |
| JRN-01 | Reversal requires posted source and one active reversal; draft edit/lifecycle guards added | Draft reversal refused; duplicate refused; canonical command test passes |
| CFG-01 | Control accounts resolved at posting and captured; settlement/returns/advances/imports/reconciliation use captured or configured controls; fixture projection no longer assumes one control | Synthetic 102099 invoice and receipt post there; AR difference 0 |
| COM-01 | Earning-date chronology and replay-before-balance ordering | Pre-earning payment refused; replay returns retained journal/success |
| PRT-01 | Withholding from actual records, POS/invoice subtotal = net + discount, payable balance uses net due/paid/returned | POS subtotal 200; withholding 70; balance 1,000 |
| PRT-02 | Issued identity/bank captured at posting and used for reprint; explicit current reissue is labelled | Renamed company does not alter historical snapshot; explicit reissue uses new identity |

Architecture corrections: read-time invoice freezing removed; nested previews own independent
snapshots; the canonical command service executes/previews under the envelope identity; WIP stores
moved to a shared data module; 48 command/read definitions and an operation/consumer matrix were
added; journal lifecycle, POS, document submit/delete, order conversion, print-template, import
commit, typed settings and access commands are now canonical. The operation matrix reports no
unmapped direct operation.

## 6 December 2026 — strategy transition

The isolated JavaScript-engine completion order is superseded. Rust + PostgreSQL are authoritative;
the fixture is retained as an acceptance oracle. The completion register is preserved for business
requirements and regression scenarios, but no future completion claim may count fixture-only behavior
as production. See `docs/design/HERDER-FRONTEND-HANDOFF-2026-12-06.md` and
`docs/design/integration/frontend-interface-inventory.json`. The eight mandatory production-engine
regressions are recorded in `docs/design/integration/production-engine-regressions-2026-12-06.json`.
