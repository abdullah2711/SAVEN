# SAVEN business intelligence and dashboard system — 4 December 2026

Status: implemented frontend fixture with retained self-verification. Implementation commit:
`1c6f1e3` on `opencode/design-theme-v1`. This is **not** production persistence, backend
enforcement, independent supervisor acceptance or owner acceptance.

Read with:

- `docs/design/save/ui/dashboards.js` — declarative dashboard definitions, data derivation and designer.
- `docs/design/save/ui/dash-ui.js` — reusable visualization primitives shared by Core and Studio.
- `tests/design-dashboards.test.mjs` — reconciliation, historical-period, access and Studio rendering tests.
- `tools/design-regression.mjs` — `dashboards` and `studio-dashboards` browser journeys.
- `docs/design/evidence/dashboard-evidence.json` — dated screenshot manifest.
- `docs/design/STUDIO-BACKEND-HANDOVER-2026-12-03.md` — backend/database contract.

## 1. Information architecture

Business Overview contains four destinations on the Core origin:

| Destination | Route | Purpose |
|---|---|---|
| Overview | `#module=overview&tab=overview` | Flagship executive dashboard |
| Standard dashboards | `#module=overview&tab=standard` | Library of 16 professionally composed defaults |
| My dashboards | `#module=overview&tab=mine` | Personal and shared layouts |
| Dashboard designer | `#module=overview&tab=designer` | Create, duplicate, edit, reorder, resize, save, share and restore |

Dashboards are not reintroduced into operational modules. Metric tiles, table rows and exceptions
drill into the authoritative report, register, invoice, bill or workflow.

The 16 defaults are:

1. Executive overview
2. Financial performance
3. Financial position
4. Cash and liquidity
5. Receivables
6. Payables
7. Sales performance
8. Purchasing performance
9. Inventory
10. Fixed assets
11. Manufacturing and WIP
12. Projects
13. Payroll and commissions
14. POS and retail
15. Tax
16. Controls and exceptions

## 2. Authoritative sources

| Source | Used for | Authority |
|---|---|---|
| Posted journal documents | Revenue, cost, expenses, profit, account balances, cash, tax control, asset control, inventory control | Trial balance / financial statements |
| Invoice registers | Customer/supplier exposure, ageing, collections, purchases, item performance, document tax | Sales and purchase subledgers |
| `STOCK_MOVES` | Inventory quantities, receipts, issues, valuation movements | Stock ledger |
| `ASSET_MOVEMENTS` and asset register | Cost, additions, depreciation, impairment, NBV | Asset subledger |
| Work orders, BOMs, work centres and production batches | Manufacturing/WIP operational context | Manufacturing register |
| `PROJECT_BOQ`, project costs and WIP releases | Project budgets, cost objects and WIP | Project/BOQ and WIP registers |
| Payroll runs and retained payslips | Gross, net, deductions, employer contributions, headcount | Payroll subledger |
| Commission records | Approved liability, draft not accrued, paid | Commission register |
| POS sales, tenders, tills | POS sales, average transaction, methods, sessions | POS register |
| Tax accounts and invoice tax authority | Tax control, document tax, withholding/advance balances | Tax ledger and invoice documents |
| Approvals, imports, external exceptions, statutory submissions | Controls and exceptions | Workflow/integration registers |

No dashboard invents a trend, balance, customer, item, supplier or exception. Empty fixtures show
empty states. Forecasts are not presented as known events.

## 3. Period and comparison rules

- **Profit and loss metrics** use journal movements in the selected calendar month.
- **Balance-sheet and control metrics** use the closing balance at the selected month end.
- **Open documents** shown in ageing, exposure and future-collection/obligation tables are documents
  dated on or before the reporting date, using retained open balances. The fixture has no historical
  allocation snapshots; a production backend must reconstruct the balance as at the reporting date
  from allocations, returns, write-offs and corrections.
- **Inventory, asset and project operational values** are derived as at the selected period end.
- **Payroll** uses the latest approved or paid run on or before the reporting date, clearly dated.
- **POS** uses completed sales dated in the selected period.
- **Comparison** is the previous calendar month. When the prior value is zero or too small to make a
  percentage meaningful, the UI states `No prior-period data` or `Prior base too small`; it does not
  manufacture a percentage.
- Header meta distinguishes financial position date from current workflow state.

## 4. Metric contracts

All monetary values are PKR and displayed to two decimals. Backend aggregation must use exact
decimal arithmetic; the browser fixture accepts the supplied amounts.

### 4.1 Profit and loss

| Metric | Calculation | Source | Drill-through |
|---|---|---|---|
| Revenue | Income account credit movements less debit movements in period | Posted journals | Reports → Profit & loss |
| Cost of sales | Debit movements less credits on account `501001` | Posted journals | Reports → Profit & loss |
| Gross profit | Revenue − cost of sales | Posted journals | Reports → Profit & loss |
| Operating expenses | Expense movements − cost of sales | Posted journals | Reports → Profit & loss |
| Net profit | Revenue − all expense movements | Posted journals | Reports → Profit & loss |
| Gross margin | Gross profit ÷ revenue × 100 | Derived | Profit report |
| Net margin | Net profit ÷ revenue × 100 | Derived | Profit report |
| Expense ratio | Operating expenses ÷ revenue × 100 | Derived | Profit report |

The profit-reconciliation waterfall is: Revenue, −cost of sales, gross profit, −operating cost, net
profit. Every movement must equal the period trial balance.

### 4.2 Financial position

| Metric | Calculation | Source |
|---|---|---|
| Total assets | Closing signed debit balances of asset accounts, including accumulated depreciation/impairment contra balances | Posted journals |
| Total liabilities | Closing signed credit balances of liability accounts | Posted journals |
| Equity | Capital, retained result and equity accounts from the statement calculation | Posted journals |
| Working capital | Current assets − current liabilities | Posted journals |
| Current assets | Assets excluding configured fixed-asset and accumulated-depreciation groups | Posted journals |
| Non-current assets | Fixed-asset cost − accumulated depreciation − impairment | Posted journals |
| Asset/liability composition | Closing balances grouped by chart group | Posted journals |

The position table must reconcile to the financial-position report. Significant movements compare
closing balances with the same accounts at the previous month end.

### 4.3 Cash and working capital

| Metric | Calculation | Source |
|---|---|---|
| Cash and bank | Closing signed balances of the `Cash and bank` asset group | Posted journals |
| Cash inflows | Debits to `101xxx` accounts in period | Posted journals |
| Cash outflows | Credits to `101xxx` accounts in period | Posted journals |
| Net cash movement | Inflows − outflows | Posted journals |
| Opening cash | Closing cash − inflows + outflows | Derived from posted journals |
| Receivables | Closing `102001` control balance | Posted journals |
| Customer advances | Closing `203001` credit balance | Posted journals |
| Overdue receivables | Open customer documents past due, grouped by 1–30/31–60/61–90/90+ | Invoice register |
| Payables | Closing `201001` control balance | Posted journals |
| Supplier advances | Closing `102005` debit balance | Posted journals |
| Overdue payables | Open supplier documents past due | Invoice register |
| Collections/payments trend | Cumulative customer receipts / supplier payments in period | `receipt`/`payment` journal documents |
| Customer/supplier concentration | Open document balance grouped by party, not invoiced total | Invoice register |
| Credit utilisation | Open customer balance ÷ party credit limit | Invoice register and party master |

Ageing buckets are Current, 1–30, 31–60, 61–90 and 90+. The ageing detail table shows exact amount
and share per bucket. The panel states whether document balances reconcile to the control balance;
a difference is displayed, never concealed.

### 4.4 Sales and purchasing

| Metric | Calculation | Source |
|---|---|---|
| Net sales | Sales invoice `net` in period | Sales register |
| Discounts | Line percentage/amount discounts in period | Sales invoice lines |
| Sales returns | Returned amount recorded against invoices | Sales register |
| Gross invoiced value | Invoice `gross` (tax-inclusive) | Sales register |
| Open sales orders | Confirmed orders not cancelled/closed, quantity × price | Order register |
| Quote conversion | Accepted quotations ÷ all quotations × 100 | Quotation register |
| Order fulfilment | Fulfilled quantity ÷ ordered quantity × 100 | Order lines |
| Net purchases | Purchase bill `net` in period | Purchase register |
| Purchase commitments | Confirmed purchase orders not cancelled/closed | Order register |
| Goods received | Valued stock receipts in period | Stock ledger |
| Purchase returns | Returned amount on purchase bills | Purchase register |
| Supplier/item spend | Purchase lines grouped by supplier/item/account | Purchase register |

Salesperson ranking is not shown because the fixture does not record a salesperson dimension on
invoices; the panel states this explicitly rather than inferring one.

### 4.5 Inventory

| Metric | Calculation | Source |
|---|---|---|
| Inventory value | Closing signed `103xxx` balances | Posted journals |
| Stock receipts | Valued receipt movements in period | Stock ledger |
| Stock issues | Absolute valued issue movements in period | Stock ledger |
| Net stock movement | Receipts − issues | Stock ledger |
| Movement reconciliation | Opening + receipts − issues = closing | Stock ledger and inventory control |
| Warehouse valuation | As-at stock moves grouped by warehouse | Stock ledger |
| Item-group valuation | As-at stock value grouped by item group | Stock ledger and item master |
| Reorder position | On-hand quantity vs configured reorder level | Stock ledger and item master |
| Batch/expiry | Batch quantity and expiry where batch tracking exists | Batch register |
| Exceptions | Negative quantities or valuation anomalies | Stock ledger |

The inventory dashboard redacts value fields when `inventory.value` is denied.

### 4.6 Fixed assets

| Metric | Calculation | Source |
|---|---|---|
| Original cost | Asset register cost as at period end | Asset register |
| Accumulated depreciation | Opening depreciation + posted depreciation movements | Asset movements |
| Net book value | Cost + revaluation − accumulated depreciation − impairment | Asset register/movements |
| Depreciation in period | Depreciation movements in period | Asset movements |
| Category composition | NBV grouped by asset category | Asset register |
| Cost/NBV trend | Cumulative cost and NBV at each month end | Asset register/movements |
| Reconciliation | Register cost/depreciation/impairment vs ledger control accounts | Asset register and posted journals |
| Next-period expectation | Cost × configured annual rate ÷ 12, labelled as a policy expectation | Asset configuration |

The fixture's register and ledger reconcile exactly. The next-period expectation is not a posted
amount or a forecast of asset values.

### 4.7 Manufacturing and WIP

| Metric | Calculation | Source |
|---|---|---|
| Manufacturing WIP | Closing `103002` balance | Posted journals |
| Production cost | Completed production batch cost | Manufacturing register |
| Production batches | Count of completed batches | Manufacturing register |
| Open work orders | Work orders not released/closed | Work-order register |
| Active BOMs | Active definitions | BOM register |
| Work-order progress | Produced quantity ÷ ordered quantity | Work-order register |
| Project WIP | Capitalised project costs less releases | WIP register |

Manufacturing and project WIP retain separate meanings and registers. No actual-versus-BOM variance
is inferred without a completed production batch.

### 4.8 Projects

| Metric | Calculation | Source |
|---|---|---|
| Project invoiced | Gross invoiced value on linked invoices in the period | Sales register and project code |
| Project collections | Paid amounts on linked invoices in the period | Sales register |
| Project outstanding | Open balances on linked invoices in the period | Sales register |
| Project revenue (net) | Net invoice value linked to projects in the period | Sales register |
| BOQ cost budget | Active BOQ quantity × rate | Project BOQ |
| Recorded project cost | Source-linked project costs in the period | WIP/project cost register |
| Project WIP | Capitalised costs less releases | WIP register |
| Unallocated revenue | Period net invoiced revenue − project-linked net revenue | Sales register |

Project profitability is not displayed because the fixture has no recorded project cost. The page
says so. Project invoiced = collections + outstanding for the period and reconciles to the portfolio.

### 4.9 Payroll and commissions

| Metric | Calculation | Source |
|---|---|---|
| Payroll gross | Gross pay in latest approved/paid run on or before reporting date | Payroll run/payslips |
| Net pay | Net pay in the same run | Payroll run/payslips |
| Deductions | Retained deductions total | Payroll run/payslips |
| Employer contributions | Retained employer contribution total | Payroll run/payslips |
| Headcount | Active employees | Employee register |
| Commission liability | Approved commissions not paid | Commission register |
| Draft commissions | Draft, not accrued | Commission register |
| Paid commissions | Paid/settled records | Commission register |

Payroll values are subject to `people.salary` and payroll field permissions. Payroll is periodic; the
latest run is shown with its period rather than silently treated as the selected month.

### 4.10 POS

| Metric | Calculation | Source |
|---|---|---|
| POS net sales | Completed POS sales net of tax in period | POS register |
| POS transactions | Completed sales count in period | POS register |
| Average transaction | Net sales ÷ transaction count | Derived |
| Open till sessions | Current sessions with status open | Till register |
| Method composition | Tendered amount by method | POS tenders |
| Item performance | POS line quantity × price | POS sales |
| Returns | Completed returns in period | POS return register |
| Session reconciliation | Cash/card totals and variance | Till register |

The current fixture has no completed POS sales until a sale is made. It shows configuration and an
honest empty state; it does not fabricate a heatmap or sales trend.

### 4.11 Tax

| Metric | Calculation | Source |
|---|---|---|
| Tax collected | Credit movements on tax liability accounts in period, cross-checked to invoice tax | Posted journals and sales register |
| Tax payable | Sum of positive signed balances across tax-subtype accounts | Posted journals |
| Tax recoverable | Sum of positive opposite balances across tax-subtype accounts | Posted journals |
| Net tax position | Payable − recoverable | Posted journals |
| Tax balances | Signed credit − debit per tax account | Posted journals |
| Withholding/advance tax | Signed balances on configured withholding/advance accounts | Posted journals |
| Document tax by authority | Sales and purchase invoice tax grouped by normalized authority code | Invoice register |
| Statutory status | Connector enablement, retained submissions and open exceptions | Integration store |
| Filing obligations | Only from an enabled, configured filing calendar | Authority configuration |

`AUTH-FBR` and `FBR` are normalized to one authority in the document-tax panel. Simulated authority
acknowledgements are not statutory compliance. No filing dates are inferred when no calendar exists.

### 4.12 Controls and exceptions

| Metric | Calculation | Source |
|---|---|---|
| Pending approvals | Requests with pending/returned status | Approval register |
| Overdue invoices/bills | Open documents past due as at the reporting date | Invoice registers |
| Bank exceptions | Open external statement differences | Integration store |
| Import exceptions | Batches with validation errors | Import store |
| Negative stock | Item/warehouse balances below zero | Stock ledger |
| WIP to release | Unreleased cost entries | WIP register |
| Statutory exceptions | Failed/unknown submissions | Statutory submission register |

Every exception links to the authoritative record or workflow. A clean result says no exception was
detected; it is not an empty or missing panel.

## 5. Dashboard access and field restrictions

Dashboard-level visibility is evaluated against the current effective role:

| Dashboard | Required access |
|---|---|
| Executive overview | Reports → trial balance and `reports.cogs` field |
| Financial performance | Reports → profit and `reports.cogs` |
| Financial position | Reports → position |
| Cash and liquidity | Accounting → cash or Reports → cash flow |
| Receivables | Reports → ageing |
| Payables | Reports → ageing and purchases/parties access |
| Sales performance | Sales → invoices or sales dashboard |
| Purchasing performance | Purchases → bills or purchases dashboard |
| Inventory | Inventory → balances/dashboard |
| Fixed assets | Assets → register/dashboard |
| Manufacturing and WIP | Manufacturing → production/dashboard |
| Projects | Projects → costs/BOQ |
| Payroll and commissions | People → payroll, `people.salary`, `payroll.gross` |
| POS and retail | POS → transactions/dashboard |
| Tax | Tax → entries |
| Controls and exceptions | Approvals → pending |

Unavailable dashboards are omitted from the library; direct links show an access-restricted panel
without figures. If a role cannot open the flagship executive overview, the Overview destination
shows the first permitted dashboard with an explicit note; it does not leak restricted figures. Metric tiles, charts, tables, exceptions and designer palette items are gated.
`inventory.value`, `reports.cogs`, `people.salary`, `payroll.gross` and payroll field restrictions
redact amounts. The browser fixture does **not** substitute for backend row-level scope; the server
must recompute identity, membership, page support, denial, role grant, resource scope, limits,
lifecycle, period, approval and field restrictions on every request.

## 6. Designer and personal layouts

The designer supports:

- create from blank or any of the 16 default blueprints;
- duplicate a standard dashboard into My dashboards;
- add approved metrics, line charts, tables and exception lists;
- reorder, remove and resize components (third/half/two-thirds/full);
- edit title, description and personal/shared visibility;
- save, duplicate, restore the template and delete.

Personal layouts are registered under `dashboard-store` and survive session navigation. Each
layout carries an owner; another user sees it only when it is marked shared. Editing, restoring and
deleting remain owner-only. A shared view renders the saved components through the viewer's own
dashboard and field permissions; customising a shared layout creates a personal copy. The browser
fixture is not durable; production persistence requires a personal-dashboard table with owner,
business, version, components, permissions and sharing rules.

Example component:

```json
{
  "type": "chart",
  "key": "revenue-expense",
  "span": 8,
  "title": "Financial performance",
  "dataSource": "posted-journals",
  "permission": "reports.profit",
  "comparison": "previous-period",
  "drillThrough": "reports/profit"
}
```

The designer exposes approved data sources only. It has no SQL editor, arbitrary code, unrestricted
formula language or competing financial calculation engine.

## 7. Studio application dashboards

Studio application dashboards use the same visualization primitives and register data:

- metric strip: application records, open items, and the first configured report's currency totals;
- records by state donut;
- register volume bars;
- configured report table, with related-record aggregates and variance columns;
- recent application activity with direct record links.

The dashboard is composed from the installed application definition and its first configured
operational report. Adding or changing a report in Studio Builder changes the report columns,
aggregates and therefore the dashboard. Layout composition is currently a standard application
presentation; a per-application dashboard layout editor is not implemented. No Core ledger figures
are imported into Studio, and no customer records are shared between businesses.

## 8. Ops overview

Platform operations uses the same visual language for commercial and infrastructure posture:
businesses, Core/Studio subscribers, installations, releases, AI seats, product mix, operating
exceptions and the businesses/products register. It contains no customer accounting data and no AI
assistant interface. It is generated from platform administration fixtures, not a configurable BI
designer.

## 9. Backend requirements

### 9.1 Dataset contract

Every component must return:

```json
{
  "dashboardId": "executive",
  "componentId": "revenue",
  "metric": "revenue",
  "unit": "PKR",
  "value": "3356138.16",
  "displayValue": "PKR 3.36M",
  "from": "2026-11-01",
  "to": "2026-11-30",
  "comparison": {"from": "2026-10-01", "to": "2026-10-31", "value": "180.00"},
  "calculatedAt": "2026-12-04T00:00:00Z",
  "sourceVersion": "journal-ledger-v1",
  "permissions": ["reports.trial"],
  "fieldRestrictions": ["reports.cogs"],
  "drillThrough": "reports/profit",
  "reconciliation": {"control": "3356138.16", "difference": "0.00"}
}
```

The server must return authoritative values, not raw rows for client-side balance computation.
Source identifiers and calculation rules must be inspectable.

### 9.2 Proposed endpoints

- `GET /api/bi/catalogue` — permitted dashboards, components, metrics and definitions.
- `GET /api/bi/dashboards/:id?from=&to=&compare=&filters=` — component data.
- `GET /api/bi/metrics/:key?from=&to=` — single metric with comparison and source evidence.
- `POST /api/bi/dashboards` — create personal layout from a validated blueprint.
- `PATCH /api/bi/dashboards/:id` — save owned layout with optimistic version.
- `POST /api/bi/dashboards/:id/duplicate` — copy defaults/owned layouts.
- `DELETE /api/bi/dashboards/:id` — logical removal/retention.
- `GET /api/studio/installations/:id/dashboard` — application-owned aggregates.
- `GET /api/ops/dashboard` — platform commercial/operational posture.

### 9.3 Query and integrity obligations

- PostgreSQL authoritative transactions; exact decimals; no floating-point balances.
- Reporting date and period end are explicit inputs; no server "now" substitution.
- Open-item ageing must use allocations/returns/write-offs as at the reporting date, not the current
  balance unless the current balance is the requested position.
- Stock valuation as at date must use the configured costing layers and blocks impossible positions.
- Asset register-as-at must use acquisition, transfer, disposal, revaluation, impairment and
  depreciation events by date.
- Payroll uses retained payslip snapshots; never recompute historical pay from current contracts.
- POS uses completed sale/return records; no fake heatmap cells.
- Tax ledger and invoice document tax remain separate; authority normalization must be configured.
- Dashboard definitions and personal layouts are versioned and permission-filtered. Sharing must not
  grant underlying data access.
- All figures must carry reconciliation evidence against the ledger/subledger control.
- Row-level resource scope, field restrictions, explicit denial, membership status, entitlement,
  period lock, approval state and limits are re-evaluated on every request.

### 9.4 Caching and performance

Caching is permitted only with an explicit source version/as-of key and invalidation on posting,
cancellation, reversal, return, allocation, valuation, depreciation, payroll, tax or configuration
change. A stale cache must not be presented as current. Dashboard requests must be bounded by
period, entity, scope and component count; no unbounded scans.

## 10. Verification and evidence

Retained commands:

```text
npm run design:test
npm run design:browser
npm run design:audit
npm run check
python3 tools/validate_plan.py
npm run design:print-evidence
npm run design:statutory-evidence
npm run design:dashboard-evidence
```

At the 4 December 2026 dashboard checkpoint:

- 231 design tests pass.
- 51/51 browser journeys pass, including `dashboards` and `studio-dashboards`.
- 220 business routes / 1,320 route-wide checks at 1440/768/390 light/dark pass.
- 102 portal routes pass the route audit.
- 68 dashboard evidence screenshots are captured under `docs/design/evidence/` and indexed in
  `dashboard-evidence.json`: 16 defaults × 2 themes at 1440 full page; representative 1280/768
  captures; exact 390px light/dark captures for executive, receivables, inventory, projects,
  payroll and controls; Ops and Studio application dashboards light/dark; designer and My
  dashboards light/dark.

Three self-audit cycles were performed: functional/accounting reconciliation; layout, table,
permission and responsive correction; and full regression/audit/evidence confirmation. These are
self-audits, not independent acceptance.

## 11. Known limitations and boundaries

- The fixture has only November 2026 transaction data. Prior-month comparisons often show `No
  prior-period data` or `Prior base too small`; they are not fabricated.
- Project costs, production batches and completed POS sales are empty in the base fixture, so those
  dashboards show honest empty states until records are created. Construction/school Studio records
  are seeded operational examples.
- Open invoice/bill balances are retained current balances; the backend must reconstruct historical
  balances for prior reporting dates.
- Resource scope is enforced in the existing register/workflow fixture and dashboard category/field
  gates, but not as full row-level dashboard scope in the browser. The backend must enforce it.
- Personal dashboard persistence, cross-user sharing, scheduled refresh, exports to external
  destinations and durable dashboard definitions are not implemented in the browser fixture.
- Studio application dashboards use the first configured report and a standard layout; a full
  per-application dashboard layout editor is not implemented.
- No production PostgreSQL, live authority, paid inference, R2/object storage, durable scheduler,
  customer activation, DNS/TLS/tunnel change or independent acceptance is claimed.
