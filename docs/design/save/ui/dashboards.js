// SAVEN business intelligence. Every figure derives from posted journals,
// invoice registers, operational subledgers or retained workflow records.
// No sample trends, balances or forecasts are invented for a chart.
import {escape as e} from './model.js';
import {trial, statements, chart as CHART, PARTIES, ITEMS, PROJECTS} from './accounting-model.js';
import {BUSINESS_TODAY} from './periods.js';
import {accountSetting} from './settings-store.js';
import {
  STOCK_MOVES, stockBalances, WAREHOUSES, BATCHES, ASSETS, ASSET_MOVEMENTS,
  ASSET_CATEGORIES, WORK_ORDERS, BOMS, WORK_CENTRES,
  assetCost, assetAdditions, assetRevaluation, assetAccumulated, assetImpairment,
  assetCarrying, assetActiveAt,
} from './ops-model.js';
import {PROJECT_COSTS, PROJECT_WIP_RELEASES, PROJECT_BOQ} from './screens.js';
import {EMPLOYEES, PAYROLL_RUNS, COMMISSIONS} from './hrm.js';
import {commissionSummary} from './commission-entitlement.js';
import {POS_SALES, POS_RETURNS, TILLS, POS_PROFILES, POS_METHODS, POS_DISCOUNTS} from './pos.js';
import {PRODUCTIONS} from './manufacturing.js';
import {IMPORT_BATCHES, IMPORT_ATTEMPTS} from './import-store.js';
import {QUOTES, ORDERS, RFQS} from './orders.js';
import {EXTERNAL_EXCEPTIONS, SUBMISSIONS, INTEGRATION_CONFIG} from './integrations-store.js';
import {can, canField, currentUser, fieldDenials, visibleModules} from './access-store.js';
import {businessStateFingerprint} from './business-commands.js';
import {registerObject} from './transaction.js';
import {openPrintDialog, buildReportSnapshot} from './print-engine.js';
import {
  money, integer, pct, round2, compactMoney, shortMoney,
  panel, metricTile, metricStrip, sparkline, kpiStack, emptyState, dataTable,
  lineChart, waterfallChart, donutChart, widthClass, chartHeight,
} from './dash-ui.js';

const DEFAULT_PERIOD = '2026-11';
const PERIOD_OPTIONS = ['2026-11', '2026-10', '2026-09', '2026-08', '2026-07'];
const HISTORY_MONTHS = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];

const iso = (date) => date.toISOString().slice(0, 10);
const monthStart = (key) => `${key}-01`;
const monthEnd = (key) => { const [year, month] = key.split('-').map(Number); return iso(new Date(Date.UTC(year, month, 0))); };
const monthLabel = (key) => new Date(`${key}-02T00:00:00Z`).toLocaleDateString('en-GB', {month: 'short', year: 'numeric', timeZone: 'UTC'});
const monthShort = (key) => new Date(`${key}-02T00:00:00Z`).toLocaleDateString('en-GB', {month: 'short', timeZone: 'UTC'});
const addMonths = (key, count) => { const [year, month] = key.split('-').map(Number); return new Date(Date.UTC(year, month - 1 + count, 1)).toISOString().slice(0, 7); };
const dayCount = (key) => Number(monthEnd(key).slice(-2));
const inRange = (date, from, to) => String(date || '') >= from && String(date || '') <= to;
const nav = (route) => new URLSearchParams(route).toString();
const badge = (text, kind = '') => `<span class="badge ${kind}">${e(text)}</span>`;
const classFor = (value) => Number(value) < 0 ? 'negative' : Number(value) > 0 ? 'positive' : '';
const routeFor = (route) => nav(route);
const chartAccount = (code) => CHART.find((account) => account.code === code) || {};

const ACCOUNTING_CASH = {module: 'accounting', tab: 'cash'};
const PROFIT_REPORT = {module: 'reports', tab: 'profit'};
const POSITION_REPORT = {module: 'reports', tab: 'position'};
const AGEING_REPORT = {module: 'reports', tab: 'ageing'};
const TRIAL_REPORT = {module: 'reports', tab: 'trial'};
const ACCESS_REVIEW = {module: 'access', tab: 'effective-access'};

const salesInvoiceRoute = (id) => routeFor({module: 'sales', tab: 'invoices', mode: 'editor', form: 'invoice', code: id});
const purchaseBillRoute = (id) => routeFor({module: 'purchases', tab: 'bills', mode: 'editor', form: 'invoice', code: id});

/* --------------------------------------------------------------- integrity */

function accountByCode(code, rows) { return rows.find((row) => row.code === code) || {}; }
function signedAsset(row) { return Number(row.closingDebit || 0) - Number(row.closingCredit || 0); }
function signedLiability(row) { return Number(row.closingCredit || 0) - Number(row.closingDebit || 0); }
function incomeMovement(row) { return Number(row.credit || 0) - Number(row.debit || 0); }
function expenseMovement(row) { return Number(row.debit || 0) - Number(row.credit || 0); }
function balanceValue(row) { return row.type === 'asset' ? signedAsset(row) : signedLiability(row); }

function buildSnapshot(docs, accounts, from, to) {
  const rows = trial(docs, {from, to}, accounts);
  const sheet = statements(docs, {from, to}, accounts);
  // Classification comes from configured account metadata, not code prefixes.
  const revenue = round2(rows.filter((row) => row.revenue || row.group === 'Sales — services' || row.group === 'Sales returns').reduce((sum, row) => sum + incomeMovement(row), 0));
  const otherIncome = round2(rows.filter((row) => row.otherIncome).reduce((sum, row) => sum + incomeMovement(row), 0));
  const cogs = round2(rows.filter((row) => row.cogs).reduce((sum, row) => sum + expenseMovement(row), 0));
  const totalExpense = round2(rows.filter((row) => row.type === 'expense').reduce((sum, row) => sum + expenseMovement(row), 0));
  const cash = round2(rows.filter((row) => row.type === 'asset' && row.cash).reduce((sum, row) => sum + signedAsset(row), 0));
  const fixedAssets = round2(rows.filter((row) => row.type === 'asset' && row.group === 'Fixed assets').reduce((sum, row) => sum + signedAsset(row), 0));
  const accumulatedDepreciation = round2(rows.filter((row) => row.type === 'asset' && row.group === 'Accumulated depreciation').reduce((sum, row) => sum + Number(row.closingCredit || 0), 0));
  const impairment = round2(rows.filter((row) => row.type === 'asset' && row.contra && row.group === 'Accumulated depreciation' && row.code.startsWith('107')).reduce((sum, row) => sum + Number(row.closingCredit || 0), 0));
  const currentAssets = round2(rows.filter((row) => row.type === 'asset' && row.current !== false && !row.nonCurrent).reduce((sum, row) => sum + signedAsset(row), 0));
  const nonCurrentAssets = round2(rows.filter((row) => row.type === 'asset' && row.nonCurrent).reduce((sum, row) => sum + signedAsset(row), 0));
  const currentLiabilities = round2(rows.filter((row) => row.type === 'liability' && row.current !== false).reduce((sum, row) => sum + signedLiability(row), 0));
  const nonCurrentLiabilities = round2(rows.filter((row) => row.type === 'liability' && row.current === false).reduce((sum, row) => sum + signedLiability(row), 0));
  const taxRows = rows.filter((row) => row.subtype === 'tax');
  const taxPayable = round2(taxRows.reduce((sum, row) => sum + Math.max(0, Number(row.closingCredit || 0) - Number(row.closingDebit || 0)), 0));
  const taxRecoverable = round2(taxRows.reduce((sum, row) => sum + Math.max(0, Number(row.closingDebit || 0) - Number(row.closingCredit || 0)), 0));
  const taxCollected = round2(taxRows.filter((row) => row.type === 'liability').reduce((sum, row) => sum + Number(row.credit || 0), 0));
  return {
    rows, sheet, revenue, cogs,
    expenses: round2(totalExpense - cogs),
    otherIncome,
    grossProfit: round2(revenue - cogs),
    netProfit: round2(revenue + otherIncome - totalExpense),
    cash, fixedAssets, accumulatedDepreciation, impairment,
    nonCurrentAssets,
    receivables: round2([...new Set([accountSetting('sales', 'receivableControl', '102001'), '102001'])].reduce((sum, code) => sum + signedAsset(accountByCode(code, rows)), 0)),
    payables: round2([...new Set([accountSetting('purchases', 'payableControl', '201001'), '201001'])].reduce((sum, code) => sum + signedLiability(accountByCode(code, rows)), 0)),
    customerAdvances: round2(signedLiability(accountByCode('203001', rows))),
    supplierAdvances: round2(signedAsset(accountByCode('102005', rows))),
    inventory: round2(rows.filter((row) => row.type === 'asset' && row.group === 'Inventory' && !row.wip).reduce((sum, row) => sum + signedAsset(row), 0)),
    manufacturingWip: round2(rows.filter((row) => row.code === '103002' || (row.group === 'Inventory' && row.wip && row.code === '103002')).reduce((sum, row) => sum + signedAsset(row), 0)),
    projectWipLedger: round2(rows.filter((row) => row.code === '103004').reduce((sum, row) => sum + signedAsset(row), 0)),
    currentAssets, currentLiabilities, nonCurrentLiabilities,
    workingCapital: round2(currentAssets - currentLiabilities),
    assets: round2(Number(sheet.assets || 0)),
    liabilities: round2(Number(sheet.liabilities || 0)),
    equity: round2(Number(sheet.equity || 0)),
    taxPayable, taxRecoverable, taxCollected,
    taxNet: round2(taxPayable - taxRecoverable),
    taxRows,
  };
}

function invoiceAgeing(rows, today = BUSINESS_TODAY) {
  const buckets = {current: 0, d1: 0, d31: 0, d61: 0, d90: 0};
  const documents = rows.filter((row) => Number(row.balance) > 0.005 && row.state !== 'cancelled');
  for (const row of documents) {
    const days = Math.max(0, Math.floor((Date.parse(today) - Date.parse(row.due || row.date)) / 86400000));
    const value = Number(row.balance) || 0;
    if (days <= 0) buckets.current += value;
    else if (days <= 30) buckets.d1 += value;
    else if (days <= 60) buckets.d31 += value;
    else if (days <= 90) buckets.d61 += value;
    else buckets.d90 += value;
  }
  const cleaned = Object.fromEntries(Object.entries(buckets).map(([key, value]) => [key, round2(value)]));
  return {...cleaned, total: round2(Object.values(cleaned).reduce((sum, value) => sum + value, 0)), documents};
}

function stockBalancesAsOf(to) {
  return stockBalances(to);
}

function assetFinancial(asset, to = '9999-12-31') {
  // All asset movement arithmetic is owned by ops-model so the register,
  // dashboard, reports and historical reprints share one result.
  if (String(asset.date || '') > to) return {cost: 0, additions: 0, revaluation: 0, depreciation: 0, impairment: 0, nbv: 0};
  return {
    cost: assetCost(asset, to),
    additions: assetAdditions(asset, to),
    revaluation: assetRevaluation(asset, to),
    depreciation: assetAccumulated(asset, to),
    impairment: assetImpairment(asset, to),
    nbv: assetCarrying(asset, to),
  };
}

function dailyPoints(period) {
  const last = dayCount(period);
  const days = [...new Set([1, 6, 11, 16, 21, 26, last])].filter((day) => day <= last);
  return days.map((day) => ({day, label: `${day} ${monthShort(period)}`, to: `${period}-${String(day).padStart(2, '0')}`}));
}

function buildData(ctx, state) {
  const period = state.period || DEFAULT_PERIOD;
  const compareKey = state.comparison === 'previous' ? addMonths(period, -1) : null;
  const range = {from: monthStart(period), to: monthEnd(period)};
  const priorRange = compareKey ? {from: monthStart(compareKey), to: monthEnd(compareKey)} : null;
  const docs = ctx.journalDocs();
  const accounts = ctx.accounts();
  const current = buildSnapshot(docs, accounts, range.from, range.to);
  const prior = priorRange ? buildSnapshot(docs, accounts, priorRange.from, priorRange.to) : null;
  const histories = Object.fromEntries(HISTORY_MONTHS.map((key) => [key, buildSnapshot(docs, accounts, monthStart(key), monthEnd(key))]));
  const points = dailyPoints(period);
  const daily = points.map((point) => ({...point, snapshot: buildSnapshot(docs, accounts, range.from, point.to)}));

  const allSales = ctx.invoiceRows('sales');
  const allPurchases = ctx.invoiceRows('purchase');
  const posted = (row) => (row.state || 'posted') === 'posted';
  const currentSales = allSales.filter((row) => posted(row) && inRange(row.date, range.from, range.to));
  const currentPurchases = allPurchases.filter((row) => posted(row) && inRange(row.date, range.from, range.to));
  const priorSales = compareKey && priorRange ? allSales.filter((row) => posted(row) && inRange(row.date, priorRange.from, priorRange.to)) : [];
  const priorPurchases = compareKey && priorRange ? allPurchases.filter((row) => posted(row) && inRange(row.date, priorRange.from, priorRange.to)) : [];
  const openSales = allSales.filter((row) => posted(row) && String(row.date || '') <= range.to && Number(row.balance) > 0.005);
  const openPurchases = allPurchases.filter((row) => posted(row) && String(row.date || '') <= range.to && Number(row.balance) > 0.005);
  const ar = invoiceAgeing(openSales, range.to);
  const ap = invoiceAgeing(openPurchases, range.to);

  const sum = (rows, key) => round2(rows.reduce((total, row) => total + Number(row[key] || 0), 0));
  const netSales = sum(currentSales, 'net');
  const priorNetSales = sum(priorSales, 'net');
  const discounts = round2(currentSales.flatMap((row) => row.lines || []).reduce((total, line) => {
    const gross = Number(line.qty || 0) * Number(line.price || 0);
    const type = String(line.discountType ?? '');
    const value = Number(line.discountValue || 0);
    if (/^\d+(\.\d+)?$/.test(type)) return total + gross * Number(type) / 100;
    return total + (type === 'percent' || type === 'customPct' ? gross * value / 100 : type === 'amount' || type === 'customAmt' ? value : 0);
  }, 0));
  const priorDiscounts = round2(priorSales.flatMap((row) => row.lines || []).reduce((total, line) => {
    const gross = Number(line.qty || 0) * Number(line.price || 0);
    const value = Number(line.discountValue || 0);
    return total + (line.discountType === 'percent' || line.discountType === 'customPct' ? gross * value / 100 : line.discountType === 'amount' || line.discountType === 'customAmt' ? value : 0);
  }, 0));
  const salesReturns = round2(currentSales.reduce((total, row) => total + Number(row.returned || 0), 0));
  const priorSalesReturns = round2(priorSales.reduce((total, row) => total + Number(row.returned || 0), 0));
  const purchaseNet = sum(currentPurchases, 'net');
  const priorPurchaseNet = sum(priorPurchases, 'net');
  const purchaseReturns = round2(currentPurchases.reduce((total, row) => total + Number(row.returned || 0), 0));

  const salesByDay = (rows, key) => points.map((point) => round2(rows.filter((row) => row.date <= point.to).reduce((total, row) => total + Number(row[key] || 0), 0)));
  const allSalesDaily = salesByDay(currentSales, 'net');
  const allSalesReturnsDaily = salesByDay(currentSales, 'returned');
  const allPurchaseDaily = salesByDay(currentPurchases, 'net');

  const customerMap = new Map();
  for (const row of currentSales) {
    const entry = customerMap.get(row.party) || {party: row.party, invoices: 0, net: 0, collected: 0, balance: 0};
    entry.invoices += 1; entry.net = round2(entry.net + Number(row.net || 0)); entry.collected = round2(entry.collected + Number(row.paid || 0)); entry.balance = round2(entry.balance + Number(row.balance || 0));
    customerMap.set(row.party, entry);
  }
  const customerRows = [...customerMap.values()].sort((a, b) => b.net - a.net);
  const customerBalanceMap = new Map();
  for (const row of openSales) {
    const entry = customerBalanceMap.get(row.party) || {party: row.party, invoices: 0, net: 0, collected: 0, balance: 0};
    entry.invoices += 1; entry.net = round2(entry.net + Number(row.net || 0)); entry.collected = round2(entry.collected + Number(row.paid || 0)); entry.balance = round2(entry.balance + Number(row.balance || 0));
    customerBalanceMap.set(row.party, entry);
  }
  const customerBalanceRows = [...customerBalanceMap.values()].sort((a, b) => b.balance - a.balance);

  const supplierMap = new Map();
  for (const row of currentPurchases) {
    const entry = supplierMap.get(row.party) || {party: row.party, bills: 0, net: 0, collected: 0, balance: 0};
    entry.bills += 1; entry.net = round2(entry.net + Number(row.net || 0)); entry.collected = round2(entry.collected + Number(row.paid || 0)); entry.balance = round2(entry.balance + Number(row.balance || 0));
    supplierMap.set(row.party, entry);
  }
  const supplierRows = [...supplierMap.values()].sort((a, b) => b.net - a.net);
  const supplierBalanceMap = new Map();
  for (const row of openPurchases) {
    const entry = supplierBalanceMap.get(row.party) || {party: row.party, bills: 0, net: 0, collected: 0, balance: 0};
    entry.bills += 1; entry.net = round2(entry.net + Number(row.net || 0)); entry.collected = round2(entry.collected + Number(row.paid || 0)); entry.balance = round2(entry.balance + Number(row.balance || 0));
    supplierBalanceMap.set(row.party, entry);
  }
  const supplierBalanceRows = [...supplierBalanceMap.values()].sort((a, b) => b.balance - a.balance);

  const lineGroups = (rows) => {
    const map = new Map();
    for (const invoice of rows) {
      for (const line of invoice.lines || []) {
        const item = (line.item && ITEMS.find((entry) => entry.code === line.item)) || null;
        const account = chartAccount(line.account);
        const label = item ? item.name : account.name || line.account || 'Service';
        const group = item ? item.group || 'General' : account.group || 'Services';
        const entry = map.get(label) || {label, group, qty: 0, value: 0};
        entry.qty = round2(entry.qty + Number(line.qty || 0));
        entry.value = round2(entry.value + Number(line.qty || 0) * Number(line.price || 0));
        map.set(label, entry);
      }
    }
    return [...map.values()].sort((a, b) => b.value - a.value);
  };
  const itemSales = lineGroups(currentSales);
  const itemPurchases = lineGroups(currentPurchases);
  const salesGroupMap = new Map();
  for (const line of itemSales) salesGroupMap.set(line.group, round2((salesGroupMap.get(line.group) || 0) + line.value));
  const salesGroups = [...salesGroupMap.entries()].map(([label, value]) => ({label, value}));
  const purchaseGroupMap = new Map();
  for (const line of itemPurchases) purchaseGroupMap.set(line.group, round2((purchaseGroupMap.get(line.group) || 0) + line.value));
  const purchaseGroups = [...purchaseGroupMap.entries()].map(([label, value]) => ({label, value}));

  const assetRows = ASSETS.filter((asset) => assetActiveAt(asset, range.to)).map((asset) => ({
    ...asset,
    ...assetFinancial(asset, range.to),
    categoryName: (ASSET_CATEGORIES.find((category) => category.code === asset.category) || {}).name || asset.category,
  }));
  const assetTrend = HISTORY_MONTHS.map((key) => {
    const end = monthEnd(key);
    const active = ASSETS.filter((asset) => assetActiveAt(asset, end));
    const cost = active.reduce((total, asset) => total + assetCost(asset, end) + assetRevaluation(asset, end), 0);
    const depreciation = active.reduce((total, asset) => total + assetAccumulated(asset, end), 0);
    const impairment = active.reduce((total, asset) => total + assetImpairment(asset, end), 0);
    const nbv = active.reduce((total, asset) => total + assetCarrying(asset, end), 0);
    return {month: key, cost: round2(cost), depreciation: round2(depreciation), impairment: round2(impairment), nbv: round2(nbv)};
  });

  // Allocate by the actual invoice lines/dimensions. A whole invoice is never
  // assigned to every project named on its header.
  const projectShare = (invoice, code) => {
    const lines = (invoice.lines || []).filter((line) => Number(line.qty || 0) > 0);
    const allocated = lines.filter((line) => line.project === code || (line.projects || []).includes(code));
    if (allocated.length) {
      const total = lines.reduce((sum, line) => sum + Number(line.qty || 0) * Number(line.price || 0), 0);
      const share = total ? allocated.reduce((sum, line) => sum + Number(line.qty || 0) * Number(line.price || 0), 0) / total : 0;
      return Math.max(0, Math.min(1, share));
    }
    const headerMatch = invoice.project === code || (invoice.projects || []).includes(code);
    return headerMatch ? 1 : 0;
  };
  const projectRows = PROJECTS.map((project) => {
    const invoices = allSales.filter((invoice) => inRange(invoice.date, range.from, range.to) && projectShare(invoice, project.code) > 0);
    const costs = PROJECT_COSTS.filter((cost) => !cost.reversed && inRange(cost.date, range.from, range.to) && (cost.project === project.code || cost.costObject === project.code));
    const releases = PROJECT_WIP_RELEASES.filter((release) => !release.reversed && inRange(release.date, range.from, range.to) && (release.project === project.code || release.costObject === project.code));
    const budget = PROJECT_BOQ.filter((line) => line.project === project.code && line.status !== 'archived').reduce((total, line) => total + Number(line.budget || (Number(line.qty || 0) * Number(line.rate || 0)) || 0), 0);
    return {
      ...project,
      invoices: invoices.length,
      revenue: round2(invoices.reduce((total, invoice) => total + Number(invoice.net || 0) * projectShare(invoice, project.code), 0)),
      invoiced: round2(invoices.reduce((total, invoice) => total + Number(invoice.gross || 0) * projectShare(invoice, project.code), 0)),
      collected: round2(invoices.reduce((total, invoice) => total + Number(invoice.paid || 0) * projectShare(invoice, project.code), 0)),
      outstanding: round2(invoices.reduce((total, invoice) => total + Number(invoice.balance || 0) * projectShare(invoice, project.code), 0)),
      recordedCost: round2(costs.reduce((total, cost) => total + Number(cost.amount || 0), 0)),
      wip: round2(costs.filter((cost) => cost.classification === 'capitalise').reduce((total, cost) => total + Number(cost.amount || 0), 0) - releases.reduce((total, release) => total + Number(release.amount || 0), 0)),
      budget: round2(budget),
    };
  });
  const projectRevenue = round2(projectRows.reduce((total, project) => total + project.revenue, 0));
  const totalInvoiceRevenue = round2(allSales.filter((row) => inRange(row.date, range.from, range.to)).reduce((total, row) => total + Number(row.net || 0), 0));

  const eligiblePayrollRuns = PAYROLL_RUNS.filter((run) => !['draft', 'cancelled'].includes(run.status) && String(run.period) <= period).sort((a, b) => String(a.period).localeCompare(String(b.period)) || String(a.date || '').localeCompare(String(b.date || '')));
  const payrollRuns = eligiblePayrollRuns;
  const latestPayroll = eligiblePayrollRuns.at(-1) || null;
  const payrollPayslips = eligiblePayrollRuns.flatMap((run) => run.payslips || []);
  const paidPayrollRuns = eligiblePayrollRuns.filter((run) => run.status === 'paid');
  const approvedPayrollRuns = eligiblePayrollRuns.filter((run) => run.status === 'approved');
  const payrollGross = round2(payrollPayslips.reduce((total, payslip) => total + Number(payslip.gross || 0), 0));
  const payrollNet = round2(payrollPayslips.reduce((total, payslip) => total + Number(payslip.net || 0), 0));
  const payrollDeductions = round2(payrollPayslips.reduce((total, payslip) => total + Number(payslip.deductionsTotal || 0), 0));
  const employerContributions = round2(payrollPayslips.reduce((total, payslip) => total + Number(payslip.employerTotal || 0), 0));
  const payrollLiabilities = round2(approvedPayrollRuns.flatMap((run) => run.payslips || []).reduce((total, payslip) => total + Number(payslip.net || 0) + Number(payslip.employerTotal || 0), 0));
  const payrollDepartmentMap = new Map();
  for (const payslip of payrollPayslips) payrollDepartmentMap.set(payslip.department || 'Other', round2((payrollDepartmentMap.get(payslip.department || 'Other') || 0) + Number(payslip.gross || 0)));
  const commissionRows = COMMISSIONS.filter((commission) => !commission.deleted);
  const commissionApproved = round2(commissionRows.filter((commission) => commission.status === 'approved').reduce((total, commission) => total + commissionSummary(commission).remaining, 0));
  const commissionDraft = round2(commissionRows.filter((commission) => commission.status === 'draft').reduce((total, commission) => total + commissionSummary(commission).entitlement, 0));
  const commissionPaid = round2(commissionRows.reduce((total, commission) => total + commissionSummary(commission).paid, 0));

  const stockInRange = STOCK_MOVES.filter((movement) => inRange(movement.date, range.from, range.to));
  const stockReceipts = round2(stockInRange.filter((movement) => movement.type === 'receipt').reduce((total, movement) => total + Number(movement.value || 0), 0));
  const stockIssues = round2(Math.abs(stockInRange.filter((movement) => movement.type === 'issue').reduce((total, movement) => total + Number(movement.value || 0), 0)));
  const stock = stockBalancesAsOf(range.to);
  const stockByItemMap = new Map();
  for (const row of stock) {
    const item = ITEMS.find((entry) => entry.code === row.item) || {name: row.item, group: 'General'};
    const entry = stockByItemMap.get(row.item) || {item: row.item, name: item.name, group: item.group, qty: 0, value: 0, reorder: Number(item.reorder || 0), unit: item.unit || ''};
    entry.qty = round2(entry.qty + Number(row.qty || 0)); entry.value = round2(entry.value + Number(row.value || 0));
    stockByItemMap.set(row.item, entry);
  }
  const stockByItem = [...stockByItemMap.values()].sort((a, b) => b.value - a.value);
  const warehouseValues = WAREHOUSES.map((warehouse) => ({label: warehouse.name, value: round2(stock.filter((row) => row.warehouse === warehouse.code).reduce((total, row) => total + Number(row.value || 0), 0))})).filter((row) => Math.abs(row.value) > 0.005);
  const itemGroupValues = [...stock.reduce((map, row) => {
    const item = ITEMS.find((entry) => entry.code === row.item) || {};
    const group = item.group || 'General';
    map.set(group, round2((map.get(group) || 0) + Number(row.value || 0)));
    return map;
  }, new Map()).entries()].map(([label, value]) => ({label, value}));
  const negativeStock = stock.filter((row) => Number(row.qty) < -0.005);
  const reorderRows = stockByItem.filter((row) => row.reorder > 0).map((row) => ({...row, status: row.qty < row.reorder ? 'Reorder' : 'Covered'}));

  const productionRows = PRODUCTIONS.filter((production) => inRange(production.date, range.from, range.to) && !['cancelled', 'reversed'].includes(String(production.status || '').toLowerCase()));
  const productionCost = round2(productionRows.reduce((total, production) => total + Number(production.totalCost ?? production.costTotal ?? production.total ?? production.cost ?? 0), 0));
  const workOrders = WORK_ORDERS.map((order) => ({...order, progress: Number(order.qty) ? round2((Number(order.produced || 0) / Number(order.qty)) * 100) : 0}));

  const cashAccounts = current.rows.filter((row) => row.type === 'asset' && row.group === 'Cash and bank').map((row) => ({code: row.code, name: `${row.code} · ${row.name}`, balance: round2(signedAsset(row))}));
  // Internal transfers move cash between cash/bank accounts in the same
  // document. They are not external receipts or payments and must not inflate
  // either movement or the independently derived opening balance.
  const cashMovement = {inflow: 0, outflow: 0, transfers: 0};
  for (const doc of docs) {
    if (!inRange(doc.date, range.from, range.to)) continue;
    const cashLines = (doc.lines || []).filter((line) => String(line.account).startsWith('101'));
    const debit = round2(cashLines.reduce((total, line) => total + Number(line.debit || 0), 0));
    const credit = round2(cashLines.reduce((total, line) => total + Number(line.credit || 0), 0));
    if (debit > 0 && credit > 0) { cashMovement.transfers = round2(cashMovement.transfers + Math.min(debit, credit)); continue; }
    cashMovement.inflow = round2(cashMovement.inflow + debit);
    cashMovement.outflow = round2(cashMovement.outflow + credit);
  }
  const cashInflows = cashMovement.inflow;
  const cashOutflows = cashMovement.outflow;
  const cashTransfers = cashMovement.transfers;
  const receivableCodes = new Set([accountSetting('sales', 'receivableControl', '102001'), '102001']);
  const payableCodes = new Set([accountSetting('purchases', 'payableControl', '201001'), '201001']);
  const receiptsDaily = points.map((point) => round2(docs.filter((doc) => doc.docType === 'receipt' && inRange(doc.date, range.from, point.to)).flatMap((doc) => doc.lines || []).filter((line) => receivableCodes.has(line.account)).reduce((total, line) => total + Number(line.credit || 0), 0)));
  const paymentsDaily = points.map((point) => round2(docs.filter((doc) => doc.docType === 'payment' && inRange(doc.date, range.from, point.to)).flatMap((doc) => doc.lines || []).filter((line) => payableCodes.has(line.account)).reduce((total, line) => total + Number(line.debit || 0), 0)));

  const taxByAuthorityMap = new Map();
  for (const invoice of currentSales) {
    const authority = String(invoice.taxAuthority || 'Unassigned').replace(/^AUTH-/, '').toUpperCase();
    const entry = taxByAuthorityMap.get(authority) || {authority, sales: 0, purchases: 0};
    entry.sales = round2(entry.sales + Number(invoice.tax || 0));
    taxByAuthorityMap.set(authority, entry);
  }
  for (const invoice of currentPurchases) {
    const authority = String(invoice.taxAuthority || 'Unassigned').replace(/^AUTH-/, '').toUpperCase();
    const entry = taxByAuthorityMap.get(authority) || {authority, sales: 0, purchases: 0};
    entry.purchases = round2(entry.purchases + Number(invoice.tax || 0));
    taxByAuthorityMap.set(authority, entry);
  }
  const taxByAuthority = [...taxByAuthorityMap.values()].map((row) => ({...row, net: round2(row.sales - row.purchases)}));
  const withholdingRows = current.taxRows.filter((row) => ['202002', '202005', '102002', '102004'].includes(row.code)).map((row) => ({account: `${row.code} · ${row.name}`, balance: round2(Number(row.closingCredit || 0) - Number(row.closingDebit || 0)), type: row.type}));

  const now = BUSINESS_TODAY;
  const overdueSales = openSales.filter((row) => row.due && row.due < now);
  const overduePurchases = openPurchases.filter((row) => row.due && row.due < now);
  const upcomingSales = openSales.filter((row) => !row.due || row.due >= now).sort((a, b) => String(a.due).localeCompare(String(b.due)));
  const upcomingPurchases = openPurchases.filter((row) => !row.due || row.due >= now).sort((a, b) => String(a.due).localeCompare(String(b.due)));

  const orderRows = ORDERS.map((order) => {
    const quantity = (order.lines || []).reduce((total, line) => total + Number(line.qty || 0), 0);
    const fulfilled = (order.lines || []).reduce((total, line) => total + Number(line.fulfilled || 0), 0);
    const value = round2((order.lines || []).reduce((total, line) => total + Number(line.qty || 0) * Number(line.price || 0), 0));
    return {...order, quantity, fulfilled, value, fulfilment: quantity ? round2((fulfilled / quantity) * 100) : 0};
  });
  const salesOrders = orderRows.filter((order) => order.module === 'sales' && !['cancelled', 'closed'].includes(order.status));
  const purchaseOrders = orderRows.filter((order) => order.module === 'purchases' && !['cancelled', 'closed'].includes(order.status));
  const salesOrderValue = round2(salesOrders.reduce((total, order) => total + order.value, 0));
  const purchaseOrderValue = round2(purchaseOrders.reduce((total, order) => total + order.value, 0));
  const orderQuantity = salesOrders.reduce((total, order) => total + order.quantity, 0);
  const orderFulfilled = salesOrders.reduce((total, order) => total + order.fulfilled, 0);
  const quoteAccepted = QUOTES.filter((quote) => quote.status === 'accepted').length;

  const approvals = typeof ctx.approvals === 'function' ? ctx.approvals() : [];
  const pendingApprovals = approvals.filter((approval) => approval.status === 'pending');
  const bankExceptions = EXTERNAL_EXCEPTIONS.filter((exception) => exception.status === 'open' && exception.source === 'BANK');
  const externalExceptions = EXTERNAL_EXCEPTIONS.filter((exception) => exception.status === 'open');
  const importExceptions = [...IMPORT_BATCHES.filter((batch) => batch.status === 'failed' || (batch.errors || []).length > 0), ...IMPORT_ATTEMPTS.filter((attempt) => attempt.errorCount > 0)];
  const statutoryExceptions = SUBMISSIONS.filter((submission) => ['failed', 'unknown', 'rejected', 'unconfirmed'].includes(submission.status));

  const posSales = POS_SALES.filter((sale) => inRange(sale.date, range.from, range.to) && !['void', 'cancelled'].includes(String(sale.status || '').toLowerCase()));
  const posReturns = POS_RETURNS.filter((entry) => inRange(entry.date, range.from, range.to) && !['void', 'cancelled'].includes(String(entry.status || '').toLowerCase()));
  const posNet = round2(posSales.reduce((total, sale) => total + Number(sale.net ?? sale.total ?? 0), 0) - posReturns.reduce((total, entry) => total + Number(entry.net ?? 0), 0));
  const posCount = posSales.length;
  const posAverage = posCount ? round2(posNet / posCount) : 0;
  const openTills = TILLS.filter((till) => till.status === 'open');
  const posMethodMap = new Map();
  for (const sale of posSales) for (const tender of sale.tenders || []) posMethodMap.set(tender.methodName || tender.methodId || 'Other', round2((posMethodMap.get(tender.methodName || tender.methodId || 'Other') || 0) + Number(tender.amount || 0)));
  const posMethods = [...posMethodMap.entries()].map(([label, value]) => ({label, value}));
  const posItemMap = new Map();
  for (const sale of posSales) for (const line of sale.lines || []) {
    const item = ITEMS.find((entry) => entry.code === line.item) || {name: line.item || 'Item'};
    const entry = posItemMap.get(item.name) || {label: item.name, qty: 0, value: 0};
    entry.qty = round2(entry.qty + Number(line.qty || 0)); entry.value = round2(entry.value + Number(line.qty || 0) * Number(line.price || 0));
    posItemMap.set(item.name, entry);
  }
  const posItems = [...posItemMap.values()].sort((a, b) => b.value - a.value);

  return {
    period, compareKey, range, priorRange, current, prior, daily, histories,
    history: (key) => HISTORY_MONTHS.map((month) => ({month, value: histories[month][key] ?? 0})),
    docs, accounts, ar, ap, openSales, openPurchases, overdueSales, overduePurchases, upcomingSales, upcomingPurchases,
    allSales, allPurchases, currentSales, currentPurchases, priorSales, priorPurchases,
    netSales, priorNetSales, discounts, priorDiscounts, salesReturns, priorSalesReturns,
    purchaseNet, priorPurchaseNet, purchaseReturns, customerRows, customerBalanceRows, supplierRows, supplierBalanceRows,
    itemSales, itemPurchases, salesGroups, purchaseGroups, allSalesDaily, allSalesReturnsDaily, allPurchaseDaily,
    assetRows, assetTrend,
    projectRows, projectRevenue, totalInvoiceRevenue, unallocatedProjectRevenue: round2(totalInvoiceRevenue - projectRevenue),
    payrollRuns, latestPayroll, paidPayrollRuns, approvedPayrollRuns, payrollPayslips, payrollGross, payrollNet, payrollDeductions, employerContributions, payrollLiabilities,
    payrollDepartment: [...payrollDepartmentMap.entries()].map(([label, value]) => ({label, value})),
    commissionRows, commissionApproved, commissionDraft, commissionPaid, headcount: EMPLOYEES.filter((employee) => (!employee.join || employee.join <= range.to) && (!employee.separation || employee.separation >= range.to)).length,
    stock, stockInRange, stockReceipts, stockIssues, stockNet: round2(stockReceipts - stockIssues), stockByItem, warehouseValues, itemGroupValues, negativeStock, reorderRows,
    productionCost, productionRows, productionCount: productionRows.length, workOrders, boms: BOMS, workCentres: WORK_CENTRES,
    manufacturingWip: current.manufacturingWip, projectWip: round2(projectRows.reduce((total, project) => total + project.wip, 0)),
    cashAccounts, cashInflows, cashOutflows, cashTransfers, netCashMovement: round2(cashInflows - cashOutflows), receiptsDaily, paymentsDaily,
    taxByAuthority, withholdingRows, statutorySubmissions: SUBMISSIONS, statutoryExceptions,
    approvals, pendingApprovals, bankExceptions, externalExceptions, importExceptions,
    salesOrders, purchaseOrders, salesOrderValue, purchaseOrderValue, orderQuantity, orderFulfilled,
    orderFulfilment: orderQuantity ? round2((orderFulfilled / orderQuantity) * 100) : 0,
    quoteAccepted, quoteConversion: QUOTES.length ? round2((quoteAccepted / QUOTES.length) * 100) : 0,
    posSales, posReturns, posNet, posCount, posAverage, openTills, posMethods, posItems, posProfiles: POS_PROFILES, posMethodsList: POS_METHODS, posDiscounts: POS_DISCOUNTS,
    returns: POS_RETURNS.length,
    ctx,
  };
}

/* ---------------------------------------------------------------- metrics */

const metric = (label, hint, kind, value, {route, prior, compare = false, inverse = false, spark, restricted} = {}) => ({label, hint, kind, value, route, prior, compare, inverse, spark, restricted});

const METRICS = {
  revenue: metric('Revenue', 'Posted income net of returns', 'money', (data) => data.current.revenue, {route: PROFIT_REPORT, prior: (data) => data.prior?.revenue, compare: true, spark: (data) => data.daily.map((point) => point.snapshot.revenue)}),
  grossProfit: metric('Gross profit', 'Revenue less posted cost of sales', 'money', (data) => data.current.grossProfit, {route: PROFIT_REPORT, prior: (data) => data.prior?.grossProfit, compare: true, restricted: () => !canField('reports.cogs'), spark: (data) => data.daily.map((point) => point.snapshot.grossProfit)}),
  expenses: metric('Operating expenses', 'Posted operating cost excluding cost of sales', 'money', (data) => data.current.expenses, {route: PROFIT_REPORT, prior: (data) => data.prior?.expenses, compare: true, inverse: true, restricted: () => !canField('reports.cogs')}),
  netProfit: metric('Net profit', 'Income less all posted expenses', 'money', (data) => data.current.netProfit, {route: PROFIT_REPORT, prior: (data) => data.prior?.netProfit, compare: true, restricted: () => !canField('reports.cogs')}),
  cash: metric('Cash and bank', 'Posted cash and bank control balance', 'money', (data) => data.current.cash, {route: ACCOUNTING_CASH, prior: (data) => data.prior?.cash, compare: true, spark: (data) => data.daily.map((point) => point.snapshot.cash)}),
  receivables: metric('Receivables', 'Open customer control balance', 'money', (data) => data.current.receivables, {route: AGEING_REPORT}),
  payables: metric('Payables', 'Open supplier control balance', 'money', (data) => data.current.payables, {route: AGEING_REPORT, inverse: true}),
  assets: metric('Total assets', 'Posted assets after accumulated depreciation', 'money', (data) => data.current.assets, {route: POSITION_REPORT, prior: (data) => data.prior?.assets, compare: true}),
  liabilities: metric('Total liabilities', 'Posted liabilities', 'money', (data) => data.current.liabilities, {route: POSITION_REPORT, prior: (data) => data.prior?.liabilities, compare: true, inverse: true}),
  equity: metric('Equity', 'Capital and retained result', 'money', (data) => data.current.equity, {route: POSITION_REPORT, prior: (data) => data.prior?.equity, compare: true}),
  workingCapital: metric('Working capital', 'Current assets less current liabilities', 'money', (data) => data.current.workingCapital, {route: POSITION_REPORT, prior: (data) => data.prior?.workingCapital, compare: true}),
  inventory: metric('Inventory value', 'Posted inventory control valuation', 'money', (data) => data.current.inventory, {route: {module: 'inventory', tab: 'balances'}, restricted: () => !canField('inventory.value')}),
  overdueReceivables: metric('Overdue receivables', 'Open customer documents past their due date', 'money', (data) => round2(data.ar.d1 + data.ar.d31 + data.ar.d61 + data.ar.d90), {route: AGEING_REPORT, inverse: true}),
  overduePayables: metric('Overdue payables', 'Open supplier documents past their due date', 'money', (data) => round2(data.ap.d1 + data.ap.d31 + data.ap.d61 + data.ap.d90), {route: AGEING_REPORT, inverse: true}),
  customerAdvances: metric('Customer advances', 'Posted customer advances received', 'money', (data) => data.current.customerAdvances, {route: AGEING_REPORT}),
  supplierAdvances: metric('Supplier advances', 'Posted advances paid to suppliers', 'money', (data) => data.current.supplierAdvances, {route: {module: 'purchases', tab: 'parties'}}),
  netSales: metric('Net sales', 'Invoiced sales net of discounts, before tax', 'money', (data) => data.netSales, {route: {module: 'sales', tab: 'invoices'}, prior: (data) => data.priorNetSales, compare: true}),
  discounts: metric('Discounts', 'Line discounts recorded on sales invoices', 'money', (data) => data.discounts, {route: {module: 'sales', tab: 'invoices'}, prior: (data) => data.priorDiscounts, compare: true, inverse: true}),
  salesReturns: metric('Sales returns', 'Recorded returns against sales invoices', 'money', (data) => data.salesReturns, {route: {module: 'sales', tab: 'invoices'}, prior: (data) => data.priorSalesReturns, compare: true, inverse: true}),
  openSalesOrders: metric('Open sales orders', 'Confirmed orders not yet fulfilled', 'money', (data) => data.salesOrderValue, {route: {module: 'sales', tab: 'orders'}}),
  purchaseNet: metric('Net purchases', 'Invoiced purchases before tax', 'money', (data) => data.purchaseNet, {route: {module: 'purchases', tab: 'bills'}, prior: (data) => data.priorPurchaseNet, compare: true}),
  purchaseCommitments: metric('Purchase commitments', 'Confirmed purchase orders not yet closed', 'money', (data) => data.purchaseOrderValue, {route: {module: 'purchases', tab: 'orders'}}),
  goodsReceived: metric('Goods received', 'Stock receipts recorded in the period', 'money', (data) => data.stockReceipts, {route: {module: 'inventory', tab: 'receipts'}}),
  inventoryReceipts: metric('Stock receipts', 'Receipts valued in the stock ledger', 'money', (data) => data.stockReceipts, {route: {module: 'inventory', tab: 'movements'}, restricted: () => !canField('inventory.value')}),
  inventoryIssues: metric('Stock issues', 'Issues valued in the stock ledger', 'money', (data) => data.stockIssues, {route: {module: 'inventory', tab: 'movements'}, restricted: () => !canField('inventory.value')}),
  stockNet: metric('Net stock movement', 'Receipts less issues in the period', 'money', (data) => data.stockNet, {route: {module: 'inventory', tab: 'movements'}, restricted: () => !canField('inventory.value')}),
  assetCost: metric('Original cost', 'Asset register acquisition cost', 'money', (data) => round2(data.assetRows.reduce((total, asset) => total + asset.cost, 0)), {route: {module: 'assets', tab: 'register'}}),
  accumulatedDepreciation: metric('Accumulated depreciation', 'Depreciation recorded against the register', 'money', (data) => round2(data.assetRows.reduce((total, asset) => total + asset.depreciation, 0)), {route: {module: 'assets', tab: 'depreciation'}, inverse: true}),
  assetNbv: metric('Net book value', 'Cost after depreciation, revaluation and impairment', 'money', (data) => round2(data.assetRows.reduce((total, asset) => total + asset.nbv, 0)), {route: {module: 'assets', tab: 'register'}}),
  assetDepreciation: metric('Depreciation in period', 'Posted depreciation movement in the period', 'money', (data) => round2(ASSET_MOVEMENTS.filter((movement) => movement.type === 'depreciation' && inRange(movement.date, data.range.from, data.range.to)).reduce((total, movement) => total + Number(movement.amount || 0), 0)), {route: {module: 'assets', tab: 'depreciation'}, inverse: true}),
  production: metric('Production cost', 'Recorded production batch cost', 'money', (data) => data.productionCost, {route: {module: 'manufacturing', tab: 'production'}, restricted: () => !canField('inventory.value')}),
  productionBatches: metric('Production batches', 'Recorded production batches', 'number', (data) => data.productionCount, {route: {module: 'manufacturing', tab: 'production'}}),
  wip: metric('WIP balance', 'Unreleased cost-object balance', 'money', (data) => data.projectWip, {route: {module: 'wip', tab: 'register'}, restricted: () => !canField('inventory.value')}),
  manufacturingWip: metric('Manufacturing WIP', 'Posted manufacturing WIP control balance', 'money', (data) => data.manufacturingWip, {route: {module: 'manufacturing', tab: 'costing'}, restricted: () => !canField('inventory.value')}),
  openWorkOrders: metric('Open work orders', 'Work orders not yet released or closed', 'number', (data) => data.workOrders.filter((order) => !['closed', 'released'].includes(order.status)).length, {route: {module: 'manufacturing', tab: 'orders'}}),
  activeBoms: metric('Active BOMs', 'Active bills of material', 'number', (data) => data.boms.filter((bom) => bom.active).length, {route: {module: 'manufacturing', tab: 'boms'}}),
  projectRevenue: metric('Project revenue', 'Net invoiced revenue linked to projects', 'money', (data) => data.projectRevenue, {route: {module: 'projects', tab: 'costs'}}),
  projectInvoiced: metric('Project invoiced', 'Gross invoiced value linked to projects', 'money', (data) => round2(data.projectRows.reduce((total, project) => total + project.invoiced, 0)), {route: {module: 'projects', tab: 'costs'}}),
  projectCollected: metric('Project collections', 'Amounts collected against project invoices', 'money', (data) => round2(data.projectRows.reduce((total, project) => total + project.collected, 0)), {route: {module: 'projects', tab: 'costs'}}),
  projectOutstanding: metric('Project outstanding', 'Open balances on project invoices', 'money', (data) => round2(data.projectRows.reduce((total, project) => total + project.outstanding, 0)), {route: {module: 'projects', tab: 'projects'}, inverse: true}),
  projectBudget: metric('BOQ cost budget', 'Versioned BOQ budget for project cost', 'money', (data) => round2(data.projectRows.reduce((total, project) => total + project.budget, 0)), {route: {module: 'projects', tab: 'boq'}}),
  projectWip: metric('Project WIP', 'Unreleased project cost-object balance', 'money', (data) => data.projectWip, {route: {module: 'wip', tab: 'register'}, restricted: () => !canField('inventory.value')}),
  payrollGross: metric('Payroll gross', 'Latest approved payroll run', 'money', (data) => data.payrollGross, {route: {module: 'people', tab: 'payroll'}, restricted: () => !canField('people.salary') || !canField('payroll.gross')}),
  payrollNet: metric('Net pay', 'Latest approved payroll run', 'money', (data) => data.payrollNet, {route: {module: 'people', tab: 'payslips'}, restricted: () => !canField('people.salary') || !canField('payroll.net')}),
  employerContributions: metric('Employer contributions', 'Latest approved payroll run', 'money', (data) => data.employerContributions, {route: {module: 'people', tab: 'remittances'}, inverse: true, restricted: () => !canField('people.salary')}),
  headcount: metric('Headcount', 'Active employees', 'number', (data) => data.headcount, {route: {module: 'people', tab: 'employees'}}),
  commissions: metric('Commission liability', 'Approved commissions not yet paid', 'money', (data) => data.commissionApproved, {route: {module: 'people', tab: 'commissions'}, inverse: true, restricted: () => !canField('people.salary')}),
  taxCollected: metric('Tax collected', 'Tax recorded on sales invoices in the period', 'money', (data) => data.current.taxCollected, {route: {module: 'tax', tab: 'entries'}}),
  taxPayable: metric('Tax payable', 'Gross credit balances across tax accounts', 'money', (data) => data.current.taxPayable, {route: {module: 'tax', tab: 'entries'}, inverse: true, prior: (data) => data.prior?.taxPayable, compare: true}),
  taxRecoverable: metric('Tax recoverable', 'Gross debit balances across tax accounts', 'money', (data) => data.current.taxRecoverable, {route: {module: 'tax', tab: 'entries'}, prior: (data) => data.prior?.taxRecoverable, compare: true}),
  taxNet: metric('Net tax position', 'Payable less recoverable', 'money', (data) => data.current.taxNet, {route: {module: 'tax', tab: 'entries'}, inverse: true, prior: (data) => data.prior?.taxNet, compare: true}),
  netCashMovement: metric('Net cash movement', 'Inflows less outflows in the period', 'money', (data) => data.netCashMovement, {route: ACCOUNTING_CASH}),
  posNet: metric('POS net sales', 'Completed POS sales before tax', 'money', (data) => data.posNet, {route: {module: 'pos', tab: 'transactions'}}),
  posCount: metric('POS transactions', 'Completed sales', 'number', (data) => data.posCount, {route: {module: 'pos', tab: 'transactions'}}),
  posAverage: metric('Average transaction', 'Net sales per completed sale', 'money', (data) => data.posAverage, {route: {module: 'pos', tab: 'transactions'}}),
  openTills: metric('Open till sessions', 'Cashier sessions still open', 'number', (data) => data.openTills.length, {route: {module: 'pos', tab: 'tills'}}),
  pendingApprovals: metric('Pending approvals', 'Requests awaiting a decision', 'number', (data) => data.pendingApprovals.length, {route: {module: 'approvals', tab: 'pending'}}),
  bankExceptions: metric('Bank exceptions', 'Open bank statement differences', 'number', (data) => data.bankExceptions.length, {route: {module: 'integrations', tab: 'sync-log'}}),
  importExceptions: metric('Import exceptions', 'Batches with validation errors', 'number', (data) => data.importExceptions.length, {route: {module: 'import', tab: 'batches'}}),
  negativeStock: metric('Negative stock', 'Item and warehouse balances below zero', 'number', (data) => data.negativeStock.length, {route: {module: 'inventory', tab: 'balances'}}),
  overdueInvoices: metric('Overdue invoices', 'Customer documents past due', 'number', (data) => data.overdueSales.length, {route: AGEING_REPORT, inverse: true}),
};

function isRestricted(key) {
  const def = METRICS[key];
  return Boolean(def?.restricted?.());
}

function movementFor(def, data) {
  if (!def.compare || !data.prior) return {text: '', tone: ''};
  const currentValue = def.value(data);
  const priorValue = def.prior ? def.prior(data) : 0;
  if (!Number(priorValue)) return {text: currentValue ? 'No prior-period data' : 'No activity', tone: ''};
  const change = ((currentValue - priorValue) / Math.abs(priorValue)) * 100;
  if (Math.abs(change) > 500) return {text: 'Prior base too small', tone: ''};
  const increased = change > 0;
  const tone = def.inverse ? (increased ? 'negative' : change < 0 ? 'positive' : '') : (increased ? 'positive' : change < 0 ? 'negative' : '');
  return {text: `${increased ? '↑' : change < 0 ? '↓' : '—'} ${Math.abs(change).toFixed(1)}%`, tone};
}

function metricCard(key, data) {
  const def = METRICS[key];
  if (!def) return '';
  if (!metricAllowed(key)) return metricTile({label: def.label, display: 'Restricted', detail: 'Not available for your role', route: routeFor(ACCESS_REVIEW)});
  if (isRestricted(key)) return metricTile({label: def.label, display: 'Restricted', detail: 'Your role cannot view this field', route: def.route ? routeFor(ACCESS_REVIEW) : ''});
  const value = def.value(data);
  const display = def.kind === 'number' ? integer(value) : def.kind === 'percent' ? pct(value) : compactMoney(value);
  const movement = movementFor(def, data);
  const compare = def.compare && data.compareKey ? `vs ${monthLabel(data.compareKey)}` : '';
  const spark = !isRestricted(key) && def.spark && movement.tone !== '' ? sparkline(def.spark(data), {tone: movement.tone}) : '';
  return metricTile({label: def.label, display, detail: def.hint, movement: movement.text, tone: movement.tone, compare, route: def.route ? routeFor(def.route) : '', title: `${def.label}: ${def.kind === 'number' ? integer(value) : def.kind === 'percent' ? pct(value) : `PKR ${money(value)}`}`, spark});
}

function strip(keys, data) { return metricStrip(keys.map((key) => metricCard(key, data))); }

/* ------------------------------------------------------------- components */

const AGEING_BUCKETS = [['current', 'Current'], ['d1', '1–30'], ['d31', '31–60'], ['d61', '61–90'], ['d90', '90+']];

function ageingRows(data, entries, {detail = false} = {}) {
  return `<div class="dash-ageing">${entries.map(({title, buckets, route}) => {
    if (!buckets.total) return `<div class="dash-age-row"><div class="dash-age-head"><strong>${e(title)}</strong><span class="dash-muted">No open balance</span></div><div class="dash-age-empty">No documents are open.</div></div>`;
    const table = detail ? `<table class="dash-table dash-age-table"><thead><tr><th>Bucket</th><th class="numeric">Amount</th><th class="numeric">Share</th></tr></thead><tbody>${AGEING_BUCKETS.map(([key, label], index) => `<tr><td><i class="dash-age-key dash-age-${index}"></i>${label}</td><td class="numeric">${moneyCell(buckets[key])}</td><td class="numeric">${pct(buckets.total ? (buckets[key] / buckets.total) * 100 : 0)}</td></tr>`).join('')}</tbody></table>` : `<div class="dash-age-legend">${AGEING_BUCKETS.map(([key, label], index) => `<span><i class="dash-age-key dash-age-${index}"></i>${label} <strong>PKR ${money(buckets[key])}</strong></span>`).join('')}</div>`;
    return `<div class="dash-age-row"><div class="dash-age-head"><button class="text-button" data-dash-route="${e(routeFor(route))}">${e(title)}</button><strong class="numeric">PKR ${money(buckets.total)}</strong></div><div class="dash-age-bar">${AGEING_BUCKETS.map(([key], index) => buckets[key] ? `<span class="dash-age-seg dash-age-${index} ${widthClass((buckets[key] / buckets.total) * 100)}" title="${e(`${title} · ${AGEING_BUCKETS[index][1]}: PKR ${money(buckets[key])}`)}"></span>` : '').join('')}</div>${table}</div>`;
  }).join('')}</div>`;
}

function pctCell(value) {
  return `<span class="numeric">${pct(value)}</span>`;
}

function changeCell(currentValue, priorValue) {
  if (!Number(priorValue)) return currentValue ? '<span class="dash-muted">n/a</span>' : '<span class="dash-muted">—</span>';
  const change = ((currentValue - priorValue) / Math.abs(priorValue)) * 100;
  if (Math.abs(change) > 500) return '<span class="dash-muted">n/a</span>';
  return `<span class="${classFor(change)}">${change > 0 ? '+' : ''}${change.toFixed(1)}%</span>`;
}

function moneyCell(value) { return `PKR ${money(value)}`; }
function tableRoute(route) { return routeFor(route); }

/* --------------------------------------------------------------- dashboards */

const DEFAULT_DASHBOARDS = [
  {id: 'executive', group: 'Executive', title: 'Executive overview', description: 'Financial health, cash, exposure and the exceptions that need attention.'},
  {id: 'performance', group: 'Financial', title: 'Financial performance', description: 'Revenue, cost, profit, margins and period comparisons.'},
  {id: 'position', group: 'Financial', title: 'Financial position', description: 'Assets, liabilities, equity, working capital and composition.'},
  {id: 'cash', group: 'Financial', title: 'Cash and liquidity', description: 'Balances, movements, known commitments and unreconciled items.'},
  {id: 'receivables', group: 'Working capital', title: 'Receivables', description: 'Outstanding, overdue, collections and customer exposure.'},
  {id: 'payables', group: 'Working capital', title: 'Payables', description: 'Supplier obligations, ageing and payment exposure.'},
  {id: 'sales', group: 'Operations', title: 'Sales performance', description: 'Invoiced sales, returns, customers and product contribution.'},
  {id: 'purchasing', group: 'Operations', title: 'Purchasing performance', description: 'Purchases, commitments, supplier concentration and item spend.'},
  {id: 'inventory', group: 'Operations', title: 'Inventory', description: 'Valuation, movement, warehouse composition and stock exceptions.'},
  {id: 'assets', group: 'Operations', title: 'Fixed assets', description: 'Cost, additions, depreciation, NBV and category composition.'},
  {id: 'manufacturing', group: 'Operations', title: 'Manufacturing and WIP', description: 'Production output, work orders and WIP position.'},
  {id: 'projects', group: 'Operations', title: 'Projects', description: 'Revenue, cost, margin, progress and billing exposure.'},
  {id: 'payroll', group: 'People', title: 'Payroll and commissions', description: 'Payroll cost, headcount, liabilities and commission exposure.'},
  {id: 'pos', group: 'Operations', title: 'POS and retail', description: 'Retail sales, baskets, methods, returns and session exceptions.'},
  {id: 'tax', group: 'Controls', title: 'Tax', description: 'Collected, recoverable, payable and filing exceptions.'},
  {id: 'controls', group: 'Controls', title: 'Controls and exceptions', description: 'Approvals, reconciliation, imports, workflow and correction exceptions.'},
];

const DASHBOARD_ACCESS = {
  executive: () => can('reports', 'trial', 'view') && canField('reports.cogs'),
  performance: () => can('reports', 'profit', 'view') && canField('reports.cogs'),
  position: () => can('reports', 'position', 'view'),
  cash: () => can('accounting', 'cash', 'view') || can('reports', 'cashflow', 'view'),
  receivables: () => can('reports', 'ageing', 'view'),
  payables: () => can('reports', 'ageing', 'view') && (can('purchases', 'bills', 'view') || can('accounting', 'parties', 'view')),
  sales: () => can('sales', 'invoices', 'view') || can('sales', 'dashboard', 'view'),
  purchasing: () => can('purchases', 'bills', 'view') || can('purchases', 'dashboard', 'view'),
  inventory: () => can('inventory', 'balances', 'view') || can('inventory', 'dashboard', 'view'),
  assets: () => can('assets', 'register', 'view') || can('assets', 'dashboard', 'view'),
  manufacturing: () => can('manufacturing', 'production', 'view') || can('manufacturing', 'dashboard', 'view'),
  projects: () => can('projects', 'costs', 'view') || can('projects', 'boq', 'view'),
  payroll: () => can('people', 'payroll', 'view') && canField('people.salary') && canField('payroll.gross'),
  pos: () => can('pos', 'transactions', 'view') || can('pos', 'dashboard', 'view'),
  tax: () => can('tax', 'entries', 'view'),
  controls: () => can('approvals', 'pending', 'view'),
};

const METRIC_DASHBOARD = {
  revenue: 'performance', grossProfit: 'performance', expenses: 'performance', netProfit: 'performance',
  cash: 'cash', netCashMovement: 'cash',
  receivables: 'receivables', overdueReceivables: 'receivables', customerAdvances: 'receivables',
  payables: 'payables', overduePayables: 'payables', supplierAdvances: 'payables',
  assets: 'position', liabilities: 'position', equity: 'position', workingCapital: 'position',
  inventory: 'inventory', inventoryReceipts: 'inventory', inventoryIssues: 'inventory', stockNet: 'inventory',
  assetCost: 'assets', accumulatedDepreciation: 'assets', assetNbv: 'assets', assetDepreciation: 'assets',
  production: 'manufacturing', productionBatches: 'manufacturing', wip: 'manufacturing', manufacturingWip: 'manufacturing', openWorkOrders: 'manufacturing', activeBoms: 'manufacturing',
  projectRevenue: 'projects', projectInvoiced: 'projects', projectCollected: 'projects', projectOutstanding: 'projects', projectBudget: 'projects', projectWip: 'projects',
  payrollGross: 'payroll', payrollNet: 'payroll', employerContributions: 'payroll', headcount: 'payroll', commissions: 'payroll',
  taxCollected: 'tax', taxPayable: 'tax', taxRecoverable: 'tax', taxNet: 'tax',
  posNet: 'pos', posCount: 'pos', posAverage: 'pos', openTills: 'pos',
  netSales: 'sales', discounts: 'sales', salesReturns: 'sales', openSalesOrders: 'sales',
  purchaseNet: 'purchasing', purchaseCommitments: 'purchasing', goodsReceived: 'purchasing',
  pendingApprovals: 'controls', bankExceptions: 'controls', importExceptions: 'controls', negativeStock: 'controls', overdueInvoices: 'controls',
};
const CHART_DASHBOARD = {'revenue-expense': 'performance', profit: 'performance', cash: 'cash', position: 'position', sales: 'sales', collections: 'receivables', payments: 'payables', purchases: 'purchasing', inventory: 'inventory', assets: 'assets', projects: 'projects', tax: 'tax', pos: 'pos', payroll: 'payroll'};
const TABLE_DASHBOARD = {'open-sales': 'receivables', 'open-purchases': 'payables', 'top-customers': 'sales', 'top-suppliers': 'purchasing', reorder: 'inventory', 'asset-register': 'assets', 'work-orders': 'manufacturing', 'project-portfolio': 'projects', 'payroll-runs': 'payroll', commissions: 'payroll', 'pos-sales': 'pos', 'tax-balances': 'tax', approvals: 'controls'};
function metricAllowed(key) { return canView(METRIC_DASHBOARD[key] || 'executive'); }
function chartAllowed(key) { return canView(CHART_DASHBOARD[key] || 'executive'); }
function tableAllowed(key) { return canView(TABLE_DASHBOARD[key] || 'controls'); }

function canView(id) { return DASHBOARD_ACCESS[id] ? DASHBOARD_ACCESS[id]() : true; }

function blueprint(id) {
  const map = {
    executive: [{type: 'metrics', keys: ['revenue', 'grossProfit', 'expenses', 'cash', 'receivables', 'payables']}, {type: 'chart', key: 'revenue-expense', span: 8}, {type: 'chart', key: 'cash', span: 4}, {type: 'exceptions', span: 7}, {type: 'table', key: 'top-customers', span: 5}],
    performance: [{type: 'metrics', keys: ['revenue', 'grossProfit', 'expenses', 'netProfit']}, {type: 'chart', key: 'profit', span: 8}, {type: 'chart', key: 'revenue-expense', span: 4}],
    position: [{type: 'metrics', keys: ['assets', 'liabilities', 'equity', 'workingCapital']}, {type: 'chart', key: 'position', span: 12}],
    cash: [{type: 'metrics', keys: ['cash', 'netCashMovement', 'receivables', 'payables']}, {type: 'chart', key: 'cash', span: 6}, {type: 'table', key: 'open-purchases', span: 6}],
    receivables: [{type: 'metrics', keys: ['receivables', 'overdueReceivables', 'customerAdvances']}, {type: 'chart', key: 'collections', span: 6}, {type: 'table', key: 'open-sales', span: 6}],
    payables: [{type: 'metrics', keys: ['payables', 'overduePayables', 'supplierAdvances']}, {type: 'chart', key: 'payments', span: 6}, {type: 'table', key: 'open-purchases', span: 6}],
    sales: [{type: 'metrics', keys: ['netSales', 'discounts', 'salesReturns', 'openSalesOrders']}, {type: 'chart', key: 'sales', span: 6}, {type: 'table', key: 'top-customers', span: 6}],
    purchasing: [{type: 'metrics', keys: ['purchaseNet', 'purchaseCommitments', 'goodsReceived']}, {type: 'chart', key: 'purchases', span: 6}, {type: 'table', key: 'top-suppliers', span: 6}],
    inventory: [{type: 'metrics', keys: ['inventory', 'inventoryReceipts', 'inventoryIssues']}, {type: 'chart', key: 'inventory', span: 6}, {type: 'table', key: 'reorder', span: 6}],
    assets: [{type: 'metrics', keys: ['assetCost', 'accumulatedDepreciation', 'assetNbv', 'assetDepreciation']}, {type: 'chart', key: 'assets', span: 6}, {type: 'table', key: 'asset-register', span: 6}],
    manufacturing: [{type: 'metrics', keys: ['manufacturingWip', 'productionBatches', 'openWorkOrders', 'activeBoms']}, {type: 'table', key: 'work-orders', span: 7}, {type: 'exceptions', span: 5}],
    projects: [{type: 'metrics', keys: ['projectInvoiced', 'projectCollected', 'projectOutstanding', 'projectBudget']}, {type: 'table', key: 'project-portfolio', span: 7}, {type: 'chart', key: 'projects', span: 5}],
    payroll: [{type: 'metrics', keys: ['payrollGross', 'payrollNet', 'headcount', 'commissions']}, {type: 'table', key: 'payroll-runs', span: 6}, {type: 'table', key: 'commissions', span: 6}],
    pos: [{type: 'metrics', keys: ['posNet', 'posCount', 'posAverage', 'openTills']}, {type: 'chart', key: 'pos', span: 7}, {type: 'table', key: 'pos-sales', span: 5}],
    tax: [{type: 'metrics', keys: ['taxCollected', 'taxPayable', 'taxRecoverable', 'taxNet']}, {type: 'chart', key: 'tax', span: 7}, {type: 'table', key: 'tax-balances', span: 5}],
    controls: [{type: 'metrics', keys: ['pendingApprovals', 'bankExceptions', 'importExceptions', 'negativeStock']}, {type: 'exceptions', span: 6}, {type: 'table', key: 'approvals', span: 6}],
  };
  return JSON.parse(JSON.stringify(map[id] || map.executive));
}

const DASHBOARD_STORE = {mine: [], shared: [], seeded: false};
registerObject(DASHBOARD_STORE, 'dashboard-store');
if (!DASHBOARD_STORE.seeded) {
  DASHBOARD_STORE.seeded = true;
  DASHBOARD_STORE.mine.push({id: 'MY-CASH-FOCUS', owner: 'u-owner', title: 'Cash focus', description: 'Personal cash, exposure and exception view', shared: false, template: 'cash', components: blueprint('cash')});
}

/* ------------------------------------------------------------- renderers */

function renderExecutive(data) {
  const top = data.customerRows.slice(0, 6).map((row) => ({...row, route: tableRoute(AGEING_REPORT)}));
  const grossMargin = data.current.revenue ? (data.current.grossProfit / data.current.revenue) * 100 : 0;
  const netMargin = data.current.revenue ? (data.current.netProfit / data.current.revenue) * 100 : 0;
  const expenseRatio = data.current.revenue ? (data.current.expenses / data.current.revenue) * 100 : 0;
  return strip(['revenue', 'grossProfit', 'expenses', 'cash', 'receivables', 'payables'], data)
    + `<div class="dash-layout">${panel('Financial performance', lineChart([{label: 'Revenue', values: data.daily.map((point) => point.snapshot.revenue)}, {label: 'Expenses', values: data.daily.map((point) => point.snapshot.expenses)}], data.daily.map((point) => point.label), {height: chartHeight(8), tipFormat: (value) => `PKR ${money(value)}`}), {span: 8, hint: 'Posted revenue and operating expenses across the period.', action: `<button class="text-button" data-dash-route="${e(routeFor(PROFIT_REPORT))}">Open profit report ↗</button>`})}${panel('Profit shape', kpiStack([
      {label: 'Gross margin', display: pct(grossMargin)},
      {label: 'Net margin', display: pct(netMargin)},
      {label: 'Gross profit', display: compactMoney(data.current.grossProfit)},
      {label: 'Net result', display: compactMoney(data.current.netProfit)},
      {label: 'Cost of sales', display: compactMoney(data.current.cogs)},
      {label: 'Operating cost', display: compactMoney(data.current.expenses)},
    ], {columns: 2}), {span: 4, hint: 'Current period, derived from the same trial balance.'})}</div>`
    + `<div class="dash-layout">${panel('Cash movement', lineChart([{label: 'Closing cash and bank', values: data.daily.map((point) => point.snapshot.cash)}], data.daily.map((point) => point.label), {height: chartHeight(6), tipFormat: (value) => `PKR ${money(value)}`}), {span: 6, hint: 'Ledger cash and bank control, cumulative to each date.'})}${panel('Receivables and payables ageing', ageingRows(data, [
      {title: 'Receivables', buckets: data.ar, route: AGEING_REPORT},
      {title: 'Payables', buckets: data.ap, route: AGEING_REPORT},
    ]), {span: 6, hint: 'Open documents dated on or before the period end; current and overdue buckets, not a forecast.'})}</div>`
    + `<div class="dash-layout">${panel('Business exceptions', exceptionsList(data), {span: 7, hint: 'Actionable items, each linked to its authoritative record or workflow.'})}${panel('Customer concentration', dataTable([
      {label: 'Customer', key: 'party'},
      {label: 'Invoices', key: 'invoices', numeric: true},
      {label: 'Net sales', key: 'net', numeric: true, render: (row) => moneyCell(row.net)},
    ], top, {empty: 'No customer invoices in this period.'}), {span: 5, hint: 'Largest invoiced customers in the period.'})}</div>`;
}

function renderPerformance(data) {
  const expenseGroups = data.current.rows.filter((row) => row.type === 'expense').reduce((map, row) => {
    map.set(row.group, round2((map.get(row.group) || 0) + expenseMovement(row)));
    return map;
  }, new Map());
  const revenueGroups = data.current.rows.filter((row) => row.type === 'income').reduce((map, row) => {
    map.set(row.group, round2((map.get(row.group) || 0) + incomeMovement(row)));
    return map;
  }, new Map());
  const grossMarginDaily = data.daily.map((point) => point.snapshot.revenue ? (point.snapshot.grossProfit / point.snapshot.revenue) * 100 : 0);
  const netMarginDaily = data.daily.map((point) => point.snapshot.revenue ? (point.snapshot.netProfit / point.snapshot.revenue) * 100 : 0);
  const comparisonRows = ['revenue', 'grossProfit', 'expenses', 'netProfit'].map((key) => ({metric: METRICS[key].label, current: METRICS[key].value(data), prior: data.prior?.[key] ?? 0}));
  return strip(['revenue', 'grossProfit', 'expenses', 'netProfit'], data)
    + panel('Financial performance trend', lineChart([
      {label: 'Revenue', values: data.daily.map((point) => point.snapshot.revenue)},
      {label: 'Operating expenses', values: data.daily.map((point) => point.snapshot.expenses)},
      {label: 'Net profit', values: data.daily.map((point) => point.snapshot.netProfit)},
    ], data.daily.map((point) => point.label), {height: chartHeight(12), tipFormat: (value) => `PKR ${money(value)}`}), {span: 12, hint: 'Posted revenue, operating cost and net result, cumulative across the period.'})
    + `<div class="dash-layout">${panel('Profit reconciliation', waterfallChart([
      {label: 'Revenue', value: data.current.revenue, type: 'total'},
      {label: 'Cost of sales', value: -data.current.cogs, type: 'movement'},
      {label: 'Gross profit', value: data.current.grossProfit, type: 'total'},
      {label: 'Operating cost', value: -data.current.expenses, type: 'movement'},
      {label: 'Net profit', value: data.current.netProfit, type: 'total'},
    ], {height: chartHeight(7), tipFormat: (value) => `PKR ${money(value)}`}), {span: 7, hint: 'Every movement reconciles to the period trial balance.'})}${panel('Expense composition', donutChart([...expenseGroups.entries()].map(([label, value]) => ({label, value})).filter((item) => item.value > 0), {totalLabel: 'Expenses'}), {span: 5, hint: 'Posted expense groups, including cost of sales.'})}</div>`
    + `<div class="dash-layout">${panel('Revenue composition', donutChart([...revenueGroups.entries()].map(([label, value]) => ({label, value})).filter((item) => item.value !== 0), {totalLabel: 'Revenue'}), {span: 5, hint: 'Income groups net of returns.'})}${panel('Margin trend', lineChart([{label: 'Gross margin', values: grossMarginDaily}, {label: 'Net margin', values: netMarginDaily}], data.daily.map((point) => point.label), {height: chartHeight(7), format: (value) => `${Number(value).toFixed(0)}%`, tipFormat: (value) => pct(value)}), {span: 7, hint: 'Daily margin based on cumulative posted results.'})}</div>`
    + `<div class="dash-layout">${panel('Period comparison', dataTable([
      {label: 'Metric', key: 'metric'},
      {label: 'Current', key: 'current', numeric: true, render: (row) => moneyCell(row.current)},
      {label: 'Prior', key: 'prior', numeric: true, render: (row) => Number(row.prior) ? moneyCell(row.prior) : '—'},
      {label: 'Change', key: 'change', numeric: true, render: (row) => changeCell(row.current, row.prior)},
    ], comparisonRows, {empty: 'No comparison period is selected.'}), {span: 7, hint: data.compareKey ? `Compared with ${monthLabel(data.compareKey)}.` : 'Select a comparison period.'})}${panel('Budget versus actual', emptyState('No approved budget is configured for this period. Actual-versus-budget is not shown.', {title: 'No budget baseline'}), {span: 5, hint: 'A budget comparison appears only when a genuine approved budget exists.'})}</div>`;
}

function compositionTable(rows, total, totalLabel) {
  const signed = rows.filter((row) => Math.abs(Number(row.value || 0)) > 0.005).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const sum = round2(signed.reduce((value, row) => value + Number(row.value || 0), 0));
  const bridge = round2(Number(total || 0) - sum);
  const tableRows = [...signed.map((row) => ({label: row.label, value: row.value, kind: 'group'})), {label: totalLabel, value: total, kind: 'total'}, ...(Math.abs(bridge) > 0.005 ? [{label: 'Unallocated / rounding bridge', value: bridge, kind: 'bridge'}] : [])];
  return dataTable([
    {label: 'Component', key: 'label'},
    {label: 'Signed amount', key: 'value', numeric: true, render: (row) => `<span class="${classFor(row.value)}">${moneyCell(row.value)}</span>`},
  ], tableRows, {empty: 'No classified balances for this composition.'});
}

function renderPosition(data) {
  const assetGroups = data.current.rows.filter((row) => row.type === 'asset').reduce((map, row) => {
    const value = signedAsset(row);
    if (value) map.set(row.group, round2((map.get(row.group) || 0) + value));
    return map;
  }, new Map());
  const liabilityGroups = data.current.rows.filter((row) => row.type === 'liability').reduce((map, row) => {
    const value = signedLiability(row);
    if (value) map.set(row.group, round2((map.get(row.group) || 0) + value));
    return map;
  }, new Map());
  const movementRows = [];
  if (data.prior) {
    const priorByCode = new Map(data.prior.rows.map((row) => [row.code, row]));
    for (const row of data.current.rows) {
      if (!['asset', 'liability', 'equity'].includes(row.type)) continue;
      const priorRow = priorByCode.get(row.code);
      const currentValue = balanceValue(row);
      const priorValue = priorRow ? balanceValue(priorRow) : 0;
      if (Math.abs(currentValue - priorValue) > 0.005) movementRows.push({account: `${row.code} · ${row.name}`, current: currentValue, prior: priorValue, movement: round2(currentValue - priorValue)});
    }
  }
  movementRows.sort((a, b) => Math.abs(b.movement) - Math.abs(a.movement));
  return strip(['assets', 'liabilities', 'equity', 'workingCapital'], data)
    + panel('Financial position', lineChart([
      {label: 'Assets', values: data.history('assets').map((point) => point.value)},
      {label: 'Liabilities', values: data.history('liabilities').map((point) => point.value)},
      {label: 'Equity', values: data.history('equity').map((point) => point.value)},
    ], HISTORY_MONTHS.map(monthLabel), {height: chartHeight(12), tipFormat: (value) => `PKR ${money(value)}`}), {span: 12, hint: 'Ledger position by month; July to November from posted journals.'})
    + `<div class="dash-layout">${panel('Asset composition and contra bridge', compositionTable([...assetGroups.entries()].map(([label, value]) => ({label, value})), data.current.assets, 'Total assets'), {span: 6, hint: 'Signed closing groups. Accumulated depreciation and impairment remain visible as contra balances; the bridge reconciles to the statement total.'})}${panel('Liability composition', compositionTable([...liabilityGroups.entries()].map(([label, value]) => ({label, value})), data.current.liabilities, 'Total liabilities'), {span: 6, hint: 'Signed closing liability groups reconciled to the statement total.'})}</div>`
    + `<div class="dash-layout">${panel('Current and non-current', dataTable([
      {label: 'Position', key: 'label'},
      {label: 'Amount', key: 'value', numeric: true, render: (row) => moneyCell(row.value)},
    ], [
      {label: 'Current assets', value: data.current.currentAssets},
      {label: 'Non-current assets', value: data.current.nonCurrentAssets},
      {label: 'Total assets', value: data.current.assets},
      {label: 'Current liabilities', value: data.current.currentLiabilities},
      {label: 'Non-current liabilities', value: data.current.nonCurrentLiabilities},
      {label: 'Equity', value: data.current.equity},
      {label: 'Working capital', value: data.current.workingCapital},
    ]), {span: 6, hint: 'Classification follows the configured chart groups.'})}${panel('Significant account movements', dataTable([
      {label: 'Account', key: 'account'},
      {label: 'Current', key: 'current', numeric: true, render: (row) => moneyCell(row.current)},
      {label: 'Movement', key: 'movement', numeric: true, render: (row) => `<span class="${classFor(row.movement)}">${moneyCell(row.movement)}</span>`},
    ], movementRows.slice(0, 7), {empty: 'No balance-sheet movement in the comparison period.'}), {span: 6, hint: data.compareKey ? `Largest closing-balance changes against ${monthLabel(data.compareKey)}.` : 'Select a comparison period.'})}</div>`;
}

function renderCash(data) {
  const opening = round2(data.current.cash - data.cashInflows + data.cashOutflows);
  return strip(['cash', 'netCashMovement', 'receivables', 'payables'], data)
    + `<div class="dash-layout">${panel('Cash and bank', lineChart([{label: 'Closing balance', values: data.daily.map((point) => point.snapshot.cash)}], data.daily.map((point) => point.label), {height: chartHeight(7), tipFormat: (value) => `PKR ${money(value)}`}), {span: 7, hint: 'Posted cash and bank control balance. Internal transfers are excluded from external receipts and payments.'})}${panel('Cash reconciliation', waterfallChart([
      {label: 'Opening', value: opening, type: 'total'},
      {label: 'Receipts', value: data.cashInflows, type: 'movement'},
      {label: 'Payments', value: -data.cashOutflows, type: 'movement'},
      {label: 'Closing', value: data.current.cash, type: 'total'},
    ], {height: chartHeight(5), tipFormat: (value) => `PKR ${money(value)}`}), {span: 5, hint: 'Opening plus actual cash debits less actual credits equals closing.'})}</div>`
    + `<div class="dash-layout">${panel('Balances by account', dataTable([
      {label: 'Account', key: 'name'},
      {label: 'Balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
    ], data.cashAccounts), {span: 6, hint: 'Closing control-account balances.'})}${panel('Known future collections', dataTable([
      {label: 'Invoice', key: 'id'},
      {label: 'Customer', key: 'party'},
      {label: 'Due', key: 'due'},
      {label: 'Balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
    ], data.upcomingSales.slice(0, 6).map((row) => ({...row, route: salesInvoiceRoute(row.id)})), {empty: 'No open invoices dated after the period end.'}), {span: 6, hint: 'Open posted invoices dated on or before the period end; known documents, not a forecast.'})}</div>`
    + `<div class="dash-layout">${panel('Known future obligations', dataTable([
      {label: 'Bill', key: 'id'},
      {label: 'Supplier', key: 'party'},
      {label: 'Due', key: 'due'},
      {label: 'Balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
    ], data.upcomingPurchases.slice(0, 6).map((row) => ({...row, route: purchaseBillRoute(row.id)})), {empty: 'No open supplier bills dated after the period end.'}), {span: 6, hint: 'Open posted bills dated on or before the period end; commitments are distinguished from projections.'})}${panel('Unreconciled cash and bank items', dataTable([
      {label: 'Source', key: 'sourceId'},
      {label: 'Reason', key: 'reason', className: 'wrap'},
      {label: 'Status', key: 'status', render: (row) => badge(row.status, 'warn')},
    ], data.bankExceptions, {empty: 'No open bank statement differences are recorded.', className: 'dash-table-fixed'}), {span: 6, hint: 'External statement exceptions linked to the reconciliation workspace.', action: `<button class="text-button" data-dash-route="${e(routeFor({module: 'integrations', tab: 'sync-log'}))}">Open exceptions ↗</button>`})}</div>`;
}

function renderReceivables(data) {
  const creditRows = data.customerBalanceRows.map((row) => {
    const party = PARTIES.find((entry) => entry.name === row.party);
    const limit = Number(party?.limit || 0);
    return {...row, limit, utilisation: limit ? (row.balance / limit) * 100 : null, over: limit ? row.balance > limit : false};
  }).filter((row) => row.balance > 0).slice(0, 7);
  const arDifference = round2(data.current.receivables - data.ar.total);
  return strip(['receivables', 'overdueReceivables', 'customerAdvances'], data)
    + `<div class="dash-layout">${panel('Receivables ageing', ageingRows(data, [{title: 'Customer documents', buckets: data.ar, route: AGEING_REPORT}], {detail: true}), {span: 6, hint: Math.abs(arDifference) > 0.005 ? `Documents dated on or before the period end differ from the customer control by PKR ${money(arDifference)}.` : 'Open documents dated on or before the period end. Reconciles to the customer control.'})}${panel('Collections trend', lineChart([{label: 'Customer receipts', values: data.receiptsDaily}], data.daily.map((point) => point.label), {height: chartHeight(6), tipFormat: (value) => `PKR ${money(value)}`}), {span: 6, hint: 'Cumulative receipts applied to customer control in the period.'})}</div>`
    + `<div class="dash-layout">${panel('Customer concentration', dataTable([
      {label: 'Customer', key: 'party'},
      {label: 'Open balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
      {label: 'Invoices', key: 'invoices', numeric: true},
    ], data.customerBalanceRows.slice(0, 7), {empty: 'No customer exposure.'}), {span: 6, hint: 'Largest open customer balances, not invoiced totals.'})}${panel('Credit utilisation', dataTable([
      {label: 'Customer', key: 'party'},
      {label: 'Limit', key: 'limit', numeric: true, render: (row) => row.limit ? moneyCell(row.limit) : '—'},
      {label: 'Outstanding', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
      {label: 'Used', key: 'utilisation', numeric: true, render: (row) => row.utilisation === null ? '—' : `<span class="${row.over ? 'negative' : ''}">${pct(row.utilisation)}</span>`},
      {label: 'Status', key: 'status', className: 'dash-hide-mobile', render: (row) => row.utilisation === null ? '—' : badge(row.over ? 'Over limit' : 'Within limit', row.over ? 'warn' : 'good')},
    ], creditRows, {empty: 'No open customer balances to compare with credit limits.'}), {span: 6, hint: 'Party credit limits from the customer master.'})}</div>`
    + `<div class="dash-layout">${panel('Advances and unallocated receipts', kpiStack([
      {label: 'Customer advances', display: compactMoney(data.current.customerAdvances), detail: 'Posted 203001 credit balance'},
      {label: 'Unallocated receipts', display: 'Not available', detail: 'No unallocated receipt register'},
    ], {columns: 2}), {span: 5, hint: 'Advances are a ledger liability, not revenue.'})}${panel('Open and overdue invoices', dataTable([
      {label: 'Invoice', key: 'id'},
      {label: 'Customer', key: 'party'},
      {label: 'Due', key: 'due'},
      {label: 'Days past due', key: 'daysPast', numeric: true},
      {label: 'Balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
      {label: 'State', key: 'state', render: (row) => badge(row.due < BUSINESS_TODAY ? 'Overdue' : 'Open', row.due < BUSINESS_TODAY ? 'warn' : 'good')},
    ], data.openSales.slice().sort((a, b) => Number(b.balance) - Number(a.balance)).slice(0, 10).map((row) => ({...row, daysPast: Math.max(0, Math.floor((Date.parse(BUSINESS_TODAY) - Date.parse(row.due || row.date)) / 86400000)), route: salesInvoiceRoute(row.id)})), {empty: 'No open receivable documents.'}), {span: 7, hint: 'Open documents dated on or before the period end. Drill into any row to open the authoritative invoice.'})}</div>`;
}

function renderPayables(data) {
  const apDifference = round2(data.current.payables - data.ap.total);
  return strip(['payables', 'overduePayables', 'supplierAdvances'], data)
    + `<div class="dash-layout">${panel('Payables ageing', ageingRows(data, [{title: 'Supplier documents', buckets: data.ap, route: AGEING_REPORT}], {detail: true}), {span: 6, hint: Math.abs(apDifference) > 0.005 ? `Documents dated on or before the period end differ from the supplier control by PKR ${money(apDifference)}.` : 'Open documents dated on or before the period end. Reconciles to the supplier control.'})}${panel('Payment trend', lineChart([{label: 'Supplier payments', values: data.paymentsDaily}], data.daily.map((point) => point.label), {height: chartHeight(6), tipFormat: (value) => `PKR ${money(value)}`}), {span: 6, hint: 'Cumulative payments applied to supplier control in the period.'})}</div>`
    + `<div class="dash-layout">${panel('Supplier concentration', dataTable([
      {label: 'Supplier', key: 'party'},
      {label: 'Open balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
      {label: 'Bills', key: 'bills', numeric: true},
    ], data.supplierBalanceRows.slice(0, 7), {empty: 'No supplier exposure.'}), {span: 6, hint: 'Largest open supplier balances, not purchase totals.'})}${panel('Supplier advances', kpiStack([
      {label: 'Advances paid', display: compactMoney(data.current.supplierAdvances), detail: 'Posted 102005 debit balance'},
      {label: 'Unallocated payments', display: 'Not available', detail: 'No unallocated payment register'},
    ], {columns: 2}), {span: 6, hint: 'Advances reduce the economic exposure but remain a separate asset.'})}</div>`
    + panel('Upcoming and overdue bills', dataTable([
      {label: 'Bill', key: 'id'},
      {label: 'Supplier', key: 'party'},
      {label: 'Due', key: 'due'},
      {label: 'Days past due', key: 'daysPast', numeric: true},
      {label: 'Balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
      {label: 'State', key: 'state', render: (row) => badge(row.due < BUSINESS_TODAY ? 'Overdue' : 'Open', row.due < BUSINESS_TODAY ? 'warn' : 'good')},
    ], data.openPurchases.slice().sort((a, b) => Number(b.balance) - Number(a.balance)).slice(0, 10).map((row) => ({...row, daysPast: Math.max(0, Math.floor((Date.parse(BUSINESS_TODAY) - Date.parse(row.due || row.date)) / 86400000)), route: purchaseBillRoute(row.id)})), {empty: 'No open supplier bills.'}), {span: 12, hint: 'Open documents dated on or before the period end, ordered by outstanding value.'});
}

function renderSales(data) {
  const pipeline = kpiStack([
    {label: 'Quotations', display: integer(QUOTES.length)},
    {label: 'Accepted', display: integer(data.quoteAccepted)},
    {label: 'Conversion', display: pct(data.quoteConversion)},
    {label: 'Sales orders', display: integer(data.salesOrders.length)},
    {label: 'Open order value', display: compactMoney(data.salesOrderValue)},
    {label: 'Fulfilment', display: pct(data.orderFulfilment)},
  ], {columns: 2});
  return strip(['netSales', 'discounts', 'salesReturns', 'openSalesOrders'], data)
    + `<div class="dash-layout">${panel('Net sales and returns', lineChart([{label: 'Net sales', values: data.allSalesDaily}, {label: 'Returns', values: data.allSalesReturnsDaily}], data.daily.map((point) => point.label), {height: chartHeight(8), tipFormat: (value) => `PKR ${money(value)}`}), {span: 8, hint: 'Cumulative invoiced sales and recorded returns in the period.'})}${panel('Commercial pipeline', pipeline, {span: 4, hint: 'Quotation and order registers. Salesperson attribution is not recorded in this fixture, so no ranking is inferred.'})}</div>`
    + `<div class="dash-layout">${panel('Top customers', dataTable([
      {label: 'Customer', key: 'party'},
      {label: 'Invoices', key: 'invoices', numeric: true},
      {label: 'Net sales', key: 'net', numeric: true, render: (row) => moneyCell(row.net)},
      {label: 'Balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
    ], data.customerRows.slice(0, 7), {empty: 'No sales in this period.'}), {span: 6, hint: 'Customers ordered by invoiced net sales.'})}${panel('Item and service performance', dataTable([
      {label: 'Item or service', key: 'label'},
      {label: 'Group', key: 'group'},
      {label: 'Quantity', key: 'qty', numeric: true},
      {label: 'Net value', key: 'value', numeric: true, render: (row) => moneyCell(row.value)},
    ], data.itemSales.slice(0, 7), {empty: 'No item sales in this period.'}), {span: 6, hint: 'Line values before tax, grouped by item or service account.'})}</div>`
    + `<div class="dash-layout">${panel('Revenue composition', donutChart(data.salesGroups, {totalLabel: 'Sales'}), {span: 5, hint: 'Net invoiced sales by item group or service account.'})}${panel('Period comparison', dataTable([
      {label: 'Measure', key: 'label'},
      {label: 'Current', key: 'current', numeric: true, render: (row) => moneyCell(row.current)},
      {label: 'Prior', key: 'prior', numeric: true, render: (row) => Number(row.prior) ? moneyCell(row.prior) : '—'},
      {label: 'Change', key: 'change', numeric: true, render: (row) => changeCell(row.current, row.prior)},
    ], [
      {label: 'Net sales', current: data.netSales, prior: data.priorNetSales},
      {label: 'Discounts', current: data.discounts, prior: data.priorDiscounts},
      {label: 'Returns', current: data.salesReturns, prior: data.priorSalesReturns},
    ], {empty: 'No comparison period is selected.'}), {span: 7, hint: data.compareKey ? `Compared with ${monthLabel(data.compareKey)}.` : 'Select a comparison period.'})}</div>`
    + panel('Open sales orders', dataTable([
      {label: 'Order', key: 'id'},
      {label: 'Customer', key: 'party'},
      {label: 'Due', key: 'due'},
      {label: 'Value', key: 'value', numeric: true, render: (row) => moneyCell(row.value)},
      {label: 'Fulfilled', key: 'fulfilment', numeric: true, render: (row) => pct(row.fulfilment)},
      {label: 'Status', key: 'status', render: (row) => badge(row.status, '')},
    ], data.salesOrders, {empty: 'No open sales orders.'}), {span: 12, hint: 'Confirmed orders; fulfilment derives from recorded line quantities.'});
}

function renderPurchasing(data) {
  const procurement = kpiStack([
    {label: 'RFQs', display: integer(RFQS.length)},
    {label: 'Purchase orders', display: integer(data.purchaseOrders.length)},
    {label: 'Open order value', display: compactMoney(data.purchaseOrderValue)},
    {label: 'Goods received', display: compactMoney(data.stockReceipts)},
    {label: 'Open bills', display: integer(data.openPurchases.length)},
    {label: 'Purchase returns', display: compactMoney(data.purchaseReturns)},
  ], {columns: 2});
  return strip(['purchaseNet', 'purchaseCommitments', 'goodsReceived', 'supplierAdvances', 'payables'], data)
    + `<div class="dash-layout">${panel('Purchases and goods received', lineChart([{label: 'Net purchases', values: data.allPurchaseDaily}, {label: 'Goods received', values: data.daily.map((point) => round2(data.stockInRange.filter((movement) => movement.type === 'receipt' && movement.date <= point.to).reduce((total, movement) => total + Number(movement.value || 0), 0)))}], data.daily.map((point) => point.label), {height: chartHeight(8), tipFormat: (value) => `PKR ${money(value)}`}), {span: 8, hint: 'Invoiced purchases and valued stock receipts, cumulative in the period.'})}${panel('Procurement pipeline', procurement, {span: 4, hint: 'Orders, receipts and returns. No forecast purchasing is shown.'})}</div>`
    + `<div class="dash-layout">${panel('Supplier concentration', dataTable([
      {label: 'Supplier', key: 'party'},
      {label: 'Bills', key: 'bills', numeric: true},
      {label: 'Net purchases', key: 'net', numeric: true, render: (row) => moneyCell(row.net)},
      {label: 'Balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
    ], data.supplierRows.slice(0, 7), {empty: 'No supplier activity.'}), {span: 6, hint: 'Suppliers ordered by invoiced purchases.'})}${panel('Item and category expenditure', dataTable([
      {label: 'Item or service', key: 'label'},
      {label: 'Group', key: 'group'},
      {label: 'Quantity', key: 'qty', numeric: true},
      {label: 'Net value', key: 'value', numeric: true, render: (row) => moneyCell(row.value)},
    ], data.itemPurchases.slice(0, 7), {empty: 'No purchase lines in this period.'}), {span: 6, hint: 'Purchase lines before tax, grouped by item or expense account.'})}</div>`
    + `<div class="dash-layout">${panel('Largest purchase commitments', dataTable([
      {label: 'Bill', key: 'id'},
      {label: 'Supplier', key: 'party'},
      {label: 'Due', key: 'due'},
      {label: 'Balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
    ], data.openPurchases.slice().sort((a, b) => Number(b.balance) - Number(a.balance)).slice(0, 8).map((row) => ({...row, route: purchaseBillRoute(row.id)})), {empty: 'No open supplier commitments.'}), {span: 7, hint: 'Open posted bills ordered by outstanding value.'})}${panel('Open purchase orders', dataTable([
      {label: 'Order', key: 'id'},
      {label: 'Supplier', key: 'party'},
      {label: 'Value', key: 'value', numeric: true, render: (row) => moneyCell(row.value)},
    ], data.purchaseOrders, {empty: 'No open purchase orders.'}), {span: 5, hint: 'Confirmed orders not yet closed.'})}</div>`;
}

function renderInventory(data) {
  const restricted = !canField('inventory.value');
  const valueText = (value) => restricted ? 'Restricted' : moneyCell(value);
  const movement = restricted ? emptyState('Inventory valuation is restricted for your role.', {title: 'Value fields restricted'}) : waterfallChart([
    {label: 'Opening', value: round2(data.current.inventory - data.stockReceipts + data.stockIssues), type: 'total'},
    {label: 'Receipts', value: data.stockReceipts, type: 'movement'},
    {label: 'Issues', value: -data.stockIssues, type: 'movement'},
    {label: 'Closing', value: data.current.inventory, type: 'total'},
  ], {tipFormat: (value) => `PKR ${money(value)}`});
  const stockTable = dataTable([
    {label: 'Item', key: 'name'},
    {label: 'Group', key: 'group'},
    {label: 'Quantity', key: 'qty', numeric: true},
    ...(restricted ? [] : [{label: 'Value', key: 'value', numeric: true, render: (row) => moneyCell(row.value)}]),
    {label: 'Reorder level', key: 'reorder', numeric: true},
  ], data.stockByItem, {empty: 'No stock balances in the current ledger.'});
  return strip(['inventory', 'inventoryReceipts', 'inventoryIssues', 'stockNet'], data)
    + `<div class="dash-layout">${panel('Inventory movement', movement, {span: 7, hint: 'Opening plus valued receipts less issues equals the closing stock ledger.'})}${panel('Inventory by warehouse', restricted ? emptyState('Warehouse valuation is restricted for your role.') : donutChart(data.warehouseValues, {totalLabel: 'Inventory'}), {span: 5, hint: 'Closing stock-ledger valuation by warehouse.'})}</div>`
    + `<div class="dash-layout">${panel('Item-group composition', restricted ? emptyState('Item-group valuation is restricted for your role.') : donutChart(data.itemGroupValues, {totalLabel: 'Inventory'}), {span: 5, hint: 'Closing valuation by item group.'})}${panel('Stock by item', stockTable, {span: 7, hint: 'Quantities and values from the stock ledger, aggregated across warehouses.'})}</div>`
    + `<div class="dash-layout">${panel('Reorder position', dataTable([
      {label: 'Item', key: 'name'},
      {label: 'On hand', key: 'qty', numeric: true},
      {label: 'Reorder level', key: 'reorder', numeric: true},
      {label: 'Status', key: 'status', render: (row) => badge(row.status, row.status === 'Reorder' ? 'warn' : 'good')},
    ], data.reorderRows, {empty: 'No reorder levels are configured.'}), {span: 6, hint: 'Aggregated on-hand quantity against the configured reorder level.'})}${panel('Batches and expiry', dataTable([
      {label: 'Batch', key: 'id'},
      {label: 'Item', key: 'item'},
      {label: 'Expiry', key: 'expiry'},
      {label: 'Remaining', key: 'remaining', numeric: true},
    ], BATCHES.filter((batch) => batch.expiry && Number(batch.remaining) > 0).sort((a, b) => String(a.expiry).localeCompare(String(b.expiry))).slice(0, 7), {empty: 'No batches with an expiry date are recorded in this fixture.'}), {span: 6, hint: 'Batch ageing and expiry are unavailable where batch tracking has no movement.'})}</div>`
    + panel('Valuation and reconciliation exceptions', dataTable([
      {label: 'Item', key: 'item'},
      {label: 'Warehouse', key: 'warehouse'},
      {label: 'Quantity', key: 'qty', numeric: true},
      {label: 'Value', key: 'value', numeric: true, render: (row) => valueText(row.value)},
    ], data.negativeStock, {empty: 'No negative stock balances or valuation exceptions detected in the current stock ledger.'}), {span: 12, hint: 'Exceptions are derived from the stock ledger; zero rows is a clean result, not a missing check.'});
}

function renderAssets(data) {
  const registerCost = round2(data.assetRows.reduce((total, asset) => total + asset.cost, 0));
  const registerDep = round2(data.assetRows.reduce((total, asset) => total + asset.depreciation, 0));
  const ledgerCost = data.current.fixedAssets;
  const ledgerDep = data.current.accumulatedDepreciation;
  const reconciliation = [
    {label: 'Original cost', register: registerCost, ledger: ledgerCost, difference: round2(registerCost - ledgerCost)},
    {label: 'Accumulated depreciation', register: registerDep, ledger: ledgerDep, difference: round2(registerDep - ledgerDep)},
    {label: 'Impairment', register: round2(data.assetRows.reduce((total, asset) => total + asset.impairment, 0)), ledger: data.current.impairment, difference: round2(data.assetRows.reduce((total, asset) => total + asset.impairment, 0) - data.current.impairment)},
  ];
  return strip(['assetCost', 'accumulatedDepreciation', 'assetNbv', 'assetDepreciation'], data)
    + `<div class="dash-layout">${panel('Category composition', donutChart([...data.assetRows.reduce((map, asset) => { map.set(asset.categoryName, round2((map.get(asset.categoryName) || 0) + asset.nbv)); return map; }, new Map()).entries()].map(([label, value]) => ({label, value})), {totalLabel: 'NBV'}), {span: 5, hint: 'Net book value by asset category.'})}${panel('Cost to net book value', waterfallChart([
      {label: 'Original cost', value: registerCost, type: 'total'},
      {label: 'Depreciation', value: -registerDep, type: 'movement'},
      {label: 'Impairment', value: -data.current.impairment, type: 'movement'},
      {label: 'Net book value', value: round2(registerCost - registerDep - data.current.impairment), type: 'total'},
    ], {height: chartHeight(7), tipFormat: (value) => `PKR ${money(value)}`}), {span: 7, hint: 'Component movements remain separate and reconcile to net book value.'})}</div>`
    + panel('Cost and net book value by month', lineChart([
      {label: 'Original cost', values: data.assetTrend.map((point) => point.cost)},
      {label: 'Net book value', values: data.assetTrend.map((point) => point.nbv)},
    ], data.assetTrend.map((point) => monthLabel(point.month)), {height: chartHeight(12), tipFormat: (value) => `PKR ${money(value)}`}), {span: 12, hint: 'Cumulative register cost and NBV from acquisition dates and posted depreciation.'})
    + panel('Asset register', dataTable([
      {label: 'Asset', key: 'name'},
      {label: 'Category', key: 'categoryName'},
      {label: 'Cost', key: 'cost', numeric: true, render: (row) => moneyCell(row.cost)},
      {label: 'Accumulated depreciation', key: 'depreciation', numeric: true, render: (row) => moneyCell(row.depreciation)},
      {label: 'NBV', key: 'nbv', numeric: true, render: (row) => moneyCell(row.nbv)},
      {label: 'Status', key: 'status'},
    ], data.assetRows, {empty: 'No assets in the register.'}), {span: 12, hint: 'Original cost, accumulated depreciation and NBV remain separate components.'})
    + `<div class="dash-layout">${panel('Asset-to-ledger reconciliation', dataTable([
      {label: 'Component', key: 'label'},
      {label: 'Register', key: 'register', numeric: true, render: (row) => moneyCell(row.register)},
      {label: 'Ledger', key: 'ledger', numeric: true, render: (row) => moneyCell(row.ledger)},
      {label: 'Difference', key: 'difference', numeric: true, render: (row) => `<span class="${Math.abs(row.difference) > 0.005 ? 'negative' : 'positive'}">${moneyCell(row.difference)}</span>`},
    ], reconciliation), {span: 7, hint: 'The register and fixed-asset ledger should agree. Differences are shown, not concealed.'})}${panel('Next-period depreciation expectation', dataTable([
      {label: 'Asset', key: 'name'},
      {label: 'Monthly expectation', key: 'next', numeric: true, render: (row) => moneyCell(row.next)},
      {label: 'Method', key: 'method'},
      {label: 'Life', key: 'life', numeric: true, render: (row) => `${row.life} years`},
    ], data.assetRows.map((asset) => ({...asset, next: round2(Number(asset.cost || 0) * Number(asset.rate || 0) / 100 / 12)})), {empty: 'No assets in the register.'}), {span: 5, hint: 'Configured policy expectation only; not a posted amount or forecast of asset values.'})}</div>`;
}

function renderManufacturing(data) {
  const restricted = !canField('inventory.value');
  const productionRows = PRODUCTIONS.map((production) => ({...production, value: Number(production.totalCost ?? production.costTotal ?? production.total ?? production.cost ?? 0)}));
  return strip(['manufacturingWip', 'productionBatches', 'openWorkOrders', 'activeBoms'], data)
    + `<div class="dash-layout">${panel('Production output', kpiStack([
      {label: 'Production batches', display: integer(data.productionCount)},
      {label: 'Recorded production cost', display: restricted ? 'Restricted' : compactMoney(data.productionCost)},
      {label: 'Open work orders', display: integer(data.workOrders.filter((order) => !['closed', 'released'].includes(order.status)).length)},
      {label: 'Active BOMs', display: integer(data.boms.filter((bom) => bom.active).length)},
    ], {columns: 2}), {span: 5, hint: 'Recorded production and WIP only; forecasts are not shown.'})}${panel('Work-order progress', dataTable([
      {label: 'Work order', key: 'id'},
      {label: 'Item', key: 'item'},
      {label: 'Ordered', key: 'qty', numeric: true},
      {label: 'Produced', key: 'produced', numeric: true},
      {label: 'Scrap', key: 'scrap', numeric: true},
      {label: 'Progress', key: 'progress', numeric: true, render: (row) => pct(row.progress)},
      {label: 'Status', key: 'status'},
    ], data.workOrders, {empty: 'No work orders.'}), {span: 7, hint: 'Progress derives from recorded production quantities against the work order.'})}</div>`
    + `<div class="dash-layout">${panel('Bills of material', dataTable([
      {label: 'BOM', key: 'code'},
      {label: 'Item', key: 'item'},
      {label: 'Output quantity', key: 'outputQty', numeric: true},
      {label: 'Components', key: 'components', numeric: true, render: (row) => integer((row.components || []).length)},
      {label: 'Operations', key: 'operations', numeric: true, render: (row) => integer((row.operations || []).length)},
      {label: 'Status', key: 'active', render: (row) => badge(row.active ? 'Active' : 'Inactive', row.active ? 'good' : '')},
    ], data.boms), {span: 6, hint: 'Versioned production definitions; no actual-versus-BOM variance is inferred without a completed batch.'})}${panel('Work centres', dataTable([
      {label: 'Centre', key: 'name'},
      {label: 'Rate', key: 'rate', numeric: true, render: (row) => moneyCell(row.rate)},
      {label: 'Capacity', key: 'capacity', numeric: true},
      {label: 'Calendar', key: 'calendar'},
    ], data.workCentres), {span: 6, hint: 'Configured conversion capacity and rates.'})}</div>`
    + `<div class="dash-layout">${panel('Production batches', dataTable([
      {label: 'Batch', key: 'id'},
      {label: 'Item', key: 'item'},
      {label: 'Quantity', key: 'qty', numeric: true},
      {label: 'Cost', key: 'value', numeric: true, render: (row) => restricted ? 'Restricted' : moneyCell(row.value)},
      {label: 'Status', key: 'status'},
    ], productionRows, {empty: 'No production batches are recorded. No material, conversion or output cost is inferred.'}), {span: 6, hint: 'Only completed production runs appear here.'})}${panel('WIP accumulation and release', kpiStack([
      {label: 'Manufacturing WIP control', display: restricted ? 'Restricted' : compactMoney(data.manufacturingWip), detail: 'Posted 103002 balance'},
      {label: 'Project WIP', display: restricted ? 'Restricted' : compactMoney(data.projectWip), detail: 'Independent cost-object register'},
      {label: 'Open WIP cost entries', display: integer(PROJECT_COSTS.filter((cost) => !cost.reversed).length)},
      {label: 'Releases', display: integer(PROJECT_WIP_RELEASES.filter((release) => !release.reversed).length)},
    ], {columns: 2}), {span: 6, hint: 'Manufacturing and project WIP retain separate meanings and registers.'})}</div>`;
}

function renderProjects(data) {
  const budgetRows = data.projectRows.map((project) => ({...project, remaining: round2(project.budget - project.recordedCost)}));
  return strip(['projectInvoiced', 'projectCollected', 'projectOutstanding', 'projectBudget'], data)
    + `<div class="dash-layout">${panel('Portfolio invoiced', donutChart(data.projectRows.map((project) => ({label: project.name, value: project.invoiced})), {totalLabel: 'Projects'}), {span: 5, hint: 'Gross invoiced value linked to project codes.'})}${panel('Project portfolio', dataTable([
      {label: 'Project', key: 'name'},
      {label: 'Status', key: 'status'},
      {label: 'Invoiced', key: 'invoiced', numeric: true, render: (row) => moneyCell(row.invoiced)},
      {label: 'Collected', key: 'collected', numeric: true, render: (row) => moneyCell(row.collected)},
      {label: 'Outstanding', key: 'outstanding', numeric: true, render: (row) => moneyCell(row.outstanding)},
    ], data.projectRows, {empty: 'No projects configured.'}), {span: 7, hint: 'Invoiced and collection from linked invoices in the period; cost budget from the active BOQ.'})}</div>`
    + `<div class="dash-layout">${panel('BOQ budget and recorded cost', dataTable([
      {label: 'Project', key: 'name'},
      {label: 'BOQ budget', key: 'budget', numeric: true, render: (row) => moneyCell(row.budget)},
      {label: 'Recorded cost', key: 'recordedCost', numeric: true, render: (row) => moneyCell(row.recordedCost)},
      {label: 'Remaining budget', key: 'remaining', numeric: true, render: (row) => moneyCell(row.remaining)},
    ], budgetRows, {empty: 'No BOQ lines are configured.'}), {span: 6, hint: 'Actual cost is derived from source-linked WIP costs, never typed into the dashboard. No project costs are recorded in this fixture.'})}${panel('Open project invoices', dataTable([
      {label: 'Invoice', key: 'id'},
      {label: 'Project', key: 'projectName'},
      {label: 'Customer', key: 'party'},
      {label: 'Balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
    ], data.openSales.filter((invoice) => invoice.project && inRange(invoice.date, data.range.from, data.range.to)).sort((a, b) => Number(b.balance) - Number(a.balance)).slice(0, 8).map((invoice) => ({...invoice, projectName: PROJECTS.find((project) => project.code === invoice.project)?.name || invoice.project, route: salesInvoiceRoute(invoice.id)})), {empty: 'No open project invoices.'}), {span: 6, hint: 'Open balances on linked project invoices dated in the period. Collections and invoiced totals remain in the portfolio above.'})}</div>`
    + `<div class="dash-layout">${panel('WIP relationships', kpiStack([
      {label: 'Project WIP', display: canField('inventory.value') ? compactMoney(data.projectWip) : 'Restricted', detail: 'Capitalised cost less releases'},
      {label: 'Cost entries', display: integer(PROJECT_COSTS.filter((cost) => !cost.reversed).length)},
      {label: 'Releases', display: integer(PROJECT_WIP_RELEASES.filter((release) => !release.reversed).length)},
      {label: 'WIP register', display: 'Separate', detail: 'Projects are an optional relationship'},
    ], {columns: 2}), {span: 5, hint: 'Project profitability is not presented because no project cost is recorded. WIP remains an independent register.'})}${panel('Revenue reconciliation', kpiStack([
      {label: 'Net invoiced revenue', display: compactMoney(data.totalInvoiceRevenue)},
      {label: 'Linked to projects (net)', display: compactMoney(data.projectRevenue)},
      {label: 'Not linked to a project (net)', display: compactMoney(data.unallocatedProjectRevenue)},
      {label: 'Unrecognised cost', display: 'Not available', detail: 'No project cost recorded'},
    ], {columns: 2}), {span: 7, hint: 'Project revenue must reconcile to the invoiced sales register.'})}</div>`;
}

function renderPayroll(data) {
  if (!can('people', 'payroll', 'view') || !canField('people.salary') || !canField('payroll.gross')) return accessDenied('Payroll and commissions');
  const departmentValues = data.payrollDepartment;
  return strip(['payrollGross', 'payrollNet', 'employerContributions', 'headcount', 'commissions'], data)
    + `<div class="dash-layout">${panel('Payroll cost by department', donutChart(departmentValues, {totalLabel: 'Gross payroll'}), {span: 5, hint: data.latestPayroll ? `Latest approved run · ${monthLabel(data.latestPayroll.period)}.` : 'No approved payroll run.'})}${panel('Latest approved run', data.latestPayroll ? kpiStack([
      {label: 'Payroll period', display: monthLabel(data.latestPayroll.period)},
      {label: 'Status', display: data.latestPayroll.status},
      {label: 'Gross pay', display: compactMoney(data.payrollGross)},
      {label: 'Net pay', display: compactMoney(data.payrollNet)},
      {label: 'Deductions', display: compactMoney(data.payrollDeductions)},
      {label: 'Employer contributions', display: compactMoney(data.employerContributions)},
    ], {columns: 2}) : emptyState('No approved or paid payroll run exists on or before the reporting date.'), {span: 7, hint: 'Payroll is periodic; the latest approved run on or before the reporting date is shown, clearly dated.'})}</div>`
    + `<div class="dash-layout">${panel('Payroll runs', dataTable([
      {label: 'Run', key: 'id'},
      {label: 'Period', key: 'period'},
      {label: 'Status', key: 'status'},
      {label: 'Employees', key: 'employees', numeric: true, render: (row) => integer((row.payslips || []).length)},
      {label: 'Gross', key: 'gross', numeric: true, render: (row) => moneyCell(row.gross)},
      {label: 'Net', key: 'net', numeric: true, render: (row) => moneyCell(row.net)},
    ], data.payrollRuns.map((run) => ({...run, gross: round2((run.payslips || []).reduce((total, payslip) => total + Number(payslip.gross || 0), 0)), net: round2((run.payslips || []).reduce((total, payslip) => total + Number(payslip.net || 0), 0))})), {empty: 'No approved or paid payroll runs.'}), {span: 7, hint: 'Run totals derive from retained payslip snapshots.'})}${panel('Commission exposure', dataTable([
      {label: 'Recipient', key: 'employeeName'},
      {label: 'Plan', key: 'plan'},
      {label: 'Period', key: 'period'},
      {label: 'Amount', key: 'amount', numeric: true, render: (row) => moneyCell(row.amount)},
      {label: 'Status', key: 'status', render: (row) => badge(row.status, row.status === 'approved' ? 'warn' : row.status === 'paid' ? 'good' : '')},
    ], data.commissionRows.map((commission) => ({...commission, employeeName: EMPLOYEES.find((employee) => employee.code === commission.employee)?.name || commission.employee})), {empty: 'No commission records.'}), {span: 5, hint: 'Draft commissions are not a liability; paid records are settled.'})}</div>`
    + `<div class="dash-layout">${panel('Commission position', kpiStack([
      {label: 'Approved outstanding', display: compactMoney(data.commissionApproved), tone: 'negative'},
      {label: 'Draft, not accrued', display: compactMoney(data.commissionDraft)},
      {label: 'Paid', display: compactMoney(data.commissionPaid)},
      {label: 'Plans', display: integer(new Set(data.commissionRows.map((commission) => commission.plan)).size)},
    ], {columns: 2}), {span: 5, hint: 'Only approved commissions are an outstanding liability.'})}${panel('Payroll liabilities and deductions', kpiStack([
      {label: 'Employee deductions', display: compactMoney(data.payrollDeductions), detail: 'Withheld from the latest run'},
      {label: 'Employer contributions', display: compactMoney(data.employerContributions), detail: 'Employer cost, separate from gross pay'},
      {label: 'Net pay', display: compactMoney(data.payrollNet), detail: 'After recorded deductions'},
      {label: 'Active headcount', display: integer(data.headcount), detail: 'Employees with Active status'},
    ], {columns: 2}), {span: 7, hint: 'Sensitive payroll values remain subject to field permissions and role limits.'})}</div>`;
}

function renderPos(data) {
  if (!data.posSales.length) {
    return strip(['posNet', 'posCount', 'posAverage', 'openTills'], data)
      + `<div class="dash-layout">${panel('POS sales activity', emptyState('No completed POS sales are recorded in the current fixture. No basket, method, heatmap or trend data is inferred.', {title: 'No POS transactions'}), {span: 5, hint: 'The workstation remains available; this dashboard will populate from completed sales.'})}${panel('Open till sessions', dataTable([
        {label: 'Session', key: 'id'},
        {label: 'Profile', key: 'profile'},
        {label: 'Opened', key: 'opened'},
        {label: 'Opening float', key: 'openingFloat', numeric: true, render: (row) => moneyCell(row.openingFloat)},
        {label: 'Status', key: 'status', render: (row) => badge(row.status, row.status === 'open' ? 'warn' : 'good')},
      ], data.openTills, {empty: 'No open till sessions.'}), {span: 7, hint: 'An open till with no sales is operational state, not a sales trend.'})}</div>`
      + `<div class="dash-layout">${panel('POS profiles', dataTable([
        {label: 'Profile', key: 'code'},
        {label: 'Name', key: 'name'},
        {label: 'Warehouse', key: 'warehouse'},
        {label: 'Methods', key: 'methods', numeric: true, render: (row) => integer((row.methods || []).length)},
        {label: 'Status', key: 'active', render: (row) => badge(row.active ? 'Active' : 'Inactive', row.active ? 'good' : '')},
      ], data.posProfiles), {span: 6, hint: 'Configured cashier profiles and their permitted payment methods.'})}${panel('Payment methods', dataTable([
        {label: 'Method', key: 'name'},
        {label: 'Type', key: 'type'},
        {label: 'Account', key: 'account'},
        {label: 'Status', key: 'active', render: (row) => badge(row.active ? 'Active' : 'Inactive', row.active ? 'good' : '')},
      ], data.posMethodsList), {span: 6, hint: 'Methods post to the configured cash or bank account.'})}</div>`
      + panel('Discount rules', dataTable([
        {label: 'Rule', key: 'code'},
        {label: 'Name', key: 'name'},
        {label: 'Type', key: 'type'},
        {label: 'Scope', key: 'scope'},
        {label: 'Profiles', key: 'profiles', numeric: true, render: (row) => integer((row.profiles || []).length)},
        {label: 'Status', key: 'active', render: (row) => badge(row.active ? 'Active' : 'Inactive', row.active ? 'good' : '')},
      ], data.posDiscounts), {span: 12, hint: 'Configured discount authority; no discount activity is inferred without sales.'});
  }
  const recent = data.posSales.slice(-8).reverse();
  const returnRows = POS_RETURNS || [];
  return strip(['posNet', 'posCount', 'posAverage', 'openTills'], data)
    + `<div class="dash-layout">${panel('POS sales trend', lineChart([{label: 'Net POS sales', values: data.daily.map((point) => round2(data.posSales.filter((sale) => sale.date <= point.to).reduce((total, sale) => total + Number(sale.net ?? sale.gross ?? 0), 0)))}], data.daily.map((point) => point.label), {height: chartHeight(7), tipFormat: (value) => `PKR ${money(value)}`}), {span: 7, hint: 'Completed POS sales cumulative in the period.'})}${panel('Payment-method composition', donutChart(data.posMethods, {totalLabel: 'Tendered'}), {span: 5, hint: 'Tendered amounts by method from completed sales.'})}</div>`
    + `<div class="dash-layout">${panel('Recent POS sales', dataTable([
      {label: 'Sale', key: 'id'},
      {label: 'Date', key: 'date'},
      {label: 'Profile', key: 'profile'},
      {label: 'Net', key: 'net', numeric: true, render: (row) => moneyCell(row.net)},
      {label: 'Status', key: 'status'},
    ], recent), {span: 7, hint: 'Completed transactions only.'})}${panel('Item performance', dataTable([
      {label: 'Item', key: 'label'},
      {label: 'Quantity', key: 'qty', numeric: true},
      {label: 'Net value', key: 'value', numeric: true, render: (row) => moneyCell(row.value)},
    ], data.posItems.slice(0, 7), {empty: 'No POS item sales.'}), {span: 5, hint: 'Line values from completed POS sales.'})}</div>`
    + `<div class="dash-layout">${panel('Returns', dataTable([
      {label: 'Return', key: 'id'},
      {label: 'Sale', key: 'sale'},
      {label: 'Amount', key: 'amount', numeric: true, render: (row) => moneyCell(row.amount)},
      {label: 'Status', key: 'status'},
    ], returnRows), {span: 6, hint: 'Line-based returns retain the original sale relationship.'})}${panel('Till sessions', dataTable([
      {label: 'Session', key: 'id'},
      {label: 'Profile', key: 'profile'},
      {label: 'Opened', key: 'opened'},
      {label: 'Cash', key: 'cash', numeric: true, render: (row) => moneyCell(row.cash)},
      {label: 'Card', key: 'card', numeric: true, render: (row) => moneyCell(row.card)},
      {label: 'Status', key: 'status'},
    ], TILLS), {span: 6, hint: 'Session totals from completed tenders; settlement differences are separate.'})}</div>`;
}

function renderTax(data) {
  const authorityLabel = (authority) => ({'AUTH-FBR': 'FBR', 'AUTH-SRB': 'SRB', 'AUTH-PRA': 'PRA'})[authority] || authority;
  const taxRows = data.current.taxRows.slice().sort((a, b) => a.code.localeCompare(b.code)).map((row) => ({
    account: `${row.code} · ${row.name}`,
    type: row.type,
    balance: round2(Number(row.closingCredit || 0) - Number(row.closingDebit || 0)),
  }));
  const fbr = INTEGRATION_CONFIG.FBR;
  const pra = INTEGRATION_CONFIG.PRA;
  return strip(['taxCollected', 'taxPayable', 'taxRecoverable', 'taxNet'], data)
    + `<div class="dash-layout">${panel('Tax collected', lineChart([{label: 'Tax on sales invoices', values: data.daily.map((point) => round2(data.currentSales.filter((row) => row.date <= point.to).reduce((total, row) => total + Number(row.tax || 0), 0)))}], data.daily.map((point) => point.label), {height: chartHeight(7), tipFormat: (value) => `PKR ${money(value)}`}), {span: 7, hint: 'Cumulative document tax on posted sales invoices.'})}${panel('Tax balances', dataTable([
      {label: 'Account', key: 'account'},
      {label: 'Class', key: 'type'},
      {label: 'Signed balance', key: 'balance', numeric: true, render: (row) => `<span class="${row.balance > 0 ? 'negative' : row.balance < 0 ? 'positive' : ''}">${moneyCell(row.balance)}</span>`},
    ], taxRows, {empty: 'No tax balances in this period.'}), {span: 5, hint: 'Positive is payable; negative is recoverable. Gross balances are shown separately in the tiles.'})}</div>`
    + `<div class="dash-layout">${panel('Document tax by authority', dataTable([
      {label: 'Authority', key: 'authority', render: (row) => authorityLabel(row.authority)},
      {label: 'Sales tax', key: 'sales', numeric: true, render: (row) => moneyCell(row.sales)},
      {label: 'Purchase tax', key: 'purchases', numeric: true, render: (row) => moneyCell(row.purchases)},
      {label: 'Net', key: 'net', numeric: true, render: (row) => moneyCell(row.net)},
    ], data.taxByAuthority, {empty: 'No document tax in this period.'}), {span: 6, hint: 'Authority attribution from invoices; the ledger control balances remain separate.'})}${panel('Statutory connector status', kpiStack([
      {label: 'FBR Digital Invoicing', display: fbr.enabled ? 'Sandbox enabled' : 'Disabled', detail: fbr.lastTest || 'No test recorded'},
      {label: 'PRA e-invoicing', display: pra.enabled ? 'Configured' : 'Not configured', detail: pra.status || 'No registration'},
      {label: 'Retained submissions', display: integer(data.statutorySubmissions.length), detail: 'Simulated acknowledgements only'},
      {label: 'Open statutory exceptions', display: integer(data.statutoryExceptions.length), detail: 'No official acceptance is claimed'},
    ], {columns: 2}), {span: 6, hint: 'Connector configuration is separate from accounting balances; browser acknowledgements are simulated.'})}</div>`
    + `<div class="dash-layout">${panel('Withholding and advance tax', dataTable([
      {label: 'Account', key: 'account'},
      {label: 'Signed balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
    ], data.withholdingRows, {empty: 'No withholding or advance-tax balances.'}), {span: 6, hint: 'Withholding and advance balances remain separate from output tax.'})}${panel('Filing and settlement obligations', emptyState('No filing calendar or statutory due dates are configured in this fixture. No obligations are inferred.', {title: 'No filing calendar configured'}), {span: 6, hint: 'A production implementation must source due dates from the enabled authority configuration.', action: `<button class="text-button" data-dash-route="${e(routeFor({module: 'integrations', tab: 'fbr'}))}">Open FBR configuration ↗</button>`})}</div>`;
}

function exceptionsList(data) {
  const items = [
    {title: 'Overdue customer invoices', detail: `${data.overdueSales.length} documents · PKR ${money(data.overdueSales.reduce((total, row) => total + Number(row.balance || 0), 0))}`, count: data.overdueSales.length, route: AGEING_REPORT, severity: 'warn'},
    {title: 'Overdue supplier bills', detail: `${data.overduePurchases.length} documents · PKR ${money(data.overduePurchases.reduce((total, row) => total + Number(row.balance || 0), 0))}`, count: data.overduePurchases.length, route: {module: 'purchases', tab: 'bills'}, severity: 'warn'},
    {title: 'Pending approvals', detail: `${data.pendingApprovals.length} requests awaiting a decision`, count: data.pendingApprovals.length, route: {module: 'approvals', tab: 'pending'}, severity: 'warn'},
    {title: 'Bank statement exceptions', detail: `${data.bankExceptions.length} open reconciliation differences`, count: data.bankExceptions.length, route: {module: 'integrations', tab: 'sync-log'}, severity: 'danger'},
    {title: 'Import exceptions', detail: `${data.importExceptions.length} batches with validation errors`, count: data.importExceptions.length, route: {module: 'import', tab: 'batches'}, severity: 'warn'},
    {title: 'Negative stock', detail: `${data.negativeStock.length} item and warehouse balances below zero`, count: data.negativeStock.length, route: {module: 'inventory', tab: 'balances'}, severity: 'danger'},
    {title: 'WIP still to release', detail: `PKR ${money(data.projectWip)} across ${PROJECT_COSTS.filter((cost) => !cost.reversed).length} cost entries`, count: PROJECT_COSTS.filter((cost) => !cost.reversed).length, route: {module: 'wip', tab: 'register'}, severity: 'neutral'},
  ];
  const active = items.filter((item) => item.count > 0);
  if (!active.length) return emptyState('No overdue, reconciliation, approval, import or stock exceptions are currently detected.', {title: 'No open exceptions'});
  return `<div class="dash-exceptions">${active.map((item) => `<button class="dash-exception" data-dash-route="${e(routeFor(item.route))}"><span class="dash-exception-dot ${item.severity}"></span><span><strong>${e(item.title)}</strong><small>${e(item.detail)}</small></span><span class="dash-exception-arrow">↗</span></button>`).join('')}</div>`;
}

function renderControls(data) {
  return strip(['pendingApprovals', 'bankExceptions', 'importExceptions', 'negativeStock', 'overdueInvoices'], data)
    + `<div class="dash-layout">${panel('Action queue', exceptionsList(data), {span: 5, hint: 'Every item opens the authoritative record or workflow.'})}${panel('Pending approvals', dataTable([
      {label: 'Request', key: 'id', render: (row) => `<strong>${e(row.id)}</strong><small class="secondary">${e(row.docId || '')}</small>`},
      {label: 'Party', key: 'party'},
      {label: 'Amount', key: 'amount', numeric: true, render: (row) => moneyCell(row.amount)},
      {label: 'Status', key: 'status', render: (row) => badge(row.status, 'warn')},
    ], data.pendingApprovals.slice(0, 8), {empty: 'No pending approvals.'}), {span: 7, hint: 'Requests awaiting an authorized decision.'})}</div>`
    + `<div class="dash-layout">${panel('Bank and external reconciliation', dataTable([
      {label: 'Source', key: 'sourceId'},
      {label: 'Reason', key: 'reason', className: 'wrap'},
      {label: 'Status', key: 'status', render: (row) => badge(row.status, 'warn')},
    ], data.externalExceptions, {empty: 'No open external reconciliation exceptions.', className: 'dash-table-fixed'}), {span: 6, hint: 'Statement differences are retained until resolved; they are never hidden by a dashboard total.', action: `<button class="text-button" data-dash-route="${e(routeFor({module: 'integrations', tab: 'sync-log'}))}">Open sync log ↗</button>`})}${panel('Import batches with exceptions', dataTable([
      {label: 'Batch', key: 'id'},
      {label: 'Type', key: 'type'},
      {label: 'Rows', key: 'rows', numeric: true, render: (row) => integer((row.rows || []).length)},
      {label: 'Errors', key: 'errors', numeric: true, render: (row) => integer((row.errors || []).length)},
      {label: 'Status', key: 'status'},
    ], data.importExceptions, {empty: 'No import batch has validation errors.'}), {span: 6, hint: 'Batches retain mapping, row results, created references and source signatures.'})}</div>`
    + panel('Correction and workflow position', dataTable([
      {label: 'Control', key: 'label'},
      {label: 'Count', key: 'count', numeric: true},
      {label: 'Amount', key: 'amount', numeric: true, render: (row) => row.amount === null ? '—' : moneyCell(row.amount)},
      {label: 'Workspace', key: 'action', render: (row) => `<button class="text-button" data-dash-route="${e(routeFor(row.actionRoute))}">Open ↗</button>`},
    ], [
      {label: 'WIP cost entries to release', count: PROJECT_COSTS.filter((cost) => !cost.reversed).length, amount: data.projectWip, actionRoute: {module: 'wip', tab: 'register'}},
      {label: 'Negative stock balances', count: data.negativeStock.length, amount: null, actionRoute: {module: 'inventory', tab: 'balances'}},
      {label: 'Approvals returned for correction', count: data.approvals.filter((approval) => approval.status === 'returned').length, amount: null, actionRoute: {module: 'approvals', tab: 'returned'}},
      {label: 'Statutory submissions with exceptions', count: data.statutoryExceptions.length, amount: null, actionRoute: {module: 'integrations', tab: 'exceptions'}},
    ]), {span: 12, hint: 'Administrative and correction work remains visible rather than being treated as a successful posting.'});
}

const RENDERERS = {
  executive: renderExecutive, performance: renderPerformance, position: renderPosition, cash: renderCash,
  receivables: renderReceivables, payables: renderPayables, sales: renderSales, purchasing: renderPurchasing,
  inventory: renderInventory, assets: renderAssets, manufacturing: renderManufacturing, projects: renderProjects,
  payroll: renderPayroll, pos: renderPos, tax: renderTax, controls: renderControls,
};

function accessDenied(title = 'Dashboard') {
  return panel('Access restricted', `<p>${e(title)} contains financial or personal fields that your current role cannot view. Hiding the figures is not a substitute for server authorization; the backend must enforce the same decision.</p><div class="related"><button class="button" data-dash-route="${e(routeFor(ACCESS_REVIEW))}">Review effective access</button></div>`, {span: 12});
}

function chartFor(key, data, span = 6) {
  const height = chartHeight(span);
  if (key === 'revenue-expense') return lineChart([{label: 'Revenue', values: data.daily.map((point) => point.snapshot.revenue)}, ...(canField('reports.cogs') ? [{label: 'Expenses', values: data.daily.map((point) => point.snapshot.expenses)}] : [])], data.daily.map((point) => point.label), {height, tipFormat: (value) => `PKR ${money(value)}`});
  if (key === 'profit') {
    if (!canField('reports.cogs')) return emptyState('Profit trend is restricted for your role.');
    return lineChart([{label: 'Gross profit', values: data.daily.map((point) => point.snapshot.grossProfit)}, {label: 'Net profit', values: data.daily.map((point) => point.snapshot.netProfit)}], data.daily.map((point) => point.label), {height, tipFormat: (value) => `PKR ${money(value)}`});
  }
  if (key === 'cash') return lineChart([{label: 'Cash and bank', values: data.daily.map((point) => point.snapshot.cash)}], data.daily.map((point) => point.label), {height, tipFormat: (value) => `PKR ${money(value)}`});
  if (key === 'position') return lineChart([{label: 'Assets', values: data.history('assets').map((point) => point.value)}, {label: 'Liabilities', values: data.history('liabilities').map((point) => point.value)}, {label: 'Equity', values: data.history('equity').map((point) => point.value)}], HISTORY_MONTHS.map(monthLabel), {height, tipFormat: (value) => `PKR ${money(value)}`});
  if (key === 'sales') return lineChart([{label: 'Net sales', values: data.allSalesDaily}], data.daily.map((point) => point.label), {height, tipFormat: (value) => `PKR ${money(value)}`});
  if (key === 'collections') return lineChart([{label: 'Customer receipts', values: data.receiptsDaily}], data.daily.map((point) => point.label), {height, tipFormat: (value) => `PKR ${money(value)}`});
  if (key === 'payments') return lineChart([{label: 'Supplier payments', values: data.paymentsDaily}], data.daily.map((point) => point.label), {height, tipFormat: (value) => `PKR ${money(value)}`});
  if (key === 'purchases') return lineChart([{label: 'Net purchases', values: data.allPurchaseDaily}], data.daily.map((point) => point.label), {height, tipFormat: (value) => `PKR ${money(value)}`});
  if (key === 'inventory') {
    if (!canField('inventory.value')) return emptyState('Inventory valuation is restricted for your role.');
    return lineChart([{label: 'Inventory value', values: data.history('inventory').map((point) => point.value)}], HISTORY_MONTHS.map(monthLabel), {height, tipFormat: (value) => `PKR ${money(value)}`});
  }
  if (key === 'assets') return lineChart([{label: 'Original cost', values: data.assetTrend.map((point) => point.cost)}, {label: 'Net book value', values: data.assetTrend.map((point) => point.nbv)}], data.assetTrend.map((point) => monthLabel(point.month)), {height, tipFormat: (value) => `PKR ${money(value)}`});
  if (key === 'projects') return donutChart(data.projectRows.map((project) => ({label: project.name, value: project.revenue})), {totalLabel: 'Projects'});
  if (key === 'tax') return lineChart([{label: 'Tax collected', values: data.daily.map((point) => round2(data.currentSales.filter((row) => row.date <= point.to).reduce((total, row) => total + Number(row.tax || 0), 0)))}], data.daily.map((point) => point.label), {height, tipFormat: (value) => `PKR ${money(value)}`});
  if (key === 'pos') return lineChart([{label: 'POS net sales', values: data.daily.map((point) => round2(data.posSales.filter((sale) => sale.date <= point.to).reduce((total, sale) => total + Number(sale.net ?? sale.gross ?? 0), 0)))}], data.daily.map((point) => point.label), {height, tipFormat: (value) => `PKR ${money(value)}`});
  if (key === 'payroll') return lineChart([{label: 'Gross payroll', values: data.payrollRuns.map((run) => round2((run.payslips || []).reduce((total, payslip) => total + Number(payslip.gross || 0), 0)))}], data.payrollRuns.map((run) => monthLabel(run.period)), {height, tipFormat: (value) => `PKR ${money(value)}`});
  return emptyState('This chart is not configured.');
}

function tableFor(key, data) {
  if (key === 'open-sales') return dataTable([
    {label: 'Invoice', key: 'id'}, {label: 'Customer', key: 'party'}, {label: 'Due', key: 'due'},
    {label: 'Balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
  ], data.openSales.slice(0, 8).map((row) => ({...row, route: salesInvoiceRoute(row.id)})), {empty: 'No open customer invoices.'});
  if (key === 'open-purchases') return dataTable([
    {label: 'Bill', key: 'id'}, {label: 'Supplier', key: 'party'}, {label: 'Due', key: 'due'},
    {label: 'Balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
  ], data.openPurchases.slice(0, 8).map((row) => ({...row, route: purchaseBillRoute(row.id)})), {empty: 'No open supplier bills.'});
  if (key === 'top-customers') return dataTable([
    {label: 'Customer', key: 'party'}, {label: 'Invoices', key: 'invoices', numeric: true},
    {label: 'Net sales', key: 'net', numeric: true, render: (row) => moneyCell(row.net)},
  ], data.customerRows.slice(0, 8), {empty: 'No customer sales.'});
  if (key === 'top-suppliers') return dataTable([
    {label: 'Supplier', key: 'party'}, {label: 'Bills', key: 'bills', numeric: true},
    {label: 'Purchases', key: 'net', numeric: true, render: (row) => moneyCell(row.net)},
  ], data.supplierRows.slice(0, 8), {empty: 'No supplier purchases.'});
  if (key === 'reorder') return dataTable([
    {label: 'Item', key: 'name'}, {label: 'On hand', key: 'qty', numeric: true}, {label: 'Reorder level', key: 'reorder', numeric: true},
    {label: 'Status', key: 'status', render: (row) => badge(row.status, row.status === 'Reorder' ? 'warn' : 'good')},
  ], data.reorderRows.slice(0, 8), {empty: 'No reorder levels configured.'});
  if (key === 'asset-register') return dataTable([
    {label: 'Asset', key: 'name'}, {label: 'Cost', key: 'cost', numeric: true, render: (row) => moneyCell(row.cost)},
    {label: 'NBV', key: 'nbv', numeric: true, render: (row) => moneyCell(row.nbv)},
  ], data.assetRows.slice(0, 8), {empty: 'No assets in the register.'});
  if (key === 'work-orders') return dataTable([
    {label: 'Work order', key: 'id'}, {label: 'Item', key: 'item'}, {label: 'Status', key: 'status'},
    {label: 'Progress', key: 'progress', numeric: true, render: (row) => pct(row.progress)},
  ], data.workOrders, {empty: 'No work orders.'});
  if (key === 'project-portfolio') return dataTable([
    {label: 'Project', key: 'name'}, {label: 'Status', key: 'status'},
    {label: 'Invoiced', key: 'invoiced', numeric: true, render: (row) => moneyCell(row.invoiced)},
    {label: 'Outstanding', key: 'outstanding', numeric: true, render: (row) => moneyCell(row.outstanding)},
  ], data.projectRows, {empty: 'No projects.'});
  if (key === 'payroll-runs') return dataTable([
    {label: 'Run', key: 'id'}, {label: 'Period', key: 'period'}, {label: 'Status', key: 'status'},
    {label: 'Gross', key: 'gross', numeric: true, render: (row) => moneyCell(row.gross)},
  ], data.payrollRuns.map((run) => ({...run, gross: round2((run.payslips || []).reduce((total, payslip) => total + Number(payslip.gross || 0), 0))})), {empty: 'No payroll runs.'});
  if (key === 'commissions') return dataTable([
    {label: 'Recipient', key: 'employeeName'}, {label: 'Plan', key: 'plan'}, {label: 'Status', key: 'status'},
    {label: 'Amount', key: 'amount', numeric: true, render: (row) => moneyCell(row.amount)},
  ], data.commissionRows.map((commission) => ({...commission, employeeName: EMPLOYEES.find((employee) => employee.code === commission.employee)?.name || commission.employee})).slice(0, 8), {empty: 'No commission records.'});
  if (key === 'pos-sales') return dataTable([
    {label: 'Sale', key: 'id'}, {label: 'Date', key: 'date'},
    {label: 'Net', key: 'net', numeric: true, render: (row) => moneyCell(row.net)},
  ], data.posSales.slice(-8), {empty: 'No POS sales.'});
  if (key === 'tax-balances') return dataTable([
    {label: 'Account', key: 'account'}, {label: 'Signed balance', key: 'balance', numeric: true, render: (row) => moneyCell(row.balance)},
  ], data.current.taxRows.map((row) => ({account: `${row.code} · ${row.name}`, balance: round2(Number(row.closingCredit || 0) - Number(row.closingDebit || 0))})), {empty: 'No tax balances.'});
  if (key === 'approvals') return dataTable([
    {label: 'Request', key: 'id'}, {label: 'Party', key: 'party'},
    {label: 'Amount', key: 'amount', numeric: true, render: (row) => moneyCell(row.amount)},
    {label: 'Status', key: 'status'},
  ], data.pendingApprovals.slice(0, 8), {empty: 'No pending approvals.'});
  return emptyState('This table is not configured.');
}

function renderCustomComponent(component, data) {
  const span = Number(component.span || (component.type === 'metrics' ? 12 : 6));
  if (component.type === 'metrics') {
    const keys = (component.keys || []).filter((key) => metricAllowed(key));
    return keys.length ? strip(keys, data) : panel('Restricted component', emptyState('The metrics in this component are not available for your role.', {title: 'Access restricted'}), {span, hint: 'Nothing is inferred or displayed outside your effective access.'});
  }
  if (component.type === 'chart') return chartAllowed(component.key) ? panel(component.title || `${component.key || 'Revenue'} trend`, chartFor(component.key, data, span), {span, hint: component.hint || 'Derived from authoritative posted activity.'}) : panel('Restricted chart', emptyState('This chart is not available for your role.', {title: 'Access restricted'}), {span, hint: 'Nothing is inferred or displayed outside your effective access.'});
  if (component.type === 'table') return tableAllowed(component.key) ? panel(component.title || component.key || 'Operational table', tableFor(component.key, data), {span, hint: component.hint || 'Open the authoritative record from any row.'}) : panel('Restricted table', emptyState('This table is not available for your role.', {title: 'Access restricted'}), {span, hint: 'Nothing is inferred or displayed outside your effective access.'});
  if (component.type === 'exceptions') return canView('controls') ? panel('Business exceptions', exceptionsList(data), {span, hint: 'Actionable items linked to their authoritative workflow.'}) : panel('Restricted component', emptyState('Exceptions are not available for your role.', {title: 'Access restricted'}), {span, hint: 'Nothing is inferred or displayed outside your effective access.'});
  return '';
}

function renderCustomComponents(dashboard, data) {
  let output = '';
  let row = '';
  const flush = () => { if (row) { output += `<div class="dash-layout">${row}</div>`; row = ''; } };
  for (const component of dashboard.components || []) {
    if (component.type === 'metrics') { flush(); output += renderCustomComponent(component, data); }
    else row += renderCustomComponent(component, data);
  }
  flush();
  return output;
}

/* ---------------------------------------------------------------- shell */

export function createDashboards(ctx) {
  const UI = {period: DEFAULT_PERIOD, comparison: 'previous', designerId: ''};
  let dataCache = null;
  let dataKey = '';
  function data() {
    // The cache is scoped to the business revision, identity, field policy and
    // visible capability set. A posting, correction, role/scope change or user
    // switch cannot reuse another principal's aggregate.
    const key = [UI.period, UI.comparison, currentUser().id, fieldDenials().join(','), visibleModules().join(','), businessStateFingerprint()].join('|');
    if (!dataCache || dataKey !== key) { dataCache = buildData(ctx, UI); dataKey = key; }
    return dataCache;
  }
  function authorizedSnapshot(period = UI.period, comparison = UI.comparison) {
    const model = buildData(ctx, {period, comparison});
    const redacted = {...model};
    const deny = (key) => { if (key in redacted) redacted[key] = Array.isArray(redacted[key]) ? [] : 0; };
    if (!canView('payroll')) { for (const key of ['payrollRuns', 'latestPayroll', 'payrollGross', 'payrollNet', 'payrollDeductions', 'employerContributions', 'payrollDepartment', 'commissionRows', 'commissionApproved', 'commissionDraft', 'commissionPaid', 'headcount']) deny(key); }
    if (!canView('sales') && !canView('receivables')) { for (const key of ['customerRows', 'customerBalanceRows', 'itemSales', 'salesGroups', 'allSales', 'currentSales', 'priorSales', 'openSales', 'overdueSales', 'upcomingSales']) deny(key); }
    if (!canView('purchasing') && !canView('payables')) { for (const key of ['supplierRows', 'supplierBalanceRows', 'itemPurchases', 'purchaseGroups', 'allPurchases', 'currentPurchases', 'priorPurchases', 'openPurchases', 'overduePurchases', 'upcomingPurchases']) deny(key); }
    if (!canView('tax')) { for (const key of ['taxByAuthority', 'withholdingRows', 'taxPayable', 'taxRecoverable', 'taxNet', 'taxCollected']) deny(key); }
    if (!canView('controls')) { for (const key of ['approvals', 'pendingApprovals', 'bankExceptions', 'externalExceptions', 'importExceptions', 'statutoryExceptions']) deny(key); }
    return {...redacted, authorization: {user: currentUser().id, fieldDenials: fieldDenials(), redacted: true}};
  }
  function dashboardById(id) { return DEFAULT_DASHBOARDS.find((dashboard) => dashboard.id === id) || null; }
  function ownerOf(dashboard) { return dashboard.owner || 'u-owner'; }
  function accessibleDashboards() { const userId = currentUser().id; return [...DASHBOARD_STORE.mine, ...DASHBOARD_STORE.shared].filter((dashboard) => ownerOf(dashboard) === userId || dashboard.shared); }
  function ownedDashboards() { const userId = currentUser().id; return DASHBOARD_STORE.mine.filter((dashboard) => ownerOf(dashboard) === userId); }
  function personalById(id) { return accessibleDashboards().find((dashboard) => dashboard.id === id) || null; }
  function ownedById(id) { return ownedDashboards().find((dashboard) => dashboard.id === id) || null; }

  function header(dashboard, active = 'overview') {
    const title = dashboard?.title || 'Business overview';
    const description = dashboard?.description || 'Financial and operational performance from authoritative SAVEN records.';
    const canExport = can('overview', 'standard', 'export');
    return `<div class="dash-header page-heading"><div class="dash-title-block"><div class="dash-kicker">Business intelligence</div><h1>${e(title)}</h1><p>${e(description)}</p></div><div class="dash-controls"><label class="dash-select"><span>Period</span><select data-dash-period>${PERIOD_OPTIONS.map((key) => `<option value="${key}" ${key === UI.period ? 'selected' : ''}>${monthLabel(key)}</option>`).join('')}</select></label><label class="dash-select"><span>Compare</span><select data-dash-compare><option value="previous" ${UI.comparison === 'previous' ? 'selected' : ''}>Previous month</option><option value="none" ${UI.comparison === 'none' ? 'selected' : ''}>No comparison</option></select></label>${canExport ? '<button class="button dash-icon-button" data-dash-export title="Export visible dashboard tables">Export</button><button class="button dash-icon-button" data-dash-print title="Print dashboard">Print</button>' : ''}<button class="button primary" data-dash-customize="${e(dashboard?.id || '')}">${active === 'designer' ? 'Open designer' : 'Customise'}</button></div></div><div class="dash-meta"><span>${e(monthLabel(UI.period))} · Financial position as at ${e(monthEnd(UI.period))} · Workflow state as at ${e(BUSINESS_TODAY)}</span><span class="dash-freshness"><i></i>Session fixture · no production data</span></div>`;
  }

  function overview() {
    const dashboard = DEFAULT_DASHBOARDS[0];
    if (canView('executive')) return header(dashboard, 'overview') + renderExecutive(data());
    const permitted = DEFAULT_DASHBOARDS.filter((item) => canView(item.id));
    if (!permitted.length) return header({...dashboard, title: 'Overview', description: 'No financial or operational dashboard is available for your current role.'}, 'overview') + accessDenied('Business overview');
    const chosen = permitted[0];
    return header(chosen, 'overview') + `<div class="dash-role-note"><strong>Overview for your current access.</strong> The flagship executive overview is restricted for your role. Showing ${e(chosen.title)}, the first permitted dashboard. Open Standard dashboards to choose another.</div>` + (RENDERERS[chosen.id] ? RENDERERS[chosen.id](data()) : `<div class="dash-empty">This dashboard is not configured.</div>`);
  }

  function standard(route) {
    const selected = route.screen || '';
    if (selected) {
      const dashboard = dashboardById(selected);
      if (!dashboard) return header({title: 'Standard dashboards', description: 'Default analytical views.'}, 'standard') + `<div class="dash-empty">Dashboard not found.</div>`;
      if (!canView(dashboard.id)) return header(dashboard, 'standard') + `<div class="dash-crumb"><button class="text-button" data-dash-tab="standard">All standard dashboards</button><span>/</span>${e(dashboard.title)}</div>` + accessDenied(dashboard.title);
      return header(dashboard, 'standard') + `<div class="dash-crumb"><button class="text-button" data-dash-tab="standard">All standard dashboards</button><span>/</span>${e(dashboard.title)}<button class="text-button dash-crumb-action" data-dash-duplicate-standard="${e(dashboard.id)}">Duplicate to My dashboards</button></div>` + (RENDERERS[dashboard.id] ? RENDERERS[dashboard.id](data()) : `<div class="dash-empty">This dashboard is not configured.</div>`);
    }
    const allowed = DEFAULT_DASHBOARDS.filter((dashboard) => canView(dashboard.id));
    const groups = [...new Set(DEFAULT_DASHBOARDS.map((dashboard) => dashboard.group))];
    return header({title: 'Standard dashboards', description: 'Professionally composed starting points for financial and operational analysis.'}, 'standard')
      + `<div class="dash-library-intro"><div><p>Every metric reads the same authoritative records as its register or report. Open a dashboard, or duplicate it into My dashboards to tailor the layout. Only dashboards permitted by your effective access are listed.</p></div><span class="badge">${allowed.length} available</span></div>`
      + (allowed.length ? groups.map((group) => {
        const dashboards = allowed.filter((dashboard) => dashboard.group === group);
        if (!dashboards.length) return '';
        return `<div class="dash-library-group"><div class="dash-library-group-head"><h2>${e(group)}</h2><span>${dashboards.length} dashboard${dashboards.length === 1 ? '' : 's'}</span></div><div class="dash-library">${dashboards.map((dashboard) => `<button class="dash-library-card" data-dash-open="${e(dashboard.id)}"><span class="dash-library-kind">${e(dashboard.group)}</span><h3>${e(dashboard.title)}</h3><p>${e(dashboard.description)}</p><span class="dash-library-open">Open dashboard <span>↗</span></span></button>`).join('')}</div></div>`;
      }).join('') : emptyState('No standard dashboard is available to your role. Review effective access or contact the business owner.', {title: 'No dashboards available'}));
  }

  function mine(route = {}) {
    const dashboards = accessibleDashboards();
    const selected = route.screen ? personalById(route.screen) : null;
    if (selected) return customDashboard(selected);
    return header({title: 'My dashboards', description: 'Personal layouts and shared dashboards that inherit your effective permissions.'}, 'mine')
      + `<div class="dash-library-intro"><div><p>Duplicate a standard dashboard or start a new one in the designer. Defaults can be restored at any time.</p></div><button class="button primary" data-dash-new>New dashboard</button></div>`
      + (dashboards.length ? `<div class="dash-library">${dashboards.map((dashboard) => `<div class="dash-library-card"><span class="dash-library-kind">${dashboard.shared ? 'Shared' : 'Personal'}</span><h3>${e(dashboard.title)}</h3><p>${e(dashboard.description || 'Personal dashboard')}</p><div class="dash-library-actions"><button class="text-button" data-dash-open-mine="${e(dashboard.id)}">Open <span>↗</span></button>${ownerOf(dashboard) === currentUser().id ? `<button class="text-button" data-dash-edit="${e(dashboard.id)}">Edit layout</button>` : '<span class="dash-library-kind">Shared by another user</span>'}</div></div>`).join('')}</div>` : emptyState('Duplicate a standard dashboard or open the designer to create a focused view for your role.', {title: 'No personal dashboards yet', action: `<button class="button primary" data-dash-tab="standard">Browse standard dashboards</button>`}));
  }

  function customDashboard(dashboard, {embedded = false} = {}) {
    const d = data();
    const components = renderCustomComponents(dashboard, d);
    if (embedded) return `<div class="dash-preview-head"><h2>Preview · ${e(dashboard.title)}</h2><span>${dashboard.shared ? 'Shared' : 'Personal'} · ${e(monthLabel(UI.period))}</span></div>${components || emptyState('No components yet. Add a metric, chart, table or exception list from the palette.', {title: 'Blank dashboard'})}`;
    return header(dashboard, 'mine') + `<div class="dash-crumb"><button class="text-button" data-dash-tab="mine">My dashboards</button><span>/</span>${e(dashboard.title)}${ownerOf(dashboard) === currentUser().id ? `<button class="text-button dash-crumb-action" data-dash-edit="${e(dashboard.id)}">Edit layout</button>` : '<span class="dash-library-kind">Shared dashboard · opens under your own access</span>'}</div>` + (components || emptyState('No components yet. Open the designer to add a metric, chart, table or exception list.', {title: 'Blank dashboard'}));
  }

  function designer(route) {
    if (route.screen) UI.designerId = route.screen;
    const selected = UI.designerId ? ownedById(UI.designerId) : null;
    const headingBlock = `<div class="dash-header page-heading"><div class="dash-title-block"><div class="dash-kicker">Business intelligence</div><h1>Dashboard designer</h1><p>Create a personal layout from approved metrics, charts and tables. Layout editing is separate from ordinary dashboard viewing.</p></div><div class="dash-controls"><label class="dash-select"><span>Preview period</span><select data-dash-period>${PERIOD_OPTIONS.map((key) => `<option value="${key}" ${key === UI.period ? 'selected' : ''}>${monthLabel(key)}</option>`).join('')}</select></label><button class="button primary" data-dash-new>New dashboard</button></div></div><div class="dash-subnav"><button data-dash-tab="overview">Overview</button><button data-dash-tab="standard">Standard dashboards</button><button data-dash-tab="mine">My dashboards</button><button class="active" data-dash-tab="designer">Designer</button></div>`;
    if (!selected) {
      return headingBlock + `<div class="dash-designer">${panel('Create a dashboard', `<div class="dash-designer-form"><label>Dashboard name<input data-dash-name value="My operational dashboard"></label><label>Start from<select data-dash-template><option value="">Blank layout</option>${DEFAULT_DASHBOARDS.map((dashboard) => `<option value="${e(dashboard.id)}">${e(dashboard.title)}</option>`).join('')}</select></label><button class="button primary" data-dash-create>Create editable dashboard</button></div><p class="form-note">Personal dashboards use approved metrics and components only. They never create a second financial calculation engine or expose restricted fields.</p>`, {span: 12})}<div class="dash-library-intro"><div><h2>Continue editing</h2><p>Select a personal dashboard to change its components, order, width or sharing.</p></div></div>${ownedDashboards().length ? `<div class="dash-library">${ownedDashboards().map((dashboard) => `<div class="dash-library-card"><span class="dash-library-kind">Personal</span><h3>${e(dashboard.title)}</h3><p>${e(dashboard.description || 'Personal dashboard')}</p><div class="dash-library-actions"><button class="text-button" data-dash-edit="${e(dashboard.id)}">Edit layout <span>↗</span></button></div></div>`).join('')}</div>` : '<div class="dash-empty">Create a dashboard to continue.</div>'}</div>`;
    }
    const components = selected.components || [];
    const allowedMetrics = Object.keys(METRICS).filter((key) => !isRestricted(key) && metricAllowed(key));
    const chartChoices = [['revenue-expense', 'Revenue and expense trend', 'Line chart'], ['sales', 'Sales trend', 'Line chart'], ['collections', 'Collections trend', 'Line chart'], ['purchases', 'Purchases trend', 'Line chart'], ['cash', 'Cash trend', 'Line chart'], ['position', 'Financial position', 'Line chart'], ['inventory', 'Inventory value', 'Line chart'], ['assets', 'Asset cost and NBV', 'Line chart'], ['tax', 'Tax collected', 'Line chart'], ['pos', 'POS sales', 'Line chart'], ['payroll', 'Gross payroll', 'Line chart']].filter(([key]) => chartAllowed(key));
    const tableChoices = [['open-sales', 'Open invoices', 'Operational table'], ['open-purchases', 'Open bills', 'Operational table'], ['top-customers', 'Top customers', 'Ranking table'], ['top-suppliers', 'Top suppliers', 'Ranking table'], ['reorder', 'Reorder position', 'Stock table'], ['asset-register', 'Asset register', 'Register table'], ['work-orders', 'Work orders', 'Production table'], ['project-portfolio', 'Project portfolio', 'Project table'], ['payroll-runs', 'Payroll runs', 'Payroll table'], ['commissions', 'Commission exposure', 'Payroll table'], ['pos-sales', 'POS sales', 'POS table'], ['tax-balances', 'Tax balances', 'Tax table'], ['approvals', 'Pending approvals', 'Workflow table']].filter(([key]) => tableAllowed(key));
    return headingBlock + `<div class="dash-crumb"><button class="text-button" data-dash-tab="mine">My dashboards</button><span>/</span>${e(selected.title)} ${badge('Editing', 'plum')}</div><div class="dash-designer">${panel('Dashboard settings', `<div class="dash-designer-form"><label>Name<input data-dash-edit-name value="${e(selected.title)}"></label><label>Description<input data-dash-edit-description value="${e(selected.description || '')}"></label><label>Visibility<select data-dash-visibility><option value="personal" ${!selected.shared ? 'selected' : ''}>Personal</option><option value="shared" ${selected.shared ? 'selected' : ''}>Shared with authorized users</option></select></label></div><div class="related"><button class="button primary" data-dash-save="${e(selected.id)}">Save layout</button><button class="button" data-dash-duplicate-mine="${e(selected.id)}">Duplicate</button><button class="button" data-dash-restore="${e(selected.id)}">Restore template</button><button class="button" data-dash-delete="${e(selected.id)}">Delete</button></div>`, {span: 12})}${panel('Components', `<div class="dash-component-list">${components.map((component, index) => `<div class="dash-component-row"><span class="dash-component-type">${e(component.type === 'metrics' ? 'Metric strip' : component.type === 'chart' ? 'Chart' : component.type === 'table' ? 'Table' : 'Exceptions')}</span><strong>${e(component.type === 'metrics' ? (component.keys || []).map((key) => METRICS[key]?.label || key).join(' · ') : component.title || component.key || '')}</strong>${component.type === 'metrics' ? '<span class="dash-component-fixed">Full width</span>' : `<label>Width<select data-dash-width="${index}"><option value="4" ${Number(component.span) === 4 ? 'selected' : ''}>Third</option><option value="6" ${Number(component.span) === 6 ? 'selected' : ''}>Half</option><option value="8" ${Number(component.span) === 8 ? 'selected' : ''}>Two thirds</option><option value="12" ${Number(component.span || 12) === 12 ? 'selected' : ''}>Full</option></select></label>`}<button class="text-button" data-dash-move-up="${index}" ${index === 0 ? 'disabled' : ''}>Move up</button><button class="text-button" data-dash-move-down="${index}" ${index === components.length - 1 ? 'disabled' : ''}>Move down</button><button class="text-button" data-dash-remove="${index}">Remove</button></div>`).join('') || '<div class="dash-empty">No components. Add one from the palette.</div>'}</div>`, {span: 12, hint: 'Component order and width apply to the saved personal layout.'})}${panel('Add components', `<div class="dash-palette">${allowedMetrics.slice(0, 18).map((key) => `<button class="dash-palette-item" data-dash-add-metric="${e(key)}"><strong>${e(METRICS[key].label)}</strong><small>${e(METRICS[key].hint)}</small></button>`).join('')}${chartChoices.map(([key, label, type]) => `<button class="dash-palette-item" data-dash-add-chart="${e(key)}"><strong>${e(label)}</strong><small>${e(type)}</small></button>`).join('')}${tableChoices.map(([key, label, type]) => `<button class="dash-palette-item" data-dash-add-table="${e(key)}"><strong>${e(label)}</strong><small>${e(type)}</small></button>`).join('')}${canView('controls') ? '<button class="dash-palette-item" data-dash-add-exceptions><strong>Business exceptions</strong><small>Action-oriented list</small></button>' : ''}</div>`, {span: 12, hint: 'Approved data sources only. No SQL editor, arbitrary calculations or competing financial balances.'})}<div class="dash-library-intro"><div><h2>Live preview</h2><p>Saved components render with the current period and comparison.</p></div></div>${customDashboard(selected, {embedded: true})}</div>`;
  }

  function view(tab = 'overview', route = {}) {
    if (tab === 'designer' && route.screen) UI.designerId = route.screen;
    if (tab === 'standard') return standard(route);
    if (tab === 'mine') return mine(route);
    if (tab === 'designer') return designer(route);
    return overview();
  }

  function newPersonal(name, template = '', sourceId = '') {
    const dashboard = {id: 'MY-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), owner: currentUser().id, title: name, description: sourceId ? (dashboardById(sourceId)?.description || 'Personal dashboard copy') : 'Personal dashboard', shared: false, template, sourceId, components: template ? blueprint(template) : []};
    DASHBOARD_STORE.mine.push(dashboard);
    UI.designerId = dashboard.id;
    return dashboard;
  }

  function duplicateStandard(dashboard) {
    const copy = newPersonal(`${dashboard.title} copy`, dashboard.id, dashboard.id);
    copy.description = `Personal copy of ${dashboard.title}.`;
    return copy;
  }

  function bind(render, notify, navigate, route = {}) {
    document.querySelectorAll('[data-dash-period]').forEach((element) => element.addEventListener('change', () => { UI.period = element.value; dataCache = null; render(); }));
    document.querySelectorAll('[data-dash-compare]').forEach((element) => element.addEventListener('change', () => { UI.comparison = element.value; dataCache = null; render(); }));
    document.querySelectorAll('[data-dash-tab]').forEach((element) => element.addEventListener('click', () => navigate({module: 'overview', tab: element.dataset.dashTab})));
    document.querySelectorAll('[data-dash-open]').forEach((element) => element.addEventListener('click', () => navigate({module: 'overview', tab: 'standard', screen: element.dataset.dashOpen})));
    document.querySelectorAll('[data-dash-open-mine]').forEach((element) => element.addEventListener('click', () => navigate({module: 'overview', tab: 'mine', screen: element.dataset.dashOpenMine})));
    document.querySelectorAll('[data-dash-edit]').forEach((element) => element.addEventListener('click', () => { UI.designerId = element.dataset.dashEdit; navigate({module: 'overview', tab: 'designer', screen: element.dataset.dashEdit}); }));
    document.querySelectorAll('[data-dash-route]').forEach((element) => element.addEventListener('click', () => navigate(Object.fromEntries(new URLSearchParams(element.dataset.dashRoute)))));
    document.querySelectorAll('[data-dash-route]').forEach((element) => element.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); element.click(); } }));
    document.querySelectorAll('[data-dash-customize]').forEach((element) => element.addEventListener('click', () => {
      const id = element.dataset.dashCustomize;
      const standardDashboard = id ? dashboardById(id) : null;
      if (standardDashboard) {
        const copy = duplicateStandard(standardDashboard);
        notify(`${standardDashboard.title} duplicated into My dashboards.`);
        navigate({module: 'overview', tab: 'designer', screen: copy.id});
        return;
      }
      const personal = id ? personalById(id) : null;
      if (personal && ownerOf(personal) === currentUser().id) navigate({module: 'overview', tab: 'designer', screen: personal.id});
      else if (personal) {
        const copy = newPersonal(`${personal.title} copy`, personal.template, personal.sourceId);
        copy.components = JSON.parse(JSON.stringify(personal.components || []));
        copy.description = `Personal copy of ${personal.title}.`;
        notify('Shared dashboard copied into My dashboards.');
        navigate({module: 'overview', tab: 'designer', screen: copy.id});
      } else navigate({module: 'overview', tab: 'designer'});
    }));
    document.querySelector('[data-dash-print]')?.addEventListener('click', () => {
      if (!can('overview', 'standard', 'export')) { notify('The current role cannot print or export this dashboard.'); return; }
      const tables = [...document.querySelectorAll('.dash-table')];
      const columns = ['Section', 'Item', 'Value'];
      const rows = [];
      for (const table of tables) {
        const section = table.closest('.dash-panel')?.querySelector('.dash-panel-head h3')?.textContent || 'Dashboard';
        for (const tr of table.querySelectorAll('tbody tr')) {
          const cells = [...tr.children].map((cell) => cell.innerText.replace(/\s+/g, ' ').trim());
          if (cells.length) rows.push([section, cells[0], cells.slice(1).join(' · ')]);
        }
      }
      if (!rows.length) { notify('No tabular dashboard data is visible to print.'); return; }
      openPrintDialog({
        snapshot: buildReportSnapshot({title: document.querySelector('h1')?.textContent || 'Business dashboard', period: UI.period, columns, rows, notes: 'Authorized dashboard projection. Private or restricted metrics are excluded before this snapshot is built.'}),
        defaultAudience: 'internal',
        onNotify: notify,
      });
    });
    document.querySelector('[data-dash-export]')?.addEventListener('click', () => {
      if (!can('overview', 'standard', 'export')) { notify('The current role cannot export this dashboard.'); return; }
      const tables = [...document.querySelectorAll('.dash-table')];
      if (!tables.length) { notify('No tabular data is visible to export on this dashboard.'); return; }
      const lines = [];
      for (const table of tables) {
        const panelTitle = table.closest('.dash-panel')?.querySelector('.dash-panel-head h3')?.textContent || 'Dashboard table';
        lines.push(`"${panelTitle.replaceAll('"', '""')}"`);
        for (const row of table.querySelectorAll('tr')) lines.push([...row.children].map((cell) => `"${cell.innerText.replaceAll('"', '""').replaceAll('\n', ' ')}"`).join(','));
        lines.push('');
      }
      const blob = new Blob([lines.join('\n')], {type: 'text/csv'});
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'saven-dashboard.csv';
      link.click();
    });
    document.querySelectorAll('[data-dash-new]').forEach((element) => element.addEventListener('click', () => { UI.designerId = ''; navigate({module: 'overview', tab: 'designer'}); notify('Choose a name and starting layout, then create the dashboard.'); }));
    document.querySelector('[data-dash-create]')?.addEventListener('click', () => {
      const name = document.querySelector('[data-dash-name]')?.value.trim() || 'Personal dashboard';
      const template = document.querySelector('[data-dash-template]')?.value || '';
      const dashboard = newPersonal(name, template);
      notify(`${name} created from ${template ? dashboardById(template)?.title || 'the selected template' : 'a blank layout'}.`);
      navigate({module: 'overview', tab: 'designer', screen: dashboard.id});
    });
    document.querySelector('[data-dash-duplicate-standard]')?.addEventListener('click', (event) => {
      const source = dashboardById(event.target.dataset.dashDuplicateStandard);
      if (!source) return;
      const copy = duplicateStandard(source);
      notify(`${source.title} duplicated into My dashboards.`);
      navigate({module: 'overview', tab: 'designer', screen: copy.id});
    });
    document.querySelectorAll('[data-dash-duplicate-mine]').forEach((element) => element.addEventListener('click', () => {
      const source = personalById(element.dataset.dashDuplicateMine);
      if (!source) return;
      const copy = newPersonal(`${source.title} copy`, source.template, source.sourceId);
      copy.components = JSON.parse(JSON.stringify(source.components || []));
      notify('Dashboard duplicated.');
      navigate({module: 'overview', tab: 'designer', screen: copy.id});
    }));
    document.querySelectorAll('[data-dash-save]').forEach((element) => element.addEventListener('click', () => {
      const dashboard = personalById(element.dataset.dashSave);
      if (!dashboard) return;
      dashboard.title = document.querySelector('[data-dash-edit-name]')?.value.trim() || dashboard.title;
      dashboard.description = document.querySelector('[data-dash-edit-description]')?.value.trim() || dashboard.description;
      dashboard.shared = document.querySelector('[data-dash-visibility]')?.value === 'shared';
      notify(`${dashboard.title} saved.${dashboard.shared ? ' Sharing applies to authorized users.' : ''}`);
      render();
    }));
    document.querySelectorAll('[data-dash-restore]').forEach((element) => element.addEventListener('click', () => {
      const dashboard = personalById(element.dataset.dashRestore);
      if (!dashboard) return;
      dashboard.components = dashboard.template ? blueprint(dashboard.template) : [];
      notify(dashboard.template ? 'Default dashboard layout restored.' : 'Dashboard cleared.');
      render();
    }));
    document.querySelectorAll('[data-dash-delete]').forEach((element) => element.addEventListener('click', () => {
      const dashboard = personalById(element.dataset.dashDelete);
      if (!dashboard) return;
      DASHBOARD_STORE.mine = DASHBOARD_STORE.mine.filter((item) => item.id !== dashboard.id);
      DASHBOARD_STORE.shared = DASHBOARD_STORE.shared.filter((item) => item.id !== dashboard.id);
      UI.designerId = '';
      notify('Personal dashboard removed.');
      navigate({module: 'overview', tab: 'mine'});
    }));
    const currentDashboard = () => UI.designerId ? personalById(UI.designerId) : null;
    document.querySelectorAll('[data-dash-add-metric]').forEach((element) => element.addEventListener('click', () => {
      const dashboard = currentDashboard();
      if (!dashboard) { notify('Create or open a personal dashboard first.'); return; }
      const key = element.dataset.dashAddMetric;
      if (isRestricted(key) || !metricAllowed(key)) { notify('That metric is restricted for your role.'); return; }
      const last = dashboard.components.at(-1);
      if (last?.type === 'metrics') last.keys.push(key);
      else dashboard.components.push({type: 'metrics', keys: [key]});
      notify(`${METRICS[key]?.label || key} added.`);
      render();
    }));
    document.querySelectorAll('[data-dash-add-chart]').forEach((element) => element.addEventListener('click', () => {
      const dashboard = currentDashboard();
      if (!dashboard) { notify('Create or open a personal dashboard first.'); return; }
      dashboard.components.push({type: 'chart', key: element.dataset.dashAddChart, span: 6});
      notify('Chart added.');
      render();
    }));
    document.querySelectorAll('[data-dash-add-table]').forEach((element) => element.addEventListener('click', () => {
      const dashboard = currentDashboard();
      if (!dashboard) { notify('Create or open a personal dashboard first.'); return; }
      dashboard.components.push({type: 'table', key: element.dataset.dashAddTable, span: 6});
      notify('Table added.');
      render();
    }));
    document.querySelectorAll('[data-dash-add-exceptions]').forEach((element) => element.addEventListener('click', () => {
      const dashboard = currentDashboard();
      if (!dashboard) { notify('Create or open a personal dashboard first.'); return; }
      dashboard.components.push({type: 'exceptions', span: 6});
      notify('Exception list added.');
      render();
    }));
    document.querySelectorAll('[data-dash-remove]').forEach((element) => element.addEventListener('click', () => {
      const dashboard = currentDashboard();
      if (!dashboard) return;
      dashboard.components.splice(Number(element.dataset.dashRemove), 1);
      notify('Component removed.');
      render();
    }));
    document.querySelectorAll('[data-dash-move-up]').forEach((element) => element.addEventListener('click', () => {
      const dashboard = currentDashboard();
      const index = Number(element.dataset.dashMoveUp);
      if (!dashboard || index <= 0) return;
      [dashboard.components[index - 1], dashboard.components[index]] = [dashboard.components[index], dashboard.components[index - 1]];
      render();
    }));
    document.querySelectorAll('[data-dash-move-down]').forEach((element) => element.addEventListener('click', () => {
      const dashboard = currentDashboard();
      const index = Number(element.dataset.dashMoveDown);
      if (!dashboard || index >= dashboard.components.length - 1) return;
      [dashboard.components[index + 1], dashboard.components[index]] = [dashboard.components[index], dashboard.components[index + 1]];
      render();
    }));
    document.querySelectorAll('[data-dash-width]').forEach((element) => element.addEventListener('change', () => {
      const dashboard = currentDashboard();
      const index = Number(element.dataset.dashWidth);
      if (!dashboard || !dashboard.components[index]) return;
      dashboard.components[index].span = Number(element.value);
      render();
    }));
    document.querySelectorAll('[data-dash-tip]').forEach((element) => {
      const show = (event) => {
        const wrap = element.closest('.dash-chart-wrap');
        const tip = wrap?.querySelector('[data-dash-tooltip]');
        if (!tip) return;
        const wrapRect = wrap.getBoundingClientRect();
        const pointer = event?.clientX !== undefined ? event : element.getBoundingClientRect();
        const x = Math.max(8, Math.min(wrapRect.width - 8, (pointer.clientX || (pointer.left || 0) + (pointer.width || 0) / 2) - wrapRect.left));
        const y = Math.max(8, Math.min(wrapRect.height - 8, (pointer.clientY || (pointer.top || 0)) - wrapRect.top - 12));
        tip.textContent = element.dataset.dashTip;
        tip.style.left = `${x}px`;
        tip.style.top = `${y}px`;
        tip.classList.add('show');
      };
      element.addEventListener('mouseenter', show);
      element.addEventListener('mousemove', show);
      element.addEventListener('mouseleave', () => { element.closest('.dash-chart-wrap')?.querySelector('[data-dash-tooltip]')?.classList.remove('show'); });
    });
  }

  return {view, bind, snapshot: authorizedSnapshot, dashboards: DEFAULT_DASHBOARDS, metrics: METRICS, canView, store: DASHBOARD_STORE, accessDenied};
}
