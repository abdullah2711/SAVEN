# Visual and usability acceptance — 30 November 2026

**Status: self-audited PASS for implemented pages; independent review pending.**
This is a separate engineering gate. It does not assert accounting correctness,
functional completeness, production security or owner acceptance.

## 1. Scope and method

The actual rendered preview was used at `http://savenuitest.localhost:8795`.
Source inspection, page-map coverage and JavaScript parsing were not accepted as
visual evidence.

- **Destinations:** 181 business pages plus 12 operator/commercial portal pages = **193**.
- **Widths:** 1440 px desktop, 768 px tablet, 390 px phone.
- **Themes:** light and dark.
- **Checks:** 181 × 3 × 2 + 12 × 3 × 2 = **1,158 rendered checks** per full cycle.
- **Per check:** page heading present, no panel title repeating the page title, no
  duplicated primary action, no horizontal page overflow, no rendered
  `undefined`/`NaN`/`[object Object]`, no JavaScript error, and no access-denied
  panel for the authorised business owner.
- **Interactions:** 19 retained browser journeys covering POS checkout/payment/
  return/hold, invoices, trial balance, ageing, assets, Import, manufacturing,
  POS profiles, access, cashier restrictions, search, statutory submission/
  rejection/print, drafts, event dates, one- and two-stage approvals, failures and
  historical preservation.
- **Print:** FBR A4, standard SAVEN A4 and 80 mm POS receipt rendered and inspected
  on screen with the print stylesheet applied.
- **Evidence:** 32 dated PNGs in `docs/design/evidence/` and
  `docs/design/evidence/route-audit.json`.

## 2. Separate acceptance gates

| Gate | Outcome in this increment | Basis |
|---|---|---|
| Functional | Exercised journeys pass; production backend not connected | 19 browser journeys |
| Accounting | Not claimed complete; control-account/open-document difference remains visible | Retained accounting tests and dashboard note |
| Engineering | Implemented frontend logic and retained checks pass | 50 Node tests, 71 native tests, 182 parsed files |
| Visual | **PASS for implemented pages** at audited widths/themes | 1,158-check final audit, 0 failures |
| Usability | **PASS for exercised business journeys**; residual boundaries below | Browser operation as owner, accountant, cashier, storekeeper, approver |
| Integration | Handover updated; authority/production adapters remain external | Contract, backend handover, statutory document |

Passing one row does not compensate for another. No page is called complete merely
because it rendered.

## 3. Page-specific acceptance record

| Area / pages inspected | Findings and corrections | Outcome |
|---|---|---|
| Shell, rail, top bar, page headings, all pages | Duplicate `ACCOUNTING` and `WORKSPACE` nav groups; white native scrollbar strip beside the rail in both themes; page title repeated in panel headings; duplicated primary creation buttons; developer-only interaction/review controls on business pages; documentation-style page descriptions; mobile panel toolbars overflowing | Corrected in the shell: contiguous nav groups, themed thin scrollbars, duplicate-heading/action suppression, Design-only preview controls, concise descriptions, wrapping mobile toolbars |
| Home / Business overview | Hero repeated “Workspace” three times; shortcut chevrons implied accordions; shortcut buttons opened synthetic examples; module-card actions not baseline-aligned | Hero now shows business and period; arrow affordances; shortcuts open the real invoice and receipt editors; cards use a flex column with bottom-aligned action |
| Accounting dashboard | Ageing total differed from the control-account KPI without explanation; “1 items” grammar | KPIs labelled as control accounts; ageing labelled open documents with an explicit reconciliation note; plural corrected |
| Trial balance | Repeated title; ten columns clipped at desktop; first-column capitalisation leaked into the total row | Fixed-column register with all ten mandated columns visible; total cell no longer transformed; title deduplicated |
| Journal entries | All twelve columns forced horizontal scrolling; blank description column; status pills in every row | Core eight columns fit; optional dimensions remain selectable; description falls back to document source; status dots |
| General ledger | Sixteen columns, phantom hidden-column widths, squeezed description, duplicate native/custom scrollbars, technical footer | Eight core columns fit at desktop; optional dimensions selectable; fixed column classes; custom scrollbar only; readable footer |
| Sales invoices / purchase bills | Three status columns and Balance hidden off-screen; Project always occupied width; “New sales invoice” action repeated; new-document print/menu opened empty controls; ragged facts grid stranded Location | Column chooser with a compact default; status dots; Project/Tax/Inventory optional; posted facts use a deliberate band; print/menu hidden until saved; Location shows its name |
| Tax ledger | Period column clipped; heavy bordered filter chevrons; duplicate title | Dense nine-column register fits; subtle filter affordance; title deduplicated |
| Inventory ledger, stock balances | No layout defects after density pass; source and batch columns readable | Accepted |
| Assets register / asset record / depreciation | Record view titled “Edit asset”; period-charge column clipped; 20-column register necessarily scrolls | Read-only record now titled “Asset record”; depreciation schedule fits all eleven columns; wide register retains internal scrolling |
| Approvals register/detail | Repeated title; Version column pushed Operational off-screen; page title was the request ID | “Approval requests” register with version under status; detail title “Approval request” and ID in the panel |
| Roles, users, periods, effective access | Role descriptions forced field restrictions off-screen; user Status hidden; pagination of repeated headings; search button clipped on phone | Role and user registers fitted; fields wrap; inner headings renamed; mobile filters stack with the action below |
| Settings — company, accounting, forms, views, print | Long documentation subtitle; duplicate inner headings; add-forms had no section heading; print QR implied browser proof | Concise subtitle; “Number series”, “Form inventory”, “Saved view register”, “Template register”; section titles; QR labelled conditional after authority acknowledgement |
| Import | Duplicate “New import”; native file input clashed with the design system; supported-import cards flowed as inline text | Batch setup title; self-referential action removed; file input themed; card grid restored |
| Company Drive / evidence | Folder badge read like a stray chip; folder count unstyled; file preview inline style was blocked by CSP; evidence subtitle described an attach action that does not exist | Folder context and badges normalised; CSP-safe preview class; evidence subtitle corrected |
| Integrations overview / FBR / PRA setup | Connector cards unequal and route text truncated; list-style subtitle; stale horizontal scrollbar on setup tabs | Equal connector cards, two-column facts, short route label, concise subtitles |
| FBR/PRA registers, exceptions, reconciliation | Registers clipped status/date columns; rejected submission labelled “Simulated acknowledgement”; missing submissions produced false zero-value “differences” | All mandated register columns fit; rejected state labelled “Rejected (simulated)”; reconciliation compares only existing records and labels “matches FBR/PRA”; exceptions one/plural |
| Sales invoice / POS statutory panel | Submission button remained enabled after acknowledgement; rejection reason not shown on source | Acknowledged button disabled; retry label for rejected; rejection reason shown |
| POS checkout / payment / returns / holds | Cart clipped; payment buried; receipt route missed; mobile cart below a long catalogue with no persistent access; per-add toast covered tiles; “New sale” shown on checkout | Compact cart and overlay; receipt route fixed; sticky mobile cart summary; per-add toast removed; checkout action removed |
| POS transactions / tills / discounts / counts | Empty-filter copy implied transactions existed; second discount table had no section heading; discount register overflowed; cash-count action split across the wrong grid cell | Truthful empty copy; recorded-discounts section; compact eight-column register; cash-count action on its own row |
| HR & payroll | “Run register” heading; salary/fixture wording; long employee subtitle | Corrected title, copy and grouping |
| Operator portal | Business session blocked every vendor page; business eyebrow and breadcrumb; portal tabs/route map disagreed; planned pages showed access denied | Portal-specific identity/context, no business access gate, tab titles, genuine portal content; planned pages now show an honest specification panel |
| Commercial portal | Duplicate breadcrumb; “walkthrough”/“synthetic” labels; down-chevron links | Commercial-accounts context, concise labels, arrow links, register headings |
| Search palette, document menu, dialogs | Palette rows 80 px high; developer-facing footer; menu overlapped only by normal overlay behaviour | Dense 55 px rows; “Design preview data” footer; menu retained |
| Light/dark themes | White sidebar scrollbar in both themes; weak dark panel separation; status pills too loud | Themed scrollbars; subtle dark surfaces; status dots in registers |
| Print — A4 and 80 mm | POS reused the A4 sheet; blank description; missing seller address/tax/contact; topic-specific authority particulars absent | Dedicated 80 mm receipt; seller identity; due date; FBR HS/seller/buyer particulars; PRA registration/POS ID/service category; no fabricated QR or reference |

## 4. Retained verification

- `npm run design:test` — **50/50** Node regressions.
- `npm run design:browser` — **19/19** browser journeys, including column
  selection, rejected statutory labelling, print truthfulness, mobile POS and
  duplicate-heading/action checks.
- `npm run design:audit` — **181 business + 12 portal destinations**, 1,158
  rendered checks, **0 failures**.
- `npm run check` — **182** JavaScript files parsed.
- `python3 tools/validate_plan.py` — **269** requirements, 20 families.
- `npm run native:test` — **71/71**.
- `npm run design:evidence`, `design:print-evidence`,
  `design:statutory-evidence` — dated screenshots under
  `docs/design/evidence/`.

## 5. Audit cycles

1. **Cycle 1 — desktop breadth and shared shell.** Every registered destination
   was visited at 1440 px and representative accounting, POS, access, statutory
   and settings pages at tablet/phone. Shared shell, table-density, duplicate-heading
   and POS/mobile defects were corrected.
2. **Cycle 2 — full three-width/two-theme crawl.** The audit was expanded to 181
   business plus 12 portal destinations at 1440/768/390 and light/dark. It exposed
   planned pages being denied to the authorised owner; exact-page access and the
   planned-page specification were corrected.
3. **Cycle 3 — final independent re-run.** All 1,158 rendered checks passed with
   no missing heading, duplicate page/panel title, duplicated primary action,
   page overflow, bad rendered value, JavaScript error or access denial.

## 6. Residual boundaries

These are not hidden by the visual pass:

- **Accounting gate:** dashboard control-account receivables/payables differ
  materially from open-document ageing. The difference is explicitly labelled and
  belongs to the accounting reconciliation gate, not silently forced to zero.
- **Data depth:** sample invoices carry account lines rather than item codes, so
  item-level revenue and “Items sold” show an explicit unavailable state.
- **Print evidence:** the print sheets are rendered through CSSOM in a review tool
  because the preview enforces `style-src 'self'`. The production print path still
  requires browser/vendor verification.
- **Portals:** operator/commercial pages are preview walkthroughs, not fleet-scale
  or billing production systems. No availability SLA is claimed.
- **Statutory connectors:** all acknowledgements remain simulated; no authority
  call, official reference or verification QR is produced.
- **Independent review:** no project-supervisor visual/usability review and no
  owner acceptance has occurred.

## 7. Gate rule

A page is not accepted because it displays. It must also meet the visual and
usability gate for its actual business purpose. A technically functional page with
clipped columns, duplicated headings, hidden actions, broken mobile structure or
misleading status is a failed increment regardless of passing accounting or
engineering tests. See `AGENTS.md` and `docs/ENGINEERING-STANDARDS.md`.
