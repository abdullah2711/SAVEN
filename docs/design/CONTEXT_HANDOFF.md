
> **Binding domain clarification (3 December 2026).** Approved target:
> `https://app.saven.economicsystems.cc` (Core), `https://studio.saven.economicsystems.cc`
> (Studio and Publisher), `https://ops.saven.economicsystems.cc` (platform operations).
> Current deployed `https://app.economicsystems.cc` and `https://ops.economicsystems.cc` remain
> operational and untouched until a separately authorized migration and cutover. No production
> domain, TLS, tunnel, session or service change is authorized by the frontend assignment.
> Core and Studio share business identity but use separate host-only sessions; Ops uses the
> operator realm. See `docs/design/DOMAIN-ARCHITECTURE-2026-12-03.md`.
## Current continuation checkpoint — premium business intelligence dashboards — 4 December 2026

Implementation branch/worktree: `opencode/design-theme-v1` at
`/home/esc/saven/wt-design-theme`. Implementation commit: **`1c6f1e3`**, pushed to
`origin/opencode/design-theme-v1`. The previous integrity checkpoint is retained below.

Assignment completed in this increment:

- Business Overview is now the dashboard workspace with four destinations: Overview, Standard
  dashboards, My dashboards and Dashboard designer. The old deferred dashboard contract is removed.
- 16 default dashboards: executive, financial performance, financial position, cash/liquidity,
  receivables, payables, sales, purchasing, inventory, fixed assets, manufacturing/WIP, projects,
  payroll/commissions, POS, tax and controls/exceptions.
- Reusable visualization system (`dash-ui.js`) shared by Core and Studio: metric tiles, line/area
  charts with nice axes and tooltips, waterfalls, donut composition with exact legends, stacked
  ageing bars with bucket tables, horizontal bar lists, compact tables, KPI stacks and empty states.
- Every metric derives from posted journals, invoice registers, stock movements, asset movements,
  project BOQ/WIP, payroll runs, commissions, POS sales, tax accounts, approvals/imports or external
  exceptions. No invented trends or competing balance engine.
- Period-end historical filtering for open documents, stock, assets, projects and POS; comparison
  periods show `No prior-period data` or `Prior base too small` instead of fabricated percentages.
- Dashboard/category/component/field permission gates with direct-link access restriction and
  sensitive-value redaction. Designer palette and personal components are gated too.
- Functional designer: create from blank or any default blueprint; duplicate defaults; add metrics,
  charts, tables and exceptions; reorder, remove, resize; save name/description/visibility;
  duplicate, restore template and delete. Personal layouts persist in the registered
  `dashboard-store` for the session, carry an owner, and are visible to another user only when
  shared; shared views apply the viewer's own permissions and editing is owner-only.
- Studio application dashboards using application-owned records and configured reports: metrics,
  state donut, register volume, report table and recent activity, with record drill-through.
- Studio home upgraded to the shared chart/panel/metric language.
- Ops overview upgraded to a premium dashboard with one page heading, product-mix bars, operating
  exceptions and the businesses/products register; no customer accounting data and no AI interface.
- CSP-safe styling: no generated inline style attributes; class-based spans, widths, series colours
  and responsive chart text. Preview theme query (`?theme=light|dark`) supports exact 390px evidence.
- Boot error collector (`ui/boot.js`) and audit checks for initial render exceptions.
- Topbar identity switching is bound before page-specific handlers, so access review works on the
  dashboard route as well as operational routes.
- Dashboard access extended to permitted cashier, salesperson and storekeeper overviews; the
  library only lists dashboards their roles support.

Retained evidence:

- `tests/design-dashboards.test.mjs` — 6 tests: executive reconciliation, project/asset/tax/
  inventory/commission reconciliation, all-default render/no-inline-style, historical October data,
  access/redaction, Studio dashboards.
- `npm run design:test` — 231 tests pass.
- `npm run design:browser` — 51/51 journeys pass, including `dashboards` and `studio-dashboards`.
- `npm run design:audit` — 220 business routes / 1,320 checks at 1440/768/390 light/dark; 102 portal
  routes; 0 failures; boot-error checks enabled.
- `npm run check`, `python3 tools/validate_plan.py`, print evidence and statutory evidence pass.
- `npm run design:dashboard-evidence` — 68 dated screenshots + `dashboard-evidence.json`: 16 defaults
  × 2 themes at 1440 full-page; representative 1280/768; exact 390px light/dark for six key
  dashboards; Ops, Studio, designer and My dashboards light/dark.

Primary files:

- `docs/design/save/ui/dash-ui.js` — shared visualization primitives.
- `docs/design/save/ui/dashboards.js` — metric definitions, data derivation, 16 renderers, library,
  designer, bindings and component access gates.
- `docs/design/save/ui/theme.css` — dashboard tokens, responsive composition, CSP-safe classes.
- `docs/design/save/ui/app.js` — overview routing, topbar bindings, theme query, boot integration.
- `docs/design/save/ui/studio.js` — Studio application dashboard, shared Studio home visuals.
- `docs/design/save/ui/portals.js` — premium Ops overview.
- `docs/design/save/ui/access-store.js` — overview page grants and existing access model.
- `docs/design/save/ui/boot.js` and `docs/design/save/index.html` — boot error collection.
- `docs/design/DASHBOARD-SYSTEM-2026-12-04.md` — metric contracts, access, designer, Studio/Ops and
  backend handover.
- `docs/design/ACCEPTANCE-MATRIX-2026-12-03.md`, `COMPLETION-REGISTER-2026-12-01.md`,
  `STUDIO-BACKEND-HANDOVER-2026-12-03.md`, `SYSTEM_LOGIC_MAP.md`, `docs/BUILD_STATE.md`.

Three self-audit cycles performed:

1. Full 16-dashboard render and accounting reconciliation: found comparison, metric formatting,
   panel-span and mobile metric-layout issues; corrected.
2. Table overflow, ageing composition, project gross/net reconciliation, POS/controls layout and
   Studio report-column issues; corrected.
3. Responsive light/dark inspection at 1440/1280/768/390 plus full regression/audit/evidence; fixed
   subnav wrapping, chart legibility, tax authority normalization, historical period filtering and
   access-switch binding.

Outstanding and exact next action:

1. Dashboard implementation `1c6f1e3` is pushed to `opencode/design-theme-v1`; this follow-up docs
   commit records the exact hash. Do not push `main`.
2. Request independent project-supervisor visual/functional review and owner acceptance.
3. Backend follow-up: implement server-side dashboard definitions, personal-layout persistence,
   as-at open-item/stock/asset queries, row-level scope, field restrictions and reconciliation
   evidence per `DASHBOARD-SYSTEM-2026-12-04.md`.
4. Remaining unsupported depth: full per-application Studio dashboard layout editor, durable
   sharing/collaboration, scheduled refresh, live provider/authority data and production PostgreSQL
   enforcement. These are not claimed as complete.

Boundaries retained: no production deployment, DNS/TLS/tunnel/service change, customer activation,
paid service, live provider, database migration/cutover or destructive deletion of retained scope.
No independent or owner acceptance is claimed.

## Previous continuation checkpoint — final cross-system integrity correction — 4 December 2026

Implementation commit: `46eebb5` on `opencode/design-theme-v1`. This is the corrective
submission for the supervisor's review of `2755f59`. Read the completion register, acceptance
matrix, backend handover, canonical commands v6, frontend contract v36 and Studio application
schema v4 before continuing.

Completed corrections:

- **Allocation release.** Native and canonical cancellation share one helper that sums every
  allocation against the document, removes all of them and restores the full unallocated amount.
- **Core-linked deletion.** Logical deletion is blocked when a record has a Core output reference
  or retained Core link.
- **Seeded integrity.** Every installation release, record, reference, choice, workflow state and
  Core output link is checked; dangling seeded invoice and receipt links were removed.
- **Migration protection.** Migration cannot change Core-linked financial fields or their calculated
  dependencies; the Core transaction must be corrected first. The prior release is preserved on
  refusal.
- **Preview binding.** Studio execution requires the authoritative preview the user reviewed. A
  changed state requires a new preview; preview leaves no document, sequence, audit or state effect.
- **Genuine posting workflow.** Tests submit and approve through the shared approval path instead of
  setting posted state directly; native and canonical approvals use one decision function.
- **Operational reporting.** Declarative reports support field, related-record aggregate and variance
  columns; school fee, construction, lease, shareholder and recruitment reports are seeded.
- **Professional shell correction.** The unrelated global print icon was removed; print actions are
  contextual to documents and reports.

Verification: **225 design tests**, **49/49 browser journeys**, **220 business routes / 1,320
checks**, **102 portal routes**, check, plan validation, capability catalog, print and statutory
evidence. Three complete cycles were run after the final correction.

Exact next action: independent supervisor review of `46eebb5`. Do not claim production
persistence, live providers, migration/cutover or owner acceptance. Durable records, releases,
scheduled work and external delivery remain backend responsibilities.

## Previous checkpoint — final integrity and frontend acceptance correction — 4 December 2026

Implementation commit: `e7f2d98` on `opencode/design-theme-v1`. This is the corrective
submission for the supervisor's final integrity review of `5d12aee`. Read
`docs/design/COMPLETION-REGISTER-2026-12-01.md`,
`docs/design/ACCEPTANCE-MATRIX-2026-12-03.md`,
`docs/design/STUDIO-BACKEND-HANDOVER-2026-12-03.md`, `contracts/canonical-business-commands-v1.json`
v5, `contracts/frontend-command-contract-v1.json` v35 and `contracts/studio-application-v1.schema.json`
v3 before continuing.

Completed corrections:

- **Authoritative command previews.** Every preview executes the same Core adapter inside a
  rolled-back transaction snapshot, returns the real totals/blockers, and hashes the authoritative
  effect plus registered business state. Execution refuses a stale preview after a material change.
- **Authoritative value and settlement checks.** Submission/posting/approval limits use the
  authoritative gross, settlement, journal, stock or cost value. Split allocations to one document
  are summed and refused above its outstanding balance.
- **Studio lifecycle locks.** Mapped financial fields and their calculated dependencies lock after a
  Core link. Workflow-set changes and logical deletion are refused; the field shows the lock.
- **Release migration integrity.** Upgrades validate mandatory fields, types, uniqueness,
  references, workflow states and assigned roles against existing records. Explicit default, value
  and state mappings are required for incompatible changes; refusal preserves the prior release,
  records and configuration. A migration preview/apply workflow is available in Settings.
- **AI through the canonical command.** Confirmed AI journal proposals now execute
  `accounting.journal.prepare` and produce a draft; posting remains a separate Core action.
- **Automation actions.** Scheduled and event actions create retained notifications or queue
  integration payloads, retain failures/attempts and support idempotent retry.
- **Runtime completion.** Configured search fields, filters, ascending/descending sort, paging,
  human-readable reference labels, calculated currency formatting and direct application tabs are
  enforced. Builder, Catalogue, Publisher and AI tabs are authority-aware.
- **Additional tests and journey.** `design-business-commands`, `design-studio-lifecycle`,
  `design-studio-upgrade`, `design-studio-automation` and the `studio-upgrade` browser journey.

Verification: **221 design tests**, **49/49 browser journeys**, **220 business routes / 1,320
checks** at 1440/768/390 light/dark, **102 portal routes**, `npm run check`, plan validation,
capability-catalog, print and statutory evidence. Three complete cycles were run after the final
correction. Counts are recorded in `docs/BUILD_STATE.md`.

Exact next action: independent project-supervisor review of `e7f2d98`. Do not claim production
persistence, live providers, migration/cutover, supervisor or owner acceptance. Form definitions,
records, command idempotency and automation execution remain session-fixture state; production
scheduling and external delivery remain backend responsibilities.

## Previous continuation checkpoint — supervisor corrective completion — 3 December 2026

Implementation commits: `236540d` (typed commands, immutable releases, domain AI, 34-form customisation), `d8b8ef0` (application authority, conditional fields, scheduled/event actions, integrations and document print) and `91bd95c` (AI review and final acceptance) on `opencode/design-theme-v1`. The independent supervisor rejected the earlier `e718112`; the current branch head is the corrective submission.
Read `docs/design/COMPLETION-REGISTER-2026-12-01.md`,
`docs/design/EXPANDED-PLATFORM-2026-12-03.md`,
`docs/design/ACCEPTANCE-MATRIX-2026-12-03.md`, `docs/design/STUDIO-BACKEND-HANDOVER-2026-12-03.md`,
`contracts/canonical-business-commands-v1.json` v4 and `contracts/frontend-command-contract-v1.json`
v34 and the Studio application schema v2 before continuing.

The independent supervisor rejected `e718112`. The corrective mandate is now the governing
specification. Completed corrections:

- **Canonical command architecture.** The hardcoded Studio party/item/account/date behaviour was
  removed. `runCoreCommand` now builds a typed payload from the command schema and application
  mapping, resolves parties, suppliers, items, accounts, tax values, references and child records,
  previews totals and blockers, executes through the shared command service and reconciles by
  stable idempotency key and source record.
- **Thirty connected commands.** The registry now covers the original ten plus master data,
  quotations/orders, advances, returns, cancellation, reversal, approvals, communications,
  manufacturing planning, payroll drafts, tax-entry preparation, inventory transfer, depreciation
  and authorized reads. Envelope validation, authorization, preview versioning, idempotency
  conflict/replay, source attribution and command audit are retained.
- **Immutable releases.** Publishing creates a deep-frozen definition snapshot with a checksum.
  Installations reference a release id and execute that installed snapshot. Development edits do
  not alter installed customers. Upgrade and compatible rollback switch release snapshots, migrate
  defaults and retain operational records/configuration. Two customers can operate different
  releases while a third is developed and published.
- **Genuine Studio AI.** AI now produces materially different fleet, clinic, field-service,
  membership, volunteer and generic operational blueprints; reuses matching catalogue applications;
  proposes concrete field/workflow extensions; reviews an existing application for structural
  gaps; validates definitions; and applies only to private drafts. The `studio-ai-app` journey builds, extends, publishes, installs and operates a fleet
  maintenance application entirely through AI and the builder.
- **Application-level UI.** Operational runtime pages use business labels, human record labels,
  registers, forms, workflow, print/export and Core action previews. Builder controls, definition
  versions and canonical command identifiers are confined to administration. Development,
  application administration and daily operation are separate surfaces.
- **Expanded Core form customisation.** The shared mechanism now covers 34 forms: the previous 14
  plus sales/purchase returns, sales/purchase orders, warehouse, batch, WIP cost/release,
  employment contract, leave request, chart account, advance, tax entry, bill of material, work
  order, tax authority, account group, payroll run, attendance and commission. The forms include standard-field layout, typed custom fields, register columns, report
  exposure, stable identities, history and archive/restore. Journal, sales invoice and purchase
  bill retain line-level fields.
- **Application engine completion.** Record-level role grants hide and refuse other owners' records and permit own-record work; conditional fields are hidden and not validated until visible; scheduled, create and transition automations record idempotent events; outbound integration mappings prepare inspectable payloads and retain export events; configured documents preview and print; administrators assign per-user application roles.
- **Outcome-based tests.** New suites prove command outcomes, idempotent replay/conflict, authority
  denial, reference resolution, payments/advances, returns, inventory/WIP/assets, manufacturing and
  payroll/tax drafts, release isolation/upgrade/rollback, AI domain diversity and an operational
  AI-built application.
- Verification after the corrective work: **213 design tests**, **48/48 browser journeys**,
  **220 business routes / 1,320 checks** at 1440/768/390 light/dark, **102 portal routes**,
  `npm run check`, plan validation and capability-catalog check. Three complete cycles were run
  after the final correction before handover, each with the same counts.

Exact next action: independent project-supervisor review of the current branch head (implementation `91bd95c`) against the corrective mandate. The commit and push are complete; do not treat self-audit as supervisor or owner acceptance. Live FBR/PRA, R2, Workers AI/OpenRouter, production PostgreSQL
persistence/enforcement, durable Studio definitions/installations, scheduled jobs, commercial
activation and owner acceptance remain blocked, unauthorized or unclaimed. Form/custom-field
definitions and command idempotency state remain session-only in the fixture.

## Current continuation checkpoint — one commission entitlement ledger and frontend completion — 3 December 2026

Latest pushed commit: `b306922`. Read the completion register, lifecycle contract version 30
and BUILD_STATE.

Completed in this increment:

- Commission accrual, collection, returns, invoice cancellation, payment unallocation, manual
  clawback, recipient availability and aggregate reconciliation now read one allocation-level
  entitlement ledger (`commission-entitlement.js`). Each positive commission owns invoice/payment
  allocations with entitled, recovered and remaining amounts.
- Recovery events name the exact allocation consumed and are capped by that allocation. Repeated
  partial returns, multiple receipts per invoice, multiple invoices per receipt, prior recoveries,
  payment unallocation after returns and multi-invoice cancellation are retained as exact tests.
- Returns/cancellations/unallocations that find no remaining entitlement record a zero-amount
  event identity, so a retry after a later recalculation cannot consume restored entitlement.
- Shared correction identities now produce commission-specific adjustment journal identities;
  manual clawback cannot act on a linked recovery.
- WIP/project register counts, project cost totals and release status exclude reversed records
  consistently while retaining and marking the historical rows.
- System-wide custom fields cover all seven supported forms with text/number/date/yes-no/choice
  types, required rules, choices, help, versioning, rename history, archive/restore and retained
  historical values. Party, return and batch registers now have column choosers; item, cash/bank
  and commission registers now page at 50 rows.
- Print-format management is browser-verified for A4 invoice, A5 purchase bill, 80 mm receipt and
  internal journal formats, with versioning, duplication, logical archive and truthful simulated
  statutory output.
- Capability transitions now include print disable/restore with retained templates and fulfilment
  disable/restore with retained deliveries.
- Added retained order-to-cash and procure-to-pay journeys covering invoice, stock, receipt,
  payment, return, commission recovery, cancellation, unallocated funds, trial balance and
  stock-to-ledger reconciliation. Purchase returns now consume the original receipt batch first
  and post any valuation difference, keeping subledger and control aligned.
- Three complete acceptance cycles passed after the final correction: **162 design tests**,
  **44/44 browser journeys**, **219 business routes / 1,314 checks** at 1440/768/390 light/dark,
  **72 portal routes**, `npm run check`, plan validation and capability-catalog check.

Exact next action: commit and push this increment, then hand over for independent
project-supervisor visual/usability review and owner acceptance. Live FBR/PRA, R2,
Workers AI/OpenRouter, PostgreSQL migration/cutover and durable custom-field/register-preference
storage remain blocked or unauthorized; do not describe the simulated fixture as production.

## Current continuation checkpoint — effective WIP and allocation-level commission — 2 December 2026

Latest pushed commit: `53612cb`. Read the completion register, lifecycle contract and BUILD_STATE.

Completed in this increment:

- All effective WIP balance displays and commands exclude reversed costs/releases.
- Successive WIP reversals after partial releases are tested, including refusal and later valid
  reversal when remaining costs support the release.
- Commission cancellation uses per-invoice allocation identities and per-allocation recovered
  amounts; multi-invoice collection corrections no longer block one another.
- Draft commission-snapshot scope is fixed and browser-verified for sales and purchase drafts.
- Original/correction FIFO layers are unified, including quantity-zero revaluations and batch
  issue valuation.
- Party-register paging completes the main register paging set.
- Three complete acceptance cycles passed: 142 design tests, 41/41 browser journeys, 219 business
  routes/1,314 visual checks at 1440/768/390 light/dark, 72 portal routes, plan validation and
  capability check.

Exact next action: commit and push this increment, then finish the remaining external
connectors, PostgreSQL evidence, specialist column choosers, print-format evidence and any
unproven commission/WIP browser branches recorded in the completion register.


## Current continuation checkpoint — draft lifecycle, recovery allocation and WIP reversal — 2 December 2026

Latest pushed commit: `810a231`. Read the completion register, lifecycle contract and BUILD_STATE.

Completed in this increment:

- Fixed the draft-save commission-snapshot scope regression and verified sales/purchase draft
  creation, reopen, edit, resave and submission with and without commission.
- Allocated return commission recovery proportionally across original eligible invoice and
  collection records, preventing repeated full-base recovery; verified multiple receipts,
  multiple invoices per receipt, partial/repeated returns and cancellation.
- Added a released-balance dependency guard to WIP cost reversal; unsupported reversals are
  refused and source capacity is released only after a valid correction.
- Unified original and correction FIFO layer reconstruction, including quantity-zero
  revaluations, and made batch-issue FIFO valuation use the same chronological layers.
- Ran three complete independent acceptance cycles: 142 design tests, 41/41 browser journeys and
  219 business routes/1,314 visual checks at 1440/768/390 light/dark each cycle, plus 72 portal
  routes, plan validation and capability check.

Exact next action: commit and push this increment, then complete the remaining external
connectors, PostgreSQL evidence, specialist column choosers/paging and print/browser coverage
recorded in the completion register.


## Current continuation checkpoint — assignment, costing pools and WIP source relationships — 2 December 2026

Latest pushed commit: `a7709c5`. Read the completion register, lifecycle contract and BUILD_STATE.

Completed in this increment:

- Commission eligibility now requires explicit invoice assignment of plan and representative,
  with customer/transaction scope. Collection plans do not accrue at invoice posting; collection
  earning uses actual receipt allocations. Unrelated active plans/default employees never earn.
- Recipient payment uses the historical recipient account snapshot and a separate journal.
- Original costing and correction share item/warehouse/as-of-date pools, FIFO layers, specific
  identification, quantity-zero adjustments and policy snapshots.
- WIP cost accumulation selects recorded purchase/expense source lines, supports partial
  allocations across independent cost objects and remaining-balance checks, and supports linked
  reversals that release the source allocation.
- Independent cost objects no longer receive fictitious project dimensions.

Verification: 142 design tests; 41/41 browser journeys; 219 business routes / 1,314 checks at
1440/768/390 light/dark; 72 portal routes; plan validation and capability check pass.

Exact next action: commit and push this increment, then continue with the remaining external
connectors, PostgreSQL evidence, specialist column choosers/paging, print-format evidence and
any unproven commission/WIP browser branches. Re-run the three system-wide audit cycles after the
final interface correction.


## Current continuation checkpoint — commission, costing and WIP object correction — 2 December 2026

Latest pushed commit: `5f01d27`. Read `docs/design/COMPLETION-REGISTER-2026-12-01.md`,
`docs/design/TRANSACTION-LIFECYCLE-2026-12-02.md`, `docs/BUILD_STATE.md` and contract version 26.

Completed in this increment:

- Commission accrual, collection earning, settlement, recipient payment, payroll treatment and
  recovery are separate mechanisms. Partial/multiple receipts are linked to actual allocations;
  plan versions, recipient accounts and settlement links are retained.
- Commission payable is a separate 205003 control with recipient party detail; payroll
  reclassifies employee commissions only, and external agents are paid separately.
- Weighted average, FIFO and specific identification are applied in ordinary inventory, POS,
  order, manufacturing and transfer issue paths, with item-master configuration.
- Production corrections post each source contribution independently, including mixed
  increase/decrease cases.
- WIP uses `costObject` independent of project; general and custom objects reconcile separately.
- WIP correction identities are per event, and WIP asset corrections run multi-period
  depreciation ranges with historical policy versions.
- Scoped previews do not mutate sequence state and unrelated broken streams do not block a
  legitimate correction.
- Completion register now lists all remaining gaps explicitly.

Asset, batch and return registers now also page at 50 rows. Verification: 142 design tests;
41/41 browser journeys; 219 business routes / 1,314 checks at 1440/768/390 light/dark; 72 portal
routes; plan validation and capability check pass.

Exact next action: commit and push this increment, then continue with the remaining external
connectors, PostgreSQL evidence and specialist register/print/browser coverage. Re-run the three
system-wide audit cycles after the final interface correction.


## Current continuation checkpoint — dependent corrections and payment lifecycle — 2 December 2026

Latest pushed commit: `140bd26`; this increment is in the working tree until committed. Read
`docs/design/TRANSACTION-LIFECYCLE-2026-12-02.md`, `docs/BUILD_STATE.md` and contract version 25.

Completed in this increment:

- Production output contributions are incremental against previously effective values, so
  successive corrections do not repeat earlier financial effects.
- Selected item/warehouse recalculation now follows the complete dependency closure across
  items, warehouses, production outputs, transfers, manufacturing and COGS.
- WIP release corrections invoke the shared dependency engine for downstream stock and COGS.
- Correction identities differentiate idempotent replays from conflicting reused payloads.
- Payments cancel and delete logically; allocations are retained as released evidence. Payroll,
  leave, reconciliations, orders and Drive records use retained deletion markers.
- Commission accrual, payment settlement, return recovery, invoice cancellation and
  payment-cancellation recovery are linked and capped. External agents are supported.
- FIFO and specific-identification costing use recorded cost layers; missing layers are refused.
- Multi-period asset depreciation is date-aware across additions, revaluation, impairment and
  disposal, with closed-period restrictions and external historical authority.
- Control accounts are configuration-driven; journal posting rejects negative/two-sided lines.
- Payment vouchers use custom fields and the payment register is paged; posted invoices link to
  their accrued commission record.

Verification: 123 design tests; 41/41 browser journeys; 219 business routes / 1,314 checks at
1440/768/390 light/dark; 72 portal routes; plan validation and capability check pass.

Exact next action: commit and push this increment, then complete the remaining original scope:
live external/statutory connectors, full form/register customisation, remaining specialist-register
pagination and production PostgreSQL concurrency/migration evidence. Re-run the three
system-wide audit cycles after the final interface correction.


## Current continuation checkpoint — recalculation accounting correction — 2 December 2026

Latest commit before this checkpoint: `2ad9bae`; the correction below is in the working tree
until committed. Read `docs/design/TRANSACTION-LIFECYCLE-2026-12-02.md`,
`docs/BUILD_STATE.md` and contract version 24 first.

Completed in this increment:

- Reversed the valuation-adjustment signs: issue cost increases debit the destination and
  credit inventory; output value increases debit output inventory and credit source inventory.
- Compared corrected closing inventory with the recorded closing value, reporting the
  recalculated baseline separately.
- Reversed the cancelled movement's own posting in the same journal as downstream adjustments.
- Replaced prose destination matching with recorded source relationships, account snapshots
  and exact historical mapping; unknown relationships are refused.
- Retained project, location, cost centre, source document and source line on every adjustment.
- Added whole-operation batch projection, serial ownership checks and governed UOM precision.
- Added canonical `recalculateInventory` with period validation, idempotency, atomic rollback
  and explicit external-reference handling.
- Added linked cost propagation through simple production, work-order output, transfer pairs,
  asset cost/depreciation, commission reversal and WIP release correction.
- Added explicit 50-row paging with range, total and page count to the inventory, invoice, POS transaction and journal registers, plus inventory optional columns and a global print action.
- Inventory capitalisation corrections now update asset cost and dependent depreciation atomically.
- Expanded retained tests to 101 design tests, including exact trial-balance/control-account
  reconciliation before and after correction.

Verification: 40/40 browser journeys; 219 business routes / 1,314 checks at 1440/768/390
light/dark with 0 failures; 72 portal routes; `npm run check` passed. Evidence is retained in
`tests/design-recalc.test.mjs`, `tests/design-recalc-accounting.test.mjs`,
`tests/design-recalc-downstream.test.mjs` and `docs/design/evidence/`.

Exact next action: commit and push this correction, then continue with the remaining explicit
gaps (FIFO/specific-identification, live external connectors, complete form/register
customisation and remaining specialist-register pagination) and re-run the three system-wide audit
cycles after the last interface correction.


# Design session handoff — SAVEN accounting UI

Paste this file at the start of a new session. It is the whole context.

## What this is

A working design build of the SAVEN/SA7EN accounting/operations UI, served from the
owner's machine. Browser state is session-only: simulated posting and workflows reset on
reload. There is no durable application database or production backend in this preview.
Fixtures and deterministic adapters only. The owner reviews it through the live tunnel and
gives feedback; decisions are recorded here and in the retained decision records.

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

## Current continuation checkpoint — owner mandate and capability foundation — 1 December 2026

**Authoritative entry point for continuation.** Read `AGENTS.md`,
`docs/ENGINEERING-STANDARDS.md`, `docs/design/BACKEND-HANDOVER-2026-12-01.md`, `docs/design/OWNER-MANDATE-2026-12-01.md`,
`docs/design/MANDATE-RECONCILIATION-2026-12-01.md`,
`docs/design/SYSTEM_LOGIC_MAP.md` §17–22, `contracts/capability-catalog-v1.json` version 2,
`contracts/commercial-model-v1.json`, `contracts/frontend-command-contract-v1.json` version
17, `docs/pivot-notes/02-adr-postgresql-authoritative-2026-12-01.md` and
`docs/design/AMENDMENT-BLOCKERS-2026-12-01.md`. Reconcile against the actual repository
before acting.

### Assignment

Implement the 1 December owner mandate and final amendment: a coherent accounting-first
SAVEN frontend with a launch accounting/operations/infrastructure scope, four independent
configuration layers, job-based UI, simplified stock/assets/production/project workflows,
flexible selling/buying/POS/tax, documents/communication, integrations, onboarding/import/AI,
and a bounded Studio contract.

- **Payroll is launch scope** (`PEOPLE-PAYROLL`): employees/agreements, pay structures,
  attendance/leave inputs, payroll runs, payslips, benefits, commissions, employer
  contributions, approvals, payments, liabilities and remittances. `HRM-SPECIALIST` remains
  a separate subsequent capability.
- CRM, advanced manufacturing/projects, Finance/BI, serials, multi-currency, advanced
  costing, Studio and the offline companion remain retained subsequent-release scope, hidden
  by default and not launch acceptance gates.
- Commercial prices are indicative/configurable; PostgreSQL is authoritative; AI is typed,
  permission-scoped tool calling; R2 is behind a provider abstraction. External AI/R2
  verification blockers are recorded separately.

### Current increment — remaining frontend scope and self-audit — 1 December 2026

Completed in the working tree on top of `b017ed9`:

- Project BOQ, source-linked costs, WIP recognition/release and `103004` reconciliation.
- Typed sales/purchase terms, asset defaults, communications settings and category pages.
- Dedicated versioned print-template designer with live preview and version history.
- Email/WhatsApp channel configuration, consent records, versioned templates, simulated
  delivery log, blocked/failed/retry states.
- External integration sources, allow-listed field mapping, staged validation, append-only
  runs, exceptions, retry/resolution and bank reconciliation using synthetic fixtures.
- Implementation guide with evidence-based readiness, next actions, preset suggestion and
  go-live checks.
- Import canonical round-trips (4/4 identical) and opening ledger balance control.
- Capability-gated assistant with consent, deterministic local answers/citations, typed
  proposals, confirmation, exception/refusal retention and simulated usage.
- Provider-neutral object storage (`local` and R2-shaped adapters) with a fake-binding test.
- Shared consistency corrections from the discovery audit (labels, scroll containment,
  broken readiness link).

Verification: 73 design tests, 33/33 browser journeys, 198 business routes/1,188 checks at
three widths and two themes, 72 portal routes, 161 discovery routes, 185 parsed JS files,
269 plan requirements, 71 native tests, 10 targeted storage/external tests and refreshed
evidence. See `docs/design/AUDITS-2026-12-01.md`,
`docs/design/COMPLETION-REGISTER-2026-12-01.md` and
`docs/design/BACKEND-HANDOVER-2026-12-01.md`.

Implementation commit: `1c7f741`
(`feat(frontend): complete communications, integrations, onboarding, import and assistant`),
pushed to `origin/opencode/design-theme-v1`. Next action: independent project-supervisor
review and owner acceptance. Do not treat the self-audit as either.
Live Workers AI/R2, PostgreSQL migration, external HR providers and commercial/statutory
terms remain blocked or owner-decided; no live integration or acceptance is claimed.

### Current correction — supervisor rejection response — 2 December 2026

The independent supervisor rejected `5e7b69e` as a collection of demonstration screens. The
current working increment reconstructs the application-wide interaction architecture:

- expandable sidebar navigation; no duplicate module tab menus; hidden module dashboards and
  primary work registers as module defaults;
- Business overview owns future dashboards; advanced dashboard build deferred;
- canonical global search over real records, full-set ranking, permission/resource filtering,
  grouped results, keyboard navigation and direct record/page destinations;
- independent WIP workspace and dedicated cost/release editors; versioned project BOQ editor;
- manufacturing per-material-account posting, duplicate-cost and rounding fixes; saved
  production record detail;
- Payroll commission `esc` fix, commission-policy register/editor and remittance editor;
- Roles & Access as a Controls module with administrative delegation; Logs export requests;
  Support tickets; operator queues;
- communication template/consent editors and template-driven standard print header/footer.

Read `docs/design/ARCHITECTURE-RECONSTRUCTION-2026-12-01.md` for the live acceptance register.
Implementation commits: `305d22f` (navigation/search/WIP/access/manufacturing), `05e88c1`
(multi-line import/print/WIP), `509c364` (communication workspaces) and `74b611b`
(logs/support/audit model), all pushed to `origin/opencode/design-theme-v1`.

Verification: 83 design tests, 36/36 browser journeys, 172 discovery routes, 219 business
routes/1,314 checks, 72 portal routes, 71 native tests and 269 plan requirements. Remaining
gaps are listed in `docs/design/ARCHITECTURE-RECONSTRUCTION-2026-12-01.md`: full browser
evidence for production multi-account, no-project partial WIP, payroll partial settlement and
commission-on-collection; comprehensive backend search/audit instrumentation; advanced print
layout sections; live AI/R2/PostgreSQL/external provider verification. This is not owner or
supervisor acceptance.

### Repository state

- Branch `opencode/design-theme-v1`. Starting checkpoint `7a5fb91`; accounting corrections
  at `69765da` remain in force.
- Mandate capability-foundation implementation commit: `9f199ad`
  (`feat(capabilities): govern launch scope and configuration transitions`), pushed to
  `origin/opencode/design-theme-v1`.
- Settings category-hub implementation commit: `4bdefbc`
  (`feat(settings): reconstruct category overview and scoped navigation`).
- Items/stock simplification implementation commit: `421439e`
  (`feat(stock): simplify inventory navigation and add quick issue`).
- Asset basic/comprehensive view implementation commit: `b5bb9ba`
  (`feat(assets): add basic and comprehensive register views`). All pushed to
  `origin/opencode/design-theme-v1`.
- Final-amendment payroll/commercial/PostgreSQL/AI-R2 work is implemented on top of
  `b5bb9ba`: launch payroll, commission plans/register, employer contributions, payroll
  liabilities/remittances, the commercial contract, PostgreSQL authority records, AI/R2
  blocker records and the amended capability model. Verification passed; the checkpoint
  commit follows.
- Final-amendment payroll/commercial/PostgreSQL implementation commit: `239895f`
  (`feat(payroll): launch payroll with commissions and remittances`), pushed to
  `origin/opencode/design-theme-v1`.
- Project BOQ/WIP implementation commit: `c30c74a`
  (`feat(projects): add BOQ, cost accumulation and WIP recognition`), pushed to
  `origin/opencode/design-theme-v1`.
- Typed Settings implementation commit: `fea183c`
  (`feat(settings): add typed sales, asset and category pages`), pushed to
  `origin/opencode/design-theme-v1`.
- Preview `http://savenuitest.localhost:8795`; geckodriver port 4444.

### Completed in this increment

- Decision register and scope reconciliation preserving prior accounting fixes.
- Capability contract (`capability-catalog-v1.json`), generated runtime catalogue, build/
  check command and **Settings → Features & workflows**.
- Capability store with stable IDs, dependencies, entitlement, subsequent-release review,
  impact providers, effective dates, presets, reset and retained history.
- Capability-plus-permission navigation/page gating; hidden subsequent-release defaults;
  direct-route capability explanation with Features link.
- Demo launch set includes Accounting, Tax, Bank reconciliation, Selling, Buying, Inventory,
  Batches, Assets, POS, simple Production, basic Projects, Documents, Drive, Import,
  Integrations (including FBR/PRA design connectors), Approvals, Access and feature
  configuration.
- Posted tax vouchers are immutable: cancellation after posting creates a linked reversing
  draft; the original remains posted. Posted closings are corrected in a later period.
- Retained Node test `tests/design-capabilities.test.mjs`; browser access journey now
  activates a subsequent-release capability through Features and verifies the result.
- Settings now opens on a twelve-category overview with permission-filtered status counts
  and deep links. A settings page shows `All settings`, its category and only that
  category's pages; the settings and access modules share `ui/settings-ia.js`.
- Inventory now leads with Items, Stock entries, Stock, Stock ledger and Batches. Stock
  entries provides quick issue with derived average cost/accounts and keeps the full
  receipt/issue/transfer/count/adjustment forms contextual. The `stock` browser journey
  verifies posting, ledger visibility, reconciliation and over-issue refusal.
- The asset register now defaults to a compact basic view and offers the full 20-column
  comprehensive view from the same page. Both use the same movements, posted journals,
  as-at date, sorting, column chooser and reconciliation; the `assets` journey verifies
  both column sets.

### Verification

- `npm run design:test` — 67/67.
- `npm run check` — 184 JavaScript files parsed; capability contract/runtime match.
- `npm run design:browser` — 27/27 journeys, including `features`, `stock`, `projects`,
  `settings`, `payroll`, `tax-integrity` and the capability activation step in `access`.
- `npm run design:audit` — 193 business routes, 1,158 rendered checks at 1440/768/390 px
  light/dark, 0 failures; 72 portal routes.
- `python3 tools/validate_plan.py` — 269 requirements; `npm run native:test` — 71/71.
- Evidence refreshed, including project costs/WIP, payroll, commissions, payroll-remittance,
  asset/sales settings, Settings overview and stock captures.

### Ordered next work

1. The capability, Settings, stock, asset and payroll increments are verified and committed.
   Continue with the remaining launch scope; do not restart those components.
2. Project BOQ/WIP is implemented and self-verified: BOQ lines, source-linked project costs,
   capitalise/expense/existing-WIP classification, controlled release and 103004
   reconciliation. Continue with the next core gap.
3. Continue the shared shell/register/form rebuild and add typed Settings pages for
   sales/purchases, assets, POS, tax, integrations and administration. The category hub is
   implemented; those category pages still deep-link to module settings.
4. Complete stock-entry consolidation and move inventory configuration into Settings →
   Items & production. Primary navigation and quick issue are implemented.
5. Implement configurable Selling/Buying/POS flows and contextual statutory overflow actions.
6. Build the document template register/designer, email/WhatsApp communication, integration
   mapping/log/exception journeys, onboarding and canonical import round-trips, and
   contextual AI proposal journeys.
7. Build the per-capability acceptance matrix and run three distinct self-audit cycles across
   desktop/tablet/phone, themes, keyboard/touch, roles, failures and print.
8. Revisit the recorded external blockers (Workers AI live inference, R2 bucket) when
   authorized credentials/resources are available; do not simulate them as verified.

### Boundaries

No production deployment, merge, credential change, real external send, production
statutory submission or owner acceptance is authorized or claimed. Capability configuration
is a browser simulation; the server must enforce entitlement, permission and posting rules.
Historical records and subsequent-release code are retained. The full mandate is not
complete.

## Previous checkpoint — independent accounting-integrity exceptions — 1 December 2026

**Authoritative entry point for continuation.** Read `AGENTS.md`,
`docs/ENGINEERING-STANDARDS.md`, `docs/design/ACCOUNTING-INTEGRITY-CORRECTIONS-2026-12-01.md`,
`docs/design/SYSTEM_LOGIC_MAP.md` §17 and `contracts/frontend-command-contract-v1.json`
version 5. Reconcile against the repository before acting.

### Assignment

Correct the seven independent acceptance exceptions raised against checkpoint `60a41c1`,
reconcile the seeded demonstration business completely across the general ledger,
receivables, payables, inventory, fixed assets and opening balances, retain reproducible
regressions, and update functional contracts and documentation. Preserve the completed
visual improvements and frontend/backend separation. Do not claim independent acceptance.

### Repository state

- Branch: `opencode/design-theme-v1`. Base checkpoint: `60a41c1`. Do not merge or deploy
  from this session.
- Accounting-integrity implementation commit: `69765da`
  (`fix(accounting): reconcile seeded ledgers and acceptance exceptions`), pushed to
  `origin/opencode/design-theme-v1`.
- Preview: `http://savenuitest.localhost:8795`; geckodriver port 4444.
- Evidence: `docs/design/ACCOUNTING-INTEGRITY-CORRECTIONS-2026-12-01.md`,
  `docs/design/evidence/route-audit.json` and the retained test files.

### Corrected

- **Historical ageing:** receipts, payments, allocations, returns, advances and advance
  applications apply by their own date; historical control balances are recomputed at the
  same as-at date. Seeded receivables `45,414.60` at 2026-11-10 and `832,609.87` at
  2026-11-30; payables `493,092.04` and `796,147.89`; each difference `0.00`.
- **Assets:** acquisition journals post per asset on acquisition dates, opening accumulated
  depreciation on 2026-10-31 and the November run (`42,708.34`) on 2026-11-30. Register cost
  `2,824,400.00` and accumulated depreciation `187,200.03` equal the ledger; at 2026-07-31
  cost `1,726,000.00` and accumulated depreciation `0.00`.
- **Inventory event dates:** goods receipts/issues post inventory/clearing and
  COGS/inventory on the movement date; invoice revenue remains on the invoice date.
- **Document types:** `docType` and explicit relationships replace number-prefix decisions
  in invoices, returns, orders and accounting branches.
- **Line-level dimensions:** ledger, opening balances, journal and invoice filters/totals
  operate on transaction lines for project, location, party, account, cost centre and
  resource scope.
- **Per-authority statutory reconciliation:** FBR and PRA status/gross/difference are
  separate columns; differences are never netted; missing submissions are not zero.
- **Comparable mechanisms:** POS sale COGS on the sale date; POS return COGS reversal only
  for restocked lines; per-line sales-return custody (sellable restock/reverse cost versus
  damaged write-off); atomic manual inventory commands; operational goods tax entries and
  advance journals.

### Seeded reconciliation at 2026-11-30

Receivables `832,609.87`; payables `796,147.89`; inventory control `36,297.52` (stock
subledger equal); fixed-asset cost `2,824,400.00`; accumulated depreciation `187,200.03`;
impairment `0.00`; opening equity `2,679,908.31` credit; trial closing debits = credits
`7,832,297.35`; period result `683,280.09`; statements balanced.

### Verification evidence

- `npm run design:test` — 59/59.
- `npm run design:browser` — 21/21 journeys (including `dimensions`, `custody` and
  `event-date`).
- `npm run design:audit` — 181 business routes, 1,086 rendered checks at 1440/768/390 px
  light/dark, 0 failures.
- `npm run check` — 183 JavaScript files parsed.
- `python3 tools/validate_plan.py` — 269 requirements pass.
- `npm run native:test` — 71/71.

### Outstanding

1. Commit and push this increment on `opencode/design-theme-v1`; do not merge or deploy.
2. Request independent project-supervisor review. Owner acceptance is not claimed.
3. Production FBR/PRA adapters, credentials, persistence, concurrency and authority
   onboarding remain backend work; browser acknowledgements are simulated.
4. Damaged returned goods remain in cost of sales; no separate scrap/loss account is
   configured. The browser access model is not a security boundary. Fixtures are
   session-only.

## Previous checkpoint — visual and usability gate — 30 November 2026

**Authoritative entry point for continuation.** Read `AGENTS.md`,
`docs/ENGINEERING-STANDARDS.md` §15,
`docs/design/VISUAL-USABILITY-ACCEPTANCE-2026-11-30.md`, the statutory integration
contract and this checkpoint. Reconcile against the repository before acting.

### Assignment

After the functional, accounting and statutory-invoicing increments, conduct a dedicated
visual and usability acceptance gate across the entire application, correct defects at
the shared design-system level, retain page-specific evidence, and make the gate a
permanent release requirement. A technically functional but visually inferior or
operationally frustrating application must not be presented for owner acceptance.

### Repository state

- Branch: `opencode/design-theme-v1`. Do not merge or deploy from this session.
- Visual/usability implementation commit: `d0eaf8f`
  (`feat(frontend): complete visual and usability acceptance gate`). Previous
  functional and statutory commits remain intact.
- Preview: `http://savenuitest.localhost:8795`; operator at `/operator/`, commercial at
  `/subscriptions/`; geckodriver port 4444.
- Evidence: `docs/design/evidence/` (32 PNGs plus `route-audit.json`).

### Completed in this increment

- **Shell:** removed duplicated navigation groups; themed native scrollbars (including
  the white rail strip); suppressed panel headings that repeat the page title and
  duplicated primary actions; removed business-page design-preview controls; concise
  page descriptions; portal-specific headings, breadcrumbs and access context.
- **Registers:** fitted trial balance, tax ledger, invoice/bill, journal, general ledger,
  vice, role, user, depreciation, discount and statutory registers; added optional column
  selection to invoices/bills, journal and ledger; restored description/account content;
  status dots instead of repeated pills; truthful empty and rejection states.
- **Forms:** deliberate posted-document facts band; state-aware descriptions; no print or
  document menu on unsaved drafts; corrected payment-editor copy; section headings for
  add-forms; CSP-safe Drive preview; themed file inputs.
- **POS:** compact cart/payment, receipt route, sticky mobile cart summary, no per-add
  toast, no “New sale” on checkout; compact discounts and cash-count layout.
- **Portals:** operator/commercial pages render as their own workspaces instead of being
  denied by the business access gate; planned pages show an honest specification panel
  rather than an access-denied error.
- **Print:** dedicated 80 mm POS receipt; seller identity, due date and contact on A4;
  authority-specific FBR/PRA particulars; no fabricated official reference or QR.
- **Tooling:** retained `design:audit` (181 business + 12 portal destinations at
  1440/768/390 light/dark), `design:evidence`, `design:print-evidence` and
  `design:statutory-evidence`; added browser regressions for column selection, rejected
  statutory labels, print truthfulness and duplicate headings/actions.

### Verification evidence (final pass)

- `npm run design:test` — 50/50.
- `npm run design:browser` — 19/19 journeys.
- `npm run design:audit` — 181 business + 12 portal destinations, 1,158 rendered
  checks, 0 failures.
- `npm run check` — 182 JavaScript files parsed.
- Plan validation — 269 requirements / 20 families.
- `npm run native:test` — 71/71.
- Evidence scripts captured 32 dated PNGs and the route-audit JSON.
- Three audit cycles completed; the second exposed planned-page access denial and the
  third passed after correction.

### Outstanding work in execution order

1. Commit and push the verified visual/usability increment without merging or deploying.
2. Obtain independent project-supervisor visual/usability review; do not claim owner
   acceptance.
3. Resolve the accounting-gate residual: dashboard control-account receivables/payables
   differ materially from open-document ageing. The difference is labelled, not hidden.
4. Resolve the sample-data gap in item-level revenue (sample invoices carry account lines,
   not item codes).
5. Production follow-up remains: FBR/PRA authority onboarding, official references/QR,
   server secret management, and real print/browser verification.

### Boundaries

No production authority call, official reference or QR is produced. Operator/commercial
pages are preview walkthroughs, not fleet-scale or billing production systems. Browser
permissions are not production authorization. No independent visual review or owner
acceptance has occurred.

## Current continuation checkpoint — statutory e-invoicing — 30 November 2026

**Authoritative entry point for continuation.** Read `AGENTS.md`,
`docs/ENGINEERING-STANDARDS.md`, `docs/design/STATUTORY-EINVOICING-INTEGRATIONS.md`,
contract version 4, the professional ERP acceptance specification and this checkpoint.
Reconcile against the repository before acting.

### Assignment

The newest owner mandate requires first-party native FBR Digital Invoicing and PRA
e-invoicing, integrated Sales Invoice/POS submission, electronic invoice printing, separate
statutory registers/exceptions/reconciliation, package entitlements, permissions and a
complete browser-based visual/functional audit of the application. The browser fixture is a
simulation; it never calls FBR/PRA and never fabricates an official reference or QR.

### Repository state

- Branch: `opencode/design-theme-v1`. Never merge or deploy from this session.
- Previous commits: `5bde83a` (access/POS implementation) and `7298295` (checkpoint docs).
- Statutory integration and audit implementation commit: `d07f4c9`
  (`feat(frontend): add native statutory e-invoicing integrations`). This checkpoint-doc
  follow-up records the final hash.
- Preview: `http://savenuitest.localhost:8795`; geckodriver port 4444.
- Evidence/screenshots: `docs/design/evidence/`.

### Governing and research documents

- `docs/design/STATUTORY-EINVOICING-INTEGRATIONS.md` — official FBR/PRA sources, separate
  connector requirements, simulation contract, print rule, production gates.
- `contracts/frontend-command-contract-v1.json` version 4 — statutory commands, statuses,
  permissions, official-reference rule.
- `docs/design/PROFESSIONAL-ERP-ACCEPTANCE-2026-11-30.md`,
  `INTERFACE-ACCEPTANCE-2026-11-30.md` — access/POS/interface acceptance.
- `docs/design/BACKEND-HANDOVER.md` §18 — production adapter and data requirements.
- `docs/design/SYSTEM_LOGIC_MAP.md` §16 — implemented FBR/PRA rules.
- `docs/design/REAUDIT-2026-11-30.md` — browser audit findings/corrections.

### Completed in this increment

- **Integrations module**: Overview, FBR Digital Invoicing, PRA Electronic Invoicing, FBR
  Invoice Register, PRA Invoice Register, Exceptions and Reconciliation.
- **Independent connector setup**: FBR registration/province/address/licensed-integrator/
  credential reference/locations/scenario/item HS classification; PRA registration/POS ID/
  service category/software fiscal-device reference/credential reference. Sandbox/production
  environment, test, enable/disable, auto-submission and package entitlement are independent.
- **Simulation boundary**: no network calls; simulated acknowledgements are prefixed
  `SIM-FBR`/`SIM-PRA`, clearly labelled; no fake official number or QR.
- **Invoice/POS integration**: statutory panel on posted Sales Invoice and POS receipt,
  manual submission buttons, opt-in automatic submission, linked statuses, no duplicate
  accounting/inventory effects.
- **Statutory registers/exceptions/reconciliation**: separate FBR/PRA registers, source
  drill-through, statuses, filters, totals, exports/print; rejected/unconfirmed/pending
  exceptions and retry; reconciliation differences.
- **Credit notes**: sales returns can appear as linked statutory credit notes with original
  invoice relationship; FBR payload uses `Credit Note` document type.
- **Printing**: standard SAVEN, FBR, PRA and POS receipt formats; simulation/not-submitted
  banner and non-verifiable QR placeholder; no fabricated verification data.
- **Permissions/entitlements**: integration view/configure/transmit/reconcile/print actions;
  cashier statutory register/transmit/print without configuration; package entitlement
  separate; disable/package change retains history.
- **Full browser audit**: every registered destination, key mobile/light/dark pages,
  interaction journeys, screenshots and error/overflow checks.
- **Retained tests**: `tests/design-integrations.test.mjs`; expanded access/POS/browser
  journeys.

### Verification evidence (this pass)

- `npm run design:test` — 49/49.
- `npm run design:browser` — 19/19 journeys including integrations, POS statutory submission,
  cashier authority, two-stage approval, access UI, search and prior regressions.
- `npm run check` — 182 JavaScript files parsed.
- Plan validation — 269 requirements / 20 families.
- `npm run native:test` — 71/71.
- `npm run design:audit` — 193 destinations at 1440px, 768px tablet and 390px mobile, light/dark key pages, no
  missing heading, rendered bad value, JavaScript error or page overflow.
- `npm run design:evidence` — POS, trial, assets, Import, Integrations overview, FBR setup,
  role matrix and effective-access screenshots.
- Three comprehensive verification cycles completed after the final implementation edits;
  all passed the same suites at 1440/768/390 widths with light/dark key-page checks.
- Generated page register — 26 modules, 193 pages, 138 built.

### Outstanding work in execution order

1. Push the verified statutory/audit increment without merging/deploying.
2. Obtain independent project-supervisor review; do not claim owner acceptance.
3. Production follow-up: FBR licensed-integrator/PRAL arrangement and current API/QR schema;
   PRA e-IMS/SFD onboarding and exact message schema; secret manager; official
   reconciliation; statutory classification sign-off.

### Boundaries

No real FBR/PRA call is made. All acknowledgements/references/QRs in the fixture are
simulated. Browser-side permissions are not production authorization. Persistence,
concurrency, secret management, egress controls, authority certificates, statutory
classification and live reconciliation remain backend/authority work. No independent review
or owner acceptance is asserted.

## Previous professional ERP checkpoint — 30 November 2026

**Authoritative entry point for continuation.** Read `AGENTS.md`,
`docs/ENGINEERING-STANDARDS.md`, the professional ERP acceptance specification, then this
checkpoint. Reconcile against the repository before acting.

### Assignment and scope

The owner's professional ERP mandate supersedes the prior reconstruction completion claim.
The current increment implements granular simulated access, the cashier workstation,
approval routing/limits, primary-action corrections and the associated tests/contracts.
The browser fixture remains session-only; backend/database authority is not claimed.

### Repository state

- Branch: `opencode/design-theme-v1`. Never merge or deploy from this session.
- Prior reconstruction commits: `97d34de` (implementation) and `35b2d15` (checkpoint docs).
- Professional ERP implementation commit: `5bde83a` (`feat(frontend): complete access control
  and POS workstation`). This checkpoint-doc follow-up records the hash.
- Live preview: `http://savenuitest.localhost:8795`; geckodriver on port 4444.
- Design server: `node ~/saven-preview/server.mjs`.

### Governing documents

- `AGENTS.md`, `docs/ENGINEERING-STANDARDS.md` — permanent instructions/standards.
- `docs/design/PROFESSIONAL-ERP-ACCEPTANCE-2026-11-30.md` — access, POS, approval,
  primary-action and operational acceptance.
- `docs/design/INTERFACE-ACCEPTANCE-2026-11-30.md` — prior per-destination acceptance.
- `docs/design/SYSTEM_LOGIC_MAP.md` §§14–15 — corrected rules.
- `docs/design/BACKEND-HANDOVER.md` and `contracts/frontend-command-contract-v1.json`
  (version 3) — integration contract.
- `docs/design/evidence/2026-11-30-*.png` — dated screenshots.

### Completed in this increment

- **Access model** (`ui/access-store.js`, `ui/access.js`): synthetic users and roles,
  generated page/action matrix, resource scopes (company/branch/project/cost centre/
  warehouse/item group/item/customer/supplier/account/cash-bank/employee/department/POS/
  Drive), preparation/submission/post/approval/discount/refund limits, field restrictions,
  explicit denial, protected owner, retained access history and deterministic effective-
  access explanations.
- **Access workspace**: Settings → Users, Roles, Resource access, Approval authority,
  Effective access and Access history. Role matrix contains only page-supported actions.
  Resource scope distinguishes all eligible from explicit selected (empty selection denies).
- **Simulation integration**: topbar synthetic-user switch recalculates navigation, page
  access, creation actions, exports, approval queues, key posting save handlers, parties,
  cash/bank accounts, warehouses/items, POS profiles, inventory cost fields and HR salary/
  bank fields. Salesperson, storekeeper, accountant, cashier, attendance officer, manager
  and auditor scenarios are retained in the browser suite.
- **POS workstation**: visual/searchable product catalogue, categories, images, prices and
  availability; compact stacked cart; quantity ±/direct input; price and percent/fixed
  discount controls; prominent total; Pay panel with quick/split tender, cash received/
  change; Hold/Resume; Focus mode; profile/session/customer/operator context; transaction
  register with mandated columns and export/print.
- **POS profiles/methods/discounts**: independent editors. Profiles now cover authorized
  operators, location/warehouse, methods, item restrictions, discount/refund limits,
  returns/approval, price override, receipt text, session/hold requirements and default
  customer. Discount rules support percentage/fixed amount, scope, profiles, dates,
  maximum, active state and approval requirement.
- **POS returns**: original-sale selection, multiple lines, quantities, per-line condition,
  reason, current authorized session, bank/cash/customer-credit refund, preserved original
  price/tax/cost, no numerical line index, damaged goods not restocked.
- **Approvals**: configured synthetic assignment, user approval limits, single/two-stage
  routing, second-stage threshold/approver, stage history, final revalidation, self-approval
  and amount-limit checks.
- **Primary actions**: page-specific heading actions for assets, POS profiles/methods/
  discounts, Users/Roles, journals, attendance and Import; duplicate panel creation buttons
  removed.
- Retained screenshot evidence for POS workstation/payment, trial, assets, Import, role
  matrix and effective access.

### Verification evidence

- `npm run design:test` — 40/40 Node regressions, including the new access model.
- `npm run design:browser` — 18/18 journeys: original POS/invoice/trial/ageing/assets/
  import/manufacturing/profile/draft/event-date/failure/historical plus access scenarios, actual-record search, cashier scope/discount limit,
  access UI, single-stage approval and two-stage approval.
- `npm run check` — 181 JavaScript files parsed; manifest valid.
- `python3 tools/validate_plan.py` — 269 requirements / 20 families pass.
- `npm run native:test` — 71/71.
- Route crawl — 186 destinations, no missing heading, rendered undefined/NaN/object text or
  JavaScript errors; key pages checked at 390px light/dark without page overflow.
- Three comprehensive verification cycles completed after the final edits. All cycles passed
  the same suites; cashier scope/discount authority, actual-record search and two-stage
  approval were added between the first and second cycle and re-verified in cycles 2–3.
- `npm run design:evidence` — screenshots in `docs/design/evidence/`.

### Outstanding work in execution order

1. Commit and push this verified professional ERP increment without merging/deploying.
2. Update the checkpoint with the final commit hash if a documentation follow-up is needed.
3. Continue native Accounting/Inventory work against contract version 3 and the corrected
   handover.

### Boundaries

Browser state resets on reload. Server authorization, persistence, concurrency, object
storage, live card-terminal integration, statutory payroll, full IFRS component accounting,
bank matching and print-designer depth remain backend/subsequent work. Browser access
checks are simulations, not production security. No independent review or owner acceptance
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

The current completion program and evidence are in `AUDITS-2026-12-01.md`,
`COMPLETION-REGISTER-2026-12-01.md`, `BACKEND-HANDOVER-2026-12-01.md`,
`AMENDMENT-BLOCKERS-2026-12-01.md` and the current checkpoint above. Historical audit
records remain in `FRONTEND-COMPLETION-AUDIT.md`, `AUDIT-2026-11-29.md`,
`REAUDIT-2026-11-29.md`, `FRONTEND-COMPLETION-2026-11-29.md`,
`SCOPE-RECONCILIATION-2026-11-29.md` and `BACKEND-HANDOVER.md`.
The working tree and `origin/opencode/design-theme-v1` should be clean and equal after the
current commit.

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

Operational POS, accounting/reporting, Drive, payroll, projects, communications,
integrations, import, print and the bounded assistant are implemented in this frontend
increment. Broader/subsequent scope remains explicitly planned or blocked: CRM, Finance/BI,
Apps/Studio, offline companion, advanced manufacturing/projects, subscription self-service
and live external AI/R2. Planned pages must not be described as complete.

The fixture remains browser-session only. Production requires the server contract,
durable audit, permissions, database transactions and migration/restore evidence. Do
not call a module production-complete because a page exists.

## 4 December 2026 — Core-first closure checkpoint

Read immediately: `docs/design/CORE-CLOSURE-REGISTER-2026-12-04.md`,
`docs/design/CORE-CLOSURE-EVIDENCE-2026-12-04.md` and the mandate/addendum at the repository root.

Implemented in this increment: central operation authorization and denial audit; envelope-based
Core command authority with membership/source/release validation and authorize-before-replay;
fresh read commands; attribute-only/multi-expand/persisted accessible navigation; shared print
engine with frozen snapshots, versioned formats, `@page` rules and shell-free invoice/bill/POS/
journal output; dashboard financial corrections (posted-only, as-at ageing, payroll eligibility,
canonical commissions, configured classification, signed composition, WIP separation, as-at assets,
manufacturing cost, transfer-aware cash, line-level project allocation, exception statuses,
revision/scope cache, redacted snapshot, export authorization); Studio no-report/terminality/
related-aggregate/schema corrections.

Verification: 254 design tests, 53 browser journeys, 220 business routes/1,320 checks, 102 portal
routes, check/plan/capability pass, six print renderings.

Next exact actions, in order:
1. Move the legacy print-template designer/register onto `print-engine.js` format versions; add a
   contextual print action and renderer for every document type in the addendum; generate real PDF
   artefacts where a print-to-PDF runtime exists and verify thermal output.
2. Add resource-scope (warehouse/item/customer/employee/cash/POS profile) filters to every
   dashboard aggregate and table; complete the searchable declarative dashboard designer; add
   component-level export/drill authorization tests.
3. Extend the canonical command/read/event catalogue to posting/fulfilment/POS/payroll lifecycle/
   commissions/settings/import/access/statutory; add the six representative consumer proofs.
4. Complete the versioned PostgreSQL backend handover for the new authorization, command, print
   and read contracts. Production enforcement and migration remain separately authorized.
5. Run three fresh cycles after the next correction and submit the exact commit for independent
   supervisor review. Do not claim owner acceptance, production persistence or provider activation.

## 5 December 2026 — Core completion and document/printing consolidation

Governing records: `docs/design/MANDATE-2026-12-05.md`,
`docs/design/CORE-COMPLETION-REGISTER-2026-12-05.md`,
`docs/design/CORE-COMPLETION-EVIDENCE-2026-12-05.md`,
`docs/design/BACKEND-HANDOVER-2026-12-05.md`.

Implemented: journal print icon now prints a governed journal voucher; journal/advance/payment/
ledger/ageing/trial/order/stock/asset/tax/payroll/POS print actions use the shared engine; invoice
discounts and discounts' tax are correct; legacy designer saves synchronise engine formats; direct
service-level authorization for journal, invoice, payment, payroll/commission/leave and import;
document actions browser-tested.

Next exact actions, in order:
1. Wire all remaining document types to the engine and replace the legacy designer screen with a
   format-first editor; generate PDF/thermal evidence where a print runtime exists.
2. Complete the command/read/event catalogue and generated conformance tests.
3. Add dated allocation/credit events and historical AR/AP reconciliation.
4. Extend service-level authorization to every exported mutation, read, export and print path.
5. Complete the Rust/PostgreSQL handover implementation once separately authorized; then run three
   new cycles and submit the exact commit for independent review.

## 5 December 2026 — settlement event ledger and print authorization

Added the shared dated `settlement-events.js` ledger, cross-ledger `settlementReconciliation()`,
shared `invoice-math.js`, exact print authorization, and the versioned `business-events.js` outbox.
Payment deletion, cancellation and advance release preserve earlier as-at positions. Verification:
263 design tests, 54 browser journeys, 220 business routes/1,320 checks, 102 portal routes, 10 print
renderings.

Next: explicit unallocation/write-off events, complete command/read catalogue, remaining document
print actions and the format-first designer screen, then the Rust/PostgreSQL implementation under
separate authorization and three fresh audit cycles.

## 6 December 2026 — final Core closure correction state

Baseline reviewed: branch `opencode/design-theme-v1`, head `319d1da` (implementation `89223e2`,
checkpoint `7286fe7`). All new findings were reproduced or inspected and corrected in the working
tree; retain the resulting source, tests and evidence before any context reset.

### Corrected findings and mechanisms

- **DEP-01:** cross-stream cost links now resolve the linked movement's current value; transfer
  outbound/inbound pairs propagate and destination issues revalue (out 100, in 100, issue 40).
- **DEP-02:** `wip-cost-issue` is valued normally; WIP cost records, control postings and full
  releases follow a corrected issue. Release corrections isolate input WIP costs to prevent feedback.
- **SET-01..04:** credit entitlement is independently derived from funding; applications carry dated
  release history and are partially released newest-first when the source funding changes. Source
  and target capacity are checked across later application/receipt/return/cancellation boundaries.
  Payment reversal releases unsupported applications instead of inventing a receivable.
- **INV-01..04:** cancelled movements retain as-at snapshots; revaluation refuses empty/negative
  streams; zero-value quantity events have no fabricated journal; required-batch expiry applies to
  every ordinary source with evidenced inherited exceptions.
- **IMP-01:** ordinary document imports use the open-period policy; opening/migration remains a
  separate classification.
- **JRN-01:** reversal needs a posted source and one active reversal; draft updates cannot post;
  posted journals must be cancelled before logical deletion.
- **CFG-01:** configured receivable/payable controls are captured at posting and used by settlement,
  returns, advances, imports, refunds and reconciliation; synthetic 102099 oracle passes.
- **COM-01:** recipient payment is chronological and replay is checked before remaining balance.
- **PRT-01/02:** withholding uses actual records, POS/invoice subtotal includes discount, payable
  balance uses net due/paid/returned, issued identity/bank are frozen with an explicit labelled
  current-identity reissue.

### Architecture and contracts

- `screens.js` read projections no longer freeze invoice posting data.
- `previewTransaction` always owns a snapshot, including nested previews.
- Core command preview/execution runs under the envelope identity.
- WIP stores moved to `wip-store.js`; `recalc-engine.js` updates WIP costs and full releases.
- Command catalogue: 48 definitions (46 commands, 2 reads), including journal lifecycle, POS,
  document submit/delete, order conversion, print-template save, import commit, typed settings and
  access role/user/delegation commands. Contracts v9/39.
- Operation matrix: `docs/design/operations/core-operation-matrix.json` (generated by
  `npm run operation:matrix`); 20 direct UI operations and 232 pages (173 built). Zero unmapped
  direct operations.

### Verification at this checkpoint

- `npm run design:test`: **350/350**.
- `npm run native:test`: **71/71**.
- `npm run check`: PASS (212 JS files); plan validation PASS (269 requirements).
- `npm run design:browser`: **54/54**.
- `npm run design:audit`: 220 business routes/1,320 checks + 102 portal routes, 0 failures.
- `npm run design:discovery`: 173 routes, 0 failures.
- Print/statutory evidence captured; 10 standalone print outputs generated.

### Checkpoint commits

- Implementation: `7eb711761df0efdcc5900b8d9908ed880cd2763f` (code, tests, contracts, operation-matrix tool).
- Documentation/evidence commit follows; no production deployment or acceptance is implied.

### Exact next actions

1. Run three genuinely distinct review cycles on the final source, then all gates again.
2. Commit the implementation and documentation, push the authorized branch, and report the exact
   pushed SHA. Do not merge `main`, deploy, or claim independent acceptance.
3. External gates remain: physical printer/thermal output, production PDF provider, live FBR/PRA
   connectivity, Rust/PostgreSQL enforcement/RLS/outbox/migration/restore/load and production
   deployment.


### Mandate re-read correction — 6 December 2026

The preceding “final” entry was an overstatement. The complete mandate was re-read against the
actual source; the functional corrections and automated gates are valid, but final independent
acceptance is not yet justified because these architecture obligations remain:

1. **UI/business separation:** `screens.js` is still 9,555 lines of mixed render, read and mutation
   logic. Extract the remaining canonical commands, reads and projections into domain services. Do
   not rewrite the theme or validated calculations.
2. **One journal-effect owner:** `SESSION_JOURNALS` and derived `sessionDocs` still coexist. Move
   posted invoice/payment/stock/return/advance effects into the retained journal/effect store at
   posting time, make reads project committed effects only, and retain one immutable effect set per
   posted operation. Preserve existing visible behavior and historical fixtures.
3. **One UI command entry:** approvals, POS completion, document submit/delete, some settings/access
   paths and remaining direct handlers must invoke the command service envelope, not only the same
   domain function. Keep direct domain functions as the service adapters, not alternate UI authority.
4. **Production evidence:** Rust/PostgreSQL enforcement, RLS, durable outbox, migrations/cutover,
   restore rehearsal and the §15 benchmark measurements remain downstream and unauthorized here.

Corrected in this pass: bounded command transaction/idempotency/audit rollback; envelope-principal
limits; standalone print routes and frozen reissue identity; item-name print descriptions; stricter
batch evidence; posting-time reversal capacity; enriched operation matrix with page-read surfaces;
measurable backend benchmark plan.

Current verification: **350/350 design tests**, 71/71 native, 54/54 browser journeys, route audit
220 business/1,320 checks + 102 portal routes, discovery 173 routes, print/statutory evidence. The
operation matrix reports 48 definitions / 46 commands / 2 reads / 20 direct operations / 232 pages
/ 173 built / 173 page-read surfaces / 0 unmapped direct operations. These counts are inventory and
test evidence, not independent acceptance.

## 6 December 2026 — transition to Rust/PostgreSQL and Herder coordination

**Strategy superseded.** The frontend transition mandate changes execution: Rust + PostgreSQL are
authoritative; finish and correct financial logic in the real product rather than reconstructing a
temporary JavaScript engine. The existing fixture and tests are retained as reference/acceptance
oracles only. Do not start a second frontend project or worktree.

### Current state

- Branch: `opencode/design-theme-v1`
- Reference snapshot (before this handoff commit):
  `c1ec848c62bc0447e0ee34fb5ff9334c522243da`
- Implementation SHA: `7eb711761df0efdcc5900b8d9908ed880cd2763f`
- Reference tag: `reference/core-engine-2026-12-06-c1ec848`
- Worktree at handoff creation: clean
- Herder dispatcher: `herdr status` reported server not running; no dispatcher pane/session was
  available. Durable handoff is `docs/design/HERDER-FRONTEND-HANDOFF-2026-12-06.md`. Do not create a
  competing frontend session; dispatcher must adopt/transfer this one.

### Integration readiness

- Inventory: `docs/design/integration/frontend-interface-inventory.json` / `.md`
- **0 connected pages of 232**; 173 built labels are reference surfaces, not connected features.
- 16 candidate REST endpoints mapped from the native interim service; not Rust/PostgreSQL proof.
- First slice: login/business selection → COA → journal prepare/post/approve → ledger/trial.
- Typed client ready but unwired: `docs/design/save/ui/api-client.js` provides authenticated business context, cookie/CSRF, exact decimal strings, idempotency key, revision/stale preview, typed errors and no silent fixture fallback. Tests: `tests/design-api-client.test.mjs`.
- Contract gaps: account update/archive/history; login/business-selection UI; backend-owned journal
  register; typed client; Rust endpoints and decimal/error envelopes.

### Mandatory production regressions

`docs/design/integration/production-engine-regressions-2026-12-06.json` contains eight findings:
POS stock/COGS + period lock, settlement capacity, control-account history, transfer cancellation,
WIP propagation, nested rollback, partial journal update and POS settlement linkage. POS and transfer
cancellation are reproduced in the fixture; the other six retain expected invariants and required
tests, with exact reproducers to be attached by the auditor.

### Do not

- Do not continue standalone engine reconstruction or wholesale `screens.js` extraction.
- Do not add browser financial calculations or fixture fallbacks to integrated mode.
- Do not claim a page label, fixture test count or native Node/SQLite endpoint as production
  connection.
- Do not alter live domains/DNS/TLS/tunnels/credentials/databases or make statutory submissions.

### Exact next actions

1. Dispatcher adopts/transfers the session and assigns the frontend vertical slice.
2. Engineer agrees Rust REST contracts for auth/session, COA, journal and ledger/trial.
3. Add typed API client and login/business-selection UI; no fixture fallback.
4. Connect COA read/create, then journal draft/post/approve, then ledger/trial.
5. Record production regression tests for all eight findings; never mark a fixture probe as
   production closure.
