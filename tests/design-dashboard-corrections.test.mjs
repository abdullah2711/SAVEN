// Independent-oracle corrections for the dashboard findings in the
// 4 December 2026 mandate. Expected values are hand-calculated or taken from
// the authoritative domain modules, never from the dashboard's own helpers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createScreens} from '../docs/design/save/ui/screens.js';
import {chart} from '../docs/design/save/ui/accounting-model.js';
import {createDashboards} from '../docs/design/save/ui/dashboards.js';
import {setCurrentUser} from '../docs/design/save/ui/access-store.js';
import {SESSION_JOURNALS} from '../docs/design/save/ui/ledger-store.js';
import {ASSET_MOVEMENTS, ASSETS, assetCost, assetCarrying, assetImpairment, assetRevaluation} from '../docs/design/save/ui/ops-model.js';
import {PRODUCTIONS} from '../docs/design/save/ui/manufacturing.js';

const screens = createScreens({
  getCompany: () => 'Northstar Trading',
  range: () => ({from: '2026-11-01', to: '2026-11-30'}),
  navigate: () => {},
  notify: () => {},
  accounts: () => chart,
  trialView: () => '',
});
const dashboards = createDashboards({
  invoiceRows: screens.invoiceRows,
  journalDocs: screens.journalDocsForLedger,
  accounts: () => chart,
  approvals: screens.approvalRequests,
});
const round2 = (value) => { const n = Math.round(Number(value) * 100) / 100; return Object.is(n, -0) ? 0 : n; };
const balancedJournal = (id, date, debit, credit) => ({id, docType: 'journal', date, narrative: `Correction ${id}`, party: '', source: 'Journal', lines: [
  {account: debit, debit: '10000.00', credit: '0.00', project: '', location: '', costCentre: ''},
  {account: credit, debit: '0.00', credit: '10000.00', project: '', location: '', costCentre: ''},
]});

test('payroll never falls back to a future run and aggregates eligible periods', () => {
  setCurrentUser('u-owner');
  for (const period of ['2026-07', '2026-08', '2026-09']) {
    const snapshot = dashboards.snapshot(period, 'none');
    assert.equal(snapshot.payrollRuns.length, 0, `${period} showed a payroll run`);
    assert.equal(snapshot.payrollGross, 0, `${period} showed future payroll gross`);
    assert.equal(snapshot.latestPayroll, null, `${period} exposed a future run`);
  }
  const october = dashboards.snapshot('2026-10', 'none');
  assert.equal(october.payrollRuns.length, 1);
  assert.equal(october.latestPayroll.period, '2026-10');
  assert.equal(october.payrollGross, round2(october.payrollPayslips.reduce((sum, payslip) => sum + Number(payslip.gross || 0), 0)));
});

test('position classification reconciles current plus non-current to total assets and liabilities', () => {
  setCurrentUser('u-owner');
  const {current} = dashboards.snapshot('2026-11', 'previous');
  assert.equal(round2(current.currentAssets + current.nonCurrentAssets), round2(current.assets), 'Assets do not reconcile to current + non-current');
  assert.equal(round2(current.currentLiabilities + current.nonCurrentLiabilities), round2(current.liabilities), 'Liabilities do not reconcile to current + non-current');
  assert.equal(round2(current.currentAssets - current.currentLiabilities), round2(current.workingCapital));
  assert.ok(current.currentAssets > 0 && current.nonCurrentAssets >= 0);
});

test('draft and cancelled invoices do not enter posted sales or receivables', () => {
  setCurrentUser('u-owner');
  const before = dashboards.snapshot('2026-11', 'none');
  const created = screens.commands['sales.invoice.create']({
    kind: 'sales', party: 'Atlas Studio', date: '2026-11-21', due: '2026-12-21',
    reference: 'DASH-DRAFT-ORACLE', description: 'Draft oracle', lines: [{item: 'ITM-PACK', qty: 1, price: 100, tax: 0}],
  });
  assert.equal(created.ok, true, created.reason);
  const after = dashboards.snapshot('2026-11', 'none');
  assert.equal(after.netSales, before.netSales, 'A draft invoice increased posted revenue');
  assert.equal(after.ar.total, before.ar.total, 'A draft invoice increased aged receivables');
  assert.ok(!after.openSales.some((row) => row.id === created.documents?.[0]?.id), 'A draft invoice appeared in open receivables');
});

test('internal cash transfers do not inflate external receipts and payments', () => {
  setCurrentUser('u-owner');
  const before = dashboards.snapshot('2026-11', 'none');
  SESSION_JOURNALS.push({id: 'ORACLE-TRANSFER-1', docType: 'journal', date: '2026-11-15', narrative: 'Internal bank transfer', party: 'Northstar Trading', source: 'Journal', lines: [
    {account: '101001', debit: '10000.00', credit: '0.00', project: '', location: '', costCentre: ''},
    {account: '101002', debit: '0.00', credit: '10000.00', project: '', location: '', costCentre: ''},
  ]});
  const after = dashboards.snapshot('2026-11', 'none');
  assert.equal(after.cashInflows, before.cashInflows, 'An internal transfer inflated cash inflows');
  assert.equal(after.cashOutflows, before.cashOutflows, 'An internal transfer inflated cash outflows');
  assert.equal(after.cashTransfers, round2(before.cashTransfers + 10000), 'The transfer was not reported as an internal transfer');
  assert.equal(after.current.cash, before.current.cash, 'A transfer changed the closing cash balance');
  assert.equal(round2(after.current.cash - after.cashInflows + after.cashOutflows), round2(before.current.cash - before.cashInflows + before.cashOutflows), 'The independent opening calculation moved');
});

test('manufacturing WIP is separated from physical inventory', () => {
  setCurrentUser('u-owner');
  const before = dashboards.snapshot('2026-11', 'none');
  SESSION_JOURNALS.push(balancedJournal('ORACLE-WIP-1', '2026-11-16', '103002', '301001'));
  const after = dashboards.snapshot('2026-11', 'none');
  assert.equal(round2(after.current.inventory), round2(before.current.inventory), 'Manufacturing WIP was included in physical inventory');
  assert.equal(round2(after.current.manufacturingWip), round2(before.current.manufacturingWip + 10000), 'Manufacturing WIP was not classified separately');
  assert.equal(round2(after.current.assets), round2(before.current.assets + 10000), 'WIP did not remain part of total assets');
});

test('asset movements use canonical names, signed revaluation and historical as-at values', () => {
  setCurrentUser('u-owner');
  const asset = ASSETS[0];
  const beforeCost = assetCost(asset);
  const beforeCarrying = assetCarrying(asset);
  ASSET_MOVEMENTS.push(
    {id: 'ORACLE-ADD-1', asset: asset.code, date: '2026-11-12', type: 'addition', amount: 10000, source: 'Oracle', reference: 'ORACLE'},
    {id: 'ORACLE-REV-1', asset: asset.code, date: '2026-11-13', type: 'revaluation', amount: 50000, source: 'Oracle', reference: 'ORACLE'},
    {id: 'ORACLE-IMP-1', asset: asset.code, date: '2026-11-14', type: 'impairment', amount: 8000, source: 'Oracle', reference: 'ORACLE'},
    {id: 'ORACLE-IMPR-1', asset: asset.code, date: '2026-11-15', type: 'impairment reversal', amount: 3000, source: 'Oracle', reference: 'ORACLE'},
  );
  assert.equal(assetCost(asset), round2(beforeCost + 10000));
  assert.equal(assetRevaluation(asset), 50000);
  assert.equal(assetImpairment(asset), 5000);
  assert.equal(assetCarrying(asset), round2(beforeCarrying + 10000 + 50000 - 5000));
  const snapshot = dashboards.snapshot('2026-11', 'none');
  const row = snapshot.assetRows.find((entry) => entry.code === asset.code);
  assert.ok(row, 'The asset disappeared from the register');
  assert.equal(row.additions, 10000);
  assert.equal(row.revaluation, 50000);
  assert.equal(row.impairment, 5000);
  assert.equal(row.nbv, assetCarrying(asset));
});

test('a multi-project invoice is allocated by line, not duplicated across projects', () => {
  setCurrentUser('u-owner');
  const before = dashboards.snapshot('2026-11', 'none');
  const created = screens.commands['sales.invoice.create']({
    kind: 'sales', party: 'Atlas Studio', date: '2026-11-22', due: '2026-12-22',
    reference: 'DASH-PROJECT-ORACLE', description: 'Two-project invoice',
    lines: [
      {item: 'ITM-PACK', qty: 1, price: 600, tax: 0, project: 'PRJ-FALCON'},
      {item: 'ITM-PACK', qty: 1, price: 400, tax: 0, project: 'PRJ-MERIDIAN'},
    ],
  });
  assert.equal(created.ok, true, created.reason);
  const after = dashboards.snapshot('2026-11', 'none');
  const added = round2(after.projectRevenue - before.projectRevenue);
  assert.equal(added, 1000, `Project revenue double-counted the invoice: ${added}`);
  const falcon = after.projectRows.find((project) => project.code === 'PRJ-FALCON');
  const meridian = after.projectRows.find((project) => project.code === 'PRJ-MERIDIAN');
  assert.equal(round2(falcon.revenue - before.projectRows.find((p) => p.code === 'PRJ-FALCON').revenue), 600);
  assert.equal(round2(meridian.revenue - before.projectRows.find((p) => p.code === 'PRJ-MERIDIAN').revenue), 400);
  assert.equal(round2(after.projectRevenue + after.unallocatedProjectRevenue), after.totalInvoiceRevenue);
});

test('manufacturing production cost reads the recorded totalCost for the period', () => {
  setCurrentUser('u-owner');
  const before = dashboards.snapshot('2026-11', 'none');
  PRODUCTIONS.push({id: 'ORACLE-PROD-1', date: '2026-11-18', status: 'completed', order: 'WO-ORACLE', item: 'ITM-PACK', qty: 10, totalCost: 1234.56, costTotal: 1234.56, material: 1000, unitCost: 123.456});
  const after = dashboards.snapshot('2026-11', 'none');
  assert.equal(round2(after.productionCost - before.productionCost), 1234.56, 'Recorded production cost was ignored');
  assert.equal(after.productionCount, before.productionCount + 1);
  const october = dashboards.snapshot('2026-10', 'none');
  assert.ok(!october.productionRows.some((row) => row.id === 'ORACLE-PROD-1'), 'A later production appeared in an earlier period');
});
