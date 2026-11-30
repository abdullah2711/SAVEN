# Accounting integrity corrections — 1 December 2026

Status: implemented and self-verified in the design fixture. Independent
project-supervisor review and owner acceptance remain outstanding. This record does not
assert either.

## Trigger

The independent project supervisor inspected checkpoint `60a41c1` and raised seven
accounting and engineering exceptions. Each is traced to source data and posting logic,
corrected, and covered by a retained regression with an exact expected outcome.

## Corrections

| # | Finding | Defect found | Correction | Expected outcome |
|---|---|---|---|---|
| 1 | Historical receivable and payable ageing | Ageing selected documents by date but applied every receipt, return and advance regardless of the as-at date; control balances ignored the date | Receipts, payments, allocations, returns, advances and advance applications are dated. `paidFor`, `returnedFor`, `advanceOpen`, `controlAt` and `balanceAt` filter on or before the selected date. | At 2026-11-10 receivables are `45,414.60` and payables `493,092.04`; each equals its dated control-account balance with difference `0.00`. |
| 2 | Asset register reconciliation | The register derived cost and depreciation from movements while the ledger contained no asset postings; the comparison could only display the gap | Acquisition journals post per asset on each acquisition date. Opening accumulated depreciation is a separate 31 October journal. The November run posts one period charge on 30 November. | At 2026-11-30 register cost `2,824,400.00` and accumulated depreciation `187,200.03` equal accounts `105xxx`/`106xxx`; at 2026-07-31 cost `1,726,000.00` and accumulated depreciation `0.00` agree. |
| 3 | Invoice-linked inventory event dates | Stock issues posted cost of sales on the invoice date (and receipt clearing was mixed into the bill); a later delivery inherited the invoice date | Goods receipts post inventory against GRNI on the receipt date. Goods issues post cost of sales against inventory on the issue date. Customer returns reverse inventory/COGS on the return date. Purchase bills post only the payable/clearing relationship. | The delivery-note journal and the stock movement both carry the delivery date; revenue remains on the invoice date. |
| 4 | Document-number-prefix decisions | Invoice, return and order logic used `SI`/`PI`/`SR`/`SQ`/`RFQ` substrings to decide document behaviour | Records carry `docType` (`sales-invoice`, `purchase-bill`, `receipt`, `payment`, `sales-credit-note`, `purchase-credit-note`, `quotation`, `rfq`, `order`, stock/asset types). Accounting reads the type and explicit links, never the number. | A receipt or invoice with an unconventional number still posts and links by type; no accounting branch reads an identifier prefix. |
| 5 | Dimension filtering | Ledger and journal filters used document headers for project/location and only checked party on one line; resource scope was not applied per line | General ledger, opening balances, journal register and invoice registers filter transaction lines by project, location, party, account and cost centre. Resource scope is checked per line and per document. | A project filter returns only lines carrying that project; the displayed debit/credit totals equal the visible lines. |
| 6 | Statutory reconciliation | FBR and PRA differences were summed, so opposite differences cancelled and concealed both | Each submission is compared with its SAVEN invoice separately. The register shows FBR status/gross/difference and PRA status/gross/difference as separate columns; a missing submission is “not submitted”, never zero. | Opposite FBR `+10` and PRA `-10` remain two visible differences and the row status is `difference`. |
| 7 | Comparable mechanisms | POS sales had no COGS/inventory journal; restocked POS returns increased stock without reversing COGS; sales returns always restocked, even damaged goods; manual inventory forms could leave a journal behind when a later line failed; operational goods invoices had no tax entries; the inventory reconciliation panel read only the seeded ledger and filtered table rows | POS issues post COGS on the sale date. POS returns post inventory/COGS only for sellable lines. Sales returns carry a per-line custody choice: sellable restocks and reverses cost; damaged stays written off with no stock or COGS reversal. Manual ledger/receipt/issue/transfer operations run in the shared transaction boundary. Operational goods documents produce tax entries. The inventory panel reads the same posted-journal provider as the trial balance and compares the full subledger with the control account. | A damaged return reverses revenue/tax/receivable only. A sellable return additionally debits inventory and credits cost of sales. A failed inventory operation leaves no movement or journal. POS sale and partial return still reconcile stock value to the inventory control account. |

## Seeded demonstration business

`Northstar Trading`, 2026-11-30, from the same posted documents consumed by the trial
balance, general ledger, registers and subledgers:

| Reconciliation | Value |
|---|---|
| Trade receivables `102001` | `832,609.87` |
| Open sales documents | `832,609.87` (difference `0.00`) |
| Trade payables `201001` | `796,147.89` |
| Open purchase documents | `796,147.89` (difference `0.00`) |
| Receivables at 2026-11-10 | `45,414.60` (control and open documents) |
| Payables at 2026-11-10 | `493,092.04` (control and open documents) |
| Inventory control `103001` | `36,297.52` |
| Stock subledger value | `36,297.52` (difference `0.00`) |
| Fixed-asset cost | `2,824,400.00` |
| Accumulated depreciation | `187,200.03` |
| Accumulated impairment | `0.00` |
| Opening equity `301002` | `2,679,908.31` credit |
| Trial balance closing debits = credits | `7,832,297.35` |
| Statements balanced | yes; period result `683,280.09` |

The seeded set contains 209 base documents, 40 operational goods documents and 86 session
journals. All are balanced. Receipts and payments allocate to real earlier documents;
unapplied amounts are identifiable customer advances (`24,000.00`) and supplier advances
(`10,000.00`), not distributed across parties.

## Retained evidence

- `tests/design-accounting-integrity.test.mjs` — eight exact regressions: balanced
  journals and trial balance, AR/AP control equals dated open documents, historical
  allocation dating, allocation target type/date validity, asset register versus posted
  ledger at two dates, inventory subledger versus control, seeded advance and tax-adjustment
  journals posted exactly once, and separate FBR/PRA differences.
- `tests/design-transaction.test.mjs` — a failed inventory posting restores both the stock
  movement and the session journal.
- `tools/design-regression.mjs` — browser journeys for historical ageing reconciliation,
  asset as-at reconciliation, line-level project filtering and totals, invoice stock event
  date and cost-of-sales date, return custody (damaged versus sellable), POS sale/return,
  trial balance after invoice stock/return, and failed-operation rollback.
- Verification with this increment: 59 Node design tests, 21 browser journeys, 183 parsed
  JavaScript files, 181 business routes at 1440/768/390 px in light and dark themes
  (1,086 rendered checks, 0 failures), 269 plan requirements and 71 native tests.

## Residual boundaries

- Statutory acknowledgements remain simulated (`SIM-FBR…`, `SIM-PRA…`). No authority is
  called and no official reference or verification QR is produced.
- Production FBR/PRA adapters, credentials, persistence, concurrency and authority
  onboarding remain backend work.
- The browser access model is a simulation, not a security boundary.
- Damaged returned goods remain in cost of sales; a separate scrap/loss account is not
  configured in this fixture.
- All fixture documents and postings are session-only.
- Independent project-supervisor review and owner acceptance have not occurred.
