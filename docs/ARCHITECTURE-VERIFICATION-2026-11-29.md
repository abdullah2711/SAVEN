# Architecture verification and completion boundary — 29 November 2026

This audit distinguishes the **authoritative native system** from the **design fixture**.
Passing the fixture UI audit is not evidence that an operation is posted, durable or
authorized. The two were examined separately.

## 1. What is authoritative

The active server architecture is native SQLite on the owner server. The following paths
persist records, enforce authorization and produce accounting/stock consequences through
the native runtime:

| Capability | Authoritative implementation | Evidence |
|---|---|---|
| Identity, realms, sessions, CSRF, rate limits | `src/local/runtime.mjs`, `src/local/http.mjs`, `src/local/schema.mjs` | `tests/native-runtime.test.mjs`, `tests/native-probe.test.mjs` |
| Tenant isolation, provisioning, entitlements | `src/local/engine.mjs`, `src/local/runtime.mjs`, central identity/commerce/fleet stores | `tests/native-foundation.test.mjs`, `tests/native-administration.test.mjs` |
| Journal drafts, submit, approval, cancellation, reversal | `src/local/documents.mjs`, `src/local/engine.mjs`, `src/local/corrections.mjs` | `tests/native-documents.test.mjs`, `tests/native-corrections.test.mjs` |
| Ledger, trial balance, statements, exports | `src/local/runtime.mjs` | `tests/native-runtime.test.mjs` |
| Period policy and locks | `src/local/runtime.mjs`, `src/local/schema.mjs` | `tests/native-runtime.test.mjs` |
| Inventory items, warehouses, receipts/issues/transfers, weighted average, stock controls | `src/local/inventory.mjs`, `src/local/runtime.mjs` | `tests/native-runtime.test.mjs`, `tests/native-recovery.test.mjs` |
| Service/expense invoices and bills, payments, customer/supplier credits | `src/local/trade.mjs` | `tests/native-trade.test.mjs`, `tests/native-trade-credits.test.mjs` |
| Line tax on invoices/bills (new) | `src/local/trade.mjs`, schema migration 10 | `tests/native-trade-tax.test.mjs` |
| Roles, owner protection, member administration | `src/local/administration.mjs`, `src/local/engine.mjs` | `tests/native-administration.test.mjs` |
| Durable audit, command inbox/outbox, retries | `src/local/engine.mjs`, `src/local/schema.mjs` | `tests/native-foundation.test.mjs`, `tests/native-runtime.test.mjs` |
| Backup, restore, migration quarantine | `src/local/sqlite.mjs`, `scripts/native-backup.mjs`, `scripts/native-restore.mjs` | `tests/native-recovery.test.mjs`, `tests/native-migrations.test.mjs` |
| Bounded AI proposal, scoped facts, no action execution | `src/local/runtime.mjs`, `src/local/model-config.mjs` | `tests/native-runtime.test.mjs`, `tests/native-model-config.test.mjs` |

These operations are not simulated: they write SQLite rows inside transactions, enforce
permissions and period locks, preserve immutable sources, and produce audit/outbox records.
The native test suite reports **71 passing tests**.

## 2. What is still simulated or fixture-only

| Area | Current state | Consequence |
|---|---|---|
| Design frontend in `docs/design/save` | 168 pages of session fixtures; no API | UI actions reset on reload and must not be cited as persisted ERP behaviour |
| Native Selling/Buying UI | Service/expense invoices and bills only; quotes, orders, deliveries, GRNs, returns and stock-linked invoices are planned pages | No order-to-cash/order-to-pay document chain in the authoritative system |
| Native invoice/bill tax | Single line tax rate/account on service/expense lines; no tax codes, jurisdictions, returns, withholding or filing | Tax postings are real, but statutory tax workflow is not complete |
| Native inventory invoices | Trade documents do not issue/receive stock or post COGS/inventory | Stock and trade remain separate authoritative workflows |
| Native Assets | Not implemented; the PostgreSQL reference has asset tables/endpoints only | No native asset register, depreciation or disposal |
| Native Manufacturing | Not implemented in the authoritative runtime | Design BOM/work-order UI is simulated |
| Native HR/payroll | Not implemented in the authoritative runtime | Design payroll is simulated; no employee records or payslips persist |
| Native POS | Not implemented | Design POS is simulated |
| Native opening balances/recurring/accruals/bank reconciliation/FX | Partial or planned; some PG reference endpoints exist | Not available as complete native workflows |
| Printing/letterheads | Print configuration and browser print only; no versioned template engine | No controlled print-format versioning |
| Full PG suite on this host | `npm test` has 102 failures because Node 22 lacks `node:crypto.argon2` and no disposable PostgreSQL cluster is configured; the project requires Node 24.13–24.x | PG reference is not accepted by this run; native suite is the usable evidence here |
| Deployment/recovery to live | Not performed | Source changes are not production release evidence |

## 3. Completion implemented in this audit

Authoritative native line tax was added:

- Schema migration 10 adds quantity, unit price, discount, tax rate, tax amount, net amount
  and tax account to `trade_lines`.
- `prepareTrade` accepts either legacy amount-only lines or calculated lines:
  `quantity`, `unitPrice`, `discount`, `taxRate`, `taxAccount`.
- The server calculates net, tax and gross with integer minor units using the existing
  invoice calculation module.
- Sales invoices post receivable gross, income net and tax to the chosen liability
  account. Bills post expense/asset net, recoverable tax and payable gross.
- Tax accounts must be active and correctly classified; control accounts are rejected.
- Taxed credit notes split the credit between net and tax and reverse the original
  accounts.
- The active native invoice/bill editor now captures line quantity, unit price, discount
  and tax rate, and renders net/tax/gross.
- Legacy amount-only trade documents remain valid and are still covered by existing tests.

This closes a real native accounting gap: invoice tax is no longer only a design fixture.
It does **not** close the stock-linked invoice, tax-return, assets, manufacturing, HR or
order-management gaps.

## 4. Three independent cycles

### Cycle 1 — discover and correct

- Mapped the design fixture against the native runtime and rejected fixture-only pages as
  completion evidence.
- Implemented native line tax and migration 10.
- Added three native tax tests covering sales tax, purchase tax, taxed credit notes,
  classification rejection and invalid rates.

### Cycle 2 — challenge and regress

Challenges found and fixed:

- The tax account was coerced to a boolean by using the line-field predicate as a string
  validator. Replaced with an explicit string check.
- Customer credit notes posted both revenue and receivable on the wrong side, leaving the
  journal unbalanced. Corrected the debit/credit direction for customer and supplier
  credits.
- Credit notes on taxed invoices initially reversed only the gross line. They now split
  net and tax proportionally and reconcile the tax control.
- Tax account validation initially accepted any active account. It now requires a
  liability for sales tax and an asset/liability for purchase tax, and rejects control
  accounts.
- The test expectations were corrected after tracing the exact integer amounts; no test
  was weakened to hide a defect.

Regression: all prior native trade, credit, inventory, journal, migration and recovery
tests continue to pass.

### Cycle 3 — production-oriented acceptance

- `npm run native:test`: **71 passed, 0 failed**.
- `node scripts/check.mjs`: **175 JavaScript files parsed; package manifest valid**.
- Tax scenario: 2 × 100.00 at 10% posts receivable 220.00, income 200.00 and tax 20.00;
  supplier bill 3 × 10.00 at 5% posts payable 31.50, expense 30.00 and tax 1.50; a 55.00
  tax credit on a 110.00 invoice leaves 55.00 receivable and reverses 50.00 net plus 5.00
  tax.
- Legacy amount-only invoices/bills still post and reconcile.
- Migration 10 applies cleanly; existing migration, quarantine and recovery tests pass.

The full `npm test` suite is **not** accepted as evidence on this host: PostgreSQL tests
require a disposable cluster and Node 24 argon2 support. The environment reports Node
22.23.5 while the package requires Node 24.13–24.x. This is a verification-environment
blocker, not a passing result.

## 5. Release conclusion

The authoritative native core now has durable journal, inventory, trade, payment, credit
and simple line-tax consequences. It is **not** a complete ERP and must not be described
as production-ready:

- there is no native sales-order/quotation/delivery chain, stock-linked invoice posting,
  asset register, manufacturing, HR/payroll or POS;
- tax returns, withholding, jurisdiction packs and filing evidence are absent;
- the design frontend remains a review fixture and is not connected to the native API;
- live deployment, backup/restore on the production host and independent client acceptance
  have not been performed in this session.

Those remaining modules require implementation, migrations, tests and deployment/recovery
evidence before any production claim.
