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
| 1 | Sales invoices `invoices` | built | Invoice register and editor with document, payment and inventory status, returns and linked conversions. |
| 2 | Dashboard `dashboard` | hidden | Open sales orders, quotation pipeline, order value and orders awaiting an invoice. |
| 3 | Quotations `quotations` | built | Quotations with lines, validity, status and conversion to a sales order. |
| 4 | Sales orders `orders` | built | Confirmed and draft sales orders with partial fulfilment, invoicing and cancellation. |
| 5 | Deliveries `deliveries` | built | Delivery documents created from confirmed sales orders; stock issues with batch links. |
| 6 | Customers `parties` | built | Customer master shared with Accounting, with terms and status. |

## Purchases (purchases)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Purchase bills `bills` | built | Supplier bill register and editor with payment and inventory status, returns and linked conversions. |
| 2 | Dashboard `dashboard` | hidden | Open purchase orders, RFQs, order value and orders awaiting a bill. |
| 3 | Requests for quotation `rfqs` | built | RFQs with lines, validity, supplier replies and conversion to a purchase order. |
| 4 | Purchase orders `orders` | built | Draft and confirmed purchase orders with partial receipts, billing and cancellation. |
| 5 | Goods receipts `receipts` | built | Receipt documents created from confirmed purchase orders; stock receipts with batch links. |
| 6 | Suppliers `parties` | built | Supplier master shared with Accounting, with terms and status. |

## Accounting (accounting)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | hidden | Cash, receivables and payables with the work needing attention and recent journals. |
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
| 1 | Items `items` | built | The shared item master with stock fields: tracked, costing, reorder point. |
| 2 | Dashboard `dashboard` | hidden | Stock value, value by warehouse, below reorder, movements today, movers. |
| 3 | Stock entries `entries` | built | One shared stock-entry surface for quick issue and the full receipt, issue, transfer, count and adjustment forms. |
| 4 | Default accounts `defaults` | built | Default inventory, cost-of-sales, income and expense accounts by event and item group. |
| 5 | Item groups `groups` | built | Tree for reporting, default accounts and tax defaults. |
| 6 | Warehouses & locations `warehouses` | built | Stores and bins with their balances, branch mapping and accounts. |
| 7 | Stock `balances` | built | Quantity and value per item and warehouse, last movement, average cost. |
| 8 | Stock ledger `movements` | built | Every inventory movement with item, warehouse, quantity, source document and reason. Balances derive from these lines. |
| 9 | Batches `batches` | built | Purchase and production batches with received and remaining quantity, expiry, source, warehouse and blocked status. Opening batches capture existing stock when tracking is enabled. |
| 10 | Goods receipt `receipts` | built | Receive against a bill or order; posts movement and clearing entry. |
| 11 | Delivery note `delivery` | built | Issue against an invoice; cost leaves at the item method. |
| 12 | Transfers `transfers` | built | Move quantity between warehouses at unchanged total value. |
| 13 | Stock count `counts` | built | Count sheet, variance, approval; variance becomes an adjustment. |
| 14 | Adjustments & write-offs `adjustments` | built | Every adjustment with reason, account, approval and evidence. |
| 15 | Valuation & costing `valuation` | built | Costing method, revaluation, NRV write-down, impairment, landed cost. |
| 16 | Reorder & alerts `reorder` | built | Items below reorder point with suggested quantities. |
| 17 | Reports `reports` | built | Stock ledger, movement summary, valuation, ageing, margin by item. |
| 18 | Settings `settings` | built | Default accounts per movement type, units, costing, negative stock. |

## Manufacturing (manufacturing)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Simple production `production` | built | Consume stock inputs, absorb eligible costs and receive a finished batch without a mandatory BOM. |
| 2 | Dashboard `dashboard` | hidden | Open work orders, material shortages, capacity load, cost variance. |
| 3 | Bills of material `boms` | built | Versioned components and operations per finished item. |
| 4 | Routings `routings` | built | Operation sequence, work centres and standard times. |
| 5 | Work centres `work-centres` | built | Capacity, cost rate and calendar per centre. |
| 6 | Planning `planning` | built | Demand, shortages, suggested production and purchase. |
| 7 | Work orders `orders` | built | Release, material issue, production receipt, close. |
| 8 | Scrap & rework `scrap` | built | Loss, rework loops and their cost effect. |
| 9 | Subcontracting `subcontracting` | built | Send material out, receive the finished item, reconcile cost. |
| 10 | Costing `costing` | built | Standard versus actual, variance analysis per order. |
| 11 | Reports `reports` | built | Order status, material consumption, efficiency, yield. |

## Point of sale (pos)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Checkout `checkout` | built | Fast sale: items, quantity, price, tender, receipt. |
| 2 | Dashboard `dashboard` | hidden | Sales today, till status, top items, voids and discounts. |
| 3 | Transactions `transactions` | built | One register of completed sales and returns with tender, refund and linked records. |
| 4 | Till sessions `tills` | built | Open, count, close and reconcile a till against its sales. |
| 5 | Tenders `tenders` | built | Cash, card and mixed tender handling with change. |
| 6 | Discounts & overrides `discounts` | built | Rules, limits and who may approve an override. |
| 7 | Returns `returns` | built | Return a sale line, refund or credit, with receipt reference. |
| 8 | Cash counts `counts` | built | Physical count per till, variance and sign-off. |
| 9 | Profiles `profiles` | built | Receipt identity, tax defaults, price list and permitted actions. |

## Fixed assets (assets)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Asset register `register` | built | Every asset with cost, accumulated depreciation and location. |
| 2 | Dashboard `dashboard` | hidden | Net book value, depreciation this period, assets due, disposals. |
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
| 1 | Payroll runs `payroll` | built | Draft, calculate, approve and pay payroll runs with linked payslips. |
| 2 | HR dashboard `dashboard` | hidden | Headcount, salary cost, pending leave, last payroll and contracts ending soon. |
| 3 | Employees `employees` | built | Employee master with department, position, manager, join and separation dates, bank and salary package. |
| 4 | Contracts `contracts` | built | Versioned employment contracts with dates, structure, leave entitlement, benefits and description. |
| 5 | Pay structures `structures` | built | Pay structures and components with fixed, percent, attendance, units and custom formula rules. |
| 6 | Attendance `attendance` | built | Dated attendance register feeding payroll present, absent, leave and overtime inputs. |
| 7 | Working calendars `calendars` | built | Working-day schedules applied to payroll periods and proration. |
| 8 | Leave `leave` | built | Leave types, entitlement, requests, approval and rejection with overlap guards. |
| 9 | Payslips `payslips` | built | Employee payslips with earnings, deductions, gross and net. |
| 10 | Benefits `benefits` | built | Contract-linked benefits with amount, taxable flag and effective dates. |
| 11 | Commissions `commissions` | built | Commission plans and approved, paid or clawed-back commissions attributed to employees, periods, metrics and source evidence. |
| 12 | Payroll liabilities & remittances `remittances` | built | Payroll withholding and contribution liabilities, remittance history and settlement reconciliation. |

## Projects (projects)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Projects `projects` | hidden | Every project with its code, status, manager, accounts and ledger totals. |
| 2 | Project costs & WIP `costs` | built | BOQ budget lines, source-linked project costs, project WIP recognition/release and reconciliation to the project WIP control account. |
| 3 | Project BOQ `boq` | built | Structured, versioned bill-of-quantities document with editable lines and retained version history. |
| 4 | Dashboard `dashboard` | hidden | Project profit, cost against budget, unbilled work, overdue deliverables. |
| 5 | Project accounts `accounts` | planned | Which accounts belong to which project, and which are head office. |
| 6 | Budget `budget` | planned | Cost and revenue budget per project against actual. |
| 7 | Project access `access` | planned | Which people may see or post to which projects. |

## CRM (crm)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | hidden | Pipeline value, win rate, activities due. |
| 2 | Leads `leads` | planned | Unqualified contacts and their source. |
| 3 | Opportunities `opportunities` | planned | Qualified deals with stage, value and owner. |
| 4 | Contacts `contacts` | planned | People and their organisations. |
| 5 | Activities `activities` | planned | Calls, meetings and follow-ups with outcomes. |

## Finance (finance)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Dashboard `dashboard` | hidden | Cash position, runway, working capital, covenant headroom. |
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
| 1 | Dashboard `dashboard` | hidden | Storage used, recent files, expiring links. |
| 2 | Folders `folders` | built | Folder tree with access rules per folder. |
| 3 | Files `files` | built | Upload, version and classify a file. |
| 4 | Evidence links `evidence` | built | System evidence linked to source documents, retained by source-record policy. |
| 5 | Quotas `quotas` | built | Space per company and per folder. |
| 6 | Retention `retention` | built | How long each class of file is kept and what deletes it. |

## integrations (integrations)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Overview `overview` | built | Statutory connectors, external sources, package entitlement, submission status and exceptions. |
| 2 | External sources `external` | built | Synthetic Shopify customer and bank statement sources with staged records, validation and sync outcomes. |
| 3 | Field mapping `mapping` | built | Explicit source-to-SAVEN field mappings, required targets and transforms for each external source. |
| 4 | Sync log & exceptions `sync-log` | built | Append-only external sync runs, outcomes, exception queue, retry and resolution evidence. |
| 5 | FBR Digital Invoicing `fbr` | built | Registration, connectivity, locations and item classification for FBR Digital Invoicing. |
| 6 | PRA Electronic Invoicing `pra` | built | Registration, POS identity and service classification for PRA electronic invoicing. |
| 7 | FBR Invoice Register `fbr-register` | built | Posted invoices with FBR submission status, references and source access. |
| 8 | PRA Invoice Register `pra-register` | built | Posted invoices with PRA submission status, references and source access. |
| 9 | Statutory exceptions `exceptions` | built | Rejected, unconfirmed and pending transmissions with linked retry. |
| 10 | Reconciliation `reconciliation` | built | SAVEN totals compared with retained statutory submissions. |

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
| 1 | Dashboard `dashboard` | built | Runs, proposals, refusals, simulated cost and the typed tool allow-list. |
| 2 | Ask `chat` | built | Ask a question against authorised posted records, with citations and explicit refusals. |
| 3 | Actions & approvals `actions` | built | Typed journal and reminder proposals requiring explicit human confirmation. |
| 4 | Knowledge `knowledge` | built | What the assistant may read, field exclusions and the fixture freshness date. |
| 5 | Usage `usage` | built | Simulated tokens, cost, refusals and retention of assistant runs. |
| 6 | Settings `settings` | built | Company consent, model routing, privacy boundaries and retention. |

## overview (overview)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Overview `overview` | built | Business overview, everyday work and future configurable dashboards. |
| 2 | Standard dashboards `standard` | built | Professional default dashboards drawn from authoritative report datasets. |
| 3 | My dashboards `mine` | built | Personal and shared dashboards for the signed-in user. |
| 4 | Dashboard designer `designer` | built | Configurable KPIs, charts, tables, filters and drill-through from approved datasets. |

## wip (wip)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | WIP register `register` | built | Work in progress by cost object, classification, status and reconciliation state. |
| 2 | Cost accumulation `costs` | built | Eligible source costs accumulated against WIP cost objects. |
| 3 | Completion & release `release` | built | Partial or full WIP recognition into output, asset or expense destinations. |
| 4 | WIP reconciliation `reconciliation` | built | Operational WIP subledger reconciled independently to posted control accounts. |
| 5 | Opening WIP `opening` | built | Opening WIP balances with source evidence and reconciliation. |

## access (access)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Users `users` | built | Users, invitations, account status and role assignments. |
| 2 | Roles `roles` | built | Standard and custom roles with page and action permissions. |
| 3 | Resource restrictions `resource-access` | built | Company, branch, project, warehouse, account, item and party restrictions. |
| 4 | Approval authority `approval-authority` | built | Financial limits and approval authority by user and role. |
| 5 | Effective access `effective-access` | built | Explain and review effective permissions for a user. |
| 6 | Access history `access-history` | built | Retained permission and assignment changes with actor, reason and dates. |
| 7 | Administrative delegation `administrators` | built | Grant view, review, user, role, permission and approval-authority administration within this module. |

## logs (logs)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Log export requests `requests` | built | Request, review and delivery status for authorized audit-log exports. |
| 2 | New log export request `new` | built | Choose dates, users, modules, categories and an export format. |
| 3 | What is logged `help` | built | Event categories, confidentiality and retention boundaries. |

## support (support)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Support tickets `tickets` | built | Support ticket register, status, priority and response history. |
| 2 | New support ticket `new` | built | Describe an issue, attach permitted evidence and relate SAVEN records. |
| 3 | Resolved tickets `closed` | built | Resolved and reopened ticket history. |

## Settings (settings)

| # | Page | State | Specification |
|---|---|---|---|
| 1 | Overview `overview` | built | Business setup, features, accounting, operations, documents, integrations and administration in one place. Access governance lives in Roles & Access. |
| 2 | Implementation guide `onboarding` | built | Evidence-based readiness checklist, next actions, recommended preset and go-live checks. |
| 3 | Company `company` | built | Legal identity, addresses, base currency, fiscal year and the active period. |
| 4 | Features & workflows `features` | built | Capability catalogue, presets, dependencies, impact previews, effective dates and configuration history. |
| 5 | Sales & purchases `sales-purchases` | built | Default payment terms, price basis, document workflows and approval links for selling and buying. |
| 6 | Assets `assets-settings` | built | Default register view, depreciation assumptions, capitalization threshold and asset-account links. |
| 7 | Point of sale `pos-settings` | built | Profiles, methods, discounts, sessions and receipt defaults with links to the authoritative POS records. |
| 8 | Tax `tax-settings` | built | Tax rules, authorities, control accounts, closing and reconciliation with links to the authoritative tax registers. |
| 9 | Integrations `integration-settings` | built | Connector status, statutory setup, mapping, logs, exceptions and reconciliation links. |
| 10 | Administration `administration-settings` | built | Audit, export, recovery, subscription and support boundaries. |
| 11 | Accounting `accounting` | built | Numbering, control accounts, dimensions and approval defaults for accounting. |
| 12 | Inventory `inventory` | built | Costing method, negative stock, default warehouse and the inventory accounts. |
| 13 | Manufacturing `manufacturing` | built | Material issue policy, BOM requirement, default work centre and the manufacturing accounts. |
| 14 | Periods `periods` | built | Every period with its state; the lock is the same switch as the close checklist. |
| 15 | Forms & fields `forms` | built | Standard field counts per form and the custom fields added to them. |
| 16 | Saved views `views` | built | Named list views with their filters, columns and sorting. |
| 17 | Print & templates `print` | built | Letterheads, paper sizes and what prints on a document. |
| 18 | Communication channels `communications` | built | Email and WhatsApp sender, provider and consent readiness. |
| 19 | Communication templates `communication-templates` | built | Versioned Email and WhatsApp message templates with document and consent rules. |
| 20 | Communication consent `communication-consent` | built | Party/channel consent decisions with basis, evidence and withdrawal history. |
| 21 | Compose communication `communication-compose` | built | Prepare a simulated message from a posted document with channel and consent checks. |
| 22 | Delivery log `communication-delivery` | built | Retained simulated attempts, blocked/failed outcomes, retries and correlation. |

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

**31 modules · 231 pages · 172 built · 0 partial · 46 planned.**
