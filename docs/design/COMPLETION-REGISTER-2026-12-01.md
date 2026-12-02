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

Three complete self-audit cycles were run after the final correction: 142 design tests, all 41
browser journeys, and the 219-route/1,314-check visual audit at 1440/768/390 light/dark all passed
in each cycle.

No row in this register is independent-supervisor or owner acceptance.

## Next action

Implementation commit `1c7f741` is superseded by the 2 December increments. The current
implementation commit is `a7709c5`, pushed to `origin/opencode/design-theme-v1`. Hand over for independent project-supervisor review and owner acceptance.
Do not treat any row as owner or independent acceptance.
