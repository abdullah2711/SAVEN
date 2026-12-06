# Production-engine regressions — 6 December 2026

Status: **mandatory Rust/PostgreSQL regression register**. These are not fixture completion claims. The browser fixture is retained as a reference oracle; exact production tests must be added to the authoritative backend suite.

| ID | Finding | Fixture reproduced | Required production proof |
|---|---|---|---|
| ENG-POS-01 | POS stock/COGS and period lock | Yes | Closed/future period and stock authority refused; invoice/receipt/stock/COGS exactly once; replay one effect set |
| ENG-SET-01 | Settlement capacity | No — exact reproducer pending | Capacity at every later date; atomic refusal; no fabricated credit/receivable |
| ENG-CFG-01 | Control-account history | No — exact reproducer pending | Captured original mapping; new postings use new control; reconciliation all controls |
| ENG-INV-01 | Transfer cancellation | Yes | Paired cancellation; downstream valuation; no orphan stock/cost |
| ENG-WIP-01 | WIP propagation | No — positive full-release only | Partial/negative/multi-cost chains; asset/COGS downstream; atomic rollback |
| ENG-TXN-01 | Nested rollback | Fixture probes only | Savepoint isolation; no leaked business/audit/idempotency/outbox |
| ENG-JRN-01 | Partial journal update | Fixture guard only | Whole-merged validation, revision, controls, posted immutability |
| ENG-POS-02 | POS settlement linkage | No — exact reproducer pending | Split tender/change, returns/refunds, period/stock/COGS, idempotent replay |

Machine-readable details, expected outcomes, fixture actuals and required test cases are in `production-engine-regressions-2026-12-06.json`. The two reproduced findings must not be “fixed” by adding another fixture calculation; they are evidence for the Rust engine and integrated command boundary.

## Immediate backend tasks

1. Implement ENG-POS-01/02 in the authoritative Core command service: one transaction for period, profile/till, stock, COGS, invoice, settlement, audit/outbox and idempotency.
2. Implement paired transfer cancellation with stable transfer-pair identity and downstream recalculation.
3. Add savepoint-based nested transaction tests and a partial-update/revision contract for journals.
4. Attach exact reproducers for settlement capacity, control-account history and WIP propagation from the auditor; do not treat the absence of a fixture reproducer as closure.
