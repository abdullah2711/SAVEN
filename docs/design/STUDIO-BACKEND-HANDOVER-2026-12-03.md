# Studio, Publisher and expanded-platform backend handover — 3 December 2026

Status: implementation contract for backend/database agents. The browser fixture is not evidence of
production persistence or PostgreSQL enforcement.

Read alongside:

- `docs/design/EXPANDED-PLATFORM-2026-12-03.md`
- `contracts/platform-portals-v1.json`
- `contracts/studio-application-v1.schema.json`
- `contracts/publisher-distribution-v1.json`
- `contracts/ai-tool-registry-v1.json`
- `contracts/frontend-command-contract-v1.json` version 32
- `contracts/canonical-business-commands-v1.json`
- `docs/design/TRANSACTION-LIFECYCLE-2026-12-02.md`

## 1. Product and authority model

One identity may hold memberships in several businesses. Product entitlement, capability,
permission, resource/field scope and preference are separate. A Studio-only business has no Core
ledger requirement.

Required tables (or equivalent):

| Table | Purpose |
|---|---|
| `platform_identity` | Shared SAVEN identity; no customer password or provider secret in business tables |
| `platform_business` | Legal business/tenant; deployment and status |
| `platform_membership` | Identity ↔ business, status and role assignments |
| `platform_product_entitlement` | Core, Studio, Publisher, Integrations, application seats, validity |
| `platform_ai_seat` | Named seat, budget, consent, provider policy and status |
| `platform_operator_grant` | Named operator, capability, target scope, expiry and reason |

Authority rules:

- Operator/publisher/application ownership never grants confidential customer record access.
- A business administrator cannot acquire the protected ultimate-owner definition by role naming.
- Studio roles grant application-record actions only.
- Core commands independently recompute identity, membership, product entitlement, permission,
  resource scope, field restrictions, limits, period, approval and lifecycle state.
- Ops has no AI chat/execution interface.

## 2. Studio definition and distribution

| Table | Purpose |
|---|---|
| `studio_application` | Stable application identity, owner type/business, current version, status, visibility |
| `studio_application_version` | Immutable versioned definition body, schema version, validation result, publisher |
| `studio_release` | Published release version, immutable definition snapshot, checksum, schema version, distribution class, checks, notes and status |
| `studio_grant` | Business/application/version grant type, authority, expiry and status |
| `studio_installation` | Business-specific installation, release id, installed app version, release checksum, status, config, installed/updated evidence |
| `studio_installation_history` | Install, upgrade, disable, re-enable, uninstall, rollback and migration evidence |
| `studio_application_job` | Scheduled/upgrade/migration job identity, idempotency, state, attempts, cancellation and result |

Rules:

- Definition, development draft, release, installation, customer configuration and records are
  distinct.
- A published release is an immutable deep-frozen definition snapshot with a checksum. The
  development definition is mutable; installed customers execute their release snapshot.
- A release contains no customer records, credentials, attachments, private mappings or
  confidential commercial information.
- Each installation receives an isolated record and permission namespace.
- Upgrades require compatibility preview, release selection, version lock, default-field migration,
  retained configuration and explicit authority. A failed upgrade preserves the prior valid state.
- Disable/uninstall stops access and jobs but never deletes required records, posted Core evidence or
  audit history.
- Rollback requires a compatible retained release and migration evidence; it retains operational
  records and does not destructively revert the schema.

## 3. Application data model

Application definition is specified by `contracts/studio-application-v1.schema.json`. Production
storage should use:

| Table | Purpose |
|---|---|
| `studio_entity` | Durable entity identity and definition version |
| `studio_field` | Durable field identity, type, constraints, reference target, formula, scope and permissions |
| `studio_relationship` | One-to-one/one-to-many/many-to-one relationship, child reference field and delete policy. Many-to-many uses an explicit join entity. |
| `studio_form` / `studio_form_section` | Form layout and field placement |
| `studio_register` | Register columns, filters, sort, page size and search fields |
| `studio_workflow` / `studio_transition` | States, transitions, authority, required fields and notifications |
| `studio_permission` | Application role/entity/action grants |
| `studio_validation` | Min/max/unique/expression rule and message |
| `studio_document` | Document format and visible fields |
| `studio_core_command` | Canonical command mapping and required Core entitlement |

Application records:

| Table | Purpose |
|---|---|
| `studio_record` | Installation/entity identity, current state, schema version, values JSONB keyed by stable field id, created/updated/deleted |
| `studio_record_history` | Before/after values, transition, actor, time, correlation and evidence |
| `studio_record_reference` | Explicit reference edges for integrity, indexing and reporting |
| `studio_record_attachment` | Authorized object-storage reference, checksum and access scope |

Do not store custom/application values only under editable labels. Store stable field identities and
the schema version used. Archive/rename must remain historically readable.

## 4. Canonical Studio-to-Core commands

| Command | Contract |
|---|---|
| `sales.invoice.create` | Validate business Core entitlement, permission, period, party, item/account, tax, approval, amount, duplicate/idempotency and source mapping; create one Core draft/linked invoice. No second receivable/revenue/tax/COGS effect. |
| `accounting.journal.prepare` | Validate Core entitlement, permission, period, accounts, dimensions, balance, approval/limit and source mapping; create one draft/linked journal with no ledger effect until normal Core posting. |

Command envelope must include: authenticated identity, business/tenant, installation and record
identity, command/version, exact payload, source and mapping version, idempotency key, correlation,
preview version, approval context and evidence. Identical retries return the original result; a
conflicting reuse is refused. Unknown outcomes are reconciled before retry.

The application command must not create a second accounting engine or write Core tables directly.
Missing capabilities should be added as canonical commands rather than application-specific
workarounds.

## 5. Canonical command registry

The full command contract is `contracts/canonical-business-commands-v1.json` v6. It defines 30
connected commands covering invoices, bills, journals, receipts, payments, advances, inventory
issue/receipt/transfer, WIP cost/release, asset acquisition/depreciation, manufacturing planning,
payroll drafts, tax-entry preparation, master data, quotations, orders, returns, cancellation,
reversal, approvals, communications and authorized reads. Each command has a typed payload schema,
required/default fields, authority, preview, idempotency, source attribution, effects and result
reconciliation. The browser fixture connects every command to a Core adapter; production must
recompute the same identity, membership, entitlement, permission, resource/field scope, period,
approval and lifecycle state on the server. Preview must run the same authoritative business
operation in a transaction that is rolled back before returning, then require a fresh preview after
any material state change. Settlement allocations must be summed per document before acceptance.
A Studio application may expose only a connected command whose mapping validates.

## 6. Core form-definition and customization

| Table | Purpose |
|---|---|
| `form_definition` | Form identity, version, standard sections/fields and mandatory rules |
| `form_layout` | Business-specific field visibility, order, defaults, required/read-only, conditional and permission rules |
| `form_layout_history` | Versioned changes, actor, time and restoration |
| `custom_field` | Stable field id, form, type, section/order, reference target, scope, dimension, register/report exposure, active state |
| `custom_field_version` | Immutable field definition versions and previous names |
| `custom_value` | Record identity + field id + schema version + typed value; never label-only |
| `custom_field_permission` | Field/role/action permission |

The implementation covers 34 Core forms: journal, sales invoice, purchase bill, receipt/payment,
party, item, cash/bank, asset, project, employee, tax rule, POS profile, payment method, discount
rule, sales/purchase return, sales/purchase order, warehouse, batch, WIP cost/release, employment
contract, leave request, chart account, advance, tax entry, bill of material and work order.
Mandatory accounting, authorization and system-derived fields cannot be hidden or made optional.
Conditional visibility and permissions must be rechecked server-side. Formal accounting dimensions
are distinct from ordinary informational custom fields. Historical values remain readable after
rename, archive or reconfiguration.

Fields marked **Show in register** become columns in the corresponding form register; fields marked
**Expose in reports** appear in the custom-field report. Line-scope fields remain on their line
editor and are not silently promoted to the header register. Register columns and report output
must be regenerated from the active definition, not from a cached label.

## 7. AI

- Named seat, business consent, permission, budget and provider policy are checked before every run.
- AI tools are typed, allow-listed and scoped. Retrieval excludes credentials, full database dumps
  and restricted payroll/bank fields unless explicitly authorized.
- Writes are proposals; confirmation rechecks the same command authority and creates the same
  canonical record/journal. The model cannot post, approve, publish or install by itself.
- Studio AI searches the authorized catalogue first, proposes reuse or a new definition, validates
  it and applies only to a private draft after confirmation.
- Ops has no AI interface.
- Studio records lock mapped financial fields and calculated dependencies after a Core link; the
  server must reject financial changes, workflow-set changes and deletion until the linked Core
  transaction is corrected, while retaining the Studio record and links.
- Upgrade activation must validate due mandatory/type/unique/reference/workflow/role constraints and
  require explicit migration mappings where incompatible. A failed activation must leave the prior
  release, records and configuration intact.
- A command preview must execute in a rolled-back transaction and leave no retained document,
  sequence, audit or business-state effect. Execution must require the exact preview token the user
  reviewed. Cancellation must sum and release every allocation on every settlement.
- Migration must not change Core-linked financial values or calculated dependencies. A failed or
  blocked upgrade must preserve the installed release, records and configuration.
- Application reports read application-owned records with field, related-record aggregate and
  variance columns; they must respect entity access and never imply Core ledger balances.
- Application permissions are checked per entity/action and may be scoped to records owned by the
  current identity. Record ownership is stamped on creation. Administrators assign application roles
  per user within the installation.
- Scheduled, record-created and transition actions produce idempotent retained events. Outbound
  mappings produce inspectable payloads and idempotent export events. The fixture never contacts an
  external endpoint; production must own connector authentication, delivery, retry and reconciliation.
- Installed application runtime separates development/administration from daily operation; ordinary
  users do not see builder controls, definition versions or canonical command identifiers.
- Provider routing must support substitution, usage reconciliation, retention, evaluation and
  data-processing terms. Live providers remain blocked without authorized server-side credentials.

Required tables: `ai_run`, `ai_proposal`, `ai_usage`, `ai_consent`, `ai_tool_call`,
`ai_provider_policy`.

## 8. Reporting and documents

- Studio reports read application-owned records and must label operational calculations separately
  from authoritative Core accounting balances.
- Related-record reporting uses explicit reference edges and installation scope.
- Documents use the shared SAVEN print shell; official statutory references/QR appear only after a
  real authority acknowledgement.
- Export is permission-, field- and resource-scoped and never includes another customer’s data.

## 9. Security, isolation and operations

- Row-level/tenant isolation on every Studio/Publisher/installation/record/attachment/AI table.
- PostgreSQL authoritative transaction boundaries, exact decimal arithmetic, optimistic/pessimistic
  version locking and idempotency for commands, upgrades, migrations and publication.
- Object storage references are business-scoped, authorized and checksummed.
- Scheduled jobs have durable identity, bounded retries, cancellation and evidence.
- Backup/recovery covers definitions, releases, installations, configuration, records, attachments,
  audit and Core links.
- Monitoring covers failures, queue depth, upgrade compatibility, AI usage and publication state.
- No active customer application is a separately maintained server or private fork of the financial
  kernel. Shared runtime/infrastructure with tenant isolation is required.

## 10. Not implemented by the frontend fixture

- Production PostgreSQL schema/RLS/migrations/backups/concurrency.
- Live identity provider, object storage, scheduled worker, FBR/PRA, R2 or model inference.
- Production commercial activation/billing.
- Independent supervisor or owner acceptance.

## 11. Application dashboard and BI handover — 4 December 2026

The Studio application dashboard is part of the runtime, not the Core ledger. It must use the same
permission filtering and record scope as the application registers.

Required server response for
`GET /api/studio/installations/:installationId/dashboard?asOf=`:

```json
{
  "installationId": "INST-123",
  "definitionVersion": 4,
  "businessId": "BIZ-123",
  "asOf": "2026-11-30T23:59:59Z",
  "permissionVersion": "role-revision-7",
  "metrics": [
    {"key": "records", "label": "Application records", "value": 9, "unit": "count"},
    {"key": "open", "label": "Open items", "value": 8, "unit": "count"},
    {"key": "report:net", "label": "Net", "value": "36400.00", "unit": "PKR"}
  ],
  "states": [{"label": "Active", "value": 6}, {"label": "Issued", "value": 1}],
  "registers": [{"entityId": "ENT-STUDENT", "count": 2, "permitted": true}],
  "report": {
    "id": "RPT-SCHOOL-COLLECTION",
    "name": "Fee billing and collection",
    "columns": ["Net", "Collected", "Outstanding"],
    "rows": [
      {"recordId": "FEE-001", "label": "Zara Yousuf", "state": "Issued", "values": {"Net": "18900.00", "Collected": "10000.00", "Outstanding": "8900.00"}}
    ],
    "totals": {"Net": "36400.00", "Collected": "10000.00", "Outstanding": "26400.00"}
  },
  "recent": [{"entityId": "ENT-FEEBILL", "recordId": "FEE-001", "label": "FEE-001", "state": "Issued", "updatedAt": "2026-11-30T09:00:00Z"}]
}
```

Requirements:

- Evaluate application role, record ownership/scope, entity permission, field restriction, workflow
  state and installation status on every request. The browser's metric strip is not authorization.
- The first configured operational report supplies the dashboard report table and its currency
  totals. Related-record aggregates and differences must use the same report engine as the Reports
  page. Report definitions are versioned; a changed definition requires a new source version.
- Dashboard totals are application-owned operational totals. They must never be labelled as Core
  ledger balances and must not feed Core without an authorized canonical command.
- Do not include records from another installation, unpublished definitions, customer
  configuration, credentials or a customer's private fields in a shared release/dashboard.
- A per-application dashboard layout editor is not implemented in the fixture. If added, persist the
  layout as part of the installation configuration, validate component/data-source permissions and
  preserve previous versions.
- Core dashboards and Studio dashboards share presentation primitives only. Their data authorities
  remain separate.

## 12. Core dashboard backend handover

The complete Core metric, period, permission and endpoint contract is in
`docs/design/DASHBOARD-SYSTEM-2026-12-04.md`. The backend must:

- return authoritative metric values with `from`, `to`, `asOf`, `sourceVersion`, `calculatedAt`,
  reconciliation evidence and drill-through metadata;
- reconstruct historical open-item balances from allocations, returns, write-offs and corrections;
- use date-aware stock costing and asset events for period-end positions;
- respect period locks, membership, entitlement, role, resource scope, field restrictions, limits,
  approval and workflow state on every request;
- persist personal dashboards and sharing with optimistic versions and access checks;
- invalidate cached dashboard data on any posting, cancellation, reversal, return, allocation,
  valuation, depreciation, payroll, tax or configuration event;
- keep all dashboard definitions and metric calculations in one governed layer, not duplicated in
  browser code, exports, AI prompts or Studio.
