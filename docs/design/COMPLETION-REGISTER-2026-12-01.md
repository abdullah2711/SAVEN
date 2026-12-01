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

## Next action

Commit and push the verified frontend increment, update the checkpoint with the commit
hash, and hand over for independent project-supervisor review and owner acceptance. Do not
treat any row as owner or independent acceptance.
