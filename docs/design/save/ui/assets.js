// Assets: a dated movement register. Cost, additions, revaluation,
// accumulated depreciation components, impairment and carrying amount are
// derived from dated movements; original cost is never overwritten.
import {
  ASSETS, ASSET_CATEGORIES, ASSET_MOVEMENTS, assetMovements, assetOriginalCost, assetAdditions,
  assetRevaluation, assetImpairment, assetCarrying, monthlyDepreciation, monthlyDepreciationForPeriod,
} from './ops-model.js';
import {LOCATIONS, CASH_BANK, chart, fixture} from './accounting-model.js';
import {postJournal} from './ledger-store.js';
import {SESSION_JOURNALS} from './ledger-store.js';
import {setting} from './settings-store.js';
import {registerArray, registerValue, runTransaction} from './transaction.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
import {customFieldInputs, readCustomFields, customFieldColumns, customFieldCell, customFieldSummary} from './custom-fields.js';
import {can as accessCan, currentUser} from './access-store.js';
import {openPrintDialog, buildAssetSnapshot} from './print-engine.js';

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const badge = (t, k = '') => `<span class="badge ${k}">${esc(t)}</span>`;
const cat = (code) => ASSET_CATEGORIES.find((c) => c.code === code) || {name: code, rate: 0, method: 'straight line', life: 1};
const asset = (code) => ASSETS.find((a) => a.code === code) || {};
const F = {q: '', category: '', status: ''};
const AS_AT = {value: BUSINESS_TODAY};
let AS_TAB = 'overview';
const AS_OPT = new Set();
const AS_VIEW = {mode: setting('assets', 'defaultView', 'basic'), userSet: false};
const BASIC_ASSET_COLUMNS = new Set(['code', 'name', 'category', 'date', 'inService', 'location', 'life', 'method', 'rate', 'original', 'additions', 'gross', 'totalDep', 'impairment', 'carrying', 'status']);
const AS_SORT = {key: 'code', dir: 'asc'};
let AS_PAGE = 1;
const AS_PAGE_SIZE = 50;
const DEP_RUNS = [{id: 'DEP-2026-11', period: 'November 2026', date: '2026-11-30', status: 'posted', source: 'Seeded operational run'}];
export const DEPRECIATION_RUNS = DEP_RUNS;
let MOVESEQ = ASSET_MOVEMENTS.length;
registerArray(DEP_RUNS, 'asset-depreciation-runs');
registerValue(() => MOVESEQ, (v) => { MOVESEQ = v; }, 'asset-movement-sequence');
const kpi = (l, v, b) => `<section class="stat"><span class="stat-label">${esc(l)}</span><strong class="value numeric">${v}</strong><small>${esc(b)}</small></section>`;
const hit = (...p) => !F.q || p.join(' ').toLowerCase().includes(F.q.toLowerCase());

function addMovement({asset: code, date, type, amount = 0, source = 'Manual', reference = '', notes = '', from = '', to = '', gain = 0, component = ''}) {
  const movement = {id: 'AM-' + String(++MOVESEQ).padStart(5, '0'), asset: code, date, type, amount: round2(amount), source, reference, notes, from, to, gain, component};
  ASSET_MOVEMENTS.push(movement);
  return movement;
}
function settlement(value, party = '') {
  if (String(value || '').startsWith('CB-')) { const cb = CASH_BANK.find((c) => c.code === value) || CASH_BANK[0]; return {account: cb.control, party: cb.name}; }
  return {account: value || '201001', party: party || ''};
}
function settlementOptions(selected = 'CB-0001') {
  return CASH_BANK.map((c) => `<option value="${esc(c.code)}" ${selected === c.code ? 'selected' : ''}>${esc(c.name)} · ${esc(c.control)}</option>`).join('') + `<option value="201001" ${selected === '201001' ? 'selected' : ''}>201001 · Trade payables</option><option value="301001" ${selected === '301001' ? 'selected' : ''}>301001 · Owner capital</option>`;
}
function postAssetJournal(id, date, narrative, party, lines, source = 'Asset register', reference = '') {
  try { return postJournal({id, date, narrative, party, source, subtype: 'Asset', lines, reference}); }
  catch (error) { return {error: error.message}; }
}
const asOf = () => AS_AT.value || BUSINESS_TODAY;
function financial(a, at = asOf()) {
  const rows = assetMovements(a).filter((m) => !at || m.date <= at);
  const sum = (types) => round2(rows.filter((m) => types.includes(m.type)).reduce((n, m) => n + Number(m.amount || 0), 0));
  const original = sum(['acquisition']);
  const additions = sum(['addition']);
  const revaluation = sum(['revaluation']);
  const impairment = round2(rows.filter((m) => ['impairment', 'impairment reversal'].includes(m.type)).reduce((n, m) => n + (m.type === 'impairment reversal' ? -Math.abs(Number(m.amount) || 0) : Number(m.amount || 0)), 0));
  const components = {cost: 0, additions: 0, revaluation: 0};
  for (const m of rows.filter((x) => ['depreciation', 'opening depreciation'].includes(x.type))) {
    if (m.components) {
      for (const component of ['cost', 'additions', 'revaluation']) components[component] = round2(components[component] + Number(m.components[component] || 0));
    } else {
      const component = ['cost', 'additions', 'revaluation'].includes(m.component) ? m.component : 'cost';
      components[component] = round2(components[component] + Number(m.amount || 0));
    }
  }
  const totalAccumulated = round2(components.cost + components.additions + components.revaluation);
  const gross = round2(original + additions + revaluation);
  const carrying = round2(gross - totalAccumulated - impairment);
  const status = a.status === 'disposed' && (!a.disposedOn || a.disposedOn <= at) ? 'disposed' : 'in use';
  return {original, additions, revaluation, gross, components, totalAccumulated, impairment, carrying, status, rows};
}
function history(a, at = asOf()) {
  const rows = assetMovements(a).filter((m) => m.date <= at).slice().sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id));
  return `<div class="table-scroll"><table><thead><tr><th>Date</th><th>Movement</th><th>Source</th><th class="numeric">Amount</th><th>From → to</th><th>Detail</th></tr></thead><tbody>${rows.map((m) => `<tr><td>${esc(m.date)}</td><td>${esc(m.type)}${m.component ? `<small class="secondary">${esc(m.component)}</small>` : ''}</td><td>${esc(m.source)}</td><td class="numeric">${money(m.amount)}</td><td>${esc(m.from || '')}${m.from ? ' → ' : ''}${esc(m.to || '')}</td><td>${esc(m.notes || m.reference || '—')}</td></tr>`).join('') || '<tr><td colspan="6">No movements at this as-at date.</td></tr>'}</tbody></table></div>`;
}
function ledgerBalance(prefix, at = asOf()) {
  const docs = fixture('Northstar Trading').concat(SESSION_JOURNALS).filter((j) => !at || j.date <= at);
  return round2(docs.reduce((n, j) => n + j.lines.filter((l) => String(l.account).startsWith(prefix)).reduce((m, l) => m + (Number(l.debit) || 0) - (Number(l.credit) || 0), 0), 0));
}
export const ASSET_REGISTER_COLUMNS = ['Asset code', 'Asset name', 'Asset group', 'Acquisition date', 'In-service date', 'Location', 'Useful life', 'Depreciation method', 'Depreciation rate', 'Original cost', 'Capitalised additions', 'Revaluation', 'Gross carrying amount', 'Accumulated depreciation — original cost', 'Accumulated depreciation — additions', 'Accumulated depreciation — revaluation', 'Total accumulated depreciation', 'Accumulated impairment', 'Net book value', 'Status'];
function registerColumns() {
  return [
    ['code', 'Asset code', (a, f) => esc(a.code), 'mono'],
    ['name', 'Asset name', (a) => esc(a.name)],
    ['category', 'Asset group', (a) => esc(cat(a.category).name)],
    ['date', 'Acquisition date', (a) => esc(a.date)],
    ['inService', 'In-service date', (a) => esc(a.inService || a.date)],
    ['location', 'Location', (a) => esc(a.location)],
    ['life', 'Useful life', (a) => `${Number(a.life || cat(a.category).life || 0)} years`],
    ['method', 'Depreciation method', (a) => esc(a.method || cat(a.category).method)],
    ['rate', 'Depreciation rate', (a) => `${Number(a.rate || cat(a.category).rate || 0)}% p.a.`, 'numeric'],
    ['original', 'Original cost', (a, f) => money(f.original), 'numeric'],
    ['additions', 'Capitalised additions', (a, f) => money(f.additions), 'numeric'],
    ['revaluation', 'Revaluation', (a, f) => money(f.revaluation), 'numeric'],
    ['gross', 'Gross carrying amount', (a, f) => money(f.gross), 'numeric'],
    ['depCost', 'Accumulated depreciation — original cost', (a, f) => money(f.components.cost), 'numeric'],
    ['depAdditions', 'Accumulated depreciation — additions', (a, f) => money(f.components.additions), 'numeric'],
    ['depRevaluation', 'Accumulated depreciation — revaluation', (a, f) => money(f.components.revaluation), 'numeric'],
    ['totalDep', 'Total accumulated depreciation', (a, f) => money(f.totalAccumulated), 'numeric'],
    ['impairment', 'Accumulated impairment', (a, f) => money(f.impairment), 'numeric'],
    ['carrying', 'Net book value', (a, f) => money(f.carrying), 'numeric'],
    ['status', 'Status', (a, f) => badge(f.status, f.status === 'disposed' ? 'warn' : 'good')],
  ];
}
const OPTIONAL_COLUMNS = [
  ['supplier', 'Supplier', (a) => esc(a.supplier || '—')],
  ['document', 'Source document', (a) => esc(a.invoiceRef || '—')],
  ['custodian', 'Custodian', (a) => esc(a.custodian || '—')],
  ['serial', 'Serial number', (a) => esc(a.serial || '—')],
  ['residual', 'Residual value', (a) => money(a.residual || 0)],
  ['disposalDate', 'Disposal date', (a) => esc(a.disposedOn || '—')],
  ['proceeds', 'Disposal proceeds', (a) => a.proceeds ? money(a.proceeds) : '—'],
];
function selectableColumns() {
  const required = registerColumns();
  const mode = AS_VIEW.userSet ? AS_VIEW.mode : setting('assets', 'defaultView', 'basic');
  const base = mode === 'basic' ? required.filter(([key]) => BASIC_ASSET_COLUMNS.has(key)) : required;
  const optional = OPTIONAL_COLUMNS.filter(([key]) => AS_OPT.has(key));
  return base.slice(0, 9).concat(optional).concat(base.slice(9));
}
function filterBar() {
  return `<form class="filterbar" data-as-filter><label>Search<input type="search" name="q" value="${esc(F.q)}" placeholder="Code, asset, custodian"></label><label>Category<select name="category"><option value="">All categories</option>${ASSET_CATEGORIES.map((c) => `<option value="${esc(c.code)}" ${F.category === c.code ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label>Status<select name="status"><option value="">All states</option><option value="in use" ${F.status === 'in use' ? 'selected' : ''}>in use</option><option value="disposed" ${F.status === 'disposed' ? 'selected' : ''}>disposed</option></select></label><label>As at<input type="date" name="asof" value="${esc(asOf())}" data-as-at></label><button class="button" type="button" data-as-reset>Reset</button></form>`;
}
function columnChooser() {
  return `<details class="review-controls"><summary>Columns (${selectableColumns().length} shown)</summary><div class="panel-body form-grid">${OPTIONAL_COLUMNS.map(([key, label]) => `<label class="check-inline"><input type="checkbox" data-as-col="${key}" ${AS_OPT.has(key) ? 'checked' : ''}> ${esc(label)}</label>`).join('')}</div></details>`;
}
function dashboard() {
  const live = ASSETS.filter((a) => financial(a).status !== 'disposed');
  const totals = live.reduce((t, a) => { const f = financial(a); t.cost = round2(t.cost + f.gross); t.accum = round2(t.accum + f.totalAccumulated + f.impairment); t.nbv = round2(t.nbv + f.carrying); t.charge = round2(t.charge + monthlyDepreciation(a)); return t; }, {cost: 0, accum: 0, nbv: 0, charge: 0});
  return `<div class="stats">${kpi('Net book value', money(totals.nbv), `${live.length} live assets at ${asOf()}`)}${kpi('Gross carrying amount', money(totals.cost), 'Original cost + additions + revaluation')}${kpi('Depreciation / impairment', money(totals.accum), 'Separate dated components')}${kpi('Monthly charge', money(totals.charge), 'Current methods')}</div>
    <section class="panel"><div class="panel-head"><h2>Assets</h2><div class="related">${badge('As at ' + asOf())}<button class="text-button" data-module="assets" data-tab="register">Open register ↗</button></div></div><div class="table-scroll"><table><thead><tr><th>Code</th><th>Asset</th><th>Category</th><th>Location</th><th class="numeric">Gross</th><th class="numeric">NBV</th><th>Status</th></tr></thead><tbody>${ASSETS.slice(0, 6).map((a) => { const f = financial(a); return `<tr class="row-link" data-as-edit="asset:${esc(a.code)}"><td class="mono">${esc(a.code)}</td><td>${esc(a.name)}</td><td>${esc(cat(a.category).name)}</td><td>${esc(a.location)}</td><td class="numeric">${money(f.gross)}</td><td class="numeric">${money(f.carrying)}</td><td>${badge(f.status, f.status === 'disposed' ? 'warn' : 'good')}</td></tr>`; }).join('')}</tbody></table></div></section>
    <section class="panel"><div class="panel-head"><h2>Recent movements</h2><span class="badge">${ASSET_MOVEMENTS.length}</span></div><div class="table-scroll"><table><thead><tr><th>Date</th><th>Asset</th><th>Type</th><th class="numeric">Amount</th><th>Source</th></tr></thead><tbody>${ASSET_MOVEMENTS.slice(-6).reverse().map((m) => `<tr><td>${esc(m.date)}</td><td class="mono">${esc(m.asset)}</td><td>${esc(m.type)}</td><td class="numeric">${money(m.amount)}</td><td>${esc(m.source)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function registerPage() {
  const at = asOf();
  const prepared = ASSETS.map((a) => ({a, f: financial(a, at)})).filter(({a, f}) => hit(a.code, a.name, a.custodian, a.location, cat(a.category).name) && (!F.category || a.category === F.category) && (!F.status || f.status === F.status));
  const sortValue = ({a, f}, key) => {
    if (['original', 'additions', 'revaluation', 'gross', 'impairment', 'carrying'].includes(key)) return Number(f[key]);
    if (key === 'totalDep') return Number(f.totalAccumulated);
    if (['depCost', 'depAdditions', 'depRevaluation'].includes(key)) return Number(f.components[key.replace('dep', '').toLowerCase()]);
    if (key === 'category') return cat(a.category).name;
    if (key === 'status') return f.status;
    if (key === 'life' || key === 'rate') return Number(a[key] || cat(a.category)[key] || 0);
    return a[key] ?? '';
  };
  const rows = prepared.slice().sort((x, y) => {
    const a = sortValue(x, AS_SORT.key), b = sortValue(y, AS_SORT.key);
    const direction = AS_SORT.dir === 'desc' ? -1 : 1;
    if (typeof a === 'number' && typeof b === 'number') return (a - b) * direction;
    return String(a).localeCompare(String(b), undefined, {numeric: true}) * direction;
  });
  const pages = Math.max(1, Math.ceil(rows.length / AS_PAGE_SIZE));
  const page = Math.min(Math.max(1, AS_PAGE), pages);
  const pageStart = (page - 1) * AS_PAGE_SIZE;
  const pageRows = rows.slice(pageStart, pageStart + AS_PAGE_SIZE);
  const pager = `<div class="table-footer"><span>Showing ${rows.length ? pageStart + 1 : 0}–${Math.min(pageStart + AS_PAGE_SIZE, rows.length)} of ${rows.length} assets · page ${page} of ${pages}</span><div class="related">${page > 1 ? '<button type="button" class="button" data-as-page="prev">Previous</button>' : ''}${page < pages ? '<button type="button" class="button" data-as-page="next">Next</button>' : ''}</div></div>`;
  const columns = selectableColumns();
  const assetCustom = customFieldColumns('Asset');
  const viewMode = AS_VIEW.userSet ? AS_VIEW.mode : setting('assets', 'defaultView', 'basic');
  const totals = rows.reduce((t, {f}) => {
    t.original = round2(t.original + f.original); t.additions = round2(t.additions + f.additions); t.revaluation = round2(t.revaluation + f.revaluation);
    t.gross = round2(t.gross + f.gross); t.depCost = round2(t.depCost + f.components.cost); t.depAdditions = round2(t.depAdditions + f.components.additions);
    t.depRevaluation = round2(t.depRevaluation + f.components.revaluation); t.totalDep = round2(t.totalDep + f.totalAccumulated); t.impairment = round2(t.impairment + f.impairment); t.carrying = round2(t.carrying + f.carrying);
    return t;
  }, {original: 0, additions: 0, revaluation: 0, gross: 0, depCost: 0, depAdditions: 0, depRevaluation: 0, totalDep: 0, impairment: 0, carrying: 0});
  const ledgerCost = ledgerBalance('105', at), ledgerAccum = round2(-ledgerBalance('106', at) - ledgerBalance('107', at));
  const costDiff = round2(ledgerCost - totals.gross), accumDiff = round2(ledgerAccum - totals.totalDep - totals.impairment);
  return filterBar() + `<section class="panel"><div class="panel-head"><h2>Asset register</h2><div class="related"><span class="badge">${rows.length} assets</span>${badge('As at ' + at)}${badge(viewMode === 'basic' ? 'Basic view' : 'Comprehensive view')}${exportBtn}</div></div>
    <div class="related" role="group" aria-label="Asset register columns"><button type="button" class="button" data-as-view="basic" aria-pressed="${viewMode === 'basic'}">Basic</button><button type="button" class="button" data-as-view="comprehensive" aria-pressed="${viewMode === 'comprehensive'}">Comprehensive</button></div>
    ${columnChooser()}
    <div class="table-scroll" data-hscroll><table class="asset-register"><thead><tr>${columns.map(([key, label, , kind]) => `<th class="${kind === 'numeric' ? 'numeric' : ''}"><button type="button" class="text-button" data-as-sort="${key}" title="Sort by ${esc(label)}">${esc(label)}${AS_SORT.key === key ? (AS_SORT.dir === 'asc' ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}${assetCustom.map(({label}) => `<th>${esc(label)}</th>`).join('')}</tr></thead><tbody>${pageRows.map(({a, f}) => `<tr class="row-link" data-as-edit="asset:${esc(a.code)}">${columns.map(([key, , get, kind]) => { let value; if (key === 'totalDep') value = money(f.totalAccumulated); else if (['original', 'additions', 'revaluation', 'gross', 'impairment', 'carrying'].includes(key)) value = money(f[key]); else if (['depCost', 'depAdditions', 'depRevaluation'].includes(key)) value = money(f.components[key.replace('dep', '').toLowerCase()]); else value = get(a, f); return `<td class="${kind === 'numeric' ? 'numeric' : ''}">${value}</td>`; }).join('')}${assetCustom.map(({field}) => `<td>${customFieldCell(a, field)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${columns.length + assetCustom.length}">No assets match these filters.</td></tr>`}</tbody>
    <tfoot><tr><td colspan="9">Grand total</td>${columns.slice(9).map(([key]) => { const value = {original: totals.original, additions: totals.additions, revaluation: totals.revaluation, gross: totals.gross, depCost: totals.depCost, depAdditions: totals.depAdditions, depRevaluation: totals.depRevaluation, totalDep: totals.totalDep, impairment: totals.impairment, carrying: totals.carrying}[key]; return `<td class="numeric">${value === undefined ? '' : money(value)}</td>`; }).join('')}<td colspan="${assetCustom.length}"></td></tr></tfoot></table></div>
    ${pager}<div class="table-footer">Original cost is preserved independently. Additions are capitalised expenditure; revaluation is a separate net movement; accumulated depreciation is split by original cost, additions and revaluation; impairment is separate. Carrying amount = gross carrying amount − total accumulated depreciation − accumulated impairment.</div>
    <div class="panel-body"><div class="silent-chips"><span class="badge ${Math.abs(costDiff) < 0.01 ? 'good' : 'warn'}">Register gross ${money(totals.gross)} · ledger ${money(ledgerCost)} · difference ${money(costDiff)}</span><span class="badge ${Math.abs(accumDiff) < 0.01 ? 'good' : 'warn'}">Register depreciation + impairment ${money(round2(totals.totalDep + totals.impairment))} · ledger ${money(ledgerAccum)} · difference ${money(accumDiff)}</span></div><p class="form-note">A difference is explicitly identified, not forced to zero: register-only opening assets and linked or register-only movements remain reconciling items until their accounting entries are recorded.</p></div></section>`;
}
const exportBtn = '<button class="button" data-export-table>Export CSV</button>';
function categoriesPage() {
  return `<section class="panel"><div class="panel-head"><h2>Categories</h2><div class="related"><span class="badge">${ASSET_CATEGORIES.length}</span>${exportBtn}</div></div><div class="table-scroll"><table><thead><tr><th>Code</th><th>Category</th><th>Method</th><th class="numeric">Rate p.a.</th><th class="numeric">Life years</th><th>Asset account</th><th>Accumulated account</th><th>Expense account</th></tr></thead><tbody>${ASSET_CATEGORIES.map((c) => `<tr class="row-link" data-as-edit="category:${esc(c.code)}"><td class="mono">${esc(c.code)}</td><td>${esc(c.name)}</td><td>${esc(c.method)}</td><td class="numeric">${c.rate}%</td><td class="numeric">${c.life}</td><td class="mono">${esc(c.assetAccount)}</td><td class="mono">${esc(c.depAccount)}</td><td class="mono">${esc(c.expenseAccount)}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Category life is expressed in years and the rate is annual. Asset life may override the category; seven years is shown as seven years, never seven months.</div></section>`;
}
function acquisitionsPage() {
  return `<section class="panel"><div class="panel-head"><h2>Acquisitions &amp; capital expenditure</h2><div class="related"><span class="badge">${ASSETS.length} assets</span>${exportBtn}<button class="button" data-as-new="capex">Add expenditure</button><button class="button" data-as-new="borrow">Capitalise borrowing cost</button></div></div><div class="table-scroll"><table><thead><tr><th>Date</th><th>Asset</th><th>Category</th><th>Supplier</th><th>Document</th><th class="numeric">Original cost</th><th class="numeric">Additions</th><th>Status</th></tr></thead><tbody>${ASSETS.slice().sort((a, b) => b.date.localeCompare(a.date)).map((a) => { const f = financial(a); return `<tr class="row-link" data-as-edit="asset:${esc(a.code)}"><td>${a.date}</td><td>${esc(a.name)}</td><td>${esc(cat(a.category).name)}</td><td>${esc(a.supplier || '—')}</td><td class="mono">${esc(a.invoiceRef || '—')}</td><td class="numeric">${money(f.original)}</td><td class="numeric">${money(f.additions)}</td><td>${badge(f.status, f.status === 'disposed' ? 'warn' : 'good')}</td></tr>`; }).join('')}</tbody></table></div><div class="table-footer">Acquisition, subsequent expenditure and opening import are distinct movements. A register-only movement is flagged for reconciliation; generated accounting links are kept by movement reference.</div></section>`;
}
function depreciationPage() {
  const at = asOf();
  const rows = ASSETS.filter((a) => financial(a, at).status !== 'disposed').map((a) => ({...a, charge: monthlyDepreciationForPeriod(a, at), full: monthlyDepreciation(a)}));
  return `<section class="panel"><div class="panel-head"><h2>Depreciation</h2><div class="related"><span class="badge">${DEP_RUNS.length} run${DEP_RUNS.length === 1 ? "" : "s"}</span>${exportBtn}<button class="button primary" data-as-new="depreciation">Run depreciation</button></div></div><div class="table-scroll"><table class="dep-register"><thead><tr><th>Asset</th><th>Method</th><th class="numeric">Rate</th><th class="numeric">Life</th><th class="numeric">Original cost</th><th class="numeric">Additions</th><th class="numeric">Revaluation</th><th class="numeric">Accumulated</th><th class="numeric">Impairment</th><th class="numeric">NBV</th><th class="numeric">Period charge</th></tr></thead><tbody>${rows.map((a) => { const f = financial(a, at); return `<tr><td class="mono">${esc(a.code)} · ${esc(a.name)}</td><td>${esc(a.method || cat(a.category).method)}</td><td class="numeric">${a.rate || cat(a.category).rate}%</td><td class="numeric">${a.life || cat(a.category).life} years</td><td class="numeric">${money(f.original)}</td><td class="numeric">${money(f.additions)}</td><td class="numeric">${money(f.revaluation)}</td><td class="numeric">${money(f.totalAccumulated)}</td><td class="numeric">${money(f.impairment)}</td><td class="numeric">${money(f.carrying)}</td><td class="numeric">${money(a.charge)}</td></tr>`; }).join('')}</tbody><tfoot><tr><td colspan="10">Period charge at ${esc(at)}</td><td class="numeric">${money(rows.reduce((n, a) => n + a.charge, 0))}</td></tr></tfoot></table></div><div class="panel-body"><p class="form-note">A run is tied to one accounting period and one period-end date. Running the same period with a different date cannot duplicate the charge. Charge is prorated from the in-service date and never takes carrying below residual.</p></div></section>`;
}
function impairmentPage() {
  const rows = ASSET_MOVEMENTS.filter((m) => ['impairment', 'revaluation'].includes(m.type)).slice().reverse();
  return `<section class="panel"><div class="panel-head"><h2>Impairment &amp; revaluation</h2><div class="related"><span class="badge">${rows.length} movements</span>${exportBtn}<button class="button" data-as-new="impair">Record movement</button></div></div><div class="table-scroll"><table><thead><tr><th>Date</th><th>Asset</th><th>Type</th><th class="numeric">Amount</th><th>Reason</th></tr></thead><tbody>${rows.map((m) => `<tr class="row-link" data-as-edit="asset:${esc(m.asset)}"><td>${esc(m.date)}</td><td class="mono">${esc(m.asset)}</td><td>${esc(m.type)}</td><td class="numeric">${money(m.amount)}</td><td>${esc(m.notes || '—')}</td></tr>`).join('') || '<tr><td colspan="5">No impairment or revaluation movements.</td></tr>'}</tbody></table></div><div class="panel-body"><p class="form-note">Impairment and revaluation are separate dated movements, not adjustments to accumulated depreciation or original cost.</p></div></section>`;
}
function transfersPage() {
  const rows = ASSET_MOVEMENTS.filter((m) => m.type === 'transfer').slice().reverse();
  return `<section class="panel"><div class="panel-head"><h2>Transfers</h2><div class="related"><span class="badge">${rows.length}</span>${exportBtn}<button class="button" data-as-new="transfer">Transfer asset</button></div></div><div class="table-scroll"><table><thead><tr><th>Date</th><th>Asset</th><th>From</th><th>To</th><th>Reason</th></tr></thead><tbody>${rows.map((m) => `<tr class="row-link" data-as-edit="asset:${esc(m.asset)}"><td>${esc(m.date)}</td><td class="mono">${esc(m.asset)}</td><td>${esc(m.from)}</td><td>${esc(m.to)}</td><td>${esc(m.notes || '—')}</td></tr>`).join('') || '<tr><td colspan="5">No transfers.</td></tr>'}</tbody></table></div><div class="panel-body"><p class="form-note">Custody and location changes do not create accounting entries.</p></div></section>`;
}
function disposalsPage() {
  const rows = ASSETS.filter((a) => a.status === 'disposed');
  return `<section class="panel"><div class="panel-head"><h2>Disposals</h2><div class="related"><span class="badge">${rows.length}</span>${exportBtn}<button class="button" data-as-new="dispose">Dispose asset</button></div></div><div class="table-scroll"><table><thead><tr><th>Asset</th><th>Date</th><th class="numeric">Proceeds</th><th class="numeric">Carrying</th><th class="numeric">Gain / loss</th></tr></thead><tbody>${rows.map((a) => { const d = ASSET_MOVEMENTS.filter((m) => m.asset === a.code && m.type === 'disposal').at(-1); return `<tr class="row-link" data-as-edit="asset:${esc(a.code)}"><td class="mono">${esc(a.code)} · ${esc(a.name)}</td><td>${esc(a.disposedOn || '')}</td><td class="numeric">${money(a.proceeds || 0)}</td><td class="numeric">${money(d?.carrying || 0)}</td><td class="numeric">${money((a.proceeds || 0) - (d?.carrying || 0))}</td></tr>`; }).join('') || '<tr><td colspan="5">No disposals.</td></tr>'}</tbody></table></div></section>`;
}
function openingPage() {
  const imported = ASSETS.filter((a) => a.openingImported);
  return `<section class="panel"><div class="panel-head"><h2>Opening asset migration</h2><div class="related"><span class="badge">Register only</span><span class="badge">${imported.length} imported</span><button class="button primary" data-module="import" data-tab="new">Open Import</button></div></div>
    <div class="table-scroll"><table><thead><tr><th>Asset</th><th>In service</th><th class="numeric">Original cost</th><th class="numeric">Opening depreciation</th><th class="numeric">Revaluation</th><th class="numeric">Impairment</th><th class="numeric">Carrying</th><th>Source</th></tr></thead><tbody>${ASSETS.map((a) => { const f = financial(a); return `<tr class="row-link" data-as-edit="asset:${esc(a.code)}"><td class="mono">${esc(a.code)} · ${esc(a.name)}</td><td>${esc(a.inService || a.date)}</td><td class="numeric">${money(f.original)}</td><td class="numeric">${money(f.components.cost)}</td><td class="numeric">${money(f.revaluation)}</td><td class="numeric">${money(f.impairment)}</td><td class="numeric">${money(f.carrying)}</td><td>${a.openingImported ? badge('Opening import', 'warn') : badge('Opening register')}</td></tr>`; }).join('')}</tbody></table></div>
    <div class="panel-body"><div class="section-title">Import one opening asset</div><p class="form-note">Use this when the opening general-ledger balance already includes the asset. No journal is generated. The imported cost, depreciation, revaluation and impairment stay as separate movements for reconciliation. The centralized Import module can import a validated batch and optionally post the corresponding opening entries.</p></div>
    <form data-as-form="opening" class="panel-body form-grid"><label>Code<input name="code" required maxlength="20" placeholder="AST-020"></label><label>Name<input name="name" required maxlength="70"></label><label>Category<select name="category">${ASSET_CATEGORIES.map((c) => `<option value="${esc(c.code)}">${esc(c.name)}</option>`).join('')}</select></label><label>In service<input name="inService" type="date" value="2026-07-01" required></label><label>Location<select name="location">${LOCATIONS.map((l) => `<option value="${esc(l.code)}">${esc(l.name)}</option>`).join('')}</select></label><label>Custodian<input name="custodian" maxlength="60"></label><label>Opening cost<input name="cost" inputmode="decimal" required></label><label>Opening accumulated depreciation<input name="accum" inputmode="decimal" value="0"></label><label>Opening revaluation<input name="revaluation" inputmode="decimal" value="0"></label><label>Opening impairment<input name="impairment" inputmode="decimal" value="0"></label><label>Useful life (years)<input name="life" inputmode="numeric" value="7"></label><label>Method<select name="method"><option>straight line</option><option>reducing balance</option></select></label><label>Rate % p.a.<input name="rate" inputmode="decimal" value="15"></label><label>Residual<input name="residual" inputmode="decimal" value="0"></label><div class="related"><button class="button primary">Import register-only</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form>
    <div class="panel-body"><p class="form-note">Seven years means 84 monthly periods. At a 15% annual rate the straight-line monthly charge is based on cost less residual; the life and rate are retained as the asset assumptions.</p></div></section>`;
}

/* ------------------------------------------------------------ asset detail */
const DETAIL_TABS = [['overview', 'Overview'], ['acquisition', 'Acquisition and capitalization'], ['depreciation', 'Depreciation'], ['revaluation', 'Revaluation and impairment'], ['transfers', 'Transfers and custody'], ['accounting', 'Accounting entries'], ['evidence', 'Evidence and history']];
function detailFinancial(f) {
  return `<div class="record-summary"><div><small>Original cost</small>${money(f.original)}</div><div><small>Capitalised additions</small>${money(f.additions)}</div><div><small>Revaluation</small>${money(f.revaluation)}</div><div><small>Gross carrying amount</small>${money(f.gross)}</div><div><small>Depreciation — original cost</small>${money(f.components.cost)}</div><div><small>Depreciation — additions</small>${money(f.components.additions)}</div><div><small>Depreciation — revaluation</small>${money(f.components.revaluation)}</div><div><small>Total accumulated depreciation</small>${money(f.totalAccumulated)}</div><div><small>Accumulated impairment</small>${money(f.impairment)}</div><div><small>Net book value</small><strong>${money(f.carrying)}</strong></div></div>`;
}
function assetDetail(code) {
  const a = asset(code);
  if (!a.code) return `<section class="panel"><div class="panel-body"><p>Asset not found.</p><div class="related"><button class="button" data-action="back-register">Back</button></div></div></section>`;
  const at = asOf();
  const f = financial(a, at);
  const tab = DETAIL_TABS.some(([id]) => id === AS_TAB) ? AS_TAB : 'overview';
  const movements = (types) => assetMovements(a).filter((m) => m.date <= at && (!types || types.includes(m.type))).slice().sort((x, y) => x.date.localeCompare(y.date));
  const rowTable = (rows, columns) => `<div class="table-scroll"><table><thead><tr>${columns.map(([label, , kind]) => `<th class="${kind === 'numeric' ? 'numeric' : ''}">${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows.map((m) => `<tr>${columns.map(([, get, kind]) => `<td class="${kind === 'numeric' ? 'numeric' : ''}">${get(m)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${columns.length}">No movements in this section.</td></tr>`}</tbody></table></div>`;
  const journals = SESSION_JOURNALS.filter((j) => assetMovements(a).some((m) => j.reference === m.id) || String(j.narrative || '').includes(a.name));
  let body = '';
  if (tab === 'overview') {
    const rate = Number(a.rate || cat(a.category).rate || 0), life = Number(a.life || cat(a.category).life || 0);
    body = `<div class="panel-body">${detailFinancial(f)}</div><div class="panel-body"><div class="form-grid"><label>Asset group<input value="${esc(cat(a.category).name)}" readonly></label><label>Acquisition date<input value="${esc(a.date)}" readonly></label><label>In-service date<input value="${esc(a.inService || a.date)}" readonly></label><label>Location<input value="${esc(a.location)}" readonly></label><label>Custodian<input value="${esc(a.custodian || '')}" readonly></label><label>Useful life<input value="${life} years (${life * 12} months)" readonly></label><label>Method<input value="${esc(a.method || cat(a.category).method)}" readonly></label><label>Depreciation rate<input value="${rate}% per year" readonly></label><label>Residual value<input value="${money(a.residual || 0)}" readonly></label><label>Status<input value="${esc(f.status)}" readonly></label></div>${customFieldSummary('Asset', a)}</div><div class="panel-body"><p class="form-note">Life is held in years and converted to months for depreciation. A seven-year asset is 84 monthly periods; it is never shown as seven months.</p></div>`;
  } else if (tab === 'acquisition') {
    body = `<div class="panel-body">${detailFinancial(f)}</div>${rowTable(movements(['acquisition', 'addition']), [['Date', (m) => esc(m.date)], ['Movement', (m) => esc(m.type)], ['Source', (m) => esc(m.source)], ['Reference', (m) => esc(m.reference || '—')], ['Amount', (m) => money(m.amount), 'numeric']])}<div class="panel-body"><div class="related"><button class="button" data-as-new="capex">Add capital expenditure</button></div><p class="form-note">Original acquisition cost and subsequent additions stay separate. Register-only additions are reconciling items until their accounting entry is linked or recorded.</p></div>`;
  } else if (tab === 'depreciation') {
    const schedule = `<div class="table-scroll"><table><thead><tr><th>Component</th><th class="numeric">Accumulated</th></tr></thead><tbody><tr><td>Original cost</td><td class="numeric">${money(f.components.cost)}</td></tr><tr><td>Capitalised additions</td><td class="numeric">${money(f.components.additions)}</td></tr><tr><td>Revaluation</td><td class="numeric">${money(f.components.revaluation)}</td></tr><tfoot><tr><td>Total accumulated depreciation</td><td class="numeric"><strong>${money(f.totalAccumulated)}</strong></td></tr></tfoot></tbody></table></div>`;
    body = `<div class="panel-body">${detailFinancial(f)}</div><div class="panel-body">${schedule}</div>${rowTable(movements(['depreciation', 'opening depreciation']), [['Date', (m) => esc(m.date)], ['Component', (m) => esc(m.component || 'cost')], ['Source', (m) => esc(m.source)], ['Amount', (m) => money(m.amount), 'numeric']])}<div class="panel-body"><div class="related"><button class="button" data-as-new="depreciation">Run depreciation</button></div><p class="form-note">One charge per accounting period. The charge considers the in-service date, additions, revaluation, impairment and residual, and is split across the cost components.</p></div>`;
  } else if (tab === 'revaluation') {
    body = `<div class="panel-body">${detailFinancial(f)}</div>${rowTable(movements(['impairment', 'impairment reversal', 'revaluation']), [['Date', (m) => esc(m.date)], ['Movement', (m) => esc(m.type)], ['Amount', (m) => money(m.amount), 'numeric'], ['Reason', (m) => esc(m.notes || '—')]])}<div class="panel-body"><div class="related"><button class="button" data-as-new="impair">Record impairment or revaluation</button></div><p class="form-note">Impairment, reversal and revaluation are separate movements. A revaluation decrease first reverses a prior surplus before any loss is recognised.</p></div>`;
  } else if (tab === 'transfers') {
    body = `${rowTable(movements(['transfer']), [['Date', (m) => esc(m.date)], ['From', (m) => esc(m.from || '—')], ['To', (m) => esc(m.to || '—')], ['Reason', (m) => esc(m.notes || '—')]])}<div class="panel-body"><div class="related"><button class="button" data-as-new="transfer">Transfer or change custody</button></div><p class="form-note">Location and custodian changes are operational and do not create a journal.</p></div>`;
  } else if (tab === 'accounting') {
    body = journals.length ? `<div class="table-scroll"><table><thead><tr><th>Journal</th><th>Date</th><th>Narrative</th><th>Account</th><th class="numeric">Debit</th><th class="numeric">Credit</th></tr></thead><tbody>${journals.flatMap((j) => j.lines.map((l) => `<tr><td class="mono">${esc(j.id)}</td><td>${esc(j.date)}</td><td>${esc(j.narrative)}</td><td class="mono">${esc(l.account)}</td><td class="numeric">${money(l.debit)}</td><td class="numeric">${money(l.credit)}</td></tr>`)).join('')}</tbody></table></div>` : '<div class="panel-body"><p>No session journal is linked to this asset. Opening-register and register-only movements remain identifiable until reconciled.</p></div>';
  } else {
    body = `${history(a, at)}<div class="panel-body"><div class="record-summary"><div><small>Supplier</small>${esc(a.supplier || '—')}</div><div><small>Source document</small>${esc(a.invoiceRef || '—')}</div><div><small>Serial</small>${esc(a.serial || '—')}</div><div><small>Condition</small>${esc(a.condition || '—')}</div><div><small>Notes</small>${esc(a.notes || '—')}</div></div><p class="form-note">Every movement retains its source and reference. Posted history is not edited; corrections are separate movements.</p></div>`;
  }
  return `<section class="panel"><div class="panel-head"><h2>${esc(a.code)} · ${esc(a.name)}</h2><div class="related">${badge(f.status, f.status === 'disposed' ? 'warn' : 'good')}${badge('As at ' + at)}<button type="button" class="button" data-as-print-doc>Print</button><button class="button" data-as-edit="asset-edit:${esc(a.code)}">Edit asset</button></div></div>
    <div class="tabs" role="tablist" aria-label="Asset detail">${DETAIL_TABS.map(([id, label]) => `<button type="button" role="tab" aria-selected="${tab === id}" data-as-detail-tab="${id}">${esc(label)}</button>`).join('')}</div>
    ${body}</section>`;
}

export function view(tab) {
  if (tab === 'register') return registerPage();
  if (tab === 'categories') return categoriesPage();
  if (tab === 'acquisitions') return acquisitionsPage();
  if (tab === 'depreciation') return depreciationPage();
  if (tab === 'impairment') return impairmentPage();
  if (tab === 'transfers') return transfersPage();
  if (tab === 'disposals') return disposalsPage();
  if (tab === 'opening') return openingPage();
  return dashboard();
}

export function editor(form, code) {
  if (form === 'asset' && code) return assetDetail(code);
  if (form === 'asset' || form === 'asset-edit') {
    const found = code ? ASSETS.find((x) => x.code === code) : null;
    if (code && !found) return `<section class="panel"><div class="panel-body"><p>Asset not found.</p><div class="related"><button class="button" data-action="back-register">Back</button></div></div></section>`;
    const a = found || {code: '', name: '', category: 'CAT-FF', location: 'HQ', custodian: '', date: BUSINESS_TODAY, inService: BUSINESS_TODAY, cost: 0, residual: 0, life: setting('assets', 'defaultLife', 7), method: setting('assets', 'defaultMethod', 'straight line'), rate: 15, status: 'in use'};
    return `<section class="panel"><div class="panel-head"><h2>${esc(a.code ? a.code + ' · ' + a.name : 'New asset')}</h2><span class="badge">${a.code ? 'Edit identification and assumptions' : 'Capitalise'}</span></div><form data-as-form="asset" data-form-def="Asset" class="panel-body form-grid"><input type="hidden" name="editingCode" value="${esc(a.code || '')}"><label>Code<input name="code" required value="${esc(a.code || '')}" ${a.code ? 'readonly' : ''}></label><label>Name<input name="name" required value="${esc(a.name || '')}"></label><label>Serial/tag<input name="serial" value="${esc(a.serial || '')}"></label><label>Supplier<input name="supplier" value="${esc(a.supplier || '')}"></label><label>Purchase document<input name="invoiceRef" value="${esc(a.invoiceRef || '')}"></label><label>Category<select name="category">${ASSET_CATEGORIES.map((c) => `<option value="${esc(c.code)}" ${c.code === a.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label>Location<select name="location">${LOCATIONS.map((l) => `<option value="${esc(l.code)}" ${l.code === a.location ? 'selected' : ''}>${esc(l.code)} · ${esc(l.name)}</option>`).join('')}</select></label><label>Custodian<input name="custodian" value="${esc(a.custodian || '')}"></label><label>Acquisition date<input name="date" type="date" value="${a.date}" required ${a.code ? 'readonly' : ''}></label><label>In service<input name="inService" type="date" value="${a.inService || a.date}" required></label><label>Useful life (years)<input name="life" inputmode="numeric" value="${a.life || setting('assets', 'defaultLife', 7)}"></label><label>Method<select name="method"><option ${(a.method || setting('assets', 'defaultMethod', 'straight line')) === 'straight line' ? 'selected' : ''}>straight line</option><option ${(a.method || setting('assets', 'defaultMethod', 'straight line')) === 'reducing balance' ? 'selected' : ''}>reducing balance</option></select></label><label>Rate % p.a.<input name="rate" inputmode="decimal" value="${a.rate || 15}"></label><label>Residual<input name="residual" inputmode="decimal" value="${a.residual || 0}"></label>${!a.code ? `<label>Cost<input name="cost" inputmode="decimal" value="0" required></label><label>Opening accumulated depreciation<input name="openingAccum" inputmode="decimal" value="0"></label><label>Accounting<select name="registerOnly"><option value="no">Generate a journal for this acquisition</option><option value="yes">Register only — opening or already recorded</option></select></label><label>Settlement account<select name="settleAccount">${settlementOptions()}</select></label><label>Settlement party / reference<input name="settleParty" maxlength="80" placeholder="Supplier, owner or bank reference"></label>` : `<label>Original cost<input readonly value="${money(assetOriginalCost(a))}"></label><label>Capitalised additions<input readonly value="${money(assetAdditions(a))}"></label><label>Net book value<input readonly value="${money(financial(a).carrying)}"></label>`}<label>Condition<select name="condition"><option ${a.condition !== 'needs repair' ? 'selected' : ''}>good</option><option ${a.condition === 'needs repair' ? 'selected' : ''}>needs repair</option></select></label><label class="wide">Notes<textarea name="notes" maxlength="300">${esc(a.notes || '')}</textarea></label>${customFieldInputs('Asset', a)}<div class="related"><button class="button primary">Save asset</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form><div class="panel-body"><p class="form-note">Life is in years and the rate is annual. Changing assumptions affects future depreciation only; posted charges are retained.</p></div>${a.code ? history(a) : ''}</section>`;
  }
  if (form === 'category') { const c = code ? cat(code) : {code: '', name: '', method: 'straight line', rate: 15, life: 7, assetAccount: '', depAccount: '', expenseAccount: ''}; return `<section class="panel"><div class="panel-head"><h2>${esc(c.code || 'New category')}</h2></div><form data-as-form="category" class="panel-body form-grid"><input type="hidden" name="editingCode" value="${esc(c.code || '')}"><label>Code<input name="code" required value="${esc(c.code || '')}" ${c.code ? 'readonly' : ''}></label><label>Name<input name="name" required value="${esc(c.name || '')}"></label><label>Method<select name="method"><option ${c.method === 'straight line' ? 'selected' : ''}>straight line</option><option ${c.method === 'reducing balance' ? 'selected' : ''}>reducing balance</option></select></label><label>Rate % p.a.<input name="rate" inputmode="decimal" value="${c.rate}"></label><label>Useful life (years)<input name="life" inputmode="numeric" value="${c.life}"></label><label>Asset account<select name="assetAccount">${accountOptions('asset', c.assetAccount)}</select></label><label>Depreciation account<select name="depAccount">${accountOptions('asset', c.depAccount)}</select></label><label>Impairment account<select name="impairAccount">${accountOptions('asset', c.impairAccount || '107001')}</select></label><label>Expense account<select name="expenseAccount">${accountOptions('expense', c.expenseAccount)}</select></label><div class="related"><button class="button primary">Save</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form></section>`; }
  if (form === 'capex') return `<section class="panel"><div class="panel-head"><h2>Add capital expenditure</h2></div><form data-as-form="capex" class="panel-body form-grid"><label>Asset<select name="asset">${ASSETS.filter((a) => a.status !== 'disposed').map((a) => `<option value="${esc(a.code)}">${esc(a.code)} · ${esc(a.name)}</option>`).join('')}</select></label><label>Date<input name="date" type="date" value="${BUSINESS_TODAY}" required></label><label>Amount<input name="amount" inputmode="decimal" required></label><label>Source document<input name="reference" placeholder="Invoice, journal or contract"></label><label class="wide">Reason<input name="reason" required placeholder="Improvement, installation, qualifying cost"></label><label>Accounting treatment<select name="treatment"><option value="journal">Generate a journal</option><option value="linked">Link an existing entry — no duplicate</option><option value="register">Register only — already recorded elsewhere</option></select></label><label>Settlement account<select name="settleAccount">${settlementOptions()}</select></label><label>Settlement party / reference<input name="settleParty" maxlength="80"></label><div class="related"><button class="button primary">Capitalise expenditure</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form><div class="panel-body"><p class="form-note">Linked and register-only expenditure retain the source reference and are flagged for reconciliation; they do not generate a second journal.</p></div></section>`;
  if (form === 'borrow') return `<section class="panel"><div class="panel-head"><h2>Capitalise borrowing cost</h2><span class="badge">Qualifying asset cost</span></div><form data-as-form="borrow" class="panel-body form-grid"><label>Asset<select name="asset">${ASSETS.filter((a) => a.status !== 'disposed').map((a) => `<option value="${esc(a.code)}">${esc(a.code)} · ${esc(a.name)}</option>`).join('')}</select></label><label>Date<input name="date" type="date" value="${BUSINESS_TODAY}" required></label><label>Amount<input name="amount" inputmode="decimal" required></label><label>Borrowing cost account<select name="sourceAccount">${chart.filter((a) => a.active !== false && ['liability', 'expense'].includes(a.type)).map((a) => `<option value="${esc(a.code)}">${esc(a.code)} · ${esc(a.name)}</option>`).join('')}</select></label><label>Loan / source reference<input name="reference" required maxlength="80" placeholder="Loan, interest or finance cost reference"></label><label>Accounting treatment<select name="treatment"><option value="journal">Generate a journal</option><option value="linked">Link an existing entry — no duplicate</option><option value="register">Register only — already recorded elsewhere</option></select></label><label class="wide">Reason<input name="reason" required placeholder="Directly attributable borrowing cost"></label><div class="related"><button class="button primary">Capitalise borrowing cost</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form><div class="panel-body"><p class="form-note">The source reference is mandatory. The selected borrowing-cost account is credited only by a generated journal; linked and register-only movements never create a duplicate entry.</p></div></section>`;
  if (form === 'depreciation') return `<section class="panel"><div class="panel-head"><h2>Run depreciation</h2><span class="badge">One run per period</span></div><form data-as-form="depreciation" class="panel-body form-grid"><label>Period end<input name="date" type="date" value="${BUSINESS_TODAY}" required></label><label>Description<input name="reference" value="Monthly depreciation"></label><div class="related"><button class="button primary">Post depreciation movements</button><button class="button" type="button" data-as-cancel>Cancel</button></div></form><div class="panel-body"><p class="form-note">The date must be the last day of the accounting period. The run creates one dated component movement per eligible live asset and refuses a second run for the same period, even with a different date.</p></div></section>`;
  if (form === 'impair') return `<section class="panel"><div class="panel-head"><h2>Impairment / revaluation</h2></div><form data-as-form="impair" class="panel-body form-grid"><label>Asset<select name="asset">${ASSETS.filter((a) => a.status !== 'disposed').map((a) => `<option value="${esc(a.code)}">${esc(a.code)} · ${esc(a.name)}</option>`).join('')}</select></label><label>Type<select name="type"><option value="impairment">Impairment loss</option><option value="impairment-reversal">Impairment reversal</option><option value="revaluation">Revaluation increase</option><option value="revaluation-down">Revaluation decrease</option></select></label><label>Amount<input name="amount" inputmode="decimal" required></label><label>Date<input name="date" type="date" value="${BUSINESS_TODAY}" required></label><label class="wide">Reason / evidence<input name="reason" required maxlength="160"></label><div class="related"><button class="button primary">Record movement</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form></section>`;
  if (form === 'transfer') return `<section class="panel"><div class="panel-head"><h2>Transfer asset</h2></div><form data-as-form="transfer" class="panel-body form-grid"><label>Asset<select name="asset">${ASSETS.filter((a) => a.status !== 'disposed').map((a) => `<option value="${esc(a.code)}">${esc(a.code)} · ${esc(a.name)}</option>`).join('')}</select></label><label>Date<input name="date" type="date" value="${BUSINESS_TODAY}"></label><label>Location<select name="location">${LOCATIONS.map((l) => `<option value="${esc(l.code)}">${esc(l.name)}</option>`).join('')}</select></label><label>Custodian<input name="custodian"></label><label class="wide">Reason<input name="reason" required></label><div class="related"><button class="button primary">Transfer</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form></section>`;
  if (form === 'dispose') return `<section class="panel"><div class="panel-head"><h2>Dispose asset</h2></div><form data-as-form="dispose" class="panel-body form-grid"><label>Asset<select name="asset">${ASSETS.filter((a) => a.status !== 'disposed').map((a) => `<option value="${esc(a.code)}">${esc(a.code)} · ${esc(a.name)} · carrying ${money(assetCarrying(a))}</option>`).join('')}</select></label><label>Date<input name="date" type="date" value="${BUSINESS_TODAY}" required></label><label>Proceeds<input name="proceeds" inputmode="decimal" value="0"></label><label>Buyer / reference<input name="reference" maxlength="80"></label><label>Proceeds account<select name="proceedsAccount">${settlementOptions()}</select></label><label>Receivable party (if not cash)<input name="proceedsParty" maxlength="80"></label><label class="wide">Reason<input name="reason" required></label><div class="related"><button class="button primary">Dispose</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form></section>`;
  return `<section class="panel"><div class="panel-body"><p>Choose an asset form.</p></div></section>`;
}
function accountOptions(kind, selected = '') { return chart.filter((a) => a.type === kind && a.active !== false).map((a) => `<option value="${esc(a.code)}" ${a.code === selected ? 'selected' : ''}>${a.code} · ${esc(a.name)}</option>`).join(''); }
export function periodEnd(date) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return false; const [y, m, d] = date.split('-').map(Number); return d === new Date(Date.UTC(y, m, 0)).getUTCDate(); }
export function depreciationRunProblem(date, runs = []) {
  if (!periodEnd(date)) return 'Choose the last day of the accounting period for depreciation.';
  const period = date.slice(0, 7);
  if (runs.some((r) => r.period === period)) return `Depreciation has already been run for ${period}; a different date cannot duplicate the charge.`;
  return '';
}
function chargedInPeriod(code, period) { return ASSET_MOVEMENTS.some((m) => m.asset === code && m.source === 'Depreciation run' && ['depreciation', 'opening depreciation'].includes(m.type) && m.date.slice(0, 7) === period); }

export function bind(render, notify, navigate, dirty) {
  document.querySelectorAll('[data-as-filter]').forEach((form) => { form.querySelector('[name="q"]')?.addEventListener('input', (ev) => { F.q = ev.target.value; render(); }); form.querySelector('[name="category"]')?.addEventListener('change', (ev) => { F.category = ev.target.value; render(); }); form.querySelector('[name="status"]')?.addEventListener('change', (ev) => { F.status = ev.target.value; render(); }); });
  document.querySelector('[data-as-at]')?.addEventListener('change', (ev) => { AS_AT.value = ev.target.value || BUSINESS_TODAY; render(); });
  document.querySelector('[data-as-reset]')?.addEventListener('click', () => { F.q = ''; F.category = ''; F.status = ''; AS_AT.value = BUSINESS_TODAY; render(); });
  document.querySelectorAll('[data-as-sort]').forEach((b) => b.addEventListener('click', () => { const same = AS_SORT.key === b.dataset.asSort; AS_SORT.key = b.dataset.asSort; AS_SORT.dir = same ? (AS_SORT.dir === 'asc' ? 'desc' : 'asc') : 'asc'; render(); }));
  document.querySelectorAll('[data-as-view]').forEach((b) => b.addEventListener('click', () => { AS_VIEW.mode = b.dataset.asView === 'comprehensive' ? 'comprehensive' : 'basic'; AS_VIEW.userSet = true; render(); }));
  document.querySelectorAll('[data-as-col]').forEach((input) => input.addEventListener('change', () => { if (input.checked) AS_OPT.add(input.dataset.asCol); else AS_OPT.delete(input.dataset.asCol); render(); }));
  document.querySelectorAll('[data-as-detail-tab]').forEach((b) => b.addEventListener('click', () => { AS_TAB = b.dataset.asDetailTab; render(); }));
  document.querySelectorAll('[data-as-new]').forEach((b) => b.addEventListener('click', () => navigate({module: 'assets', tab: tabFor(b.dataset.asNew), mode: 'editor', form: b.dataset.asNew, code: ''})));
  document.querySelectorAll('[data-as-edit]').forEach((tr) => tr.addEventListener('click', () => { const [form, code] = tr.dataset.asEdit.split(':'); if (form === 'asset') AS_TAB = 'overview'; navigate({module: 'assets', tab: tabFor(form), mode: 'editor', form, code}); }));
  document.querySelector('[data-as-cancel]')?.addEventListener('click', () => navigate({module: 'assets', tab: 'register'}));
  document.querySelectorAll('[data-as-form]').forEach((form) => form.addEventListener('input', () => { if (dirty) dirty(true); }));
  document.querySelector('[data-as-print-doc]')?.addEventListener('click', () => {
    const code = new URLSearchParams(location.hash.slice(1)).get('code');
    const asset = ASSETS.find((entry) => entry.code === code);
    if (!asset) { notify('Open a saved asset before printing.'); return; }
    openPrintDialog({snapshot: buildAssetSnapshot(asset), defaultAudience: 'internal', onNotify: notify});
  });
  document.querySelectorAll('[data-as-form]').forEach((form) => form.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!form.reportValidity()) return;
    try {
      runTransaction(() => {
        const v = Object.fromEntries(new FormData(form)), kind = form.dataset.asForm;
        const postingDate = v.date || v.inService;
        if (postingDate) { const lockProblem = postingProblem(postingDate); if (lockProblem) { notify(lockProblem); return; } }
        if (kind === 'opening') {
          if (ASSETS.some((a) => a.code === v.code)) { notify('That asset code already exists.'); return; }
          const cost = Number(v.cost) || 0; if (!(cost > 0)) { notify('Opening cost must be greater than zero.'); return; }
          const accum = Number(v.accum) || 0, revaluation = Number(v.revaluation) || 0, impairment = Number(v.impairment) || 0;
          if (accum > cost + revaluation - impairment) { notify('Opening depreciation and impairment cannot take carrying below zero.'); return; }
          const a = {code: v.code, name: v.name, category: v.category, location: v.location, custodian: v.custodian || '', date: v.inService, inService: v.inService, cost, residual: Number(v.residual) || 0, life: Number(v.life) || 7, method: v.method, rate: Number(v.rate) || 0, condition: 'good', notes: 'Opening import', status: 'in use', openingImported: true};
          ASSETS.push(a);
          addMovement({asset: a.code, date: a.inService, type: 'acquisition', amount: cost, source: 'Opening import', reference: 'OPENING', notes: 'Opening cost'});
          if (accum) addMovement({asset: a.code, date: a.inService, type: 'opening depreciation', amount: accum, component: 'cost', source: 'Opening import', reference: 'OPENING', notes: 'Opening accumulated depreciation'});
          if (revaluation) addMovement({asset: a.code, date: a.inService, type: 'revaluation', amount: revaluation, source: 'Opening import', reference: 'OPENING', notes: 'Opening revaluation'});
          if (impairment) addMovement({asset: a.code, date: a.inService, type: 'impairment', amount: impairment, source: 'Opening import', reference: 'OPENING', notes: 'Opening impairment'});
          notify('Opening asset imported register-only; no journal was generated.');
          if (dirty) dirty(false); navigate({module: 'assets', tab: 'opening'}); return;
        }
        if (kind === 'asset') {
          const editing = v.editingCode || '';
          const life = Number(v.life) || 0, rate = Number(v.rate) || 0;
          if (!(life > 0)) { notify('Useful life must be greater than zero years.'); return; }
          if (rate < 0 || rate > 100) { notify('Depreciation rate must be between 0 and 100 percent per year.'); return; }
          if (editing) {
            const a = ASSETS.find((x) => x.code === editing); if (!a) { notify('That asset no longer exists.'); return; }
            const policyChanged = Number(a.life) !== life || a.method !== v.method || Number(a.rate) !== rate || Number(a.residual || 0) !== (Number(v.residual) || 0);
            if (policyChanged) {
              const history = [...(a.policyHistory || [])];
              if (!history.length) history.push({from: a.inService || a.date, to: BUSINESS_TODAY, life: Number(a.life || 0), method: a.method, rate: Number(a.rate || 0), residual: Number(a.residual || 0)});
              else if (!history[history.length - 1].to) history[history.length - 1].to = BUSINESS_TODAY;
              history.push({from: BUSINESS_TODAY, life, method: v.method, rate, residual: Number(v.residual) || 0});
              a.policyHistory = history;
            }
            Object.assign(a, {name: v.name, serial: v.serial, supplier: v.supplier, invoiceRef: v.invoiceRef, category: v.category, location: v.location, custodian: v.custodian, inService: v.inService, life, method: v.method, rate, residual: Number(v.residual) || 0, condition: v.condition, notes: v.notes, custom: readCustomFields(form, 'Asset', a.custom || {})});
            notify('Asset assumptions updated with a dated policy version. Historical depreciation periods retain the prior policy; posted history is unchanged.');
            if (dirty) dirty(false); navigate({module: 'assets', tab: 'register', mode: 'editor', form: 'asset', code: editing}); return;
          }
          if (ASSETS.some((a) => a.code === v.code)) { notify('That asset code exists.'); return; }
          const cost = Number(v.cost) || 0;
          if (!(cost > 0)) { notify('Acquisition cost must be greater than zero.'); return; }
          const a = {code: v.code, name: v.name, serial: v.serial || '', supplier: v.supplier || '', invoiceRef: v.invoiceRef || '', category: v.category, location: v.location, custodian: v.custodian || '', date: v.date, inService: v.inService || v.date, cost, residual: Number(v.residual) || 0, life, method: v.method, rate, condition: v.condition || 'good', notes: v.notes || '', status: 'in use', registerOnly: v.registerOnly === 'yes', custom: readCustomFields(form, 'Asset')};
          ASSETS.push(a);
          const movement = addMovement({asset: a.code, date: a.date, type: 'acquisition', amount: a.cost, source: v.registerOnly === 'yes' ? 'Opening register' : 'Manual acquisition', reference: v.invoiceRef || '', notes: 'Capitalised'});
          if (Number(v.openingAccum) > 0) addMovement({asset: a.code, date: a.inService, type: 'opening depreciation', amount: Number(v.openingAccum), component: 'cost', source: 'Opening register', reference: 'OPENING', notes: 'Opening accumulated depreciation'});
          if (v.registerOnly !== 'yes') {
            const settle = settlement(v.settleAccount, v.settleParty || v.supplier || '');
            const result = postAssetJournal('GL-' + a.code + '-ACQ', a.date, `Acquisition of ${a.name}`, settle.party, [{account: cat(a.category).assetAccount, party: '', debit: cost, credit: 0}, {account: settle.account, party: settle.party, debit: 0, credit: cost}], 'Asset acquisition', movement.id);
            if (result.error) throw new Error(`The asset journal failed: ${result.error}`);
          }
          notify(v.registerOnly === 'yes' ? 'Asset imported register-only.' : 'Asset capitalised with a linked journal.');
          if (dirty) dirty(false); navigate({module: 'assets', tab: 'register', mode: 'editor', form: 'asset', code: a.code}); return;
        }
        if (kind === 'category') { const rec = {code: v.code, name: v.name, method: v.method, rate: Number(v.rate), life: Number(v.life), assetAccount: v.assetAccount, depAccount: v.depAccount, impairAccount: v.impairAccount || '107001', expenseAccount: v.expenseAccount}; if (v.editingCode) Object.assign(ASSET_CATEGORIES.find((c) => c.code === v.editingCode), rec); else ASSET_CATEGORIES.push(rec); if (dirty) dirty(false); navigate({module: 'assets', tab: 'categories'}); return; }
        if (kind === 'capex') {
          const a = asset(v.asset); if (!a.code) { notify('Choose an asset.'); return; }
          const amount = Number(v.amount); if (!(amount > 0)) { notify('Enter a positive amount.'); return; }
          if (v.treatment === 'linked' && !String(v.reference || '').trim()) { notify('A linked entry needs its source document or journal reference.'); return; }
          const movement = addMovement({asset: a.code, date: v.date, type: 'addition', amount, source: v.treatment === 'register' ? 'Register only' : v.treatment === 'linked' ? 'Linked source' : 'Manual capital expenditure', reference: v.reference || '', notes: v.reason});
          if (v.treatment === 'journal') {
            const settle = settlement(v.settleAccount, v.settleParty || '');
            const result = postAssetJournal('GL-' + movement.id, v.date, `Capital expenditure · ${a.name}`, settle.party, [{account: cat(a.category).assetAccount, party: '', debit: amount, credit: 0}, {account: settle.account, party: settle.party, debit: 0, credit: amount}], 'Asset addition', movement.id);
            if (result.error) throw new Error(`The capital-expenditure journal failed: ${result.error}`);
          }
          notify(v.treatment === 'journal' ? 'Capital expenditure capitalised with a linked journal.' : v.treatment === 'linked' ? 'Existing entry linked; no duplicate journal was created.' : 'Capital expenditure recorded register-only for reconciliation.');
          if (dirty) dirty(false); navigate({module: 'assets', tab: 'acquisitions'}); return;
        }
        if (kind === 'borrow') {
          const a = asset(v.asset); if (!a.code) { notify('Choose an asset.'); return; }
          const amount = Number(v.amount); if (!(amount > 0)) { notify('Enter a positive amount.'); return; }
          if (!String(v.reference || '').trim()) { notify('The borrowing cost needs its loan or source reference.'); return; }
          if (!chart.some((x) => x.code === v.sourceAccount && x.active !== false)) { notify('Choose an active borrowing-cost account.'); return; }
          if (assetMovements(a).some((m) => m.type === 'addition' && String(m.reference || '').trim() === String(v.reference).trim())) { notify('That source reference is already capitalised on this asset.'); return; }
          const movement = addMovement({asset: a.code, date: v.date, type: 'addition', amount, source: v.treatment === 'register' ? 'Register only borrowing cost' : v.treatment === 'linked' ? 'Linked borrowing cost' : 'Capitalised borrowing cost', reference: v.reference, notes: v.reason});
          if (v.treatment === 'journal') {
            const result = postAssetJournal('GL-' + movement.id, v.date, `Capitalised borrowing cost · ${a.name}`, '', [{account: cat(a.category).assetAccount, party: '', debit: amount, credit: 0}, {account: v.sourceAccount, party: '', debit: 0, credit: amount}], 'Asset borrowing cost', movement.id);
            if (result.error) throw new Error(`The borrowing-cost journal failed: ${result.error}`);
          }
          notify(v.treatment === 'journal' ? 'Borrowing cost capitalised with a linked journal.' : v.treatment === 'linked' ? 'Existing borrowing-cost entry linked; no duplicate journal created.' : 'Borrowing cost recorded register-only for reconciliation.');
          if (dirty) dirty(false); navigate({module: 'assets', tab: 'acquisitions'}); return;
        }
        if (kind === 'depreciation') {
          const runProblem = depreciationRunProblem(v.date, DEP_RUNS);
          if (runProblem) { notify(runProblem); return; }
          const period = v.date.slice(0, 7);
          let total = 0, failed = '';
          for (const a of ASSETS) {
            if ((a.inService || a.date) > v.date) continue;
            if (chargedInPeriod(a.code, period)) continue;
            const charge = monthlyDepreciationForPeriod(a, v.date); if (!(charge > 0)) continue;
            const baseCost = assetOriginalCost(a), baseAdd = assetAdditions(a), baseRev = Math.max(0, assetRevaluation(a));
            const base = round2(baseCost + baseAdd + baseRev);
            const costPart = base > 0 ? round2((charge * baseCost) / base) : charge;
            const addPart = base > 0 ? round2((charge * baseAdd) / base) : 0;
            const revPart = round2(charge - costPart - addPart);
            const movement = addMovement({asset: a.code, date: v.date, type: 'depreciation', amount: charge, component: 'cost', source: 'Depreciation run', reference: v.reference, notes: 'Monthly charge'});
            movement.components = {cost: costPart, additions: addPart, revaluation: revPart};
            const c = cat(a.category);
            const result = postAssetJournal('GL-' + movement.id, v.date, `Depreciation · ${a.name}`, '', [{account: c.expenseAccount, party: '', debit: charge, credit: 0}, {account: c.depAccount, party: '', debit: 0, credit: charge}], 'Depreciation', movement.id);
            if (result.error) { failed = result.error; break; }
            total = round2(total + charge);
          }
          if (failed) throw new Error(`Depreciation stopped: ${failed}`);
          if (!(total > 0)) { notify('No eligible asset has a depreciation charge for that period.'); return; }
          DEP_RUNS.push({period, date: v.date, charge: total});
          notify(`Depreciation run ${period} posted ${money(total)} as component movements and journals.`);
          if (dirty) dirty(false); navigate({module: 'assets', tab: 'depreciation'}); return;
        }
        if (kind === 'impair') {
          const a = asset(v.asset); const amount = Number(v.amount);
          if (!a.code || !(amount > 0)) { notify('Choose an asset and a positive amount.'); return; }
          if (v.type === 'impairment' && amount > Math.max(0, assetCarrying(a) - a.residual)) { notify('Impairment would take carrying below residual.'); return; }
          if (v.type === 'impairment-reversal' && amount > assetImpairment(a) + 0.005) { notify(`Reversal cannot exceed the ${money(assetImpairment(a))} impairment currently carried.`); return; }
          const priorSurplus = Math.max(0, assetRevaluation(a));
          const movement = addMovement({asset: a.code, date: v.date, type: v.type === 'impairment' ? 'impairment' : v.type === 'impairment-reversal' ? 'impairment reversal' : 'revaluation', amount: v.type === 'impairment-reversal' || v.type === 'revaluation-down' ? -amount : amount, source: 'Manual valuation', reference: '', notes: v.reason});
          const c = cat(a.category);
          const lines = v.type === 'impairment'
            ? [{account: '503003', party: '', debit: amount, credit: 0}, {account: c.impairAccount || '107001', party: '', debit: 0, credit: amount}]
            : v.type === 'impairment-reversal'
              ? [{account: c.impairAccount || '107001', party: '', debit: amount, credit: 0}, {account: '503003', party: '', debit: 0, credit: amount}]
              : v.type === 'revaluation-down'
                ? (() => { const applied = Math.min(amount, priorSurplus); const excess = round2(amount - applied); const rows = [{account: c.assetAccount, party: '', debit: 0, credit: amount}]; if (applied) rows.push({account: '302001', party: '', debit: applied, credit: 0}); if (excess) rows.push({account: '503003', party: '', debit: excess, credit: 0}); return rows; })()
                : [{account: c.assetAccount, party: '', debit: amount, credit: 0}, {account: '302001', party: '', debit: 0, credit: amount}];
          const result = postAssetJournal('GL-' + movement.id, v.date, `${v.type === 'impairment' ? 'Impairment' : 'Revaluation'} · ${a.name}`, '', lines, 'Asset valuation', movement.id);
          if (result.error) throw new Error(`The valuation journal failed: ${result.error}`);
          notify('Valuation movement recorded with a linked journal.');
          if (dirty) dirty(false); navigate({module: 'assets', tab: 'impairment'}); return;
        }
        if (kind === 'transfer') { const a = asset(v.asset); if (!a.code) { notify('Choose an asset.'); return; } const before = a.location + ' · ' + a.custodian; a.location = v.location; a.custodian = v.custodian || a.custodian; addMovement({asset: a.code, date: v.date, type: 'transfer', amount: 0, source: 'Manual transfer', from: before, to: a.location + ' · ' + a.custodian, notes: v.reason}); notify('Transfer recorded. No accounting entry is created for a custody or location change.'); if (dirty) dirty(false); navigate({module: 'assets', tab: 'transfers'}); return; }
        if (kind === 'dispose') {
          const a = asset(v.asset);
          if (!a.code || a.status === 'disposed') { notify('Choose a live asset.'); return; }
          if (!v.date || v.date < (a.inService || a.date)) { notify('Disposal date cannot precede the in-service date.'); return; }
          const proceeds = Number(v.proceeds) || 0; if (proceeds < 0) { notify('Proceeds cannot be negative.'); return; }
          const f = financial(a, v.date);
          const carrying = f.carrying, cost = round2(f.gross), accumulated = f.totalAccumulated, impairment = f.impairment;
          const gain = round2(proceeds - carrying);
          const c = cat(a.category);
          const settle = settlement(v.proceedsAccount, v.proceedsParty || '');
          const lines = [
            {account: c.depAccount, party: '', debit: accumulated, credit: 0},
            {account: c.impairAccount || '107001', party: '', debit: impairment, credit: 0},
            {account: c.assetAccount, party: '', debit: 0, credit: cost},
          ];
          if (proceeds > 0) lines.push({account: settle.account, party: settle.party, debit: proceeds, credit: 0});
          if (gain < 0) lines.push({account: '503003', party: '', debit: round2(-gain), credit: 0});
          if (gain > 0) lines.push({account: '403001', party: '', debit: 0, credit: gain});
          a.status = 'disposed'; a.disposedOn = v.date; a.proceeds = proceeds;
          const movement = addMovement({asset: a.code, date: v.date, type: 'disposal', amount: proceeds, source: 'Manual disposal', reference: v.reference || '', notes: v.reason, carrying, gain});
          const result = postAssetJournal('GL-' + movement.id, v.date, `Disposal of ${a.name}`, settle.party, lines, 'Asset disposal', movement.id);
          if (result.error) throw new Error(`The disposal journal failed: ${result.error}`);
          notify(`Asset disposed. Gain/loss ${money(gain)}.`);
          if (dirty) dirty(false); navigate({module: 'assets', tab: 'disposals'}); return;
        }
      }, 'asset-operation');
    } catch (error) { notify(error.message); }
  }));
}
function tabFor(form) { return {asset: 'register', 'asset-edit': 'register', category: 'categories', capex: 'acquisitions', borrow: 'acquisitions', depreciation: 'depreciation', impair: 'impairment', transfer: 'transfers', dispose: 'disposals'}[form] || 'register'; }

/* Canonical command adapters. Acquisition and depreciation use the same
   movement, journal and period rules as the Asset workspace. */
export function commandAssetAcquire(payload, source = {}) {
  const date = payload.date;
  const lock = postingProblem(date); if (lock) throw new Error(lock);
  if (!payload.code || !payload.name) throw new Error('Asset code and name are required.');
  if (ASSETS.some((a) => a.code === payload.code)) throw new Error(`Asset ${payload.code} already exists.`);
  const category = ASSET_CATEGORIES.find((c) => c.code === payload.category);
  if (!category) throw new Error('Choose a valid asset category.');
  const cost = round2(payload.cost);
  if (!(cost > 0)) throw new Error('Acquisition cost must be greater than zero.');
  const life = Number(payload.life || 7);
  if (!(life > 0)) throw new Error('Useful life must be greater than zero years.');
  const rate = Number(payload.rate || 0);
  if (rate < 0 || rate > 100) throw new Error('Depreciation rate must be between 0 and 100 percent per year.');
  const residual = round2(payload.residual || 0);
  if (residual < 0 || residual > cost) throw new Error('Residual value must be between zero and cost.');
  const assetRecord = {code: payload.code, name: payload.name, serial: payload.serial || '', supplier: payload.supplier || '', invoiceRef: payload.invoiceRef || '', category: category.code, location: payload.location || 'HQ', custodian: payload.custodian || '', date, inService: payload.inService || date, cost, residual, life, method: payload.method || category.method, rate, condition: 'good', notes: '', status: 'in use', registerOnly: Boolean(payload.registerOnly)};
  runTransaction(() => {
    ASSETS.push(assetRecord);
    assetRecord.sourceAttribution = {...source, command: 'assets.acquire'};
    const movement = addMovement({asset: assetRecord.code, date, type: 'acquisition', amount: cost, source: payload.registerOnly ? 'Opening register' : 'Canonical acquisition', reference: payload.invoiceRef || '', notes: 'Capitalised'});
    movement.sourceAttribution = {...source, command: 'assets.acquire'};
    if (!payload.registerOnly) {
      const settle = settlement(payload.settleAccount, payload.settleParty || payload.supplier || '');
      const result = postAssetJournal('GL-' + assetRecord.code + '-ACQ', date, `Acquisition of ${assetRecord.name}`, settle.party, [{account: category.assetAccount, party: '', debit: cost, credit: 0}, {account: settle.account, party: settle.party, debit: 0, credit: cost}], 'Asset acquisition', movement.id);
      if (result.error) throw new Error(`The asset journal failed: ${result.error}`);
    }
  }, 'command-asset-acquire');
  return {ok: true, status: 'posted', documents: [{type: 'asset', id: assetRecord.code, journalId: payload.registerOnly ? '' : 'GL-' + assetRecord.code + '-ACQ'}], totals: {cost, residual, life}};
}

export function commandDepreciationRun(payload, source = {}) {
  const date = payload.date;
  const problem = depreciationRunProblem(date, DEP_RUNS);
  if (problem) throw new Error(problem);
  const period = date.slice(0, 7);
  const reference = payload.reference || 'Monthly depreciation';
  let total = 0;
  const assets = [];
  runTransaction(() => {
    for (const a of ASSETS) {
      if ((a.inService || a.date) > date) continue;
      if (chargedInPeriod(a.code, period)) continue;
      const charge = monthlyDepreciationForPeriod(a, date);
      if (!(charge > 0)) continue;
      const baseCost = assetOriginalCost(a), baseAdd = assetAdditions(a), baseRev = Math.max(0, assetRevaluation(a));
      const base = round2(baseCost + baseAdd + baseRev);
      const costPart = base > 0 ? round2((charge * baseCost) / base) : charge;
      const addPart = base > 0 ? round2((charge * baseAdd) / base) : 0;
      const revPart = round2(charge - costPart - addPart);
      const movement = addMovement({asset: a.code, date, type: 'depreciation', amount: charge, component: 'cost', source: 'Depreciation run', reference, notes: 'Monthly charge'});
      movement.components = {cost: costPart, additions: addPart, revaluation: revPart};
      const c = cat(a.category);
      const result = postAssetJournal('GL-' + movement.id, date, `Depreciation · ${a.name}`, '', [{account: c.expenseAccount, party: '', debit: charge, credit: 0}, {account: c.depAccount, party: '', debit: 0, credit: charge}], 'Depreciation', movement.id);
      if (result.error) throw new Error(`Depreciation stopped: ${result.error}`);
      total = round2(total + charge);
      assets.push({code: a.code, charge, components: movement.components, journalId: 'GL-' + movement.id});
    }
    if (!(total > 0)) throw new Error('No eligible asset has a depreciation charge for that period.');
    DEP_RUNS.push({period, date, charge: total, reference, sourceAttribution: {...source, command: 'assets.depreciation.run'}});
  }, 'command-depreciation-run');
  return {ok: true, status: 'posted', documents: [{type: 'depreciation-run', id: 'DEP-' + period, journalIds: assets.map((a) => a.journalId)}], totals: {charge: total, assets: assets.length}, assets};
}
