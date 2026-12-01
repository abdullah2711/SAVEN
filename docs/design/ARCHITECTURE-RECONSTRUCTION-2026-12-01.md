# Frontend architecture reconstruction — acceptance register

Date: 1 December 2026. Branch: `opencode/design-theme-v1`. Status: implementation in progress after independent supervisor rejection of `5e7b69e`. This register is the working acceptance record; it is not owner or supervisor acceptance.

## Governing corrections

| Requirement | Implementation | Demonstrated evidence | Status |
|---|---|---|---|
| Expandable sidebar; module click expands, page click navigates | `navigation()` uses `data-nav-toggle`, `expandedNav`, active module/page separation | browser probe; `access`/`features` journeys | Implemented and browser-verified |
| One navigation hierarchy; remove horizontal module tabs | Integrations/import/tax/report module tab strips removed; generic Workspace/Records/Library strip removed; settings keeps local category navigation only | discovery audit 168 routes PASS; route audit running | Implemented and discovery-verified |
| Remove individual module dashboards | Dashboard entries marked `hidden`; `NAV_PAGES`/`MODULE_HOME` open primary work pages | browser probes | Implemented |
| Business overview as central dashboard destination | `overview` module: Overview, Standard dashboards, My dashboards, Dashboard designer | navigation probe | Navigation/contracts implemented; advanced dashboard build deferred by owner |
| Import under Controls | Module group changed to Controls | navigation | Implemented |
| Independent WIP workspace | `wip` module: register, costs, release, reconciliation, opening | WIP probes and journeys | Implemented |
| Rename HR & Payroll to Payroll | Catalog title/description | navigation | Implemented |
| Roles & Access under Controls; remove from Settings | `access` module; settings access pages/category removed; single access workspace | access journeys, admin tests | Implemented |
| Logs module and export-request workflow | `logs` module + operator queue and status advancement | probes; operator route | Implemented |
| Support module and operator queue | `support` module, tickets/conversation/reopen + operator queue | probes | Implemented |
| Global search registry over actual records | `search-registry.js`; permission/resource filtering, full-set search, ranking, grouped display, direct routes, recents | `tests/design-search.test.mjs`; search journey | Implemented and browser-verified |
| Manufacturing simple production independent of BOM | Existing simple-production entry retained; dedicated record detail added | manufacturing journey; production detail probe | Implemented |
| Manufacturing material credit bug | Per-input/material-account credits in `productionPostingLines` | `tests/design-manufacturing.test.mjs` (multiple accounts) | Verified |
| Duplicate production `costs` property | Itemized `costs` plus `costTotal`/`totalCost` | manufacturing tests/probe | Verified |
| Production rounding/value exactness | Output batch value equals total cost; unit cost display only | code; manufacturing tests; multi-account test | Implemented, full production scenario pending |
| Commission `esc is not defined` | Removed undefined `esc` references in `hrm.js`; editor visible | browser probe; payroll journey | Verified |
| Commission policy register/editor | `commission-plans` page + versioned policy editor | browser probe | Implemented |
| Remittance dedicated editor | Embedded remittance form removed; form route and register action | payroll journey | Implemented and browser-verified |
| Project BOQ structured/versioned editor | `projects/boq` editor with dynamic lines, explicit save, version history; register forms removed | BOQ browser probe; projects journey | Implemented and browser-verified |
| Separate project costs from transaction entry | Project costs page is a register/summary; WIP entries are dedicated routes | projects journey update | Implemented |
| Communication workspaces | Separate Channels, Templates, Consent, Compose and Delivery settings workspaces; template/consent dedicated editors | `comms` journey; communication captures | Implemented and browser-verified |
| AI prepare/post distinction | Proposal requires create; confirmation requires approval authority and revalidation | assistant journey | Implemented and browser-verified |

## Accounting scenarios still to complete

- Production consuming materials from different inventory accounts and previously recorded costs.
- Partial WIP release with and without a project.
- Subsequent WIP allocation into output/asset.
- Payroll with salary/benefits/deductions/employer contributions and partial settlement.
- Commission on partial collections and subsequent returns.
- Multi-line invoice/opening import and true fixture import reconciliation.
- Print-template changes in actual output.
- Capability disable/re-enable with open obligations.

## Remaining explicit gaps

- The Logs fixture now retains a unified event model and instruments representative WIP, BOQ, commission, communication, access and support actions; comprehensive server-side instrumentation of every event remains a backend obligation.
- Advanced print layout sections, logo placement and page numbering are not yet fully configurable; header/footer/fields/paper/version affect standard output and are covered by a retained test.
- Invoice/bill custom fields are captured but not yet exposed as working register columns. Marketing/conditional custom-field rules and dynamic form visibility remain incomplete.
- Advanced dashboard implementation remains deferred per owner direction.
- Browser evidence now covers POS input identity/fast filtering, readable all-column general ledger, independent WIP release into inventory and the asset register, and WIP reconciliation. Still outstanding: production multi-account browser scenario, payroll partial settlement and commission-on-collection.
- Capability disable/re-enable with open obligations and true disposable-fixture import/accounting reconciliation remain to be completed before final acceptance.

## Explicit limitations

- Live Workers AI, live R2, OpenRouter, PostgreSQL migration/cutover and external provider integrations remain blocked or unauthorized.
- Advanced dashboard builder is navigation/contract only at this stage, per the owner’s direction to prioritise operational completion.
- No deployment, merge, supervisor acceptance or owner acceptance is claimed.
