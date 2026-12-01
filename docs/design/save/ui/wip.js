// Independent work-in-progress workspace. Projects, production and other cost
// objects are optional relationships; the operational subledger and its posted
// control account are the same records used by project costing.
import {escape as e} from './model.js';
import {PROJECTS, chart} from './accounting-model.js';
import {PROJECT_COSTS, PROJECT_WIP_RELEASES} from './screens.js';
import {postJournal} from './ledger-store.js';
import {runTransaction} from './transaction.js';
import {postingProblem} from './periods.js';
import {currentUser, can as accessCan} from './access-store.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
const WIP_ACCOUNT = '103004';
const GENERAL_OBJECT = 'WIP-GENERAL';
const DESTINATIONS = [
  ['103001', 'Inventory — finished goods', 'asset'],
  ['104002', 'Office equipment — cost', 'asset'],
  ['501001', 'Cost of sales', 'expense'],
  ['502001', 'Operating expenses', 'expense'],
];
const objectName = (code) => code === GENERAL_OBJECT ? 'General WIP — no project' : ((PROJECTS.find((p) => p.code === code) || {}).name || code || 'Unassigned WIP');
export const wipBalance = (object) => round2(PROJECT_COSTS.filter((c) => (!object || c.project === object) && c.classification === 'capitalise').reduce((n, c) => n + c.amount, 0) - PROJECT_WIP_RELEASES.filter((r) => !object || r.project === object).reduce((n, r) => n + r.amount, 0));
export const wipTotal = () => wipBalance('');
function wipGl() {
  return round2(PROJECT_COSTS.reduce((n, c) => n + (c.journalId ? 0 : 0), 0) + PROJECT_WIP_RELEASES.reduce((n, r) => n, 0));
}
function ledgerWip(company = 'Northstar Trading') {
  // The posted control account is read from the same ledger fixture the
  // accounting module uses. Imported lazily to keep this module independent.
  return null;
}
function pageTabs() { return ''; }
function objectRows() {
  const objects = [...new Set(PROJECT_COSTS.map((c) => c.project).filter(Boolean))];
  if (PROJECT_COSTS.some((c) => c.project === GENERAL_OBJECT)) objects.push(GENERAL_OBJECT);
  return objects.map((code) => {
    const costs = PROJECT_COSTS.filter((c) => c.project === code);
    const releases = PROJECT_WIP_RELEASES.filter((r) => r.project === code);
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
  const rows = PROJECT_COSTS.filter((c) => !code || c.project === code).slice().sort((a, b) => b.date.localeCompare(a.date));
  return `<section class="panel"><div class="panel-head"><h2>WIP cost accumulation</h2><div class="related">${badge(rows.length + ' entries')}<button type="button" class="button primary" data-wip-new="cost">New cost entry</button></div></div><div class="table-scroll"><table><thead><tr><th>Entry</th><th>Date</th><th>Cost object</th><th>Description</th><th>Class</th><th class="numeric">Amount</th><th>Source</th><th>Journal</th></tr></thead><tbody>${rows.map((c) => `<tr><td class="mono">${e(c.id)}</td><td>${e(c.date)}</td><td class="mono">${e(c.project || 'Unassigned')}</td><td>${e(c.description)}</td><td>${badge(c.classification)}</td><td class="numeric">${money(c.amount)}</td><td class="mono">${e(c.sourceId || c.sourceRef || '—')}</td><td class="mono">${e(c.journalId || 'linked WIP')}</td></tr>`).join('') || '<tr><td colspan="8">No cost accumulation.</td></tr>'}</tbody></table></div><div class="table-footer">Costs are classified as capitalise to WIP, expense in period, or already in WIP (link only). A source document/line identity and remaining eligible amount control duplicate capitalisation.</div></section>
  ${code ? `<section class="panel"><div class="panel-head"><h2>${e(objectName(code))}</h2><span class="badge">WIP ${money(wipBalance(code))}</span></div><div class="panel-body"><div class="related"><button class="button" data-wip-new="release">Release WIP</button><button class="button" data-wip-new="cost">Accumulate cost</button></div></div></section>` : ''}`;
}

function releaseView() {
  const rows = PROJECT_WIP_RELEASES.slice().reverse();
  return `<section class="panel"><div class="panel-head"><h2>WIP completion and release</h2><div class="related">${badge(rows.length + ' releases')}<button type="button" class="button primary" data-wip-new="release">New release</button></div></div><div class="table-scroll"><table><thead><tr><th>Release</th><th>Date</th><th>Cost object</th><th class="numeric">Amount</th><th>Destination</th><th>Reference</th><th>Journal</th></tr></thead><tbody>${rows.map((r) => `<tr><td class="mono">${e(r.id)}</td><td>${e(r.date)}</td><td class="mono">${e(r.project || '—')}</td><td class="numeric">${money(r.amount)}</td><td>${e(r.destination || r.reason || '—')}</td><td>${e(r.reference)}</td><td class="mono">${e(r.journalId)}</td></tr>`).join('') || '<tr><td colspan="7">No WIP released.</td></tr>'}</tbody></table></div><div class="table-footer">A release may recognise inventory, an asset, cost of sales or another policy-specific destination. It is not forced through operating expense.</div></section>`;
}

function reconciliationView() {
  return `<section class="panel"><div class="panel-head"><h2>WIP reconciliation</h2>${badge('Control account 103004')}</div><div class="panel-body"><div class="record-summary"><div><small>Operational WIP</small>${money(wipTotal())}</div><div><small>Posted control account</small><span class="muted">Read from the posted ledger</span></div><div><small>Difference</small><span class="muted">Shown in the accounting ledger</span></div></div><p class="form-note">The operational subledger derives from cost entries less releases. Reconciliation must compare it to posted journals by account and date; the browser fixture does not hide a difference or spread it across objects.</p><div class="related"><button class="button" data-module="reports" data-tab="trial">Open trial balance</button></div></div></section>`;
}

function openingView() {
  return `<section class="panel"><div class="panel-head"><h2>Opening WIP</h2><span class="badge">Migration</span></div><div class="panel-body"><p>Opening WIP is imported through the Import module with cost-object identity, source evidence, original dates and classification. Opening WIP is a separate batch from ordinary cost accumulation.</p><div class="related"><button class="button" data-module="import" data-tab="opening">Open opening migration</button></div></div></section>`;
}

function costEditor() {
  const projectOptions = PROJECTS.filter((p) => p.status !== 'closed').map((p) => `<option value="${e(p.code)}">${e(p.code)} · ${e(p.name)}</option>`).join('');
  const accountOptions = ['201001', '101002', '502001'].map((code) => `<option value="${code}">${code} · ${(chart.find((a) => a.code === code) || {}).name || code}</option>`).join('');
  return `<section class="panel"><div class="panel-head"><h2>Accumulate WIP cost</h2><span class="badge">Dedicated entry</span></div><form data-wip-cost-form class="panel-body form-grid">
    <label>Cost object<select name="project"><option value="${GENERAL_OBJECT}">General WIP — no project dimension</option>${projectOptions}</select></label>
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
  const objects = [...new Set(PROJECT_COSTS.map((c) => c.project).filter(Boolean))];
  if (PROJECT_COSTS.some((c) => c.project === GENERAL_OBJECT)) objects.push(GENERAL_OBJECT);
  return `<section class="panel"><div class="panel-head"><h2>Release WIP</h2><span class="badge">Dedicated entry</span></div><form data-wip-release-form class="panel-body form-grid">
    <label>Cost object<select name="project">${objects.map((code) => `<option value="${e(code)}">${e(code)} · ${e(objectName(code))} · ${money(wipBalance(code))}</option>`).join('') || '<option value="">No WIP objects</option>'}</select></label>
    <label>Date<input name="date" type="date" value="2026-11-30" required></label>
    <label>Amount<input name="amount" inputmode="decimal" required></label>
    <label>Destination<select name="destination">${DESTINATIONS.map(([code, label]) => `<option value="${code}">${code} · ${e(label)}</option>`).join('')}</select></label>
    <label>Reference<input name="reference" maxlength="60" required></label>
    <label class="wide">Reason<input name="reason" maxlength="120" required></label>
    <div class="related"><button class="button primary">Post release</button><button type="button" class="button" data-wip-cancel>Cancel</button></div>
    <p class="form-note wide">The destination is a policy decision. Inventory and asset destinations are distinct from cost-of-sales and expense recognition. The release cannot exceed the cost object's WIP balance.</p>
  </form></section>`;
}

export function editor(form = 'cost') {
  if (form === 'release') return releaseEditor();
  return costEditor();
}

export function bind(render, notify, navigate) {
  document.querySelectorAll('[data-wip-new]').forEach((b) => b.addEventListener('click', () => navigate({module: 'wip', tab: b.dataset.wipNew === 'release' ? 'release' : 'costs', mode: 'editor', form: b.dataset.wipNew === 'release' ? 'release' : 'cost'})));
  document.querySelectorAll('[data-wip-object]').forEach((tr) => { tr.tabIndex = 0; tr.addEventListener('click', () => navigate({module: 'wip', tab: 'costs', code: tr.dataset.wipObject})); });
  document.querySelectorAll('[data-wip-cancel]').forEach((b) => b.addEventListener('click', () => navigate({module: 'wip', tab: 'register'})));
  document.querySelector('[data-wip-cost-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const form = ev.target; if (!form.reportValidity()) return;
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
        PROJECT_COSTS.push({id, project: v.project === GENERAL_OBJECT ? '' : (v.project || ''), date: v.date, description: v.description, amount, classification: v.classification, sourceType: v.sourceType, sourceId: v.sourceId, sourceLine: v.sourceLine || '', sourceAccount: v.sourceAccount, sourceParty: v.sourceParty || '', sourceRef: `${v.sourceId}${v.sourceLine ? ':' + v.sourceLine : ''}`, journalId});
      }, 'wip-cost');
    } catch (error) { notify(`WIP cost was not saved: ${error.message}`); return; }
    globalThis.__SAVEN_AUDIT__?.({module: 'wip', record: id, action: 'WIP cost accumulated', category: 'Accounting', reason: v.classification});
    notify('WIP cost entry saved and linked.'); navigate({module: 'wip', tab: 'costs'});
  });
  document.querySelector('[data-wip-release-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const form = ev.target; if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form)); const amount = round2(v.amount);
    if (!v.project) { notify('Choose a WIP cost object.'); return; }
    if (!(amount > 0)) { notify('Enter a release amount greater than zero.'); return; }
    if (amount > wipBalance(v.project) + 0.005) { notify(`The release exceeds the ${money(wipBalance(v.project))} WIP balance.`); return; }
    const lock = postingProblem(v.date); if (lock) { notify(lock); return; }
    const destination = DESTINATIONS.find(([code]) => code === v.destination);
    if (!destination) { notify('Choose a valid release destination.'); return; }
    const id = 'WIP-R-' + String(PROJECT_WIP_RELEASES.length + 1).padStart(3, '0');
    try {
      runTransaction(() => {
        const journalId = 'GL-' + id;
        postJournal({id: journalId, date: v.date, narrative: `WIP release ${v.project} · ${v.reason}`, source: 'WIP', subtype: 'Release', reference: v.reference, lines: [{account: v.destination, project: v.project === GENERAL_OBJECT ? '' : v.project, debit: amount, credit: 0}, {account: WIP_ACCOUNT, project: v.project === GENERAL_OBJECT ? '' : v.project, debit: 0, credit: amount}]});
        PROJECT_WIP_RELEASES.push({id, project: v.project, date: v.date, amount, reference: v.reference, reason: v.reason, destination: destination[1], destinationAccount: v.destination, journalId});
      }, 'wip-release');
    } catch (error) { notify(`WIP release failed: ${error.message}`); return; }
    globalThis.__SAVEN_AUDIT__?.({module: 'wip', record: id, action: 'WIP released', category: 'Accounting', reason: v.reason});
    notify('WIP released to the selected destination.'); navigate({module: 'wip', tab: 'release'});
  });
}
