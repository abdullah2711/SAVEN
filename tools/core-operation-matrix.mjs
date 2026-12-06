// Generated Core operation/read/consumer matrix. This is an inventory and
// reconciliation tool, not a completion claim. It binds the canonical command
// catalogue to source adapters, UI consumers, tests, pages and explicit gaps.
import {readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {COMMAND_DEFINITIONS, COMMAND_BY_ID} from '../docs/design/save/ui/business-commands.js';
import {PAGE_MAP} from '../docs/design/save/ui/pages-map.js';

const CHECK = process.argv.includes('--check');
const OUT = 'docs/design/operations';
const UI_DIR = 'docs/design/save/ui';
const TEST_DIR = 'tests';
const read = (path) => existsSync(path) ? readFileSync(path, 'utf8') : '';

const implementations = {
  'sales.invoice.create': {module: 'screens.js', symbol: 'commandInvoice'},
  'purchasing.bill.create': {module: 'screens.js', symbol: 'commandInvoice'},
  'accounting.journal.prepare': {module: 'screens.js', symbol: 'commandJournal'},
  'accounting.journal.update': {module: 'screens.js', symbol: 'commandJournalUpdate'},
  'accounting.journal.cancel': {module: 'screens.js', symbol: 'commandJournalCancel'},
  'accounting.journal.delete': {module: 'screens.js', symbol: 'commandJournalDelete'},
  'accounting.journal.duplicate': {module: 'screens.js', symbol: 'commandJournalDuplicate'},
  'payments.receipt.allocate': {module: 'screens.js', symbol: 'commandPayment'},
  'payments.payment.allocate': {module: 'screens.js', symbol: 'commandPayment'},
  'payments.credit.allocate': {module: 'screens.js', symbol: 'commandCreditApply'},
  'payments.advance.create': {module: 'screens.js', symbol: 'commandAdvanceCreate'},
  'payments.advance.apply': {module: 'screens.js', symbol: 'commandAdvanceApply'},
  'inventory.issue': {module: 'inventory.js', symbol: 'commandStockIssue'},
  'inventory.receipt': {module: 'inventory.js', symbol: 'commandStockReceipt'},
  'inventory.revalue': {module: 'inventory.js', symbol: 'commandStockRevalue'},
  'inventory.transfer': {module: 'inventory.js', symbol: 'commandStockTransfer'},
  'wip.cost.accumulate': {module: 'wip.js', symbol: 'commandWipCost'},
  'wip.release': {module: 'wip.js', symbol: 'commandWipRelease'},
  'manufacturing.order.create': {module: 'manufacturing.js', symbol: 'commandWorkOrder'},
  'payroll.run.create': {module: 'hrm.js', symbol: 'commandPayrollRun'},
  'tax.entry.prepare': {module: 'screens.js', symbol: 'commandTaxEntry'},
  'assets.acquire': {module: 'assets.js', symbol: 'commandAssetAcquire'},
  'assets.depreciation.run': {module: 'assets.js', symbol: 'commandDepreciationRun'},
  'master.party.upsert': {module: 'screens.js', symbol: 'commandPartyUpsert'},
  'master.item.upsert': {module: 'screens.js', symbol: 'commandItemUpsert'},
  'sales.quote.create': {module: 'orders.js', symbol: 'commandQuote'},
  'sales.order.create': {module: 'orders.js', symbol: 'commandSalesOrder'},
  'purchasing.order.create': {module: 'orders.js', symbol: 'commandPurchaseOrder'},
  'sales.return.create': {module: 'screens.js', symbol: 'commandReturn'},
  'purchasing.return.create': {module: 'screens.js', symbol: 'commandReturn'},
  'pos.sale.complete': {module: 'screens.js', symbol: 'commandPosSale'},
  'pos.return.create': {module: 'screens.js', symbol: 'commandPosReturn'},
  'pos.sale.abort': {module: 'screens.js', symbol: 'commandPosAbort'},
  'document.submit': {module: 'screens.js', symbol: 'commandDocumentSubmit'},
  'document.cancel': {module: 'screens.js', symbol: 'commandCancel'},
  'document.delete': {module: 'screens.js', symbol: 'commandDocumentDelete'},
  'sales.order.invoice.create': {module: 'screens.js', symbol: 'commandOrderInvoice'},
  'print.template.save': {module: 'screens.js', symbol: 'commandPrintSave'},
  'import.commit': {module: 'import.js', symbol: 'commandImportCommit'},
  'settings.update': {module: 'screens.js', symbol: 'commandSettingsUpdate'},
  'access.role.save': {module: 'screens.js', symbol: 'commandAccessRoleSave'},
  'access.user.save': {module: 'screens.js', symbol: 'commandAccessUserSave'},
  'access.admin.delegate': {module: 'screens.js', symbol: 'commandAccessAdminDelegate'},
  'document.reverse': {module: 'screens.js', symbol: 'commandReverse'},
  'approval.decide': {module: 'screens.js', symbol: 'commandApproval'},
  'communication.send': {module: 'communications.js', symbol: 'commandCommunication'},
  'report.read': {module: 'screens.js', symbol: 'commandReport'},
  'search.read': {module: 'screens.js', symbol: 'commandSearch'},
};

// UI operations that are still direct entry points. Registered canonical
// commands cover the same business effect where a command id is present.
const directOperations = [
  {id: 'import.validate', domain: 'import', purpose: 'Validate CSV mapping, rows, references, dates and duplicate signature', module: 'import-store.js', symbol: 'validateImport', canonical: '', status: 'direct-read-preview', effects: 'No mutation; retained attempt evidence is separate', consumers: ['import.js']},
  {id: 'import.commit.ui', domain: 'import', purpose: 'Commit one numbered all-or-nothing import batch', module: 'import-store.js', symbol: 'commitImport', canonical: 'import.commit', status: 'direct-covered', effects: 'Batch, created records, atomic rows', consumers: ['import.js']},
  {id: 'accounting.journal.update.ui', domain: 'accounting', purpose: 'Edit a draft journal before posting', module: 'screens.js', symbol: 'updateJournalDoc', canonical: 'accounting.journal.update', status: 'direct-covered', effects: 'Draft lines and narrative only', consumers: ['screens.js']},
  {id: 'accounting.journal.cancel.ui', domain: 'accounting', purpose: 'Cancel an eligible posted journal', module: 'screens.js', symbol: 'cancelJournalDoc', canonical: 'accounting.journal.cancel', status: 'direct-covered', effects: 'Dated cancellation and no effective ledger effect', consumers: ['screens.js']},
  {id: 'accounting.journal.delete.ui', domain: 'accounting', purpose: 'Logically delete a cancelled journal', module: 'screens.js', symbol: 'deleteJournalDoc', canonical: 'accounting.journal.delete', status: 'direct-covered', effects: 'Retained identity, hidden from ordinary surfaces', consumers: ['screens.js']},
  {id: 'accounting.journal.duplicate.ui', domain: 'accounting', purpose: 'Duplicate a journal into a draft', module: 'screens.js', symbol: 'duplicateJournalDoc', canonical: 'accounting.journal.duplicate', status: 'direct-covered', effects: 'New draft only', consumers: ['screens.js']},
  {id: 'accounting.journal.reverse.ui', domain: 'accounting', purpose: 'Prepare a linked opposing reversal draft', module: 'screens.js', symbol: 'reverseJournalDoc', canonical: 'document.reverse', status: 'direct-covered', effects: 'Draft reversal with no effect until posted', consumers: ['screens.js']},
  {id: 'approval.request', domain: 'approvals', purpose: 'Submit or resubmit a document for approval', module: 'screens.js', symbol: 'approvalRequest', canonical: 'document.submit', status: 'direct-covered', effects: 'Approval request, version and submitted state', consumers: ['screens.js']},
  {id: 'approval.decide.ui', domain: 'approvals', purpose: 'Decide an approval request from the approval register', module: 'screens.js', symbol: 'decideApprovalRequest', canonical: 'approval.decide', status: 'direct-covered', effects: 'Decision, posting state, audit and document state', consumers: ['screens.js']},
  {id: 'document.delete.ui', domain: 'documents', purpose: 'Logically delete a cancelled invoice or bill', module: 'screens.js', symbol: 'deleteInvoice', canonical: 'document.delete', status: 'direct-covered', effects: 'Retained identity; excluded from ordinary registers', consumers: ['screens.js']},
  {id: 'document.submit.ui', domain: 'documents', purpose: 'Submit an invoice or bill for approval', module: 'screens.js', symbol: 'approvalRequest', canonical: 'document.submit', status: 'direct-covered', effects: 'Pending state and approval request', consumers: ['screens.js']},
  {id: 'pos.checkout.ui', domain: 'pos', purpose: 'Complete a POS sale from the checkout surface', module: 'screens.js', symbol: 'addPosSale', canonical: 'pos.sale.complete', status: 'direct-covered', effects: 'Invoice, stock, receipt, commission and audit', consumers: ['pos.js']},
  {id: 'pos.return.ui', domain: 'pos', purpose: 'Create a line-based POS return from the return surface', module: 'screens.js', symbol: 'addPosReturn', canonical: 'pos.return.create', status: 'direct-covered', effects: 'Credit note, stock return, refund and audit', consumers: ['pos.js']},
  {id: 'pos.abort.ui', domain: 'pos', purpose: 'Abort an incomplete POS attempt', module: 'screens.js', symbol: 'abortPosSale', canonical: 'pos.sale.abort', status: 'direct-covered', effects: 'Logical deletion only before a completed sale', consumers: ['pos.js']},
  {id: 'order.convert.invoice', domain: 'selling', purpose: 'Create a draft invoice from a confirmed order', module: 'screens.js', symbol: 'addInvoiceFromOrder', canonical: 'sales.order.invoice.create', status: 'direct-covered', effects: 'Draft invoice and source-order link', consumers: ['orders.js']},
  {id: 'settings.save.ui', domain: 'settings', purpose: 'Save bounded business configuration through typed settings commands', module: 'screens.js', symbol: 'bindSettingsView', canonical: 'settings.update', status: 'direct-covered', effects: 'Settings state, effective policy, audit', consumers: ['screens.js']},
  {id: 'access.user.save.ui', domain: 'access', purpose: 'Maintain users, roles, scopes and restrictions', module: 'access-store.js', symbol: 'saveUser', canonical: 'access.user.save', status: 'direct-covered', effects: 'Access configuration and audit', consumers: ['access.js', 'screens.js']},
  {id: 'access.role.save.ui', domain: 'access', purpose: 'Maintain role grants, restrictions and limits', module: 'access-store.js', symbol: 'saveRole', canonical: 'access.role.save', status: 'direct-covered', effects: 'Role definition and audit', consumers: ['access.js', 'screens.js']},
  {id: 'access.admin.delegate.ui', domain: 'access', purpose: 'Delegate administrative capabilities', module: 'access-store.js', symbol: 'delegateAdmin', canonical: 'access.admin.delegate', status: 'direct-covered', effects: 'Delegation history and audit', consumers: ['access.js', 'screens.js']},
  {id: 'print.save', domain: 'print', purpose: 'Create or version a print template', module: 'print-engine.js', symbol: 'savePrintFormat', canonical: 'print.template.save', status: 'direct-covered', effects: 'Template version and audit', consumers: ['print-engine.js', 'screens.js']},
];

const files = readdirSync(UI_DIR).filter((name) => name.endsWith('.js'));
const tests = readdirSync(TEST_DIR).filter((name) => name.endsWith('.test.mjs'));
const testText = new Map(tests.map((name) => [name, read(`${TEST_DIR}/${name}`)]));
const uiText = new Map(files.map((name) => [name, read(`${UI_DIR}/${name}`)]));
const allTestText = [...testText.values()].join('\n');

function references(id) {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(escaped, 'g');
  const ui = files.filter((name) => pattern.test(uiText.get(name) || ''));
  pattern.lastIndex = 0;
  const testRefs = tests.filter((name) => pattern.test(testText.get(name) || ''));
  return {ui, tests: testRefs};
}

function operationFor(definition) {
  const implementation = implementations[definition.id] || {module: '', symbol: ''};
  const refs = references(definition.id);
  return {
    id: definition.id,
    kind: definition.readOnly ? 'read' : 'command',
    domain: definition.id.split('.')[0],
    purpose: definition.summary,
    version: definition.version,
    product: definition.product,
    permission: definition.permission,
    readOnly: Boolean(definition.readOnly),
    canonical: implementation,
    payloadFields: Object.keys(definition.payload || {}),
    resources: definition.resources || {},
    fields: definition.fields || [],
    consumers: refs.ui,
    tests: refs.tests,
    status: implementation.symbol ? 'canonical' : 'unmapped',
  };
}

const commands = COMMAND_DEFINITIONS.map(operationFor);
const direct = directOperations.map((operation) => {
  const refs = references(operation.id);
  const source = uiText.get(operation.module) || '';
  return {...operation, sourcePresent: source.includes(operation.symbol), consumers: [...new Set([...operation.consumers, ...refs.ui])], tests: refs.tests};
});
const pageEntries = Object.entries(PAGE_MAP).flatMap(([module, pages]) => pages.map(([tab, label, specification, state]) => ({module, tab, label, specification, state})));
const gaps = [
  ...commands.filter((operation) => operation.status !== 'canonical').map((operation) => ({id: operation.id, kind: 'command', reason: 'No canonical adapter mapping is declared in the operation matrix tool.'})),
  ...direct.filter((operation) => !operation.sourcePresent).map((operation) => ({id: operation.id, kind: 'ui-operation', reason: `Declared source symbol ${operation.symbol} was not found in ${operation.module}.`})),
  ...direct.filter((operation) => ['direct-unregistered'].includes(operation.status)).map((operation) => ({id: operation.id, kind: 'ui-operation', status: operation.status, reason: 'Direct UI mutation is not yet exposed through the versioned command catalogue.'})),
];
const revision = (() => { try { return execFileSync('git', ['rev-parse', 'HEAD'], {encoding: 'utf8'}).trim(); } catch { return ''; } })();
const result = {
  version: 1,
  generatedAt: new Date().toISOString(),
  sourceRevision: revision,
  counts: {
    definitions: COMMAND_DEFINITIONS.length,
    commands: commands.filter((operation) => operation.kind === 'command').length,
    reads: commands.filter((operation) => operation.kind === 'read').length,
    directOperations: direct.length,
    pages: pageEntries.length,
    builtPages: pageEntries.filter((page) => page.state === 'built').length,
    gaps: gaps.length,
  },
  operations: [...commands, ...direct],
  pages: pageEntries,
  gaps,
};
mkdirSync(OUT, {recursive: true});
writeFileSync(`${OUT}/core-operation-matrix.json`, JSON.stringify(result, null, 2) + '\n');
const lines = [];
lines.push('# SAVEN Core operation matrix — generated inventory');
lines.push('');
lines.push(`Source revision: \`${revision || 'working tree'}\``);
lines.push(`Definitions: ${result.counts.definitions} · commands: ${result.counts.commands} · reads: ${result.counts.reads} · direct UI operations: ${result.counts.directOperations} · pages: ${result.counts.pages} (${result.counts.builtPages} built) · gaps: ${result.counts.gaps}`);
lines.push('');
lines.push('| Operation | Kind | Status | Canonical implementation | UI consumers | Tests |');
lines.push('|---|---|---|---|---|---|');
for (const operation of result.operations) {
  lines.push(`| \`${operation.id}\` | ${operation.kind} | ${operation.status || 'canonical'} | ${operation.canonical?.module ? `${operation.canonical.module} · ${operation.canonical.symbol}` : '—'} | ${(operation.consumers || []).join(', ') || '—'} | ${(operation.tests || []).length} |`);
}
lines.push('');
lines.push('## Gaps');
lines.push('');
for (const gap of gaps) lines.push(`- \`${gap.id}\` — ${gap.reason}`);
if (!gaps.length) lines.push('- None.');
writeFileSync(`${OUT}/core-operation-matrix.md`, lines.join('\n') + '\n');
console.log(JSON.stringify(result.counts, null, 2));
if (CHECK) {
  if (commands.some((operation) => operation.status !== 'canonical')) process.exitCode = 1;
  if (direct.some((operation) => !operation.sourcePresent)) process.exitCode = 1;
  if (!pageEntries.length) process.exitCode = 1;
  if (gaps.length) process.exitCode = 1;
}
