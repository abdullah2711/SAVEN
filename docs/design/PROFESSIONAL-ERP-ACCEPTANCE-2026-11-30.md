# Professional ERP acceptance specification — access, POS and operational UI

**Date:** 30 November 2026  
**Branch:** `opencode/design-theme-v1`  
**Status:** implemented and self-verified in the browser-session design fixture. This is
not independent review and not owner acceptance. Backend/database authority remains with
the responsible integration layer.

This specification supplements `INTERFACE-ACCEPTANCE-2026-11-30.md` and the backend
handover. It records the acceptance conditions for the access-control, POS, approval and
primary-action work required by the professional ERP mandate.

## 1. Acceptance status vocabulary

| Status | Meaning |
|---|---|
| Specified | Requirement and expected behaviour recorded in the repository |
| Implemented | Route, form and simulated logic exist |
| Self-verified | Retained Node/browser checks pass with defined expected outcomes |
| Independently reviewed | A reviewer other than the implementing agent has examined the work |
| Owner accepted | The owner has explicitly accepted the release |

The current increment is **Implemented + Self-verified**. It is **not** independently
reviewed or owner accepted.

## 2. People and access workspace

### 2.1 Destinations

| Destination | Purpose | Default content | Actions | Validation / states |
|---|---|---|---|---|
| Settings → Users | Application identities separate from employees | User, email, employee/job link, roles, scope summary, MFA, status | New user; open/edit; suspend/reactivate; effective-access review | Invited cannot act; one active protected owner; duplicate email/owner blocked |
| Settings → Roles | Custom role definitions | Role, description, page count, user count, field restrictions, protected state | New role; open matrix editor; save | Protected owner read-only; custom names never grant owner authority |
| Settings → Resource access | Per-user record/resource scope | Company, branch, project, cost centre, warehouse, item group, item, customer, supplier, account, cash/bank, employee, department, POS profile, Drive folder | Choose policy; search/filter values; select explicit resources; save | All vs selected is explicit; selected empty = no access; changes retained in access history |
| Settings → Approval authority | Financial and approval limits | Prepare, submit, post, approve, POS discount %, POS refund amount; currency and basis; approval responsibility | Save per user | Blank = unlimited, 0 = deny; limits re-evaluated for each action |
| Settings → Effective access | Deterministic decision review | Roles, company/branch, page count, resource scopes, limits, field restrictions, denial reasons, visible page actions | Choose user; check module/page/action/resource/amount; inspect explanation | Explicit denial wins; owner cannot be denied; above-limit decision is denied with reason |
| Settings → Access history | Retained access changes | When, actor, target, change, detail | Review | User, role, scope and authority changes append only |

### 2.2 Role editor matrix

- The matrix is generated from the built pages in `pages-map.js`, grouped by module.
- Every page row shows only actions that the page supports: view, create, edit draft,
  submit, approve, cancel, delete eligible drafts, export.
- Module sections collapse for a compact editor; module-level “grant view” and “clear”
  controls are convenience actions. The individual page/action grants are saved.
- The editor includes field restrictions for item cost, inventory cost/value, margin,
  employee salary/bank and payroll gross/net.
- Role default limits are configurable. A user may carry additional personal limits and
  field restrictions.
- The protected owner role is read-only and cannot be acquired by naming a custom role
  Owner or Administrator.

### 2.3 Decision rules

1. Inactive/invited identities have no effective access.
2. The protected active owner receives all configured page actions.
3. Otherwise the union of assigned roles grants page actions.
4. An explicit user denial overrides every grant.
5. Page support is checked before grants: a role cannot exercise an action a page does not
   support.
6. Resource scope is evaluated separately from page access. A user with page view may still
   have records, parties, warehouses, items, accounts, employees or POS profiles filtered.
7. Multiple roles combine page grants. Resource scopes are intersected with user scope;
   an explicit selected scope never means “all”.
8. Financial authority is evaluated by action and amount. Above-limit transactions can be
   routed to approval rather than rejected by the business.
9. Field restrictions apply to forms, registers, totals, exports, search previews and
   reports; the backend must enforce the same rule.
10. The browser model is a simulation. It is not a production security boundary.

### 2.4 Seeded access scenarios

| Identity | Intended verification |
|---|---|
| A. Rehman — protected owner | All modules/actions; exactly one active owner |
| S. Iqbal — accountant | Accounting, tax, selling/buying, assets, reports; projects PRJ-MERIDIAN/PRJ-FALCON; bank CB-0001; settings/access management denied |
| N. Farooq — bookkeeper | Routine preparation/submission; no approval; no settings/access management |
| A. Khan — cashier | POS checkout, returns, transactions, assigned session and POS-01 only; discount 10%; refund 5,000; cost/salary fields denied |
| S. Ali — storekeeper | Inventory/manufacturing/purchasing operations; WH-KHI and ITM-INK/ITM-PACK only; cost/value fields denied |
| M. Sana — salesperson | Quotations/orders create/submit; invoice view/export only; assigned customers and PRJ-MERIDIAN |
| H. Qureshi — attendance officer | Employees view, attendance/calendar/leave; salary, bank, payroll denied |
| F. Manager — approving manager | Assigned approvals up to PKR 500,000; document view/export; creation denied |
| R. Auditor | Read-only across operational modules with separately granted export |
| Invited identity | Cannot act until activated |

### 2.5 Mandatory access verification

1. Salesperson creates a quotation but has no invoice-create/posting action.
2. Storekeeper sees only assigned warehouse/items and no cost/value columns.
3. Accountant is restricted to selected projects and bank accounts.
4. Cashier sees only POS-01 and has visible discount/refund limits.
5. Attendance officer sees no salary column and no payroll destination.
6. Manager receives assigned approval work and cannot approve above the configured limit.
7. Auditor can view journal history but cannot create; export remains available.
8. A role/scope/authority change is retained in history and recalculates effective access.

## 3. POS workstation

### 3.1 Operating layout

| Area | Implemented content |
|---|---|
| Left — item selection | Barcode/name/code search, category selector and chips, visual product cards, image/symbol, price, availability, profile item restrictions |
| Right — active transaction | Profile, session, customer, operator, compact stacked cart, quantity ± / direct input, price, percent or amount discount, line total, totals, Pay/Hold/Focus/Clear actions |
| Payment | Amount payable, remaining, configured methods with actual Cash & Bank sub-accounts, cash received, change, split payment, tender list, complete sale |
| Returns | Same workstation navigation; original sale search, multiple eligible lines, quantities, condition, reason, refund/credit, current session; no numerical line index |
| Focus mode | Hides application chrome for a cashier-facing full-screen workstation |
| Hold/resume | Holds cart/profile/customer/tender state; profile change offers to hold; resume restores |
| Transaction register | Number, date/time, type, profile, operator, customer, net, discount, tax, total, settlement, status, linked record; search/type/profile filters and CSV/print |

### 3.2 Profile configuration

A dedicated profile editor covers identity, authorized operators, location/warehouse,
permitted payment methods, item groups/items, discount limit, refund limit, return
permission, return approval requirement, price override, cash-session requirement,
hold/resume, default customer and receipt header/footer. Sessions remain operational
records associated with the profile; no separate till master is required.

A profile outside the current user’s resource scope is not selectable.

### 3.3 Settlement rules

- A normal single-method sale is completed by selecting Pay and the method; the remaining
  amount is allocated without retyping the total.
- Split methods allocate only the remaining amount.
- Cash received may exceed the payable; change is calculated and must be supported by a
  change-enabled cash method.
- Card/bank methods use their configured Cash & Bank sub-account, never a generic hardcoded
  card account. No card-machine integration is claimed.
- Completing a sale generates the linked invoice, receipt, tax, settlement and stock/COGS
  movements in one simulated transaction.
- Failed stock, payment, batch or posting validation leaves no partial sale.

### 3.4 Returns rules

- Sales and returns are reachable from the same POS area.
- The original sale is found by receipt, not by a line index.
- One or several original lines may be selected; quantities cannot exceed the unreturned
  quantity.
- Restock and damaged/non-restockable conditions are per line; damaged goods do not enter
  saleable stock.
- Refund method is limited to the current profile and current authorized session; customer
  credit is available without cash.
- Returns preserve original price, discount, tax, stock cost and sale relationship.
- Returns can occur in a later authorized session; the original till is not required.
- Return/refund authority is checked against the current user and profile.

### 3.5 Discount rules

- Distinct register and independent editor.
- Percentage or fixed-amount value, maximum, item/group scope, eligible profiles,
  effective dates, active state and approval requirement.
- Checkout validates the selected method against the profile, user authority and active
  rule.
- Price override and discount override remain separate permissions.
- Rule requiring approval is recorded; the current fixture blocks automatic processing and
  directs the transaction to a supervisor until the approval adapter is connected.

## 4. Approval policy

- Policy supports review threshold, self-approval rule, single/two-stage mode, second-stage
  threshold and configured second approver.
- Approval work is assigned to the selected synthetic user, not a hardcoded identity.
- Approval, posting and operational statuses remain separate.
- A first-stage approval advances the request to stage two without posting.
- Final approval rechecks user authority, amount limit, self-approval and period before
  posting the source.
- Return/reject retains the submitted version, reviewer, timestamp and remarks.
- Resubmission creates a new version with the same source reference.
- The queue respects assignment and protected-owner review; derived records recalculate
  after the decision.

## 5. Primary actions and navigation

| Destination | Primary action |
|---|---|
| Asset register | New asset |
| POS profiles | New profile |
| Payment methods | New payment method |
| Discount rules | New discount rule |
| Attendance | Record attendance |
| Journal register | New journal |
| Import history | New import |
| Users | New user |
| Roles | New role |
| POS transactions | New sale |
| Returns | Complete return (form primary), no unrelated header creation |
| Tills/cash counts | Save/open/record in the form, no unrelated header creation |

Resources, records, forms, actions, exports, reports and approval queues are filtered by the
effective access model. Navigation renders only modules and pages with a view grant.

## 6. Accounting, operational and cross-module acceptance

- Trial, ageing, postings, draft exclusion, journal identity, event dates, assets, import and
  manufacturing retain the acceptance conditions in
  `INTERFACE-ACCEPTANCE-2026-11-30.md`.
- Payment allocation derives from actual open documents; allocated amounts cannot exceed
  outstanding balances.
- Approval-limit overages route to review instead of silently posting.
- Field restrictions apply to item/inventory cost and HR salary data in the current
  fixture; exports/search/report enforcement is specified for the server.
- Posted accounting history, source references and event dates remain immutable.
- Transaction failures restore all registered mutable stores.

## 7. Representative business verification

| Business | Verified journey |
|---|---|
| Retail outlet | POS sale, quick tender, stock issue, return by card, held/resumed cart, transaction register, discount rule |
| Trading business | Invoice/delivery/return, payment allocation, open-document ageing |
| Manufacturing business | Material issue, recorded source cost, finished output, balanced journal |
| Accounting department | Trial/ageing/statements, draft exclusion, journal identity, approval routing and limits |
| HR department | Attendance role without salary/payroll access; owner/accountant retain confidential access |
| Access administration | Role matrix, resource scope, authority limit, effective-access explanation, retained history |

## 8. Retained evidence

- Node: `tests/design-access.test.mjs`, `design-transaction.test.mjs`,
  `design-accounting.test.mjs`, `design-import.test.mjs`, `design-assets.test.mjs`,
  `design-manufacturing.test.mjs`.
- Browser: `tools/design-regression.mjs` — POS sale/payment/hold/discount/return, trial,
  ageing, assets, import, manufacturing, access scenarios, access UI, draft exclusion,
  event dates, single/two-stage approval, failure rollback and historical preservation.
- Screenshots: `docs/design/evidence/2026-11-30-*.png` for POS workstation/payment, trial
  balance, asset register, Import, role matrix and effective access.
- Route crawl: all built/planned destinations at desktop and key destinations at mobile
  light/dark, checking headings, rendered undefined/NaN/object text and page overflow.

## 9. Handover boundaries

The browser fixture does not enforce production authorization, persistence, concurrency,
server resource scope, cryptographic entitlement, object storage, statutory payroll or
live card/terminal integration. The backend must re-evaluate every command with trusted
identity, membership, entitlement, resource scope, limits, approvals and period locks.
No completion report, passing test or screenshot is independent review or owner acceptance.


## Visual and usability acceptance addendum - 30 November 2026

A separate visual/usability gate was added after the access/POS/interface increment. Its
record is `VISUAL-USABILITY-ACCEPTANCE-2026-11-30.md`. It covers every registered business
and portal destination at three widths and both themes, page-specific findings, corrected
defects, print layouts, retained browser regressions and three audit cycles.

Final self-audited result: 1,158 rendered checks, 0 failures; 50 Node tests, 19 browser
journeys, 182 parsed files, 269 plan requirements and 71 native tests. The gate is now
permanent in `AGENTS.md` and `docs/ENGINEERING-STANDARDS.md` §15 and must pass independently
of functional, accounting, engineering and integration acceptance. Independent
project-supervisor review remains outstanding.
