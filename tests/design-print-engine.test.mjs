// Shared document print engine regressions: one frozen snapshot, one versioned
// format, no application shell, truthful status and paper rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import {setCurrentUser} from '../docs/design/save/ui/access-store.js';
import {
  PRINT_FORMATS, PRINT_DOCUMENT_TYPES, resolvePrintFormat, formatsFor,
  buildInvoiceSnapshot, buildPosSnapshot, buildSimpleSnapshot, buildJournalSnapshot, renderPrintHtml,
} from '../docs/design/save/ui/print-engine.js';

const invoice = {
  id: 'SI-PRINT-1', party: 'Atlas Studio', date: '2026-11-20', due: '2026-12-20', state: 'posted',
  net: 200, tax: 20, gross: 220, paid: 50, returned: 10, balance: 160,
  lines: [
    {item: 'ITM-PACK', description: 'Packaging box', qty: 2, price: 60, tax: 10},
    {item: 'ITM-INK', description: 'Printing ink', qty: 1, price: 80, tax: 10},
  ],
};

test('every registered document type resolves one active default format', () => {
  assert.equal(PRINT_DOCUMENT_TYPES.length >= 20, true);
  for (const [type] of PRINT_DOCUMENT_TYPES) {
    const format = resolvePrintFormat(type);
    assert.ok(format, `${type} has no active format`);
    assert.equal(typeof format.id, 'string');
    assert.ok(format.id.length > 4, `${type} has no stable format id`);
    assert.equal(formatsFor(type).length >= 1, true);
  }
  assert.throws(() => resolvePrintFormat('not-a-document'), /No active print format/);
});

test('rendered output excludes the application shell, navigation and controls', () => {
  setCurrentUser('u-owner');
  const snapshot = buildInvoiceSnapshot(invoice, {kind: 'sales'});
  const html = renderPrintHtml(snapshot, resolvePrintFormat('sales-invoice'));
  for (const forbidden of ['<button', '<input', '<select', 'class="shell', 'class="sidebar', 'data-action=', 'design-notice']) {
    assert.equal(html.includes(forbidden), false, `Print output contains application shell fragment ${forbidden}`);
  }
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /@page\{size:A4;margin:12mm\}/);
  assert.match(html, /class="print-sheet"/);
  assert.match(html, /Packaging box/);
  assert.match(html, /Total/);
  assert.match(html, /Atlas Studio/);
});

test('paper, orientation, margins and status produce different truthful output', () => {
  setCurrentUser('u-owner');
  const snapshot = buildInvoiceSnapshot(invoice, {kind: 'sales'});
  const thermal = {...resolvePrintFormat('pos-receipt')};
  const thermalHtml = renderPrintHtml(buildPosSnapshot({id: 'POS-1', date: '2026-11-20', customer: 'Walk-in', net: 100, tax: 10, gross: 110, paid: 110, change: 0, lines: [{item: 'ITM-PACK', description: 'Box', qty: 1, price: 100}]}), thermal);
  assert.match(thermalHtml, /@page\{size:80mm auto;margin:3mm\}/);
  assert.match(thermalHtml, /print-paper-80mm/);
  assert.doesNotMatch(thermalHtml, /Page 1 of/);

  const draft = renderPrintHtml(buildInvoiceSnapshot({...invoice, state: 'draft'}, {kind: 'sales'}), resolvePrintFormat('sales-invoice'));
  assert.match(draft, /DRAFT · NOT A TAX INVOICE/);
  const cancelled = renderPrintHtml(buildInvoiceSnapshot({...invoice, state: 'cancelled'}, {kind: 'sales'}), resolvePrintFormat('sales-invoice'));
  assert.match(cancelled, /CANCELLED · NO ACCOUNTING EFFECT/);
  const posted = renderPrintHtml(snapshot, resolvePrintFormat('sales-invoice'));
  assert.doesNotMatch(posted, /DRAFT · NOT A TAX INVOICE|CANCELLED · NO ACCOUNTING EFFECT/);

  const landscape = {...resolvePrintFormat('sales-invoice'), orientation: 'landscape', margins: 8};
  const landscapeHtml = renderPrintHtml(snapshot, landscape);
  assert.match(landscapeHtml, /@page\{size:A4 landscape;margin:8mm\}/);
});

test('a purchase document uses supplier semantics and no sales-only authority reference', () => {
  setCurrentUser('u-owner');
  const bill = buildInvoiceSnapshot(invoice, {kind: 'purchase'});
  assert.equal(bill.documentType, 'purchase-bill');
  const html = renderPrintHtml(bill, resolvePrintFormat('purchase-bill'));
  assert.match(html, /Purchase bill|Bill to/);
  assert.doesNotMatch(html, /SIMULATED AUTHORITY ACKNOWLEDGEMENT/);
});

test('a frozen snapshot keeps historical values after the live document changes', () => {
  setCurrentUser('u-owner');
  const live = {...invoice, lines: invoice.lines.map((line) => ({...line}))};
  const snapshot = buildInvoiceSnapshot(live, {kind: 'sales'});
  live.party = 'Changed Later Ltd';
  live.lines[0].price = 999;
  const html = renderPrintHtml(snapshot, resolvePrintFormat('sales-invoice'));
  assert.match(html, /Atlas Studio/);
  assert.doesNotMatch(html, /Changed Later Ltd/);
  assert.match(html, /Packaging box/);
  assert.doesNotMatch(html, /999\.00/);
});

test('simple snapshots render journals and reports with no invented authority reference', () => {
  setCurrentUser('u-owner');
  const snapshot = buildSimpleSnapshot({
    documentType: 'journal', documentId: 'JV-1', documentNumber: 'JV-1', state: 'posted', date: '2026-11-20',
    party: 'Owner', reference: 'Accrual', lines: [{description: 'Office expenses', qty: 1, price: 100}],
    totals: {subtotal: 100, net: 100, gross: 100}, notes: 'Internal voucher',
  });
  const html = renderPrintHtml(snapshot, resolvePrintFormat('journal', {audience: 'internal'}));
  assert.match(html, /Internal voucher/);
  assert.match(html, /JV-1/);
  assert.doesNotMatch(html, /SIMULATED AUTHORITY ACKNOWLEDGEMENT/);
});


test('discounted invoice lines print the actual discount, net, tax and total', () => {
  setCurrentUser('u-owner');
  const discounted = {
    id: 'SI-DISCOUNT-1', party: 'Atlas Studio', date: '2026-11-20', due: '2026-12-20', state: 'posted',
    net: 90, tax: 9, gross: 99, paid: 0, returned: 0,
    lines: [{item: 'ITM-PACK', description: 'Discounted packaging', qty: 1, price: 100, discountType: '10', discountValue: '', tax: 10}],
  };
  const snapshot = buildInvoiceSnapshot(discounted, {kind: 'sales'});
  assert.equal(snapshot.lines[0].discount, 10);
  assert.equal(snapshot.lines[0].net, 90);
  assert.equal(snapshot.lines[0].tax, 9);
  assert.equal(snapshot.lines[0].total, 99);
  assert.equal(snapshot.totals.discount, 10);
  const html = renderPrintHtml(snapshot, resolvePrintFormat('sales-invoice'));
  assert.match(html, /Discounted packaging/);
  assert.match(html, /10\.00/);
  assert.match(html, /90\.00/);
  assert.match(html, /9\.00/);
  assert.match(html, /99\.00/);
});

test('journal vouchers print debit and credit lines, not sales columns', () => {
  setCurrentUser('u-owner');
  const snapshot = buildJournalSnapshot({
    number: 'JV-2026-900', date: '2026-11-24', narrative: 'Accrual', reference: 'JV-2026-900', state: 'posted', locked: true,
    lines: [
      {account: '502001', description: 'Office expenses', debit: '12500.00', credit: '0.00', party: '', project: ''},
      {account: '205001', description: 'Accrued liability', debit: '0.00', credit: '12500.00', party: '', project: ''},
    ],
  });
  const html = renderPrintHtml(snapshot, resolvePrintFormat('journal', {audience: 'internal'}));
  assert.match(html, /Total debit/);
  assert.match(html, /Total credit/);
  assert.match(html, /12,500\.00/);
  assert.doesNotMatch(html, />Qty</);
  assert.doesNotMatch(html, />Rate</);
});


test('printing respects the accounting policy captured on the document', () => {
  setCurrentUser('u-owner');
  const invoiceUnderGrossTax = {
    id: 'SI-POLICY-1', party: 'Atlas Studio', date: '2026-11-20', due: '2026-12-20', state: 'posted',
    net: 90, tax: 10, gross: 100,
    accountingPolicy: {taxAfterDiscount: false},
    lines: [{item: 'ITM-PACK', description: 'Policy test', qty: 1, price: 100, discountType: '10', tax: 10}],
  };
  const snapshot = buildInvoiceSnapshot(invoiceUnderGrossTax, {kind: 'sales'});
  assert.equal(snapshot.lines[0].discount, 10);
  assert.equal(snapshot.lines[0].net, 90);
  assert.equal(snapshot.lines[0].tax, 10, 'The captured pre-discount tax policy was not applied');
  assert.equal(snapshot.lines[0].total, 100);
  assert.equal(snapshot.totals.tax, 10);
  assert.equal(snapshot.totals.gross, 100);

  const invoiceUnderNetTax = {...invoiceUnderGrossTax, id: 'SI-POLICY-2', tax: 9, gross: 99, accountingPolicy: {taxAfterDiscount: true}};
  const netSnapshot = buildInvoiceSnapshot(invoiceUnderNetTax, {kind: 'sales'});
  assert.equal(netSnapshot.lines[0].tax, 9);
  assert.equal(netSnapshot.totals.gross, 99);
});


test('POS receipt printing uses authoritative discounted line values', () => {
  setCurrentUser('u-owner');
  const sale = {id: 'POS-DISCOUNT-1', date: '2026-11-20', customer: 'Walk-in', net: 170, tax: 17, gross: 187, paid: 187, change: 0, lines: [
    {item: 'ITM-PACK', qty: 1, price: 100, discount: 10, discountType: 'percent', tax: 10},
    {item: 'ITM-INK', qty: 1, price: 100, discount: 20, discountType: 'amount', tax: 10},
  ]};
  const snapshot = buildPosSnapshot(sale);
  assert.equal(snapshot.lines[0].discount, 10);
  assert.equal(snapshot.lines[0].net, 90);
  assert.equal(snapshot.lines[0].tax, 9);
  assert.equal(snapshot.lines[0].total, 99);
  assert.equal(snapshot.lines[1].discount, 20);
  assert.equal(snapshot.lines[1].net, 80);
  assert.equal(snapshot.lines[1].tax, 8);
  assert.equal(snapshot.lines[1].total, 88);
  assert.equal(snapshot.totals.net, 170);
  assert.equal(snapshot.totals.tax, 17);
  assert.equal(snapshot.totals.gross, 187);
  const html = renderPrintHtml(snapshot, resolvePrintFormat('pos-receipt'));
  assert.match(html, /99\.00/);
  assert.match(html, /88\.00/);
  assert.match(html, /30\.00/);
  assert.match(html, /187\.00/);
  assert.doesNotMatch(html, /100\.00<\/td><\/tr>/);
});
