# Module pages

Generated from `docs/design/save/ui/pages-map.js` by
`docs/design/build/make-page-docs.mjs`. The rail reads the same file, so this page
and the application cannot disagree. Do not edit by hand.

States: **built** working screen · **partial** working, covers part of the page ·
**planned** mapped, not built.


## import (import)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | New import `new` | built | Select an import type, upload a CSV, map columns, validate, preview and confirm one numbered batch. |
| 2 | Import history `history` | built | Every completed or rejected batch with its source file, mapping, row results, errors and created record references. |
| 3 | Opening balances `opening` | built | Opening receivables, payables, ledger, inventory, assets and people, reconciled without repeating a migration. |
| 4 | Data templates `templates` | built | Downloadable column templates for every supported master, opening and transaction import. |
| 5 | Validation and reconciliation `validation` | built | Retained row-level errors, duplicate-file protection and reconciliation of imported opening information. |

## Sales (sales)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | built | Open sales orders, quotation pipeline, order value and orders awaiting an invoice. |
| 2 | Quotations `quotations` | built | Quotations with lines, validity, status and conversion to a sales order. |
| 3 | Sales orders `orders` | built | Confirmed and draft sales orders with partial fulfilment, invoicing and cancellation. |
| 4 | Sales invoices `invoices` | built | Invoice register and editor with document, payment and inventory status, returns and linked conversions. |
| 5 | Deliveries `deliveries` | built | Delivery documents created from confirmed sales orders; stock issues with batch links. |
| 6 | Customers `parties` | built | Customer master shared with Accounting, with terms and status. |

## Purchases (purchases)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | built | Open purchase orders, RFQs, order value and orders awaiting a bill. |
| 2 | Requests for quotation `rfqs` | built | RFQs with lines, validity, supplier replies and conversion to a purchase order. |
| 3 | Purchase orders `orders` | built | Draft and confirmed purchase orders with partial receipts, billing and cancellation. |
| 4 | Purchase bills `bills` | built | Supplier bill register and editor with payment and inventory status, returns and linked conversions. |
| 5 | Goods receipts `receipts` | built | Receipt documents created from confirmed purchase orders; stock receipts with batch links. |
| 6 | Suppliers `parties` | built | Supplier master shared with Accounting, with terms and status. |

## Accounting (accounting)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | built | Position and work waiting: four figures with their basis, what needs action, one real trend, recent journals. |
| 2 | General ledger `ledger` | built | One account or all accounts, running balance, column view and full record, import. |
| 3 | Journal entries `journals` | built | Register of every journal with state, source, party and totals; new journal opens a full page form. |
| 4 | Parties `parties` | built | Customers and suppliers with terms, credit limits, balances and status; a row opens the party page with its statement and access. |
| 5 | Cash & bank `cash` | built | Register of cash and bank sub-accounts with balances, and a form that records the bank reference and the projects and locations each one may be used on. |
| 6 | Payment / Receipts `payments` | built | Register of receipts and payments with type, party and method filters; a document may use bank, cash or an existing advance, is allocated oldest-first and keeps the remainder as an advance. |
| 7 | Advances `advances` | built | Customer advances received and supplier advances paid, with balances, vouchers and adjustment against open documents. |
| 8 | Opening balances `opening` | built | Opening receivables, payables and inventory with reconciliation controls. |
| 9 | Recurring entries `recurring` | built | Recurring journals and their schedules, preview only. |
| 10 | Period close `close` | built | Close checklist, sign-off and period lock. |
| 11 | Chart of accounts `coa` | built | Accounts and accounting groups: 40-account six-digit chart with head, group, control, currency, state and closing balance; six-digit new-account validation; group register and form. |

## Inventory (inventory)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | built | Stock value, value by warehouse, below reorder, movements today, movers. |
| 2 | Items `items` | built | The shared item master with stock fields: tracked, costing, reorder point. |
| 3 | Default accounts `defaults` | built | Default inventory, cost-of-sales, income and expense accounts by event and item group. |
| 4 | Item groups `groups` | built | Tree for reporting, default accounts and tax defaults. |
| 5 | Warehouses & locations `warehouses` | built | Stores and bins with their balances, branch mapping and accounts. |
| 6 | Stock balances `balances` | built | Quantity and value per item and warehouse, last movement, average cost. |
| 7 | Inventory ledger `movements` | built | Every inventory movement with item, warehouse, quantity, source document and reason. New inventory entry form plus invoice-linked partial receipts/issues; balances derive from these lines. |
| 8 | Batches `batches` | built | Purchase and production batches with received and remaining quantity, expiry, source, warehouse and blocked status. Opening batches capture existing stock when tracking is enabled. |
| 9 | Goods receipt `receipts` | built | Receive against a bill or order; posts movement and clearing entry. |
| 10 | Delivery note `delivery` | built | Issue against an invoice; cost leaves at the item method. |
| 11 | Transfers `transfers` | built | Move quantity between warehouses at unchanged total value. |
| 12 | Stock count `counts` | built | Count sheet, variance, approval; variance becomes an adjustment. |
| 13 | Adjustments & write-offs `adjustments` | built | Every adjustment with reason, account, approval and evidence. |
| 14 | Valuation & costing `valuation` | built | Costing method, revaluation, NRV write-down, impairment, landed cost. |
| 15 | Reorder & alerts `reorder` | built | Items below reorder point with suggested quantities. |
| 16 | Reports `reports` | built | Stock ledger, movement summary, valuation, ageing, margin by item. |
| 17 | Settings `settings` | built | Default accounts per movement type, units, costing, negative stock. |

## Manufacturing (manufacturing)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | built | Open work orders, material shortages, capacity load, cost variance. |
| 2 | Bills of material `boms` | built | Versioned components and operations per finished item. |
| 3 | Routings `routings` | built | Operation sequence, work centres and standard times. |
| 4 | Work centres `work-centres` | built | Capacity, cost rate and calendar per centre. |
| 5 | Planning `planning` | built | Demand, shortages, suggested production and purchase. |
| 6 | Simple production `production` | built | Consume stock inputs, absorb eligible costs and receive a finished batch without a mandatory BOM. |
| 7 | Work orders `orders` | built | Release, material issue, production receipt, close. |
| 8 | Scrap & rework `scrap` | built | Loss, rework loops and their cost effect. |
| 9 | Subcontracting `subcontracting` | built | Send material out, receive the finished item, reconcile cost. |
| 10 | Costing `costing` | built | Standard versus actual, variance analysis per order. |
| 11 | Reports `reports` | built | Order status, material consumption, efficiency, yield. |

## Point of sale (pos)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | built | Sales today, till status, top items, voids and discounts. |
| 2 | Transactions `transactions` | built | One register of completed sales and returns with tender, refund and linked records. |
| 3 | Checkout `checkout` | built | Fast sale: items, quantity, price, tender, receipt. |
| 4 | Till sessions `tills` | built | Open, count, close and reconcile a till against its sales. |
| 5 | Tenders `tenders` | built | Cash, card and mixed tender handling with change. |
| 6 | Discounts & overrides `discounts` | built | Rules, limits and who may approve an override. |
| 7 | Returns `returns` | built | Return a sale line, refund or credit, with receipt reference. |
| 8 | Cash counts `counts` | built | Physical count per till, variance and sign-off. |
| 9 | Profiles `profiles` | built | Receipt identity, tax defaults, price list and permitted actions. |

## Fixed assets (assets)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | built | Net book value, depreciation this period, assets due, disposals. |
| 2 | Asset register `register` | built | Every asset with cost, accumulated depreciation and location. |
| 3 | Categories `categories` | built | Depreciation method and accounts per class of asset. |
| 4 | Acquisitions & CWIP `acquisitions` | built | Capitalise cost, including capital work in progress. |
| 5 | Depreciation `depreciation` | built | Run the period charge, review before posting. |
| 6 | Impairment & revaluation `impairment` | built | Write down or revalue with evidence and approval. |
| 7 | Transfers `transfers` | built | Move custody between branches or people. |
| 8 | Disposals `disposals` | built | Sell or scrap, with gain or loss posted. |
| 9 | Opening assets `opening` | built | Opening asset import and reconciliation without duplicating opening GL balances. |

## People & payroll (people)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | HR dashboard `dashboard` | built | Headcount, salary cost, pending leave, last payroll and contracts ending soon. |
| 2 | Employees `employees` | built | Employee master with department, position, manager, join and separation dates, bank and salary package. |
| 3 | Contracts `contracts` | built | Versioned employment contracts with dates, structure, leave entitlement, benefits and description. |
| 4 | Pay structures `structures` | built | Pay structures and components with fixed, percent, attendance, units and custom formula rules. |
| 5 | Attendance `attendance` | built | Dated attendance register feeding payroll present, absent, leave and overtime inputs. |
| 6 | Working calendars `calendars` | built | Working-day schedules applied to payroll periods and proration. |
| 7 | Leave `leave` | built | Leave types, entitlement, requests, approval and rejection with overlap guards. |
| 8 | Payroll runs `payroll` | built | Draft, calculate, approve and pay payroll runs with linked payslips. |
| 9 | Payslips `payslips` | built | Employee payslips with earnings, deductions, gross and net. |
| 10 | Benefits `benefits` | built | Contract-linked benefits with amount, taxable flag and effective dates. |

## Projects (projects)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Projects `projects` | built | Every project with its code, status, manager, accounts and ledger totals. |
| 2 | Dashboard `dashboard` | planned | Project profit, cost against budget, unbilled work, overdue deliverables. |
| 3 | Project accounts `accounts` | planned | Which accounts belong to which project, and which are head office. |
| 4 | Budget `budget` | planned | Cost and revenue budget per project against actual. |
| 5 | Project access `access` | planned | Which people may see or post to which projects. |

## CRM (crm)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | planned | Pipeline value, win rate, activities due. |
| 2 | Leads `leads` | planned | Unqualified contacts and their source. |
| 3 | Opportunities `opportunities` | planned | Qualified deals with stage, value and owner. |
| 4 | Contacts `contacts` | planned | People and their organisations. |
| 5 | Activities `activities` | planned | Calls, meetings and follow-ups with outcomes. |

## Finance (finance)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | planned | Cash position, runway, working capital, covenant headroom. |
| 2 | Cash position `cash-position` | planned | Balances, committed outflows and available cash. |
| 3 | Liquidity forecast `forecast` | planned | Rolling forecast from open items and commitments. |
| 4 | Working capital `working-capital` | planned | Receivable days, payable days, inventory days. |
| 5 | Credit & collection `credit-control` | planned | Exposure, limits, promises to pay, escalation. |
| 6 | Budgets & variance `budgets` | planned | Budget versus actual by account and period. |
| 7 | Profitability `profitability` | planned | Margin by customer, product and project. |
| 8 | Debt & facilities `facilities` | planned | Drawdowns, repayments, interest and covenants. |

## Taxes (tax)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Tax rules `rules` | built | System-numbered rules register and form: nature, several item groups or several items, rate and effective dates. Overlapping specific rules are blocked. Prices are tax-exclusive; control accounts and authorities come from Default accounts. |
| 2 | Authorities `authorities` | built | Authority register with six tax natures plus final sales tax payable; multi-nature form, registration, frequency, search, balances as at a date and sorting. |
| 3 | Tax ledger `entries` | built | Posted tax entries from invoices, bills, returns, adjustments and closings, filterable and sortable; an invoice/bill row opens its source, an adjustment or closing opens its prefilled form, and an opening entry opens a read-only record. Draft, pending and cancelled vouchers do not appear here. |
| 4 | Parties `parties` | built | Party balances for the six tax natures plus final sales tax payable, with as-at balances and Verified/Unverified. |
| 5 | Tax entry `adjustments` | built | Three clear entry types: adjustment, withholding payment and closing. Adjustment covers all six natures; the authority list and offset follow the nature. Closing works at the effective period-end date, rejects a filed-on date before the period end or any future date, and transfers sales tax to final payable or pays it. Status workflow New → Draft → Pending approval → Posted → Cancelled → Deleted. Save draft has no effect; Submit posts; Submit for approval waits; Cancel removes the effect; Delete is available only after cancellation. Header print icon and three-dot menu expose only valid actions. |
| 6 | Default accounts `defaults` | built | Six tax control accounts, six default authorities, closing accounts and the sales-tax calculation basis. |

## approvals (approvals)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Pending approval `pending` | built | Documents submitted and waiting for a decision. |
| 2 | My submissions `mine` | built | Requests I submitted, including those returned or rejected. |
| 3 | Returned for correction `returned` | built | Requests sent back with remarks; correct the source and resubmit. |
| 4 | Rejected `rejected` | built | Requests declined with a reason; retained for audit. |
| 5 | Completed `completed` | built | Approved requests and their posting outcome. |
| 6 | Policy `policy` | built | Approval thresholds, self-approval and direct-posting rules. |

## Reports & BI (reports)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Revenue `revenue` | built | Revenue dashboard with sales by customer and sales by item, from the same documents. |
| 2 | Ageing `ageing` | built | Receivable and payable ageing by bucket, from open documents and party balances. |
| 3 | Trial balance `trial` | built | Every account with opening, period debit, period credit and closing balance. |
| 4 | Profit or loss `profit` | built | Income and expenses for the period from the same ledger. |
| 5 | Financial position `position` | built | Assets, liabilities and equity with the balance check. |
| 6 | Cash flow `cashflow` | built | Direct cash movement from the cash and bank accounts. |
| 7 | Equity `equity` | built | Capital and accumulated result. |
| 8 | Report library `library` | built | All implemented reports with direct drill-through to their registers and schedules. |

## Documents (drive)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | built | Storage used, recent files, expiring links. |
| 2 | Folders `folders` | built | Folder tree with access rules per folder. |
| 3 | Files `files` | built | Upload, version and classify a file. |
| 4 | Evidence links `evidence` | built | Attach evidence to a document with hash and type. |
| 5 | Quotas `quotas` | built | Space per company and per folder. |
| 6 | Retention `retention` | built | How long each class of file is kept and what deletes it. |

## integrations (integrations)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Overview `overview` | built | Available statutory connectors, package entitlement, status, recent activity and compliance visibility. |
| 2 | FBR Digital Invoicing `fbr` | built | Guided FBR registration, sandbox/production environment, credential reference, locations, item classification, testing and independent activation. |
| 3 | PRA Electronic Invoicing `pra` | built | Guided PRA e-IMS registration, POS ID, service category, software fiscal-device reference, credential reference, testing and independent activation. |
| 4 | FBR Invoice Register `fbr-register` | built | Posted SAVEN invoices with FBR submission status, simulated acknowledgement reference, date, amounts and source access. |
| 5 | PRA Invoice Register `pra-register` | built | Posted SAVEN invoices with PRA submission status, simulated acknowledgement reference, date, amounts and source access. |
| 6 | Exceptions `exceptions` | built | Rejected, unconfirmed and pending statutory transmissions with response detail and linked retry. |
| 7 | Reconciliation `reconciliation` | built | Comparison of SAVEN invoice totals with retained statutory submission records and visible differences. |

## Integrations (apps)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | planned | Connected apps, failing webhooks, recent calls. |
| 2 | App registry `registry` | planned | Registered applications with scopes and owner. |
| 3 | API keys `keys` | planned | Issue, rotate and revoke keys with scope. |
| 4 | Webhooks `webhooks` | planned | Subscriptions, delivery log and retries. |
| 5 | Sandbox `sandbox` | planned | Test data and a safe place to call the API. |
| 6 | Logs `logs` | planned | Request log with correlation and outcome. |

## Assistant (assistant)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | planned | Usage, cost, refusals and tasks in progress. |
| 2 | Chat `chat` | planned | Ask a question against authorised records, with citations. |
| 3 | Actions & approvals `actions` | planned | Proposals that need a human decision before they run. |
| 4 | Knowledge `knowledge` | planned | What the assistant may read, and the fresh date. |
| 5 | Usage `usage` | planned | Tokens, cost and limits per seat. |
| 6 | Settings `settings` | planned | Model routing, privacy boundaries, retention. |

## Settings (settings)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Company `company` | built | Legal identity, addresses, base currency, fiscal year and the active period. |
| 2 | Accounting `accounting` | built | Tabs of registers with their own forms: numbering, control accounts, projects, locations, cost centres, party groups, item groups, approvals. Tax defaults and authorities live in the Taxes module. Accounting heads are only the five classes; accounts and groups live in the Chart page. |
| 3 | Inventory `inventory` | built | Costing method, negative stock, default warehouse and the inventory accounts. |
| 4 | Manufacturing `manufacturing` | built | Material issue policy, BOM requirement, default work centre and the manufacturing accounts. |
| 5 | Users `people` | built | Application identities, invitations, status, employee links and assigned roles. |
| 6 | Roles & permissions `roles` | built | Role definitions and a page/action access matrix with field restrictions and default limits. |
| 7 | Resource access `resource-access` | built | Per-user company, branch, project, warehouse, item, party, account, employee, POS and Drive scope. |
| 8 | Approval authority `approval-authority` | built | Preparation, submission, posting and approval limits by configured user. |
| 9 | Effective access `effective-access` | built | Deterministic review of roles, scopes, limits, field restrictions and proposed-operation decisions. |
| 10 | Access history `access-history` | built | Retained changes to users, roles, resource scopes and financial authority. |
| 11 | Periods `periods` | built | Every period with its state; the lock is the same switch as the close checklist. |
| 12 | Forms & fields `forms` | built | Standard field counts per form and the custom fields added to them. |
| 13 | Saved views `views` | built | Named list views with their filters, columns and sorting. |
| 14 | Print & templates `print` | built | Letterheads, paper sizes and what prints on a document. |

## Administration (admin)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | built | Sign-ins, failures, sessions, open incidents. |
| 2 | Authentication `auth` | built | Password policy, sessions and second factor. |
| 3 | Audit log `audit` | built | Every state change with actor, before and after. |
| 4 | Data export `export` | built | Export a company or the tenant, with scope and evidence. |
| 5 | Backups `backups` | built | Schedule, verify and restore. |
| 6 | Security `security` | built | Tenant isolation proof, key handling, incidents. |

## Subscription (subscription)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Your plan `plan` | planned | Modules enabled, seats and renewal date. |
| 2 | Usage `usage` | planned | What is consumed this period against the plan. |
| 3 | Invoices `invoices` | planned | SA7EN invoices for the subscription. |
| 4 | Payment method `payment` | planned | Card or manual settlement record. |
| 5 | Certificates `certificates` | planned | Monthly signed entitlement certificates. |

## Commerce (commerce)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Applications `applications` | planned | New business applications and their state. |
| 2 | Verification `verification` | planned | Identity and business checks before provisioning. |
| 3 | Provisioning `provisioning` | planned | Create the tenant, company and first user. |
| 4 | Subscriptions `subscriptions` | planned | Plans, changes and proration. |
| 5 | Entitlements `entitlements` | planned | What the tenant is entitled to, signed. |

## Operator (operator)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | planned | Fleet health, failed jobs, releases, alerts. |
| 2 | Businesses `businesses` | planned | Every tenant store with version, size and last backup. |
| 3 | Backups & restore `backups` | planned | Run, verify and restore a business store. |
| 4 | Releases `releases` | planned | Version, migrate and roll back with evidence. |
| 5 | Telemetry `telemetry` | planned | Errors, slow queries and queue depth. |
| 6 | Support access `support` | planned | Time-boxed access with an audit trail. |
| 7 | Nodes `nodes` | planned | Hosts, capacity and placement. |

## Offline (offline)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Connectivity `connectivity` | planned | What is reachable and what is queued. |
| 2 | Queue `queue` | planned | Commands waiting to sync, with conflicts. |
| 3 | Conflicts `conflicts` | planned | Two versions of the same record, resolved explicitly. |
| 4 | Offline scope `scope` | planned | Which screens may work offline and for how long. |

## Design system (design)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Themes `themes` | planned | Tokens, colour roles and contrast checks. |
| 2 | Navigation `navigation` | planned | Module and page structure used by every screen. |
| 3 | Brand `brand` | planned | Mark, wordmark and usage rules. |
| 4 | Components `components` | planned | Every component with its states. |
| 5 | Accessibility `accessibility` | planned | Focus, keyboard, contrast and screen readers. |

---

**26 modules · 193 pages · 138 built · 0 partial · 55 planned.**
