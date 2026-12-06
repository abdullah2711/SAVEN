// Canonical business-command acceptance. These tests exercise the actual Core
// adapters and verify business outcomes, idempotency, authority and failure
// rollback rather than only successful page rendering.
import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createScreens, INVOICES} from '../docs/design/save/ui/screens.js';
import {chart, PARTIES, ITEMS} from '../docs/design/save/ui/accounting-model.js';
import {setCurrentUser} from '../docs/design/save/ui/access-store.js';
import {createCoreCommandService, commandEnvelope} from '../docs/design/save/ui/core-command-service.js';
import {COMMAND_BY_ID, buildPayloadFromMapping, validateCommandPayload, resetCommandState, commandAudit, businessStateFingerprint, commandIdempotencySize} from '../docs/design/save/ui/business-commands.js';
import * as inventory from '../docs/design/save/ui/inventory.js';
import * as wip from '../docs/design/save/ui/wip.js';
import * as assets from '../docs/design/save/ui/assets.js';
import * as orders from '../docs/design/save/ui/orders.js';
import * as manufacturing from '../docs/design/save/ui/manufacturing.js';
import * as hrm from '../docs/design/save/ui/hrm.js';
import * as importModule from '../docs/design/save/ui/import.js';
import {commandCommunication, COMM_LOG} from '../docs/design/save/ui/communications.js';
import * as studio from '../docs/design/save/ui/studio-model.js';

const screens = createScreens({
  getCompany: () => 'Northstar Trading',
  range: () => ({from: '2026-11-01', to: '2026-11-30'}),
  navigate: () => {},
  notify: () => {},
  accounts: () => chart,
  trialView: () => '',
});

const adapterMap = {
  ...(screens.commands || {}),
  'inventory.receipt': inventory.commandStockReceipt,
  'inventory.issue': inventory.commandStockIssue,
  'inventory.transfer': inventory.commandStockTransfer,
  'inventory.revalue': inventory.commandStockRevalue,
  'wip.cost.accumulate': wip.commandWipCost,
  'wip.release': wip.commandWipRelease,
  'assets.acquire': assets.commandAssetAcquire,
  'assets.depreciation.run': assets.commandDepreciationRun,
  'sales.quote.create': orders.commandQuote,
  'sales.order.create': orders.commandSalesOrder,
  'purchasing.order.create': orders.commandPurchaseOrder,
  'manufacturing.order.create': manufacturing.commandWorkOrder,
  'payroll.run.create': hrm.commandPayrollRun,
  'communication.send': commandCommunication,
  'import.commit': importModule.commandImportCommit,
};
const service = createCoreCommandService(adapterMap);


function postInvoice(id, kind = 'sales') {
  const invoice = INVOICES.find((row) => row.id === id);
  assert.ok(invoice, `Invoice ${id} was not created`);
  setCurrentUser('u-bookkeeper');
  const request = screens.approvalRequest(invoice, kind);
  assert.ok(request, `Approval request for ${id} was not created`);
  setCurrentUser('u-owner');
  const decision = screens.decideApprovalRequest({requestId: request.id, action: 'approve', remarks: 'Genuine approval workflow'});
  assert.equal(decision.ok, true, decision.reason);
  assert.equal(invoice.state, 'posted');
  return request;
}
const base = {businessId: 'BIZ-NORTH', identityId: 'u-owner', membershipId: 'MEM-001', source: {type: 'test'}};
let seq = 0;
function env(command, payload, extra = {}) {
  seq += 1;
  return commandEnvelope({...base, command, payload, idempotencyKey: `${command}-${seq}`, correlationId: `COR-${seq}`, ...extra});
}
function run(command, payload, extra = {}) {
  const envelope = env(command, payload, extra);
  const preview = service.previewEnvelope(envelope);
  if (!preview.ok) return {ok: false, preview, result: {ok: false, reason: preview.reason || (preview.blockers || []).join(' '), documents: []}};
  return {ok: true, preview, result: service.executeEnvelope({...envelope, expectedPreview: preview.previewVersion}), envelope};
}

test('command definitions and typed payload validation reject missing or unknown fields', () => {
  assert.ok(Object.keys(COMMAND_BY_ID).length >= 20);
  const valid = validateCommandPayload('sales.invoice.create', {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 1, price: 100}]});
  assert.equal(valid.ok, true, valid.errors.join(' '));
  const missing = validateCommandPayload('sales.invoice.create', {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', lines: []});
  assert.equal(missing.ok, false);
  assert.ok(missing.errors.some((x) => x.includes('lines')));
});

test('a mapped sales invoice creates a draft with source attribution, no posting, and an idempotent replay', () => {
  resetCommandState();
  const app = studio.appById('APP-SCHOOL');
  const installation = studio.installationById('INST-102');
  const command = app.coreCommands[0];
  const record = studio.recordsFor(installation, 'ENT-SCHOOL-FEEBILL').find((r) => r.id === 'FEE-002');
  const payload = buildPayloadFromMapping(COMMAND_BY_ID[command.command], command.mapping, record, app, installation);
  assert.equal(payload.party, 'Farah Siddiqui');
  assert.equal(payload.due, '2026-12-10');
  assert.equal(payload.lines[0].price, 17500);
  const envelope = commandEnvelope({...base, command: command.command, payload, source: {type: 'studio', applicationId: app.id, installationId: installation.id, recordId: record.id, commandId: command.id}, idempotencyKey: 'school-same-key', correlationId: 'SCHOOL-1'});
  const preview = service.previewEnvelope(envelope);
  assert.equal(preview.ok, true, preview.reason);
  assert.equal(preview.totals.net, 17500);
  assert.equal(preview.totals.tax, 0);
  assert.equal(preview.totals.gross, 17500);
  assert.equal(preview.totals.discount, 0);
  const first = service.executeEnvelope({...envelope, expectedPreview: preview.previewVersion});
  assert.equal(first.ok, true, first.reason);
  assert.equal(first.status, 'draft');
  const invoice = INVOICES.find((x) => x.id === first.documents[0].id);
  assert.ok(invoice);
  assert.equal(invoice.state, 'draft');
  assert.equal(invoice.sourceAttribution.recordId, record.id);
  assert.equal(invoice.sourceAttribution.applicationId, app.id);
  assert.equal(first.documents[0].state, 'draft');
  const retry = service.executeEnvelope({...envelope, expectedPreview: preview.previewVersion});
  assert.equal(retry.ok, true);
  assert.equal(retry.replayed, true);
  assert.equal(retry.documents[0].id, first.documents[0].id);
  assert.equal(INVOICES.filter((x) => x.id === first.documents[0].id).length, 1);
});

test('a reused idempotency key with a different payload is refused', () => {
  const envelope = env('accounting.journal.prepare', {date: '2026-11-30', narrative: 'Key conflict A', lines: [{account: '503002', debit: 10, credit: 0}, {account: '201001', debit: 0, credit: 10}]}, {idempotencyKey: 'fixed-key'});
  const preview = service.previewEnvelope(envelope);
  const first = service.executeEnvelope({...envelope, expectedPreview: preview.previewVersion});
  assert.equal(first.ok, true, first.reason);
  const conflicting = {...envelope, payload: {...envelope.payload, narrative: 'Key conflict B'}};
  const second = service.executeEnvelope({...conflicting, expectedPreview: preview.previewVersion});
  assert.equal(second.ok, false);
  assert.equal(second.status, 'conflict');
});

test('invoice validation refuses unknown parties, negative lines and credit-limit breaches', () => {
  assert.equal(run('sales.invoice.create', {party: 'Missing Customer', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 1, price: 100}]}).result.ok, false);
  assert.equal(run('sales.invoice.create', {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 1, price: -10}]}).result.ok, false);
  assert.equal(run('sales.invoice.create', {party: 'Linden Design', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 1, price: 99999999}]}).result.ok, false);
});

test('a journal must balance and uses the same account, period and party checks as Core', () => {
  const unbalanced = run('accounting.journal.prepare', {date: '2026-11-30', narrative: 'Unbalanced', lines: [{account: '503002', debit: 10, credit: 0}, {account: '201001', debit: 0, credit: 9}]});
  assert.equal(unbalanced.ok, false);
  assert.ok(unbalanced.preview.blockers.some((x) => x.includes('not balanced')));
  const badAccount = run('accounting.journal.prepare', {date: '2026-11-30', narrative: 'Bad account', lines: [{account: '999999', debit: 10, credit: 0}, {account: '201001', debit: 0, credit: 10}]});
  assert.equal(badAccount.result.ok, false);
  const good = run('accounting.journal.prepare', {date: '2026-11-30', narrative: 'Lease interest', lines: [{account: '503002', debit: 66000, credit: 0}, {account: '201001', debit: 0, credit: 66000}]});
  assert.equal(good.result.ok, true, good.result.reason);
  assert.equal(good.result.status, 'draft');
});

test('receipt and payment commands allocate to open posted documents and refuse drafts or over-allocation', () => {
  const invoiceResponse = run('sales.invoice.create', {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 1, price: 1000}]});
  const id = invoiceResponse.result.documents[0].id;
  const draftPayment = run('payments.receipt.allocate', {party: 'Atlas Studio', date: '2026-11-30', cashAccount: 'CB-0001', allocations: [{document: id, amount: 100}]});
  assert.equal(draftPayment.result.ok, false);
  const invoice = INVOICES.find((x) => x.id === id);
  postInvoice(invoice.id, 'sales');
  const over = run('payments.receipt.allocate', {party: 'Atlas Studio', date: '2026-11-30', cashAccount: 'CB-0001', allocations: [{document: id, amount: 2000}]});
  assert.equal(over.result.ok, false);
  const splitOver = run('payments.receipt.allocate', {party: 'Atlas Studio', date: '2026-11-30', cashAccount: 'CB-0001', allocations: [{document: id, amount: 600}, {document: id, amount: 600}]});
  assert.equal(splitOver.result.ok, false, 'collective allocations must not exceed the document balance');
  assert.match(splitOver.result.reason, /Allocations totalling/);
  const receipt = run('payments.receipt.allocate', {party: 'Atlas Studio', date: '2026-11-30', cashAccount: 'CB-0001', allocations: [{document: id, amount: 400}]});
  assert.equal(receipt.result.ok, true, receipt.result.reason);
  assert.equal(receipt.result.status, 'posted');
  assert.equal(receipt.result.totals.amount, 400);
  const bill = run('purchasing.bill.create', {party: 'Willow Supplies', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'ITM-PACK', qty: 5, price: 20}]});
  const billId = bill.result.documents[0].id;
  postInvoice(billId, 'purchase');
  const payment = run('payments.payment.allocate', {party: 'Willow Supplies', date: '2026-11-30', cashAccount: 'CB-0001', allocations: [{document: billId, amount: 100}]});
  assert.equal(payment.result.ok, true, payment.result.reason);
});

test('inventory receipt, issue and transfer create balanced movements under the valuation policy', () => {
  const receipt = run('inventory.receipt', {item: 'ITM-PACK', warehouse: 'WH-KHI', qty: 10, unitCost: 12, date: '2026-11-30', reference: 'CMD-RCPT-1'});
  assert.equal(receipt.result.ok, true, receipt.result.reason);
  assert.equal(receipt.result.totals.value, 120);
  const issue = run('inventory.issue', {item: 'ITM-PACK', warehouse: 'WH-KHI', qty: 3, date: '2026-11-30', reference: 'CMD-ISSUE-1', reason: 'Command issue'});
  assert.equal(issue.result.ok, true, issue.result.reason);
  assert.ok(issue.result.documents.length >= 1);
  const transfer = run('inventory.transfer', {item: 'ITM-PACK', fromWarehouse: 'WH-KHI', toWarehouse: 'WH-OUT', qty: 2, date: '2026-11-30', reference: 'CMD-TRANSFER-1'});
  assert.equal(transfer.result.ok, true, transfer.result.reason);
  assert.equal(transfer.result.documents.length, 2);
  const overIssue = run('inventory.issue', {item: 'ITM-PACK', warehouse: 'WH-OUT', qty: 999999, date: '2026-11-30', reference: 'CMD-ISSUE-OVER'});
  assert.equal(overIssue.result.ok, false);
  const cancelled = run('document.cancel', {document: receipt.result.documents[0].id, kind: 'stock', date: '2026-11-30', reason: 'Command stock cancellation'});
  assert.equal(cancelled.result.ok, true, cancelled.result.reason);
  assert.equal(cancelled.result.documents[0].state, 'cancelled');
});

test('WIP cost accumulates from an eligible source and release posts to the selected destination', () => {
  const source = wip.wipSources().find((s) => wip.wipSourceAvailable(s.key) > 10);
  assert.ok(source);
  const cost = run('wip.cost.accumulate', {costObject: 'WIP-GENERAL', sourceDocument: source.docId, sourceLine: String(source.lineNo), amount: 10, date: '2026-11-30', classification: 'capitalise', description: 'Command WIP cost'});
  assert.equal(cost.result.ok, true, cost.result.reason);
  assert.ok(cost.result.totals.amount > 0, 'Canonical WIP value was not calculated');
  const release = run('wip.release', {costObject: 'WIP-GENERAL', amount: 5, date: '2026-11-30', destination: '501001', reference: 'CMD-WIP-REL', reason: 'Command release'});
  assert.equal(release.result.ok, true, release.result.reason);
  const overRelease = run('wip.release', {costObject: 'WIP-GENERAL', amount: 999999, date: '2026-11-30', destination: '501001', reference: 'CMD-WIP-REL-OVER', reason: 'Too much'});
  assert.equal(overRelease.result.ok, false);
});

test('asset acquisition and a non-duplicating depreciation run post the expected journals', () => {
  const acquire = run('assets.acquire', {code: 'AST-CMD-TEST', name: 'Command test asset', category: 'CAT-FF', date: '2026-11-30', cost: 12000, settleAccount: 'CB-0001', life: 5});
  assert.equal(acquire.result.ok, true, acquire.result.reason);
  assert.equal(acquire.result.documents[0].journalId, 'GL-AST-CMD-TEST-ACQ');
  const duplicate = run('assets.acquire', {code: 'AST-CMD-TEST', name: 'Duplicate', category: 'CAT-FF', date: '2026-11-30', cost: 100, settleAccount: 'CB-0001'});
  assert.equal(duplicate.result.ok, false);
  assets.DEPRECIATION_RUNS.length = 0;
  const dep = run('assets.depreciation.run', {date: '2026-11-30', reference: 'Command depreciation'});
  assert.equal(dep.result.ok, true, dep.result.reason);
  assert.ok(dep.result.totals.charge > 0);
  const duplicateDep = run('assets.depreciation.run', {date: '2026-11-30', reference: 'Command depreciation retry'});
  assert.equal(duplicateDep.result.ok, false);
});

test('master data, quotations and orders are created through the same command service', () => {
  const party = run('master.party.upsert', {code: 'CUS-CMD-1', name: 'Command Customer', type: 'customer', terms: 30, limit: 10000});
  assert.equal(party.result.ok, true, party.result.reason);
  const item = run('master.item.upsert', {code: 'ITM-CMD-1', name: 'Command item', unit: 'piece', income: '402001', expense: '502001'});
  assert.equal(item.result.ok, true, item.result.reason);
  const quote = run('sales.quote.create', {party: 'Command Customer', date: '2026-11-30', validUntil: '2026-12-30', lines: [{item: 'ITM-CMD-1', qty: 2, price: 50}]});
  assert.equal(quote.result.ok, true, quote.result.reason);
  const order = run('sales.order.create', {party: 'Command Customer', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'ITM-CMD-1', qty: 2, price: 50}]});
  assert.equal(order.result.ok, true, order.result.reason);
  const purchase = run('purchasing.order.create', {party: 'Willow Supplies', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'ITM-PACK', qty: 5, price: 20}]});
  assert.equal(purchase.result.ok, true, purchase.result.reason);
});

test('returns, cancellation guards, reversals and approval decisions preserve history', () => {
  const invoiceResponse = run('sales.invoice.create', {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 2, price: 500}]});
  const id = invoiceResponse.result.documents[0].id;
  postInvoice(id, 'sales');
  const returned = run('sales.return.create', {invoice: id, date: '2026-11-30', reason: 'Command return', lines: [{sourceLine: 1, qty: 1, condition: 'sellable'}]});
  assert.equal(returned.result.ok, true, returned.result.reason);
  assert.match(returned.result.documents[0].id, /^SR-2026-/);
  const cancelBlocked = run('document.cancel', {document: id, kind: 'sales', date: '2026-11-30', reason: 'Cannot cancel with return'});
  assert.equal(cancelBlocked.result.ok, false);
  const draftJournal = run('accounting.journal.prepare', {date: '2026-11-30', narrative: 'Draft reversal source', lines: [{account: '503002', debit: 100, credit: 0}, {account: '201001', debit: 0, credit: 100}]});
  const draftId = draftJournal.result.documents[0].id;
  const draftReverse = run('document.reverse', {journal: draftId, date: '2026-11-30', reason: 'Draft cannot be reversed'});
  assert.equal(draftReverse.result.ok, false);
  assert.match(draftReverse.result.reason, /posted journal/i);
  screens.addJournalDoc({id: 'JE-COMMAND-REVERSAL-SOURCE', date: '2026-11-30', narrative: 'Posted reversal source', party: '', state: 'posted', lines: [{account: '503002', debit: 100, credit: 0}, {account: '201001', debit: 0, credit: 100}]});
  const reverse = run('document.reverse', {journal: 'JE-COMMAND-REVERSAL-SOURCE', date: '2026-11-30', reason: 'Command reversal'});
  assert.equal(reverse.result.ok, true, reverse.result.reason);
  assert.equal(reverse.result.documents[0].reversalOf, 'JE-COMMAND-REVERSAL-SOURCE');
  const approval = run('approval.decide', {request: 'APR-2026-002', decision: 'approve', remarks: 'Command approval'});
  assert.equal(approval.result.ok, true, approval.result.reason);
});

test('a Studio-only business cannot execute a Core command', () => {
  const envelope = commandEnvelope({businessId: 'BIZ-CEDAR', identityId: 'u-cedar', membershipId: 'MEM-003', command: 'sales.invoice.create', payload: {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 1, price: 100}]}, idempotencyKey: 'cedar-core', correlationId: 'CEDAR-1', source: {type: 'test'}});
  const result = service.executeEnvelope(envelope);
  assert.equal(result.ok, false);
  assert.equal(result.status, 'denied');
  assert.match(result.reason, /Core is not entitled/);
});

test('communication command retains consent and simulated delivery outcomes', () => {
  const sent = run('communication.send', {channel: 'email', to: 'billing@atlas.example', template: 'CT-INV-EMAIL', body: 'Invoice attached', party: 'Atlas Studio', document: 'SI-2026-301', consent: 'granted'});
  assert.equal(sent.result.ok, true, sent.result.reason);
  assert.equal(sent.result.status, 'delivered');
  assert.ok(COMM_LOG.some((m) => m.id === sent.result.documents[0].id));
  const blocked = run('communication.send', {channel: 'whatsapp', to: '+92 300 0000000', template: 'CT-INV-WA', body: 'Hello', party: 'Atlas Studio', document: 'SI-2026-301'});
  assert.equal(blocked.result.ok, true, blocked.result.reason);
  assert.equal(blocked.result.status, 'blocked');
});

test('the command audit retains actor, source, correlation and idempotency provenance', () => {
  const audit = commandAudit();
  assert.ok(audit.length > 0);
  assert.ok(audit.every((entry) => entry.identityId && entry.businessId && entry.command && entry.correlationId && entry.idempotencyKey));
});

test('advance creation and application post the correct control-account journals', () => {
  const invoiceResponse = run('sales.invoice.create', {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 1, price: 800}]});
  const invoiceId = invoiceResponse.result.documents[0].id;
  postInvoice(invoiceId, 'sales');
  const advance = run('payments.advance.create', {party: 'Atlas Studio', direction: 'receive', date: '2026-11-30', amount: 300, cashAccount: 'CB-0001', method: 'Bank transfer', notes: 'Command advance'});
  assert.equal(advance.result.ok, true, advance.result.reason);
  assert.match(advance.result.documents[0].id, /^ADV-2026-/);
  const apply = run('payments.advance.apply', {advance: advance.result.documents[0].id, document: invoiceId, amount: 200, date: '2026-11-30'});
  assert.equal(apply.result.ok, true, apply.result.reason);
  assert.equal(apply.result.totals.amount, 200);
  const over = run('payments.advance.apply', {advance: advance.result.documents[0].id, document: invoiceId, amount: 200, date: '2026-11-30'});
  assert.equal(over.result.ok, false);
});

test('production planning, payroll draft and tax-entry preparation use the same command service', () => {
  const workOrder = run('manufacturing.order.create', {item: 'ITM-PACK', bom: 'BOM-PACK-1', qty: 25, due: '2026-12-15', warehouse: 'WH-KHI'});
  assert.equal(workOrder.result.ok, true, workOrder.result.reason);
  assert.match(workOrder.result.documents[0].id, /^WO-2026-/);
  const payroll = run('payroll.run.create', {period: '2026-11', date: '2026-11-30', bankAccount: 'CB-0001', notes: 'Command payroll draft'});
  assert.equal(payroll.result.ok, true, payroll.result.reason);
  assert.match(payroll.result.documents[0].id, /^PR-2026-/);
  const tax = run('tax.entry.prepare', {date: '2026-11-30', kind: 'input', authority: 'AUTH-FBR', party: 'Cedar Services', direction: 'decrease', amount: 25, offsetAccount: '503002', reason: 'Command tax draft'});
  assert.equal(tax.result.ok, true, tax.result.reason);
  assert.match(tax.result.documents[0].id, /^ADJ-2026-/);
  assert.equal(tax.result.status, 'draft');
});

test('the machine-readable command contract and frontend contract match the runtime registry', () => {
  const contract = JSON.parse(readFileSync(new URL('../contracts/canonical-business-commands-v1.json', import.meta.url), 'utf8'));
  const frontend = JSON.parse(readFileSync(new URL('../contracts/frontend-command-contract-v1.json', import.meta.url), 'utf8'));
  const runtime = Object.keys(COMMAND_BY_ID).sort();
  assert.deepEqual(contract.commands.map((c) => c.id).sort(), runtime);
  assert.deepEqual(frontend.studio.coreCommands.sort(), runtime);
  assert.deepEqual(frontend.studio.connectedCoreCommands.sort(), runtime);
  assert.equal(frontend.version, 39);
  assert.equal(contract.version, 9);
});

test('preview uses the authoritative discount/tax calculation and refuses a stale effect', () => {
  resetCommandState();
  const envelope = env('sales.invoice.create', {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 2, price: 100, discountType: 'customPct', discountValue: 10, tax: 10}]});
  const preview = service.previewEnvelope(envelope);
  assert.equal(preview.ok, true, preview.reason);
  assert.equal(preview.totals.net, 180);
  assert.equal(preview.totals.tax, 18);
  assert.equal(preview.totals.gross, 198);
  // A material change after the preview invalidates the confirmation token.
  const invoice = INVOICES.find((row) => row.kind === 'sales' && row.state === 'draft') || INVOICES[0];
  invoice.reference = `changed-${Date.now()}`;
  const stale = service.executeEnvelope({...envelope, expectedPreview: preview.previewVersion});
  assert.equal(stale.ok, false);
  assert.equal(stale.status, 'stale-preview');
  const refreshed = service.previewEnvelope(envelope);
  assert.equal(refreshed.ok, true, refreshed.reason);
  assert.notEqual(refreshed.previewVersion, preview.previewVersion);
  const executed = service.executeEnvelope({...envelope, expectedPreview: refreshed.previewVersion});
  assert.equal(executed.ok, true, executed.reason);
  assert.equal(executed.totals.gross, 198);
});

test('authorized report and search commands return live Core data without mutation', () => {
  const report = run('report.read', {report: 'trial-balance', filters: {}, limit: 50});
  assert.equal(report.result.ok, true, report.result.reason);
  assert.equal(report.result.status, 'read');
  assert.ok(report.result.totals.rows > 0);
  assert.ok(Array.isArray(report.result.data));
  const search = run('search.read', {query: 'Atlas', types: ['party', 'invoice'], limit: 20});
  assert.equal(search.result.ok, true, search.result.reason);
  assert.equal(search.result.status, 'read');
  assert.ok(search.result.data.some((row) => row.label.includes('Atlas')));
  const missing = run('report.read', {report: 'not-a-report', limit: 10});
  assert.equal(missing.result.ok, false);
});

test('every canonical command has a connected Core adapter and fails closed without one', () => {
  const missing = Object.keys(COMMAND_BY_ID).filter((id) => typeof adapterMap[id] !== 'function');
  assert.deepEqual(missing, []);
  const isolated = createCoreCommandService({});
  const envelope = commandEnvelope({...base, command: 'sales.invoice.create', payload: {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 1, price: 10}]}, idempotencyKey: 'isolated', correlationId: 'ISO-1'});
  const preview = isolated.previewEnvelope(envelope);
  assert.equal(preview.ok, false);
  assert.match(preview.reason, /No connected Core adapter/);
});

test('cancelling an invoice releases every allocation on a split settlement', () => {
  const invoiceResponse = run('sales.invoice.create', {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 1, price: 1000}]});
  const id = invoiceResponse.result.documents[0].id;
  postInvoice(id, 'sales');
  const receipt = run('payments.receipt.allocate', {party: 'Atlas Studio', date: '2026-11-30', cashAccount: 'CB-0001', allocations: [{document: id, amount: 200}, {document: id, amount: 300}]});
  assert.equal(receipt.result.ok, true, receipt.result.reason);
  const paymentRow = (screens.invoiceRows('sales').find((row) => row.id === id) || {});
  assert.equal(paymentRow.balance, 600);
  const cancelled = run('document.cancel', {document: id, kind: 'sales', date: '2026-11-30', reason: 'Split allocation cancellation'});
  assert.equal(cancelled.result.ok, true, cancelled.result.reason);
  assert.equal(cancelled.result.totals.settlementsUnallocated, 500);
  const cancelledRow = screens.invoiceRows('sales').find((row) => row.id === id);
  assert.equal(cancelledRow.state, 'cancelled');
  assert.equal(cancelledRow.paid, 0);
});

test('preview leaves no document, sequence, audit or business-state effect', () => {
  resetCommandState();
  const beforeState = businessStateFingerprint();
  const beforeInvoices = INVOICES.length;
  const beforePayments = screens.payments().length;
  const envelope = env('sales.invoice.create', {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 1, price: 100}]});
  const preview = service.previewEnvelope(envelope);
  assert.equal(preview.ok, true, preview.reason);
  assert.equal(businessStateFingerprint(), beforeState);
  assert.equal(INVOICES.length, beforeInvoices);
  assert.equal(screens.payments().length, beforePayments);
  const executed = service.executeEnvelope({...envelope, expectedPreview: preview.previewVersion});
  assert.equal(executed.ok, true, executed.reason);
  assert.equal(INVOICES.length, beforeInvoices + 1);
  assert.notEqual(businessStateFingerprint(), beforeState);
});

test('document submit, delete and order conversion use the canonical command catalogue', () => {
  const created = run('sales.invoice.create', {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', reference: 'CMD-SUBMIT-01', lines: [{item: 'SRV-CONSULT', qty: 1, price: 200}]});
  assert.equal(created.result.ok, true, created.result.reason);
  const id = created.result.documents[0].id;
  const submitted = run('document.submit', {document: id, kind: 'sales'});
  assert.equal(submitted.result.ok, true, submitted.result.reason);
  assert.equal(submitted.result.status, 'pending');
  assert.ok(submitted.result.documents.some((doc) => doc.type === 'approval' && doc.state === 'pending'));
  const disposable = run('sales.invoice.create', {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', reference: 'CMD-DELETE-01', lines: [{item: 'SRV-CONSULT', qty: 1, price: 100}]});
  const disposableId = disposable.result.documents[0].id;
  const cancelled = run('document.cancel', {document: disposableId, kind: 'sales', date: '2026-11-30', reason: 'Canonical delete oracle'});
  assert.equal(cancelled.result.ok, true, cancelled.result.reason);
  const deleted = run('document.delete', {document: disposableId, kind: 'sales', date: '2026-11-30', reason: 'Retain audit only'});
  assert.equal(deleted.result.ok, true, deleted.result.reason);
  assert.equal(INVOICES.find((row) => row.id === disposableId).deleted, true);

  const order = run('sales.order.create', {party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', lines: [{item: 'SRV-CONSULT', qty: 2, price: 100}]});
  assert.equal(order.result.ok, true, order.result.reason);
  const ordered = order.result.documents[0].id;
  const converted = run('sales.order.invoice.create', {kind: 'sales', party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', reference: 'CMD-ORDER-INVOICE', order: ordered, lines: [{item: 'SRV-CONSULT', qty: 2, price: 100, tax: 0}]});
  assert.equal(converted.result.ok, true, converted.result.reason);
  assert.equal(converted.result.status, 'draft');
});


test('a rejected adapter mutation is rolled back with its audit/idempotency side effects', () => {
  const code = 'ITM-REJECT-ROLLBACK';
  const beforeItems = ITEMS.filter((item) => item.code === code).length;
  const beforeIdempotency = commandIdempotencySize();
  const rejecting = createCoreCommandService({
    'master.item.upsert': (payload) => {
      ITEMS.push({code: payload.code, name: payload.name, group: 'Test', unit: 'piece', tracked: false});
      return {ok: false, status: 'rejected', reason: 'Simulated adapter rejection after mutation'};
    },
  });
  const envelope = commandEnvelope({...base, command: 'master.item.upsert', payload: {code, name: 'Rejected rollback item'}, idempotencyKey: 'reject-rollback-1', correlationId: 'REJECT-ROLLBACK'});
  const result = rejecting.executeEnvelope(envelope);
  assert.equal(result.ok, false);
  assert.match(result.reason, /Simulated adapter rejection/);
  assert.equal(ITEMS.filter((item) => item.code === code).length, beforeItems, 'Rejected adapter left a business mutation');
  assert.equal(commandIdempotencySize(), beforeIdempotency, 'Rejected command retained an idempotency record');
});
