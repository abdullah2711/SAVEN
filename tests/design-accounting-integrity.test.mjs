import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture, trial, statements, ADVANCE_APPLIED_SEED} from '../docs/design/save/ui/accounting-model.js';
import {OPERATIONAL_DOCUMENTS, STOCK_MOVES, ASSETS, ASSET_MOVEMENTS} from '../docs/design/save/ui/ops-model.js';
import {SESSION_JOURNALS} from '../docs/design/save/ui/ledger-store.js';
import {SUBMISSIONS, reconciliationRows} from '../docs/design/save/ui/integrations-store.js';

const base = fixture('Northstar Trading');
const docs = base.concat(SESSION_JOURNALS);
const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
const balance = (code) => money(docs.reduce((n, d) => n + d.lines.filter((l) => l.account === code).reduce((m, l) => m + Number(l.debit || 0) - Number(l.credit || 0), 0), 0));
const gross = (doc, code, debit = true) => money(doc.lines.filter((l) => l.account === code).reduce((n, l) => n + (debit ? Number(l.debit || 0) - Number(l.credit || 0) : Number(l.credit || 0) - Number(l.debit || 0)), 0));
const allocations = (cutoff = '9999-12-31') => {
  const out = {};
  for (const d of base.filter((x) => (x.docType === 'receipt' || x.docType === 'payment') && x.date <= cutoff)) {
    for (const a of d.allocations || []) out[a.documentId] = money((out[a.documentId] || 0) + Number(a.amount || 0));
  }
  return out;
};
const openTotal = (kind, cutoff) => {
  const applied = allocations(cutoff);
  const source = kind === 'sales' ? 'sales-invoice' : 'purchase-bill';
  const control = kind === 'sales' ? '102001' : '201001';
  const nose = base.filter((d) => d.docType === source && d.date <= cutoff).reduce((n, d) => n + Math.max(0, gross(d, control, kind === 'sales') - (applied[d.id] || 0)), 0);
  const operational = OPERATIONAL_DOCUMENTS.filter((d) => d.kind === kind && d.date <= cutoff).reduce((n, d) => n + d.gross, 0);
  const advanceApplied = kind === 'sales' ? ADVANCE_APPLIED_SEED.filter((a) => a.date <= cutoff).reduce((n, a) => n + a.amount, 0) : 0;
  return money(nose + operational - advanceApplied);
};

test('every seeded journal is balanced and the trial balance closes to zero', () => {
  for (const d of docs) {
    const debit = money(d.lines.reduce((n, l) => n + Number(l.debit || 0), 0));
    const credit = money(d.lines.reduce((n, l) => n + Number(l.credit || 0), 0));
    assert.equal(debit, credit, `${d.id} is not balanced`);
  }
  const openingDebit = money(base.filter((d) => d.date < '2026-11-01').reduce((n, d) => n + d.lines.reduce((m, l) => m + Number(l.debit || 0), 0), 0));
  const openingCredit = money(base.filter((d) => d.date < '2026-11-01').reduce((n, d) => n + d.lines.reduce((m, l) => m + Number(l.credit || 0), 0), 0));
  assert.equal(openingDebit, openingCredit);
  const tb = trial(docs, {from: '2026-11-01', to: '2026-11-30'});
  assert.equal(money(tb.reduce((n, r) => n + Number(r.closingDebit || 0), 0)), money(tb.reduce((n, r) => n + Number(r.closingCredit || 0), 0)));
  assert.equal(statements(docs, {from: '2026-11-01', to: '2026-11-30'}).balanced, true);
});

test('receivables and payables control accounts equal dated open documents', () => {
  assert.equal(balance('102001'), openTotal('sales', '2026-11-30'));
  assert.equal(balance('201001') * -1, openTotal('purchase', '2026-11-30'));
});

test('historical ageing respects the as-at date for every dated allocation', () => {
  const applied = (id, cutoff) => money(base.filter((d) => (d.docType === 'receipt' || d.docType === 'payment') && d.date <= cutoff).reduce((n, d) => n + (d.allocations || []).filter((a) => a.documentId === id).reduce((m, a) => m + a.amount, 0), 0));
  const invoice = base.find((d) => d.id === 'DEMO-SI-001');
  assert.equal(money(gross(invoice, '102001') - applied(invoice.id, '2026-11-04')), 110);
  assert.equal(money(gross(invoice, '102001') - applied(invoice.id, '2026-11-05')), 0);
  for (const d of base.filter((x) => (x.docType === 'receipt' || x.docType === 'payment') && (x.allocations || []).length)) {
    const target = base.find((x) => x.id === d.allocations[0].documentId);
    const before = money(gross(target, target.docType === 'sales-invoice' ? '102001' : '201001', target.docType === 'sales-invoice') - applied(target.id, '2026-11-01'));
    const after = money(gross(target, target.docType === 'sales-invoice' ? '102001' : '201001', target.docType === 'sales-invoice') - applied(target.id, d.date));
    assert.ok(after <= before, `${d.id} increased ${target.id} when applied`);
  }
});

test('every seeded documents allocation points at an earlier document of the right type', () => {
  for (const d of base.filter((x) => x.docType === 'receipt' || x.docType === 'payment')) {
    for (const a of d.allocations || []) {
      const target = base.find((x) => x.id === a.documentId);
      assert.ok(target, `${d.id} allocates to missing ${a.documentId}`);
      assert.ok(target.date <= d.date, `${d.id} allocates to a later document ${a.documentId}`);
      assert.equal(target.docType, a.docType || target.docType);
      assert.ok(a.amount > 0);
    }
  }
});

test('fixed-asset register and general ledger use the same dated postings', () => {
  const registerCost = money(ASSET_MOVEMENTS.filter((m) => m.type === 'acquisition').reduce((n, m) => n + Number(m.amount || 0), 0));
  const registerAccum = money(ASSET_MOVEMENTS.filter((m) => ['opening depreciation', 'depreciation'].includes(m.type)).reduce((n, m) => n + Number(m.amount || 0), 0));
  assert.equal(money(balance('105001') + balance('105002') + balance('105003')), registerCost);
  assert.equal(money(-(balance('106001') + balance('106002') + balance('106003'))), registerAccum);
  assert.equal(money(balance('107001') + balance('107002') + balance('107003')), 0);
});

test('inventory stock value equals the inventory control account', () => {
  const stockValue = money(STOCK_MOVES.reduce((n, m) => n + Number(m.value || 0), 0));
  assert.equal(balance('103001'), stockValue);
  for (const d of OPERATIONAL_DOCUMENTS) {
    const move = STOCK_MOVES.find((m) => m.id === d.stockMove);
    assert.ok(move, `${d.id} has no stock movement`);
    if (d.kind === 'sales') assert.equal(move.invoice, d.id);
    else assert.equal(move.bill, d.id);
  }
});

test('seeded advances and tax adjustments each have exactly one posted journal', () => {
  const ids = ['ADV-2026-0001', 'ADV-2026-0002', 'ADV-2026-0003', 'ADVA-2026-0001', 'ADJ-2026-0001', 'ADJ-2026-0002', 'ADJ-2026-0003', 'ADJ-2026-0004', 'ADJ-2026-0005', 'ADJ-2026-0006'];
  for (const id of ids) {
    const matches = base.filter((d) => d.documentId === id);
    assert.equal(matches.length, 1, `${id} must have exactly one posted journal`);
    const doc = matches[0];
    assert.equal(money(doc.lines.reduce((n, l) => n + Number(l.debit || 0), 0)), money(doc.lines.reduce((n, l) => n + Number(l.credit || 0), 0)), `${id} is not balanced`);
  }
  const application = base.find((d) => d.documentId === 'ADVA-2026-0001');
  assert.equal(gross(application, '203001'), 5000);
  assert.equal(gross(application, '102001', false), 5000);
});

test('statutory reconciliation keeps FBR and PRA differences separate', () => {
  const before = SUBMISSIONS.length;
  SUBMISSIONS.push(
    {id: 'TEST-FBR-X', authority: 'FBR', invoiceId: 'TEST-RECON-X', status: 'simulated-acknowledged', gross: 110, attempt: 1, authorityReference: 'SIM-FBR-X'},
    {id: 'TEST-PRA-X', authority: 'PRA', invoiceId: 'TEST-RECON-X', status: 'simulated-acknowledged', gross: 90, attempt: 1, authorityReference: 'SIM-PRA-X'},
  );
  try {
    const row = reconciliationRows([{id: 'TEST-RECON-X', gross: 100, date: '2026-11-30', party: 'Test', kind: 'sales'}])[0];
    assert.equal(row.fbrDifference, 10);
    assert.equal(row.praDifference, -10);
    assert.equal(row.status, 'difference');
  } finally {
    SUBMISSIONS.splice(before);
  }
});
