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
