# Herder frontend handoff — 6 December 2026

**To:** Herder dispatcher / designated frontend session  
**From:** current frontend session in `/home/esc/saven/wt-design-theme`  
**Branch:** `opencode/design-theme-v1`  
**HEAD at handoff:** `c1ec848c62bc0447e0ee34fb5ff9334c522243da`  
**Implementation SHA:** `7eb711761df0efdcc5900b8d9908ed880cd2763f`  
**Worktree:** clean  
**Reference tag:** `reference/core-engine-2026-12-06-c1ec848` (created and pushed with this handoff)

## Coordination status

The current instruction supersedes the isolated-engine completion strategy. Rust + PostgreSQL are
authoritative; the browser fixture becomes a reference/acceptance oracle. Do not start a second
frontend project or competing worktree. The dispatcher should adopt this session where supported or
transfer this durable handoff to the designated frontend session.

Herdr coordination check at handoff: `herdr status` reported **server: not running**. No dispatcher
pane/session was available from this session, so this file is the durable handoff. Start/attach the
owner-approved dispatcher session; do not create a parallel frontend owner.

## Current assignment and scope

- Preserve the existing Core frontend, theme, fixture, tests, Studio/AI/dashboard/integration work and
  valid requirements.
- Suspend standalone accounting-engine reconstruction and wholesale `screens.js` extraction for a
  temporary engine.
- Prepare the frontend for actual Rust REST connectivity, starting with:
  **login/business selection → chart of accounts → journal draft/post → ledger/trial balance**.
- Fix fixture behavior only where the engineer determines it is needed for an oracle or temporary
  integration dependency.

## Reference snapshot and current evidence

- Reference tag: `reference/core-engine-2026-12-06-c1ec848`
- Current fixture gates before transition: 345/345 design tests, 71/71 native tests, 213 JS files
  parsed, 269 plan requirements, 54/54 browser journeys, 220 business routes/1,320 checks + 102
  portal routes, 173 discovery routes, print/statutory evidence.
- These are reference-oracle evidence, not production acceptance.

## Current unresolved production-engine regressions

See `docs/design/integration/production-engine-regressions-2026-12-06.json` and `.md` for the eight
mandatory findings. Two are reproduced in the fixture now:

- **ENG-POS-01:** `pos.sale.complete` accepted 2026-10-01 in a closed period and created an invoice +
  receipt with **zero stock movements/COGS**. The POS view performs checks; the canonical command
  adapter does not.
- **ENG-INV-01:** cancelling one transfer leg is refused as dependent on its pair, while cancelling
  the inbound leg leaves the pair unresolved. There is no paired cancellation path.

The other six are retained with expected invariants and required test cases; exact reproducers for
settlement capacity, control-account history, WIP propagation and POS settlement linkage must be
attached by the auditor/dispatcher rather than inferred or marked closed.

## First integration slice

Machine-readable inventory: `docs/design/integration/frontend-interface-inventory.json`.
Current connected pages: **0 of 232** (173 built labels are reference surfaces, not connections). A typed API client now exists at `docs/design/save/ui/api-client.js` with tests for CSRF, idempotency, exact decimal strings, stale/denied/network errors and no fixture fallback. It is **not yet wired to any page**.

| Step | Route / UI | Current handler | Candidate endpoint | Status |
|---|---|---|---|---|
| 1 | Login screen (not present in fixture) | none | `POST /api/login` | blocked UI |
| 2 | Business selection / topbar context | `platform-store.js` fixture | `GET /api/session` | blocked UI |
| 3 | `module=accounting&tab=coa` | `accounting-ui.js` coa / `screens.js` chart editor | `GET /api/masters`, `POST /api/accounts` | read contract available; update/archive missing |
| 4 | `module=accounting&tab=journals&mode=editor` | `screens.js` journal commands / `J.session` | `POST /api/journals/prepare`, `POST /api/journals`, `POST /api/execute`, `POST /api/approve` | command contract available |
| 5 | `module=accounting&tab=ledger`, `module=reports&tab=trial` | `screens.js` gl / reports | `GET /api/ledger`, `GET /api/trial` | read contract available |

The native Node/SQLite REST routes in `src/local/http.mjs` are the interim contract reference. They
are **not** the approved Rust/PostgreSQL production backend. Use the shapes to agree contracts with
the engineer; do not claim production connection from them.

## Required frontend integration work

1. Wire the existing shared typed API client (`docs/design/save/ui/api-client.js`) into pages. It already provides:
   - base URL from build configuration, no fixture fallback in integrated mode;
   - session cookie / CSRF header / origin-aware requests;
   - tenant/company/branch context;
   - exact decimal string serialization, no binary floating arithmetic;
   - `Idempotency-Key`, correlation ID, expected revision/preview token;
   - typed errors (`401`, `403`, `409`, `422`, `503`) and stale/conflict/replay handling;
   - explicit retained demo/reference mode separated from integrated build.
2. Build/add the login and business-selection UI; use `GET /api/session` businesses, not
   `platform-store.js`.
3. Connect COA read/create; raise a contract task for account update/archive/history and account
   read shape.
4. Connect journal draft/prepare/post/approve and backend-owned journal register; remove local
   `J.session` authority from the integrated path.
5. Connect ledger/trial reads with explicit as-of/period, filters, pagination and exact decimal
   display.
6. Use the same API/data boundary for later modules and POS; never add a second browser
   calculation or silent fixture fallback.

## Coordinate with engineer

Raise these contract decisions before implementing:

- final Rust REST paths and envelope for auth/session, COA, journal and ledger/trial;
- auth cookie/CSRF and separate portal session handling;
- decimal/quantity JSON representation and rounding boundaries;
- command idempotency/revision/preview token naming;
- account update/archive/history contract;
- backend-owned journal register/read shape (the current fixture reads `J.session` and projected
  `sessionDocs`);
- error code vocabulary and stale/conflict semantics;
- whether native Node/SQLite endpoints are only a staging reference or a temporary integration target.

## Current risks

- Two authorities remain in the fixture (`SESSION_JOURNALS` plus derived `sessionDocs`); do not port
  this duplication into the integrated path.
- `screens.js` still mixes UI/read/mutation logic; do not wholesale-extract it now, but route new
  integration code through typed client/adapters and avoid adding more local authority.
- The eight production regressions are not closed by fixture tests.
- No production DNS/TLS/tunnel/database/credential/provider changes have been made.
