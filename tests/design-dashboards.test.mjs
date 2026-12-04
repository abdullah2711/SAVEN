// Dashboard acceptance: every visual metric must reconcile to the authoritative
// posted ledger or operational register, and every default dashboard must render
// with real data rather than fabricated placeholders or inline styles.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createScreens} from '../docs/design/save/ui/screens.js';
import {chart} from '../docs/design/save/ui/accounting-model.js';
import {createDashboards} from '../docs/design/save/ui/dashboards.js';
import {setCurrentUser} from '../docs/design/save/ui/access-store.js';
import * as studio from '../docs/design/save/ui/studio.js';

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

test('executive dashboard derives revenue, profit, cash and exposure from posted records', () => {
  const snapshot = dashboards.snapshot('2026-11', 'previous');
  const docs = screens.journalDocsForLedger().filter((doc) => doc.date >= '2026-11-01' && doc.date <= '2026-11-30');
  const income = docs.flatMap((doc) => doc.lines || []).filter((line) => String(line.account).startsWith('4')).reduce((sum, line) => sum + Number(line.credit || 0) - Number(line.debit || 0), 0);
  const expenses = docs.flatMap((doc) => doc.lines || []).filter((line) => String(line.account).startsWith('5')).reduce((sum, line) => sum + Number(line.debit || 0) - Number(line.credit || 0), 0);
  assert.equal(round2(snapshot.current.revenue), round2(income));
  assert.equal(round2(snapshot.current.netProfit), round2(income - expenses));
  assert.ok(snapshot.current.cash > 0);
  assert.equal(round2(snapshot.ar.total), round2(snapshot.openSales.reduce((total, row) => total + Number(row.balance || 0), 0)));
  assert.equal(round2(snapshot.ap.total), round2(snapshot.openPurchases.reduce((total, row) => total + Number(row.balance || 0), 0)));
});

test('project, asset, tax, inventory and commission figures reconcile to their authoritative sources', () => {
  const snapshot = dashboards.snapshot('2026-11', 'previous');
  for (const project of snapshot.projectRows) {
    assert.equal(round2(project.invoiced - project.collected - project.outstanding), 0, `${project.code} invoiced does not reconcile to collections plus outstanding`);
  }
  assert.equal(round2(snapshot.projectRevenue + snapshot.unallocatedProjectRevenue), snapshot.totalInvoiceRevenue);
  assert.equal(round2(snapshot.assetRows.reduce((total, asset) => total + asset.cost, 0)), snapshot.current.fixedAssets);
  assert.equal(round2(snapshot.assetRows.reduce((total, asset) => total + asset.depreciation, 0)), snapshot.current.accumulatedDepreciation);
  assert.equal(round2(snapshot.assetRows.reduce((total, asset) => total + asset.nbv, 0)), round2(snapshot.current.fixedAssets - snapshot.current.accumulatedDepreciation - snapshot.current.impairment));
  assert.equal(round2(snapshot.current.taxPayable - snapshot.current.taxRecoverable), snapshot.current.taxNet);
  assert.equal(round2(snapshot.current.inventory), round2(snapshot.stockReceipts - snapshot.stockIssues));
  assert.equal(snapshot.commissionApproved, 10000);
  assert.equal(snapshot.commissionDraft, 1500);
  assert.equal(snapshot.commissionPaid, 6000);
  assert.equal(snapshot.taxByAuthority.length, 1);
  assert.equal(snapshot.taxByAuthority[0].authority, 'FBR');
  assert.equal(round2(snapshot.taxByAuthority[0].sales), round2(snapshot.current.taxCollected));
});

test('historical periods respect reporting dates for documents, stock and assets', () => {
  const october = dashboards.snapshot('2026-10', 'none');
  assert.equal(october.current.receivables, 0);
  assert.equal(october.ar.total, 0);
  assert.equal(october.current.payables, 0);
  assert.equal(october.ap.total, 0);
  assert.equal(october.current.inventory, 0);
  assert.equal(october.stock.length, 0);
  assert.equal(october.projectRows.reduce((total, project) => total + project.invoiced, 0), 0);
  assert.equal(round2(october.assetRows.reduce((total, asset) => total + asset.depreciation, 0)), october.current.accumulatedDepreciation);
  for (const dashboard of dashboards.dashboards) {
    const html = dashboards.view('standard', {screen: dashboard.id});
    assert.ok(!/undefined|NaN|\[object Object\]/.test(html), `${dashboard.id} rendered an invalid value in a historical period`);
  }
});

test('every default dashboard renders reconciled content without invalid values or inline styles', () => {
  const library = dashboards.view('standard', {});
  assert.equal((library.match(/data-dash-open=/g) || []).length, dashboards.dashboards.length);
  for (const dashboard of dashboards.dashboards) {
    const html = dashboards.view('standard', {screen: dashboard.id});
    assert.ok(html.includes('dash-header'), `${dashboard.id} has no header`);
    assert.ok(!/undefined|NaN|\[object Object\]/.test(html), `${dashboard.id} rendered an invalid value`);
    assert.ok(!/style="/.test(html), `${dashboard.id} contains an inline style blocked by the preview CSP`);
    assert.ok(html.includes('dash-panel'), `${dashboard.id} rendered no panels`);
  }
  const executive = dashboards.view('overview', {});
  assert.ok(executive.includes('Financial performance'));
  assert.ok(executive.includes('Receivables and payables ageing'));
  assert.ok(executive.includes('Business exceptions'));
  assert.ok(executive.includes('data-dash-route='));
  assert.ok(executive.includes('dash-span-8') && executive.includes('dash-span-4'));
  const designer = dashboards.view('designer', {});
  assert.ok(designer.includes('Dashboard designer') && designer.includes('Create editable dashboard'));
});

test('dashboard visibility follows effective role access and sensitive values are redacted', () => {
  const previous = 'u-owner';
  try {
    setCurrentUser('u-cashier');
    assert.equal(dashboards.canView('executive'), false);
    assert.equal(dashboards.canView('payroll'), false);
    assert.equal(dashboards.canView('pos'), true);
    const cashierOverview = dashboards.view('overview', {});
    assert.ok(cashierOverview.includes('Overview for your current access') && !cashierOverview.includes('Access restricted'), 'cashier overview was not redirected to a permitted dashboard');
    assert.ok(dashboards.view('standard', {}).includes('POS and retail'));
    assert.ok(!dashboards.view('standard', {}).includes('Executive overview'));
    assert.ok(dashboards.view('standard', {screen: 'executive'}).includes('Access restricted'));
    setCurrentUser('u-storekeeper');
    assert.equal(dashboards.canView('inventory'), true);
    assert.equal(dashboards.canView('executive'), false);
    assert.ok(dashboards.view('standard', {screen: 'inventory'}).includes('Restricted'));
    const cashFocus = dashboards.store.mine.find((dashboard) => dashboard.id === 'MY-CASH-FOCUS');
    assert.ok(cashFocus, 'seeded personal dashboard is missing');
    setCurrentUser('u-cashier');
    assert.ok(!dashboards.view('mine', {}).includes('Cash focus'), 'private dashboard leaked to another user');
    cashFocus.shared = true;
    assert.ok(dashboards.view('mine', {}).includes('Cash focus'), 'shared dashboard was not visible to an authorized user');
    assert.ok(dashboards.view('mine', {screen: cashFocus.id}).includes('Shared dashboard'), 'shared dashboard did not render as a shared view');
    cashFocus.shared = false;
  } finally {
    setCurrentUser(previous);
  }
});

test('Studio application dashboards derive application-specific metrics from installed records', () => {
  const school = studio.view('applications', {module: 'studio', tab: 'applications', code: 'INST-102', form: 'dashboard'}, {});
  assert.ok(school.includes('School fees and students'));
  assert.ok(school.includes('Fee billing and collection'));
  assert.ok(school.includes('Outstanding'));
  assert.ok(school.includes('dash-metric-strip'));
  assert.ok(!/undefined|NaN|\[object Object\]|style="/.test(school));
  const construction = studio.view('applications', {module: 'studio', tab: 'applications', code: 'INST-103', form: 'dashboard'}, {});
  assert.ok(construction.includes('Progress claims and certification'));
  assert.ok(construction.includes('Uncertified'));
  assert.ok(!/undefined|NaN|\[object Object\]|style="/.test(construction));
});
