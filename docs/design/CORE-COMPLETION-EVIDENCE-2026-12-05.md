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
| `npm run design:test` | **291 tests / 291 pass / 0 fail** (37 files) |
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

## 6. Addendum — 6 December 2026 architectural closure

This addendum supersedes the 5 December test counts but retains the prior evidence as history.
Final first-review checkpoint: `4786c4e` (pushed; substantive closure commit `2fbaf37`).
Second-review main implementation: `89223e2`; final code/verification checkpoint: `7286fe7`
(pushed); documentation checkpoint follows.

### 6.1 Exact accounting and operational oracles

`tests/design-core-architecture.test.mjs` independently calculates the expected outcome rather than
trusting a balanced total or a posted status:

| Oracle | Exact expectation |
|---|---|
| Backdated issue before stock | refused; no movement retained |
| Backdated issue invalidating a later issue | refused with the later date |
| Backdated receipt revaluation | issue changes from 50 to 100; linked 50 COGS/inventory adjustment dated at the issue |
| Quantity precision | 0.125 remains 0.125 |
| Advance release | original 200 application remains; separate 200 reclassification dated at release; AR reconciles on 24/25 Nov |
| Backdated advance over-allocation | 300 receipt + 200 backdated application against a 300 invoice is refused |
| Return chronology | return before the invoice is refused |
| Duplicate return line | two references to source line 1 are refused |
| Discounted full return | invoice net 180, tax 18, gross 198; return posts exactly debit 404001 180, debit 202001 18, credit 102001 198 |
| WIP inventory capitalization | matching −5 / −50 stock movement; WIP 50; reversal/release history preserved |
| WIP release correction | 80 release corrected to 60; 22 Nov balance stays 20; 26 Nov becomes 40 |
| Depreciation | future and closed-period runs refused; seeded November run cannot duplicate; in-service before acquisition refused |
| Payroll | second active run for 2026-11 refused |
| Commission recovery | historical 502001/205003 used after defaults are changed to 509999/209999 |
| Report dates/filters | position differs at 21 vs 30 Nov; 1–5 Nov trial differs from full month; invoice range filter honoured |
| Stock-balances read | one aggregated item/warehouse row, not raw movements |
| Tender permutations | six tender orders all post exactly the POS engine's accepted amounts, debit = credit = 700 |
| Payment backfill | replay preserves pre-cancellation allocation and does not resurrect the released allocation |

### 6.2 Three fresh audit cycles

1. **Discovery and correction.** Inspected the actual inventory, settlement, return, WIP, asset,
   payroll, commission and report paths. Reproduced the 18 supervisor findings and the additional
   lifecycle cases (WIP release correction history, payment backfill release history, native return
   duplication, unbalanced projected documents). Corrections were made at the shared
   chronology/quantity/projection layer, not as isolated examples.
2. **Challenge and regression.** Ran adversarial sequences: backdated receipt before later issues,
   backdated issue after later stock, advance application after later receipts, invoice cancellation
   after an earlier release, full discounted return, duplicate source lines, WIP capitalization and
   reversal, future/closed depreciation, duplicate payroll, changed commission defaults, report
   period filters, tender permutations and payment backfill replay. Exact account lines, quantities,
   values and dates were asserted.
3. **Full acceptance preparation.** Ran the complete design suite, static parse/capability checks,
   plan validation and the selected browser journeys (POS, POS-speed, invoice, stock,
   order-to-cash, procure-to-pay, payment-lifecycle, lifecycle, WIP release, payroll, assets,
   event-date, historical, document-actions, sidebar, authorization, trial, ageing, import,
   manufacturing). Two browser regressions found during this cycle (WIP reconciliation and
   purchase-return trial balance) were corrected at the shared layer and the journeys rerun.

### 6.3 Clean-state verification

| Check | Result |
|---|---|
| `npm run design:test` | **307 tests / 307 pass / 0 fail** |
| `npm run check` | PASS: 212 JavaScript files parsed; capability runtime matches contract |
| `npm run native:test` | 71 tests / 71 pass / 0 fail (retained native scope) |
| `python3 tools/validate_plan.py` | PASS: 269 requirements, 20 families |
| Browser journeys rerun after corrections | 54/54 browser journeys pass |
| `npm run design:audit` | 220 business routes / 1,320 checks; 102 portal routes; 0 failures at 1440/768/390, light/dark |
| Command contract | 31 commands; canonical/frontend/schema registries synchronized |
| New retained regressions | `tests/design-core-architecture.test.mjs` (16 tests) |

### 6.4 Honest boundaries

- This is still the browser reference implementation. PostgreSQL/Rust production enforcement,
  durable outbox/inbox, RLS, migrations, restore rehearsal, concurrency measurements and live
  provider/statutory activation are not implemented here.
- Native manufacturing production, asset additions/impairments/disposals and several payroll/tax
  paths still use direct domain functions; they are not yet all separate command-per-operation
  endpoints.
- The command/read catalogue is broader but not complete. Typed read contracts for every page and
  generated conformance tests for every operation remain.
- Print PDF/thermal output was not generated in this environment.
- No production deployment, DNS/TLS/tunnel change, customer migration, cutover, owner acceptance or
  independent supervisor acceptance is claimed.

## 7. Second independent-review addendum — 6 December 2026

This addendum records corrections after the independent review of `f213087` / implementation
`4786c4e`. It retains all prior evidence as history.

### 7.1 Independently reproduced findings

| # | Finding | Correction and exact evidence |
|---|---|---|
| 1 | Backdated issue left later weighted-average issue at PKR 100 instead of 116.67 | Sequence-aware bounded stream propagation recalculates later issues and posts dated adjustments. Oracle: later issue changes from 75.00 to 83.33 after a 5-unit backdated issue; the adjustment journal carries 8.33. |
| 2 | Backdated revaluation left later issue at PKR 50 instead of 100 | `inventory.revalue` propagates the revised pool to later issues. Oracle: 10@10 receipt, 5 issued at 50, +100 revaluation, later 5-unit issue changes to 100. |
| 3 | Paid PKR 500 invoice return produced unexplained negative AR | Invoice rows expose signed credit; reconciliation expected control = open − credits; refunds and credit reallocation are dated evidence. Oracle: balance 0, credit 500, AR difference 0. Refund oracle: credit 0 and difference 0. |
| 4 | WIP consumption valued PKR 100 instead of inventory-engine 114.55 | WIP now calls canonical inventory valuation. Oracle: 10@10 + 10@30 inventory, WIP requests 100; canonical consumption and WIP value are 200, stock movement −200. |
| 5 | Three returns of PKR 299 each calculated 99.67 and refused the third | Cumulative residual allocation. Oracle: 99.67 + 99.66 + 99.67 = 299.00 exactly; all three post. |
| 6 | 0.025 returned from 0.125 left 0.095 | Return quantities use item/UOM precision only. Oracle: after 0.025, the remaining 0.100 is accepted; total 0.125. |
| 7 | Precision fields disagreed | `quantityPrecision` resolves explicit `quantityPrecision`, then `qtyDecimals`, then UOM; item editor, command, import, inventory, WIP, returns and POS use it. Oracle: ITM-PACK = 2, qtyDecimals 4 = 4, explicit override = 2. |
| 8 | Trial balance 1–30 Nov with as-at 10 Nov returned full-month balances | As-at journal reads exclude later documents; reports expose applied dates. Oracle: 1–30 Nov with as-of 10 Nov equals the 1–10 Nov trial balance. |

### 7.2 Additional lifecycle evidence

- A credit application is released when its source or target document is cancelled; the source
  credit is restored without rewriting the original application.
- Refund payments linked to returns reduce credit through `refundedFor`; they are not treated as
  settlement allocations.
- Settlement release/deletion remains append-only.
- Stock movement values are monetary; quantity precision is independent.
- The command catalogue now has 32 commands, including `inventory.revalue` and
  `payments.credit.allocate`.

### 7.3 Verification

| Check | Result |
|---|---|
| `npm run design:test` | **319 tests / 319 pass / 0 fail** |
| `npm run check` | PASS: 212 JavaScript files parsed; capability runtime matches contract |
| `python3 tools/validate_plan.py` | PASS: 269 requirements, 20 families |
| `npm run native:test` | 71/71 pass (retained native scope) |
| Targeted browser journeys after the final correction | POS, invoice, stock, WIP release, procure-to-pay, trial, order-to-cash, payment lifecycle, lifecycle and document actions pass |
| Full browser suite | **54/54 journeys pass at `89223e2`; 11 targeted journeys pass after final `7286fe7` changes** |
| `npm run design:audit` | 220 business routes / 1,320 checks; 102 portal routes; 0 failures at 1440/768/390 light/dark |

### 7.4 Boundaries

- Native invoice posting/approval, POS sale/return/void lifecycle, manufacturing operation
  commands, asset/payroll/tax lifecycle, configuration/access/import command families and generated
  typed read contracts remain incomplete.
- PostgreSQL/Rust enforcement, RLS, durable outbox, migrations, restore and concurrency evidence are
  not implemented in this browser fixture.
- No production deployment, DNS/TLS/tunnel change, cutover, live provider activation or independent
  acceptance is claimed.

## 8. Final Core closure evidence — 6 December 2026

| Gate | Result |
|---|---|
| `npm run design:test` | **350 tests / 350 pass / 0 fail** |
| `npm run native:test` | **71/71 pass** |
| `npm run check` | PASS: 212 JavaScript files; capability runtime matches contract |
| `python3 tools/validate_plan.py` | PASS: 269 requirements, 20 families |
| `npm run design:browser` | **54/54 journeys pass** after the final correction |
| `npm run design:audit` | 220 business routes / 1,320 checks; 102 portal routes; 0 failures at 1440/768/390 light/dark |
| `npm run design:discovery` | **173 built routes; 0 failures** |
| `npm run design:print-evidence` | FBR, standard invoice and 80 mm POS previews captured |
| `npm run design:statutory-evidence` | Simulated statutory evidence captured |
| `node tools/design-print-output.mjs` | 10 standalone governed renderings; PDF/thermal physical output remains external |
| `npm run operation:matrix` | 48 definitions / 46 commands / 2 reads / 20 direct operations / 232 pages / 173 built / 173 page-read surfaces / 0 gaps |
| `npm run design:evidence`, `design:dashboard-evidence` | Captured |

The new oracles are retained in `tests/design-core-architecture.test.mjs`,
`tests/design-import.test.mjs`, `tests/design-transaction.test.mjs`,
`tests/design-business-commands.test.mjs` and the existing domain suites. The operation matrix is
generated at `docs/design/operations/core-operation-matrix.json`; its markdown summary is the paired
`.md` file.

External/non-claimed gates: physical printer/thermal output and production PDF provider; live
FBR/PRAL/PRA connectivity and official references; independent supervisor acceptance; Rust/
PostgreSQL enforcement, RLS, durable outbox, migration/cutover, backup/restore, load measurements
and production deployment. No production data, domain, DNS, TLS, tunnel, secret or service was
changed.

## 9. Mandate re-read correction checkpoint — 6 December 2026

A complete re-read of the mandate found four remaining architecture obligations that prevent a
truthful final-acceptance claim. The functional and gate corrections below were completed; the
residual obligations are recorded in `BUILD_STATE.md` and `CONTEXT_HANDOFF.md`.

Additional verified corrections:

| Item | Evidence |
|---|---|
| Bounded command transaction | Adapter mutation, audit, business event and idempotency record commit/rollback together; rejected adapter leaves no item and no idempotency row (`design-business-commands.test.mjs`). |
| Envelope-principal limits | `core-command-service.js` checks permission, resources, fields and monetary limits against the envelope identity, including execution and preview. |
| Standalone print routes | No `window.print()` in business UI; dashboards, POS register, reconciliation, integration register, Studio, statutory documents and design preview use document HTML/iframe output. Retained static regression in `design-core-architecture.test.mjs`. |
| Print content | Party-facing lines show item names/explicit descriptions, not internal account codes; POS and invoice snapshots verified visually at A4 and 80 mm widths. |
| Reissue identity | Explicit current-identity rendering carries `renderingVersion` and original identity; print outputs retain identity mode/version. |
| Batch evidence | Required-batch expiry exceptions require explicit opening-equivalent receipt and retained batch identity; descriptive source labels no longer bypass the policy. |
| Journal posting capacity | Posting/approval rechecks draft state, active accounts, balance and one-active-reversal capacity; competing reversal remains draft. |
| Operation matrix | 48 definitions / 46 commands / 2 reads / 20 direct operations / 232 pages / 173 built / 173 page-read surfaces / 0 unmapped direct operations; each command carries input/output, authorization, effects, transitions, dependencies, snapshots, correction, read, print and backend fields. |
| Backend handover | §15 adds a measurable workload/recovery plan; no benchmark outcome is claimed. |

Current gates: **350/350 design tests**, **71/71 native tests**, `npm run check` PASS (215 JS
files), plan validation PASS (269 requirements), **54/54 browser journeys**, 220 business routes /
1,320 checks plus 102 portal routes, discovery 173 routes, print/statutory evidence and 10 standalone
print outputs.

Residual non-claims: `screens.js` mixed UI/business separation, one journal-effect owner replacing
`SESSION_JOURNALS` plus derived `sessionDocs`, command-envelope entry for every remaining ordinary UI
mutation, and downstream Rust/PostgreSQL/RLS/outbox/migration/restore/benchmark evidence.

## 10. Strategy transition — 6 December 2026

The fixture evidence above remains valid as **reference-oracle evidence only**. The binding execution
strategy is now Rust + PostgreSQL authoritative, with the frontend connected through typed REST
contracts. No page is counted as connected: the transition inventory reports 0 connected pages of
232 and 16 candidate interim endpoints. The reference snapshot is tagged
`reference/core-engine-2026-12-06-c1ec848`; the durable Herder/dispatcher handoff is
`docs/design/HERDER-FRONTEND-HANDOFF-2026-12-06.md`. Eight mandatory production-engine regressions
are recorded separately, including reproduced POS period-lock/stock/COGS and transfer-cancellation
defects. Fixture test counts are not production acceptance.
