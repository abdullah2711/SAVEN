# Permanent engineering standards — SAVEN

**Status:** governing engineering standard for every agent, session, model and increment.
Newest explicit owner direction still governs scope and business policy; this document
governs how work is modelled, verified, documented and handed over.

## 1. System model

SA7EN is one interconnected business information system, not a set of independent modules.
For every operation, identify and preserve:

1. the user-facing document or interaction;
2. the economic event;
3. accounting consequences;
4. inventory, operational and workflow consequences;
5. settlement and party effects;
6. source relationships, approvals, evidence and correction history.

A straightforward user action should produce its intended consequences automatically. Do
not expose internal vouchers or duplicate entry as a substitute for coherent processing.

## 2. Authoritative information

- Every balance, quantity, status and financial figure originates from an authoritative
  record.
- Multiple interfaces must derive the same value from those records. Dashboards, reports,
  subledgers and documents must not maintain contradictory copies.
- Capture information once at its source and reference it elsewhere.
- Distinguish ledger authority, operational authority, configuration authority, approval
  authority and document state. Do not collapse them into one mutable field.
- Do not invent duplicate balances or recalculate a second truth merely to populate a screen.

## 3. Transactional integrity

- Related effects are atomic. A completed operation commits all required document,
  accounting, inventory, settlement, approval and audit/outbox effects; otherwise it leaves
  no contradictory partial effects.
- Use exact decimal arithmetic for money and scaled quantities. Binary floating point is not
  the authoritative financial calculation.
- Use idempotency keys and expected versions. Replays return the original result; concurrent
  or stale writes are refused, not silently overwritten.
- Respect company, branch, period, resource, permission and approval boundaries before any
  count, total, export or write.
- Define reversal/cancellation/correction behaviour for every posting document.

## 4. Traceability and history

Preserve, where applicable:

- party balances and the exact invoice, bill, contract, order or obligation supporting them;
- due dates, settlement history and outstanding amounts;
- taxes, authorities, rates and source lines;
- inventory quantities, batches, valuation layers and movements;
- projects, locations, cost centres and other dimensions;
- accounting vouchers and source documents;
- approvals, remarks, versions and timestamps;
- evidence, attachments and retention links;
- corrections, returns, reversals and their original records.

Posted financial information is immutable. Corrections are linked cancellations, returns,
credit notes, reversals, replacement documents or adjustment runs. Numbers are never reused
after deletion or cancellation.

## 5. Controlled flexibility

Configuration may change defaults, permissions, approval thresholds, numbering, accounts,
warehouses, calendars, discount authority, print templates and similar policy. Configuration
must:

- be versioned and effective-dated;
- be audited with actor, reason and timestamp;
- apply consistently to forms, APIs, imports, exports and AI tools;
- not rewrite history when changed;
- fail closed when a required setting is missing or invalid.

Legitimate business variation is accommodated without allowing inconsistent accounting,
unauthorized exceptions or loss of information.

## 6. Separation of responsibilities

- Frontend: interaction, draft UX, validation feedback, previews, local simulation and
  explicit state communication.
- Functional rules: shared domain logic, calculations, workflow transitions and controls.
- Backend: authoritative authorization, persistence, transaction boundaries, idempotency,
  concurrency, audit, outbox and posting.
- Database: integrity constraints, company boundaries, immutable posted records,
  relationships and retention.

A browser fixture must never be described as production persistence or authorization. A
backend implementation must not have to guess or reconstruct approved frontend behaviour.

## 7. Mandatory audit

Before owner or independent review:

1. Conduct at least three fresh audit cycles across the entire affected system, not just the
   latest change.
2. Use accounting, internal-control, ERP, data-integrity, UX, accessibility, security and
   maintenance perspectives.
3. Exercise different scenarios, data combinations, failure paths, roles, periods,
   viewports and themes.
4. Record every deficiency, correction and re-verification. Correcting one defect requires
   checking its wider consequences.
5. Do not rely on page counts, parsed files, commit counts or previous passing tests as
   acceptance. Use requirement-to-implementation-to-test-to-handover evidence.
6. Do not stop merely because three cycles completed. Stop only when reasonably available
   means of finding defects have been exhausted and completion is reproducible.
7. Convert critical journeys and every corrected defect into retained repository regression
   tests. Assert expected accounting/operational outcomes and failure rollback, not only
   page execution or balanced totals. Temporary scripts and audit narratives are supplementary.

Independent reviewers verify quality; they are not the primary defect-discovery mechanism.

## 8. Documentation and decisions

Maintain, in the repository:

- owner instructions, decisions, revisions and supersessions;
- business rules and their reasoning;
- workflows, configurations, permissions and dependencies;
- architecture and component relationships;
- implementation changes and wider consequences;
- defects, root causes, corrections and evidence;
- data/API/integration contracts;
- current status, retained scope, deferrals and open owner-policy decisions.

Record **why** a decision was made, not only what changed. Distinguish:

- historical decisions (retained);
- superseded requirements (linked, not erased);
- current authoritative specifications;
- proposed changes not yet approved;
- verified implementation;
- known limitations.

Do not allow important knowledge to exist only in conversation history or temporary context.

## 9. Handover

Maintain current handover documents for:

- frontend;
- backend;
- database;
- integration;
- future maintenance/continuity.

Each must let a competent receiving agent understand requirements, behaviour, dependencies,
decisions, data contracts, test evidence, boundaries and next actions without the original
conversation.

The designated current handover is the authoritative entry point. It must state branch,
commit, working-tree state, completed work, outstanding work in execution order, recent
findings and the exact next action.

## 10. Continuity and compaction

Context exhaustion is a continuity-management problem, not a reason to stop or reduce scope.
Before context loss and regularly during implementation:

- persist the original assignment and authorized scope;
- record governing instructions and document locations;
- record branch, commit and working state;
- record completed work and evidence;
- record outstanding work in order;
- record unresolved dependencies and important decisions;
- record the exact next action.

After compaction or reassignment, reread governing instructions, the current checkpoint and
relevant source documentation, then reconcile the checkpoint against actual repository state.
Do not assume the summary is complete, restart completed work, silently reduce scope or
declare completion prematurely.

## 11. Completion standard

Work is complete only when:

- the implementation works under representative business conditions;
- its logic, financial treatment and data relationships are understood and documented;
- accounting and operational consequences are consistent;
- controls and configuration actually affect their workflows;
- defects and corrections have evidence;
- handover allows another agent to continue without losing knowledge or compromising
  integrity;
- implementation, governing instructions, decisions, tests and handover are mutually
  consistent.

A deadline, passing suite, page count or commit is not completion evidence.

## 12. Reporting, import and asset-specific integrity

These rules supplement the general standards and apply to every UI, API, import and AI
path that produces or consumes the affected records.

- Financial reports (general ledger, trial balance, statements, ageing, party statements,
  balances and dashboards) read posted information only. Draft, pending, rejected and
  cancelled documents remain visible in their registers but have no financial effect.
- Trial-balance reconciliation is established across all accounts. A filtered subtotal is
  labelled as a filtered view and is never presented as an accounting imbalance.
- Ageing, statements and allocation forms derive from the same actual open documents,
  dated allocations, credit notes and opening obligations. Unallocated receipts/advances
  and control differences are identifiable separately; they are never distributed across
  parties by a fabricated formula.
- Asset original cost is preserved. Additions, revaluation, depreciation components and
  impairment are separate dated movements; carrying amount is always derived. Useful life
  uses one explicit unit (years in the current design; months derived) and depreciation is
  tied to one accounting period so a second run cannot duplicate the charge.
- Imported information uses the same validation, permission, posting and duplicate rules as
  manual entry. A batch retains its source signature, mapping, row results, errors and
  created references. Confirmation is atomic; a failed row leaves no partial batch.
- Posted journal identity is immutable. An identical retry may return the original result;
  conflicting content is rejected and corrected through a linked reversal or replacement.
- Operational event dates remain independent of accounting document dates. A later receipt,
  delivery or custody movement keeps its own date and source relationship.
- Master-data or configuration changes affect future transactions and explicit previews,
  never the accounts, amounts, tax, dimensions or evidence frozen in posted history.

## 13. Access, POS and approval-specific controls

- Access decisions are deterministic and shared: inactive identity, page support, explicit
  denial, protected owner, role grants, resource scope, financial limit, lifecycle,
  approval and period state. Hiding a control is never authorization.
- Resource scopes distinguish all eligible resources from an explicit selection. Empty
  selected scope denies access. A user must not see or select records outside the effective
  scope merely because they can open the module.
- Sensitive field restrictions apply consistently to forms, registers, totals, exports,
  search previews, reports and APIs.
- POS sales, returns, settlement and stock must share one transaction boundary. A return
  preserves original pricing, tax and cost relationships and uses a current authorized
  session/profile. Damaged goods are never returned to saleable stock.
- Approval policies route by document, action, amount, scope and configured approver.
  Single/two-stage routing must retain version, stage, decision, remarks and source links;
  final posting revalidates current authority and period state.
- Complex interfaces require retained interaction evidence, not only a rendered heading.


## 14. Statutory electronic invoicing integrity

- FBR and PRA are independent statutory connectors. Their registration, credentials,
  payloads, classifications, references, QR verification and correction processes must not
  be assumed equivalent.
- A statutory submission is a linked record, not a second accounting document. It must not
  create duplicate revenue, receivable, payment, tax, inventory, COGS or settlement effects.
- Never fabricate an official invoice number, acknowledgement or verification QR. Simulated
  fixtures must label every outcome as simulated and must not call an authority.
- Raw credentials and tokens belong in a server secret manager, never in browser state,
  settings, payloads, logs or documentation.
- Duplicate submission prevention, idempotency, unknown-outcome reconciliation, retry
  lineage, official response retention and correction links are mandatory backend controls.
- Package entitlement and user permission are separate. Disabling a connector preserves
  historical statutory and accounting evidence.
- Electronic print formats must state their true submission status and must show official
  references/QR only when supplied by the authority.


## 15. Professional visual and usability acceptance

Visual and usability acceptance is a permanent, separate release gate. It is not a
design preference review and it is not satisfied by functional or accounting tests.

### Gate separation

| Gate | Required outcome |
|---|---|
| Functional | Workflows operate correctly |
| Accounting | Financial consequences are accurate and auditable |
| Engineering | System logic and information integrity are reliable |
| Visual | Interfaces meet professional design standards |
| Usability | Actual business operations are straightforward and efficient |
| Integration | Handover specifications are complete and consistent |

Passing one gate does not compensate for failing another.

### Method

- Inspect the actual rendered application in a browser at 1440, 768 and 390 pixel
  widths in both themes. Source inspection, page maps and successful parsing are not
  visual evidence.
- Visit every implemented page, form, register, report, dialogue, menu, document state
  and print format. Exercise representative roles, records, permissions, approvals,
  failures and corrections.
- Retain page-specific findings and dated screenshots under `docs/design/evidence/`.
- Keep reproducible browser journeys and three-width route audits in the repository.
- After the last interface correction, run at least three fresh audit cycles and
  repeat affected verification after each corrected defect.
- Do not use the owner or independent reviewer as the primary defect finder.

### Design-system rules

- Registers are compact, aligned, spreadsheet-like and efficient for thousands of
  records. Default columns fit at desktop; optional dimensions are selectable; avoid
  avoidable horizontal page scrolling.
- Forms are organised by business purpose, not forced into identical generic grids.
  Use appropriate field widths, searchable selectors, conditional fields, clear
  validation and consistently placed actions.
- Do not repeat the page title in a panel, duplicate primary actions or expose
  developer preview controls, fixture language or implementation notes on business
  pages.
- Status must be truthful. Registers use restrained status indicators; success,
  rejection, exception, pending and simulated states are visually distinct.
- Print layouts must show the real status. Authority references and QR codes appear
  only from a real authority acknowledgement; simulated output is labelled and never
  fabricated.
- Mobile preserves the primary task, navigation, tabs and active transaction; do not
  hide them in horizontal overflow or behind unlabelled gestures.
- Light and dark themes must both be legible, with controlled contrast and no native
  white scrollbar strips or invisible surfaces.

### Release rule

A page is not complete because it displays. Its information presentation, workflows,
controls and usability must satisfy the intended business purpose. A technically
functional but visually inferior, inconsistent or operationally frustrating
application must not be presented for owner acceptance. Independent
project-supervisor visual/usability review is mandatory before release.


## Transaction lifecycle and dependent recalculation — 2 December 2026

Every transaction implementation includes its applicable cancellation, logical deletion,
reversal, amendment, settlement and dependent recalculation behaviour. Read
`docs/design/TRANSACTION-LIFECYCLE-2026-12-02.md`.

- Cancellation removes effective effects while retaining the original as Cancelled.
- Genuine settlements and returns are preserved and resolved separately.
- Deletion is logical, post-cancellation (or eligible draft), hidden from ordinary surfaces,
  and never reuses the document identity.
- Reversal is a linked opposing transaction, distinct from cancellation.
- A dependency engine identifies downstream operational and accounting effects and recalculation
  runs atomically from the earliest affected date under period/policy controls.
- Financial corrections require exact arithmetic, reconciliation, impact preview and retained
  before/after evidence. Status-only changes are not completion.

## Authoritative command preview, lifecycle and release migration

- A command preview must execute the same authoritative business operation as execution inside a
  transaction or savepoint that is rolled back before returning. It must show the resolved party,
  accounts, tax, discount, valuation, settlement and approval effect, not an independently
  reimplemented estimate.
- A preview confirmation must become stale when the payload, authority, balances, configuration,
  source records or other material state changes. Execution must refuse stale confirmation.
- Settlement allocations must be validated collectively against each document's outstanding balance.
- A Studio record that has produced a Core transaction must lock the mapped financial fields and
  their calculated dependencies. Workflow changes and deletion must not leave unsupported Core
  invoices, payments, stock, assets or liabilities; correction must use the linked Core lifecycle.
- An application upgrade must validate existing records against required fields, types, uniqueness,
  references, workflow states and assigned roles before activation. Incompatible changes require an
  explicit, validated migration mapping. Refusal must preserve the previously valid release and data.
- AI, native forms, Studio and external integrations must submit the same canonical business
  operations. AI confirmation may prepare a draft but may not bypass posting authority.
- Tests must assert independently calculated outcomes, failure rollback and retained history, not
  only successful responses or rendered routes.

### Final cross-system integrity rules — 4 December 2026

- Preview execution must leave no retained document, sequence, audit or business-state effect.
  Studio must execute the exact authoritative preview the user reviewed; changed state requires a
  renewed preview and confirmation.
- Cancellation must release every allocation on every settlement, not merely the first matching
  allocation. Genuine payments remain retained as unallocated funds.
- Logical deletion must be refused while a record retains a Core output or Core relationship.
- Migration must not change Core-linked financial fields or calculated dependencies. A blocked
  upgrade preserves the prior release, records and configuration.
- Native, Studio, AI and canonical approval paths must use one decision implementation.
- Seeded definitions, releases, records, references and Core links must be audited, not assumed.
- Operational reports must reflect application-owned business meaning, not only entity counts.

### Final Core closure invariants — 6 December 2026

- Bounded valuation recalculation resolves a cross-stream cost link from the linked movement's
  current authoritative value when that movement is outside the simulated stream. A transfer
  outbound and inbound are one valuation pair; changing the pair must propagate to every downstream
  destination issue without re-deriving the inbound from a stale base value.
- WIP cost issues are not fixed-value exceptions. A backdated inventory receipt may revise a WIP
  cost issue, and the affected `PROJECT_COSTS` amount, WIP control postings and any full release
  that consumed that cost must move together under one transaction. A partial release remains an
  explicit business decision and is not silently rewritten.
- A WIP release correction must not feed back into the WIP cost issue that funded it. Downstream
  inventory recalculation from a release is bounded with `fixWipCostIssues` so a release change
  cannot restate an input consumption.
- Credit entitlement is independently derived from effective funding: `max(0, paid − refunded −
  (netDue − returned))`. Credit applications consume that entitlement; an application released by
  a source/target cancellation or payment reversal is projected only from its own effective date.
  The source entitlement and every target capacity boundary are checked at all subsequent relevant
  dates. Partial releases are retained as dated `releaseHistory` amounts.
- A cancelled inventory movement retains `cancelledSnapshot` quantity/value and remains visible in
  as-at positions before its cancellation date. Costing, stock balances and reconciliation use the
  snapshot, never the post-cancellation zero.
- A value revaluation requires positive stock and may not make the stream's inventory value
  negative. Zero-value quantity movements are retained as operational evidence with no fabricated
  journal. Required-batch expiry is enforced for every ordinary receipt source; only configured,
  evidenced inherited/opening/transfer/return/import sources may carry inherited batch evidence.
- Ordinary transaction imports use the same posting-period and approval state as manual entry.
  Approved opening/migration batches are a distinct source classification.
- Journal reversal preparation requires a posted source and at most one active reversal per source.
  Posted journals are immutable; draft updates cannot set posted state; a posted journal must be
  cancelled before logical deletion.
- A configured receivable/payable control is resolved at posting and captured on the document and
  posting lines. Settlement, returns, advances, imports, refunds and reconciliation use the captured
  mapping for history and include every effective control account in reconciliation. A later setting
  change cannot rewrite a posted control line.
- Commission recipient payment is chronological relative to the earning date and checks the retained
  idempotent replay before remaining-balance validation. A genuine replay returns its original
  result even when the balance is now fully consumed.
- A print snapshot uses frozen issued identity and bank particulars unless an explicit current-identity
  reissue is requested and labelled. Withholding is computed from actual records or a supplied total,
  never `Number(array)`; POS subtotal is net plus discount; payable balance is net due less paid and
  returned.
- Read projections never freeze invoice posting data or mutate underlying stores. Preview
  transactions own an independent snapshot even when nested inside an outer transaction.


### Independent mandate re-read corrections — 6 December 2026

- A command adapter failure or rejected result must roll back every business mutation, command audit
  row, business event and idempotency record in one bounded transaction. A denial/failure audit may
  be written only after rollback and must not resurrect partial business state.
- Authorization limits, resource scope and field restrictions are evaluated against the envelope
  principal, never the currently selected browser persona.
- Business documents and reports must not use application-shell `window.print()`. Render standalone
  document HTML/iframe output with only authorized contents, format version and frozen identity;
  label a current-identity reissue and retain its rendering version.
- Party-facing print descriptions use item names or explicit descriptions, never internal account
  codes. Internal formats may show account/dimension data only when their audience requires it.
- Required-batch expiry exceptions require explicit opening-equivalent evidence and retained batch
  identity. A source label containing “opening”, “return”, “transfer” or “import” is not evidence.
- Journal posting rechecks draft state, active accounts, balance and reversal capacity at approval
  time; preparation-time checks alone are insufficient.
- The operation matrix must expose input/output schemas, authorization/resource/field scope, effects,
  state transitions, dependencies, snapshots, correction, reads, print/export, backend transaction
  rules and source/test evidence for every operation. Page counts and test counts are inventory,
  not acceptance.
