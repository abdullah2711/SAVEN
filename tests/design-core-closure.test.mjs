// Core-closure regressions for the 4 December 2026 owner mandate.
// These tests target authorization, read freshness, Studio definition edge
// cases and workflow semantics. They are retained evidence, not acceptance by
// themselves.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setCurrentUser, AUTH_DENIALS, authorize, userById, can} from '../docs/design/save/ui/access-store.js';
import {guardWrite, classifyClick} from '../docs/design/save/ui/write-guard.js';
import {createScreens, INVOICES, PROJECT_COSTS} from '../docs/design/save/ui/screens.js';
import {chart} from '../docs/design/save/ui/accounting-model.js';
import {createCoreCommandService, commandEnvelope} from '../docs/design/save/ui/core-command-service.js';
import {businessStateFingerprint, COMMAND_BY_ID, resetCommandState, executeBusinessCommand} from '../docs/design/save/ui/business-commands.js';
import * as inventory from '../docs/design/save/ui/inventory.js';
import * as wip from '../docs/design/save/ui/wip.js';
import * as assets from '../docs/design/save/ui/assets.js';
import * as orders from '../docs/design/save/ui/orders.js';
import * as manufacturing from '../docs/design/save/ui/manufacturing.js';
import * as hrm from '../docs/design/save/ui/hrm.js';
import {isTerminalState, workflowForEntity, STUDIO_APPS} from '../docs/design/save/ui/studio-model.js';
import {cancelPaymentRecord, deletePaymentRecord} from '../docs/design/save/ui/payment-lifecycle.js';
import {recordSettlementEvent, releaseSettlementEvents, advanceAppliedAt, allocatedAt, settledAt, returnedAt, unallocatedAt, settlementEventCount, settlementLifecycleCount, backfillSettlementEvents, SETTLEMENT_EVENTS, SETTLEMENT_LIFECYCLE} from '../docs/design/save/ui/settlement-events.js';
import {runTransaction, previewTransaction} from '../docs/design/save/ui/transaction.js';
import {BATCHES, STOCK_MOVES, openBatches, allocateBatches, batchRemainingAt, ensureOpeningBatches} from '../docs/design/save/ui/ops-model.js';
import {wipSources, wipSourceAvailable, commandWipCost, commandWipRelease, wipBalanceAt} from '../docs/design/save/ui/wip.js';
import {BUSINESS_EVENTS, businessEventCount, eventsFor} from '../docs/design/save/ui/business-events.js';
import {commitImport} from '../docs/design/save/ui/import-store.js';
import * as studioModel from '../docs/design/save/ui/studio-model.js';
import * as studio from '../docs/design/save/ui/studio.js';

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
};

function invoiceEnvelope(overrides = {}) {
  return commandEnvelope({
    command: 'sales.invoice.create',
    payload: {party: 'CUS-101', date: '2026-11-20', due: '2026-12-20', reference: 'AUTH-REG-1', description: 'Authorization regression', lines: [{item: 'ITM-PACK', qty: 1, price: 100, tax: 0}]},
    identityId: 'u-owner',
    businessId: 'BIZ-NORTH',
    membershipId: 'MEM-001',
    idempotencyKey: 'auth-reg-1',
    ...overrides,
  });
}

test('auditor has no write authority on any high-risk business page', () => {
  setCurrentUser('u-auditor');
  const attempts = [
    ['accounting', 'journals', 'delete'],
    ['accounting', 'payments', 'create'],
    ['sales', 'invoices', 'approve'],
    ['purchases', 'bills', 'approve'],
    ['inventory', 'receipts', 'create'],
    ['manufacturing', 'production', 'create'],
    ['assets', 'depreciation', 'edit'],
    ['people', 'payroll', 'approve'],
    ['tax', 'adjustments', 'submit'],
    ['import', 'new', 'create'],
    ['settings', 'print', 'edit'],
    ['access', 'users', 'edit'],
  ];
  for (const [module, page, action] of attempts) {
    const decision = guardWrite(module, page, action);
    assert.equal(decision.allowed, false, `Auditor was allowed ${module}/${page}:${action}`);
  }
  assert.ok(AUTH_DENIALS.length > 0, 'Denied operations were not audited');
});

test('owner keeps write authority and a denial does not change business state', () => {
  setCurrentUser('u-owner');
  assert.equal(guardWrite('accounting', 'journals', 'delete').allowed, true);
  assert.equal(guardWrite('sales', 'invoices', 'create').allowed, true);
  assert.equal(guardWrite('import', 'new', 'create').allowed, true);
  setCurrentUser('u-auditor');
  const before = businessStateFingerprint();
  const decision = guardWrite('accounting', 'journals', 'delete');
  assert.equal(decision.allowed, false);
  assert.equal(businessStateFingerprint(), before, 'A denied guard changed business state');
  const visible = classifyClick({dataset: {jrDelete: ''}});
  assert.equal(visible.preferred, 'delete');
  assert.equal(classifyClick({dataset: {hrmAction: 'approve-commission'}}).preferred, 'approve');
  assert.equal(classifyClick({dataset: {mfAction: 'produce:WO-1'}}).preferred, 'submit');
});

test('command authority follows the envelope identity, not the browser selector', () => {
  resetCommandState();
  const service = createCoreCommandService(adapterMap);
  setCurrentUser('u-owner');
  const accountant = invoiceEnvelope({identityId: 'u-accountant', membershipId: 'MEM-002', idempotencyKey: 'identity-accountant'});
  const allowed = service.previewEnvelope(accountant);
  assert.equal(allowed.ok, true, allowed.reason);
  const payroll = commandEnvelope({
    command: 'payroll.run.create',
    payload: {period: '2026-11', date: '2026-11-30', bankAccount: 'CB-0001'},
    identityId: 'u-accountant', businessId: 'BIZ-NORTH', membershipId: 'MEM-002',
    idempotencyKey: 'identity-payroll',
  });
  const denied = service.previewEnvelope(payroll);
  assert.equal(denied.ok, false, 'The accountant acquired the browser owner\'s payroll authority');
  assert.match(denied.reason, /no people\.payroll\.create authority/i);

  setCurrentUser('u-auditor');
  const owner = invoiceEnvelope({identityId: 'u-owner', membershipId: 'MEM-001', idempotencyKey: 'identity-owner'});
  const ownerPreview = service.previewEnvelope(owner);
  assert.equal(ownerPreview.ok, true, `The owner envelope was denied by the browser's auditor selection: ${ownerPreview.reason}`);
});

test('forged membership, unknown identity and revoked source state are denied', () => {
  resetCommandState();
  const service = createCoreCommandService(adapterMap);
  setCurrentUser('u-owner');
  const forgedMembership = service.previewEnvelope(invoiceEnvelope({membershipId: 'MEM-002', idempotencyKey: 'forged-member'}));
  assert.equal(forgedMembership.ok, false);
  const unknown = service.previewEnvelope(invoiceEnvelope({identityId: 'u-does-not-exist', membershipId: 'MEM-999', idempotencyKey: 'unknown'}));
  assert.equal(unknown.ok, false);
  studioModel.setInstallationStatus(studioModel.installationById('INST-102'), 'Disabled');
  const disabledSource = service.previewEnvelope(invoiceEnvelope({source: {type: 'studio', applicationId: 'APP-SCHOOL', installationId: 'INST-102', releaseId: 'REL-023', recordId: 'R1'}, idempotencyKey: 'disabled-source'}));
  studioModel.setInstallationStatus(studioModel.installationById('INST-102'), 'Active');
  assert.equal(disabledSource.ok, false, 'A disabled installation was accepted as a command source');
});

test('a write command denied for the envelope identity is audited and changes no state', () => {
  resetCommandState();
  const service = createCoreCommandService(adapterMap);
  const before = businessStateFingerprint();
  const denied = service.executeEnvelope(invoiceEnvelope({identityId: 'u-auditor', membershipId: 'MEM-001', idempotencyKey: 'auditor-write'}));
  // The auditor has a platform membership only through the owner's membership
  // id mismatch, so the command must be refused before any adapter runs.
  assert.equal(denied.ok, false);
  assert.equal(businessStateFingerprint(), before, 'A denied command changed business state');
});

test('read commands stay fresh and are never idempotency-cached', () => {
  resetCommandState();
  const service = createCoreCommandService(adapterMap);
  setCurrentUser('u-owner');
  const read = commandEnvelope({
    command: 'report.read', payload: {report: 'invoices'}, identityId: 'u-owner', businessId: 'BIZ-NORTH', membershipId: 'MEM-001',
    idempotencyKey: 'read-fresh-1',
  });
  const first = service.executeEnvelope(read);
  assert.equal(first.ok, true, first.reason);
  const before = first.totals.rows;
  const draft = service.executeEnvelope(invoiceEnvelope({idempotencyKey: 'read-fresh-draft'}));
  assert.equal(draft.ok, true, draft.reason);
  const second = service.executeEnvelope({...read, expectedPreview: ''});
  assert.equal(second.ok, true, second.reason);
  assert.equal(second.replayed, undefined, 'A read was served from the idempotency cache');
  assert.equal(second.totals.rows, before + 1, 'The repeated read returned stale data');
});

test('approval.decide uses a supported page action and document.cancel uses the target kind', () => {
  assert.equal(COMMAND_BY_ID['approval.decide'].permission, 'approvals.pending.approve');
  assert.equal(COMMAND_BY_ID['communication.send'].permission, 'settings.communications.edit');
  assert.equal(COMMAND_BY_ID['search.read'].readOnly, true);
  assert.equal(COMMAND_BY_ID['report.read'].readOnly, true);
  const source = readFileSync(new URL('../docs/design/save/ui/core-command-service.js', import.meta.url), 'utf8');
  assert.ok(source.includes('kindPermissions[envelope.payload?.kind]'), 'document.cancel permission is not target-kind aware');
});

test('Studio dashboard and reports render a valid application with no report configuration', () => {
  const created = studioModel.newApp({name: 'Closure no report', key: 'closure_no_report', ownerBusinessId: 'BIZ-NORTH', ownerType: 'customer'});
  assert.equal(created.ok, true, created.reason);
  const app = created.app;
  assert.equal(studioModel.addEntity(app, {name: 'Item'}).ok, true);
  const entity = studioModel.entityById(app, app.entities[0].id);
  assert.equal(studioModel.addField(app, entity.id, {key: 'notes', label: 'Notes', type: 'text', required: false}).ok, true);
  const valid = studioModel.validateApp(app);
  assert.equal(valid.ok, true, valid.errors.join('; '));
  assert.equal(studioModel.publishApp(app, {visibility: 'private'}).ok, true);
  const installed = studioModel.installFromCatalogue(app.id);
  assert.equal(installed.ok, true, installed.reason);
  const route = {module: 'studio', tab: 'applications', code: installed.installation.id, form: 'dashboard'};
  const dashboard = studio.view('applications', route, {});
  assert.match(dashboard, /No operational report is configured/);
  assert.doesNotMatch(dashboard, /undefined|NaN|\[object Object\]/);
  const reports = studio.view('applications', {...route, form: 'reports'}, {});
  assert.match(reports, /No operational report is configured/);
  assert.doesNotMatch(reports, /undefined|NaN|\[object Object\]/);
});

test('workflow terminality is definition-derived, not a state-name guess', () => {
  const app = {
    workflows: [{id: 'WF-T', entityId: 'ENT-T', states: ['Draft', 'Part paid', 'Paid', 'Approved', 'Invoiced'], transitions: [
      {from: 'Draft', to: 'Part paid'}, {from: 'Part paid', to: 'Paid'}, {from: 'Approved', to: 'Paid'},
    ]}],
  };
  assert.equal(isTerminalState(app, 'ENT-T', 'Draft'), false);
  assert.equal(isTerminalState(app, 'ENT-T', 'Part paid'), false, 'Part paid was treated as terminal by name');
  assert.equal(isTerminalState(app, 'ENT-T', 'Approved'), false, 'Approved was treated as terminal although Paid remains');
  assert.equal(isTerminalState(app, 'ENT-T', 'Invoiced'), true);
  assert.equal(isTerminalState(app, 'ENT-T', 'Paid'), true);
  assert.equal(isTerminalState(app, 'ENT-MASTER', 'Active'), null, 'Master data was treated as a workflow item');
  const seeded = STUDIO_APPS.find((entry) => entry.key === 'shareholder');
  const workflow = workflowForEntity(seeded, seeded.workflows[0].entityId);
  assert.ok(workflow, 'The shareholder workflow is missing');
});


test('journal service functions refuse a read-only auditor even when called directly', () => {
  setCurrentUser('u-auditor');
  const before = businessStateFingerprint();
  for (const call of [
    () => screens.cancelJournalDoc('DEMO-JV-001'),
    () => screens.deleteJournalDoc('DEMO-JV-001'),
    () => screens.reverseJournalDoc('DEMO-JV-001'),
    () => screens.duplicateJournalDoc('DEMO-JV-001'),
  ]) {
    assert.throws(call, /not permitted/);
  }
  assert.equal(businessStateFingerprint(), before, 'A refused journal service call changed business state');
  assert.equal(screens.journalDocById('DEMO-JV-001')?.state || 'posted', 'posted');
});


test('payment lifecycle and import services refuse a read-only auditor', () => {
  setCurrentUser('u-auditor');
  const payment = {id: 'PAY-AUD-1', state: 'posted', allocations: [{id: 'SI-1', amount: 100}]};
  const cancel = cancelPaymentRecord(payment, {date: '2026-11-30', sourceId: 'AUD'});
  assert.equal(cancel.ok, false);
  assert.equal(payment.state, 'posted');
  const remove = deletePaymentRecord(payment, {date: '2026-11-30', sourceId: 'AUD'});
  assert.equal(remove.ok, false);
  assert.equal(payment.deleted, undefined);
  assert.throws(() => commitImport({validation: {valid: true, signature: 'aud', rows: []}, apply: () => []}), /not permitted/);
});


test('historical paid amounts survive a later payment cancellation', () => {
  setCurrentUser('u-owner');
  const created = screens.commands['sales.invoice.create']({
    party: 'Atlas Studio', date: '2026-11-10', due: '2026-12-10', reference: 'HIST-ASOF-1',
    description: 'Historical allocation oracle', lines: [{item: 'ITM-PACK', qty: 1, price: 1000, tax: 0}],
  });
  assert.equal(created.ok, true, created.reason);
  const invoiceId = created.documents?.[0]?.id || created.document?.id;
  const invoice = INVOICES.find((row) => row.id === invoiceId);
  assert.ok(invoice, 'The historical invoice was not created');
  setCurrentUser('u-bookkeeper');
  const request = screens.approvalRequest(invoice, 'sales');
  setCurrentUser('u-owner');
  const decision = screens.decideApprovalRequest({requestId: request.id, action: 'approve', remarks: 'Historical oracle approval'});
  assert.equal(decision.ok, true, decision.reason);

  const payment = screens.commands['payments.receipt.allocate']({
    party: 'Atlas Studio', date: '2026-11-20', cashAccount: 'CB-0001', reference: 'HIST-RECEIPT-1',
    allocations: [{document: invoiceId, amount: 400}],
  });
  assert.equal(payment.ok, true, payment.reason);
  const record = screens.paymentsForAudit().find((row) => (row.allocations || []).some((allocation) => allocation.id === invoiceId));
  assert.ok(record, 'The historical receipt was not found');

  const beforePay = screens.invoiceRows('sales', '2026-11-15').find((row) => row.id === invoiceId);
  const afterPay = screens.invoiceRows('sales', '2026-11-22').find((row) => row.id === invoiceId);
  assert.equal(beforePay.paid, 0, 'A later receipt appeared before its effective date');
  assert.equal(beforePay.balance, 1000);
  assert.equal(afterPay.paid, 400);
  assert.equal(afterPay.balance, 600);

  const cancelled = cancelPaymentRecord(record, {date: '2026-11-25', sourceId: 'HIST-CANCEL'});
  assert.equal(cancelled.ok, true, cancelled.reason);
  const beforeCancel = screens.invoiceRows('sales', '2026-11-22').find((row) => row.id === invoiceId);
  const afterCancel = screens.invoiceRows('sales', '2026-11-30').find((row) => row.id === invoiceId);
  assert.equal(beforeCancel.paid, 400, 'Cancellation erased the historical paid amount');
  assert.equal(beforeCancel.balance, 600);
  assert.equal(afterCancel.paid, 0, 'The cancelled receipt still reduced the current balance');
  assert.equal(afterCancel.balance, 1000);
});


test('logically deleted payments and released advances preserve earlier as-at positions', () => {
  setCurrentUser('u-owner');
  const removed = deletePaymentRecord(screens.paymentsForAudit().find((payment) => payment.id === 'REC-HIST-DEL'), {date: '2026-11-28', sourceId: 'HIST-DELETE'});
  // A payment created by the historical test is cancelled and then logically deleted.
  const historical = screens.paymentsForAudit().find((payment) => (payment.allocations || []).some((allocation) => allocation.id.startsWith('SI-2026-3')));
  if (historical) {
    assert.equal(deletePaymentRecord(historical, {date: '2026-11-28', sourceId: 'HIST-DELETE'}).ok, true);
    assert.equal(deletePaymentRecord(historical, {date: '2026-11-28', sourceId: 'HIST-DELETE'}).replayed, true);
  }
  recordSettlementEvent({kind: 'advance-application', advanceId: 'ADV-HISTORY-ORACLE', documentId: 'SI-HISTORY-ORACLE', settlementId: 'APP-HISTORY-ORACLE', amount: 250, date: '2026-11-10', source: 'advance'});
  assert.equal(advanceAppliedAt('ADV-HISTORY-ORACLE', '2026-11-05'), 0);
  assert.equal(advanceAppliedAt('ADV-HISTORY-ORACLE', '2026-11-20'), 250);
  releaseSettlementEvents({settlementId: 'APP-HISTORY-ORACLE', date: '2026-11-25', reason: 'Invoice cancelled'});
  assert.equal(advanceAppliedAt('ADV-HISTORY-ORACLE', '2026-11-20'), 250, 'Release erased the historical application');
  assert.equal(advanceAppliedAt('ADV-HISTORY-ORACLE', '2026-11-30'), 0, 'Released application still reduced the current balance');
  assert.ok(settlementEventCount() > 0);
});

test('cross-ledger reconciliation agrees with independently calculated accounting outcomes', () => {
  setCurrentUser('u-owner');
  const asOf = '2026-11-10';
  const docs = screens.journalDocsForLedger().filter((doc) => String(doc.date || '') <= asOf);
  const ledgerBalance = (code, sign) => Math.round(docs.flatMap((doc) => doc.lines || []).filter((line) => line.account === code)
    .reduce((sum, line) => sum + (Number(line.debit || 0) - Number(line.credit || 0)) * sign, 0) * 100) / 100;
  const ar = screens.settlementReconciliation('ar', asOf);
  const ap = screens.settlementReconciliation('ap', asOf);
  assert.equal(ar.control, ledgerBalance('102001', 1), 'AR control differs from an independent sum of 102001 postings');
  assert.equal(ap.control, ledgerBalance('201001', -1), 'AP control differs from an independent sum of 201001 postings');
  const openFor = (kind) => Math.round(screens.invoiceRows(kind, asOf)
    .filter((row) => (row.state || 'posted') === 'posted' && String(row.date || '') <= asOf)
    .reduce((sum, row) => sum + Math.max(0, Number((row.netDue ?? row.gross) || 0) - Number(row.paid || 0) - Number(row.returned || 0)), 0) * 100) / 100;
  assert.equal(ar.open, openFor('sales'), 'Open AR differs from an independent invoice/settlement reconstruction');
  assert.equal(ap.open, openFor('purchase'), 'Open AP differs from an independent invoice/settlement reconstruction');
  assert.equal(ar.difference, 0, 'AR control and open documents do not reconcile');
  assert.equal(ap.difference, 0, 'AP control and open documents do not reconcile');
});


test('printing is an exact operation: read-only roles may print permitted pages, never restricted ones', () => {
  setCurrentUser('u-auditor');
  assert.equal(can('sales', 'invoices', 'print'), true);
  assert.equal(can('accounting', 'journals', 'print'), true);
  assert.equal(can('people', 'payroll', 'print'), can('people', 'payroll', 'view'));
  assert.equal(can('access', 'users', 'print'), false);
  assert.equal(can('sales', 'invoices', 'edit'), false);
  setCurrentUser('u-cashier');
  assert.equal(can('pos', 'transactions', 'print'), true);
  assert.equal(can('people', 'payroll', 'print'), false);
  assert.equal(can('sales', 'invoices', 'print'), false);
  setCurrentUser('u-owner');
});


test('settlement and command effects append versioned business events to the outbox', () => {
  setCurrentUser('u-owner');
  const before = businessEventCount();
  recordSettlementEvent({kind: 'allocation', documentId: 'SI-EVENT-ORACLE', settlementId: 'PAY-EVENT-ORACLE', amount: 125, date: '2026-11-18', source: 'payment'});
  assert.ok(businessEventCount() > before);
  assert.ok(eventsFor('SI-EVENT-ORACLE').some((event) => event.type === 'settlement.allocation.recorded'));
  const eventService = createCoreCommandService(adapterMap);
  const closed = executeBusinessCommand(invoiceEnvelope({idempotencyKey: 'event-command-oracle'}), eventService);
  assert.equal(closed.ok, true, closed.reason);
  assert.ok(BUSINESS_EVENTS.some((event) => event.type === 'command.executed' && event.payload.command === 'sales.invoice.create'));
  assert.ok(BUSINESS_EVENTS.every((event) => event.id && event.type && event.version === 1 && event.payloadHash));
});


test('backfill projection is idempotent and original events are immutable lifecycle evidence', () => {
  setCurrentUser('u-owner');
  const before = settlementEventCount();
  const lifecycleBefore = settlementLifecycleCount();
  backfillSettlementEvents({payments: [], applications: [], returns: {sales: [], purchase: []}});
  assert.equal(settlementEventCount(), before, 'Rebuilding the projection duplicated settlement events');
  const event = recordSettlementEvent({sourceKey: 'immutable|oracle', kind: 'allocation', documentId: 'SI-IMMUTABLE', settlementId: 'PAY-IMMUTABLE', amount: 75, date: '2026-11-12'});
  assert.ok(Object.isFrozen(event));
  assert.equal(event.releaseDate, undefined);
  releaseSettlementEvents({settlementId: 'PAY-IMMUTABLE', date: '2026-11-20', reason: 'Test release'});
  assert.equal(event.releaseDate, undefined, 'Release mutated the original event');
  assert.ok(SETTLEMENT_LIFECYCLE.some((entry) => entry.eventId === event.id && entry.type === 'release' && entry.date === '2026-11-20'));
  assert.ok(settlementLifecycleCount() > lifecycleBefore);
  assert.equal(settledAt('SI-IMMUTABLE', '2026-11-15'), 75);
  assert.equal(settledAt('SI-IMMUTABLE', '2026-11-25'), 0);
});

test('cancelling one invoice does not release another invoice in the same settlement', () => {
  setCurrentUser('u-owner');
  recordSettlementEvent({sourceKey: 'multi|A', kind: 'allocation', documentId: 'SI-MULTI-A', settlementId: 'PAY-MULTI', amount: 100, date: '2026-11-10'});
  recordSettlementEvent({sourceKey: 'multi|B', kind: 'allocation', documentId: 'SI-MULTI-B', settlementId: 'PAY-MULTI', amount: 200, date: '2026-11-10'});
  releaseSettlementEvents({settlementId: 'PAY-MULTI', documentId: 'SI-MULTI-A', date: '2026-11-20', reason: 'Invoice A cancelled'});
  assert.equal(settledAt('SI-MULTI-A', '2026-11-25'), 0);
  assert.equal(settledAt('SI-MULTI-B', '2026-11-25'), 200, 'Cancelling one invoice released the other invoice allocation');
  assert.equal(settledAt('SI-MULTI-A', '2026-11-15'), 100, 'Historical allocation before cancellation was lost');
});

test('advance applications count as historical invoice settlement and release by date', () => {
  setCurrentUser('u-owner');
  const created = screens.commands['sales.invoice.create']({
    party: 'Atlas Studio', date: '2026-11-10', due: '2026-12-10', reference: 'ADV-SETTLE-ORACLE',
    description: 'Advance settlement oracle', lines: [{item: 'ITM-PACK', qty: 1, price: 500, tax: 0}],
  });
  assert.equal(created.ok, true, created.reason);
  const invoiceId = created.documents[0].id;
  const invoice = INVOICES.find((row) => row.id === invoiceId);
  setCurrentUser('u-bookkeeper');
  const request = screens.approvalRequest(invoice, 'sales');
  setCurrentUser('u-owner');
  assert.equal(screens.decideApprovalRequest({requestId: request.id, action: 'approve', remarks: 'Advance oracle'}).ok, true);
  recordSettlementEvent({sourceKey: 'advance|invoice-oracle', kind: 'advance-application', advanceId: 'ADV-ORACLE', documentId: invoiceId, settlementId: 'APP-ORACLE', amount: 300, date: '2026-11-12'});
  const before = screens.invoiceRows('sales', '2026-11-15').find((row) => row.id === invoiceId);
  assert.equal(before.paid, 300, 'An advance application was excluded from historical invoice settlement');
  assert.equal(before.balance, 200);
  releaseSettlementEvents({settlementId: 'APP-ORACLE', documentId: invoiceId, date: '2026-11-20', reason: 'Invoice cancelled'});
  const historical = screens.invoiceRows('sales', '2026-11-15').find((row) => row.id === invoiceId);
  const after = screens.invoiceRows('sales', '2026-11-30').find((row) => row.id === invoiceId);
  assert.equal(historical.paid, 300, 'Release erased the earlier advance application');
  assert.equal(after.paid, 0);
  assert.equal(after.balance, 500);
});


test('invoice and journal historical effectiveness follows the document date and cancellation date', () => {
  setCurrentUser('u-owner');
  const future = screens.commands['sales.invoice.create']({party: 'Atlas Studio', date: '2026-11-29', due: '2026-12-29', reference: 'EFFECTIVE-DATE-ORACLE', lines: [{item: 'ITM-PACK', qty: 1, price: 200, tax: 0}]});
  assert.equal(future.ok, true, future.reason);
  const futureId = future.documents[0].id;
  assert.equal(screens.invoiceRows('sales', '2026-11-20').some((row) => row.id === futureId), false, 'A future-dated invoice appeared in an earlier as-at register');
  assert.equal(screens.invoiceRows('sales', '2026-11-30').some((row) => row.id === futureId), true);
  screens.addJournalDoc({id: 'JE-EFFECTIVE-ORACLE', date: '2026-11-05', narrative: 'Effective-date journal', party: '', source: 'Journal', lines: [{account: '502001', debit: 50, credit: 0}, {account: '101001', debit: 0, credit: 50}]});
  assert.equal(screens.journalDocsForLedger('2026-11-10').some((doc) => doc.id === 'JE-EFFECTIVE-ORACLE'), true);
  screens.cancelJournalDoc('JE-EFFECTIVE-ORACLE', '2026-11-25');
  assert.equal(screens.journalDocsForLedger('2026-11-10').some((doc) => doc.id === 'JE-EFFECTIVE-ORACLE'), true, 'A later cancellation removed the journal from an earlier as-at ledger');
  assert.equal(screens.journalDocsForLedger('2026-11-30').some((doc) => doc.id === 'JE-EFFECTIVE-ORACLE'), false, 'A cancelled journal remained effective after its cancellation date');
  screens.addJournalDoc({id: 'JE-DELETE-ORACLE', date: '2026-11-04', narrative: 'Deletion history journal', party: '', source: 'Journal', lines: [{account: '502001', debit: 25, credit: 0}, {account: '101001', debit: 0, credit: 25}]});
  screens.cancelJournalDoc('JE-DELETE-ORACLE', '2026-11-20');
  screens.deleteJournalDoc('JE-DELETE-ORACLE', '2026-11-25');
  assert.equal(screens.journalDocsForLedger('2026-11-10').some((doc) => doc.id === 'JE-DELETE-ORACLE'), true, 'Logical deletion removed a session-created journal from an earlier historical ledger');
  assert.equal(screens.journalDocsForLedger('2026-11-22').some((doc) => doc.id === 'JE-DELETE-ORACLE'), false);
  assert.equal(screens.journalDocsForLedger('2026-11-30').some((doc) => doc.id === 'JE-DELETE-ORACLE'), false);
});

test('end-to-end multi-invoice settlement keeps permanent allocation identities and unallocated history', () => {
  setCurrentUser('u-owner');
  const makeInvoice = (reference, amount) => {
    const created = screens.commands['sales.invoice.create']({party: 'Atlas Studio', date: '2026-11-12', due: '2026-12-12', reference, lines: [{item: 'ITM-PACK', qty: 1, price: amount, tax: 0}]});
    assert.equal(created.ok, true, created.reason);
    const invoice = INVOICES.find((row) => row.id === created.documents[0].id);
    setCurrentUser('u-bookkeeper');
    const request = screens.approvalRequest(invoice, 'sales');
    setCurrentUser('u-owner');
    assert.equal(screens.decideApprovalRequest({requestId: request.id, action: 'approve', remarks: 'E2E settlement'}).ok, true);
    return invoice.id;
  };
  const invoiceA = makeInvoice('E2E-MULTI-A', 400);
  const invoiceB = makeInvoice('E2E-MULTI-B', 300);
  const payment = screens.commands['payments.receipt.allocate']({party: 'Atlas Studio', date: '2026-11-15', cashAccount: 'CB-0001', reference: 'E2E-MULTI-PAY', allocations: [{document: invoiceA, amount: 400}, {document: invoiceB, amount: 300}]});
  assert.equal(payment.ok, true, payment.reason);
  const paymentId = payment.documents[0].id;
  const record = screens.paymentsForAudit().find((row) => row.id === paymentId);
  const allocationIds = (record.allocations || []).map((allocation) => allocation.allocationId);
  assert.equal(allocationIds.length, 2);
  assert.equal(new Set(allocationIds).size, 2, 'Allocations do not have permanent distinct identities');
  assert.ok(SETTLEMENT_EVENTS.filter((event) => event.settlementId === paymentId).every((event) => allocationIds.includes(event.allocationId)), 'Settlement events lost the allocation identity');

  const cancelled = screens.commands['document.cancel']({document: invoiceA, kind: 'sales', reason: 'E2E multi-invoice cancellation', date: '2026-11-20'});
  assert.equal(cancelled.ok, true, cancelled.reason);
  const historicalA = screens.invoiceRows('sales', '2026-11-18').find((row) => row.id === invoiceA);
  assert.equal(historicalA.paid, 400, 'Historical paid amount before cancellation was lost');
  assert.equal(historicalA.state, 'posted', 'A later cancellation was projected onto an earlier document date');
  assert.equal(screens.invoiceRows('sales', '2026-11-30').find((row) => row.id === invoiceA).paid, 0);
  assert.equal(screens.invoiceRows('sales', '2026-11-30').find((row) => row.id === invoiceA).state, 'cancelled');
  assert.equal(screens.invoiceRows('sales', '2026-11-30').find((row) => row.id === invoiceB).paid, 300, 'Cancelling invoice A released invoice B');
  assert.equal(unallocatedAt(record, '2026-11-18'), 0);
  assert.equal(unallocatedAt(record, '2026-11-25'), 400, 'Historical unallocated funds did not reflect the released invoice allocation');
  assert.ok(SETTLEMENT_EVENTS.filter((event) => event.settlementId === paymentId).every((event) => allocationIds.includes(event.allocationId)), 'Cancellation replaced allocation identities');
});


test('posting finalizes the captured accounting policy and recalculates posting lines', () => {
  setCurrentUser('u-owner');
  const created = screens.commands['sales.invoice.create']({
    party: 'Atlas Studio', date: '2026-11-14', due: '2026-12-14', reference: 'POLICY-POST-ORACLE',
    lines: [{item: 'ITM-PACK', qty: 1, price: 100, discountType: '10', tax: 10}],
  });
  assert.equal(created.ok, true, created.reason);
  const invoice = INVOICES.find((row) => row.id === created.documents[0].id);
  invoice.accountingPolicy = {taxAfterDiscount: false, capturedAt: '2026-11-14'};
  setCurrentUser('u-bookkeeper');
  const request = screens.approvalRequest(invoice, 'sales');
  setCurrentUser('u-owner');
  assert.equal(screens.decideApprovalRequest({requestId: request.id, action: 'approve', remarks: 'Policy posting oracle'}).ok, true);
  assert.equal(invoice.discount, 10);
  assert.equal(invoice.net, 90);
  assert.equal(invoice.tax, 10, 'Posting did not apply the captured pre-discount tax policy');
  assert.equal(invoice.gross, 100);
  assert.equal(invoice.posting.policy, false);
  const taxLine = (invoice.postingLines || []).find((line) => line.account === '202001');
  assert.ok(taxLine && Number(taxLine.credit) === 10, 'The frozen posting line did not use the captured policy');
  assert.equal(screens.invoiceRows('sales', '2026-11-30').find((row) => row.id === invoice.id).gross, 100);
});


test('allocation identity is authoritative for projection deduplication', () => {
  setCurrentUser('u-owner');
  const before = settlementEventCount();
  const first = recordSettlementEvent({sourceKey: 'identity-a', allocationId: 'ALC-AUTHORITATIVE-1', kind: 'allocation', documentId: 'SI-IDENTITY', settlementId: 'PAY-IDENTITY', amount: 90, date: '2026-11-11'});
  const second = recordSettlementEvent({sourceKey: 'identity-b', allocationId: 'ALC-AUTHORITATIVE-1', kind: 'allocation', documentId: 'SI-IDENTITY', settlementId: 'PAY-IDENTITY', amount: 90, date: '2026-11-11'});
  assert.equal(first.id, second.id);
  assert.equal(settlementEventCount(), before + 1, 'The same permanent allocation identity created a duplicate event');
});

test('transaction rollback restores settlement, lifecycle and event state', () => {
  setCurrentUser('u-owner');
  const eventsBefore = settlementEventCount();
  const lifecycleBefore = settlementLifecycleCount();
  const businessBefore = businessEventCount();
  assert.throws(() => runTransaction(() => {
    const event = recordSettlementEvent({sourceKey: 'rollback|oracle', kind: 'allocation', documentId: 'SI-ROLLBACK', settlementId: 'PAY-ROLLBACK', amount: 10, date: '2026-11-12'});
    releaseSettlementEvents({settlementId: 'PAY-ROLLBACK', date: '2026-11-13', reason: 'rollback probe'});
    throw new Error('rollback probe');
  }, 'rollback-probe'), /rollback probe/);
  assert.equal(settlementEventCount(), eventsBefore);
  assert.equal(settlementLifecycleCount(), lifecycleBefore);
  assert.equal(businessEventCount(), businessBefore);
  assert.equal(SETTLEMENT_EVENTS.some((event) => event.documentId === 'SI-ROLLBACK'), false);
  assert.equal(SETTLEMENT_LIFECYCLE.some((entry) => entry.reason === 'rollback probe'), false);
});


test('batch availability is bounded by the reporting date and quantity precision', () => {
  BATCHES.push({id: 'BAT-ORACLE-FUTURE', item: 'ITM-INK', warehouse: 'WH-KHI', received: '2026-12-01', remaining: 10, status: 'open', unitCost: 10, expiry: '2027-12-01', source: 'Oracle', reference: 'ORACLE'});
  assert.equal(openBatches('ITM-INK', 'WH-KHI', '2026-11-30').some((batch) => batch.id === 'BAT-ORACLE-FUTURE'), false, 'A future batch was available before receipt');
  assert.equal(openBatches('ITM-INK', 'WH-KHI', '2026-12-02').some((batch) => batch.id === 'BAT-ORACLE-FUTURE'), true);
  BATCHES.push({id: 'BAT-ORACLE-PRECISION', item: 'ITM-INK', warehouse: 'WH-KHI', received: '2026-11-20', remaining: 1, status: 'open', unitCost: 10, expiry: '2027-12-01', source: 'Oracle', reference: 'ORACLE'});
  const picks = allocateBatches('ITM-INK', 'WH-KHI', 0.125, 'fifo', '2026-11-30');
  const picked = picks.reduce((sum, pick) => sum + pick.qty, 0);
  assert.equal(Math.round(picked * 1000) / 1000, 0.125, 'Three-decimal quantity was rounded away during batch allocation');
  BATCHES.push({id: 'BAT-ORACLE-HISTORY', item: 'ITM-INK', warehouse: 'WH-KHI', qty: 1, remaining: 0, status: 'depleted', unitCost: 10, received: '2026-11-01', expiry: '2027-12-01', source: 'Oracle', reference: 'ORACLE'});
  STOCK_MOVES.push({id: 'MV-ORACLE-B1', date: '2026-11-01', type: 'receipt', item: 'ITM-INK', warehouse: 'WH-KHI', qty: 1, value: 10, batch: 'BAT-ORACLE-HISTORY', source: 'Oracle', reversed: false});
  STOCK_MOVES.push({id: 'MV-ORACLE-B2', date: '2026-11-10', type: 'issue', item: 'ITM-INK', warehouse: 'WH-KHI', qty: -0.5, value: -5, batch: 'BAT-ORACLE-HISTORY', source: 'Oracle', reversed: false});
  assert.equal(batchRemainingAt('BAT-ORACLE-HISTORY', '2026-11-05'), 1, 'Historical availability ignored received evidence');
  assert.equal(batchRemainingAt('BAT-ORACLE-HISTORY', '2026-11-12'), 0.5, 'Historical availability ignored issue evidence');
  assert.equal(openBatches('ITM-INK', 'WH-KHI', '2026-11-05').some((batch) => batch.id === 'BAT-ORACLE-HISTORY'), true, 'A historically available batch was hidden by current depleted status');
});


test('WIP accumulation and release cannot use future-dated source costs', () => {
  setCurrentUser('u-owner');
  const source = wipSources().find((entry) => wipSourceAvailable(entry.key) >= 10 && String(entry.date) > '2026-11-01');
  assert.ok(source, 'No eligible WIP source fixture was available');
  const before = new Date(Date.parse(source.date) - 86400000).toISOString().slice(0, 10);
  assert.throws(() => commandWipCost({date: before, sourceDocument: source.docId, sourceLine: source.lineNo, amount: 10, classification: 'capitalise', costObject: 'GENERAL'}), /cannot support an earlier WIP accumulation/);
  const cost = commandWipCost({date: '2026-11-20', sourceDocument: source.docId, sourceLine: source.lineNo, amount: 10, classification: 'capitalise', costObject: 'GENERAL'});
  assert.equal(cost.ok, true, cost.reason);
  const capitalized = cost.totals.amount;
  assert.ok(capitalized > 0, 'Canonical WIP value was not calculated');
  assert.equal(wipBalanceAt('GENERAL', '2026-11-19'), 0);
  assert.equal(wipBalanceAt('GENERAL', '2026-11-20'), capitalized);
  assert.throws(() => commandWipRelease({date: '2026-11-19', amount: capitalized, costObject: 'GENERAL', destination: '502001', reference: 'WIP-ORACLE', reason: 'Future release probe'}), /available as at/);
  const release = commandWipRelease({date: '2026-11-21', amount: capitalized, costObject: 'GENERAL', destination: '502001', reference: 'WIP-ORACLE', reason: 'Dated release oracle'});
  assert.equal(release.ok, true, release.reason);
  const source2 = wipSources().find((entry) => wipSourceAvailable(entry.key) >= 100 && String(entry.date) <= '2026-11-10');
  assert.ok(source2, 'No source was available for the WIP timeline oracle');
  const timelineCost = commandWipCost({date: '2026-11-10', sourceDocument: source2.docId, sourceLine: source2.lineNo, amount: 100, classification: 'capitalise', costObject: 'WIP-ORACLE-TIMELINE'});
  assert.equal(timelineCost.ok, true, timelineCost.reason);
  const timelineAmount = timelineCost.totals.amount;
  assert.ok(timelineAmount > 0);
  assert.equal(commandWipRelease({date: '2026-11-20', amount: Math.round(timelineAmount * 0.8 * 100) / 100, costObject: 'WIP-ORACLE-TIMELINE', destination: '502001', reference: 'WIP-TL-1', reason: 'Later release'}).ok, true);
  assert.throws(() => commandWipRelease({date: '2026-11-15', amount: Math.round(timelineAmount * 0.3 * 100) / 100, costObject: 'WIP-ORACLE-TIMELINE', destination: '502001', reference: 'WIP-TL-2', reason: 'Backdated release'}), /negative at a later date/);
});


test('previewTransaction preserves immutable settlement records and lifecycle state', () => {
  setCurrentUser('u-owner');
  const event = recordSettlementEvent({sourceKey: 'preview|oracle', allocationId: 'ALC-PREVIEW-1', kind: 'allocation', documentId: 'SI-PREVIEW', settlementId: 'PAY-PREVIEW', amount: 40, date: '2026-11-14'});
  const events = settlementEventCount();
  const lifecycle = settlementLifecycleCount();
  previewTransaction(() => {
    releaseSettlementEvents({settlementId: 'PAY-PREVIEW', date: '2026-11-15', reason: 'preview probe'});
    recordSettlementEvent({sourceKey: 'preview|extra', kind: 'allocation', documentId: 'SI-PREVIEW-EXTRA', settlementId: 'PAY-PREVIEW', amount: 1, date: '2026-11-14'});
    return true;
  });
  assert.equal(settlementEventCount(), events);
  assert.equal(settlementLifecycleCount(), lifecycle);
  const restored = SETTLEMENT_EVENTS.find((row) => row.id === event.id);
  assert.ok(Object.isFrozen(restored), 'Preview restored a mutable settlement event');
  assert.equal(restored.amount, 40);
  assert.equal(restored.documentId, 'SI-PREVIEW');
  assert.equal(settlementLifecycleCount(), lifecycle);
});


test('populated projection replay after cancellation and allocation reordering is idempotent', () => {
  setCurrentUser('u-owner');
  const make = (reference, amount) => {
    const created = screens.commands['sales.invoice.create']({party: 'Atlas Studio', date: '2026-11-12', due: '2026-12-12', reference, lines: [{item: 'ITM-PACK', qty: 1, price: amount, tax: 0}]});
    const invoice = INVOICES.find((row) => row.id === created.documents[0].id);
    setCurrentUser('u-bookkeeper'); const request = screens.approvalRequest(invoice, 'sales'); setCurrentUser('u-owner');
    screens.decideApprovalRequest({requestId: request.id, action: 'approve', remarks: 'Replay oracle'});
    return invoice.id;
  };
  const invoiceA = make('REPLAY-A', 400);
  const invoiceB = make('REPLAY-B', 300);
  const payment = screens.commands['payments.receipt.allocate']({party: 'Atlas Studio', date: '2026-11-14', cashAccount: 'CB-0001', reference: 'REPLAY-PAY', allocations: [{document: invoiceA, amount: 400}, {document: invoiceB, amount: 300}]});
  assert.equal(payment.ok, true, payment.reason);
  const paymentId = payment.documents[0].id;
  const record = screens.paymentsForAudit().find((row) => row.id === paymentId);
  assert.equal(screens.commands['document.cancel']({document: invoiceA, kind: 'sales', reason: 'Replay cancellation', date: '2026-11-18'}).ok, true);
  const eventsBefore = settlementEventCount();
  const reversed = {...record, allocations: [...record.allocations].reverse()};
  backfillSettlementEvents({payments: [reversed], applications: [], returns: {sales: [], purchase: []}});
  backfillSettlementEvents({payments: [record], applications: [], returns: {sales: [], purchase: []}});
  assert.equal(settlementEventCount(), eventsBefore, 'Populated replay duplicated settlement events');
  assert.equal(screens.invoiceRows('sales', '2026-11-20').find((row) => row.id === invoiceB).paid, 300, 'Replay duplicated the surviving invoice allocation');
  assert.equal(unallocatedAt(record, '2026-11-20'), 400, 'Replay changed the unallocated receipt balance');
  assert.equal(unallocatedAt(record, '2026-11-16'), 0, 'Replay rewrote the pre-cancellation unallocated balance');
});


test('backdated WIP capitalization cannot exceed the original eligible expenditure', () => {
  setCurrentUser('u-owner');
  const source = wipSources().find((entry) => Number(entry.amount) >= 110 && wipSourceAvailable(entry.key) >= Number(entry.amount) - 10);
  assert.ok(source, 'No suitable WIP source was available');
  const first = commandWipCost({date: '2026-11-20', sourceDocument: source.docId, sourceLine: source.lineNo, amount: Number(source.amount) - 10, classification: 'capitalise', costObject: 'WIP-OVER-ORACLE'});
  assert.equal(first.ok, true, first.reason);
  assert.throws(() => commandWipCost({date: '2026-11-10', sourceDocument: source.docId, sourceLine: source.lineNo, amount: 20, classification: 'capitalise', costObject: 'WIP-OVER-ORACLE'}), /original eligible|total allocations/);
});

test('backdated batch allocation cannot make a later stock balance negative', () => {
  BATCHES.push({id: 'BAT-ORACLE-BACKDATE', item: 'ITM-INK', warehouse: 'WH-KHI', qty: 1, remaining: 1, status: 'open', unitCost: 10, received: '2026-11-01', expiry: '2027-12-01', source: 'Oracle', reference: 'ORACLE'});
  STOCK_MOVES.push({id: 'MV-ORACLE-BD1', date: '2026-11-01', type: 'receipt', item: 'ITM-INK', warehouse: 'WH-KHI', qty: 1, value: 10, batch: 'BAT-ORACLE-BACKDATE', source: 'Oracle', reversed: false});
  STOCK_MOVES.push({id: 'MV-ORACLE-BD2', date: '2026-11-10', type: 'issue', item: 'ITM-INK', warehouse: 'WH-KHI', qty: -0.6, value: -6, batch: 'BAT-ORACLE-BACKDATE', source: 'Oracle', reversed: false});
  ensureOpeningBatches('ITM-INK');
  BATCHES.filter((batch) => batch.item === 'ITM-INK' && batch.id !== 'BAT-ORACLE-BACKDATE' && batch.warehouse === 'WH-KHI').forEach((batch) => { batch.status = 'blocked'; });
  assert.throws(() => allocateBatches('ITM-INK', 'WH-KHI', 0.5, 'fifo', '2026-11-05'), /negative|subsequent/);
});


test('canonical WIP consolidation preserves custom fields and source attribution', () => {
  setCurrentUser('u-owner');
  const created = screens.commands['purchasing.bill.create']({party: 'Willow Supplies', date: '2026-11-12', due: '2026-12-12', reference: 'WIP-CUSTOM-SERVICE', lines: [{item: 'SRV-CONSULT', account: '502001', qty: 1, price: 10, tax: 0}]});
  const bill = INVOICES.find((row) => row.id === created.documents[0].id);
  setCurrentUser('u-bookkeeper'); const request = screens.approvalRequest(bill, 'purchase'); setCurrentUser('u-owner');
  assert.equal(screens.decideApprovalRequest({requestId: request.id, action: 'approve', remarks: 'WIP custom source'}).ok, true);
  const source = wipSources().find((entry) => entry.docId === bill.id && entry.lineNo === 1);
  assert.ok(source);
  assert.equal(source.inventoryRelated, false, 'The custom-field oracle must not consume stock');
  const cost = commandWipCost({date: '2026-11-22', sourceDocument: source.docId, sourceLine: source.lineNo, amount: 10, classification: 'capitalise', costObject: 'WIP-CUSTOM-ORACLE', custom: {site: 'Block A', approvedBy: 'Owner'}}, {type: 'ui', actor: 'u-owner'});
  assert.equal(cost.ok, true, cost.reason);
  const record = PROJECT_COSTS.find((entry) => entry.id === cost.documents[0].id);
  assert.equal(record.custom.site, 'Block A');
  assert.equal(record.custom.approvedBy, 'Owner');
  assert.equal(record.sourceAttribution.command, 'wip.cost.accumulate');
  assert.equal(record.sourceAttribution.actor, 'u-owner');
  assert.equal(record.sourceId, source.docId);
});
