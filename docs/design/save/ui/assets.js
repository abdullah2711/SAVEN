// Assets: a dated movement register. Cost, accumulated depreciation, impairment,
// revaluation and carrying amount are derived from movements; original cost is
// never overwritten.
import {ASSETS, ASSET_CATEGORIES, ASSET_MOVEMENTS, assetCost, assetRevaluation, assetImpairment, assetAccumulated, assetCarrying, assetNbv, monthlyDepreciation} from './ops-model.js';
import {LOCATIONS, CASH_BANK, chart} from './accounting-model.js';
import {postJournal, nextSessionJournalId} from './ledger-store.js';
import {registerArray, registerValue, runTransaction} from './transaction.js';
import {postingProblem} from './periods.js';

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const badge = (t, k = '') => `<span class="badge ${k}">${esc(t)}</span>`;
const cat = (code) => ASSET_CATEGORIES.find((c) => c.code === code) || {name: code, rate: 0, method: 'straight line'};
const asset = (code) => ASSETS.find((a) => a.code === code) || {};
const F = {q: '', category: '', status: ''};
const DEP_RUNS = [];
let MOVESEQ = ASSET_MOVEMENTS.length;
registerArray(DEP_RUNS, 'asset-depreciation-runs');
registerValue(() => MOVESEQ, (v) => { MOVESEQ = v; }, 'asset-movement-sequence');
const kpi = (l, v, b) => `<section class="stat"><span class="stat-label">${esc(l)}</span><strong class="value numeric">${v}</strong><small>${esc(b)}</small></section>`;
const hit = (...p) => !F.q || p.join(' ').toLowerCase().includes(F.q.toLowerCase());
const filterBar = (ph, extra = '') => `<form class="filterbar" data-as-filter><label>Search<input type="search" name="q" value="${esc(F.q)}" placeholder="${esc(ph)}"></label>${extra}<button class="button" type="button" data-as-reset>Reset</button></form>`;
const exportBtn = '<button class="button" data-export-table>Export CSV</button>';
const accountOptions = (kind, selected = '') => chart.filter((a) => a.type === kind && a.active !== false).map((a) => `<option value="${esc(a.code)}" ${a.code === selected ? 'selected' : ''}>${a.code} · ${esc(a.name)}</option>`).join('');
function addMovement({asset: code, date, type, amount = 0, source = 'Manual', reference = '', notes = '', from = '', to = '', gain = 0}) {
  const movement = {id: 'AM-' + String(++MOVESEQ).padStart(5, '0'), asset: code, date, type, amount: Math.round(Number(amount || 0) * 100) / 100, source, reference, notes, from, to, gain};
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

function history(code) {
  const rows = ASSET_MOVEMENTS.filter((m) => m.asset === code).slice().sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return `<div class="panel-body"><div class="section-title">Asset movement history</div><div class="table-scroll"><table><thead><tr><th>Date</th><th>Movement</th><th>Source</th><th class="numeric">Amount</th><th>From → to</th><th>Detail</th></tr></thead><tbody>${rows.map((m) => `<tr><td>${esc(m.date)}</td><td>${esc(m.type)}</td><td>${esc(m.source)}</td><td class="numeric">${money(m.amount)}</td><td>${esc(m.from || '')}${m.from ? ' → ' : ''}${esc(m.to || '')}</td><td>${esc(m.notes || m.reference || '—')}</td></tr>`).join('') || '<tr><td colspan="6">No movements.</td></tr>'}</tbody></table></div></div>`;
}
function dashboard() {
  const live = ASSETS.filter((a) => a.status !== 'disposed');
  const cost = live.reduce((n, a) => n + assetCost(a) + assetRevaluation(a), 0);
  const accum = live.reduce((n, a) => n + assetAccumulated(a) + assetImpairment(a), 0);
  const nbv = live.reduce((n, a) => n + assetCarrying(a), 0);
  const charge = live.reduce((n, a) => n + monthlyDepreciation(a), 0);
  return `<div class="stats">${kpi('Carrying amount', money(nbv), `${live.length} live assets`)}${kpi('Cost + revaluation', money(cost), 'Derived from movements')}${kpi('Depreciation / impairment', money(accum), 'Accumulated movements')}${kpi('Monthly charge', money(charge), 'Current methods')}</div>
    <section class="panel"><div class="panel-head"><h2>Assets</h2><button class="text-button" data-module="assets" data-tab="register">Open register ↗</button></div><div class="table-scroll"><table><thead><tr><th>Code</th><th>Asset</th><th>Category</th><th>Location</th><th class="numeric">Cost</th><th class="numeric">Carrying</th><th>Status</th></tr></thead><tbody>${ASSETS.slice(0, 6).map((a) => `<tr class="row-link" data-as-edit="asset:${esc(a.code)}"><td class="mono">${esc(a.code)}</td><td>${esc(a.name)}</td><td>${esc(cat(a.category).name)}</td><td>${esc(a.location)}</td><td class="numeric">${money(assetCost(a) + assetRevaluation(a))}</td><td class="numeric">${money(assetCarrying(a))}</td><td>${badge(a.status, a.status === 'disposed' ? 'warn' : 'good')}</td></tr>`).join('')}</tbody></table></div></section>
    <section class="panel"><div class="panel-head"><h2>Recent movements</h2><span class="badge">${ASSET_MOVEMENTS.length}</span></div><div class="table-scroll"><table><thead><tr><th>Date</th><th>Asset</th><th>Type</th><th class="numeric">Amount</th><th>Source</th></tr></thead><tbody>${ASSET_MOVEMENTS.slice(-6).reverse().map((m) => `<tr><td>${esc(m.date)}</td><td class="mono">${esc(m.asset)}</td><td>${esc(m.type)}</td><td class="numeric">${money(m.amount)}</td><td>${esc(m.source)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function registerPage() {
  const rows = ASSETS.filter((a) => hit(a.code, a.name, a.custodian, a.location, cat(a.category).name) && (!F.category || a.category === F.category) && (!F.status || a.status === F.status));
  return filterBar('Code, asset, custodian', `<label>Category<select name="category"><option value="">All categories</option>${ASSET_CATEGORIES.map((c) => `<option value="${esc(c.code)}" ${F.category === c.code ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label>Status<select name="status"><option value="">All states</option><option ${F.status === 'in use' ? 'selected' : ''}>in use</option><option ${F.status === 'disposed' ? 'selected' : ''}>disposed</option></select></label>`) +
    `<section class="panel"><div class="panel-head"><h2>Asset register</h2><div class="related"><span class="badge">${rows.length} assets</span>${exportBtn}<button class="button" data-as-new="asset">New asset</button></div></div><div class="table-scroll"><table><thead><tr><th>Code</th><th>Asset</th><th>Category</th><th>Location</th><th>Custodian</th><th>In service</th><th class="numeric">Cost</th><th class="numeric">Depreciation</th><th class="numeric">Impairment</th><th class="numeric">Carrying</th><th>Status</th></tr></thead><tbody>${rows.map((a) => `<tr class="row-link" data-as-edit="asset:${esc(a.code)}"><td class="mono">${esc(a.code)}</td><td>${esc(a.name)}</td><td>${esc(cat(a.category).name)}</td><td>${esc(a.location)}</td><td>${esc(a.custodian)}</td><td>${esc(a.inService || a.date)}</td><td class="numeric">${money(assetCost(a) + assetRevaluation(a))}</td><td class="numeric">${money(assetAccumulated(a))}</td><td class="numeric">${money(assetImpairment(a))}</td><td class="numeric">${money(assetCarrying(a))}</td><td>${badge(a.status, a.status === 'disposed' ? 'warn' : 'good')}${a.registerOnly ? ' ' + badge('register only', 'warn') : ''}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Cost, revaluation, accumulated depreciation and impairment are separate dated movements. Carrying amount is derived, never edited directly.</div></section>`;
}
function categoriesPage() {
  return `<section class="panel"><div class="panel-head"><h2>Categories</h2><div class="related"><span class="badge">${ASSET_CATEGORIES.length}</span>${exportBtn}<button class="button" data-as-new="category">New category</button></div></div><div class="table-scroll"><table><thead><tr><th>Code</th><th>Category</th><th>Method</th><th class="numeric">Rate</th><th class="numeric">Life</th><th>Asset account</th><th>Accumulated account</th><th>Expense account</th></tr></thead><tbody>${ASSET_CATEGORIES.map((c) => `<tr class="row-link" data-as-edit="category:${esc(c.code)}"><td class="mono">${esc(c.code)}</td><td>${esc(c.name)}</td><td>${esc(c.method)}</td><td class="numeric">${c.rate}%</td><td class="numeric">${c.life}</td><td class="mono">${esc(c.assetAccount)}</td><td class="mono">${esc(c.depAccount)}</td><td class="mono">${esc(c.expenseAccount)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function acquisitionsPage() {
  return `<section class="panel"><div class="panel-head"><h2>Acquisitions &amp; capital expenditure</h2><div class="related"><span class="badge">${ASSETS.length} assets</span>${exportBtn}<button class="button" data-as-new="asset">Capitalise asset</button><button class="button" data-as-new="capex">Add expenditure</button></div></div><div class="table-scroll"><table><thead><tr><th>Date</th><th>Asset</th><th>Category</th><th>Supplier</th><th>Document</th><th class="numeric">Capitalised</th><th>Status</th></tr></thead><tbody>${ASSETS.slice().sort((a, b) => b.date.localeCompare(a.date)).map((a) => `<tr class="row-link" data-as-edit="asset:${esc(a.code)}"><td>${a.date}</td><td>${esc(a.name)}</td><td>${esc(cat(a.category).name)}</td><td>${esc(a.supplier || '—')}</td><td class="mono">${esc(a.invoiceRef || '—')}</td><td class="numeric">${money(assetCost(a))}</td><td>${badge(a.status, a.status === 'disposed' ? 'warn' : 'good')}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Acquisition, subsequent expenditure and opening import are distinct movements. A register-only movement is flagged for reconciliation; generated accounting links are a backend contract.</div></section>`;
}
function depreciationPage() {
  const rows = ASSETS.filter((a) => a.status !== 'disposed').map((a) => ({...a, charge: monthlyDepreciation(a)}));
  return `<section class="panel"><div class="panel-head"><h2>Depreciation</h2><div class="related"><span class="badge">${DEP_RUNS.length} runs</span>${exportBtn}<button class="button primary" data-as-new="depreciation">Run depreciation</button></div></div><div class="table-scroll"><table><thead><tr><th>Asset</th><th>Method</th><th class="numeric">Rate</th><th class="numeric">Cost</th><th class="numeric">Depreciation</th><th class="numeric">Impairment</th><th class="numeric">Carrying</th><th class="numeric">This run</th></tr></thead><tbody>${rows.map((a) => `<tr><td class="mono">${esc(a.code)} · ${esc(a.name)}</td><td>${esc(a.method || cat(a.category).method)}</td><td class="numeric">${a.rate || cat(a.category).rate}%</td><td class="numeric">${money(assetCost(a) + assetRevaluation(a))}</td><td class="numeric">${money(assetAccumulated(a))}</td><td class="numeric">${money(assetImpairment(a))}</td><td class="numeric">${money(assetCarrying(a))}</td><td class="numeric">${money(a.charge)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="7">Charge for the period</td><td class="numeric">${money(rows.reduce((n, a) => n + a.charge, 0))}</td></tr></tfoot></table></div><div class="panel-body"><p class="form-note">Depreciation is a dated movement; a period can be run once. Charges never take carrying below residual. The run creates a preview and approval expectation.</p></div></section>`;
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
  return `<section class="panel"><div class="panel-head"><h2>Opening asset migration</h2><div class="related"><span class="badge">Register only</span><span class="badge">${imported.length} imported</span></div></div>
    <div class="table-scroll"><table><thead><tr><th>Asset</th><th>In service</th><th class="numeric">Cost</th><th class="numeric">Opening depreciation</th><th class="numeric">Revaluation</th><th class="numeric">Impairment</th><th class="numeric">Carrying</th><th>Source</th></tr></thead><tbody>${ASSETS.map((a) => `<tr class="row-link" data-as-edit="asset:${esc(a.code)}"><td class="mono">${esc(a.code)} · ${esc(a.name)}</td><td>${esc(a.inService || a.date)}</td><td class="numeric">${money(assetCost(a))}</td><td class="numeric">${money(assetAccumulated(a))}</td><td class="numeric">${money(assetRevaluation(a))}</td><td class="numeric">${money(assetImpairment(a))}</td><td class="numeric">${money(assetCarrying(a))}</td><td>${a.openingImported ? badge('Opening import', 'warn') : badge('Opening register')}</td></tr>`).join('')}</tbody></table></div>
    <div class="panel-body"><div class="section-title">Import one opening asset</div><p class="form-note">Use this when the opening general-ledger balance already includes the asset. No journal is generated. The imported cost, depreciation, revaluation and impairment stay as separate movements for reconciliation.</p></div>
    <form data-as-form="opening" class="panel-body form-grid"><label>Code<input name="code" required maxlength="20" placeholder="AST-020"></label><label>Name<input name="name" required maxlength="70"></label><label>Category<select name="category">${ASSET_CATEGORIES.map((c) => `<option value="${esc(c.code)}">${esc(c.name)}</option>`).join('')}</select></label><label>In service<input name="inService" type="date" value="2026-07-01" required></label><label>Location<select name="location">${LOCATIONS.map((l) => `<option value="${esc(l.code)}">${esc(l.name)}</option>`).join('')}</select></label><label>Custodian<input name="custodian" maxlength="60"></label><label>Opening cost<input name="cost" inputmode="decimal" required></label><label>Opening accumulated depreciation<input name="accum" inputmode="decimal" value="0"></label><label>Opening revaluation<input name="revaluation" inputmode="decimal" value="0"></label><label>Opening impairment<input name="impairment" inputmode="decimal" value="0"></label><label>Life (months)<input name="life" inputmode="numeric" value="84"></label><label>Method<select name="method"><option>straight line</option><option>reducing balance</option></select></label><label>Rate %<input name="rate" inputmode="decimal" value="15"></label><label>Residual<input name="residual" inputmode="decimal" value="0"></label><div class="related"><button class="button primary">Import register-only</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form>
    <div class="panel-body"><p class="form-note">Opening imports never post. If the opening GL balance has not been recorded, capitalise the asset through Acquisitions so the accounting entry is generated and linked.</p></div></section>`;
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
  if (form === 'asset') {
    const found = code ? ASSETS.find((x) => x.code === code) : null;
    if (code && !found) return `<section class="panel"><div class="panel-body"><p>Asset not found.</p><div class="related"><button class="button" data-action="back-register">Back</button></div></div></section>`;
    const a = found || {code: '', name: '', category: 'CAT-FF', location: 'HQ', custodian: '', date: '2026-11-30', inService: '2026-11-30', cost: 0, residual: 0, life: 7, method: 'straight line', rate: 15, status: 'in use'};
    return `<section class="panel"><div class="panel-head"><h2>${esc(a.code || 'New asset')}</h2><span class="badge">${a.code ? 'Asset record' : 'Capitalise'}</span></div><form data-as-form="asset" class="panel-body form-grid"><input type="hidden" name="editingCode" value="${esc(a.code || '')}"><label>Code<input name="code" required value="${esc(a.code || '')}" ${a.code ? 'readonly' : ''}></label><label>Name<input name="name" required value="${esc(a.name || '')}"></label><label>Serial/tag<input name="serial" value="${esc(a.serial || '')}"></label><label>Supplier<input name="supplier" value="${esc(a.supplier || '')}"></label><label>Purchase document<input name="invoiceRef" value="${esc(a.invoiceRef || '')}"></label><label>Category<select name="category">${ASSET_CATEGORIES.map((c) => `<option value="${esc(c.code)}" ${c.code === a.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label>Location<select name="location">${LOCATIONS.map((l) => `<option value="${esc(l.code)}" ${l.code === a.location ? 'selected' : ''}>${esc(l.code)} · ${esc(l.name)}</option>`).join('')}</select></label><label>Custodian<input name="custodian" value="${esc(a.custodian || '')}"></label><label>Acquisition date<input name="date" type="date" value="${a.date}" required></label><label>In service<input name="inService" type="date" value="${a.inService || a.date}" required></label><label>Life (months)<input name="life" inputmode="numeric" value="${a.life || 84}"></label><label>Method<select name="method"><option ${a.method === 'straight line' ? 'selected' : ''}>straight line</option><option ${a.method === 'reducing balance' ? 'selected' : ''}>reducing balance</option></select></label><label>Rate %<input name="rate" inputmode="decimal" value="${a.rate || 15}"></label><label>Residual<input name="residual" inputmode="decimal" value="${a.residual || 0}"></label>${!a.code ? `<label>Cost<input name="cost" inputmode="decimal" value="0" required></label><label>Opening accumulated depreciation<input name="openingAccum" inputmode="decimal" value="0"></label><label>Accounting<select name="registerOnly"><option value="no">Generate a journal for this acquisition</option><option value="yes">Register only — opening or already recorded</option></select></label><label>Settlement account<select name="settleAccount">${settlementOptions()}</select></label><label>Settlement party / reference<input name="settleParty" maxlength="80" placeholder="Supplier, owner or bank reference"></label>` : `<label>Cost<input readonly value="${money(assetCost(a))}"></label><label>Carrying<input readonly value="${money(assetCarrying(a))}"></label>`}<label>Condition<select name="condition"><option ${a.condition !== 'needs repair' ? 'selected' : ''}>good</option><option ${a.condition === 'needs repair' ? 'selected' : ''}>needs repair</option></select></label><label class="wide">Notes<textarea name="notes" maxlength="300">${esc(a.notes || '')}</textarea></label><div class="related"><button class="button primary">Save asset</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form>${a.code ? history(a.code) : ''}</section>`;
  }
  if (form === 'category') { const c = code ? cat(code) : {code: '', name: '', method: 'straight line', rate: 15, life: 7, assetAccount: '', depAccount: '', expenseAccount: ''}; return `<section class="panel"><div class="panel-head"><h2>${esc(c.code || 'New category')}</h2></div><form data-as-form="category" class="panel-body form-grid"><input type="hidden" name="editingCode" value="${esc(c.code || '')}"><label>Code<input name="code" required value="${esc(c.code || '')}" ${c.code ? 'readonly' : ''}></label><label>Name<input name="name" required value="${esc(c.name || '')}"></label><label>Method<select name="method"><option ${c.method === 'straight line' ? 'selected' : ''}>straight line</option><option ${c.method === 'reducing balance' ? 'selected' : ''}>reducing balance</option></select></label><label>Rate %<input name="rate" inputmode="decimal" value="${c.rate}"></label><label>Life years<input name="life" inputmode="numeric" value="${c.life}"></label><label>Asset account<select name="assetAccount">${accountOptions('asset', c.assetAccount)}</select></label><label>Depreciation account<select name="depAccount">${accountOptions('asset', c.depAccount)}</select></label><label>Impairment account<select name="impairAccount">${accountOptions('asset', c.impairAccount || '107001')}</select></label><label>Expense account<select name="expenseAccount">${accountOptions('expense', c.expenseAccount)}</select></label><div class="related"><button class="button primary">Save</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form></section>`; }
  if (form === 'capex') return `<section class="panel"><div class="panel-head"><h2>Add capital expenditure</h2></div><form data-as-form="capex" class="panel-body form-grid"><label>Asset<select name="asset">${ASSETS.filter((a) => a.status !== 'disposed').map((a) => `<option value="${esc(a.code)}">${esc(a.code)} · ${esc(a.name)}</option>`).join('')}</select></label><label>Date<input name="date" type="date" value="2026-11-30" required></label><label>Amount<input name="amount" inputmode="decimal" required></label><label>Source document<input name="reference" placeholder="Invoice, journal or contract"></label><label class="wide">Reason<input name="reason" required placeholder="Improvement, installation, qualifying cost"></label><label>Accounting treatment<select name="treatment"><option value="journal">Generate a journal</option><option value="register">Register only — already recorded elsewhere</option></select></label><label>Settlement account<select name="settleAccount">${settlementOptions()}</select></label><label>Settlement party / reference<input name="settleParty" maxlength="80"></label><div class="related"><button class="button primary">Capitalise expenditure</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form></section>`;
  if (form === 'depreciation') return `<section class="panel"><div class="panel-head"><h2>Run depreciation</h2><span class="badge">One run per period</span></div><form data-as-form="depreciation" class="panel-body form-grid"><label>Period end<input name="date" type="date" value="2026-11-30" required></label><label>Description<input name="reference" value="Monthly depreciation"></label><div class="related"><button class="button primary">Post depreciation movements</button><button class="button" type="button" data-as-cancel>Cancel</button></div></form><div class="panel-body"><p class="form-note">The run creates one dated depreciation movement per live asset. It cannot run twice for the same date and never takes carrying below residual.</p></div></section>`;
  if (form === 'impair') return `<section class="panel"><div class="panel-head"><h2>Impairment / revaluation</h2></div><form data-as-form="impair" class="panel-body form-grid"><label>Asset<select name="asset">${ASSETS.filter((a) => a.status !== 'disposed').map((a) => `<option value="${esc(a.code)}">${esc(a.code)} · ${esc(a.name)}</option>`).join('')}</select></label><label>Type<select name="type"><option value="impairment">Impairment loss</option><option value="impairment-reversal">Impairment reversal</option><option value="revaluation">Revaluation increase</option><option value="revaluation-down">Revaluation decrease</option></select></label><label>Amount<input name="amount" inputmode="decimal" required></label><label>Date<input name="date" type="date" value="2026-11-30" required></label><label class="wide">Reason / evidence<input name="reason" required maxlength="160"></label><div class="related"><button class="button primary">Record movement</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form></section>`;
  if (form === 'transfer') return `<section class="panel"><div class="panel-head"><h2>Transfer asset</h2></div><form data-as-form="transfer" class="panel-body form-grid"><label>Asset<select name="asset">${ASSETS.filter((a) => a.status !== 'disposed').map((a) => `<option value="${esc(a.code)}">${esc(a.code)} · ${esc(a.name)}</option>`).join('')}</select></label><label>Date<input name="date" type="date" value="2026-11-30"></label><label>Location<select name="location">${LOCATIONS.map((l) => `<option value="${esc(l.code)}">${esc(l.name)}</option>`).join('')}</select></label><label>Custodian<input name="custodian"></label><label class="wide">Reason<input name="reason" required></label><div class="related"><button class="button primary">Transfer</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form></section>`;
  if (form === 'dispose') return `<section class="panel"><div class="panel-head"><h2>Dispose asset</h2></div><form data-as-form="dispose" class="panel-body form-grid"><label>Asset<select name="asset">${ASSETS.filter((a) => a.status !== 'disposed').map((a) => `<option value="${esc(a.code)}">${esc(a.code)} · ${esc(a.name)} · carrying ${money(assetCarrying(a))}</option>`).join('')}</select></label><label>Date<input name="date" type="date" value="2026-11-30" required></label><label>Proceeds<input name="proceeds" inputmode="decimal" value="0"></label><label>Buyer / reference<input name="reference" maxlength="80"></label><label>Proceeds account<select name="proceedsAccount">${settlementOptions()}</select></label><label>Receivable party (if not cash)<input name="proceedsParty" maxlength="80"></label><label class="wide">Reason<input name="reason" required></label><div class="related"><button class="button primary">Dispose</button><button type="button" class="button" data-as-cancel>Cancel</button></div></form></section>`;
  return `<section class="panel"><div class="panel-body"><p>Choose an asset form.</p></div></section>`;
}

export function bind(render, notify, navigate, dirty) {
  document.querySelectorAll('[data-as-filter]').forEach((form) => { form.querySelector('[name="q"]')?.addEventListener('input', (ev) => { F.q = ev.target.value; render(); }); form.querySelector('[name="category"]')?.addEventListener('change', (ev) => { F.category = ev.target.value; render(); }); form.querySelector('[name="status"]')?.addEventListener('change', (ev) => { F.status = ev.target.value; render(); }); });
  document.querySelector('[data-as-reset]')?.addEventListener('click', () => { F.q = ''; F.category = ''; F.status = ''; render(); });
  document.querySelectorAll('[data-as-new]').forEach((b) => b.addEventListener('click', () => navigate({module: 'assets', tab: tabFor(b.dataset.asNew), mode: 'editor', form: b.dataset.asNew, code: ''})));
  document.querySelectorAll('[data-as-edit]').forEach((tr) => tr.addEventListener('click', () => { const [form, code] = tr.dataset.asEdit.split(':'); navigate({module: 'assets', tab: tabFor(form), mode: 'editor', form, code}); }));
  document.querySelector('[data-as-cancel]')?.addEventListener('click', () => navigate({module: 'assets', tab: 'register'}));
  document.querySelectorAll('[data-as-form]').forEach((form) => form.addEventListener('input', () => { if (dirty) dirty(true); }));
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
      const a = {code: v.code, name: v.name, category: v.category, location: v.location, custodian: v.custodian || '', date: v.inService, inService: v.inService, cost, residual: Number(v.residual) || 0, life: Number(v.life) || 84, method: v.method, rate: Number(v.rate) || 0, condition: 'good', notes: 'Opening import', status: 'in use', openingImported: true};
      ASSETS.push(a);
      addMovement({asset: a.code, date: a.inService, type: 'acquisition', amount: cost, source: 'Opening import', reference: 'OPENING', notes: 'Opening cost'});
      if (accum) addMovement({asset: a.code, date: a.inService, type: 'opening depreciation', amount: accum, source: 'Opening import', reference: 'OPENING', notes: 'Opening accumulated depreciation'});
      if (revaluation) addMovement({asset: a.code, date: a.inService, type: 'revaluation', amount: revaluation, source: 'Opening import', reference: 'OPENING', notes: 'Opening revaluation'});
      if (impairment) addMovement({asset: a.code, date: a.inService, type: 'impairment', amount: impairment, source: 'Opening import', reference: 'OPENING', notes: 'Opening impairment'});
      notify('Opening asset imported register-only; no journal was generated.');
      if (dirty) dirty(false); navigate({module: 'assets', tab: 'opening'}); return;
    }
    if (kind === 'asset') {
      const editing = v.editingCode || '';
      if (editing) { const a = ASSETS.find((x) => x.code === editing); if (a) { Object.assign(a, {name: v.name, serial: v.serial, supplier: v.supplier, invoiceRef: v.invoiceRef, category: v.category, location: v.location, custodian: v.custodian, inService: v.inService, life: Number(v.life) || 84, method: v.method, rate: Number(v.rate) || 0, residual: Number(v.residual) || 0, condition: v.condition, notes: v.notes}); } notify('Asset updated.'); }
      else {
        if (ASSETS.some((a) => a.code === v.code)) { notify('That asset code exists.'); return; }
        const cost = Number(v.cost) || 0;
        if (!(cost > 0)) { notify('Acquisition cost must be greater than zero.'); return; }
        const a = {code: v.code, name: v.name, serial: v.serial || '', supplier: v.supplier || '', invoiceRef: v.invoiceRef || '', category: v.category, location: v.location, custodian: v.custodian || '', date: v.date, inService: v.inService || v.date, cost, residual: Number(v.residual) || 0, life: Number(v.life) || 84, method: v.method, rate: Number(v.rate) || 0, condition: v.condition || 'good', notes: v.notes || '', status: 'in use', registerOnly: v.registerOnly === 'yes'};
        ASSETS.push(a);
        const movement = addMovement({asset: a.code, date: a.date, type: 'acquisition', amount: a.cost, source: v.registerOnly === 'yes' ? 'Opening register' : 'Manual acquisition', reference: v.invoiceRef || '', notes: 'Capitalised'});
        if (Number(v.openingAccum) > 0) addMovement({asset: a.code, date: a.inService, type: 'opening depreciation', amount: Number(v.openingAccum), source: 'Opening register', reference: 'OPENING', notes: 'Opening accumulated depreciation'});
        if (v.registerOnly !== 'yes') {
          const settle = settlement(v.settleAccount, v.settleParty || v.supplier || '');
          const result = postAssetJournal('GL-' + a.code + '-ACQ', a.date, `Acquisition of ${a.name}`, settle.party, [{account: cat(a.category).assetAccount, party: '', debit: cost, credit: 0}, {account: settle.account, party: settle.party, debit: 0, credit: cost}], 'Asset acquisition', movement.id);
          if (result.error) throw new Error(`The asset journal failed: ${result.error}`);
        }
        notify(v.registerOnly === 'yes' ? 'Asset imported register-only.' : 'Asset capitalised with a linked journal.');
      }
      if (dirty) dirty(false); navigate({module: 'assets', tab: 'register', mode: 'editor', form: 'asset', code: editing || v.code}); return;
    }
    if (kind === 'category') { const rec = {code: v.code, name: v.name, method: v.method, rate: Number(v.rate), life: Number(v.life), assetAccount: v.assetAccount, depAccount: v.depAccount, impairAccount: v.impairAccount || '107001', expenseAccount: v.expenseAccount}; if (v.editingCode) Object.assign(ASSET_CATEGORIES.find((c) => c.code === v.editingCode), rec); else ASSET_CATEGORIES.push(rec); if (dirty) dirty(false); navigate({module: 'assets', tab: 'categories'}); return; }
    if (kind === 'capex') {
      const a = asset(v.asset); if (!a.code) { notify('Choose an asset.'); return; }
      const amount = Number(v.amount); if (!(amount > 0)) { notify('Enter a positive amount.'); return; }
      const movement = addMovement({asset: a.code, date: v.date, type: 'addition', amount, source: v.treatment === 'register' ? 'Register only' : (v.reference ? 'Linked source' : 'Manual capital expenditure'), reference: v.reference || '', notes: v.reason});
      if (v.treatment !== 'register') {
        const settle = settlement(v.settleAccount, v.settleParty || '');
        const result = postAssetJournal('GL-' + movement.id, v.date, `Capital expenditure · ${a.name}`, settle.party, [{account: cat(a.category).assetAccount, party: '', debit: amount, credit: 0}, {account: settle.account, party: settle.party, debit: 0, credit: amount}], 'Asset addition', movement.id);
        if (result.error) throw new Error(`The capital-expenditure journal failed: ${result.error}`);
      }
      notify(v.treatment === 'register' ? 'Capital expenditure recorded register-only for reconciliation.' : 'Capital expenditure capitalised with a linked journal.');
      if (dirty) dirty(false); navigate({module: 'assets', tab: 'acquisitions'}); return;
    }
    if (kind === 'depreciation') {
      if (DEP_RUNS.some((r) => r.date === v.date)) { notify('Depreciation has already been run for that date.'); return; }
      let total = 0, failed = '';
      for (const a of ASSETS.filter((x) => x.status !== 'disposed')) {
        const charge = monthlyDepreciation(a); if (!(charge > 0)) continue;
        const movement = addMovement({asset: a.code, date: v.date, type: 'depreciation', amount: charge, source: 'Depreciation run', reference: v.reference, notes: 'Monthly charge'});
        const c = cat(a.category);
        const result = postAssetJournal('GL-' + movement.id, v.date, `Depreciation · ${a.name}`, '', [{account: c.expenseAccount, party: '', debit: charge, credit: 0}, {account: c.depAccount, party: '', debit: 0, credit: charge}], 'Depreciation', movement.id);
        if (result.error) { failed = result.error; break; }
        total = round2(total + charge);
      }
      if (failed) throw new Error(`Depreciation stopped: ${failed}`);
      DEP_RUNS.push({date: v.date, charge: total});
      notify(`Depreciation run ${money(total)} posted as movements and journals.`);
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
      const carrying = assetCarrying(a), cost = round2(assetCost(a) + assetRevaluation(a)), accumulated = assetAccumulated(a), impairment = assetImpairment(a);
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
function tabFor(form) { return {asset: 'register', category: 'categories', capex: 'acquisitions', depreciation: 'depreciation', impair: 'impairment', transfer: 'transfers', dispose: 'disposals'}[form] || 'register'; }
