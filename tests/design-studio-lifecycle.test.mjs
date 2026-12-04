// Studio transaction lifecycle: a record that has produced a Core document is
// locked against changes to the mapped financial fields. A school fee bill and
// partial receipt demonstrate linked Core creation, settlement and cancellation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createScreens, INVOICES} from '../docs/design/save/ui/screens.js';
import {chart} from '../docs/design/save/ui/accounting-model.js';
import {setCurrentUser} from '../docs/design/save/ui/access-store.js';
import {createCoreCommandService, commandEnvelope} from '../docs/design/save/ui/core-command-service.js';
import {COMMAND_BY_ID, buildPayloadFromMapping} from '../docs/design/save/ui/business-commands.js';
import {appById, installedDefinition, installationById, recordsFor, createRecord, updateRecord, deleteRecord, publishApp, upgradePreview, upgradeInstallation} from '../docs/design/save/ui/studio-model.js';

const screens = createScreens({
  getCompany: () => 'Northstar Trading',
  range: () => ({from: '2026-11-01', to: '2026-11-30'}),
  navigate: () => {},
  notify: () => {},
  accounts: () => chart,
  trialView: () => '',
});
const service = createCoreCommandService(screens.commands);
const app = installedDefinition(installationById('INST-102'));
const base = {businessId: 'BIZ-NORTH', identityId: 'u-owner', membershipId: 'MEM-001', source: {type: 'studio', applicationId: 'APP-SCHOOL', installationId: 'INST-102'}};

function commandFor(entityId, command) {
  return (app.coreCommands || []).find((item) => item.entityId === entityId && item.command === command);
}

function runMapped(command, record) {
  const payload = buildPayloadFromMapping(COMMAND_BY_ID[command.command], command.mapping, record, app, installationById('INST-102'));
  const envelope = commandEnvelope({...base, command: command.command, payload, source: {...base.source, recordId: record.id, commandId: command.id}, idempotencyKey: `lifecycle:${record.id}:${command.id}`, correlationId: `LIFE-${record.id}`});
  const preview = service.previewEnvelope(envelope);
  assert.equal(preview.ok, true, `${preview.reason || (preview.blockers || []).join(' ')} · ${JSON.stringify(payload)}`);
  return service.executeEnvelope({...envelope, expectedPreview: preview.previewVersion});
}

test('a school fee bill creates a linked invoice, then locks its financial fields', () => {
  const command = commandFor('ENT-SCHOOL-FEEBILL', 'sales.invoice.create');
  const created = createRecord({installation: installationById('INST-102'), app, entityId: 'ENT-SCHOOL-FEEBILL', values: {student: 'STU-001', guardian: 'GRD-002', revenueItem: 'Consulting hour', plan: 'FPL-001', period: 'Lifecycle term', amount: 5000, concession: 0, dueDate: '2026-12-20', internalNote: 'Original note'}});
  assert.equal(created.ok, true, created.reason);
  const record = created.record;
  assert.equal(record.values.coreInvoice, '');
  const result = runMapped(command, record);
  assert.equal(result.ok, true, result.reason);
  const invoiceId = result.documents[0].id;
  assert.match(invoiceId, /^SI-/);
  recordsFor(installationById('INST-102'), 'ENT-SCHOOL-FEEBILL').find((row) => row.id === record.id).values.coreInvoice = invoiceId;
  const invoice = INVOICES.find((row) => row.id === invoiceId);
  assert.ok(invoice);
  assert.equal(invoice.state, 'draft');
  const locked = updateRecord({installation: installationById('INST-102'), app, entityId: 'ENT-SCHOOL-FEEBILL', recordId: record.id, values: {amount: 4500}});
  assert.equal(locked.ok, false);
  assert.match(locked.reason, /produced a Core transaction|Core cancellation/i);
  const note = updateRecord({installation: installationById('INST-102'), app, entityId: 'ENT-SCHOOL-FEEBILL', recordId: record.id, values: {internalNote: 'Corrected internal note'}});
  assert.equal(note.ok, true, note.reason);
  const deletion = deleteRecord({installation: installationById('INST-102'), app, entityId: 'ENT-SCHOOL-FEEBILL', recordId: record.id});
  assert.equal(deletion.ok, false);
  assert.match(deletion.reason, /linked to Core transaction/i);
  const live = appById('APP-SCHOOL');
  const migrated = publishApp(live, {visibility: 'official', notes: 'Migration guard probe'});
  assert.equal(migrated.ok, true, migrated.reason);
  const migration = upgradePreview(installationById('INST-102'), migrated.release.version, {values: {[`ENT-SCHOOL-FEEBILL.amount`]: {'5000': '1000'}}});
  assert.ok(migration.blockers.some((message) => /Core link|financial field/i.test(message)), 'Migration did not protect a Core-linked financial value');
  const refusedUpgrade = upgradeInstallation(installationById('INST-102'), migrated.release.version, {values: {[`ENT-SCHOOL-FEEBILL.amount`]: {'5000': '1000'}}});
  assert.equal(refusedUpgrade.ok, false);
  assert.equal(installationById('INST-102').appVersion, 1);
});

test('a partial fee receipt settles the linked invoice and remains after invoice cancellation', () => {
  const billCommand = commandFor('ENT-SCHOOL-FEEBILL', 'sales.invoice.create');
  const receiptCommand = commandFor('ENT-SCHOOL-PAYMENT', 'payments.receipt.allocate');
  const bill = createRecord({installation: installationById('INST-102'), app, entityId: 'ENT-SCHOOL-FEEBILL', values: {student: 'STU-001', guardian: 'GRD-002', revenueItem: 'Consulting hour', plan: 'FPL-001', period: 'Partial settlement term', amount: 8000, concession: 0, dueDate: '2026-12-20', internalNote: ''}});
  assert.equal(bill.ok, true, bill.reason);
  const invoiceResult = runMapped(billCommand, bill.record);
  assert.equal(invoiceResult.ok, true, invoiceResult.reason);
  const invoiceId = invoiceResult.documents[0].id;
  recordsFor(installationById('INST-102'), 'ENT-SCHOOL-FEEBILL').find((row) => row.id === bill.record.id).values.coreInvoice = invoiceId;
  setCurrentUser('u-bookkeeper');
  const request = screens.approvalRequest(INVOICES.find((row) => row.id === invoiceId), 'sales');
  setCurrentUser('u-owner');
  const decision = screens.decideApprovalRequest({requestId: request.id, action: 'approve', remarks: 'Genuine lifecycle approval'});
  assert.equal(decision.ok, true, decision.reason);
  const payment = createRecord({installation: installationById('INST-102'), app, entityId: 'ENT-SCHOOL-PAYMENT', values: {student: 'STU-001', bill: bill.record.id, amount: 2500, method: 'Bank transfer', receivedOn: '2026-11-30', guardianName: 'Imran Yousuf', coreReceipt: ''}});
  assert.equal(payment.ok, true, payment.reason);
  const receipt = runMapped(receiptCommand, payment.record);
  assert.equal(receipt.ok, true, receipt.reason);
  assert.match(receipt.documents[0].id, /^RCPT-/);
  recordsFor(installationById('INST-102'), 'ENT-SCHOOL-PAYMENT').find((row) => row.id === payment.record.id).values.coreReceipt = receipt.documents[0].id;
  const paidInvoice = screens.invoiceRows('sales').find((row) => row.id === invoiceId);
  assert.equal(paidInvoice.balance, 5500);
  const paymentLock = updateRecord({installation: installationById('INST-102'), app, entityId: 'ENT-SCHOOL-PAYMENT', recordId: payment.record.id, values: {amount: 2000}});
  assert.equal(paymentLock.ok, false);
  const cancel = service.executeEnvelope(commandEnvelope({...base, command: 'document.cancel', payload: {document: invoiceId, kind: 'sales', date: '2026-11-30', reason: 'Corrected fee bill'}, source: {...base.source, recordId: bill.record.id}, idempotencyKey: `cancel:${invoiceId}`, correlationId: 'LIFE-CANCEL'}));
  assert.equal(cancel.ok, true, cancel.reason);
  assert.equal(screens.invoiceRows('sales').find((row) => row.id === invoiceId).state, 'cancelled');
  assert.ok(recordsFor(installationById('INST-102'), 'ENT-SCHOOL-PAYMENT').some((row) => row.id === payment.record.id));
});
