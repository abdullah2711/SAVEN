# Core completion evidence — 5 December 2026

Status: implementation and verification record for the owner mandate of 5 December 2026. It records
what was corrected, how it was challenged and what remains. It is not independent acceptance and it
does not claim production readiness.

## 1. Baseline and head

| Item | Value |
|---|---|
| Previous checkpoint | `2812c09`; accent removal `64d77d9` |
| Branch | `opencode/design-theme-v1` |
| Implementation commit | `ce0cade` (core document/print/authorization increment), `1d6d1ed` (report printing) and `017c079` (historical settlement history), `9647ffd` (settlement/reconciliation foundation) and `5361341` (immutable lifecycle and policy snapshots) and `8e5dd64` (effective-dated history and policy finalization) and `f8ca95f` (allocation identity authority and lifecycle rollback) and `c49494e` (populated replay, preview immutability, dated WIP/batches, POS print) and `fa78f50` (journal/WIP/POS/batch corrections) and `bbbd92e` (backdated WIP over-allocation, batch subsequent-timeline, canonical native WIP forms); this documentation checkpoint follows |
| Governing register | `docs/design/CORE-COMPLETION-REGISTER-2026-12-05.md` |
| Governing direction | Owner mandate of 5 December 2026; `AGENTS.md`; engineering standards |

## 2. Defects discovered and corrected in this increment

### Cycle 1 — Engineering and functional audit

Inspected actual browser behaviour rather than trusting prior completion claims. Confirmed defects:

1. **Journal print icon was not a print action.** `data-ac="print"` fell through the accounting
   switch to the "Accounting workflow contract" dialog. Corrected by routing it to the shared print
   engine with a journal snapshot. Browser-verified: the dialog is a print preview, not the contract
   dialog.
2. **Journal vouchers had sales-style columns.** The engine's journal format used quantity/rate.
   Corrected to debit/credit columns and totals; regression test added.
3. **Invoice print omitted discounts.** `buildInvoiceSnapshot` set discount to zero and taxed the
   undiscounted gross. Corrected to evaluate stored percentage/fixed discounts, net after discount,
   tax on the net and the discounted total. Regression test verifies 100 − 10% → net 90, tax 9,
   total 99.
4. **Advance, payment, ledger, ageing, trial, order, asset, payroll and tax print actions printed
   the application page.** Replaced with governed snapshots and the shared dialog. Browser
   `document-actions` journey verifies journal, advance, asset, payslip and order output contains no
   shell.
5. **The legacy print designer did not affect actual output.** Saving, duplicating and archiving now
   synchronises the template into the versioned engine format store; engine output consumes those
   formats. The designer screen itself remains legacy.
6. **Service-level authorization was missing.** Direct calls to journal update/cancel/delete/
   reverse/duplicate, payment cancel/delete, payroll/commission/leave actions and import commit
   could bypass the UI guard. All now recheck the exact page/action; refusals leave state unchanged.
7. **Invoice cancel/delete lacked a service check.** They now check the target document kind and
   page authority.

### Cycle 2 — Accounting and systems-logic audit

Adversarial, independent-oracle checks:

- A read-only auditor calling journal service functions directly is refused; the journal remains
  posted and the business-state fingerprint is unchanged.
- The auditor cannot cancel/delete a payment or commit an import through the service layer.
- The browser `authorization` journey still creates a pending invoice as owner, switches to the
  auditor and attempts approval, journal cancellation and item creation through a non-existent
  code. All are refused; the invoice stays pending, the journal stays posted, the item is absent and
  denials are audited.
- Discounted invoice printing uses authoritative document totals and reconciles quantity, rate,
  discount, net, tax and total.
- The frozen print snapshot retains original party, lines and values after the live document is
  changed.
- A shared `settlement-events.js` owns immutable dated allocations, returns and advance applications. Release and deletion are separate dated lifecycle evidence; original events are never mutated. Projection is idempotent through stable source keys. Cancelling one invoice releases only that invoice's allocations within a multi-invoice settlement. Advance applications count in historical invoice settlement. `paidFor`, `returnedFor`, `advanceOpen` and ageing read the ledger rather than live arrays.
- `settlementReconciliation()` reports control balance, scoped open documents, unallocated receipts/payments, expected control and unexplained difference separately for AR and AP.
- `invoice-math.js` is the single calculation for quantity, discount, net, tax and gross in editors, posting, registers and printing. Documents capture their applicable `taxAfterDiscount` policy at creation/posting; printing and historical reads use the captured policy, not the current setting.
- Printing is an exact page action: `openPrintDialog` authorizes `print` against the document's module/page, and role grants include print without granting edit.
- `business-events.js` appends versioned command/settlement events to the transaction-registered outbox, including denied commands and release/deletion events.
- Internal cash transfers remain excluded from external receipts/payments and the independently
  derived opening; WIP remains separate from physical inventory; payroll never falls back to a
  future run; project revenue is line-allocated (4 Dec regression suite retained and rerun).
- Studio no-report rendering, workflow terminality and related-aggregate restriction remain covered.

### Cycle 3 — Professional acceptance audit

Clean-state verification at the implemented head:

| Check | Result |
|---|---|
| `npm run design:test` | **288 tests / 288 pass / 0 fail** (37 files) |
| `npm run design:browser` | **54/54 journeys pass** (Core, Studio, Ops, mobile, light/dark, print, document actions, authorization, sidebar) |
| `npm run design:audit` | **220 business routes / 1,320 checks; 102 portal routes; 0 failures** at 1440/768/390, light/dark |
| `npm run check` | **PASS: 210 JavaScript files parsed; package manifest valid; capability runtime matches contract** |
| `python3 tools/validate_plan.py` | **PASS: 269 unique specified requirements, 20 families, dependencies, scope, references and local links** |
| `node tools/design-print-output.mjs` | **10 standalone governed document renderings**, all shell-free |
| Reports print | Profit or loss and financial position print through the shared engine; browser-probed preview contains no application shell |
| Print evidence | `docs/design/evidence/print-output/manifest.json` |

Browser checks specifically exercised:

- Journal editor print icon → print dialog containing a document iframe, not a workflow dialog.
- Journal more-actions menu opens with lifecycle-valid actions.
- Advance voucher opens its original record and prints.
- Asset, payslip and sales-order records print.
- Invoice standard print uses the engine; authority formats remain truthful.
- Print output contains no `.shell`, sidebar, buttons or design notice.

## 3. Retained evidence

- Unit/regression: `tests/design-core-closure.test.mjs` (11), `design-dashboard-corrections.test.mjs`
  (8), `design-print-engine.test.mjs` (8), plus the retained 4 December suites.
- Browser: `tools/design-regression.mjs`, scenarios `document-actions`, `authorization`, `sidebar`,
  `print`, `invoice`, `payroll`, `assets`, `dashboards`, `studio-dashboards`, `stock`, `order-to-cash`,
  `procure-to-pay`.
- Print: `docs/design/evidence/print-output/` with HTML, PNG renderings and a manifest recording
  format ID/version, paper rule, line count and shell exclusion.
- Registers: `CORE-COMPLETION-REGISTER-2026-12-05.md` and the retained 4 December registers.

## 4. Honest boundaries

- Not every printable document type has a contextual action; receipts/payments, production/material
  consumption, disposal/movement, payroll register and some reports still need direct wiring.
- The legacy designer screen remains, although it now writes the engine format store.
- No PDF was generated in this environment; PNGs are browser renderings of the standalone HTML, not
  screenshots of the application. Physical thermal output is unverified.
- The command/read/event catalogue remains incomplete; no generated conformance test exists for
  every command/read.
- Historical AR/AP still relies on the retained allocation model; a fully dated allocation event
  ledger remains.
- Dashboard resource scope and the full declarative designer are deferred by the 5 December mandate.
- PostgreSQL/Rust production enforcement, concurrency, outbox/inbox, migration, restore and
  reconciliation are documented but not implemented in this reference system.
- No production deployment, DNS/TLS/tunnel change, customer migration, live provider activation,
  independent supervisor acceptance or owner acceptance is claimed.

## 5. Next exact actions

1. Wire the remaining document types to the engine and replace the legacy designer screen with the
   engine-format editor; add PDF/thermal evidence where a print runtime exists.
2. Complete the command and read catalogues and generate conformance tests from the registry.
3. Add dated allocation/credit events and reconcile historical AR/AP independently.
4. Extend service-level authorization to every exported mutation/read/export/print path with
   no-state-change tests.
5. Complete the Rust/PostgreSQL handover and implement backend enforcement under separate
   authorization; then run three fresh cycles and submit for independent review.
