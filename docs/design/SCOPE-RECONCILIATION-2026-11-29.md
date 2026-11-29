# Frontend scope reconciliation — 29 November 2026

## Result

The previous frontend completion report is **not** accepted as complete. A destination
marked `planned` is not an authorised exclusion merely because the page map says so.
The owner documents retain all module scope. The current frontend therefore has two
distinct states:

- **Implemented and exercised:** Accounting, Tax, Inventory/Items/Batches, Selling,
  Buying, Assets, Manufacturing, HR/Payroll, POS, Settings/Roles/Access, Approvals,
  Administration and the report library.
- **Still in approved scope but not implemented:** Projects, CRM, Finance, Drive, Apps,
  Assistant, Subscription, Commerce, Operator, Offline and Design.

No final acceptance is requested for the second set.

## Evidence for the scope decision

`docs/40-frontend-module-completion-plan.md` states that all 255 requirements remain
required and that Projects/CRM, HR/payroll, finance, BI, Drive, Apps and AI retain their
original catalog depth. `docs/50-accounting-dashboard-and-mvp1-revision.md` orders
Accounting, Settings, Selling, Buying, Payments, Customers/suppliers, Taxes, Cash & bank,
Inventory, Assets and POS as MVP1, with broader ops/commercial/HR/AI as MVP2. Both are
still authorised; sequence is not deletion.

The page map now marks the MVP1 modules as built, including POS and the report library.
It still marks these destinations as planned:

| Module | Planned pages |
|---|---|
| Projects | dashboard, accounts, budget, access |
| CRM | dashboard, leads, opportunities, contacts, activities |
| Finance | dashboard, cash position, forecast, working capital, credit control, budgets, profitability, facilities |
| Drive | dashboard, folders, files, evidence, quotas, retention |
| Apps | dashboard, registry, keys, webhooks, sandbox, logs |
| Assistant | dashboard, chat, actions, knowledge, usage, settings |
| Subscription | plan, usage, invoices, payment, certificates |
| Commerce | applications, verification, provisioning, subscriptions, entitlements |
| Operator | dashboard, businesses, backups, releases, telemetry, support, nodes |
| Offline | connectivity, queue, conflicts, scope |
| Design | themes, navigation, brand, components, accessibility |

## Corrections made in this cycle

- Settings now has a real roles/permissions register, editable people, owner-transfer
  guards, suspension, approval policy state and dashboard approval counts.
- Invoice/order/HR forms stay on the saved document; order conversion supports direct
  full invoicing and an optional partial form.
- Inventory/manufacturing settings persist in session state.
- POS is now implemented: profiles, tills, checkout, tenders, discounts, returns, cash
  counts, dashboard and session integration into invoices, receipts and stock.
- Report library is implemented with drill-through.
- Backend handover now covers POS and clearly scopes implemented vs planned modules.

## What acceptance requires

The remaining planned destinations need the same treatment: functional registers, forms,
lifecycles, cross-module links, permissions, approval states, configuration, evidence and
actual interaction tests. They cannot be accepted through a screenshot or a generated page
count. The backend handover must be extended for each module in the same change.

Until those destinations are implemented and exercised, the correct statement is:

> The MVP1 frontend and its handover contract are implemented; the full approved frontend
> is not complete and is not submitted for final owner acceptance.
