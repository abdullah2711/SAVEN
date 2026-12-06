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
  const find = (text) => String(text).split('\n').flatMap((line, index) => pattern.test(line) ? [index + 1] : []);
  const ui = files.filter((name) => pattern.test(uiText.get(name) || '')).map((file) => ({file, lines: find(uiText.get(file))}));
  pattern.lastIndex = 0;
  const testRefs = tests.filter((name) => pattern.test(testText.get(name) || '')).map((file) => ({file, lines: find(testText.get(file))}));
  return {ui, tests: testRefs};
}

const DOMAIN_CONTRACTS = {
  accounting: {effects: 'Draft or posted journal, ledger effect, audit and outbox; no parallel ledger.', transitions: ['draft', 'pending', 'posted', 'cancelled', 'deleted'], dependencies: 'Accounts, period, dimensions, source journal and reversal capacity.', snapshots: 'Posting lines, accounting policy, actor and effective date.', correction: 'Draft edit; posted cancellation/reversal; logical deletion after cancellation.', print: 'Internal journal voucher and audit register.'},
  payments: {effects: 'Cash/bank movement, party control, settlement/credit event, audit and outbox.', transitions: ['posted', 'cancelled', 'deleted'], dependencies: 'Party, document, source date, target balance, subsequent settlement and credit capacity.', snapshots: 'Tender, allocation, control account and source identity.', correction: 'Cancel with retained allocations; release and reallocate with dated effects.', print: 'Receipt/payment voucher and settlement register.'},
  inventory: {effects: 'Stock movement, cost layer/value, control journal, audit and outbox.', transitions: ['posted', 'cancelled'], dependencies: 'Item/warehouse, batch/serial, period, availability, later stream timeline and valuation policy.', snapshots: 'Quantity/value precision, costing policy, accounts and source line.', correction: 'Cancellation snapshot and bounded stream recalculation; no negative unintended value.', print: 'GRN, delivery, transfer, adjustment, count and valuation documents.'},
  wip: {effects: 'WIP cost/release, operational output/asset, control journal, audit and outbox.', transitions: ['posted', 'reversed', 'corrected'], dependencies: 'Source line capacity, WIP balance, later releases, output stock/asset and depreciation.', snapshots: 'Requested versus carrying cost, source line, destination and policy.', correction: 'Dated reversal/correction; full release follows a corrected input cost.', print: 'WIP cost/accumulation and release vouchers.'},
  manufacturing: {effects: 'Work order, material/output movements, WIP and costing effects.', transitions: ['draft', 'released', 'completed', 'cancelled'], dependencies: 'BOM, work centre, stock availability, WIP and output valuation.', snapshots: 'BOM/work-order version and source quantities.', correction: 'Governed cancellation/correction with retained production history.', print: 'Work order, BOM, material consumption and production documents.'},
  payroll: {effects: 'Payroll draft/run, liabilities, payslip and remittance evidence.', transitions: ['draft', 'pending', 'approved', 'paid', 'cancelled'], dependencies: 'Period uniqueness, employee/contract, attendance/leave, benefits and authority.', snapshots: 'Compensation version, calculation inputs and accounts.', correction: 'Corrective/supplementary run; paid evidence retained.', print: 'Payslip, payroll register and remittance.'},
  tax: {effects: 'Tax adjustment/closing, control account and authority register; no duplicate revenue.', transitions: ['draft', 'pending', 'posted', 'cancelled'], dependencies: 'Authority, period, tax rule snapshot, offset account and approval.', snapshots: 'Rule/rate, base, authority, account and effective date.', correction: 'Dated adjustment/reversal; historical control accounts retained.', print: 'Tax register, reconciliation and simulated statutory format.'},
  assets: {effects: 'Asset register/movement, acquisition/depreciation/impairment journal and audit.', transitions: ['draft', 'posted', 'disposed', 'cancelled'], dependencies: 'Period, in-service date, component life/method, source cost and prior depreciation.', snapshots: 'Cost components, policy, dates and source relationship.', correction: 'Linked movement/correction and dependent depreciation.', print: 'Asset acquisition, movement, disposal, register and depreciation schedule.'},
  master: {effects: 'Master record, version/audit and downstream defaults.', transitions: ['active', 'inactive', 'archived'], dependencies: 'Duplicate identity, protected fields, resource scope and historical use.', snapshots: 'Master version and effective configuration.', correction: 'Versioned update; historical postings unchanged.', print: 'Master register export.'},
  sales: {effects: 'Quotation/order/invoice draft or posted document, revenue/tax/receivable and stock links.', transitions: ['draft', 'pending', 'posted', 'cancelled'], dependencies: 'Party, item, price authority, order/source, period, tax/discount policy and stock if applicable.', snapshots: 'Lines, tax/discount, posting lines and issued identity.', correction: 'Approval, cancellation, linked returns/credit notes and reversal; no posted edit.', print: 'Quotation, order, invoice, delivery and statement.'},
  purchasing: {effects: 'RFQ/order/bill, expense/inventory/GRNI, payable and tax effects.', transitions: ['draft', 'pending', 'posted', 'cancelled'], dependencies: 'Supplier, item, duplicate reference, period, tax and stock/GRNI policy.', snapshots: 'Lines, tax/discount, posting lines and source order.', correction: 'Cancellation, return/credit note and governed reverse.', print: 'RFQ, order, bill, GRN and supplier statement.'},
  pos: {effects: 'Sale/return, stock, receipt/refund, commission, till/session and audit.', transitions: ['completed', 'returned', 'refunded', 'credited', 'aborted'], dependencies: 'Profile, till, operator, location, warehouse, tender/change and original sale lines.', snapshots: 'Tender settlement, discount authority, original price/tax/cost and issued identity.', correction: 'Line-based return/refund or governed sale cancellation; no abort of completed sale.', print: '80 mm receipt and statutory simulated receipt.'},
  document: {effects: 'Document state, approval/settlement/stock links and audit.', transitions: ['draft', 'pending', 'posted', 'cancelled', 'deleted'], dependencies: 'Source state, linked returns/payments/stock/advances and period.', snapshots: 'Source identity, state and correction reason.', correction: 'Cancel then logical delete; reversal only where an accounting effect exists.', print: 'The applicable source document.'},
  approval: {effects: 'Approval request/decision, document state and audit; posting only on final approval.', transitions: ['pending', 'approved', 'returned', 'rejected', 'cancelled'], dependencies: 'Assigned approver, self-approval policy, limit, source state and stage.', snapshots: 'Requester, reviewer, remarks, stage and version.', correction: 'Return/reject/resubmit with retained history; no silent overwrite.', print: 'Approval evidence/register.'},
  communication: {effects: 'Communication/consent record and simulated delivery status.', transitions: ['queued', 'delivered', 'failed', 'denied'], dependencies: 'Consent, channel configuration, party/document scope and authority.', snapshots: 'Template, recipient, body and provider result.', correction: 'Retained delivery evidence; resend creates a new attempt.', print: 'Communication log export.'},
  report: {effects: 'Read-only projection from committed evidence.', transitions: [], dependencies: 'Authorization, as-of/period, filters and resource scope.', snapshots: 'Applied dates, filters, row/total counts and source links.', correction: 'No mutation; restatement uses effective-dated documents.', print: 'Standalone report rendering and CSV export.'},
  search: {effects: 'Read-only authorized result set.', transitions: [], dependencies: 'Identity, resource scope, exact-first ranking and limits.', snapshots: 'Query, filters, result count and source links.', correction: 'No mutation.', print: 'Record-level print from the destination, not search results.'},
  import: {effects: 'Validated batch, row results, created references, audit and all-or-nothing apply.', transitions: ['validated', 'completed', 'rejected'], dependencies: 'Template/mapping, references, duplicate signature, period and master/opening policy.', snapshots: 'Source file/signature, mapping, row errors and created references.', correction: 'Revalidate/reject; completed batch retained; no partial apply.', print: 'Import batch/evidence export.'},
  settings: {effects: 'Versioned setting change, audit and effective policy.', transitions: ['active', 'superseded'], dependencies: 'Section/key whitelist, current/historical use and authority.', snapshots: 'Before/after values, actor, reason and effective date.', correction: 'Superseding version; posted documents retain captured settings.', print: 'Settings register/export.'},
  access: {effects: 'Role/user/scope/delegation change, audit and effective access.', transitions: ['active', 'invited', 'disabled', 'revoked'], dependencies: 'Protected owner, one active owner, admin delegation, scope and field restrictions.', snapshots: 'Before/after grants, actor and reason.', correction: 'Versioned access change/history; denial evidence retained.', print: 'Access register/export.'},
  print: {effects: 'Versioned print format/rendering policy and retained output evidence.', transitions: ['draft', 'active', 'archived'], dependencies: 'Document type, audience, paper/format version and authority.', snapshots: 'Format version, body/snapshot hash, identity mode and actor.', correction: 'New version; historical reprint retains issued identity or labels reissue.', print: 'Standalone A4/A5/80 mm output.'}
};

function operationFor(definition) {
  const implementation = implementations[definition.id] || {module: '', symbol: ''};
  const refs = references(definition.id);
  const domain = definition.id.split('.')[0];
  const contract = DOMAIN_CONTRACTS[domain] || DOMAIN_CONTRACTS.document;
  const resourceKeys = (definition.resources && Object.keys(definition.resources).length) ? definition.resources : Object.fromEntries(Object.keys(definition.payload || {}).filter((key) => ['party','item','warehouse','project','location','cashAccount','assetCode','employee','costObject','customer','supplier'].includes(key)).map((key) => [key, definition.payload[key]?.type || 'string']));
  const [module, page, action] = String(definition.permission || '').split('.');
  return {
    id: definition.id,
    kind: definition.readOnly ? 'read' : 'command',
    domain,
    purpose: definition.summary,
    version: definition.version,
    product: definition.product,
    inputSchema: definition.payload || {},
    outputSchema: {type: 'object', required: ['ok', 'status', 'documents', 'totals'], properties: {ok: 'boolean', status: 'stable command status', documents: 'typed links and states', totals: 'typed money/quantity totals', message: 'operator-facing message', correlationId: 'correlation identity', idempotencyKey: 'retained idempotency identity'}},
    authorization: {permission: definition.permission, module, page, action, resourceScope: resourceKeys, fieldRestrictions: definition.fields || [], limit: 'Authoritative amount rechecked against the evaluated principal.'},
    approval: definition.readOnly ? 'Not applicable' : 'Workflow/state is rechecked before execution; final posting uses the shared approval path where configured.',
    readOnly: Boolean(definition.readOnly),
    canonical: implementation,
    payloadFields: Object.keys(definition.payload || {}),
    resources: resourceKeys,
    fields: definition.fields || [],
    effects: contract.effects,
    stateTransitions: contract.transitions,
    dependencies: contract.dependencies,
    snapshots: contract.snapshots,
    effectiveDateSemantics: 'Business date drives period, chronology, availability and as-at projections; recorded time is retained separately.',
    correction: contract.correction,
    reads: definition.readOnly ? {asOf: 'explicit', period: 'explicit', filters: 'validated', sorting: 'declared', paging: 'limit/cursor', totals: 'filtered and total counts returned'} : null,
    printExport: contract.print,
    backend: {transaction: 'One bounded PostgreSQL transaction per command.', idempotency: 'Unique (actor,business,command,key); replay after authority check.', locking: 'Document/stream/allocation rows in deterministic order.', outbox: 'Durable outbox/inbox; browser fixture is evidence only.'},
    consumers: refs.ui.map((entry) => entry.file),
    consumerEvidence: refs.ui,
    tests: refs.tests.map((entry) => entry.file),
    testEvidence: refs.tests,
    status: implementation.symbol ? 'canonical' : 'unmapped',
  };
}

const commands = COMMAND_DEFINITIONS.map(operationFor);
const direct = directOperations.map((operation) => {
  const refs = references(operation.id);
  const source = uiText.get(operation.module) || '';
  return {kind: operation.status === 'direct-read-preview' ? 'ui-read' : 'ui-mutation', ...operation, sourcePresent: source.includes(operation.symbol), consumers: [...new Set([...operation.consumers, ...refs.ui.map((entry) => entry.file)])], consumerEvidence: refs.ui, tests: refs.tests.map((entry) => entry.file), testEvidence: refs.tests};
});
const pageEntries = Object.entries(PAGE_MAP).flatMap(([module, pages]) => pages.map(([tab, label, specification, state]) => ({
  id: `page:${module}.${tab}`,
  module,
  tab,
  label,
  specification,
  state,
  kind: state === 'built' ? 'page-read' : 'page-destination',
  authorization: {module, page: tab, actions: state === 'built' ? ['view', 'print', 'export'] : []},
  status: state === 'built' ? 'built-reference-surface' : state,
})));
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
    pageReadSurfaces: pageEntries.filter((page) => page.kind === 'page-read').length,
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
