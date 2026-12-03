# Expanded SAVEN platform — Core, Studio, Publisher, AI and Ops

Status: owner-authorized frontend/functionality design implementation. Session fixture only; not
production persistence, live provider connectivity, PostgreSQL authority or independent acceptance.

Governing decision: expanded MVP mandate, 3 December 2026. This document reconciles that decision
with the retained Core mandates. It does not erase historical decisions.

## 1. Products and portals

| Product | Purpose | Preview context |
|---|---|---|
| SAVEN Core | Accounting, financial management, reports and related operations | `/` |
| SAVEN Studio | Application runtime, builder, catalogue and Publisher | `/studio/` |
| SAVEN Publisher | Economic Systems application library and distribution, inside Studio | `/studio/` Publisher tab |
| SAVEN AI | Native contextual assistance in Core and Studio | Core `assistant` module; Studio AI tab |
| SAVEN Integrations | External system connectivity | Core Integrations module |
| Platform operations | Administration of both Core and Studio | `/operator/` |

`/subscriptions/` is retained as a legacy path alias to the Ops commercial records; it is not a
fourth product portal. The three product contexts share identity, memberships, entitlements,
application definitions and audit, but keep separate navigation and responsibilities.

Approved target origins are `https://app.saven.economicsystems.cc` (Core),
`https://studio.saven.economicsystems.cc` (Studio and Publisher) and
`https://ops.saven.economicsystems.cc` (Ops). Current deployed
`https://app.economicsystems.cc` and `https://ops.economicsystems.cc` remain operational and must
not be changed until a separately authorized migration and cutover. The target hosts are not a
claim of deployment. Core and Studio share business identity but use separate host-only sessions;
Ops uses the operator realm. See `docs/design/DOMAIN-ARCHITECTURE-2026-12-03.md`.

## 2. Shared identity and commercial layers

- One SAVEN identity may belong to several businesses.
- A business may hold Core only, Studio only, both, AI seats, Integrations and application
  entitlements independently.
- Product entitlement, capability activation, user permission, resource scope, field restriction
  and personal preference are separate layers.
- Studio-only businesses require no Core subscription, chart of accounts, financial period or
  accounting configuration.
- Platform operators, Studio publishers, business administrators, application developers,
  application users, financial users, auditors and external application participants are distinct
  authorities. Platform/application ownership never grants access to confidential customer records.
- AI seats are independent of the general Integrations add-on. AI is available in Core and Studio,
  not in Ops.

Representative businesses in the fixture:

| Business | Core | Studio | Publisher | AI seats |
|---|---|---|---|---|
| Northstar Trading | Yes | Yes | No | 2 |
| Cedar Workshop | No | Yes | No | 1 |
| Economic Systems | No | Yes | Yes | 2 |

## 3. Studio application definition

The versioned definition is specified by `contracts/studio-application-v1.schema.json`. It contains:

- durable entity and field identities;
- text, integer, decimal, currency, date, date/time, boolean, choice, reference, attachment and
  calculated fields;
- one-to-one and one-to-many relationships, including linked child records and line tables;
  many-to-many is represented by an explicit join entity with two one-to-many relationships;
- required, unique, minimum/maximum and expression validations;
- sections, field order, forms and record actions;
- register columns, filters, search, sorting and pagination;
- workflow states and permission-checked transitions with required fields, value changes and
  notification events;
- application roles and entity/action grants;
- document formats;
- canonical Core command mappings with typed payload schemas, field/reference/child mappings,
  previews, blockers, idempotency and result attribution;
- release versions, immutable release snapshots and compatibility history.

Bounded arithmetic formulas use a sandboxed parser; arbitrary code execution is not part of the MVP.

## 4. Studio runtime and builder

### Runtime

Published/installed applications expose:

- application home and entity registers;
- searchable, filtered, sorted and paginated records;
- generated forms using the shared SAVEN form-grid and design system;
- workflow transitions with retained history;
- reports, entity summaries, documents and print;
- optional authorized Core actions when the same business has enabled Core;
- logical record deletion with retained identity and history.

### Builder

The Builder provides dedicated workspaces for:

- overview and validation;
- data model entities, fields and references;
- forms, sections and field placement;
- relationships, child records and line tables;
- registers, columns, filters, search, sorting and pagination;
- workflows and transitions;
- application roles;
- validations;
- document formats;
- canonical Core command mappings, with typed payload schemas, source fields, referenced-record
  properties, child-record mappings, preview and unconnected commands refused;
- publication, immutable releases and grants.

Application development, application administration and daily application operation are separate
surfaces. Ordinary application users see business registers, record editors, workflow actions,
documents and authorized Core actions; they do not see builder controls, definition versions or
canonical command identifiers. Administration is confined to the Builder, Publisher and Settings
workspaces.

## 5. Publisher, catalogue and installation

- Economic Systems can develop applications privately, retain a private library, publish official
  releases, grant selected businesses, configure customer installations and retire applications.
- Customer-owned applications remain private unless the customer chooses to share or publish.
- A release distributes definitions and supported components only. It never includes another
  customer's records, attachments, credentials or private configuration.
- Each business installation has independent records, configuration and permissions.
- A published release is an immutable deep-frozen definition snapshot with a checksum. Editing the
  development definition does not change any installed customer.
- An installation references its release id and executes that installed definition, not the current
  mutable development definition.
- Upgrades and compatible rollbacks switch release snapshots, perform default migration, retain
  records/configuration and show an impact preview. Disable/uninstall stops access and jobs but
  retains records, definitions, history and posted Core evidence.
- Two businesses can operate different releases simultaneously; publishing a newer version does not
  upgrade either installation.
- Two businesses installing the same release receive isolated stores.

## 6. Canonical Studio-to-Core integration

Studio does not contain a second accounting engine. It submits typed canonical commands:

- `sales.invoice.create` creates a Core sales invoice draft; Core approval, posting, tax,
  receivables, period and permission rules still apply.
- `accounting.journal.prepare` creates a linked Core journal draft; it has no ledger effect until
  reviewed and posted in Core.

The full envelope, authority and idempotency rules are in
`contracts/canonical-business-commands-v1.json` v4. The registry defines 30 connected commands
covering invoices, bills, journals, receipts, payments, advances, inventory issue/receipt/transfer,
WIP cost/release, asset acquisition/depreciation, manufacturing planning, payroll drafts, tax-entry
preparation, master data, quotations, orders, returns, cancellation, reversal, approvals,
communications and authorized reads. Every command uses a typed payload, preview, authorization,
idempotency, source attribution and result reconciliation. A Studio application may expose a
command only when its mapping validates and the Core adapter is connected.

A Studio application without Core commands operates standalone. Activating Core later adds
authorized references and commands without deleting application records or requiring a separate
external integration purchase.

## 7. Native AI

AI is native to Core and Studio. The deterministic local adapter is the active demonstration
provider; live inference is blocked without authorized server-side credentials. AI is absent from
Ops.

Core tools cover invoices, trial balance, parties, stock, assets, restricted payroll status,
approvals, correction explanation, journal preparation, payment-reminder proposals, import-batch
review, onboarding/configuration review and reconciliation exception identification. Studio AI
searches the authorized catalogue first, proposes reuse or a new inspectable definition, validates
it, generates test scenarios and applies only to a private draft after human confirmation. It
produces materially different domain blueprints for fleet, clinic, field service, membership,
volunteer and other operational requirements rather than one generic request application. It can
also propose a concrete field/workflow extension to an existing application.

AI inherits the requesting user's authority, uses typed tools and scoped retrieval, requires
preview/confirmation for writes, and cannot post, publish or bypass Core validation from a model
response alone.

## 8. Representative applications

The fixture implements five application definitions through the shared Studio runtime:

1. **Recruitment and hiring** — jobs, applicants, interviews, hiring workflow; standalone.
2. **School fees and students** — guardians, students, fee plans, fee bills, payments and optional
   Core invoice creation.
3. **Construction progress** — contracts, BOQ lines, measured work, progress claims, certifications
   and optional Core invoice creation.
4. **Lease accounting support** — lease terms, payment schedules and accounting proposals with
   optional Core journal preparation. Policy assumptions require professional validation.
5. **Shareholder and dividend management** — share classes, holdings, dividend proposals and
   optional Core journal preparation. Jurisdiction-specific securities compliance is not claimed.

These are definitions and records inside Studio, not unrelated hardcoded pages. Cedar Workshop uses
the recruitment application without Core.

## 9. Ops portal

Ops administers:

- businesses and product entitlements;
- Core entitlements;
- Studio publication and installation administration;
- AI seat allowances without any AI interface;
- commercial records;
- support, recovery, operator authority and log-export requests.

Application design and development remain in Studio Publisher. Ops displays publication and
installation information but does not duplicate the builder.

## 10. Shared infrastructure requirements

Production requires:

- shared identity/authentication and business membership;
- PostgreSQL authoritative definitions, releases, installations, grants, records, migrations and
  audit, with tenant isolation and version/concurrency control;
- object storage for authorized documents and definition bundles;
- scheduled-work execution with idempotency, cancellation, retry and evidence;
- approved external integration services;
- usage limits and resource accounting;
- monitoring, backup, recovery and versioned deployment;
- portability of runtime and data.

Customer-specific requirements must not modify the financial kernel or expose another customer's
data.

## 11. Verification and boundaries

Retained evidence includes:

- `tests/design-studio.test.mjs` — definitions, validation, installation isolation, workflows,
  upgrades, disable/uninstall, private customer apps, Studio-only entitlements and AI independence.
- `tests/design-form-definitions.test.mjs` — standard-field layout, mandatory fields, versioning,
  restore/defaults, conditional fields and stable custom-field identities.
- `tests/design-custom-fields.test.mjs` — typed fields, required rules, versioning, archive/restore,
  rename history and rendering.
- `tests/design-custom-registers.test.mjs` — every covered Core form register exposes configured
  columns and retained values; custom-field report exposure.
- `tests/design-business-commands.test.mjs` — typed command payloads, reference resolution,
  idempotent replay/conflict, payments, returns, advances, inventory, WIP, assets, manufacturing,
  payroll drafts, tax-entry preparation, approvals, source attribution and authority denial.
- `tests/design-studio-releases.test.mjs` — immutable releases, simultaneous v1/v2 operation,
  upgrade/rollback, private distribution and customer-owned publication.
- `tests/design-studio-ai.test.mjs` — domain-specific proposals, reuse/extension and private draft
  application.
- `tools/design-regression.mjs` — `studio`, `studio-ai-app`, `studio-core`, `ops`, `forms` and the
  retained Core journeys, including custom-field register columns and the custom-field report.
- Contract files: platform portals, Studio schema, Publisher/distribution, AI tool registry,
  capability catalogue v3, commercial model v2, frontend command contract v34 and canonical
  business commands v1.

Not claimed: production PostgreSQL enforcement, live FBR/PRA, live R2, live Workers AI/OpenRouter,
production billing/entitlement activation, independent supervisor or owner acceptance. Form layouts, custom-field
definitions and register preferences are session-only in the fixture; the backend must persist,
version and revalidate them.
