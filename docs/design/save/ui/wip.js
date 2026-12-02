// Independent work-in-progress workspace. Projects, production and other cost
// objects are optional relationships; the operational subledger and its posted
// control account are the same records used by project costing.
import {escape as e} from './model.js';
import {PROJECTS, chart, fixture, ITEMS} from './accounting-model.js';
import {SESSION_JOURNALS} from './ledger-store.js';
import {WAREHOUSES, ASSETS, ASSET_CATEGORIES, ASSET_MOVEMENTS, STOCK_MOVES, addBatch, registerStockMovement} from './ops-model.js';
import {setting, accountSetting} from './settings-store.js';
import {PROJECT_COSTS, PROJECT_WIP_RELEASES} from './screens.js';
import {postJournal} from './ledger-store.js';
import {runTransaction} from './transaction.js';
import {postingProblem, BUSINESS_TODAY} from './periods.js';
import {currentUser, can as accessCan} from './access-store.js';
import {recalculateWipRelease} from './wip-recalc.js';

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
export const wipBalance = (object) => round2(PROJECT_COSTS.filter((c) => (!object || costObjectOf(c) === object) && c.classification === 'capitalise').reduce((n, c) => n + c.amount, 0) - PROJECT_WIP_RELEASES.filter((r) => !object || costObjectOf(r) === object).reduce((n, r) => n + r.amount, 0));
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
    const costs = PROJECT_COSTS.filter((c) => costObjectOf(c) === code);
    const releases = PROJECT_WIP_RELEASES.filter((r) => costObjectOf(r) === code);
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
  return `<div class="stats"><section class="stat"><span class="stat-label">Open WIP</span><strong class="value numeric">${money(total)}</strong><small>Capitalised less released</small></section><section class="stat"><span class="stat-label">Cost objects</span><strong class="value numeric">${rows.length}</strong><small>Projects or unassigned</small></section><section class="stat"><span class="stat-label">Cost entries</span><strong class="value numeric">${PROJECT_COSTS.length}</strong><small>Eligible source costs</small></section><section class="stat"><span class="stat-label">Releases</span><strong class="value numeric">${PROJECT_WIP_RELEASES.length}</strong><small>Partial or complete</small></section></div>
  <section class="panel"><div class="panel-head"><h2>Cost objects</h2><div class="related">${badge(rows.length + ' cost objects')}<button type="button" class="button primary" data-wip-new="cost">Accumulate cost</button></div></div><div class="table-scroll"><table><thead><tr><th>Cost object</th><th>Name</th><th class="numeric">Capitalised</th><th class="numeric">Expensed</th><th class="numeric">Released</th><th class="numeric">WIP balance</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr class="row-link" data-wip-object="${e(r.code)}"><td class="mono">${e(r.code)}</td><td>${e(r.name)}</td><td class="numeric">${money(r.capitalised)}</td><td class="numeric">${money(r.expensed)}</td><td class="numeric">${money(r.released)}</td><td class="numeric">${money(r.balance)}</td><td>${badge(r.status, r.balance ? 'good' : '')}</td><td class="row-go">›</td></tr>`).join('') || '<tr><td colspan="8">No WIP cost objects yet. Accumulate an eligible cost or start a project.</td></tr>'}</tbody></table></div><div class="table-footer">WIP is independent of Projects. Manufacturing, development, construction, services and capital work can all accumulate against a cost object. Projects remain an optional relationship.</div></section>`;
}

function costsView(code) {
  const rows = PROJECT_COSTS.filter((c) => !code || costObjectOf(c) === code).slice().sort((a, b) => b.date.localeCompare(a.date));
  return `<section class="panel"><div class="panel-head"><h2>WIP cost accumulation</h2><div class="related">${badge(rows.length + ' entries')}<button type="button" class="button primary" data-wip-new="cost">New cost entry</button></div></div><div class="table-scroll"><table><thead><tr><th>Entry</th><th>Date</th><th>Cost object</th><th>Description</th><th>Class</th><th class="numeric">Amount</th><th>Source</th><th>Journal</th></tr></thead><tbody>${rows.map((c) => `<tr><td class="mono">${e(c.id)}</td><td>${e(c.date)}</td><td class="mono">${e(costObjectOf(c))}</td><td>${e(c.description)}</td><td>${badge(c.classification)}</td><td class="numeric">${money(c.amount)}</td><td class="mono">${e(c.sourceId || c.sourceRef || '—')}</td><td class="mono">${e(c.journalId || 'linked WIP')}</td></tr>`).join('') || '<tr><td colspan="8">No cost accumulation.</td></tr>'}</tbody></table></div><div class="table-footer">Costs are classified as capitalise to WIP, expense in period, or already in WIP (link only). A source document/line identity and remaining eligible amount control duplicate capitalisation.</div></section>
  ${code ? `<section class="panel"><div class="panel-head"><h2>${e(objectName(code))}</h2><span class="badge">WIP ${money(wipBalance(code))}</span></div><div class="panel-body"><div class="related"><button class="button" data-wip-new="release">Release WIP</button><button class="button" data-wip-new="cost">Accumulate cost</button></div></div></section>` : ''}`;
}

function releaseView() {
  const rows = PROJECT_WIP_RELEASES.slice().reverse();
  return `<section class="panel"><div class="panel-head"><h2>WIP completion and release</h2><div class="related">${badge(rows.length + ' releases')}<button type="button" class="button primary" data-wip-new="release">New release</button></div></div><div class="table-scroll"><table><thead><tr><th>Release</th><th>Date</th><th>Cost object</th><th class="numeric">Amount</th><th>Destination</th><th>Reference</th><th>Journal</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr><td class="mono">${e(r.id)}</td><td>${e(r.date)}</td><td class="mono">${e(costObjectOf(r))}</td><td class="numeric">${money(r.amount)}${r.originalAmount !== undefined ? `<small class="secondary"> originally ${money(r.originalAmount)}</small>` : ''}</td><td>${e(r.destination || r.reason || '—')}</td><td>${e(r.reference)}</td><td class="mono">${e(r.journalId)}</td><td><button type="button" class="text-button" data-wip-correct="${e(r.id)}">Correct</button></td></tr>`).join('') || '<tr><td colspan="8">No WIP released.</td></tr>'}</tbody></table></div><div class="table-footer">A release may recognise inventory, an asset, cost of sales or another policy-specific destination. It is not forced through operating expense. Corrections retain the original release and post a linked WIP adjustment.</div></section>`;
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

function costEditor() {
  const objectCodes = [...new Set([GENERAL_OBJECT, ...PROJECTS.filter((p) => p.status !== 'closed').map((p) => p.code), ...PROJECT_COSTS.map(costObjectOf)])];
  const objectOptions = objectCodes.map((code) => `<option value="${e(code)}">${e(code)} · ${e(objectName(code))}</option>`).join('');
  const accountOptions = ['201001', '101002', '502001'].map((code) => `<option value="${code}">${code} · ${(chart.find((a) => a.code === code) || {}).name || code}</option>`).join('');
  return `<section class="panel"><div class="panel-head"><h2>Accumulate WIP cost</h2><span class="badge">Dedicated entry</span></div><form data-wip-cost-form class="panel-body form-grid">
    <label>Cost object<input name="project" list="wip-object-list" value="${GENERAL_OBJECT}" required><datalist id="wip-object-list">${objectOptions}</datalist></label>
    <label>Date<input name="date" type="date" value="2026-11-30" required></label>
    <label>Source type<select name="sourceType"><option>Purchase invoice</option><option>Expense</option><option>Payment</option><option>Journal</option><option>WIP transfer</option></select></label>
    <label>Source document ID<input name="sourceId" maxlength="60" required placeholder="INV-2026-0041 or PAY-2026-0012"></label>
    <label>Source line ID<input name="sourceLine" maxlength="30" placeholder="Line 2 / allocation reference"></label>
    <label>Description<input name="description" maxlength="120" required></label>
    <label>Classification<select name="classification"><option value="capitalise">Capitalise to WIP</option><option value="expense">Expense in period</option><option value="wip">Already in WIP — link only</option></select></label>
    <label>Source account<select name="sourceAccount">${accountOptions}</select></label>
    <label>Source party<input name="sourceParty" maxlength="60"></label>
    <label>Eligible amount<input name="amount" inputmode="decimal" required placeholder="0.00"></label>
    <div class="related"><button class="button primary">Save cost entry</button><button type="button" class="button" data-wip-cancel>Cancel</button></div>
    <p class="form-note wide">A source document/line identity can be capitalised only once. “Already in WIP” links an existing balance without posting the cost a second time. Available remaining amount is rechecked against the source before saving.</p>
  </form></section>`;
}

function releaseEditor() {
  const objects = [...new Set([GENERAL_OBJECT, ...PROJECT_COSTS.map(costObjectOf), ...PROJECT_WIP_RELEASES.map(costObjectOf)])];
  const objectOptions = objects.map((code) => `<option value="${e(code)}">${e(code)} · ${e(objectName(code))} · ${money(wipBalance(code))}</option>`).join('');
  return `<section class="panel"><div class="panel-head"><h2>Release WIP</h2><span class="badge">Dedicated entry</span></div><form data-wip-release-form class="panel-body form-grid">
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
  document.querySelectorAll('[data-wip-cancel]').forEach((b) => b.addEventListener('click', () => navigate({module: 'wip', tab: 'register'})));
  document.querySelector('[data-wip-cost-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!accessCan('wip', 'costs', 'create')) { notify('The current user is not permitted to accumulate WIP cost.'); return; } const form = ev.target; if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form)); const amount = round2(v.amount);
    if (!(amount > 0)) { notify('Enter a cost amount greater than zero.'); return; }
    if (!['capitalise', 'expense', 'wip'].includes(v.classification)) { notify('Choose a valid WIP classification.'); return; }
    if (['201001', '101002'].includes(v.sourceAccount) && !String(v.sourceParty || '').trim()) { notify('A source party is required for a control account.'); return; }
    const lock = postingProblem(v.date); if (lock) { notify(lock); return; }
    const sourceKey = `${v.sourceType}|${v.sourceId}|${v.sourceLine || ''}`;
    if (v.classification !== 'expense' && PROJECT_COSTS.some((c) => c.classification !== 'expense' && `${c.sourceType || 'legacy'}|${c.sourceId || c.sourceRef}|${c.sourceLine || ''}` === sourceKey)) { notify('That source document and line is already accumulated in WIP.'); return; }
    const id = 'WIP-C-' + String(PROJECT_COSTS.length + 1).padStart(4, '0');
    try {
      runTransaction(() => {
        let journalId = '';
        if (v.classification !== 'wip') {
          journalId = 'GL-' + id;
          const debit = v.classification === 'capitalise' ? WIP_ACCOUNT : '502001';
          postJournal({id: journalId, date: v.date, narrative: `WIP cost ${v.project || 'unassigned'} · ${v.description}`, party: v.sourceParty || '', source: 'WIP', subtype: v.classification === 'capitalise' ? 'Cost accumulation' : 'Expense', lines: [{account: debit, project: v.project === GENERAL_OBJECT ? '' : (v.project || ''), debit: amount, credit: 0}, {account: v.sourceAccount, party: v.sourceParty || '', project: v.project === GENERAL_OBJECT ? '' : (v.project || ''), debit: 0, credit: amount}], reference: v.sourceId});
        }
        const costObject = String(v.project || GENERAL_OBJECT).trim() || GENERAL_OBJECT;
        PROJECT_COSTS.push({id, costObject, project: costObject === GENERAL_OBJECT ? '' : costObject, date: v.date, description: v.description, amount, classification: v.classification, sourceType: v.sourceType, sourceId: v.sourceId, sourceLine: v.sourceLine || '', sourceAccount: v.sourceAccount, sourceParty: v.sourceParty || '', sourceRef: `${v.sourceId}${v.sourceLine ? ':' + v.sourceLine : ''}`, journalId});
      }, 'wip-cost');
    } catch (error) { notify(`WIP cost was not saved: ${error.message}`); return; }
    globalThis.__SAVEN_AUDIT__?.({module: 'wip', record: id, action: 'WIP cost accumulated', category: 'Accounting', reason: v.classification});
    notify('WIP cost entry saved and linked.'); navigate({module: 'wip', tab: 'costs'});
  });
  document.querySelector('[data-wip-release-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!accessCan('wip', 'release', 'create')) { notify('The current user is not permitted to release WIP.'); return; } const form = ev.target; if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form)); const amount = round2(v.amount);
    if (!v.project) { notify('Choose a WIP cost object.'); return; }
    if (!(amount > 0)) { notify('Enter a release amount greater than zero.'); return; }
    if (amount > wipBalance(v.project) + 0.005) { notify(`The release exceeds the ${money(wipBalance(v.project))} WIP balance.`); return; }
    const lock = postingProblem(v.date); if (lock) { notify(lock); return; }
    const destination = DESTINATIONS.find(([code]) => code === v.destination);
    if (!destination) { notify('Choose a valid release destination.'); return; }
    if (v.destination === '103001') {
      const item = ITEMS.find((i) => i.code === v.outputItem);
      if (!item || !item.tracked) { notify('Choose a tracked inventory item for an inventory release.'); return; }
      if (!(Number(v.outputQty) > 0)) { notify('Inventory quantity must be greater than zero.'); return; }
      if (!WAREHOUSES.some((w) => w.code === v.outputWarehouse)) { notify('Choose a valid output warehouse.'); return; }
    }
    if (v.destination === 'asset:category') {
      if (!String(v.assetCode || '').trim() || !String(v.assetName || '').trim()) { notify('An asset release needs an asset code and name.'); return; }
      if (ASSETS.some((a) => a.code === String(v.assetCode).trim())) { notify('That asset code already exists.'); return; }
      if (!ASSET_CATEGORIES.some((c) => c.code === v.assetCategory)) { notify('Choose a valid asset category.'); return; }
    }
    const id = 'WIP-R-' + String(PROJECT_WIP_RELEASES.length + 1).padStart(3, '0');
    try {
      runTransaction(() => {
        const journalId = 'GL-' + id;
        const costObject = String(v.project || GENERAL_OBJECT).trim() || GENERAL_OBJECT;
        const project = costObject === GENERAL_OBJECT ? '' : costObject;
        const assetCategory = v.destination === 'asset:category' ? ASSET_CATEGORIES.find((c) => c.code === v.assetCategory) : null;
        const destinationAccount = v.destination === 'asset:category' ? assetCategory.assetAccount : v.destination;
        postJournal({id: journalId, date: v.date, narrative: `WIP release ${v.project} · ${v.reason}`, source: 'WIP', subtype: 'Release', reference: v.reference, links: {wipRelease: id}, lines: [{account: destinationAccount, project, debit: amount, credit: 0}, {account: WIP_ACCOUNT, project, debit: 0, credit: amount}]});
        let outputRef = '';
        if (v.destination === '103001') {
          const qty = Number(v.outputQty); const unitCost = amount / qty;
          const batch = addBatch({item: v.outputItem, warehouse: v.outputWarehouse, qty, unitCost, source: 'WIP release', reference: id, received: v.date});
          batch.unitCost = unitCost; batch.value = amount;
          const movement = registerStockMovement({id: 'MV-WIP-' + id, date: v.date, type: 'receipt', item: v.outputItem, warehouse: v.outputWarehouse, qty, unitCost, value: amount, source: 'WIP release', sourceType: 'wip-release-output', sourceDocument: id, reference: id, project, location: v.outputWarehouse, reason: v.reason, batch: batch.id, inventoryAccount: destinationAccount});
          outputRef = batch.id;
          PROJECT_WIP_RELEASES.push({id, costObject, project, date: v.date, amount, reference: v.reference, reason: v.reason, destination: destination[1], destinationAccount, journalId, outputRef, outputMoveId: movement.id, outputItem: v.outputItem || '', outputQty: Number(v.outputQty) || 0, outputWarehouse: v.outputWarehouse || '', assetCode: v.assetCode || ''});
        } else if (v.destination === 'asset:category') {
          const asset = {code: String(v.assetCode).trim(), name: String(v.assetName).trim(), category: v.assetCategory, location: 'HQ', custodian: currentUser().name, date: v.date, inService: v.date, cost: amount, residual: 0, life: setting('assets', 'defaultLife', 7), method: setting('assets', 'defaultMethod', 'straight line'), rate: 0, status: 'in use', serial: '', supplier: '', invoiceRef: id};
          ASSETS.push(asset);
          ASSET_MOVEMENTS.push({id: 'AM-WIP-' + id, asset: asset.code, date: v.date, type: 'acquisition', amount, source: 'WIP release', sourceType: 'asset-capitalisation', sourceDocument: id, reference: id, notes: v.reason, assetAccount: destinationAccount});
          outputRef = asset.code;
          PROJECT_WIP_RELEASES.push({id, costObject, project, date: v.date, amount, reference: v.reference, reason: v.reason, destination: destination[1], destinationAccount, journalId, outputRef, outputItem: '', outputQty: 0, outputWarehouse: '', assetCode: asset.code});
        } else {
          PROJECT_WIP_RELEASES.push({id, costObject, project, date: v.date, amount, reference: v.reference, reason: v.reason, destination: destination[1], destinationAccount, journalId, outputRef, outputItem: '', outputQty: 0, outputWarehouse: '', assetCode: ''});
        }
      }, 'wip-release');
    } catch (error) { notify(`WIP release failed: ${error.message}`); return; }
    globalThis.__SAVEN_AUDIT__?.({module: 'wip', record: id, action: 'WIP released', category: 'Accounting', reason: v.reason});
    notify('WIP released to the selected destination.'); navigate({module: 'wip', tab: 'release'});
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
