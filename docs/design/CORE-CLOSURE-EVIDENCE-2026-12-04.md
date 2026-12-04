# Core closure evidence — 4 December 2026

Status: **honest implementation and verification record for the 4 December owner mandate.**
This is not independent acceptance, production readiness or a claim that the entire mandate is
complete. It records what changed, how it was verified and what remains.

## 1. Baseline and implemented head

| Item | Value |
|---|---|
| Independent-review baseline | `1974bac` (dashboard implementation `1c6f1e3`) |
| Mandate merge before this increment | `1f9d9a5` |
| Working branch | `opencode/design-theme-v1` |
| Implementation commit | Recorded by `git log -1` after the code commit; documentation follows in a checkpoint commit |
| Governing documents | `SAVEN_Core_First_Authoritative_Engine_and_Integration_Mandate.md`, `...-Addendum.md`, `docs/ENGINEERING-STANDARDS.md`, `docs/design/TRANSACTION-LIFECYCLE-2026-12-02.md` |

## 2. Release-blocking controls implemented

### 2.1 Authorization (GATE-AUTH / SVC-01)

- Added one central `authorize()`/`requireAuthorized()` decision in `access-store.js` with
  page/action, capability, page enablement, role, explicit denial, resource scope, field and
  amount checks; denials are retained in `AUTH_DENIALS` with actor, page, action, resource,
  reason and time.
- Added `write-guard.js`: every business form submission and every classified mutation button
  (journal, invoice, payment, payroll, tax, order, manufacturing, asset, import, period close,
  print format) is evaluated in the capture phase. A denial stops the event before the handler,
  shows the reason and leaves the transaction stores unchanged.
- Auditor/read-only roles now cannot cancel journals, approve invoices, post payroll, save tax
  entries, confirm imports, edit print formats or create records through a non-existent code.
- `document.cancel` permission is derived from the target kind; `approval.decide` uses a real
  page action; `communication.send` requires a write permission; `search.read` no longer grants
  journal-only or all-record access and filters each result type by its own page permission and
  resource scope.
- Core command authority now follows the **envelope identity**, not the browser selector; the
  membership must match the identity/business; disabled/foreign Studio installations and
  mismatched releases are refused; authority is rechecked before idempotent replay; reads are
  never served from the idempotency cache.
- Write commands denied at the service layer append a denial to the command audit and do not
  change business state.
- Ops entitlement/seat changes and operator workflow status changes require a named platform
  identity with MFA and an active platform-business membership. Studio release publication now
  requires Publisher authority, not Builder authority.

### 2.2 Navigation (GATE-NAV / UX-01)

- Module expansion is an attribute-only operation: it does not navigate, rerender the workspace,
  reset page or rail scroll, or discard unsaved DOM state.
- Multiple modules can remain expanded; the routed module is added without collapsing user
  choices, and an explicit user collapse is respected by later navigation.
- Expansion, rail collapse and rail scroll persist in session storage.
- Collapsed rail shows icons only: carets, labels and expanded-only elements are removed; active
  module is marked in both themes; every module and portal destination has a tooltip/accessible
  name and a distinct glyph.
- Portal navigation emits `.nav-text` wrappers, distinct icons, `aria-current` and accessible
  names. The duplicate Ops in-page module strip was removed; dashboard sub-tabs that duplicated
  the rail were removed.
- Mobile drawer has a close control, scrim, Escape handling, focus return, `aria-expanded`/
  `aria-controls` and restored labels/carets.
- Page navigation moves focus to the page heading; other full renders restore the focused nav key.

### 2.3 Printing (GATE-PRINT / UX-06)

- Added `print-engine.js`: stable format IDs, versioned format bodies, document types, audience,
  paper/orientation/margins, frozen snapshots, format resolution with explicit failure (no silent
  application-page fallback), standalone HTML, `@page` rules, shell exclusion, status banners,
  tax/custom/bank/terms blocks, field restrictions and retained output records.
- Added `print.css` and paper-size styles; the printed document is a standalone sheet, not the
  application shell.
- Sales invoice/purchase bill standard printing, POS receipt and journal internal voucher now use
  the engine with a format picker and live preview iframe. Authority FBR/PRA formats keep the
  truthful simulated-acknowledgement renderer and never fabricate QR/references.
- Frozen snapshots retain historical party, lines, totals and values after the live record changes.
- Generated six standalone document artefacts under `docs/design/evidence/print-output/`
  (standard invoice, 60-line invoice, cancelled invoice, purchase bill, 80 mm thermal receipt,
  journal voucher) with a manifest recording format version, paper rule, shell exclusion and the
  explicit boundary that PDF generation was not performed in this environment.

### 2.4 Dashboard correction (GATE-DASH)

Implemented at the shared data layer:

- Posted-only sales/purchases and open AR/AP; drafts/cancelled documents no longer enter revenue,
  ageing or receivables.
- As-at ageing at the selected period end, not today.
- Payroll: only runs at/before the selected period; no future fallback; eligible runs aggregate;
  paid/approved runs are distinguished; payroll liabilities and as-at headcount added.
- Commissions read the canonical allocation summary (`commissionSummary`), including paid amount.
- Position classification uses configured account metadata (`current`, `nonCurrent`, `contra`,
  `cash`, `cogs`, `revenue`, `otherIncome`, `wip`) rather than code prefixes/group guesses;
  current + non-current reconciles to total assets and liabilities; non-current liabilities are
  no longer hardcoded to zero.
- Composition is a signed bridge table, not a donut that silently drops negative contra balances.
- Inventory separates physical inventory from manufacturing/project WIP; signed values are kept.
- Assets use canonical movement names/functions with as-at support (`cost correction`,
  `depreciation correction`, signed revaluation, impairment reversal); register, dashboard and GL
  share the same arithmetic; disposals are excluded after disposal.
- Manufacturing production cost reads `totalCost`/`costTotal`, filters period/status and reports
  period rows.
- Internal cash transfers are excluded from external receipts/payments and reported separately;
  the opening balance is derived independently and daily receipt/payment series are period-bounded.
- Project revenue is allocated by invoice line/dimension, not duplicated across every project on
  the header.
- Spreadsheet COGS uses configured `cogs` metadata; other income is separate; discounts handle the
  stored percentage form; approval/import/statutory exceptions use their actual statuses.
- Cache keys include user, field policy, visible capabilities and the business state fingerprint.
- `snapshot()` is authorization-filtered: payroll/commission, customer/supplier, tax and control
  datasets are removed when the current role cannot view them.
- Dashboard export/print controls are only rendered and executed with export authority.

### 2.5 Studio runtime (DASH-17, EXT-05)

- A valid application with no reports, an empty report list or a missing report no longer throws;
  the dashboard shows an honest empty-report panel.
- Workflow terminality is derived from configured transitions (`isTerminalState`), not English
  state-name regexes. Master-data records are not counted as workflow items.
- Related-record report aggregates respect child-entity access and show `Restricted` instead of a
  silent zero; totals do not add restricted cells.
- The application schema command enum is synchronised with the 30 canonical command ids.

### 2.6 Command/read contracts (EXT-01…EXT-04)

Improved but not complete: envelope identity/membership validation, source-installation
validation, fail-closed authorizer, authorize-before-preview, denial audit, replay-after-authority,
fresh read commands, target-kind cancellation permission, supported approval permission, and
per-type search authorization.

## 3. Verification cycles

The mandate requires three genuinely different cycles. They were run in this order after the last
correction; each used different data/roles/failure paths rather than repeating one suite.

### Cycle 1 — Discovery and correction

- New `tests/design-core-closure.test.mjs` (9 tests): auditor denial matrix, owner positive
  control, no business-state change on denial, envelope-vs-browser identity, forged membership,
  unknown identity, disabled Studio source, fresh reads, corrected permissions, no-report Studio,
  workflow terminality.
- New `tests/design-dashboard-corrections.test.mjs` (8 tests): payroll future fallback, position
  reconciliation, draft exclusion, cash transfer exclusion, WIP separation, asset movement/as-at,
  multi-project line allocation, manufacturing period cost.
- New `tests/design-print-engine.test.mjs` (6 tests): format resolution, shell exclusion, paper/
  orientation/status, purchase semantics, frozen snapshot, journal/report output.

### Cycle 2 — Adversarial challenge

- New browser `authorization` journey creates a real pending invoice as owner, switches to the
  auditor and attempts approval, journal cancellation and a non-existent-code item creation. All
  are refused, the invoice stays pending, the journal stays posted and the item is absent.
- Adversarial probes executed during the work: forged membership, unknown identity, disabled
  installation, command replay, read freshness, `locations` scope fail-closed, auditor mutation
  paths, physical inventory vs WIP, internal transfer vs external cash flow and multi-project
  double counting.
- Navigation adversarial checks: collapsed rail/expanded rail, mobile drawer, Escape, focus,
  scroll preservation, multi-expand, same-named pages in two modules and refresh persistence.

### Cycle 3 — Clean-state acceptance

Commands and results at the implemented head:

| Check | Result |
|---|---|
| `npm run design:test` | **254 tests / 254 pass / 0 fail** (32 files) |
| `npm run design:browser` | **53 scenarios / 53 pass** (Core, Studio, Ops, mobile, light/dark, authorization, sidebar, printing) |
| `npm run design:audit` | **220 business routes / 1,320 checks; 102 portal routes; 0 failures** at 1440/768/390, light/dark |
| `npm run check` | **PASS: 210 JavaScript files parsed; package manifest valid; capability runtime matches contract** |
| `python3 tools/validate_plan.py` | **PASS: 269 unique specified requirements, 20 families, dependencies, scope, references and local links** |
| `node tools/design-print-output.mjs` | **6 standalone document renderings**, shell-free, manifest recorded |
| `npm run design:audit` evidence capture | existing 68 dashboard captures remain; not re-captured after every data fix |

## 4. Remaining boundaries (not claimed complete)

- The print engine is wired to sales invoices, purchase bills, POS receipts and journal vouchers.
  The full addendum list (quotations, orders, GRNs/GDNs, transfers, adjustments, payslips,
  payroll registers, production, material consumption, asset acquisitions/disposals, every report)
  is registered but not all have a contextual engine action. The legacy template designer and the
  new format register are still two surfaces; consolidating them is the next print task.
- No PDF file was generated in this environment (no Chromium/print-to-PDF tool). The retained
  artefacts are governed HTML and browser renderings, explicitly labelled as such. Real PDF and
  physical printer verification remain required.
- Dashboard resource scope is still page/permission-level for several aggregates; warehouse/item/
  customer/employee scoping and per-component export authorization are not complete. The designer
  is not yet the full searchable visual metric builder required by DASH-18/19.
- Cash/AR/AP historical reconstruction still depends on the retained allocation model; cancelled
  payments do not yet expose a fully dated allocation event ledger. The canonical cash-flow report
  now excludes internal transfers from gross receipts/payments.
- The command catalogue still lacks posting, fulfilment, POS, payroll lifecycle, commissions,
  settings, import, access and statutory commands. Read contracts remain page functions plus two
  read commands, not a complete typed read catalogue.
- The operator identity model is a named-membership guard, not a full operator role/scope model.
- PostgreSQL persistence, server-side authorization, durable idempotency/outbox/inbox, migrations,
  cutover and production evidence remain backend work under separate authorization.
- Independent supervisor review and owner acceptance are not claimed.

## 5. Exact next action

Consolidate the print designer and format register onto `print-engine.js`, then add contextual
print actions and engine renderers for every document type in the addendum; add resource-scope
and component-export tests for the corrected dashboards; then extend the command/read catalogue
and complete the PostgreSQL handover before requesting independent review.
