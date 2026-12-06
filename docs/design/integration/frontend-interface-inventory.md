# Frontend interface integration inventory — 6 December 2026

Status: **handoff map, not connected-product evidence**. A route label or endpoint row is not a connected feature.

Pages: 232 mapped / 173 built / 0 connected. Endpoints inventoried: 16. First-slice steps: 5. Typed API client ready: true (not yet wired to pages).

## Smallest integration-ready slice

| Step | Route / UI | Current handler | Candidate endpoint | Status | Missing |
|---|---|---|---|---|---|
| 1 | login · Login screen not present in fixture; live shell must add form | No fixture handler | `POST /api/login` | blocked-ui | Login/business-selection screen and typed API client. |
| 2 | business selection · Topbar company context and platform-store business switch | platform-store.js currentPlatformBusiness | `GET /api/session` | blocked-ui | Business selection must use backend session businesses, not fixture platform store. |
| 3 | module=accounting&tab=coa · Chart of accounts register and account editor | accounting-ui.js coa / screens.js chartAccountEditor | `GET /api/masters` | read-contract-available | Replace chart fixture with typed read; add account update/archive contracts. |
| 4 | module=accounting&tab=journals&mode=editor · Journal register and dedicated journal editor | screens.js commandJournal / journalDocsForLedger | `POST /api/journals/prepare; POST /api/journals; POST /api/execute` | command-contract-available | Typed API client, CSRF/idempotency/revision handling and backend-owned journal reads. |
| 5 | module=accounting&tab=ledger; module=reports&tab=trial · Ledger and trial balance registers | screens.js gl / reportsView | `GET /api/ledger; GET /api/trial` | read-contract-available | Backend reads, cursor/paging and exact decimal display. |

## Endpoints

| ID | Method | Path | Permission | Current fixture | Status |
|---|---|---|---|---|---|
| `auth.login` | POST | `/api/login` | Authenticated identity | No fixture login; design preview persona selector | contract-available-not-connected |
| `auth.session` | GET | `/api/session` | Active session | platform-store fixture/currentPlatformBusiness | contract-available-not-connected |
| `auth.logout` | POST | `/api/logout` | Active session | No fixture logout | contract-available-not-connected |
| `masters.read` | GET | `/api/masters` | ledger.read or inventory.read + resource scope | accounting-model.js chart / screens.js items/warehouses | contract-available-not-connected |
| `account.create` | POST | `/api/accounts` | accounts.manage + company/branch/account scope | screens.js chartAccountEditor / accounting-model.js in-memory chart | contract-available-not-connected |
| `journal.prepare` | POST | `/api/journals/prepare` | journal.prepare + accounts/company/branch/limit | screens.js commandJournal / journalDocsForLedger | contract-available-not-connected |
| `journal.post` | POST | `/api/journals` | journal.prepare/post, period, review policy and scope | screens.js commandJournal/commandApproval; session J.session | contract-available-not-connected |
| `journal.execute` | POST | `/api/execute` | journal.prepare/post + current authority | screens.js approval/posting projection | contract-available-not-connected |
| `journal.approve` | POST | `/api/approve` | journal.approve; independent reviewer; period recheck | screens.js decideApprovalRequest | contract-available-not-connected |
| `journal.review` | POST | `/api/review/decision` | journal.approve | screens.js approval detail | contract-available-not-connected |
| `ledger.read` | GET | `/api/ledger` | ledger.read/export + account/company/branch scope | screens.js gl / postedDocs projection | contract-available-not-connected |
| `trial.read` | GET | `/api/trial` | ledger.read + account/company/branch scope | screens.js reportsView/trial | contract-available-not-connected |
| `statements.read` | GET | `/api/statements` | ledger.read + account scope | screens.js statements | contract-available-not-connected |
| `period.lock` | POST | `/api/periods` | periods.manage; ultimate owner for lock/reopen | screens.js close/period lock UI | contract-available-not-connected |
| `settings.read` | GET | `/api/settings` | ledger.read/workspace.manage | settings-store fixture | contract-available-not-connected |
| `settings.write` | POST | `/api/settings` | workspace.manage | screens.js settings company/print | contract-available-not-connected |

## Contract gaps

- No account update/archive/read-history endpoint.
- No business-selection UI/login screen in the fixture shell.
- No typed browser API client with CSRF, idempotency, revision and exact decimal contracts.
- No backend-owned read connection for chart, journal register, ledger or trial.
- No Rust/PostgreSQL endpoint is exercised by this inventory; native Node/SQLite endpoints are the interim contract reference only.
