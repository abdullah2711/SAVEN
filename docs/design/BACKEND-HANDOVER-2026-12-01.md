# Frontend and backend responsibility handover — 1 December 2026

Status: design-build handover. The frontend runs on session fixtures. Nothing in this
document authorizes a production migration, deployment, external message, model call or
statutory submission. It states what the frontend demonstrates and what an authoritative
backend must enforce independently.

## 1. Boundary

- The browser holds synthetic session state. Reloading resets it and never proves durable
  persistence.
- The browser access model is a usability simulation, not a security boundary. Every server
  command must recompute identity, membership, company, page/action/resource/field scope,
  limits, approval, lifecycle and period state.
- Posted financial information is immutable. Corrections are linked cancellations, returns,
  reversals or replacement documents; they never overwrite history.
- All financial arithmetic is decimal, balanced and atomic. Related accounting, stock,
  settlement and evidence effects commit together or not at all.
- The frontend never computes a second authoritative balance. Registers, ageing, statements,
  WIP, payroll liabilities and statutory reconciliation read authoritative records.

## 2. Common command envelope

Trusted at the gateway: installation, tenant, company, actor, session, permission epoch,
owner generation, expiry, audience and nonce.

Client input: command version, typed payload, idempotency key, expected record version,
preview digest, evidence version and correlation id.

Every command revalidates the exact preview, record/policy/evidence versions, period,
resources and idempotency before commit. Duplicate identical retries return the original
result. Unknown outcomes are reconciled before retry.

## 3. Module responsibilities

| Area | Frontend demonstration | Authoritative backend obligations | Key retained evidence |
|---|---|---|---|
| Accounting/journals | Journal register, editor, posting, reversal, trial balance and ledger | Company-scoped balanced journal, period lock, account active/control rules, idempotency, immutable posted lines, linked corrections, dimensions | Journal id/version, actor, source, correlation, posted lines, reversal links |
| Sales/purchases/payments | Draft → post, returns, allocations, receipts/payments, advances, ageing | Party/resource scope, price/tax recomputation, stock/COGS effects, settlement allocation, credit limit, approval, period | Document versions, journal links, stock movements, allocation trail |
| Inventory | Items, warehouses, entries, balances, batches, stock ledger | Event-date quantities/cost, valuation policy, negative-stock policy, batch/serial ownership, transfer/count/adjustment rules | Movement id, source, batch, cost layer, reversal link |
| Manufacturing | BOM, work orders, material issue, completion, scrap, WIP | Component availability, WIP account, labour/overhead absorption, scrap treatment, no duplicate capitalization | Order version, issue/completion links, WIP reconciliation |
| Assets | Register, acquisition, depreciation, revaluation, impairment, transfer, disposal | Years-to-months conversion, component bases, one run per period, linked journals, custody, no period double-run | Movement/run id, component detail, journal and NBV reconciliation |
| Payroll | Employees, structures, attendance, runs, payslips, commissions, employer contributions, liabilities, remittances | Confidential field scopes, gross-to-net, statutory rules, approval, employer liability posting, remittance settlement, net-pay liability | Run version, employee results, approval, journal links, remittance references |
| Projects | BOQ, source-linked costs, WIP, release | Dedicated project WIP control, unique source capitalization, release not exceeding project WIP, no fictitious inventory output | Cost source reference, journal link, release reason, WIP reconciliation |
| Tax/statutory | Rules, authorities, entries, FBR/PRA setup, submissions, registers, exceptions, reconciliation | Independent authority adapters, credentials, payload versions, retries, official references/QR only from authority, no duplicate accounting effects | Attempt/payload snapshot, response, official reference, user, correlation |
| Import | Typed templates, mapping, validation, preview, atomic commit, history, opening control, canonical round-trip | File/virus inspection where required, row validation against authoritative masters, source signature, one numbered batch, atomic apply, created references | Batch, mapping, row results, errors, references, user, timestamp |
| Capabilities/settings | Catalogue, presets, dependencies, effective dates, typed defaults, category pages | Entitlement + capability + permission are separate; versioned configuration; no rewrite of posted history; server-side defaults | Configuration version, actor, reason, effective date, prior state |
| Print | Versioned template designer, default per document, paper/fields, live preview | Immutable template version references on historical output; letterhead/branding; truthful statutory status; no fabricated QR | Template/version, document link, print audit |
| Communications | Channel config, consent, templates, compose, delivery log, retry | Secret store, consent/suppression, entitlement, rate limits, provider callbacks, bounce/complaint handling, idempotency | Attempt, provider id, status, consent version, correlation |
| External integrations | Sources, mapping, staged validation, append-only runs, exceptions, reconciliation | Secret retrieval, mapping versions, source-id idempotency, validation, rate limits, retained outcomes, no implicit posting | Run, outcome, exception, resolution, reconciliation |
| Assistant | Consent, scoped answers/citations, typed proposals, confirmation, exceptions, usage | Server-side context assembly, identity/field checks, consent, budget reservation, typed response validation, proposal store, fresh confirmation checks | Run, tool call, citations, proposal, confirmation, outcome, refusal |
| Access/administration | Users, roles, resource scope, field restrictions, effective access, audit/export | Independent authorization, step-up where required, append-only audit, scoped export, no owner-role acquisition by naming a custom role | Access version, permission epoch, audit event, export evidence |
| Operator/commercial | Separate origins, applications, subscriptions, entitlements, provisioning states | Separate commercial/operator authority, no business-ledger mixing, named/time-scoped grants, durable provisioning saga | Operator action, grant, application, subscription, provisioning events |

## 4. Storage and database

- PostgreSQL is the adopted authoritative database architecture under the 1 December 2026
  amendment. Existing SQLite development fixtures, historical data, offline-companion work
  and tests are retained.
- No production migration, cutover, backend reconstruction or decommissioning is authorized
  by the frontend assignment. Migration requires independent parity, restore/reconciliation
  and explicit owner authorization.
- Object storage uses a provider abstraction. The local adapter and file inspection tests are
  implemented; live R2 verification is blocked on an authorized bucket/binding/credentials.
- AI inference is behind a replaceable provider contract. The frontend uses a deterministic
  local adapter. Live Workers AI is blocked on an authenticated Worker/model or verified free
  allocation; OpenRouter is blocked on server-side credentials.

## 5. Verification and release gates

- Functional, accounting, engineering, visual, usability and integration gates are separate.
  Passing one does not compensate for another.
- Evidence: `npm run design:test`, `npm run check`, `npm run design:browser`,
  `npm run design:audit`, `npm run design:evidence`, print/statutory evidence, plan validation
  and native tests. Counts and dates are recorded in `docs/BUILD_STATE.md`.
- A deadline, rendered page or passing suite is not release evidence. External blockers are
  recorded in `docs/design/AMENDMENT-BLOCKERS-2026-12-01.md`.
- Independent project-supervisor review and owner acceptance follow the frontend submission;
  neither is claimed here.
