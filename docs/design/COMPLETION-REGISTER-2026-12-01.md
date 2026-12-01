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
| Typed Settings pages for sales/purchases, assets, POS, tax, integrations and administration | Implemented for sales terms and asset defaults; POS/Tax/Integrations/Administration are dedicated status/index pages | Deeper typed controls/mapping/communication settings |
| Shared shell/register/form consistency and job-based navigation | Partial | Full interaction review; keyboard/touch/mobile |
| Document template register and dedicated print designer | Partial — existing print page/previews | Designer, versions, A4/receipt, conditional fields, page fit |
| Email/WhatsApp communication and delivery workflows | Not implemented | Provider configuration, templates, consent, status, failure |
| Integration configuration, mapping, logs, exceptions, reconciliation and two synthetic external journeys | Partial — statutory connectors and overview | Mapping UI, execution log, exception queue, reconciliation, synthetic sources |
| Business onboarding and implementation assistance | Not implemented | Guided activity/config proposal, readiness checklist |
| Complete Import and verified round-trips | Partial — import module/templates/history | Canonical schema round-trip, opening balances, invalid rows, atomic commit |
| Contextual AI assistance and typed tool-calling workflows | Partial — contracts/edge assistant only | Proposal/preview/confirm/exception journeys with deterministic adapter |
| External HR/payroll integration | Contract only | Authorized provider/synthetic connector |
| R2 storage adapter and live verification | Local adapter only; blocked | Authorized bucket; adapter tests; synthetic file lifecycle |
| Cloudflare Workers AI live inference | Blocked | Authorized test Worker/model; representative measured runs |
| Three system-wide acceptance audits | Not started | Discovery, critical challenge, final acceptance |

## External blockers

- Workers AI: no authenticated Cloudflare Worker/deployment authorization or verified free
  allocation in this environment.
- R2: no authorized bucket/binding/credentials.
- PostgreSQL migration/cutover: not authorized; docs only.
- Production prices/statutory packaging/AI data-processing terms: owner/commercial decision.

## Next action

Commit the verified project BOQ/WIP increment, then implement typed Settings controls and
the shared shell/register/form consistency. Continue through the remaining register; do not
treat any row as final acceptance.
