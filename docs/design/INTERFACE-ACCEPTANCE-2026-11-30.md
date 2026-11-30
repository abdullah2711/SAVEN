# Interface acceptance specification — reconstruction increment

**Status:** acceptance specification for the browser-session design fixture. It matches the
implemented routes, not a production authorization or persistence claim. Every built
destination in `pages-map.js` remains listed there with its purpose and state; this document
fixes the acceptance conditions for the corrected and highest-risk destinations. Planned
destinations are not accepted by rendering a heading.

Cross-cutting acceptance:

- Registers: compact rows, meaningful default columns, column chooser where the register is
  wide, search/filter, sortable headers, sticky header, totals, large-record navigation,
  CSV export, print and direct row access. No repeated heading/action blocks per row.
- Forms: six sections in order — identity/status, main information, lines, totals/additional
  information, supporting evidence, related transactions/history. Searchable master
  selectors, conditional fields, one primary action.
- Document behaviour: save retains the saved record; posted fields are read-only; errors
  preserve input; leaving unsaved work warns; draft/pending/posted/cancelled/rejected
  actions are state-specific.
- All mutations run through `ui/transaction.js`; failed effects roll back. Financial reports
  read posted documents only.
- Desktop (1440px) and mobile (390px), light and dark themes, empty/error/read-only states
  are part of acceptance.

## Corrected destinations

| Destination | Purpose | Default content | Actions | Filters / navigation | Relationships | Validations / states |
|---|---|---|---|---|---|---|
| Accounting → Dashboard | Position and work waiting | Four figures with basis, ageing summary, attention, recent journals | Open register/report; open journal | Module/page nav | Posted ledger only; party/ageing open docs | Drafts excluded; control differences visible |
| Accounting → General ledger | Every posted ledger line | Date, voucher, account, narrative, party, debit, credit, running balance | Export CSV, print, column chooser, open source | Date range, account, query; row opens source | Trial/statements/party pages | Posted only; unbalanced vouchers impossible |
| Accounting → Journal entries | Mixed-state journal register | Number, date, state, source, party, narrative, debit, credit | New journal; open/edit draft; submit/approve/return/cancel/delete/reverse | Search, state/date/source filters; row opens journal | Ledger/source documents/approvals | Posted immutable; duplicate conflicting ID rejected; delete only after cancel |
| Accounting → Chart of accounts | Account and group master | Code, name, head, group, control, currency, state, closing | New account/group; edit; export; open ledger | Search; head/group filters | Journals, reports, settings defaults | Six-digit code, unique, head/group coherence, history blocks unsafe archive |
| Accounting → Parties | Customer/supplier balances | Party, type, terms, limit, balance, overdue, oldest | Open statement/access; edit party | Search/type/status; row opens party | Invoices, bills, payments, ageing | Open-document balances; hold/credit limits enforced on documents |
| Accounting → Payments / Receipts | Receipts and payments | Number, date, party, direction, method, amount, allocated, advance, state | New receipt/payment; open; cancel | Search/type/method/party; row opens document | Open invoices/bills, advances, cash/bank | Allocation ≤ open balance; method account required; cancelled has no effect |
| Accounting → Advances | Customer/supplier advances | Number, date, party, direction, amount, applied, balance, state | New advance; apply to open document | Search/party/state | Payments, invoices/bills | Application ≤ open advance and document balance; retained voucher |
| Accounting → Cash & bank | Sub-account register | Code, name, kind, control, reference, projects, locations, balance | New/edit sub-account; open ledger/reconciliation | Search/kind/status | Ledger, payments, POS methods | Control account must be cash/bank; historical payments retain sub-account |
| Reports → Trial balance | Flat account-level trial | Exact ten columns: Head, Group, Account code, Account name, Opening Dr, Opening Cr, Period Dr, Period Cr, Closing Dr, Closing Cr | Apply dates/filters; export; row opens ledger | Date/head/group/search | Posted ledger and chart | One row/account; no separators/repeated ledger buttons; grand totals; full reconciliation separate from filtered view |
| Reports → Ageing | Receivable/payable open-item ageing | Receivables/Payables tabs; party code/name; Not due, 1–30, 31–60, 61–90, 91+, total | Switch tab; as-at refresh; party drill-down; clear party | As-at date, party drill-down | Actual invoices/bills/opening docs, dated allocations/credit notes, advances | Only open documents; later transactions excluded by as-at; fabricated distribution absent; unallocated advances/control differences separate |
| Reports → P&L / Position / Cash flow / Equity | Posted financial statements | Statement lines with source drill-through | Export; open source ledger | Date range | Same posted dataset as trial | Posted only; balance/equation checks; unsupported depth labelled |
| Assets → Register | Asset financial and identification register | Exact 20 required columns plus column chooser | New asset; open detail; export; print; as-at; columns | Search/category/status/as-at | Asset movements, ledger controls | Original cost independent; components separate; gross−depreciation−impairment=NBV; register/ledger differences explicit |
| Assets → Detail | One asset lifecycle | Overview, Acquisition, Depreciation, Revaluation/impairment, Transfers, Accounting, Evidence tabs | Edit assumptions; open movement forms; inspect journals/history | Tab navigation; back to register | Movements, journals, source documents | Life years (84 months for 7 years); posted charges unchanged by later assumption edits |
| Assets → Acquisitions | Acquisition and subsequent expenditure | Date, asset, category, supplier, document, original cost, additions, status | Capitalise asset; add expenditure; capitalise borrowing cost | Search/category/status; row opens detail | Asset movements, journals, suppliers | Positive cost; linked/register-only do not duplicate journals; source reference mandatory |
| Assets → Depreciation | Period depreciation | Asset, method, annual rate, life, cost components, accumulated, NBV, period charge | Run depreciation | As-at; row opens detail | Assets, journals | Month-end only; one run per accounting period; prorated eligible days; residual floor; component split |
| Assets → Impairment / Transfers / Disposals | Valuation and custody lifecycle | Movement date, asset, type, amount/reason or from/to or proceeds/gain | Record valuation; transfer; dispose | Search; row opens detail | Asset movements, journals | Impairment/reversal limits; transfer no journal; disposal ≥ in-service and derecognises cost |
| Assets → Opening assets | Register-only migration | Asset, in-service, original cost, opening depreciation/revaluation/impairment, carrying, source | Import register-only; open Import | Row opens detail | Opening GL, Import, reconciliation | No duplicate opening journal; components retained; differences visible |
| Import → New import | Structured import | Type selector, file/paste, template download, mapping, validation preview | Download template; validate; correct; confirm | Type selection; mapping selects; revalidate | Masters, opening documents, ledger, assets, employees | Required mappings; row errors; duplicate signature blocked; atomic apply |
| Import → History | Completed and rejected batches | Batch, type, source file, rows, user, imported time, outcome, created references | Open batch; new import | Row opens row-level results | Created records and validation attempts | Batch number/source/signature retained; no partial commit |
| Import → Opening balances | Migration reconciliation | AR/AP, opening GL debit/credit, inventory value, asset carrying, batch status | Start opening import; open history | Type links | Trial, ageing, asset register | GL balanced on one effective date; duplicate migration blocked; differences explicit |
| Import → Data templates | Supported templates | Type, columns, handling, download | Download CSV; use template | By type | All supported imports | Template columns match validation |
| Import → Validation/reconciliation | Error resolution | Attempt, type, rows, errors, status, open | Open attempt; correct and revalidate | Attempt row | Source file and row results | Invalid rows never partially import; errors retained |
| POS → Checkout | Cashier workstation | Searchable visual catalogue, cart with qty/price/discount, net/tax/gross/paid/change, tender form | Add/remove item; edit qty; add payment; complete sale; clear | Search/category; profile/till; returns | Items, profiles, methods, invoices, stock, cash/bank | Open till; stock/batch availability; profile method set; change-enabled cash; atomic sale/stock/payment |
| POS → Transactions | One sale/return register | Type, reference, date, profile, operator, net/tax/gross, tender/refund, state, link | Open receipt; print | Search/date/type | Sales, returns, invoices, payments | Returns negative and linked; totals reconcile |
| POS → Payment methods | Independent method register | ID, name, type, cash/bank sub-account, change, status | New payment method; edit; activate/deactivate | Row opens editor | Cash & bank, profiles, tenders | Independent editor page; account required; historical tenders retain method |
| POS → Profiles | Independent POS profile register | Code, name, warehouse/location, operators, methods, discount limit, returns, status | New profile; edit | Row opens editor | Warehouse, methods, checkout | Primary action is New profile; at least one method; saving retains profile |
| Manufacturing → Simple production | BOM-free production | Production, date, output, qty, material, costs, unit cost, status | New production | Search; row | Items, stock/batches, WIP, source accounts | Cost classification/source account required; selected account credited; WIP only when explicit; duplicate source blocked |
| Manufacturing → Costing | Actual cost and absorption | Order, material, labour, absorbed, total, variance | Absorb previously recorded cost | Search/order | Work orders, journals, expense accounts | Source account active; source reference unique; Dr WIP / Cr source |
| Sales → Invoices | Invoice register/editor | Document/payment/inventory status, party, dates, net/tax/gross/balance | New; open; post; save draft; submit/approve; return; cancel; print; stock movement | Search/state/party; row opens | Orders, deliveries, stock, tax, payments, returns | Draft no financial effect; posted immutable; due≥date; control party required; item/account validation |
| Purchases → Bills | Bill register/editor | Supplier reference, party, dates, net/tax/gross/balance, status | New; open; post; draft; approve; return; cancel; print; stock receipt | Search/state/party/supplier ref | Orders, receipts, stock, tax, payments, returns | Duplicate supplier reference; posted immutable; input tax treatment retained |
| Payments → Allocation editor | Settle open documents | Party, date, direction, lines of document/method/account/amount, totals, evidence | Add/remove line; save; cancel | Party/method/document selectors | Open documents, advances, cash/bank | Allocation ≤ outstanding; account matches method; atomic posting |
| Tax → Entries | Posted tax ledger | Nature, authority, party, period, amount, source, state | Open source/adjustment/closing; filter | Nature/authority/period/party | Invoices, bills, returns, closings | Draft/pending/cancelled excluded; six natures retained |
| HR → Payroll | Payroll runs | Run, period, employees, gross, deductions, net, exceptions, state | Calculate; approve; pay; open payslip | Search/period/state | Contracts, attendance, leave, payslips, journals | Immutable approved snapshot; negative-net/contract-gap exceptions; payment atomic |
| Approvals → Pending/My/Returned/Rejected/Completed | Review work | Source, submitter, assignee, amount, state, remarks, history | Open; approve; return; reject; resubmit | Queue tabs; row opens | Source documents and journals | Assigned work; decision remarks; approval ≠ posting; versioned resubmission |
| Drive → Files/Evidence | Personal and protected attachments | File, folder, size, type, owner, links, retention | Upload; preview; download; share; remove | Search/folder/type | Documents, item images, POS | Personal vs system-managed; protected removal refused; hashes/type retained |
| Settings → Accounting/Inventory/Manufacturing | Effective configuration | Numbering, controls, policy tabs with own forms | Edit/save | Tab navigation | All posting modules | Changes affect future transactions; historical postings frozen |
| Settings → Roles/People | Access control | User/role, assignment, scope, status | Invite/suspend; edit role permissions | Search/status | Approval and module access | Protected owner role; hiding is not authorization |

## Verification mapping

| Requirement | Retained evidence |
|---|---|
| Trial columns/order/totals/full reconciliation | `tools/design-regression.mjs` trial journey; `tests/design-accounting.test.mjs` |
| Ageing tabs/as-at/detail/no fabricated distribution | Browser ageing journey; Node accounting tests; source inspection of `screens.js` |
| Asset columns/components/life/period guard | `tests/design-assets.test.mjs`; browser asset journey |
| Import mapping/validation/history/duplicate/atomicity | `tests/design-import.test.mjs`; browser import journey |
| Production source-account treatment | `tests/design-manufacturing.test.mjs`; browser manufacturing form |
| Posted-only reports and journal identity | `tests/design-transaction.test.mjs`; browser draft journey; journal conflict test |
| Event dates | Browser event-date journey |
| Primary actions and independent POS editors | Browser POS/profile and manufacturing-source journeys; source inspection |
| Route rendering/mobile/theme | Browser route crawl at 1440px and 390px dark |
