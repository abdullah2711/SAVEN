# SAVEN repository instructions

## Branches

- Work on `testing-1` first. Do not push changes directly to `main`.
- Promotion to `main` follows testing, review, and the owner's release decision.
- Do not force push or discard unrelated work.

## Governing owner mandate v2.3

- Read docs/sources/SAVEN-mandate-v2.3.md and docs/sources/SAVEN-agent-handoff-v2.3.md completely, plus the full v2 baseline for nonconflicting scope. Newest explicit owner feedback governs.
- PostgreSQL is the adopted authoritative database architecture under the owner amendment of 1 December 2026. This supersedes the earlier "SQLite is the sole selected engine" clause where it conflicts. Existing SQLite development fixtures, historical data, offline-companion work and tests are retained; they are not to be destructively removed merely because the authoritative direction changed. No production database migration, cutover or backend reconstruction is authorized by the frontend assignment alone. See docs/pivot-notes/01-adr-postgresql-pivot.md and docs/pivot-notes/02-adr-postgresql-authoritative-2026-12-01.md.
- Exactly Cloud and Fully Private; Offline is a companion. No SaaS customer-node attachment or reseller hosting. Private excludes vendor issuer/billing/global customer/operator components and uses monthly signed public-key-verified entitlements.
- One immutable ultimate-owner role definition and exactly one active principal per subscribed business. Custom role names grant no protected authority. Pending, approval, posted and outbox states are distinct durable contracts.
- Preserve existing PostgreSQL code/data/services/tests and retain SQLite historical/offline components. Any production migration, cutover or decommissioning requires independent parity, restore/reconciliation and explicit owner authorization; the frontend assignment does not authorize destructive deletion, unverified client onboarding or an irreversible reference-data cutover.
- Latest owner revision: complete frontend/UI/UX module by module before further backend feature work. Use visible SA7EN brand; keep protocol/repository IDs stable. The root testing frontend replaces the old public interface; retained reference code/data are preserved. Read docs/39-ui-first-brand-and-origin-revision.md and docs/40-frontend-module-completion-plan.md. Customer app and operator administration use separate origins; the operator origin hosts both commercial and infrastructure sections. Offline implementation follows main infrastructure while sync-compatible contracts remain mandatory. Keep synthetic design separate from working commands. Apps APP-001 through APP-010 remain mandatory.
- After each increment run relevant tests, both generators and plan validation, then persist source/test/deployment limits and next actions in BUILD_STATE.
- Latest priority supersedes the UI-only order: operational Accounting and Inventory plus critical identity, settings, printing, commerce, operator, storage and bounded AI. Rename Books & money to Accounting. Use docs/42-first-operational-release.md. A deadline is not release evidence; preserve the entire existing scope and identify unsupported workflows explicitly.



## Expanded platform mandate — Core, Studio, Publisher, AI and Ops — 3 December 2026

The newest owner decision supersedes the earlier "frontend only / Studio deferred" framing where
it conflicts. Read `docs/design/EXPANDED-PLATFORM-2026-12-03.md`, the platform contracts under
`contracts/` and the completion register before changing portal, application, AI or entitlement
behaviour.

- SAVEN is one shared platform with independently entitled Core, Studio, Publisher, AI and
  Integrations capabilities. Studio and AI are part of the MVP.
- Three product portals share identity, memberships, entitlements and audit:
  `/` for Core, `/studio/` for Studio and Publisher, `/operator/` for platform operations.
  `/subscriptions/` is a legacy alias to Ops commercial records.
- A business may hold Core only, Studio only, both, named AI seats, Integrations and application
  entitlements independently. A Studio-only business requires no Core subscription, chart of
  accounts or accounting configuration.
- AI is native to Core and Studio, is not exposed in Ops, and does not depend on the general
  Integrations add-on. Named seats, consent, permissions, budget and provider configuration remain
  separate.
- Studio applications use versioned inspectable definitions. Definitions, published releases,
  business installations, customer configuration and records are distinct. Sharing distributes
  definitions and supported components only; never customer records, credentials or private
  configuration.
- Studio must not contain a second accounting engine. Authorized Studio-to-Core actions use
  canonical business commands and receive the same validation, approval, period, valuation,
  settlement, correction and reconciliation treatment as native Core forms.
- Platform operations administer both products but contain no AI assistant and no duplicated
  application builder. Application design and Publisher remain in Studio.
- Preserve every existing Core accounting, lifecycle, WIP, commission, costing, inventory, payroll,
  asset, approval and reconciliation improvement. Complete the Core form-definition/customisation
  architecture before treating the expanded assignment as complete.
- Do not claim production persistence, live provider connectivity, authoritative PostgreSQL
  enforcement, commercial activation or independent acceptance from the simulated frontend.

## Current project stage

- The 3 December 2026 binding domain clarification supersedes the 14 November target decision. The approved target architecture is `https://app.saven.economicsystems.cc` for Core, `https://studio.saven.economicsystems.cc` for Studio and Publisher, and `https://ops.saven.economicsystems.cc` for platform operations. See `docs/design/DOMAIN-ARCHITECTURE-2026-12-03.md` and `contracts/origins-v1.json`.
- Current deployed endpoints `https://app.economicsystems.cc` and `https://ops.economicsystems.cc` remain operational and must not be changed until a separately authorized migration and cutover. The frontend assignment does not authorize production DNS, TLS, tunnel, session or service changes. Do not describe the target domains as deployed.
- Preserve independent portal authentication contexts, host-only sessions, exact origin/CSRF/CORS checks and shared business identity without a shared cross-subdomain cookie. Core and Studio share identity but use separate sessions on their own origins; Ops uses the operator realm.
- The subsequent owner direction requires all active SAVEN runtime layers on the owner's server. Cloudflare supplies DNS/TLS and the tunnel only; Workers, D1, R2, Durable Objects, VPC bindings and hosted model inference must not be required by the active profile. GitHub remains source/CI, never an online transaction dependency. See docs/44-server-hosted-runtime.md and contracts/runtime-hosting-v1.json. Retain historical adapters/reference data without routing active .cc application or testing traffic through them.

- The owner authorized construction on 11 November 2026. Read docs/BUILD_STATE.md, docs/11-additional-input.md and docs/12-foundation.md before continuing implementation.
- Requirements in this baseline are specified, not implemented. Do not describe prototype behaviour or planning checks as production functionality.
- Foundation code now exists. Catalog items marked in progress remain partial until all supported-scope and release evidence passes. Keep build checkpoints current after interruptions and handoffs.
- Preserve the requested commercial breadth. Propose scope changes explicitly and update traceability rather than silently postponing features.

## Financial and security boundaries

- Forms, APIs, integrations and AI must share business validation, permission, approval and posting controls.
- Use decimal financial arithmetic, atomic balanced effects, idempotency, company boundaries and traceable corrections.
- Never commit credentials, customer records, payroll, payment evidence or database dumps.
- AI models are untrusted proposal generators. Do not promise zero hallucinations, universal model equivalence, unlimited scale or breach-proof operation.

## Documentation

- Run `python3 tools/validate_plan.py` after changing the planning package.
- Keep the catalog JSON, feature library and explicit generator records consistent.
- Record unresolved decisions, unsupported depth and required evidence honestly.


## Owner continuation and interface correction - 14 November 2026

The owner authorized synchronizing main with the reviewed deployed version while unfinished work continues on testing-1. The synthetic saventesting frontend is now frozen under archive/saventesting-20261114; preserve its existing deployed container/DNS/tunnel route, but do not regenerate its catalog or build it in active CI. Maintain the operational frontend in public/live using the approved reference visual language, real API data, focused registers/editors and accessible light/dark layouts. Keep all requirements active in docs/contracts. Current source on main must correspond to reviewed deployed behavior, not unverified ongoing features.

## Latest owner revision ? Accounting first, 14 November 2026

Read docs/CURRENT_HANDOFF.md, docs/48-accounting-first-owner-revision.md, docs/49-compatible-tenant-upgrades.md and contracts/delivery-checklist.json before continuing. Implement Accounting, then Settings, then Selling/Buying/Payments/Parties/Taxes/CashBank/Inventory/Assets/POS, then broader ops and the remaining market MVP. Use expandable module subpages, real server drafts, immutable numbered submissions, retained review/corrections and linked subledgers. Direct posting is default when authorized unless explicitly configured for review. Preserve full old scope. Update the small-action checklist with evidence using tools/checklist.py after each increment. Bill-and-hold uses separate owned valuation and physical customer custody. Linked withholding adjustment journals must reconcile tax schedules. Never promise fleet scale or an availability SLA without measurements.


## Latest continuation - 15 November 2026

Read docs50, docs51 and docs52 (full filenames in CURRENT_HANDOFF). Accounting now lands on a dashboard; Journal entries is a mixed-state register and New journal opens its editor. Approvals is standalone. Remove decorative subpage lines, support collapsed rail/mobile drawer, and expose planned MVP1 pages honestly. MVP1 managed-client readiness precedes broader market MVP2 without removing old scope. Follow the precise WIP defect/release queue in CURRENT_HANDOFF before deploying. The owner requested a complete GitHub/CLI checkpoint first. Project-local skills live under .agents/skills, provenance in .agents/skill-sources.json; read relevant guides before use and do not assume account-wide installation or a new UI framework. The owner selected optional OpenRouter inference; server-side secrets only, no credentials or complete private database in prompts/logs. Core storage and controls remain on the owner server. Practical cross-account engineering/release process is documented in docs51; keep it current with actual evidence.

## Permanent engineering standards — all future increments

These standards apply to every agent, session, model and assigned responsibility. They do
not override the owner's newest explicit direction, established financial controls or the
retained requirement catalogue; they govern how work is understood, implemented, verified
and handed over. Read `docs/ENGINEERING-STANDARDS.md` for the detailed rules.

### Unified business logic and authoritative information

- Treat SA7EN as one interconnected business information system. A business operation must
  distinguish the user-facing document, the underlying economic event, accounting effects,
  operational effects and retained history.
- Every balance, quantity, status and financial figure must originate from an authoritative
  record. Interfaces must derive the same value consistently rather than maintain duplicate
  balances.
- Related effects must succeed together or fail safely together. The frontend must
  demonstrate this; the backend contract must define the durable transaction boundary.
- Preserve traceability between documents, lines, journals, settlements, stock movements,
  approvals, evidence and corrections.
- Preserve historical information and source relationships. Posted financial information is
  immutable; corrections are linked cancellations, returns, reversals or replacement
  documents.
- Share business validation, permissions, approvals and posting rules across forms, APIs,
  imports, exports and AI. Hiding a control is never authorization.
- Accommodate legitimate business variation through configuration without compromising
  accounting accuracy, essential controls or information integrity.
- Do not force users to perform internal transaction processing. A normal action should
  produce its coherent consequences without unnecessary vouchers or duplicate entry.
- Keep frontend simulation, functional rules, backend authority and database responsibility
  explicitly separated.

### Mandatory self-audit before review

- Do not treat previous completion claims, passing tests, page counts, parsed files or audit
  reports as conclusive proof.
- Before presenting work, conduct at least three fresh, independent self-audit cycles across
  the whole affected system, not only the latest change. Use different scenarios, data,
  roles, failure paths and viewport/theme conditions.
- Examine accounting accuracy, financial integrity, auditability, workflow and inter-module
  consistency, operational flexibility, information completeness, historical preservation,
  permissions, validations, configuration, internal controls, UI quality, usability and
  backend/database readiness.
- When a defect is found, correct it, examine its wider consequences and repeat the affected
  verification. Three cycles are a minimum, not an automatic stopping condition.
- Do not use the owner or independent reviewer as the primary defect-discovery mechanism.
  Present work only after reasonably available means of finding deficiencies have been used
  and the completion claim is supported by reproducible evidence.
- Convert critical interaction journeys and every corrected defect into retained, repeatable
  regression tests in the repository. Test expected financial/operational outcomes and
  failure rollback, not merely successful page execution. Temporary scripts and narrative
  reports are supplementary, never the primary evidence.

### Documentation, handover and continuity

- Documentation is part of implementation. Record what was implemented, why it was chosen,
  what was superseded, what remains authorized and what evidence verifies it.
- Maintain the decision history without erasing prior decisions. Distinguish historical
  decisions, superseded requirements, current authoritative specifications, proposed changes
  and verified implementation.
- Maintain continuously updated handover for frontend, backend, database, integration and
  maintenance agents. A receiving agent must understand requirements, behaviour,
  dependencies, prior decisions and current status without the original conversation.
- Keep a designated current handover/checkpoint with the original assignment, scope,
  governing documents, branch/commit/working state, completed work and evidence, outstanding
  work in order, unresolved dependencies and the exact next action.
- After compaction, interruption or reassignment, reread governing instructions, the current
  checkpoint and relevant source documents; reconcile them against the actual repository
  before deciding. Never restart completed work, silently reduce scope or stop because
  context is limited. Context exhaustion is a continuity-management problem.
- Before release or review, ensure implementation, governing instructions, decision records,
  test evidence and handover are mutually consistent.
- A deadline or passing test suite is not release evidence. State unsupported workflows and
  residual boundaries honestly.

## Mandatory reconstruction corrections - 30 November 2026

The owner's functional, accounting and interface reconstruction is the governing
specification for the current frontend increment. Read
`docs/design/SYSTEM_LOGIC_MAP.md` §14 and contract version 2 before changing registers,
reports, assets or imports.

- Trial balance is a flat account register with the exact mandated columns; full-ledger
  reconciliation is separate from filtered subtotals.
- Ageing derives only from actual open documents and dated allocations/adjustments.
  Fabricated party distributions (`spread()`) and the depreciation schedule are removed.
- Asset life is stored in years (7 years = 84 months). Original cost, additions,
  revaluation, depreciation components, impairment and NBV remain separate and date-aware.
  Depreciation is one run per accounting period with component movement detail.
- Import is a standalone module. Batches retain mapping, validation, row results, errors,
  created references and source signatures; identical completed imports are blocked and a
  batch commits atomically.
- POS methods and profiles use independent editor pages. Profiles primary action is
  `New profile`, not New Sale.
- Production cost lines credit the explicitly selected source account; WIP is never
  credited automatically and repeated source capitalization is blocked.
- Financial reports read posted documents only. A conflicting posted journal ID cannot
  overwrite history; identical retries return the original.
- Retained evidence lives in the Node tests under `tests/design-*.test.mjs` and
  `tools/design-regression.mjs`. Do not replace these with narrative audit claims.

## Professional ERP access and POS acceptance - 30 November 2026

The newest owner specification requires a professionally usable ERP frontend, not a
collection of demonstration forms. Read
`docs/design/PROFESSIONAL-ERP-ACCEPTANCE-2026-11-30.md`, contract version 3 and
`docs/design/SYSTEM_LOGIC_MAP.md` §15 before changing access, POS, approvals or primary
actions.

- Users, roles, resource scopes, financial authority, field restrictions, explicit denial
  and effective access are one coherent simulated model. An empty explicit resource
  selection denies access; it is not unrestricted. The protected owner definition cannot be
  acquired by naming a custom role Owner or Administrator.
- The browser access model is not a production security boundary. Every server command must
  independently recompute identity, membership, page support, denial, role grants, resource
  scope, limits, lifecycle, approval and period state.
- Navigation, records, forms, actions, exports, approvals and search must reflect the
  selected synthetic user consistently.
- POS is a focused cashier workstation: visual/searchable catalogue, compact cart,
  fast tender, split settlement, hold/resume, focus mode, line-based returns, profile/item/
  authority restrictions and a professional transaction register. It is not primarily an
  administrative table.
- Payment methods and profiles use independent editors. Profiles authorise location,
  warehouse, methods, item scope, discount/refund authority, returns, receipt and session
  requirements. A user cannot select a profile outside the resource scope.
- Returns select original sale lines and quantities, use the current authorised session,
  preserve original price/tax/cost, and never restock damaged goods.
- Discount rules support percentage or fixed amount, scope, profiles, dates, maximum and
  approval requirement. Price override and discount authority are separate.
- Approval policy supports single/two-stage routing, configured approvers and limits. Final
  approval rechecks the submission before posting.
- Each page has one appropriate primary action. Avoid duplicating the same creation button in
  the page heading and register.
- Keep dated interaction screenshots in `docs/design/evidence/` and retained tests in
  `tests/design-*.test.mjs` and `tools/design-regression.mjs`.


## Native FBR and PRA statutory e-invoicing - 30 November 2026

The owner requires first-party, built-in FBR Digital Invoicing and PRA e-invoicing
capabilities, not customer-installed third-party connectors. Read
`docs/design/STATUTORY-EINVOICING-INTEGRATIONS.md`, contract version 4 and
`docs/design/SYSTEM_LOGIC_MAP.md` §16 before changing integrations, invoice submission or
electronic invoice print formats.

- FBR and PRA are separate integrations with separate registration, configuration,
  credentials, classifications, payloads, references and verification requirements. Do not
  copy FBR fields or assumptions into PRA.
- The browser fixture records **simulated acknowledgements only**. It never calls an
  authority, never claims real success and never invents an official invoice number or
  verification QR. Production activation requires an authorized backend adapter,
  FBR licensed-integrator/PRAL arrangement, PRA e-IMS/SFD onboarding and issued credentials.
- Integrations are independently enableable/configured, package-entitled and
  permission-controlled. Disabling a connector or changing a package never erases historical
  submissions, official references or accounting evidence.
- One SAVEN invoice remains one authoritative document. Statutory submission is a linked
  record; it must not duplicate revenue, receivable, payment, tax, stock or COGS. Posted
  invoices may be submitted without recreation. Credit/debit notes retain original-document
  relationships.
- Preserve attempt, payload snapshot, response, official reference, QR/verification data,
  user, correlation and history. Duplicate/identical retry returns the retained result;
  unknown outcomes are reconciled before retry.
- Print standard SAVEN, FBR, PRA and POS receipt formats. Official references and QR codes
  appear only after a real authority acknowledgement; until then show a clear
  simulation/not-submitted banner and no fake QR.
- Keep technical connector configuration out of ordinary daily invoicing. Manual submission
  actions may appear directly on Sales Invoice and POS; auto-submission is opt-in.
- Retain browser/route/print evidence and backend adapter requirements. Do not present
  simulated success as compliance.


## Permanent visual and usability acceptance gate - 30 November 2026

Every future increment must pass a dedicated visual and usability gate. This gate is
independent of functional, accounting and engineering verification. Read
`docs/design/VISUAL-USABILITY-ACCEPTANCE-2026-11-30.md` and
`docs/ENGINEERING-STANDARDS.md` §15 before changing interface structure, registers,
forms, print layouts or shared styling.

### Separate acceptance gates

| Gate | Required outcome |
|---|---|
| Functional | Workflows operate correctly |
| Accounting | Financial consequences are accurate and auditable |
| Engineering | System logic and information integrity are reliable |
| Visual | Interfaces meet professional design standards |
| Usability | Actual business operations are straightforward and efficient |
| Integration | Handover specifications are complete and consistent |

Passing one gate does not compensate for failing another. A deadline, a parsed file or
a successful page load is not visual evidence.

### Required evidence

- Inspect the actual rendered application in a browser; source inspection is not
  visual verification.
- Cover every implemented page, form, register, report, dialogue, menu, document view
  and print format at desktop, tablet and phone widths in light and dark themes.
- Exercise representative business roles, populated records, document states,
  permissions, approval paths, failures and corrections.
- Correct defects at the shared design-system or shell level where the cause is shared.
- Retain page-specific findings, reproducible browser regressions and dated
  screenshots under `docs/design/evidence/`.
- Run at least three fresh audit cycles after the last interface correction, repeating
  affected verification after each fix.
- Keep `npm run design:audit`, `design:browser`, `design:test`,
  `design:evidence`, `design:print-evidence` and `design:statutory-evidence` current.
- Do not present a technically functional but visually inconsistent, clipped,
  overdense, misleading or operationally frustrating interface for owner acceptance.
  Independent project-supervisor visual/usability review precedes owner acceptance.

### Interface standards

- Preserve the approved restrained-plum identity; do not add generic decorative
  components or unrelated page-level actions.
- Use compact, spreadsheet-style registers with stable headers, aligned financial
  numbers, sensible default columns, optional column selection and no avoidable
  horizontal page scrolling.
- Design each form for its business purpose: grouped sections, field widths that fit,
  searchable selectors, clear validation, consistent actions and retained context.
- Do not repeat the page title in a panel, duplicate primary actions, expose
  developer-only preview controls on business pages or describe prototype internals
  in ordinary business copy.
- Status must be truthful and readable. Registers use restrained status indicators;
  exceptions and failures are not styled as success.
- Print layouts must state the true document status. Statistical/authority references
  and QR codes appear only from a real authority response; simulated output is
  labelled and never fabricated.
- Mobile layouts must preserve the primary task, keep active transactions reachable
  and avoid hiding navigation, tabs or actions in horizontal overflow.

## Permanent transaction lifecycle and dependent recalculation mandate - 2 December 2026

Read `docs/design/TRANSACTION-LIFECYCLE-2026-12-02.md` before changing cancellation, deletion,
reversal, amendment, settlement, inventory valuation, WIP, assets, commissions, payroll or
imported/external transactions.

- A transaction is not complete until cancellation, logical deletion, eligible reversal,
  dependent recalculation and historical preservation are implemented and verified.
- Cancellation retains the original in its register as Cancelled and removes all effective
  accounting, quantity, valuation, allocation, tax, commission and reporting effects.
- Genuine payments, receipts and returns are not deleted with a cancelled invoice. Payments are
  unallocated and retained; returns are subsequent economic events requiring resolution.
- Deletion is logical, permitted only after cancellation or under the draft policy, excludes
  the record from ordinary surfaces, retains the original row/audit/identity, and never reuses
  the number.
- Reversal is a linked opposing transaction for eligible accounting corrections, distinct from
  cancellation and not added indiscriminately.
- A shared dependency engine must identify direct and indirect document/line dependencies and
  recalculate affected derived values from the earliest affected date. Balanced journals or
  status changes alone are not sufficient.
- Inventory corrections must recalculate quantities/valuation and downstream COGS, WIP,
  manufacturing, asset and expense effects under the configured valuation policy. Impossible
  historical stock positions must stop safely with the exact affected evidence.
- Present an impact preview before material corrections. Execute the correction and required
  downstream effects atomically; on failure preserve the previously valid state.
- Respect period locks, statutory records and historical versions. Do not silently rewrite
  closed periods or fabricate official external/statutory acceptance.
- Record PostgreSQL transaction, concurrency, idempotency, bounded-processing and evidence
  contracts. Simulated frontend behaviour does not replace backend enforcement.
- Retain regression coverage for the mandatory scenarios in the lifecycle document.
