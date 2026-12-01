// Simulated statutory integration records and print payloads. No network call.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTHORITIES, INTEGRATION_CONFIG, PACKAGE_ENTITLEMENTS, SUBMISSIONS, integrationProblem,
  isEnabled, simulateSubmission, submissionFor, integrationSummary, reconciliationRows,
  saveIntegrationConfig, testIntegration, setIntegrationEnabled,
} from '../docs/design/save/ui/integrations-store.js';
import {invoicePrintHtml} from '../docs/design/save/ui/integrations.js';

const invoice = (id, opts = {}) => ({id, kind: 'sales', state: 'posted', date: '2026-11-30', party: 'Atlas Studio', net: 100, tax: 10, gross: 110, lines: [{item: 'ITM-PACK', description: 'Packaging carton', qty: 1, price: 100, discount: 0, tax: 10}], buyerRegistrationType: 'Unregistered', ...opts});

test('FBR and PRA have independent registration and payload requirements', () => {
  assert.match(AUTHORITIES.FBR.integrationRoute, /licensed integrator|PRAL/i);
  assert.match(AUTHORITIES.PRA.integrationRoute, /e-IMS|Software Fiscal Device/i);
  assert.ok(AUTHORITIES.FBR.fields.includes('sellerNTNCNIC'));
  assert.ok(AUTHORITIES.PRA.fields.includes('posId'));
  assert.notDeepEqual(AUTHORITIES.FBR.fields, AUTHORITIES.PRA.fields);
  assert.match(AUTHORITIES.FBR.sandboxEndpoint, /postinvoicedata_sb/);
  assert.match(AUTHORITIES.PRA.note, /does not share FBR/i);
});

test('FBR simulated submission returns a clearly simulated reference and does not duplicate accounting', () => {
  const record = simulateSubmission({authority: 'FBR', invoice: invoice('TEST-INT-001'), user: 'Tester'});
  assert.equal(record.status, 'simulated-acknowledged');
  assert.match(record.authorityReference, /^SIM-FBR-/);
  assert.doesNotMatch(record.authorityReference, /^\d/);
  assert.match(record.responseMessage, /No data left SAVEN|not an official/i);
  assert.equal(submissionFor('TEST-INT-001', 'FBR').id, record.id);
  const retry = simulateSubmission({authority: 'FBR', invoice: invoice('TEST-INT-001'), user: 'Tester'});
  assert.equal(retry.duplicateRetry, true);
  assert.equal(SUBMISSIONS.filter((s) => s.invoiceId === 'TEST-INT-001' && s.authority === 'FBR').length, 1);
});

test('credit notes use a distinct statutory document relationship', () => {
  const credit = invoice('TEST-CN-001', {kind: 'credit-note', gross: -110, net: -100, tax: -10, originalInvoice: 'TEST-INT-001'});
  const record = simulateSubmission({authority: 'FBR', invoice: credit, user: 'Tester'});
  assert.equal(record.payload.invoiceType, 'Credit Note');
  assert.equal(record.invoiceKind, 'credit-note');
  assert.equal(submissionFor('TEST-CN-001', 'FBR').originalInvoice, 'TEST-INT-001');
});

test('FBR rejects an invoice with an unclassified item and retains an exception', () => {
  const inv = invoice('TEST-INT-002', {lines: [{item: 'UNMAPPED', description: 'Unknown', qty: 1, price: 10, discount: 0, tax: 10}]});
  const record = simulateSubmission({authority: 'FBR', invoice: inv, user: 'Tester'});
  assert.equal(record.status, 'rejected');
  assert.match(record.responseMessage, /HS-code/);
  assert.equal(record.authorityReference, '');
  assert.equal(record.qrPayload, '');
});

test('PRA remains independently disabled/configured and preserves historical submissions', () => {
  INTEGRATION_CONFIG.PRA.registrationNo = 'PRA-TEST-1';
  INTEGRATION_CONFIG.PRA.posId = 'POS-TEST-1';
  INTEGRATION_CONFIG.PRA.serviceCategory = 'Test services';
  INTEGRATION_CONFIG.PRA.fiscalDeviceRef = 'SFD-TEST-1';
  INTEGRATION_CONFIG.PRA.credentialRef = 'vault://test/pra';
  testIntegration('PRA', 'Tester');
  setIntegrationEnabled('PRA', true, 'Tester');
  assert.equal(isEnabled('PRA'), true);
  const record = simulateSubmission({authority: 'PRA', invoice: invoice('TEST-INT-003'), user: 'Tester'});
  assert.match(record.authorityReference, /^SIM-PRA-/);
  setIntegrationEnabled('PRA', false, 'Tester');
  assert.equal(isEnabled('PRA'), false);
  assert.equal(submissionFor('TEST-INT-003', 'PRA').id, record.id);
  assert.match(integrationProblem('PRA'), /disabled/i);
});

test('statutory register reconciliation exposes unsubmitted and submitted records without fake success', () => {
  const rows = reconciliationRows([invoice('TEST-INT-001'), invoice('TEST-INT-999')]);
  assert.equal(rows.find((r) => r.invoice.id === 'TEST-INT-001').status, 'consistent');
  assert.equal(rows.find((r) => r.invoice.id === 'TEST-INT-999').status, 'not submitted');
  const summary = integrationSummary([invoice('TEST-INT-001'), invoice('TEST-INT-999')]);
  assert.equal(summary.total, 2);
  assert.equal(summary.unsubmitted, 1);
});

test('electronic invoice print format never invents an official number or QR', () => {
  const submission = submissionFor('TEST-INT-001', 'FBR');
  const html = invoicePrintHtml(invoice('TEST-INT-001'), 'FBR', submission);
  assert.match(html, /SIMULATED STATUTORY DOCUMENT/);
  assert.match(html, /not submitted to FBR/i);
  assert.match(html, /SIM-FBR-/);
  assert.doesNotMatch(html, /<img/i);
  assert.match(html, /No official QR|verification QR is not available/i);
  const standard = invoicePrintHtml(invoice('TEST-INT-999'), 'standard', null);
  assert.match(standard, /SAVEN tax invoice/);
  assert.doesNotMatch(standard, /SIMULATED STATUTORY/);
});

test('POS receipt uses a receipt-width layout with operator and tender detail', () => {
  const sale = invoice('SI-2026-999', {paid: 110, change: 0, operator: 'A. Rehman', till: 'TILL-2026-001', time: '14:43:10', tenders: [{method: 'cash', methodName: 'Front desk cash', amount: 110}]});
  const html = invoicePrintHtml(sale, 'pos', null);
  assert.match(html, /receipt-sheet/);
  assert.match(html, /SA7EN · SALES RECEIPT/);
  assert.match(html, /Served by A\. Rehman · TILL-2026-001/);
  assert.match(html, /Front desk cash/);
  assert.match(html, /Thank you for your business/);
  assert.doesNotMatch(html, /SIMULATED STATUTORY DOCUMENT/);
});

test('package entitlement blocks a connector that is not included', () => {
  const original = PACKAGE_ENTITLEMENTS.PRA;
  PACKAGE_ENTITLEMENTS.PRA = false;
  assert.match(integrationProblem('PRA'), /not included in the current package/i);
  PACKAGE_ENTITLEMENTS.PRA = original;
});

test('standard print output follows the selected template header, footer and field set', () => {
  const html = invoicePrintHtml(invoice('PRINT-TPL-001'), 'standard', null, {name: 'Custom invoice', header: 'Custom Letterhead Ltd', footer: 'Custom footer terms', version: 4, paper: 'A4', orientation: 'Portrait', fields: ['Document number', 'Date', 'Party', 'Totals', 'Terms']});
  assert.match(html, /Custom Letterhead Ltd/);
  assert.match(html, /Custom footer terms/);
  assert.match(html, /template v4/);
  assert.doesNotMatch(html, /print-lines/);
  assert.match(html, /Payment terms/);
});
