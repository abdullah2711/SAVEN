# SAVEN Core-first closure register — 4 December 2026

Status: **active governing implementation register**. This is not acceptance evidence by itself.
It records the binding owner mandate, the independent supervisor rejection at `1974bac`, the actual
repository head, ordered requirements, defects, affected mechanisms, acceptance scenarios and
retained verification.

## 1. Authority and precedence

- Newest governing instruction: `SAVEN_Core_First_Authoritative_Engine_and_Integration_Mandate.md`
  and `...-Addendum.md` at the repository root (remote head `1f9d9a5` when this register was opened).
- The mandate supersedes the earlier dashboard-only completion framing where they conflict.
  Existing accounting, lifecycle, access, Studio and integration requirements remain in force
  except where expressly replaced.
- `AGENTS.md`, `docs/ENGINEERING-STANDARDS.md`, `docs/design/TRANSACTION-LIFECYCLE-2026-12-02.md`,
  `docs/design/PROFESSIONAL-ERP-ACCEPTANCE-2026-11-30.md`,
  `docs/design/VISUAL-USABILITY-ACCEPTANCE-2026-11-30.md`,
  `docs/design/STATUTORY-EINVOICING-INTEGRATIONS.md`,
  `docs/design/DASHBOARD-SYSTEM-2026-12-04.md` and the backend/Studio handovers remain binding.
- No production deployment, cutover, DNS/TLS/tunnel change, paid provider activation, live
  customer data, migration of real data or irreversible operation is authorized by this register.
- PostgreSQL remains the authoritative production direction. The browser reference engine is a
  validated reference implementation, not production persistence or authorization.

## 2. Release-blocking gates

| Gate | Requirement | Status | Evidence |
|---|---|---|---|
| GATE-AUTH | One authoritative operation/read authorization contract across native UI, Studio, AI, imports and canonical commands; read-only roles cannot mutate; refusals leave state unchanged | Implemented fixture (UI + commands + Ops/Studio guard) | `tests/design-core-closure.test.mjs`; `authorization` browser journey; `write-guard.js`; envelope identity/source validation |
| GATE-NAV | Sidebar expand/collapse is not navigation; icons-only collapsed mode; scroll, active workspace, unsaved state preserved; accessible desktop/tablet/mobile light/dark | Implemented fixture | `sidebar` journey; collapsed/mobile/multi-expand/focus/scroll checks |
| GATE-PRINT | Shared document-oriented print templates/versions/designer; contextual format selection; shell excluded; multi-page/PDF/thermal; actual output evidence | Partly implemented: engine + invoice/bill/POS/journal output; designer consolidation, all document types and PDF remain | `tests/design-print-engine.test.mjs`; `docs/design/evidence/print-output/manifest.json` |
| GATE-DASH | All 16 dashboards corrected against independent findings, using one declarative engine and authoritative reads | Partly implemented: financial data corrections verified; resource scope and declarative designer remain | `tests/design-dashboard-corrections.test.mjs`; `tests/design-dashboards.test.mjs` |
| GATE-CORE | Core financial/operational correctness and complete launch workflows | Open: lifecycle/domain breadth not complete | Existing 254 design tests; not acceptance |
| GATE-EXT | Stable command/read/event catalogue and bidirectional source/effect evidence; representative consumer proofs | Partly implemented: authorization/source/replay/read fixes; catalogue incomplete | `design-core-closure.test.mjs`; no six-scenario consumer suite yet |
| GATE-VISUAL | Independent professional visual/usability gate across actual pages, editors, states, widths and themes | Partly verified by automated audit; independent review not obtained | `design:audit` 220 routes/1,320 checks, 102 portal routes |
| GATE-PG | Versioned PostgreSQL/backend handover; separately authorized implementation and production verification | Open | Existing handovers; new operations not yet documented |
| GATE-CYCLES | Three genuinely different verification cycles with independent oracles and clean-state acceptance | Implemented | `docs/design/CORE-CLOSURE-EVIDENCE-2026-12-04.md` |

## 3. Ordered closure items

Status vocabulary: `open`, `in progress`, `implemented`, `verified fixture`, `external dependency`,
`deferred subsequent phase`.

### 3.1 Strategy and evidence

| ID | Requirement | Affected | Observed problem / expected outcome | Acceptance | Status |
|---|---|---|---|---|---|
| STR-01 | Reconcile scope, prior acceptance/rejection, owner decisions and repository head | docs, registers, AGENTS | Dashboard tests passed but independent review rejected correctness | Head and precedence recorded; closure register maintained | In progress |
| STR-02 | Map every Core module/editor/register/report/dashboard/settings/import/access/print/approval/cancellation/integration touchpoint | UI modules, contracts | Prior evidence counted pages, not business correctness | Complete map with stable IDs and evidence links | Open |
| STR-03 | Record old/new call-site map for duplicate calculations and mutation paths | domain modules | Parallel dashboard calculations and duplicate mutation paths | Map and consolidated callers retained | Open |

### 3.2 Authoritative business services and reads

| ID | Requirement | Affected | Expected outcome | Acceptance | Status |
|---|---|---|---|---|---|
| SVC-01 | Single authorization contract for every command/read/mutation and origin | access-store, commands, UI, Studio, AI, imports | Deny without state change; audit denial; read-only roles immutable | Defensive role matrix + rollback tests | Open |
| SVC-02 | Canonical domain services for accounting, parties, AR/AP, cash, sales, purchasing, fulfilment, inventory/costing, manufacturing, WIP, projects, assets, payroll, commissions, tax, POS, approvals, settings, import, search, reporting | `screens.js`, `business-commands.js`, stores | One owner per concept; shared transaction boundary | Cross-consumer parity tests | Open |
| SVC-03 | Typed commands with preview, permissions, limits, period/state guards, idempotency, concurrency, source attribution | command layer | All origins use same effect path | Conformance + replay/rollback tests | Open |
| SVC-04 | Governed reads with explicit as-at/period/scope/currency/unit/resolution and missing/restricted states | reads/dashboards/reports | No silent measure mixing or secondary balance engine | Independent read oracles | Open |
| SVC-05 | Chart/posting classification metadata replaces hardcoded account prefixes/labels | accounting-model, reports, dashboards | Arbitrary charts/control accounts/contra balances supported | Custom-chart scenarios | Open |
| SVC-06 | Exact decimal/minor-unit calculations and currency/quantity precision parity | money/quantity modules, tests | No binary floating-point financial authority | Precision/parity tests | Open |
| SVC-07 | Authorize business/entitlement/capability/operation/resource/field/state before aggregation or effect | access-store, all reads | No disclosure through totals, dashboards, exports, AI, search or drill-through | Restricted persona matrix | Open |

### 3.3 Financial, operational and lifecycle correctness

| ID | Requirement | Affected | Expected outcome | Acceptance | Status |
|---|---|---|---|---|---|
| ACC-01 | Journals, balanced posting, approvals, period locks, recurrence, opening balances, dimensions, cash/bank subaccounts, advances, settlements, close, statements | accounting modules | Typed valid workflow; immutable posted history | Lifecycle/accounting tests | Open |
| ACC-02 | As-at AR/AP ageing from dated allocations, returns, credits, advances, corrections, cancellations | AR/AP reads | Aged balance and control bridge correct at each cutoff | Historical invoice scenario | Open |
| ACC-03 | Cash actual flows, internal-transfer exclusion, opening independent, classification/reconciliation | cash reads/reports | No inflated movement or derived opening | Cash-flow scenario | Open |
| ACC-04 | Configurable tax authority/account/rate/policy snapshots; recoverable/payable/withholding/advance/settlement separation; statutory vs accounting | tax modules/integrations | No netting unlike obligations; simulated status truthful | Tax migration/statutory scenario | Open |
| OPS-01 | Sales/purchasing orders, partial/multiple invoicing/fulfilment, returns, backorders, commitments remaining, no duplicate effects | sales/purchases/orders | Source-line relationships and separate states | Order-to-cash/procure-to-pay | Open |
| OPS-02 | One costing policy for issues and dependent corrections; batches/serials, layers, transfers, revaluation, negative-stock rules, availability vs financial | inventory/costing | Correct historical downstream effects and rollback | Costing correction matrix | Open |
| OPS-03 | POS populated, low-latency, split tender, holds, returns, till, tax/stock/COGS, statutory defaults, receipts | POS | Native shared policy; no empty-only acceptance | POS populated journeys | Open |
| OPS-04 | Manufacturing direct/multi input-output, costs, BOM optional, unit-correct quantities, general WIP separate | manufacturing | Date/status/quantity-correct production | Manufacturing scenarios | Open |
| OPS-05 | WIP independent of projects, arbitrary cost objects, source-linked partial allocation/release, no double capitalization | WIP | Historical source/effect evidence | WIP correction/release tests | Open |
| OPS-06 | Projects line/dimension allocation, BOQ vs actual, billing/collections/outstanding, recognized revenue, no whole-invoice duplication | projects | Independent project measures reconcile | Multi-project invoice scenario | Open |
| OPS-07 | Asset movement/depreciation model, corrections/revaluation/impairment/disposal, policy/effective date, components, historical as-at | assets | Register/GL/report/dashboard reconciliation | Asset lifecycle/historical tests | Open |
| OPS-08 | Basic payroll snapshots, deductions/contributions, approvals, liabilities, partial settlements, correction; no specialist HRM claim | payroll | Immutable payslips, dated liabilities | Payroll lifecycle tests | Open |
| OPS-09 | Commissions allocation-level, employee/external, plan versions, events, payable/payment/recovery, no double accrual | commissions | Authoritative entitlement and settlement | Commission lifecycle tests | Open |
| OPS-10 | Cancellation/logical deletion/reversal distinctions; own effects removed atomically; genuine payments/movements retained | lifecycle | No silent deletion; history preserved | Cancellation/reversal matrix | Open |

### 3.4 Extension/integration foundation

| ID | Requirement | Affected | Expected outcome | Acceptance | Status |
|---|---|---|---|---|---|
| EXT-01 | Complete command/read/event catalogue covering every meaningful native/reusable operation with versions, schemas, permissions, effects, errors, tests | contracts/commands | Native, Studio, AI, imports, external consumers share effects | Catalogue coverage audit | Open |
| EXT-02 | Provider-neutral schema/version/deprecation/migration/rollback; discovery and unsupported results | contracts | Additive evolution without destructive redesign | Version compatibility tests | Open |
| EXT-03 | Raw external evidence, mapping versions, defaults/exception queue, dry-run/replay/retry/logs | integrations/import | Extra data retained, no fabricated Core facts | External consumer scenarios | Open |
| EXT-04 | Durable idempotency/preview binding/source+effect+correction ancestry/outbox-inbox contracts | command layer/contracts | Exact replay/conflict/rollback semantics | Replay/concurrency tests | Open |
| EXT-05 | Bidirectional Studio/external ↔ Core evidence, multiple sources/results, reverse drill with authority, restricted source states | Studio/runtime | Versioned traceability after upgrade/deactivation | Reverse-drill matrix | Open |
| EXT-06 | Representative construction, lease, school, commission/shareholder, external POS/CRM and standalone no-Core app proofs | Studio/fixtures | Contract/runtime proof, not industry modules in Core | Six scenario suite | Open |

### 3.5 Dashboard correction

| ID | Requirement | Affected | Expected outcome | Acceptance | Status |
|---|---|---|---|---|---|
| DASH-01 | Remove parallel accounting calculations; authoritative governed reads with explicit semantics | dashboards | One truth across register/document/ledger/report/dashboard/Studio/external | Cross-consumer parity | Open |
| DASH-02 | Revision/scope/business-aware caching and invalidation; bounded per-dashboard datasets | dashboards | No stale or eager heavy calculation | Cache invalidation tests | Open |
| DASH-03 | Historical AR/AP as-at from allocations/returns/credits/advances/cancellations | AR/AP reads | Correct historical ageing/control bridge | Historical cutoff tests | Open |
| DASH-04 | Payroll period runs, no future fallback, paid/approved/draft, liabilities/headcount; commissions entitlement/dated events | payroll reads | July–Sep show no October payroll | Period/role tests | Open |
| DASH-05 | Configured position classification/maturity/contra; composition includes signed values or explicit bridge | position/reporting | Noncurrent/current and composition reconcile to assets | Custom-chart tests | Open |
| DASH-06 | Canonical asset movement names and dated policies/corrections/disposals; no duplicate asset math | assets | Register/GL/dashboard reconcile as-at | Asset as-at tests | Open |
| DASH-07 | Cash internal transfers excluded, independent opening, movement boundaries | cash reads | Actual receipts/payments only | Transfer scenario | Open |
| DASH-08 | Inventory signed physical/value/control, WIP separation, dated batches, available units, transfers/revaluations/corrections | inventory reads | Reconcile stock-to-GL, no absolute grouping | Inventory historical tests | Open |
| DASH-09 | Projects actual line/dimension splits, separate revenue/billing/collections/outstanding/costs/WIP | project reads | No whole-invoice duplication; independent reconciliation | Multi-project scenario | Open |
| DASH-10 | Revenue/other income and expense classes via chart metadata; posted-only; dated discounts/returns/credits; stable entity IDs | P&L reads | No hardcoded COGS or current-balance churn | Custom chart/date tests | Open |
| DASH-11 | Procurement remaining commitments/fulfilment by line; receipts vs bills vs payable; drafts/cancels/returns excluded | purchasing reads | True obligations and value | Procurement scenario | Open |
| DASH-12 | Manufacturing date/status/quantity/unit-correct output/cost, multiple outputs, general WIP separation | manufacturing reads | No incompatible quantity sums | Manufacturing scenario | Open |
| DASH-13 | POS populated/date-correct returns/net/discounts/payments/till reconciliation; no open-till sales inference | POS reads | Real POS facts only | POS populated journey | Open |
| DASH-14 | Tax distinct authority/document/ledger/withholding/advance/settlement/filing/statutory; no netting or drafts | tax reads | Independent components reconcile | Tax authority matrix | Open |
| DASH-15 | Controls genuine unresolved approvals/bank/import/stock/WIP/other; accurate status/scope/date | controls reads | No false clean reconciliation | Controls exception matrix | Open |
| DASH-16 | Component-level entitlement/capability/user/page/action/field/resource scope before aggregate/export/drill | dashboards/access | No disclosure via cache/aggregate/drill-through | Restricted component matrix | Open |
| DASH-17 | Studio no-report valid app does not throw; empty/archived/missing config, terminal semantics, related aggregates | Studio runtime | Honest empty dashboard; no error | Studio runtime tests | Open |
| DASH-18 | All 16 defaults use same declarative engine as personal/shared; complete duplicate/restore; arbitrary as-at/date/fiscal/comparison/dimension filters; no hardcoded dates/PKR | dashboards | Faithful layouts and measures | Definition/duplicate tests | Open |
| DASH-19 | Designer visual canvas, searchable authorized catalog, visualization/dimension/grouping/filter config, live preview, dirty state, sharing, versioned preferences, authorized export | designer | Governed composition, no SQL/alternate engine | Designer journeys/tests | Open |
| DASH-20 | Professional visualization: signed/zero/honest scales, readable axes, date-correct, keyboard, exact data, legends, drill, no empty panels/truncation/fake trends | dash-ui/CSS | Polished, truthful visuals | Visual gate/evidence | Open |

### 3.6 Core usability and visual acceptance

| ID | Requirement | Affected | Expected outcome | Acceptance | Status |
|---|---|---|---|---|---|
| UX-01 | Sidebar/navigation addendum (collapse, expand without navigation/reload/scroll loss, tooltips, keyboard, three portals) | app/studio/portals | Independent sidebar/workspace state | Browser nav regression | Open |
| UX-02 | Global search authorized entities/IDs/names, ranking, stable focus, direct destinations | app/search | Fast complete eligible search | Search journey | Open |
| UX-03 | Registers filters/sort/search, scope, optional columns, stable headers, paging/totals, export/print, row drill, high-volume bounded queries | all registers | No silent truncation/clipping; scale contract | High-volume browser/tests | Open |
| UX-04 | Forms independent editor, state-aware actions, unsaved state, impact preview, complete fields/lines, same native/user records, safe customization | forms registry/editors | Consistent workflow | Form journeys | Open |
| UX-05 | Typed settings/capabilities, presets, dependencies, effective dates, history, entitlement vs capability vs permission vs preference | settings/access | Safe configurable flexibility | Settings matrix | Open |
| UX-06 | Printing and communications addendum (see GATE-PRINT) | print/integrations | Professional actual output | Print evidence | Open |
| UX-07 | Imports/onboarding all applicable types, templates/dictionary/mapping/validation/preview/duplicates/atomic batches/exceptions | import | Existing migration/new setup proof | Import journeys | Open |
| UX-08 | Logs scoped export requests; comprehensive audit events; support entitlement/retention/privacy | logs/support | Bounded secure evidence | Logs/support tests | Open |

### 3.7 Studio, Publisher, AI and PostgreSQL

| ID | Requirement | Affected | Expected outcome | Acceptance | Status |
|---|---|---|---|---|---|
| PLT-01 | Preserve three domains/separate sessions/product boundaries; current deployed endpoints untouched | platform | No unauthorized infra change | Contract/docs | Open |
| PLT-02 | Studio versioned definitions/installations/config, independent no-Core operation, advanced calculation/schedule/event/report/core mapping contracts | Studio | Stable boundaries; no arbitrary server stacks | Studio tests/contracts | Open |
| PLT-03 | Core/Studio AI named seats, authorized context, typed tools, proposals/preview/confirmation, no financial authority, deterministic safe adapter | AI | No fabricated balances/writes | AI journeys/contracts | Open |
| PG-01 | Versioned PostgreSQL handover: schema/fields/constraints/state/versioning/dependencies/query semantics/access/API/errors/idempotency/outbox/audit/migration/recovery/reconciliation | docs/contracts | Complete actionable backend contract | Handover review | Open |
| PG-02 | Additive compatible migration/rollout/cohort/restore/rollback/capacity evidence for existing customers | docs/contracts | No destructive redesign | Migration/performance plan | Open |

### 3.8 Verification programme

| ID | Requirement | Affected | Expected outcome | Acceptance | Status |
|---|---|---|---|---|---|
| VER-01 | Cycle 1 discovery/correction across all Core domains/pages/consumers with independent financial/operational oracles | tests/browser/evidence | Root causes fixed; regressions retained | Cycle report | Open |
| VER-02 | Cycle 2 adversarial business-logic challenge with different data/roles/dates/config/order/failure paths | tests/browser | Earlier claims challenged and defects fixed | Cycle report | Open |
| VER-03 | Cycle 3 clean-state acceptance: full suites, route audit, visual/print evidence, syntax/manifest/plan/capability checks, completion-register audit | all | Reproducible verified scope; no false provider/PostgreSQL claim | Cycle report | Open |
| VER-04 | Independent supervisor submission with exact commit, closure evidence, parity matrix, visual/manual evidence, backend boundary | docs | Review-ready submission | Submission record | Open |

## 4. Current known findings from the independent rejection

These are mandatory seeds for Cycle 1, not the complete defect list. Exact references must be
re-resolved at the current head and corrected at the shared source.

- Dashboard data layer duplicates accounting calculations and caches without business/auth/scope/
  revision dependencies.
- Historical AR/AP ageing uses current balances.
- Payroll can fall back to a future run.
- Financial position hardcodes current/noncurrent and asset classification.
- Composition drops negative components; seeded positive slices exceed real assets.
- Asset movement names do not match the canonical model.
- Cash includes internal transfers and derives opening backwards.
- Inventory uses prefixes/absolute values/current batches/backward opening; no full reconciliation.
- Projects assign whole invoices to matching projects.
- P&L uses a fixed COGS account and may mix revenue/income/expense classes.
- Procurement treats commitments/receipts/bills incorrectly.
- Manufacturing sums incompatible quantities and conflates WIP.
- POS is empty-state-only in evidence.
- Tax can net unlike obligations and mix document/ledger/statutory.
- Controls uses negative stock as a substitute for reconciliation.
- Authorization uses broad dashboard permissions and caches; Studio no-report app throws.
- All 16 dashboards use parallel renderers instead of the declarative engine.
- Sidebar module expansion rerenders the whole application and loses state/scroll.
- Auditor can mutate business transactions despite read-only role.
- Printing is browser-page/app-shell printing, not governed document rendering.

## 5. Evidence and handover locations

- Current code: `docs/design/save/ui/`.
- Dashboard contracts: `docs/design/DASHBOARD-SYSTEM-2026-12-04.md`.
- Lifecycle: `docs/design/TRANSACTION-LIFECYCLE-2026-12-02.md`.
- Studio/backend: `docs/design/STUDIO-BACKEND-HANDOVER-2026-12-03.md`,
  `docs/design/BACKEND-HANDOVER.md`.
- Completion/acceptance: `docs/design/COMPLETION-REGISTER-2026-12-01.md`,
  `docs/design/ACCEPTANCE-MATRIX-2026-12-03.md`.
- Evidence: `docs/design/evidence/`.
- Tests: `tests/`, `tools/design-regression.mjs`, `tools/design-audit.mjs`.

## 6. Exact next action

Begin Cycle 1 with GATE-AUTH, GATE-NAV and GATE-PRINT because they are independently release-blocking;
then repair DASH-01–DASH-20 at the shared read/data layer; then extend Core command/read/event
contracts and run the three distinct cycles. Update this register after every material change with
the implementation commit and reproducible evidence.


## 7. Implementation record — 4 December 2026

The ordered closure work implemented in this increment is recorded in
`docs/design/CORE-CLOSURE-EVIDENCE-2026-12-04.md` with exact commands and results. Summary:

- One central authorization decision and a capture-phase write guard cover every business form
  submission and classified mutation button; command authority follows the envelope identity;
  source installation/release and membership are validated; denials are audited; read commands
  are never idempotency-cached.
- Navigation is attribute-only for expansion, icons-only when collapsed, multi-expand, persisted
  rail state, accessible tooltips/ARIA, mobile close/scrim/Escape/focus and no duplicate module
  strips.
- A shared print engine renders frozen snapshots through versioned formats with `@page` rules and
  no application shell. Standard invoices/bills, POS receipts and journal vouchers now use it.
  Six standalone renderings and a manifest are retained under `docs/design/evidence/print-output/`.
- Dashboard data corrections cover posted-only revenue/AR, as-at ageing, payroll without future
  fallback, payroll liabilities/headcount, canonical commissions, configured position
  classification, signed composition bridges, WIP separation, canonical asset movements with
  as-at support, manufacturing total cost/date, internal-transfer exclusion, line-level project
  allocation, configured COGS/income, actual exception statuses, revision/scope-aware cache keys,
  authorization-filtered snapshots and export authorization.
- Studio no-report rendering, workflow-derived terminality, authorized related aggregates and the
  schema command enum are corrected.
- Verification at the implemented head: **254/254 design tests**, **53/53 browser journeys**,
  **220 business routes / 1,320 checks**, **102 portal routes**, check/plan/capability pass and six
  print renderings.

Remaining boundaries are explicit: full print designer consolidation and all document types, PDF
artefacts, dashboard resource scope/designer, complete command/read/event catalogue, PostgreSQL
backend enforcement, independent review and owner acceptance. None is claimed complete.
