// Generated from contracts/capability-catalog-v1.json. Do not edit by hand.
// Run: node tools/build-capability-catalog.mjs
export const CAPABILITY_CONTRACT = {
  "version": 3,
  "status": "DESIGN_DRAFT_NOT_APPROVED",
  "authority": "docs/design/OWNER-MANDATE-2026-12-01.md",
  "scopeNote": "Capability contract for Core, Studio, Publisher and AI design. Not evidence of production entitlement, deployment or acceptance. Studio and AI are independent products; AI does not require the general Integrations add-on.",
  "layers": {
    "entitlement": {
      "authority": "commercial contract and platform administration",
      "selfServiceableByBusiness": false,
      "records": [
        "plan",
        "base users",
        "extra seats",
        "integration upgrade",
        "named AI seats",
        "statutory connector allocation",
        "validity"
      ]
    },
    "capability": {
      "authority": "business configuration",
      "selfServiceableByBusiness": true,
      "records": [
        "capability id",
        "enabled state",
        "policy version",
        "effective date",
        "actor",
        "reason",
        "impact preview"
      ]
    },
    "permission": {
      "authority": "access policy",
      "selfServiceableByBusiness": true,
      "records": [
        "role",
        "page/action",
        "record/resource scope",
        "field restriction",
        "limit",
        "approval authority",
        "assignment"
      ]
    },
    "preference": {
      "authority": "personal view",
      "selfServiceableByBusiness": true,
      "records": [
        "saved view",
        "columns",
        "density",
        "favourites",
        "recents",
        "local display"
      ]
    }
  },
  "transitionClasses": {
    "visibility-only": {
      "description": "Shows or hides navigation, pages, fields or actions without changing postings or obligations.",
      "requiresImpactPreview": false,
      "requiresEffectiveDate": false,
      "requiresReconciliation": false,
      "requiresAuthorizedResolution": false
    },
    "behavior": {
      "description": "Changes workflow defaults or available operations while preserving history.",
      "requiresImpactPreview": true,
      "requiresEffectiveDate": true,
      "requiresReconciliation": false,
      "requiresAuthorizedResolution": "when open work depends on the current behaviour"
    },
    "accounting-sensitive": {
      "description": "Changes postings, valuation, tax, control accounts, WIP or financial obligations.",
      "requiresImpactPreview": true,
      "requiresEffectiveDate": true,
      "requiresReconciliation": true,
      "requiresAuthorizedResolution": "when open stock, orders, WIP, obligations or unreconciled balances exist"
    },
    "entitlement": {
      "description": "Commercial plan or add-on change; not self-serviceable from ordinary business settings.",
      "requiresImpactPreview": true,
      "requiresEffectiveDate": true,
      "requiresReconciliation": false,
      "requiresAuthorizedResolution": "owner or operator authorization"
    }
  },
  "entitlementModel": {
    "plan": "design-base",
    "illustrativeOnly": true,
    "baseUsers": 1,
    "extraSeats": 5,
    "integrationUpgrade": true,
    "namedAiSeats": 2,
    "aiBudgetUnits": 25,
    "statutoryConnectorAllocation": "owner-commercial-decision-pending",
    "ownerRatios": [
      100,
      25,
      150,
      25
    ],
    "note": "Indicative owner commercial ranges, not fixed production tariffs. Pricing, entitlement, capability, permission and AI allowances are independent layers. Studio pricing and application-seat packaging remain owner commercial decisions. AI is independent of the Integrations add-on.",
    "currency": "PKR",
    "baseSubscription": {
      "min": 5000,
      "max": 8000,
      "period": "month",
      "includes": "one named user"
    },
    "extraUser": {
      "min": 2000,
      "max": 4000,
      "period": "month",
      "unit": "named user"
    },
    "integrationsAddon": {
      "amount": 6000,
      "period": "month",
      "unit": "business",
      "note": "Charged once per business, not per user"
    },
    "aiSeat": {
      "min": 3000,
      "max": 4000,
      "period": "month",
      "unit": "enabled named seat"
    },
    "indicative": true,
    "supportAddon": true,
    "supportNote": "Business support entitlement; essential security/recovery channels remain outside premium support.",
    "studioPlan": "owner-commercial-decision-pending",
    "studioNamedUsers": "owner-commercial-decision-pending",
    "studioApplicationSeats": "owner-commercial-decision-pending",
    "aiIntegrationsDependency": false
  },
  "presets": [
    {
      "id": "services",
      "name": "Services",
      "description": "Professional services with projects and simple buying.",
      "capabilities": [
        "ACC-CORE",
        "ACC-TAX",
        "ACC-BANK-REC",
        "SELL-CORE",
        "SELL-QUOTES",
        "BUY-CORE",
        "PROJ-BASIC",
        "DOC-PRINT",
        "DOC-EMAIL",
        "IMPORT-CORE",
        "INTEGRATIONS-CORE",
        "APPROVALS-CORE",
        "ACCESS-CORE",
        "SETTINGS-FEATURES",
        "PEOPLE-PAYROLL"
      ]
    },
    {
      "id": "trading",
      "name": "Trading",
      "description": "Buy, stock and sell goods with quotations, orders and fulfilment.",
      "capabilities": [
        "ACC-CORE",
        "ACC-TAX",
        "ACC-BANK-REC",
        "SELL-CORE",
        "SELL-QUOTES",
        "SELL-FULFIL",
        "BUY-CORE",
        "BUY-ORDERS",
        "INV-CORE",
        "INV-BATCHES",
        "DOC-PRINT",
        "DOC-EMAIL",
        "IMPORT-CORE",
        "INTEGRATIONS-CORE",
        "APPROVALS-CORE",
        "ACCESS-CORE",
        "SETTINGS-FEATURES",
        "PEOPLE-PAYROLL"
      ]
    },
    {
      "id": "retail",
      "name": "Retail",
      "description": "Trading plus optional POS, sessions and cash control.",
      "capabilities": [
        "ACC-CORE",
        "ACC-TAX",
        "ACC-BANK-REC",
        "SELL-CORE",
        "BUY-CORE",
        "INV-CORE",
        "INV-BATCHES",
        "POS-CORE",
        "POS-SESSIONS",
        "DOC-PRINT",
        "DOC-EMAIL",
        "IMPORT-CORE",
        "INTEGRATIONS-CORE",
        "APPROVALS-CORE",
        "ACCESS-CORE",
        "SETTINGS-FEATURES",
        "PEOPLE-PAYROLL"
      ]
    },
    {
      "id": "production",
      "name": "Production",
      "description": "Trading with simple production, assets and project cost accumulation.",
      "capabilities": [
        "ACC-CORE",
        "ACC-TAX",
        "ACC-BANK-REC",
        "SELL-CORE",
        "SELL-QUOTES",
        "BUY-CORE",
        "BUY-ORDERS",
        "INV-CORE",
        "INV-BATCHES",
        "INV-MFG",
        "ASSET-CORE",
        "PROJ-BASIC",
        "DOC-PRINT",
        "DOC-EMAIL",
        "IMPORT-CORE",
        "INTEGRATIONS-CORE",
        "APPROVALS-CORE",
        "ACCESS-CORE",
        "SETTINGS-FEATURES",
        "PEOPLE-PAYROLL"
      ]
    },
    {
      "id": "projects",
      "name": "Projects",
      "description": "Project accounting with BOQ, WIP and controlled recognition.",
      "capabilities": [
        "ACC-CORE",
        "ACC-TAX",
        "ACC-BANK-REC",
        "SELL-CORE",
        "BUY-CORE",
        "PROJ-BASIC",
        "DOC-PRINT",
        "DOC-EMAIL",
        "IMPORT-CORE",
        "INTEGRATIONS-CORE",
        "APPROVALS-CORE",
        "ACCESS-CORE",
        "SETTINGS-FEATURES",
        "PEOPLE-PAYROLL"
      ]
    }
  ],
  "capabilities": [
    {
      "id": "ACC-CORE",
      "name": "Accounting core",
      "suite": "Accounting",
      "description": "Chart, journals, ledger, subledgers, parties, cash/bank, payments, advances, periods, opening and reports.",
      "launch": "launch",
      "default": true,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [],
      "modules": [
        "accounting",
        "banking",
        "payments",
        "reports"
      ],
      "pages": [
        "accounting:dashboard",
        "accounting:ledger",
        "accounting:journals",
        "accounting:parties",
        "accounting:cash",
        "accounting:payments",
        "accounting:advances",
        "accounting:opening",
        "accounting:coa",
        "accounting:close",
        "banking:accounts",
        "reports:all",
        "reports:ageing",
        "reports:trial",
        "reports:profit",
        "reports:position",
        "reports:cashflow",
        "reports:equity"
      ],
      "preserve": "Posted journals, party balances, allocations, evidence, dimensions and corrections remain readable and immutable.",
      "impact": [
        "openPeriods",
        "postedJournals",
        "unreconciledControls"
      ],
      "evidence": [
        "tests/design-accounting-integrity.test.mjs",
        "tests/design-accounting.test.mjs"
      ],
      "locked": true,
      "lockReason": "Foundational capability required for a safe operating business; it cannot be disabled."
    },
    {
      "id": "ACC-TAX",
      "name": "Tax",
      "suite": "Accounting",
      "description": "Tax rules, authorities, ledger, adjustments, withholding, advance tax and closings.",
      "launch": "launch",
      "default": true,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "ACC-CORE"
      ],
      "modules": [
        "tax"
      ],
      "pages": [
        "tax:rules",
        "tax:authorities",
        "tax:entries",
        "tax:parties",
        "tax:adjustments"
      ],
      "preserve": "Posted tax entries, authorities, rates, adjustments, closings and per-authority reconciliation remain.",
      "impact": [
        "openTaxPeriods",
        "unfiledClosings",
        "taxControlBalances"
      ],
      "evidence": [
        "tests/design-accounting-integrity.test.mjs"
      ]
    },
    {
      "id": "ACC-BANK-REC",
      "name": "Bank reconciliation",
      "suite": "Accounting",
      "description": "Statement import, suggested matches, unmatched lines and locked reconciliation.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "base",
      "dependencies": [
        "ACC-CORE"
      ],
      "modules": [
        "banking"
      ],
      "pages": [
        "banking:reconciliation"
      ],
      "preserve": "Reconciliation history and unmatched evidence remain.",
      "impact": [
        "unreconciledStatements",
        "openBankLines"
      ],
      "evidence": []
    },
    {
      "id": "ACC-MULTI-CURRENCY",
      "name": "Multi-currency",
      "suite": "Accounting",
      "description": "Foreign currency documents, revaluation, rate history and exchange differences.",
      "launch": "subsequent",
      "default": false,
      "transition": "accounting-sensitive",
      "entitlement": "subsequent",
      "dependencies": [
        "ACC-CORE"
      ],
      "modules": [
        "accounting",
        "sales",
        "purchases",
        "banking"
      ],
      "pages": [],
      "preserve": "Historic currency amounts, rates, revaluations and differences remain.",
      "impact": [
        "openForeignBalances",
        "unrevaluedPositions"
      ],
      "evidence": []
    },
    {
      "id": "SELL-CORE",
      "name": "Selling core",
      "suite": "Selling",
      "description": "Customers, direct invoices, service/goods lines, returns and receipts.",
      "launch": "launch",
      "default": true,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "ACC-CORE"
      ],
      "modules": [
        "sales"
      ],
      "pages": [
        "sales:dashboard",
        "sales:invoices",
        "sales:parties"
      ],
      "preserve": "Posted invoices, returns, custody, tax, pricing and settlement history remain.",
      "impact": [
        "openSalesOrders",
        "unpostedInvoices",
        "customerCustody"
      ],
      "evidence": [
        "tests/design-accounting-integrity.test.mjs",
        "tools/design-regression.mjs"
      ]
    },
    {
      "id": "SELL-QUOTES",
      "name": "Quotations and sales orders",
      "suite": "Selling",
      "description": "Quotation lifecycle, conversion and confirmed sales orders.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "base",
      "dependencies": [
        "SELL-CORE"
      ],
      "modules": [
        "sales"
      ],
      "pages": [
        "sales:quotations",
        "sales:orders"
      ],
      "preserve": "Converted source links and historical quotations remain.",
      "impact": [
        "openQuotations",
        "openSalesOrders"
      ],
      "evidence": []
    },
    {
      "id": "SELL-FULFIL",
      "name": "Sales fulfilment",
      "suite": "Selling",
      "description": "Delivery notes, partial fulfilment, custody and invoice/delivery matching.",
      "launch": "launch",
      "default": true,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "SELL-CORE",
        "INV-CORE"
      ],
      "modules": [
        "sales",
        "inventory"
      ],
      "pages": [
        "sales:deliveries"
      ],
      "preserve": "Delivery documents, stock movements, custody and cost history remain.",
      "impact": [
        "openDeliveries",
        "undeliveredOrders",
        "customerCustody"
      ],
      "evidence": [
        "tools/design-regression.mjs"
      ]
    },
    {
      "id": "SELL-BILL-HOLD",
      "name": "Bill and hold / customer custody",
      "suite": "Selling",
      "description": "Separate customer-owned custody from owned valuation and revenue recognition.",
      "launch": "launch",
      "default": false,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "SELL-CORE",
        "INV-CORE"
      ],
      "modules": [
        "sales",
        "inventory"
      ],
      "pages": [
        "sales:invoices",
        "inventory:movements"
      ],
      "preserve": "Custody, ownership, revenue, tax and cost evidence remain separate and linked.",
      "impact": [
        "custodyQuantity",
        "unrecognizedRevenue",
        "uninvoicedDeliveries"
      ],
      "evidence": []
    },
    {
      "id": "BUY-CORE",
      "name": "Buying core",
      "suite": "Buying",
      "description": "Suppliers, direct bills, service/goods lines, returns and payments.",
      "launch": "launch",
      "default": true,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "ACC-CORE"
      ],
      "modules": [
        "purchases"
      ],
      "pages": [
        "purchases:dashboard",
        "purchases:bills",
        "purchases:parties"
      ],
      "preserve": "Posted bills, returns, tax, clearing and settlement history remain.",
      "impact": [
        "openBills",
        "unpostedBills",
        "grniBalances"
      ],
      "evidence": [
        "tests/design-accounting-integrity.test.mjs"
      ]
    },
    {
      "id": "BUY-ORDERS",
      "name": "RFQs, purchase orders and receipts",
      "suite": "Buying",
      "description": "RFQs, supplier replies, purchase orders, goods receipts and service acceptance.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "base",
      "dependencies": [
        "BUY-CORE"
      ],
      "modules": [
        "purchases"
      ],
      "pages": [
        "purchases:rfqs",
        "purchases:orders",
        "purchases:receipts"
      ],
      "preserve": "Source links, received quantities and unmatched obligations remain.",
      "impact": [
        "openRfqs",
        "openPurchaseOrders",
        "unreceivedOrders"
      ],
      "evidence": []
    },
    {
      "id": "BUY-MATCHING",
      "name": "Two/three-way matching",
      "suite": "Buying",
      "description": "Order, receipt and bill matching with tolerances and exceptions.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "base",
      "dependencies": [
        "BUY-CORE",
        "BUY-ORDERS"
      ],
      "modules": [
        "purchases"
      ],
      "pages": [
        "purchases:bills",
        "purchases:receipts"
      ],
      "preserve": "Match evidence, exceptions and accepted tolerances remain.",
      "impact": [
        "unmatchedReceipts",
        "priceVariances",
        "quantityVariances"
      ],
      "evidence": []
    },
    {
      "id": "INV-CORE",
      "name": "Items and stock core",
      "suite": "Items & stock",
      "description": "Shared items, stock balances, stock ledger, stock entries, transfers, counts and adjustments.",
      "launch": "launch",
      "default": true,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [],
      "modules": [
        "inventory"
      ],
      "pages": [
        "inventory:dashboard",
        "inventory:items",
        "inventory:entries",
        "inventory:balances",
        "inventory:movements",
        "inventory:receipts",
        "inventory:delivery",
        "inventory:transfers",
        "inventory:counts",
        "inventory:adjustments",
        "inventory:valuation"
      ],
      "preserve": "Item history, quantities, valuation, movements, custody and source links remain.",
      "impact": [
        "stockQuantity",
        "stockValue",
        "openMovements",
        "unreconciledInventory"
      ],
      "evidence": [
        "tests/design-accounting-integrity.test.mjs",
        "tools/design-regression.mjs"
      ]
    },
    {
      "id": "INV-BATCHES",
      "name": "Batch tracking",
      "suite": "Items & stock",
      "description": "Batch receipts, expiry, remaining quantity, blocked status and FEFO/FIFO issue.",
      "launch": "launch",
      "default": true,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "INV-CORE"
      ],
      "modules": [
        "inventory"
      ],
      "pages": [
        "inventory:batches",
        "inventory:settings"
      ],
      "preserve": "Batch identity, expiry, remaining quantity and movement links remain.",
      "impact": [
        "openBatches",
        "expiringBatches",
        "batchStock"
      ],
      "evidence": [
        "tests/design-accounting.test.mjs"
      ]
    },
    {
      "id": "INV-SERIALS",
      "name": "Serial tracking",
      "suite": "Items & stock",
      "description": "Serial identity, warranty and custody for serialised items.",
      "launch": "subsequent",
      "default": false,
      "transition": "accounting-sensitive",
      "entitlement": "subsequent",
      "dependencies": [
        "INV-CORE"
      ],
      "modules": [
        "inventory"
      ],
      "pages": [],
      "preserve": "Serial history, custody and warranty links remain.",
      "impact": [
        "openSerials",
        "serialStock"
      ],
      "evidence": []
    },
    {
      "id": "INV-MFG",
      "name": "Simple production",
      "suite": "Items & stock",
      "description": "Production entry, optional BOM/recipe, actual inputs, absorbed eligible costs, output, scrap and batch.",
      "launch": "launch",
      "default": false,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "INV-CORE"
      ],
      "modules": [
        "manufacturing"
      ],
      "pages": [
        "manufacturing:production",
        "manufacturing:boms",
        "manufacturing:orders"
      ],
      "preserve": "Material issues, absorbed costs, WIP, output, scrap and source links remain.",
      "impact": [
        "openWorkOrders",
        "wipBalance",
        "materialShortages"
      ],
      "evidence": [
        "tests/design-manufacturing.test.mjs"
      ]
    },
    {
      "id": "INV-ADV-COST",
      "name": "Advanced inventory costing",
      "suite": "Items & stock",
      "description": "Landed cost, NRV, periodic costing, specific identification and advanced revaluation.",
      "launch": "subsequent",
      "default": false,
      "transition": "accounting-sensitive",
      "entitlement": "subsequent",
      "dependencies": [
        "INV-CORE"
      ],
      "modules": [
        "inventory"
      ],
      "pages": [
        "inventory:valuation"
      ],
      "preserve": "Costing layers, revaluations and NRV evidence remain.",
      "impact": [
        "valuationLayers",
        "unreconciledVariance"
      ],
      "evidence": []
    },
    {
      "id": "ASSET-CORE",
      "name": "Fixed assets core",
      "suite": "Assets",
      "description": "Register, groups, life/method/rate, acquisition, additions, depreciation, transfer, disposal and opening import.",
      "launch": "launch",
      "default": true,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "ACC-CORE"
      ],
      "modules": [
        "assets"
      ],
      "pages": [
        "assets:dashboard",
        "assets:register",
        "assets:categories",
        "assets:acquisitions",
        "assets:depreciation",
        "assets:transfers",
        "assets:disposals",
        "assets:opening"
      ],
      "preserve": "Movement history, cost, accumulated depreciation, custody and ledger links remain.",
      "impact": [
        "openDepreciationPeriods",
        "registerLedgerDifference",
        "undisposedAssets"
      ],
      "evidence": [
        "tests/design-accounting-integrity.test.mjs",
        "tests/design-assets.test.mjs"
      ]
    },
    {
      "id": "ASSET-ADV",
      "name": "Advanced asset treatment",
      "suite": "Assets",
      "description": "Revaluation, impairment/reversal, components, borrowing costs and advanced history.",
      "launch": "launch",
      "default": false,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "ASSET-CORE"
      ],
      "modules": [
        "assets"
      ],
      "pages": [
        "assets:impairment"
      ],
      "preserve": "Revaluation, impairment, components and borrowing-cost history remain.",
      "impact": [
        "revaluationReserve",
        "impairmentBalance",
        "componentSchedule"
      ],
      "evidence": [
        "tests/design-assets.test.mjs"
      ]
    },
    {
      "id": "POS-CORE",
      "name": "Point of sale",
      "suite": "POS",
      "description": "Visual checkout, search/barcode, compact cart, split tender, change, hold, returns and profiles.",
      "launch": "launch",
      "default": false,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "SELL-CORE",
        "INV-CORE",
        "ACC-CORE"
      ],
      "modules": [
        "pos"
      ],
      "pages": [
        "pos:dashboard",
        "pos:checkout",
        "pos:transactions",
        "pos:returns",
        "pos:profiles",
        "pos:tenders",
        "pos:discounts"
      ],
      "preserve": "Sale, return, tender, profile, discount and stock history remain.",
      "impact": [
        "openSessions",
        "unreconciledTenders",
        "heldSales"
      ],
      "evidence": [
        "tools/design-regression.mjs"
      ]
    },
    {
      "id": "POS-SESSIONS",
      "name": "POS sessions and cash counts",
      "suite": "POS",
      "description": "Optional till sessions, opening float, cash count, variance and close.",
      "launch": "launch",
      "default": false,
      "transition": "behavior",
      "entitlement": "base",
      "dependencies": [
        "POS-CORE"
      ],
      "modules": [
        "pos"
      ],
      "pages": [
        "pos:tills",
        "pos:counts"
      ],
      "preserve": "Session and count history remain.",
      "impact": [
        "openSessions",
        "cashVariance"
      ],
      "evidence": []
    },
    {
      "id": "PROJ-BASIC",
      "name": "Basic project accounting",
      "suite": "Projects",
      "description": "Project register, BOQ, budget vs actual, material/labour/services, WIP and controlled recognition.",
      "launch": "launch",
      "default": false,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "ACC-CORE"
      ],
      "modules": [
        "projects"
      ],
      "pages": [
        "projects:projects",
        "projects:budget",
        "projects:costs"
      ],
      "preserve": "BOQ, commitments, actuals, WIP, recognition and source links remain.",
      "impact": [
        "openProjects",
        "wipBalance",
        "unrecognizedCost"
      ],
      "evidence": []
    },
    {
      "id": "PEOPLE-PAYROLL",
      "name": "Payroll & people",
      "suite": "People",
      "description": "Employees, employment agreements, salaries and wages, allowances, benefits, deductions, withholding, employer contributions, attendance/leave inputs, commissions, payroll calculation, payslips, approvals, payments, liabilities and remittances.",
      "launch": "launch",
      "default": true,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "ACC-CORE"
      ],
      "modules": [
        "people"
      ],
      "pages": [
        "people:dashboard",
        "people:employees",
        "people:contracts",
        "people:structures",
        "people:attendance",
        "people:calendars",
        "people:leave",
        "people:payroll",
        "people:payslips",
        "people:benefits",
        "people:commissions",
        "people:remittances"
      ],
      "preserve": "Employment, payroll, commission, contribution and remittance history remain readable and immutable after posting.",
      "impact": [
        "openPayrollRuns",
        "unpaidPayslips",
        "employeeLiabilities"
      ],
      "evidence": []
    },
    {
      "id": "HRM-SPECIALIST",
      "name": "Specialist HRM",
      "suite": "People",
      "description": "Recruitment, performance, training, organisation design and other specialist HRM retained for a later release.",
      "launch": "subsequent",
      "default": false,
      "transition": "visibility-only",
      "entitlement": "subsequent",
      "dependencies": [
        "PEOPLE-PAYROLL"
      ],
      "modules": [
        "people"
      ],
      "pages": [],
      "preserve": "Specialist HRM records remain retained; basic payroll does not depend on them.",
      "impact": [],
      "evidence": []
    },
    {
      "id": "CRM-CORE",
      "name": "CRM",
      "suite": "CRM",
      "description": "Leads, opportunities, contacts and activities.",
      "launch": "subsequent",
      "default": false,
      "transition": "visibility-only",
      "entitlement": "subsequent",
      "dependencies": [],
      "modules": [
        "crm"
      ],
      "pages": [
        "crm:dashboard",
        "crm:leads",
        "crm:opportunities",
        "crm:contacts",
        "crm:activities"
      ],
      "preserve": "CRM records remain retained but are not exposed by default.",
      "impact": [],
      "evidence": []
    },
    {
      "id": "FIN-BI",
      "name": "Advanced finance and BI",
      "suite": "Finance",
      "description": "Forecasting, working capital, budgets, profitability, facilities and advanced analysis.",
      "launch": "subsequent",
      "default": false,
      "transition": "visibility-only",
      "entitlement": "subsequent",
      "dependencies": [
        "ACC-CORE"
      ],
      "modules": [
        "finance"
      ],
      "pages": [
        "finance:dashboard",
        "finance:cash-position",
        "finance:forecast",
        "finance:working-capital",
        "finance:credit-control",
        "finance:budgets",
        "finance:profitability",
        "finance:facilities"
      ],
      "preserve": "Advanced analysis remains retained but is not a launch gate.",
      "impact": [],
      "evidence": []
    },
    {
      "id": "MFG-ADV",
      "name": "Advanced manufacturing",
      "suite": "Manufacturing",
      "description": "Routings, work centres, planning, subcontracting, standard costing and variance.",
      "launch": "subsequent",
      "default": false,
      "transition": "accounting-sensitive",
      "entitlement": "subsequent",
      "dependencies": [
        "INV-MFG"
      ],
      "modules": [
        "manufacturing"
      ],
      "pages": [
        "manufacturing:routings",
        "manufacturing:work-centres",
        "manufacturing:planning",
        "manufacturing:subcontracting",
        "manufacturing:costing",
        "manufacturing:scrap"
      ],
      "preserve": "Advanced production history remains retained.",
      "impact": [
        "openWorkOrders",
        "capacityLoad",
        "wipBalance"
      ],
      "evidence": []
    },
    {
      "id": "PROJ-ADV",
      "name": "Advanced project management",
      "suite": "Projects",
      "description": "Detailed budgets, profitability, access, tasks and advanced project controls.",
      "launch": "subsequent",
      "default": false,
      "transition": "accounting-sensitive",
      "entitlement": "subsequent",
      "dependencies": [
        "PROJ-BASIC"
      ],
      "modules": [
        "projects"
      ],
      "pages": [
        "projects:dashboard",
        "projects:accounts",
        "projects:access"
      ],
      "preserve": "Advanced project history remains retained.",
      "impact": [
        "openProjects",
        "wipBalance"
      ],
      "evidence": []
    },
    {
      "id": "DOC-PRINT",
      "name": "Documents and print",
      "suite": "Documents",
      "description": "Template register and dedicated designer for A4 and receipt formats, identities, fields, totals and preview.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "base",
      "dependencies": [],
      "modules": [
        "settings"
      ],
      "pages": [
        "settings:print"
      ],
      "preserve": "Template versions and historical output references remain.",
      "impact": [
        "activeTemplates",
        "documentTypeDefaults"
      ],
      "evidence": [
        "tools/design-print-evidence.mjs"
      ]
    },
    {
      "id": "DOC-EMAIL",
      "name": "Email communication",
      "suite": "Documents",
      "description": "Authorized sender configuration, templates, editable recipients/subject/message, preview and send state.",
      "launch": "launch",
      "default": false,
      "transition": "behavior",
      "entitlement": "integration-upgrade",
      "dependencies": [
        "DOC-PRINT",
        "INTEGRATIONS-CORE"
      ],
      "modules": [
        "settings",
        "integrations"
      ],
      "pages": [
        "settings:integrations"
      ],
      "preserve": "Send history, message evidence and failures remain.",
      "impact": [
        "pendingMessages",
        "failedMessages"
      ],
      "evidence": []
    },
    {
      "id": "DOC-WHATSAPP",
      "name": "WhatsApp communication",
      "suite": "Documents",
      "description": "Authorized external provider, consent, opt-out, templates, scheduling and delivery state.",
      "launch": "launch",
      "default": false,
      "transition": "behavior",
      "entitlement": "integration-upgrade",
      "dependencies": [
        "DOC-PRINT",
        "INTEGRATIONS-CORE"
      ],
      "modules": [
        "settings",
        "integrations"
      ],
      "pages": [
        "settings:integrations"
      ],
      "preserve": "Consent, opt-out and message status remain.",
      "impact": [
        "pendingMessages",
        "failedMessages"
      ],
      "evidence": []
    },
    {
      "id": "DRIVE-CORE",
      "name": "Company Drive",
      "suite": "Infrastructure",
      "description": "Scoped company files, evidence, previews, retention and download authority.",
      "launch": "launch",
      "default": true,
      "transition": "visibility-only",
      "entitlement": "base",
      "dependencies": [],
      "modules": [
        "drive"
      ],
      "pages": [
        "drive:files"
      ],
      "preserve": "File metadata, hashes, evidence links and retention remain.",
      "impact": [
        "retainedFiles",
        "pendingScan"
      ],
      "evidence": []
    },
    {
      "id": "IMPORT-CORE",
      "name": "Import and onboarding data",
      "suite": "Infrastructure",
      "description": "Canonical templates, mapping, validation, preview, atomic commit, history and reconciliation.",
      "launch": "launch",
      "default": true,
      "transition": "accounting-sensitive",
      "entitlement": "base",
      "dependencies": [
        "ACC-CORE"
      ],
      "modules": [
        "import"
      ],
      "pages": [
        "import:new",
        "import:history",
        "import:opening",
        "import:templates",
        "import:validation"
      ],
      "preserve": "Batch source, mapping, row results, imported IDs and reconciliation remain.",
      "impact": [
        "openBatches",
        "unreconciledOpening"
      ],
      "evidence": [
        "tests/design-import.test.mjs",
        "tools/design-regression.mjs"
      ]
    },
    {
      "id": "INTEGRATIONS-CORE",
      "name": "Integrations",
      "suite": "Infrastructure",
      "description": "Connector catalog, entities/direction, schema mapping, defaults, preview, log, exceptions and reconciliation.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "integration-upgrade",
      "dependencies": [],
      "modules": [
        "integrations",
        "apps"
      ],
      "pages": [
        "integrations:overview",
        "integrations:catalog",
        "integrations:mapping",
        "integrations:log",
        "integrations:exceptions"
      ],
      "preserve": "Connector configuration versions, source IDs, payload evidence and outcomes remain.",
      "impact": [
        "pendingEvents",
        "failedEvents",
        "unmappedFields"
      ],
      "evidence": []
    },
    {
      "id": "INTEGRATIONS-STATUTORY",
      "name": "FBR/PRA statutory connectors",
      "suite": "Infrastructure",
      "description": "First-party FBR and PRA connectors in contextual overflow with truthful status and per-authority reconciliation.",
      "launch": "launch",
      "default": false,
      "transition": "accounting-sensitive",
      "entitlement": "statutory-addon",
      "dependencies": [
        "SELL-CORE",
        "INTEGRATIONS-CORE"
      ],
      "modules": [
        "integrations",
        "sales",
        "pos"
      ],
      "pages": [
        "integrations:fbr",
        "integrations:pra",
        "integrations:reconciliation"
      ],
      "preserve": "Submissions, official references, attempts, responses and corrections remain.",
      "impact": [
        "unsubmittedInvoices",
        "rejectedSubmissions",
        "authorityDifferences"
      ],
      "evidence": [
        "tests/design-integrations.test.mjs",
        "tools/design-statutory-evidence.mjs"
      ]
    },
    {
      "id": "AI-ASSISTANT",
      "name": "AI assistance",
      "suite": "Infrastructure",
      "description": "Native contextual assistance in Core and Studio with typed tools, previews, confirmation and audit. Not exposed in the Ops portal; AI seats are independent of the Integrations add-on.",
      "launch": "launch",
      "default": false,
      "transition": "behavior",
      "entitlement": "ai-seat",
      "dependencies": [],
      "modules": [
        "assistant",
        "studio"
      ],
      "pages": [
        "assistant:workspace"
      ],
      "preserve": "Proposal inputs, outputs, confirmation and exceptions remain auditable.",
      "impact": [
        "aiSeats",
        "aiBudget",
        "pendingProposals"
      ],
      "evidence": []
    },
    {
      "id": "APPROVALS-CORE",
      "name": "Approvals",
      "suite": "Controls",
      "description": "Configured approval routing, revisions, remarks, decisions, resubmission and final revalidation.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "base",
      "dependencies": [
        "ACCESS-CORE"
      ],
      "modules": [
        "approvals"
      ],
      "pages": [
        "approvals:pending",
        "approvals:decided"
      ],
      "preserve": "Request versions, remarks, decisions and posting state remain.",
      "impact": [
        "pendingApprovals",
        "returnedDocuments"
      ],
      "evidence": [
        "tools/design-regression.mjs"
      ]
    },
    {
      "id": "ACCESS-CORE",
      "name": "Users, roles and effective access",
      "suite": "Controls",
      "description": "Users, role templates, page/action grants, resource scope, limits, field restrictions and denials.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "base",
      "dependencies": [],
      "modules": [
        "access"
      ],
      "pages": [
        "access:users",
        "access:roles",
        "access:resource-access",
        "access:approval-authority",
        "access:effective-access",
        "access:access-history"
      ],
      "preserve": "Access history, denial reasons and protected owner definition remain.",
      "impact": [
        "activeUsers",
        "roleAssignments",
        "deniedAccess"
      ],
      "evidence": [
        "tests/design-access.test.mjs",
        "tools/design-regression.mjs"
      ],
      "locked": true,
      "lockReason": "Foundational capability required for a safe operating business; it cannot be disabled."
    },
    {
      "id": "SETTINGS-FEATURES",
      "name": "Feature configuration",
      "suite": "Controls",
      "description": "Capability catalogue, presets, dependencies, impact preview, effective dates and activation history.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "base",
      "dependencies": [],
      "modules": [
        "settings"
      ],
      "pages": [
        "settings:features"
      ],
      "preserve": "Preceding capability state, actor, reason and effective date remain.",
      "impact": [
        "enabledCapabilities",
        "openWorkByCapability"
      ],
      "evidence": [],
      "locked": true,
      "lockReason": "Foundational capability required for a safe operating business; it cannot be disabled."
    },
    {
      "id": "STUDIO-DESIGN",
      "name": "Studio custom modules",
      "suite": "Future",
      "description": "Separate future portal for namespaced custom forms, registers, fields, rules and declared core commands.",
      "launch": "subsequent",
      "default": false,
      "transition": "entitlement",
      "entitlement": "subsequent",
      "dependencies": [
        "ACCESS-CORE",
        "INTEGRATIONS-CORE"
      ],
      "modules": [],
      "pages": [],
      "preserve": "Studio definitions and published versions remain separate from core records.",
      "impact": [],
      "evidence": []
    },
    {
      "id": "OFFLINE-COMPANION",
      "name": "Offline companion",
      "suite": "Future",
      "description": "Registered companion for local evidence and controlled sync; the web fixture is not the offline application.",
      "launch": "subsequent",
      "default": false,
      "transition": "accounting-sensitive",
      "entitlement": "subsequent",
      "dependencies": [
        "POS-CORE"
      ],
      "modules": [
        "offline"
      ],
      "pages": [
        "offline:workspace"
      ],
      "preserve": "Sync conflicts, local evidence and resolution history remain.",
      "impact": [
        "pendingSync",
        "conflicts"
      ],
      "evidence": []
    },
    {
      "id": "OVERVIEW-CORE",
      "name": "Business overview",
      "suite": "Insights",
      "description": "Central business overview, working context and future standard/personal dashboards.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "base",
      "dependencies": [],
      "modules": [
        "overview"
      ],
      "pages": [
        "overview:overview",
        "overview:standard",
        "overview:mine",
        "overview:designer"
      ],
      "preserve": "Historical dashboard definitions and report links remain.",
      "impact": [
        "savedDashboards"
      ],
      "evidence": []
    },
    {
      "id": "WIP-CORE",
      "name": "Work in progress",
      "suite": "Operations",
      "description": "Independent WIP register, cost accumulation, allocation, release, reconciliation and opening balances.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "base",
      "dependencies": [
        "ACC-CORE"
      ],
      "modules": [
        "wip"
      ],
      "pages": [
        "wip:register",
        "wip:costs",
        "wip:release",
        "wip:reconciliation",
        "wip:opening"
      ],
      "preserve": "WIP source links, allocations, releases and reconciliation evidence remain.",
      "impact": [
        "wipBalance",
        "unreleasedCost"
      ],
      "evidence": []
    },
    {
      "id": "LOGS-CORE",
      "name": "Audit log exports",
      "suite": "Controls",
      "description": "Authorized log export requests, operator review, delivery and retained request history.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "base",
      "dependencies": [
        "ACCESS-CORE"
      ],
      "modules": [
        "logs"
      ],
      "pages": [
        "logs:requests",
        "logs:new",
        "logs:help"
      ],
      "preserve": "Historical export requests, scopes and delivery evidence remain.",
      "impact": [
        "openLogRequests"
      ],
      "evidence": []
    },
    {
      "id": "SUPPORT-CORE",
      "name": "Customer support",
      "suite": "Controls",
      "description": "Support ticket register, new-ticket workflow, conversations and resolution.",
      "launch": "launch",
      "default": true,
      "transition": "behavior",
      "entitlement": "support-addon",
      "dependencies": [
        "ACCESS-CORE"
      ],
      "modules": [
        "support"
      ],
      "pages": [
        "support:tickets",
        "support:new",
        "support:closed"
      ],
      "preserve": "Ticket history, attachments and resolution evidence remain.",
      "impact": [
        "openTickets"
      ],
      "evidence": []
    }
  ],
  "navigationDefaults": {
    "hiddenModules": [
      "crm",
      "finance",
      "offline",
      "studio"
    ],
    "hiddenPages": {
      "manufacturing": [
        "routings",
        "work-centres",
        "planning",
        "subcontracting",
        "costing"
      ],
      "projects": [
        "dashboard",
        "accounts",
        "access"
      ],
      "inventory": [
        "settings",
        "reports",
        "reorder"
      ],
      "assets": [
        "impairment"
      ]
    },
    "note": "Hidden by default for launch. Direct routes render a capability-disabled explanation, not a broken page or access-denied fiction. Historical code and data remain."
  },
  "openDecisions": [
    "Actual prices and packaging for base user, extra seats, integration upgrade, AI seats and statutory connectors.",
    "Whether FBR/PRA are included in a plan or sold as a value-add.",
    "AI provider/model, data-processing terms and budget policy for future live use.",
    "Timing/scope of subsequent-release HR/payroll, CRM, advanced manufacturing/projects and Finance/BI.",
    "Any jurisdiction-specific statutory/legal scope beyond the approved Pakistan-first design contracts."
  ],
  "evidence": {
    "decisionRegister": "docs/design/OWNER-MANDATE-2026-12-01.md",
    "gapMatrix": "docs/design/MANDATE-RECONCILIATION-2026-12-01.md",
    "status": "capability contract established; UI activation, permissions integration and transition history pending implementation"
  },
  "products": {
    "core": "Accounting, financial management, reports and operational modules. Independent of Studio.",
    "studio": "Application definition, runtime, catalogue, Publisher and application-owned records. Independent of Core; a Studio-only business needs no chart of accounts.",
    "publisher": "Economic Systems application library, release validation, private grants and governed distribution. A capability inside Studio, not a separate duplicate platform.",
    "ai": "Named contextual assistance for Core and Studio. Independent seat entitlement and consent; no Ops assistant and no Integrations dependency.",
    "ops": "Platform administration for both products. Administers entitlements, installations and AI seats but contains no AI chat or application builder."
  }
};
