# Owner implementation mandate — decision register

**Date:** 1 December 2026
**Status:** governing owner direction for the frontend/functionality design assignment.
**Branch:** `opencode/design-theme-v1`. Starting checkpoint: `7a5fb91`.
**Authority:** owner mandate received 1 December 2026. This register records how that
mandate is reconciled with earlier decisions. It does not assert deployment, production
authorization, independent acceptance or completion of the whole assignment.

## 1. Scope and supersession

The 1 December mandate supersedes earlier scope/UX decisions only where they conflict. All
other prior decisions, accounting controls, source records and retained requirements remain
in force.

| Earlier direction | Current treatment |
|---|---|
| Accounting-first operational release with broad module breadth | Retained. Launch scope is narrowed to the accounting foundation, connected operations, and differentiating infrastructure in mandate §2. |
| Full HR/payroll, CRM, specialized manufacturing, advanced project management and Finance/BI in the launch surface | Retained as subsequent-release scope. Code, data and specifications are preserved; these destinations are hidden by default and must not be presented as launch capabilities. |
| UI-only sequencing or route-count progress | Superseded. Work is organised around capabilities, business jobs, actual interactions and verified outcomes. |
| Permanent statutory buttons/panels on ordinary invoice and POS surfaces | Superseded. FBR/PRA and other extension actions belong in the contextual overflow after posting, with truthful status and per-authority reconciliation. |
| Generic module pages and four-column forms | Superseded where they conflict with the mandate's job-based shell, register primitives, dedicated editors and settings reconstruction. Approved visual identity remains. |
| Feature toggles that merely hide pages | Superseded. Activation is a versioned capability transition with dependency, impact, effective-date and historical-preservation rules. |
| Earlier claims of module completion based on pages or passing route audits | Not acceptance evidence. Each capability needs the acceptance matrix in mandate §14. |

## 2. Non-negotiable product outcome

SAVEN is one accounting and finance core with simple connected operations and first-class
integration. It must serve Pakistan-first SMEs, ERP-light larger businesses and businesses
that keep specialist software elsewhere. It must not claim enterprise, IFRS, statutory or
assurance completeness beyond its evidence.

Launch scope:

- **Accounting and finance:** ledger, reports, party/account subledgers, cash/bank,
  payments/advances, bank reconciliation, periods/opening, tax, evidence, audit.
- **Connected operations:** selling, buying, items/inventory, fixed assets, optional POS,
  simple production with optional BOM/BOQ and project WIP/cost accumulation, basic project
  accounting.
- **Infrastructure:** onboarding, Import, Integrations, focused AI workflows, Company Drive,
  Settings, access/approvals, documents/print, communication, essential commerce/operator/
  licence/backup/recovery design, and a bounded Studio design contract.

Subsequent-release scope retained but not launch gates: full HR/payroll, CRM, specialized
manufacturing/production planning, advanced project management, Finance/BI expansion.

## 3. Four configuration layers

These layers are independent and must not be collapsed:

1. **Commercial entitlement** — base first user, extra seats, general integration upgrade,
   named AI seats, statutory connector allocation. Owner-illustrative ratios (100/25/150/25)
   are not prices.
2. **Business capability activation** — which capabilities this business uses, with
   dependencies, defaults, effective dates, impact preview and retained history.
3. **User permissions** — roles, pages, actions, record/resource scope, limits, field
   restrictions, approval authority and assignments.
4. **Personal view preferences** — saved views, columns, density, favourites, recents and
   local display choices. Preferences never grant authority.

Rules:

- Roles never grant a disabled paid capability or protected owner authority.
- AI budget/limits are separate from named AI seats.
- First-party statutory connector fee/entitlement allocation remains an owner commercial
  decision; the design must support inclusion as a value-add.
- Capability changes record actor, time, preceding state, reason, policy version and
  effective date.
- Disabling a capability preserves historical fields, IDs, links, dimensions, evidence and
  related records. Read/historical access remains permission-filtered where required.
- An incompatible open-work state requires authorized resolution/close or a future effective
  date; a switch never erases balances, reclassifies history retroactively or strands work.
- Re-enabling returns eligible defaults and an explicit review; it does not replay or
  duplicate prior effects.

## 4. Capability catalogue and transitions

The catalogue is a contract (`contracts/capability-catalog-v1.json`) with stable IDs,
dependencies, launch/subsequent status, applicable pages/actions/fields, default state and
transition class.

Transition classes:

- **visibility-only** — changes what is shown; no posting or control effect.
- **behavior** — changes workflow/defaults; requires preview and retained history.
- **accounting-sensitive** — changes postings, valuation, tax, control accounts or
  obligations; requires impact preview, open-work resolution, effective date and
  reconciliation.
- **entitlement** — commercial layer; not self-serviceable from business settings.

Presets: services, trading, retail, production, projects. Presets are combinations of the
same capabilities, not separate engines. A business may customise individual capabilities.

## 5. Accounting and information authority

- One authoritative posted GL dataset, with source-line IDs, financial dates, posting
  snapshots, immutable posting identity, exact decimal arithmetic, atomic boundaries and
  linked corrections/reversals.
- Drafts and pending approvals never affect posted balances.
- Historical as-at reporting uses the actual date of every movement, settlement, return,
  allocation and correction.
- Source document, economic event, posting, operational event and settlement remain
  distinct. Invoice, delivery/ownership/recognition and payment dates may differ.
- No accounting decision from a reference-number prefix. Imports, APIs, AI and UI use the
  same canonical commands and validations.
- Related effects reconcile to source and preserve project, location, cost centre, party,
  item and evidence dimensions.
- Seeded businesses must reconcile GL, AR/AP, cash, advances, inventory/value, assets, WIP,
  taxes and reports from source records. A balanced trial balance alone is not sufficient.

## 6. UI and interaction direction

- Organise navigation around enabled tasks and business jobs, not data tables.
- One appropriate primary action per page; no duplicate page/panel actions.
- Consistent registers: compact toolbar, useful default columns, search/date/filter/sort,
  saved views, column chooser, sticky identity columns, aligned amounts, totals, export,
  print and source drill-through. Wide registers scroll internally, never the page.
- Dedicated record editors, not generic forms appended under registers. Clear document
  number/state, main details, relevant line table, financial summary, optional detail,
  evidence/history and state-specific actions.
- Single save/submit primary action; saved record stays open; errors preserve input;
  unsaved changes warn; no duplicate entry.
- Settings categories: Business setup; Features/workflows; Accounting; Sales/Purchases;
  Items/Production; Assets; POS; Tax; People/Access; Documents/Print; Integrations;
  Administration. Common settings first, advanced folded, typed controls, search/deep links.
- Every setting must change its intended simulated workflow and be versioned where
  financial.

## 7. Operational simplifications

- **Items/stock:** primary navigation is Items, Stock, Stock entries, Stock ledger and
  Batches when enabled. One shared stock-entry form exposes only fields relevant to receipt,
  issue, transfer, count, adjustment or authorized valuation. Defaults derive accounts and
  dimensions; advanced fields stay available to authorized users.
- **Tracking:** service, untracked commercial goods, quantity-tracked, batch-tracked and
  serial-tracked items. Tracking-policy changes must handle opening stock, obligations,
  valuation and reconciliation.
- **Assets:** basic register with groups, life/method/rate, acquisition, additions,
  accumulated depreciation, transfer, disposal and opening import. Advanced revaluation,
  impairment, components and borrowing costs are optional. Basic and comprehensive views
  use the same movements and ledger.
- **Production:** simple Production Entry is primary: inputs, actual quantities, warehouse,
  eligible new/recorded/WIP costs with source links, finished output, batch by default,
  allocation and rollback. Optional saved BOM/recipe, planned requirements, partial outputs
  and scrap. Advanced routings/work centres/scheduling remain later scope.
- **Projects:** basic BOQ/project cost accumulation with budget vs actual, purchased
  services/labour/material issues, actual capitalizable WIP and controlled recognition.
  No fictitious inventory output for real estate/projects and no automatic capitalization
  of all spending.
- **Selling/buying/POS:** configuration enables direct invoice/bill, immediate pay/receive,
  combined permitted stock action, structured quote/RFQ-order-receipt/delivery-invoice-
  payment, mixed timing and partial quantities. Quick flows use the same domain commands.
  POS is optional, visual and compact; profiles define users, location/warehouse, methods,
  item access, limits, discount/return authority, receipt defaults and optional sessions.
- **Tax:** basic defaults and authorized per-line overrides; advanced withholding/advance
  tax, authorities, schedules, reconciliation and closing when enabled. Statutory
  connectors are contextual overflow actions after posting, not permanent primary buttons.
  No fake official references/QR.

## 8. Documents, communication, integrations and AI

- Real template register and dedicated print designer: name/type/audience/version/default,
  create/edit/duplicate/archive, field insertion, A4/receipt dimensions, identity/letterhead/
  logo, margins, header/footer, tables, totals, page numbering, conditional fields, preview,
  print/export and document-type defaults. Histories pin template versions.
- Email configuration and send/preview state; WhatsApp/external provider as an authorized
  connector with consent, opt-out, delivery/error/audit state. No real external send in the
  fixture.
- Integration-centred UX: catalog, entities/direction/source authority, schema mapping,
  defaults, validation preview, enable, execution log, exception queue, source data and
  reconciliation. Dedup by stable external event ID, versioned schemas, revalidation,
  correction and loop prevention. Core data changes only through canonical commands.
- Studio is a separate future portal with a bounded design contract: identity/membership
  handoff, namespaced data, declared core references/commands, preview, role scope,
  publish/version, enable/disable and retained history. No full extensibility platform
  claim and no bypass of the finance engine.
- AI is contextual daily assistance: setup/migration mapping, COA/defaults, import errors,
  reconciliation proposals, draft/bulk preparation, bank matching, approval summaries,
  anomaly highlights, accounting explanations and close/correction proposals. It produces
  typed proposals through scoped retrieval, validated preview and authorized confirmation;
  never invents financial data, grants privileges or bypasses controls. AI-off users can
  operate fully manually. Fixture interactions are simulated and labelled.

## 9. Onboarding, import and people/access

- Guided start fresh, opening/cutoff, historical migration and assisted implementation.
  Simple activity questions propose chart, defaults, workflows, capabilities, roles, units,
  locations, tax settings and connectors. User previews/approves; advanced setup is
  progressive; no forced tutorial.
- Import is a core capability. Every format/sample is generated from the same canonical
  field schema and validator as real forms. Field dictionary, CSV/XLSX templates, opening
  and transactional imports, source mapping, defaults, per-row errors, exact preview,
  authorized atomic commit, history, cutoff, imported IDs, reconciliation, duplicate
  prevention and retry. Built-in samples must round-trip through the same importer.
- Default role templates: admin (bounded), accountant, auditor read-only, salesperson,
  purchaser, cashier, store, production, assets, external accountant, project accountant.
  Role builder covers pages/actions, records/fields/resources, companies/branches/projects/
  accounts/parties/items/warehouses/employees/POS/Drive, limits, draft/post/approve,
  authorities, fixed/default fields and time-limited access. Effective access, history and
  denial reasons are visible and enforced consistently across records, totals, search,
  export/print, evidence, AI and integrations.
- Protected owner rules and independent review policies remain. Approval queue uses
  configured actors, revisions, remarks, return/reject/review and authorized resubmit, with
  final revalidation. Saving a draft is not pending approval.

## 10. Execution order

1. Reconcile scope/current state/accounting fixes; establish capability catalogue, UI model,
   configuration/dependency and domain contracts.
2. Shared shell, register/forms primitives, Settings, feature transitions and permission
   model.
3. Accounting and core operations: Items, Selling/Buying/Payments/Tax, Assets, simple
   production/BOQ and POS.
4. Reports/reconciliation, print/communication/Drive.
5. Onboarding, Import, Integrations and AI journeys; essential commercial/operator UX and
   service boundaries.
6. Entire-system interaction, visual, financial and handover audit.

Work in small coherent commits. Do not delay core work for optional specialist expansions.

## 11. Acceptance and independent verification

Per capability: requirement/decision, applicable mode, fields/defaults, permissions,
workflow, posting/operational effects, exact expected outcomes, UI screenshot, retained
tests and backend contract. Perform tasks in the browser preview on applicable routes,
editors and representative data — not route crawls alone. Cover desktop/tablet/phone, both
themes, keyboard/touch, long records and print. Validate new-user tasks with minimal steps
and no tutorial; record duration/clicks/errors and simplification opportunities.

Three distinct self-audit cycles: discovery/correction; alternative data/business challenge;
acceptance regression across approved scope. Gates remain separate: Accounting,
Engineering, Functional, Visual, Usability, Integration. No claim of SOC 2, ISO or
professional-body endorsement. Owner and independent supervisor alone accept.

## 12. Open owner/commercial decisions

- Actual prices and commercial packaging for base user, extra seats, integration upgrade,
  AI seats and statutory connectors.
- Whether first-party FBR/PRA connectors are included in a plan or sold as a value-add.
- AI provider/model selection, budget policy and data-processing terms for any future live
  use.
- Timing and scope of subsequent-release HR/payroll, CRM, advanced manufacturing/projects
  and Finance/BI.
- Any jurisdiction-specific statutory/legal scope beyond the approved Pakistan-first
  design contracts.

These are recorded as open. They do not block the frontend/domain work unless a workflow
would require inventing commercial or legal policy.

## 13. Current reconciliation status

The prior accounting-integrity corrections at `69765da` remain in force and are not rolled
back: historical ageing, event-date inventory/COGS, asset-to-ledger reconciliation,
`docType` relationships, line-level dimensions and independent FBR/PRA reconciliation.
Checkpoint `7a5fb91` records that increment.

The capability catalogue and gap matrix for this mandate are in
`contracts/capability-catalog-v1.json` and
`docs/design/MANDATE-RECONCILIATION-2026-12-01.md`. Implemented in the first increment:
the runtime capability store, Settings → Features/workflows, capability-plus-permission
navigation/page gating, retained transition history, and linked tax corrections. The next
implementation increment is the shell/register/forms and twelve-category Settings
reconstruction, followed by the Items/Stock IA and remaining launch capabilities.

## 14. Final binding amendment — 1 December 2026

The final binding owner amendment supplements this mandate and supersedes conflicting
earlier decisions:

- **Payroll is launch scope.** Basic but comprehensive financial payroll is part of the
  accounting-first product: employees and agreements, salaries/wages and revisions,
  allowances, advances, deductions, withholding, employer contributions, attendance/leave
  inputs, commissions and variable compensation, calculation, registers, payslips,
  approvals, payments, payroll accounting, liabilities, remittances, reconciliation and
  external HR/payroll integrations. Specialist HRM is deferred and separated in the
  capability catalogue, navigation, settings, permissions and commercial model.
- **Commercial structure** is indicative: business subscription including one user
  PKR 5,000–8,000; additional named user PKR 2,000–4,000; General Integrations PKR 6,000+
  per business; AI PKR 3,000–4,000 per enabled named seat. Prices and entitlements remain
  configurable, independent layers; no hardcoding in ordinary business functionality.
- **PostgreSQL is authoritative.** Any earlier statement that SQLite is SAVEN's authoritative
  database architecture is superseded where it conflicts. Existing SQLite fixtures,
  historical data, offline-companion work and tests are retained, not destructively removed.
  No production migration/cutover is authorized by the frontend assignment. See ADR 02.
- **AI** uses bounded typed tool calls through canonical SAVEN functions, within the
  requesting user's effective authority. Test actual Cloudflare Workers AI where authorized
  credentials/resources exist; otherwise use deterministic adapters and record the blocker.
  Providers/models remain replaceable; no paid fallback or unapproved consumption.
- **R2 object storage** is exercised through a provider abstraction where authorized free-tier
  resources exist, with local/deterministic adapters so unrelated work continues. Never
  present simulated storage as verified external integration.
- **Completion discipline:** continue through the remaining authorized requirements, run
  three distinct self-audit cycles, reconcile the requirement register and do not stop at an
  increment or passing suite. Self-verification is not independent or owner acceptance.
