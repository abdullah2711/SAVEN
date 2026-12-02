// Print format resolution and truthful statutory output.
// These checks do not claim authority submission; they verify that a simulated
// acknowledgement can never become a fabricated official reference or QR.
import test from 'node:test';
import assert from 'node:assert/strict';
import {invoicePrintHtml} from '../docs/design/save/ui/integrations.js';

const invoice = {
  id: 'SI-PRINT-001',
  kind: 'sales-invoice',
  date: '2026-11-30',
  due: '2026-12-30',
  party: 'Atlas Studio',
  buyerRegistration: 'NTN-1234567',
  lines: [{item: 'ITM-PACK', description: 'Packaging carton', qty: 2, price: 100, discount: 0, tax: 10}],
  net: 200,
  tax: 20,
  gross: 220,
  terms: '30',
};

const template = {
  name: 'A4 invoice',
  document: 'Sales invoice',
  header: 'Northstar Trading (Pvt) Ltd',
  footer: 'Registered in Karachi',
  fields: ['Document number', 'Date', 'Party', 'Lines', 'Totals', 'Terms'],
  paper: 'A4',
  orientation: 'Portrait',
  version: 3,
  qr: false,
};

test('a standard business document uses the selected template version and visible fields', () => {
  const html = invoicePrintHtml(invoice, 'standard', null, template);
  assert.match(html, /A4 invoice/);
  assert.match(html, /SI-PRINT-001/);
  assert.match(html, /Atlas Studio/);
  assert.match(html, /template v3/);
  assert.match(html, /Registered in Karachi/);
  assert.match(html, /SAVEN BUSINESS DOCUMENT/);
  assert.match(html, /Payment terms/);
  assert.doesNotMatch(html, /Bank details:/);
  assert.doesNotMatch(html, /official reference/i);
  assert.doesNotMatch(html, /SIMULATED/);
});

test('a template can omit totals and still print the selected fields truthfully', () => {
  const html = invoicePrintHtml(invoice, 'standard', null, {...template, fields: ['Document number', 'Date', 'Lines'], footer: 'No totals copy'});
  assert.match(html, /No totals copy/);
  assert.doesNotMatch(html, /<tfoot>/);
  assert.doesNotMatch(html, /Payment terms:/);
  assert.match(html, /SI-PRINT-001/);
});

test('receipt paper and orientation are applied without inventing a statutory QR', () => {
  const html = invoicePrintHtml(invoice, 'standard', null, {...template, paper: '80 mm', orientation: 'Landscape', qr: true});
  assert.match(html, /paper-80-mm/);
  assert.match(html, /landscape/);
  assert.match(html, /SAVEN BUSINESS DOCUMENT/);
  assert.doesNotMatch(html, /<svg/);
  assert.doesNotMatch(html, /data:image/);
  assert.doesNotMatch(html, /official reference/i);
});

test('a simulated FBR acknowledgement is labelled and never shown as an official reference or QR', () => {
  const html = invoicePrintHtml(invoice, 'FBR', {simulated: true, authorityReference: 'SIM-FBR-0001', qrPayload: '', responseMessage: 'Simulated local acknowledgement'});
  assert.match(html, /SIMULATED STATUTORY DOCUMENT/);
  assert.match(html, /NOT SUBMITTED TO FBR/);
  assert.match(html, /SIM-FBR-0001/);
  assert.match(html, /Simulated local acknowledgement/);
  assert.match(html, /No official QR/);
  assert.doesNotMatch(html, /<svg/);
});

test('an unsubmitted statutory document says so and carries no official reference', () => {
  const html = invoicePrintHtml(invoice, 'PRA', null);
  assert.match(html, /NOT SUBMITTED TO PRA/);
  assert.match(html, /Not submitted/);
  assert.match(html, /No official QR/);
  assert.doesNotMatch(html, /Official invoice number/i);
  assert.doesNotMatch(html, /<svg/);
});
