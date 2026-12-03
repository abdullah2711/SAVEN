# Expanded platform acceptance matrix — 3 December 2026

Status: retained self-verification. This is not independent supervisor or owner acceptance.

| # | Scenario | Required outcome | Retained evidence | Status |
|---|---|---|---|---|
| 1 | Core-only business | Operates without Studio | Core journeys; Studio entitlement can be absent in `platform-store.js` | Implemented fixture |
| 2 | Studio-only business | Operates without Core or chart of accounts | Cedar Workshop in `studio` journey; `design-studio.test.mjs` | Pass |
| 3 | Combined business | Both products share authorized references and commands | `studio-core` journey; Northstar Core + Studio | Pass |
| 4 | Operator creates unpublished app | Application remains private | Builder create/publish flow; `design-studio.test.mjs` private app | Pass |
| 5 | Operator publishes app | Eligible customers discover and install it | Publisher release; catalogue; install isolation test | Pass |
| 6 | Operator shares app privately | Only authorized customers receive access | Private grant test and Publisher grant form | Pass |
| 7 | Customer creates private app | Customer controls publication choice | Customer-owned private app test | Pass |
| 8 | Customer publishes eligible app | Governed release and distribution | Customer-owned publish path; Publisher/catalogue | Pass |
| 9 | Two customers install same app | Independent records and configuration | `design-studio.test.mjs` records isolation | Pass |
| 10 | Application upgrade | Existing records/customizations remain | Upgrade test; disable/re-enable test | Pass |
| 11 | Studio application creates invoice | Canonical Core accounting workflow applies | School fee bill and construction claim in `studio-core` | Pass |
| 12 | Core not entitled | Financial actions unavailable | Studio-only settings/Core actions; Studio boundary | Pass |
| 13 | Financial correction originated through Studio | Canonical correction/dependency rules apply | Studio creates draft Core documents; correction remains a Core action | Implemented contract; not a separate Studio correction command |
| 14 | AI configures existing app | Approved catalogue functionality reused | Studio AI reuse proposal; builder opens existing app | Pass |
| 15 | AI creates new app definition | Inspectable, editable, testable draft | Studio AI new proposal, apply, builder, test scenarios | Pass |
| 16 | AI-enabled Core without Integrations | AI operates on its own entitlement | AI-ASSISTANT dependency removed; `assistant` journey | Pass |
| 17 | AI-disabled user | Manual workflows remain operational | `studio-core` Cedar participant; AI page refuses, register works | Pass |
| 18 | Ops user | No AI interface | `ops` journey asserts no AI chat/interface | Pass |
| 19 | App disable/uninstall | Active access/jobs stop; required history remains | Studio disable/re-enable; `design-studio.test.mjs` uninstall retains data | Pass |
| 20 | Shared app publication | No customer records or confidential information included | Release checks and definition-only distribution; isolation test | Pass |

## Failure, refusal and recovery coverage

- Core command without Core entitlement: disabled and explained.
- AI without consent: refused and retained.
- AI without a named seat: refused; manual builder/register remains.
- Private app without grant: install refused.
- Invalid definition: publish blocked with validation errors.
- Required field missing: record creation refused.
- Invalid workflow state: transition refused.
- Duplicate field/entity identity: build action refused.
- Application disable/uninstall: access stops; records/history retained.
- Upgrade: records and configuration retained; rollback is documented as requiring a compatible release.

## Verification commands

- `npm run design:test`
- `npm run design:browser`
- `npm run design:audit`
- `npm run check`
- `python3 tools/validate_plan.py`
- `node tools/build-capability-catalog.mjs --check`

Exact pass counts are recorded in `docs/BUILD_STATE.md` and the continuation handoff after the
final three cycles.
