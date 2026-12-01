# Mandate reconciliation and gap matrix — 1 December 2026

**Status:** first mandate increment. Scope reconciled and capability contract established.
Implementation of the capability UI, shell/settings rebuild and remaining launch scope is
in progress, not complete.

**Checkpoint:** `7a5fb91` plus the uncommitted tax-immutability correction. The accounting
corrections at `69765da` remain in force.

## 1. What the new mandate changes

| Area | Prior state | Mandate direction | Treatment |
|---|---|---|---|
| Launch breadth | Broad module surface including HR/payroll, CRM, projects, advanced manufacturing and Finance pages | Launch accounting foundation, connected operations and infrastructure; HR/payroll, CRM, specialised manufacturing, advanced projects and Finance/BI are subsequent-release | Narrow launch surface; preserve code/specifications; hide by default; no deletion |
| Configuration | Access roles plus settings, with no independent capability layer | Four layers: entitlement, capability activation, permissions, preferences | Capability contract created; UI and dependency/impact enforcement next |
| Navigation | Module rail with many pages, some unfinished; route count treated as coverage | Job-based navigation of enabled tasks, not data tables | Shared shell/navigation rebuild next; hide non-launch destinations by default |
| Statutory connectors | Statutory panel/buttons on invoice/POS surfaces | Contextual overflow only after posting; no global coupling | Preserve connector functions; relocate entry points in the statutory increment |
| Settings | Mixed settings editors | Twelve understandable categories with typed controls and real workflow effects | Settings reconstruction after capability store |
| Items/stock | Inventory module with many pages; advanced configuration mixed in | Items, Stock, Stock entries, Stock ledger, Batches as primary; shared operation-aware entry; advanced in Settings/context | IA and shared stock-entry rebuild |
| Production/projects | Advanced manufacturing, project pages partly planned | Simple Production Entry and basic BOQ/WIP as launch; advanced routes later | Keep existing code; expose simple paths; advanced hidden |
| Documents/communication | Print templates and statutory print exist; no dedicated designer/communication workspace | Dedicated template register/designer, email/WhatsApp integration, generic contextual extension actions | Extend document workspace |
| Integrations | Connector catalog and statutory connectors | Integration-centred catalog, mapping, logs, exceptions, reconciliation; two synthetic external journeys | Extend existing integration module |
| AI | Assistant module and model configuration | Contextual, typed proposals across setup/import/reconciliation/preparation; no separate chat-only product | Map assistant to concrete jobs; retain proposal boundaries |
| Studio | Design pages/assets | Bounded future portal contract, no full platform | Design contract only; not a launch gate |
| Acceptance | Route/visual audits plus accounting regressions | Capability acceptance matrix, real tasks, exact outcomes, three cycles, independent gates | Build matrix and task tests; route count is not progress |

## 2. Preserved prior decisions and fixes

These remain authoritative and must not regress:

- Historical ageing applies every dated receipt, payment, allocation, return, advance and
  application at the selected as-at date; controls reconcile at the same date.
- Inventory receipts/issues and COGS post on their economic event dates; revenue remains on
  the invoice date.
- Asset register, trial balance and ledger share the same posted asset journals; opening
  depreciation and period runs are dated and do not duplicate.
- Accounting decisions use `docType` and explicit relationships, never document-number
  prefixes.
- Ledger, opening balances, journal and invoice filters operate at transaction-line level
  with project/location/party/account/resource scope.
- FBR and PRA reconciliation is independent and never netted.
- POS sale/return cost postings, return custody (sellable vs damaged), manual inventory
  atomicity and seeded advance/tax journals are retained.
- Posted tax adjustments are immutable. Cancellation after posting is refused; a linked
  reversing draft is created instead, and the original remains posted. Posted closings are
  corrected in a later period rather than removed.

## 3. Gap matrix

| Mandate area | Current evidence | Gap | Next increment |
|---|---|---|---|
| Capability catalogue and stable IDs | Contract, generated runtime catalogue, store, Features page, impact providers and 8 Node tests | Broader capability coverage as modules are rebuilt | Extend catalogue/impact with each module |
| Entitlement layer | Contract entitlement model and read-only Features panel | Commercial allocation remains illustrative/owner-pending | Keep contract current; commercial packaging later |
| Navigation of enabled tasks | Capability-plus-permission gating; subsequent defaults hidden; capability-disabled route panel | Rail still module-oriented rather than job-oriented; recents/search actions need rebuild | Shell/navigation rebuild |
| Permissions | `access-store.js`, role matrix, effective access | No capability dependency; role templates not yet aligned to mandate list; project-accountant scope partial | Align templates and enforce capability + permission ordering |
| Shell/register/forms | Existing compact visual system and registers; Settings now grouped into 12 categories with an overview hub and permission-filtered counts | Not fully rebuilt around jobs; category pages for sales/assets/POS/tax/integrations/administration still deep-link to module settings | Shared register/form primitives audit; typed category pages |
| Settings | Twelve-category overview, category-scoped tabs, `All settings`, permission-filtered counts | Sales/purchases, assets, POS, tax, integrations and administration still use module links; typed controls/search still partial | Add typed category pages and deep-link search |
| Accounting authority | Integrity tests and reconciled seeded business | Need capability-independent posting invariants and new WIP/project/tax coverage | Add capability transition audit and exact-outcome tests |
| Items/stock IA | Inventory pages, shared movement form partly | Primary nav still "Inventory"; advanced pages mixed; quick issue path not minimal enough | Items/Stock/Entries/Ledger/Batches IA and quick entry |
| Assets | Basic + advanced register and GL reconciliation | Basic/comprehensive switch and optional advanced action hiding | Capability-aware asset view |
| Production/BOQ | Simple production and manufacturing pages | Simple Production Entry not the primary path; BOQ/project WIP not implemented | Production Entry + project cost accumulation |
| Selling/Buying/POS | Registers/editors, POS, returns, partial fulfilment | Configurable direct/structured flows not fully expressed; quick purchase/expense partial | Workflow configuration + quick flows |
| Tax/statutory | Tax module, per-authority reconciliation, simulated connectors | Statutory entry points still prominent; capability gating and contextual overflow pending | Relocate connector actions; capability-aware tax |
| Documents/print | Print previews and templates | No dedicated designer/register; no email/WhatsApp communication workspace | Document workspace increment |
| Integrations | Catalog, statutory connectors | No generic mapping/log/exception/reconciliation journey for two external sources | External integration journeys |
| AI | Assistant page and model config | Not contextual across setup/import/reconciliation; fixture only | Typed proposal contracts and contextual entries |
| Onboarding/Import | Import module with templates/history | No guided activity interview/proposed configuration; sample round-trip not yet proven end-to-end | Onboarding + import sample round-trip |
| Studio | Design coverage only | No bounded portal contract | Contract and representative UX only (future) |
| Acceptance matrix | Accounting/browser/visual tests | Not yet per capability with exact expected outcomes and task metrics | Build matrix and three self-audit cycles |

## 4. Ordered implementation plan

### Increment A — Capability foundation

1. Add `capabilities-store.js` with stable IDs, dependency resolution, presets, entitlement
   checks, effective-dated activation, impact providers and retained history.
2. Add Settings → Features/workflows page: preset selection, capability groups, dependencies,
   impact preview, effective date, reason, actor, version history and disabled-capability
   explanation.
3. Gate business navigation by capability plus permission. Keep direct routes safe with a
   capability-disabled explanation and a link to Features. Hide subsequent-release modules
   by default.
4. Register the capability store in the transaction boundary and add Node tests for
   dependency, entitlement, transition and history rules.

### Increment B — Shell and settings reconstruction

1. Rebuild navigation around enabled jobs, recents/favourites/search actions.
2. Shared register primitives and dedicated editors; remove duplicate actions/density.
3. Settings categories: Business setup, Features/workflows, Accounting, Sales/Purchases,
   Items/Production, Assets, POS, Tax, People/Access, Documents/Print, Integrations,
   Administration.
4. Typed controls, progressive disclosure, search/deep links, workflow effects.

### Increment C — Accounting and core operations

Items/Stock IA, quick stock entry, Selling/Buying configurable flows, Payments/Tax, Assets
basic/advanced switch, simple Production Entry and basic project BOQ/WIP, optional POS.

### Increment D — Reports, documents and communications

Reconciliation/report coverage, print designer/register, email/WhatsApp configuration and
document-context actions.

### Increment E — Integrations, onboarding, import and AI

Two synthetic external integration journeys, onboarding interview/proposed configuration,
canonical import round-trips, contextual AI proposal journeys.

### Increment F — Whole-system verification

Capability acceptance matrix, three self-audit cycles, task metrics, independent gates,
visual/print/keyboard checks and handover.

## 5. Initial capability acceptance matrix

| Capability | Requirement / decision | Mode and fields | Permission / workflow | Posting or operational effect | Expected outcome | Retained evidence | Status |
|---|---|---|---|---|---|---|---|
| Capability activation | Four independent layers; stable IDs; dependencies; presets; effective dates; retained history | Features/workflows page: preset, capability, impact, effective date, reason, subsequent review | Business configuration; owner/admin settings access; separate from role grants | None directly; controls which pages/actions are available. Accounting-sensitive transitions require impact resolution or a future date | Enabling a dependency with a disabled prerequisite is refused. Disabling a capability with enabled dependents is refused. A change records actor/reason/from/to/version. Preset changes module/page visibility consistently | `tests/design-capabilities.test.mjs`; `access` browser journey (activates HR/payroll through Features) | Implemented, self-verified |
| Launch/subsequent scope | Launch accounting/operations/infrastructure; HR/payroll, CRM, Finance/BI, advanced manufacturing/projects retained but hidden | Module/page navigation and capability catalogue | Capability plus permission; direct route shows capability-disabled explanation | No historical rewrite; disabled modules retain code/data | CRM/Finance/People are absent from default nav; direct CRM route shows the capability explanation; enabling People requires explicit subsequent review | `tests/design-capabilities.test.mjs`; browser probe/evidence; route audit pending | Implemented, self-verified |
| Tax immutability | Posted financial information immutable; corrections are linked | Tax entry editor; posted voucher read-only | Posted cancellation refused; reversing draft created for adjustments; posted closings corrected later | Original tax journal remains; reversal is a new posted journal; both remain linked | Original post and reversal both appear in the register; trial balance remains reconciled; no posted entry can be deleted | `tax-integrity` browser journey; accounting integrity tests | Implemented, self-verified |
| Accounting invariants | Date-aware ageing, event-date stock/COGS, asset/ledger reconciliation, docType relationships, line-level filters, per-authority statutory reconciliation | Actual registers/forms/editors | Existing access and accounting controls | Posted journals, stock, assets, tax and allocations | Exact seeded figures in `ACCOUNTING-INTEGRITY-CORRECTIONS-2026-12-01.md` remain unchanged | `design-accounting-integrity`, `design-transaction`, browser journeys | Retained; rerun before each increment |
| Shell/register/forms reconstruction | Job-based navigation, consistent registers, dedicated editors, one primary action | Pending | Pending | Pending | Pending | Pending | Next increment |
| Assets basic/comprehensive | Basic default subset with original cost, additions, depreciation and NBV; comprehensive 20-column view | Implemented | Existing asset permissions; advanced actions remain capability-gated | Same dated movements and posted journals; no duplicate calculation | Basic and comprehensive reconcile at current and historical as-at dates; component columns appear only in comprehensive | `assets` browser journey; contract reporting.assetRegister; evidence asset register | Implemented, self-verified |
| Stock IA and quick issue | Items, Stock entries, Stock, Stock ledger, Batches; quick issue with derived cost/accounts and contextual full forms | Implemented | Storekeeper resource scope, delivery permission, period lock, negative-stock policy | Atomic movement/batch/journal on issue; ledger visibility; reconciliation | Quick issue posts one movement and journal, appears in the ledger, reconciles to the control account, and refuses over-issue | `stock` browser journey; capability contract INV-CORE; evidence `2026-11-30-stock-entries.png` | Implemented, self-verified |
| Settings reconstruction | Twelve categories, typed controls, real workflow effects | Pending | Pending | Pending | Pending | Pending | Planned |
| Simple production/BOQ/WIP | Production Entry and basic project cost accumulation | Pending | Pending | Pending | Pending | Pending | Planned |
| Documents/communication | Template designer; email/WhatsApp | Pending | Pending | Pending | Pending | Pending | Planned |
| Integrations/onboarding/import/AI | Catalog/mapping/log; guided start; canonical import; contextual proposals | Pending | Pending | Pending | Pending | Pending | Planned |

## 6. Final amendment — payroll, commercial, PostgreSQL, AI/R2

The 1 December final amendment adds:

| Area | Implementation state |
|---|---|
| Payroll launch | `PEOPLE-PAYROLL` is launch/default-enabled; `HRM-SPECIALIST` is separate subsequent scope. Employees, contracts, structures, attendance/leave, runs, payslips, benefits, approval, payment and audit are retained and verified. |
| Commissions | Plans and register for sales, collections, returns, customers acquired and leads; approved period commissions enter earnings; clawbacks are linked negative commissions. |
| Employer contributions | Separate expense/liability; payslip shows employer cost; approval posts employer liability. |
| Liabilities/remittances | Accrued tax/contribution/net-pay clearing less retained remittances; bank/cash settlement with reference and trial-balance reconciliation. |
| Commercial model | `contracts/commercial-model-v1.json`; indicative PKR ranges, independence of entitlement/capability/permission/preference and operator boundary. |
| PostgreSQL | Authoritative ADR and docs updated; existing SQLite fixtures/history retained; no production migration/cutover. |
| AI/R2 | AI binding/code and local storage adapter exist; live Workers AI/R2 verification blocked by absent authorized credentials/resources, recorded in `AMENDMENT-BLOCKERS-2026-12-01.md`. |

## 7. Immediate next action

The final-amendment payroll/commercial/PostgreSQL increment is implemented and self-verified.
Commit it, then continue the ordered remaining scope: project BOQ/WIP, typed
Settings category pages, document designer/communications, integration mapping/log journeys,
onboarding/import round-trips, contextual AI contracts, shell/register/form consolidation and
the three-cycle acceptance audit. Preserve all accounting fixes and historical data. Do not
present the full mandate as complete.
