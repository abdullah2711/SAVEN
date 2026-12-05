// Architectural closure regressions for the 6 December 2026 supervisor
// mandate. Each test independently calculates the expected accounting or
// operational outcome; a balanced ledger or successful status is not enough.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createScreens, INVOICES, PROJECT_COSTS} from '../docs/design/save/ui/screens.js';
import {chart, ITEMS} from '../docs/design/save/ui/accounting-model.js';
import {setCurrentUser} from '../docs/design/save/ui/access-store.js';
import {STOCK_MOVES, BATCHES, WAREHOUSES, stockBalances, stockQuantityAt} from '../docs/design/save/ui/ops-model.js';
import {SESSION_JOURNALS} from '../docs/design/save/ui/ledger-store.js';
import * as inventory from '../docs/design/save/ui/inventory.js';
import * as wip from '../docs/design/save/ui/wip.js';
import * as assets from '../docs/design/save/ui/assets.js';
import * as hrm from '../docs/design/save/ui/hrm.js';
import {reverseWipCost, recalculateWipRelease} from '../docs/design/save/ui/wip-recalc.js';
import {accrueCommissionForInvoice, recoverCommissionForReturn} from '../docs/design/save/ui/commission-recalc.js';
import {COMMISSIONS} from '../docs/design/save/ui/hrm.js';
import {SETTINGS_STATE} from '../docs/design/save/ui/settings-store.js';
import {allocatedAt, backfillSettlementEvents} from '../docs/design/save/ui/settlement-events.js';

const ARCH = 'ITM-ARCH';
const ARCH_WH = 'WH-ARCH';
const WIP_ITEM = 'ITM-WIP';
const WIP_WH = 'WH-WIP';
if (!ITEMS.some((item) => item.code === ARCH)) ITEMS.push({code: ARCH, name: 'Architecture test item', group: 'Testing', unit: 'piece', description: 'Quantity and valuation oracle', income: '402001', expense: '502001', tax: '', salesTax: '', purchaseTax: '', tracked: true, salePrice: 20, purchasePrice: 10, reorder: 0, leadTime: 0, status: 'Active', batchPolicy: 'none', batchMethod: 'fifo', costingPolicy: 'weighted-average'});
if (!ITEMS.some((item) => item.code === WIP_ITEM)) ITEMS.push({code: WIP_ITEM, name: 'WIP stock oracle', group: 'Testing', unit: 'piece', description: 'WIP inventory oracle', income: '402001', expense: '502001', tax: '', salesTax: '', purchaseTax: '', tracked: true, salePrice: 20, purchasePrice: 10, reorder: 0, leadTime: 0, status: 'Active', batchPolicy: 'none', batchMethod: 'fifo', costingPolicy: 'weighted-average'});
for (const [code, name] of [[ARCH_WH, 'Architecture warehouse'], [WIP_WH, 'WIP oracle warehouse']]) if (!WAREHOUSES.some((warehouse) => warehouse.code === code)) WAREHOUSES.push({code, name, location: 'HQ', address: 'Test', custodian: 'Test', bins: 'T1', active: true});

let reportTo = '2026-11-30';
const screens = createScreens({
  getCompany: () => 'Northstar Trading',
  range: () => ({from: '2026-11-01', to: reportTo}),
  navigate: () => {},
  notify: () => {},
  accounts: () => chart,
  trialView: () => '',
});

function approve(kind, id) {
  const document = INVOICES.find((row) => row.id === id);
  setCurrentUser('u-bookkeeper');
  const request = screens.approvalRequest(document, kind);
  setCurrentUser('u-owner');
  const decision = screens.decideApprovalRequest({requestId: request.id, action: 'approve', remarks: 'Architecture oracle'});
  assert.equal(decision.ok, true, decision.reason);
}

function postInvoice(kind, id) { approve(kind, id); }

function createInvoice(reference, date, amount, extra = {}) {
  const created = screens.commands['sales.invoice.create']({party: 'Atlas Studio', date, due: date, reference, lines: [{item: 'ITM-PACK', qty: 1, price: amount, tax: 0, ...extra}]});
  assert.equal(created.ok, true, created.reason);
  postInvoice('sales', created.documents[0].id);
  return created.documents[0].id;
}

function journal(id) { return SESSION_JOURNALS.find((entry) => entry.id === id); }

test('backdated inventory issues cannot precede stock or create a later negative balance', () => {
  setCurrentUser('u-owner');
  inventory.commandStockReceipt({item: ARCH, warehouse: ARCH_WH, qty: 1, unitCost: 10, date: '2026-11-10', reference: 'ARCH-R1'});
  inventory.commandStockIssue({item: ARCH, warehouse: ARCH_WH, qty: 1, date: '2026-11-20', reference: 'ARCH-I1'});
  assert.throws(() => inventory.commandStockIssue({item: ARCH, warehouse: ARCH_WH, qty: 1, date: '2026-11-15', reference: 'ARCH-BACK'}), /negative|subsequent/i);
  assert.throws(() => inventory.commandStockIssue({item: ARCH, warehouse: ARCH_WH, qty: 1, date: '2026-11-01', reference: 'ARCH-BEFORE'}), /Only 0|negative/i);
  assert.equal(STOCK_MOVES.some((movement) => movement.reference === 'ARCH-BACK' || movement.reference === 'ARCH-BEFORE'), false);
});

test('canonical inventory commands retain configured quantity precision', () => {
  setCurrentUser('u-owner');
  inventory.commandStockReceipt({item: ARCH, warehouse: ARCH_WH, qty: 1, unitCost: 10, date: '2026-11-01', reference: 'ARCH-P1'});
  const issued = inventory.commandStockIssue({item: ARCH, warehouse: ARCH_WH, qty: 0.125, date: '2026-11-02', reference: 'ARCH-P2'});
  assert.equal(issued.documents[0].qty, 0.125);
  assert.equal(STOCK_MOVES.find((movement) => movement.reference === 'ARCH-P2').qty, -0.125);
});

test('a backdated receipt revalues later issues and posts a dated COGS adjustment', () => {
  setCurrentUser('u-owner');
  const item = 'ITM-ARCH-REVAL';
  if (!ITEMS.some((entry) => entry.code === item)) ITEMS.push({code: item, name: 'Revaluation oracle', group: 'Testing', unit: 'piece', tracked: true, income: '402001', expense: '502001', salePrice: 20, purchasePrice: 10, status: 'Active', batchPolicy: 'none', batchMethod: 'fifo', costingPolicy: 'weighted-average'});
  inventory.commandStockReceipt({item, warehouse: ARCH_WH, qty: 10, unitCost: 5, date: '2026-11-01', reference: 'REVAL-R1'});
  inventory.commandStockIssue({item, warehouse: ARCH_WH, qty: 10, date: '2026-11-03', reference: 'REVAL-I1'});
  const issue = STOCK_MOVES.find((movement) => movement.reference === 'REVAL-I1');
  assert.equal(issue.value, -50);
  inventory.commandStockReceipt({item, warehouse: ARCH_WH, qty: 10, unitCost: 15, date: '2026-11-02', reference: 'REVAL-R2'});
  assert.equal(issue.value, -100, 'Backdated receipt did not propagate the revised weighted average to COGS');
  const adjustment = SESSION_JOURNALS.find((entry) => String(entry.id).startsWith('RECALC-') && entry.reference === 'RCV-' + STOCK_MOVES.find((movement) => movement.reference === 'REVAL-R2').id + '-2026-11-03');
  assert.ok(adjustment, 'No linked receipt-revaluation journal was posted');
  assert.equal(adjustment.date, '2026-11-03');
  const cogs = adjustment.lines.filter((line) => line.account === '501001').reduce((sum, line) => sum + Number(line.debit || 0), 0);
  const inventoryCredit = adjustment.lines.filter((line) => line.account === '103001').reduce((sum, line) => sum + Number(line.credit || 0), 0);
  assert.equal(cogs, 50);
  assert.equal(inventoryCredit, 50);
  assert.equal(issue.correctionHistory.at(-1).before, -50);
  assert.equal(issue.correctionHistory.at(-1).after, -100);
});

test('advance release is a separate dated reclassification and preserves the earlier application posting', () => {
  setCurrentUser('u-owner');
  const invoiceId = createInvoice('ADV-ARCH-INV', '2026-11-15', 400);
  const advance = screens.commands['payments.advance.create']({party: 'Atlas Studio', direction: 'receive', date: '2026-11-10', amount: 200, cashAccount: 'CB-0001'});
  assert.equal(advance.ok, true, advance.reason);
  const applied = screens.commands['payments.advance.apply']({advance: advance.documents[0].id, document: invoiceId, amount: 200, date: '2026-11-16'});
  assert.equal(applied.ok, true, applied.reason);
  const applicationId = applied.documents[0].id;
  assert.equal(screens.commands['document.cancel']({document: invoiceId, kind: 'sales', reason: 'Advance lifecycle oracle', date: '2026-11-25'}).ok, true);
  const before = screens.journalDocsForLedger('2026-11-24');
  assert.equal(before.some((entry) => entry.id === 'GL-' + applicationId), true, 'Historical ledger lost the original advance application');
  const releases = before.concat(screens.journalDocsForLedger('2026-11-25')).filter((entry) => String(entry.id).startsWith('GL-AREL-' + applicationId));
  assert.ok(releases.length, 'No separately dated advance release journal exists');
  assert.equal(releases[0].date, '2026-11-25');
  assert.equal(releases[0].lines.filter((line) => line.account === '102001').reduce((sum, line) => sum + Number(line.debit || 0), 0), 200);
  assert.equal(screens.coreReconciliation('2026-11-24').receivables.difference, 0);
  assert.equal(screens.coreReconciliation('2026-11-25').receivables.difference, 0);
});

test('a backdated advance application cannot over-allocate an invoice after later receipts', () => {
  setCurrentUser('u-owner');
  const invoiceId = createInvoice('ADV-OVER-INV', '2026-11-25', 300);
  const advance = screens.commands['payments.advance.create']({party: 'Atlas Studio', direction: 'receive', date: '2026-11-20', amount: 200, cashAccount: 'CB-0001'});
  const receipt = screens.commands['payments.receipt.allocate']({party: 'Atlas Studio', date: '2026-11-28', cashAccount: 'CB-0001', reference: 'ADV-OVER-RCPT', allocations: [{document: invoiceId, amount: 300}]});
  assert.equal(receipt.ok, true, receipt.reason);
  assert.throws(() => screens.commands['payments.advance.apply']({advance: advance.documents[0].id, document: invoiceId, amount: 200, date: '2026-11-26'}), /over-settled|over-allocated/i);
});

test('returns cannot precede their invoice or repeat a source line', () => {
  setCurrentUser('u-owner');
  const invoiceId = createInvoice('RET-ARCH-INV', '2026-11-15', 200);
  assert.throws(() => screens.commands['sales.return.create']({invoice: invoiceId, date: '2026-11-10', reason: 'Before source', lines: [{sourceLine: 1, qty: 1}]}), /cannot precede/);
  assert.throws(() => screens.commands['sales.return.create']({invoice: invoiceId, date: '2026-11-16', reason: 'Duplicate line', lines: [{sourceLine: 1, qty: 1}, {sourceLine: 1, qty: 1}]}), /more than once/i);
});

test('a full return of a discounted invoice preserves the historical net and tax', () => {
  setCurrentUser('u-owner');
  const created = screens.commands['sales.invoice.create']({party: 'Atlas Studio', date: '2026-11-15', due: '2026-11-15', reference: 'DISC-ARCH', lines: [{item: 'ITM-PACK', qty: 2, price: 100, discountType: 'percent', discountValue: 10, tax: 10}]});
  assert.equal(created.ok, true, created.reason);
  postInvoice('sales', created.documents[0].id);
  const invoice = INVOICES.find((row) => row.id === created.documents[0].id);
  assert.equal(invoice.net, 180);
  assert.equal(invoice.tax, 18);
  const returned = screens.commands['sales.return.create']({invoice: invoice.id, date: '2026-11-16', reason: 'Discounted full return', lines: [{sourceLine: 1, qty: 2}]});
  assert.equal(returned.ok, true, returned.reason);
  assert.equal(returned.totals.net, 180);
  assert.equal(returned.totals.tax, 18);
  assert.equal(returned.totals.gross, 198);
  const record = screens.returns().find((row) => row.id === returned.documents[0].id);
  assert.equal(record.net, 180);
  assert.equal(record.gross, 198);
  const journalDoc = screens.journalDocsForLedger('2026-11-30').find((row) => row.id === 'GL-' + record.id);
  assert.ok(journalDoc);
  const byAccount = (account) => journalDoc.lines.filter((line) => line.account === account).reduce((sum, line) => ({debit: sum.debit + Number(line.debit || 0), credit: sum.credit + Number(line.credit || 0)}), {debit: 0, credit: 0});
  assert.deepEqual(byAccount('404001'), {debit: 180, credit: 0});
  assert.deepEqual(byAccount('202001'), {debit: 18, credit: 0});
  assert.deepEqual(byAccount('102001'), {debit: 0, credit: 198});
});

test('WIP capitalisation from inventory creates a matching stock issue, and reversal preserves earlier WIP history', () => {
  setCurrentUser('u-owner');
  const bill = screens.commands['purchasing.bill.create']({party: 'Willow Supplies', date: '2026-11-01', due: '2026-12-01', reference: 'WIP-ARCH-BILL', lines: [{item: WIP_ITEM, account: '103001', qty: 5, price: 10, tax: 0}]});
  assert.equal(bill.ok, true, bill.reason);
  postInvoice('purchase', bill.documents[0].id);
  inventory.commandStockReceipt({item: WIP_ITEM, warehouse: WIP_WH, qty: 5, unitCost: 10, date: '2026-11-01', reference: 'WIP-ARCH-STOCK'});
  const source = wip.wipSources().find((entry) => entry.docId === bill.documents[0].id && entry.lineNo === 1);
  assert.ok(source);
  assert.equal(source.inventoryRelated, true);
  const cost = wip.commandWipCost({date: '2026-11-05', sourceDocument: source.docId, sourceLine: source.lineNo, amount: 50, classification: 'capitalise', costObject: 'WIP-ARCH-OBJ'});
  assert.equal(cost.ok, true, cost.reason);
  const costRecord = PROJECT_COSTS.find((row) => row.id === cost.documents[0].id);
  assert.equal(costRecord.stockMovementIds.length, 1, 'WIP capitalisation did not create an operational stock issue');
  const movement = STOCK_MOVES.find((row) => row.id === costRecord.stockMovementIds[0]);
  assert.equal(movement.qty, -5);
  assert.equal(movement.value, -50);
  assert.equal(stockQuantityAt(WIP_ITEM, WIP_WH, '2026-11-06'), 0);
  assert.equal(wip.wipBalanceAt('WIP-ARCH-OBJ', '2026-11-05'), 50);
  const bill2 = screens.commands['purchasing.bill.create']({party: 'Willow Supplies', date: '2026-11-02', due: '2026-12-02', reference: 'WIP-ARCH-BILL2', lines: [{item: WIP_ITEM, account: '103001', qty: 5, price: 10, tax: 0}]});
  assert.equal(bill2.ok, true, bill2.reason);
  postInvoice('purchase', bill2.documents[0].id);
  inventory.commandStockReceipt({item: WIP_ITEM, warehouse: WIP_WH, qty: 5, unitCost: 10, date: '2026-11-02', reference: 'WIP-ARCH-STOCK2'});
  const source2 = wip.wipSources().find((entry) => entry.docId === bill2.documents[0].id && entry.lineNo === 1);
  assert.ok(source2);
  const reversed = wip.commandWipCost({date: '2026-11-10', sourceDocument: source2.docId, sourceLine: source2.lineNo, amount: 50, classification: 'capitalise', costObject: 'WIP-HISTORY-OBJ'});
  assert.equal(reversed.ok, true, reversed.reason);
  const release = wip.commandWipRelease({date: '2026-11-19', amount: 50, costObject: 'WIP-HISTORY-OBJ', destination: '502001', reference: 'WIP-HIST-REL', reason: 'History oracle'});
  assert.equal(release.ok, true, release.reason);
  const reversal = reverseWipCost({costId: reversed.documents[0].id, date: '2026-11-25', sourceId: 'WIP-HIST-REV', reason: 'Later reversal'});
  assert.equal(reversal.ok, false, 'A reversal that would make a later WIP release negative was allowed');
  const bill3 = screens.commands['purchasing.bill.create']({party: 'Willow Supplies', date: '2026-11-03', due: '2026-12-03', reference: 'WIP-ARCH-BILL3', lines: [{item: WIP_ITEM, account: '103001', qty: 2, price: 10, tax: 0}]});
  assert.equal(bill3.ok, true, bill3.reason);
  postInvoice('purchase', bill3.documents[0].id);
  inventory.commandStockReceipt({item: WIP_ITEM, warehouse: WIP_WH, qty: 2, unitCost: 10, date: '2026-11-03', reference: 'WIP-ARCH-STOCK3'});
  const source3 = wip.wipSources().find((entry) => entry.docId === bill3.documents[0].id && entry.lineNo === 1);
  const unlinked = wip.commandWipCost({date: '2026-11-12', sourceDocument: source3.docId, sourceLine: source3.lineNo, amount: 20, classification: 'capitalise', costObject: 'WIP-HISTORY-2'});
  assert.equal(unlinked.ok, true, unlinked.reason);
  assert.equal(wip.wipBalanceAt('WIP-HISTORY-2', '2026-11-15'), 20);
  const reversed2 = reverseWipCost({costId: unlinked.documents[0].id, date: '2026-11-25', sourceId: 'WIP-HIST-REV-2', reason: 'Later reversal'});
  assert.equal(reversed2.ok, true, reversed2.reason);
  assert.equal(wip.wipBalanceAt('WIP-HISTORY-2', '2026-11-20'), 20, 'A later reversal removed an earlier historical WIP balance');
  assert.equal(wip.wipBalanceAt('WIP-HISTORY-2', '2026-11-26'), 0);
});

test('canonical depreciation rejects future and closed-period dates and acquisition chronology is governed', () => {
  setCurrentUser('u-owner');
  assert.throws(() => assets.commandDepreciationRun({date: '2026-12-31', reference: 'Future'}), /future|open period/i);
  assert.throws(() => assets.commandDepreciationRun({date: '2026-10-31', reference: 'Closed'}), /open period|locked/i);
  assert.throws(() => assets.commandDepreciationRun({date: '2026-11-30', reference: 'Duplicate seeded run'}), /already been run/i);
  assert.throws(() => assets.commandAssetAcquire({code: 'AST-ARCH-BAD', name: 'Chronology', category: 'CAT-FF', date: '2026-11-10', inService: '2026-11-01', cost: 1000, life: 7, rate: 15}), /cannot precede/);
});

test('canonical payroll creation refuses a duplicate run for the same period', () => {
  setCurrentUser('u-owner');
  assert.throws(() => hrm.commandPayrollRun({period: '2026-10', date: '2026-10-31', bankAccount: 'CB-0001'}), /already exists/);
  const first = hrm.commandPayrollRun({period: '2026-11', date: '2026-11-30', bankAccount: 'CB-0001'});
  assert.equal(first.ok, true, first.reason);
  assert.throws(() => hrm.commandPayrollRun({period: '2026-11', date: '2026-11-29', bankAccount: 'CB-0001'}), /already exists/);
});

test('commission recovery reverses the historical expense and payable accounts', () => {
  setCurrentUser('u-owner');
  const accrued = accrueCommissionForInvoice({invoiceId: 'SI-ARCH-COMM', base: 100000, date: '2026-11-20', employee: 'EMP-003', planCode: 'CP-SALES', sourceId: 'COMM-ARCH-ACC'});
  assert.equal(accrued.ok, true, accrued.reason);
  const original = COMMISSIONS.find((row) => row.id === accrued.commissionId);
  const historicalExpense = original.expenseAccount;
  const historicalPayable = original.recipientAccount;
  const previousExpense = SETTINGS_STATE.payroll.commissionExpenseAccount;
  const previousPayable = SETTINGS_STATE.payroll.commissionPayableAccount;
  try {
    SETTINGS_STATE.payroll.commissionExpenseAccount = '509999 · Changed expense';
    SETTINGS_STATE.payroll.commissionPayableAccount = '209999 · Changed payable';
    const recovered = recoverCommissionForReturn({invoiceId: 'SI-ARCH-COMM', returnId: 'SR-ARCH-COMM', base: 50000, date: '2026-11-22', sourceId: 'SR-ARCH-COMM'});
    assert.equal(recovered.ok, true, recovered.reason);
    const recoveryJournal = SESSION_JOURNALS.find((entry) => entry.id === recovered.journalIds[0]);
    assert.ok(recoveryJournal);
    assert.equal(recoveryJournal.lines.some((line) => line.account === '509999' || line.account === '209999'), false);
    assert.equal(recoveryJournal.lines.some((line) => line.account === historicalExpense), true);
    assert.equal(recoveryJournal.lines.some((line) => line.account === historicalPayable), true);
  } finally {
    SETTINGS_STATE.payroll.commissionExpenseAccount = previousExpense;
    SETTINGS_STATE.payroll.commissionPayableAccount = previousPayable;
  }
});

test('financial position and canonical report reads honour historical dates and filters', () => {
  setCurrentUser('u-owner');
  const invoiceId = createInvoice('REPORT-ARCH-INV', '2026-11-20', 500);
  reportTo = '2026-11-21';
  const early = screens.reportPage('position');
  const earlyTotal = /Total assets<\/span><strong class="numeric">([\d,.]+)/.exec(early)?.[1];
  reportTo = '2026-11-30';
  const late = screens.reportPage('position');
  const lateTotal = /Total assets<\/span><strong class="numeric">([\d,.]+)/.exec(late)?.[1];
  assert.ok(earlyTotal && lateTotal);
  assert.notEqual(earlyTotal, lateTotal, 'Financial position ignored the historical end date');
  const receipt = screens.commands['payments.receipt.allocate']({party: 'Atlas Studio', date: '2026-11-25', cashAccount: 'CB-0001', reference: 'REPORT-ARCH-RCPT', allocations: [{document: invoiceId, amount: 500}]});
  assert.equal(receipt.ok, true, receipt.reason);
  const short = screens.commands['report.read']({report: 'trial-balance', filters: {from: '2026-11-01', to: '2026-11-05'}, limit: 1000});
  const long = screens.commands['report.read']({report: 'trial-balance', filters: {from: '2026-11-01', to: '2026-11-30'}, limit: 1000});
  assert.equal(short.ok, true);
  assert.notEqual(short.totals.debit, long.totals.debit, 'Trial balance ignored the requested period filter');
  const shortProfit = screens.commands['report.read']({report: 'profit-loss', filters: {from: '2026-11-01', to: '2026-11-05'}, limit: 1000});
  const longProfit = screens.commands['report.read']({report: 'profit-loss', filters: {from: '2026-11-01', to: '2026-11-30'}, limit: 1000});
  assert.equal(shortProfit.ok, true);
  assert.notEqual(shortProfit.totals.profit, longProfit.totals.profit, 'Profit and loss ignored the requested period filter');
  const inventoryReport = screens.commands['report.read']({report: 'stock-balances', filters: {item: ARCH}, limit: 1000});
  assert.equal(inventoryReport.ok, true);
  assert.equal(inventoryReport.data.length, 1, 'Stock balances returned raw movements instead of one aggregated balance');
  assert.equal(inventoryReport.data[0].item, ARCH);
  assert.equal(inventoryReport.data[0].qty, stockBalances('2026-11-30').filter((row) => row.item === ARCH && row.warehouse === ARCH_WH).reduce((sum, row) => sum + row.qty, 0));
  const invoicesReport = screens.commands['report.read']({report: 'invoices', filters: {from: '2026-11-01', to: '2026-11-19'}, limit: 1000});
  assert.equal(invoicesReport.ok, true);
  assert.equal(invoicesReport.data.every((row) => row.date <= '2026-11-19'), true);
});


test('a later WIP release correction does not rewrite the earlier released amount', () => {
  setCurrentUser('u-owner');
  const bill = screens.commands['purchasing.bill.create']({party: 'Willow Supplies', date: '2026-11-04', due: '2026-12-04', reference: 'WIP-CORR-BILL', lines: [{item: WIP_ITEM, account: '103001', qty: 10, price: 10, tax: 0}]});
  assert.equal(bill.ok, true, bill.reason);
  postInvoice('purchase', bill.documents[0].id);
  inventory.commandStockReceipt({item: WIP_ITEM, warehouse: WIP_WH, qty: 10, unitCost: 10, date: '2026-11-04', reference: 'WIP-CORR-STOCK'});
  const source = wip.wipSources().find((entry) => entry.docId === bill.documents[0].id && entry.lineNo === 1);
  const cost = wip.commandWipCost({date: '2026-11-10', sourceDocument: source.docId, sourceLine: source.lineNo, amount: 100, classification: 'capitalise', costObject: 'WIP-CORR-OBJ'});
  assert.equal(cost.ok, true, cost.reason);
  const release = wip.commandWipRelease({date: '2026-11-20', amount: 80, costObject: 'WIP-CORR-OBJ', destination: '502001', reference: 'WIP-CORR-REL', reason: 'Initial release'});
  assert.equal(release.ok, true, release.reason);
  assert.equal(wip.wipBalanceAt('WIP-CORR-OBJ', '2026-11-22'), 20);
  const corrected = recalculateWipRelease({releaseId: release.documents[0].id, newAmount: 60, date: '2026-11-25', sourceId: 'WIP-CORR-ADJ', reason: 'Later correction'});
  assert.equal(corrected.ok, true, corrected.reason);
  assert.equal(corrected.difference, -20);
  assert.equal(wip.wipBalanceAt('WIP-CORR-OBJ', '2026-11-22'), 20, 'A later correction rewrote the earlier released amount');
  assert.equal(wip.wipBalanceAt('WIP-CORR-OBJ', '2026-11-26'), 40);
});


test('every tender permutation posts exactly the POS engine settled amounts', () => {
  setCurrentUser('u-owner');
  const tenders = [
    {method: 'cash', account: 'Front desk — A. Khan', amount: 300},
    {method: 'cash', account: 'Store counter — S. Ali', amount: 300},
    {method: 'bank', account: 'Standard Bank — current 0123456789', amount: 300},
  ];
  const permutations = [
    [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
  ];
  for (const [index, order] of permutations.entries()) {
    const date = `2026-11-${String(10 + index).padStart(2, '0')}`;
    const sale = screens.addPosSale({date, lines: [{item: 'ITM-PACK', qty: 1, price: 700, tax: 0}], tenders: order.map((i) => tenders[i]), profile: 'POS-01', reference: `POS-PERM-${index}`});
    assert.equal(sale.change, 200);
    const payment = screens.paymentsForAudit().find((row) => row.id === sale.paymentId);
    const journalDoc = screens.journalDocsForLedger(date).find((row) => row.id === 'GL-' + sale.paymentId);
    assert.ok(journalDoc, `Permutation ${order.join('')} silently lost the receipt journal`);
    const accepted = payment.settledTenders.reduce((sum, tender) => sum + Number(tender.amount || 0), 0);
    assert.equal(accepted, 700, `Permutation ${order.join('')} accepted ${accepted}`);
    assert.equal(journalDoc.lines.reduce((sum, line) => sum + Number(line.debit || 0), 0), 700);
    assert.equal(journalDoc.lines.reduce((sum, line) => sum + Number(line.credit || 0), 0), 700);
    const expected = payment.settledTenders.map((tender) => ({account: tender.accountControl, party: tender.account, amount: tender.amount})).sort((a, b) => a.account.localeCompare(b.account) || a.party.localeCompare(b.party));
    const actual = journalDoc.lines.filter((line) => line.account.startsWith('101')).map((line) => ({account: line.account, party: line.party, amount: Number(line.debit || 0)})).sort((a, b) => a.account.localeCompare(b.account) || a.party.localeCompare(b.party));
    assert.deepEqual(actual, expected, `Permutation ${order.join('')} did not post the engine's settled tenders`);
  }
});


test('replaying retained payments preserves an allocation release caused by invoice cancellation', () => {
  setCurrentUser('u-owner');
  const invoiceId = createInvoice('BACKFILL-ARCH-INV', '2026-11-12', 400);
  const receipt = screens.commands['payments.receipt.allocate']({party: 'Atlas Studio', date: '2026-11-15', cashAccount: 'CB-0001', reference: 'BACKFILL-ARCH-RCPT', allocations: [{document: invoiceId, amount: 400}]});
  assert.equal(receipt.ok, true, receipt.reason);
  const payment = screens.paymentsForAudit().find((row) => row.id === receipt.documents[0].id);
  assert.equal(allocatedAt(invoiceId, '2026-11-19'), 400);
  assert.equal(screens.commands['document.cancel']({document: invoiceId, kind: 'sales', reason: 'Backfill lifecycle oracle', date: '2026-11-20'}).ok, true);
  backfillSettlementEvents({payments: [payment], applications: [], returns: {sales: [], purchase: []}});
  assert.equal(allocatedAt(invoiceId, '2026-11-19'), 400, 'Replay lost the pre-cancellation allocation');
  assert.equal(allocatedAt(invoiceId, '2026-11-21'), 0, 'Replay resurrected a released allocation');
});


test('canonical inventory revaluation changes value without changing quantity', () => {
  setCurrentUser('u-owner');
  const beforeQty = stockQuantityAt(ARCH, ARCH_WH, '2026-11-30');
  const result = inventory.commandStockRevalue({date: '2026-11-28', item: ARCH, warehouse: ARCH_WH, amount: 50, reason: 'NRV evidence', reference: 'ARCH-REV'});
  assert.equal(result.ok, true, result.reason);
  const movement = STOCK_MOVES.find((row) => row.reference === 'ARCH-REV');
  assert.ok(movement);
  assert.equal(movement.qty, 0);
  assert.equal(movement.value, 50);
  assert.equal(stockQuantityAt(ARCH, ARCH_WH, '2026-11-30'), beforeQty);
  const journalDoc = SESSION_JOURNALS.find((row) => row.id === 'GL-' + movement.id);
  assert.ok(journalDoc);
  assert.equal(journalDoc.lines.filter((line) => line.account === '103001').reduce((sum, line) => sum + Number(line.debit || 0), 0), 50);
  assert.equal(journalDoc.lines.filter((line) => line.account === '503002').reduce((sum, line) => sum + Number(line.credit || 0), 0), 50);
});
