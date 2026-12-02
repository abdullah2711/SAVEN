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
| Document template register and dedicated print designer | Implemented and verified | `print` journey; print register/designer captures; version history |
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
| Print-format management | Implemented: 17 versioned templates, A4/A5/80 mm, orientation, fields, header/footer, default per document, duplicate and logical archive; live preview never fabricates an official QR/reference | `tests/design-print-formats.test.mjs`; `print` journey |
| Capability transitions | Implemented: review activation, dependency refusal, accounting-impact refusal, future-effective disable, print disable/restore with retained templates and fulfilment disable/restore with retained deliveries | `features` journey; capability tests |
| Comprehensive business scenarios | Implemented: retained order-to-cash and procure-to-pay journeys combine invoice, stock, receipt/payment, return, commission, cancellation, trial balance and stock-to-ledger reconciliation | `order-to-cash`, `procure-to-pay` and supporting journeys |

### Remaining boundaries, not silently omitted

- Live FBR/PRA connectors: no authorized credentials or server-side adapter; simulated acknowledgements only.
- Live R2 object storage and Workers AI/OpenRouter inference: no authorized bucket/binding or server-side credentials.
- PostgreSQL production migration/cutover: not authorized; no migration, parity, restore or concurrency evidence.
- Custom field definitions, versions and register display preferences are session-only in the design fixture; durable storage and server-side revalidation remain backend work.
- Representative print formats are browser-verified (A4 invoice, A5 purchase bill, 80 mm receipt, internal journal). The remaining document types have registered templates but not a dedicated browser capture each.
- Independent project-supervisor visual/usability review and owner acceptance are not claimed.

Three complete self-audit cycles were run after the final correction. Each cycle passed **162
design tests**, **44/44 browser journeys**, the **219-route / 1,314-check** visual audit at
1440/768/390 light/dark, the **72 portal routes**, `npm run check`, plan validation and the
capability-catalog check. Results are recorded in `docs/BUILD_STATE.md` and the continuation
handoff.

No row in this register is independent-supervisor or owner acceptance.

## Next action

Hand over the 3 December increment for independent project-supervisor review and owner
acceptance. The external blockers above remain owner/authority decisions; they do not
authorize destructive removal of retained scope or historical records.
Do not treat any row as owner or independent acceptance.
