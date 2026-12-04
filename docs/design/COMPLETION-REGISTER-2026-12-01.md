# Frontend completion register — 1 December 2026

Status: active implementation register. A row marked implemented is self-verified by the
named retained evidence; it is not independent or owner acceptance. Blocked rows record an
external dependency without stopping unrelated work.

## Completed and verified increments

| Requirement | Status | Evidence |
|---|---|---|
| Historical accounting corrections (ageing, event dates, assets, docType, dimensions, statutory reconciliation) | Implemented | `tests/design-accounting-integrity.test.mjs`; accounting/ageing/assets/dimensions/custody/tax journeys |
| Capability catalogue, four configuration layers, presets, entitlements, transitions, foundational locks | Implemented | `tests/design-capabilities.test.mjs`; `features` journey |
| Launch/subsequent scope gating and capability-disabled route explanation | Implemented | `features` journey; route audit |
| Settings twelve-category overview and category-scoped navigation | Implemented | `features` journey; settings overview capture |
| Items/Stock/Stock entries/Stock ledger/Batches navigation and quick issue | Implemented | `stock` journey; stock entries capture |
| Asset basic/comprehensive register views | Implemented | `assets` journey |
| Payroll launch, commissions, employer contributions, liabilities/remittances | Implemented | `payroll` journey; payroll/commission/remittance captures |
| Commercial model contract | Implemented | `contracts/commercial-model-v1.json`; Features entitlement panel |
| PostgreSQL authoritative direction and retained SQLite history | Documented | ADR 02; AGENTS; backend/frontend contracts |
| Project BOQ, source-linked costs, WIP release and 103004 reconciliation | Implemented and verified | `projects` journey; project costs capture |

## Outstanding implementation

| Requirement | Status | Next evidence required |
|---|---|---|
| Typed Settings pages for sales/purchases, assets, POS, tax, integrations and administration | Implemented: typed sales terms, asset defaults, communications and category pages; POS/Tax/Integrations/Administration index authoritative module records | `settings`, `comms`; discovery audit |
| Shared shell/register/form consistency and job-based navigation | Implemented and discovery-audited | `design:discovery` 161 routes PASS; route audit; keyboard row links |
| Document template register and dedicated print designer | Implemented as a legacy designer whose save/duplicate/archive actions now synchronise versioned `print-engine.js` formats; full format-first designer replacement remains | `print` journey; `tests/design-print-engine.test.mjs`; `docs/design/evidence/print-output/` |
| Email/WhatsApp communication and delivery workflows | Implemented (simulated delivery) | `comms` journey; channel/template/consent/log evidence |
| Integration configuration, mapping, logs, exceptions, reconciliation and two synthetic external journeys | Implemented (synthetic sources) | `external-sync` journey; external/sync-log captures |
| Business onboarding and implementation assistance | Implemented | `onboarding` journey; implementation guide capture |
| Complete Import and verified round-trips | Implemented | `roundtrip` journey; canonical export/re-parse, opening control, atomic import tests |
| Contextual AI assistance and typed tool-calling workflows | Implemented with deterministic adapter; live inference blocked | `assistant` journey; consent, proposal/confirm/exception and journal evidence |
| External HR/payroll integration | Contract only | Authorized provider/synthetic connector |
| R2 storage adapter and live verification | Provider abstraction + local/R2-shaped adapter tested; live R2 blocked | `tests/storage.test.mjs`; authorized bucket/binding for live lifecycle |
| Cloudflare Workers AI live inference | Blocked | Authorized test Worker/model; representative measured runs |
| Three system-wide acceptance audits | Completed as self-audit: discovery PASS, critical challenge PASS, final acceptance checks PASS | `AUDITS-2026-12-01.md`; route/discovery evidence; refreshed captures |

## External blockers

- Workers AI: no authenticated Cloudflare Worker/deployment authorization or verified free
  allocation in this environment.
- R2: no authorized bucket/binding/credentials.
- PostgreSQL migration/cutover: not authorized; docs only.
- Production prices/statutory packaging/AI data-processing terms: owner/commercial decision.



## Reconciliation increment — 2 December 2026

Implemented and self-verified in this increment:

| Requirement | Status | Evidence |
|---|---|---|
| Commission recognition vs collection earning vs recipient payment vs payroll | Implemented with separate records/fields and capped recoveries | `tests/design-payment-commission.test.mjs`; payroll and payment-lifecycle journeys |
| Return recovery across multiple receipts and invoices | Implemented by allocating the return base proportionally across original eligible invoice/collection records; repeated returns cap at earned amount | payment-commission tests |
| Per-invoice cancellation of a multi-invoice collection commission | Implemented with allocation-level recovery identities and recovered amounts; cancelling one invoice does not block another | payment-commission tests |
| Sales and purchase draft save/reopen/edit/submit | Implemented; commission snapshot computed in draft scope | `draft` journey; invoice/purchase draft tests |
| Collection commission from actual partial/multiple receipt allocations and explicit invoice assignment | Implemented with customer/transaction scope; collection plans defer invoice accrual; unrelated plans/default employees do not earn | payment-commission tests; `payment-lifecycle` journey |
| External-agent commission ownership and recipient payable | Implemented | commission tests; commission register/record |
| FIFO, weighted-average and specific identification in original issue paths | Implemented with item/warehouse/as-of-date pools, quantity-zero revaluations, one chronological layer engine, policy snapshots and correction consistency | `tests/design-costing.test.mjs`; item editor |
| Sales and purchase draft save/reopen/edit/submit | Implemented with commission snapshot in correct scope and no ledger/commission effect before posting | `draft` journey |
| Mixed positive/negative production contributions | Implemented per contribution | `tests/design-recalc-accounting.test.mjs` |
| Independent WIP cost objects including `WIP-GENERAL` and recorded source-line allocations | Implemented with `costObject` primary key, partial source allocations, remaining balances and reversals | `tests/design-wip-recalc.test.mjs`; `wip-release` journey |
| WIP cost reversal dependency guard and effective balances | Reversal refused when released costs would become unsupported; source capacity released only after a valid reversal; every register/reconciliation excludes reversed costs and releases | WIP tests; project/WIP journeys |
| WIP correction event identity | Stable per event, unique per subsequent correction | WIP editor; WIP tests |
| Multi-period asset depreciation with historical policy versions | Implemented in range recalculation and WIP asset correction | asset/WIP tests |
| Scoped correction isolated from unrelated broken streams | Implemented with scope-aware simulation | recalc tests |
| Payment cancellation/logical deletion | Implemented; no physical source splice | payment tests; `payment-lifecycle` journey |
| Payment custom fields and payment-register paging | Implemented | payment register/editor |

Remaining frontend gaps, not silently omitted:

- Form/register customisation beyond implemented payment/invoice/inventory columns and payment
  custom fields: asset, batch, return and party column choosers remain. Asset, batch, return and
  party paging is implemented; other specialist register paging may remain.
- Print design: versioned template designer and retained print journeys exist, but not every
  document type/paper format has separate browser evidence.
- Capability transitions: feature activation/deactivation is tested; cross-capability accounting
  transition browser scenarios remain limited.
- Commission browser evidence covers invoice accrual, customer receipt and cancellation; the
  assignment/customer-scope and partial/multiple collection calculations are retained in unit
  tests, but not every branch has a dedicated browser journey.
- WIP browser evidence now covers a project object, asset release and `WIP-GENERAL`; additional
  custom independent-object UI permutations remain.
- Live FBR/PRA, R2, Workers AI/OpenRouter and PostgreSQL migration/cutover remain externally
  blocked or unauthorized.

## Allocation entitlement and frontend completion — 3 December 2026

| Requirement | Status | Evidence |
|---|---|---|
| One authoritative allocation-level commission entitlement ledger | Implemented: every positive commission owns invoice/payment allocations with entitled, recovered and remaining amounts; accrual, collection, returns, cancellation, payment unallocation, manual clawback and recipient availability read the same ledger | `commission-entitlement.js`; `commissionEntitlementReport()`; 24 commission tests |
| Recovery against one invoice cannot consume another invoice | Implemented: recovery events name exact allocations and are capped by each allocation's remaining entitlement | repeated-return, multi-invoice and multi-receipt tests |
| Repeated partial returns with prior recoveries | Implemented: repeated returns consume only the returned invoice allocations across multiple receipts; prior recoveries and previous cancellations are respected | `tests/design-payment-commission.test.mjs` |
| Multi-invoice collection cancellation | Implemented: one correction identity per invoice allocation; cancelling one invoice leaves the other available | `tests/design-payment-commission.test.mjs` |
| Zero-recovery event identity | Implemented: returns, cancellations and unallocations that find no remaining entitlement record a zero-amount identity, so a retry after recalculation cannot consume the restored amount | commission tests |
| Payment unallocation after returns | Implemented: cancelling a receipt recovers only that payment's allocation remainder; other receipts remain available | `tests/design-payment-commission.test.mjs`; payment-lifecycle journey |
| Recalculation after recovery | Implemented: entitlement cannot be reduced below amounts already recovered; accepted corrections reallocate the remaining entitlement and post the difference | commission tests |
| Manual clawback and recipient payment | Implemented: both use remaining allocation entitlement; recovery records cannot themselves be clawed back; aggregate report has no unallocated recovery | commission tests; payroll journey |
| Effective WIP balances and register displays | Implemented: registers, project summaries, cost/release counts and reconciliation exclude reversed costs/releases and mark retained reversed records | WIP tests; projects/WIP journeys |
| System-wide custom form fields | Implemented for Journal entry, Sales invoice, Purchase bill, Receipt/payment, Party, Item and Cash/bank sub-account with types, required rules, choices, help, versioning, rename history and archive/restore | `tests/design-custom-fields.test.mjs`; `forms` journey |
| Custom register columns | Implemented for invoice, payment, journal, inventory ledger, asset, party, sales/purchase return and batch registers; party/return/batch choosers added in this increment | `registers` and `ledger-columns` journeys |
| Specialist-register pagination | Implemented at 50 rows for invoice, return, payment, party, item, cash/bank, commission, batch, asset, journal, POS and inventory registers | `registers` journey; route audit |
| Print-format management | Partly implemented: the legacy register keeps 17 editable template records, and the new engine owns versioned format IDs, paper rules, frozen snapshots and shell-free output for invoices/bills, POS receipts and journal vouchers. The designer does not yet edit engine formats, and PDF/thermal physical output is unverified | `tests/design-print-formats.test.mjs`; `tests/design-print-engine.test.mjs`; `print` journey; `evidence/print-output/manifest.json` |
| Capability transitions | Implemented: review activation, dependency refusal, accounting-impact refusal, future-effective disable, print disable/restore with retained templates and fulfilment disable/restore with retained deliveries | `features` journey; capability tests |
| Comprehensive business scenarios | Implemented: retained order-to-cash and procure-to-pay journeys combine invoice, stock, receipt/payment, return, commission, cancellation, trial balance and stock-to-ledger reconciliation | `order-to-cash`, `procure-to-pay` and supporting journeys |

### Remaining boundaries, not silently omitted

- Live FBR/PRA connectors: no authorized credentials or server-side adapter; simulated acknowledgements only.
- Live R2 object storage and Workers AI/OpenRouter inference: no authorized bucket/binding or server-side credentials.
- PostgreSQL production migration/cutover: not authorized; no migration, parity, restore or concurrency evidence.
- Custom field definitions, versions and register display preferences are session-only in the design fixture; durable storage and server-side revalidation remain backend work.
- The shared engine has standalone A4/A5/80 mm renderings for a standard invoice, a 60-line invoice, a cancelled invoice, a purchase bill, a POS receipt and a journal voucher (`docs/design/evidence/print-output/`). No PDF file was generated in this environment and physical thermal output is unverified. The other registered document types do not yet have a contextual engine action.
- Independent project-supervisor visual/usability review and owner acceptance are not claimed.

Three complete self-audit cycles were run after the supervisor corrective completion. Each
cycle passed **225 design tests**, **49/49 browser journeys**, the **220-route / 1,320-check** Core
visual audit at 1440/768/390 light/dark, the **102 portal routes** across Core, Studio and Ops,
`npm run check`, plan validation and the capability-catalog check. Results are recorded in `docs/BUILD_STATE.md` and the continuation
handoff.

No row in this register is independent-supervisor or owner acceptance.

## Expanded platform MVP — 3 December 2026

Governing decision: `docs/design/EXPANDED-PLATFORM-2026-12-03.md`; contracts:
`contracts/platform-portals-v1.json`, `contracts/studio-application-v1.schema.json`,
`contracts/publisher-distribution-v1.json`, `contracts/ai-tool-registry-v1.json`.

| Requirement | Status | Evidence |
|---|---|---|
| Binding three-portal target domains | Recorded: Core `app.saven.economicsystems.cc`, Studio/Publisher `studio.saven.economicsystems.cc`, Ops `ops.saven.economicsystems.cc`; current `app.economicsystems.cc`/`ops.economicsystems.cc` retained until authorized migration | `docs/design/DOMAIN-ARCHITECTURE-2026-12-03.md`; `contracts/origins-v1.json` v2; ADR024 |
| Three product portals sharing identity and entitlement | Implemented in preview: Core `/`, Studio `/studio/`, Ops `/operator/`; `/subscriptions/` is an Ops alias | `studio`, `ops` journeys; portal contracts |
| Independent Core, Studio, Publisher, AI and application entitlements | Implemented in fixture; Core and Studio can be held separately or together | `platform-store.js`; `design-studio.test.mjs` |
| Studio-only business without Core or chart of accounts | Implemented and browser-verified for Cedar Workshop | `studio` journey; Studio plan/access page |
| Studio data model, typed fields, relationships, validations and stable identities | Implemented with entities, fields, references, calculated fields, required/unique/min/max rules and versioned definitions. Installed applications execute an immutable release snapshot rather than the mutable development definition | `studio-application-v1.schema.json`; builder; `design-studio.test.mjs`; `design-studio-releases.test.mjs` |
| Studio forms, registers, workflows, permissions, documents and reports | Implemented in the shared design system; registers search/filter/sort/page/export; workflows retain state and history; reports and documents print | `studio` and `studio-core` journeys; `studio.js` |
| Studio runtime operates published applications | Implemented: application home, registers, forms, workflow transitions, logical deletion and retained history | `studio` journey |
| Builder provides data, relationships/child records, form sections, register columns/filters/sort/search, workflow, permission, validation, document formats, typed Core mapping and publish workspaces | Implemented. Core commands expose a payload schema, typed field/reference/child mapping, preview, blockers, result field and validation | `studio`, `studio-ai-app` journeys; `design-business-commands.test.mjs` |
| Publisher library, releases, private grants, official catalogue and distribution history | Implemented for Economic Systems and customer-owned definitions | Publisher page; `design-studio.test.mjs` |
| Installation isolation for two businesses | Implemented: independent record stores and configuration | `design-studio.test.mjs` |
| Controlled upgrade, retained records/configuration, disable/re-enable/uninstall | Implemented with compatibility preview and retained history | `design-studio.test.mjs`; Studio runtime |
| Studio-to-Core canonical commands | Implemented through a 30-command registry with typed payloads, reference resolution, defaults, previews, authorization, source attribution, idempotency, lifecycle checks and result reconciliation. Commands cover invoices, bills, journals, receipts, payments, advances, inventory, WIP, assets, manufacturing planning, payroll drafts, tax-entry preparation, master data, quotations, orders, returns, cancellation, reversal, approvals, communications and reads. The school, construction and dividend apps create linked Core drafts | `studio-core`, `studio-ai-app`, `studio-upgrade` journeys; `contracts/canonical-business-commands-v1.json` v5; `design-business-commands.test.mjs` |
| Core not entitled means financial actions unavailable | Implemented: Core actions disabled and Studio-only boundary explained | `studio` and `studio-core` journeys |
| AI native to Core and Studio, independent of Integrations | Implemented: capability dependency removed; Core tools cover invoices, balances, stock, assets, payroll status, approvals, corrections, journal/reminder proposals, imports, onboarding and exception review; Studio AI produces domain-specific definitions; Ops has no AI interface | `design-studio-ai.test.mjs`; `assistant`, `studio-ai-app`, `studio`, `ops` journeys |
| Ops administers Core and Studio without builder or AI | Implemented: businesses/products, Core entitlements, Studio/apps, AI seats, commercial records, support, recovery, staff, logs | `ops` journey |
| Five representative Studio applications | Implemented as definitions/runtime: recruitment, school fees, construction progress, lease support, shareholder/dividend | Studio application list; seeded records; `studio-core` journey |
| Form-definition and customization architecture | Implemented for 34 Core forms: standard visibility/order/default/required/read-only/conditional/permissions, typed custom fields, references, header/line scope, accounting dimensions, register columns, report exposure, versioning, rename/archive history, preview and restore. The set includes journal, sales invoice, purchase bill, receipt/payment, party, item, cash/bank, asset, project, employee, tax rule, POS profile, payment method, discount rule, sales/purchase return, sales/purchase order, warehouse, batch, WIP cost/release, employment contract, leave request, chart account, advance, tax entry, bill of material, work order, tax authority, account group, payroll run, attendance and commission. Journal, sales invoice and purchase bill editors accept line-level custom fields. Fields marked Show in register render in their register; fields marked Expose in reports appear in Reports → Custom fields | `tests/design-form-definitions.test.mjs`; `tests/design-custom-fields.test.mjs`; `tests/design-custom-registers.test.mjs`; `forms` journey |
| Backend/database and distribution contracts | Documented: schema, immutable release/installation lifecycle, identity/entitlement, AI tools, 30-command canonical registry, Ops boundaries | contracts above; frontend command contract v35, canonical commands v5 and Studio application schema v3 |
| Comprehensive ecosystem acceptance | Browser journeys cover Core-only, Studio-only, combined Core/Studio, unpublished/published/private application, immutable release isolation, upgrade/rollback, disable/re-enable, Studio invoice/journal, Ops, AI-enabled and AI-disabled users, domain-specific AI proposals, a fleet application built entirely through Studio AI and the builder, custom-register columns and the custom-field report | `studio`, `studio-ai-app`, `studio-core`, `ops`, `forms` and retained journeys |


### Supervisor corrective completion — 3 December 2026

The independent supervisor's rejection of `e718112` was treated as the governing corrective
mandate. The following defects were corrected and retained as tests:

| Corrective requirement | Implemented outcome | Retained evidence |
|---|---|---|
| Remove hardcoded Studio accounting behaviour | `runCoreCommand` now builds a typed payload from the command schema and application mapping, resolves parties/items/accounts/references, previews the effect, executes through the shared service, and reconciles by idempotency key and source record | `business-commands.js`; `core-command-service.js`; `design-business-commands.test.mjs`; `studio-core` journey |
| Complete and extend canonical commands | 30 connected commands cover the original ten plus master data, quotations/orders, advances, returns, cancellation, reversal, approvals, communications, manufacturing planning, payroll drafts, tax-entry preparation, inventory transfer, depreciation and reads. Every command has an authoritative rolled-back preview using the same adapter as execution | `contracts/canonical-business-commands-v1.json` v5; command audit; `design-business-commands.test.mjs` |
| Immutable releases and version isolation | Publishing stores a deep-frozen definition and checksum; installations reference a release id; runtime reads the installed snapshot; development edits do not affect installed customers; upgrade/rollback switches snapshots and migrates defaults without deleting records | `design-studio-releases.test.mjs`; `studio.js`; `studio-model.js` |
| Genuine Studio AI | AI produces materially different fleet, clinic, field-service, membership and volunteer blueprints, reuses matching catalogue applications, proposes concrete extensions and applies only private drafts | `design-studio-ai.test.mjs`; `studio-ai-app` journey |
| Application-level UI/UX | Operational application pages no longer expose builder/version/command identifiers; administration is separated; registers use human labels; Core commands show a preview; print/export remain available | `studio-ai-app` journey; dated captures |
| Complete Core form customisation | 34 forms now participate in standard-field layout and custom fields, including returns, orders, warehouses, batches, WIP, HR contracts/leave, chart accounts, advances, tax entries, BOMs and work orders; visible registers expose configured columns | `design-form-definitions.test.mjs`; `design-custom-registers.test.mjs`; `forms` journey |
| Additional application through the builder/AI | Fleet maintenance was generated by Studio AI, extended in the builder, published, installed and operated entirely through the shared runtime | `studio-ai-app` journey |
| Record-level authority | Application roles grant entity/action authority and may be scoped to records the identity owns. Ownership is stamped on creation; lists, edits, transitions and Core actions enforce it. Administrators assign application roles per user inside the installation | `design-studio-automation.test.mjs`; `studio` journey; schema v3 |
| Conditional fields | A field may declare a `field=value` condition. Hidden fields are disabled in the form and are not required or validated until the condition matches | `design-studio-automation.test.mjs`; builder field form |
| Scheduled, event-driven actions and mappings | Scheduled date actions, record-created and transition actions record idempotent application events; outbound external mappings prepare inspectable payloads and retain idempotent export events. No external provider is contacted | `design-studio-automation.test.mjs`; `studio-ai-app` journey; schema v3 |
| Outcome-based verification | Tests assert ledger/stock/asset/WIP/payment/return outcomes, authoritative previews and stale-effect refusal, collective settlement limits, lifecycle locks, migration refusal/mapping, idempotent replay, version isolation, own-record scope, conditional-field validation, automation notifications/retry and integration payloads rather than only route rendering | 221 design tests; 49 browser journeys |


### Final integrity and frontend acceptance correction — 4 December 2026

| Corrective requirement | Implemented outcome | Retained evidence |
|---|---|---|
| Authoritative command previews | Preview executes the same Core adapter inside a rolled-back transaction snapshot, returns its real totals/blockers and hashes the authoritative effect plus registered business state. Execution refuses a stale preview | `design-business-commands.test.mjs`; `core-command-service.js` |
| Transaction value authority | Submission/posting/approval limits use the authoritative gross, settlement, journal, stock value or cost total, not a raw line-price estimate | `design-business-commands.test.mjs`; `core-command-service.js` |
| Collective settlement validation | Multiple allocations to the same document are summed and refused when the total exceeds its outstanding balance | `design-business-commands.test.mjs`; `screens.js` |
| Studio lifecycle locks | Mapped financial fields and their calculated dependencies lock after a Core link; workflow-set changes and logical deletion are refused; the user sees the lock in the form | `design-studio-lifecycle.test.mjs`; `studio-core` journey |
| Release migration integrity | Required fields, types, uniqueness, references, workflow states and assigned roles are validated against existing records. Defaults/value/state mappings are required for incompatible changes; refusal preserves the prior release and data | `design-studio-upgrade.test.mjs`; `studio-upgrade` journey |
| AI through canonical commands | Confirmed journal proposals submit `accounting.journal.prepare` and produce a draft; posting remains a separate Core action | `assistant` journey; `assistant.js` |
| Automation actions | Scheduled/event actions create retained notifications or queue integration payloads, retain failures and attempts and support idempotent retry | `design-studio-automation.test.mjs`; `studio-ai-app` journey |
| Runtime register completion | Configured search fields, filters, sort direction, paging, human-readable reference labels and calculated currency formatting are enforced; application tabs provide direct navigation | `studio-ai-app` journey; application register evidence |
| Authority-aware Studio navigation | Builder, Publisher, Catalogue and AI tabs are hidden or refused when the current identity lacks the relevant authority | `studio` journey; `studio-core` journey |


### Final cross-system integrity correction — 4 December 2026

| Corrective requirement | Implemented outcome | Retained evidence |
|---|---|---|
| Multiple allocations on cancellation | Native and canonical invoice cancellation share one release helper that sums every allocation on every settlement, removes all matching allocations and restores the full unallocated amount | `design-business-commands.test.mjs`; `lifecycle` journey |
| Core-linked deletion protection | Logical deletion is refused whenever a record has a Core output link or retained `coreLinks` entry, irrespective of ordinary register visibility | `design-studio-lifecycle.test.mjs` |
| Seeded relationship integrity | Seeded definitions, releases, records, required/reference/choice values, workflow states and Core output links are validated for every installation; the dangling seeded invoice/receipt links were removed | `design-studio-integrity.test.mjs` |
| Migration financial protection | Migration cannot change mapped financial fields or calculated dependencies on a Core-linked record; refusal preserves the installed release and data | `design-studio-lifecycle.test.mjs`; `studio-upgrade` journey |
| Confirmed preview binding | Studio execution requires the preview the user reviewed; changing state requires a fresh preview. Previews retain no document, sequence, audit or business-state effect | `design-business-commands.test.mjs`; `studio-core` journey |
| Genuine posting in tests | Accounting acceptance now submits and approves documents through the shared approval workflow instead of setting posted state directly | `design-business-commands.test.mjs`; `design-studio-lifecycle.test.mjs` |
| Shared approval decision | Native and canonical approval paths use one decision function with the same assignment, limit, self-approval, stage and posting logic | `screens.js`; `design-business-commands.test.mjs` |
| Operational reporting | Declarative application reports support field, related-record aggregate and variance columns. Seeded school fee, construction, lease, shareholder and recruitment reports provide operational totals | `studio-core` journey; school report evidence; schema v4 |

Remaining boundaries, not silently omitted:

- Production PostgreSQL enforcement, durable Studio definitions/installations/records, object
  storage, scheduled jobs, migration/rollback and concurrency evidence are not implemented by this
  frontend fixture.
- Live FBR/PRA, R2, Workers AI/OpenRouter and paid inference remain blocked/unauthorized.
- Form layouts and typed custom fields are wired into 34 Core forms, with line-level fields for
  Journal, Sales invoice and Purchase bill. Definitions are session-only in the fixture; the
  backend must persist, version and revalidate them. Other line editors do not yet expose typed
  line custom fields. Many-to-many Studio relationships require an explicit join entity; the
  single-reference builder refuses them rather than creating a misleading link.
- Representative applications use seeded records and deterministic AI; they are not a production
  application-hosting service.
- Studio pricing, application-seat packaging and publication terms remain owner commercial
  decisions.
- Independent project-supervisor review and owner acceptance are not claimed.

## Next action

Hand over the 3 December increment for independent project-supervisor review and owner
acceptance. The external blockers above remain owner/authority decisions; they do not
authorize destructive removal of retained scope or historical records.
Do not treat any row as owner or independent acceptance.

## Business intelligence and dashboard increment — 4 December 2026

Status: implemented frontend fixture, self-verified; not production persistence or independent
acceptance.

| Requirement | Status | Evidence |
|---|---|---|
| Business Overview destinations (Overview, Standard, My dashboards, Designer) | Implemented | `dashboards` journey; route audit |
| 16 default dashboards with executive, financial, working-capital, operational, people and controls coverage | Implemented | `design-dashboards.test.mjs`; 68 dated captures |
| Posted-journal reconciliation for revenue, profit, cash, tax, assets, inventory and position | Implemented | Dashboard tests; Trial balance source |
| Invoice, stock, asset, project, payroll, commission, POS, tax and approval datasets | Implemented from authoritative fixture registers | Dashboard tests; source modules |
| Period-end historical filtering and comparison honesty | Implemented for documents, stock, assets, projects and POS | Historical-period test; header meta |
| Permissions and field redaction | Implemented for dashboard categories and sensitive fields; backend row scope documented | Dashboard access test; `access`/`cashier` journeys |
| Functional designer with create, duplicate, add, resize, reorder, save, share, restore and delete | Implemented (session persistence) | `dashboards` journey |
| Shared visualization primitives across Core and Studio | Implemented in `dash-ui.js`; Studio application dashboards use the same system | Studio dashboard test/journey |
| Ops premium overview without customer ledger or AI | Implemented | `ops` journey; dated captures |
| Metric contracts and backend handover | Documented | `DASHBOARD-SYSTEM-2026-12-04.md`; Studio handover |
| Responsive light/dark evidence | Captured and inspected | 68 captures; route audit 1440/768/390 |

Boundaries retained:

- Personal dashboard persistence, cross-user sharing and durable definitions are session-only.
- Historical open-item balances use retained current balances; production must reconstruct as-at
  balances from allocations and corrections.
- Studio application dashboards use the first configured report and a standard application layout;
  a full per-application layout editor is not implemented.
- No production PostgreSQL enforcement, live authority, paid inference, customer activation or
  independent acceptance is claimed.

Implementation commit: `1c6f1e3` on `opencode/design-theme-v1` (pushed). Final regression passed;
hand over for independent supervisor visual and functional review. The exact hash is recorded in
`CONTEXT_HANDOFF.md` and `BUILD_STATE.md`.
