// Independent work-in-progress workspace. Projects, production and other cost
// objects are optional relationships; the operational subledger and its posted
// control account are the same records used by project costing.
import {escape as e} from './model.js';
import {PROJECTS, chart, fixture, ITEMS} from './accounting-model.js';
import {SESSION_JOURNALS} from './ledger-store.js';
import {WAREHOUSES, ASSETS, ASSET_CATEGORIES, ASSET_MOVEMENTS, STOCK_MOVES, OPERATIONAL_DOCUMENTS, addBatch, registerStockMovement, allocateBatches, roundQuantity, quantityPrecision, stockQuantityAt, stockTimelineProblem, batchPolicyOf} from './ops-model.js';
import {setting, accountSetting} from './settings-store.js';
import {INVOICES} from './screens.js';
import {PROJECT_COSTS, PROJECT_WIP_RELEASES} from './wip-store.js';
import {postJournal} from './ledger-store.js';
import {runTransaction} from './transaction.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
import {issueValuation, batchIssueCost} from './costing.js';
import {currentUser, can as accessCan, resourceAllowed} from './access-store.js';
import {recalculateWipRelease, reverseWipCost} from './wip-recalc.js';
import {customFieldInputs, readCustomFields, customFieldColumns, customFieldCell} from './custom-fields.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
const WIP_ACCOUNT = accountSetting('wip', 'controlAccount', '103004');
const GENERAL_OBJECT = 'WIP-GENERAL';
const DESTINATIONS = [
  ['103001', 'Inventory — finished goods', 'asset'],
  ['asset:category', 'Fixed asset — selected category', 'asset'],
  ['501001', 'Cost of sales', 'expense'],
  ['502001', 'Operating expenses', 'expense'],
];
const objectName = (code) => code === GENERAL_OBJECT ? 'General WIP — no project' : ((PROJECTS.find((p) => p.code === code) || {}).name || code || 'Unassigned WIP');
const costObjectOf = (record) => record.costObject || record.project || GENERAL_OBJECT;
export function wipCostEffectiveAt(cost, asOf = '') {
  if (asOf && String(cost.date || '') > String(asOf)) return false;
  if (!cost.reversed) return true;
  return Boolean(asOf && cost.reversedAt && String(cost.reversedAt) > String(asOf));
}
export function wipReleaseEffectiveAt(release, asOf = '') {
  if (asOf && String(release.date || '') > String(asOf)) return false;
  if (!release.reversed) return true;
  return Boolean(asOf && release.reversedAt && String(release.reversedAt) > String(asOf));
}
export function wipReleaseAmountAt(release, asOf = '') {
  if (!release) return 0;
  const history = (release.history || []).filter((entry) => entry.at && entry.before !== undefined && entry.after !== undefined).slice().sort((a, b) => String(a.at).localeCompare(String(b.at)));
  if (!history.length) return round2(Number(release.amount) || 0);
  let amount = round2(Number(history[0].before) || 0);
  if (!asOf) return round2(Number(release.amount) || amount);
  for (const entry of history) if (String(entry.at) <= String(asOf)) amount = round2(Number(entry.after) || 0);
  return amount;
}
export const wipBalance = (object) => round2(PROJECT_COSTS.filter((c) => wipCostEffectiveAt(c, '9999-12-31') && (!object || costObjectOf(c) === object) && c.classification === 'capitalise').reduce((n, c) => n + c.amount, 0) - PROJECT_WIP_RELEASES.filter((r) => wipReleaseEffectiveAt(r, '9999-12-31') && (!object || costObjectOf(r) === object)).reduce((n, r) => n + Number(r.amount || 0), 0));
export const wipTotal = () => wipBalance('');
function controlWip(company = 'Northstar Trading', asOf = '2026-11-30') {
  return round2(fixture(company).concat(SESSION_JOURNALS)
    .filter((d) => !d.date || d.date <= asOf)
    .reduce((n, d) => n + (d.lines || []).filter((l) => l.account === WIP_ACCOUNT).reduce((m, l) => m + (Number(l.debit) || 0) - (Number(l.credit) || 0), 0), 0));
}
function pageTabs() { return ''; }
function objectRows() {
  const objects = [...new Set(PROJECT_COSTS.map(costObjectOf))];
  if (!objects.includes(GENERAL_OBJECT) && PROJECT_COSTS.length === 0) objects.push(GENERAL_OBJECT);
  return objects.map((code) => {
    const costs = PROJECT_COSTS.filter((c) => !c.reversed && costObjectOf(c) === code);
    const releases = PROJECT_WIP_RELEASES.filter((r) => !r.reversed && costObjectOf(r) === code);
    return {code, name: objectName(code), capitalised: round2(costs.filter((c) => c.classification === 'capitalise').reduce((n, c) => n + c.amount, 0)), expensed: round2(costs.filter((c) => c.classification !== 'capitalise').reduce((n, c) => n + c.amount, 0)), released: round2(releases.reduce((n, r) => n + r.amount, 0)), balance: wipBalance(code), status: wipBalance(code) > 0.005 ? 'Accumulating' : 'Released'};
  });
}

export function view(tab = 'register', code = '') {
  if (tab === 'costs') return costsView(code);
  if (tab === 'release') return releaseView(code);
  if (tab === 'reconciliation') return reconciliationView();
  if (tab === 'opening') return openingView();
  return registerView();
}

function registerView() {
  const rows = objectRows();
  const total = wipTotal();
  return `<div class="stats"><section class="stat"><span class="stat-label">Open WIP</span><strong class="value numeric">${money(total)}</strong><small>Capitalised less released</small></section><section class="stat"><span class="stat-label">Cost objects</span><strong class="value numeric">${rows.length}</strong><small>Projects or unassigned</small></section><section class="stat"><span class="stat-label">Cost entries</span><strong class="value numeric">${PROJECT_COSTS.filter((c) => !c.reversed).length}</strong><small>Effective source costs</small></section><section class="stat"><span class="stat-label">Releases</span><strong class="value numeric">${PROJECT_WIP_RELEASES.filter((r) => !r.reversed).length}</strong><small>Effective releases</small></section></div>
  <section class="panel"><div class="panel-head"><h2>Cost objects</h2><div class="related">${badge(rows.length + ' cost objects')}<button type="button" class="button primary" data-wip-new="cost">Accumulate cost</button></div></div><div class="table-scroll"><table><thead><tr><th>Cost object</th><th>Name</th><th class="numeric">Capitalised</th><th class="numeric">Expensed</th><th class="numeric">Released</th><th class="numeric">WIP balance</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr class="row-link" data-wip-object="${e(r.code)}"><td class="mono">${e(r.code)}</td><td>${e(r.name)}</td><td class="numeric">${money(r.capitalised)}</td><td class="numeric">${money(r.expensed)}</td><td class="numeric">${money(r.released)}</td><td class="numeric">${money(r.balance)}</td><td>${badge(r.status, r.balance ? 'good' : '')}</td><td class="row-go">›</td></tr>`).join('') || '<tr><td colspan="8">No WIP cost objects yet. Accumulate an eligible cost or start a project.</td></tr>'}</tbody></table></div><div class="table-footer">WIP is independent of Projects. Manufacturing, development, construction, services and capital work can all accumulate against a cost object. Projects remain an optional relationship.</div></section>`;
}

function costsView(code) {
  const rows = PROJECT_COSTS.filter((c) => !code || costObjectOf(c) === code).slice().sort((a, b) => b.date.localeCompare(a.date));
  const costCustom = customFieldColumns('WIP cost');
  return `<section class="panel"><div class="panel-head"><h2>WIP cost accumulation</h2><div class="related">${badge(rows.length + ' entries')}<button type="button" class="button primary" data-wip-new="cost">New cost entry</button></div></div><div class="table-scroll"><table><thead><tr><th>Entry</th><th>Date</th><th>Cost object</th><th>Description</th><th>Class</th><th class="numeric">Amount</th><th>Source</th><th>Journal</th>${costCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map((c) => `<tr><td class="mono">${e(c.id)}</td><td>${e(c.date)}</td><td class="mono">${e(costObjectOf(c))}</td><td>${e(c.description)}</td><td>${c.reversed ? badge('Reversed', 'warn') : badge(c.classification)}</td><td class="numeric">${money(c.amount)}</td><td class="mono">${e(c.sourceId || c.sourceRef || '—')}</td><td class="mono">${e(c.journalId || 'linked WIP')}</td>${costCustom.map(({field}) => `<td>${customFieldCell(c, field)}</td>`).join('')}<td>${c.reversed ? '' : `<button type="button" class="text-button" data-wip-reverse="${e(c.id)}">Reverse</button>`}</td></tr>`).join('') || `<tr><td colspan="${9 + costCustom.length}">No cost accumulation.</td></tr>`}</tbody></table></div><div class="table-footer">Costs are classified as capitalise to WIP, expense in period, or already in WIP (link only). A source document/line identity and remaining eligible amount control duplicate capitalisation.</div></section>
  ${code ? `<section class="panel"><div class="panel-head"><h2>${e(objectName(code))}</h2><span class="badge">WIP ${money(wipBalance(code))}</span></div><div class="panel-body"><div class="related"><button class="button" data-wip-new="release">Release WIP</button><button class="button" data-wip-new="cost">Accumulate cost</button></div></div></section>` : ''}`;
}

function releaseView() {
  const rows = PROJECT_WIP_RELEASES.slice().reverse();
  const releaseCustom = customFieldColumns('WIP release');
  return `<section class="panel"><div class="panel-head"><h2>WIP completion and release</h2><div class="related">${badge(rows.length + ' releases')}<button type="button" class="button primary" data-wip-new="release">New release</button></div></div><div class="table-scroll"><table><thead><tr><th>Release</th><th>Date</th><th>Cost object</th><th class="numeric">Amount</th><th>Status</th><th>Destination</th><th>Reference</th><th>Journal</th>${releaseCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map((r) => `<tr><td class="mono">${e(r.id)}</td><td>${e(r.date)}</td><td class="mono">${e(costObjectOf(r))}</td><td class="numeric">${money(r.amount)}${r.originalAmount !== undefined ? `<small class="secondary"> originally ${money(r.originalAmount)}</small>` : ''}</td><td>${r.reversed ? badge('Reversed', 'warn') : badge('Effective', 'good')}</td><td>${e(r.destination || r.reason || '—')}</td><td>${e(r.reference)}</td><td class="mono">${e(r.journalId)}</td>${releaseCustom.map(({field}) => `<td>${customFieldCell(r, field)}</td>`).join('')}<td><button type="button" class="text-button" data-wip-correct="${e(r.id)}">Correct</button></td></tr>`).join('') || `<tr><td colspan="${9 + releaseCustom.length}">No WIP released.</td></tr>`}</tbody></table></div><div class="table-footer">A release may recognise inventory, an asset, cost of sales or another policy-specific destination. It is not forced through operating expense. Corrections retain the original release and post a linked WIP adjustment.</div></section>`;
}

function reconciliationView() {
  const operational = wipTotal();
  const control = controlWip();
  const difference = round2(operational - control);
  return `<section class="panel"><div class="panel-head"><h2>WIP reconciliation</h2><div class="related">${badge(Math.abs(difference) < 0.005 ? 'Reconciled' : 'Difference', Math.abs(difference) < 0.005 ? 'good' : 'warn')}${badge('As at 30 Nov 2026')}</div></div><div class="panel-body"><div class="record-summary"><div><small>Operational WIP subledger</small>${money(operational)}</div><div><small>Posted control account 103004</small>${money(control)}</div><div><small>Difference</small>${money(difference)}</div></div><p class="form-note">The operational subledger derives from capitalised cost entries less releases. The control balance is read from posted journals to the same date. A difference is shown here and is never spread across cost objects or hidden by a plug.</p><div class="related"><button class="button" data-module="reports" data-tab="trial">Open trial balance</button><button class="button" data-module="accounting" data-tab="ledger">Open general ledger</button></div></div><div class="table-scroll"><table><thead><tr><th>Cost object</th><th class="numeric">Operational WIP</th><th>Status</th></tr></thead><tbody>${objectRows().map((r) => `<tr><td>${e(r.code)} · ${e(r.name)}</td><td class="numeric">${money(r.balance)}</td><td>${badge(r.balance ? 'Open' : 'Released', r.balance ? '' : 'good')}</td></tr>`).join('')}</tbody><tfoot><tr><td>Total</td><td class="numeric">${money(operational)}</td><td>${badge(Math.abs(difference) < 0.005 ? 'Control agrees' : 'Investigate ' + money(difference), Math.abs(difference) < 0.005 ? 'good' : 'warn')}</td></tr></tfoot></table></div></section>`;
}

function openingView() {
  return `<section class="panel"><div class="panel-head"><h2>Opening WIP</h2><span class="badge">Migration</span></div><div class="panel-body"><p>Opening WIP is imported through the Import module with cost-object identity, source evidence, original dates and classification. Opening WIP is a separate batch from ordinary cost accumulation.</p><div class="related"><button class="button" data-module="import" data-tab="opening">Open opening migration</button></div></div></section>`;
}

function sourceLineAmount(line) {
  const qty = Number(line.qty) || 0;
  const price = Number(line.price) || 0;
  const discount = Number(line.discountValue) || 0;
  const factor = line.discountType === 'percent' ? (1 - discount / 100) : 1;
  return round2(Math.max(0, qty * price * factor - (line.discountType === 'amount' ? discount : 0)));
}
function sourceDescriptor(doc, line, index) {
  const amount = sourceLineAmount(line);
  if (!(amount > 0.005)) return null;
  const warehouse = doc.warehouse || ((WAREHOUSES.find((w) => w.location === doc.location) || {}).code) || 'WH-KHI';
  return {key: `${doc.id}|${index + 1}`, docId: doc.id, lineNo: index + 1, date: doc.date, party: doc.party, description: line.description || line.item || 'Purchase line', account: line.account, amount, type: doc.docType || 'purchase-bill', item: line.item || '', qty: Number(line.qty) || 0, warehouse, inventoryRelated: /^103/.test(String(line.account || ''))};
}
export function wipSources() {
  const sources = [];
  for (const doc of OPERATIONAL_DOCUMENTS.filter((d) => d.kind === 'purchase' && d.state === 'posted')) {
    (doc.lines || []).forEach((line, index) => { const source = sourceDescriptor(doc, line, index); if (source) sources.push(source); });
  }
  for (const doc of INVOICES.filter((d) => d.kind === 'purchase' && (d.state || 'posted') === 'posted' && !d.deleted)) {
    (doc.lines || []).forEach((line, index) => { const source = sourceDescriptor(doc, line, index); if (source) sources.push(source); });
  }
  return sources;
}
function sourceKey(cost) { return cost.sourceKey || cost.sourceRef || `${cost.sourceId || ''}|${cost.sourceLine || ''}`; }
function sourceAllocated(key, asOf = '') { return round2(PROJECT_COSTS.filter((c) => wipCostEffectiveAt(c, asOf || '9999-12-31') && sourceKey(c) === key).reduce((n, c) => n + Number(c.requestedAmount ?? c.amount ?? 0), 0)); }
export function wipSourceAvailableAt(key, asOf = '') { const source = wipSources().find((s) => s.key === key); if (!source) return 0; if (asOf && String(source.date || '') > asOf) return 0; return round2(Math.max(0, source.amount - sourceAllocated(key, asOf))); }
export function wipSourceAvailable(key) { return wipSourceAvailableAt(key, ''); }
export const wipBalanceAt = (object, asOf = '') => round2(PROJECT_COSTS.filter((c) => wipCostEffectiveAt(c, asOf) && (!object || costObjectOf(c) === object) && c.classification === 'capitalise').reduce((n, c) => n + c.amount, 0) - PROJECT_WIP_RELEASES.filter((r) => wipReleaseEffectiveAt(r, asOf) && (!object || costObjectOf(r) === object)).reduce((n, r) => n + wipReleaseAmountAt(r, asOf), 0));

function costEditor() {
  const objectCodes = [...new Set([GENERAL_OBJECT, ...PROJECTS.filter((p) => p.status !== 'closed').map((p) => p.code), ...PROJECT_COSTS.map(costObjectOf)])];
  const objectOptions = objectCodes.map((code) => `<option value="${e(code)}">${e(code)} · ${e(objectName(code))}</option>`).join('');
  const sources = wipSources().map((source) => ({...source, available: wipSourceAvailable(source.key)})).filter((source) => source.available > 0.005);
  const sourceOptions = sources.map((source) => `<option value="${e(source.key)}" data-description="${e(source.description)}" data-account="${e(source.account)}" data-party="${e(source.party)}" data-available="${source.available}" data-type="${e(source.type)}" data-doc="${e(source.docId)}" data-line="${source.lineNo}">${e(source.docId)} · L${source.lineNo} · ${e(source.description)} · available ${money(source.available)}</option>`).join('');
  return `<section class="panel"><div class="panel-head"><h2>Accumulate WIP cost</h2><span class="badge">Dedicated entry</span></div><form data-wip-cost-form data-form-def="WIP cost" class="panel-body form-grid">
    <label>Cost object<input name="project" list="wip-object-list" value="${GENERAL_OBJECT}" required><datalist id="wip-object-list">${objectOptions}</datalist></label>
    <label>Date<input name="date" type="date" value="2026-11-30" required></label>
    <label class="wide">Eligible source document line<select name="sourceRef" data-wip-source-select required><option value="">Choose a purchase or expense line</option>${sourceOptions}</select></label>
    <label>Description<input name="description" maxlength="120" required></label>
    <label>Classification<select name="classification"><option value="capitalise">Capitalise to WIP</option><option value="expense">Expense in period</option><option value="wip">Already in WIP — link only</option></select></label>
    <label>Source account<input name="sourceAccount" readonly></label>
    <label>Source party<input name="sourceParty" readonly></label>
    <label>Available amount<input name="available" readonly value="0.00"></label>
    <label>Eligible amount<input name="amount" inputmode="decimal" required placeholder="0.00"></label>
    ${customFieldInputs('WIP cost', {})}
    <div class="related"><button class="button primary">Save cost entry</button><button type="button" class="button" data-wip-cancel>Cancel</button></div>
    <p class="form-note wide">The source line is a recorded purchase relationship, not a free-text reference. Partial allocations are allowed across multiple cost objects until the eligible amount is exhausted. Reversed entries release their remaining amount.</p>
  </form></section>`;
}

function releaseEditor() {
  const objects = [...new Set([GENERAL_OBJECT, ...PROJECT_COSTS.map(costObjectOf), ...PROJECT_WIP_RELEASES.map(costObjectOf)])];
  const objectOptions = objects.map((code) => `<option value="${e(code)}">${e(code)} · ${e(objectName(code))} · ${money(wipBalance(code))}</option>`).join('');
  return `<section class="panel"><div class="panel-head"><h2>Release WIP</h2><span class="badge">Dedicated entry</span></div><form data-wip-release-form data-form-def="WIP release" class="panel-body form-grid">
    <label>Cost object<input name="project" list="wip-release-object-list" value="${objects[0] || GENERAL_OBJECT}" required><datalist id="wip-release-object-list">${objectOptions}</datalist></label>
    <label>Date<input name="date" type="date" value="2026-11-30" required></label>
    <label>Amount<input name="amount" inputmode="decimal" required></label>
    <label>Destination<select name="destination">${DESTINATIONS.map(([code, label]) => `<option value="${code}">${code} · ${e(label)}</option>`).join('')}</select></label>
    <label>Inventory output item<select name="outputItem"><option value="">Not an inventory release</option>${ITEMS.filter((i) => i.tracked && (i.status || 'Active') !== 'Archived').map((i) => `<option value="${e(i.code)}">${e(i.code)} · ${e(i.name)}</option>`).join('')}</select></label>
    <label>Inventory quantity<input name="outputQty" inputmode="decimal" placeholder="Required for inventory"></label>
    <label>Inventory warehouse<select name="outputWarehouse"><option value="">Not an inventory release</option>${WAREHOUSES.map((w) => `<option value="${e(w.code)}">${e(w.code)} · ${e(w.name)}</option>`).join('')}</select></label>
    <label>Asset code<input name="assetCode" maxlength="20" placeholder="Required for fixed asset"></label>
    <label>Asset name<input name="assetName" maxlength="70" placeholder="Required for fixed asset"></label>
    <label>Asset category<select name="assetCategory">${ASSET_CATEGORIES.map((c) => `<option value="${e(c.code)}">${e(c.name)}</option>`).join('')}</select></label>
    <label>Reference<input name="reference" maxlength="60" required></label>
    <label class="wide">Reason<input name="reason" maxlength="120" required></label>
    ${customFieldInputs('WIP release', {})}
    <div class="related"><button class="button primary">Post release</button><button type="button" class="button" data-wip-cancel>Cancel</button></div>
    <p class="form-note wide">The destination is a policy decision. Inventory and asset destinations are distinct from cost-of-sales and expense recognition. The release cannot exceed the cost object's WIP balance.</p>
  </form></section>`;
}

function releaseCorrectionEditor(code) {
  const release = PROJECT_WIP_RELEASES.find((r) => r.id === code);
  if (!release) return `<section class="panel"><div class="panel-body"><p>WIP release not found.</p><div class="related"><button class="button" data-wip-cancel>Back to releases</button></div></div></section>`;
  return `<section class="panel"><div class="panel-head"><h2>Correct ${e(release.id)}</h2><span class="badge">Linked correction</span></div><form data-wip-correction-form class="panel-body form-grid">
    <input type="hidden" name="correctionId" value="WIP-CORR-${e(release.id)}-${(release.history || []).length + 1}">
    <label>Correction event<input value="WIP-CORR-${e(release.id)}-${(release.history || []).length + 1}" disabled></label>
    <label>Release<input value="${e(release.id)}" disabled></label>
    <label>Cost object<input value="${e(costObjectOf(release))}" disabled></label>
    <label>Destination<input value="${e(release.destination || release.destinationAccount || '—')}" disabled></label>
    <label>Original amount<input value="${money(release.amount)}" disabled></label>
    <label>Corrected amount<input name="amount" inputmode="decimal" required value="${e(release.amount)}"></label>
    <label>Date<input name="date" type="date" value="${e(BUSINESS_TODAY)}" required></label>
    <label class="wide">Reason<input name="reason" maxlength="160" required placeholder="Why the release value changed"></label>
    <div class="related"><button class="button primary">Post linked correction</button><button type="button" class="button" data-wip-cancel>Cancel</button></div>
    <p class="form-note wide">The original release, output movement and asset acquisition remain retained. Inventory/batch value, asset cost and depreciation are recalculated; the difference posts through WIP control 103004.</p>
  </form></section>`;
}

export function editor(form = 'cost', code = '') {
  if (form === 'release-correction') return releaseCorrectionEditor(code);
  if (form === 'release') return releaseEditor();
  return costEditor();
}

export function bind(render, notify, navigate) {
  document.querySelectorAll('[data-wip-new]').forEach((b) => b.addEventListener('click', () => navigate({module: 'wip', tab: b.dataset.wipNew === 'release' ? 'release' : 'costs', mode: 'editor', form: b.dataset.wipNew === 'release' ? 'release' : 'cost'})));
  document.querySelectorAll('[data-wip-object]').forEach((tr) => { tr.tabIndex = 0; tr.addEventListener('click', () => navigate({module: 'wip', tab: 'costs', code: tr.dataset.wipObject})); });
  document.querySelectorAll('[data-wip-correct]').forEach((b) => b.addEventListener('click', () => navigate({module: 'wip', tab: 'release', mode: 'editor', form: 'release-correction', code: b.dataset.wipCorrect})));
  document.querySelectorAll('[data-wip-reverse]').forEach((b) => b.addEventListener('click', () => { if (!confirm('Reverse this WIP cost and release its remaining source allocation?')) return; const result = reverseWipCost({costId: b.dataset.wipReverse, sourceId: 'WIP-COST-REV-' + b.dataset.wipReverse, reason: 'Reversed from WIP register'}); if (!result.ok) { notify(result.reason); return; } notify('WIP cost reversed; the source allocation is available again.'); render(); }));
  document.querySelectorAll('[data-wip-cancel]').forEach((b) => b.addEventListener('click', () => navigate({module: 'wip', tab: 'register'})));
  const wipSource = document.querySelector('[data-wip-source-select]');
  wipSource?.addEventListener('change', () => {
    const form = wipSource.closest('form'); const option = wipSource.selectedOptions[0]; if (!form || !option) return;
    form.elements.description.value = option.dataset.description || '';
    form.elements.sourceAccount.value = option.dataset.account || '';
    form.elements.sourceParty.value = option.dataset.party || '';
    form.elements.available.value = option.dataset.available || '0.00';
    form.elements.amount.value = option.dataset.available || '';
  });
  document.querySelector('[data-wip-cost-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form));
    const source = wipSources().find((entry) => entry.key === v.sourceRef);
    if (!source) { notify('Choose an eligible recorded source document line.'); return; }
    try {
      const result = commandWipCost({
        costObject: v.project,
        sourceDocument: source.docId,
        sourceLine: source.lineNo,
        amount: v.amount,
        date: v.date,
        classification: v.classification,
        description: v.description,
        custom: readCustomFields(form, 'WIP cost', {}),
      }, {type: 'ui', actor: currentUser().id});
      notify(`WIP cost ${result.documents[0].id} saved and accumulated through the canonical service.`);
      globalThis.__SAVEN_AUDIT__?.({module: 'wip', record: result.documents[0].id, action: 'WIP cost accumulated', category: 'Accounting', reason: v.classification});
    } catch (error) {
      notify(`WIP cost was not saved: ${error.message}`);
      return;
    }
    navigate({module: 'wip', tab: 'costs'});
  });
  document.querySelector('[data-wip-release-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form));
    try {
      const result = commandWipRelease({
        costObject: v.project,
        amount: v.amount,
        date: v.date,
        destination: v.destination,
        reference: v.reference,
        reason: v.reason,
        outputItem: v.outputItem,
        outputQty: v.outputQty,
        outputWarehouse: v.outputWarehouse,
        assetCode: v.assetCode,
        assetName: v.assetName,
        assetCategory: v.assetCategory,
        custom: readCustomFields(form, 'WIP release', {}),
      }, {type: 'ui', actor: currentUser().id});
      notify(`WIP released: ${result.documents[0].id} posted through the canonical service.`);
      globalThis.__SAVEN_AUDIT__?.({module: 'wip', record: result.documents[0].id, action: 'WIP released', category: 'Accounting', reason: v.reason});
    } catch (error) {
      notify(`WIP release failed: ${error.message}`);
      return;
    }
    navigate({module: 'wip', tab: 'release'});
  });
  document.querySelector('[data-wip-correction-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!accessCan('wip', 'release', 'edit')) { notify('The current user is not permitted to correct WIP releases.'); return; } const form = ev.target; if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form));
    const releaseId = (document.querySelector('[data-wip-correction-form]')?.closest('section')?.querySelector('.panel-head h2')?.textContent || '').replace(/^Correct\s+/, '').trim();
    const result = recalculateWipRelease({releaseId, newAmount: v.amount, date: v.date, sourceId: v.correctionId, reason: v.reason || 'WIP release correction'});
    if (!result.ok) { notify(result.reason); return; }
    globalThis.__SAVEN_AUDIT__?.({module: 'wip', record: releaseId, action: 'WIP release corrected', category: 'Accounting', reason: v.reason});
    notify(result.difference ? `Release corrected by ${money(result.difference)}; linked WIP adjustment posted.` : 'Corrected amount matches the retained release.');
    navigate({module: 'wip', tab: 'release'});
  });
}

/* Canonical command adapters. Same source eligibility, period and control
   logic as the dedicated WIP workspace. */
function issueInventoryForWip({source, amount, date, id, classification = 'capitalise'}) {
  if (!source.inventoryRelated) return [];
  const item = ITEMS.find((entry) => entry.code === source.item);
  if (!item || !item.tracked) throw new Error(`Source line ${source.docId}:L${source.lineNo} credits an inventory account but has no tracked item. Link a tracked stock source before capitalising it.`);
  if (!(Number(source.qty) > 0)) throw new Error(`Source line ${source.docId}:L${source.lineNo} has no quantity to issue from inventory.`);
  const issueQty = roundQuantity(Number(source.qty) * (Number(amount) / Number(source.amount)), source.item);
  if (!(issueQty > 0)) throw new Error('The capitalised amount is too small for the item quantity precision; adjust the amount or quantity.');
  const tolerance = 0.5 / (10 ** quantityPrecision(source.item));
  let warehouse = source.warehouse;
  if (stockQuantityAt(source.item, warehouse, date) + tolerance < issueQty) {
    const alternative = WAREHOUSES.map((entry) => entry.code).find((code) => stockQuantityAt(source.item, code, date) + tolerance >= issueQty);
    if (alternative) warehouse = alternative;
  }
  const available = stockQuantityAt(source.item, warehouse, date);
  if (issueQty > available + tolerance) throw new Error(`Only ${available} of ${source.item} is available in ${warehouse} as at ${date}; the WIP capitalisation needs ${issueQty}.`);
  const timeline = stockTimelineProblem({item: source.item, warehouse, proposed: {id: 'MV-WIP-PROPOSED-' + id, date, type: 'issue', item: source.item, warehouse, qty: -issueQty, value: -Number(amount), source: 'WIP cost', sourceType: 'wip-cost-issue'}});
  if (timeline) throw new Error(timeline);
  let picks;
  if (batchPolicyOf(source.item) === 'none') {
    const valuation = issueValuation({item: source.item, warehouse, qty: issueQty, date});
    picks = [{batch: '', qty: issueQty, unitCost: valuation.unitCost, value: valuation.value}];
  } else {
    const allocated = allocateBatches(source.item, warehouse, issueQty, '', date);
    picks = batchIssueCost({item: source.item, warehouse, qty: issueQty, date, picks: allocated});
  }
  const value = round2(picks.reduce((sum, pick) => sum + Number(pick.value || 0), 0));
  if (!(value > 0)) throw new Error('The canonical inventory engine returned no value for the WIP consumption.');
  const movements = picks.map((pick, index) => registerStockMovement({
    id: `MV-WIP-${id}-${index + 1}`, date, type: 'issue', item: source.item, warehouse,
    qty: -Number(pick.qty), unitCost: Number(pick.unitCost) || 0, value: -round2(Number(pick.value) || 0),
    source: 'WIP cost', sourceType: 'wip-cost-issue', sourceDocument: source.docId, reference: id,
    project: '', location: warehouse, reason: `WIP cost ${id}`, batch: pick.batch || '',
    wipAccount: WIP_ACCOUNT, inventoryAccount: source.account, cogsAccount: WIP_ACCOUNT, destinationAccount: classification === 'capitalise' ? WIP_ACCOUNT : '502001',
  }));
  return {movements, value};
}

export function commandWipCost(payload, attribution = {}) {
  const amount = round2(payload.amount);
  if (!(amount > 0)) throw new Error('WIP amount must be greater than zero.');
  if (!['capitalise', 'expense', 'wip'].includes(payload.classification)) throw new Error('Choose a valid WIP classification.');
  const lock = postingProblem(payload.date); if (lock) throw new Error(lock);
  const source = wipSources().find((entry) => entry.docId === payload.sourceDocument && String(entry.lineNo) === String(payload.sourceLine));
  if (!source) throw new Error('Choose an eligible recorded source document line.');
  if (String(source.date || '') > String(payload.date || '')) throw new Error(`The source line ${source.docId}:L${source.lineNo} is dated ${source.date}; it cannot support an earlier WIP accumulation on ${payload.date}.`);
  const available = wipSourceAvailableAt(source.key, payload.date);
  if (amount > available + 0.005) throw new Error(`The amount exceeds the ${available} remaining eligible amount on ${source.docId} line ${source.lineNo} as at ${payload.date}.`);
  const totalAllocated = round2(PROJECT_COSTS.filter((cost) => !cost.reversed && sourceKey(cost) === source.key).reduce((sum, cost) => sum + Number(cost.requestedAmount ?? cost.amount ?? 0), 0));
  if (totalAllocated + amount > Number(source.amount || 0) + 0.005) throw new Error(`A backdated accumulation would raise total allocations on ${source.docId} line ${source.lineNo} to ${round2(totalAllocated + amount)}, above the original eligible ${source.amount}.`);
  const id = 'WIP-C-' + String(PROJECT_COSTS.length + 1).padStart(4, '0');
  let journalId = '';
  let stockMovementIds = [];
  let capitalized = amount;
  const costObject = String(payload.costObject || GENERAL_OBJECT).trim() || GENERAL_OBJECT;
  if (PROJECTS.some((p) => p.code === costObject) && !resourceAllowed('projects', costObject)) throw new Error('The cost object is outside the current resource scope.');
  const project = PROJECTS.some((p) => p.code === costObject) ? costObject : '';
  runTransaction(() => {
    let debit = payload.classification === 'capitalise' ? WIP_ACCOUNT : '502001';
    if (source.inventoryRelated && payload.classification !== 'wip') {
      const issued = issueInventoryForWip({source, amount, date: payload.date, id, classification: payload.classification});
      stockMovementIds = issued.movements.map((movement) => movement.id);
      capitalized = issued.value;
      debit = payload.classification === 'capitalise' ? WIP_ACCOUNT : '502001';
    }
    if (payload.classification !== 'wip') {
      journalId = 'GL-' + id;
      postJournal({id: journalId, date: payload.date, narrative: `WIP cost ${costObject} · ${payload.description || source.description}`, party: source.party || '', source: 'WIP', subtype: payload.classification === 'capitalise' ? 'Cost accumulation' : 'Expense', lines: [{account: debit, project, debit: capitalized, credit: 0}, {account: source.account, party: source.party || '', project, debit: 0, credit: capitalized}], reference: source.docId});
    }
    PROJECT_COSTS.push({id, costObject, project, date: payload.date, description: payload.description || source.description, amount: capitalized, requestedAmount: amount, classification: payload.classification, sourceType: source.type, sourceId: source.docId, sourceAttribution: {...attribution, command: 'wip.cost.accumulate'}, custom: payload.custom || {}, sourceLine: String(source.lineNo), sourceKey: source.key, sourceAmount: source.amount, sourceDate: source.date, sourceAccount: source.account, sourceParty: source.party || '', sourceRef: `${source.docId}:L${source.lineNo}`, journalId, stockMovementIds});
  }, 'command-wip-cost');
  return {ok: true, status: 'posted', documents: [{type: 'wip-cost', id, journalId}], totals: {amount: capitalized}, balance: wipBalance(costObject)};
}

function wipTimelineEvents(object) {
  const events = [];
  for (const cost of PROJECT_COSTS.filter((entry) => entry.classification === 'capitalise' && costObjectOf(entry) === object)) {
    if (cost.reversed && !cost.reversedAt) continue;
    events.push({date: String(cost.date || ''), delta: Number(cost.amount || 0), order: 0});
    if (cost.reversed && cost.reversedAt) events.push({date: String(cost.reversedAt), delta: -Number(cost.amount || 0), order: 3});
  }
  for (const release of PROJECT_WIP_RELEASES.filter((entry) => costObjectOf(entry) === object)) {
    if (release.reversed && !release.reversedAt) continue;
    const history = (release.history || []).filter((entry) => entry.at && entry.before !== undefined && entry.after !== undefined).slice().sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const dates = [...new Set([String(release.date || ''), ...history.map((entry) => String(entry.at))].filter(Boolean))].sort();
    let previous = 0;
    for (const date of dates) {
      const amount = wipReleaseAmountAt(release, date);
      events.push({date, delta: -(amount - previous), order: 2});
      previous = amount;
    }
    if (release.reversed && release.reversedAt) events.push({date: String(release.reversedAt), delta: previous, order: 3});
  }
  return events;
}
function wipTimelineValid(object, candidateDate, candidateAmount, candidateDelta = -1) {
  const events = [
    ...wipTimelineEvents(object),
    {date: String(candidateDate || ''), delta: Number(candidateDelta) * Number(candidateAmount || 0), order: 1},
  ].sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  let balance = 0;
  for (const event of events) {
    balance = round2(balance + event.delta);
    if (balance < -0.005) return false;
  }
  return true;
}

export function commandWipRelease(payload, attribution = {}) {
  const amount = round2(payload.amount);
  if (!(amount > 0)) throw new Error('WIP release amount must be greater than zero.');
  if (!payload.reference) throw new Error('A WIP release reference is required.');
  if (!payload.reason) throw new Error('A WIP release reason is required.');
  const object = String(payload.costObject || GENERAL_OBJECT).trim() || GENERAL_OBJECT;
  const availableAt = wipBalanceAt(object, payload.date);
  if (!(amount <= availableAt + 0.005)) throw new Error(`The release exceeds the ${availableAt} WIP balance available as at ${payload.date}.`);
  if (!wipTimelineValid(object, payload.date, amount)) throw new Error(`The release would make WIP negative at a later date. Review the complete subsequent release timeline before correcting this transaction.`);
  const lock = postingProblem(payload.date); if (lock) throw new Error(lock);
  const destination = DESTINATIONS.find(([code]) => code === payload.destination);
  if (!destination) throw new Error('Choose a valid release destination.');
  if (payload.destination === '103001') {
    const item = ITEMS.find((i) => i.code === payload.outputItem);
    if (!item || !item.tracked) throw new Error('Choose a tracked inventory item for an inventory release.');
    if (!(Number(payload.outputQty) > 0)) throw new Error('Inventory quantity must be greater than zero.');
    if (!WAREHOUSES.some((w) => w.code === payload.outputWarehouse)) throw new Error('Choose a valid output warehouse.');
    if (!resourceAllowed('items', payload.outputItem) || !resourceAllowed('warehouses', payload.outputWarehouse)) throw new Error('The output item or warehouse is outside the current resource scope.');
  }
  if (payload.destination === 'asset:category') {
    if (!String(payload.assetCode || '').trim() || !String(payload.assetName || '').trim()) throw new Error('An asset release needs an asset code and name.');
    if (ASSETS.some((a) => a.code === String(payload.assetCode).trim())) throw new Error('That asset code already exists.');
    if (!ASSET_CATEGORIES.some((c) => c.code === payload.assetCategory)) throw new Error('Choose a valid asset category.');
  }
  const id = 'WIP-R-' + String(PROJECT_WIP_RELEASES.length + 1).padStart(3, '0');
  const costObject = object;
  if (PROJECTS.some((p) => p.code === costObject) && !resourceAllowed('projects', costObject)) throw new Error('The cost object is outside the current resource scope.');
  const project = PROJECTS.some((p) => p.code === costObject) ? costObject : '';
  const assetCategory = payload.destination === 'asset:category' ? ASSET_CATEGORIES.find((c) => c.code === payload.assetCategory) : null;
  const destinationAccount = payload.destination === 'asset:category' ? assetCategory.assetAccount : payload.destination;
  let outputRef = '';
  runTransaction(() => {
    const journalId = 'GL-' + id;
    postJournal({id: journalId, date: payload.date, narrative: `WIP release ${costObject} · ${payload.reason}`, source: 'WIP', subtype: 'Release', reference: payload.reference, links: {wipRelease: id}, lines: [{account: destinationAccount, project, debit: amount, credit: 0}, {account: WIP_ACCOUNT, project, debit: 0, credit: amount}]});
    if (payload.destination === '103001') {
      const qty = roundQuantity(Number(payload.outputQty), payload.outputItem); const unitCost = amount / qty;
      const batch = addBatch({item: payload.outputItem, warehouse: payload.outputWarehouse, qty, unitCost, source: 'WIP release', reference: id, received: payload.date});
      batch.unitCost = unitCost; batch.value = amount;
      const movement = registerStockMovement({id: 'MV-WIP-' + id, date: payload.date, type: 'receipt', item: payload.outputItem, warehouse: payload.outputWarehouse, qty, unitCost, value: amount, source: 'WIP release', sourceType: 'wip-release-output', sourceDocument: id, reference: id, project, location: payload.outputWarehouse, reason: payload.reason, batch: batch.id, inventoryAccount: destinationAccount});
      outputRef = batch.id;
      PROJECT_WIP_RELEASES.push({id, costObject, project, date: payload.date, amount, reference: payload.reference, reason: payload.reason, destination: destination[1], destinationAccount, journalId, outputRef, outputMoveId: movement.id, outputItem: payload.outputItem || '', outputQty: qty, outputWarehouse: payload.outputWarehouse || '', assetCode: payload.assetCode || '', custom: payload.custom || {}, sourceAttribution: {...attribution, command: 'wip.release'}});
    } else if (payload.destination === 'asset:category') {
      const asset = {code: String(payload.assetCode).trim(), name: String(payload.assetName).trim(), category: payload.assetCategory, location: 'HQ', custodian: currentUser().name, date: payload.date, inService: payload.date, cost: amount, residual: 0, life: setting('assets', 'defaultLife', 7), method: setting('assets', 'defaultMethod', 'straight line'), rate: 0, status: 'in use', serial: '', supplier: '', invoiceRef: id};
      ASSETS.push(asset);
      ASSET_MOVEMENTS.push({id: 'AM-WIP-' + id, asset: asset.code, date: payload.date, type: 'acquisition', amount, source: 'WIP release', sourceType: 'asset-capitalisation', sourceDocument: id, reference: id, notes: payload.reason, assetAccount: destinationAccount});
      outputRef = asset.code;
      PROJECT_WIP_RELEASES.push({id, costObject, project, date: payload.date, amount, reference: payload.reference, reason: payload.reason, destination: destination[1], destinationAccount, journalId, outputRef, outputItem: '', outputQty: 0, outputWarehouse: '', assetCode: asset.code, custom: payload.custom || {}, sourceAttribution: {...attribution, command: 'wip.release'}});
    } else {
      PROJECT_WIP_RELEASES.push({id, costObject, project, date: payload.date, amount, reference: payload.reference, reason: payload.reason, destination: destination[1], destinationAccount, journalId, outputRef, outputItem: '', outputQty: 0, outputWarehouse: '', assetCode: '', custom: payload.custom || {}, sourceAttribution: {...attribution, command: 'wip.release'}});
    }
  }, 'command-wip-release');
  const releaseRecord = PROJECT_WIP_RELEASES.find((r) => r.id === id);
  if (releaseRecord) releaseRecord.sourceAttribution = {...attribution, command: 'wip.release'};
  return {ok: true, status: 'posted', documents: [{type: 'wip-release', id, outputRef, destination: destination[0]}], totals: {amount}, balance: wipBalance(costObject)};
}
