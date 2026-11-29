# Frontend completion and handover audit — 29 November 2026

**Scope:** the design frontend in `docs/design/save` and its integration contract. This is
a browser-session frontend. Backend persistence and authority remain external; the
handover contract is `docs/design/BACKEND-HANDOVER.md`.

Three independent cycles were run. Each cycle changed both the interface and the
business rules where a defect was found.

## Cycle 1 — discovery and correction

### Findings corrected

| Finding | Correction |
|---|---|
| Settings had no working roles/permission register | Added Settings → Roles & permissions with role rows, permission grants, protected owner role, assignment counts, create/edit and duplicate-name guards |
| People rows were inert and could not be edited or suspended | People rows open an editor; add/update, suspend/reactivate and owner-uniqueness guards added |
| Approval policy could be typed but immediately reset | Policy is stored in session state and rendered on the Approvals page |
| Pending approvals had no visibility outside the Approvals page | Dashboard “What needs attention” now shows a live pending count and opens the queue; approvals page shows tax/journal/invoice-draft counts |
| Invoice and order save closed the form unexpectedly | Draft and posted invoice/bill forms stay on the saved document; order forms stay on the saved draft/confirmed document |
| Converting an order always required an intermediate quantity form | “Create full invoice/bill” now converts all remaining quantities directly; “Partially invoice/bill” opens the quantity form |
| Inventory and manufacturing settings reset after saving | Settings values are persisted in session state and reapplied to the forms |
| Approval policy select values were static | Review threshold and select values render from the current policy |

### Backend handover

Added `docs/design/BACKEND-HANDOVER.md`: entities, fields, lifecycles, validations,
calculations, posting maps, permissions, approvals, period locks, API routes, audit/outbox,
reconciliations, reports, open policy decisions and acceptance scenarios.

## Cycle 2 — challenge and regression

Additional defects found:

- A second active “Business owner” could be assigned from the People form. Blocked; the
  protected owner must be transferred, not duplicated.
- Editing a role could create a duplicate role name. Blocked.
- An owner could be suspended without transferring authority. Blocked.
- Settings inventory/manufacturing fields lost values because the generic save rerendered
  from static markup. State is now stored and rehydrated.
- Order saving originally navigated away even after a successful save. It now stays on the
  saved document; direct full conversion and partial conversion remain distinct actions.
- Invoice posting originally returned to the register before the user could see the
  posted/read-only state. It now opens the posted document.
- Approval counts were shown only as a total; they are now broken out by tax, journal and
  invoice draft.

Regression: all previously audited accounting, tax, inventory, batch, selling, buying,
asset, manufacturing, HR and payroll scenarios still render and behave as before. Page smoke
covered every mapped page plus settings pages.

## Cycle 3 — acceptance

- Every settings page rendered with no JavaScript error and no `undefined`/`NaN`:
  Company, Accounting, Inventory, Manufacturing, People & access, Roles & permissions,
  Periods, Forms & fields, Saved views, Print & templates.
- Role creation and person invitation succeeded in an isolated browser probe.
- Direct order-to-invoice conversion produced `SI-2026-301` for 100 units without an
  intermediate form.
- Invoice and order saves remain on the saved document and expose the status badge.
- Approval policy values persist in the session and render on the Approvals page.
- The full mapped-page smoke suite passes with no page-level JavaScript exception.
- Backend handover is complete enough for another team to implement the contract without
  redesigning the workflows.

## Honest boundary

This document certifies the frontend and its functional contract, not a production
backend. The design pages remain session fixtures. Native persistence, authorization,
authoritative posting, migrations and recovery are separate deliverables; the handover
specification states the required behaviour and data.

Backend implementation still required: native order/quotation/delivery chain, stock-linked
invoices, tax returns/withholding, assets, manufacturing, HR/payroll, POS, bank
reconciliation/FX, print template engine, durable audit and deployment/recovery evidence.
