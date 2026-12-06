# Design-theme branch checkpoint — 28 November 2026
>
> **Domain authority (3 December 2026):** approved target is `app.saven.economicsystems.cc` for
> Core, `studio.saven.economicsystems.cc` for Studio/Publisher and `ops.saven.economicsystems.cc`
> for platform operations. The current deployed `app.economicsystems.cc` and
> `ops.economicsystems.cc` endpoints remain operational and untouched until a separately authorized
> migration and cutover. Older domain entries in this file are historical. See
> `docs/design/DOMAIN-ARCHITECTURE-2026-12-03.md` and `contracts/origins-v1.json` v2.

## Business intelligence and dashboard increment — 4 December 2026

Status: implemented frontend fixture, self-verified and evidence-captured. Implementation commit:
`1c6f1e3` on `opencode/design-theme-v1` (pushed). Not production persistence, backend enforcement,
independent supervisor acceptance or owner acceptance.

Completed:

- Business Overview destinations: Overview, Standard dashboards, My dashboards, Dashboard designer.
- 16 default dashboards covering executive, financial performance/position, cash, receivables,
  payables, sales, purchasing, inventory, assets, manufacturing/WIP, projects, payroll/commissions,
  POS, tax and controls/exceptions.
- Reusable visualization primitives in `dash-ui.js` shared by Core and Studio: metric tiles, line
  and area charts, waterfalls, donuts, ageing bars, bar lists and compact tables.
- Posted-journal reconciliation, period-end historical filtering for documents/stock/assets/projects,
  tax and inventory reconciliation, commission liability separation and project
  invoiced = collected + outstanding.
- Dashboard category, component and sensitive-field access gates; direct links without access show
  no figures.
- Functional session-persisted designer with create, duplicate, add, resize, reorder, save, share,
  restore and delete.
- Studio application dashboards from application-owned records and configured reports.
- Premium Ops overview with product mix, operating exceptions and the businesses/products register;
  no customer ledger and no AI interface.
- 68 dated dashboard screenshots plus manifest under `docs/design/evidence/`.

Retained verification at this checkpoint:

- `npm run design:test` — 231 tests pass.
- `npm run design:browser` — 51/51 journeys pass, including `dashboards` and `studio-dashboards`.
- `npm run design:audit` — 220 business routes / 1,320 checks at 1440/768/390 light/dark and 102
  portal routes, 0 failures.
- `npm run check` — 207 JavaScript files parsed; capability runtime and 269 requirements valid.
- `python3 tools/validate_plan.py` — PASS.
- `npm run design:print-evidence` and `npm run design:statutory-evidence` — captured.
- `npm run design:dashboard-evidence` — 68 captures indexed by `dashboard-evidence.json`.

Boundaries and next actions:

- Personal dashboard definitions/layouts, sharing and refresh are session-only; backend persistence,
  versioning and server-side row/resource scope are required.
- Historical open invoice/bill balances use retained current balances in the fixture; the backend
  must reconstruct as-at balances from allocations and corrections.
- Project cost, production batches and completed POS sales are empty in the base fixture; those
  dashboards show honest empty states. Studio school/construction records are operational examples.
- No production PostgreSQL, live authority, paid inference, customer activation, DNS/TLS/tunnel
  change or independent acceptance is claimed.
- Next: request independent supervisor visual/functional review and owner acceptance; the pushed
  implementation hash is recorded above and in `CONTEXT_HANDOFF.md`.

**Scope:** fixture accounting UI plus a source-only native architecture increment on
branch `opencode/design-theme-v1`, worktree `/home/esc/saven/wt-design-theme`. This
checkpoint does **not** change `main`, the live native app, production configuration or
client records. The native source now carries schema10 line tax on service/expense
invoices and bills; live remains schema9. Fixture reload still returns the demonstration
records. See `docs/ARCHITECTURE-VERIFICATION-2026-11-29.md`.

Read `docs/design/CONTEXT_HANDOFF.md` and
`docs/design/CHECKPOINT-2026-11-28.md` before continuing this branch.

- Latest application commits: `0589308` (RFQ responses/drill-through), `fcadb5e` (dead rows/ageing), `137b228` (required batch expiry/order guards), `386b547` (valuation/payroll), `03d0e38` (order/HR/batch review fixes), `fbd56c5` (invoice approval workflow), `7143ec1` (approvals/statements/opening/close pages), `0cf40fb` (trading/asset/manufacturing regressions), `e073dee` (final regression/audit evidence), `974dbe8` (invoice drafts and accounting controls), `2b7a34e` (asset history/production costing), `a842403` (HR/payroll), `57c4183` (selling/buying orders), `6c5f6c9` (purchase batches/shared periods), `b6da420` (cancelled-payment/COA/inventory corrections), `3df1e5e` (return/movement rows), `736c22d` (item/stock guards), `5f2ab37` (invoice/inventory controls), `fc1aba6` (tax voucher workflow), `c566434` (Submit label), `3cf88a7` (recorded tax vouchers open in the form), `b16a4ab` (tax rows open), `c8d5bcd` (today default), `2ab7f5b` (group/code alignment), `eca93d2` (six-digit
  chart, filing-date guard, richer sample data and rules), `77c5cd1` (remove stale combined-entry subtitle), `bf4a9ea`
  (adjustment supports all six tax natures; authority/offset follow the nature),
  `08ab592` (three entry types, final sales closing, final sales payable control,
  effective/filed dates, sample tax data).
- Tax entry has exactly three types: **Adjustment** (all six natures, partial amount and
  chosen date), **Withholding payment** (bank/cash) and **Closing** (sales tax return,
  final sales payment, income tax closing).
- Sales tax closing uses the effective period-end date, closes open input/output/advance
  sales after adjustments, and moves the net to **202006 Final sales tax payable** or
  **102006 Final sales tax receivable**. Filed-on date is retained separately. Final sales
  payment pays 202006 from bank/cash. Filing is rejected when filed-on is before the
  period end, or when the period end or filed-on is in the future.
- All six adjustment natures were selected through the visible custom dropdown and
  saved; authority and offset followed the nature. June SRB test produced 34,000 output
  − 14,000 input − 10,000 advance = 10,000 final payable. Withholding, income-tax
  closing, partial adjustment and effective-date/as-at tests passed.
- The demo chart has 40 six-digit accounts with no four-digit aliases; the account form
  requires six digits. Tax sample data has 193 ledger entries across six natures, three
  authorities and January–November 2026, plus six seeded adjustments and eight rules.
- Point of sale is now implemented across dashboard, checkout, tills, tenders, discounts, returns, cash counts and profiles, with session invoice/receipt and batch-aware stock issue. Administration now covers sessions, auth events, audit, export requests, backups and security policy. Remaining planned modules are reconciled in docs/design/SCOPE-RECONCILIATION-2026-11-29.md.
- Settings now has a working role/permission register, editable people, owner-transfer guards, approval-policy state and dashboard approval counts. Invoice/order/HR saves stay on the saved document; order conversion supports direct full invoicing and optional partial invoicing. The complete backend handover is in docs/design/BACKEND-HANDOVER.md and the completion audit in docs/design/FRONTEND-COMPLETION-2026-11-29.md.
- Invoice/bill drafts and posting are separate; posted documents are read-only. Credit holds, credit limits, supplier reference uniqueness, tax effective dates, withholding bounds, tax control overdraw, returns in payment open items and batch reversal on cancellation are enforced.
- Assets now record serial, supplier, purchase document, warranty, insurance, condition, custody, event history, guarded monthly depreciation, impairment, transfer and disposal gain/loss. Manufacturing now has multi-line BOM/routing, guarded work-order material issues, batch output, absorbed cost and subcontract send/receive.
- HR and payroll now cover employees, versioned contracts, pay structures/components with safe custom formulas, leave requests and approval, payroll runs, payslips and benefits. No statutory payroll claim is made. Session data only.
- Selling and buying modules now have quotations, RFQs, confirmed orders, partial fulfilment, batch-aware delivery/receipt, and conversion to draft invoices/bills in Accounting. Registers open their source documents and show invoice/fulfilment state. Session data only.
- Inventory now has purchase batches: per-item optional/required policy, opening batch on enable, FIFO/FEFO issue allocation, batch register, expiry/blocked status and movement batch references. Posting-period state is shared across invoices, payments, journals and stock. Seeded stock balances are non-negative.
- Invoice/bill lines now require a valid item, active account, positive quantity, valid price/tax and ordered dates; stock issues above on-hand are blocked. Invoice/bill and inventory activity audit panels are present. Selling, buying, HR/payroll, batches, assets and manufacturing have working session workflows. The completion audit, data models and boundary are in docs/design/FRONTEND-COMPLETION-AUDIT.md; the three-pass audit evidence is in docs/design/AUDIT-2026-11-29.md and the fresh three-cycle re-audit in docs/design/REAUDIT-2026-11-29.md. POS, broader finance/reporting, Drive, Apps and AI remain outside the completed frontend increment.
- Invoice/bill registers now show Document status, Payment / receipt and Inventory status
  (N/A for services); headers have a separate Print icon and three-dot menu. Session
  documents can be cancelled only after linked payments, inventory movements, returns and
  advances are listed and removed, and delete is available only after cancellation. A
  settled document cannot take another full payment. Inventory recording moved to the
  Inventory ledger with partial invoice-linked receipts/issues and a new-entry form.
- Tax entry now uses the journal-style workflow: New → Draft → Pending approval → Posted
  → Cancelled → Deleted. Save draft has no tax effect; Submit posts; Submit for approval
  waits; Approve & post applies it; Cancel removes the effect while keeping the register
  row; Delete is available only after cancellation and leaves the audit trail. The form
  header has the status badge, print icon and three-dot action menu. Draft/pending/
  cancelled vouchers do not appear in the Tax ledger or balances.
- Checks: all UI JavaScript parses; `make-page-docs.mjs` reports 21 modules, 154 pages,
  68 built; `build_design_library.py` and `build_feature_catalog.py` report 269
  requirements/25 modules/282 screen mappings; `validate_plan.py` passes.
- Remaining: no tax-period snapshot/lock/annual carry-forward, no real ledger
  persistence, no final sales receivable/refund flow, no cancel/reverse of tax vouchers,
  no full income-tax return computation. `TAX_SETTLEMENTS` is legacy/unused by the
  current form. The demo chart is migrated; production chart/data migration remains a
  controlled gate.
- Next: owner review of the six-digit chart, filing guard and rich sample data, then
  period snapshot/lock or final sales receivable/refund, or 202006/102006 adjustment if
  requested.

---

# CLI-ready publication - 15 November 2026

Initial checkpoint2bff157 saved309 intended files and both workflows passed. Follow-up e348422410d09d5556b3262d965f55bb80a44b1a saved24 verified files; Native43660392119 and Verify43660392085 both passed. Current final source additionally includes a portable synthetic UI fixture (npm run native:preview), freshly started and returning HTTP200, so another engineer can run the real UI from a normal clone without this chat/SSH/private files. Current totals:145 passed Node tests,144 parses,269 requirements,204 small actions and17 project-local skills/271 integrity-checked files. Full Accounting, remaining MVP scope, final recovery/deployment gates and hosted AI privacy eligibility remain open. Main/live has not changed during this continuation. Follow CURRENT_HANDOFF for the current source/live boundary and exact next actions; all older text below is dated evidence.

# Follow-up checkpoint - 15 November 2026

The mandatory pre-implementation GitHub checkpoint2bff157f44de1a6aed665a274b0b2a004b07f0e3 was saved first and both CI workflows passed. Follow-up source closes the removed-draft direct API gap, repairs narrow-screen amount wrapping/mobile labels/history controls, and implements secure explicit OpenRouter provider configuration. All145 current Node tests and143 parses pass;269 requirements and203 actions remain traceable. Skill inventory validation passes for17 guides/four pins/271 files; CLI versions/docs verified, full Hallmark/rendered/accessibility audits remain open. Synthetic OpenRouter requests returned404 for data-policy eligibility; no privacy setting, model fallback or production AI was changed. Main/live remains b9bdf75824b017cd813f55245f3c352d786fa864 and schema9. No new deployment or whole-MVP completion is claimed. CURRENT_HANDOFF supersedes the historical limitations below and identifies precise next gates.

# Current continuation - 15 November 2026

The owner requested a complete GitHub/CLI checkpoint before further implementation. Read [CURRENT_HANDOFF.md](CURRENT_HANDOFF.md), [latest UI/MVP1 revision](50-accounting-dashboard-and-mvp1-revision.md), [CLI operating model](51-codex-cli-and-engineer-operating-model.md), [skills and AI configuration](52-project-skills-and-ai-configuration.md) and [TASKS.md](TASKS.md).

Current dashboard/register/navigation/Approvals changes are WIP and not deployed. Known direct-API removed-draft guard and narrow-screen metric/label defects are recorded in CURRENT_HANDOFF. Focused frontend and13 document checks passed; full current-suite/CI/release gates remain open. Seventeen project-local upstream skills plus optional pinned CLI manifests are checkpointed, with actual-use/installation limits. OpenRouter model selection is recorded; the key is excluded and integration is pending.

Main/live remains b9bdf75824b017cd813f55245f3c352d786fa864, tenant schema9. Prior release evidence below is dated, not current WIP evidence. This section and CURRENT_HANDOFF supersede conflicting historical statements below, including old claims that main is schema7 or production was unchanged.

# Historical checkpoints (retained evidence)

# Latest continuation — Accounting-first revision, 14 November 2026

## Latest live deployment — 15 November 2026 (Asia/Karachi)

Owner explicitly requested updating the app to review it. Main now matches deployed source b9bdf75824b017cd813f55245f3c352d786fa864. Running tag accounting-b9bdf758 / image sha256:7eaf5d401fb503e3a5d33277cb8af69a6e1a8e2f559631867246c7be149ee5a2. Exact published146 runtime/test files verified before build;69 Linux contracts passed. Fresh backup and independent restored upgrade preserved227 original tenant tables; stopped-cutover snapshot retained. All nine active tenant stores now pass schema9 integrity/foreign-key checks. Existing public app sign-in and masters/drafts/commands/trial/trade reads pass; app/ops return200 and served app/accounting/workspace/CSS files match source. Backup/restore service passed before and after deployment. Permanent SSH recovered using existing cached Access authorization with explicit user profile; no temporary endpoint was needed. Synthetic testing deployment and unrelated services were preserved.

This supersedes older not-deployed/main-schema7 checkpoints below. Full Accounting/MVP remains incomplete. Continue remaining Accounting on testing-1; main contains the version the owner is reviewing. The following evidence-only commit does not change deployed application code.


Read [CURRENT_HANDOFF.md](CURRENT_HANDOFF.md), [owner scope](48-accounting-first-owner-revision.md), [upgrade contract](49-compatible-tenant-upgrades.md), [small-action checklist](TASKS.md) and [evidence](accounting-revision-evidence.json) before historical checkpoints below.

Development implements server drafts/revisions, immutable numbering, retained rejection/return and duplicate workflows; focused Accounting pages, expandable navigation, separate Selling/Buying, unified Settings navigation, source/actor/branch/project GL detail and trial opening/movement/closing. All 138 retained local tests and 140 parses pass; generators validate 269 requirements. Isolated browser saved and posted 75.35 with matching project-filtered GL. Linux image b passed 66 contracts; later refinements require final GitHub native CI. Independent read-only snapshot restore migrated nine tenants to schema9 and preserved all 227 original tenant tables and 13-store/four-object source hashes. Restore validation now uses temporary copies for WAL sidecars. Historical migration SQL bytes all match published source.

Production/main remain the reviewed schema7 workspace release. No client onboarding or complete Accounting/MVP claim. Final source publication/CI must be recorded after the guarded branch update. SSH hostname expired again; source/CI can proceed. Checklist has 181 small actions; source/browser evidence is separate from released status. Open Accounting scope includes opening subledgers, recurring/accruals, bank work, FX, full statements/notes and complete document print/UX; Settings/connected modules and fleet scheduler are unfinished.

# SAVEN build checkpoint

### Publication and final live checks for this continuation

Source published on testing-1 as 2307b0356b7471729c2120f3a84f1f25b1d3c026, with a non-force expected-head lease. All 37 written Git blobs matched local content; all 98 deployed files match the published tree. GitHub Verify SAVEN run43547347886 and Native SQLite candidate run43547347858 both succeeded. The retained testing Worker build/check132302087427 succeeded; served testing catalog matches source. Public customer index/script/stylesheet independently match source and both app/ops HTTPS services remain healthy. Main freshly remains bdf418ca3bf6ebac49115f45119cbe0f6548e907.

An existing production-named saven Worker integration also tried to build testing-1 with wrangler preview and failed (check132301782141); it does not serve the new short hostnames. The authenticated dashboard showed production branch main with preview-branch builds enabled. Those preview builds were disabled and saved, preserving main and testing Worker configuration. The next checkpoint push should verify no new saven preview build starts. This is branch isolation, not completed production CD. No new Worker code, credential or custom domain was deployed by that correction.

The final running image also passed the real backup service: nine stores/four retained original objects restored successfully, including the final isolated QA records. The service resumed healthy afterward. Final public inference explicitly asserted 50.05 in the answer, valid citations, a null proposal and zero actions. Browser sign-in pages for both origins were observed; deeper authenticated visual acceptance remains open. The next commit records evidence only and changes no application code. Continue outstanding module and release gates in docs42/43.

## Operational native increment - 14 November 2026, 02:44 Asia/Karachi

The owner now requests an operational accounting/inventory release, critical settings/printing/commercial/operator/AI layers, local storage, production hostnames and controlled continuing main releases. This supersedes UI-only sequencing. See docs42 and the appended owner record. The requested full client-ready MVP is NOT complete.

Remote testing-1 advanced independently to 02b4a61080ef6cfa335c91de26daf0011b9b4527 through two matching Accounting navigation rename commits; retain them. Main was still bdf418ca3bf6ebac49115f45119cbe0f6548e907. Source publication for this native increment is pending.

Implemented native source: authenticated Cloud HTTP service; independent exact app/operator realms and commercial/fleet scopes; shared scrypt implementation; fresh business provisioning/explicit entitlement source; accounts/classified reports/search/export; owner period locks; original private journal evidence with accepted hashes/scan requirement; weighted-average stock receipt/issue/transfer sharing the posting kernel, optimistic versions and control-account reconciliation; scoped bounded AI read/proposal service with authority recheck; stopped-installation backup and independent new-directory restore; native Docker and container CI candidate. Substantial documented ACC/INV/commercial/settings/AI scope remains open, listed in docs42. Do not relabel this as the agreed complete MVP.

Verification:116 retained/new Node tests and130 JS parses passed locally at the earlier full run; native additions subsequently passed22 focused native/recovery checks. Exact source package9dd46dfb517e971cf08fd31e4b52bee8b4b9d8ad635cc84be93c4a61bd958430 built/tested on Linux:22/22 passed, image sha256:6ccb089f402411efa464e66aadbbc6f99531ad13f766951d48c977804c8dc31e (candidate-20261114-a3). This is container/in-process evidence, not full browser or live financial acceptance.

Server: new isolated saven-native-candidate runs on127.0.0.1:8790 with fresh native data at /var/lib/saven-native-staging/data; four controls and business schema5. The existing owner account was initialized privately, without a password reset in the PostgreSQL reference. An explicitly owned internal acceptance business has a24-hour QA-only write entitlement, not a commercial plan/grace decision. No client records were migrated. The scanner is reused. Local Ollama0.13.0 image digest sha256:d4188c1dfa870386a14e299976aed96daeb83876b69e1a852c9d09ea76463b9f and qwen3:1.7b downloaded; inference is not yet verified. AI is internal-only, one model/concurrent request,3GB memory/2CPU cap and unloaded when idle.

Cleanup:12 inspected obsolete stopped project containers were removed without -v or any volume/system prune. Current PostgreSQL/reference app, antivirus, one rollback, Listmonk, Nextcloud and Cloudflare were retained. Live native memory was about19MB before inference; owner containers stayed up.

Domain changes: app/operator CNAMEs now target existing esc-server tunnel. Two exact ingress rules point at8790; config validated, original config retained at /etc/cloudflared/config.pre-sa7en-20261114.yml and cloudflared restarted active. Both local Host-scoped health checks succeeded. Public app still returned the prior Hello world Worker and operator TLS handshake failed. DNS alone is NOT a successful deployment. Diagnose the existing app Workers custom-domain interception and issue an appropriate operator-host certificate/Worker custom domain without buying services or weakening TLS. Existing tunnel hostnames were preserved. Cloudflare origin certificate authenticated a read-only zone lookup; no Workers API inspection was completed before transport closed.

Temporary SSH transport closed by02:43; reconnect is being checked. No renewed endpoint is available. Server-dependent live HTTP probe, actual evidence scan/financial/AI checks, scheduled backup/drill and public origin repair are BLOCKED. scripts/verify-native-http.mjs was transferred to the server but not run. It creates a separate clearly named QA tenant/identity and does not touch client books. Do not claim live posting or AI operation from source/container tests.

Next exact actions: publish tested native source/checkpoint on testing-1; inspect both CI workflows; finish native-only permission/UI regression fixes; obtain renewed SSH when supplied; inspect account Workers domains/routes using existing owner-authorized Cloudflare session/certificate, repair app/operator TLS/routing, run real HTTPS probe including scanner and AI; perform stopped full backup/independent restore and schedule protected backups; retain main and reference data until release gates pass. Then implement the remaining accounting/inventory source workflows and complete commercial/onboarding/roles/printing before client release. No irreversible data cutover or main promotion has occurred.


## Current focused repair and Accounting continuation - 14 November 2026 (Asia/Karachi)

Base testing-1 d412a23e50c233efbd1c904b29c7ab7306f182dd. Owner approved the broad theme direction and requested focused repairs: home overlap, adaptive logo, icon back/forward, deeper Economic Systems plum, no clarity tagline, then continued construction. Latest feedback is captured in docs11 and docs41. Preserve main/production/data and the UI-first module sequence.

Implemented: home grid gutters/shrink constraints/flexible cards; original SVG reused as a theme mask; accessible SVG history controls; primary plum24151c/38212b from the first-party corporate stylesheet; removed brand/home slogan. Added Accounting opening reconciliation and recurring-template workbenches with company-scoped local sample draft save/restore, editable inputs, strict trial CSV/template, original source dates/references, exact control comparisons and month-end/leap-aware occurrence previews. New payload/date checks agree with retained backend contracts. No actual import, scheduler job, supporting upload or posting is connected.

Local verification passed:105 Node tests,119 JavaScript parses, both reproducible generators and255-requirement plan validation. Eight new setup checks cover canonical payload/date compatibility, as-of/company controls, empty-ledger eligibility, strict import, incomplete draft restore and month-end/leap behavior;42 startup routes, palette and asset boundary checks also pass. An initial browser accessibility observation confirmed the old home UI, but browser tools were removed before screenshot/layout checks. No post-change visual/keyboard/responsive acceptance or owner approval is claimed.

Precise next: publish only the intended files using the fresh branch lease; inspect CI/testing build and verify served hashes/new asset/root/retired paths plus unchanged schema13 health/main. Then finish deeper Accounting correction/approval/evidence/import/report/close UX before backend expansion. All other modules, separate customer/admin hostnames and later offline/sync contracts remain mandatory. No SSH/server/production/DNS/database change is part of this increment.

### Observed source, CI and testing deployment

Published source d4d292ecd44d6992e925566bc96f1ee38709eebb on testing-1 using a non-force expected-head lease.20 intended file objects matched their hashes; no files were removed and original SVG/financial migrations/native reference sources were preserved. GitHub run43498556116/job132137983309 passed105 tests,119 parses, generators and retained isolated PostgreSQL contracts. Cloudflare testing check132139681346 succeeded; an earlier attempt132139192946 failed and duplicate in-progress callbacks were observed. All13 served frontend assets independently match tested source after deployment. Final health remains ready PostgreSQL schema13. Main remains bdf418ca3bf6ebac49115f45119cbe0f6548e907. No service/DNS/database/production change.

GitHub batch uploads timed out and were recovered through immutable blob uploads plus a small hash-only tree. No branch was force-updated or partially published. Machine evidence: docs/accounting-setup-ui-evidence.json. Final evidence/checkpoint changes contain no application-code change. Visual/browser acceptance and complete Accounting/module scope remain open; continue docs40/41 rather than treating the green checks as a complete ERP.

## Current UI-first revision - visible brand SA7EN

Owner feedback after v2.3 now governs UI order and entry. Visible SA7EN is pronounced seven. Replace the old public testing interface at root, retain reference financial source and data, soften light/dark themes with ivory/charcoal/plum and a low-saturation dark accent, reduce borders, and split Projects from CRM.

Historical target (superseded 3 December 2026): app.saven.economicsystems.cc for customer ERP, operator.saven.economicsystems.cc for combined commercial/platform operations. The approved current target separates Core `app.saven.economicsystems.cc`, Studio/Publisher `studio.saven.economicsystems.cc` and Ops `ops.saven.economicsystems.cc`; current deployed `app.economicsystems.cc`/`ops.economicsystems.cc` remain untouched until authorized migration. See docs/design/DOMAIN-ARCHITECTURE-2026-12-03.md. No production DNS or domain deployment is claimed.

Frontend source now lives in public/ui and public/index.html. Old public files moved to reference/legacy-ui and are not served; /design/ redirects to root. Existing financial backend, migrations, records and service remain untouched. No SSH/server/main/production change. Only frontend asset routing changes; authenticated API forwarding is retained.

Implemented frontend increment: calmer complete theme, contextual navigation/search, business/commercial/operator walkthroughs, own-subscription area and separate Projects/CRM boards. Accounting adds chart search/detail/sample account editing, journal/source register, multi-line journal preparation/review, supporting metadata, explicit local sample draft save/restore, searchable GL/trial/statements with full fixture CSV, source drilldown and close/correction/evidence explanations. No complete module, real posting, real attachment upload, actual operator authority or owner approval is claimed.

Verified locally:96 Node tests passed,117 JavaScript files parsed,255 original/extended requirement IDs retained,25 areas and268 mappings generated and plan validation passed. Tests include both theme contrast, context/retired-route boundaries, independent expected report totals, date-filter period versus accumulated profit and40 startup routes under a DOM stub. The stub is not visual/browser/keyboard acceptance. Initial sample period-profit and palette-test-parser failures were fixed before the passing final run. All retained financial/native tests remain.

Development environment reset invalidated the earlier shell session; verification was repeated successfully through the available local Node runtime. No permissions escalation or server change was needed. No visual browser tool is available; no screenshot or owner approval is claimed.

Source5063b12f6e449bf0e6ca616e569644d76ce24e8d was published on testing-1. Review of the static binding identified index-file canonical redirects as a possible root-loop hazard; the adapter now requests canonical root and a focused regression covers root/operator/subscriptions. No API or financial behavior changed. Final source CI/deployment is still pending.

Next: guarded testing-1 publication, inspect CI/testing build, verify root and complete module graph/retired routes plus unchanged schema13 health/main. Then continue Accounting UI completion under docs40 before backend feature expansion. Offline implementation follows main infrastructure while versioning, permissions, pending evidence and duplicate-free sync contracts remain mandatory.


### Observed publication and final UI revision evidence

Source5063b12f6e449bf0e6ca616e569644d76ce24e8d and canonical-routing follow-up77da06349a4412cafdd587142fcd13d85ff48801 were published only to testing-1. Final GitHub run43490490002/job132110069529 passed97 Node tests,117 JavaScript parses, generated-artifact consistency and all retained isolated PostgreSQL contracts. Cloudflare saven-testing build succeeded. All12 public frontend assets match source; root/operator/subscriptions return200, /design/ redirects to root, and old /app.js returns410. Fresh API health remains PostgreSQL schema13/ready. Main remains bdf418ca3bf6ebac49115f45119cbe0f6548e907. The extra production-named saven build failed; its configuration was not changed.

Exact hashes and limits are in docs/sa7en-ui-revision-evidence.json. The final hostname contract explicitly rejects port-only/path-only separation for private deployments. No production DNS, operator service, authenticated origin-security runtime, native cutover, real business posting or database removal is claimed. Visual/browser/owner acceptance and complete UI/module depth remain open. The final checkpoint/specification commit changes no application code. Continue docs40 Accounting UI gates, then subsequent modules before backend feature work.

## Current increment - owner mandate v2.3

Base testing-1: 82efa086de75d1fd7788e6c1a2c32235eddd2b55; main remains bdf418ca3bf6ebac49115f45119cbe0f6548e907. Both consolidated files and the full802-line v2 baseline were read. Native SQLite controls/business stores now govern; D1/PostgreSQL target statements below are historical. Exactly Cloud and Fully Private, Offline companion, monthly signed private certificates, protected owner, shared authorization and durable inbox/approval/posting/outbox are reconciled in docs35-38, ADR017-020 and255 retained/extended requirements. All239 original IDs and APP-001 through APP-010 remain.

Implemented source: refined synthetic accounting chart/ledger/statements/close, multi-line invoice calculations, distinct tax/Apps/private-admin/support layouts, SVG navigation and desktop collapse. Native journal-only developer foundation creates isolated control/tenant stores with checked migrations, scoped posting/approval, exact-once operation receipts, immutable financial/audit guards and independent tenant snapshot tests. Monthly Ed25519 challenge/import/acceptance proof and private foundation package allowlist are separate from vendor test issuer. No production credential/key is used. See docs/38-native-foundation-verification-v2.3.md for limitations.

Verification: fresh89 Node tests passed;110 JavaScript files parsed; generators produce255 requirements and263 screen mappings across21 areas. Synthetic native demo independently received then posted one100.00 balanced journal and verified a new SQLite backup. Initial key-object and temporary syntax failures were corrected, all retained tests remain. Final plan validation and publication evidence are appended below. No visual/browser acceptance or owner approval is claimed.

Deployment: no server service, image, route/DNS/tunnel, main, production or live database was manually changed. Earlier fresh public/SSH inspection confirmed PostgreSQL schema13; schema14 remains unactivated. New native code is local proof, not exposed and not the live API. Branch-linked static deployment status must be checked after publication. A passing source suite is not live ERP acceptance.

Precise next tasks: browser/owner UI review and full accounting/tax/invoice/credit/evidence details; authenticated native local runtime with session/epoch/field controls; independent financial module parity; resumable provisioning and durable workers/dead letters; coordinated control/object restore; approved licence lifecycle/seat/key-recovery policy and full private package/install tests. Fleet canaries, BI5m, Offline sync and authorized cutover remain gates. Do not activate schema14 or replace PostgreSQL merely because SSH is available.


### Publication and health checkpoint

Implementation published as cd9eeac0d5785b1cf680381fd4a933b1bcb239fe on testing-1 using a non-force expected-head lease. Exact remote tree hashes matched all46 changed files; no files were deleted and all pre-existing financial source/migrations were preserved. Main independently remains bdf418ca3bf6ebac49115f45119cbe0f6548e907. Fresh public testing health is HTTP200, PostgreSQL schema13, ready. GitHub run43479316617 began; its result and testing asset deployment are not inferred from local tests.

Post-publication review found a portability flaw in the package-import test's path derivation for nested checkout directories. The test now uses fileURLToPath/relative instead of a repository-name split; all five licensing/package tests pass locally. This changes verification code only. Await fresh remote CI and static asset evidence before reporting deployment verified. No live database or server change was made.

### Verified remote checks and testing assets

Follow-up b0ebbee6959dc3bc42899f67447b8b45c6a7787a passed GitHub run43479582286/job132072263523:89 Node tests,110 parses,255 requirement validation/reproducibility and all retained native PostgreSQL contracts through invoices/taxes. The initial cd9eeac run43479316617 failed only at the Linux nested-checkout path assertion; its log was inspected and the fix verified. No failure was hidden or skipped.

Public testing design app/catalog/workspaces/invoice-model/icons/CSS all returned200 with the new v2.3 source. The API separately remained PostgreSQL schema13. Final small design correction retains company selection, prevents Northstar fixture totals appearing for the empty Cedar company, preserves journal-register access and corrects the chart expansion chevron. Focused design tests and syntax pass; browser/visual acceptance remains pending. This final source/evidence commit must receive its own CI/deployment check.

### Final source acceptance - v2.3 first increment

Source commit6d994cbbb5531ce5ec5dbc1214e697da6c563f4e passed GitHub run43480212121/job132074438999 and the saven-testing Cloudflare build. All eight served design files (index, app, catalog, model, workspaces, invoice model, icons, CSS) returned200 and matched the tested source after deployment. Fresh health still reports ready PostgreSQL schema13. Machine-readable hashes and timestamps are in docs/v23-first-increment-evidence.json. The pre-existing extra production-named saven build failed; no production/main setting was changed.

This evidence-only checkpoint does not change application source. The first increment is source/test/deployment-verified within its stated boundaries, not a complete accounting ERP, visual acceptance, private installation, full native parity or SQLite live cutover. Continue the precise next tasks above. Do not infer owner approval or permission for production/decommissioning from green CI.

## Historical governing state ? 13 November 2026, mandate v2

Baseline remote testing-1 was da1bdb14880086f979cfaf33b7c90841b9bca8a0. Public health was independently refreshed and reports PostgreSQL schema13, ready. Schema14 remains tested source, not activated. The latest owner mandate is committed at docs/sources/SAVEN-mandate-v2.md; see docs/26-owner-decisions-2026-11-13-v2.md. Older PostgreSQL/hybrid-node/development-order assumptions below are historical where superseded. Main/production and business data have not been changed.

The v2 target is exactly Cloud and Fully Private: Cloud D1 control aggregates, R2 and tenant SQLite on SAVEN-controlled nodes; private-local uses native control and tenant SQLite; offline is a companion. Existing PG financial/auth code and tests are retained. Frontend design approval precedes most missing backend implementation.

Initial safe batch adds 21 navigable synthetic design areas, full251-requirement coverage (239 original IDs retained plus12 child requirements),259 screen mappings, ten priority module examples, global search, typed module contracts, warm neutral/plum light/dark design, state previews and a touch POS cart. Only the primary example for each priority module is interactive; other requirement routes explicitly remain specification briefs. No design approval, visual browser acceptance or complete module is claimed. /design/ has no business API calls and browser connect/form-action restrictions; working app paths are separate.

Baseline63tests passed before edits. New focused tests passed for coverage/network boundary, independent illustrative amounts, source/aggregate permissions and atomic SQLite projection cursor. Final full checks and remote CI/deployment evidence are recorded in the appended checkpoint. The in-memory BI spike cannot open a real database file. Fleet1k/BI5m/private installer/offline/security/visual and owner-review gates remain required.

Next: finish full verification and publish only testing-1; verify /design/ assets and unchanged /api/health. Obtain actual owner UX feedback before DESIGN_APPROVED; then complete remaining detailed interactions and technical equivalence gates. No existing financial transaction may be replayed as part of prototype work.


## Authority and branch

The owner authorized construction on 11 November 2026 after supplying the additional input. All changes go to testing-1. Promotion to main requires the owner's release decision. Testing domain: https://saventesting.economicsystems.cc/ . Production domain: https://app.saven.economicsystems.cc/ . Marketing domain: https://saven.economicsystems.cc/ .

## Current work

First foundation implemented and locally tested: shared commands; fixed-point accounting previews; company membership; invitation sessions; invoice and approved stock issue; append-only posted journals; audit and retry protection; browser workspace; local SQLite adapter and Cloudflare Worker/D1 entry. The catalog has 239 requirements; partial foundations are in progress, not marked release-verified.

## Resume procedure

1. Read AGENTS.md, this file, docs/11-additional-input.md, and docs/12-foundation.md.
2. Inspect current testing-1 head and local changes. Do not overwrite another contributor's work.
3. Run `node scripts/check.mjs`, `node --test tests/*.test.mjs`, and `python tools/validate_plan.py`.
4. Inspect remaining work and recorded verification limits before extending the implementation.
5. Record changed files, passed and failed checks, deployment state and next action here before each handoff. Commit source and tests together. Never commit local database files or access tokens.

## Remaining release work

The broad launch catalog remains required. This first foundation is not the commercial release. Password/passkey identity and MFA, full operator provisioning, document storage and malware scanning, tax localization, offline sync, comprehensive modules, AI providers/evaluations, PostgreSQL adapter or a validated D1 capacity decision, production recovery, independent security testing, and real-user usability/performance evidence remain unfinished. No customer data is authorized for initial fixtures.

## Last verified state

Source baseline: d0f63d3e08fc7f7d55eab26acd667ce99b9b51f4. The repository previously contained planning only. GitHub reports failed Cloudflare build checks on that baseline; deployment is not assumed healthy. Local Git network access is unavailable; authenticated GitHub connector operations preserve the branch lease and existing tree.

Local evidence: 22 automated tests pass, including an HTTP Request/Response journey through the actual Worker handler, financial/security cases and agent tool denial. Source syntax and planning/reference checks pass. Generated catalog is reproducible. The reference runtime is Node 24.19.0 and SQLite 3.53.3; no runtime dependency download was needed. D1/workerd execution, independent-process load, restoration, browser rendering, mobile, keyboard and print remain unverified.

Browser blockers: in-app browser navigation timed out, shell loopback connections were denied, and the desktop-browser approval request expired. No claim of screenshot or visual verification is made. A local synthetic server was started for attempted QA; stop the owned process after checks. No browser screenshot is included as a deliverable.

Publication: this source snapshot targets testing-1 only, using a lease against the inspected branch head. Inspect GitHub checks for the current head; a source commit does not establish a working live environment. No main update, customer import, production binding, live database provisioning or billing action has been performed.

Remote evidence for implementation commit c0dc98aa73905b98247bf55499ef46052da3fbc1: GitHub foundation job passed all 22 tests plus source/catalog checks; Cloudflare Workers Builds saven-testing completed successfully. Main was independently checked and remained bdf418ca3bf6ebac49115f45119cbe0f6548e907. The production-named saven Worker also triggered a build from the testing commit and failed. Its dashboard branch mapping needs review before further deployment work. The successful testing build does not prove DB binding/migrations or live financial availability; HTTP/visual inspection of the custom domain was unavailable.

CI maintenance: the first remote run warned that older action versions used deprecated Node 20 entrypoints. The workflow now pins the official checkout v7.0.1, setup-node v7.1.0 and setup-python v7.1.0 commit SHAs and disables checkout credential persistence. The financial application code is unchanged from the tested implementation commit. The local QA server has been stopped.

Next actions: confirm testing Worker branch and DB binding, run D1 contract tests and provision isolated test identities through a controlled operator path; complete browser QA; then implement real operator onboarding, identity/MFA, company setup/opening reconciliation and protected attachments. Preserve all other catalog requirements.

## Testing activation update — 12 November 2026 (Asia/Karachi)

The logged-in Helium session became accessible after the owner selected Cloudflare. Verified the testing Worker builds testing-1, and confirmed it had no database bindings. Created a separate empty D1 database, saven-testing-db, ID 42a1463c-40d9-4f23-9ecb-50265eb07bb1, within the existing free database quota. Ran a read-only console connection/batch query successfully. No pre-existing database was modified.

The execution environment then disconnected, Notepad access approval expired, and browser tools were removed. The database schema import did NOT complete. No hosted user, invitation, session, journal, or customer record has been created. Do not issue a local token as if it were valid on the hosted site.

The source now declares the actual DB binding and centers the ESC logo, SAVEN name, caption and introductory copy on one axis. Added a separate sign-in stylesheet, a health readiness distinction, and an activation-pending state so an uninitialized database does not present a misleading invitation form. The private bootstrap preparer writes schema/fixture SQL plus token hashes and a separate private invitation handoff under ignored var/. It is not called by the Worker and exposes no public bootstrap endpoint.

Resume: restore an execution environment; pull the latest testing-1 source; verify the empty database schema and console state; generate fresh invitations with node scripts/prepare-testing.mjs; import the SQL into THIS testing database; verify all tables/triggers and user membership; confirm /api/health schemaReady; test hosted login, invoice payment variants and stock approval/retry. Do not reuse expired private output files or duplicate an uncertain import. Then hand the owner a fresh hosted invitation. The production-named Worker's additional build trigger remains unresolved.

Visual rendering, schema import and hosted login remain unverified. CI must verify the additional readiness test and source syntax before reporting them as passed. Main remains the owner's later promotion decision.

Deployment evidence: Cloudflare reported a successful saven-testing deployment for 64cc239a020d191eaeba033d4640e66b3818c6f3, including the DB binding and sign-in branding source. The schema is still uninitialized. Activation readiness also covers anonymous startup: a missing cookie returns 401 before touching the database, so readiness must be checked on that path as well. Browser rendering remains unverified; the new GitHub Actions run was still queued at the last inspection.

## Hosted testing activation completed — 12 November 2026

This section supersedes the earlier activation blockers. The owner also signed into Cloudflare in the in-app browser. Used the existing isolated saven-testing-db only. Before import, sqlite_master showed only Cloudflare's internal table. Imported the canonical schema and synthetic fixtures plus hashed single-use invitations through its SQL console. Verified 16 application tables, 18 control triggers, two companies, five users and six memberships.

All 23 local tests, syntax checks and the 239-record planning validator pass against the current source. Hosted browser checks succeeded for preparer sign-in, company switching, the credit/full-receipt/direct-cash accounting variants, invoice submission, stock reservation and the preparer's lack of approval authority. Signed into the independent reviewer and posted the invoice and one stock issue; returned a second two-box issue.

Independent D1 reconciliation: two posted journals, six journal lines, total debits and credits both 275100 minor units, six audit events, one returned request, tissue on-hand 119 and reserved zero. These are synthetic QA-INV-001, QA-ISS-001 and QA-ISS-002 records, retained for the owner to inspect. No customer data was imported.

Browser testing exposed two UI issues now fixed in source: same-page invitation fragments must be consumed on hashchange; and successful submission/review keeps the modal disabled until workspace refresh completes before closing. Posted and returned entries now show state-appropriate accounting captions. Reverify these small changes after the source deployment.

Verified the testing Worker has the two testing-domain aliases (.cc and .com) and its production branch is testing-1. The production-named saven Worker's configured production branch is main. Its extra failed checks did not demonstrate a main promotion; no production configuration, routing or code was changed.

Private owner/preparer/reviewer invitations are generated under ignored var/ and remain unused for the owner's handoff. QA invitations are separate. Do not commit or print raw invitations into this checkpoint. Initial invitations work once and expire after 24 hours; sessions last eight hours. Persistent identity/recovery and operator onboarding remain required release work.

Next: finish the post-deployment UI confirmation and hand off working testing links; then implement full operator onboarding/identity, company setup and opening reconciliation, protected attachments and the remaining catalog. The completed access setup is not the complete commercial product.


## Final hosted confirmation — 12 November 2026

Cloudflare successfully deployed application commit b5b50ba427fcd3295ab6067e5f9b8890f9db06a0. After deployment, a same-page invitation link signed the separate QA owner into the hosted workspace. Confirmed the posted invoice caption now states its effects are posted, and verified light/dark appearance and sidebar collapse/expand. The sign-in logo, wordmark, caption and introductory text share the same center axis, visually checked and confirmed by rendered geometry. The owner workspace remains open with the synthetic reconciliation records for inspection. All user-handoff invitations remain unused.

Latest GitHub Actions was still queued at inspection; the earlier foundation run passed and all 23 current local tests passed. Do not describe the latest remote CI run as passed without checking it. The next implementation work remains operator onboarding/identity, company setup/openings, protected attachments and the remaining catalog. No main or production change was made.

## PostgreSQL correction and MVP continuation — 12 November 2026

The owner rejected the narrow foundation as the agreed MVP, confirmed PostgreSQL, and authorized temporary installation on the personal server through the supplied browser SSH session. Do not relabel this architecture work as a complete MVP. The full catalog remains required.

Installed native PostgreSQL 18 from Ubuntu's official repository. Created isolated saven_testing, noninteractive saven_app OS account and non-owner, non-superuser runtime role using local peer authentication. Existing Nextcloud, ERPNext and Listmonk containers/databases were inspected and not modified. No public PostgreSQL route or database password was created. The host had about 5.2 GiB available memory and 128 GiB free disk at inspection; this is development capacity, not load evidence.

Created the HTTP-only VPC Service saven-testing-api (01a1cd07-8d47-7bc0-a115-f8bf736614a2), through existing healthy esc-server Tunnel, to 127.0.0.1:8788. No entire-network binding is used. The pinned official Node image digest, npm lockfile, native PostgreSQL adapter, explicit migrations, scope policies and control triggers are now in source. The application image built on the server. A persistent tmux session saven-build holds the server work.

Native PostgreSQL contracts passed in separate saven_contract_20261112_a: eight groups covering non-owner/no-scope denial, single-use grants, company isolation across pooled connections, invoice/idempotency/immutable audit, owner self-approval denial and balanced journals, independently competing last-stock commands, locked-period atomic rollback and revoked-session scope. All 25 current local tests and the 239-record validator pass. PostgreSQL native contracts are added to CI; inspect the new remote run rather than assuming its result.

The initial generated PostgreSQL DDL exposed a residual SQLite trigger fragment on its first native execution. ON_ERROR_STOP plus its transaction rolled back all schema changes; verified the database had zero application tables. Corrected the migration before installing the complete schema/controls and running the passing native contracts. The committed PostgreSQL schema is explicit native SQL.

Preserved a private D1 snapshot under ignored var/: all 16 tables, 66 records, including four documents, two posted journals and six journal lines. D1 currently remains the application's active writer until the maintenance deployment is verified. Cutover must pause writes, recheck revisions/auth records or refresh the snapshot, import only into an empty target, verify every field and journal/reservation reconciliation, and then activate the PostgreSQL route without D1 fallback.

The edge source now supports an explicit maintenance window and a PostgreSQL VPC route. Tests prove it preserves command/cookie/idempotency data, replaces forged routing-origin metadata, and never falls back to D1 after an origin failure. The hosting and migration runbook is docs/13-hosting-postgresql-and-migration.md; ADR 010 restores PostgreSQL as the selected transaction database. No main or production update is authorized or performed. Next: finish controlled cutover, dump/restore rehearsal and real company/master/user/operating functionality.

Cutover execution: application commit fa7cdbe936c6cba1360d915855e7d53566d1aa62 passed GitHub foundation/native PostgreSQL CI and the saven-testing Cloudflare build. Verified hosted API maintenance before exporting a final frozen snapshot: alpha revision 8, beta revision 1, 16 tables and 66 records. Imported into the empty PostgreSQL application database in one transaction and compared every field using canonical row hashes; all tables matched, posted journals balanced and stock reservations reconciled. The private source exports remain under ignored var/ only.

Started saven-testing-api as saven_app with a read-only filesystem, no Linux capabilities/new privileges, bounded resources, a read-only PostgreSQL socket mount and host port 127.0.0.1:8788. Local health reports postgresql and schemaReady true. cloudflared is 2026.7.1. Main and existing server workloads remain unchanged.

Installed the separate PostgreSQL-owned daily local backup timer/service. Corrected the newly created script directory's traversal permission before its successful run; the reproducible installer now sets directory permissions explicitly. Verified the first archive checksum, restored into isolated saven_restore_20261112_a, reapplied runtime grants and verified all 16 tables/66 records and journal balance again. The timer is local-only; no off-site or production RPO/RTO claim is made. Test/restore databases are retained, not silently deleted.

This activation change selects API_MODE=postgresql. Verify its actual hosted VPC connection and sign-in after deployment before claiming cutover complete. Then continue operating functionality. The current narrow UI still is not the agreed complete MVP.

## Operating implementation - 12 November 2026

Hosted PostgreSQL cutover was verified after c2f37f4: the public API reported PostgreSQL/schemaReady, and hosted sign-in opened all four migrated records. The owner's pending INV-0726409 / PKR 5,515 was preserved. GitHub foundation/native CI and the testing Cloudflare build both passed for c2f37f4. Main remained unchanged.

Added native migration 005 and the real setup/identity/report UI and API described in docs/14-operating-core.md. Existing-identity invitations explicitly require authenticated acceptance and cannot become a password-reset/global-login token. Added tests for cross-company impersonation attempts and replay after revocation. New blank-company contacts/items/accounts/invoices are exercised in an isolated contract database.

Source syntax passes for 28 JavaScript files. All 28 local tests pass. Native PostgreSQL 18 rehearsal saven_contract_20261112_c passed all eight foundation and nine operating groups. Planning validation remains a separate required check. Application backup/migration, container readiness, hosted UI verification and new remote CI status must be recorded after observation; do not infer them from these contracts.

Next continue complete accounting cycles (supplier bills, allocated receipts/payments, stock receipts/openings, journals/corrections/tax), protected evidence, operator/module controls and the full remaining catalog. Current master UI creates records; editing/archival is still pending. No AI provider, MFA/recovery or off-site backup has been connected. Do not call this a completed MVP or promote main.

Application deployment: took a fresh local PostgreSQL backup, stopped the old API during migration 005, and applied it successfully. Started operating-20261112-v3 with restricted runtime settings; health explicitly reported schemaVersion 3 and operating-core. All four application documents remained; INV-0726409 was still pending for 551500 minor units. The prior API container is retained as saven-testing-api-previous-20261112T013716Z. A schema rollback is not implied by a container rollback.

Browser verification found the periods result wrapper was returned instead of its rows. The native contract now asserts the actual public periods array, and source fixes it. Source publishing also needed ASCII-escaped JSON transport to preserve UTF-8 characters; corrected files contain no replacement characters. The matching corrected server files were transferred with a verified checksum, but browser/SSH tools disappeared before rebuilding/replacing that image. A backward-compatible period normalization was therefore released in the frontend at 6af660e8. The corrected API source image still requires deployment; do not reapply migration 005.

Commit 86a1bde9 passed GitHub foundation/native PostgreSQL CI and saven-testing build. Main was untouched. Browser verification of the final compatibility release and real password setup remain unverified. The user's existing built-in browser owner cookie should still be active; no real-user password was created by the agent. The sole unused invitation in the reconciled cutover snapshot was the read-only viewer grant, expiring 13 November 2026 at 01:36 PKT; it is not owner access and must not be presented as such.

Continuation while browser access is unavailable: implementing native migration 006 and API command support for supplier expense bills, allocated customer receipts/supplier payments and balanced manual journals. The API requires schemaVersion 4 for those kinds, and the live database remains version 3. Pending settlements reserve an invoice/bill balance; rejection releases it, with immutable allocation links. The contract checks independent expected lines, partial/final settlement, concurrent reservation and whole-cycle financial totals. These new workflows must pass native CI before activation; UI, application migration and live verification remain separate work.

Commit 44a12351 passed the testing Cloudflare build and GitHub CI. Job 131056049128 explicitly logged eight PostgreSQL foundation groups, nine operating groups and five new accounting-cycle groups, all passing. Native cycle reconciliation independently expected bank 4250.15, remaining receivable 100.01, payable zero, profit -649.84 and assets 4350.16. The new workflows remain inactive on schema 3; passing isolated contracts does not deploy the personal-server API. A final tightening also rejects supplier-only contacts on sales invoices and treats a missing original settlement option as ineligible for allocation. The fixture regression now covers the sales contact-type rule.

User requested login details and continued development. The retained owner identity's sign-in email is owner@example.invalid with no agent-created password. Existing owner browser session can update the profile to the user's real email and set a self-chosen password. Issuing a fresh owner bootstrap requires authorized server access; browser/SSH controls are currently unavailable, and direct HTTP/Cloudflare SSH fallback was denied/timed out. Do not offer an expired/consumed owner invitation or use a real user's SSH password as an application password.

## Real assistant, files and server upgrade - 12 November 2026

The owner successfully changed their profile and set a permanent password. Authenticated API access was verified; do not store the real email/password in this checkpoint. The live workspace still reported schema 3, false accounting-cycle capability and five retained documents before the service upgrade.

Implemented private filesystem objects, immutable file metadata, upload idempotency/quota reservation, ClamAV quarantine, personal/company scope, protected evidence, administrative withdrawal and in-app owner notification. Evidence revisions are checked before approval; changes also invalidate company concurrency previews. Added native assistant task/provider infrastructure and task-to-operation attribution. Local tests pass 37 cases. Eight foundation, nine operating, five accounting-cycle and five service groups passed on the actual server in isolated saven_contract_services_20261112_a using image services-20261112-r1. The image includes Poppler; hashes of migration 007, files.mjs and commands.mjs match the tested source.

Deployed the Cloudflare-hosted assistant and explicit human proposal review, along with supplier/settlement/journal forms and outstanding balances. Commit 8f28361b passed CI and testing build. An actual Llama 3.3 70B response succeeded, correctly identifying the permitted company and describing its read/proposal boundary. A subsequent private invoice-preview request was rejected by automatic approval review because sending private business data to Cloudflare AI had not been specifically approved. Do not retry that disclosure through another transport. Commit 43946c5d added default-off company-level provider consent, attributed changes, per-inference checks and final reauthorization; its CI and testing build passed. Real private financial-data testing remains pending explicit permission. Synthetic isolated acceptance data is a safer alternative and must never include existing user records.

The owner supplied a temporary SSH tunnel. Connected through the configured network proxy with the observed ED25519 fingerprint pinned, then authenticated as esc and used authorized sudo. A fresh application dump was created before changes. Existing Nextcloud, ERPNext and Listmonk workloads were inspected and left untouched. Current available memory was about 5.0 GiB and disk free 128 GiB; no local LLM is being installed by default. New scanner uses a separate network, no published port, a persistent signature volume and a bounded memory allocation.

The first scanner container scanned a synthetic stream successfully, but its vendor healthcheck used localhost/IPv6 while the configured socket listened on IPv4. The installer now uses an explicit IPv4 PING check. Replacement capacity checking also accounts for the already-running managed 3 GiB scanner rather than treating its occupied memory as a new requirement. Record actual healthy status, application migrations/deployment and backup/restore evidence after observation; do not infer them from source or a successful scanner stream.

Source procedures now include private service installation, reproducible server rehearsal/build, database-plus-object backup, clean-object restore verification and a narrowly guarded synthetic live-acceptance fixture. Private fixture tokens must stay under ignored var/ and its users/company must be disabled/paused after acceptance. No production/main promotion or paid-plan change is performed. The agreed complete MVP still requires the remaining catalog, including inventory costing/receipts, full tax, assets/payroll, project/CRM/manufacturing, offline, operator/subscriber controls and broader evaluated AI/document capabilities.

## Observed testing activation and acceptance - 12 November 2026

Activated services-20261112-r1 after transactional migrations 006 and 007. Public health reports PostgreSQL, schemaVersion 5 and schemaReady true. The previous API container is retained. The private ClamAV container was healthy with no published scanner port; objects reside in the private server bucket. The owner's original five documents and changed sign-in profile were preserved.

Used a separate synthetic company with identities having no membership in the owner's company. A real Cloudflare model prepared a PKR 42.15 credit invoice, followed by explicit submission and independent approval through the normal command API. Fixed a model adapter mismatch that included the unused cash account on a credit proposal. The synthetic cycle also posted an opening journal, supplier bill and partial/final customer receipts and supplier payments. Independently expected final profit was PKR 32.10 and assets PKR 1,032.10; trial balance and balance sheet balanced and both outstanding balances were zero. Cross-company workspace access was denied.

Live file checks verified clean upload/download byte hashes, quarantine and download denial for the benign EICAR scanner test, evidence attachment, stale-evidence approval rejection, approval with the current revision, denial of ordinary attached-evidence removal, and attributed administrative withdrawal with owner notification. Disabled both synthetic identities, paused the synthetic company and disabled its provider consent after acceptance; retained its audit records. A subsequent public health check again returned HTTP 200 and schema 5. Session revocation was not independently rechecked after the execution session reset.

The hardened root-owned combined backup service successfully produced database and object archives with checksums and completion markers, including saven-testing-20261112T122113Z-1031065.dump. The working implementation delegates pg_dump to a separate unprivileged transient systemd unit, preserving NoNewPrivileges; the earlier setpriv implementation had failed under the service namespace. A recovery rehearsal was started in tmux against a new isolated database, but the temporary SSH connection no longer connects and its final result has not been retrieved. Do not claim that latest combined recovery rehearsal passed. Earlier database-only recovery passed as recorded above. Off-site encrypted backup and retention remain outstanding.

Cloudflare hosts the frontend, edge routing and the consent-gated AI provider; the personal server hosts PostgreSQL, application API, private objects and antivirus. The AI budget Durable Object stores usage reservations and attributed consent, not the accounting ledger. Hosting and migration procedures are in docs/13-hosting-postgresql-and-migration.md and docs/15-runtime-services.md. No full-MVP completion claim is supported; continue the remaining requirement catalog. Real private-company AI processing remains default-off pending specific owner consent.



## Accounting-first delivery reset - 12 November 2026

The owner explicitly directed completion one module at a time, accounting first, followed by the remaining modules, and AI afterward. Further AI development is paused. Company settings are not represented as the missing operator portal. The accounting and cash/bank acceptance boundary and remaining catalog work are documented in docs/16-accounting-delivery.md.

Reconnected using the owner's renewed temporary SSH tunnel with the pinned host fingerprint. Retrieved the earlier recovery result: PASSED in saven_restore_services_20261112_a, RESTORED_SCHEMA=5, one clean object hash verified, zero unbalanced posted journals, and zero companies visible without scope. The backup timer is enabled with a scheduled next run. This supersedes the prior unverified status only for that observed rehearsal.

Schema 6 source introduces a dedicated accounting workspace, cash book, date-based account ledgers, full searchable/paginated transaction register, account renaming/archive, direct cash transactions/transfers, linked reversals of general/cash transactions, and controlled bank statement import/matching/independent closure. Source tests pass 40 cases and 50 JavaScript files parse. Plan validation passes all 239 requirements. The plan validator now excludes ignored working/dependency directories rather than treating a transport dependency's Markdown as planning documentation.

The first actual-server native schema-6 rehearsal passed in saven_contract_accounting_20261112_a: all prior 27 groups plus six accounting-workspace groups. The new groups independently reconcile bank 900, cash 150, assets 1,050, profit 50 and filtered running balances; exercise account administration, reconciliation controls, reversal integrity and permission boundaries. A final matching image rehearsal, application backup/migration/activation, hosted checks, UI review and schema-6 recovery remain separate observations. Main remains untouched. Whole accounting, the operator portal and the complete MVP remain incomplete.


Accounting activation observed: final image accounting-20261112-r2 passed all 33 native groups in saven_contract_accounting_20261112_b. Took the combined local backup during the API stop, applied migration 008 transactionally, and deployed schema 6. The five original alpha documents remained. Commit 0b76c191 passed GitHub foundation/native CI and the saven-testing Cloudflare build. The unrelated production-named saven build trigger still fails and main was not changed.

Hosted synthetic acceptance posted an opening journal, bank-to-cash transfer, cash expense and its linked reversal; bank running balances were 1,000, 900, 890 and 900, with cash 100. Imported and matched the four-row bank statement, denied importer self-closure and accepted closure by the separate reviewer. The posted trial balance and balance sheet balanced. Hosted frontend assets returned HTTP 200. Both test identities were disabled and their company paused; HTTP 401 independently confirmed revoked access. Original owner records remained five. The schema-6 combined backup restored into saven_restore_accounting_20261112_a, verified two clean object hashes, zero unbalanced posted journals and zero unscoped companies.

Continued accounting, without AI work: schema 7 source adds explicit due dates, customer/supplier ageing and contact statements, historical allocation cutoffs and linked unpaid service/bill credit adjustments. Native rehearsal accounting-20261112-r3 in saven_contract_party_20261112_a passed all previous 33 groups plus five party-accounting groups. Independently expected receivable 40, payable 50, assets 55 and profit 5 at 30 November; a December receipt does not alter that historical result. Competing credit/receipt capacity and access restrictions passed. Runtime schema-7 activation, hosted verification and final recovery remain separate observations until recorded. The accounting module and full suite remain incomplete as listed in docs/16-accounting-delivery.md.


Schema 7 activation observed: backed up during the API stop, applied migration 009 and deployed accounting-20261112-r3; schemaVersion 7 and schemaReady true were confirmed publicly, and the five original alpha documents were retained. Commit 8b4396fb passed GitHub native/foundation CI and the testing Cloudflare build. Hosted acceptance in the isolated synthetic company created a due-dated service invoice 100 and credit 20, supplier bill 80 and credit 5. Customer closing/overdue was 80 and supplier closing 75; the earlier pre-credit customer statement remained 100, with the original-document credit link preserved. Re-disabled both test identities and paused the company; HTTP 401 confirmed access revocation. A fresh combined backup restored into saven_restore_party_20261112_a, verified schema 7, both clean object hashes, zero unbalanced posted journals and zero unscoped companies.

Added an accounting close review that independently reconciles receivable/payable controls to historical open subledgers and surfaces pending dated transactions, bank reconciliation backlog, unbalanced journals and absent retained evidence. Manual review requirements and unsupported year-end/schedule/inventory/tax depth remain explicit. Image accounting-20261112-r4 passed all 39 native groups in saven_contract_close_20261112_a, including the close control reconciliation and permission assertions. Runtime activation and hosted close-review observation are pending until recorded. Source UI navigation tests cover ledger/receivable loading, escaping and clearing a non-cash account when switching to banking; real browser visual/usability inspection remains unavailable and unverified.


Close review activation observed: deployed accounting-20261112-r4 on schema 7 with the prior container retained. Commit 6091f55a passed GitHub foundation/native CI and the testing Cloudflare build. Hosted synthetic close review reported receivable ledger/subledger 80/80, payable 75/75, zero unbalanced journals, eight documents without retained evidence and one uncleared cash-book movement. These review flags were intentionally surfaced rather than replaced by a false all-clear. Re-disabled the two synthetic identities and paused their company; public API subsequently returned 401 for their cookie. The original owner company's document count remained five; the API and antivirus were healthy, backup timer active, and a fresh combined backup succeeded.

Linked document activity now follows originals, receipts/payments, credits and general/cash reversals. Source always reloads detail before review. Tightened visibility so access revoked on an original invoice account also hides its dependent settlement and evidence, not merely the original record. The final matching image/native rehearsal remains pending observation. The catalog generator and JSON now mark the additional supported accounting work in progress and point to current evidence; none of the broad requirements was promoted to verified/released. docs/17-accounting-requirement-status.md explicitly maps all nineteen accounting requirements to working scope and remaining work.

Next remain within accounting: controlled opening subledger reconciliation and import, chart/dimension depth, recurring/accrual/prepayment/allocation schedules, validated tax/withholding packs, FX, intercompany/consolidation, policy schedules and professional statements/close oversight. The operator/subscriber portals and remaining business modules are still required; they are not replaced by workspace settings or an empty menu. Further AI development stays paused. Temporary SSH access supplied by the owner expires at 21:47 Pakistan time on 12 November; preserve tmux job results and reconnect only through a renewed authorized route if necessary.


Final history activation observed: accounting-20261112-r5 passed all 39 native groups in saven_contract_history_20261112_a, including related-document filtering and dependent-settlement revocation. Deployed on schema 7 with the previous container retained. Hosted synthetic reads confirmed invoice-to-credit, credit-to-original and cash-expense-to-reversal links. Both QA identities were disabled again, the company paused, the five original alpha documents remained, the API/scanner were healthy, the backup timer active and the final combined backup succeeded. No new AI inference or development was performed in this accounting-first pass.

Corrected CSV exports to retain legitimate negative monetary values as spreadsheet numbers while neutralizing untrusted formula text, including whitespace-prefixed formulas. Added regression coverage and shared the export routine between register/ledger and party statements. Current final suite/check observations are recorded after execution below. Real browser visual inspection remains unavailable; source navigation and hosted APIs/assets were checked instead. Full accounting and the MVP remain incomplete per the requirement matrix; no main promotion occurred.


Final local observations: all 43 tests passed; 53 JavaScript files parsed; the planning validator passed all 239 records across 20 families. Image r5's full native rehearsal passed 39 groups. Commit 1e452271 passed GitHub foundation/native CI and saven-testing build; a6713db5 contains the shared CSV export correction and its final CI/build state is checked separately after publication. The already observed schema-7 combined recovery passed with two clean object hashes, zero unbalanced journals and zero unscoped companies. No full accounting or full MVP release is asserted.


## Opening reconciliation continuation - 12 November 2026

Development continues within accounting; further AI work remains paused. The prior SSH endpoint no longer completed a handshake after its stated expiry; the personal-server application remains schema 7/image accounting-20261112-r5. No schema-8 activation or opening import into owner data has been attempted.

Implemented source migration 010 and a schema-8 capability gate for two opening modes: a new balanced ledger with one journal, or missing subledger detail reconciled to existing GL without another journal. Selected AR/AP/inventory domains have immutable opening baselines; active openings freeze new financial submissions and approved closing cutoffs protect history. Positive unpaid positions preserve original dates/due dates and settle normally. Whole-unit fixed-cost stock can be initialized or matched without doubling physical counts; its historical baseline less approved issues reconciles to the GL. Source evidence and separate full-access review are mandatory. Privileged helpers place temporary schemas last to prevent table shadowing.

The opening UI supports account/contact/item lookup, bounded CSV sections, actual reconciliation previews, snapshot history and the ordinary protected-evidence review path. It remains unavailable on schema 7. The guarded rehearsal/backup/migration/activation scripts are prepared for a renewed authorized server connection. The supported boundary and independent expected balances are in docs/18-opening-reconciliation.md.

Commit 061e5486 passed existing native stages but failed the new isolated opening contract on a PL/pgSQL variable/table alias ambiguity during stock reconciliation. Its transaction rolled back in the isolated CI database; no live migration occurred. Corrected that query and added the workbench in 906aa210. Local source tests pass 48 cases and 57 JavaScript files parse; the new native CI result must be observed before claiming opening acceptance. Remaining accounting and suite scope is retained.


Opening acceptance observations: 906aa210 passed the complete native CI chain, including four new opening groups (43 groups total). Commit 07886a3d also passed after adding period-lock enforcement to journal-free reconciliation. Commit 585cd533 passed native CI with generated opening payload hashes checked against the application's canonical hash. New-ledger mode produced one journal; existing-ledger mode preserved journal count and physical stock while reconciling only the missing AR/AP/inventory breakdown. Local tests pass 49 cases; 57 JavaScript files parse; all 239 requirements remain in the validated catalog. Added explicit concurrency, original-date and ageing assertions to the final native contract; inspect that last CI result after publication.

The public application was independently checked and remains healthy on PostgreSQL schema 7. Opening activation is intentionally gated off there until the personal-server API is rebuilt, migration 010 is applied after a fresh backup and hosted acceptance/recovery is observed. The previous SSH endpoint failed before handshake and has not been replaced. Source/UI tests and CI do not substitute for that application activation or for a real visual browser review. No main promotion or customer opening-data import was performed. Once server access is renewed, run the prepared isolated rehearsal and guarded activate-opening.sh, verify existing records and only synthetic opening acceptance, then rehearse schema-8 recovery. Continue remaining accounting work afterward; the full MVP is still incomplete.


## Opening activation and bookkeeping continuation - 13 November 2026 (Pakistan time)

The renewed authorized tunnel connected with the pinned server fingerprint. Image opening-20261113-r1 passed all 43 native groups on the actual server. Backed up during the API stop, applied migration 010, deployed schema 8 and retained all five original alpha documents. Public health confirmed PostgreSQL schema 8. Hosted synthetic new-ledger acceptance required clean retained evidence and independent approval; later receipts/payments/issues independently reconciled AR 200, AP 120, inventory 30 and assets 1,250 with a loss of 20. Existing-ledger reconciliation imported only AR 80 against an existing mapped 20, plus AP 40 and stock 30; journal count remained two and physical quantity remained three. Cross-company access returned 403. Owner login/profile were not changed.

Combined schema-8 recovery passed in saven_restore_opening_20261113_a: four retained clean object hashes verified, zero unbalanced journals and zero unscoped companies. Two isolated hosted QA identities/companies were still active at the connection interruption and must be disabled/paused on reconnect, preserving their audit records. IDs have the qa-opening prefix and suffix eb717de3-77af-48c4-878a-a31e4743b86b; they have no membership in alpha.

Schema-9 recurring-journal source and UI now implement immutable monthly/quarterly/annual fixed-value templates, explicit normal submission/review, atomic occurrence claims, rejected-attempt history and reasoned pause/resume. Actual-server image recurring-20261113-r1 passed all 47 native groups in saven_contract_recurring_20261113_b; the first rehearsal failed before running because Windows line endings reached the shell script, then LF source was synced and the complete rerun passed. This image was not activated.

The owner subsequently identified full ledger search/export, report downloads, supporting files during preparation, configurable approval rights and a separate Payments module as basic missing functions. Added complete-range ledger/register, trial and management-financial-statement CSV source using repeatable PostgreSQL snapshots, account/entry search, and atomic supporting-file links at submission. The new native export/evidence contract deliberately exceeds both screen pagination and the report's 500-line display cap. At this checkpoint local tests pass 51 and 65 JavaScript files parse; the new export/evidence native result still requires CI observation. No hosted or visual acceptance of these latest functions is claimed.

The previous driver session ended during the interruption. Reconnection to the supplied endpoint now resets before SSH handshake; no new server migration/activation was attempted after schema 8. Continue source and GitHub CI while deployment is blocked. On a renewed SSH connection, clean up isolated QA accounts, sync exact verified source, rehearse in a new contract database, take a fresh combined backup, activate schema 9, run hosted export/evidence/recurring checks and rehearse recovery. Main and other server workloads remain untouched.

The full bookkeeping breadth, dedicated Payments allocation/advance lifecycle, configurable approval rules, general imports, taxes, inventory and manufacturing, workspace settings and operator portal remain required as detailed in docs/20-bookkeeping-completion.md. Further AI work remains paused. No whole-module or MVP completion is asserted.


Renewed tunnel connected at 01:48 Pakistan time. Disabled both earlier QA identities and paused both synthetic companies; alpha retained five documents. Re-enabled only the isolated new-ledger acceptance company and its two synthetic identities with fresh one-time grants for hosted schema-9 verification; revoke them again after final acceptance. Image recurring-20261113-r2 passed all 50 actual-server native groups, including three export/evidence groups, and was activated after backup/migration 011. Public health reports PostgreSQL schema 9. Hosted clean evidence attached in the same journal submission had revision 1 and was independently approved; all four full-range exports returned CSV. A recurring occurrence was prepared and independently posted, with a later occurrence still unprepared. Commit 8eea5c9c passed GitHub foundation/native CI and the saven-testing build.

Schema-10 approval policy source adds owner-published type/role submission permissions, optional direct-posting limits and required evidence, with immutable policy revisions and stored per-document decisions. No policy grants are installed for a real company automatically. Matching type rules override role defaults, amounts above limits retain independent review, and opening snapshots retain independent review. Direct posting uses the same atomic journal/evidence/stock/audit kernel. Image policies-20261113-r2 passed all 53 actual-server native groups after correcting the old unconditional self-review CHECK constraint for explicitly authorized direct posting; the failed isolated r1 attempt left no live change. Guarded schema-10 activation has been started; its result is not yet claimed here. Full multi-stage workflows, per-user permission editing and the broader suite remain required.


Schema-10 activation completed after backup: policies-20261113-r2, public schemaReady true, original alpha documents five. Commit 72885c76 passed native/foundation CI and the testing build. Hosted synthetic policy acceptance denied a source-free submission, allowed an authorized owner to directly post with retained evidence under the exact limit, and left an above-limit request pending until independent approval. No real-company custom rule or login was changed.

Dedicated Payments source migration 013 adds multi-invoice allocations, separate customer/supplier advance accounts, immutable advance sources, later advance applications with no second bank entry, identified advance refunds, other-party movements, statement/control reconciliation and complete payment-register export. The new workspace supports party/date/reference filters, source/reference amount selection, evidence during preparation and actual accounting/policy previews. It follows the ERPNext behavior review while retaining the remaining depth in docs/22-payments.md.

The owner's objection to mandatory administrator approval is now expressed as the schema-11 factory rule: owner/admin direct posting for ordinary supported transactions, preparer independent review, opening snapshots independently reviewed. A custom published policy can require review, impose limits, require evidence or deny submission. It does not approve existing pending entries retrospectively. The schema-10 default remains historically described above; the latest rule supersedes it on schema 11.

Payments r1/r2 isolated attempts exposed the test owner's ten-company limit and then a missing synthetic bootstrap ownership; no product permission/quota was bypassed. Added a separate isolated contract owner with its bootstrap company. Image payments-20261113-r3 passed the complete 56-group chain; payments-20261113-r4 passed all 57 native groups including factory defaults and atomic direct refunds. Source checks pass 54 local tests and 73 parsed JavaScript files. The export contract also asserts chronological running-balance order across 501 synthetic documents. Guarded schema-11 activation has been started; activation/hosted/recovery results are recorded only once observed.


Schema 11 activation completed with payments-20261113-r4 and all five alpha documents preserved. Hosted acceptance in a new isolated synthetic company posted the documented customer/supplier/other-party cycle under factory owner authority. AR and AP each agreed at 10, bank was 30, assets 55 and profit 35; the complete payment CSV returned all seven payment/application records. Schema-11 combined recovery passed in saven_restore_payments_20261113_a with five clean object hashes verified, zero unbalanced journals and zero unscoped companies. The latest synthetic company ID is qa-payments-6b2dfbfa-1c4b-440a-967d-707478a81d4a and must be paused with the earlier QA companies and identities at final cleanup.

Published Payments fe43e6a4 and in-app navigation 22d7270f. The navigation keeps bounded view/document history, accounting and payment filters, supports Back/Forward independently of the static browser URL, branches correctly and resets on sign-out. It has state tests; a real visual browser test is still unavailable.

The owner clarified that preparers may directly post under rules and that role/type/amount alone are too narrow. Schema 12 now supports named, prioritized All/Any scopes across person, party, basis, posting/cash accounts, items/stores, dates, payment method/direction, references/descriptions and amounts. The settings editor uses field/value pickers rather than JSON entry. Current context is recomputed in PostgreSQL, stale permissions are denied, and full-resource access protects rule configuration containing scoped record IDs. Nested groups, multi-stage/named routing, project/cost-centre conditions and the remaining domain/permission breadth remain required. Image conditions-20261113-r1 passed the full 59-group native chain, including a preparer directly posting only inside its person/party/account/date/method/direction scope and All/Any/priority behavior. A final r2 rehearsal and activation are in progress; do not claim their result until observed. Local checks pass 58 tests and 79 JavaScript files parse.


Conditional authority activation observed: conditions-20261113-r2 passed all 59 actual-server groups and was activated after the combined backup/migration 014. Public health reports PostgreSQL schema 12; five original alpha documents remain. Hosted synthetic preparer acceptance directly posted a receipt only for the named preparer/customer/bank/method/date scope; changing the method returned the decision to independent review. Source commit 0bf5399e passed GitHub foundation/native CI and the saven-testing build. The published JavaScript includes the Payments destination, internal Back/Forward controls and the condition editor. This is asset/source verification, not a visual browser test.

Final cleanup disabled all three synthetic identities and paused all three synthetic companies, retaining audit history. Owner and preparer cookies independently returned 401 afterward. The schema-12 combined backup restored into saven_restore_conditions_20261113_a, verified five clean object hashes, zero unbalanced journals and zero unscoped companies. The backup timer remains active. The final API image is conditions-20261113-r2; the previous schema-11 container is retained. Real owner login/profile and other server workloads were not changed. No main promotion occurred.

Latest steering preserves broader configurable workflows and all business modules. Preparers may post directly in an authorized rule scope; their default review route is not a hard prohibition. User requested in-app navigation and called out absent assets/manufacturing. Payments and navigation are delivered as above; assets and manufacturing are not represented as complete. Next implementation is the fixed-asset register, exact depreciation and acquisition/disposal posting, with original AST requirements retained. Do not substitute a placeholder menu for that implementation.


## Connected bookkeeping continuation - 13 November 2026

The owner supplied the renewed SSH endpoint and Axelor as a feature/module reference, and reiterated accounting/bookkeeping plus complete settings before more Drive/planning/BI/AI work. Reviewed Axelor official accounting, invoicing and payment configuration and documented the responsibility/acceptance map in docs/24-bookkeeping-module-map.md. No catalog breadth was removed and no competitor parity is claimed.

Reconnected with the pinned SSH fingerprint. The live baseline remains schema 12/conditions-20261113-r2, five original alpha documents. Fixed-asset source migration 015 and a gated actual module now connect supplier-backed acquisition, Payments settlement, actual-day straight-line depreciation, cash sale/scrap, unused-acquisition correction, retained evidence/history, CSV/schedule export and register/GL reconciliation. Typed asset control accounts prevent ordinary-journal drift and active mappings cannot be archived. Default zero-balance mappings are provisioned without overwriting occupied codes.

Image assets-20261113-r1 passed the earlier acquisition/depreciation/disposal contract. An isolated r2 run identified a cancelled code being retained by an API precheck; corrected it to honor the active projection. Image r3 passed the full 63-group chain including typed controls, correction, retirement protection, supplier reconciliation and cash-disposal visibility in Payments. Final r4 adds fixed-asset controls to period close review and is under native rehearsal. Local tests pass 60 and 84 JavaScript files parse. Activation, hosted acceptance and schema-13 recovery are not yet claimed.

The navigation now focuses on bookkeeping and real financial reports, with existing optional workspace tools collapsed. Fixed assets is gated until schema 13 is installed. Full asset opening/method/revaluation/custody breadth remains required in docs/23-fixed-assets.md. Next core work is proper invoice lines, tax configuration/calculation and company accounting defaults; the legacy non-taxable single-amount example is not regarded as a complete sales/purchase/accounting module.


Fixed-asset source published as ee697807b8903f5dd2cea13a6097f1a6a7e40617 on testing-1; GitHub foundation and saven-testing builds passed. Native assets-r4 passed all 63 server groups. Activated schema 13/image assets-20261113-r4 with the five original alpha documents preserved. Hosted synthetic acceptance independently agreed to bank/assets 4,600, loss 400, zero remaining carrying value and zero register/control differences after purchase, vendor payment, January depreciation and February disposal. Recovery in saven_restore_assets_20261113_a passed schema13 with zero unbalanced/unscoped records. The synthetic asset company was paused and the QA owner disabled; its session returned401. No actual owner profile was altered.

Invoice continuation now has source migration016/schema14, line-aware service invoices and expense bills, inclusive/exclusive simple configured taxes, immutable line projections, shared Payments allocation, searchable/full paginated registers, complete line CSV exports, tax-register/GL movement reconciliation and audited company defaults. The line calculator has independent BigInt tests and PostgreSQL numeric revalidation. The native invoices-r1 and final r3 suites passed all preceding contracts plus three invoice/tax groups, including expected bank5,055.40, inputtax27, outputtax32.40, profit50 and assets5,082.40. Local63tests pass and89JavaScript files parse. Activation, hosted acceptance and schema14 recovery are not yet claimed. See docs/25-invoices-taxes-settings.md for supported behavior and material remaining scope. No rate is represented as a statutory default and no tax-return/withholding/correction completeness is claimed.

The SSH transport dropped after final invoices-r3 output reported all invoice/tax groups passed. Schema14 has not been activated. Reconnecting the current endpoint is being attempted; source and GitHub checks continue independently. Live remains schema13 until explicit activation is observed.

Published invoice/tax source f759fad53296368e831423211df15be49daf67b6 on testing-1. GitHub foundation (including the new PostgreSQL invoice/tax contracts) passed. The supplied SSH endpoint now resets before handshake, so activation is blocked at schema13. No schema14 hosted acceptance, real-user visual verification or schema14 recovery is claimed. The synthetic invoice grant was generated only in memory and never inserted/redeemed; no new QA identity was activated. Existing synthetic users remain disabled and companies paused.

Follow-up adds source assertions that an output-tax account denial hides corresponding invoices, filters unavailable tax mappings and blocks complete tax reports/source detail, while permitted supplier bills stay visible. The register's all-status filter is optional rather than an invalid required empty value. Module/status documentation now distinguishes delivered schema13 from gated schema14 source. Await its CI result and a renewed SSH endpoint; do not promote main. After reconnect: sync current source, run all contracts in a NEW saven_contract_* database, activate with scripts/activate-invoice-taxes.sh, perform the documented synthetic hosted cycle, revoke/pause QA, and rehearse the combined schema14 restore.


## v2 first safe implementation batch ? 13 November 2026

Read all802lines of the governing v2 mandate, accessed all four original DOCX baselines, inspected current remote head and local source/catalog/docs/migration inventory, and authenticated to the authorized ERPNext reference for workspace sections and document metadata. The reference session was closed. No ERPNext business record, production setting or SAVEN live transaction was modified.

Added docs26?34, complete governing-source copy, explicit ADR011?016, feedback/risks/source precedence, immutable original239-ID baseline and generated PG object/screen/typed-field inventories. The catalog has251requirements in20families: original239 preserved plus12 parent-traced architecture/design additions. New design_status is separate from existing implementation status; no feature was marked verified/released or design approved. All repeated historical prompts are superseded where conflicting, including customer-data-node hybrid and PostgreSQL target assumptions.

Frontend paths: public/design/index.html, design.css, app.js, model.js and generated catalog.js. The design covers21areas and259requirement/screen mappings; ten primary module examples are interactive and all other detailed workflows remain explicit specification briefs. Includes global module/workflow/synthetic-record search with keyboard selection, grouped sidebar, company/branch and persona context, favorites, custom view history, searchable records, typed field contracts, line/tax/payment/WIP illustrations, evidence-file-name interaction, lifecycle states, conflict/queue/denial previews, light/dark/print styles and touch POS cart. The existing ESC logo is reused. It is not a completed ERP UI or owner-approved baseline. Detailed multi-line editing, actual evidence upload, real workflow authority, complete print formats, realistic split-tender/shift/refund interactions and the remaining per-requirement screen depth still require review and implementation.

Design safety: no business API imports/calls; browser connect-src none and form-action none; no simulated Save/Post/Send masquerades as a real command. Local preview has an explicit asset allowlist and denies API paths, traversal and mutations. Only design preferences persist; synthetic transactions are memory-only. Persona filtering is demonstration behavior, not a security control for actual records.

Technical spike: scripts/sqlite-bi-spike.mjs always uses an in-memory database. It proves independent synthetic source facts, atomic projection/cursor, retry after injected failure, scoped aggregates, backdated slices and restricted DSL. It is not production BI, a tenant database port, a D1 adapter or a fleet/private/offline deployment. Contracts/control domain and migration manifests plus deployment/profiles.v2.json are specified review artifacts, not installable releases.

Local evidence: all71tests pass and98JavaScript files parse, including recursive design sources; catalog/design generators and plan validator pass. CI adds reproducibility checks for generated catalogs, coverage/contracts and canonical-LF PG inventory. Visual/keyboard browser journeys, mobile/POS usability, screenshots, current D1-native behavior, 1k-tenant chaos, 5m-line BI/POS concurrency, private install, encrypted off-node recovery and offline synchronization remain unverified. Public working API was refreshed and still reports PostgreSQL schema13. No schema14 activation or SQLite financial cutover occurred.

Publication is testing-1 only against the freshly checked branch lease. After publication, inspect GitHub foundation/native checks and saven-testing build, fetch every design asset and confirm unchanged health/main. Then record actual results. Next design increment: owner feedback and remaining detailed module interactions, especially full COA/GL/report layouts, multi-line invoices/credits, bank match workspace, tax return workflows, cost layers/BOM/WIP, POS tenders/shift/returns and the wider suite. Approval is absent; most missing backend work waits for approved workflow contracts.

### Observed v2 publication and acceptance

Published source332a97bfe68403621e68a017a11b54cfd5f80e8c on testing-1. GitHub foundation passed all71local tests, recursive98-file syntax checks, catalog/design reproducibility and every retained native PostgreSQL contract through invoice/tax schema14. Cloudflare saven-testing build succeeded. The pre-existing production-named extra build failed; main remained bdf418ca3bf6ebac49115f45119cbe0f6548e907 and no production configuration was changed.

Hosted https://saventesting.economicsystems.cc/design/ and app.js/catalog.js/model.js/design.css returned200. Verified the synthetic banner/network policy,251requirements,21areas,259mappings,10interactive examples and ownerApproval=null in the published catalog. Separately exercised31module/editor startup routes under an isolated DOM stub; this is not visual/keyboard browser acceptance. Working /api/health still reports PostgreSQL schema13, schemaReady=true. No server migration, live financial command or SQLite financial cutover occurred.

Machine-readable evidence is docs/v2-first-review-evidence.json. Design approval and all listed financial/security/scale/private/offline gates remain open. Resume from the latest testing-1 head, read the governing v2 source and reconciliation, inspect fresh owner feedback, reproduce both generators and run relevant checks. Continue detailed design without discarding working paths; do not infer approval from this first review build or a green CI run.


## Managed-client priority, administration and login - 14 November 2026

The owner clarified the immediate goal: working Accounting, Inventory, business settings and operator administration for personally managed existing clients, while the remaining suite develops toward market MVP. Testing infrastructure is secondary. Existing financial records still require basic correctness and recoverability; no full-module completion is inferred from infrastructure checks.

Native business administration is deployed: protected-owner role editing, staff credentials, explicit scoped permissions, suspension/reactivation, role revocation and an existing consultant identity linked to a second client with independent access. A durable identity-side member-operation receipt supports safe retry across the two SQLite files. Identity schema 3 appends its migration without changing historical checksums; tenant schema remains 6. Ordinary roles named Owner do not gain protected ownership. Six focused contracts and public synthetic workflows verified staff-prepared/independently-approved 18.37, immediate access removal and cross-client identity reuse without changing its password. No actual client was onboarded.

The login increment is live on app.economicsystems.cc and ops.economicsystems.cc: centered SA7EN original logo/wordmark, stacked labelled email/password fields, adaptive theme, mobile margins, inline error and submitting states, and distinct operator wording. The original logo asset is reused as a theme-aware mask and served as SVG. An actual browser confirmed both sign-in screens and successful existing-operator sign-in. No shared business password or unauthenticated accounting access is introduced. There are isolated internal QA businesses; this is not an empty installation or migrated client books.

Runtime container saven-native-candidate now uses saven-native:login-20261114, retained predecessor saven-native-retained-pre-login-20261114. The image passed 19 focused Linux native/administration/frontend contracts; earlier administration image passed 46 focused contracts. Permanent SSH through ssh.economicsystems.cc was authenticated with its existing Access session and pinned host key after the temporary Pinggy hostname expired. Current active .cc profiles use the owner server and tunnel; docs44 records historical Worker/reference retention. Main is unchanged.

Continue actual missing business workflows in docs42: native AR/AP invoices and settlement first, then opening/recurring/bank reconciliation and inventory returns/counts/costing/UOM. Retain full documented scope, audit history and reference data. User recovery/MFA, full commerce lifecycle, print designer, broader AI and production CD remain unfinished. Do not spend the next increment expanding testing hosting.

Final local verification: all 141 source tests pass in the normal local runtime and 148 JavaScript files parse. Both generators and plan validation pass. The sandboxed shell could not open two loopback sockets; the unrestricted local rerun passed both real-loopback contracts. No product control was bypassed.


## Native invoice/bill and payment increment - 14 November 2026

Administration/login source 13a32812daffa0d64daf7b8cb3adf4e72b0705c0 passed both GitHub workflows. Continued actual accounting work instead of further testing infrastructure. Native tenant migration 7 appends immutable trade sources, parties, invoice/bill lines, allocated settlements and control-source protections; existing immutable migrations are unchanged. Working pages are Invoices & bills and separate Payments. They share journal authority/approval/evidence/period/entitlement/posting controls, exact cents, safe operation replay, partial/multiple allocations and dated unpaid/control reports. The original owner login still works in both realms.

Before deployment, the new image upgraded all eight independently restored tenants to schema 7 and authenticated the existing operator. Independent comparisons preserved every row in 190 original tenant tables. The isolated Linux candidate passed 54 tests. Public synthetic trade-probe-f86dcb04 independently produced AR 40.01, AP 30.00 and cash 50.01 with both control differences zero, exactly-once replay and refused overpayment/foreign realm. Actual browser confirmed existing-owner app login, native invoice forms and separate payment forms. No real client books were created or imported.

Supported boundaries and next work are docs/45-native-invoices-and-settlements.md. Taxes, operational credits/refunds/advances/corrections, opening/recurring/bank work and broader stock scope remain required. Do not call these service/expense documents stock-integrated invoices or a complete client MVP. The old-image rollback alone is not schema recovery. Full suite and final image evidence will be appended after the final refinement verification.

Final trade image saven-native:trade-20261114-b is live (sha256:d24a9827557584529b3f6f8ec045e84516ae24d3e4ad19323e2473fea209cb1e); all 149 local tests and 54 Linux contracts pass, 152 JavaScript files parse, generators/plan checks pass. App/ops health returned 200; final served trade UI includes server-matched valid-account filters. A final stopped backup and independent restore retained 13 databases/four objects; the restored trade business and its two posted documents independently reconcile with zero differences. Machine-readable evidence is docs/native-trade-evidence.json. Keep the current protected login unchanged and never put its credentials in source.

Source 1117eabb35738536e8cfe2a2c26facfb0023f9b9 passed both GitHub workflows. Final strict-evidence refinement rejects a non-array promised-evidence field consistently with journals; it changes no schema or existing data. All 149 local tests still pass and the 21 affected Linux runtime/trade/frontend contracts pass. Current live tag is saven-native:trade-20261114-c, image sha256:7a1d05fdea778e6fda26ea6d9b48087fa6824325039fe2242aa6e2063030e7b5. Earlier broader 54-contract Linux and independent 13-store restore evidence remains valid for the unchanged posting/schema paths. Source and exact current image are recorded in native-trade-evidence.json.


## Owner branch/archive direction and operational UI correction - 14 November 2026

The owner authorized main to contain the deployed version, continuing unfinished development on testing-1, and freezing the synthetic testing frontend in a Git archive without removing its deployment. Both workflows for deployed source 0d462956e98d8f1e58ec91bc439fb44a0d844eee passed, and main was fast-forwarded from bdf418ca3bf6ebac49115f45119cbe0f6548e907 to that exact commit without force or live service changes.

Subsequent direct feedback rejected the basic operational UI compared with the synthetic reference. The operational frontend now uses the reference charcoal rail, warm muted palette, original icons, navigation hierarchy, workspace module cards, real API-backed receivables/payables/stock/review metrics, recent activity, focused Accounting/Inventory/settings/access tabs and separate invoice/bill/payment registers, editors and source detail. Original business validation, evidence, immutable posting and individual auth remain in place. No mockup fixture is routed to production. An isolated real native database browser journey posted invoice INV-0002-UI for 250.50 through the new editor and returned to a reconciled invoice register; this is local synthetic acceptance, not a client transaction.

Moved 24 static frontend/recipe/old UI test files to archive/saventesting-20261114 with an original-path/hash manifest. The archive does not remove the governing 255 requirements. The active generator now updates requirement documents only, and preview image CI is retired. Its deployed image sha256:5b47a19a1cc3464c03b57c83a83c5bf167a4213090c300803eb9e91c152c8d38 stayed running; public root returned 200 and HTML hash f050acdd3586cbb89dc1fa1e0126f3f2c979d201eed7f3310f6815f3bce0038a. All retained 123 active tests pass, including the strengthened visible-screen startup check; 26 frozen design tests moved with their source, rather than being maintained as the working app. All 135 active JavaScript files parse and generators/plan checks pass. Production image and final browser/release evidence will follow after source verification.

Continue missing Accounting/Inventory business workflows from docs42/45 after deploying the corrected UI increment. Do not call the UI repair a complete financial release or market MVP. Preserve all data and the existing synthetic reference deployment.


### Observed UI release and continued credit development

UI source 132b7810c2477e006168af30d8117cc79b0aab67 passed both GitHub workflows and was fast-forwarded to main. Current public app/ops is saven-native:workspace-20261114-a (sha256:3e70f6c807c513f0cf69fed5c615937d1727ebee160a9af1a64c6c701ab2e948), tenant schema 7/identity 3. Actual public owner/operator sessions rendered the redesigned portals; the archived testing deployment still has its exact original HTML hash and image. See docs46.

Continued financial work on testing-1 implements source-linked partial invoice/bill credits, original-line and unpaid limits, dated AR/AP reconciliation, ordinary review/permission/period/evidence controls and immutable correction history. Optional credit/payment evidence controls are present. Five credit contracts and a real local synthetic browser posting of 250.50 verified an unpaid amount of 12,749.50 and zero control difference; no public credit/client record was written. An isolated 13-store restore migrated all nine tenants to schema 8 and preserved all 227 original tenant tables. Credit code remains development-only; main and the running public image are schema 7. See docs47 for exact supported scope and retained unfinished work.

Final development credit verification: 128 retained source tests, 59 Linux contracts and 136 active JavaScript parse checks pass; both generators and plan validation pass. The credit/payment evidence editors use the normal scanned original-file flow. Current public main remains 132b7810c2477e006168af30d8117cc79b0aab67 / workspace-20261114-a / schema7. The tested credits-dev-20261114-b image is not connected to the public application or tunnel. Next work remains paid refunds/advances/reversals, tax/quantity calculations, opening/recurring/bank and remaining inventory; preserve this separation while the owner reviews the live workspace.

### Final observed publication and CI

Source f125092290e677ed9d2c2adcbca8172cec88d5ac is published on testing-1. All57 intended source/specification blobs independently match canonical local bytes. GitHub native run43634614279 and full repository/reference run43634614354 both succeeded. Main freshly remains132b7810c2477e006168af30d8117cc79b0aab67; public deployment/database are unchanged. The following checkpoint commit changes documentation/checklist evidence only, not the tested application. Resume the remaining Accounting work from CURRENT_HANDOFF and TASKS; do not treat this first lifecycle increment as Accounting completion.

## Frontend functional reconstruction checkpoint - 30 November 2026

Branch `opencode/design-theme-v1`; no main/testing-1 promotion, deployment, real record or
production database change. The design frontend now has a shared session ledger derived
from posted invoices, bills, receipts/payments, returns, POS, assets, production and
payroll; reports read that same data. POS uses Cash & Bank-backed methods, profiles and
sessions, split tender/change, receipts and returns with original cost and refund method.
Assets use dated movements and generated/register-only postings; manufacturing supports
BOM-free production; payroll is attendance/leave/calendar driven with prorated contracts,
exceptions and immutable snapshots; Drive and protected item images are implemented;
Approvals is standalone with return/resubmit/history; Selling/Buying/Reports ownership is
corrected.

Verification: native suite 71/71; `tools/validate_plan.py` 269 requirements/20 families;
`scripts/check.mjs` 175 files; 122 built routes crawled with no rendered undefined/NaN or
window errors; interaction probes for POS, approvals, assets, production, payroll, Drive,
item images, conversions, reports and settings. Evidence and residual boundaries are in
`docs/design/FRONTEND-COMPLETION-2026-11-30.md`, `SCOPE-RECONCILIATION-2026-11-30.md`,
`AUDIT-2026-11-30.md`, `BACKEND-HANDOVER.md` and
`contracts/frontend-command-contract-v1.json`.

Limits: browser session only; no server authorization/persistence/object storage/live
posting. Finance and broader BI remain deferred by the owner; all other approved scope
stays catalogued. Do not describe this as a production ERP release or owner acceptance.
Next: commit/push the coherent increment, then resume native Accounting/Inventory work
against the corrected handover, preserving existing data and the design preview.

## Post-implementation frontend re-audit - 30 November 2026

Fresh three-cycle audit of the design frontend found and corrected: the stock-issue
message crash that blocked every successful issue, invoice-linked COGS/inventory linkage,
purchase tracked-item account treatment, missing tax adjustment/closing GL vouchers,
asset revaluation prior-surplus ordering, POS return/discount arithmetic, lost ledger
dimensions, item-image deferred attachment/cancel handling, invoice tender/account guards,
manufacturing input aggregation/account validation, payroll working-day leave and
contract-gap/negative-net exceptions, POS session-id reuse and stale dashboard ownership
links. Permanent engineering standards were added to AGENTS.md and
docs/ENGINEERING-STANDARDS.md; continuity is maintained in
docs/design/CONTEXT_HANDOFF.md and docs/design/REAUDIT-2026-11-30.md.

Re-verification: native 71/71, plan 269 requirements/20 families, JavaScript 175 files,
122 built routes with no rendered undefined/NaN/object/error findings, plus WebDriver
journeys for POS, invoice stock/return, purchase stock, approvals/tax approval, payroll,
Drive/images and settings. Browser state remains session-only; backend authority,
persistence, object storage, concurrency, statutory payroll and full asset/IFRS depth
remain outside this branch's claim.

## Independent review correction pass - 30 November 2026

Added a shared simulated transaction boundary (`ui/transaction.js`) that registers all
mutable stores, snapshots them and restores all on error. Wrapped POS sale/return, invoice
posting, returns, asset movements, production, payroll approval/payment and approval
decisions. Added frozen posting snapshots for invoices/bills, returns, payment/refund
controls, advances, assets, payroll, production and tax; later master-data changes no
longer rewrite posted accounting. Added advance and stock-adjustment GL coverage, opening
stock and opening fixed-asset reconciliation to the trial/position, shared item-account
rules, period checks for assets/production/payroll, approval assignment/history and a
retained regression suite.

Verification: `npm run design:test` 10/10 Node domain tests; `npm run design:browser`
passes POS sale/return, invoice stock/return, approval return/resubmit/approve and failed
stock issue rollback; plan 269 requirements; 177 JavaScript files; native 71/71; 122
built routes no rendered errors. The fixture remains session-only; backend transactions,
idempotency, authorization, object storage and statutory depth remain external.

## Mandatory frontend reconstruction checkpoint - 30 November 2026

Implemented the owner's functional/accounting/interface reconstruction on
`opencode/design-theme-v1` without changing the backend authority boundary.

- Registers/forms standard: column chooser/search/sort/sticky headers/totals/export/print
  and direct row access; six-part forms; save retains the saved record; posted fields
  read-only; unsaved input protected.
- Trial balance: flat account register with exact mandated columns, one row per account,
  grand totals, date/head/group filters and row-to-ledger navigation. Full reconciliation
  is separate from filtered subtotals.
- Ageing: Receivables/Payables tabs, as-at date, actual open-document and dated allocation
  derivation, party drill-down, separately identifiable unallocated advances/control
  differences. Fabricated `spread()` and the depreciation schedule are removed.
- Assets: 20-column register with column chooser/as-at/reconciliation; original cost,
  additions, revaluation, component depreciation, total depreciation, impairment and NBV
  separate; life in years (7 years = 84 months); seven-tab detail; independent movement
  forms including capitalised borrowing cost; period-end component depreciation with
  duplicate-run prevention.
- Import: standalone nav module (New import, history, opening balances, templates,
  validation/reconciliation) with ten supported types, mapping, row validation, numbered
  retained batches, duplicate-signature blocking, balanced single-date opening GL and
  atomic commit. Opening AR/AP flow into ageing and payment allocation.
- POS: independent payment-method/profile editors; Profiles offers New profile.
- Manufacturing: classification plus selected source account for production costs; no
  automatic WIP credit; duplicate source capitalization blocked; work-order absorption
  posts Dr WIP / Cr selected source.
- Integrity: posted-only financial dataset; conflicting journal IDs rejected; identical
  retries return original; event dates remain independent; posting-time snapshots retained.
- Evidence: `npm run design:test` 28/28, `npm run design:browser` 13/13, JavaScript check
  180 files, plan 269 requirements, native 71/71, route crawl 182 destinations clean, and
  mobile light/dark overflow checks clean. Three full verification cycles were run after
  implementation; cycle findings (disposal-date depreciation, stale import mapping,
  asset-register sorting) were corrected and re-verified.

Limits unchanged: browser session only; no server persistence/authorization/object storage/
idempotency/statutory payroll/full IFRS component accounting. Finance and broader BI remain
deferred. No owner acceptance is asserted. Next: commit/push the reconstruction, then resume
native Accounting/Inventory work against contract version 2 and the current handoff.

## Professional ERP access and POS increment - 30 November 2026

Implemented the newest professional ERP/UI acceptance mandate on
`opencode/design-theme-v1` without changing the backend authority boundary.

- Replaced the hardcoded persona switch for active behaviour with a deterministic simulated
  access model: users, roles, generated page/action matrix, resource scopes, financial
  limits, field restrictions, explicit denial, protected owner, effective-access review and
  retained access history.
- Added Settings destinations for Users, Roles, Resource access, Approval authority,
  Effective access and Access history. An empty explicit resource selection denies access;
  it is not unrestricted. Role matrix exposes only actions supported by each page.
- Navigation, page rendering, creation actions, exports, approval queues, key posting
  handlers, parties, cash/bank accounts, warehouses/items, POS profiles and HR/inventory
  sensitive fields now reflect the selected synthetic user.
- Rebuilt POS checkout as a cashier workstation: searchable visual catalogue with
  categories/images/prices/availability, compact stacked cart, quantity/price/discount
  controls, prominent total, Pay panel with quick/split tender, cash/change, Hold/Resume and
  Focus mode.
- Added independent POS profile/method/discount editors. Profiles cover operators,
  location/warehouse, methods, item restrictions, discount/refund limits, returns/approval,
  receipt configuration and session requirements. Discounts support percentage/fixed amount,
  scope, profiles, effective dates and approval.
- Rebuilt returns around original sale line selection with per-line condition, current
  authorized session, bank/cash/credit refund and preserved original price/tax/cost; no
  numerical line-index entry and damaged goods are not restocked.
- Added a professional POS transaction register with the mandated default columns, filters,
  export and print.
- Approval policy supports assigned synthetic approvers, user limits and single/two-stage
  routing; final approval rechecks authority/amount before posting.
- Corrected page-specific primary actions and removed duplicate creation buttons.
- Evidence: 40 Node design regressions, 18 browser journeys, 181 JavaScript files, plan 269,
  native 71/71, 186-route crawl clean with JavaScript-error capture, mobile light/dark
  checks, and dated screenshots under `docs/design/evidence/`. Three comprehensive
  verification cycles passed after the final implementation edits.

Limits unchanged: browser session only; no production authentication/authorization,
persistence, concurrency, object storage, card-terminal integration, statutory payroll or
full IFRS depth. Browser access checks are simulations. No independent review or owner
acceptance is asserted. Implementation commit `5bde83a`. Next: push the verified increment, then continue native
Accounting/Inventory work against contract version 3.


## Native statutory e-invoicing and whole-application audit - 30 November 2026

Implemented the owner's native FBR Digital Invoicing and PRA e-invoicing mandate as a
clearly labelled browser simulation, with no authority network call and no fabricated
official reference or QR.

- Added the Integrations module: Overview, FBR Digital Invoicing, PRA Electronic Invoicing,
  FBR Invoice Register, PRA Invoice Register, Exceptions and Reconciliation.
- FBR and PRA are configured independently. FBR uses registration, licensed-integrator route,
  credential reference, locations, scenario and HS/sale-type classification. PRA uses its
  own registration, POS ID, service category and software fiscal-device reference. No FBR
  payload assumption is reused for PRA.
- Guided setup includes package entitlement, registration, locations/classification,
  credential reference, simulated test and independent activation. Auto-submission is
  opt-in; manual submission remains available.
- Posted Sales Invoices and POS receipts expose statutory submission and electronic print
  actions. Submission is a linked record and creates no duplicate revenue, receivable, tax,
  settlement, stock or COGS. Credit notes retain the original invoice relationship.
- Separate FBR/PRA registers, exceptions and reconciliation expose unsubmitted, pending,
  simulated-acknowledged, rejected, unconfirmed and corrected states. Missing submission is
  never treated as exempt or compliant.
- Standard SAVEN, FBR, PRA and POS receipt print layouts show simulation/not-submitted
  banners and a non-verifiable QR placeholder; official references/QR are only accepted from
  a real authority response.
- Added integration permissions and package entitlements; cashiers can transmit/print
  statutory receipts through registers without configuration access. Disabling a connector
  retains history.
- Official research recorded in `docs/design/STATUTORY-EINVOICING-INTEGRATIONS.md`; contract
  version 4 and backend handover §18 define production adapters.
- Full browser route audit: 193 registered destinations at 1440px, tablet 768px and mobile 390px light/dark key pages, no missing headings, bad rendered values, JavaScript errors or page overflow.
- Evidence: 49 Node regressions, 19 browser journeys, 182 JavaScript files, plan 269,
  native 71/71, screenshots for POS, reports, assets, Import, Integrations and access.
- Findings corrected: POS cart clipping/payment overlay, receipt route, read-only statutory
  handlers, duplicate binding guard, connector enable bug, profile-name register display and
  duplicate primary actions.

Limits: all statutory submissions in the fixture are simulated. FBR/PRA onboarding,
licensed-integrator/PRAL and PRA e-IMS/SFD arrangements, credentials, official QR/reference,
secret management, persistence, concurrency and statutory classification remain production
backend/authority work. Statutory integration implementation commit `d07f4c9`. Three comprehensive verification
cycles passed after final edits. No independent review or owner acceptance is asserted.


## Visual and usability acceptance gate - 30 November 2026

A dedicated browser-based visual and usability gate now precedes owner acceptance and is
a permanent release requirement (`AGENTS.md`, `docs/ENGINEERING-STANDARDS.md` §15,
`docs/design/VISUAL-USABILITY-ACCEPTANCE-2026-11-30.md`).

- Retained audit: 181 business pages plus 12 operator/commercial portal destinations,
  each at 1440, 768 and 390 px in light and dark themes, 1,158 rendered checks,
  0 failures in the final cycle.
- Retained regressions: 50 Node tests, 19 browser journeys, 182 parsed JavaScript files,
  269 plan requirements, 71 native tests.
- Evidence: 32 dated PNGs in `docs/design/evidence/` plus `route-audit.json`; print and
  statutory capture tools retained.
- Corrected across the shell/design system: duplicated navigation groups and panel
  headings, duplicated primary actions, white native scrollbar strips, clipped registers,
  missing column selection on invoice/journal/ledger, misleading statutory status labels,
  portal access/context, mobile tabs/toolbars and POS cart reachability, and print
  receipt/authority particulars.
- Page-specific findings and the three audit cycles are recorded in
  `docs/design/VISUAL-USABILITY-ACCEPTANCE-2026-11-30.md`.
- Residual: the dashboard control-account receivable/payable figures differ from the
  open-document ageing totals; the difference is labelled and belongs to the accounting
  reconciliation gate. Item-level revenue is unavailable because sample invoices carry
  account lines rather than item codes. Independent project-supervisor visual/usability
  review and owner acceptance remain outstanding.
- Statutory submissions remain simulated; no authority call, official number or
  verification QR is produced.

Visual/usability implementation commit `d0eaf8f`. Independent visual review and owner acceptance remain outstanding.


## Independent accounting-integrity corrections - 1 December 2026

The seven independent acceptance exceptions raised against checkpoint `60a41c1` are
corrected in the design frontend and its contracts. Detailed record:
`docs/design/ACCOUNTING-INTEGRITY-CORRECTIONS-2026-12-01.md`. Functional rules:
`docs/design/SYSTEM_LOGIC_MAP.md` §17. Contract: `frontend-command-contract-v1.json`
version 5.

- Historical ageing now applies receipts, payments, allocations, returns, advances and
  advance applications by their own date, and compares open documents with the control
  balance recomputed at the same as-at date.
- Asset acquisition journals post per asset on their acquisition dates; opening accumulated
  depreciation is a separate 31 October journal; the November run posts `42,708.34`.
- Invoice-linked goods receipts/issues post inventory and cost of sales on the movement
  date. POS sales post COGS on the sale date. Sales returns carry per-line custody:
  sellable goods restock and reverse cost; damaged goods reverse revenue/tax/receivable
  only.
- Accounting decisions read explicit `docType` and document relationships, not number
  prefixes.
- Ledger, opening balances, journal and invoice filters operate at line level for project,
  location, party, account, cost centre and resource scope.
- FBR and PRA reconciliation report separate status, gross and difference; differences are
  never netted.
- Comparable mechanisms corrected: POS sale/return cost postings, manual inventory
  transaction rollback, operational goods tax entries, advance journals and the inventory
  reconciliation's use of the same posted-journal provider as the trial balance.

Seeded reconciliation at 2026-11-30: receivables `832,609.87`, payables `796,147.89`,
inventory `36,297.52`, asset cost `2,824,400.00`, accumulated depreciation `187,200.03`,
opening equity `2,679,908.31` credit, trial closing debits = credits `7,832,297.35`,
period result `683,280.09`. At 2026-11-10 receivables are `45,414.60` and payables
`493,092.04`; both equal their dated controls. At 2026-07-31 asset cost is `1,726,000.00`
and accumulated depreciation `0.00`.

Evidence: 59 design Node tests, 21 browser journeys, 183 parsed JavaScript files, 181
business routes at 1440/768/390 px light/dark (1,086 rendered checks, 0 failures), 269
plan requirements and 71 native tests. New regressions:
`tests/design-accounting-integrity.test.mjs` and the `dimensions`, `custody` and
`event-date` browser journeys.

Limits: all statutory acknowledgements remain simulated; production FBR/PRA adapters,
credentials, persistence and concurrency remain backend work. Damaged returns remain in
cost of sales because no separate scrap account is configured. Fixtures are session-only.
Independent project-supervisor review and owner acceptance remain outstanding; this
increment does not claim either.

Implementation commit `69765da`, pushed to `origin/opencode/design-theme-v1`. Not merged
or deployed.


## Owner mandate reconciliation and capability foundation - 1 December 2026

The 1 December owner implementation mandate is the governing frontend/functionality scope.
The decision register is `docs/design/OWNER-MANDATE-2026-12-01.md`; the gap matrix and
ordered plan are `docs/design/MANDATE-RECONCILIATION-2026-12-01.md`. Prior accounting
corrections at `69765da` remain in force.

Implemented in this increment:

- Readable capability contract `contracts/capability-catalog-v1.json` with stable IDs,
  dependencies, launch/subsequent scope, transition classes, presets, entitlement model and
  navigation defaults.
- Generated runtime module `docs/design/save/ui/capability-catalog.js` with a build/check
  command; `npm run check` now verifies it matches the contract.
- Capability store `docs/design/save/ui/capabilities-store.js`: dependency resolution,
  entitlement checks, subsequent-release review, accounting-sensitive impact blockers,
  effective dates, preset application, reset and retained transition history.
- Settings → Features & workflows: read-only commercial entitlement, starter presets,
  capability catalogue, impact/dependency detail, effective date/reason/review controls and
  configuration history.
- Navigation and page entry now require capability plus permission. Subsequent-release
  modules (full HR/payroll, CRM, Finance/BI, advanced manufacturing/projects, serials,
  multi-currency, advanced costing, Studio, offline) are retained but hidden by default.
  Direct routes render a capability-disabled explanation with a Features link.
- Demo launch set includes accounting, tax, bank reconciliation, selling, buying, inventory,
  batches, assets, POS, simple production, basic projects, documents, Drive, Import,
  Integrations (including FBR/PRA design connectors), approvals, access and feature
  configuration.
- Posted tax adjustments are immutable: cancellation after posting is refused and a linked
  reversing draft is created; posted closings are corrected in a later period. The original
  and reversal remain posted and linked.

Verification in this increment: 67 design Node tests (including eight capability tests),
184 JavaScript files parsed, capability contract/runtime match, 23/23 browser journeys
(including the new tax-immutability/linked-reversal, features and capability-activation
journeys), 182 business routes and 1,092 rendered checks at 1440/768/390 px light/dark with
0 failures, 72 portal routes, 269 plan requirements and 71 native tests. Evidence refreshed
with the Features/workflows capture.

Foundational capabilities (accounting core, access core and feature configuration) cannot
be disabled, preventing lockout from the books or the configuration page.

Limits: the broader shell/register/forms/Settings rebuild, Items/Stock IA, standard print
designer, email/WhatsApp communication, onboarding, integration mapping/log journeys and
contextual AI are not yet implemented. Capability configuration is a browser simulation, not
production entitlement or authorization. The full owner mandate is not complete and no
independent acceptance is claimed.

Implementation commit `9f199ad`, pushed to `origin/opencode/design-theme-v1`. Not merged
or deployed.


## Settings category hub - 1 December 2026

Settings now opens on an overview of the twelve owner-mandated categories: Business setup,
Features & workflows, Accounting, Sales & purchases, Items & production, Assets, Point of
sale, Tax, People & access, Documents & print, Integrations and Administration.

- Shared categories in `docs/design/save/ui/settings-ia.js` drive both the Settings overview
  and the access module.
- Each page shows `All settings`, its category and only the pages in that category, instead
  of the previous flat fifteen-tab strip.
- Overview counts are permission-filtered (open invoices/bills, accounts, items, assets, tax
  rules, people, templates) and show `Not in your access scope` where the selected user
  lacks the relevant view permission.
- Sales & purchases, Assets, POS, Tax, Integrations and Administration currently deep-link
  to their operational module settings; dedicated typed Settings pages for those categories
  remain the next increment.
- Retained browser coverage extended: the `features` journey verifies the 12-card hub and
  category-scoped tabs; the `access-ui` journey verifies People & access pages.
- Verification: 67 design Node tests, 23/23 browser journeys, 183 business routes and 1,098
  rendered checks at 1440/768/390 px light/dark with 0 failures, 72 portal routes, 184
  parsed JavaScript files, 269 plan requirements and 71 native tests. Evidence refreshed
  with `2026-11-30-settings-overview.png`.

This is a navigation and status reconstruction, not completion of the full Settings or UI
rebuild. Typed category pages for sales/purchases, assets, POS, tax, integrations and
administration remain. Implementation commit `4bdefbc`, pushed to
`origin/opencode/design-theme-v1`.


## Items and stock navigation simplification - 1 December 2026

Inventory now leads with Items, Stock entries, Stock, Stock ledger and Batches. Specialist
registers remain reachable by direct route or contextual action but are no longer primary
navigation.

- New Stock entries page: quick issue (date, warehouse, item, quantity, optional reference)
  with average cost and default accounts derived; available-at-warehouse and total on-hand
  quantities; full receipt/issue/transfer/count/adjustment/valuation forms remain available.
- Quick issue uses the same atomic movement/journal path, resource scope, period lock and
  negative-stock policy as the full forms.
- Capability contract INV-CORE includes `inventory:entries`; page and nav visibility stay
  capability-plus-permission gated.
- Retained browser journey `stock` covers primary navigation, quick issue, ledger visibility,
  inventory-to-ledger reconciliation and over-issue refusal.

Verification: 67 design Node tests, 24/24 browser journeys, 184 business routes and 1,104
rendered checks at 1440/768/390 px light/dark with 0 failures, 72 portal routes, 184 parsed
JavaScript files, 269 plan requirements and 71 native tests. Evidence refreshed with
`2026-11-30-stock-entries.png`. Broader stock-form consolidation and Settings → Items &
production remain in progress.

Implementation commit `421439e`, pushed to `origin/opencode/design-theme-v1`. Not merged
or deployed.


## Asset basic and comprehensive views - 1 December 2026

The asset register now defaults to a compact basic view and exposes the full comprehensive
register on demand from the same page.

- Basic view: 16 identification, cost, gross, accumulated depreciation, impairment, NBV and
  status columns; original cost, additions, depreciation and carrying value remain clear.
- Comprehensive view: the full 20 columns including revaluation and component depreciation.
- Both views use the same dated movements, posted journals, as-at date, sorting, column
  chooser, export and reconciliation. No duplicated balance calculation.
- The retained `assets` browser journey now verifies the basic default, the comprehensive
  toggle, both column sets and the existing reconciliation/detail behaviour.
- Advanced asset actions/pages remain capability-gated; historical columns and detail remain
  visible.

Verification: 67 design Node tests, 24/24 browser journeys, 184 business routes and 1,104
rendered checks at 1440/768/390 px light/dark with 0 failures, 72 portal routes, 184 parsed
JavaScript files, 269 plan requirements and 71 native tests. Evidence refreshed; the asset
register capture now shows the basic default.

Implementation commit `b5bb9ba`, pushed to `origin/opencode/design-theme-v1`. Not merged
or deployed.


## Final owner amendment - payroll, commercial, PostgreSQL, AI/R2 - 1 December 2026

The final binding owner amendment supplements the prior mandate. The decision register is
`docs/design/OWNER-MANDATE-2026-12-01.md` §14. PostgreSQL is the adopted authoritative
database architecture (`docs/pivot-notes/02-adr-postgresql-authoritative-2026-12-01.md`);
existing SQLite fixtures/history remain retained, with no production migration authorized.

- Payroll is now launch scope. `PEOPLE-PAYROLL` is enabled for the demo launch set; specialist
  HRM is separated as the subsequent `HRM-SPECIALIST` capability. The existing payroll
  engine retains employees, contracts, structures, attendance/leave, runs, payslips,
  benefits, approval, payment and audit.
- Added commission plans and a commission register (sales, collections, returns, customers
  acquired, leads and other metrics). Approved period commissions enter payroll earnings;
  clawbacks are linked negative commissions and never rewrite prior payroll.
- Added employer contributions as an additional payroll expense and liability, separate from
  net pay. Payslips show employer cost; approval journals post employer expense/liability.
- Added payroll liabilities and remittances: accrued tax/contribution/net-pay clearing less
  retained remittances, with a bank/cash settlement journal and reference.
- Added the indicative commercial contract `contracts/commercial-model-v1.json` and updated
  the capability/entitlement display with the owner price ranges, independence rules and
  operator/commercial boundary. Prices remain configuration, not business constants.
- Added PostgreSQL authority/storage/AI sections to the frontend contract and backend
  handover. No database migration, cutover, R2 bucket creation or Cloudflare deployment is
  claimed.
- AI/R2 actual external verification remains blocked where credentials/resources are absent;
  deterministic adapters/tests remain usable. Blockers are recorded in
  `docs/design/AMENDMENT-BLOCKERS-2026-12-01.md`.

Verification: 67 design Node tests, 25/25 browser journeys (including `payroll`), 186
business routes and 1,116 rendered checks at 1440/768/390 px light/dark with 0 failures,
72 portal routes, 184 parsed JavaScript files, 269 plan requirements and 71 native tests.
Evidence refreshed with payroll, commissions and payroll-remittance captures.
Implementation commit `239895f`, pushed to `origin/opencode/design-theme-v1`. The full
mandate remains incomplete; no independent or owner acceptance is claimed.


## Project BOQ, cost accumulation and WIP - 1 December 2026

Basic project accounting is implemented as a launch capability.

- BOQ lines retain project, code, description, unit, quantity, rate, budget and cost class;
  actuals derive from source-linked project cost entries.
- Project costs classify as capitalise to project WIP, expense in period or link existing
  WIP. Capitalise/expense post balanced journals; linked WIP records the allocation without
  a second journal; duplicate source capitalisation is blocked.
- Project WIP uses the dedicated `103004` control account, separate from manufacturing WIP.
  Recognition/release debits operating expense and credits project WIP, limited to the
  project's outstanding balance. No fictitious inventory output is created.
- The page reconciles the project WIP subledger to `103004` and the retained `projects`
  browser journey verifies costs, release, over-release refusal, reconciliation and trial
  balance.
- Verification: 67 design Node tests, 26/26 browser journeys (including `projects`), 187
  business routes and 1,122 rendered checks at 1440/768/390 px light/dark with 0 failures,
  72 portal routes, 184 parsed JavaScript files, 269 plan requirements and 71 native tests.
  Evidence refreshed with the project costs/WIP capture. Implementation commit `c30c74a`,
  pushed to `origin/opencode/design-theme-v1`.


## Typed Settings category pages - 1 December 2026

Settings now has dedicated category pages with real effects where the control is implemented,
and honest status/index pages where the authoritative records still live in their modules.

- Sales & purchases: default payment terms are editable and update the terms/due date of new
  invoice and bill drafts. Posted documents retain their own terms.
- Assets: default register view, useful life and method are editable. The register uses the
  configured default view unless the user toggles it in the session; new asset forms use the
  configured life/method.
- Point of sale, Tax, Integrations and Administration have dedicated status/index pages
  linking to authoritative profiles, methods, discounts, tax registers, connector setup,
  reconciliation, audit, export, access and approvals. They do not duplicate those records.
- Category-scoped tabs and `All settings` continue to work; capability and permission gating
  applies to each page.
- Retained `settings` browser journey verifies the asset default view/life/method and sales
  default terms/due date.
- Verification: 67 design Node tests, 27/27 browser journeys, 193 business routes and 1,158
  rendered checks at 1440/768/390 px light/dark with 0 failures, 72 portal routes, 184
  parsed JavaScript files, 269 plan requirements and 71 native tests. Evidence refreshed
  with asset and sales/purchase settings captures. Implementation commit `fea183c`, pushed
  to `origin/opencode/design-theme-v1`.


## Dedicated print-template designer - 1 December 2026

The print workspace now opens a dedicated versioned template designer instead of editing
fields inline in the register.

- Register columns: document, template, audience, paper/orientation, version, default,
  status and updated. `New template` is the single primary register action.
- Editor: template name, document type, audience, A4/A5/80 mm paper, orientation, margins,
  copies, logo, header/letterhead, footer, visible fields, default-for-document-type and QR
  setting. The live preview updates from unsaved input and is labelled sample output.
- Saving an existing template records the next version; duplicate creates a custom version;
  archive retains historical references and clears default selection.
- No official statutory QR/reference is fabricated. The preview states that a QR appears
  only after a real authority acknowledgement.
- Retained `print` browser journey verifies the register, editor, live preview, version
  increment, duplication and archiving. Final suite/audit/evidence counts for this increment
  follow the current run.


## Communications, integrations, onboarding, import round-trips and assistant - 1 December 2026

This increment completes the remaining frontend gaps named in the completion register.

- **Communications:** Documents & print gains Email/WhatsApp channel configuration, consent
  records, versioned templates, compose/queue and a retained delivery log. Disabled channels,
  missing recipients and absent/withdrawn consent are blocked and retained with a reason; a
  retry is a new linked attempt. Every delivery outcome is simulated and labelled; no SMTP or
  WhatsApp provider is contacted.
- **External integrations:** Integrations gains two synthetic sources (Shopify customers and
  bank statements), explicit field mapping, staged-record preview/validation, append-only sync
  runs, outcomes, exceptions, retry/resolve and bank matching/reconciliation. No external
  endpoint is called and no journal is posted by a sync.
- **Implementation guide:** Settings/onboarding derives readiness from current configuration
  and records, shows evidence per step, excludes optional steps when the capability is off,
  lists next actions, recommends (not applies) a preset and records go-live checks.
- **Import round-trips:** canonical export/re-parse verification for chart of accounts,
  parties, items and fixed assets (4/4 identical), plus an opening ledger balance control.
  Blank template downloads, row validation, duplicate protection and atomic commit remain.
- **Assistant:** capability-gated AI workspace with company consent, deterministic local
  answers and citations, typed read/write tools, journal and reminder proposals, explicit
  confirmation, exception/refusal retention and simulated usage. No Workers AI/OpenRouter
  call is made; live inference remains blocked.
- **Object storage:** provider-neutral `createBucketProvider('local'|'r2')`; local filesystem
  and R2-shaped binding adapters share validated keys, hash-before-write and hash/size-after-
  read. `tests/storage.test.mjs` uses a deterministic fake binding. Live R2 remains blocked
  on an authorized bucket/binding.
- **Shared consistency corrections:** the chart-of-accounts readiness link was repaired,
  searchable selects gained accessible names, dynamic filter searches and editable table
  controls gained labels, and dashboard tables were placed in scroll containers. The
  discovery audit passes 161 built business routes with no structural failures.
- Verification: 73 design tests, 33/33 browser journeys, 198 business routes/1,188 rendered
  checks at 1440/768/390 px light/dark with 0 failures, 72 portal routes, 161 discovery
  routes with 0 failures, 185 parsed JavaScript files, 269 plan requirements, 71 native
  tests, 10 targeted storage/external-sync tests and refreshed evidence. Implementation
  commit `1c7f741`, pushed to `origin/opencode/design-theme-v1`. No live external
  integration, deployment, merge or acceptance is claimed.


## Independent product-supervisor correction — architectural reconstruction, 2 December 2026

The production-supervisor rejection of `5e7b69e` is being addressed as a functional and
interaction reconstruction, not a visual restyle.

- Sidebar is expandable: module click toggles expansion without navigating; page click
  navigates. Module dashes are hidden from navigation and `MODULE_HOME` opens the primary
  working register. Import, Approvals, Roles & Access, Logs and Support are Controls.
- Module-level horizontal tab strips were removed from Import, Integrations, Tax and Reports;
  Settings keeps only local category navigation.
- Business overview now owns Overview, Standard dashboards, My dashboards and Dashboard
  designer destinations; advanced dashboards remain deliberately deferred.
- Independent WIP workspace: register, cost accumulation, release, reconciliation and opening,
  with dedicated cost/release editors and policy-specific destinations. Project WIP reads the
  same engine; projects remain optional.
- Project BOQ is a structured versioned editor with dynamic lines, explicit save and retained
  version history; embedded project cost/WIP forms were removed.
- Manufacturing simple production fixes: each material account is credited separately; the
  duplicate `costs` property is split into itemized `costs` and `costTotal`/`totalCost`;
  output valuation equals total cost; saved production records have a dedicated detail view.
- Payroll: removed the `esc` ReferenceError in the commission editor; added commission policy
  register/versioned editor; remittance form moved to a dedicated editor.
- Roles & Access is a dedicated Controls module with users, roles, restrictions, approval
  authority, effective access, history and administrative delegation. Administrative authority
  is separate from business roles and cannot self-elevate.
- Logs module provides scoped export requests and operator processing statuses; Support module
  provides tickets, conversations and resolution, with operator queues.
- Global search is a new registry over actual records and exact destinations. It searches the
  full eligible set, filters capability/page/resource access before matching, ranks exact
  identifiers first, groups results, supports keyboard selection and opens dedicated records.
- Communication template and consent forms now open dedicated settings editors; standard print
  output uses the selected template header/footer and version.

Additional corrections in this increment:

- Multi-line invoice/bill import (`documents-lines`) with grouped validation, line accounts,
  discounts/tax, document totals and a field dictionary.
- Standard print output now follows the selected template’s header/footer, visible fields,
  paper/orientation and version; imported/default revenue posts to active `402001` rather than
  absent `401001`.
- General WIP object supports accumulation/release without a project dimension.
- Commission policy editor, remittance editor, template/consent editors and saved production
  detail complete the named dedicated-editor corrections.

Communication was split into Channels, Templates, Consent, Compose and Delivery workspaces;
standard print output now follows template header/footer, fields, paper/orientation and
version, with a retained template-output test.

Logs now expose a retained audit-event model and instrumented WIP, BOQ, commission, communication,
access and support actions; support access is capability/entitlement controlled. Communication
workspaces and multi-line import are browser-verified.

Systemic interaction/accounting corrections in this increment: POS search now filters locally
without replacing the input; ledger optional columns grow the table instead of collapsing;
trial balance is more compact and readable; WIP reconciliation is calculated from the posted
control account; inventory and asset WIP releases create real batch/stock/asset records; WIP
supports a general no-project object; manufacturing input/cost rows are dynamic; invoice/bill
custom fields render and persist; multi-line import and template-driven print are verified.

Verification: 83 design tests; 39/39 browser journeys (including `pos-speed`, `ledger-columns`,
`wip-release`, `import-lines` and `logs-support`); 172 discovery routes with 0 failures; 219
business routes/1,314 checks at 1440/768/390 light/dark with 0 failures; 72 portal routes;
refreshed evidence. Known remaining gaps are listed in
`docs/design/ARCHITECTURE-RECONSTRUCTION-2026-12-01.md`. No live AI/R2, PostgreSQL migration,
deployment, merge, supervisor or owner acceptance is claimed.

## Transaction lifecycle and dependent recalculation — 2 December 2026

The lifecycle mandate is now a permanent governing requirement (`AGENTS.md`, engineering
standards, lifecycle architecture and contract version 21).

- Invoice cancellation presents an impact preview, preserves genuine payments as unallocated
  party funds, releases advances, reverses linked stock, blocks unresolved returns and retains
  the document as Cancelled. It no longer deletes settlements or returns.
- Deletion is logical after cancellation; deleted invoices are excluded from ordinary registers
  and global search while originals, identities and audit remain. Numbers are not reused.
- Journals support dependency checks against WIP costs, WIP releases and asset movements.
  Reversal now creates an actual linked opposing draft; cancel retains the original in the
  register and removes its ledger effect.
- WIP releases create real stock/batch or asset/acquisition effects atomically and reconcile to
  posted 103004.
- The backend contract specifies dependency scope, exact arithmetic, atomic recovery,
  concurrency, idempotency and bounded recalculation.

Verification: 83 design tests; 40/40 browser journeys including `lifecycle`, `pos-speed`,
`ledger-columns`, `wip-release`, `import-lines`, `logs-support` and `custom fields`-safe
invoice editing; 172 discovery routes and 219 business routes/1,314 checks at 1440/768/390 px
light/dark with 0 failures; 72 portal routes. Full downstream inventory-valuation
recalculation, multi-stage costing propagation, commissions, cross-period and external
correction scenarios remain explicit gaps for the PostgreSQL backend and further fixtures.


## Shared inventory recalculation engine — 2 December 2026

- Added `ui/recalc-engine.js` for chronological weighted-average recalculation.
- Cancelling or correcting an earlier receipt now identifies impossible downstream stock,
  blocks unsafe correction, and recalculates affected issue values/COGS under the configured
  policy.
- Invoice cancellation uses the engine before previewing/committing; successful cancellation
  retains settlements and corrects downstream issue valuation.
- Retained tests: `tests/design-recalc.test.mjs`.
- Design tests now 86; affected browser journeys pass. Full COGS journal, manufacturing/asset/
  depreciation/commission propagation, closed-period and external correction remain outstanding.


## Recalculation engine correction — 2 December 2026

- Corrected closing-value impact arithmetic; stock value delta now compares corrected and
  original closing inventory.
- Added whole-collection cancellation preview and atomic execution across all affected streams.
- Added batch-level eligibility; consumed batches block unsafe cancellation.
- Added deterministic date + numeric sequence + stable ID ordering and governed business dates.
- Added destination-aware issue classification and balanced valuation adjustment journals.
- Preserved original values/unit costs and added correction history/effective values.
- Retained tests expanded to eight design tests in `tests/design-recalc.test.mjs`.
- Multi-stage manufacturing output, asset/depreciation and commission propagation remain
  outstanding.

## Recalculation accounting correction and multi-stage propagation — 2 December 2026

The supervisor's accounting-direction defect is corrected in the engine itself, not only in
the display:

- `postValuationAdjustments()` now posts **Dr destination / Cr inventory** when a corrected
  issue increases cost, and the opposite when it decreases. Output value increases post
  **Dr output inventory / Cr source inventory**.
- The impact formula compares the corrected closing inventory with the **recorded** closing
  value. The independently recalculated baseline is reported separately (`baselineClosingValue`,
  `existingValuationDifference`), so pre-existing differences cannot be concealed.
- Cancelling a receipt now reverses that receipt's own inventory/clearing posting in the same
  journal as the downstream COGS/valuation adjustments. Cancelled movements without a retained
  original journal are not double-reversed.
- Destinations come from recorded `sourceType`, account snapshots and an exact historical
  source map. Unknown relationships are refused. Adjustment lines retain project, location,
  cost centre, source document and source line.
- Batch eligibility is projected across the entire correction, not movement by movement;
  serial ownership is checked and updated in the same transaction.
- The canonical `recalculateInventory` command validates the period, is idempotent by source
  identity, rolls back atomically on failure and supports an explicit external-reference path.
- Manufacturing inputs/outputs, transfer pairs, asset cost/depreciation and commission
  clawbacks now use linked source records. A corrected receipt propagates through production
  output and sale COGS; a corrected transfer-out propagates to its transfer-in.
- New `asset-recalc.js` and `commission-recalc.js` commands preserve original records and post
  linked corrections. Invoice cancellation reverses linked commissions.

Verification: 108 design tests (including exact control-account reconciliation, recorded-value
arithmetic, dimensions, combined batch/serial operations, canonical command rules, multi-stage
production, transfers, assets, depreciation, commissions and WIP release corrections); 40/40 browser journeys; 219
business routes / 1,314 checks at 1440/768/390 light/dark with 0 failures; 72 portal routes;
`npm run check` passed.

WIP release correction is implemented in `ui/wip-recalc.js` and the release register, retaining
inventory batches, asset cost and depreciation links. Inventory capitalisation corrections also
update the asset register and post dependent depreciation in the same transaction. The inventory, invoice, POS transaction and journal registers now page 50 rows at a time with
an explicit range, total and page count, and the inventory ledger exposes an optional-column
chooser instead of silently truncating at 120. A single topbar print action uses the retained print layout for the current
view.

Remaining explicit gaps: FIFO/specific-identification cost layers; live external/statutory
connectors; form/register customisation beyond the implemented ledger/invoice column controls;
pagination for the remaining specialist registers and broader server-side bounded processing. No supervisor or owner acceptance is claimed.

## Incremental correction, dependency closure, payment lifecycle and costing policies — 2 December 2026

Independent source inspection findings are corrected in the shared mechanisms:

- Production-output adjustments now compare corrected source values with the **previously
  effective** source values, not the original cost-link base. A second legitimate correction
  posts only the increment; successive corrections no longer duplicate earlier financial effects.
- A dependency-closure engine now treats the selected item/warehouse as a starting scope. It
  follows issues into linked production outputs, transfer-in movements, subsequent issues,
  manufacturing, COGS and other dependent streams. Cross-item and cross-warehouse corrections
  are posted atomically.
- WIP release corrections now call the shared dependency engine after updating the release
  receipt, so downstream issues, transfers, manufacturing and COGS are recalculated rather than
  left on the old valuation.
- Correction identities now distinguish replays from distinct events. A reused identity with the
  same completed payload replays the retained result; a conflicting payload is refused. WIP,
  asset, depreciation, commission, cancellation and inventory corrections all enforce this.
- Payments cancel and delete logically. Allocations remain released evidence; no `PAYMENTS.splice`
  path remains. Payroll runs, leave requests, reconciliations, orders and Drive files also use
  retained deletion markers and linked reversals instead of physical source-record removal.
- Commission lifecycle now covers invoice accrual, payment settlement, return recovery, invoice
  cancellation and payment-cancellation recovery. Recoveries are capped at the accrued amount and
  cannot double-count. `recognition`, `settlementStatus`, `payrollTreatment`, `externalAgent` and
  source relationships are retained. External agents accrue without entering employee payroll.
- Costing now supports weighted average, FIFO layers and specific identification from recorded
  cost layers. Missing or insufficient specific layers are refused rather than guessed.
- Multi-period depreciation recalculation reads dated acquisitions, additions, revaluation,
  impairment, disposal and prior charges. Closed periods require an explicit external historical
  correction with a retained reference; otherwise the operation is refused atomically.
- Control accounts for receivables, payables, WIP and commission accrual are read from versioned
  settings with chart defaults only as fallbacks. Journal posting rejects negative amounts and
  two-sided lines before they can corrupt a balance.
- Registers retain 50-row paging across inventory, invoices, payments, POS transactions and
  journals; inventory exposes optional columns and the topbar print action is unified. Payment
  vouchers use the configured custom-field model, and a posted invoice exposes its linked
  commission record directly.

Verification: **123 design tests**, **41/41 browser journeys** (including the new
`payment-lifecycle` journey), **219 business routes / 1,314 checks** at 1440/768/390 light/dark,
**72 portal routes**, plan validation and capability check pass.

Remaining explicit gaps: live external/statutory connectors and credentials; complete
form/register customisation beyond the implemented column controls; pagination for remaining
specialist registers; production-grade PostgreSQL concurrency, bounded processing and migration
evidence. No supervisor or owner acceptance is claimed.

## Commission, costing, WIP objects and historical policy reconciliation — 2 December 2026

This increment addresses the supervisor's second source-inspection list:

- Commission lifecycle is now split into invoice accrual, collection earning, recipient
  payment, payroll reclassification and recoverable correction. Customer receipts update
  collection/settlement and can earn collection commission; they never post as payment of the
  commission recipient. Partial and multiple receipts create incremental collection records.
  Plan snapshots and versions, recipient accounts and settlement links are retained.
- Commission payable is a separate control account (`205003`), with recipient party detail.
  Employee payroll reclassifies only employee commissions from commission payable to net pay;
  external agents remain outside employee payroll and use a distinct recipient-payment path.
- Ordinary issue valuation now uses the item costing policy: weighted average, FIFO layers or
  specific identification. The item master exposes the policy. Inventory, POS, orders,
  manufacturing and transfers use the same policy; batch issues honour weighted average rather
  than silently using batch cost.
- Production correction posts each positive or negative source contribution independently.
  Mixed material increases/decreases no longer inherit the total output sign.
- WIP has a durable `costObject` independent of the optional project. General WIP costs and
  releases both use `WIP-GENERAL`; multiple independent objects are supported and reconcile
  separately to the same 103004 control.
- WIP correction forms carry a unique correction-event identity, stable across retries and new
  for each subsequent correction. WIP asset corrections invoke multi-period depreciation range
  recalculation.
- Asset depreciation range uses historical policy versions by effective date, in addition to
  dated acquisition, additions, revaluation, impairment, disposal and prior charges.
- Scoped inventory previews no longer mutate sequence state. Unrelated broken streams are
  reported as diagnostics but do not block a legitimate scoped correction. Canonical inventory
  correction checks authority, period, source identity and payload fingerprint.
- Commission payment/recovery/recipient-payment commands have payload fingerprints and
  idempotent replay/conflict separation.
- Completion register now records the remaining form/register, print, capability-transition,
  commission-browser and specialist-register gaps explicitly.

Asset, batch and return registers now also page at 50 rows. Verification: **142 design tests**,
**41/41 browser journeys**, **219 business routes / 1,314 checks** at 1440/768/390 light/dark,
**72 portal routes**, plan validation and capability check pass.

Remaining explicit gaps: live FBR/PRA/R2/AI credentials and connectors; PostgreSQL concurrency,
bounded processing and migration/cutover evidence; asset/batch/return/party column choosers and
party/other specialist-register paging; dedicated browser evidence for every print format and
every commission/WIP permutation. No supervisor or owner acceptance is claimed.

### Commission assignment, costing pools and WIP source relationships — 2 December 2026

- Commission eligibility is bound to the invoice's explicit plan/representative assignment and
  customer/transaction scope. Collection plans defer invoice accrual; collections earn from
  actual receipt allocations. Unrelated active plans and default employees never earn.
- Recipient payment uses the historical recipient account snapshot and a separate
  payable/cash journal; customer collection remains distinct.
- Original issue valuation now uses item/warehouse/as-of-date pools with FIFO, weighted average
  or specific identification, and stores the policy on the movement. Ordinary issues and
  correction use the same pool basis and precision; quantity-zero revaluations participate.
- WIP costs select actual purchase/expense source lines, allow partial allocations across
  multiple independent cost objects, recheck remaining eligible amounts, retain source
  relationships and support linked reversals that release the allocation.
- Cost object dimensions are no longer copied into project dimensions unless the object is an
  actual project.
- Verification: **142 design tests**, **41/41 browser journeys**, **219 business routes / 1,314
  checks** at 1440/768/390 light/dark, **72 portal routes**, plan validation and capability check
  pass.

### Draft scope, recovery allocation, WIP reversal guard and unified FIFO — 2 December 2026

- Fixed the draft-save `commissionSnapshot` scope regression. Sales drafts with commission and
  purchase drafts without commission now create, reopen, edit, resave and submit without ledger
  or commission effect. The `draft` browser journey covers the complete lifecycle.
- Return commission recovery allocates the return base proportionally across the original
  eligible invoice and collection records. Multiple receipts, multiple invoices in one receipt,
  partial returns, repeated returns and payment cancellation are capped at the earned amount.
- WIP cost reversal checks the released balance first. If removing the cost would make the
  cost-object WIP negative, the reversal is refused with linked release dependencies and the
  source allocation is not released. Valid reversals release capacity only after the correction.
- Original FIFO and correction now share one chronological layer engine. Quantity-zero
  revaluations participate in layers; batch-issue FIFO values derive from the same layers.
- Three complete acceptance cycles passed after the final correction: 142 design tests, 41/41
  browser journeys and 219 business routes/1,314 visual checks at 1440/768/390 light/dark in each
  cycle, plus 72 portal routes, plan validation and capability check.

### Effective WIP balances, allocation-level commission cancellation and unified FIFO — 2 December 2026

- Fixed `wipBalanceFor()` and all related WIP balance displays to exclude reversed costs and
  reversed releases. Register, accumulation, release, correction, reversal and reconciliation
  now use the same effective-balance rules.
- Added successive-reversal tests against the same cost object after partial releases, including
  blocked second reversal, later allowed reversal after additional supported cost, and source
  capacity release.
- Commission cancellation now uses a per-invoice allocation identity and tracks recovered
  amounts per allocation. A collection commission covering multiple invoices can be corrected
  one invoice at a time; cancelling one invoice no longer blocks another. Partial returns before
  cancellation reduce only that invoice's remaining recoverable amount.
- Fixed the draft commission-snapshot scope regression and expanded the draft browser journey
  across sales with commission and purchase bills without commission, including reopen, edit and
  submission.
- Unified the original/correction FIFO layer engine, including quantity-zero revaluations, and
  made batch-issue FIFO valuation use the same chronological layers.
- Added party-register paging. Main inventory, invoice, payment, POS, journal, asset, batch,
  return and party registers now page at 50 rows.
- Three complete acceptance cycles passed after the final correction: **142 design tests**,
  **41/41 browser journeys**, **219 business routes/1,314 checks** at 1440/768/390 light/dark,
  **72 portal routes**, plus plan validation and capability check.

### One allocation-level commission entitlement ledger and frontend completion — 3 December 2026

- Commission accrual, collection earning, returns, invoice cancellation, payment unallocation,
  manual clawback, recipient payment availability and aggregate reconciliation now read one
  allocation-level entitlement ledger. Every positive commission owns invoice/payment
  allocations with entitled, recovered and remaining amounts.
- Recovery events name the exact allocation consumed and are capped by that allocation's
  remaining entitlement. Repeated partial returns, multiple receipts per invoice, multiple
  invoices per receipt, prior recoveries, payment unallocation after returns and multi-invoice
  cancellation are retained as exact tests.
- A return, cancellation or unallocation that finds no remaining entitlement records a
  zero-amount event identity. A retry after a later entitlement increase replays that event and
  cannot consume the restored amount.
- Manual clawback and recipient payment use the same remaining entitlement. Recovery records
  cannot themselves be clawed back and the commission register/record now shows allocation
  history and marks linked recoveries.
- WIP/project register counts, project cost totals and release status now consistently exclude
  reversed costs/releases while retaining and marking reversed records.
- System-wide custom form fields now cover Journal entry, Sales invoice, Purchase bill,
  Receipt/payment, Party, Item and Cash/bank sub-account with text/number/date/yes-no/choice
  types, required rules, help, stable identities, versioning, rename history, logical archive
  and restore. Existing values survive rename and archive.
- Added custom column choosers to party, sales/purchase return and batch registers. Invoice,
  payment, journal, inventory ledger and asset registers already had them.
- Added 50-row paging to the item, cash/bank and commission registers, completing the main and
  specialist register set.
- Print-format management is exercised across A4 invoice, A5 purchase bill, 80 mm receipt and
  internal journal formats; versioning, default selection, duplication, logical archive and
  truthful simulated-statutory output are retained.
- Capability transitions now include print disable/restore with retained templates and
  fulfilment disable/restore with retained deliveries, in addition to review activation,
  dependency refusal, accounting-impact refusal and future-effective disable.
- Added comprehensive order-to-cash and procure-to-pay browser scenarios covering invoice,
  stock, partial receipt/payment, return, commission recovery, cancellation, unallocated funds,
  trial balance and stock-to-ledger reconciliation.
- Corrected purchase-return valuation to consume the original receipt batch first and post any
  remaining valuation difference, keeping the stock subledger and inventory control aligned.
- Verification after the final correction: **162 design tests**, **44/44 browser journeys**,
  **219 business routes / 1,314 checks** at 1440/768/390 light/dark in each of three complete
  cycles, **72 portal routes**, `npm run check`, plan validation and capability-catalog check all
  pass.

Remaining boundaries are unchanged: live FBR/PRA, R2, Workers AI/OpenRouter, PostgreSQL
migration/cutover and durable custom-field/register-preference storage need authority or backend
work. Independent supervisor and owner acceptance are not claimed.

### Expanded platform: Core, Studio, Publisher, AI and Ops — 3 December 2026

- Recorded the owner's expanded product mandate and replaced the deferred-Studio framing. Core,
  Studio, Publisher, AI and Integrations are independently entitled capabilities in one shared
  platform. Studio may operate without Core, a chart of accounts or accounting configuration.
- Added the shared platform store: businesses, identities, memberships, product entitlements, named
  AI seats, Studio roles and platform audit. Three preview contexts share identity and state:
  `/` Core, `/studio/` Studio/Publisher and `/operator/` Ops. `/subscriptions/` is a legacy Ops alias.
- Added a versioned Studio application-definition contract (entities, typed/reference/calculated
  fields, relationships, forms, registers, workflows, permissions, validations, documents and
  canonical Core mappings) and a functional runtime with isolated records, registers, forms,
  workflow transitions, reports, documents, logical deletion and retained history.
- Added a visual Studio builder for data model, forms, registers, workflows, permissions,
  validations, Core mappings and publication, plus a Publisher workspace for releases, private
  grants, official catalogue, distribution history, installation isolation and controlled upgrades.
- Applications can be disabled/re-enabled/uninstalled without deleting records or history. Two
  businesses installing the same release receive independent record stores and configuration.
- Added five representative applications through the shared runtime: recruitment, school fees,
  construction progress, lease accounting support and shareholder/dividend management. Cedar
  Workshop operates the recruitment application without Core.
- Studio-to-Core integration uses canonical commands. School fee bills and certified construction
  claims create Core invoice drafts; lease proposals prepare Core journal drafts. Core entitlement,
  permission, period, approval, tax and reconciliation remain authoritative.
- AI is native to Core and Studio, absent from Ops, and independent of the Integrations add-on.
  Core tools now cover invoices, trial balance, parties, stock, assets, restricted payroll status,
  approvals, correction explanation, journal preparation and payment reminders. Studio AI searches
  the catalogue first, proposes reuse or an inspectable definition, validates it and applies only to
  a private draft after confirmation.
- Ops administers businesses/products, Core entitlements, Studio publications/installations, AI seat
  allowances, commercial records, support, recovery, operator authority and log exports without an
  AI interface or duplicated application builder.
- Expanded Core form customization to ten forms (Journal entry, Sales invoice, Purchase bill,
  Receipt/payment, Party, Item, Cash/bank sub-account, Asset, Project, Employee) with standard-field
  visibility/order/defaults/required/read-only/conditional/permission rules and typed custom fields
  with stable identities, references, header/line scope, accounting dimensions, register/report
  exposure, versioning, rename/archive history, preview and restore. Invoice/purchase lines accept
  line-level custom fields.
- Added sessionStorage continuity across the three product URLs for the design fixture, including
  Set-aware serialization. This is preview continuity, not production persistence.
- Added platform contracts: portal/identity/entitlement, Studio application schema, Publisher
  distribution/installation, AI tool registry, capability catalogue v3, commercial model v2 and
  frontend command contract v31. Backend handover defines PostgreSQL, RLS, idempotency, upgrades,
  jobs, object storage, AI and isolation requirements.
- Verification after the final correction: **174 design tests**, **47/47 browser journeys**,
  **219 business routes / 1,314 checks** at 1440/768/390 light/dark in each of three complete
  cycles, **102 portal routes**, `npm run check`, plan validation and capability-catalog check all
  pass.

Remaining boundaries: no production PostgreSQL persistence/enforcement, durable Studio
definitions/installations/records, object storage, scheduled jobs, migration/rollback/concurrency
evidence, live FBR/PRA, R2, Workers AI/OpenRouter, commercial activation, independent supervisor
review or owner acceptance. At that checkpoint Tax and POS configuration editors were not yet in
the custom-field editor set; the 3 December completion section below supersedes that boundary.
Studio pricing/application-seat packaging remain owner decisions.

### Binding three-portal target domains and retained current deployment — 3 December 2026

- Recorded the owner's binding domain clarification. Approved target architecture:
  `https://app.saven.economicsystems.cc` for Core, `https://studio.saven.economicsystems.cc`
  for Studio and Publisher, and `https://ops.saven.economicsystems.cc` for platform operations.
- The 14 November target `https://app.economicsystems.cc` + `https://ops.economicsystems.cc` is
  superseded as target. Those endpoints remain the operational deployment and must remain untouched
  until a separately authorized migration and cutover. The earlier
  `operator.saven.economicsystems.cc` target is also superseded.
- Recorded independent portal authentication: Core and Studio share business identity but use
  separate host-only sessions on their own origins; Ops uses the operator realm. No shared
  `.saven.economicsystems.cc` cookie and no session promotion by subdomain/path/port.
- Updated `AGENTS.md`, ADR024, `docs/design/DOMAIN-ARCHITECTURE-2026-12-03.md`,
  `docs/39-ui-first-brand-and-origin-revision.md`, `docs/43-native-domain-and-recovery-continuation.md`,
  `docs/CURRENT_HANDOFF.md`, `README.md`, authenticated-origin requirements and deployment profiles.
- Updated machine-readable contracts: `origins-v1.json` v2, `runtime-hosting-v1.json` v2,
  `platform-portals-v1.json`, frontend contract v32 and `deployment/profiles.v2.json` v3.
- No production DNS, TLS, tunnel, container, session, service or data change was made. Existing
  deployed endpoints and the testing origin remain preserved. Migration requires explicit owner
  authorization, three-origin verification, session re-authentication, backup/restore and rollback
  evidence, and independent acceptance.

### Expanded MVP frontend completion — form customisation, Studio designers and canonical commands — 3 December 2026

- Closed the previous boundary at that checkpoint: Core form customisation then covered fourteen forms — Journal entry,
  Sales invoice, Purchase bill, Receipt/payment, Party, Item, Cash/bank sub-account, Asset, Project,
  Employee, Tax rule, POS profile, Payment method and Discount rule. Journal, Sales invoice and
  Purchase bill editors support line-level custom fields.
- Fields marked Show in register render in the actual Party, Item, Cash/bank, Asset, Project,
  Employee, Tax rule, POS profile, Payment method, Discount rule, Sales invoice, Purchase bill,
  Receipt/payment and Journal registers. Fields marked Expose in reports appear in
  Reports → Custom fields. Line-scope fields do not leak into header registers.
- Studio builder additions: relationship and child-record designer, one-to-one linked-record
  runtime, form-section designer, register filters/search/sort/page-size designer, document-format
  designer, Core-command mapping designer and stronger publication validation. Many-to-many is
  represented by an explicit join entity and refused by the single-reference builder.
- At that checkpoint the canonical Studio-to-Core registry defined ten commands with envelope, authority,
  effects and idempotency. `sales.invoice.create` and `accounting.journal.prepare` are connected;
  eight defined commands fail closed until Core adapters exist.
- Ops now includes reasoned product-entitlement and AI/application-seat workflows with dependency
  rules and retained platform audit. AI remains absent from Ops.
- Fixed the Forms register column-width regression found in visual review (the table had seven
  columns but four legacy widths, producing oversized rows). Added an audit guard for forms-rule
  row height and compacted the POS registers.
- Retained tests: `tests/design-studio.test.mjs`, `tests/design-platform-controls.test.mjs`,
  `tests/design-custom-registers.test.mjs`, the `forms`, `studio`, `studio-core` and `ops` browser
  journeys, and the route audit.
- Verification after the final correction: **184 design tests**, **47/47 browser journeys**,
  **220 business routes / 1,320 checks** at 1440/768/390 light/dark, **102 portal routes**,
  `npm run check`, plan validation and capability-catalog check all pass. Three complete cycles
  are run after the last correction before handover.
- Remaining boundaries: production PostgreSQL persistence/enforcement, durable Studio definitions/
  installations/records, object storage, scheduled jobs, migration/rollback/concurrency evidence,
  live FBR/PRA, R2, Workers AI/OpenRouter, commercial activation, independent supervisor review
  and owner acceptance. Form/custom-field/register definitions are session-only in the fixture.
  Studio pricing and application-seat packaging remain owner decisions.

### Supervisor corrective completion — canonical commands, immutable releases, Studio AI, application authority and expanded forms — commits `236540d`, `d8b8ef0`, `91bd95c`, 3 December 2026

- Replaced hardcoded Studio command behaviour with a typed canonical command service:
  schema-driven payloads, field/reference/child mappings, defaults, reference resolution, preview,
  blockers, authorization, source attribution, idempotency conflict/replay and retained audit.
- Expanded the registry to 30 connected commands covering documents, payments, advances, inventory,
  WIP, assets, manufacturing planning, payroll drafts, tax-entry preparation, master data,
  quotations/orders, returns, cancellation, reversal, approvals, communications and reads.
- Implemented immutable release snapshots with checksums. Installations reference a release id and
  execute the installed definition. Upgrade and compatible rollback switch snapshots, migrate
  defaults and retain operational records/configuration. Two customers can operate different
  releases simultaneously.
- Reconstructed Studio AI around domain blueprints rather than one generic request application.
  Fleet, clinic, field-service, membership and volunteer requirements produce different entities,
  fields and workflows; matching applications are reused and modifications become concrete
  extensions. AI applies only to private drafts.
- Added the `studio-ai-app` browser journey: AI-generated fleet maintenance application, builder
  field extension, publication, installation, operational record creation, workflow transition,
  register and export.
- Separated operational application UI from builder/administration. Runtime pages use business
  labels, human record labels, registers, workflow, print/export and Core command previews; builder
  concepts remain in administration.
- Expanded Core form customisation from 14 to 34 forms, adding sales/purchase returns, sales/purchase
  orders, warehouse, batch, WIP cost/release, employment contract, leave request, chart account,
  advance, tax entry, bill of material, work order, tax authority, account group, payroll run, attendance and commission. Each has standard-field layout, typed custom
  fields, stable identities, register exposure, report exposure and retained history where
  applicable.
- Outcome-based tests: `tests/design-business-commands.test.mjs`,
  `tests/design-studio-releases.test.mjs`, `tests/design-studio-ai.test.mjs`, and expanded
  `design-form-definitions`, `design-custom-registers`, `design-studio` and browser journeys.
- Added Studio AI review of existing applications with concrete structural findings, plus record-level application authority, conditional fields, scheduled/event-driven actions, outbound integration mappings, application document preview/print and per-user application role assignment. Every configuration has a runtime effect and retained event/export evidence; no external provider is contacted.
- Verification after the corrective work: **213 design tests**, **48/48 browser journeys**,
  **220 business routes / 1,320 checks** at 1440/768/390 light/dark, **102 portal routes**,
  `npm run check`, plan validation and capability-catalog check. Three complete cycles were run
  after the final correction. Implementation commits `236540d`, `d8b8ef0` and `91bd95c`.
- Remaining boundaries: production PostgreSQL persistence/enforcement, durable Studio
  definitions/releases/installations/records, object storage, scheduled jobs, migration/rollback/
  concurrency evidence, live FBR/PRA, R2, Workers AI/OpenRouter, commercial activation, independent
  supervisor review and owner acceptance. Form/custom-field definitions and command idempotency
  state are session-only in the fixture.

### Final integrity and frontend acceptance correction — commit `e7f2d98`, 4 December 2026

- Replaced approximate command previews with authoritative previews: the same Core adapter runs
  inside a rolled-back transaction snapshot, and the preview token includes the authoritative effect
  plus registered business state. Execution refuses a stale preview.
- Submission/posting/approval limits now use the authoritative transaction value. Collective
  settlement allocations are summed per document and refused above the outstanding balance.
- Studio records lock mapped financial fields and their calculated dependencies after a Core link;
  workflow changes and logical deletion are refused until the Core transaction is corrected. The
  lock is visible in the record form.
- Release upgrades validate mandatory fields, value types, uniqueness, references, workflow states
  and assigned roles against existing records. Explicit default/value/state migration mappings are
  required for incompatible changes; refusal preserves the prior release and data. Settings exposes
  a migration preview/apply workflow.
- Confirmed Core AI journal proposals use the canonical command and produce a draft; posting remains
  a separate Core action.
- Automation actions create retained application notifications or queue integration payloads, keep
  failures/attempts and support idempotent retry. Register search fields, filters, sort direction,
  paging, reference labels, currency formatting and direct application tabs are enforced.
- Added `design-studio-lifecycle.test.mjs`, `design-studio-upgrade.test.mjs`, expanded command,
  automation and browser coverage, and the `studio-upgrade` journey.
- Removed the global shell print icon from every page header. Printing is now exposed only through contextual document and report actions.
- Verification: **221 design tests**, **49/49 browser journeys**, **220 business routes / 1,320
  checks** at 1440/768/390 light/dark, **102 portal routes**, `npm run check`, plan validation,
  capability-catalog, print and statutory evidence. Three complete cycles were run after the final
  correction.
- Remaining boundaries: production PostgreSQL persistence/enforcement, durable definitions,
  releases, records, scheduled jobs and external delivery, real provider credentials, production
  migration/cutover, independent supervisor review and owner acceptance.

### Final cross-system integrity correction — commit `46eebb5`, 4 December 2026

- Unified native and canonical invoice cancellation through one allocation-release helper. All
  allocations against a cancelled document are summed and released, with the full amount retained
  as unallocated funds.
- Blocked logical deletion of Studio records that retain a Core output or Core link.
- Validated every seeded installation release, record, reference, choice, workflow state and Core
  output link; removed dangling seeded invoice and receipt references.
- Prevented migration from changing Core-linked financial fields or calculated dependencies;
  refusal preserves the installed release, records and configuration.
- Bound Studio command execution to the authoritative preview reviewed by the user. Any changed
  state requires a fresh preview, and preview leaves no retained document, sequence, audit or
  business-state effect.
- Replaced direct posted-state test setup with the shared submit/approve posting workflow; native
  and canonical approvals now use one decision function.
- Added declarative application reports with field, related-record aggregate and variance columns,
  including school fee collection/outstanding, construction claims/certification, lease schedules,
  dividend entitlements and recruitment pipelines.
- Removed the unrelated global shell print icon; print remains contextual to documents and reports.
- Verification: **225 design tests**, **49/49 browser journeys**, **220 business routes / 1,320
  checks**, **102 portal routes**, check, plan validation, capability catalog, print and statutory
  evidence. Three complete cycles were run after the final correction.
- Remaining boundaries: production PostgreSQL persistence/enforcement, durable records/releases,
  scheduled execution and external delivery, live provider credentials, production migration/cutover,
  independent supervisor review and owner acceptance.

### Core-first authorization, navigation, printing and dashboard correction — 4 December 2026

- Governing instruction: `SAVEN_Core_First_Authoritative_Engine_and_Integration_Mandate.md` and
  its addendum, merged at `1f9d9a5`. The implementation continues on `opencode/design-theme-v1`
  and does not merge or deploy.
- Authorization: `access-store.authorize/requireAuthorized` plus `write-guard.js` evaluate every
  business form submission and classified mutation button. Auditor/read-only mutation attempts are
  refused before handlers run and are retained in `AUTH_DENIALS`. Core command authority follows
  the envelope identity; membership, business, entitlement, source installation and release are
  validated; replay is authorized before return; read commands are not idempotency-cached. Ops
  entitlement/seat changes require a named MFA platform identity with an active platform-business
  membership; Studio publication requires Publisher authority.
- Navigation: module expansion is attribute-only, multi-expand, persisted (session), never
  navigates or resets workspace/scroll/unsaved state. Collapsed rail is icons-only with distinct
  glyphs, tooltips, accessible names and an active marker. Mobile drawer has close/scrim/Escape/
  focus return. Duplicate Ops module strip and dashboard sub-tabs were removed.
- Printing: `print-engine.js` renders a frozen document snapshot through a versioned format with
  stable IDs, audience, paper/margins/orientation, `@page`, status banners, field restrictions and
  no application shell. Standard sales invoice, purchase bill, POS receipt and journal voucher use
  it with a format picker and preview. Six standalone renderings are retained under
  `docs/design/evidence/print-output/`; PDF/physical output is not claimed.
- Dashboard data corrections: posted-only sales/open items, as-at ageing, payroll eligibility and
  liabilities, canonical commission summaries, configured account classification, signed
  composition bridge, WIP/inventory separation, canonical as-at asset movements, manufacturing
  `totalCost`, internal-transfer-excluded cash flow, line-level project allocation, configured
  COGS/income, real exception statuses, revision/user/scope-aware cache keys, authorization-filtered
  snapshot and export permission. Studio no-report, workflow terminality, related-aggregate access
  and the schema command enum are corrected.
- Verification at this head: **254/254 design tests**, **53/53 browser journeys**, **220 business
  routes / 1,320 checks**, **102 portal routes**, `npm run check` PASS, `validate_plan.py` PASS and
  six print renderings. See `docs/design/CORE-CLOSURE-EVIDENCE-2026-12-04.md`.
- Remaining: full print designer/format-register consolidation and all document types; PDF/
  physical printing; dashboard resource scope and full declarative designer; complete
  command/read/event catalogue; PostgreSQL enforcement/migration; independent review. Production
  changes, cutover, DNS/TLS/tunnel changes, live providers and customer data remain unauthorized.

### Core document actions, governed printing and service authorization — 5 December 2026

- Re-read the owner's 5 December mandate. Advanced dashboard/Studio/integration expansion is
  deferred; Core completion and its contracts are the active priority.
- Document actions: journal print icon now opens the governed print preview (previously the
  workflow-contract dialog); journal voucher prints debit/credit; advance, payment, ledger, ageing,
  trial balance, sales order, stock movement, asset, tax, payroll run, payslip and POS actions print
  standalone documents. Every tested preview excludes the application shell.
- Printing: invoice line arithmetic now applies stored percentage/fixed discounts, taxes the
  discounted net and reconciles quantity/price/discount/net/tax/total. The legacy print designer
  now writes the versioned engine format store on save, duplicate and archive. Ten governed
  renderings are retained under `docs/design/evidence/print-output/`. PDF/physical output is not
  claimed.
- Service authorization: journal update/cancel/delete/reverse/duplicate, invoice cancel/delete,
  payment cancel/delete, payroll/commission/leave save and actions, and import commit recheck exact
  authority and refuse read-only direct calls without state change.
- Verification at this head: **258/258 design tests**, **54/54 browser journeys**, **220 business
  routes / 1,320 checks**, **102 portal routes**, check and plan validation pass, **10 print
  renderings**. New retained tests cover discounts, journal columns, direct service denials,
  payment/import guards and browser document actions.
- Remaining: remaining document types and a format-first designer, PDF/thermal output, complete
  command/read/event catalogue, dated allocation events, resource-scoped dashboard reads, full
  service-level read/export authorization and the Rust/PostgreSQL implementation. Production
  changes remain unauthorized.

### Dated settlement events, shared invoice arithmetic and print authorization — 5 December 2026

- Added `settlement-events.js`: one dated event ledger for allocations, returns and advance
  applications. `paidFor`, `returnedFor`, `advanceOpen` and ageing read it; later cancellation,
  logical deletion and release do not rewrite earlier as-at positions. A payment deletion after
  cancellation retains pre-deletion history.
- Added `settlementReconciliation()` for AR/AP: control balance, scoped open documents, unallocated
  funds, expected control and unexplained difference are reported separately. The historical
  ageing control now reconciles at 2026-11-10 (AR 45,414.60; AP 493,092.04; difference 0).
- Added `invoice-math.js` as the single line/total calculation for editors, posting, registers and
  printing; print no longer reimplements discount/tax arithmetic.
- Printing now authorizes the exact `print` page action; read-only roles can print permitted pages
  but not restricted modules.
- Added `business-events.js`: versioned command/settlement events (executed, denied, failed,
  allocation recorded, released, deleted) in a transaction-registered append-only outbox.
- Verification: **263/263 design tests**, **54/54 browser journeys**, **220 business routes /
  1,320 checks**, **102 portal routes**, 10 print renderings, check and plan validation pass.

### Immutable settlement lifecycle, policy snapshots and independent reconciliation — 5 December 2026

- Settlement events are immutable; release/delete are separate dated lifecycle records. Projection is
  idempotent through stable source keys.
- Cancelling one invoice releases only that invoice's allocations in a multi-invoice payment. Advance
  applications count in historical invoice settlement and release by effective date.
- Documents capture `taxAfterDiscount` in `accountingPolicy` at creation/posting; printing and
  historical reads use the captured policy rather than the current setting.
- Reconciliation tests now compare control and open-document totals against independent raw-ledger
  sums and invoice/settlement reconstruction, not the bridge's own formula.
- Verification: **267/267 design tests**, **54/54 browser journeys**, **220 business routes /
  1,320 checks**, 10 print renderings.

### Effective dates, allocation identities, unallocated history and policy finalization — 5 December 2026

- Invoice as-at reads exclude future-dated session/fixture documents; journal cancellation records an
  effective date so earlier ledgers retain the posting and later ledgers exclude it.
- Payment allocations receive permanent `allocationId` values that survive events, cancellation and
  replay. Settlement events reference them.
- Historical unallocated payment balances derive from effective allocation events: a cancelled
  invoice increases unallocated funds only from its cancellation date.
- Posting finalizes captured `taxAfterDiscount` policy, document totals and frozen posting lines;
  printing and historical reads use the same captured policy.
- New end-to-end tests create/post two invoices, settle both with one receipt, cancel one and verify
  the other remains settled, historical paid values survive, unallocated history changes correctly
  and allocation identities persist.
- Verification: **270/270 design tests**, **54/54 browser journeys**, check and plan validation pass.

### Allocation identity authority, effective document history, rollback completeness — 5 December 2026

- Permanent `allocationId` is now the settlement projection/deduplication key; the same identity
  cannot create a duplicate event even with a different source key.
- Invoice cancellation dates project onto as-at reads: earlier dates show the posted document;
  later dates show cancelled. Journal cancellation/deletion dates similarly govern ledger history.
- Added rollback coverage for settlement events, lifecycle evidence, business events and their
  sequences; a failed transaction restores all lifecycle state.
- Verification: **272/272 design tests**, **54/54 browser journeys**, check and plan validation pass.

### Populated replay, preview immutability, dated WIP/batches and POS print — 5 December 2026

- Allocation identity is authoritative for projection/deduplication; populated replay after invoice
  cancellation and allocation reordering does not duplicate the surviving allocation or change
  historical unallocated balances.
- `previewTransaction` restores deep-frozen settlement/lifecycle/business events, preserving
  immutable identities and lifecycle state.
- WIP accumulation validates source date/eligible amount at the proposed date; WIP release validates
  date-aware availability.
- Batch availability excludes future receipts and uses item/UOM precision, retaining three-decimal
  quantities.
- POS receipt printing consumes discounted authoritative lines, tax and totals.
- Verification: **277/277 design tests**, check and plan validation pass.

### Journal deletion history, WIP timeline validation, POS discounts and batch evidence — 5 December 2026

- Session-created journals retained on logical deletion with a deletion date; earlier as-at ledgers
  keep the posting.
- WIP release validates the complete subsequent timeline; a backdated release that would make a
  later release negative is refused (regression uses an isolated cost object).
- POS receipt printing uses actual POS percentage/fixed discount fields and authoritative totals.
- Historical batch availability derives from receipt/issue evidence rather than current remaining;
  current allocation retains live availability.
- Verification: **277/277 design tests**, **54/54 browser journeys**.

### Backdated WIP/batch timelines and canonical native WIP forms — 5 December 2026

- WIP accumulation rejects a backdated cost that would raise total source allocations above the
  original eligible expenditure, even when the proposed date's balance appears sufficient.
- Backdated batch allocation validates every subsequent batch movement date and refuses allocations
  that would make later stock negative.
- Native WIP cost and release forms now invoke the canonical `wip.cost.accumulate` / `wip.release`
  services instead of duplicating posting and validation.
- Verification: **279/279 design tests**, **54/54 browser journeys**.

### Native WIP consolidation and quantity precision — 5 December 2026

- Native WIP forms now call the canonical services; custom fields and source attribution are
  preserved on the governed records.
- Canonical sales/purchase command quantities are rounded through the shared item/UOM precision
  contract before calculation.
- Verification: **280/280 design tests**, WIP/projects/stock/manufacturing/invoice/POS browser
  journeys pass.

### Unified reconciliation consumer and ledger money precision — 5 December 2026

- `coreReconciliation(asOf)` is rendered in Financial position as a control reconciliation panel covering
  receivables, payables, inventory, WIP and assets.
- Posted documents are normalised to two-decimal debit/credit amounts before trial/report calculation,
  preventing quantity-precision values from entering monetary ledger arithmetic.
- Added a reconciliation regression for independent reporting dates and explicit AR/AP control bridges.
- Verification: **281/281 design tests**, 211 JavaScript files parse, targeted browser journeys pass.

### Single authoritative posting, receipt duplicate fix and AR bridge — 5 December 2026

- Canonical receipt/payment postings are no longer duplicated by the derived session projection. A
  PKR 700 receipt produces exactly one balanced journal of PKR 700.
- The reconciliation bridge reports unallocated funds and linked fixture advance applications; the
  historical PKR 5,000 AR difference is shown as an explained reconciling item.
- Ledger money remains normalised to two decimals at posting/report boundaries.
- Verification: **283/283 design tests**, invoice/payment-lifecycle/ageing/order-to-cash/procure-to-pay/
  document-actions browser journeys pass.

### Single derived posting architecture and effective cancellations — 5 December 2026

- Removed competing explicit postings for canonical payments, advances and imported invoices; the
  effective-dated derived projection is the single posting source.
- Cancelled payments/invoices remain posted before their cancellation date and are excluded from
  later as-at ledgers.
- Verification: **284/284 design tests**, invoice/payment-lifecycle/ageing/import/order-to-cash
  browser journeys pass.
- Known unresolved: AR bridge still reports a PKR 5,000 difference on 29–30 November pending
  identification of the underlying fixture posting.

### Source relationship, cash/alloc separation, opening imports and undated reads — 6 December 2026

- Removed the invalid fixture advance application linking Atlas Studio to a Falcon Chemicals invoice;
  AR reconciles on all tested dates without compensating adjustments.
- Payment posting keeps the full cash receipt authoritative and records allocation release separately:
  PKR 700 stays PKR 700, with PKR 300 allocated and PKR 400 unallocated after one invoice cancellation.
- Opening imports retain opening-equity posting lines rather than becoming revenue/expense.
- Undated and explicit-date ledger queries share one cancellation-date rule.
- Verification: **286/286 design tests**, invoice/payment/import/ageing/order/procure/print journeys pass.

### Tender-level splitting, immutable receipt reclassification and chronology — 6 December 2026

- Payment postings use each tender's account and amount: PKR 400 bank + PKR 300 cash posts to
  those accounts independently.
- Allocation release is a dated reclassification event over the immutable original receipt, not a
  reconstruction of the original voucher. Receivables and customer-advance classification reconcile
  on every tested date.
- Canonical receipts reject allocations against later-dated documents.
- Verification: **287/287 design tests**, POS/invoice/ageing/import/payment/order/document journeys
  pass; AR reconciles on 10, 12, 15, 22, 29 and 30 November.

### Net tender settlement and immutable reclassification events — 6 December 2026

- Tender postings cap each tender to accepted settlement; excess cash/change is not posted as
  additional cash. PKR 400 bank + PKR 500 cash with PKR 200 change posts 400 bank + 300 cash.
- Unbalanced payment projections throw instead of silently disappearing.
- Allocation release creates a distinct `GL-REL-<receipt>-<allocation>` journal dated at release;
  the original receipt voucher remains unchanged.
- Verification: **288/288 design tests**, POS/invoice/payment/ageing/order/document journeys pass.

### Authoritative settled tenders and append-only release history — 6 December 2026

- POS payments store and post the engine's settled tender amounts; tender input order no longer changes
  account postings. Cash 500 + bank 400 with 200 change posts cash 300 / bank 400.
- Allocation release history is append-only; an already released allocation is not overwritten by a
  later cancellation.
- Payment projection balance is validated inside the atomic POS/canonical payment transaction.
- Verification: **289/289 design tests**, POS/invoice/payment/ageing/order/document journeys pass.

### Append-only payment-lifecycle releases and bounded posting validation — 6 December 2026

- `cancelPaymentRecord()` no longer overwrites an existing allocation `releasedAt`; earlier release dates
  and history survive later receipt cancellation.
- Retained regression covers receipt 15 Nov, release 25 Nov, receipt cancellation 29 Nov, historical
  ledger 28 Nov and reconciliation 28/30 Nov.
- Payment validation is bounded to the payment transaction; the Rust/PostgreSQL handover explicitly
  prohibits whole-ledger reconstruction during ordinary posting.
- Verification: **290/290 design tests**, POS/invoice/payment/ageing/order/document journeys pass.

### Shared dependent-event chronology and advance application validation — 6 December 2026

- Added a shared `requireEventChronology` validator and applied it to advance applications: an
  application cannot predate the advance receipt or target document, must use a posted document
  effective on the application date, must fit the historical advance balance and cannot exceed the
  original advance.
- Verification: **291/291 design tests**, invoice/payment/ageing/order/document journeys pass.

### Core architectural closure — 6 December 2026

- Shared chronology and dependency validation: `event-chronology.js`, `ops-model.js`
  (`stockQuantityAt`, `stockTimelineProblem`, dated balances, idempotent opening-batch top-up).
  Backdated issues use as-at availability and cannot invalidate later stock; backdated receipts
  propagate revised issue/COGS values through linked dated corrections.
- Quantity precision: canonical inventory receipt/issue/transfer and WIP capitalization preserve
  item/UOM precision (e.g. 0.125 remains 0.125).
- Settlement/advance lifecycle: original application/receipt vouchers remain; release creates a
  separate dated reclassification. Backdated advance applications and payments validate subsequent
  settlement capacity. Payment backfill preserves release history and cannot resurrect a released
  allocation.
- Returns: canonical and native returns enforce source-date chronology, one source-line reference per
  transaction, per-line remaining quantity, and historical discount/tax snapshots for exact full
  returns. POS returns retain the same return record and posting model; full command consolidation remains on the remaining-work list.
- WIP: inventory-related capitalization creates the matching operational stock issue; reversal and
  release corrections are effective-dated and preserve earlier balances. WIP cost movements are
  fixed-value in ordinary valuation recalculation to keep WIP control reconciled.
- Assets: canonical depreciation guards future/closed periods and duplicate seeded periods;
  in-service cannot precede acquisition in command, native and import paths.
- Payroll/commission: duplicate active period runs refused; commission recovery reverses the
  original captured expense/payable accounts.
- Reporting: financial statements use posted journals through the requested end date; `report.read`
  honours period/state/party/item/warehouse/text filters and report-specific permissions;
  `stock-balances` returns aggregated effective balances, not raw movements.
- Native inventory, invoice-stock, POS sale, order fulfilment and returns now call canonical
  commands. Session ledger projections throw on any unbalanced document instead of omitting it.
- Command catalogue is now 31 commands (`inventory.revalue` added); canonical, frontend and Studio
  schema contracts updated.
- Verification: **307/307 design tests**; `npm run check` PASS (215 JS files); native tests 71/71; plan validation PASS.
  Full browser suite: 54/54 journeys pass (Core, Studio, Ops, mobile, light/dark, print, document
  actions, authorization, sidebar).
- Retained regressions: `tests/design-core-architecture.test.mjs`; register
  `docs/design/CORE-COMMAND-REGISTER-2026-12-06.md`; evidence and backend addendum updated.
- Final implementation checkpoint for this increment: `4786c4e` (pushed; substantive closure
  commit `2fbaf37`).; this documentation
  checkpoint follows. No production deployment or acceptance is implied.
- Next: complete the remaining command/read catalogue (invoice posting/approval, POS lifecycle,
  manufacturing production, asset additions/impairments/disposals, payroll/tax), then run the full
  54-journey browser suite and submit the exact commit for independent review. PostgreSQL/Rust
  implementation remains separately authorized; no production migration, cutover or deployment is
  claimed.

### Second independent-review corrections — 6 December 2026

- Inventory: backdated issues, receipts, revaluations and transfers now recalculate later issue values/COGS through bounded, sequence-aware item/warehouse stream propagation and dated adjustment journals. Stock movement values are monetary; quantities retain item precision.
- WIP: inventory-related capitalization consumes through canonical `issueValuation`/`batchIssueCost`; requested source amount and canonical capitalised value are retained separately.
- Returns: cumulative residual allocation guarantees a complete lifecycle reconciles exactly (PKR 299 returns 99.67 + 99.66 + 99.67); quantities use item/UOM precision only.
- Precision: one contract resolves explicit `quantityPrecision`, then `qtyDecimals`, then UOM; item editor, command upsert, import, inventory, WIP, returns and POS consume it.
- Settlement: invoice rows expose signed `credit`; reconciliation expects `open − credits`; refunds reduce credit; `payments.credit.allocate` reallocates same-party credit as dated evidence; cancellation releases credit applications.
- Reporting: as-at journal reads exclude later documents; a 1–30 Nov trial with as-of 10 Nov equals the 1–10 Nov position.
- Command catalogue: 32 commands (`inventory.revalue`, `payments.credit.allocate`). Backend handover §13 records precise types, stream propagation, residual allocation, credit application and as-at read contracts.
- Verification: **319/319 design tests**; full browser suite **54/54 at 89223e2**, 11 targeted
  journeys after final 7286fe7 changes; route audit 220 business
  routes/1,320 checks and 102 portal routes with 0 failures; native 71/71; check and plan validation
  pass. No acceptance or production claim.

### Final Core closure — 6 December 2026

- Corrected all listed reproduced findings: DEP-01/02, SET-01..04, INV-01..04, IMP-01, JRN-01,
  CFG-01, COM-01 and PRT-01/02. Shared mechanisms now cover cross-stream transfer valuation,
  WIP cost/release propagation, dated credit entitlement and release history, cancelled-movement
  snapshots, zero-value movements, universal batch policy, import period policy, journal lifecycle,
  captured control accounts, commission replay ordering and frozen print identity/withholding.
- Architecture: read-time invoice freezing removed; nested previews own independent snapshots;
  command execution/preview uses the envelope identity; WIP subledger data is shared without a
  presentation-layer import cycle; command catalogue expanded to 48 definitions (46 commands +
  2 reads); operation/consumer matrix generated under `docs/design/operations/` with zero unmapped
  direct operations.
- Current command additions: journal update/cancel/delete/duplicate, POS sale/return/abort,
  document submit/delete, order-to-invoice, print-template save, import commit, typed settings and
  access role/user/delegation commands.
- Governing evidence: `design-core-architecture.test.mjs`, `design-import.test.mjs`,
  `design-transaction.test.mjs`, `design-business-commands.test.mjs`, `CORE-COMPLETION-EVIDENCE`.
- Verification: **350/350 design tests**, **71/71 native tests**, `npm run check` PASS (215 JS
  files), plan validation PASS (269 requirements), **54/54 browser journeys**, route audit 220
  business routes/1,320 checks + 102 portal routes with 0 failures, discovery 173 routes with 0
  failures, print/statutory evidence captured and 10 standalone print outputs generated.
- Implementation commit: `7eb711761df0efdcc5900b8d9908ed880cd2763f` (code, tests, contracts, tools); documentation/evidence commit follows. No production deployment or acceptance is implied.
- Boundaries: physical printer/thermal output, production PDF provider, live statutory connectivity,
  independent supervisor acceptance, Rust/PostgreSQL enforcement, RLS/outbox/migration/restore/load
  and production deployment remain external or separately authorized. No production data, domain,
  DNS, TLS, tunnel, secret or service was changed.
- Next exact action: rerun the three review cycles and full gates on the final source, then create
  and push the exact final implementation/documentation commits. Do not claim independent acceptance
  or production readiness.


### Mandate re-read correction checkpoint — 6 December 2026

A fresh read of the complete mandate found that the preceding `Final Core closure` claim was
premature in four architectural areas. The functional corrections and gates are valid, but the
assignment is **not yet ready for independent final acceptance** until these are closed:

1. `screens.js` remains a 9,555-line mixed UI/business module. The WIP store and command catalogue
   were extracted, but the general business-service/UI separation required by §3.2 and the direct
   inspection finding is not complete.
2. `SESSION_JOURNALS` and derived `sessionDocs` still coexist. Posted invoice/payment/stock effects
   are projected from mutable document stores rather than every posting owning one retained journal
   effect set.
3. Ordinary UI paths still call some domain functions directly (for example approvals, POS checkout,
   document submission and deletion) instead of entering the canonical command service envelope.
   The same function is used in several places, but envelope authorization/idempotency/outbox is not
   yet the single UI entry path.
4. Production Rust/PostgreSQL enforcement, RLS, durable outbox, migration/cutover, restore and
   measured performance remain downstream; the handover now includes a measurable benchmark plan,
   not results.

Additional corrections completed in this pass:

- Command execution is now one bounded transaction: adapter mutation, command audit, business event
  and idempotency record commit or roll back together; a rejected adapter cannot leave partial state.
  The envelope principal is used for limits as well as permission/resource checks.
- Business print routes no longer call `window.print()` on the application shell. Statutory,
  dashboard, POS register, reconciliation, integration-register, Studio and design-preview output
  use standalone document/HTML rendering. Print reissues retain identity mode/version.
- Print line descriptions no longer expose internal account codes to party-facing documents; item
  names are used.
- Required-batch expiry now accepts only an explicit opening-equivalent receipt with retained batch
  evidence, not any descriptive source string containing “opening”, “return”, “transfer” or
  “import”.
- Journal posting rechecks draft/balance/active accounts and one-active-reversal capacity at approval
  time, not only at reversal preparation.
- The operation matrix now includes full input schemas, output contract, authorization/resource/field
  scope, effects, state transitions, dependencies, snapshots, correction semantics, read contract,
  print/export, backend transaction/idempotency/locking/outbox contract, source/test evidence and
  all 232 mapped page surfaces.
- Verification: **350/350 design tests**, 71/71 native, 54/54 browser journeys, 220 business routes /
  1,320 checks plus 102 portal routes, discovery 173 routes, print/statutory evidence.

Do not present this checkpoint as final acceptance. Exact remaining work is listed in
`CONTEXT_HANDOFF.md`.

### Frontend transition to Rust/PostgreSQL — 6 December 2026

**Binding strategy change.** The owner mandate of 6 December 2026 supersedes the isolated
JavaScript-engine completion strategy. Rust + PostgreSQL are authoritative; the browser fixture is
retained as a business acceptance oracle, not a production engine. All prior valid UI, theme, tests,
fixture data, Studio/AI/dashboard/integration work and requirements are preserved.

- Reference snapshot: annotated tag `reference/core-engine-2026-12-06-c1ec848` at
  `c1ec848c62bc0447e0ee34fb5ff9334c522243da`.
- Durable frontend handoff: `docs/design/HERDER-FRONTEND-HANDOFF-2026-12-06.md`.
- Integration inventory: `docs/design/integration/frontend-interface-inventory.json` and `.md`.
  It reports **0 connected pages of 232** (173 built reference surfaces), 16 candidate endpoints and
  the five-step first slice.
- First slice: login/business selection → chart of accounts → journal prepare/post/approve →
  ledger/trial. Candidate native REST reference shapes are in `src/local/http.mjs`; they are interim
  contract references, not the Rust/PostgreSQL backend.
- Typed client ready (unwired): `docs/design/save/ui/api-client.js` and `tests/design-api-client.test.mjs`; no fixture fallback, exact decimal strings, CSRF, idempotency, stale/denied/network errors.
- Known production-engine regressions: eight findings in
  `docs/design/integration/production-engine-regressions-2026-12-06.json`. POS stock/COGS + period
  lock and transfer cancellation are reproduced in the fixture; the remaining six have explicit
  expected invariants and required tests, with exact reproducers to be attached by the auditor.
- Do not continue standalone accounting-engine reconstruction or wholesale `screens.js` extraction
  for a temporary engine. Do not add fixture fallbacks to integrated mode.
- No production data, DNS, TLS, tunnel, certificate, database, credential or provider was changed.

Next exact actions:
1. Dispatcher adopts/transfers this session; no second frontend owner/worktree.
2. Engineer agrees Rust REST auth/session, COA, journal and ledger/trial contracts and decimal/error/
   idempotency envelope.
3. Add typed API client and login/business-selection UI with no fixture fallback.
4. Connect COA read/create; raise account update/archive/history contract task.
5. Connect journal prepare/post/approve and backend-owned register; connect ledger/trial reads.
6. Add production regression tests for all eight findings in the authoritative backend suite.
