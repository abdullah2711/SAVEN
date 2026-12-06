// Frontend-to-backend integration inventory. This is a handoff map, not proof of
// connection: a page label is never counted as an integrated route.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {PAGE_MAP} from '../docs/design/save/ui/pages-map.js';

const OUT = 'docs/design/integration';
const MATRIX = JSON.parse(readFileSync('docs/design/operations/core-operation-matrix.json', 'utf8'));

const endpoints = [
  {
    id: 'auth.login', method: 'POST', path: '/api/login', contract: 'native-auth-v1',
    request: {email: 'string', password: 'string'}, response: {csrf: 'string (header/cookie session)', realm: 'app|operator'},
    auth: 'No prior session; origin-checked; realm-specific cookie.', permission: 'Authenticated identity',
    idempotency: 'Not applicable to login', current: 'No fixture login; design preview persona selector', status: 'contract-available-not-connected',
  },
  {
    id: 'auth.session', method: 'GET', path: '/api/session', contract: 'native-auth-v1',
    request: {cookie: 'session'}, response: {email: 'string', userId: 'uuid', realm: 'app|operator', businesses: 'Array<BusinessContext>', clientOnboarding: 'NOT_RELEASED'},
    auth: 'Session cookie; realm-specific.', permission: 'Active session', idempotency: 'Read only', current: 'platform-store fixture/currentPlatformBusiness', status: 'contract-available-not-connected',
  },
  {
    id: 'auth.logout', method: 'POST', path: '/api/logout', contract: 'native-auth-v1',
    request: {}, response: {ok: true}, auth: 'Session + CSRF', permission: 'Active session', idempotency: 'Repeated logout is safe', current: 'No fixture logout', status: 'contract-available-not-connected',
  },
  {
    id: 'masters.read', method: 'GET', path: '/api/masters', contract: 'native-accounting-v1',
    request: {query: ['tenant', 'company', 'branch']}, response: {accounts: 'Array<{code,title,kind,active,inventoryControl}>', warehouses: 'Array', items: 'Array'},
    auth: 'Session cookie; CSRF not required for GET', permission: 'ledger.read or inventory.read + resource scope', idempotency: 'Read only', current: 'accounting-model.js chart / screens.js items/warehouses', status: 'contract-available-not-connected',
  },
  {
    id: 'account.create', method: 'POST', path: '/api/accounts', contract: 'native-accounting-v1',
    request: {company: 'id', branch: 'id', code: 'string', title: 'string', kind: 'asset|liability|equity|income|expense'}, response: {code: 'string'},
    auth: 'Session + CSRF + origin', permission: 'accounts.manage + company/branch/account scope', idempotency: 'Unique account code; duplicate refused', current: 'screens.js chartAccountEditor / accounting-model.js in-memory chart', status: 'contract-available-not-connected',
  },
  {
    id: 'journal.prepare', method: 'POST', path: '/api/journals/prepare', contract: 'native-accounting-v1',
    request: {company: 'id', branch: 'id', date: 'YYYY-MM-DD', narrative: 'string', project: 'optional string', lines: 'Array<{account,debit,credit}>', evidence: 'optional Array<{name,sha256}>'}, response: {id: 'command UUID', state: 'ACCEPTED_PENDING', replayed: 'boolean'},
    auth: 'Session + CSRF + origin', permission: 'journal.prepare + accounts/company/branch/limit', idempotency: 'Idempotency-Key header; same actor+payload replay', current: 'screens.js commandJournal / journalDocsForLedger', status: 'contract-available-not-connected',
  },
  {
    id: 'journal.post', method: 'POST', path: '/api/journals', contract: 'native-accounting-v1',
    request: {same: 'journal.prepare payload'}, response: {id: 'command UUID', state: 'POSTED|AWAITING_APPROVAL', replayed: 'boolean'},
    auth: 'Session + CSRF + origin', permission: 'journal.prepare/post, period, review policy and scope', idempotency: 'Idempotency-Key header', current: 'screens.js commandJournal/commandApproval; session J.session', status: 'contract-available-not-connected',
  },
  {
    id: 'journal.execute', method: 'POST', path: '/api/execute', contract: 'native-accounting-v1',
    request: {commandId: 'uuid'}, response: {id: 'uuid', state: 'POSTED|AWAITING_APPROVAL', replayed: 'boolean'},
    auth: 'Session + CSRF', permission: 'journal.prepare/post + current authority', idempotency: 'Command identity; state replay', current: 'screens.js approval/posting projection', status: 'contract-available-not-connected',
  },
  {
    id: 'journal.approve', method: 'POST', path: '/api/approve', contract: 'native-accounting-v1',
    request: {commandId: 'uuid'}, response: {id: 'uuid', state: 'POSTED'}, auth: 'Session + CSRF', permission: 'journal.approve; independent reviewer; period recheck', idempotency: 'Command identity/state', current: 'screens.js decideApprovalRequest', status: 'contract-available-not-connected',
  },
  {
    id: 'journal.review', method: 'POST', path: '/api/review/decision', contract: 'native-accounting-v1',
    request: {id: 'uuid', decision: 'APPROVE|RETURN|REJECT', reason: 'string', replacementId: 'optional'}, response: 'review decision/state', auth: 'Session + CSRF', permission: 'journal.approve', idempotency: 'Command/revision state', current: 'screens.js approval detail', status: 'contract-available-not-connected',
  },
  {
    id: 'ledger.read', method: 'GET', path: '/api/ledger', contract: 'native-accounting-v1',
    request: {query: ['tenant', 'company', 'branch', 'from', 'to', 'account', 'project', 'postedBy', 'search', 'export']}, response: {count: 'number', totalDebit: 'decimal string', totalCredit: 'decimal string', rows: 'Array<LedgerRow>'},
    auth: 'Session', permission: 'ledger.read/export + account/company/branch scope', idempotency: 'Read only', current: 'screens.js gl / postedDocs projection', status: 'contract-available-not-connected',
  },
  {
    id: 'trial.read', method: 'GET', path: '/api/trial', contract: 'native-accounting-v1',
    request: {query: ['tenant', 'company', 'branch', 'from', 'to', 'account', 'project', 'postedBy', 'search']}, response: {totalDebit: 'decimal string', totalCredit: 'decimal string', closingDebit: 'decimal string', closingCredit: 'decimal string', rows: 'Array<TrialRow>'},
    auth: 'Session', permission: 'ledger.read + account/company/branch scope', idempotency: 'Read only', current: 'screens.js reportsView/trial', status: 'contract-available-not-connected',
  },
  {
    id: 'statements.read', method: 'GET', path: '/api/statements', contract: 'native-accounting-v1',
    request: {query: ['tenant', 'company', 'branch', 'from', 'to']}, response: {scope: 'string', rows: 'Array', assets: 'decimal', liabilities: 'decimal', equity: 'decimal', profit: 'decimal', difference: 'decimal'},
    auth: 'Session', permission: 'ledger.read + account scope', idempotency: 'Read only', current: 'screens.js statements', status: 'contract-available-not-connected',
  },
  {
    id: 'period.lock', method: 'POST', path: '/api/periods', contract: 'native-accounting-v1',
    request: {company: 'id', branch: 'id', start: 'date', end: 'date', locked: 'boolean', reason: 'string'}, response: {start: 'date', end: 'date', locked: 'boolean'},
    auth: 'Session + CSRF', permission: 'periods.manage; ultimate owner for lock/reopen', idempotency: 'Date-range upsert; audit', current: 'screens.js close/period lock UI', status: 'contract-available-not-connected',
  },
  {
    id: 'settings.read', method: 'GET', path: '/api/settings', contract: 'native-accounting-v1',
    request: {query: ['tenant', 'company', 'branch']}, response: {printFooter: 'string', address: 'string', taxNumber: 'string'},
    auth: 'Session', permission: 'ledger.read/workspace.manage', idempotency: 'Read only', current: 'settings-store fixture', status: 'contract-available-not-connected',
  },
  {
    id: 'settings.write', method: 'POST', path: '/api/settings', contract: 'native-accounting-v1',
    request: {printFooter: 'string', address: 'string', taxNumber: 'string'}, response: {printFooter: 'string', address: 'string', taxNumber: 'string'},
    auth: 'Session + CSRF', permission: 'workspace.manage', idempotency: 'Audited configuration update', current: 'screens.js settings company/print', status: 'contract-available-not-connected',
  },
];

const firstSlice = [
  {step: 1, id: 'auth.login', route: 'login', ui: 'Login screen not present in fixture; live shell must add form', handler: 'No fixture handler', endpoint: 'POST /api/login', status: 'blocked-ui', missing: 'Login/business-selection screen and typed API client.'},
  {step: 2, id: 'auth.session', route: 'business selection', ui: 'Topbar company context and platform-store business switch', handler: 'platform-store.js currentPlatformBusiness', endpoint: 'GET /api/session', status: 'blocked-ui', missing: 'Business selection must use backend session businesses, not fixture platform store.'},
  {step: 3, id: 'masters.read', route: 'module=accounting&tab=coa', ui: 'Chart of accounts register and account editor', handler: 'accounting-ui.js coa / screens.js chartAccountEditor', endpoint: 'GET /api/masters', status: 'read-contract-available', missing: 'Replace chart fixture with typed read; add account update/archive contracts.'},
  {step: 4, id: 'journal.prepare/post', route: 'module=accounting&tab=journals&mode=editor', ui: 'Journal register and dedicated journal editor', handler: 'screens.js commandJournal / journalDocsForLedger', endpoint: 'POST /api/journals/prepare; POST /api/journals; POST /api/execute', status: 'command-contract-available', missing: 'Typed API client, CSRF/idempotency/revision handling and backend-owned journal reads.'},
  {step: 5, id: 'ledger/trial', route: 'module=accounting&tab=ledger; module=reports&tab=trial', ui: 'Ledger and trial balance registers', handler: 'screens.js gl / reportsView', endpoint: 'GET /api/ledger; GET /api/trial', status: 'read-contract-available', missing: 'Backend reads, cursor/paging and exact decimal display.'},
];

const pages = Object.entries(PAGE_MAP).flatMap(([module, rows]) => rows.map(([tab, label, specification, state]) => ({
  route: `module=${module}&tab=${tab}`,
  module, tab, label, specification, state,
  connected: false,
  candidateEndpoints: endpoints.filter((endpoint) => {
    if (module === 'accounting' && tab === 'coa') return ['masters.read', 'account.create'].includes(endpoint.id);
    if (module === 'accounting' && tab === 'journals') return endpoint.id.startsWith('journal.');
    if (module === 'accounting' && tab === 'ledger') return endpoint.id === 'ledger.read';
    if (module === 'reports' && tab === 'trial') return endpoint.id === 'trial.read';
    if (module === 'settings' && (tab === 'company' || tab === 'print')) return endpoint.id.startsWith('settings.');
    if (module === 'settings' && tab === 'periods') return endpoint.id === 'period.lock';
    return false;
  }).map((endpoint) => endpoint.id),
})));

const result = {
  version: 1,
  generatedAt: new Date().toISOString(),
  sourceRevision: (() => { try { return execFileSync('git', ['rev-parse', 'HEAD'], {encoding: 'utf8'}).trim(); } catch { return ''; } })(),
  strategy: 'Rust/PostgreSQL authoritative; fixture is reference/acceptance oracle only.',
  summary: {pages: pages.length, built: pages.filter((page) => page.state === 'built').length, endpoints: endpoints.length, connectedPages: 0, firstSliceSteps: firstSlice.length, apiClientReady: true},
  client: {module: 'docs/design/save/ui/api-client.js', noFixtureFallback: true, exactDecimalStrings: true, csrf: true, idempotency: true, stalePreview: true, connected: false, tested: 'tests/design-api-client.test.mjs'},
  firstSlice,
  pages,
  endpoints,
  contractGaps: [
    'No account update/archive/read-history endpoint.',
    'No business-selection UI/login screen in the fixture shell.',
    'No typed browser API client with CSRF, idempotency, revision and exact decimal contracts.',
    'No backend-owned read connection for chart, journal register, ledger or trial.',
    'No Rust/PostgreSQL endpoint is exercised by this inventory; native Node/SQLite endpoints are the interim contract reference only.',
  ],
};
mkdirSync(OUT, {recursive: true});
writeFileSync(`${OUT}/frontend-interface-inventory.json`, JSON.stringify(result, null, 2) + '\n');
const lines = [];
lines.push('# Frontend interface integration inventory — 6 December 2026');
lines.push('');
lines.push('Status: **handoff map, not connected-product evidence**. A route label or endpoint row is not a connected feature.');
lines.push('');
lines.push(`Pages: ${result.summary.pages} mapped / ${result.summary.built} built / ${result.summary.connectedPages} connected. Endpoints inventoried: ${result.summary.endpoints}. First-slice steps: ${result.summary.firstSliceSteps}. Typed API client ready: ${result.summary.apiClientReady} (not yet wired to pages).`);
lines.push('');
lines.push('## Smallest integration-ready slice');
lines.push('');
lines.push('| Step | Route / UI | Current handler | Candidate endpoint | Status | Missing |');
lines.push('|---|---|---|---|---|---|');
for (const step of firstSlice) lines.push(`| ${step.step} | ${step.route} · ${step.ui} | ${step.handler} | \`${step.endpoint}\` | ${step.status} | ${step.missing} |`);
lines.push('');
lines.push('## Endpoints');
lines.push('');
lines.push('| ID | Method | Path | Permission | Current fixture | Status |');
lines.push('|---|---|---|---|---|---|');
for (const endpoint of endpoints) lines.push(`| \`${endpoint.id}\` | ${endpoint.method} | \`${endpoint.path}\` | ${endpoint.permission} | ${endpoint.current} | ${endpoint.status} |`);
lines.push('');
lines.push('## Contract gaps');
lines.push('');
for (const gap of result.contractGaps) lines.push(`- ${gap}`);
writeFileSync(`${OUT}/frontend-interface-inventory.md`, lines.join('\n') + '\n');
console.log(JSON.stringify(result.summary, null, 2));
