# Frontend scope reconciliation — 30 November 2026

This supersedes the 29 November status table without erasing it. The owner's latest
direction (Accounting/Inventory operational release plus the frontend reconstruction
mandate) governs. Page counts and parsed files are not completion evidence.

## 1. Current implementation boundary

The active design build in `docs/design/save` is a browser-session functional prototype.
It demonstrates documents, validation, derived postings, registers, reports, approvals,
configuration effects and failure handling. It is **not** production persistence,
server authorization, statutory payroll or a complete ERP release.

Implemented and exercised in this increment:

| Capability | Evidence / state |
|---|---|
| Accounting, ledger, journals, cash & bank, payments, parties, advances, close, chart | Existing build retained; session ledger now feeds trial/P&L/position/cash flow |
| Selling: quotations, orders, deliveries, invoices, returns | Invoices and returns moved under Selling; order conversion opens the invoice directly |
| Buying: RFQs, orders, receipts, bills, returns | Bills and returns moved under Buying |
| Approvals | Standalone module with pending/my/returned/rejected/completed/policy, source inspection, remarks, return/resubmit/approve/reject and history |
| POS | Profile/session workstation, Cash & Bank-backed payment methods, split tender, change, receipt, partial/return with refund method, damage/no-restock, discounts and applications |
| Assets | Movement-derived register, acquisitions/capex, depreciation runs, impairment/reversal, revaluation, transfers, disposals, opening import and linked journals |
| Manufacturing | Simple BOM-free production with material issues, incurred/absorbed costs, output batch and journal; optional BOM/work-order flows retained |
| HR/payroll | Employees, contracts/revisions, structures, calendars, attendance, leave, overtime, calculated runs, proration, exceptions, payslips, approval/payment journals |
| Drive | Personal folders/files, upload/download/preview/share, protected system attachments, item image integration |
| Reports | Individual trial balance, P&L, position, cash flow, equity, revenue, ageing; session ledger reconciliation; cash accounts derived from chart configuration |
| Settings | Numbering, approval threshold/self-approval, negative stock, default accounts, company identity, permission check; UI effects verified |
| Administration | Existing sessions/auth/audit/export/backup/security fixture retained |

## 2. Repository page map

The latest page map contains 122 `built` destinations and 55 `planned` destinations
(plus platform portals outside the business rail). The 29 November page count is stale.
These numbers only say a destination exists; they do not prove the workflow.

## 3. Approved scope retained but not implemented here

These remain authorised subsequent-release scope and are not silently deleted:

- Finance and broader BI are deferred from the current MVP by the latest owner direction.
- Projects, CRM, Apps, Assistant, Subscription, Commerce, Operator, Offline (companion)
  and Design-library destinations retain their catalogued requirements.
- BOM/routing/work-centre standard costing, subcontracting depth, statutory payroll packs,
  bank reconciliation automation, full print designer and market-MVP2 breadth remain
  specified but not complete.
- Server-side authorization, durable posting, object storage, backup/restore and
  concurrency controls are backend work, not frontend claims.

## 4. Requirement-level reconciliation for this mandate

| Mandate area | Implemented | Verified interaction | Backend still required |
|---|---|---|---|
| POS workspace | Catalogue image/search/category/barcode, cart qty/price/discount, split tender, receipt, returns | Split cash+bank sale; partial bank return; receipt/reprint; 122-route crawl | Durable session/device, stock and settlement transaction |
| POS payment methods | Configurable methods linked to `CASH_BANK` codes, create/edit/deactivate | Created Meezan POS method; bound to profile; sale/return used it | Account FK validation, effective dates, historical identity |
| POS profiles | Warehouse/location/users/methods/limits/returns/price override | Profile edit, cart reset on profile change, sale under profile | Server profile/session isolation |
| Discounts | Rules with scope/profile/limits/dates/approval flag; applied/override records | Rule-loaded discount; permission guard; application register | Server enforcement and approval workflow |
| POS returns | Original line/qty, original price/tax/cost, refund method/credit, restock vs write-off, sale till only | 0.5 return by bank; stock 360→360.5; refund 23.10; invoice balance 0 | Credit note/refund/settlement atomicity |
| Assets register | Dated movements, derived carrying, original cost preserved, individual life/method/rate/residual | Acquisition, capex, depreciation, impairment, transfer, disposal; balanced journals | Durable movement stream and reconciliation |
| Assets posting | Generated vs register-only; settlement selectors; depreciation/impairment/revaluation/disposal journals | Probe AST-P01: cost 12,800; carrying 12,033.33 before disposal; journals balanced | Standards-compliant policy/approval |
| Opening assets | Register-only import with cost/depreciation/revaluation/impairment | Import form and opening reconciliation schedule present | GL-opening reconciliation API |
| Manufacturing | BOM-free production; consume stock; absorb/incur cost; output batch; waste/scrap reversal paths | PROD-2026-001: material 48.30 + cost 100.00 → 148.30; balanced journal | Cost-layer/WIP transaction and scrap policy |
| Payroll | Employees/contracts/revisions, structures, attendance, calendars, leave, overtime, proration, exceptions, snapshots, approval/payment | Mid-month hire 8,571.43 salary, 2 unpaid days, net 5,058.58; full run journal balanced | Statutory packs, final settlement, durable snapshots |
| Drive | Personal folders/files, upload/download/preview/share, system evidence protection, quotas/retention pages | Uploaded/removed note.txt; item.png visible as protected system attachment; no independent remove | Object storage, scanning, ACL, retention |
| Item images | Shared item editor, Drive attachment, same image in POS | Uploaded image survived save; appeared in POS catalogue; linked record updated | Object lifecycle and source-control contract |
| Approvals | Standalone pending/my/returned/rejected/completed, remarks, source, approve/return/reject/resubmit, history | Invoice returned with remark → source corrected → resubmitted v2 → approved; tax adjustment approval posted | Policy/version/SoD enforcement |
| Module ownership | Selling owns invoices/returns; Buying owns bills/returns; Accounting journals; Approvals review; Reports statements | Routes and links updated; invoice conversion opens Selling invoice | None (frontend routing) |
| Conversions | Full order → prepopulated invoice opened directly; partial quantity form only where useful | SO-2026-1001 → SI-2026-301 with original lines; order marked billed | Server conversion transaction |
| Reports | Individual trial/P&L/position/cash flow/equity/revenue/ageing; hierarchy/totals/export/drill | Invoice 42 + tax changed P&L revenue and trial AR/tax; cash flow derives chart accounts | Projection/reporting service and snapshot controls |
| Settings | Numbering, approvals, negative stock, accounts, company identity, roles/permission check | Threshold 1 held invoice pending; numbering produced INV-0900; negative stock allowed/blocked; trading name changed header | Versioned settings and authoritative policy |
| Forms/UX | Save-stay, reopen, validation preservation, dirty guards, state actions, responsive/dark | Invoice/item/assets/HR forms; 390/768/1440 widths; dark trial/approvals | Server-side validation and concurrency |
| Traceability | Source links, linked journals, approval history, movement history, attachment links | Approval source, invoice/payment/return links, asset movements | Durable FK/outbox/audit |
| Backend handover | `docs/design/BACKEND-HANDOVER.md` + machine-readable command contract | Field/state/API/error/invariant coverage | Backend implementation |

## 5. Explicit limits and exclusions

- The design frontend resets on reload. No business record is persisted.
- The demonstration persona selector is not authorization. Settings → Roles includes a
  configuration permission check, but the server must enforce every request with the
  authenticated actor, scope and policy version.
- Payroll calculations are deterministic and explain their inputs, but they are not a
  statutory tax or labour-law engine. Country packs require owner-approved rules.
- Asset revaluation/impairment is a coherent movement model, not a claim of full IFRS/IAS
  component accounting. Opening reconciliation and approval gates remain backend work.
- Cash-flow classification uses account groups; a configuration UI for every classification
  and a full indirect statement remain follow-up work.
- No production backend, database, object storage, real customer file or live record was
  changed by this branch.

## 6. Decision

The frontend reconstruction mandate is materially implemented and exercised for the
current MVP modules. Final acceptance remains with the owner and independent reviewers;
backend and database engineering must implement the authoritative contract. Finance and
broader BI remain deferred, while all other approved requirements stay traceable in the
catalogue and handover.
