// Screens added on top of the retained saventesting build.
import {postingProblem, periodLocked, lockPeriod, unlockPeriod, BUSINESS_TODAY} from './periods.js';
// Markup uses only the existing classes from ui/theme.css. No new styling,
// no shader, no animation. Every total that duplicates a ledger figure is
// derived from accounting-model.js so the screens cannot contradict it.
import {escape as e} from './model.js';
import {previewInventoryCancellationCollection, applyInventoryCancellationCollection} from './recalc-engine.js';
import {PROJECT_COSTS, PROJECT_WIP_RELEASES} from './wip-store.js';
import {reverseCommissionForSource, reverseCommissionsForPayment, applyCommissionForPayment, accrueCommissionForInvoice, recoverCommissionForReturn, commissionPlanSnapshot} from './commission-recalc.js';
import {COMMISSION_PLANS, EMPLOYEES, COMMISSIONS} from './hrm.js';
import * as inventoryCommands from './inventory.js';
import {cancelPaymentRecord, deletePaymentRecord, paymentIsEffective, visiblePayments} from './payment-lifecycle.js';
import {fixture,trial,statements,PROJECTS,LOCATIONS,COST_CENTRES,PARTIES,CASH_BANK,ITEMS,TAX_RULES,BANK_NAMES,CASH_NAMES,CUSTOM_FIELDS,NUMBERING,PARTY_GROUPS,ITEM_GROUPS,CURRENCIES,EXTRA_JOURNALS,chart,ADVANCES_SEED,ADVANCE_APPLIED_SEED} from './accounting-model.js';
import {icon} from './icons.js';
import {featureView, bindFeatures} from './features.js';
import {SETTINGS_CATEGORIES, SETTINGS_TABS, settingsCategoryFor} from './settings-ia.js';
import {STOCK_MOVES, stockOf, stockBalances, WAREHOUSES, BATCHES, addBatch, allocateBatches, batchPolicyOf, averageCost, ensureOpeningBatches, reverseBatchMovement, ASSETS, ASSET_CATEGORIES, ASSET_MOVEMENTS, OPERATIONAL_DOCUMENTS, registerStockMovement, roundQuantity, quantityPrecision, assetCarrying} from './ops-model.js';
import {catalog} from './catalog.js';
import {addDriveFile, fileById} from './drive-store.js';
import {SETTINGS_STATE, accountSetting, updateSettingsSection} from './settings-store.js';
import {communicationsView, bindCommunications, COMM_CHANNELS, templateEditor, consentEditor} from './communications.js';
import {ITEM_ACCOUNT_RULES, itemAccountFor} from './item-accounts.js';
import {registerArray, registerObject, registerSet, registerValue, runTransaction} from './transaction.js';
import {SESSION_JOURNALS, postJournal, setJournalProvider} from './ledger-store.js';
import {registerImpactProvider, enabledCapabilities, moduleEnabled, CAPABILITY_STATE, preset} from './capabilities-store.js';
import {IMPORT_BATCHES} from './import-store.js';
import {PAGE} from './pages-map.js';
import {currentUser, can as accessCan, canField, withinLimit, limitFor, resourceAllowed, saveRole, saveUser, delegateAdmin, adminCan} from './access-store.js';
import {submissionFor, latestSubmission, simulateSubmission, integrationProblem, isEnabled as integrationEnabled} from './integrations-store.js';
import {invoicePrintHtml, printDocument} from './integrations.js';
import {openPrintDialog, buildInvoiceSnapshot, buildPaymentSnapshot, buildJournalSnapshot, buildReportSnapshot, buildSimpleSnapshot, resolvePrintFormat, PRINT_FORMATS, savePrintFormat, createPrintFormat, businessIdentity, bankDetails, printStandaloneHtml} from './print-engine.js';
import {backfillSettlementEvents, recordSettlementEvent, releaseSettlementEvents, settledAt, returnedAt, advanceAppliedAt, unallocatedAt, effectiveSettlementEvents, settlementHistory} from './settlement-events.js';
import {requireEventChronology, settlementCapacityProblem, returnCapacityProblem} from './event-chronology.js';
import {lineBase as mathLineBase, lineDiscount as mathLineDiscount, lineNet as mathLineNet, lineTax as mathLineTax, lineGross as mathLineGross, invoiceTotals as mathInvoiceTotals} from './invoice-math.js';
import {customFieldInputs, readCustomFields, activeFields, CUSTOM_FIELD_FORMS, addCustomField, updateCustomField, archiveCustomField, restoreCustomField, allCustomFields, customFieldUsage, customFieldTypeOptions, customFieldColumns, customFieldCell, customFieldValue, customFieldByKey, customReportFields, customFieldSummary} from './custom-fields.js';
import {FORM_DEFINITIONS, layoutFor, setFormField, resetFormLayout, formDefinitionSummary, orderedStandardFields} from './form-definitions.js';


const activeItems = () => ITEMS.filter((i) => (i.status || 'Active') !== 'Archived');
const customHeadCells = (form) => customFieldColumns(form).map(({label}) => `<th>${e(label)}</th>`).join('');
const customBodyCells = (record, form) => customFieldColumns(form).map(({field}) => `<td>${customFieldCell(record, field)}</td>`).join('');
const customColumnCount = (form) => customFieldColumns(form).length;

const ACCOUNT_CLASSES = [['asset', 'Assets'], ['liability', 'Liabilities'], ['equity', 'Equity'], ['income', 'Income'], ['expense', 'Expenses']];
const ACCOUNT_GROUPS = [
  {id: 'asset-01', class: 'asset', code: '01', name: 'Cash and bank', description: 'Cash tills and bank accounts', active: true},
  {id: 'asset-02', class: 'asset', code: '02', name: 'Receivables and advances', description: 'Trade receivables, advance tax and supplier advances', active: true},
  {id: 'asset-03', class: 'asset', code: '03', name: 'Inventory', description: 'Stock and work in progress', active: true},
  {id: 'asset-04', class: 'asset', code: '04', name: 'Tax assets', description: 'Recoverable input tax and tax receivables', active: true},
  {id: 'asset-05', class: 'asset', code: '05', name: 'Fixed assets', description: 'Property, vehicles and equipment at cost', active: true},
  {id: 'asset-06', class: 'asset', code: '06', name: 'Accumulated depreciation', description: 'Accumulated depreciation by asset class', active: true},
  {id: 'asset-07', class: 'asset', code: '07', name: 'Other assets', description: 'Prepayments and other assets', active: true},
  {id: 'liability-01', class: 'liability', code: '01', name: 'Payables', description: 'Trade payables to suppliers', active: true},
  {id: 'liability-02', class: 'liability', code: '02', name: 'Tax liabilities', description: 'Output tax, withholding and sales tax withheld', active: true},
  {id: 'liability-03', class: 'liability', code: '03', name: 'Advances', description: 'Customer advances received', active: true},
  {id: 'liability-04', class: 'liability', code: '04', name: 'Clearing', description: 'Goods received clearing', active: true},
  {id: 'liability-05', class: 'liability', code: '05', name: 'Loans and other', description: 'Borrowings and other liabilities', active: true},
  {id: 'equity-01', class: 'equity', code: '01', name: 'Capital and reserves', description: 'Capital, opening equity, retained earnings and revaluation', active: true},
  {id: 'income-01', class: 'income', code: '01', name: 'Sales — goods', description: 'Sale of inventory goods', active: true},
  {id: 'income-02', class: 'income', code: '02', name: 'Sales — services', description: 'Service income', active: true},
  {id: 'income-03', class: 'income', code: '03', name: 'Other income', description: 'Non-operating income', active: true},
  {id: 'income-04', class: 'income', code: '04', name: 'Sales returns', description: 'Contra income for returned goods', active: true},
  {id: 'expense-01', class: 'expense', code: '01', name: 'Cost of sales', description: 'Cost of goods and services sold', active: true},
  {id: 'expense-02', class: 'expense', code: '02', name: 'Operating expenses', description: 'Administration, selling and general', active: true},
  {id: 'expense-03', class: 'expense', code: '03', name: 'Impairment and tax', description: 'Impairment, income tax and tax adjustments', active: true},
  {id: 'expense-04', class: 'expense', code: '04', name: 'Depreciation and overhead', description: 'Depreciation and applied overhead', active: true},
  {id: 'expense-05', class: 'expense', code: '05', name: 'Purchase returns', description: 'Contra expense for returned purchases', active: true},
  {id: 'expense-06', class: 'expense', code: '06', name: 'Payroll', description: 'Salaries, wages and benefits', active: true},
];
function accountGroupFor(a) { return a.group || ''; }
function nextGroupCode(cls) {
  const nums = ACCOUNT_GROUPS.filter((g) => g.class === cls).map((g) => Number(g.code) || 0);
  return String((nums.length ? Math.max(...nums) : 0) + 1).padStart(2, '0');
}
const num = (v) => Number(String(v ?? '').replace(/[^0-9.-]/g, '')) || 0;
const round2 = (n) => Math.round(n * 100) / 100;
function todayISO() { return BUSINESS_TODAY; }
const money = (n) => {
  const v = round2(Math.abs(Number(n) || 0));
  const s = v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  return Number(n) < 0 ? `(${s})` : s;
};
const badge = (label, kind = '') => `<span class="badge ${kind}">${e(label)}</span>`;
const button = (label, action, extra = '', primary = false) => `<button type="button" class="button ${primary ? 'primary' : ''}" data-ac="${action}" ${extra}>${label}</button>`;
const textButton = (label, action, extra = '') => `<button type="button" class="text-button" data-ac="${action}" ${extra}>${label}</button>`;

// Which Setup section is open. Membership of projects and locations lives on
// the party and sub-account forms, not here.
let SETUP_TAB = 'numbering';


/* ------------------------------------------------------------------ projects */
export function projectTotals(company) {
  const docs = fixture(company);
  return PROJECTS.map((p) => {
    let revenue = 0, cost = 0, postings = 0;
    for (const d of docs) for (const l of d.lines) {
      if ((l.project || d.project || 'HO') !== p.code) continue;
      postings++;
      if (String(l.account).startsWith('4')) revenue += num(l.credit) - num(l.debit);
      if (String(l.account).startsWith('5') || String(l.account).startsWith('6')) cost += num(l.debit) - num(l.credit);
    }
    return {...p, revenue: round2(revenue), cost: round2(cost), net: round2(revenue - cost), postings};
  });
}

export const PROJECT_BOQ = [
  {id: 'BOQ-FALCON-01', project: 'PRJ-FALCON', code: '01', description: 'Strip-out and demolition', unit: 'sqm', qty: 120, rate: 850, budget: 102000, costClass: 'subcontract', status: 'active'},
  {id: 'BOQ-FALCON-02', project: 'PRJ-FALCON', code: '02', description: 'Partition walls', unit: 'sqm', qty: 80, rate: 1200, budget: 96000, costClass: 'material', status: 'active'},
  {id: 'BOQ-MERIDIAN-01', project: 'PRJ-MERIDIAN', code: '01', description: 'Clinic fit-out labour', unit: 'lot', qty: 1, rate: 450000, budget: 450000, costClass: 'labour', status: 'active'},
  {id: 'BOQ-MERIDIAN-02', project: 'PRJ-MERIDIAN', code: '02', description: 'Medical equipment', unit: 'lot', qty: 1, rate: 600000, budget: 600000, costClass: 'material', status: 'active'},
  {id: 'BOQ-INDUS-01', project: 'PRJ-INDUS', code: '01', description: 'Retail refit services', unit: 'lot', qty: 1, rate: 300000, budget: 300000, costClass: 'service', status: 'active'},
];
export {PROJECT_COSTS, PROJECT_WIP_RELEASES};
registerArray(PROJECT_BOQ, 'project-boq');
registerArray(PROJECT_COSTS, 'project-costs');
registerArray(PROJECT_WIP_RELEASES, 'project-wip-releases');

const projectOf = (code) => PROJECTS.find((p) => p.code === code) || {};
const boqOf = (id) => PROJECT_BOQ.find((b) => b.id === id) || {};
const projectWip = (project) => round2(PROJECT_COSTS.filter((c) => !c.reversed && c.project === project && c.classification === 'capitalise').reduce((n, c) => n + c.amount, 0) - PROJECT_WIP_RELEASES.filter((r) => !r.reversed && r.project === project).reduce((n, r) => n + r.amount, 0));
const projectWipTotal = () => round2(PROJECT_COSTS.filter((c) => !c.reversed && c.classification === 'capitalise').reduce((n, c) => n + c.amount, 0) - PROJECT_WIP_RELEASES.filter((r) => !r.reversed).reduce((n, r) => n + r.amount, 0));
function projectWipGl(company) {
  return round2(fixture(company).concat(SESSION_JOURNALS).reduce((n, d) => n + d.lines.filter((l) => l.account === '103004').reduce((m, l) => m + num(l.debit) - num(l.credit), 0), 0));
}
function projectCostRows() {
  return PROJECT_COSTS.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}
export const BOQ_HISTORY = [];
export function projectBoqEditor(code) {
  const project = PROJECTS.find((p) => p.code === code);
  if (code && !project) return `<section class="panel"><div class="panel-body"><p>Project not found.</p><div class="related"><button class="button" data-module="projects" data-tab="costs">Back to project costs</button></div></div></section>`;
  const lines = PROJECT_BOQ.filter((b) => b.project === (code || '')).slice();
  const version = project?.boqVersion || 1;
  const row = (b, index) => `<tr data-boq-line><td><input data-boq-field="id" value="${e(b.id || '')}" readonly aria-label="BOQ line id"></td><td><input data-boq-field="code" value="${e(b.code || '')}" maxlength="12" aria-label="Line code"></td><td><input data-boq-field="description" value="${e(b.description || '')}" maxlength="100" aria-label="Description"></td><td><input data-boq-field="unit" value="${e(b.unit || 'lot')}" maxlength="10" aria-label="Unit"></td><td><input data-boq-field="qty" value="${e(b.qty ?? 1)}" inputmode="decimal" aria-label="Quantity"></td><td><input data-boq-field="rate" value="${e(b.rate ?? 0)}" inputmode="decimal" aria-label="Rate"></td><td class="numeric" data-boq-budget>${money(round2((Number(b.qty) || 0) * (Number(b.rate) || 0)))}</td><td><select data-boq-field="costClass" aria-label="Cost class"><option ${b.costClass === 'material' ? 'selected' : ''}>material</option><option ${b.costClass === 'labour' ? 'selected' : ''}>labour</option><option ${b.costClass === 'subcontract' ? 'selected' : ''}>subcontract</option><option ${b.costClass === 'service' ? 'selected' : ''}>service</option><option ${b.costClass === 'other' ? 'selected' : ''}>other</option></select></td><td><button type="button" class="text-button" data-boq-remove aria-label="Remove line ${index + 1}">Remove</button></td></tr>`;
  return `<section class="panel"><div class="panel-head"><h2>${project ? e(project.code + ' · ' + project.name) : 'New BOQ'}</h2><div class="related">${badge('Version ' + version)}${badge(lines.length + ' lines')}<button type="button" class="button" data-module="projects" data-tab="costs">Back to project costs</button></div></div>
    <form data-boq-form class="panel-body"><input type="hidden" name="project" value="${e(code)}"><div class="table-scroll"><table class="boq-editor"><thead><tr><th>Line</th><th>Code</th><th>Description</th><th>Unit</th><th class="numeric">Quantity</th><th class="numeric">Rate</th><th class="numeric">Budget</th><th>Cost class</th><th></th></tr></thead><tbody data-boq-lines>${lines.map(row).join('') || row({code: '01', unit: 'lot', qty: 1, rate: 0, costClass: 'service'}, 0)}</tbody></table></div><div class="related"><button type="button" class="button" data-boq-add>Add line</button><button class="button primary">Save BOQ version</button><button type="button" class="button" data-boq-cancel>Cancel</button></div><p class="form-note">Saving creates a new version and retains the previous lines. Budget is quantity × rate. Actual cost is derived from source-linked WIP costs, not typed here. A project can have no BOQ when its workflow does not require one.</p></form>
    <div class="panel-body"><div class="section-title">Version history</div><div class="table-scroll"><table><thead><tr><th class="numeric">Version</th><th>Saved</th><th>By</th><th class="numeric">Lines</th><th class="numeric">Budget</th></tr></thead><tbody>${BOQ_HISTORY.filter((h) => h.project === code).slice().reverse().map((h) => `<tr><td class="numeric">${h.version}</td><td>${e(h.at)}</td><td>${e(h.by)}</td><td class="numeric">${h.lines}</td><td class="numeric">${money(h.budget)}</td></tr>`).join('') || '<tr><td colspan="5">No saved BOQ version yet.</td></tr>'}</tbody></table></div></div></section>`;
}
export function projectCostsScreen(company) {
  const actual = round2(PROJECT_COSTS.filter((c) => !c.reversed).reduce((n, c) => n + c.amount, 0));
  const wip = projectWipTotal();
  const glWip = projectWipGl(company);
  const difference = round2(wip - glWip);
  const effort = PROJECTS.map((p) => ({...p, boq: round2(PROJECT_BOQ.filter((b) => b.project === p.code).reduce((n, b) => n + b.budget, 0)), actual: round2(PROJECT_COSTS.filter((c) => !c.reversed && c.project === p.code).reduce((n, c) => n + c.amount, 0)), wip: projectWip(p.code)})).filter((p) => p.boq || p.actual || p.wip);
  return `<div class="stats"><section class="stat"><span class="stat-label">BOQ budget</span><strong class="value numeric">${money(round2(PROJECT_BOQ.reduce((n, b) => n + b.budget, 0)))}</strong><small>${PROJECT_BOQ.length} structured lines</small></section><section class="stat"><span class="stat-label">Project cost recorded</span><strong class="value numeric">${money(actual)}</strong><small>Source-linked WIP costs</small></section><section class="stat"><span class="stat-label">Project WIP</span><strong class="value numeric">${money(wip)}</strong><small>Capitalised less released</small></section><section class="stat"><span class="stat-label">GL 103004 difference</span><strong class="value numeric">${money(difference)}</strong><small>${Math.abs(difference) < 0.01 ? 'Reconciled' : 'Investigate posting or release'}</small></section></div>
  <section class="panel"><div class="panel-head"><h2>Project BOQ and WIP</h2><div class="related">${badge(effort.length + ' projects')}<button type="button" class="button primary" data-module="wip" data-tab="costs">Open WIP cost accumulation</button></div></div><div class="table-scroll"><table><thead><tr><th>Project</th><th>Name</th><th class="numeric">BOQ budget</th><th class="numeric">Actual cost</th><th class="numeric">WIP</th><th>BOQ version</th><th></th></tr></thead><tbody>${effort.map((p) => `<tr><td class="mono">${e(p.code)}</td><td>${e(p.name)}</td><td class="numeric">${money(p.boq)}</td><td class="numeric">${money(p.actual)}</td><td class="numeric">${money(p.wip)}</td><td>${badge('v' + (p.boqVersion || 1))}</td><td><button type="button" class="text-button" data-module="projects" data-tab="boq" data-mode="editor" data-code="${e(p.code)}">Edit BOQ →</button></td></tr>`).join('') || '<tr><td colspan="7">No project BOQ or WIP activity yet.</td></tr>'}</tbody></table></div><div class="table-footer">BOQ is a structured, versioned document. Cost accumulation and WIP release are dedicated WIP entries, not forms embedded under this register.</div></section>
  <section class="panel"><div class="panel-head"><h2>WIP releases</h2><div class="related">${badge(PROJECT_WIP_RELEASES.filter((r) => !r.reversed).length + ' effective releases')}<button type="button" class="button" data-module="wip" data-tab="release">Open WIP releases</button></div></div><div class="table-scroll"><table><thead><tr><th>Release</th><th>Date</th><th>Project</th><th class="numeric">Amount</th><th>Status</th><th>Destination</th><th>Reference</th><th>Journal</th></tr></thead><tbody>${PROJECT_WIP_RELEASES.slice().reverse().map((r) => `<tr><td class="mono">${e(r.id)}</td><td>${e(r.date)}</td><td class="mono">${e(r.project)}</td><td class="numeric">${money(r.amount)}</td><td>${r.reversed ? badge('Reversed', 'warn') : badge('Effective', 'good')}</td><td>${e(r.destination || '—')}</td><td>${e(r.reference)}</td><td class="mono">${e(r.journalId)}</td></tr>`).join('') || '<tr><td colspan="8">No WIP releases.</td></tr>'}</tbody></table></div></section>`;
}
export function bindProjectBoq(rerender, notify) {
  const form = document.querySelector('[data-boq-form]');
  if (!form) return;
  const recalc = () => form.querySelectorAll('[data-boq-line]').forEach((tr) => { const qty = Number(tr.querySelector('[data-boq-field=qty]').value) || 0; const rate = Number(tr.querySelector('[data-boq-field=rate]').value) || 0; tr.querySelector('[data-boq-budget]').textContent = money(round2(qty * rate)); });
  form.addEventListener('input', recalc);
  document.querySelector('[data-boq-add]')?.addEventListener('click', () => {
    const body = form.querySelector('[data-boq-lines]'); const index = body.querySelectorAll('[data-boq-line]').length;
    const tr = document.createElement('tr'); tr.setAttribute('data-boq-line', '');
    tr.innerHTML = `<td><input data-boq-field="id" value="" readonly aria-label="BOQ line id"></td><td><input data-boq-field="code" maxlength="12" value="${String(index + 1).padStart(2, '0')}" aria-label="Line code"></td><td><input data-boq-field="description" maxlength="100" aria-label="Description"></td><td><input data-boq-field="unit" maxlength="10" value="lot" aria-label="Unit"></td><td><input data-boq-field="qty" inputmode="decimal" value="1" aria-label="Quantity"></td><td><input data-boq-field="rate" inputmode="decimal" value="0" aria-label="Rate"></td><td class="numeric" data-boq-budget>0.00</td><td><select data-boq-field="costClass" aria-label="Cost class"><option>material</option><option>labour</option><option>subcontract</option><option>service</option><option>other</option></select></td><td><button type="button" class="text-button" data-boq-remove>Remove</button></td>`;
    body.appendChild(tr); recalc();
  });
  form.addEventListener('click', (ev) => { const b = ev.target.closest('[data-boq-remove]'); if (!b) return; const rows = form.querySelectorAll('[data-boq-line]'); if (rows.length <= 1) { notify('Keep at least one BOQ line or cancel the document.'); return; } b.closest('tr').remove(); recalc(); });
  document.querySelector('[data-boq-cancel]')?.addEventListener('click', () => rerender());
  form.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!form.reportValidity()) return;
    const project = form.querySelector('[name=project]').value;
    if (!project) { notify('Choose a project before saving a BOQ.'); return; }
    const rows = [...form.querySelectorAll('[data-boq-line]')].map((tr, index) => ({id: tr.querySelector('[data-boq-field=id]').value || 'BOQ-' + project.replace('PRJ-', '') + '-' + String(index + 1).padStart(2, '0'), code: tr.querySelector('[data-boq-field=code]').value.trim(), description: tr.querySelector('[data-boq-field=description]').value.trim(), unit: tr.querySelector('[data-boq-field=unit]').value.trim(), qty: Number(tr.querySelector('[data-boq-field=qty]').value), rate: Number(tr.querySelector('[data-boq-field=rate]').value), costClass: tr.querySelector('[data-boq-field=costClass]').value}));
    const bad = rows.find((r) => !r.code || !r.description || !r.unit || !(r.qty > 0) || !(r.rate >= 0));
    if (bad) { notify('Every BOQ line needs a code, description, unit, positive quantity and a non-negative rate.'); return; }
    const projectRecord = PROJECTS.find((p) => p.code === project);
    const version = (projectRecord?.boqVersion || 1) + 1;
    const existing = PROJECT_BOQ.filter((b) => b.project !== project);
    rows.forEach((r) => existing.push({...r, project, budget: round2(r.qty * r.rate), status: 'active', version}));
    PROJECT_BOQ.splice(0, PROJECT_BOQ.length, ...existing);
    if (projectRecord) projectRecord.boqVersion = version;
    BOQ_HISTORY.push({project, version, at: BUSINESS_TODAY, by: currentUser().name, lines: rows.length, budget: round2(rows.reduce((n, r) => n + r.qty * r.rate, 0))});
    globalThis.__SAVEN_AUDIT__?.({module: 'projects', record: project, action: 'BOQ version saved', category: 'Master data', reason: 'Version ' + version});
    notify(`BOQ version ${version} saved for ${project}. Previous version retained.`);
    rerender();
  });
}
export function projectsScreen(company) {
  const rows = projectTotals(company);
  const projectCustom = customFieldColumns('Project');
  return `<section class="panel">
    <div class="panel-head"><h2>Projects</h2><span class="badge">${rows.length} projects</span></div>
    <div class="table-scroll">
      <table>
        <thead><tr><th>Code</th><th>Project</th><th>Manager</th><th>Status</th><th class="numeric">Accounts</th><th class="numeric">Postings</th><th class="numeric">Revenue</th><th class="numeric">Cost</th><th class="numeric">Net</th>${projectCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((p) => `<tr>
          <td><span class="mono">${e(p.code)}</span></td>
          <td>${e(p.name)}</td>
          <td>${e(p.manager)}</td>
          <td><span class="badge ${p.status === 'active' ? 'good' : 'warn'}">${e(p.status)}</span></td>
          <td class="numeric">${p.accounts.length}</td>
          <td class="numeric">${p.postings}</td>
          <td class="numeric">${money(p.revenue)}</td>
          <td class="numeric">${money(p.cost)}</td>
          <td class="numeric">${money(p.net)}</td>
          ${projectCustom.map(({field}) => `<td>${customFieldCell(p, field)}</td>`).join('')}
        </tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="6">Total</td><td class="numeric">${money(rows.reduce((n, p) => n + p.revenue, 0))}</td><td class="numeric">${money(rows.reduce((n, p) => n + p.cost, 0))}</td><td class="numeric">${money(rows.reduce((n, p) => n + p.net, 0))}</td><td colspan="${projectCustom.length}"></td></tr></tfoot>
      </table>
    </div>
    <div class="table-footer">Totals come from the ledger lines tagged with each project. Head office is a project, so company costs have a home.</div>
  </section>
  <details class="gl-columns">
    <summary>New project</summary>
    <form id="project-form" class="form-grid">
      <label>Code<input name="code" required pattern="[A-Z0-9-]{2,20}" placeholder="PRJ-NORTH"></label>
      <label>Name<input name="name" required maxlength="60" placeholder="North depot"></label>
      <label>Manager<input name="manager" required maxlength="40" value="A. Rehman"></label>
      <label>Status<select name="status"><option>active</option><option>on hold</option></select></label>
      <div class="related"><button class="button primary">Add project</button></div>
    </form>
  </details>`;
}

export function bindProjectForm(rerender, notify) {
  document.querySelector('#project-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const v = Object.fromEntries(new FormData(ev.target));
    if (PROJECTS.some((p) => p.code === v.code)) { notify('That project code already exists.'); return; }
    PROJECTS.push({code: v.code, name: v.name, status: v.status, manager: v.manager, accounts: []});
    notify('Project added for this session. It has no postings yet.');
    rerender();
  });
}

/* --------------------------------------------------------------------- taxes */
const TAX_TABS = [
  ['rules', 'Rules'],
  ['authorities', 'Authorities'],
  ['entries', 'Tax ledger'],
  ['parties', 'Parties'],
  ['adjustments', 'Tax entry'],
  ['defaults', 'Default accounts'],
];
let TAX_DEFAULTS = {output: '202001', input: '104001', withholdingIncome: '202005', withholdingSales: '202002', advanceIncome: '102002', advanceSales: '102004', finalSales: '202006'};
let TAX_DEFAULT_AUTHORITIES = {output: 'AUTH-FBR', input: 'AUTH-FBR', advance_income: 'AUTH-FBR', advance_sales: 'AUTH-SRB', withholding_income: 'AUTH-FBR', withholding_sales: 'AUTH-SRB', final_sales: 'AUTH-FBR'};
const TAX_FIXTURE_AUTHORITIES = {...TAX_DEFAULT_AUTHORITIES};
// Opening tax entries keep a healthy synthetic set of balances across all six
// natures, with June and July activity so date-sensitive closing can be tested.
const TAX_OPENING_BASE = [
  {id: 'OPEN-2026-06-OUT-1', date: '2026-06-10', party: 'Atlas Studio', kind: 'output', authority: 'AUTH-SRB', base: 200000, rate: 10, amount: 20000, period: '2026-06'},
  {id: 'OPEN-2026-06-OUT-2', date: '2026-06-20', party: 'Linden Design', kind: 'output', authority: 'AUTH-SRB', base: 140000, rate: 10, amount: 14000, period: '2026-06'},
  {id: 'OPEN-2026-06-IN-1', date: '2026-06-05', party: 'Willow Supplies', kind: 'input', authority: 'AUTH-SRB', base: 80000, rate: 10, amount: 8000, period: '2026-06'},
  {id: 'OPEN-2026-06-IN-2', date: '2026-06-15', party: 'Maple Packaging', kind: 'input', authority: 'AUTH-SRB', base: 60000, rate: 10, amount: 6000, period: '2026-06'},
  {id: 'OPEN-2026-06-ADVS-1', date: '2026-06-12', party: 'Atlas Studio', kind: 'advance_sales', authority: 'AUTH-SRB', base: 6000, rate: 'custom', amount: 6000, period: '2026-06'},
  {id: 'OPEN-2026-06-ADVS-2', date: '2026-06-24', party: 'Sapphire Retail', kind: 'advance_sales', authority: 'AUTH-SRB', base: 4000, rate: 'custom', amount: 4000, period: '2026-06'},
  {id: 'OPEN-2026-06-ADVI-1', date: '2026-06-18', party: 'Orion Logistics', kind: 'advance_income', authority: 'AUTH-FBR', base: 3000, rate: 'custom', amount: 3000, period: '2026-06'},
  {id: 'OPEN-2026-06-WHTI-1', date: '2026-06-22', party: 'Willow Supplies', kind: 'withholding_income', authority: 'AUTH-FBR', base: 1500, rate: 'custom', amount: 1500, period: '2026-06'},
  {id: 'OPEN-2026-06-WHTS-1', date: '2026-06-22', party: 'Maple Packaging', kind: 'withholding_sales', authority: 'AUTH-SRB', base: 800, rate: 'custom', amount: 800, period: '2026-06'},
  {id: 'OPEN-2026-07-OUT-1', date: '2026-07-05', party: 'Crescent Textiles', kind: 'output', authority: 'AUTH-SRB', base: 50000, rate: 10, amount: 5000, period: '2026-07'},
  {id: 'OPEN-2026-07-IN-1', date: '2026-07-03', party: 'Cedar Services', kind: 'input', authority: 'AUTH-SRB', base: 20000, rate: 10, amount: 2000, period: '2026-07'},
  {id: 'OPEN-2026-07-ADVS-1', date: '2026-07-08', party: 'Atlas Studio', kind: 'advance_sales', authority: 'AUTH-SRB', base: 1000, rate: 'custom', amount: 1000, period: '2026-07'},
  {id: 'OPEN-2026-07-ADVI-1', date: '2026-07-09', party: 'Orion Logistics', kind: 'advance_income', authority: 'AUTH-FBR', base: 1000, rate: 'custom', amount: 1000, period: '2026-07'},
];
// Additional monthly activity. SRB January-May is intentionally not seeded so the
// owner's June 34,000 / 14,000 / 10,000 closing example stays a clean test. SRB
// activity resumes in August; FBR and PRA cover every month January-November.
const TAX_OPENING_SERIES = [
  ['2026-01', 'AUTH-FBR', 12000, 4000, 1200, 600],
  ['2026-02', 'AUTH-FBR', 15000, 5000, 1500, 750],
  ['2026-03', 'AUTH-FBR', 18000, 6000, 1800, 900],
  ['2026-04', 'AUTH-FBR', 20000, 7000, 2000, 1000],
  ['2026-05', 'AUTH-FBR', 22000, 8000, 2200, 1100],
  ['2026-06', 'AUTH-FBR', 24000, 8500, 2400, 1200],
  ['2026-07', 'AUTH-FBR', 26000, 9500, 2600, 1300],
  ['2026-08', 'AUTH-FBR', 25000, 9000, 2500, 1250],
  ['2026-09', 'AUTH-FBR', 28000, 10000, 2800, 1400],
  ['2026-10', 'AUTH-FBR', 30000, 11000, 3000, 1500],
  ['2026-11', 'AUTH-FBR', 32000, 12000, 3200, 1600],
  ['2026-01', 'AUTH-PRA', 9000, 3000, 900, 300],
  ['2026-02', 'AUTH-PRA', 10000, 3500, 1000, 350],
  ['2026-03', 'AUTH-PRA', 11000, 4000, 1100, 400],
  ['2026-04', 'AUTH-PRA', 12000, 4500, 1200, 450],
  ['2026-05', 'AUTH-PRA', 13000, 5000, 1300, 500],
  ['2026-06', 'AUTH-PRA', 13500, 5200, 1350, 520],
  ['2026-07', 'AUTH-PRA', 14000, 5500, 1400, 550],
  ['2026-08', 'AUTH-PRA', 14000, 5500, 1400, 550],
  ['2026-09', 'AUTH-PRA', 15000, 6000, 1500, 600],
  ['2026-10', 'AUTH-PRA', 16000, 6500, 1600, 650],
  ['2026-11', 'AUTH-PRA', 17000, 7000, 1700, 700],
  ['2026-08', 'AUTH-SRB', 15000, 6000, 1500, 600],
  ['2026-09', 'AUTH-SRB', 16000, 6500, 1600, 650],
  ['2026-10', 'AUTH-SRB', 17000, 7000, 1700, 700],
  ['2026-11', 'AUTH-SRB', 18000, 7500, 1800, 750],
];
const TAX_OPENING_ENTRIES = [
  ...TAX_OPENING_BASE,
  ...TAX_OPENING_SERIES.flatMap(([period, authority, outputTax, inputTax, advance, withholding], i) => {
    const suffix = authority === 'AUTH-FBR' ? 'FBR' : authority === 'AUTH-PRA' ? 'PRA' : 'SRB';
    const outputParty = ['Crescent Textiles', 'Falcon Chemicals', 'Indus Packaging'][i % 3];
    const inputParty = ['Cedar Services', 'Pak Print House', 'Metro Office Supply'][i % 3];
    const advanceKind = authority === 'AUTH-FBR' ? 'advance_income' : 'advance_sales';
    const withholdingKind = authority === 'AUTH-FBR' ? 'withholding_income' : 'withholding_sales';
    const advanceParty = authority === 'AUTH-FBR' ? 'Orion Logistics' : 'Atlas Studio';
    const withholdingParty = authority === 'AUTH-FBR' ? 'Willow Supplies' : 'Maple Packaging';
    return [
      {id: `OPEN-${period}-${suffix}-OUT`, date: `${period}-05`, party: outputParty, kind: 'output', authority, base: outputTax * 10, rate: 10, amount: outputTax, period},
      {id: `OPEN-${period}-${suffix}-IN`, date: `${period}-10`, party: inputParty, kind: 'input', authority, base: inputTax * 10, rate: 10, amount: inputTax, period},
      {id: `OPEN-${period}-${suffix}-ADV`, date: `${period}-15`, party: advanceParty, kind: advanceKind, authority, base: advance, rate: 'custom', amount: advance, period},
      {id: `OPEN-${period}-${suffix}-WHT`, date: `${period}-20`, party: withholdingParty, kind: withholdingKind, authority, base: withholding, rate: 'custom', amount: withholding, period},
    ];
  }),
];

let TAX_RULE_SEQ = 9;
let TAX_AFTER_DISCOUNT = true;
let ALLOCATION_SEQ = 0;
const nextAllocationId = () => 'ALC-' + String(++ALLOCATION_SEQ).padStart(6, '0');
registerValue(() => ALLOCATION_SEQ, (value) => { ALLOCATION_SEQ = Number(value) || 0; }, 'allocation-sequence');
const TAX_KINDS = [
  ['input', 'Input tax'],
  ['output', 'Output tax'],
  ['advance_income', 'Advance income tax'],
  ['advance_sales', 'Advance sales tax'],
  ['withholding_income', 'Withholding — income tax'],
  ['withholding_sales', 'Withholding — sales tax'],
];
const TAX_AUTHORITY_KINDS = [...TAX_KINDS, ['final_sales', 'Final sales tax payable']];
const TAX_CLOSING_ACCOUNTS = {finalPayable: '202006', finalReceivable: '102006', incomeTaxPayable: '202007', incomeTaxExpense: '503001'};
const TAX_NATURE_META = {
  input: {defaultKey: 'input', side: 'asset', party: '201001', fallback: '104001'},
  output: {defaultKey: 'output', side: 'liability', party: '102001', fallback: '202001'},
  advance_income: {defaultKey: 'advanceIncome', side: 'asset', party: '102001', fallback: '102002'},
  advance_sales: {defaultKey: 'advanceSales', side: 'asset', party: '102001', fallback: '102004'},
  withholding_income: {defaultKey: 'withholdingIncome', side: 'liability', party: '201001', fallback: '202005'},
  withholding_sales: {defaultKey: 'withholdingSales', side: 'liability', party: '201001', fallback: '202002'},
  final_sales: {defaultKey: 'finalSales', side: 'liability', party: 'Unallocated', fallback: '202006'},
};
const TAX_AUTHORITIES = [
  {id: 'AUTH-FBR', name: 'FBR', registration: 'FBR-STRN-001', frequency: 'Monthly', kinds: ['input', 'output', 'advance_income', 'withholding_income', 'final_sales'], active: true},
  {id: 'AUTH-SRB', name: 'SRB — Sindh', registration: 'SRB-STRN-014', frequency: 'Monthly', kinds: ['input', 'output', 'advance_sales', 'withholding_sales', 'final_sales'], active: true},
  {id: 'AUTH-PRA', name: 'PRA — Punjab', registration: 'PRA-STRN-022', frequency: 'Monthly', kinds: ['input', 'output', 'advance_sales', 'withholding_sales', 'final_sales'], active: true},
];
let TAX_AUTH_SEQ = 4;
const TAX_SAMPLE_ADJUSTMENTS = [
  {id: 'ADJ-2026-0001', date: '2026-08-10', period: '2026-08', kind: 'input', authority: 'AUTH-PRA', party: 'Cedar Services', direction: 'decrease', amount: 300, offsetAccount: '503002', offsetSub: '', reason: 'Unclaimable input — PRA August'},
  {id: 'ADJ-2026-0002', date: '2026-08-15', period: '2026-08', kind: 'output', authority: 'AUTH-FBR', party: 'Falcon Chemicals', direction: 'decrease', amount: 500, offsetAccount: '403001', offsetSub: '', reason: 'Credit note output difference'},
  {id: 'ADJ-2026-0003', date: '2026-09-05', period: '2026-09', kind: 'advance_income', authority: 'AUTH-FBR', party: 'Orion Logistics', direction: 'decrease', amount: 200, offsetAccount: '503002', offsetSub: '', reason: 'Advance certificate difference'},
  {id: 'ADJ-2026-0004', date: '2026-09-12', period: '2026-09', kind: 'advance_sales', authority: 'AUTH-PRA', party: 'Atlas Studio', direction: 'decrease', amount: 150, offsetAccount: '503002', offsetSub: '', reason: 'Advance sales not claimable'},
  {id: 'ADJ-2026-0005', date: '2026-10-08', period: '2026-10', kind: 'withholding_income', authority: 'AUTH-FBR', party: 'Willow Supplies', direction: 'decrease', amount: 100, offsetAccount: '403001', offsetSub: '', reason: 'Withholding certificate correction'},
  {id: 'ADJ-2026-0006', date: '2026-10-18', period: '2026-10', kind: 'withholding_sales', authority: 'AUTH-SRB', party: 'Maple Packaging', direction: 'decrease', amount: 80, offsetAccount: '403001', offsetSub: '', reason: 'Withholding sales difference'},
];
const TAX_OPENING_DELETED = new Set();
const TAX_AUDIT = [];
const DOC_AUDIT = [];
registerArray(TAX_AUDIT, 'tax-audit');
registerArray(DOC_AUDIT, 'document-audit');
const TAX_ADJUSTMENTS = [...TAX_SAMPLE_ADJUSTMENTS];
let TAX_ADJUSTMENT_SEQ = TAX_SAMPLE_ADJUSTMENTS.length + 1;
const TAX_SETTLEMENTS = [];
let TAX_SETTLEMENT_SEQ = 1;
const TAX_CLOSINGS = [];
let TAX_CLOSING_SEQ = 1;
let TAX_AUTH_FILTER = {q: '', asof: '', cf: {}, sort: {key: 'name', dir: 'asc'}};
let TAX_PARTY_FILTER = {q: '', asof: '', cf: {}, sort: {key: 'party', dir: 'asc'}};
const TAX_PARTY_STATUS = new Map();
let TAX_AUTH_TAB = 'output';
let TAX_PARTY_TAB = 'output';
let TAX_RULE_FILTER = {q: '', cf: {}, sort: {key: 'code', dir: 'asc'}};
const TAX_ENTRY_FILTER = {q: '', from: '2026-01-01', to: '2026-12-31', cf: {}, sort: {key: 'date', dir: 'desc'}};
const TAX_ADJUSTMENT_FILTER = {q: '', from: '2026-01-01', to: '2026-12-31', cf: {}, sort: {key: 'date', dir: 'desc'}};
let REV_TAB = 'customer';
let ADV_PICK = '';
let ADV_TAB = 'balances';
let ADV_APPLY_PARTY = '';
let ADV_FILTER_PARTY = '';
const ADVANCES = ADVANCES_SEED.map((a) => ({...a}));
const ADVANCE_APPLIED = ADVANCE_APPLIED_SEED.map((a) => ({...a}));
let ADV_SEQ = 4;
let ADV_APP_SEQ = 2;
function nextAdvanceAppId() { return 'ADVA-2026-' + String(ADV_APP_SEQ++).padStart(4, '0'); }
let TAX_ACTIVE = 'rules';
let PARTY_OPEN = '';
// Inline editing of master-data forms: the same form creates and updates.
const EDIT = {type: '', code: ''};
// Per-register filters. They survive a re-render because they live here.
const FILTERS = {
  cash: {q: '', kind: '', control: '', status: '', asof: '', location: '', cf: {}, sort: {key: 'code', dir: 'asc'}},
  parties: {q: '', type: '', status: '', asof: '', balance: '', cf: {}, sort: {key: 'code', dir: 'asc'}},
  items: {q: '', group: '', stock: '', status: ''},
  tax: {q: ''},
  payments: {q: '', direction: '', party: '', from: '', to: '', cf: {}, sort: {key: 'date', dir: 'desc'}},
  invoices: {q: '', party: '', from: '', to: '', cf: {}, sort: {key: 'date', dir: 'desc'}},
  invoiceReturns: {q: '', from: '', to: '', cf: {}, sort: {key: 'date', dir: 'desc'}},
  heads: {q: ''},
  projects: {q: ''},
  locations: {q: ''},
  centres: {q: ''},
  partygroups: {q: ''},
  itemgroups: {q: ''},
  people: {q: '', status: ''},
  views: {q: ''},
  print: {q: ''},
};
const hit = (q, ...parts) => !q || parts.join(' ').toLowerCase().includes(String(q).toLowerCase());
const filterInput = (key, value, placeholder) => `<label>Search<input type="search" name="q" data-filter-focus="${key}" value="${e(value)}" placeholder="${e(placeholder)}"></label>`;
const editing = (type, code) => EDIT.type === type && EDIT.code === code;
const editRecord = (type, list) => (EDIT.type === type ? list.find((x) => x.code === EDIT.code) : null);
const cancelEdit = '<button type="button" class="button" data-edit-cancel>Cancel</button>';
const PEOPLE = [
  {name: 'A. Rehman', email: 'owner@northstar.pk', role: 'Business owner', scope: 'Every module', status: 'Active'},
  {name: 'S. Iqbal', email: 's.iqbal@northstar.pk', role: 'Accountant', scope: 'Accounting, reports', status: 'Active'},
  {name: 'N. Farooq', email: 'n.farooq@northstar.pk', role: 'Bookkeeper', scope: 'Accounting, no approval', status: 'Active'},
  {name: 'A. Khan', email: 'a.khan@northstar.pk', role: 'Cashier', scope: 'POS, cash', status: 'Active'},
  {name: 'S. Ali', email: 's.ali@northstar.pk', role: 'Storekeeper', scope: 'Inventory', status: 'Invited'},
];
const PERMISSIONS = ['Accounting view','Journal draft','Journal post','Approve','Sales','Purchases','Payments','Inventory','Tax','Reports','Settings','People & access'];
const ROLES = [
  {id: 'owner', name: 'Business owner', description: 'Protected owner role. Exactly one active owner per business.', permissions: ['All protected authority','Approve','Settings','People & access'], protected: true},
  {id: 'accountant', name: 'Accountant', description: 'Full accounting and reporting, with approval authority.', permissions: ['Accounting view','Journal draft','Journal post','Approve','Sales','Purchases','Payments','Tax','Reports'], protected: false},
  {id: 'bookkeeper', name: 'Bookkeeper', description: 'Prepare and post routine entries; high-value items need review.', permissions: ['Accounting view','Journal draft','Journal post','Sales','Purchases','Payments','Inventory'], protected: false},
  {id: 'cashier', name: 'Cashier', description: 'Receipts, payments, POS and cash reconciliation.', permissions: ['Accounting view','Payments','Sales','Inventory'], protected: false},
  {id: 'storekeeper', name: 'Storekeeper', description: 'Stock receipts, issues, transfers and counts.', permissions: ['Inventory','Purchases','Reports'], protected: false},
  {id: 'auditor', name: 'Auditor (read only)', description: 'Read-only accounting, tax, inventory and audit access.', permissions: ['Accounting view','Tax','Inventory','Reports'], protected: false},
];
let ROLE_EDIT = '';
let PERSON_EDIT = '';
const APPROVAL_POLICY = {reviewAbove: '100000.00', selfApproval: 'Not permitted', stages: '1', secondAbove: '0.00', secondApprover: 'A. Rehman', periodLock: 'Requires checklist and sign-off', reopenAuthority: 'Business administrator only', closedPeriod: 'Administrator, with reason', correction: 'Cancel, then delete; a reversal only when the correction must stay visible'};
const SAVED_VIEWS = [
  {name: 'November journals', scope: 'Journal entries', detail: 'Period 2026-11 · all states'},
  {name: 'Unposted drafts', scope: 'Journal entries', detail: 'State draft · newest first'},
  {name: 'Customer balances', scope: 'Parties', detail: 'Customers only · balance descending'},
];
const PRINT_DOCUMENTS = ['Journal entry', 'Sales invoice', 'Purchase bill', 'Receipt', 'Payment', 'Delivery note', 'Goods receipt', 'Stock transfer', 'Stock count', 'Stock adjustment', 'Work order', 'Bill of material', 'Asset register', 'Depreciation schedule', 'Party statement', 'Trial balance', 'Financial statements'];
let CUSTOM_FIELD_EDIT = '';
let FORM_LAYOUT_TARGET = 'Party';
const FORMS_LAYOUT_TARGET = () => (FORM_DEFINITIONS[FORM_LAYOUT_TARGET] ? FORM_LAYOUT_TARGET : 'Party');
const PRINT_TYPE_BY_LABEL = {
  'Journal entry': 'journal', 'Sales invoice': 'sales-invoice', 'Purchase bill': 'purchase-bill',
  'Receipt': 'receipt', 'Payment': 'payment', 'Delivery note': 'delivery-note',
  'Goods receipt': 'goods-receipt', 'Stock transfer': 'stock-transfer', 'Stock count': 'stock-count',
  'Stock adjustment': 'stock-adjustment', 'Work order': 'production', 'Bill of material': 'bill-of-material',
  'Asset register': 'asset-register', 'Depreciation schedule': 'depreciation-schedule',
  'Party statement': 'party-statement', 'Trial balance': 'trial-balance', 'Financial statements': 'financial-statements',
};
const PRINT_FIELD_KEYS = {'Document number': 'documentNumber', 'Date': 'date', 'Party': 'party', 'Reference': 'reference', 'Due date': 'dueDate', 'Lines': 'lines', 'Totals': 'totals', 'Page number': 'pageNumber', 'Bank details': 'bank', 'Terms': 'terms'};
const normalizePaper = (paper) => String(paper || 'A4').replace(/\s+/g, '').toLowerCase() === '80mm' ? '80mm' : String(paper || 'A4').toUpperCase();
function engineFormatForTemplate(template) {
  const type = PRINT_TYPE_BY_LABEL[template.document];
  if (!type) return null;
  return PRINT_FORMATS.find((format) => format.documentType === type && format.name === template.name)
    || PRINT_FORMATS.find((format) => format.documentType === type && format.defaultFor === type)
    || PRINT_FORMATS.find((format) => format.documentType === type)
    || null;
}
function syncTemplateToEngine(template, {create = false, summary = 'Template saved'} = {}) {
  const type = PRINT_TYPE_BY_LABEL[template.document];
  if (!type) return null;
  const fields = (template.fields || []).map((field) => PRINT_FIELD_KEYS[field]).filter(Boolean);
  const existingFormat = engineFormatForTemplate(template);
  const preservedFields = [...new Set([...(existingFormat?.fields || []), ...fields, 'identity', 'status', ...(fields.includes('totals') ? ['taxBreakup'] : [])])];
  const patch = {
    documentType: type,
    name: template.name,
    audience: template.audience === 'Internal' ? 'internal' : 'party',
    paper: normalizePaper(template.paper || template.size),
    orientation: String(template.orientation || 'Portrait').toLowerCase() === 'landscape' ? 'landscape' : 'portrait',
    margins: Number(template.margin ?? 12),
    copies: Number(template.copies || 1),
    status: template.status === 'Archived' ? 'archived' : 'active',
    defaultFor: template.defaultFor === template.document ? type : '',
    ...(fields.length || existingFormat ? {fields: preservedFields} : {}),
  };
  if (create) return createPrintFormat({...patch, summary});
  const format = engineFormatForTemplate(template);
  return format ? savePrintFormat(format.id, patch, {summary, actor: currentUser().name}) : null;
}
const PRINT_TEMPLATES = PRINT_DOCUMENTS.map((doc, index) => ({document: doc, name: doc + ' template', audience: doc === 'Journal entry' ? 'Internal' : 'Party', size: doc === 'Receipt' || doc === 'Payment' ? '80 mm' : 'A4', paper: doc === 'Receipt' || doc === 'Payment' ? '80 mm' : 'A4', orientation: 'Portrait', logo: true, qr: doc !== 'Journal entry', copies: doc === 'Sales invoice' || doc === 'Delivery note' ? 2 : 1, margin: 12, header: 'Northstar Trading (Pvt) Ltd', footer: 'Northstar Trading (Pvt) Ltd', fields: ['Document number', 'Date', 'Party', 'Lines', 'Totals'], version: 1, status: 'Active', defaultFor: doc, updated: '2026-11-30', versions: [{version: 1, at: '2026-11-30', status: 'Active', summary: 'Initial standard template'}]}));
let ITEM_IMAGE_DRAFT = '';
let ITEM_IMAGE_FILE_DRAFT = '';
let ITEM_IMAGE_CONTEXT = '';
let ITEM_IMAGE_META = null;
let PAY_FORM = {direction: 'receive', party: '', date: '2026-11-30', notes: '', lines: [{doc: '', method: 'bank', account: '', amount: ''}]};
const PAYMENTS = [];
export const INVOICES = [];
const approvalUser = () => currentUser().name;
const APPROVAL_USER = 'A. Rehman';
let APPROVAL_SEQ = 5;
const APPROVAL_REQUESTS = [
  {id: 'APR-2026-001', docType: 'Sales invoice', docId: 'SI-2026-021', party: 'Atlas Studio', amount: 198, lines: [{item: 'ITM-PACK', description: 'Packaging carton', qty: 2, price: 90, tax: 10}], docModule: 'sales', docTab: 'invoices', form: 'invoice', status: 'returned', submittedBy: 'S. Ali', submittedAt: '2026-11-26 10:14', postingStatus: 'unposted', operationalStatus: 'Draft', version: 1, remarks: [{by: 'A. Rehman', at: '2026-11-26 15:20', action: 'returned', text: 'Attach the signed delivery note before resubmitting.'}], history: [{by: 'S. Ali', at: '2026-11-26 10:14', action: 'submitted', text: 'Submitted for approval'}, {by: 'A. Rehman', at: '2026-11-26 15:20', action: 'returned', text: 'Attach the signed delivery note before resubmitting.'}]},
  {id: 'APR-2026-002', docType: 'Purchase bill', docId: 'PI-2026-018', party: 'Willow Supplies', amount: 5500, lines: [{item: 'ITM-PACK', description: 'Printed cartons', qty: 200, price: 25, tax: 10}], docModule: 'purchases', docTab: 'bills', form: 'invoice', status: 'pending', assignedTo: 'F. Manager', submittedBy: 'S. Ali', submittedAt: '2026-11-28 09:05', postingStatus: 'unposted', operationalStatus: 'Awaiting review', version: 1, remarks: [], history: [{by: 'S. Ali', at: '2026-11-28 09:05', action: 'submitted', text: 'Submitted for approval'}]},
  {id: 'APR-2026-003', docType: 'Sales invoice', docId: 'SI-2026-019', party: 'Linden Design', amount: 1100, lines: [{item: '', description: 'Design services', qty: 1, price: 1000, tax: 10}], docModule: 'sales', docTab: 'invoices', form: 'invoice', status: 'approved', submittedBy: 'A. Rehman', submittedAt: '2026-11-24 11:40', postingStatus: 'posted', operationalStatus: 'Awaiting payment', version: 1, remarks: [{by: 'A. Rehman', at: '2026-11-24 12:02', action: 'approved', text: 'Approved; evidence complete.'}], history: [{by: 'A. Rehman', at: '2026-11-24 11:40', action: 'submitted', text: 'Submitted for approval'}, {by: 'A. Rehman', at: '2026-11-24 12:02', action: 'approved', text: 'Approved; evidence complete.'}]},
  {id: 'APR-2026-004', docType: 'Journal', docId: 'JV-2026-014', party: 'Internal', amount: 250, lines: [{item: '', description: 'Office expenses accrual', qty: 1, price: 250, tax: 0}], docModule: 'accounting', docTab: 'journals', form: '', status: 'rejected', submittedBy: 'H. Malik', submittedAt: '2026-11-25 16:10', postingStatus: 'unposted', operationalStatus: 'Draft', version: 1, remarks: [{by: 'A. Rehman', at: '2026-11-25 17:00', action: 'rejected', text: 'No supporting invoice; reverse the accrual and attach evidence.'}], history: [{by: 'H. Malik', at: '2026-11-25 16:10', action: 'submitted', text: 'Submitted for approval'}, {by: 'A. Rehman', at: '2026-11-25 17:00', action: 'rejected', text: 'No supporting invoice; reverse the accrual and attach evidence.'}]},
];
const approvalRequestById = (id) => APPROVAL_REQUESTS.find((r) => r.id === id) || null;
const approvalInvoice = (docId) => INVOICES.find((i) => i.id === docId) || null;
function approvalStamp() { return '2026-11-30 15:20'; }
function approvalHistory(r, action, text) { r.history.push({by: approvalUser(), at: approvalStamp(), action, text}); if (['returned', 'rejected', 'approved'].includes(action)) r.remarks.push({by: approvalUser(), at: approvalStamp(), action, text}); }
function approvalRequest(inv, kind) {
  const existing = APPROVAL_REQUESTS.find((r) => r.docId === inv.id && !['approved', 'rejected'].includes(r.status));
  if (existing) {
    if (['returned', 'draft'].includes(existing.status)) {
      existing.status = 'pending';
      existing.version += 1;
      existing.submittedAt = approvalStamp();
      existing.operationalStatus = 'Awaiting review';
      existing.history.push({by: 'S. Ali', at: approvalStamp(), action: 'submitted', text: `Resubmitted as version ${existing.version}`});
    }
    return existing;
  }
  const request = {id: 'APR-2026-' + String(++APPROVAL_SEQ).padStart(3, '0'), docType: kind === 'sales' ? 'Sales invoice' : 'Purchase bill', docId: inv.id, party: inv.party, amount: round2(inv.netDue ?? inv.gross), lines: (inv.lines || []).map((l) => ({item: l.item || '', description: (ITEMS.find((i) => i.code === l.item) || {}).name || l.description || l.item || '', qty: Number(l.qty) || 0, price: Number(l.price) || 0, tax: Number(l.tax) || 0})), docModule: kind === 'sales' ? 'sales' : 'purchases', docTab: kind === 'sales' ? 'invoices' : 'bills', form: 'invoice', status: 'pending', stage: 1, maxStage: Number(APPROVAL_POLICY.stages) === 2 && Number(inv.netDue ?? inv.gross) > Number(String(APPROVAL_POLICY.secondAbove).replace(/[^0-9.]/g, '') || 0) ? 2 : 1, secondApprover: APPROVAL_POLICY.secondApprover, assignedTo: 'F. Manager', submittedBy: approvalUser(), submittedAt: approvalStamp(), postingStatus: 'unposted', operationalStatus: 'Awaiting review', version: 1, remarks: [], history: [{by: 'S. Ali', at: approvalStamp(), action: 'submitted', text: 'Submitted for approval'}]};
  APPROVAL_REQUESTS.push(request);
  inv.submittedBy = 'S. Ali';
  inv.submittedOn = approvalStamp();
  return request;
}
function createApprovalRequest({docType, docId, party = '', amount = 0, lines = [], docModule = 'tax', docTab = 'adjustments', form = 'entry-detail', submittedBy = 'S. Ali'}) {
  const existing = APPROVAL_REQUESTS.find((r) => r.docId === docId && !['approved', 'rejected'].includes(r.status));
  if (existing) return existing;
  const request = {id: 'APR-2026-' + String(++APPROVAL_SEQ).padStart(3, '0'), docType, docId, party, amount: round2(amount), lines, docModule, docTab, form, status: 'pending', stage: 1, maxStage: Number(APPROVAL_POLICY.stages) === 2 && amount > Number(String(APPROVAL_POLICY.secondAbove).replace(/[^0-9.]/g, '') || 0) ? 2 : 1, secondApprover: APPROVAL_POLICY.secondApprover, assignedTo: 'F. Manager', submittedBy: submittedBy || approvalUser(), submittedAt: approvalStamp(), postingStatus: 'unposted', operationalStatus: 'Awaiting review', version: 1, remarks: [], history: [{by: submittedBy, at: approvalStamp(), action: 'submitted', text: 'Submitted for approval'}]};
  APPROVAL_REQUESTS.push(request);
  return request;
}
function approvalForDoc(docId) { return APPROVAL_REQUESTS.filter((r) => r.docId === docId).sort((a, b) => b.version - a.version)[0] || null; }
function approvalRecordDecision(docId, action, text) {
  const r = approvalForDoc(docId);
  if (!r) return null;
  if (action === 'approved') { r.status = 'approved'; r.postingStatus = 'posted'; r.operationalStatus = 'Posted'; }
  else if (action === 'returned') { r.status = 'returned'; r.postingStatus = 'unposted'; r.operationalStatus = 'Draft'; }
  else if (action === 'rejected') { r.status = 'rejected'; r.postingStatus = 'unposted'; r.operationalStatus = 'Draft'; }
  else if (action === 'cancelled') { r.status = 'cancelled'; r.postingStatus = 'unposted'; r.operationalStatus = 'Cancelled'; }
  approvalHistory(r, action, text); return r;
}
function approvalSyncInvoice(r, action) {
  const inv = approvalInvoice(r.docId);
  if (!inv) return;
  if (action === 'approved') { inv.state = 'posted'; r.postingStatus = 'posted'; r.operationalStatus = 'Posted'; }
  else if (action === 'returned' || action === 'rejected') { inv.state = 'draft'; r.postingStatus = 'unposted'; r.operationalStatus = 'Draft'; }
  else if (action === 'submitted') { inv.state = 'pending'; r.postingStatus = 'unposted'; r.operationalStatus = 'Awaiting review'; }
}
const INV_TAB = {sales: 'invoices', purchase: 'invoices'};
const RETURNS = {sales: [], purchase: []};
// Dated application of a document credit balance to another document of the
// same party and control account. This is a settlement relationship, not a
// second cash receipt or a duplicate journal.
export const CREDIT_APPLICATIONS = [];
registerArray(CREDIT_APPLICATIONS, 'credit-applications');
const RET_SEQ = {sales: 301, purchase: 301};
const INV_PAY = {sales: false, purchase: false};
const INV_TENDERS = {sales: [{method: 'bank', account: '', amount: ''}], purchase: [{method: 'bank', account: '', amount: ''}]};
const RET_DRAFT = {
  sales: {invoice: '', date: '2026-11-30', reason: 'Damaged goods', notes: '', lines: []},
  purchase: {invoice: '', date: '2026-11-30', reason: 'Damaged goods', notes: '', lines: []},
};
let INV_SEQ = 1;
registerArray(INVOICES, 'invoices');
registerArray(PAYMENTS, 'payments');
registerArray(RETURNS.sales, 'sales-returns');
registerArray(RETURNS.purchase, 'purchase-returns');
registerArray(ADVANCES, 'advances');
registerArray(ADVANCE_APPLIED, 'advance-applications');
registerArray(APPROVAL_REQUESTS, 'approval-requests');
registerArray(TAX_ADJUSTMENTS, 'tax-adjustments');
registerArray(TAX_CLOSINGS, 'tax-closings');
registerArray(TAX_SETTLEMENTS, 'tax-settlements');
registerObject(RET_SEQ, 'return-sequences');
registerObject(NUMBERING, 'numbering');
registerValue(() => INV_SEQ, (v) => { INV_SEQ = v; }, 'invoice-sequence');
registerValue(() => APPROVAL_SEQ, (v) => { APPROVAL_SEQ = v; }, 'approval-sequence');
registerValue(() => ADV_SEQ, (v) => { ADV_SEQ = v; }, 'advance-sequence');
registerValue(() => ADV_APP_SEQ, (v) => { ADV_APP_SEQ = v; }, 'advance-application-sequence');
registerValue(() => TAX_ADJUSTMENT_SEQ, (v) => { TAX_ADJUSTMENT_SEQ = v; }, 'tax-adjustment-sequence');
registerValue(() => TAX_CLOSING_SEQ, (v) => { TAX_CLOSING_SEQ = v; }, 'tax-closing-sequence');
registerValue(() => TAX_SETTLEMENT_SEQ, (v) => { TAX_SETTLEMENT_SEQ = v; }, 'tax-settlement-sequence');
let REPORT_TAB = 'ageing';
let AGEING_TAB = 'ar';
let AGEING_ASOF = '';
let AGEING_PARTY = '';

/** Generic "being built" page for any module in the page map. */
export function plannedPage(moduleId, pageId) {
  const entry = PAGE(moduleId, pageId);
  if (!entry) return '';
  const [id, label, spec, state] = entry;
  const module = catalog.modules.find((m) => m.id === moduleId);
  const kind = state === 'partial' ? 'Partly built' : 'Being built';
  return `<section class="panel">
    <div class="panel-head"><h2>Specification</h2>${badge(kind)}</div>
    <div class="panel-body">
      <div class="callout"><strong>Planned destination.</strong> This page is specified but not implemented. It does not read or write business records and it does not post.</div>
      <p class="form-note">Scope and acceptance criteria are retained in the module map and backend contract for implementation.</p>
    </div>
  </section>`;
}

const CUSTOMERS = ['Atlas Studio','Linden Design','Harbor Workshop','Crescent Textiles','Meridian Pharma','Orion Logistics','Sapphire Retail','Indus Packaging','Kestrel Engineering','Marina Hospitality','Zenith Electrical','Falcon Chemicals','Pearl Distributors','Summit Hardware'];
const SUPPLIERS = ['Willow Supplies','Maple Packaging','Cedar Services','Pak Print House','Al-Noor Freight','Metro Office Supply','Secure Line','Digital Systems','Riverside Maintenance','Gulberg Properties'];

const bucketOf = (age) => (age <= 0 ? 'Current' : age <= 30 ? '1–30' : age <= 60 ? '31–60' : age <= 90 ? '61–90' : '90+');
const BUCKETS = ['Current', '1–30', '31–60', '61–90', '90+'];

const INVOICE_BASE_COLUMNS = ['date', 'id', 'party', 'due', 'net', 'gross', 'returned', 'paid', 'balance', 'state', 'payment'];
const INVOICE_OPTIONAL_COLUMNS = [['project', 'Project'], ['tax', 'Tax'], ['inventory', 'Inventory status']];
let INVOICE_VISIBLE = new Set(INVOICE_BASE_COLUMNS);
let INVOICE_PAGE = 1;
const INVOICE_PAGE_SIZE = 50;
let PAY_PAGE = 1;
const PAY_PAGE_SIZE = 50;
let RETURN_PAGE = 1;
const RETURN_PAGE_SIZE = 50;
const RETURN_BASE_COLUMNS = ['date', 'id', 'invoiceId', 'party', 'gross'];
const RETURN_OPTIONAL_COLUMNS = [['net', 'Net'], ['tax', 'Tax'], ['reason', 'Reason']];
let RETURN_VISIBLE = new Set(['net', 'tax', 'reason']);
let PARTY_PAGE = 1;
const PARTY_PAGE_SIZE = 50;
const PARTY_BASE_COLUMNS = ['code', 'name', 'type', 'balance'];
const PARTY_OPTIONAL_COLUMNS = [['group', 'Group'], ['terms', 'Terms'], ['limit', 'Limit'], ['status', 'Status']];
let PARTY_VISIBLE = new Set(['group', 'terms', 'limit', 'status']);
let ITEM_PAGE = 1;
const ITEM_PAGE_SIZE = 50;
let CASH_PAGE = 1;
const CASH_PAGE_SIZE = 50;

export function createScreens({getCompany, range, navigate, notify, accounts, trialView}) {
  // One authoritative dated settlement projection for fixture, native and
  // imported records. Reads never derive settlement history from live arrays.
  backfillSettlementEvents({
    payments: [...PAYMENTS, ...fixture(getCompany()).filter((doc) => doc.docType === 'receipt' || doc.docType === 'payment')],
    applications: ADVANCE_APPLIED,
    returns: RETURNS,
  });
  const logPaymentSettlement = (payment) => {
    (payment?.allocations || []).forEach((allocation, index) => {
      const documentId = allocation.id || allocation.documentId || allocation.doc;
      recordSettlementEvent({sourceKey: `payment|${payment.id}|${documentId}|${index}`, kind: 'allocation', documentId, settlementId: payment.id, allocationId: allocation.allocationId || `ALC-LEGACY-${payment.id}-${index}`, amount: allocation.amount, date: payment.date, source: 'payment', reference: payment.reference});
    });
  };
  const logAdvanceApplication = (application) => {
    recordSettlementEvent({sourceKey: `advance-application|${application.id || application.advanceId + '|' + application.docId + '|' + application.date}`, kind: 'advance-application', advanceId: application.advanceId, documentId: application.docId, settlementId: application.id, amount: application.amount, date: application.date, source: 'advance'});
  };
  const logReturn = (credit) => {
    recordSettlementEvent({sourceKey: `return|${credit.id}`, kind: 'return', documentId: credit.invoiceId, settlementId: credit.id, amount: credit.gross, date: credit.date, source: 'return'});
  };
  const rows = () => trial(postedDocs(range().to), range());
  const accountBalance = (code) => {
    const row = rows().find((r) => r.code === code);
    if (!row) return 0;
    return round2(num(row.closingDebit) - num(row.closingCredit));
  };
  const total = (code, sign = 1) => round2(sign * accountBalance(code));

  const balanceAt = (code, asOf) => round2(postedDocs(asOf || '').filter((d) => !asOf || d.date <= asOf).reduce((n, d) => n + d.lines.filter((l) => l.account === code).reduce((m, l) => m + num(l.debit) - num(l.credit), 0), 0));
  const receivableControl = () => accountSetting('sales', 'receivableControl', '102001');
  const payableControl = () => accountSetting('purchases', 'payableControl', '201001');
  const controlAccounts = (kind) => [...new Set([kind === 'ar' ? receivableControl() : payableControl(), kind === 'ar' ? '102001' : '201001'])];
  const controlAt = (kind, asOf) => round2(controlAccounts(kind).reduce((sum, code) => sum + (kind === 'ar' ? balanceAt(code, asOf) : -balanceAt(code, asOf)), 0));

  function effectiveUnallocated(kind, asOf = '') {
    const cutoff = asOf || '9999-12-31';
    const direction = kind === 'ap' ? 'pay' : 'receive';
    return round2(PAYMENTS.filter((payment) => !payment.deleted && payment.direction === direction && (!payment.date || payment.date <= cutoff) && (payment.state !== 'cancelled' || (payment.cancelledAt && payment.cancelledAt > cutoff)))
      .reduce((total, payment) => total + unallocatedAt(payment, cutoff), 0));
  }
  function settlementReconciliation(kind, asOf = '') {
    const cutoff = asOf || range().to;
    const control = round2(controlAt(kind, cutoff));
    const invoiceKind = kind === 'ar' ? 'sales' : 'purchase';
    const scopedDocuments = invoiceRows(invoiceKind, cutoff).filter((row) => (row.state || 'posted') === 'posted' && String(row.date || '') <= cutoff);
    const open = round2(scopedDocuments.reduce((sum, row) => sum + Number(row.balance || 0), 0));
    const credits = round2(scopedDocuments.reduce((sum, row) => sum + Number(row.credit || 0), 0));
    const unallocated = effectiveUnallocated(kind, cutoff);
    const controlAccount = kind === 'ar' ? receivableControl() : payableControl();
    const controlSet = new Set(controlAccounts(kind));
    const advanceApplications = round2(fixture(getCompany())
      .filter((doc) => doc.docType === 'advance-application' && String(doc.date || '') <= cutoff)
      .flatMap((doc) => doc.lines || [])
      .filter((line) => controlSet.has(line.account))
      .reduce((sum, line) => sum + (kind === 'ar' ? Number(line.credit || 0) - Number(line.debit || 0) : Number(line.debit || 0) - Number(line.credit || 0)), 0));
    const expected = round2(open - credits);
    return {kind, asOf: cutoff, control, open, credits, unallocated, advanceApplications, expected, difference: round2(control - expected)};
  }
  const AR = () => round2(controlAccounts('ar').reduce((sum, code) => sum + total(code), 0));
  const AP = () => round2(controlAccounts('ap').reduce((sum, code) => sum + total(code, -1), 0));
  const CASH = () => round2(total('101002') + total('101001') + total('101003'));
  registerImpactProvider(({capability}) => {
    if (capability.id === 'ACC-CORE') {
      return [
        {label: 'Receivables control', amount: AR(), blocker: Math.abs(AR()) > 0.005},
        {label: 'Payables control', amount: AP(), blocker: Math.abs(AP()) > 0.005},
        {label: 'Cash and bank', amount: CASH(), blocker: Math.abs(CASH()) > 0.005},
      ];
    }
    if (capability.id === 'SELL-CORE') {
      const rows = invoiceRows('sales').filter((r) => r.balance > 0.005);
      return [{label: 'Open sales invoices', count: rows.length, amount: round2(rows.reduce((n, r) => n + r.balance, 0)), blocker: rows.length > 0}];
    }
    if (capability.id === 'BUY-CORE') {
      const rows = invoiceRows('purchase').filter((r) => r.balance > 0.005);
      return [{label: 'Open purchase bills', count: rows.length, amount: round2(rows.reduce((n, r) => n + r.balance, 0)), blocker: rows.length > 0}];
    }
    if (capability.id === 'ACC-TAX') {
      const open = taxEntries().filter((e) => Math.abs(Number(e.amount) || 0) > 0.005);
      return [{label: 'Tax entries with balances', count: open.length, blocker: open.length > 0}];
    }
    if (capability.id === 'APPROVALS-CORE') {
      const pending = APPROVAL_REQUESTS.filter((r) => r.status === 'pending');
      return [{label: 'Pending approvals', count: pending.length, blocker: pending.length > 0}];
    }
    return [];
  });
  const s = () => statements(postedDocs(range().to), range(), accounts());

  /* --------------------------------------------------------------- dashboard */
  function cashSeries() {
    const docs = postedDocs().filter((d) => d.date >= '2026-11-01' && d.date <= '2026-11-30');
    const byDay = new Map();
    for (const d of docs) {
      const flow = d.lines.filter((l) => ['101001', '101002', '101003'].includes(l.account))
        .reduce((n, l) => n + num(l.debit) - num(l.credit), 0);
      byDay.set(d.date, (byDay.get(d.date) || 0) + flow);
    }
    const out = [];
    let run = 0;
    for (let i = 1; i <= 30; i++) {
      const key = '2026-11-' + String(i).padStart(2, '0');
      run = round2(run + (byDay.get(key) || 0));
      out.push({ date: key, value: run });
    }
    return out;
  }

  function chart() {
    const points = cashSeries();
    const w = 720, h = 176, padL = 74, padR = 16, padT = 14, padB = 26;
    const values = points.map((p) => p.value);
    const min = Math.min(...values), max = Math.max(...values);
    const x = (i) => padL + (i / (points.length - 1)) * (w - padL - padR);
    const y = (v) => h - padB - ((v - min) / ((max - min) || 1)) * (h - padT - padB);
    const short = (v) => Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'm' : Math.abs(v) >= 1000 ? Math.round(v / 1000) + 'k' : Math.round(v);
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
    const area = `${line} L${x(points.length - 1)},${h - padB} L${padL},${h - padB} Z`;
    const grid = [0, 0.5, 1].map((f) => {
      const value = max - f * (max - min);
      const gy = y(value).toFixed(1);
      return `<line x1="${padL}" y1="${gy}" x2="${w - padR}" y2="${gy}" stroke="var(--line)" stroke-width="1"></line>
        <text x="${padL - 10}" y="${Number(gy) + 3}" font-size="10" text-anchor="end" fill="var(--muted)">${money(value)}</text>`;
    }).join('');
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="Cash movement for November">
      ${grid}
      <path d="${area}" fill="var(--accent)" opacity="0.07"></path>
      <path d="${line}" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"></path>
      <circle cx="${x(points.length - 1)}" cy="${y(points[points.length - 1].value)}" r="3.2" fill="var(--accent)"></circle>
      <text x="${padL}" y="${h - 8}" font-size="10" fill="var(--muted)">1 Nov</text>
      <text x="${w - padR}" y="${h - 8}" font-size="10" text-anchor="end" fill="var(--muted)">30 Nov</text>
      <text x="${w - padR}" y="${y(points[points.length - 1].value) - 8}" font-size="10" text-anchor="end" fill="var(--accent)">${short(points[points.length - 1].value)}</text>
    </svg>`;
  }

  function openDocuments(kind, asOf = '') {
    const cutoff = asOf || BUSINESS_TODAY;
    const invoiceKind = kind === 'ar' ? 'sales' : 'purchase';
    return invoiceRows(invoiceKind, cutoff)
      .filter((r) => (r.state || 'posted') === 'posted' && r.date <= cutoff)
      .map((r) => {
        const original = round2(r.gross || 0);
        const allocations = round2(r.paid || 0);
        const adjustments = round2(r.returned || 0);
        const outstanding = round2(Math.max(0, (r.netDue ?? original) - adjustments - allocations));
        const due = r.due || r.date;
        const days = Math.floor((Date.parse(cutoff) - Date.parse(due)) / 86400000);
        const party = PARTIES.find((p) => p.name === r.party) || {};
        return {id: r.id, party: r.party, code: party.code || '', date: r.date, due, original, allocations, adjustments, outstanding, days, age: days};
      })
      .filter((r) => r.outstanding > 0.005)
      .sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
  }
  function ageingSummary(kind, asOf = '') {
    const docs = openDocuments(kind, asOf);
    const map = new Map();
    for (const d of docs) {
      const row = map.get(d.party) || {id: d.code, name: d.party, docs: 0, balance: 0, overdue: 0, age: 0, buckets: Object.fromEntries(BUCKETS.map((b) => [b, 0]))};
      row.docs += 1; row.balance = round2(row.balance + d.outstanding); row.age = Math.max(row.age, d.days);
      const b = bucketOf(d.days); row.buckets[b] = round2(row.buckets[b] + d.outstanding);
      if (d.days > 0) row.overdue = round2(row.overdue + d.outstanding);
      map.set(d.party, row);
    }
    const parts = [...map.values()].sort((a, b) => b.balance - a.balance);
    const out = Object.fromEntries(BUCKETS.map((b) => [b, round2(parts.reduce((n, p) => n + p.buckets[b], 0))]));
    return {docs, parts, out, total: round2(parts.reduce((n, p) => n + p.balance, 0))};
  }
  function bucketsOf(kind, asOf = '') {
    const summary = ageingSummary(kind, asOf);
    return {parts: summary.parts, out: summary.out, total: summary.total, docs: summary.docs};
  }

  function dashboard() {
    const st = s();
    const ar = AR(), ap = AP();
    const arB = bucketsOf('ar');
    const apB = bucketsOf('ap');
    const arOpen = round2(Object.values(arB.out).reduce((n, v) => n + Number(v || 0), 0));
    const apOpen = round2(Object.values(apB.out).reduce((n, v) => n + Number(v || 0), 0));
    const recent = postedDocs().slice().sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)).slice(-6).reverse();
    const overdueAr = round2(arB.parts.reduce((n, p) => n + p.overdue, 0));
    const overdueAp = round2(apB.parts.reduce((n, p) => n + p.overdue, 0));
    const over60 = round2(arB.out['61–90'] + arB.out['90+']);
    const tbRows = rows();
    const tbBalanced = Math.abs(tbRows.reduce((n, r) => n + num(r.closingDebit), 0) - tbRows.reduce((n, r) => n + num(r.closingCredit), 0)) < 0.005;
    const pendingApprovals = approvalQueue().rows.length;

    const kpi = (label, value, basis) => `<section class="stat"><span class="stat-label">${e(label)}</span><strong class="value numeric">${value}</strong><small>${e(basis)}</small></section>`;

    return `<div class="stats dash-stats">
        ${kpi('Cash & bank', money(CASH()), 'PKR · 3 accounts · posted only')}
        ${kpi('Receivables (control)', money(ar), `${CUSTOMERS.length} customers · control account`)}
        ${kpi('Payables (control)', money(ap), `${SUPPLIERS.length} suppliers · control account`)}
        ${kpi('Result for the period', money(num(st.profit)), `${e(range().from)} to ${e(range().to)}`)}
      </div>

      <div class="dash-grid">
        <section class="panel dash-span2">
          <div class="panel-head"><h2>Cash movement</h2><span class="badge">${e(range().from)} to ${e(range().to)}</span></div>
          <div class="panel-body dash-chart">${chart()}</div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>Ageing</h2><button class="text-button" data-module="reports" data-tab="ageing">Open reports ↗</button></div>
          <div class="panel-body compact-table">
            <div class="table-scroll"><table>
              <thead><tr><th>Bucket</th><th class="numeric">Receivable</th><th class="numeric">Payable</th></tr></thead>
              <tbody>${BUCKETS.map((b) => `<tr><td>${b}</td><td class="numeric">${arB.out[b] ? money(arB.out[b]) : '—'}</td><td class="numeric">${apB.out[b] ? money(apB.out[b]) : '—'}</td></tr>`).join('')}</tbody>
              <tfoot><tr><td>Total open documents</td><td class="numeric">${money(arOpen)}</td><td class="numeric">${money(apOpen)}</td></tr></tfoot>
            </table></div>
            <p class="form-note">Open documents only. Control-account balances are shown above; any difference is reviewed in reconciliation.</p>
          </div>
        </section>
      </div>

      <div class="dash-grid">
        <section class="panel dash-span2">
          <div class="panel-head"><h2>Recent journals</h2><button class="text-button" data-module="accounting" data-tab="journals">Open register ↗</button></div>
          <div class="table-scroll">
            <table>
              <thead><tr><th>Date</th><th>Voucher</th><th>Party</th><th>Narrative</th><th class="numeric">Amount PKR</th></tr></thead>
              <tbody>${recent.map((j) => `<tr>
                <td>${e(j.date)}</td>
                <td><button class="text-button" data-ac="source" data-value="${e(j.id)}">${e(j.id)}</button></td>
                <td>${e(j.party)}</td>
                <td>${e(j.narrative)}</td>
                <td class="numeric">${money(j.lines.reduce((n, l) => n + num(l.debit), 0))}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>What needs attention</h2><span class="badge ${[overdueAr, over60, overdueAp, tbBalanced ? 0 : 1].filter(Boolean).length ? 'warn' : 'good'}">${[overdueAr, over60, overdueAp, tbBalanced ? 0 : 1].filter(Boolean).length || 'Clear'}${[overdueAr, over60, overdueAp, tbBalanced ? 0 : 1].filter(Boolean).length === 1 ? ' item' : ([overdueAr, over60, overdueAp, tbBalanced ? 0 : 1].filter(Boolean).length ? ' items' : '')}</span></div>
          <div class="panel-body">
            <div class="quiet-row"><div><strong>${money(overdueAr)} receivable overdue</strong><small>${arB.parts.filter((p) => p.overdue > 0).length} customers past due</small></div><button class="text-button" data-module="reports" data-tab="ageing">Open</button></div>
            <div class="quiet-row"><div><strong>${money(over60)} over 60 days</strong><small>Escalate or provide for</small></div><button class="text-button" data-module="reports" data-tab="ageing">Open</button></div>
            <div class="quiet-row"><div><strong>${money(overdueAp)} payable overdue</strong><small>${apB.parts.filter((p) => p.overdue > 0).length} suppliers past due</small></div><button class="text-button" data-module="reports" data-tab="ageing">Open</button></div>
            <div class="quiet-row"><div><strong>${pendingApprovals} waiting for review</strong><small>Invoices, tax vouchers and journals</small></div><button class="text-button" data-module="approvals" data-tab="pending">Open</button></div>
            <div class="quiet-row"><div><strong>Trial balance ${tbBalanced ? 'agrees' : 'does not agree'}</strong><small>Closing debits against credits</small></div><button class="text-button" data-module="reports" data-tab="trial">Open</button></div>
          </div>
        </section>
      </div>

      <div class="dash-grid">
        <section class="panel">
          <div class="panel-head"><h2>Largest customers</h2><button class="text-button" data-module="accounting" data-tab="parties">All parties ↗</button></div>
          <div class="panel-body compact-table">
            <div class="table-scroll"><table><thead><tr><th>Customer</th><th class="numeric">Balance</th><th>Oldest</th></tr></thead>
            <tbody>${arB.parts.slice(0, 5).map((p) => `<tr><td>${e(p.name)}</td><td class="numeric">${money(p.balance)}</td><td>${p.age > 0 ? `<span class="badge ${p.age > 60 ? 'warn' : ''}">${p.age}d</span>` : '<span class="badge good">Current</span>'}</td></tr>`).join('')}</tbody></table></div>
          </div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>Largest suppliers</h2><button class="text-button" data-module="accounting" data-tab="parties">All parties ↗</button></div>
          <div class="panel-body compact-table">
            <div class="table-scroll"><table><thead><tr><th>Supplier</th><th class="numeric">Balance</th><th>Oldest</th></tr></thead>
            <tbody>${apB.parts.slice(0, 5).map((p) => `<tr><td>${e(p.name)}</td><td class="numeric">${money(p.balance)}</td><td>${p.age > 0 ? `<span class="badge ${p.age > 60 ? 'warn' : ''}">${p.age}d</span>` : '<span class="badge good">Current</span>'}</td></tr>`).join('')}</tbody></table></div>
          </div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>Close readiness</h2><span class="badge">${tbBalanced ? '1 of 3' : '0 of 3'}</span></div>
          <div class="panel-body">
            <div class="quiet-row"><div><strong>Trial balance proof</strong><small>Closing debits equal credits</small></div><span class="badge ${tbBalanced ? 'good' : 'warn'}">${tbBalanced ? 'Done' : 'Open'}</span></div>
            <div class="quiet-row"><div><strong>Receivables review</strong><small>${money(over60)} past 60 days</small></div><span class="badge ${over60 ? 'warn' : 'good'}">${over60 ? 'Review' : 'Clear'}</span></div>
            <div class="quiet-row"><div><strong>Statements</strong><small>Profit or loss and position</small></div><span class="badge">Ready</span></div>
          </div>
        </section>
      </div>

      <div class="dash-actions">
        <button class="button primary" data-module="accounting" data-tab="journals" data-mode="editor">New journal</button>
        <button class="button" data-module="accounting" data-tab="payments">Record a payment</button>
        <button class="button" data-module="sales" data-tab="invoices">Raise an invoice</button>
        <button class="button" data-module="accounting" data-tab="ledger">Open the ledger</button>
        <button class="button" data-module="reports" data-tab="ageing">Reports</button>
      </div>`;
  }

  /* -------------------------------------------------------------- receivables */
  function partyScreen(kind) {
    const isAr = kind === 'ar';
    const value = isAr ? AR() : AP();
    const parts = ageingSummary(kind).parts;
    const overdue = round2(parts.reduce((n, p) => n + p.overdue, 0));
    const over60 = round2(parts.filter((p) => p.age > 60).reduce((n, p) => n + p.balance, 0));
    return `<div class="stats">
      <section class="stat"><span class="stat-label">${isAr ? 'Total receivable' : 'Total payable'}</span><strong class="value numeric">${money(value)}</strong><small>${parts.length} sample ${isAr ? 'customers' : 'suppliers'}</small></section>
      <section class="stat"><span class="stat-label">Overdue</span><strong class="value numeric">${money(overdue)}</strong><small>${parts.filter((p) => p.overdue > 0).length} parties with overdue items</small></section>
      <section class="stat"><span class="stat-label">Over 60 days</span><strong class="value numeric">${money(over60)}</strong><small>Escalate or provide for</small></section>
      <section class="stat"><span class="stat-label">Oldest item</span><strong class="value">${Math.max(...parts.map((p) => p.age))} days</strong><small>Ageing basis: due date</small></section>
    </div>
    <section class="panel">
      <div class="panel-head"><h2>${isAr ? 'Customer balances' : 'Supplier balances'}</h2>${badge('Open documents only')}</div>
      <div class="table-scroll" data-hscroll><table>
        <thead><tr><th>${isAr ? 'Customer' : 'Supplier'}</th><th>Documents</th><th class="numeric">Current</th><th class="numeric">Overdue</th><th>Oldest</th><th class="numeric">Balance PKR</th></tr></thead>
        <tbody>${parts.map((p) => `<tr>
          <td>${e(p.name)}<small class="secondary">${e(p.id)}</small></td>
          <td>${p.docs}</td>
          <td class="numeric">${money(round2(p.balance - p.overdue))}</td>
          <td class="numeric">${p.overdue ? money(p.overdue) : '—'}</td>
          <td>${p.age > 60 ? badge(p.age + ' days', 'warn') : p.age > 0 ? badge(p.age + ' days') : badge('Current', 'good')}</td>
          <td class="numeric">${money(p.balance)}</td>
        </tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="5"><strong>Total open documents</strong></td><td class="numeric"><strong>${money(parts.reduce((n, p) => n + p.balance, 0))}</strong></td></tr></tfoot>
      </table></div>
      <div class="table-footer">Derived from open invoices, bills, opening obligations, dated allocations and credit notes. Control account is ${money(value)}; any difference is a separate control or unallocated-advance item, not spread across parties.</div>
    </section>`;
  }

  /* ------------------------------------------------------------------- ageing */
  function ageing() {
    const kind = AGEING_TAB === 'ap' ? 'ap' : 'ar';
    const asOf = AGEING_ASOF || BUSINESS_TODAY;
    const summary = ageingSummary(kind, asOf);
    const control = controlAt(kind, asOf);
    const label = kind === 'ar' ? 'Receivables' : 'Payables';
    const party = AGEING_PARTY && summary.parts.some((p) => p.name === AGEING_PARTY) ? AGEING_PARTY : '';
    const detail = party ? summary.docs.filter((d) => d.party === party) : [];
    const unallocated = round2(ADVANCES.filter((a) => a.direction === (kind === 'ar' ? 'receive' : 'pay') && (!a.date || a.date <= asOf)).reduce((n, a) => n + advanceOpen(a, asOf), 0));
    const buckets = [['Current', 'Not due'], ['1–30', '1–30 days'], ['31–60', '31–60'], ['61–90', '61–90'], ['90+', '91+']];
    const summaryTable = `<section class="panel"><div class="panel-head"><h2>${label} ageing</h2><div class="related"><span class="badge">${summary.parts.length} parties</span><span class="badge">${summary.docs.length} open documents</span><button type="button" class="button" data-ageing-export>Export CSV</button><button type="button" class="button" data-ageing-print>Print</button></div></div>
      <div class="table-scroll" data-hscroll><table><thead><tr><th>Party code</th><th>Party name</th>${buckets.map(([, l]) => `<th class="numeric">${l}</th>`).join('')}<th class="numeric">Total outstanding</th></tr></thead>
      <tbody>${summary.parts.map((p) => `<tr class="row-link" data-ageing-party="${e(p.name)}"><td class="mono">${e(p.id || '—')}</td><td>${e(p.name)}</td>${buckets.map(([k]) => `<td class="numeric">${p.buckets[k] ? money(p.buckets[k]) : '—'}</td>`).join('')}<td class="numeric"><strong>${money(p.balance)}</strong></td></tr>`).join('') || `<tr><td colspan="8">No open ${label.toLowerCase()} as at ${e(asOf)}.</td></tr>`}</tbody>
      <tfoot><tr><td colspan="2">Grand total</td>${buckets.map(([k]) => `<td class="numeric"><strong>${money(summary.out[k] || 0)}</strong></td>`).join('')}<td class="numeric"><strong>${money(summary.total)}</strong></td></tr></tfoot></table></div>
      <div class="table-footer">Open documents only, aged from due date. ${(() => { const bridge = settlementReconciliation(kind, asOf); return `Control account ${kind === 'ar' ? receivableControl() : payableControl()} is ${money(bridge.control)}; scoped open-document total ${money(bridge.open)}; credit balances ${money(bridge.credits)}; unallocated ${kind === 'ar' ? 'receipts' : 'payments'} ${money(bridge.unallocated)}; linked advance applications ${money(bridge.advanceApplications)}; expected control ${money(bridge.expected)}; unexplained difference ${money(bridge.difference)}.`; })()} Unallocated funds and control differences are reported separately, never distributed across parties.</div></section>`;
    const detailTable = party ? `<section class="panel"><div class="panel-head"><h2>${e(party)} · underlying records</h2><div class="related"><button type="button" class="text-button" data-ageing-clear>Clear party</button></div></div><div class="table-scroll"><table><thead><tr><th>Reference</th><th>Document date</th><th>Due date</th><th class="numeric">Original amount</th><th class="numeric">Allocations</th><th class="numeric">Adjustments</th><th class="numeric">Outstanding</th><th class="numeric">Days overdue</th></tr></thead><tbody>${detail.map((d) => `<tr><td class="mono">${e(d.id)}</td><td>${e(d.date)}</td><td>${e(d.due)}</td><td class="numeric">${money(d.original)}</td><td class="numeric">${money(d.allocations)}</td><td class="numeric">${money(d.adjustments)}</td><td class="numeric"><strong>${money(d.outstanding)}</strong></td><td class="numeric">${d.days > 0 ? d.days : '—'}</td></tr>`).join('') || '<tr><td colspan="8">No open records.</td></tr>'}</tbody></table></div><div class="table-footer">Each row is an actual simulated invoice, bill or opening obligation. Allocations and adjustments are dated at the selected as-at date; unallocated advances are not attributed to a party without evidence.</div></section>` : '';
    return `<div class="tabs" role="tablist" aria-label="Ageing views"><button type="button" role="tab" aria-selected="${kind === 'ar'}" data-ageing-tab="ar">Receivables</button><button type="button" role="tab" aria-selected="${kind === 'ap'}" data-ageing-tab="ap">Payables</button></div>
      <form class="filterbar" data-ageing-filter><label>As at<input type="date" name="asof" value="${e(asOf)}"></label><button class="button" type="button" data-ageing-refresh>Refresh</button><span class="badge">Open documents dated on or before the as-at date</span></form>
      ${summaryTable}${detailTable}
      <section class="panel"><div class="panel-head"><h2>Unallocated ${kind === 'ar' ? 'receipts / customer advances' : 'supplier advances'}</h2><span class="badge">${money(unallocated)}</span></div><div class="panel-body"><p class="form-note">These balances are identifiable separately and are not distributed across parties. Control difference: ${money(round2(control - summary.total - (kind === 'ar' ? 0 : 0)))} before this unallocated balance.</p></div></section>`;
  }

  /* ---------------------------------------------------------------- approvals */
  function approvalQueue() {
    const rows = APPROVAL_REQUESTS.filter((r) => r.status === 'pending').map((r) => ({kind: r.docType, id: r.docId, detail: r.party, amount: r.amount, request: r.id}));
    return {rows};
  }
  function approvals() { return approvalsView('pending'); }
  function approvalsView(tab = 'pending') {
    const current = ['pending', 'mine', 'returned', 'rejected', 'completed', 'policy'].includes(tab) ? tab : 'pending';
    const counts = {pending: APPROVAL_REQUESTS.filter((r) => r.status === 'pending').length, returned: APPROVAL_REQUESTS.filter((r) => r.status === 'returned').length, rejected: APPROVAL_REQUESTS.filter((r) => r.status === 'rejected').length, completed: APPROVAL_REQUESTS.filter((r) => r.status === 'approved').length};
    if (current === 'policy') return `<div class="two-column"><section class="panel"><div class="panel-head"><h2>Review policy</h2>${badge('Configurable')}</div><div class="panel-body">
      <div class="statement-line"><span>Direct posting</span><strong>Allowed when authorised</strong></div>
      <div class="statement-line"><span>Independent review above</span><strong>${money(APPROVAL_POLICY.reviewAbove)}</strong></div>
      <div class="statement-line"><span>Self approval</span><strong>${e(APPROVAL_POLICY.selfApproval)}</strong></div><div class="statement-line"><span>Approval stages</span><strong>${e(APPROVAL_POLICY.stages === '2' ? 'Two-stage above ' + money(APPROVAL_POLICY.secondAbove) : 'Single stage')}</strong></div>
      <div class="statement-line"><span>Period lock</span><strong>${e(APPROVAL_POLICY.periodLock)}</strong></div>
      <div class="statement-line total"><span>Evidence</span><strong>Required for manual journals</strong></div>
      <p class="form-note">Policy changes are made in Accounting settings and apply to subsequent submissions. A draft is never a pending approval; a returned request is not awaiting a decision.</p><div class="related"><button class="button" data-apr-policy>Open approval settings</button></div></div></section>
      <section class="panel"><div class="panel-head"><h2>Queue health</h2></div><div class="panel-body">${Object.entries(counts).map(([k, v]) => `<div class="statement-line"><span>${e(k)}</span><strong>${v}</strong></div>`).join('')}<div class="statement-line total"><span>My submissions</span><strong>${APPROVAL_REQUESTS.filter((r) => r.submittedBy === approvalUser()).length}</strong></div></div></section></div>`;
    const owner = currentUser().roleIds.includes('owner'); const rows = APPROVAL_REQUESTS.filter((r) => current === 'pending' ? r.status === 'pending' && (owner || !r.assignedTo || r.assignedTo === approvalUser()) : current === 'mine' ? r.submittedBy === approvalUser() : current === 'completed' ? r.status === 'approved' : r.status === current).slice().sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    return `<div class="stats">
      <section class="stat"><span class="stat-label">Pending</span><strong class="value numeric">${counts.pending}</strong><small>Waiting for a decision</small></section>
      <section class="stat"><span class="stat-label">Returned</span><strong class="value numeric">${counts.returned}</strong><small>With the submitter</small></section>
      <section class="stat"><span class="stat-label">Rejected</span><strong class="value numeric">${counts.rejected}</strong><small>Retained for audit</small></section>
      <section class="stat"><span class="stat-label">Completed</span><strong class="value numeric">${counts.completed}</strong><small>Approved and posted or ready to post</small></section>
    </div>
    <section class="panel"><div class="panel-head"><h2>Approval requests</h2><span class="badge">${rows.length} request${rows.length === 1 ? '' : 's'}</span></div>
    <div class="table-scroll"><table><thead><tr><th>Request</th><th>Reference</th><th>Type</th><th>Party</th><th>Submitted by</th><th>Submitted</th><th class="numeric">Amount</th><th>Approval</th><th>Posting</th><th>Operational</th></tr></thead><tbody>${rows.map((r) => `<tr class="row-link" data-apr-open="${e(r.id)}"><td class="mono">${e(r.id)}</td><td class="mono">${e(r.docId)}</td><td>${e(r.docType)}</td><td>${e(r.party)}</td><td>${e(r.submittedBy)}</td><td>${e(r.submittedAt)}</td><td class="numeric">${money(r.amount)}</td><td>${badge(r.status, r.status === 'approved' ? 'good' : r.status === 'rejected' || r.status === 'returned' ? 'warn' : '')}<small class="secondary">Version ${r.version}</small></td><td>${badge(r.postingStatus, r.postingStatus === 'posted' ? 'good' : '')}</td><td>${e(r.operationalStatus)}</td></tr>`).join('') || '<tr><td colspan="10">No requests in this view.</td></tr>'}</tbody></table></div>
    <div class="table-footer">Approval, posting and operational status are separate. Approving a document releases it for posting; it does not silently perform operational steps such as delivery or settlement.</div></section>`;
  }
  function approvalDetail(id) {
    const r = approvalRequestById(id);
    if (!r) return '<section class="panel"><div class="panel-body"><p>Approval request not found.</p></div></section>';
    const inv = approvalInvoice(r.docId);
    const linkInfo = inv ? invoiceLinks(inv.id, inv.kind) : null;
    const canDecide = r.status === 'pending';
    const canResubmit = ['returned', 'rejected'].includes(r.status);
    return `<section class="panel"><div class="panel-head"><h2>${e(r.id)} · ${e(r.docId)}</h2><div class="related"><span class="badge ${r.status === 'approved' ? 'good' : r.status === 'rejected' || r.status === 'returned' ? 'warn' : ''}">${e(r.status)}</span><span class="badge">Version ${r.version}</span></div></div>
      <div class="panel-body"><div class="record-summary"><div><small>Type</small>${e(r.docType)}</div><div><small>Party</small>${e(r.party)}</div><div><small>Amount</small>${money(r.amount)}</div><div><small>Submitted by</small>${e(r.submittedBy)}</div><div><small>Submitted</small>${e(r.submittedAt)}</div><div><small>Assigned to</small>${e(r.assignedTo || APPROVAL_USER)}</div><div><small>Approval</small>${e(r.status)}${r.maxStage > 1 ? ` · stage ${r.stage || 1} of ${r.maxStage}` : ''}</div><div><small>Posting</small>${e(r.postingStatus)}</div><div><small>Operational</small>${e(r.operationalStatus)}</div>${linkInfo ? `<div><small>Linked records</small>${linkInfo.total} payment/inventory/return/advance</div>` : ''}</div></div>
      <div class="table-scroll"><table><thead><tr><th>Description</th><th class="numeric">Qty</th><th class="numeric">Price</th><th class="numeric">Tax %</th><th class="numeric">Gross</th></tr></thead><tbody>${(r.lines || []).map((l) => `<tr><td>${e(l.description || l.item || '—')}</td><td class="numeric">${l.qty}</td><td class="numeric">${money(l.price)}</td><td class="numeric">${l.tax}</td><td class="numeric">${money(Number(l.qty) * Number(l.price) * (1 + Number(l.tax) / 100))}</td></tr>`).join('') || '<tr><td colspan="5">No line detail captured.</td></tr>'}</tbody></table></div>
      <div class="panel-body"><div class="section-title">Decision</div><form data-apr-form="${e(r.id)}" class="form-grid"><label class="wide">Remarks<textarea name="remark" maxlength="300" placeholder="Required to return or reject; optional when approving"></textarea></label><div class="related">${canDecide ? `<button type="button" class="button primary" data-apr-action="approve">Approve</button><button type="button" class="button" data-apr-action="return">Return for correction</button><button type="button" class="button" data-apr-action="reject">Reject</button>` : ''}${canResubmit ? `<button type="button" class="button primary" data-apr-action="resubmit">Resubmit</button>` : ''}${inv ? `<button type="button" class="button" data-apr-source>Open source document</button>` : ''}<button type="button" class="button" data-apr-back>Back</button></div></form><p class="form-note">A decision records the reviewer, timestamp and remarks. Returning or rejecting preserves the request and its history. Resubmitting creates a new version with the same source reference.</p></div>
      <div class="panel-body"><div class="section-title">History</div><div class="table-scroll"><table><thead><tr><th>When</th><th>By</th><th>Action</th><th>Remarks</th></tr></thead><tbody>${r.history.slice().reverse().map((h) => `<tr><td>${e(h.at)}</td><td>${e(h.by)}</td><td>${e(h.action)}</td><td>${e(h.text || '—')}</td></tr>`).join('')}</tbody></table></div></div></section>`;
  }
  function journalPostingProblem(journal) {
    if (!journal) return 'Journal was not found.';
    if (!['draft', 'pending'].includes(journal.state || 'draft')) return `Journal ${journal.id} is ${journal.state || 'posted'} and cannot be posted again.`;
    const lock = postingProblem(journal.date);
    if (lock) return lock;
    const lines = journal.lines || [];
    if (lines.length < 2) return 'A journal needs at least two lines.';
    for (const line of lines) {
      if (!line.account || !accounts().some((account) => account.code === line.account && account.active !== false)) return `Journal line account ${line.account || '(blank)'} is not active.`;
      const debit = Number(line.debit) || 0, credit = Number(line.credit) || 0;
      if (debit < 0 || credit < 0 || (debit > 0 && credit > 0) || (!debit && !credit)) return 'Every journal line needs one non-negative debit or credit.';
    }
    const debit = round2(lines.reduce((sum, line) => sum + (Number(line.debit) || 0), 0));
    const credit = round2(lines.reduce((sum, line) => sum + (Number(line.credit) || 0), 0));
    if (Math.abs(debit - credit) > 0.005) return `Journal does not balance: debit ${debit}, credit ${credit}.`;
    if (!(debit > 0)) return 'Journal total must be greater than zero.';
    if (journal.reversalOf) {
      const source = journalDocs().find((row) => row.id === journal.reversalOf);
      if (!source || (source.state || 'posted') !== 'posted' || CANCELLED.has(source.id)) return `Reversal source ${journal.reversalOf} is not an effective posted journal.`;
      const competing = J.session.filter((row) => row.id !== journal.id && row.reversalOf === source.id && (row.state || 'posted') === 'posted' && !CANCELLED.has(row.id) && !DELETED.has(row.id));
      if (competing.length) return `A posted reversal for ${source.id} is already retained. One source can have only one active reversal.`;
    }
    return '';
  }

  function approvalSyncExternal(r, action) {
    const tax = [...TAX_ADJUSTMENTS, ...TAX_CLOSINGS].find((x) => x.id === r.docId);
    if (tax) { tax.status = action === 'approved' ? 'posted' : ['returned', 'rejected'].includes(action) ? 'draft' : 'pending'; return; }
    const journal = J.session.find((x) => x.id === r.docId);
    if (journal) journal.state = action === 'approved' ? 'posted' : ['returned', 'rejected'].includes(action) ? 'draft' : 'pending';
  }
  function decideApprovalRequest({requestId, action, remarks = ''}) {
    const r = approvalRequestById(requestId);
    if (!r) return {ok: false, reason: 'Approval request not found.'};
    if (['approve', 'return', 'reject'].includes(action) && r.status !== 'pending') return {ok: false, reason: `Request ${r.id} is ${r.status}, not pending.`};
    if (action === 'resubmit' && !['returned', 'rejected'].includes(r.status)) return {ok: false, reason: `Request ${r.id} is not eligible for resubmission.`};
    if (!currentUser().roleIds.includes('owner') && r.assignedTo && r.assignedTo !== approvalUser()) return {ok: false, reason: `This request is assigned to ${r.assignedTo}.`};
    if (!accessCan('approvals', 'pending', 'approve') && action !== 'resubmit') return {ok: false, reason: 'The current user has no approval authority for this queue.'};
    if (action === 'approve' && !withinLimit('approve', r.amount)) return {ok: false, reason: `Approval limit for ${currentUser().name} is ${money(limitFor('approve'))}; ${money(r.amount)} exceeds it.`};
    if (['return', 'reject'].includes(action) && !String(remarks || '').trim()) return {ok: false, reason: 'Remarks are required before returning or rejecting.'};
    if (action === 'approve' && r.submittedBy === approvalUser()) {
      const threshold = Number(String(APPROVAL_POLICY.reviewAbove).replace(/[^0-9.]/g, '')) || 0;
      if (APPROVAL_POLICY.selfApproval === 'Not permitted') return {ok: false, reason: 'Self-approval is not permitted by policy.'};
      if (APPROVAL_POLICY.selfApproval === 'Allowed below the threshold' && r.amount > threshold + 0.005) return {ok: false, reason: 'Self-approval is only allowed below the configured threshold.'};
      if (APPROVAL_POLICY.selfApproval === 'Allowed with reason' && !String(remarks || '').trim()) return {ok: false, reason: 'Enter a reason for self-approval.'};
    }
    try {
      runTransaction(() => {
        if (action === 'approve') {
          if ((r.stage || 1) < (r.maxStage || 1)) {
            r.stage = (r.stage || 1) + 1;
            r.assignedTo = r.secondApprover || 'A. Rehman';
            r.status = 'pending';
            r.operationalStatus = `Awaiting stage ${r.stage} approval`;
            approvalHistory(r, 'stage approved', remarks || `Approved at stage ${r.stage - 1}; next approver ${r.assignedTo}.`);
          } else {
            const journal = J.session.find((row) => row.id === r.docId);
            if (journal) {
              const journalProblem = journalPostingProblem(journal);
              if (journalProblem) throw new Error(journalProblem);
            }
            r.status = 'approved'; r.postingStatus = 'posted'; r.operationalStatus = 'Posted';
            approvalHistory(r, 'approved', remarks || 'Approved.');
            approvalSyncInvoice(r, 'approved');
            approvalSyncExternal(r, 'approved');
            const inv = approvalInvoice(r.docId);
            if (inv) {
              freezeInvoicePosting(inv, inv.kind);
              if (inv.kind === 'sales' && inv.commissionPlan) {
                const commission = accrueCommissionForInvoice({invoiceId: inv.id, base: inv.net, party: inv.party, date: inv.date, employee: inv.commissionEmployee || 'EMP-003', planCode: inv.commissionPlan, sourceId: 'INV-' + inv.id, notes: `Approved sales invoice ${inv.id}`});
                if (!commission.ok) throw new Error(commission.reason);
              }
            }
          }
        } else if (action === 'return') {
          r.status = 'returned'; r.postingStatus = 'unposted'; r.operationalStatus = 'Draft';
          approvalHistory(r, 'returned', remarks); approvalSyncInvoice(r, 'returned'); approvalSyncExternal(r, 'returned');
        } else if (action === 'reject') {
          r.status = 'rejected'; r.postingStatus = 'unposted'; r.operationalStatus = 'Draft';
          approvalHistory(r, 'rejected', remarks); approvalSyncInvoice(r, 'rejected'); approvalSyncExternal(r, 'rejected');
        } else if (action === 'resubmit') {
          r.status = 'pending'; r.assignedTo = 'F. Manager'; r.version += 1; r.submittedAt = approvalStamp(); r.operationalStatus = 'Awaiting review';
          approvalHistory(r, 'submitted', remarks || `Resubmitted as version ${r.version}`); approvalSyncInvoice(r, 'submitted'); approvalSyncExternal(r, 'submitted');
        } else {
          throw new Error(`Unknown approval action ${action}.`);
        }
      }, 'approval-decision');
    } catch (error) {
      return {ok: false, reason: `Approval decision failed: ${error.message}`};
    }
    return {ok: true, request: r, status: r.status, stage: r.stage, message: action === 'approve' ? (r.status === 'approved' ? `${r.id} approved.` : `${r.id} moved to stage ${r.stage} for ${r.assignedTo}.`) : action === 'return' ? `${r.id} returned for correction.` : action === 'reject' ? `${r.id} rejected.` : `${r.id} resubmitted as version ${r.version}.`};
  }
  function bindApprovals(render, notify, navigate) {
    document.querySelectorAll('[data-apr-open]').forEach((tr) => tr.addEventListener('click', () => navigate({module: 'approvals', mode: 'editor', code: tr.dataset.aprOpen})));
    document.querySelector('[data-apr-policy]')?.addEventListener('click', () => navigate({module: 'settings', tab: 'accounting'}));
    document.querySelector('[data-apr-back]')?.addEventListener('click', () => navigate({module: 'approvals', tab: 'pending'}));
    document.querySelector('[data-apr-source]')?.addEventListener('click', () => { const r = approvalRequestById(document.querySelector('[data-apr-form]')?.dataset.aprForm); if (!r) return; navigate({module: r.docModule, tab: r.docTab, mode: 'editor', form: r.form, code: r.docId}); });
    document.querySelectorAll('[data-apr-action]').forEach((b) => b.addEventListener('click', () => {
      const form = document.querySelector('[data-apr-form]');
      const r = approvalRequestById(form?.dataset.aprForm);
      if (!r) return;
      const remark = form.querySelector('[name="remark"]')?.value.trim() || '';
      const action = b.dataset.aprAction === 'approve' ? 'approve' : b.dataset.aprAction === 'return' ? 'return' : b.dataset.aprAction === 'reject' ? 'reject' : 'resubmit';
      const result = decideApprovalRequest({requestId: r.id, action, remarks: remark});
      if (!result.ok) { notify(result.reason); return; }
      notify(result.message);
      render();
    }));
  }

  /* ---------------------------------------------------------- general ledger */
  const GL = {
    cf: {},
    from: '2026-11-01', to: '2026-11-30',
    accounts: [], parties: [], projects: [], locations: [], centres: [], types: [],
    q: '', open: '', sort: {key: 'date', dir: 'asc'},
    extras: new Set(),
  };

  const subtypeOf = (d) => d.subtype || d.source;
  const againstType = (id, docType = '') => !id ? '' : docType === 'sales-invoice' || docType === 'sales-credit-note' ? 'Sales Invoice' : docType === 'purchase-bill' || docType === 'purchase-credit-note' ? 'Purchase Invoice' : '';
  const againstAccount = (d, l) => {
    const wantDebit = num(l.credit) > 0;
    const other = d.lines.find((x) => x !== l && (wantDebit ? num(x.debit) > 0 : num(x.credit) > 0));
    return other ? other.account : '';
  };
  const OPTIONAL = ['subtype', 'against', 'partyType', 'project', 'location', 'centre', 'againstVoucher', 'supplierRef'];
  const inSet = (list, value) => !list.length || list.includes(value);

  function lineResourceAllowed(line, doc) {
    const project = line.project || doc.project || '';
    const location = line.location || doc.location || '';
    const party = line.party || doc.party || '';
    const partyRec = PARTIES.find((p) => p.name === party);
    if (project && !resourceAllowed('projects', project)) return false;
    if (location && !resourceAllowed('locations', location)) return false;
    if (partyRec && !resourceAllowed(partyRec.type === 'customer' ? 'customers' : 'suppliers', partyRec.code)) return false;
    if (line.account && !resourceAllowed('accounts', line.account)) return false;
    return true;
  }
  function ledgerRows() {
    const docs = postedDocs().filter((d) => d.date >= GL.from && d.date <= GL.to);
    const out = [];
    for (const d of docs) {
      if (!inSet(GL.types, d.source)) continue;
      for (const l of d.lines) {
        if (!lineResourceAllowed(l, d)) continue;
        const project = l.project || d.project || '';
        const location = l.location || d.location || '';
        if (!inSet(GL.projects, project)) continue;
        if (!inSet(GL.locations, location)) continue;
        if (!inSet(GL.parties, l.party || d.party)) continue;
        if (GL.accounts.length && !GL.accounts.includes(l.account)) continue;
        if (GL.centres.length && !GL.centres.includes(l.costCentre)) continue;
        const acc = accounts().find((a) => a.code === l.account);
        const hay = `${d.id} ${d.narrative} ${d.party} ${l.account} ${acc ? acc.name : ''} ${l.project} ${l.location} ${l.costCentre}`.toLowerCase();
        if (GL.q && !hay.includes(GL.q.toLowerCase())) continue;
        out.push({
          id: d.id, date: d.date, party: l.party || d.party,
          partyType: (l.party ? (acc && acc.control === 'bank' ? 'Bank' : acc && acc.control === 'cash' ? 'Cash' : acc && acc.control === 'receivable' ? 'Customer' : acc && acc.control === 'payable' ? 'Supplier' : '') : '') || d.partyType || (acc && acc.control === 'receivable' ? 'Customer' : acc && acc.control === 'payable' ? 'Supplier' : ''),
          source: d.source, subtype: subtypeOf(d), narrative: d.narrative, doc: d, line: l,
          account: l.account, accountName: acc ? acc.name : l.account,
          against: againstAccount(d, l), againstVoucher: l.againstVoucher || d.againstVoucher || '', againstDocType: d.docType === 'receipt' ? 'sales-invoice' : d.docType === 'payment' ? 'purchase-bill' : (d.links && d.links.invoice ? 'sales-invoice' : ''),
          supplierRef: d.supplierRef || '', project, location,
          centre: l.costCentre || '', debit: num(l.debit), credit: num(l.credit), balance: 0,
        });
      }
    }
    const cf = GL.cf || {};
    return out.filter((r) => Object.entries(cf).every(([k, v]) => !v || !v.length || v.includes(String(colValue(r, k)))));
  }

  function colValue(r, key) {
    const map = {date: r.date, account: `${r.account} ${r.accountName}`, description: r.narrative, debit: r.debit, credit: r.credit, balance: r.balance, type: r.source, subtype: r.subtype, voucher: r.id, against: r.against, partyType: r.partyType, party: r.party, project: r.project, location: r.location, centre: r.centre, againstVoucher: r.againstVoucher, againstDocType: r.againstDocType, supplierRef: r.supplierRef};
    return map[key] !== undefined ? map[key] : r[key];
  }
  function colValueLabel(key, value) {
    if (['debit', 'credit', 'balance'].includes(key)) return money(Number(value) || 0);
    return value;
  }
  function colValueList(key) {
    const saved = GL.cf;
    GL.cf = {};
    const rows = ledgerRows();
    GL.cf = saved;
    const values = [...new Set(rows.map((r) => String(colValue(r, key) ?? '')).filter((v) => v !== ''))].sort((a, b) => a.localeCompare(b, undefined, {numeric: true}));
    return values.slice(0, 200);
  }
  function sortRows(rows, sort) {
    const dir = sort.dir === 'desc' ? -1 : 1;
    return rows.slice().sort((a, b) => {
      const x = colValue(a, sort.key), y = colValue(b, sort.key);
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
      return String(x ?? '').localeCompare(String(y ?? '')) * dir;
    });
  }

  function openingBalance(codes) {
    if (!codes.length) return 0;
    return round2(postedDocs().filter((d) => d.date < GL.from)
      .reduce((n, d) => n + d.lines.filter((l) => {
        const project = l.project || d.project || '';
        const location = l.location || d.location || '';
        const party = l.party || d.party || '';
        return codes.includes(l.account) && inSet(GL.projects, project) && inSet(GL.locations, location) && inSet(GL.parties, party) && (!GL.centres.length || GL.centres.includes(l.costCentre));
      }).reduce((m, l) => m + num(l.debit) - num(l.credit), 0), 0));
  }

  /* One multi-select control, used by every filter and by the column chooser. */
  function ms(name, label, options, selected, attr, emptyText) {
    const chosen = options.filter(([v]) => selected.includes(v));
    let text;
    if (attr) text = chosen.length === options.length ? 'All optional' : chosen.length ? `${chosen.length} of ${options.length}` : 'Core only';
    else if (chosen.length === 0) text = emptyText || `All ${label.toLowerCase()}`;
    else if (chosen.length === 1) text = chosen[0][1];
    else if (chosen.length === 2) text = `${chosen[0][1]}, ${chosen[1][1]}`;
    else text = `${chosen[0][1]} +${chosen.length - 1} more`;
    return `<div class="ms" data-ms="${name}"${attr ? ' data-ms-columns="1"' : ''} data-placeholder="All ${e(label.toLowerCase())}">
      <span class="ms-label">${e(label)}</span>
      <button type="button" class="ms-trigger" aria-expanded="false" aria-haspopup="listbox">
        <span class="ms-text" title="${e(text)}">${e(text)}</span><span class="ms-caret" aria-hidden="true">▾</span>
      </button>
      <div class="ms-panel" hidden>
        <div class="ms-searchrow">
          <input class="ms-search" type="search" placeholder="Search ${e(label.toLowerCase())}" aria-label="Search ${e(label)}" autocomplete="off">
        </div>
        <div class="ms-head">
          <button type="button" class="text-button" data-ms-all>Select all</button>
          <span class="ms-count">${options.length}</span>
          <button type="button" class="text-button" data-ms-none>Clear</button>
        </div>
        <div class="ms-list">${options.map(([value, label2]) => `<label class="ms-row"><input class="check" type="checkbox" ${attr ? `data-${attr}="${e(value)}"` : `name="${name}"`} value="${e(value)}" ${selected.includes(value) ? 'checked' : ''}><span>${e(label2)}</span></label>`).join('')}</div>
        <div class="ms-empty" hidden>No match</div>
      </div>
    </div>`;
  }

  function restoreMS() {
    if (!openMS) return;
    const box = document.querySelector(`.ms[data-ms="${openMS}"]`);
    if (!box) { openMS = ''; return; }
    box.querySelector('.ms-panel').hidden = false;
    box.querySelector('.ms-trigger').setAttribute('aria-expanded', 'true');
  }

  function applyColumnVisibility(kind) {
    const boxes = [...document.querySelectorAll(`[data-${kind}-col]`)];
    const hidden = boxes.filter((b) => !b.checked).map((b) => b.dataset[`${kind}Col`]);
    const table = document.querySelector(kind === 'gl' ? '.gl-table' : '.jr-table');
    if (table) table.dataset.hide = hidden.join(' ');
    const count = document.getElementById(kind + '-col-count');
    if (count && table) count.textContent = String(table.querySelectorAll('thead th.col').length - hidden.length);
  }

  let msBound = false;
  let openMS = '';
  function filterRows(box) {
    const q = (box.querySelector('.ms-search')?.value || '').trim().toLowerCase();
    const rows = [...box.querySelectorAll('.ms-row')];
    let visible = 0;
    rows.forEach((row) => {
      const hit = !q || row.textContent.toLowerCase().includes(q);
      row.hidden = !hit;
      if (hit) visible++;
    });
    const empty = box.querySelector('.ms-empty');
    if (empty) empty.hidden = visible > 0;
    const count = box.querySelector('.ms-count');
    if (count) count.textContent = q ? `${visible} of ${rows.length}` : String(rows.length);
  }

  function bindMS() {
    if (msBound) return;
    msBound = true;
    const closeAll = (except) => {
      document.querySelectorAll('.ms').forEach((box) => {
        if (box === except) return;
        box.querySelector('.ms-panel').hidden = true;
        box.querySelector('.ms-trigger').setAttribute('aria-expanded', 'false');
      });
      if (!except) openMS = '';
    };
    document.addEventListener('click', (ev) => {
      const trigger = ev.target.closest('.ms-trigger');
      if (trigger) {
        const box = trigger.closest('.ms');
        const panel = box.querySelector('.ms-panel');
        const open = panel.hidden;
        closeAll(box);
        panel.hidden = !open;
        trigger.setAttribute('aria-expanded', String(open));
        openMS = open ? box.dataset.ms : '';
        if (open) {
          const r = trigger.getBoundingClientRect();
          panel.classList.add('ms-panel--fixed');
          panel.style.left = Math.round(r.left) + 'px';
          panel.style.minWidth = Math.round(Math.max(r.width, 240)) + 'px';
          const below = window.innerHeight - r.bottom - 12;
          const above = r.top - 12;
          const height = Math.min(420, Math.max(180, panel.scrollHeight || 320));
          if (below < Math.min(height, 260) && above > below) {
            const h = Math.min(height, above);
            panel.style.top = Math.round(r.top - h - 6) + 'px';
            panel.style.maxHeight = h + 'px';
          } else {
            panel.style.top = Math.round(r.bottom + 6) + 'px';
            panel.style.maxHeight = Math.min(height, Math.max(below, 200)) + 'px';
          }
          const search = panel.querySelector('.ms-search');
          if (search) { search.value = ''; filterRows(box); search.focus(); }
          box.dispatchEvent(new CustomEvent('ms:open', {bubbles: true}));
        }
        if (open) {
          panel.classList.remove('ms-panel--right');
          const rect = panel.getBoundingClientRect();
          if (rect.right > window.innerWidth - 12) panel.classList.add('ms-panel--right');
        }
        return;
      }
      const all = ev.target.closest('[data-ms-all]');
      const none = ev.target.closest('[data-ms-none]');
      if (all || none) {
        const box = (all || none).closest('.ms');
        box.querySelectorAll('input[type=checkbox]').forEach((b) => {
          if (all && b.closest('.ms-row').hidden) return;   // Select all respects the search
          b.checked = Boolean(all);
          b.dispatchEvent(new Event('change', {bubbles: true}));
        });
        return;
      }
      if (!ev.target.closest('.ms-panel')) closeAll();
    });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeAll(); });
    document.addEventListener('input', (ev) => {
      if (!ev.target.classList.contains('ms-search')) return;
      filterRows(ev.target.closest('.ms'));
    });
    document.addEventListener('change', (ev) => {
      if (ev.target.type !== 'checkbox') return;   // single-selects set their own label
      const box = ev.target.closest('.ms');
      if (!box) return;
      const boxes = [...box.querySelectorAll('input[type=checkbox]')];
      const chosen = boxes.filter((b) => b.checked);
      const labelOf = (b) => (b.parentElement.querySelector('span')?.textContent || '').trim();
      let text;
      if (box.dataset.msColumns) text = chosen.length === boxes.length ? 'All optional' : chosen.length ? `${chosen.length} of ${boxes.length}` : 'Core only';
      else if (chosen.length === 0) text = box.dataset.placeholder || 'All';
      else if (chosen.length === 1) text = labelOf(chosen[0]);
      else if (chosen.length === 2) text = `${labelOf(chosen[0])}, ${labelOf(chosen[1])}`;
      else text = `${labelOf(chosen[0])} +${chosen.length - 1} more`;
      const el = box.querySelector('.ms-text');
      if (el) { el.textContent = text; el.title = text; }
    });
  }

  function glColumns() {
    const single = GL.accounts.length === 1;
    const cols = [
      ['date', 'Posting date', (r) => e(r.date)],
      ['account', 'Account', (r) => `<span title="${e(r.account + ' ' + r.accountName)}"><span class="mono">${e(r.account)}</span> ${e(r.accountName)}</span>`],
      ['description', 'Description', (r) => `<span title="${e(r.narrative)}">${e(r.narrative)}</span>`, 'gl-desc'],
      ['debit', 'Debit', (r) => r.debit ? money(r.debit) : '', 'numeric'],
      ['credit', 'Credit', (r) => r.credit ? money(r.credit) : '', 'numeric'],
    ];
    if (single) cols.push(['balance', 'Balance', (r) => money(r.balance), 'numeric']);
    cols.push(['type', 'Voucher type', (r) => e(r.source)]);
    cols.push(['subtype', 'Voucher subtype', (r) => e(r.subtype)]);
    cols.push(['voucher', 'Voucher no', (r) => `<button class="text-button" data-ac="source" data-value="${e(r.id)}">${e(r.id)}</button>`]);
    cols.push(['against', 'Against account', (r) => e(r.against)]);
    cols.push(['partyType', 'Party type', (r) => e(r.partyType)]);
    cols.push(['party', 'Party / sub-account', (r) => e(r.party)]);
    cols.push(['project', 'Project', (r) => e(r.project)]);
    cols.push(['location', 'Location', (r) => e(r.location)]);
    cols.push(['centre', 'Cost centre', (r) => e(r.centre)]);
    cols.push(['againstVoucher', 'Against voucher', (r) => e(r.againstVoucher ? againstType(r.againstVoucher, r.againstDocType) + ' ' + r.againstVoucher : '')]);
    cols.push(['supplierRef', 'Supplier invoice no', (r) => e(r.supplierRef)]);
    return cols;
  }

  function gl() {
    let rows = ledgerRows();
    rows = sortRows(rows, GL.sort);
    const opening = openingBalance(GL.accounts);
    const single = GL.accounts.length === 1;
    let run = opening;
    for (const r of rows) { if (single) { run = round2(run + r.debit - r.credit); r.balance = run; } }
    const debit = round2(rows.reduce((n, r) => n + r.debit, 0));
    const credit = round2(rows.reduce((n, r) => n + r.credit, 0));
    const net = round2(debit - credit);
    const netLabel = net === 0 ? 'Net' : net > 0 ? 'Net debit' : 'Net credit';
    const cols = glColumns();
    const visibleCols = cols.filter(([key]) => !OPTIONAL.includes(key) || GL.extras.has(key));

    const wholePeriod = (() => {
      let lines = 0, dr = 0, cr = 0;
      for (const d of fixture(getCompany())) {
        if (d.date < GL.from || d.date > GL.to || CANCELLED.has(d.id) || DELETED.has(d.id)) continue;
        for (const l of d.lines) { lines++; dr += num(l.debit); cr += num(l.credit); }
      }
      return {lines, debit: round2(dr), credit: round2(cr)};
    })();
    const filtered = Boolean(GL.accounts.length || GL.parties.length || GL.projects.length || GL.locations.length || GL.centres.length || GL.types.length || GL.q);

    const body = rows.map((r) => {
      const open = GL.open === r.id + ':' + r.account;
      const dest = r.source === 'Sales invoice' ? `sales:invoices:${r.id}` : r.source === 'Supplier bill' ? `purchases:bills:${r.id}` : r.source === 'Payment' ? `accounting:payments:${r.id}` : `accounting:journals:${r.id}`;
      return `<tr class="row-link" data-gl-row="${e(r.id)}:${e(r.account)}" data-gl-go="${e(dest)}" class="${open ? 'gl-open' : ''}">
          ${visibleCols.map(([key, , cell, cls]) => `<td class="col col-${key} ${cls || ''}">${cell(r)}</td>`).join('')}
        </tr>` + (open ? detailRow(r, visibleCols.length) : '');
    }).join('');

    const accountOpts = accounts().filter((a) => a.active).map((a) => [a.code, `${a.code} ${a.name}`]);
    const partyOpts = [...new Set(postedDocs().flatMap((d) => [d.party, ...d.lines.map((l) => l.party)]).filter(Boolean))].sort().map((p2) => [p2, p2]);
    const projectOpts = [['', 'No project'], ...PROJECTS.filter((p2) => resourceAllowed('projects', p2.code)).map((p2) => [p2.code, `${p2.code} · ${p2.name}`])];
    const locOpts = LOCATIONS.map((l) => [l.code, `${l.code} · ${l.name}`]);
    const centreOpts = COST_CENTRES.map((c) => [c.name, c.name]);
    const typeOpts = [...new Set(postedDocs().map((d) => d.source))].sort().map((t) => [t, t]);
    const extras = [['subtype', 'Voucher subtype'], ['against', 'Against account'], ['partyType', 'Party type'], ['project', 'Project'], ['location', 'Location'], ['centre', 'Cost centre'], ['againstVoucher', 'Against voucher'], ['supplierRef', 'Supplier invoice no']];

    return `<form id="gl-filter" class="filterbar gl-filter">
        <label>From<input name="from" type="date" value="${e(GL.from)}" required></label>
        <label>To<input name="to" type="date" value="${e(GL.to)}" required></label>
        <label>Search<input name="q" type="search" value="${e(GL.q)}" placeholder="Voucher, party or description"></label>
        <button class="button" type="button" data-gl-reset>Reset</button><button class="button primary">Apply</button>
      </form>

      <div class="gl-toolrow">
        ${ms('columns', 'Optional columns', extras, [...GL.extras], 'gl-col')}
        <span class="form-note"><span id="gl-col-count">${cols.length - OPTIONAL.length + GL.extras.size}</span> of ${cols.length} columns visible. Posting date, account, description, amounts and voucher are always shown.</span>
      </div>

      <section class="panel">
        <div class="panel-head"><h2>${GL.accounts.length === 1 ? e((accounts().find((a) => a.code === GL.accounts[0]) || {}).name || GL.accounts[0]) : GL.accounts.length ? GL.accounts.length + ' accounts' : 'All accounts'}</h2><div class="related"><span class="badge">${rows.length} lines</span><button class="button" data-gl-export="csv">Export CSV</button><button class="button" data-gl-print>Print</button></div></div>
        <div class="gl-totals">
          <div><span>Lines</span><strong class="numeric">${rows.length}</strong><small>${filtered ? `of ${wholePeriod.lines} in the period` : 'in this period'}</small></div>
          <div><span>Total debit</span><strong class="numeric">${money(debit)}</strong><small>${filtered ? 'filtered' : 'whole period'}</small></div>
          <div><span>Total credit</span><strong class="numeric">${money(credit)}</strong><small>${filtered ? 'filtered' : 'whole period'}</small></div>
          <div><span>${netLabel}</span><strong class="numeric">${money(Math.abs(net))}</strong><small>${net === 0 ? 'in balance' : filtered ? 'balance of the filtered lines' : 'balance of the period'}</small></div>
        </div>
        <div class="table-scroll gl-scroll" data-hscroll>
          <table class="gl-table ledger-register">
            <thead><tr>${visibleCols.map(([key, label, , cls]) => {
              const sel = (GL.cf && GL.cf[key]) || [];
              const panel = key === 'date' ? '' : `<div class="col-filter-panel" data-glpp="${key}" hidden>
                  <div class="gl-sortrow"><span class="gl-sortlabel">Sort</span><button type="button" class="sort-toggle ${GL.sort.key === key ? 'active' : ''}" data-glptoggle="${key}" aria-label="Toggle sort" title="Toggle sort">${GL.sort.key === key ? (GL.sort.dir === 'asc' ? '↑' : '↓') : '↕'}</button></div>
                  <div class="ms-searchrow"><input class="ms-search col-filter-search" type="search" placeholder="Search values" aria-label="Search ${e(label)} values"></div>
                  <div class="ms-head"><button type="button" class="text-button" data-glpall="${key}">Select all</button><span class="ms-count">${colValueList(key).length}</span><button type="button" class="text-button" data-glpnone="${key}">Clear</button></div>
                  <div class="ms-list">${colValueList(key).map((v) => `<label class="ms-row"><input class="check" type="checkbox" value="${e(v)}" ${sel.includes(v) ? 'checked' : ''}><span>${e(colValueLabel(key, v))}</span></label>`).join('') || '<div class="ms-empty">No values</div>'}</div>
                  <div class="ms-empty" hidden>No match</div>
                  <div class="gl-applyrow"><button type="button" class="button primary" data-glpapply="${key}">Apply filter</button></div>
                </div>`;
              return `<th class="col col-${key} ${cls || ''}"><div class="th-flex"><button class="sortable" data-gl-sort="${key}" aria-sort="${GL.sort.key === key ? (GL.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">${label}<span class="sort-mark">${GL.sort.key === key ? (GL.sort.dir === 'asc' ? '▲' : '▼') : ''}</span></button>${key === 'date' ? '' : `<button type="button" class="col-filter-btn" data-glpf="${key}" aria-label="Filter ${e(label)}" aria-expanded="false">${icon('chevron')}${sel.length ? `<b>${sel.length}</b>` : ''}</button>`}</div>${panel}</th>`;
            }).join('')}</tr></thead>
            <tbody id="gl-rows">${body || `<tr><td colspan="${visibleCols.length}"><div class="empty"><div class="empty-mark">?</div><h2>No ledger lines</h2><p>No posted line matches these filters.</p></div></td></tr>`}</tbody>
            <tfoot><tr>
              <td colspan="${visibleCols.findIndex(([k]) => k === 'debit')}">Total</td>
              <td class="numeric">${money(debit)}</td>
              <td class="numeric">${money(credit)}</td>
              <td colspan="${Math.max(0, visibleCols.length - visibleCols.findIndex(([k]) => k === 'debit') - 2)}"></td>
            </tr></tfoot>
          </table>
        </div>
        <div class="table-footer">${rows.length} lines from ${e(GL.from)} to ${e(GL.to)}. Click any row for the complete transaction.</div>
      </section>`;
  }

  function detailRow(r, span) {
    const d = r.doc;
    return `<tr class="gl-detail"><td colspan="${span}">
      <div class="gl-detail-grid">
        <div>
          <div class="eyebrow">Source document</div>
          <div class="record-summary">
            <div><small>Voucher</small>${e(d.id)}</div>
            <div><small>Date</small>${e(d.date)}</div>
            <div><small>Type</small>${e(r.subtype)}</div>
            <div><small>Party</small>${e(d.party)}</div>
            <div><small>Project</small>${e(r.project || 'None')}</div>
            <div><small>Location</small>${e(r.location || '—')}</div>
          </div>
          <p class="form-note">${e(d.narrative)}</p>
          ${r.againstVoucher ? `<p class="form-note">Settles ${e(r.againstVoucher)} · ${e(againstType(r.againstVoucher, r.againstDocType))}</p>` : ''}
          ${r.supplierRef ? `<p class="form-note">Supplier invoice ${e(r.supplierRef)}</p>` : ''}
        </div>
        <div>
          <div class="eyebrow">All lines in this document</div>
          <table class="compact-table"><thead><tr><th>Account</th><th>Project</th><th>Location</th><th class="numeric">Debit</th><th class="numeric">Credit</th></tr></thead>
          <tbody>${d.lines.map((l) => `<tr><td>${e(l.account)} ${e((accounts().find((a) => a.code === l.account) || {}).name || '')}</td><td>${e(l.project || '—')}</td><td>${e(l.location || '—')}</td><td class="numeric">${num(l.debit) ? money(num(l.debit)) : ''}</td><td class="numeric">${num(l.credit) ? money(num(l.credit)) : ''}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td colspan="3">Total</td><td class="numeric">${money(d.lines.reduce((n, l) => n + num(l.debit), 0))}</td><td class="numeric">${money(d.lines.reduce((n, l) => n + num(l.credit), 0))}</td></tr></tfoot></table>
        </div>
      </div>
    </td></tr>`;
  }

  function readMulti(form) {
    const pick = (n) => [...form.querySelectorAll(`input[name="${n}"]:checked`)].map((x) => x.value);
    const has = (n) => Boolean(form.querySelector(`.ms[data-ms="${n}"]`));
    if (has('account')) GL.accounts = pick('account');
    if (has('party')) GL.parties = pick('party');
    if (has('project')) GL.projects = pick('project');
    if (has('location')) GL.locations = pick('location');
    if (has('centre')) GL.centres = pick('centre');
    if (has('type')) GL.types = pick('type');
  }

  function syncGL(form) {
    GL.from = form.from.value; GL.to = form.to.value; GL.q = form.q.value;
    readMulti(form);
    GL.open = '';
  }

  function bindGL(rerender, navigate) {
    bindMS();
    const filter = document.querySelector('#gl-filter');
    filter?.addEventListener('submit', (ev) => { ev.preventDefault(); syncGL(ev.target); rerender(); });
    let glTimer = 0;
    filter?.querySelector('[name="q"]')?.addEventListener('input', (ev) => {
      GL.q = ev.target.value;
      const pos = ev.target.selectionStart;
      clearTimeout(glTimer);
      glTimer = setTimeout(() => {
        rerender();
        requestAnimationFrame(() => {
          const again = document.querySelector('#gl-filter [name="q"]');
          if (!again) return;
          again.focus({preventScroll: true});
          try { again.setSelectionRange(pos, pos); } catch {}
        });
      }, 150);
    });
    document.querySelectorAll('[data-gl-col]').forEach((box) => box.addEventListener('change', () => {
      box.checked ? GL.extras.add(box.dataset.glCol) : GL.extras.delete(box.dataset.glCol);
      rerender();
    }));
    document.querySelectorAll('[data-gl-sort]').forEach((btn) => btn.addEventListener('click', () => {
      const k = btn.dataset.glSort;
      GL.sort = {key: k, dir: GL.sort.key === k && GL.sort.dir === 'asc' ? 'desc' : 'asc'};
      rerender();
    }));
    let openFilter = '';
    const closePanels = (except) => {
      document.querySelectorAll('.col-filter-panel').forEach((p) => { if (p !== except) p.hidden = true; });
      document.querySelectorAll('[data-glpf]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    };
    const openPanel = (key) => {
      const btn = document.querySelector(`[data-glpf="${key}"]`);
      const panel = document.querySelector(`[data-glpp="${key}"]`);
      if (!btn || !panel) return;
      closePanels(panel);
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      const r = btn.getBoundingClientRect();
      panel.classList.add('col-filter-panel--fixed');
      const width = 270;
      const left = r.left > window.innerWidth / 2 ? r.right - width : r.left;
      panel.style.left = Math.round(Math.min(Math.max(8, left), window.innerWidth - width - 8)) + 'px';
      const top = Math.round(r.bottom + 4);
      const room = window.innerHeight - top - 12;
      panel.style.top = top + 'px';
      panel.style.maxHeight = Math.max(220, Math.min(380, room)) + 'px';
      const search = panel.querySelector('.col-filter-search');
      if (search) { search.value = ''; search.focus(); }
      openFilter = key;
    };
    document.querySelectorAll('[data-glpf]').forEach((btn) => btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (openFilter === btn.dataset.glpf) { closePanels(); openFilter = ''; GL.openFilter = ''; return; }
      GL.openFilter = btn.dataset.glpf;
      openPanel(btn.dataset.glpf);
    }));
    document.addEventListener('click', (ev) => {
      if (ev.target.closest('.col-filter-panel') || ev.target.closest('[data-glpf]')) return;
      closePanels();
      openFilter = '';
      GL.openFilter = '';
    }, {once: false});
    document.querySelectorAll('.col-filter-panel').forEach((panel) => {
      panel.addEventListener('click', (ev) => ev.stopPropagation());
      panel.querySelector('.col-filter-search')?.addEventListener('input', (ev) => {
        const q = ev.target.value.toLowerCase();
        panel.querySelectorAll('.ms-row').forEach((row) => { row.hidden = q && !row.textContent.toLowerCase().includes(q); });
        const empty = panel.querySelector('.ms-list ~ .ms-empty');
        if (empty) empty.hidden = [...panel.querySelectorAll('.ms-row')].some((r) => !r.hidden);
      });
      panel.querySelectorAll('input[type=checkbox]').forEach((box) => box.addEventListener('change', () => {
        panel.dataset.dirty = '1';
      }));
      panel.querySelector('[data-glpall]')?.addEventListener('click', () => {
        panel.querySelectorAll('input[type=checkbox]').forEach((b) => { if (!b.closest('.ms-row').hidden) b.checked = true; });
        panel.dataset.dirty = '1';
      });
      panel.querySelector('[data-glpnone]')?.addEventListener('click', () => {
        panel.querySelectorAll('input[type=checkbox]').forEach((b) => { b.checked = false; });
        panel.dataset.dirty = '1';
      });
    });
    document.querySelectorAll('[data-glpapply]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.glpapply;
      const panel = document.querySelector(`[data-glpp="${key}"]`);
      GL.cf = {...(GL.cf || {}), [key]: [...panel.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.value)};
      GL.openFilter = '';
      rerender();
    }));
    document.querySelectorAll('[data-glptoggle]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.glptoggle;
      const dir = GL.sort.key === key && GL.sort.dir === 'asc' ? 'desc' : 'asc';
      GL.sort = {key, dir};
      closePanels();
      GL.openFilter = '';
      rerender();
    }));
    document.querySelector('#gl-rows')?.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-ac]')) return;
      const tr = ev.target.closest('[data-gl-go]');
      if (!tr) return;
      const [mod, tab, id] = tr.dataset.glGo.split(':');
      if (tab === 'journals') { navigate({module: 'accounting', tab, mode: 'editor', code: id}); return; }
      if (tab === 'payments') { FILTERS.payments.q = id; navigate({module: 'accounting', tab: 'payments'}); return; }
      FILTERS.invoices.q = id;
      navigate({module: mod, tab});
    });
    restoreMS();
    document.querySelector('[data-gl-reset]')?.addEventListener('click', () => {
      Object.assign(GL, {from: '2026-11-01', to: '2026-11-30', accounts: [], parties: [], projects: [], locations: [], centres: [], types: [], q: '', open: '', cf: {}, openFilter: ''});
      rerender();
    });
    document.querySelector('[data-jr-reset]')?.addEventListener('click', () => {
      Object.assign(J, {parties: [], subtypes: [], projects: [], locations: [], centres: [], q: '', cf: {}, from: '2026-11-01', to: '2026-11-30'});
      rerender();
    });
    document.querySelector('[data-gl-print]')?.addEventListener('click', () => {
      if (!accessCan('accounting', 'ledger', 'view')) { notify('The current user cannot print the general ledger.'); return; }
      const rows = sortRows(ledgerRows(), GL.sort);
      const columns = [{label: 'Date'}, {label: 'Account'}, {label: 'Description'}, {label: 'Debit'}, {label: 'Credit'}, {label: 'Voucher'}, {label: 'Party'}];
      const snapshot = buildReportSnapshot({title: 'General ledger', period: `${GL.from} to ${GL.to}`, columns, rows: rows.map((row) => [row.date, row.account, row.narrative, row.debit ? row.debit.toFixed(2) : '', row.credit ? row.credit.toFixed(2) : '', row.id, row.party]), notes: 'Posted documents only. Balances derive from the same ledger as the trial balance.'});
      openPrintDialog({snapshot, defaultAudience: 'internal', onNotify: notify, format: {...resolvePrintFormat('report'), name: 'General ledger · A4', lineColumns: columns.map((c) => c.label), totals: []}});
    });
    document.querySelector('[data-gl-export]')?.addEventListener('click', () => {
      const rows = sortRows(ledgerRows(), GL.sort);
      const head = ['Posting date', 'Account', 'Description', 'Debit', 'Credit', 'Voucher type', 'Voucher subtype', 'Voucher no', 'Against account', 'Party type', 'Party', 'Project', 'Location', 'Cost centre', 'Against voucher type', 'Against voucher', 'Supplier invoice no'];
      const lines = [head, ...rows.map((r) => [r.date, r.account, r.narrative, r.debit.toFixed(2), r.credit.toFixed(2), r.source, r.subtype, r.id, r.against, r.partyType, r.party, r.project, r.location, r.centre, againstType(r.againstVoucher, r.againstDocType), r.againstVoucher, r.supplierRef])];
      const csv = lines.map((l) => l.map((c) => `"${String(c ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
      const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
      const a = document.createElement('a');
      a.href = url; a.download = 'SA7EN-general-ledger.csv'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  /* --------------------------------------------------------- journal register */
  const CANCELLED = new Set();
  const CANCELLED_AT = new Map();
  registerValue(() => [...CANCELLED_AT.entries()], (entries) => { CANCELLED_AT.clear(); (entries || []).forEach(([key, value]) => CANCELLED_AT.set(key, value)); }, 'journal-cancellation-dates');
  const DELETED = new Set();
  const DELETED_AT = new Map();
  registerValue(() => [...DELETED_AT.entries()], (entries) => { DELETED_AT.clear(); (entries || []).forEach(([key, value]) => DELETED_AT.set(key, value)); }, 'journal-deletion-dates');
  registerSet(CANCELLED, 'cancelled-journals');
  registerSet(DELETED, 'deleted-journals');

  const J = {
    parties: [], projects: [], locations: [], centres: [], subtypes: [], q: '', from: '2026-11-01', to: '2026-11-30',
    sort: {key: 'date', dir: 'desc'}, record: '', page: 1, session: [], removed: new Set(), cf: {}, openFilter: '',
    extras: new Set(['party']),
  };
  registerObject(J, 'journal-state');

  function journalDocs(asOf = '') {
    const deletedAt = (id) => DELETED_AT.get(id) || '';
    const isDeleted = (id) => DELETED.has(id) && (!asOf || !deletedAt(id) || String(asOf) >= deletedAt(id));
    const docs = fixture(getCompany()).filter((d) => !J.removed.has(d.id) && !isDeleted(d.id)).concat(J.session).concat(sessionDocs(asOf)).concat(SESSION_JOURNALS).filter((d) => !isDeleted(d.id));
    if (!asOf) return docs.map((doc) => CANCELLED.has(doc.id) ? {...doc, state: 'cancelled'} : doc);
    // An as-at ledger contains only documents effective on or before that
    // date. Cancellation state and release/delete evidence are projected from
    // their own dates, never by exposing later documents.
    return docs.filter((doc) => String(doc.date || '') <= String(asOf)).map((doc) => {
      if (!CANCELLED.has(doc.id)) return doc;
      const cancelledAt = CANCELLED_AT.get(doc.id) || BUSINESS_TODAY;
      return String(asOf) < String(cancelledAt) ? {...doc, state: doc.state && doc.state !== 'cancelled' ? doc.state : 'posted'} : {...doc, state: 'cancelled'};
    });
  }

  const postedDocs = (asOf = '') => journalDocs(asOf)
    .filter((d) => (d.state || 'posted') === 'posted')
    .map((doc) => ({...doc, lines: (doc.lines || []).map((line) => ({...line, debit: round2(num(line.debit)).toFixed(2), credit: round2(num(line.credit)).toFixed(2)}))}));
  setJournalProvider(() => postedDocs());

  function journalRows() {
    const rows = [];
    for (const d of journalDocs()) {
      if (d.date < range().from || d.date > range().to) continue;
      if (!inSet(J.subtypes, subtypeOf(d))) continue;
      const matching = (d.lines || []).filter((l) => lineResourceAllowed(l, d)).filter((l) => {
        const project = l.project || d.project || '';
        const location = l.location || d.location || '';
        const party = l.party || d.party || '';
        return inSet(J.parties, party) && inSet(J.projects, project) && inSet(J.locations, location) && (!J.centres.length || J.centres.includes(l.costCentre || ''));
      });
      if (!matching.length) continue;
      const projects = [...new Set(matching.map((l) => l.project || d.project).filter(Boolean))];
      const locations = [...new Set(matching.map((l) => l.location || d.location).filter(Boolean))];
      const parties = [...new Set(matching.map((l) => l.party || d.party).filter(Boolean))];
      const centres = [...new Set(matching.map((l) => l.costCentre).filter(Boolean))];
      const centre = centres.join(', ');
      const hay = `${d.id} ${d.narrative} ${d.party} ${subtypeOf(d)} ${projects.join(' ')} ${locations.join(' ')} ${parties.join(' ')}`.toLowerCase();
      if (J.q && !hay.includes(J.q.toLowerCase())) continue;
      rows.push({
        id: d.id, date: d.date, subtype: subtypeOf(d), party: parties.join(', ') || d.party, partyType: d.partyType || '',
        project: projects.join(', '), projects, location: locations.join(', '), locations, parties, centre, narrative: d.narrative || d.description || d.source || '',
        debit: round2(d.lines.reduce((n, l) => n + num(l.debit), 0)),
        credit: round2(d.lines.reduce((n, l) => n + num(l.credit), 0)),
        state: CANCELLED.has(d.id) ? 'cancelled' : (d.state || 'posted'), doc: d,
      });
    }
    return sortRows(rows, J.sort);
  }

  function journalColValue(r, key) {
    const custom = key.startsWith('custom_') ? customFieldByKey(key) : null;
    if (custom) return customFieldValue(r.doc, custom);
    const map = {date: r.date, voucher: r.id, description: r.narrative, debit: r.debit, credit: r.credit, state: r.state, type: r.doc.source, subtype: r.subtype, party: r.party, project: r.project, location: r.location, centre: r.centre};
    return map[key] !== undefined ? map[key] : r[key];
  }
  function sortRowsJ(rows, sort) {
    const dir = sort.dir === 'desc' ? -1 : 1;
    return rows.slice().sort((a, b) => {
      const x = journalColValue(a, sort.key), y = journalColValue(b, sort.key);
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
      return String(x ?? '').localeCompare(String(y ?? '')) * dir;
    });
  }
  function journalColValues(key) {
    const saved = J.cf; J.cf = {};
    const rows = journalRows();
    J.cf = saved;
    const flat = key === 'project' ? rows.flatMap((r) => r.projects || []) : key === 'location' ? rows.flatMap((r) => r.locations || []) : key === 'party' ? rows.flatMap((r) => r.parties || [r.party]) : rows.map((r) => journalColValue(r, key));
    return [...new Set(flat.map((v) => String(v ?? '')).filter((v) => v !== ''))].sort((a, b) => a.localeCompare(b, undefined, {numeric: true})).slice(0, 200);
  }

  function journalRegister() {
    if (J.record) return recordPage(J.record);
    const cf = J.cf || {};
    const rows = journalRows().filter((r) => r.date >= J.from && r.date <= J.to && Object.entries(cf).every(([k, v]) => !v || !v.length || v.includes(String(journalColValue(r, k)))));
    const sortedRows = sortRowsJ(rows, J.sort);
    const pageCount = Math.max(1, Math.ceil(sortedRows.length / 50));
    const page = Math.min(Math.max(1, J.page || 1), pageCount);
    const pageStart = (page - 1) * 50;
    const pageRows = sortedRows.slice(pageStart, pageStart + 50);
    const pager = `<div class="table-footer"><span>Showing ${sortedRows.length ? pageStart + 1 : 0}–${Math.min(pageStart + 50, sortedRows.length)} of ${sortedRows.length} entries · page ${page} of ${pageCount}</span><div class="related">${page > 1 ? '<button type="button" class="button" data-jr-page="prev">Previous</button>' : ''}${page < pageCount ? '<button type="button" class="button" data-jr-page="next">Next</button>' : ''}</div></div>`;
    const customCols = customFieldColumns('Journal entry').map(({key, label, field}) => [key, label, (r) => customFieldCell(r.doc, field)]);
    const cols = [
      ['date', 'Date', (r) => e(r.date)],
      ['voucher', 'Voucher', (r) => `<button class="text-button" data-jr-open="${e(r.id)}">${e(r.id)}</button>`],
      ['description', 'Description', (r) => e(r.narrative), 'gl-desc'],
      ['debit', 'Debit', (r) => money(r.debit), 'numeric'],
      ['credit', 'Credit', (r) => money(r.credit), 'numeric'],
      ['state', 'State', (r) => statusText(r.state, r.state === 'posted' ? 'good' : r.state === 'draft' ? 'warn' : 'warn')],
      ['type', 'Voucher type', (r) => e(r.doc.source)],
      ['subtype', 'Subtype', (r) => e(r.subtype)],
      ['party', 'Party', (r) => e(r.party)],
      ['project', 'Project', (r) => e(r.project || '—')],
      ['location', 'Location', (r) => e(r.location || '—')],
      ['centre', 'Cost centre', (r) => e(r.centre || '—')],
      ...customCols,
    ];
    const sortable = new Set(['date', 'voucher', 'description', 'debit', 'credit', 'subtype', 'party', 'project', 'location', 'centre']);

    const partyOpts = [...new Set(journalDocs().flatMap((d) => [d.party, ...(d.lines || []).map((l) => l.party)]).filter(Boolean))].sort().map((x) => [x, x]);
    const subtypeOpts = [...new Set(journalDocs().map((d) => subtypeOf(d)))].sort().map((x) => [x, x]);
    const projectOpts = [['', 'No project'], ...PROJECTS.filter((p2) => resourceAllowed('projects', p2.code)).map((p2) => [p2.code, p2.code])];
    const locOpts = LOCATIONS.map((l) => [l.code, `${l.code} · ${l.name}`]);
    const centreOpts = COST_CENTRES.map((c) => [c.name, c.name]);
    const extras = [['subtype', 'Subtype'], ['party', 'Party'], ['project', 'Project'], ['location', 'Location'], ['centre', 'Cost centre']];

    return `<form id="jr-filter" class="filterbar gl-filter">
        <label>From<input name="from" type="date" value="${e(J.from)}"></label>
        <label>To<input name="to" type="date" value="${e(J.to)}"></label>
        <label>Search<input name="q" type="search" value="${e(J.q)}" placeholder="Voucher, party or description"></label>
        <button class="button" type="button" data-jr-reset>Reset</button>
      </form>

      <div class="gl-toolrow">
        ${ms('columns', 'Optional columns', extras, [...J.extras], 'jr-col')}
        <span class="form-note"><span id="jr-col-count">${cols.length - 5 + J.extras.size}</span> of ${cols.length} columns visible. Date, voucher, description, amounts and state are always shown; fields added to the entry form appear here automatically.</span>
      </div>

      <section class="panel">
        <div class="panel-head"><h2>Journals</h2><div class="related"><span class="badge">${rows.length} entries</span><button class="button" data-jr-export>Export CSV</button><button class="button" data-jr-print>Print</button></div></div>
        <div class="table-scroll gl-scroll" data-hscroll>
          <table class="gl-table jr-table" data-hide="${['subtype', 'party', 'project', 'location', 'centre'].filter((k) => !J.extras.has(k)).join(' ')}">
            <thead><tr>${cols.map(([key, label, , cls]) => {
              const sel = (J.cf && J.cf[key]) || [];
              return `<th class="col col-${key} ${cls || ''}"><div class="th-flex"><button class="sortable" data-jr-sort="${key}" aria-sort="${J.sort.key === key ? (J.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">${label}<span class="sort-mark">${J.sort.key === key ? (J.sort.dir === 'asc' ? '▲' : '▼') : ''}</span></button><button type="button" class="col-filter-btn" data-jrf="${key}" aria-label="Filter ${e(label)}" aria-expanded="false">${icon('chevron')}${sel.length ? `<b>${sel.length}</b>` : ''}</button></div>
                <div class="col-filter-panel" data-jrp="${key}" hidden>
                  <div class="gl-sortrow"><span class="gl-sortlabel">Sort</span><button type="button" class="sort-toggle ${J.sort.key === key ? 'active' : ''}" data-jrtoggle="${key}">${J.sort.key === key ? (J.sort.dir === 'asc' ? '↑' : '↓') : '↕'}</button></div>
                  <div class="ms-searchrow"><input class="ms-search jr-filter-search" type="search" placeholder="Search values" aria-label="Search values"></div>
                  <div class="ms-head"><button type="button" class="text-button" data-jrall="${key}">Select all</button><span class="ms-count">${journalColValues(key).length}</span><button type="button" class="text-button" data-jrnone="${key}">Clear</button></div>
                  <div class="ms-list">${journalColValues(key).map((v) => `<label class="ms-row"><input class="check" type="checkbox" value="${e(v)}" ${sel.includes(v) ? 'checked' : ''}><span>${e(v)}</span></label>`).join('') || '<div class="ms-empty">No values</div>'}</div>
                  <div class="gl-applyrow"><button type="button" class="button primary" data-jrapply="${key}">Apply filter</button></div>
                </div></th>`;
            }).join('')}</tr></thead>
            <tbody id="jr-rows">${pageRows.map((r) => `<tr data-jr-row="${e(r.id)}">
                ${cols.map(([key, , cell, cls]) => `<td class="col col-${key} ${cls || ''}">${cell(r)}</td>`).join('')}
              </tr>`).join('') || `<tr><td colspan="${cols.length}"><div class="empty"><div class="empty-mark">?</div><h2>No journals</h2><p>No entry matches these filters.</p></div></td></tr>`}</tbody>
            <tfoot><tr><td colspan="${cols.findIndex(([k]) => k === 'debit')}">Total</td><td class="numeric">${money(sortedRows.reduce((n, r) => n + r.debit, 0))}</td><td class="numeric">${money(sortedRows.reduce((n, r) => n + r.credit, 0))}</td><td colspan="${Math.max(0, cols.length - cols.findIndex(([k]) => k === 'debit') - 2)}"></td></tr></tfoot>
          </table>
        </div>
        <div class="table-footer">${rows.length} entries. Click a voucher to open the complete record.</div>${pager}
      </section>`;
  }

  function recordPage(id) {
    const d = journalDocs().find((x) => x.id === id);
    if (!d) { J.record = ''; return journalRegister(); }
    const state = CANCELLED.has(d.id) ? 'cancelled' : (d.state || 'posted');
    const editable = state === 'draft';
    const totals = d.lines.reduce((n, l) => n + num(l.debit), 0);
    return `<div class="related gl-actions">
        <button class="button" data-jr-back>← Back to register</button>
        <span class="badge ${state === 'posted' ? 'good' : 'warn'}">${e(state)}</span>
        <span class="spacer"></span>
        ${editable ? '<button class="button" data-jr-edit>Edit draft</button>' : ''}
        <button class="button" data-jr-duplicate>Duplicate</button>
        ${state !== 'cancelled' ? '<button class="button" data-jr-cancel>Cancel entry</button>' : ''}
        ${state === 'draft' || state === 'cancelled' ? '<button class="button" data-jr-delete>Delete</button>' : ''}
        ${state === 'posted' ? '<button class="button" data-jr-reverse>Reverse</button>' : ''}
        <button class="button" data-jr-print>Print</button>
      </div>
      <section class="panel">
        <div class="panel-head"><div><div class="eyebrow">${e(d.source)} · ${e(subtypeOf(d))}</div><h2>${e(d.id)}</h2></div><span class="badge">${e(d.date)}</span></div>
        <div class="panel-body">
          <div class="record-summary">
            <div><small>Date</small>${e(d.date)}</div>
            <div><small>Party</small>${e(d.party)}</div>
            <div><small>Project</small>${e(d.project || 'None')}</div>
            <div><small>Location</small>${e(d.location || '—')}</div>
            <div><small>Total</small>${money(totals)}</div>
            <div><small>State</small>${e(state)}</div>
          </div>
          <p class="form-note">${e(d.narrative)}</p>${customFieldSummary('Journal entry', d)}
          <div class="table-scroll">
            <table class="gl-table"><thead><tr><th>Account</th><th>Description</th><th>Project</th><th>Location</th><th>Cost centre</th><th class="numeric">Debit</th><th class="numeric">Credit</th></tr></thead>
            <tbody>${d.lines.map((l) => `<tr><td><span class="mono">${e(l.account)}</span> ${e((accounts().find((a) => a.code === l.account) || {}).name || '')}</td><td>${e(d.narrative)}</td><td>${e(l.project || '—')}</td><td>${e(l.location || '—')}</td><td>${e(l.costCentre || '—')}</td><td class="numeric">${num(l.debit) ? money(num(l.debit)) : ''}</td><td class="numeric">${num(l.credit) ? money(num(l.credit)) : ''}</td></tr>`).join('')}</tbody>
            <tfoot><tr><td colspan="5">Total</td><td class="numeric">${money(totals)}</td><td class="numeric">${money(d.lines.reduce((n, l) => n + num(l.credit), 0))}</td></tr></tfoot></table>
          </div>
        </div>
        <div class="table-footer">${state === 'posted'
          ? 'Posted: immutable. Cancel removes its ledger effect and keeps it in the register; delete then removes it from the register. A reversal entry is optional and only needed when the correction must stay visible in the ledger.'
          : state === 'cancelled'
            ? 'Cancelled: no ledger effect, still visible in the register. Delete removes it from the register; the number is never reused and the audit log keeps the record.'
            : 'Draft: editable, can be submitted, duplicated or deleted. Nothing reaches the ledger.'}</div>
      </section>`;
  }

  function journalDocById(id) {
    const d = journalDocs().find((x) => x.id === id);
    if (!d) return null;
    return {...d, state: CANCELLED.has(id) ? 'cancelled' : (d.state || 'posted')};
  }
  function requireJournalAction(id, action) {
    if (!accessCan('accounting', 'journals', action)) throw new Error(`The current user is not permitted to ${action} this journal.`);
    const doc = journalDocs().find((row) => row.id === id);
    if (!doc) throw new Error('That journal is not in the register.');
    return doc;
  }
  function updateJournalDoc(id, patch) {
    requireJournalAction(id, 'edit');
    const i = J.session.findIndex((x) => x.id === id);
    if (i < 0) return false;
    const record = J.session[i];
    if ((record.state || 'posted') !== 'draft') throw new Error('Only a draft journal can be edited. Posted journals are corrected by cancellation or a linked reversal.');
    if (patch.state && patch.state !== 'draft') throw new Error('A journal cannot be posted by an update. Use the governed submit and approval workflow.');
    const allowed = ['date', 'narrative', 'party', 'reference', 'lines', 'location', 'project', 'costCentre', 'source', 'subtype'];
    const safe = Object.fromEntries(Object.entries(patch || {}).filter(([key]) => allowed.includes(key)));
    if (safe.lines) {
      const debit = round2(safe.lines.reduce((sum, line) => sum + (Number(line.debit) || 0), 0));
      const credit = round2(safe.lines.reduce((sum, line) => sum + (Number(line.credit) || 0), 0));
      if (safe.lines.length < 2 || Math.abs(debit - credit) > 0.005) throw new Error('Draft journal lines must contain at least two balanced lines.');
    }
    J.session[i] = {...record, ...safe, state: 'draft'};
    return true;
  }
  function journalDependencies(id) {
    const deps = [];
    PROJECT_COSTS.filter((c) => c.journalId === id).forEach((c) => deps.push(`WIP cost ${c.id}`));
    PROJECT_WIP_RELEASES.filter((r) => r.journalId === id).forEach((r) => deps.push(`WIP release ${r.id} (${r.destination || r.destinationAccount || 'destination'})`));
    ASSET_MOVEMENTS.filter((m) => m.reference === id).forEach((m) => deps.push(`asset movement ${m.id} · ${m.asset}`));
    return deps;
  }
  function cancelJournalDoc(id, date = BUSINESS_TODAY, reason = 'Journal cancelled') {
    requireJournalAction(id, 'cancel');
    const record = J.session.find((x) => x.id === id);
    if (!record) throw new Error('That journal is not in the session register.');
    if ((record.state || 'posted') !== 'posted') throw new Error('Only a posted journal can be cancelled; delete an unposted draft instead.');
    if (record.date && String(date) < String(record.date)) throw new Error(`A cancellation dated ${date} cannot precede the journal dated ${record.date}.`);
    const deps = journalDependencies(id);
    if (deps.length) throw new Error(`Journal is linked to ${deps.length} dependent record(s) and cannot be cancelled.`);
    if (CANCELLED.has(id)) return;
    CANCELLED.add(id); CANCELLED_AT.set(id, date);
    record.cancelledAt = date; record.cancellationReason = reason;
  }
  function deleteJournalDoc(id, date = BUSINESS_TODAY) {
    requireJournalAction(id, 'delete');
    const record = J.session.find((x) => x.id === id);
    if (!record) throw new Error('That journal is not in the session register.');
    if ((record.state || 'posted') === 'posted' && !CANCELLED.has(id)) throw new Error('Cancel a posted journal before deleting it; posted history is never physically removed.');
    if (CANCELLED_AT.get(id) && String(date) < String(CANCELLED_AT.get(id))) throw new Error(`A deletion dated ${date} cannot precede the cancellation dated ${CANCELLED_AT.get(id)}.`);
    if (DELETED.has(id)) return;
    if ((record.state || 'posted') !== 'draft' && !CANCELLED.has(id)) throw new Error('Only a draft or cancelled journal can be logically deleted.');
    DELETED.add(id);
    DELETED_AT.set(id, date);
    record.deleted = true; record.deletedAt = date;
  }
  function reverseJournalDoc(id) {
    const src = requireJournalAction(id, 'cancel');
    if (!src || (src.state || 'posted') !== 'posted') throw new Error('Only a posted journal has an effect to reverse.');
    if (J.session.some((row) => row.reversalOf === src.id && !CANCELLED.has(row.id))) throw new Error(`A reversal for ${src.id} is already retained.`);
    const copy = {...src, id: 'JE-2026-R' + String(J.session.length + 101), state: 'draft', narrative: 'Reversal of ' + src.id, reversalOf: src.id, lines: src.lines.map((l) => ({...l, debit: l.credit, credit: l.debit}))};
    J.session.push(copy);
    return copy.id;
  }
  function duplicateJournalDoc(id) {
    if (!accessCan('accounting', 'journals', 'create')) throw new Error('The current user is not permitted to duplicate this journal.');
    const src = journalDocs().find((x) => x.id === id);
    if (!src) return '';
    const base = {...src, id: 'JE-2026-D' + String(J.session.length + 101), state: 'draft', narrative: src.narrative + ' (copy)'};
    delete base.postingLines; delete base.posting; delete base.issuedIdentity; delete base.submittedBy; delete base.submittedOn; delete base.cancelledAt; delete base.deleted; delete base.deletedAt;
    J.session.push(base);
    return base.id;
  }

  function syncJ(form) {
    J.page = 1;
    const pick = (n) => [...form.querySelectorAll(`input[name="${n}"]:checked`)].map((x) => x.value);
    J.parties = pick('party'); J.subtypes = pick('subtype'); J.projects = pick('project');
    J.locations = pick('location'); J.centres = pick('centre');
    J.q = form.q.value;
  }

  function bindJournal(rerender, notify, navigate) {
    bindMS();
    document.querySelectorAll('[data-jr-page]').forEach((b) => b.addEventListener('click', () => { J.page = Math.max(1, (J.page || 1) + (b.dataset.jrPage === 'next' ? 1 : -1)); rerender(); }));
    const form = document.querySelector('#jr-filter');
    if (form) form.addEventListener('submit', (ev) => { ev.preventDefault(); syncJ(form); rerender(); });
    document.querySelectorAll('[data-jr-col]').forEach((box) => box.addEventListener('change', () => {
      box.checked ? J.extras.add(box.dataset.jrCol) : J.extras.delete(box.dataset.jrCol);
      applyColumnVisibility('jr');
    }));
    document.querySelectorAll('[data-jr-sort]').forEach((btn) => btn.addEventListener('click', () => {
      const k = btn.dataset.jrSort;
      J.sort = {key: k, dir: J.sort.key === k && J.sort.dir === 'asc' ? 'desc' : 'asc'};
      J.page = 1;
      rerender();
    }));
    const jrForm = document.querySelector('#jr-filter');
    jrForm?.querySelector('[name="from"]')?.addEventListener('change', (ev) => { J.from = ev.target.value; J.page = 1; rerender(); });
    jrForm?.querySelector('[name="to"]')?.addEventListener('change', (ev) => { J.to = ev.target.value; J.page = 1; rerender(); });
    let jrSearchTimer = 0;
    jrForm?.querySelector('[name="q"]')?.addEventListener('input', (ev) => {
      const pos = ev.target.selectionStart;
      J.q = ev.target.value; J.page = 1;
      clearTimeout(jrSearchTimer);
      jrSearchTimer = setTimeout(() => {
        rerender();
        requestAnimationFrame(() => {
          const again = document.querySelector('#jr-filter [name="q"]');
          if (!again) return;
          again.focus({preventScroll: true});
          try { again.setSelectionRange(pos, pos); } catch {}
        });
      }, 150);
    });
    let jrOpen = '';
    const closeJrMenus = (except) => {
      document.querySelectorAll('[data-jrp]').forEach((p) => { if (p !== except) p.hidden = true; });
      document.querySelectorAll('[data-jrf]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    };
    const openJrMenu = (key) => {
      const btn = document.querySelector(`[data-jrf="${key}"]`);
      const panel = document.querySelector(`[data-jrp="${key}"]`);
      if (!btn || !panel) return;
      closeJrMenus(panel);
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      const r = btn.getBoundingClientRect();
      panel.classList.add('col-filter-panel--fixed');
      const left = r.left > window.innerWidth / 2 ? r.right - 270 : r.left;
      panel.style.left = Math.round(Math.min(Math.max(8, left), window.innerWidth - 278)) + 'px';
      const top = Math.round(r.bottom + 4);
      panel.style.top = top + 'px';
      panel.style.maxHeight = Math.max(220, Math.min(380, window.innerHeight - top - 12)) + 'px';
      const search = panel.querySelector('.jr-filter-search');
      if (search) { search.value = ''; search.focus(); }
      jrOpen = key;
    };
    document.querySelectorAll('[data-jrf]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (jrOpen === b.dataset.jrf) { closeJrMenus(); jrOpen = ''; return; }
      openJrMenu(b.dataset.jrf);
    }));
    document.addEventListener('click', (ev) => {
      if (ev.target.closest('.col-filter-panel') || ev.target.closest('[data-jrf]')) return;
      closeJrMenus(); jrOpen = '';
    });
    document.querySelectorAll('[data-jrp]').forEach((panel) => {
      panel.addEventListener('click', (ev) => ev.stopPropagation());
      panel.querySelector('.jr-filter-search')?.addEventListener('input', (ev) => {
        const q = ev.target.value.toLowerCase();
        panel.querySelectorAll('.ms-row').forEach((row) => { row.hidden = q && !row.textContent.toLowerCase().includes(q); });
      });
      panel.querySelector('[data-jrall]')?.addEventListener('click', () => { panel.querySelectorAll('input[type=checkbox]').forEach((b) => { if (!b.closest('.ms-row').hidden) b.checked = true; }); });
      panel.querySelector('[data-jrnone]')?.addEventListener('click', () => { panel.querySelectorAll('input[type=checkbox]').forEach((b) => { b.checked = false; }); });
    });
    document.querySelectorAll('[data-jrapply]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.jrapply;
      const panel = document.querySelector(`[data-jrp="${key}"]`);
      J.cf = {...(J.cf || {}), [key]: [...panel.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.value)};
      J.page = 1;
      closeJrMenus(); jrOpen = '';
      rerender();
    }));
    document.querySelectorAll('[data-jrtoggle]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.jrtoggle;
      J.sort = {key, dir: J.sort.key === key && J.sort.dir === 'asc' ? 'desc' : 'asc'};
      closeJrMenus(); jrOpen = '';
      rerender();
    }));
    document.querySelector('#jr-rows')?.addEventListener('click', (ev) => {
      const open = ev.target.closest('[data-jr-open]');
      const row = ev.target.closest('[data-jr-row]');
      const id = open ? open.dataset.jrOpen : row ? row.dataset.jrRow : '';
      if (!id) return;
      navigate({module: 'accounting', tab: 'journals', mode: 'editor', code: id});
    });
    document.querySelector('[data-jr-back]')?.addEventListener('click', () => { J.record = ''; rerender(); });
    restoreMS();
    document.querySelector('[data-jr-print]')?.addEventListener('click', () => {
      if (!accessCan('accounting', 'journals', 'view')) { notify('The current user cannot print the journal register.'); return; }
      const rows = journalDocs().slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
      const columns = [{label: 'Date'}, {label: 'Voucher'}, {label: 'Narrative'}, {label: 'Party'}, {label: 'Amount'}, {label: 'Status'}];
      const snapshot = buildReportSnapshot({title: 'Journal register', period: `${J.from} to ${J.to}`, columns, rows: rows.map((row) => [row.date, row.id, row.narrative || '', row.party || '', money((row.lines || []).reduce((sum, line) => sum + Number(line.debit || 0), 0)), row.state || 'posted']), notes: 'Cancelled entries remain in the register without ledger effect. Deleted entries retain their audit identity.'});
      openPrintDialog({snapshot, defaultAudience: 'internal', onNotify: notify, format: {...resolvePrintFormat('report'), name: 'Journal register · A4', lineColumns: columns.map((c) => c.label), totals: []}});
    });
    document.querySelector('[data-jr-export]')?.addEventListener('click', () => {
      const list = sortRows(journalRows(), J.sort);
      const head = ['Date', 'Voucher', 'Description', 'Debit', 'Credit', 'State', 'Voucher type', 'Subtype', 'Party / sub-account', 'Project', 'Location', 'Cost centre'];
      const body = list.map((r) => [r.date, r.id, r.narrative, r.debit.toFixed(2), r.credit.toFixed(2), r.state, r.doc.source, r.subtype, r.party, r.project, r.location, r.centre]);
      const csv = [head, ...body].map((l) => l.map((c) => `"${String(c ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
      const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
      const a = document.createElement('a'); a.href = url; a.download = 'SA7EN-journal-register.csv'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    document.querySelector('[data-jr-duplicate]')?.addEventListener('click', () => {
      const src = journalDocs().find((x) => x.id === J.record);
      if (!src) return;
      const copy = {...src, id: 'JE-2026-D' + String(J.session.length + 101), state: 'draft', narrative: src.narrative + ' (copy)'};
      J.session.push(copy);
      notify('Duplicated into a new draft. Edit and submit when ready.');
      J.record = copy.id;
      rerender();
    });
    document.querySelector('[data-jr-cancel]')?.addEventListener('click', () => {
      if (!J.record) return;
      const deps = journalDependencies(J.record);
      if (deps.length) { notify(`This journal has downstream dependencies: ${deps.slice(0, 3).join('; ')}${deps.length > 3 ? '…' : ''}. Correct or release those relationships before cancellation.`); return; }
      if (!window.confirm(`Cancel ${J.record}? The ledger effect will be removed, the entry stays in the register as Cancelled, and the voucher number is not reused.`)) return;
      cancelJournalDoc(J.record);
      notify('Entry cancelled: removed from the ledger, retained in the register. Its number is not reused.');
      rerender();
    });
    document.querySelector('[data-jr-reverse]')?.addEventListener('click', () => {
      if (!J.record) return;
      if (!window.confirm(`Create a linked opposing journal for ${J.record}? The original remains posted; the reversal is a separate draft.`)) return;
      const id = reverseJournalDoc(J.record);
      if (id) { notify(`Reversal ${id} created as a linked draft. Review and submit it separately.`); J.record = id; rerender(); }
    });
    document.querySelector('[data-jr-delete]')?.addEventListener('click', () => {
      const src = journalDocs().find((x) => x.id === J.record);
      if (!src) return;
      if (J.session.includes(src)) J.session = J.session.filter((x) => x !== src);
      else DELETED.add(src.id);
      notify('Deleted from the register. The voucher number is never reused and the audit log keeps the record.');
      J.record = '';
      rerender();
    });
    document.querySelector('[data-jr-edit]')?.addEventListener('click', () => {
      notify('The draft editor opens with this record loaded once the backend is connected.');
    });
  }

  /* Project and location master data lives in Setup; there are no separate
     pages for them. This is the only shared piece: the create-form handler. */
  function bindDimension(kind, rerender) {
    document.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
      const [type, code] = b.dataset.edit.split(':');
      if (type !== kind) return;
      EDIT.type = kind; EDIT.code = code;
      rerender();
    }));
    document.querySelector('[data-edit-cancel]')?.addEventListener('click', () => { EDIT.type = ''; EDIT.code = ''; rerender(); });
    document.querySelectorAll(`[data-dim-form="${kind}"]`).forEach((form) => form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(form));
      if (kind === 'project') {
        if (!EDIT.code && PROJECTS.some((p) => p.code === v.code)) { notify('That project code already exists.'); return; }
        const record = {code: v.code, name: v.name, status: v.status, manager: v.manager, start: v.start || '', end: v.end || '', budget: round2(Number(v.budget) || 0), description: v.description || ''};
        if (EDIT.code) { Object.assign(PROJECTS.find((p) => p.code === EDIT.code), record); notify('Project updated for this session.'); }
        else { PROJECTS.push({...record, accounts: []}); notify('Project added for this session. It has no postings yet.'); }
      } else {
        if (!EDIT.code && LOCATIONS.some((l) => l.code === v.code)) { notify('That location code already exists.'); return; }
        const record = {code: v.code, name: v.name, kind: v.kind, address: v.address || '', contact: v.contact || '', phone: v.phone || '', notes: v.notes || ''};
        if (EDIT.code) { Object.assign(LOCATIONS.find((l) => l.code === EDIT.code), record); notify('Location updated for this session.'); }
        else { LOCATIONS.push(record); notify('Location added for this session. A branch is simply a location with kind branch.'); }
      }
      EDIT.type = ''; EDIT.code = '';
      rerender();
    }));
  }

  /* ------------------------------------------------------------------ setup */
  function setup() {
    const field = (label, value, hint = '', name = '') => `<label>${e(label)}<input ${name ? `name="${name}"` : ''} value="${e(value)}">${hint ? `<small class="secondary">${e(hint)}</small>` : ''}</label>`;
    const tb = rows();
    const bal = (code, key) => { const a = tb.find((r) => r.code === code); return a ? round2(num(a[key])) : 0; };
    const control = (a) => (a.control ? badge(a.control, 'plum') : '—');
    const newBtn = (label, form) => `<button class="text-button" data-settings-new="${form}">${label}</button>`;
    const exportBtn = '<button class="button" data-export-table>Export CSV</button>';
    const editorLink = (form, code) => `data-settings-edit="${form}:${e(code)}"`;
    const headRows = accounts().filter((a) => hit(FILTERS.heads.q, a.code, a.name, a.type, a.group, a.description)).map((a) => `<tr class="row-link" ${editorLink('heads', a.code)}><td class="mono">${e(a.code)}</td><td>${e(a.name)}</td><td>${e(a.type)}</td><td>${e(a.group)}</td><td>${control(a)}</td><td class="numeric">${money(bal(a.code, 'opening'))}</td><td class="numeric">${money(bal(a.code, 'closingDebit') - bal(a.code, 'closingCredit'))}</td><td>${badge(a.active ? 'Active' : 'Archived', a.active ? 'good' : 'warn')}</td><td class="row-go">›</td></tr>`).join('');
    const sections = {
      numbering: `<section class="panel">
        <div class="panel-head"><h2>Number series</h2><span class="badge">Fixed after the first entry</span></div>
        <form class="panel-body form-grid" data-settings-save="numbering">
          ${field('Journal prefix', NUMBERING.journal.prefix, `Number looks like ${NUMBERING.journal.prefix}-MM-YYYY-${'0'.repeat((NUMBERING.journal.padding || 4) - 1)}1`, 'journalPrefix')}
          ${field('Next journal number', String(NUMBERING.journal.next).padStart(NUMBERING.journal.padding || 4, '0'), '', 'journalNext')}
          ${field('Sales invoice prefix', NUMBERING.sales.prefix, '', 'salesPrefix')}
          ${field('Next sales number', String(NUMBERING.sales.next).padStart(NUMBERING.sales.padding || 4, '0'), '', 'salesNext')}
          ${field('Purchase invoice prefix', NUMBERING.purchase.prefix, '', 'purchasePrefix')}
          ${field('Next purchase number', String(NUMBERING.purchase.next).padStart(NUMBERING.purchase.padding || 4, '0'), '', 'purchaseNext')}
          ${field('Payment prefix', NUMBERING.payment.prefix, `Number looks like ${NUMBERING.payment.prefix}-MM-YYYY-0001`, 'paymentPrefix')}
          ${field('Next payment number', String(NUMBERING.payment.next).padStart(NUMBERING.payment.padding || 4, '0'), '', 'paymentNext')}
          ${field('Receipt prefix', NUMBERING.receipt.prefix, `Number looks like ${NUMBERING.receipt.prefix}-MM-YYYY-0001`, 'receiptPrefix')}
          ${field('Next receipt number', String(NUMBERING.receipt.next).padStart(NUMBERING.receipt.padding || 4, '0'), '', 'receiptNext')}
          ${field('Number padding', String(NUMBERING.journal.padding), 'Digits after the prefix', 'padding')}
          <div class="related"><button class="button primary">Save numbering</button></div>
        </form>
        <div class="panel-body"><p class="form-note">A series is frozen once its first document exists; a deleted or cancelled number is never reused. Changing a prefix only affects documents that have not been created yet.</p></div>
      </section>`,
      accounts: `<section class="panel">
        <div class="panel-head"><h2>Account mapping</h2><span class="badge">From chart flags</span></div>
        <form class="panel-body form-grid" data-settings-save="defaults">
          <label>Trade receivables control<select name="ar" class="inline-input">${accounts().filter((a) => a.type === 'asset').map((a) => `<option value="${a.code}" ${a.code === receivableControl() ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></label>
          <label>Trade payables control<select name="ap" class="inline-input">${accounts().filter((a) => a.type === 'liability').map((a) => `<option value="${a.code}" ${a.code === payableControl() ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></label>
          <label>Inventory account<select name="inventory" class="inline-input">${accounts().filter((a) => a.type === 'asset').map((a) => `<option value="${a.code}" ${a.code === '103001' ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></label>
          <label>Rounding / bank charges<select name="rounding" class="inline-input">${accounts().filter((a) => a.type === 'expense').map((a) => `<option value="${a.code}" ${a.code === '502002' ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></label>
          <label>Default bank control<select name="bank" class="inline-input">${accounts().filter((a) => a.control === 'bank').map((a) => `<option value="${a.code}">${a.code} · ${e(a.name)}</option>`).join('')}</select></label>
          <label>Default cash control<select name="cash" class="inline-input">${accounts().filter((a) => a.control === 'cash').map((a) => `<option value="${a.code}" ${a.code === '101001' ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></label>
          <div class="related"><button class="button primary">Save defaults</button></div>
        </form>
        <div class="panel-body"><p class="form-note">These are the general ledger controls: receivables, payables, inventory, rounding, bank and cash. Tax control accounts and authorities live in the <strong>Taxes</strong> module, so there is one source for each. A control account requires a party or sub-account on every line that uses it.</p></div>
      </section>`,
      heads: `<section class="panel">
        <div class="panel-head"><h2>Accounting heads</h2><div class="related"><span class="badge">${headRows.length} of ${accounts().length} heads</span>${exportBtn}${newBtn('New head', 'heads')}</div></div>
        <form class="filterbar" data-filter="heads">${filterInput('heads', FILTERS.heads.q, 'Code, name, accounting head, group')}<button class="button" type="button" data-filter-reset="heads">Reset</button></form>
        <div class="table-scroll" data-hscroll><table><thead><tr><th>Code</th><th>Account name</th><th>Accounting head</th><th>Accounting group</th><th>Control</th><th class="numeric">Opening</th><th class="numeric">Closing</th><th>State</th><th></th></tr></thead><tbody>${headRows}</tbody></table></div>
        <div class="table-footer">A head is the account itself. Its class decides where it appears in the trial balance; its control flag decides whether every line needs a party. Click a row to edit it.</div>
      </section>`,
      projects: `<section class="panel">
        <div class="panel-head"><h2>Project register</h2><div class="related"><span class="badge">${PROJECTS.filter((p) => hit(FILTERS.projects.q, p.code, p.name, p.manager)).length} of ${PROJECTS.length} projects</span>${exportBtn}${newBtn('New project', 'project')}</div></div>
        <form class="filterbar" data-filter="projects">${filterInput('projects', FILTERS.projects.q, 'Code, project, manager')}<button class="button" type="button" data-filter-reset="projects">Reset</button></form>
        <div class="table-scroll" data-hscroll><table><thead><tr><th>Code</th><th>Project</th><th>Manager</th><th>State</th><th>Start</th><th>End</th><th class="numeric">Budget</th>${customFieldColumns('Project').map(({label}) => `<th>${e(label)}</th>`).join('')}<th></th></tr></thead><tbody>${PROJECTS.filter((p) => hit(FILTERS.projects.q, p.code, p.name, p.manager, p.status)).map((p) => `<tr class="row-link" ${editorLink('project', p.code)}><td class="mono">${e(p.code)}</td><td>${e(p.name)}</td><td>${e(p.manager || '—')}</td><td>${badge(p.status, p.status === 'active' ? 'good' : 'warn')}</td><td>${e(p.start || '—')}</td><td>${e(p.end || '—')}</td><td class="numeric">${money(p.budget || 0)}</td>${customFieldColumns('Project').map(({field}) => `<td>${customFieldCell(p, field)}</td>`).join('')}<td class="row-go">›</td></tr>`).join('') || `<tr><td colspan="${8 + customColumnCount('Project')}">No projects yet.</td></tr>`}</tbody></table></div>
        <div class="table-footer">Projects are a data field on transactions. They slice reports and never hold a balance.</div>
      </section>`,
      locations: `<section class="panel">
        <div class="panel-head"><h2>Location register</h2><div class="related"><span class="badge">${LOCATIONS.filter((l) => hit(FILTERS.locations.q, l.code, l.name, l.kind)).length} of ${LOCATIONS.length} locations</span>${exportBtn}${newBtn('New location', 'location')}</div></div>
        <form class="filterbar" data-filter="locations">${filterInput('locations', FILTERS.locations.q, 'Code, location, kind, address')}<button class="button" type="button" data-filter-reset="locations">Reset</button></form>
        <div class="table-scroll" data-hscroll><table><thead><tr><th>Code</th><th>Location</th><th>Kind</th><th>Address</th><th>Contact</th><th></th></tr></thead><tbody>${LOCATIONS.filter((l) => hit(FILTERS.locations.q, l.code, l.name, l.kind, l.address, l.contact)).map((l) => `<tr class="row-link" ${editorLink('location', l.code)}><td class="mono">${e(l.code)}</td><td>${e(l.name)}</td><td>${e(l.kind)}</td><td>${e(l.address || '—')}</td><td>${e(l.contact || '—')}</td><td class="row-go">›</td></tr>`).join('')}</tbody></table></div>
        <div class="table-footer">A branch is a location whose kind is branch. There is no separate branch field.</div>
      </section>`,
      centres: `<section class="panel">
        <div class="panel-head"><h2>Cost centre register</h2><div class="related"><span class="badge">${COST_CENTRES.filter((c) => hit(FILTERS.centres.q, c.code, c.name)).length} of ${COST_CENTRES.length} cost centres</span>${exportBtn}${newBtn('New cost centre', 'centre')}</div></div>
        <form class="filterbar" data-filter="centres">${filterInput('centres', FILTERS.centres.q, 'Code, cost centre')}<button class="button" type="button" data-filter-reset="centres">Reset</button></form>
        <div class="table-scroll" data-hscroll><table><thead><tr><th>Code</th><th>Cost centre</th><th>Description</th><th>State</th><th></th></tr></thead><tbody>${COST_CENTRES.filter((c) => hit(FILTERS.centres.q, c.code, c.name, c.description)).map((c) => `<tr class="row-link" ${editorLink('centre', c.code)}><td class="mono">${e(c.code)}</td><td>${e(c.name)}</td><td>${e(c.description || '—')}</td><td>${badge(c.archived ? 'Archived' : 'Active', c.archived ? 'warn' : 'good')}</td><td class="row-go">›</td></tr>`).join('')}</tbody></table></div>
        <div class="table-footer">Cost centres slice expense and activity for internal reporting. They never hold a balance.</div>
      </section>`,
      partygroups: `<section class="panel">
        <div class="panel-head"><h2>Party group register</h2><div class="related"><span class="badge">${PARTY_GROUPS.filter((g) => hit(FILTERS.partygroups.q, g.code, g.name)).length} of ${PARTY_GROUPS.length} groups</span>${exportBtn}${newBtn('New party group', 'partygroups')}</div></div>
        <form class="filterbar" data-filter="partygroups">${filterInput('partygroups', FILTERS.partygroups.q, 'Code, group, description')}<button class="button" type="button" data-filter-reset="partygroups">Reset</button></form>
        <div class="table-scroll" data-hscroll><table><thead><tr><th>Code</th><th>Group</th><th>Applies to</th><th>Description</th><th></th></tr></thead><tbody>${PARTY_GROUPS.filter((g) => hit(FILTERS.partygroups.q, g.code, g.name, g.kind, g.description)).map((g) => `<tr class="row-link" ${editorLink('partygroups', g.code)}><td class="mono">${e(g.code)}</td><td>${e(g.name)}</td><td>${e(g.kind || 'both')}</td><td>${e(g.description || '—')}</td><td class="row-go">›</td></tr>`).join('')}</tbody></table></div>
        <div class="table-footer">Groups classify customers and suppliers for reporting and default terms. A party can belong to one group.</div>
      </section>`,
      itemgroups: `<section class="panel">
        <div class="panel-head"><h2>Item group register</h2><div class="related"><span class="badge">${ITEM_GROUPS.filter((g) => hit(FILTERS.itemgroups.q, g.code, g.name)).length} of ${ITEM_GROUPS.length} groups</span>${exportBtn}${newBtn('New item group', 'itemgroups')}</div></div>
        <form class="filterbar" data-filter="itemgroups">${filterInput('itemgroups', FILTERS.itemgroups.q, 'Code, group, description')}<button class="button" type="button" data-filter-reset="itemgroups">Reset</button></form>
        <div class="table-scroll" data-hscroll><table><thead><tr><th>Code</th><th>Group</th><th>Description</th><th></th></tr></thead><tbody>${ITEM_GROUPS.filter((g) => hit(FILTERS.itemgroups.q, g.code, g.name, g.description)).map((g) => `<tr class="row-link" ${editorLink('itemgroups', g.code)}><td class="mono">${e(g.code)}</td><td>${e(g.name)}</td><td>${e(g.description || '—')}</td><td class="row-go">›</td></tr>`).join('')}</tbody></table></div>
        <div class="table-footer">Item groups drive reporting and default accounts or tax rules. Inventory keeps the stock detail; this is the accounting view.</div>
      </section>`,
      approval: `<section class="panel">
        <div class="panel-head"><h2>Approvals and periods</h2></div>
        <form class="panel-body form-grid" data-settings-save="approvals">
          ${field('Review required above', APPROVAL_POLICY.reviewAbove, 'Debits above this need an independent reviewer', 'reviewAbove')}
          <label>Self approval<select name="selfApproval" class="inline-input">${['Not permitted','Allowed below the threshold','Allowed with reason'].map((x) => `<option ${APPROVAL_POLICY.selfApproval === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
          <label>Approval stages<select name="stages" class="inline-input"><option value="1" ${APPROVAL_POLICY.stages !== '2' ? 'selected' : ''}>Single stage</option><option value="2" ${APPROVAL_POLICY.stages === '2' ? 'selected' : ''}>Two stages</option></select></label>
          ${field('Second stage above', APPROVAL_POLICY.secondAbove, 'Amount above which the second approver is required', 'secondAbove')}
          ${field('Second approver', APPROVAL_POLICY.secondApprover, 'Configured synthetic user', 'secondApprover')}
          <label>Period lock<select name="periodLock" class="inline-input">${['Requires checklist and sign-off','Automatic on close','Manual only'].map((x) => `<option ${APPROVAL_POLICY.periodLock === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
          ${field('Reopen authority', APPROVAL_POLICY.reopenAuthority, '', 'reopenAuthority')}
          ${field('Post into closed period', APPROVAL_POLICY.closedPeriod, '', 'closedPeriod')}
          ${field('Correction route', APPROVAL_POLICY.correction, '', 'correction')}
          <div class="related"><button class="button primary">Save policy</button></div>
        </form>
      </section>`
    };
    const order = [['numbering', 'Numbering'], ['accounts', 'Control accounts'], ['projects', 'Projects'], ['locations', 'Locations'], ['centres', 'Cost centres'], ['partygroups', 'Party groups'], ['itemgroups', 'Item groups'], ['approval', 'Approvals']];
    let current = order.some(([id]) => id === SETUP_TAB) ? SETUP_TAB : 'numbering';
    try { const saved = sessionStorage.getItem('sa7en:settings-tab'); if (saved && order.some(([id]) => id === saved)) current = saved; } catch {}
    SETUP_TAB = current;
    return `<div class="tabs" role="tablist" aria-label="Accounting settings">${order.map(([id, label]) => `<button role="tab" aria-selected="${current === id}" data-setup-tab="${id}">${label}</button>`).join('')}</div>
      <div id="setup-panel">${sections[current]}</div>`;
  }

  function bindSetup(rerender, navigate) {
    document.querySelectorAll('[data-setup-tab]').forEach((b) => b.addEventListener('click', () => {
      SETUP_TAB = b.dataset.setupTab;
      try { sessionStorage.setItem('sa7en:settings-tab', SETUP_TAB); } catch {}
      rerender();
    }));
    document.querySelectorAll('[data-settings-new]').forEach((b) => b.addEventListener('click', () => {
      const form = b.dataset.settingsNew;
      SETUP_TAB = form === 'heads' ? 'heads' : form === 'project' ? 'projects' : form === 'location' ? 'locations' : form === 'centre' ? 'centres' : form === 'partygroups' ? 'partygroups' : form === 'itemgroups' ? 'itemgroups' : SETUP_TAB;
      navigate({module: 'settings', tab: 'accounting', mode: 'editor', form, code: ''});
    }));
    document.querySelectorAll('[data-settings-edit]').forEach((tr) => tr.addEventListener('click', () => {
      const [form, code] = tr.dataset.settingsEdit.split(':');
      SETUP_TAB = form === 'heads' ? 'heads' : form === 'project' ? 'projects' : form === 'location' ? 'locations' : form === 'centre' ? 'centres' : form === 'partygroups' ? 'partygroups' : form === 'itemgroups' ? 'itemgroups' : SETUP_TAB;
      navigate({module: 'settings', tab: 'accounting', mode: 'editor', form, code});
    }));
  }

  /* ------------------------------------------------------ cash and bank */
  const picked = (box) => [...box.querySelectorAll('input[type=checkbox]:checked')].map((b) => b.value);
  const ledgerBalance = (code) => {
    const a = rows().find((r) => r.code === code);
    return a ? round2(num(a.closingDebit) - num(a.closingCredit)) : 0;
  };
  const scopeText = (list) => (list && list.length ? list.join(', ') : 'All');

  function nextCashCode() {
    const nums = CASH_BANK.filter((s) => /^CB-\d+$/.test(s.code)).map((s) => Number(s.code.slice(3)) || 0);
    return 'CB-' + String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, '0');
  }
  function cashColValue(x, key) {
    if (key === 'projects') return scopeText(x.projects);
    if (key === 'locations') return scopeText(x.locations);
    if (key === 'status') return x.status || 'Active';
    return x[key];
  }
  function cashColValues(key) {
    const rows = cashAccountRows(FILTERS.cash.asof || '');
    return [...new Set(rows.map((x) => String(cashColValue(x, key) ?? '')).filter((v) => v !== ''))].sort((a, b) => a.localeCompare(b, undefined, {numeric: true})).slice(0, 200);
  }
  function cashColLabel(key, v) {
    if (key === 'balance') return money(Number(v) || 0);
    if (key === 'control') { const head = accounts().find((a) => a.code === v); return head ? `${v} · ${head.name}` : v; }
    return v;
  }

  function cashAccountRows(asOf = '') {
    return CASH_BANK.map((s) => {
      let postings = 0, dr = 0, cr = 0, current = 0;
      for (const d of postedDocs()) for (const l of d.lines) {
        if (l.party !== s.name) continue;
        const movement = num(l.debit) - num(l.credit);
        current += movement;
        if (!asOf || d.date <= asOf) { postings++; dr += num(l.debit); cr += num(l.credit); }
      }
      return {...s, postings, balance: round2(dr - cr), current: round2(current)};
    });
  }

  function cashBankView() {
    const tab = CASH_TAB === 'recon' ? 'recon' : 'register';
    const tabs = `<div class="tabs" role="tablist" aria-label="Cash and bank views"><button role="tab" aria-selected="${tab === 'register'}" data-cash-tab="register">Register</button><button role="tab" aria-selected="${tab === 'recon'}" data-cash-tab="recon">Reconciliation</button></div>`;
    if (tab === 'recon') return tabs + reconView('cash');
    const f = FILTERS.cash;
    const asOf = f.asof || '';
    const list = cashAccountRows(asOf);
    const head = (code) => accounts().find((a) => a.code === code);
    let rows = list.filter((x) => hit(f.q, x.code, x.name, x.reference, x.kind, head(x.control) ? head(x.control).name : '', x.projects.join(' '), x.locations.join(' '))
      && Object.entries(f.cf || {}).every(([k, v]) => !v || !v.length || v.includes(String(cashColValue(x, k)))));
    rows = rows.slice().sort((a, b) => {
      const x = cashColValue(a, f.sort.key), y = cashColValue(b, f.sort.key);
      const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, {numeric: true});
      return f.sort.dir === 'desc' ? -d : d;
    });
    const cashPages = Math.max(1, Math.ceil(rows.length / CASH_PAGE_SIZE));
    const cashPage = Math.min(Math.max(1, CASH_PAGE), cashPages);
    const cashStart = (cashPage - 1) * CASH_PAGE_SIZE;
    const cashRows = rows.slice(cashStart, cashStart + CASH_PAGE_SIZE);
    const cashPager = `<div class="table-footer"><span>Showing ${rows.length ? cashStart + 1 : 0}–${Math.min(cashStart + CASH_PAGE_SIZE, rows.length)} of ${rows.length} accounts · page ${cashPage} of ${cashPages}</span><div class="related">${cashPage > 1 ? '<button type="button" class="button" data-cash-page="prev">Previous</button>' : ''}${cashPage < cashPages ? '<button type="button" class="button" data-cash-page="next">Next</button>' : ''}</div></div>`;
    const cols = [['code', 'Code'], ['name', 'Account'], ['kind', 'Kind'], ['control', 'Control head'], ['status', 'Status'], ['postings', 'Postings', 'numeric'], ['balance', 'Balance', 'numeric'], ['projects', 'Projects'], ['locations', 'Locations']];
    const cashCustom = customFieldColumns('Cash / bank sub-account');
    const cells = {
      code: (x) => `<td class="col col-code mono">${e(x.code)}</td>`,
      name: (x) => `<td class="col col-name">${e(x.name)}<small class="secondary">${e(x.reference || '')}</small></td>`,
      kind: (x) => `<td class="col col-kind">${badge(x.kind, x.kind === 'bank' ? 'plum' : '')}</td>`,
      control: (x) => `<td class="col col-control">${e(x.control)} · ${e(head(x.control) ? head(x.control).name : 'Unknown head')}</td>`,
      status: (x) => `<td class="col col-status">${badge(x.status || 'Active', (x.status || 'Active') === 'Active' ? 'good' : 'warn')}</td>`,
      postings: (x) => `<td class="col col-postings numeric">${x.postings}</td>`,
      balance: (x) => `<td class="col col-balance numeric">${money(x.balance)}${asOf ? `<small class="secondary">current ${money(x.current)}</small>` : ''}</td>`,
      projects: (x) => `<td class="col col-projects">${e(scopeText(x.projects))}</td>`,
      locations: (x) => `<td class="col col-locations">${e(scopeText(x.locations))}</td>`,
    };
    return tabs + `<form class="filterbar" data-filter="cash" data-cash-filter>
        ${filterInput('cash', f.q, 'Code, name, reference, project, location')}
        <label>Balances as at<input type="date" name="asof" value="${e(asOf)}" max="2026-12-31"></label>
        <button class="button" type="button" data-cash-reset>Reset to current</button>
      </form>
      <section class="panel">
        <div class="panel-head"><h2>Cash and bank sub-accounts</h2><div class="related"><span class="badge">${rows.length} of ${list.length} accounts</span><span class="badge">${asOf ? `balances as at ${e(asOf)}` : 'current balances'}</span><button class="button" data-export-table>Export CSV</button></div></div>
        <div class="table-scroll" data-hscroll><table>
          <thead><tr>${cols.map(([key, label, cls]) => {
            const sel = (f.cf && f.cf[key]) || [];
            return `<th class="col col-${key} ${cls || ''}"><div class="th-flex"><button class="sortable" data-cash-sort="${key}" aria-sort="${f.sort.key === key ? (f.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">${label}<span class="sort-mark">${f.sort.key === key ? (f.sort.dir === 'asc' ? '▲' : '▼') : ''}</span></button><button type="button" class="col-filter-btn" data-cashf="${key}" aria-label="Filter ${e(label)}" aria-expanded="false">${icon('chevron')}${sel.length ? `<b>${sel.length}</b>` : ''}</button></div>
              <div class="col-filter-panel" data-cashp="${key}" hidden><div class="gl-sortrow"><span class="gl-sortlabel">Sort</span><button type="button" class="sort-toggle ${f.sort.key === key ? 'active' : ''}" data-cashtoggle="${key}">${f.sort.key === key ? (f.sort.dir === 'asc' ? '↑' : '↓') : '↕'}</button></div>
              <div class="ms-searchrow"><input class="ms-search cash-filter-search" type="search" placeholder="Search values" aria-label="Search values"></div>
              <div class="ms-head"><button type="button" class="text-button" data-cashall="${key}">Select all</button><span class="ms-count">${cashColValues(key).length}</span><button type="button" class="text-button" data-cashnone="${key}">Clear</button></div>
              <div class="ms-list">${cashColValues(key).map((v) => `<label class="ms-row"><input class="check" type="checkbox" value="${e(v)}" ${sel.includes(v) ? 'checked' : ''}><span>${e(cashColLabel(key, v))}</span></label>`).join('') || '<div class="ms-empty">No values</div>'}</div>
              <div class="gl-applyrow"><button type="button" class="button primary" data-cashapply="${key}">Apply filter</button></div></div></th>`;
          }).join('')}${cashCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}<th>Ledger</th></tr></thead>
          <tbody>${cashRows.map((x) => `<tr class="row-link" data-edit="cash:${e(x.code)}">${cols.map(([key]) => cells[key](x)).join('')}${cashCustom.map(({field}) => `<td>${customFieldCell(x, field)}</td>`).join('')}<td><button class="text-button" data-cash-ledger="${e(x.name)}">Open</button></td></tr>`).join('') || `<tr><td colspan="${10 + cashCustom.length}">No cash or bank sub-account matches these filters.</td></tr>`}</tbody>
          <tfoot><tr><td colspan="6">Total shown · ${rows.length} of ${list.length}${asOf ? ` · as at ${e(asOf)}` : ' · current'}</td><td class="numeric">${money(round2(rows.reduce((n, x) => n + x.balance, 0)))}</td><td colspan="${3 + cashCustom.length}"></td></tr></tfoot>
        </table></div>
        ${cashPager}<div class="table-footer">A sub-account is the party inside a control head. Any head flagged as a bank or cash control can hold sub-accounts. Click a row to open its form. Set a date to see the balance as it stood then; the small figure under it stays the current balance. Reset returns to current.</div>
      </section>`;
  }

  /* -------------------------------------------------- reconciliations */
  let CASH_TAB = 'register';
  let PARTY_TAB = 'register';
  const RECONCILIATIONS = {cash: [], party: []};
  const PARTY_CHANGES = [];
  const PARTY_FILES = {};
  const CASH_FILES = {};
  const RECON_FILTER = {q: '', from: '', to: '', cf: {}, sort: {key: 'date', dir: 'desc'}, kind: ''};
  const RECON_FORM = {
    cash: {account: '', date: '2026-11-30', original: '', diffs: [{reason: '', reference: '', amount: ''}], files: []},
    party: {account: '', date: '2026-11-30', original: '', diffs: [{reason: '', reference: '', amount: ''}], files: []},
  };

  function systemBalanceCash(name, date) {
    const row = cashAccountRows(date).find((r) => r.name === name);
    return row ? round2(row.balance) : 0;
  }
  function systemBalanceParty(name, date) {
    const row = partyRows(date).find((p) => p.name === name);
    return row ? round2(row.balance) : 0;
  }
  function reconRows(kind) { return RECONCILIATIONS[kind].filter((r) => !r.deleted).slice().sort((a, b) => b.date.localeCompare(a.date)); }
  function reconState(r) { return r.state === 'cancelled' ? 'Cancelled' : Math.abs(r.unreconciled) < 0.01 ? 'Reconciled' : 'Difference'; }
  function reconColValue(r, key) {
    if (key === 'state') return reconState(r);
    if (key === 'account' || key === 'date') return r[key];
    return round2(Number(r[key]) || 0);
  }
  function reconColValues(kind, key) {
    return [...new Set(reconRows(kind).map((r) => String(reconColValue(r, key))))].sort((a, b) => a.localeCompare(b, undefined, {numeric: true})).slice(0, 200);
  }
  function reconColLabel(key, v) { return ['system', 'diffTotal', 'original', 'unreconciled'].includes(key) ? money(Number(v) || 0) : v; }
  function reconSystem(kind, account, date) { return kind === 'cash' ? systemBalanceCash(account, date) : systemBalanceParty(account, date); }
  function reconTotal(form) { return round2((form.diffs || []).reduce((n, d) => n + (Number(d.amount) || 0), 0)); }
  function reconUnreconciled(kind, form) { const system = form.account ? reconSystem(kind, form.account, form.date) : 0; return round2((Number(form.original) || 0) - (system + reconTotal(form))); }

  function reconView(kind) {
    const isCash = kind === 'cash';
    const rf = RECON_FILTER;
    if (rf.kind !== kind) { rf.kind = kind; rf.cf = {}; rf.sort = {key: 'date', dir: 'desc'}; }
    const cols = [['date', 'Date'], ['account', isCash ? 'Cash / bank account' : 'Party'], ['system', 'System balance', 'numeric'], ['diffTotal', 'Differences', 'numeric'], ['original', 'Original balance', 'numeric'], ['unreconciled', 'Unreconciled', 'numeric'], ['state', 'State']];
    let rows = reconRows(kind).filter((r) => (!rf.q || (r.id + ' ' + r.account + ' ' + r.date).toLowerCase().includes(rf.q.toLowerCase()))
      && (!rf.from || r.date >= rf.from) && (!rf.to || r.date <= rf.to)
      && Object.entries(rf.cf || {}).every(([k, v]) => !v || !v.length || v.includes(String(reconColValue(r, k)))));
    rows = rows.slice().sort((a, b) => { const x = reconColValue(a, rf.sort.key), y = reconColValue(b, rf.sort.key); const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? '')); return rf.sort.dir === 'desc' ? -d : d; });
    return `<form class="filterbar" data-recon-filter>
        <label>Search<input type="search" name="q" value="${e(rf.q)}" placeholder="Record, account, date"></label>
        <label>From<input type="date" name="from" value="${e(rf.from)}"></label>
        <label>To<input type="date" name="to" value="${e(rf.to)}"></label>
        <button class="button" type="button" data-recon-reset>Reset</button>
      </form>
      <section class="panel">
      <div class="panel-head"><h2>${isCash ? 'Cash and bank reconciliations' : 'Party reconciliations'}</h2><div class="related"><span class="badge">${rows.length} records</span><button class="button" data-export-table>Export CSV</button><button class="button" data-recon-print-all="${kind}">Print register</button><button class="button" data-recon-new="${kind}">New reconciliation</button></div></div>
      <div class="table-scroll" data-hscroll><table><thead><tr>${cols.map(([key, label, cls]) => {
        const sel = (rf.cf && rf.cf[key]) || [];
        return `<th class="col col-${key} ${cls || ''}"><div class="th-flex"><button class="sortable" data-recon-sort="${key}" aria-sort="${rf.sort.key === key ? (rf.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">${label}<span class="sort-mark">${rf.sort.key === key ? (rf.sort.dir === 'asc' ? '▲' : '▼') : ''}</span></button><button type="button" class="col-filter-btn" data-reconf="${key}" aria-label="Filter ${e(label)}" aria-expanded="false">${icon('chevron')}${sel.length ? `<b>${sel.length}</b>` : ''}</button></div>
          <div class="col-filter-panel" data-reconp="${key}" hidden><div class="gl-sortrow"><span class="gl-sortlabel">Sort</span><button type="button" class="sort-toggle ${rf.sort.key === key ? 'active' : ''}" data-recontoggle="${key}">${rf.sort.key === key ? (rf.sort.dir === 'asc' ? '↑' : '↓') : '↕'}</button></div>
          <div class="ms-searchrow"><input class="ms-search recon-filter-search" type="search" placeholder="Search values" aria-label="Search values"></div>
          <div class="ms-head"><button type="button" class="text-button" data-reconall="${key}">Select all</button><span class="ms-count">${reconColValues(kind, key).length}</span><button type="button" class="text-button" data-reconnone="${key}">Clear</button></div>
          <div class="ms-list">${reconColValues(kind, key).map((v) => `<label class="ms-row"><input class="check" type="checkbox" value="${e(v)}" ${sel.includes(v) ? 'checked' : ''}><span>${e(reconColLabel(key, v))}</span></label>`).join('') || '<div class="ms-empty">No values</div>'}</div>
          <div class="gl-applyrow"><button type="button" class="button primary" data-reconapply="${key}">Apply filter</button></div></div></th>`;
      }).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr class="row-link" data-recon-open="${kind}:${e(r.id)}"><td>${r.date}</td><td>${e(r.account)}</td><td class="numeric">${money(r.system)}</td><td class="numeric">${money(r.diffTotal)}</td><td class="numeric">${money(r.original)}</td><td class="numeric">${money(r.unreconciled)}</td><td>${badge(reconState(r), r.state === 'cancelled' ? 'warn' : Math.abs(r.unreconciled) < 0.01 ? 'good' : 'warn')}</td></tr>`).join('') || `<tr><td colspan="7">No ${isCash ? 'cash' : 'party'} reconciliations recorded yet.</td></tr>`}</tbody></table></div>
      <div class="table-footer">A reconciliation records what was checked, when, against which balance, with each difference and its reference. Click a row to open it; it is a record, not an automatic matching engine.</div></section>`;
  }

  function reconEditor(kind, code) {
    const isCash = kind === 'cash';
    const editing = code ? RECONCILIATIONS[kind].find((r) => r.id === code) : null;
    if (editing && !RECON_FORM[kind].editingId) {
      RECON_FORM[kind] = {editingId: editing.id, account: editing.account, date: editing.date, original: String(editing.original), diffs: (editing.diffs || []).map((d) => ({...d})), files: (editing.files || []).slice()};
    }
    if (!editing) RECON_FORM[kind].editingId = '';
    const f = RECON_FORM[kind];
    const options = isCash ? CASH_BANK.map((c) => [c.name, `${c.name} · ${c.control}`]) : PARTIES.map((p) => [p.name, `${p.name} · ${p.code}`]);
    const system = f.account ? reconSystem(kind, f.account, f.date) : 0;
    const total = reconTotal(f);
    const unrec = round2((Number(f.original) || 0) - (system + total));
    return `<section class="panel">
      <div class="panel-head"><h2>${editing ? 'Edit reconciliation' : 'New reconciliation'}</h2><span class="badge">${isCash ? 'Cash / bank' : 'Party'}</span></div>
      <form data-recon-form="${kind}" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(f.editingId || '')}">
        <label>${isCash ? 'Cash / bank sub-account' : 'Party'}<select name="account" class="inline-input" required><option value="">Choose</option>${options.map(([v, l]) => `<option value="${e(v)}" ${v === f.account ? 'selected' : ''}>${e(l)}</option>`).join('')}</select></label>
        <label>Date<input name="date" type="date" value="${e(f.date)}" required></label>
        <label>System closing balance<input id="recon-system" value="${f.account ? system.toFixed(2) : 'Choose an account first'}" readonly></label>
        <label>Original balance ${isCash ? '(statement)' : '(party statement)'}<input name="original" id="recon-original" inputmode="decimal" value="${e(f.original)}" placeholder="0.00" required></label>
        <div class="wide"><div class="section-title">Differences</div>
          <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Reason</th><th>Reference</th><th class="numeric">Amount</th><th></th></tr></thead><tbody id="recon-diffs">
            ${f.diffs.map((d, i) => `<tr data-recon-diff="${i}"><td class="recon-reason"><input data-rd="reason" value="${e(d.reason)}" placeholder="Bank charges, timing, error"></td><td class="recon-ref"><input data-rd="reference" value="${e(d.reference)}" placeholder="Slip or document"></td><td class="recon-amt"><input class="numeric" data-rd="amount" value="${e(d.amount)}" inputmode="decimal"></td><td class="recon-remove"><button type="button" class="text-button" data-recon-remove="${i}">Remove</button></td></tr>`).join('')}
          </tbody></table></div>
          <div class="related"><button type="button" class="button" data-recon-add>Add difference row</button></div>
          <p class="form-note">Differences explain the gap; unreconciled = original − (system + differences).</p>
        </div>
        <div class="wide"><div class="record-summary recon-summary" id="recon-summary"><div><small>System</small>${money(system)}</div><div><small>Differences</small>${money(total)}</div><div><small>Original</small>${money(Number(f.original) || 0)}</div><div><small>Unreconciled</small><span class="badge ${Math.abs(unrec) < 0.01 ? 'good' : 'warn'}">${money(unrec)}</span></div></div></div>
        <div class="wide"><span class="ms-label">Supporting files</span><div class="related"><label class="button">Choose files<input type="file" multiple data-recon-files class="sr-only"></label><span class="form-note">PDF, image or CSV</span></div></div>
        ${f.files.length ? `<div class="wide"><ul class="contract-list file-list">${f.files.map((n, i) => `<li><span>${e(n)}</span>${button('Remove', 'recon-file', 'data-value="' + i + '"')}</li>`).join('')}</ul></div>` : ''}
        <div class="related"><button class="button primary">Save reconciliation</button>${editing ? `<button type="button" class="button" data-recon-cancel-rec>Cancel record</button><button type="button" class="button" data-recon-delete-rec>Delete record</button>` : ''}<button type="button" class="button" data-recon-cancel>Close</button><button type="button" class="button" data-recon-print="${kind}">Print</button></div>
      </form>
    </section>`;
  }

  function captureRecon(kind, form) {
    const v = Object.fromEntries(new FormData(form));
    RECON_FORM[kind] = {
      ...RECON_FORM[kind],
      account: v.account,
      date: v.date,
      original: v.original,
      diffs: [...form.querySelectorAll('[data-recon-diff]')].map((tr) => ({reason: tr.querySelector('[data-rd="reason"]').value, reference: tr.querySelector('[data-rd="reference"]').value, amount: tr.querySelector('[data-rd="amount"]').value})),
    };
    return v;
  }
  function bindRecon(rerender, notify, navigate) {
    const rf = document.querySelector('[data-recon-filter]');
    if (rf) {
      let reconTimer = 0;
      rf.querySelector('[name="q"]')?.addEventListener('input', (ev) => {
        RECON_FILTER.q = ev.target.value;
        const pos = ev.target.selectionStart;
        clearTimeout(reconTimer);
        reconTimer = setTimeout(() => {
          rerender();
          requestAnimationFrame(() => { const a = document.querySelector('[data-recon-filter] [name="q"]'); if (!a) return; a.focus({preventScroll: true}); try { a.setSelectionRange(pos, pos); } catch {} });
        }, 150);
      });
      rf.querySelector('[name="from"]')?.addEventListener('change', (ev) => { RECON_FILTER.from = ev.target.value; rerender(); });
      rf.querySelector('[name="to"]')?.addEventListener('change', (ev) => { RECON_FILTER.to = ev.target.value; rerender(); });
      rf.querySelector('[data-recon-reset]')?.addEventListener('click', () => { Object.assign(RECON_FILTER, {q: '', from: '', to: '', cf: {}}); rerender(); });
    }
    document.querySelectorAll('[data-cash-tab]').forEach((b) => b.addEventListener('click', () => { CASH_TAB = b.dataset.cashTab; rerender(); }));
    document.querySelectorAll('[data-party-tab]').forEach((b) => b.addEventListener('click', () => { PARTY_TAB = b.dataset.partyTab; rerender(); }));
    document.querySelectorAll('[data-recon-sort]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.reconSort;
      RECON_FILTER.sort = {key, dir: RECON_FILTER.sort.key === key && RECON_FILTER.sort.dir === 'asc' ? 'desc' : 'asc'};
      rerender();
    }));
    let reconOpen = '';
    const closeReconMenus = (except) => {
      document.querySelectorAll('[data-reconp]').forEach((p) => { if (p !== except) p.hidden = true; });
      document.querySelectorAll('[data-reconf]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    };
    const openReconMenu = (key) => {
      const btn = document.querySelector(`[data-reconf="${key}"]`);
      const panel = document.querySelector(`[data-reconp="${key}"]`);
      if (!btn || !panel) return;
      closeReconMenus(panel);
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      const r = btn.getBoundingClientRect();
      panel.classList.add('col-filter-panel--fixed');
      const left = r.left > window.innerWidth / 2 ? r.right - 270 : r.left;
      panel.style.left = Math.round(Math.min(Math.max(8, left), window.innerWidth - 278)) + 'px';
      const top = Math.round(r.bottom + 4);
      panel.style.top = top + 'px';
      panel.style.maxHeight = Math.max(220, Math.min(380, window.innerHeight - top - 12)) + 'px';
      const search = panel.querySelector('.recon-filter-search');
      if (search) { search.value = ''; search.focus(); }
      reconOpen = key;
    };
    document.querySelectorAll('[data-reconf]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (reconOpen === b.dataset.reconf) { closeReconMenus(); reconOpen = ''; return; }
      openReconMenu(b.dataset.reconf);
    }));
    document.addEventListener('click', (ev) => {
      if (ev.target.closest('.col-filter-panel') || ev.target.closest('[data-reconf]')) return;
      closeReconMenus(); reconOpen = '';
    });
    document.querySelectorAll('[data-reconp]').forEach((panel) => {
      panel.addEventListener('click', (ev) => ev.stopPropagation());
      panel.querySelector('.recon-filter-search')?.addEventListener('input', (ev) => {
        const q = ev.target.value.toLowerCase();
        panel.querySelectorAll('.ms-row').forEach((row) => { row.hidden = q && !row.textContent.toLowerCase().includes(q); });
      });
      panel.querySelector('[data-reconall]')?.addEventListener('click', () => { panel.querySelectorAll('input[type=checkbox]').forEach((b) => { if (!b.closest('.ms-row').hidden) b.checked = true; }); });
      panel.querySelector('[data-reconnone]')?.addEventListener('click', () => { panel.querySelectorAll('input[type=checkbox]').forEach((b) => { b.checked = false; }); });
    });
    document.querySelectorAll('[data-reconapply]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.reconapply;
      const panel = document.querySelector(`[data-reconp="${key}"]`);
      RECON_FILTER.cf = {...(RECON_FILTER.cf || {}), [key]: [...panel.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.value)};
      closeReconMenus(); reconOpen = '';
      rerender();
    }));
    document.querySelectorAll('[data-recontoggle]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.recontoggle;
      const dir = RECON_FILTER.sort.key === key && RECON_FILTER.sort.dir === 'asc' ? 'desc' : 'asc';
      RECON_FILTER.sort = {key, dir};
      closeReconMenus(); reconOpen = '';
      rerender();
    }));
    document.querySelectorAll('[data-recon-new]').forEach((b) => b.addEventListener('click', () => {
      const kind = b.dataset.reconNew;
      RECON_FORM[kind] = {account: '', date: '2026-11-30', original: '', diffs: [{reason: '', reference: '', amount: ''}], files: []};
      navigate({module: 'accounting', tab: kind === 'cash' ? 'cash' : 'parties', mode: 'editor', form: 'recon'});
    }));
    document.querySelectorAll('[data-recon-open]').forEach((b) => b.addEventListener('click', () => {
      const [kind, id] = b.dataset.reconOpen.split(':');
      RECON_FORM[kind] = {editingId: id, account: '', date: '2026-11-30', original: '', diffs: [], files: []};
      navigate({module: 'accounting', tab: kind === 'cash' ? 'cash' : 'parties', mode: 'editor', form: 'recon', code: id});
    }));
    document.querySelector('[data-recon-cancel]')?.addEventListener('click', () => {
      const kind = document.querySelector('[data-recon-form]')?.dataset.reconForm || 'cash';
      navigate({module: 'accounting', tab: kind === 'cash' ? 'cash' : 'parties'});
    });
    document.querySelectorAll('[data-recon-print-all]').forEach((button) => button.addEventListener('click', () => {
      const kind = button.dataset.reconPrintAll === 'party' ? 'party' : 'cash';
      const rows = reconRows(kind).map((row) => [row.date, row.account, row.system, row.diffTotal, row.original, row.unreconciled, reconState(row)]);
      if (!rows.length) { notify('No reconciliations are available to print.'); return; }
      openPrintDialog({snapshot: buildReportSnapshot({title: kind === 'cash' ? 'Cash and bank reconciliation register' : 'Party reconciliation register', period: RECON_FILTER.from || RECON_FILTER.to || '', columns: ['Date', 'Account', 'System', 'Differences', 'Original', 'Unreconciled', 'State'], rows, notes: 'Reconciliation register. Each difference retains its reason and reference in the saved record.'}), defaultAudience: 'internal', onNotify: notify});
    }));
    document.querySelectorAll('[data-recon-print]').forEach((button) => button.addEventListener('click', () => {
      const form = button.closest('[data-recon-form]');
      if (!form) return;
      const kind = form.dataset.reconForm === 'party' ? 'party' : 'cash';
      captureRecon(kind, form);
      const f = RECON_FORM[kind];
      const system = f.account ? reconSystem(kind, f.account, f.date) : 0;
      const diffTotal = reconTotal(f);
      const unrec = round2((Number(f.original) || 0) - (system + diffTotal));
      const rows = [['System balance', '', system], ['Difference total', '', diffTotal], ['Original balance', '', Number(f.original) || 0], ['Unreconciled', '', unrec], ...f.diffs.filter((d) => d.reason || d.reference || Number(d.amount)).map((d) => [d.reason || 'Difference', d.reference || '', Number(d.amount) || 0])];
      openPrintDialog({snapshot: buildReportSnapshot({title: `${kind === 'cash' ? 'Cash / bank' : 'Party'} reconciliation`, period: f.date, columns: ['Description', 'Reference', 'Amount'], rows, notes: `${f.account || 'No account selected'} · Reconciled difference is explained, not spread or hidden.`}), defaultAudience: 'internal', onNotify: notify});
    }));
    document.querySelector('[data-recon-cancel-rec]')?.addEventListener('click', () => {
      const form = document.querySelector('[data-recon-form]'); if (!form) return;
      const kind = form.dataset.reconForm, id = RECON_FORM[kind].editingId;
      const rec = RECONCILIATIONS[kind].find((r) => r.id === id);
      if (rec) { rec.state = 'cancelled'; notify('Reconciliation cancelled; it stays in the register.'); }
      navigate({module: 'accounting', tab: kind === 'cash' ? 'cash' : 'parties'});
    });
    document.querySelector('[data-recon-delete-rec]')?.addEventListener('click', () => {
      const form = document.querySelector('[data-recon-form]'); if (!form) return;
      const kind = form.dataset.reconForm, id = RECON_FORM[kind].editingId;
      const index = RECONCILIATIONS[kind].findIndex((r) => r.id === id);
      if (index < 0) { notify('Reconciliation not found.'); return; }
      const record = RECONCILIATIONS[kind][index];
      if (record.state !== 'cancelled') { notify('Cancel the reconciliation before deleting it.'); return; }
      record.deleted = true; record.deletedAt = BUSINESS_TODAY; record.deletedBy = 'A. Rehman'; record.deletionReason = 'Logical deletion after cancellation';
      notify('Reconciliation removed from ordinary registers; the original, evidence and audit remain retained.');
      navigate({module: 'accounting', tab: kind === 'cash' ? 'cash' : 'parties'});
    });
    const form = document.querySelector('[data-recon-form]');
    if (!form) return;
    const kind = form.dataset.reconForm;
    form.querySelector('[name="account"]')?.addEventListener('change', () => { captureRecon(kind, form); rerender(); });
    form.querySelector('[name="date"]')?.addEventListener('change', () => { captureRecon(kind, form); rerender(); });
    form.querySelector('[data-recon-add]')?.addEventListener('click', () => { captureRecon(kind, form); RECON_FORM[kind].diffs.push({reason: '', reference: '', amount: ''}); rerender(); });
    form.querySelectorAll('[data-recon-remove]').forEach((b) => b.addEventListener('click', () => { captureRecon(kind, form); RECON_FORM[kind].diffs.splice(Number(b.dataset.reconRemove), 1); rerender(); }));
    form.querySelector('[data-recon-files]')?.addEventListener('change', (ev) => { captureRecon(kind, form); RECON_FORM[kind].files.push(...[...ev.target.files].map((f) => f.name)); ev.target.value = ''; rerender(); });
    document.querySelectorAll('[data-recon-remove-file], [data-ac="recon-file"]').forEach((b) => b.addEventListener('click', () => { captureRecon(kind, form); RECON_FORM[kind].files.splice(Number(b.dataset.value), 1); rerender(); }));
    form.addEventListener('input', (ev) => {
      if (!ev.target.matches('[data-rd="amount"], #recon-original')) return;
      captureRecon(kind, form);
      const f = RECON_FORM[kind];
      const system = f.account ? reconSystem(kind, f.account, f.date) : 0;
      const unrec = round2((Number(f.original) || 0) - (system + reconTotal(f)));
      const box = document.getElementById('recon-summary');
      if (box) box.innerHTML = `<div><small>System</small>${money(system)}</div><div><small>Differences</small>${money(reconTotal(f))}</div><div><small>Original</small>${money(Number(f.original) || 0)}</div><div><small>Unreconciled</small><span class="badge ${Math.abs(unrec) < 0.01 ? 'good' : 'warn'}">${money(unrec)}</span></div>`;
    });
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!form.reportValidity()) return;
      const v = captureRecon(kind, form);
      if (!v.account) { notify('Choose the account or party first.'); return; }
      const system = reconSystem(kind, v.account, v.date);
      const diffs = RECON_FORM[kind].diffs.filter((d) => Number(d.amount) || d.reason).map((d) => ({reason: d.reason, reference: d.reference, amount: Number(d.amount) || 0}));
      const diffTotal = round2(diffs.reduce((n, d) => n + d.amount, 0));
      const original = round2(Number(v.original) || 0);
      const unreconciled = round2(original - (system + diffTotal));
      const rec = {id: RECON_FORM[kind].editingId || (kind === 'cash' ? 'BCR-' : 'PRC-') + String(101 + RECONCILIATIONS[kind].length), kind, account: v.account, date: v.date, system, diffTotal, original, unreconciled, diffs, files: RECON_FORM[kind].files.slice(), state: Math.abs(unreconciled) < 0.01 ? 'reconciled' : 'difference'};
      const editing = RECON_FORM[kind].editingId;
      if (editing) { const t = RECONCILIATIONS[kind].find((x) => x.id === editing); if (t) Object.assign(t, rec); }
      else RECONCILIATIONS[kind].push(rec);
      RECON_FORM[kind] = {account: '', date: '2026-11-30', original: '', diffs: [{reason: '', reference: '', amount: ''}], files: []};
      if (kind === 'cash') CASH_TAB = 'recon'; else PARTY_TAB = 'recon';
      notify(Math.abs(unreconciled) < 0.01 ? 'Reconciliation saved and agrees.' : `Reconciliation saved with a difference of ${unreconciled.toFixed(2)}.`);
      navigate({module: 'accounting', tab: kind === 'cash' ? 'cash' : 'parties'});
    });
  }

  function cashEditor(code) {
    const controls = accounts().filter((a) => a.control === 'bank' || a.control === 'cash');
    const editingRow = code ? (CASH_BANK.find((s) => s.code === code) || {}) : {};
    const v = (key, fallback = '') => (editingRow[key] !== undefined ? editingRow[key] : fallback);
    return `<section class="panel">
      <div class="panel-head"><h2>${editingRow.code ? e(editingRow.name) : 'New cash or bank sub-account'}</h2><span class="badge">${editingRow.code ? `Editing ${e(editingRow.code)}` : 'Blank access means all'}</span></div>
      <form data-cash-form data-form-def="Cash / bank sub-account" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(editingRow.code || '')}">
        <label>Sub-account no. (system)<input name="code" required readonly value="${e(v('code', nextCashCode()))}"><small class="secondary">Assigned in order, CB-0001, CB-0002, …</small></label>
        <label>Name<input name="name" required maxlength="70" value="${e(v('name'))}" placeholder="HBL — current 1234"></label>
        <label>Control head<select name="control" class="inline-input" required>${controls.map((a) => `<option value="${a.code}" ${a.code === v('control', '101002') ? 'selected' : ''}>${a.code} · ${e(a.name)} (${a.control})</option>`).join('')}</select></label>
        <label>Kind<select name="kind" class="inline-input"><option value="bank" ${v('kind') === 'bank' ? 'selected' : ''}>Bank</option><option value="cash" ${v('kind') === 'cash' ? 'selected' : ''}>Cash</option></select></label>
        <label>Bank name<input name="bank" maxlength="60" value="${e(v('bank'))}" placeholder="Habib Bank"></label>
        <label>Branch<input name="branch" maxlength="60" value="${e(v('branch'))}" placeholder="Clifton"></label>
        <label>Account / IBAN / till<input name="reference" maxlength="40" value="${e(v('reference'))}" placeholder="PK00XXXX0000000000000000"></label>
        <label>Opening balance<input name="opening" inputmode="decimal" value="${e(v('opening', '0.00'))}"></label>
        <label>Status<select name="status" class="inline-input"><option ${v('status', 'Active') === 'Active' ? 'selected' : ''}>Active</option><option ${v('status') === 'Closed' ? 'selected' : ''}>Closed</option></select></label>
        <label class="wide">Notes<input name="notes" maxlength="120" value="${e(v('notes'))}" placeholder="Authorised signatories, cut-off, card machine"></label>
          ${ms('cb-projects', 'Allowed projects', PROJECTS.map((p) => [p.code, `${p.code} · ${p.name}`]), v('projects', []))}
          ${ms('cb-locations', 'Allowed locations', LOCATIONS.map((l) => [l.code, `${l.code} · ${l.name}`]), v('locations', []))}
        ${evidenceSection('cash', CASH_FILES[code || 'new'] || [])}
        ${customFieldInputs('Cash / bank sub-account', editingRow)}
        ${ledgerIllustration('Opening entry preview', (() => {
          const opening = round2(Number(v('opening', '0')) || 0);
          if (!opening) return [];
          return [{account: v('control', '101002'), party: v('name', 'Sub-account'), debit: opening, credit: 0}, {account: '301002', party: '', debit: 0, credit: opening}];
        })(), 'Only recorded when an opening balance is entered; the control head and the sub-account move together.')}
        <div class="related"><button class="button primary">${editingRow.code ? 'Save changes' : 'Add sub-account'}</button><button type="button" class="button" data-form-cancel>Cancel</button></div>
      </form>
      <div class="panel-body"><p class="form-note">The control head decides where the balance sits; the kind decides which journal lines may pick the sub-account. A bank control takes bank lines, a cash control takes cash lines, and the chosen projects and locations narrow it further.</p></div>
    </section>`;
  }

  function bindCashBank(rerender, notify, navigate) {
    const goBack = () => navigate({module: 'accounting', tab: 'cash'});
    document.querySelectorAll('[data-cash-page]').forEach((b) => b.addEventListener('click', () => { CASH_PAGE = Math.max(1, CASH_PAGE + (b.dataset.cashPage === 'next' ? 1 : -1)); rerender(); }));
    document.querySelector('[data-cash-reset]')?.addEventListener('click', () => {
      Object.assign(FILTERS.cash, {q: '', asof: '', kind: '', control: '', status: '', location: '', cf: {}});
      rerender();
    });
    document.querySelectorAll('[data-cash-sort]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.cashSort;
      FILTERS.cash.sort = {key, dir: FILTERS.cash.sort.key === key && FILTERS.cash.sort.dir === 'asc' ? 'desc' : 'asc'};
      rerender();
    }));
    let cashOpen = '';
    const closeCashMenus = (except) => {
      document.querySelectorAll('[data-cashp]').forEach((p) => { if (p !== except) p.hidden = true; });
      document.querySelectorAll('[data-cashf]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    };
    const openCashMenu = (key) => {
      const btn = document.querySelector(`[data-cashf="${key}"]`);
      const panel = document.querySelector(`[data-cashp="${key}"]`);
      if (!btn || !panel) return;
      closeCashMenus(panel);
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      const r = btn.getBoundingClientRect();
      panel.classList.add('col-filter-panel--fixed');
      const left = r.left > window.innerWidth / 2 ? r.right - 270 : r.left;
      panel.style.left = Math.round(Math.min(Math.max(8, left), window.innerWidth - 278)) + 'px';
      const top = Math.round(r.bottom + 4);
      panel.style.top = top + 'px';
      panel.style.maxHeight = Math.max(220, Math.min(380, window.innerHeight - top - 12)) + 'px';
      const search = panel.querySelector('.cash-filter-search');
      if (search) { search.value = ''; search.focus(); }
      cashOpen = key;
    };
    document.querySelectorAll('[data-cashf]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (cashOpen === b.dataset.cashf) { closeCashMenus(); cashOpen = ''; return; }
      openCashMenu(b.dataset.cashf);
    }));
    document.addEventListener('click', (ev) => {
      if (ev.target.closest('.col-filter-panel') || ev.target.closest('[data-cashf]')) return;
      closeCashMenus(); cashOpen = '';
    });
    document.querySelectorAll('[data-cashp]').forEach((panel) => {
      panel.addEventListener('click', (ev) => ev.stopPropagation());
      panel.querySelector('.cash-filter-search')?.addEventListener('input', (ev) => {
        const q = ev.target.value.toLowerCase();
        panel.querySelectorAll('.ms-row').forEach((row) => { row.hidden = q && !row.textContent.toLowerCase().includes(q); });
      });
      panel.querySelector('[data-cashall]')?.addEventListener('click', () => { panel.querySelectorAll('input[type=checkbox]').forEach((b) => { if (!b.closest('.ms-row').hidden) b.checked = true; }); });
      panel.querySelector('[data-cashnone]')?.addEventListener('click', () => { panel.querySelectorAll('input[type=checkbox]').forEach((b) => { b.checked = false; }); });
    });
    document.querySelectorAll('[data-cashapply]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.cashapply;
      const panel = document.querySelector(`[data-cashp="${key}"]`);
      FILTERS.cash.cf = {...(FILTERS.cash.cf || {}), [key]: [...panel.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.value)};
      closeCashMenus(); cashOpen = '';
      rerender();
    }));
    document.querySelectorAll('[data-cashtoggle]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.cashtoggle;
      FILTERS.cash.sort = {key, dir: FILTERS.cash.sort.key === key && FILTERS.cash.sort.dir === 'asc' ? 'desc' : 'asc'};
      closeCashMenus(); cashOpen = '';
      rerender();
    }));
    document.querySelectorAll('[data-cash-ledger]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      GL.parties = [b.dataset.cashLedger];
      GL.q = '';
      navigate({module: 'accounting', tab: 'ledger'});
    }));
    document.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
      const [type, code] = b.dataset.edit.split(':');
      if (type !== 'cash') return;
      navigate({module: 'accounting', tab: 'cash', mode: 'editor', code});
    }));
    const cashFileKey = document.querySelector('[data-cash-form] [name="editingCode"]')?.value || 'new';
    if (!CASH_FILES[cashFileKey]) CASH_FILES[cashFileKey] = [];
    bindEvidenceZone('cash', CASH_FILES[cashFileKey], rerender);
    document.querySelector('[data-cash-form] [data-form-cancel]')?.addEventListener('click', goBack);
    document.querySelector('[data-cash-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      if (!form.reportValidity()) return;
      const v2 = Object.fromEntries(new FormData(form));
      const editingCode = v2.editingCode || '';
      if (!editingCode && CASH_BANK.some((s) => s.code === v2.code || s.name.trim().toLowerCase() === v2.name.trim().toLowerCase())) { notify('That code or name already exists.'); return; }
      const [proj, loc] = form.querySelectorAll('.ms');
      const record = {code: v2.code, name: v2.name.trim(), kind: v2.kind, control: v2.control, reference: v2.reference || '', bank: v2.bank || '', branch: v2.branch || '', currency: v2.currency || CURRENCIES.primary, rate: Number(v2.rate) || 1, opening: round2(Number(v2.opening) || 0), status: v2.status || 'Active', notes: v2.notes || '', projects: picked(proj), locations: picked(loc), custom: readCustomFields(form, 'Cash / bank sub-account', editingCode ? (CASH_BANK.find((s) => s.code === editingCode)?.custom || {}) : {})};
      if (editingCode) {
        const target = CASH_BANK.find((s) => s.code === editingCode);
        if (target) Object.assign(target, record);
        notify('Sub-account updated for this session.');
      } else {
        CASH_BANK.push(record);
        notify('Sub-account added for this session. It is available in the journal and belongs to the chosen projects and locations.');
      }
      goBack();
    });
  }

  /* ------------------------------------------------------------ parties */
  function partyControl(type) { return type === 'customer' ? receivableControl() : payableControl(); }
  function nextPartyCode() {
    const nums = PARTIES.filter((p) => /^Party-\d+$/.test(p.code)).map((p) => Number(p.code.slice(6)) || 0);
    return 'Party-' + String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, '0');
  }
  function partyControlOptions(type) {
    return accounts().filter((a) => a.control === (type === 'customer' ? 'receivable' : 'payable'));
  }
  function postPartyOpening(party) {
    EXTRA_JOURNALS.splice(0, EXTRA_JOURNALS.length, ...EXTRA_JOURNALS.filter((d) => d.id !== 'OB-' + party.code));
    const opening = round2(Number(party.opening) || 0);
    if (opening <= 0) return;
    const control = party.control || partyControl(party.type);
    const debit = party.type === 'customer' ? control : '301002';
    const credit = party.type === 'customer' ? '301002' : control;
    EXTRA_JOURNALS.push({id: 'OB-' + party.code, date: '2026-07-01', subtype: 'Opening', project: '', location: 'HQ', party: party.name, partyType: party.type === 'customer' ? 'Customer' : 'Supplier', source: 'Opening balance', supplierRef: '', againstVoucher: '', lines: [
      {account: debit, debit: opening.toFixed(2), credit: '0.00', party: party.name, project: '', location: 'HQ', costCentre: ''},
      {account: credit, debit: '0.00', credit: opening.toFixed(2), party: '', project: '', location: 'HQ', costCentre: ''},
    ]});
  }
  function partyRows(asOf = '') {
    return PARTIES.map((p) => {
      const code = p.control || partyControl(p.type);
      let debit = 0, credit = 0, count = 0, current = 0;
      for (const d of postedDocs()) {
        if (d.party !== p.name) continue;
        for (const l of d.lines) if (l.account === code) {
          const move = p.type === 'customer' ? num(l.debit) - num(l.credit) : num(l.credit) - num(l.debit);
          current += move;
          if (!asOf || d.date <= asOf) { debit += num(l.debit); credit += num(l.credit); count++; }
        }
      }
      const balance = p.type === 'customer' ? round2(debit - credit) : round2(credit - debit);
      return {...p, balance, current: round2(current), postings: count};
    });
  }
  function partyStatement(p) {
    const code = partyControl(p.type);
    const lines = [];
    let run = 0;
    for (const d of postedDocs()) {
      if (d.party !== p.name) continue;
      for (const l of d.lines) {
        if (l.account !== code) continue;
        const dr = num(l.debit), cr = num(l.credit);
        run = round2(run + (p.type === 'customer' ? dr - cr : cr - dr));
        lines.push({date: d.date, id: d.id, source: d.source, dr, cr, balance: run});
      }
    }
    return lines.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  }
  function partyColValue(p, key) {
    const map = {code: p.code, name: p.name, type: p.type, group: p.group, terms: p.terms, limit: p.limit, balance: p.balance, status: p.status};
    return map[key] !== undefined ? map[key] : p[key];
  }
  function partyColValues(key) {
    const rows = partyRows(FILTERS.parties.asof || '');
    return [...new Set(rows.map((p) => String(partyColValue(p, key) ?? '')).filter((v) => v !== ''))].sort((a, b) => a.localeCompare(b, undefined, {numeric: true})).slice(0, 200);
  }
  function partyColLabel(key, v) {
    if (['limit', 'balance', 'terms'].includes(key)) return key === 'terms' ? v : money(Number(v) || 0);
    return v;
  }

  function partiesView() {
    const tab = PARTY_TAB === 'recon' ? 'recon' : 'register';
    const tabs = `<div class="tabs" role="tablist" aria-label="Party views"><button role="tab" aria-selected="${tab === 'register'}" data-party-tab="register">Register</button><button role="tab" aria-selected="${tab === 'recon'}" data-party-tab="recon">Reconciliation</button></div>`;
    if (tab === 'recon') return tabs + reconView('party');
    const f = FILTERS.parties;
    const pf = f;
    const asOf = f.asof || '';
    const all = partyRows(asOf).filter((p) => resourceAllowed(p.type === 'customer' ? 'customers' : 'suppliers', p.code));
    let rows = all.filter((p) => hit(f.q, p.code, p.name, p.group, p.contact, p.email, p.phone)
      && (!f.type || p.type === f.type) && (!f.status || p.status === f.status)
      && (!f.balance || (f.balance === 'debit' ? p.balance > 0 : f.balance === 'credit' ? p.balance < 0 : Math.abs(p.balance) < 0.01))
      && Object.entries(pf.cf || {}).every(([k, v]) => !v || !v.length || v.includes(String(partyColValue(p, k)))));
    rows = rows.slice().sort((a, b) => { const x = partyColValue(a, pf.sort.key), y = partyColValue(b, pf.sort.key); const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? '')); return pf.sort.dir === 'desc' ? -d : d; });
    const partyPages = Math.max(1, Math.ceil(rows.length / PARTY_PAGE_SIZE));
    const partyPage = Math.min(Math.max(1, PARTY_PAGE), partyPages);
    const partyStart = (partyPage - 1) * PARTY_PAGE_SIZE;
    const partyRowsPage = rows.slice(partyStart, partyStart + PARTY_PAGE_SIZE);
    const partyPager = `<div class="table-footer"><span>Showing ${rows.length ? partyStart + 1 : 0}–${Math.min(partyStart + PARTY_PAGE_SIZE, rows.length)} of ${rows.length} parties · page ${partyPage} of ${partyPages}</span><div class="related">${partyPage > 1 ? '<button type="button" class="button" data-party-page="prev">Previous</button>' : ''}${partyPage < partyPages ? '<button type="button" class="button" data-party-page="next">Next</button>' : ''}</div></div>`;
    const allPartyCols = [['code', 'Code'], ['name', 'Name'], ['type', 'Type'], ['group', 'Group'], ['terms', 'Terms'], ['limit', 'Limit'], ['balance', 'Balance'], ['status', 'Status']];
    const partyCols = allPartyCols.filter(([key]) => PARTY_BASE_COLUMNS.includes(key) || PARTY_VISIBLE.has(key));
    const partyCustom = customFieldColumns('Party');
    const partyBalanceIndex = Math.max(0, partyCols.findIndex(([key]) => key === 'balance'));
    const partyAfterBalance = Math.max(0, partyCols.length - partyBalanceIndex - 1);
    const partyCell = (p, key) => {
      if (key === 'code') return `<td class="mono col col-code">${e(p.code)}</td>`;
      if (key === 'name') return `<td class="col col-name">${e(p.name)}</td>`;
      if (key === 'type') return `<td class="col col-type">${e(p.type)}</td>`;
      if (key === 'group') return `<td class="col col-group">${e(p.group)}</td>`;
      if (key === 'terms') return `<td class="numeric col col-terms">${p.terms || '—'}</td>`;
      if (key === 'limit') return `<td class="numeric col col-limit">${p.limit ? money(p.limit) : '—'}</td>`;
      if (key === 'balance') return `<td class="numeric col col-balance">${money(p.balance)}${asOf ? `<small class="secondary">current ${money(p.current)}</small>` : ''}</td>`;
      if (key === 'status') return `<td class="col col-status">${badge(p.status, p.status === 'Active' ? 'good' : 'warn')}</td>`;
      return '<td></td>';
    };
    const receivable = round2(all.filter((p) => p.type === 'customer').reduce((n, p) => n + p.balance, 0));
    const payable = round2(all.filter((p) => p.type === 'supplier').reduce((n, p) => n + p.balance, 0));
    return tabs + `<form class="filterbar" data-filter="parties">
        ${filterInput('parties', f.q, 'Code, name, group, contact, email')}
        <label>Balances as at<input type="date" name="asof" value="${e(asOf)}" max="2026-12-31"></label>
        <button class="button" type="button" data-filter-reset="parties">Reset to current</button>
      </form>
      <section class="panel">
        <div class="panel-head"><h2>Parties</h2><div class="related"><span class="badge">${rows.length} of ${all.length} records</span><span class="badge">${asOf ? `balances as at ${e(asOf)}` : 'current balances'}</span><details class="form-menu"><summary class="button">Columns</summary><div class="menu check-menu">${PARTY_OPTIONAL_COLUMNS.map(([key, label]) => `<label class="menu-check"><input type="checkbox" data-party-col="${key}" ${PARTY_VISIBLE.has(key) ? 'checked' : ''}> ${label}</label>`).join('')}</div></details><button class="button" data-export-table>Export CSV</button></div></div>
        <div class="table-scroll" data-hscroll><table>
          <thead><tr>${partyCols.map(([key,label]) => {
            const sel = (pf.cf && pf.cf[key]) || [];
            return `<th class="col col-${key} ${['terms','limit','balance'].includes(key) ? 'numeric' : ''}"><div class="th-flex"><button class="sortable" data-party-sort="${key}" aria-sort="${pf.sort.key === key ? (pf.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">${label}<span class="sort-mark">${pf.sort.key === key ? (pf.sort.dir === 'asc' ? '▲' : '▼') : ''}</span></button><button type="button" class="col-filter-btn" data-partf="${key}" aria-label="Filter ${label}" aria-expanded="false">${icon('chevron')}${sel.length ? `<b>${sel.length}</b>` : ''}</button></div>
              <div class="col-filter-panel" data-partp="${key}" hidden><div class="gl-sortrow"><span class="gl-sortlabel">Sort</span><button type="button" class="sort-toggle ${pf.sort.key === key ? 'active' : ''}" data-parttoggle="${key}">${pf.sort.key === key ? (pf.sort.dir === 'asc' ? '↑' : '↓') : '↕'}</button></div>
              <div class="ms-searchrow"><input class="ms-search party-filter-search" type="search" placeholder="Search values" aria-label="Search values"></div>
              <div class="ms-head"><button type="button" class="text-button" data-partall="${key}">Select all</button><span class="ms-count">${partyColValues(key).length}</span><button type="button" class="text-button" data-partnone="${key}">Clear</button></div>
              <div class="ms-list">${partyColValues(key).map((v) => `<label class="ms-row"><input class="check" type="checkbox" value="${e(v)}" ${sel.includes(v) ? 'checked' : ''}><span>${e(partyColLabel(key, v))}</span></label>`).join('') || '<div class="ms-empty">No values</div>'}</div>
              <div class="gl-applyrow"><button type="button" class="button primary" data-partapply="${key}">Apply filter</button></div></div></th>`;
          }).join('')}${partyCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}<th>Ledger</th></tr></thead>
          <tbody>${partyRowsPage.map((p) => `<tr class="row-link" data-edit="party:${e(p.code)}">${partyCols.map(([key]) => partyCell(p, key)).join('')}${partyCustom.map(({field}) => `<td>${customFieldCell(p, field)}</td>`).join('')}<td><button class="text-button" data-party-ledger="${e(p.name)}">Open</button></td></tr>`).join('') || `<tr><td colspan="${partyCols.length + partyCustom.length + 1}">No parties match these filters.</td></tr>`}</tbody>
          <tfoot><tr><td colspan="${partyBalanceIndex}">Totals shown · receivables ${money(receivable)} · payables ${money(payable)}</td><td class="numeric">${money(round2(rows.reduce((n, p) => n + p.balance, 0)))}</td><td colspan="${partyAfterBalance + partyCustom.length}"></td><td></td></tr></tfoot>
        </table></div>
        ${partyPager}<div class="table-footer">Balance is the party's position on its control account, read at the chosen date or today. <strong>Open</strong> leads to the general ledger with that party already filtered, so you can set the dates yourself. Click the row to edit the party.</div>
      </section>`;
  }

  function partyEditor(code) {
    const editingRow = code ? (PARTIES.find((p) => p.code === code) || {}) : {};
    const v = (key, fallback = '') => (editingRow[key] !== undefined ? editingRow[key] : fallback);
    return `<section class="panel">
      <div class="panel-head"><h2>${editingRow.code ? e(editingRow.name) : 'New party'}</h2><span class="badge">${editingRow.code ? `Editing ${e(editingRow.code)}` : 'Access is set here'}</span></div>
      <form data-party-form data-form-def="Party" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(editingRow.code || '')}">
        <label>Party no. (system)<input name="code" required value="${e(v('code', nextPartyCode()))}" readonly></label>
        <label>Name<input name="name" required maxlength="70" value="${e(v('name'))}" placeholder="New customer"></label>
        <label>Type<select name="type" class="inline-input"><option value="customer" ${v('type') !== 'supplier' ? 'selected' : ''}>Customer</option><option value="supplier" ${v('type') === 'supplier' ? 'selected' : ''}>Supplier</option></select></label>
        <label>Group<select name="group" class="inline-input">${PARTY_GROUPS.map((g) => `<option value="${e(g.name)}" ${g.name === v('group') ? 'selected' : ''}>${e(g.name)}</option>`).join('')}</select></label>
        <label>Contact person<input name="contact" maxlength="50" value="${e(v('contact'))}" placeholder="Finance manager"></label>
        <label>Phone<input name="phone" maxlength="30" value="${e(v('phone'))}" placeholder="+92 300 0000000"></label>
        <label>Email<input name="email" type="email" maxlength="70" value="${e(v('email'))}" placeholder="accounts@customer.pk"></label>
        <label>Control account<select name="control" class="inline-input">${partyControlOptions(v('type', 'customer')).map((a) => `<option value="${a.code}" ${a.code === v('control', partyControl(v('type', 'customer'))) ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></label>
        <label>Payment terms (days)<input name="terms" type="number" min="0" max="365" value="${e(v('terms', ''))}" placeholder="Optional"><small class="secondary">Optional, especially for suppliers.</small></label>
        <label>Credit limit<input name="limit" inputmode="decimal" value="${e(v('limit', ''))}" placeholder="Optional"><small class="secondary">Change it here when an invoice raises the exposure; the change is logged.</small></label>
        <label>Opening balance<input name="opening" inputmode="decimal" value="${e(v('opening', '0.00'))}"></label>
        <label>Tax identity<input name="taxId" maxlength="30" value="${e(v('taxId'))}" placeholder="NTN-"></label>
        <label>Status<select name="status" class="inline-input"><option ${v('status', 'Active') === 'Active' ? 'selected' : ''}>Active</option><option ${v('status') === 'Hold' ? 'selected' : ''}>Hold</option><option ${v('status') === 'Blocked' ? 'selected' : ''}>Blocked</option></select></label>
        <label>Billing address<input name="address" maxlength="90" value="${e(v('address'))}" placeholder="Street, city"></label>
        <label>Bank name<input name="bankName" maxlength="60" value="${e(v('bankName'))}" placeholder="Party bank name"></label>
        <label>Bank account / IBAN<input name="bankAccount" maxlength="40" value="${e(v('bankAccount'))}"></label>
        <label class="wide">Notes<input name="notes" maxlength="120" value="${e(v('notes'))}" placeholder="Delivery instructions, special terms"></label>
        ${ms('party-projects', 'Allowed projects', PROJECTS.map((p) => [p.code, `${p.code} · ${p.name}`]), v('projects', []))}
        ${ms('party-locations', 'Allowed locations', LOCATIONS.map((l) => [l.code, `${l.code} · ${l.name}`]), v('locations', []))}
        ${evidenceSection('party', PARTY_FILES[code || 'new'] || [])}
        ${customFieldInputs('Party', editingRow)}
        ${ledgerIllustration('Opening entry preview', (() => {
          const opening = round2(Number(v('opening', '0')) || 0);
          if (!opening) return [];
          const control = v('control', partyControl(v('type', 'customer')));
          return v('type', 'customer') === 'customer'
            ? [{account: control, party: v('name', 'Party'), debit: opening, credit: 0}, {account: '301002', party: '', debit: 0, credit: opening}]
            : [{account: '301002', party: '', debit: opening, credit: 0}, {account: control, party: v('name', 'Party'), debit: 0, credit: opening}];
        })(), 'Only recorded when an opening balance is entered; it posts at the business start against 301002 Opening balance equity.')}
        <div class="related"><button class="button primary">${editingRow.code ? 'Save changes' : 'Add party'}</button><button type="button" class="button" data-form-cancel>Cancel</button></div>
      </form>
      <div class="panel-body"><p class="form-note">A customer or supplier is a sub-account of its control account. The journal only offers a party where its account kind and its allowed projects and locations agree.</p>
        ${code && PARTY_CHANGES.some((c) => c.party === (PARTIES.find((p) => p.code === code) || {}).name) ? `<div class="section-title">Recent policy changes</div><ul class="contract-list">${PARTY_CHANGES.filter((c) => c.party === (PARTIES.find((p) => p.code === code) || {}).name).slice(-5).reverse().map((c) => `<li>${e(c.field)}: ${e(String(c.from))} → ${e(String(c.to))} <small class="secondary">${c.at} · ${e(c.by)}</small></li>`).join('')}</ul>` : ''}
      </div>
    </section>`;
  }

  function bindParties(rerender, notify, navigate) {
    const goBack = () => navigate({module: 'accounting', tab: 'parties'});
    document.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
      const [type, code] = b.dataset.edit.split(':');
      if (type !== 'party') return;
      navigate({module: 'accounting', tab: 'parties', mode: 'editor', code});
    }));
    document.querySelectorAll('[data-party-ledger]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      GL.parties = [b.dataset.partyLedger];
      GL.q = '';
      navigate({module: 'accounting', tab: 'ledger'});
    }));
    document.querySelector('[data-party-form] [data-form-cancel]')?.addEventListener('click', goBack);
    document.querySelectorAll('[data-party-page]').forEach((b) => b.addEventListener('click', () => { PARTY_PAGE = Math.max(1, PARTY_PAGE + (b.dataset.partyPage === 'next' ? 1 : -1)); rerender(); }));
    document.querySelectorAll('[data-party-col]').forEach((input) => input.addEventListener('change', () => { if (input.checked) PARTY_VISIBLE.add(input.dataset.partyCol); else PARTY_VISIBLE.delete(input.dataset.partyCol); rerender(); }));
    document.querySelectorAll('[data-party-sort]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.partySort;
      FILTERS.parties.sort = {key, dir: FILTERS.parties.sort.key === key && FILTERS.parties.sort.dir === 'asc' ? 'desc' : 'asc'};
      rerender();
    }));
    let partyOpen = '';
    const closePartyMenus = (except) => {
      document.querySelectorAll('[data-partp]').forEach((p) => { if (p !== except) p.hidden = true; });
      document.querySelectorAll('[data-partf]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    };
    const openPartyMenu = (key) => {
      const btn = document.querySelector(`[data-partf="${key}"]`);
      const panel = document.querySelector(`[data-partp="${key}"]`);
      if (!btn || !panel) return;
      closePartyMenus(panel);
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      const r = btn.getBoundingClientRect();
      panel.classList.add('col-filter-panel--fixed');
      const left = r.left > window.innerWidth / 2 ? r.right - 270 : r.left;
      panel.style.left = Math.round(Math.min(Math.max(8, left), window.innerWidth - 278)) + 'px';
      const top = Math.round(r.bottom + 4);
      panel.style.top = top + 'px';
      panel.style.maxHeight = Math.max(220, Math.min(380, window.innerHeight - top - 12)) + 'px';
      const search = panel.querySelector('.party-filter-search');
      if (search) { search.value = ''; search.focus(); }
      partyOpen = key;
    };
    document.querySelectorAll('[data-partf]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (partyOpen === b.dataset.partf) { closePartyMenus(); partyOpen = ''; return; }
      openPartyMenu(b.dataset.partf);
    }));
    document.addEventListener('click', (ev) => {
      if (ev.target.closest('.col-filter-panel') || ev.target.closest('[data-partf]')) return;
      closePartyMenus(); partyOpen = '';
    });
    document.querySelectorAll('[data-partp]').forEach((panel) => {
      panel.addEventListener('click', (ev) => ev.stopPropagation());
      panel.querySelector('.party-filter-search')?.addEventListener('input', (ev) => {
        const q = ev.target.value.toLowerCase();
        panel.querySelectorAll('.ms-row').forEach((row) => { row.hidden = q && !row.textContent.toLowerCase().includes(q); });
      });
      panel.querySelector('[data-partall]')?.addEventListener('click', () => { panel.querySelectorAll('input[type=checkbox]').forEach((b) => { if (!b.closest('.ms-row').hidden) b.checked = true; }); });
      panel.querySelector('[data-partnone]')?.addEventListener('click', () => { panel.querySelectorAll('input[type=checkbox]').forEach((b) => { b.checked = false; }); });
    });
    document.querySelectorAll('[data-partapply]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.partapply;
      const panel = document.querySelector(`[data-partp="${key}"]`);
      FILTERS.parties.cf = {...(FILTERS.parties.cf || {}), [key]: [...panel.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.value)};
      closePartyMenus(); partyOpen = '';
      rerender();
    }));
    document.querySelectorAll('[data-parttoggle]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.parttoggle;
      FILTERS.parties.sort = {key, dir: FILTERS.parties.sort.key === key && FILTERS.parties.sort.dir === 'asc' ? 'desc' : 'asc'};
      closePartyMenus(); partyOpen = '';
      rerender();
    }));

    const partyFileKey = document.querySelector('[data-party-form] [name="editingCode"]')?.value || 'new';
    if (!PARTY_FILES[partyFileKey]) PARTY_FILES[partyFileKey] = [];
    bindEvidenceZone('party', PARTY_FILES[partyFileKey], rerender);
    document.querySelector('[data-party-form] [name="type"]')?.addEventListener('change', (ev) => {
      const control = document.querySelector('[data-party-form] [name="control"]');
      if (!control) return;
      const type = ev.target.value;
      const fallback = partyControl(type);
      control.innerHTML = partyControlOptions(type).map((a) => `<option value="${a.code}" ${a.code === fallback ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('');
      control.dispatchEvent(new Event('change', {bubbles: true}));
    });
    document.querySelector('[data-party-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      if (!form.reportValidity()) return;
      const v2 = Object.fromEntries(new FormData(form));
      const editingCode = v2.editingCode || '';
      if (!editingCode && PARTIES.some((p) => p.code === v2.code || p.name.trim().toLowerCase() === v2.name.trim().toLowerCase())) { notify('That code or name already exists.'); return; }
      const [proj, loc] = form.querySelectorAll('.ms');
      const record = {code: v2.code, name: v2.name.trim(), type: v2.type, group: v2.group || 'General', control: v2.control || partyControl(v2.type), terms: Number(v2.terms) || 0, limit: round2(Number(v2.limit) || 0), opening: round2(Number(v2.opening) || 0), status: v2.status || 'Active', taxId: v2.taxId || '', contact: v2.contact || '', phone: v2.phone || '', email: v2.email || '', address: v2.address || '', bankName: v2.bankName || '', bankAccount: v2.bankAccount || '', currency: CURRENCIES.primary, notes: v2.notes || '', projects: picked(proj), locations: picked(loc), custom: readCustomFields(form, 'Party', editingCode ? (PARTIES.find((p) => p.code === editingCode)?.custom || {}) : {})};
      if (editingCode) {
        const target = PARTIES.find((p) => p.code === editingCode);
        if (target) {
          ['control', 'terms', 'limit'].forEach((field) => {
            if (String(target[field]) !== String(record[field])) PARTY_CHANGES.push({party: target.name, field, from: target[field], to: record[field], at: '2026-11-25', by: 'A. Rehman'});
          });
          Object.assign(target, record);
        }
        notify('Party updated for this session. Policy changes are logged.');
      } else {
        PARTIES.push(record);
        notify('Party added for this session. It is available in the journal and in payments.');
      }
      postPartyOpening(record);
      goBack();
    });
  }

  /* ----------------------------------------------------------- payments */
  function nextDocNumber(key, date) {
    const n = NUMBERING[key] || {prefix: key === 'receipt' ? 'RCPT' : 'PAY', next: 1, padding: 4};
    const fallback = new Date('2026-11-30T00:00:00');
    const d = date ? new Date(date + 'T00:00:00') : fallback;
    const when = Number.isNaN(d.getTime()) ? fallback : d;
    const mm = String(when.getMonth() + 1).padStart(2, '0');
    return `${n.prefix}-${mm}-${when.getFullYear()}-${String(n.next).padStart(n.padding || 4, '0')}`;
  }
  function nextInvoiceNumber(kind) {
    const n = NUMBERING[kind];
    const id = `${n.prefix}${String(n.next).padStart(n.padding || 4, '0')}`;
    n.next = (n.next || 1) + 1;
    return id;
  }
  function openItems(party) {
    if (!party) return [];
    const kind = party.type === 'customer' ? 'sales' : 'purchase';
    return invoiceRows(kind)
      .filter((r) => r.party === party.name && (r.state || 'posted') === 'posted' && r.balance > 0.005)
      .map((r) => ({id: r.id, date: r.date, total: round2(r.netDue ?? r.gross), paid: round2(Math.min(r.paid || 0, r.netDue ?? r.gross)), outstanding: round2(r.balance), state: r.state || 'posted'}))
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  }
  function paymentRows() {
    const isReceipt = (d) => d.lines.some((l) => ['101002', '101001', '101003'].includes(l.account) && num(l.debit) > 0);
    const fromFixture = fixture(getCompany()).filter((d) => d.docType === 'receipt' || d.docType === 'payment').map((d) => {
      const bank = d.lines.find((l) => ['101002', '101001', '101003'].includes(l.account));
      const amount = round2(Math.abs(num(bank ? bank.debit : 0) - num(bank ? bank.credit : 0)));
      const account = bank ? bank.party || '' : '';
      const allocations = (d.allocations || []).map((a) => ({id: a.documentId, documentId: a.documentId, docType: a.docType || '', amount: Number(a.amount) || 0, method: 'bank', account}));
      const against = allocations.map((a) => a.id).join(', ') || 'Advance / on account';
      return {id: d.id, docType: d.docType, date: d.date, party: d.party, account, amount, withheld: 0, net: amount, direction: d.docType === 'receipt' ? 'receive' : 'pay', method: 'Bank transfer', against, advanced: round2(amount - allocations.reduce((n, a) => n + a.amount, 0)), allocations, notes: d.narrative || '', tenders: [{method: 'bank', account, reference: allocations[0]?.id || '', amount}], session: false};
    });
    return visiblePayments(PAYMENTS).concat(fromFixture).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }
  function payColValue(r, key) {
    const custom = key.startsWith('custom_') ? customFieldByKey(key) : null;
    if (custom) return customFieldValue(r, custom);
    if (key === 'type') return r.direction === 'receive' ? 'receipt' : 'payment';
    if (key === 'state') return r.state === 'cancelled' ? 'Cancelled' : r.session ? 'Session' : 'Posted';
    if (key === 'method') return (r.tenders && r.tenders.length > 1) ? `${r.tenders.length} methods` : (r.method || '—');
    if (key === 'withheld') return round2(Number(r.withheld) || 0);
    if (key === 'net') return round2(Number(r.net ?? r.amount) || 0);
    if (key === 'amount') return round2(Number(r.amount) || 0);
    if (key === 'against') return r.against || 'Advance / on account';
    if (key === 'account') return r.account || '—';
    return r[key] ?? '';
  }
  function payColValues(key) {
    return [...new Set(paymentRows().map((r) => String(payColValue(r, key))))].sort((a, b) => a.localeCompare(b, undefined, {numeric: true})).slice(0, 200);
  }
  function payColLabel(key, v) {
    if (['amount', 'withheld', 'net'].includes(key)) return money(Number(v) || 0);
    if (key === 'type') return v === 'receive' ? 'Receipt' : 'Payment';
    return v;
  }
  function paymentsView() {
    const all = paymentRows();
    const f = FILTERS.payments;
    const paymentCustom = customFieldColumns('Receipt / payment');
    const cols = [['date', 'Date'], ['id', 'Number'], ['type', 'Type'], ['party', 'Party'], ['method', 'Method'], ['account', 'Cash / bank'], ['against', 'Settled'], ['amount', 'Amount', 'numeric'], ['state', 'State'], ...paymentCustom.map(({key, label}) => [key, label])];
    let rows = all.filter((r) => hit(f.q, r.id, r.party, r.account, r.against, r.reference)
      && (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to)
      && Object.entries(f.cf || {}).every(([k, v]) => !v || !v.length || v.includes(String(payColValue(r, k)))));
    rows = rows.slice().sort((a, b) => {
      const x = payColValue(a, f.sort.key), y = payColValue(b, f.sort.key);
      const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, {numeric: true});
      return f.sort.dir === 'desc' ? -d : d;
    });
    const payPages = Math.max(1, Math.ceil(rows.length / PAY_PAGE_SIZE));
    const payPage = Math.min(Math.max(1, PAY_PAGE), payPages);
    const payStart = (payPage - 1) * PAY_PAGE_SIZE;
    const payRows = rows.slice(payStart, payStart + PAY_PAGE_SIZE);
    const payPager = `<div class="table-footer"><span>Showing ${rows.length ? payStart + 1 : 0}–${Math.min(payStart + PAY_PAGE_SIZE, rows.length)} of ${rows.length} payments · page ${payPage} of ${payPages}</span><div class="related">${payPage > 1 ? '<button type="button" class="button" data-pay-page="prev">Previous</button>' : ''}${payPage < payPages ? '<button type="button" class="button" data-pay-page="next">Next</button>' : ''}</div></div>`;
    const cells = {
      date: (r) => `<td class="col col-date">${e(r.date)}</td>`,
      id: (r) => `<td class="col col-id mono">${e(r.id)}</td>`,
      type: (r) => `<td class="col col-type">${badge(r.direction === 'receive' ? 'receipt' : 'payment', r.direction === 'receive' ? 'good' : '')}</td>`,
      party: (r) => `<td class="col col-party">${e(r.party)}</td>`,
      method: (r) => `<td class="col col-method">${e(payColValue(r, 'method'))}</td>`,
      account: (r) => `<td class="col col-account" title="${e(payColValue(r, 'account'))}">${e(payColValue(r, 'account'))}</td>`,
      against: (r) => `<td class="col col-against" title="${e(payColValue(r, 'against'))}">${e(payColValue(r, 'against'))}</td>`,
      amount: (r) => `<td class="col col-amount numeric">${money(r.amount)}</td>`,
      state: (r) => `<td class="col col-state">${r.state === 'cancelled' ? badge('Cancelled', 'warn') : r.session ? badge('Session', 'plum') : badge('Posted', 'good')}</td>`,
    };
    paymentCustom.forEach(({key, field}) => { cells[key] = (r) => `<td class="col col-custom">${customFieldCell(r, field)}</td>`; });
    return `<form class="filterbar" data-filter="payments" data-pay-filter>
        ${filterInput('payments', f.q, 'Reference, party, account, document')}
        <label>From<input type="date" name="from" value="${e(f.from || '')}"></label>
        <label>To<input type="date" name="to" value="${e(f.to || '')}"></label>
        <button class="button" type="button" data-pay-reset>Reset</button>
      </form>
      <section class="panel">
        <div class="panel-head"><h2>Payments and receipts</h2><div class="related"><span class="badge">${rows.length} of ${all.length} documents</span><button class="button" data-export-table>Export CSV</button></div></div>
        <div class="table-scroll" data-hscroll><table class="pay-register inv-register">
          <thead><tr>${cols.map(([key, label, cls]) => {
            const sel = (f.cf && f.cf[key]) || [];
            return `<th class="col col-${key} ${cls || ''}"><div class="th-flex"><button class="sortable" data-pay-sort="${key}" aria-sort="${f.sort.key === key ? (f.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">${label}<span class="sort-mark">${f.sort.key === key ? (f.sort.dir === 'asc' ? '▲' : '▼') : ''}</span></button><button type="button" class="col-filter-btn" data-payf="${key}" aria-label="Filter ${e(label)}" aria-expanded="false">${icon('chevron')}${sel.length ? `<b>${sel.length}</b>` : ''}</button></div>
              <div class="col-filter-panel" data-payp="${key}" hidden><div class="gl-sortrow"><span class="gl-sortlabel">Sort</span><button type="button" class="sort-toggle ${f.sort.key === key ? 'active' : ''}" data-paytoggle="${key}">${f.sort.key === key ? (f.sort.dir === 'asc' ? '↑' : '↓') : '↕'}</button></div>
              <div class="ms-searchrow"><input class="ms-search pay-filter-search" type="search" placeholder="Search values" aria-label="Search values"></div>
              <div class="ms-head"><button type="button" class="text-button" data-payall="${key}">Select all</button><span class="ms-count">${payColValues(key).length}</span><button type="button" class="text-button" data-paynone="${key}">Clear</button></div>
              <div class="ms-list">${payColValues(key).map((v) => `<label class="ms-row"><input class="check" type="checkbox" value="${e(v)}" ${sel.includes(v) ? 'checked' : ''}><span>${e(payColLabel(key, v))}</span></label>`).join('') || '<div class="ms-empty">No values</div>'}</div>
              <div class="gl-applyrow"><button type="button" class="button primary" data-payapply="${key}">Apply filter</button></div></div></th>`;
          }).join('')}</tr></thead>
          <tbody>${payRows.map((r) => `<tr class="row-link" data-pay-open="${e(r.id)}">${cols.map(([key]) => cells[key](r)).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}">No payments match these filters.</td></tr>`}</tbody>
          <tfoot><tr><td colspan="7">Total shown · ${rows.length} of ${all.length}</td><td class="numeric">${money(round2(rows.reduce((n, r) => n + r.amount, 0)))}</td><td colspan="${paymentCustom.length + 1}"></td></tr></tfoot>
        </table></div>
        <div class="table-footer">A receipt brings money in, a payment sends it out. The document may use more than one method — bank, cash or an existing advance — and the total is allocated across the party's open invoices, oldest first. Anything left is an advance.</div>${payPager}
      </section>`;
  }

  function paymentEntryLines(direction, party, lines) {
    const isReceipt = direction === 'receive';
    const byAccount = {};
    (lines || []).forEach((l) => {
      if (!l.account || !Number(l.amount)) return;
      const sub = CASH_BANK.find((c) => c.name === l.account);
      const code = sub ? sub.control : l.account;
      const partyName = sub ? sub.name : '';
      const key = code + '|' + partyName;
      if (!byAccount[key]) byAccount[key] = {code, party: partyName, amount: 0};
      byAccount[key].amount = round2(byAccount[key].amount + Number(l.amount));
    });
    const out = [];
    const total = round2(Object.values(byAccount).reduce((n, x) => n + x.amount, 0));
    if (total <= 0) return out;
    if (isReceipt) {
      Object.values(byAccount).forEach((x) => out.push({account: x.code, party: x.party, debit: x.amount, credit: 0}));
      out.push({account: accountSetting('sales', 'receivableControl', '102001'), party, debit: 0, credit: total});
    } else {
      out.push({account: accountSetting('purchases', 'payableControl', '201001'), party, debit: total, credit: 0});
      Object.values(byAccount).forEach((x) => out.push({account: x.code, party: x.party, debit: 0, credit: x.amount}));
    }
    return out;
  }
  function paymentRecord(code) {
    const p = paymentRows().find((r) => r.id === code);
    if (!p) return `<section class="panel"><div class="panel-body"><p>That document is not in this register.</p><div class="related"><button type="button" class="button" data-pay-close>Back to register</button></div></div></section>`;
    const cancelled = p.state === 'cancelled';
    const methodName = (m) => ({bank: 'Bank transfer', cash: 'Cash'}[m] || m || '—');
    return `<section class="panel">
      <div class="panel-head"><h2>${e(p.id)}</h2><div class="related">${badge(p.direction === 'receive' ? 'receipt' : 'payment', p.direction === 'receive' ? 'good' : '')}${cancelled ? badge('Cancelled', 'warn') : p.session ? badge('Session', 'plum') : badge('Posted', 'good')}</div></div>
      <div class="panel-body"><div class="record-summary"><div><small>Party</small>${e(p.party)}</div><div><small>Date</small>${e(p.date)}</div><div><small>Amount</small>${money(p.amount)}</div><div><small>Method</small>${e(p.method || '—')}</div></div>
        ${p.notes ? `<p class="form-note">${e(p.notes)}</p>` : ''}${customFieldSummary('Receipt / payment', p)}
      </div>
      <div class="table-scroll"><table><thead><tr><th>Document</th><th>Method</th><th>Cash / bank</th><th class="numeric">Amount set off</th></tr></thead><tbody>
        ${(p.allocations || []).map((a) => `<tr><td><button type="button" class="text-button mono" data-pay-doc="${e(a.id)}">${e(a.id)}</button></td><td>${e(methodName(a.method))}</td><td>${e(a.account || '—')}</td><td class="numeric">${money(a.amount)}</td></tr>`).join('') || '<tr><td colspan="4">This sample document does not carry allocation rows.</td></tr>'}
      </tbody></table></div>
      <div class="panel-body"><div class="related">
        ${p.session && !cancelled ? '<button type="button" class="button" data-pay-cancel-rec>Cancel record</button>' : ''}${p.session && cancelled && !p.deleted ? '<button type="button" class="button" data-pay-delete-rec>Delete record</button>' : ''}
        <button type="button" class="button" data-pay-print>Print voucher</button>
        <button type="button" class="button" data-pay-close>Close</button>
      </div><p class="form-note">This is the separate ${p.direction === 'receive' ? 'receipt' : 'payment'} voucher; the invoice or bill stays its own document. A cancelled record stays in the register and loses its effect; a deleted session record is removed. Fixture documents are read-only.</p></div>
    </section>`;
  }
  function paymentEditor(code) {
    if (code) return paymentRecord(code);
    const isReceipt = PAY_FORM.direction === 'receive';
    const parties = PARTIES.filter((p) => (isReceipt ? p.type === 'customer' : p.type === 'supplier') && resourceAllowed(isReceipt ? 'customers' : 'suppliers', p.code));
    const party = PARTIES.find((p) => p.name === PAY_FORM.party);
    const items = party ? openItems(party) : [];
    const total = round2(PAY_FORM.lines.reduce((n, l) => n + (Number(l.amount) || 0), 0));
    const outstanding = round2(items.reduce((n, x) => n + x.outstanding, 0));
    const methodOptions = [['bank', 'Bank transfer'], ['cash', 'Cash']];
    const lineHtml = (l, i) => {
      const item = items.find((x) => x.id === l.doc);
      const accounts = CASH_BANK.filter((c) => (l.method === 'cash' ? c.kind === 'cash' : c.kind === 'bank') && resourceAllowed('cashBank', c.code));
      return `<tr data-pay-line="${i}">
        <td><select data-line-field="doc" class="inline-input"><option value="">Choose document</option>${items.map((x) => `<option value="${e(x.id)}" ${x.id === l.doc ? 'selected' : ''} >${e(x.id)} · ${e(x.date)} · ${money(x.outstanding)} due</option>`).join('')}</select></td>
        <td><select data-line-field="method" class="inline-input">${methodOptions.map(([k, label]) => `<option value="${k}" ${l.method === k ? 'selected' : ''}>${label}</option>`).join('')}</select></td>
        <td><select data-line-field="account" class="inline-input"><option value="">Choose sub-account</option>${accounts.map((c) => `<option value="${e(c.name)}" ${c.name === l.account ? 'selected' : ''}>${e(c.name)} · ${e(c.control)}</option>`).join('')}</select></td>
        <td class="numeric" data-line-outstanding>${item ? money(item.outstanding) : '—'}</td>
        <td><input class="numeric" data-line-field="amount" value="${e(l.amount)}" inputmode="decimal" placeholder="0.00" aria-label="Amount set off"></td>
        <td><button type="button" class="text-button" data-pay-line-remove="${i}" ${PAY_FORM.lines.length === 1 ? 'disabled' : ''}>Remove</button></td>
      </tr>`;
    };
    return `<section class="panel">
      <div class="panel-head"><h2>${isReceipt ? 'New receipt' : 'New payment'}</h2><span class="badge">${nextDocNumber(isReceipt ? 'receipt' : 'payment', PAY_FORM.date)}</span></div>
      <form data-pay-form data-form-def="Receipt / payment">
        <div class="panel-body form-grid">
          <label>Type<select name="direction" class="inline-input"><option value="receive" ${isReceipt ? 'selected' : ''}>Receipt — money in</option><option value="pay" ${!isReceipt ? 'selected' : ''}>Payment — money out</option></select></label>
          <label>Party<select name="party" class="inline-input" required><option value="">Choose a party</option>${parties.map((p) => `<option value="${e(p.name)}" ${p.name === PAY_FORM.party ? 'selected' : ''}>${e(p.name)} · ${e(p.code)}</option>`).join('')}</select></label>
          <label>Date<input name="date" type="date" value="${e(PAY_FORM.date || '2026-11-30')}" required></label>
          <label>Party outstanding<input readonly value="${party ? money(outstanding) : 'Choose a party first'}"></label>
          <label class="wide">Notes<input name="notes" maxlength="100" value="${e(PAY_FORM.notes || '')}" placeholder="What this money is for"></label>
          ${customFieldInputs('Receipt / payment', PAY_FORM)}
        </div>
        <div class="panel-body">
          <div class="section-title">Documents settled${party ? ` · ${money(outstanding)} outstanding for ${e(party.name)}` : ''}</div>
          <div class="table-scroll"><table class="invoice-lines pay-lines">
            <thead><tr><th>Invoice or bill</th><th>Method</th><th>Cash / bank sub-account</th><th class="numeric">Outstanding</th><th class="numeric">Amount set off</th><th></th></tr></thead>
            <tbody>${PAY_FORM.lines.map(lineHtml).join('')}</tbody>
            <tfoot><tr><td colspan="4">Total set off</td><td class="numeric" data-pay-total>${money(total)}</td><td></td></tr></tfoot>
          </table></div>
          <div class="related"><button type="button" class="button" data-pay-add>Add document row</button></div>
          <p class="form-note">Each row settles the receivable or payable the invoice created, not its gross total — tax sits in its own control account. A row may be part-paid, and one payment can settle several documents.</p>
        </div>
        <div class="panel-body form-grid">${evidenceSection('payment', PAY_FILES)}${ledgerIllustration(isReceipt ? 'Illustrative entry on save' : 'Illustrative entry on save', paymentEntryLines(PAY_FORM.direction, PAY_FORM.party, PAY_FORM.lines), isReceipt ? 'Money received debits the cash or bank sub-account and credits the party receivable.' : 'Money paid debits the party payable and credits the cash or bank sub-account.')}</div>
        <div class="panel-body"><div class="related"><button class="button primary">Save for this session</button><button type="button" class="button" data-form-cancel>Cancel</button></div>
          <p class="form-note">Posted journals are immutable; use a linked reversal for corrections.</p></div>
      </form>
    </section>`;
  }

  function capturePay(form) {
    const v = Object.fromEntries(new FormData(form));
    const lines = [...document.querySelectorAll('[data-pay-line]')].map((tr) => ({
      doc: tr.querySelector('[data-line-field="doc"]')?.value || '',
      method: tr.querySelector('[data-line-field="method"]')?.value || 'bank',
      account: tr.querySelector('[data-line-field="account"]')?.value || '',
      amount: tr.querySelector('[data-line-field="amount"]')?.value || '',
    }));
    const custom = readCustomFields(form, 'Receipt / payment', PAY_FORM.custom || {});
    PAY_FORM = {direction: v.direction, party: v.party, date: v.date, notes: v.notes || '', lines, custom};
    return {...v, lines, custom};
  }
  function bindPayments(rerender, notify, navigate) {
    const goBack = () => navigate({module: 'accounting', tab: 'payments'});
    document.querySelector('[data-pay-reset]')?.addEventListener('click', () => {
      Object.assign(FILTERS.payments, {q: '', from: '', to: '', direction: '', party: '', cf: {}});
      rerender();
    });
    document.querySelectorAll('[data-pay-page]').forEach((b) => b.addEventListener('click', () => { PAY_PAGE = Math.max(1, PAY_PAGE + (b.dataset.payPage === 'next' ? 1 : -1)); rerender(); }));
    document.querySelectorAll('[data-pay-sort]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.paySort;
      FILTERS.payments.sort = {key, dir: FILTERS.payments.sort.key === key && FILTERS.payments.sort.dir === 'asc' ? 'desc' : 'asc'};
      rerender();
    }));
    let payOpen = '';
    const closePayMenus = (except) => {
      document.querySelectorAll('[data-payp]').forEach((p) => { if (p !== except) p.hidden = true; });
      document.querySelectorAll('[data-payf]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    };
    const openPayMenu = (key) => {
      const btn = document.querySelector(`[data-payf="${key}"]`);
      const panel = document.querySelector(`[data-payp="${key}"]`);
      if (!btn || !panel) return;
      closePayMenus(panel);
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      const r = btn.getBoundingClientRect();
      panel.classList.add('col-filter-panel--fixed');
      const left = r.left > window.innerWidth / 2 ? r.right - 270 : r.left;
      panel.style.left = Math.round(Math.min(Math.max(8, left), window.innerWidth - 278)) + 'px';
      const top = Math.round(r.bottom + 4);
      panel.style.top = top + 'px';
      panel.style.maxHeight = Math.max(220, Math.min(380, window.innerHeight - top - 12)) + 'px';
      const search = panel.querySelector('.pay-filter-search');
      if (search) { search.value = ''; search.focus(); }
      payOpen = key;
    };
    document.querySelectorAll('[data-payf]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (payOpen === b.dataset.payf) { closePayMenus(); payOpen = ''; return; }
      openPayMenu(b.dataset.payf);
    }));
    document.addEventListener('click', (ev) => {
      if (ev.target.closest('.col-filter-panel') || ev.target.closest('[data-payf]')) return;
      closePayMenus(); payOpen = '';
    });
    document.querySelectorAll('[data-payp]').forEach((panel) => {
      panel.addEventListener('click', (ev) => ev.stopPropagation());
      panel.querySelector('.pay-filter-search')?.addEventListener('input', (ev) => {
        const q = ev.target.value.toLowerCase();
        panel.querySelectorAll('.ms-row').forEach((row) => { row.hidden = q && !row.textContent.toLowerCase().includes(q); });
      });
      panel.querySelector('[data-payall]')?.addEventListener('click', () => { panel.querySelectorAll('input[type=checkbox]').forEach((b) => { if (!b.closest('.ms-row').hidden) b.checked = true; }); });
      panel.querySelector('[data-paynone]')?.addEventListener('click', () => { panel.querySelectorAll('input[type=checkbox]').forEach((b) => { b.checked = false; }); });
    });
    document.querySelectorAll('[data-payapply]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.payapply;
      const panel = document.querySelector(`[data-payp="${key}"]`);
      FILTERS.payments.cf = {...(FILTERS.payments.cf || {}), [key]: [...panel.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.value)};
      closePayMenus(); payOpen = '';
      rerender();
    }));
    document.querySelectorAll('[data-paytoggle]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.paytoggle;
      FILTERS.payments.sort = {key, dir: FILTERS.payments.sort.key === key && FILTERS.payments.sort.dir === 'asc' ? 'desc' : 'asc'};
      closePayMenus(); payOpen = '';
      rerender();
    }));
    document.querySelector('[data-pay-close]')?.addEventListener('click', goBack);
    document.querySelector('[data-pay-print]')?.addEventListener('click', () => {
      const code = new URLSearchParams(location.hash.slice(1)).get('code');
      const record = paymentRows().find((row) => row.id === code);
      if (!record) { notify('Open a saved receipt or payment before printing.'); return; }
      openPrintDialog({snapshot: buildPaymentSnapshot(record, record.direction === 'pay' ? 'payment' : 'receipt'), defaultAudience: 'party', onNotify: notify});
    });
    document.querySelectorAll('[data-pay-doc]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.payDoc;
      const sales = /SI/i.test(id);
      navigate({module: sales ? 'sales' : 'purchases', tab: sales ? 'invoices' : 'bills', mode: 'editor', form: 'invoice', code: id});
    }));
    document.querySelectorAll('[data-pay-open]').forEach((b) => b.addEventListener('click', () => {
      navigate({module: 'accounting', tab: 'payments', mode: 'editor', code: b.dataset.payOpen});
    }));
    document.querySelector('[data-pay-cancel-rec]')?.addEventListener('click', () => {
      const code = document.querySelector('.panel-head h2')?.textContent.trim();
      const rec = PAYMENTS.find((p) => p.id === code);
      if (!rec) { notify('That payment is not in the session register.'); return; }
      try {
        runTransaction(() => {
          const cancelled = cancelPaymentRecord(rec, {date: BUSINESS_TODAY, sourceId: 'PAY-CANCEL-' + rec.id, reason: 'Cancelled from the payment voucher'});
          if (!cancelled.ok) throw new Error(cancelled.reason);
          releaseUnsupportedCreditApplications({date: BUSINESS_TODAY, reason: `Source payment ${rec.id} cancelled`});
          const commissions = reverseCommissionsForPayment({paymentId: rec.id, date: BUSINESS_TODAY, sourceId: 'PAY-CANCEL-' + rec.id, reason: 'Payment cancelled'});
          if (!commissions.ok) throw new Error(commissions.reason);
          auditDoc('payment-cancel', rec.id, 'Cancelled; allocations retained as released and linked commissions recovered', rec.direction === 'receive' ? 'sales' : 'purchase');
        }, 'payment-cancel');
      } catch (error) { notify(`Payment cancellation failed; nothing was changed: ${error.message}`); return; }
      notify('Payment cancelled; it stays in the register, its allocations are retained as released, and linked commission settlements are recovered.');
      goBack();
    });
    document.querySelector('[data-pay-delete-rec]')?.addEventListener('click', () => {
      const code = document.querySelector('.panel-head h2')?.textContent.trim();
      const rec = PAYMENTS.find((p) => p.id === code);
      if (!rec) { notify('That payment is not in the session register.'); return; }
      const deleted = deletePaymentRecord(rec, {date: BUSINESS_TODAY, sourceId: 'PAY-DELETE-' + rec.id, reason: 'Logical deletion after cancellation'});
      if (!deleted.ok) { notify(deleted.reason); return; }
      auditDoc('payment-delete', rec.id, 'Logically deleted from ordinary registers; original, allocations and audit retained', rec.direction === 'receive' ? 'sales' : 'purchase');
      notify('Payment removed from ordinary registers and search. Its identity, allocations and audit remain retained and the number is not reused.');
      goBack();
    });
    const form = document.querySelector('[data-pay-form]');
    if (!form) return;
    document.querySelector('[data-form-cancel]')?.addEventListener('click', goBack);
    const syncTotal = () => {
      const total = round2([...document.querySelectorAll('[data-pay-line]')].reduce((n, tr) => n + (Number(tr.querySelector('[data-line-field="amount"]')?.value) || 0), 0));
      const cell = document.querySelector('[data-pay-total]');
      if (cell) cell.textContent = money(total);
    };
    form.addEventListener('input', (ev) => {
      if (!ev.target.matches('[data-line-field="amount"], [name="notes"]')) return;
      capturePay(form);
      syncTotal();
    });
    form.addEventListener('change', (ev) => {
      if (!ev.target.matches('select')) return;
      const field = ev.target.dataset.lineField;
      const tr = ev.target.closest('[data-pay-line]');
      const i = tr ? Number(tr.dataset.payLine) : -1;
      capturePay(form);
      if (field === 'doc' && i >= 0) {
        const party = PARTIES.find((p) => p.name === PAY_FORM.party);
        const item = party ? openItems(party).find((x) => x.id === PAY_FORM.lines[i].doc) : null;
        if (item) {
          const others = round2(PAY_FORM.lines.reduce((n, l, j) => (j !== i && l.doc === item.id ? n + (Number(l.amount) || 0) : n), 0));
          PAY_FORM.lines[i].amount = Math.max(0, round2(item.outstanding - others)).toFixed(2);
        }
      }
      if (field === 'method' && i >= 0) {
        const line = PAY_FORM.lines[i];
        const acc = CASH_BANK.find((c) => c.name === line.account);
        if (acc && (line.method === 'cash' ? acc.kind !== 'cash' : acc.kind !== 'bank')) PAY_FORM.lines[i].account = '';
      }
      rerender();
    });
    document.querySelector('[data-pay-add]')?.addEventListener('click', () => {
      capturePay(form);
      PAY_FORM.lines.push({doc: '', method: 'bank', account: '', amount: ''});
      rerender();
    });
    document.querySelectorAll('[data-pay-line-remove]').forEach((b) => b.addEventListener('click', () => {
      capturePay(form);
      PAY_FORM.lines.splice(Number(b.dataset.payLineRemove), 1);
      if (!PAY_FORM.lines.length) PAY_FORM.lines.push({doc: '', method: 'bank', account: '', amount: ''});
      rerender();
    }));
    const zone = document.querySelector('[data-evidence="payment"]');
    const fileInput = zone?.querySelector('[data-evidence-input]');
    zone?.addEventListener('click', (ev) => { if (ev.target.closest('label, button, input')) return; fileInput?.click(); });
    fileInput?.addEventListener('change', (ev) => { PAY_FILES.push(...[...ev.target.files].map((f) => ({name: f.name, size: f.size}))); ev.target.value = ''; rerender(); });
    zone?.addEventListener('dragover', (ev) => ev.preventDefault());
    zone?.addEventListener('drop', (ev) => { ev.preventDefault(); PAY_FILES.push(...[...ev.dataTransfer.files].map((f) => ({name: f.name, size: f.size}))); rerender(); });
    form.addEventListener('paste', (ev) => { const files = ev.clipboardData ? [...ev.clipboardData.files] : []; if (!files.length) return; ev.preventDefault(); PAY_FILES.push(...files.map((f) => ({name: f.name, size: f.size}))); rerender(); });
    document.querySelectorAll('[data-evidence-remove]').forEach((b) => b.addEventListener('click', () => { PAY_FILES.splice(Number(b.dataset.evidenceRemove), 1); rerender(); }));
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!form.reportValidity()) return;
      if (!accessCan('accounting', 'payments', 'create')) { notify('The current user is not permitted to record receipts or payments.'); return; }
      const v = capturePay(form);
      const lockProblem = postingProblem(v.date);
      if (lockProblem) { notify(lockProblem); return; }
      const party = PARTIES.find((p) => p.name === v.party);
      if (!party) { notify('Choose a party first.'); return; }
      const items = openItems(party);
      const lines = v.lines.filter((l) => l.doc && Number(l.amount) > 0);
      if (!lines.length) { notify('Add at least one document and an amount to set off.'); return; }
      const sums = {};
      for (const line of lines) {
        const item = items.find((x) => x.id === line.doc);
        if (!item) { notify(`${line.doc} is not open for ${party.name}.`); return; }
        if (!line.account) { notify(`Choose the cash or bank sub-account for ${line.doc}.`); return; }
        sums[line.doc] = round2((sums[line.doc] || 0) + Number(line.amount));
        if (sums[line.doc] > item.outstanding + 0.005) { notify(`The amount for ${line.doc} is more than the ${item.outstanding.toFixed(2)} outstanding.`); return; }
      }
      const total = round2(lines.reduce((n, l) => n + Number(l.amount), 0));
      const key = v.direction === 'receive' ? 'receipt' : 'payment';
      const number = nextDocNumber(key, v.date);
      NUMBERING[key].next = (NUMBERING[key].next || 1) + 1;
      const methodLabel = (m) => ({bank: 'Bank transfer', cash: 'Cash'}[m] || m);
      try {
        runTransaction(() => {
          PAYMENTS.push({
            id: number, date: v.date, party: v.party, direction: v.direction,
            account: lines.length > 1 ? `${lines.length} accounts` : lines[0].account,
            amount: total, withheld: 0, net: total,
            method: (() => { const ids = [...new Set(lines.map((l) => l.doc))]; return ids.length === 1 && lines.length > 1 ? 'Split across methods' : lines.length > 1 ? `${ids.length} documents` : methodLabel(lines[0].method); })(),
            reference: '', notes: v.notes || '',
            against: [...new Set(lines.map((l) => l.doc))].join(', '),
            allocations: lines.map((l) => ({allocationId: nextAllocationId(), id: l.doc, amount: round2(Number(l.amount)), method: l.method, account: l.account, accountControl: (CASH_BANK.find((c) => c.name === l.account) || {}).control || ''})),
            advance: 0,
            tenders: lines.map((l) => ({method: l.method, account: l.account, accountControl: (CASH_BANK.find((c) => c.name === l.account) || {}).control || '', reference: '', amount: l.amount})),
            files: PAY_FILES.slice(),
            custom: v.custom || {},
            session: true,
          });
          logPaymentSettlement(PAYMENTS.find((payment) => payment.id === number));
          const assignments = [...new Set(lines.map((l) => l.doc))].map((id) => { const inv = INVOICES.find((x) => x.id === id); return inv && inv.commissionPlan ? {invoiceId: id, planCode: inv.commissionPlan, planSnapshot: inv.commissionPlanSnapshot || commissionPlanSnapshot(inv.commissionPlan), employee: inv.commissionEmployee || '', externalAgent: inv.commissionExternalAgent || '', party: inv.party || ''} : null; }).filter(Boolean);
          const settled = applyCommissionForPayment({paymentId: number, allocations: lines.map((l) => ({invoiceId: l.doc, amount: l.amount})), assignments, date: v.date, sourceId: 'PAY-' + number});
          if (!settled.ok) throw new Error(settled.reason);
        }, 'payment-save');
      } catch (error) { notify(`Payment was not saved; nothing was changed: ${error.message}`); return; }
      auditDoc('payment', number, `${lines.length} document${lines.length > 1 ? 's' : ''}, ${money(total)}`, v.direction === 'receive' ? 'sales' : 'purchase');
      notify(`Saved ${number}: ${lines.length} document${lines.length > 1 ? 's' : ''}, ${money(total)}.`);
      PAY_FORM = {direction: 'receive', party: '', date: '2026-11-30', notes: '', custom: {}, lines: [{doc: '', method: 'bank', account: '', amount: ''}]};
      goBack();
    });
  }

  /* -------------------------------------------------- invoices and bills */
  const invKey = (kind) => (kind === 'sales' ? 'sales' : 'purchase');
  const INV_DRAFT = {
    sales: {party: '', date: '2026-11-30', due: '2026-12-30', terms: '30', reference: '', location: 'HQ', description: 'Service invoiced',
      lines: [{item: '', account: '402001', project: '', qty: '1', price: '0.00', discountType: '', discountValue: '', tax: '10'}], withholding: [{type: 'advance_income', rate: '', basis: 'net', custom: ''}], taxAuthority: '', stockMove: 'no', warehouse: 'HQ', advances: []},
    purchase: {party: '', date: '2026-11-30', due: '2026-12-30', terms: '30', reference: '', location: 'HQ', description: 'Supplier bill',
      lines: [{item: '', account: '502001', project: '', qty: '1', price: '0.00', discountType: '', discountValue: '', tax: '10'}], withholding: [{type: 'withholding_income', rate: '', basis: 'net', custom: ''}], taxAuthority: '', stockMove: 'no', warehouse: 'HQ', advances: []},
  };
  const INV_FILES = {sales: [], purchase: []};
  const PAY_FILES = [];
  if (!PAY_FORM.pay) PAY_FORM.pay = {enabled: false, lines: [{method: 'bank', account: '', amount: ''}]};

  function invLineBase(l) { return mathLineBase(l); }
  function invLineDiscount(l) { return mathLineDiscount(l); }
  function invLineNet(l) { return mathLineNet(l); }
  function invTaxBase(l) { return TAX_AFTER_DISCOUNT ? invLineNet(l) : invLineBase(l); }
  function invLineTax(l) { return mathLineTax(l, {taxAfterDiscount: TAX_AFTER_DISCOUNT}); }
  function invLineGross(l) { return mathLineGross(l, {taxAfterDiscount: TAX_AFTER_DISCOUNT}); }
  function invoiceTotals(kind, lines) { return mathInvoiceTotals(lines, {taxAfterDiscount: TAX_AFTER_DISCOUNT}); }
  function whtBaseValue(basis, totals) { return basis === 'gross' ? totals.gross : basis === 'tax' ? totals.tax : totals.net; }
  function whtAmount(w, totals) {
    if (w.rate === 'custom') return round2(Number(w.custom) || 0);
    return round2((whtBaseValue(w.basis, totals) * (Number(w.rate) || 0)) / 100);
  }
  function invoiceWhtTotal(withholding, totals) { return round2((withholding || []).reduce((n, w) => n + whtAmount(w, totals), 0)); }
  function invoiceNetDue(totals, withholding) { return round2(Math.max(totals.gross - invoiceWhtTotal(withholding, totals), 0)); }
  function ruleApplies(rule, item) {
    if (!item) return rule.scope === 'all';
    if (rule.scope === 'all') return true;
    const groups = rule.groups && rule.groups.length ? rule.groups : (rule.group ? [rule.group] : []);
    if (groups.length) return groups.includes(item.group || 'General');
    if (rule.scope === 'items' || rule.scopeType === 'items') return Array.isArray(rule.items) && rule.items.includes(item.code);
    return rule.scopeValue === item.group || rule.scopeValue === item.code;
  }
  function defaultWhtRule(itemCode, kind) {
    const item = ITEMS.find((i) => i.code === itemCode);
    if (!item) return null;
    const desired = kind === 'sales' ? 'advance_income' : 'withholding_income';
    return TAX_RULES.find((r) => r.kind === desired && (r.status || 'Active') === 'Active'
      && ruleApplies(r, item)
      && (!r.from || r.from <= (INV_DRAFT[invKey(kind)].date || '2026-11-30'))) || null;
  }
  function invTaxRateFor(itemCode, kind, date = '2026-11-30') {
    const item = ITEMS.find((i) => i.code === itemCode);
    const code = item ? (kind === 'sales' ? (item.salesTax || item.tax) : (item.purchaseTax || item.tax)) : '';
    const rule = code ? TAX_RULES.find((r) => r.code === code && r.kind === (kind === 'sales' ? 'output' : 'input') && (r.status || 'Active') !== 'Archived' && (!r.from || r.from <= date) && (!r.to || r.to >= date)) : null;
    return rule ? String(rule.rate) : '';
  }
  function evidenceSection(key, files, label = 'Supporting documents') {
    return `<div class="wide"><div class="section-title">${e(label)}</div>
      <div class="evidence-drop" data-evidence="${key}">
        <p>Drop files here, or <label class="button">Choose files<input type="file" multiple class="sr-only" data-evidence-input></label></p>
        <small>PDF, image, spreadsheet, CSV or video · file names and sizes are recorded; file bytes are not stored in the design preview.</small>
      </div>
      <ul class="contract-list file-list" data-evidence-list>${(files || []).map((f, i) => `<li><span>${e(f.name)} <small class="secondary">${Math.max(1, Math.round(f.size / 1024))} KB</small></span><button type="button" class="text-button" data-evidence-remove="${i}">Remove</button></li>`).join('') || '<li class="muted">No file attached.</li>'}</ul></div>`;
  }
  function bindEvidenceZone(key, files, rerender) {
    const zone = document.querySelector(`[data-evidence="${key}"]`);
    if (!zone) return;
    const input = zone.querySelector('[data-evidence-input]');
    const form = zone.closest('form');
    zone.addEventListener('click', (ev) => { if (ev.target.closest('label, button, input')) return; input?.click(); });
    input?.addEventListener('change', (ev) => { files.push(...[...ev.target.files].map((f) => ({name: f.name, size: f.size}))); ev.target.value = ''; rerender(); });
    zone.addEventListener('dragover', (ev) => ev.preventDefault());
    zone.addEventListener('drop', (ev) => { ev.preventDefault(); files.push(...[...ev.dataTransfer.files].map((f) => ({name: f.name, size: f.size}))); rerender(); });
    form?.addEventListener('paste', (ev) => {
      const dropped = ev.clipboardData ? [...ev.clipboardData.files] : [];
      if (!dropped.length) return;
      ev.preventDefault();
      files.push(...dropped.map((f) => ({name: f.name, size: f.size})));
      rerender();
    });
    zone.parentElement.querySelectorAll('[data-evidence-remove]').forEach((b) => b.addEventListener('click', () => {
      files.splice(Number(b.dataset.evidenceRemove), 1);
      rerender();
    }));
  }
  function ledgerIllustration(title, lines, note) {
    if (!lines || !lines.length) return '';
    const debit = round2(lines.reduce((n, l) => n + Number(l.debit || 0), 0));
    const credit = round2(lines.reduce((n, l) => n + Number(l.credit || 0), 0));
    const withAuthority = lines.some((l) => l.authority);
    return `<div class="wide"><div class="section-title">${e(title)}</div>
      <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Account</th><th>Party / sub-account</th>${withAuthority ? '<th>Authority</th>' : ''}<th class="numeric">Debit</th><th class="numeric">Credit</th></tr></thead><tbody>
        ${lines.map((l) => `<tr><td>${e(l.account)} · ${e((accounts().find((a) => a.code === l.account) || {}).name || 'Unknown account')}</td><td>${e(l.party || '—')}</td>${withAuthority ? `<td>${e(l.authority || '—')}</td>` : ''}<td class="numeric">${l.debit ? money(l.debit) : '—'}</td><td class="numeric">${l.credit ? money(l.credit) : '—'}</td></tr>`).join('')}
      </tbody><tfoot><tr><td colspan="${withAuthority ? 3 : 2}">Balanced illustration${Math.abs(debit - credit) > 0.005 ? ' · check' : ''}</td><td class="numeric">${money(debit)}</td><td class="numeric">${money(credit)}</td></tr></tfoot></table></div>
      <p class="form-note">${e(note || 'Preview only; no ledger effect is created by this review.')}</p></div>`;
  }
  function invoiceEntryLines(kind, draft, totals, withholding) {
    const isSales = kind === 'sales';
    const lines = [];
    const location = draft.location || '';
    (draft.lines || []).forEach((l) => {
      const item = ITEMS.find((i) => i.code === l.item);
      const account = (!isSales && item && item.tracked) ? (itemAccountFor('clearing', item) || '204001') : l.account;
      if (!account) return;
      const amount = invLineNet(l);
      if (!amount) return;
      lines.push({account, party: '', project: l.project || '', location: l.location || location, debit: isSales ? 0 : amount, credit: isSales ? amount : 0});
    });
    if (totals.tax) {
      const taxAuth = (draft.taxAuthority && TAX_AUTHORITIES.find((a) => a.id === draft.taxAuthority)) || defaultAuthorityFor(isSales ? 'output' : 'input');
      lines.push({account: isSales ? TAX_DEFAULTS.output : TAX_DEFAULTS.input, party: '', authority: taxAuth.name, project: '', location, debit: isSales ? 0 : totals.tax, credit: isSales ? totals.tax : 0});
    }
    const wht = invoiceWhtTotal(withholding, totals);
    const due = invoiceNetDue(totals, withholding);
    const advance = round2((draft.advances || []).reduce((n, a) => n + Number(a.amount || 0), 0));
    const control = isSales ? receivableControl() : payableControl();
    lines.push({account: control, party: draft.party, project: '', location, debit: isSales ? due : 0, credit: isSales ? 0 : due});
    if (advance > 0.005) {
      lines.push({account: isSales ? '203001' : payableControl(), party: draft.party, project: '', location, debit: advance, credit: 0});
      lines.push({account: isSales ? receivableControl() : '102005', party: draft.party, project: '', location, debit: 0, credit: advance});
    }
    const byWht = {};
    (withholding || []).forEach((w) => {
      if (!w.rate) return;
      const account = w.type === 'advance' || w.type === 'advance_income' ? TAX_DEFAULTS.advanceIncome : w.type === 'advance_sales' ? TAX_DEFAULTS.advanceSales : w.type === 'sales' || w.type === 'withholding_sales' ? TAX_DEFAULTS.withholdingSales : TAX_DEFAULTS.withholdingIncome;
      byWht[account] = round2((byWht[account] || 0) + whtAmount(w, totals));
    });
    Object.entries(byWht).forEach(([account, amount]) => lines.push({account, party: draft.party, project: '', location, debit: isSales ? amount : 0, credit: isSales ? 0 : amount}));
    const grouped = [];
    const byKey = {};
    lines.forEach((l) => {
      const key = l.account + '|' + (l.party || '') + '|' + (l.project || '') + '|' + (l.location || '');
      if (!byKey[key]) { byKey[key] = {account: l.account, party: l.party || '', project: l.project || '', location: l.location || '', debit: 0, credit: 0}; grouped.push(byKey[key]); }
      byKey[key].debit = round2(byKey[key].debit + Number(l.debit || 0));
      byKey[key].credit = round2(byKey[key].credit + Number(l.credit || 0));
    });
    return grouped.filter((l) => l.debit || l.credit);
  }

  // Every session document produces exactly one balanced ledger voucher.
  // Vouchers are derived from the current document state, so edits and
  // cancellations cannot leave stale postings behind.
  function validatePaymentProjection(payment) {
    if (!payment) throw new Error('A payment projection needs a payment.');
    const total = round2(Number(payment.amount) || 0);
    const allocated = round2((payment.allocations || []).reduce((sum, allocation) => sum + Number(allocation.amount || 0), 0));
    if (allocated > total + 0.005) throw new Error(`Payment ${payment.id} allocates ${allocated}, above the ${total} receipt.`);
    const settled = payment.settledTenders?.length
      ? round2(payment.settledTenders.reduce((sum, tender) => sum + Number(tender.amount || 0), 0))
      : total;
    if (Math.abs(settled - total) > 0.005) throw new Error(`Payment ${payment.id} settled ${settled} but records ${total}.`);
    for (const allocation of payment.allocations || []) {
      if (round2(Number(allocation.amount) || 0) <= 0) throw new Error(`Payment ${payment.id} has a non-positive allocation.`);
    }
  }

  function sessionDocs(asOf = '') {
    const docs = [];
    const serialise = (rows) => rows.filter((l) => l.account && (Number(l.debit) || Number(l.credit))).map((l) => ({...l, debit: Number(l.debit || 0).toFixed(2), credit: Number(l.credit || 0).toFixed(2)}));
    for (const inv of INVOICES) {
      const state = inv.state || 'posted';
      const active = state === 'posted' || (state === 'cancelled' && asOf && inv.cancelledAt && String(asOf) < String(inv.cancelledAt));
      if (!active) continue;
      const totals = invoiceTotals(inv.kind, inv.lines || []);
      // Reads project the effective posting. They never freeze or mutate a
      // document; posting itself owns the immutable capture of policy/accounts.
      const lines = (inv.postingLines && inv.postingLines.length) ? inv.postingLines.map((l) => ({...l})) : invoiceEntryLines(inv.kind, inv, totals, inv.withholding || []);
      if (lines.length) docs.push({id: 'GL-' + inv.id, date: inv.date, narrative: inv.description || inv.reference || `Invoice ${inv.id}`, party: inv.party, source: inv.kind === 'sales' ? 'Sales invoice' : 'Supplier bill', subtype: inv.kind === 'sales' ? 'Invoice' : 'Bill', lines: serialise(lines), reference: inv.id, location: inv.location || '', project: '', session: true});
    }
    // Stock movements post on their own economic date, never on the invoice
    // date. A receipt clears GRNI; an issue releases inventory to cost of sales.
    for (const mv of STOCK_MOVES.filter((m) => m.session && !m.reversed && !m.returnKind)) {
      const cost = round2(Math.abs(Number(mv.value) || 0));
      if (!cost) continue;
      const item = ITEMS.find((i) => i.code === mv.item) || {};
      const inventory = mv.inventoryAccount || itemAccountFor('inventory', item) || '103001';
      const cogs = mv.cogsAccount || itemAccountFor('cogs', item) || '501001';
      const date = mv.date || BUSINESS_TODAY;
      let lines;
      if (mv.type === 'receipt' && mv.returnKind === 'sales') lines = [{account: inventory, debit: cost, credit: 0}, {account: cogs, debit: 0, credit: cost}];
      else if (mv.type === 'issue' && mv.returnKind === 'purchase') lines = [{account: itemAccountFor('clearing', item) || '204001', debit: cost, credit: 0}, {account: inventory, debit: 0, credit: cost}];
      else if (mv.type === 'receipt') lines = [{account: inventory, debit: cost, credit: 0}, {account: itemAccountFor('clearing', item) || '204001', debit: 0, credit: cost}];
      else lines = [{account: cogs, debit: cost, credit: 0}, {account: inventory, debit: 0, credit: cost}];
      const linkedInvoice = mv.invoice || '';
      docs.push({
        id: 'GL-STOCK-' + mv.id, date, docType: mv.type === 'receipt' ? 'stock-receipt' : 'stock-issue', subtype: mv.type === 'receipt' ? 'Goods receipt' : 'Goods issue',
        narrative: `${mv.type === 'receipt' ? 'Inventory receipt' : 'Inventory issue'} ${mv.reference || mv.id}`, party: mv.party || '', source: mv.type === 'receipt' ? 'Goods receipt' : 'Delivery note', reference: linkedInvoice || mv.reference || mv.id,
        documentId: linkedInvoice, links: {invoice: linkedInvoice, stockMove: mv.id}, lines: serialise(lines.map((l) => ({...l, project: mv.project || '', location: mv.location || ''}))), session: true,
      });
    }
    for (const pay of PAYMENTS) {
      if (pay.state === 'cancelled' && (!asOf || !pay.cancelledAt || String(pay.cancelledAt) <= String(asOf))) continue;
      const allocations = pay.allocations || [];
      if (!allocations.length && !(Number(pay.amount) > 0)) continue;
      const lines = [];
      const cashFor = (a) => {
        if (a.accountControl) return a.accountControl;
        const sub = CASH_BANK.find((c) => c.code === a.accountCode || c.name === a.account);
        return sub ? sub.control : (a.method === 'cash' ? '101001' : '101002');
      };
      const refund = pay.refundKind || '';
      const control = pay.controlAccount || (refund === 'sales' ? receivableControl() : refund === 'purchase' ? payableControl() : (pay.direction === 'receive' ? receivableControl() : payableControl()));
      const cashSide = (a, amount, debit) => lines.push({account: cashFor(a || {}), party: (a || {}).account || '', debit: debit ? amount : 0, credit: debit ? 0 : amount});
      if (refund === 'sales') {
        lines.push({account: control, party: pay.party, debit: round2(Number(pay.amount) || 0), credit: 0});
        cashSide(allocations[0] || pay.tenders?.[0], round2(Number(pay.amount) || 0), false);
      } else if (refund === 'purchase') {
        cashSide(allocations[0] || pay.tenders?.[0], round2(Number(pay.amount) || 0), true);
        lines.push({account: control, party: pay.party, debit: 0, credit: round2(Number(pay.amount) || 0)});
      } else if (allocations.length) {
        const total = round2(Number(pay.amount) || 0);
        const allocated = round2(allocations.reduce((sum, allocation) => sum + Number(allocation.amount || 0), 0));
        const remainder = round2(Math.max(0, total - allocated));
        const tenders = (pay.settledTenders || pay.tenders || []).filter((tender) => Number(tender.amount) > 0);
        if (tenders.length) {
          let accepted = total;
          for (const tender of tenders) {
            if (accepted <= 0.005) break;
            const take = round2(Math.min(accepted, Number(tender.amount) || 0));
            if (!take) continue;
            accepted = round2(accepted - take);
            const account = tender.accountControl || CASH_BANK.find((c) => c.code === tender.accountCode || c.name === tender.account)?.control || (tender.method === 'cash' ? '101001' : '101002');
            lines.push({account, party: tender.account || '', debit: pay.direction === 'receive' ? take : 0, credit: pay.direction === 'receive' ? 0 : take});
          }
        } else {
          cashSide(allocations[0] || {}, total, pay.direction === 'receive');
        }
        if (pay.direction === 'receive') {
          if (allocated) lines.push({account: control, party: pay.party, debit: 0, credit: allocated});
          if (remainder) lines.push({account: '203001', party: pay.party, debit: 0, credit: remainder});
        } else {
          if (allocated) lines.push({account: control, party: pay.party, debit: allocated, credit: 0});
          if (remainder) lines.push({account: '102005', party: pay.party, debit: remainder, credit: 0});
        }
      } else {
        const amount = round2(Number(pay.amount) || 0);
        if (pay.direction === 'receive') { cashSide(pay.tenders?.[0], amount, true); lines.push({account: '203001', party: pay.party, debit: 0, credit: amount}); }
        else { lines.push({account: '102005', party: pay.party, debit: amount, credit: 0}); cashSide(pay.tenders?.[0], amount, false); }
      }
      const grouped = [];
      for (const l of lines) {
        if (!l.account || (!l.debit && !l.credit)) continue;
        const found = grouped.find((x) => x.account === l.account && (x.party || '') === (l.party || ''));
        if (found) { found.debit = round2(found.debit + l.debit); found.credit = round2(found.credit + l.credit); }
        else grouped.push({...l});
      }
      const dr = round2(grouped.reduce((n, l) => n + l.debit, 0)), cr = round2(grouped.reduce((n, l) => n + l.credit, 0));
      if (grouped.length && Math.abs(dr - cr) >= 0.005) throw new Error(`Ledger projection for ${pay.id} is unbalanced: debit ${dr}, credit ${cr}.`);
      if (grouped.length) docs.push({id: 'GL-' + pay.id, date: pay.date, narrative: pay.notes || (refund ? `Refund ${pay.against || ''}` : `Settlement ${pay.against || ''}`), party: pay.party, source: 'Payment', subtype: refund ? 'Refund' : (pay.direction === 'receive' ? 'Receipt' : 'Payment'), lines: serialise(grouped), reference: pay.id, location: '', project: '', session: true});
      for (const allocation of allocations.filter((entry) => entry.releasedAt && (!asOf || String(entry.releasedAt) <= String(asOf)))) {
        const amount = round2(Number(allocation.amount) || 0);
        if (!amount) continue;
        const releaseDate = allocation.releasedAt;
        const reclassLines = pay.direction === 'receive'
          ? [{account: control, party: pay.party, debit: amount, credit: 0}, {account: '203001', party: pay.party, debit: 0, credit: amount}]
          : [{account: control, party: pay.party, debit: 0, credit: amount}, {account: '102005', party: pay.party, debit: amount, credit: 0}];
        docs.push({id: 'GL-REL-' + pay.id + '-' + (allocation.allocationId || allocation.id || 'line'), date: releaseDate, docType: 'payment-reclassification', documentId: pay.id, narrative: `Allocation released from ${pay.id}`, party: pay.party, source: 'Payment', subtype: 'Allocation release', lines: serialise(reclassLines), reference: pay.id, location: '', project: '', session: true});
      }
    }
    for (const ret of RETURNS.sales.concat(RETURNS.purchase)) {
      if ((ret.state || 'posted') !== 'posted') continue;
      const sale = ret.docType === 'sales-credit-note' || ret.kind === 'sales';
      const lines = ret.postingLines
        ? ret.postingLines.map((l) => ({...l}))
        : sale
          ? [{account: '404001', party: '', debit: ret.net, credit: 0}, {account: '202001', party: '', debit: ret.tax, credit: 0}, {account: ret.controlAccount || receivableControl(), party: ret.party, debit: 0, credit: ret.gross}]
          : [{account: ret.controlAccount || payableControl(), party: ret.party, debit: ret.gross, credit: 0}, {account: '104001', party: '', debit: 0, credit: ret.tax}, {account: '505001', party: '', debit: 0, credit: ret.net}];
      if (!ret.postingLines) {
        const moves = STOCK_MOVES.filter((m) => m.reference === ret.id && !m.reversed);
        if (sale) {
          for (const m of moves.filter((x) => Number(x.qty) > 0)) {
            const cost = round2(Math.abs(Number(m.value) || 0));
            if (!cost) continue;
            const item = ITEMS.find((i) => i.code === m.item) || {};
            lines.push({account: m.inventoryAccount || itemAccountFor('inventory', item) || '103001', party: '', project: m.project || '', location: m.location || '', debit: cost, credit: 0});
            lines.push({account: m.cogsAccount || itemAccountFor('cogs', item) || '501001', party: '', project: m.project || '', location: m.location || '', debit: 0, credit: cost});
          }
        } else {
          const cost = round2(moves.reduce((n, m) => n + Math.abs(Number(m.value) || 0), 0));
          if (cost) {
            lines[2].credit = round2(lines[2].credit - cost);
            if (lines[2].credit < 0) { lines[2].debit = round2(-lines[2].credit); lines[2].credit = 0; }
            const account = moves[0]?.inventoryAccount || '103001';
            lines.push({account, party: '', project: moves[0]?.project || '', location: moves[0]?.location || '', debit: 0, credit: cost});
          }
        }
      }
      docs.push({id: 'GL-' + ret.id, date: ret.date, narrative: `Return against ${ret.invoiceId}`, party: ret.party, source: 'Return', subtype: sale ? 'Sales return' : 'Purchase return', docType: ret.docType, lines: serialise(lines), reference: ret.id, location: ret.warehouse || '', project: '', session: true});
    }
    const linked = new Set([...fixture(getCompany()).filter((d) => d.documentId).map((d) => d.documentId), ...docs.filter((d) => d.documentId).map((d) => d.documentId), ...SESSION_JOURNALS.filter((d) => d.documentId).map((d) => d.documentId)]);
    for (const a of ADVANCES) {
      if (linked.has(a.id) || (a.state === 'cancelled' && (!asOf || String(a.cancelledAt || '') <= String(asOf)))) continue;
      const sub = CASH_BANK.find((c) => c.name === a.account);
      const control = a.accountControl || (sub ? sub.control : (a.method === 'Cash' ? '101001' : '101002'));
      if (a.direction === 'receive') {
        docs.push({id: 'GL-' + a.id, docType: 'advance', documentId: a.id, date: a.date, narrative: a.notes || `Advance received from ${a.party}`, party: a.party, source: 'Advance', subtype: 'Customer advance', lines: serialise([{account: control, party: a.account || '', debit: a.amount, credit: 0}, {account: '203001', party: a.party, debit: 0, credit: a.amount}]), reference: a.id, location: '', project: '', session: true});
      } else {
        docs.push({id: 'GL-' + a.id, docType: 'advance', documentId: a.id, date: a.date, narrative: a.notes || `Advance paid to ${a.party}`, party: a.party, source: 'Advance', subtype: 'Supplier advance', lines: serialise([{account: '102005', party: a.party, debit: a.amount, credit: 0}, {account: control, party: a.account || '', debit: 0, credit: a.amount}]), reference: a.id, location: '', project: '', session: true});
      }
    }
    for (const x of ADVANCE_APPLIED.filter((entry) => !entry.inInvoice && !linked.has(entry.id))) {
      if (asOf && String(x.date || '') > String(asOf)) continue;
      const a = ADVANCES.find((y) => y.id === x.advanceId);
      if (!a) continue;
      const target = INVOICES.find((d) => d.id === x.docId) || fixture(getCompany()).find((d) => d.id === x.docId);
      const sale = target ? (target.kind === 'sales' || target.docType === 'sales-invoice' || target.docType === 'sales-credit-note') : true;
      const party = x.party || a.party;
      const control = target?.controlAccount || target?.posting?.controlAccount || (sale ? receivableControl() : payableControl());
      const lines = sale
        ? [{account: '203001', party, debit: x.amount, credit: 0}, {account: control, party, debit: 0, credit: x.amount}]
        : [{account: control, party, debit: x.amount, credit: 0}, {account: '102005', party, debit: 0, credit: x.amount}];
      docs.push({id: 'GL-' + x.id, docType: 'advance-application', documentId: x.id, date: x.date, narrative: `Advance ${x.advanceId} applied to ${x.docId}`, party, source: 'Advance', subtype: 'Advance application', lines: serialise(lines), reference: x.id, location: '', project: '', session: true});
      const releases = (x.releaseHistory && x.releaseHistory.length ? x.releaseHistory : (x.releasedAt ? [{date: x.releasedAt, reason: x.releaseReason || 'Advance released'}] : []));
      releases.forEach((release, index) => {
        if (asOf && String(release.date || '') > String(asOf)) return;
        const reclass = sale
          ? [{account: control, party, debit: x.amount, credit: 0}, {account: '203001', party, debit: 0, credit: x.amount}]
          : [{account: '102005', party, debit: x.amount, credit: 0}, {account: control, party, debit: 0, credit: x.amount}];
        docs.push({id: `GL-AREL-${x.id}-${release.date}-${index}`, docType: 'advance-reclassification', documentId: x.id, date: release.date, narrative: `Advance application released from ${x.docId}: ${release.reason || ''}`.trim(), party, source: 'Advance', subtype: 'Advance release', lines: serialise(reclass), reference: x.id, location: '', project: '', session: true});
      });
      linked.add(x.id);
    }
    for (const r of TAX_ADJUSTMENTS.filter((x) => !x.deleted && (x.status || 'posted') === 'posted' && !linked.has(x.id))) {
      const lines = (r.entry && r.entry.length) ? r.entry : taxAdjustmentEntry(r.kind, r.party, r.direction, r.amount, r.offsetAccount, r.authority, r.offsetSub);
      if (lines && lines.length) docs.push({id: 'GL-' + r.id, docType: 'tax-adjustment', date: r.date, narrative: r.reason || `Tax adjustment ${r.id}`, party: r.party || '', source: 'Tax', subtype: 'Tax adjustment', lines: serialise(lines), reference: r.id, location: '', project: '', session: true});
    }
    for (const r of TAX_CLOSINGS.filter((x) => (x.status || 'posted') === 'posted')) {
      if (!r.entry || !r.entry.length) continue;
      docs.push({id: 'GL-' + r.id, docType: 'tax-closing', date: r.effectiveDate, narrative: r.reason || `Tax closing ${r.id}`, party: '', source: 'Tax', subtype: 'Tax closing', lines: serialise(r.entry), reference: r.id, location: '', project: '', session: true});
    }
    for (const doc of docs) {
      const debit = round2((doc.lines || []).reduce((sum, line) => sum + Number(line.debit || 0), 0));
      const credit = round2((doc.lines || []).reduce((sum, line) => sum + Number(line.credit || 0), 0));
      if (Math.abs(debit - credit) >= 0.005) throw new Error(`Ledger projection for ${doc.id} is unbalanced: debit ${debit}, credit ${credit}. The transaction is not treated as posted.`);
    }
    return docs;
  }

  function freezeInvoicePosting(inv, kind) {
    if (!inv || (inv.state || 'posted') !== 'posted') return;
    inv.accountingPolicy = inv.accountingPolicy || {taxAfterDiscount: TAX_AFTER_DISCOUNT, capturedAt: BUSINESS_TODAY};
    const policy = inv.accountingPolicy.taxAfterDiscount !== false;
    const totals = mathInvoiceTotals(inv.lines || [], {taxAfterDiscount: policy});
    inv.discount = totals.discount;
    inv.net = totals.net;
    inv.tax = totals.tax;
    inv.gross = totals.gross;
    inv.netDue = invoiceNetDue(totals, inv.withholding || []);
    inv.postingLines = invoiceEntryLines(kind, inv, totals, inv.withholding || []).map((l) => ({...l}));
    inv.withholdingTotal = invoiceWhtTotal(inv.withholding || [], totals);
    inv.issuedIdentity = inv.issuedIdentity || {business: businessIdentity(), bank: bankDetails(), capturedAt: BUSINESS_TODAY};
    inv.posting = {at: BUSINESS_TODAY, taxAccount: kind === 'sales' ? TAX_DEFAULTS.output : TAX_DEFAULTS.input, controlAccount: inv.controlAccount || (kind === 'sales' ? receivableControl() : payableControl()), taxRate: inv.lines?.length ? round2(totals.tax / Math.max(1, totals.net) * 100) : 0, policy};
  }

  function returnedFor(kind, id, asOf = '') {
    const cutoff = asOf || '9999-12-31';
    return returnedAt(id, cutoff);
  }
  function paidFor(kind, id, asOf = '') {
    const cutoff = asOf || '9999-12-31';
    return settledAt(id, cutoff);
  }

  function coreReconciliation(asOf = '') {
    const cutoff = asOf || range().to;
    const tb = trial(postedDocs(cutoff), {from: '1900-01-01', to: cutoff}, accounts());
    const balance = (row) => round2(num(row.closingDebit) - num(row.closingCredit));
    const ledgerFor = (predicate) => round2(tb.filter(predicate).reduce((sum, row) => sum + balance(row), 0));
    const inventoryLedger = ledgerFor((row) => row.type === 'asset' && row.group === 'Inventory' && !row.wip);
    const wipLedger = ledgerFor((row) => row.type === 'asset' && row.wip);
    const stockValue = round2(STOCK_MOVES.filter((movement) => !movement.reversed && String(movement.date || '') <= cutoff && (!movement.cancelled || (movement.cancelledAt && String(movement.cancelledAt) > String(cutoff)))).reduce((sum, movement) => sum + (movement.cancelled ? Number(movement.cancelledSnapshot?.value || 0) : Number(movement.value || 0)), 0));
    const costEffective = (cost) => String(cost.date || '') <= cutoff && (!cost.reversed || (cost.reversedAt && String(cost.reversedAt) > cutoff));
    const releaseEffective = (release) => String(release.date || '') <= cutoff && (!release.reversed || (release.reversedAt && String(release.reversedAt) > cutoff));
    const releaseAmountAt = (release) => {
      const history = (release.history || []).filter((entry) => entry.at && entry.before !== undefined && entry.after !== undefined).slice().sort((a, b) => String(a.at).localeCompare(String(b.at)));
      if (!history.length) return Number(release.amount || 0);
      let amount = Number(history[0].before) || 0;
      for (const entry of history) if (String(entry.at) <= String(cutoff)) amount = Number(entry.after) || 0;
      return amount;
    };
    const wipRecords = round2(PROJECT_COSTS.filter((cost) => costEffective(cost) && cost.classification === 'capitalise').reduce((sum, cost) => sum + Number(cost.amount || 0), 0) - PROJECT_WIP_RELEASES.filter((release) => releaseEffective(release)).reduce((sum, release) => sum + releaseAmountAt(release), 0));
    const assetsLedger = ledgerFor((row) => row.type === 'asset' && ['Fixed assets', 'Accumulated depreciation'].includes(row.group));
    const assetValue = round2(ASSETS.filter((asset) => (!asset.date || asset.date <= cutoff) && (!asset.disposedOn || asset.disposedOn > cutoff)).reduce((sum, asset) => sum + assetCarrying(asset, cutoff), 0));
    return {
      asOf: cutoff,
      receivables: settlementReconciliation('ar', cutoff),
      payables: settlementReconciliation('ap', cutoff),
      inventory: {ledger: inventoryLedger, subledger: stockValue, difference: round2(inventoryLedger - stockValue)},
      wip: {ledger: wipLedger, subledger: wipRecords, difference: round2(wipLedger - wipRecords)},
      assets: {ledger: assetsLedger, subledger: assetValue, difference: round2(assetsLedger - assetValue)},
    };
  }

  function addImportedInvoice({kind, party, date, due, amount, tax = 0, reference, description = '', opening = false, lines: importedLines = []}) {
    const isSales = kind === 'sales';
    const partyRec = PARTIES.find((p) => p.code === party || p.name === party);
    if (!partyRec) throw new Error(`Party ${party || '(blank)'} was not found.`);
    if (isSales && partyRec.type !== 'customer') throw new Error(`${partyRec.name} is not a customer.`);
    if (!isSales && partyRec.type !== 'supplier') throw new Error(`${partyRec.name} is not a supplier.`);
    if (!reference) throw new Error('A document reference is required.');
    if (INVOICES.some((x) => x.id === reference)) throw new Error(`Document ${reference} already exists.`);
    if (!date) throw new Error('A document date is required.');
    if (!opening) { const lock = postingProblem(date); if (lock) throw new Error(lock); }
    const parsedLines = (importedLines || []).map((line, index) => {
      const qty = Number(line.quantity || line.qty || 0), price = Number(line.price || 0), discount = Number(line.discount || 0), rate = Number(line.tax || 0);
      if (!(qty > 0) || price < 0 || discount < 0 || discount > 100 || rate < 0 || rate > 100) throw new Error(`Imported line ${index + 1} has invalid quantity, price, discount or tax.`);
      const lineNet = round2(qty * price * (1 - discount / 100));
      return {item: line.item || '', account: line.account || (isSales ? '402001' : '501001'), description: line.description || '', project: line.project || '', qty: String(qty), price: String(price), discountType: discount ? 'percent' : '', discountValue: String(discount), tax: String(rate), lineNet, lineTax: round2(lineNet * rate / 100)};
    });
    const lineNet = round2(parsedLines.reduce((n, l) => n + l.lineNet, 0));
    const lineTax = round2(parsedLines.reduce((n, l) => n + l.lineTax, 0));
    const gross = parsedLines.length ? round2(lineNet + lineTax) : round2(amount);
    const taxAmount = parsedLines.length ? lineTax : round2(Math.min(Math.max(Number(tax) || 0, 0), gross));
    const net = round2(gross - taxAmount);
    if (!(gross > 0)) throw new Error('The document amount must be greater than zero.');
    if (parsedLines.length && Math.abs(round2(net + taxAmount) - gross) > 0.005) throw new Error('Imported line totals do not reconcile.');
    const inv = {
      id: reference, kind, sourceOrder: '', source: opening ? 'Opening import' : 'Transaction import',
      date, party: partyRec.name, due: due || date, net, tax: taxAmount, gross, netDue: gross,
      project: '', state: 'posted', session: true,
      lines: parsedLines.length ? parsedLines.map(({lineNet: _n, lineTax: _t, ...line}) => line) : [{item: '', account: isSales ? '401001' : '501001', project: '', qty: '1', price: String(net), discountType: '', discountValue: '', tax: net ? String(round2((taxAmount / net) * 100)) : '0'}],
      withholding: [], advances: [], taxAuthority: '', description, location: 'HQ', reference: description || (opening ? 'Opening balance' : 'Imported document'), terms: '30',
    };
    INVOICES.push(inv);
    const control = isSales ? receivableControl() : payableControl();
    let lines;
    if (opening) lines = [{account: control, party: partyRec.name, debit: isSales ? gross : 0, credit: isSales ? 0 : gross}, {account: '301001', party: '', debit: isSales ? 0 : gross, credit: isSales ? gross : 0}];
    else if (parsedLines.length) {
      const byAccount = new Map();
      parsedLines.forEach((l) => byAccount.set(l.account, round2((byAccount.get(l.account) || 0) + l.lineNet)));
      lines = isSales
        ? [{account: control, party: partyRec.name, debit: gross, credit: 0}, ...[...byAccount].map(([account, value]) => ({account, party: '', debit: 0, credit: value})), ...(taxAmount ? [{account: '202001', party: '', debit: 0, credit: taxAmount}] : [])]
        : [...[...byAccount].map(([account, value]) => ({account, party: '', debit: value, credit: 0})), ...(taxAmount ? [{account: '104001', party: '', debit: taxAmount, credit: 0}] : []), {account: control, party: partyRec.name, debit: 0, credit: gross}];
    } else lines = isSales
      ? [{account: control, party: partyRec.name, debit: gross, credit: 0}, {account: '402001', party: '', debit: 0, credit: net}, ...(taxAmount ? [{account: '202001', party: '', debit: 0, credit: taxAmount}] : [])]
      : [{account: '501001', party: '', debit: net, credit: 0}, ...(taxAmount ? [{account: '104001', party: '', debit: taxAmount, credit: 0}] : []), {account: control, party: partyRec.name, debit: 0, credit: gross}];
    inv.postingLines = lines;
    inv.controlAccount = control;
    inv.posting = {controlAccount: control, at: BUSINESS_TODAY};
    inv.sourceClassification = opening ? 'opening-balance' : 'imported-document';
    inv.accountingPolicy = {taxAfterDiscount: TAX_AFTER_DISCOUNT, capturedAt: BUSINESS_TODAY};
    return reference;
  }

  function creditApplicationAmountAt(row, asOf = '') {
    const cutoff = asOf || '9999-12-31';
    const released = (row.releaseHistory || []).filter((entry) => entry.date && String(entry.date) <= String(cutoff)).reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
    if (!(row.releaseHistory || []).length && row.releasedAt && String(row.releasedAt) <= String(cutoff)) return 0;
    return round2(Math.max(0, Number(row.amount || 0) - released));
  }
  function creditApplicationRemaining(row) {
    const released = (row.releaseHistory || []).reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
    if (!(row.releaseHistory || []).length && row.releasedAt) return 0;
    return round2(Math.max(0, Number(row.amount || 0) - released));
  }
  function releaseCreditApplicationAmount(row, {date, reason = 'Credit entitlement reduced', amount = null}) {
    const remaining = creditApplicationRemaining(row);
    const take = round2(Math.min(remaining, amount === null ? remaining : Math.max(0, Number(amount) || 0)));
    if (take <= 0.005) return 0;
    row.releaseHistory = [...(row.releaseHistory || []), {date, reason, amount: take}];
    row.releasedAt = row.releasedAt || date;
    row.releaseReason = reason;
    return take;
  }
  function creditEntitlementFor(row) {
    if (!row) return 0;
    const due = round2(Number(row.netDue ?? row.gross ?? 0) - Number(row.returned || 0));
    return round2(Math.max(0, Number(row.paid || 0) - Number(row.refunded || 0) - due));
  }
  function targetCreditCapacityFor(row) {
    if (!row) return 0;
    return round2(Math.max(0, Number(row.netDue ?? row.gross ?? 0) - Number(row.returned || 0) - Number(row.paid || 0) + Number(row.refunded || 0)));
  }
  function creditAppliedTo(invoiceId, asOf = '') {
    const cutoff = asOf || '9999-12-31';
    return round2(CREDIT_APPLICATIONS.filter((row) => row.targetId === invoiceId && String(row.date) <= String(cutoff)).reduce((sum, row) => sum + creditApplicationAmountAt(row, cutoff), 0));
  }
  function creditUsedFrom(invoiceId, asOf = '') {
    const cutoff = asOf || '9999-12-31';
    return round2(CREDIT_APPLICATIONS.filter((row) => row.sourceId === invoiceId && String(row.date) <= String(cutoff)).reduce((sum, row) => sum + creditApplicationAmountAt(row, cutoff), 0));
  }
  function releaseUnsupportedCreditApplications({date, reason = 'Credit entitlement reduced'}) {
    const sources = [...new Set(CREDIT_APPLICATIONS.filter((row) => creditApplicationRemaining(row) > 0.005).map((row) => row.sourceId))];
    for (const sourceId of sources) {
      const sourceApp = CREDIT_APPLICATIONS.find((row) => row.sourceId === sourceId);
      const kind = sourceApp?.kind || 'sales';
      const row = invoiceRows(kind, date).find((entry) => entry.id === sourceId);
      const entitlement = creditEntitlementFor(row);
      const apps = CREDIT_APPLICATIONS.filter((app) => app.sourceId === sourceId && creditApplicationRemaining(app) > 0.005).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
      let used = round2(apps.reduce((sum, app) => sum + creditApplicationAmountAt(app, date), 0));
      for (const app of apps) {
        if (used <= entitlement + 0.005) break;
        const excess = round2(used - entitlement);
        const released = releaseCreditApplicationAmount(app, {date, reason, amount: excess});
        used = round2(used - released);
      }
    }
  }
  function creditCapacityProblem({kind, sourceId, targetId, amount, date}) {
    const sourceDates = new Set([date, ...CREDIT_APPLICATIONS.filter((row) => row.sourceId === sourceId).map((row) => row.date), ...PAYMENTS.filter((row) => !row.deleted).flatMap((row) => (row.allocations || []).some((allocation) => (allocation.id || allocation.documentId) === sourceId) ? [row.cancelledAt, row.date] : []).filter(Boolean), ...RETURNS[kind].filter((row) => row.invoiceId === sourceId).flatMap((row) => [row.date])]);
    const targetDates = new Set([date, ...CREDIT_APPLICATIONS.filter((row) => row.targetId === targetId).map((row) => row.date)]);
    for (const payment of PAYMENTS.filter((row) => !row.deleted)) for (const allocation of payment.allocations || []) if ((allocation.id || allocation.documentId) === targetId) { targetDates.add(payment.date); if (payment.cancelledAt) targetDates.add(payment.cancelledAt); }
    for (const ret of RETURNS[kind].filter((row) => row.invoiceId === targetId)) targetDates.add(ret.date);
    for (const at of [...sourceDates].sort()) {
      if (String(at) < String(date)) continue;
      const row = invoiceRows(kind, at).find((entry) => entry.id === sourceId);
      if (!row) return `Credit source ${sourceId} is not effective as at ${at}.`;
      const used = round2(CREDIT_APPLICATIONS.filter((app) => app.sourceId === sourceId && String(app.date) <= String(at)).reduce((sum, app) => sum + creditApplicationAmountAt(app, at), 0) + (String(date) <= String(at) ? amount : 0));
      const base = creditEntitlementFor(row);
      if (used > base + 0.005) return `${sourceId} would over-use its credit as at ${at}: ${used.toFixed(2)} used against ${base.toFixed(2)} available.`;
    }
    for (const at of [...targetDates].sort()) {
      if (String(at) < String(date)) continue;
      const row = invoiceRows(kind, at).find((entry) => entry.id === targetId);
      if (!row) return `Credit target ${targetId} is not effective as at ${at}.`;
      const applied = round2(CREDIT_APPLICATIONS.filter((app) => app.targetId === targetId && String(app.date) <= String(at)).reduce((sum, app) => sum + creditApplicationAmountAt(app, at), 0) + (String(date) <= String(at) ? amount : 0));
      const base = targetCreditCapacityFor(row);
      if (applied > base + 0.005) return `${targetId} would be over-applied as at ${at}: ${applied.toFixed(2)} applied against ${base.toFixed(2)} available.`;
    }
    return '';
  }
  function refundedFor(kind, invoiceId, asOf = '') {
    const returnIds = new Set(RETURNS[kind].filter((row) => row.invoiceId === invoiceId).map((row) => row.id));
    if (!returnIds.size) return 0;
    return round2(PAYMENTS.filter((payment) => !payment.deleted
      && payment.refundKind === (kind === 'sales' ? 'sales' : 'purchase')
      && returnIds.has(payment.against)
      && (!payment.cancelledAt || String(payment.cancelledAt) > String(asOf || '9999-12-31'))
      && (!asOf || String(payment.date || '') <= String(asOf)))
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0));
  }
  function invoiceRows(kind, asOf = '') {
    const isSales = kind === 'sales';
    const control = isSales ? receivableControl() : payableControl();
    const fromFixture = fixture(getCompany())
      .filter((d) => (isSales ? d.docType === 'sales-invoice' : d.docType === 'purchase-bill'))
      .map((d) => {
        const net = round2(d.lines.filter((l) => (isSales ? String(l.account).startsWith('4') : String(l.account).startsWith('5'))).reduce((n, l) => n + (isSales ? num(l.credit) - num(l.debit) : num(l.debit) - num(l.credit)), 0));
        const tax = round2(d.lines.filter((l) => l.account === (isSales ? '202001' : '104001')).reduce((n, l) => n + (isSales ? num(l.credit) - num(l.debit) : num(l.debit) - num(l.credit)), 0));
        const gross = round2(net + tax);
        const due = new Date(new Date(d.date + 'T00:00:00Z').getTime() + 30 * 86400000).toISOString().slice(0, 10);
        const byAccount = {};
        d.lines.filter((l) => (isSales ? String(l.account).startsWith('4') : String(l.account).startsWith('5'))).forEach((l) => {
          const value = round2(isSales ? num(l.credit) - num(l.debit) : num(l.debit) - num(l.credit));
          if (!byAccount[l.account]) byAccount[l.account] = {value: 0, project: l.project || ''};
          byAccount[l.account].value = round2(byAccount[l.account].value + value);
        });
        const taxRate = net ? round2((tax / net) * 100) : 0;
        const lines = Object.entries(byAccount).map(([account, x]) => ({item: '', account, project: x.project, qty: '1', price: String(x.value), discountType: '', discountValue: '', tax: String(taxRate)}));
        const withholding = [];
        d.lines.forEach((l) => {
          if (l.account === TAX_DEFAULTS.advanceIncome) withholding.push({type: 'advance_income', rate: 'custom', custom: String(round2(num(l.debit) - num(l.credit))), basis: 'net'});
          if (l.account === TAX_DEFAULTS.withholdingIncome) withholding.push({type: 'withholding_income', rate: 'custom', custom: String(round2(num(l.credit) - num(l.debit))), basis: 'net'});
          if (l.account === TAX_DEFAULTS.withholdingSales) withholding.push({type: 'withholding_sales', rate: 'custom', custom: String(round2(num(l.credit) - num(l.debit))), basis: 'net'});
        });
        const projects = [...new Set((d.lines || []).map((l) => l.project || d.project).filter(Boolean))];
        const locations = [...new Set((d.lines || []).map((l) => l.location || d.location).filter(Boolean))];
        return {id: d.id, docType: d.docType, kind, sourceOrder: '', date: d.date, party: d.party, due: d.due || due, net, tax, gross, project: projects.join(', ') || d.project || '', projects, locations, returned: returnedFor(kind, d.id, asOf), paid: paidFor(kind, d.id, asOf), session: false, taxAfterDiscount: d.taxAfterDiscount ?? true, lines, withholding, taxAuthority: TAX_FIXTURE_AUTHORITIES[isSales ? 'output' : 'input'], description: d.narrative || '', location: d.location || 'HQ', reference: d.supplierRef || ''};
      });
    const session = INVOICES.filter((x) => x.kind === kind && !x.deleted).map((x) => ({id: x.id, kind: x.kind, sourceOrder: x.sourceOrder || '', source: x.source || '', date: x.date, party: x.party, due: x.due, net: x.net, tax: x.tax, gross: x.gross, netDue: x.netDue ?? x.gross, project: (x.lines && x.lines[0] && x.lines[0].project) || '', returned: returnedFor(kind, x.id, asOf), paid: paidFor(kind, x.id, asOf), state: x.state || 'posted', cancelledAt: x.cancelledAt || '', session: true, controlAccount: x.posting?.controlAccount || (isSales ? receivableControl() : payableControl()), taxAfterDiscount: x.accountingPolicy?.taxAfterDiscount ?? true, custom: x.custom || {}, lines: x.lines || [], withholding: x.withholding || [], advances: x.advances || [], taxAuthority: x.taxAuthority || '', description: x.description || '', location: x.location || 'HQ', reference: x.reference || '', terms: x.terms || '30'}));
    const operational = OPERATIONAL_DOCUMENTS.filter((d) => d.kind === kind).map((d) => {
      const projects = [...new Set((d.lines || []).map((l) => l.project).filter(Boolean))];
      const locations = [...new Set((d.lines || []).map((l) => l.location || d.location).filter(Boolean))];
      return {...d, returned: returnedFor(kind, d.id, asOf), paid: paidFor(kind, d.id, asOf), project: projects.join(', '), projects, locations, netDue: d.gross};
    });
    return session.concat(fromFixture).concat(operational)
      .filter((r) => !asOf || String(r.date || '') <= asOf)
      .map((r) => {
        const effectiveState = asOf && r.state === 'cancelled' && r.cancelledAt && String(asOf) < String(r.cancelledAt) ? 'posted' : (r.state || 'posted');
        if (effectiveState === 'cancelled') return {...r, state: effectiveState, refunded: 0, balance: 0, credit: 0};
        // Signed outstanding governs both an open receivable/payable and a
        // genuine customer/supplier credit. The credit is never hidden by a
        // zero floor; settlement reconciliation includes it explicitly.
        const refunded = refundedFor(kind, r.id, asOf);
        const creditApplied = creditAppliedTo(r.id, asOf);
        const creditUsed = creditUsedFrom(r.id, asOf);
        const outstanding = round2(Number(r.netDue ?? r.gross) - Number(r.returned || 0) - Number(r.paid || 0) + refunded - creditApplied + creditUsed);
        return {...r, state: effectiveState, refunded, creditApplied, creditUsed, signedBalance: outstanding, balance: round2(Math.max(outstanding, 0)), credit: round2(Math.max(-outstanding, 0))};
      })
      .filter((r) => {
        const partyRec = PARTIES.find((p) => p.name === r.party);
        if (partyRec && !resourceAllowed(partyRec.type === 'customer' ? 'customers' : 'suppliers', partyRec.code)) return false;
        if ((r.projects || []).some((code) => code && !resourceAllowed('projects', code))) return false;
        if ((r.locations || []).some((code) => code && !resourceAllowed('locations', code))) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }
  function statutoryPanel(row) {
    if (!row || row.kind !== 'sales') return '';
    const authorities = ['FBR', 'PRA'];
    const status = (authority) => {
      const submission = submissionFor(row.id, authority);
      if (!submission) return `<div><small>${authority}</small>${badge('Not submitted', 'warn')}</div>`;
      const label = submission.status === 'simulated-acknowledged' ? 'Simulated acknowledgement' : submission.status === 'rejected' ? 'Rejected (simulated)' : submission.status.replaceAll('-', ' ');
      return `<div><small>${authority}</small>${badge(label, submission.status === 'simulated-acknowledged' ? 'good' : submission.status === 'rejected' ? 'warn' : '')}${submission.status === 'rejected' ? `<span class="secondary">${e(submission.responseMessage)}</span>` : `<span class="mono">${e(submission.authorityReference || submission.responseCode)}</span>`}</div>`;
    };
    return `<div class="panel-body statutory-panel"><div class="section-title">Statutory e-invoicing</div><div class="record-summary">${authorities.map(status).join('')}<div><small>Accounting</small>${badge('One authoritative invoice', 'good')}<span class="secondary">Submission creates no duplicate revenue, receivable, tax, settlement or stock.</span></div></div><div class="related">${authorities.map((authority) => { const canTransmit = accessCan('integrations', authority.toLowerCase(), 'transmit') || accessCan('integrations', authority.toLowerCase() + '-register', 'transmit'); const enabled = integrationEnabled(authority); const problem = integrationProblem(authority); const current = submissionFor(row.id, authority); const acknowledged = current?.status === 'simulated-acknowledged'; const label = acknowledged ? `${authority} acknowledged (simulated)` : current?.status === 'rejected' ? `Retry ${authority} (simulated)` : `Submit to ${authority} (simulated)`; return `<button type="button" class="button" data-stat-submit="${authority}" ${enabled && canTransmit && !acknowledged ? '' : 'disabled'} title="${e(problem || (acknowledged ? 'This invoice already has a retained simulated acknowledgement.' : 'Record a simulated submission; no data leaves SAVEN.'))}">${label}</button>`; }).join('')}${authorities.map((authority) => accessCan('integrations', authority.toLowerCase(), 'print') ? `<button type="button" class="button" data-stat-print="${authority}">Print ${authority} format</button>` : '').join('')}<button type="button" class="button" data-stat-print="standard">Print standard invoice</button></div><p class="form-note">Submission is a separate statutory status linked to this invoice. It does not post another accounting document. Print formats show a clear simulation banner until an authorized backend receives an official acknowledgement.</p></div>`;
  }

  function invoiceEditor(kind, code) {
    const isSales = kind === 'sales';
    const source = code ? invoiceRows(kind).find((r) => r.id === code) : null;
    const locked = Boolean(source && (!source.session || ['posted', 'cancelled', 'pending'].includes(source.state)));
    const draft = source && source.session
      ? {party: source.party, date: source.date, due: source.due, terms: source.terms || '30', reference: source.reference || '', location: source.location || 'HQ', description: source.description || '', lines: source.lines || [], withholding: source.withholding || [], advances: source.advances || [], taxAuthority: source.taxAuthority || '', custom: source.custom || {}}
      : source ? null : INV_DRAFT[invKey(kind)];
    const lines = draft ? draft.lines : [];
    const withholding = draft ? (draft.withholding || []) : [];
    const totals = source ? {net: source.net, tax: source.tax, gross: source.gross, rate: 0} : invoiceTotals(kind, lines);
    const whtTotal = invoiceWhtTotal(withholding, totals);
    const netDue = invoiceNetDue(totals, withholding);
    const parties = PARTIES.filter((p) => (isSales ? p.type === 'customer' : p.type === 'supplier') && resourceAllowed(isSales ? 'customers' : 'suppliers', p.code));
    const incomeAccounts = accounts().filter((a) => (isSales ? a.type === 'income' : (a.type === 'expense' || a.code === '204001' || a.code === '103001' || a.subtype === 'clearing')));
    const taxKind = isSales ? 'output' : 'input';
    const taxAuthority = (draft && draft.taxAuthority) || TAX_DEFAULT_AUTHORITIES[taxKind] || '';
    const taxAuthorityOptions = TAX_AUTHORITIES.filter((a) => authorityHas(a, taxKind) && a.active !== false);
    const whtRates = [...new Set(['0.5', '1', '2', '4.5', '7.5', '10', '15', ...TAX_RULES.filter((r) => ['withholding_income', 'withholding_sales', 'advance_income', 'advance_sales'].includes(r.kind)).map((r) => String(r.rate))])];
    const party = PARTIES.find((p) => p.name === (draft ? draft.party : ''));
    const openAdvances = party ? ADVANCES.filter((a) => a.party === party.name && a.direction === (isSales ? 'receive' : 'pay') && advanceOpen(a) > 0) : [];
    const advanceApplied = round2((draft ? (draft.advances || []) : []).reduce((n, a) => n + (Number(a.amount) || 0), 0));
    const typeOptions = isSales
      ? [['advance_income', 'Advance income tax withheld by customer'], ['advance_sales', 'Advance sales tax withheld by customer']]
      : [['withholding_income', 'Income tax withholding'], ['withholding_sales', 'Sales tax withholding']];
    const lineFields = activeFields(isSales ? 'Sales invoice' : 'Purchase bill', 'line');
    const lineCustom = (l, i) => lineFields.length ? `<div class="section-title">Line custom fields</div><div class="table-scroll"><table class="invoice-lines line-custom-register"><thead><tr><th>Line</th>${lineFields.map((f) => `<th>${e(f.label)}${f.required ? ' *' : ''}</th>`).join('')}</tr></thead><tbody>${lines.map((line, index) => `<tr><td class="mono">${index + 1}</td>${lineFields.map((f) => `<td><input data-line-custom="${index}" data-line-field="${e(f.id)}" value="${e(line.custom?.[f.id] ?? line.custom?.[f.name] ?? f.defaultValue ?? '')}" ${f.required ? 'required' : ''} aria-label="Line ${index + 1} ${e(f.label)}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
    const lineRows = lines.map((l, i) => `<tr data-inv-line="${i}">
      <td><select data-inv-field="item" class="inline-input"><option value="">Choose item</option>${activeItems().map((it) => `<option value="${e(it.code)}" ${it.code === l.item ? 'selected' : ''}>${e(it.code)} · ${e(it.name)}</option>`).join('')}</select></td>
      <td><select data-inv-field="account" class="inline-input">${incomeAccounts.map((a) => `<option value="${a.code}" ${a.code === l.account ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></td>
      <td><select data-inv-field="project" class="inline-input">${['', ...PROJECTS.filter((p) => resourceAllowed('projects', p.code)).map((p) => p.code)].map((p) => `<option value="${p}" ${p === (l.project || '') ? 'selected' : ''}>${p || 'No project'}</option>`).join('')}</select></td>
      <td><input class="numeric" data-inv-field="qty" value="${e(l.qty)}" inputmode="decimal" aria-label="Line ${i + 1} quantity"></td>
      <td><input class="numeric" data-inv-field="price" value="${e(l.price)}" inputmode="decimal" aria-label="Line ${i + 1} unit price"></td>
      <td class="discount-cell"><select data-inv-field="discountType" class="inline-input" aria-label="Line ${i + 1} discount">
        <option value="">No discount</option>
        ${['5', '10', '15', '20'].map((d) => `<option value="${d}" ${l.discountType === d ? 'selected' : ''}>${d}%</option>`).join('')}
        <option value="customPct" ${l.discountType === 'customPct' ? 'selected' : ''}>Custom %</option>
        <option value="customAmt" ${l.discountType === 'customAmt' ? 'selected' : ''}>Custom amount</option>
      </select>${l.discountType === 'customPct' || l.discountType === 'customAmt' ? `<input class="discount-input" data-inv-field="discountValue" value="${e(l.discountValue)}" inputmode="decimal" placeholder="${l.discountType === 'customPct' ? 'Percent' : 'Amount'}" aria-label="Line ${i + 1} discount value">` : ''}</td>
      <td class="numeric" data-line-net>${money(invLineNet(l))}</td>
      <td><input class="numeric" data-inv-field="tax" value="${e(l.tax)}" inputmode="decimal" aria-label="Line ${i + 1} tax rate"></td>
      <td class="numeric" data-line-gross>${money(invLineGross(l))}</td>
      <td><button type="button" class="text-button" data-inv-line-remove="${i}" ${lines.length === 1 ? 'disabled' : ''}>Remove</button></td>
    </tr>`).join('');
    const whtRows = withholding.map((w, i) => `<tr data-inv-wht="${i}">
      <td><select data-wht-field="type" class="inline-input">${typeOptions.map(([k, label]) => `<option value="${k}" ${w.type === k ? 'selected' : ''}>${label}</option>`).join('')}</select></td>
      <td class="wht-rate-cell"><select data-wht-field="rate" class="inline-input"><option value="custom" ${w.rate === 'custom' ? 'selected' : ''}>Custom amount</option><option value="" ${!w.rate ? 'selected' : ''}>Choose rate</option>${whtRates.map((r) => `<option value="${r}" ${w.rate === r ? 'selected' : ''}>${r}%</option>`).join('')}</select>${w.rate === 'custom' ? `<input class="wht-custom" data-wht-field="custom" value="${e(w.custom || '')}" inputmode="decimal" placeholder="Amount" aria-label="Custom withholding amount">` : ''}</td>
      <td><select data-wht-field="basis" class="inline-input"><option value="net" ${w.basis === 'net' ? 'selected' : ''}>Before sales tax</option><option value="gross" ${w.basis === 'gross' ? 'selected' : ''}>After sales tax</option><option value="tax" ${w.basis === 'tax' ? 'selected' : ''}>Sales tax only</option></select></td>
      <td class="numeric" data-wht-amount>${money(whtAmount(w, totals))}</td>
      <td><button type="button" class="text-button" data-wht-remove="${i}">Remove</button></td>
    </tr>`).join('');
    const tenders = INV_TENDERS[kind];
    const tenderTotal = round2(tenders.reduce((n, t) => n + (Number(t.amount) || 0), 0));
    const balanceAfter = round2(Math.max(netDue - Math.min(tenderTotal, netDue) - advanceApplied, 0));
    const tenderRows = tenders.map((t, i) => `<tr data-inv-tender="${i}">
      <td><select data-inv-tender-field="method" class="inline-input"><option value="bank" ${t.method === 'bank' ? 'selected' : ''}>Bank transfer</option><option value="cash" ${t.method === 'cash' ? 'selected' : ''}>Cash</option></select></td>
      <td><select data-inv-tender-field="account" class="inline-input"><option value="">Choose sub-account</option>${CASH_BANK.filter((c) => (t.method === 'cash' ? c.kind === 'cash' : c.kind === 'bank')).map((c) => `<option value="${e(c.name)}" ${c.name === t.account ? 'selected' : ''}>${e(c.name)}</option>`).join('')}</select></td>
      <td><input class="numeric" data-inv-tender-field="amount" value="${e(t.amount)}" inputmode="decimal" aria-label="Payment ${i + 1} amount"></td>
      <td><button type="button" class="text-button" data-inv-tender-remove="${i}" ${tenders.length === 1 ? 'disabled' : ''}>Remove</button></td>
    </tr>`).join('');
    const entry = invoiceEntryLines(kind, draft || {lines, party: ''}, totals, withholding);
    const trackedLines = lines.filter((l) => (ITEMS.find((i) => i.code === l.item) || {}).tracked);
    const stockValue = round2(trackedLines.reduce((n, l) => {
      if (!isSales) return n + invLineNet(l);
      const item = ITEMS.find((i) => i.code === l.item) || {};
      const unitCost = Number(item.purchasePrice) || Number(l.price) || 0;
      return n + (Number(l.qty) || 0) * unitCost;
    }, 0));
    const stockEntry = draft && draft.stockMove === 'yes' && stockValue
      ? (isSales
        ? [{account: itemAccountFor('cogs'), party: '', debit: stockValue, credit: 0}, {account: itemAccountFor('inventory'), party: '', debit: 0, credit: stockValue}]
        : [{account: itemAccountFor('clearing') || '204001', party: '', debit: stockValue, credit: 0}, {account: payableControl(), party: draft ? draft.party : '', debit: 0, credit: stockValue}])
      : [];
    return `<section class="panel">
      <div class="panel-head"><h2>${source ? e(source.id) : isSales ? 'Draft invoice' : 'Draft bill'}</h2><div class="related">${locked ? `<span class="badge ${source && source.state === 'cancelled' ? 'warn' : source.state === 'pending' ? '' : 'good'}">${source && source.state === 'cancelled' ? 'Cancelled · read-only' : source.state === 'pending' ? 'Pending approval · read-only' : 'Posted · read-only'}</span>` : `<span class="badge" data-inv-badge>${isSales ? 'Receivable' : 'Payable'} ${money(netDue)}</span>`}
        ${source ? `<button type="button" class="icon-button" data-inv-print aria-label="Print" title="Print">${icon('printer')}</button>
        <details class="form-menu"><summary class="icon-button" aria-label="More document options">${icon('more')}</summary><div class="menu">
          ${source && source.state === 'draft' ? `<button type="button" data-inv-menu-submit>Submit for approval</button>` : ''}
          ${source && source.state === 'pending' ? `<button type="button" data-inv-menu-approve>Approve and post</button><button type="button" data-inv-menu-return-draft>Return to draft</button>` : ''}
          ${source && !['cancelled', 'draft', 'pending'].includes(source.state) ? `<button type="button" data-inv-menu-return>Return</button><button type="button" data-inv-menu-duplicate>Duplicate</button>` : ''}
          ${source && (source.state || 'posted') === 'posted' ? `<button type="button" data-inv-menu-payment>Create payment / receipt</button><button type="button" data-inv-menu-stock>Record inventory</button>` : ''}
          ${source && source.commissionPlan ? `<button type="button" data-inv-commission>View commission</button>` : ''}
          ${source && source.session && source.state !== 'cancelled' ? `<button type="button" data-inv-menu-cancel>Cancel document</button>` : ''}
          ${source && source.session && source.state === 'cancelled' ? `<button type="button" data-inv-menu-delete>Delete document</button>` : ''}
        </div></details>` : ''}</div></div>
      ${locked ? `<div class="panel-body"><div class="callout"><strong>${source.state === 'cancelled' ? 'Cancelled document.' : source.state === 'pending' ? 'Pending approval.' : 'Posted document.'}</strong> The complete document is shown read-only. ${source.state === 'cancelled' ? 'It has no ledger effect and stays in the register until deleted; the audit log keeps the record.' : source.state === 'pending' ? 'An approver can post it or return it to draft from the document menu or Approvals.' : 'Create a return to reduce its balance; partial returns are allowed.'}</div>
        <div class="invoice-facts"><div><small>${isSales ? 'Customer' : 'Supplier'}</small><strong>${e(source.party)}</strong></div><div><small>Invoice date</small><span>${e(source.date)}</span></div><div><small>Due date</small><span>${e(source.due)}</span></div><div><small>Location</small><span>${e((LOCATIONS.find((l) => l.code === (source.location || 'HQ')) || {}).name || source.location || 'Head office')}</span></div></div>
        ${source.description ? `<p class="form-note">${e(source.description)}</p>` : ''}${customFieldSummary(isSales ? 'Sales invoice' : 'Purchase bill', source)}
        <div class="record-summary invoice-subsummary"><div><small>Net</small>${money(totals.net)}</div><div><small>Tax</small>${money(totals.tax)}</div><div><small>Gross</small>${money(totals.gross)}</div><div><small>Returned</small>${money(source.returned)}</div><div><small>Balance</small>${money(source.balance)}</div></div>${statutoryPanel(source)}</div>
        <div class="panel-body"><div class="section-title">Items</div>
          <div class="table-scroll"><table class="invoice-lines inv-items"><thead><tr><th>Item</th><th>Account</th><th>Project</th><th class="numeric">Qty</th><th class="numeric">Unit price</th><th>Discount</th><th class="numeric">Total</th><th class="numeric">Tax %</th><th class="numeric">Total after tax</th><th></th></tr></thead>
          <tbody>${(source.lines || []).map((l) => `<tr><td>${e(l.item || '—')}</td><td>${e(l.account)} · ${e((accounts().find((a) => a.code === l.account) || {}).name || '')}</td><td>${e(l.project || '—')}</td><td class="numeric">${e(l.qty)}</td><td class="numeric">${money(l.price)}</td><td>${l.discountType ? e(l.discountType === 'customAmt' ? money(l.discountValue) : l.discountValue + '%') : '—'}</td><td class="numeric">${money(invLineNet(l))}</td><td class="numeric">${e(l.tax)}%</td><td class="numeric">${money(invLineGross(l))}</td><td></td></tr>`).join('') || '<tr><td colspan="10">Line detail is not available for this sample document.</td></tr>'}</tbody></table></div>
        </div>
        ${(source.withholding || []).length ? `<div class="panel-body"><div class="section-title">Withholding</div><div class="table-scroll"><table class="invoice-lines inv-wht"><thead><tr><th>Type</th><th>Rate / amount</th><th>Withholding base</th><th class="numeric">Amount</th><th></th></tr></thead><tbody>${source.withholding.map((w) => `<tr><td>${e(w.type === 'advance' || w.type === 'advance_income' ? 'Advance income tax withheld' : w.type === 'advance_sales' ? 'Advance sales tax withheld' : w.type === 'sales' || w.type === 'withholding_sales' ? 'Sales tax withheld' : 'Income tax withholding')}</td><td>${w.rate === 'custom' ? money(w.custom) : e(w.rate) + '%'}</td><td>${e(w.basis === 'net' ? 'Before sales tax' : w.basis === 'gross' ? 'After sales tax' : 'Sales tax only')}</td><td class="numeric">${money(whtAmount(w, totals))}</td><td></td></tr>`).join('')}</tbody></table></div></div>` : ''}
        <div class="panel-body form-grid">${ledgerIllustration(isSales ? 'Invoice accounting entry' : 'Bill accounting entry', invoiceEntryLines(kind, {lines: source.lines || [], withholding: source.withholding || [], party: source.party, taxAuthority: source.taxAuthority}, totals, source.withholding || []), 'Derived from the posted document; no second posting is made.')}</div>`
      : `<form data-invoice-form="${kind}" data-form-def="${isSales ? 'Sales invoice' : 'Purchase bill'}">
        <input type="hidden" name="editingCode" value="${e(source ? source.id : '')}">
        <div class="panel-body form-grid">
          <label>${isSales ? 'Customer' : 'Supplier'}<select name="party" class="inline-input" required><option value="">Choose a party</option>${parties.map((p) => `<option value="${e(p.name)}" ${p.name === (draft && draft.party) ? 'selected' : ''}>${e(p.name)} · ${e(p.code)}</option>`).join('')}</select></label>
          <label>Date<input name="date" type="date" value="${e(draft ? draft.date : '2026-11-30')}" required></label>
          <label>Due date<input name="due" type="date" value="${e(draft ? draft.due : '2026-12-30')}"></label>
          <label>Terms (days)<input name="terms" type="number" min="0" max="365" value="${e(draft ? draft.terms || '30' : '30')}"></label>
          <label>${isSales ? 'Customer reference' : 'Supplier invoice no'}<input name="reference" maxlength="40" value="${e(draft ? draft.reference || '' : '')}"></label>
          <label>Location<select name="location" class="inline-input">${LOCATIONS.map((l) => `<option value="${e(l.code)}" ${draft && l.code === (draft.location || 'HQ') ? 'selected' : ''}>${e(l.code)} · ${e(l.name)}</option>`).join('')}</select></label>
          ${isSales ? `<label>Sales commission plan<select name="commissionPlan"><option value="">No commission</option>${COMMISSION_PLANS.filter((p) => p.active !== false && p.basis && p.rate).map((p) => `<option value="${e(p.code)}" ${draft && p.code === draft.commissionPlan ? 'selected' : ''}>${e(p.name)} · ${p.basis === 'percent' ? p.rate + '%' : money(p.rate)}</option>`).join('')}</select></label><label>Commission owner<select name="commissionEmployee"><option value="">Use plan default</option>${EMPLOYEES.filter((x) => x.status === 'Active').map((x) => `<option value="${e(x.code)}" ${draft && x.code === draft.commissionEmployee ? 'selected' : ''}>${e(x.name)} · ${e(x.code)}</option>`).join('')}</select></label>` : ''}
          ${customFieldInputs(isSales ? 'Sales invoice' : 'Purchase bill', draft || {})}
          <label class="wide">Description<textarea name="description" maxlength="200" placeholder="What this document is for">${e(draft ? draft.description || '' : '')}</textarea></label>
          
        </div>
        <div class="panel-body">
          <div class="section-title">Items</div>
          <div class="table-scroll"><table class="invoice-lines inv-items">
            <thead><tr><th>Item</th><th>Account</th><th>Project</th><th class="numeric">Qty</th><th class="numeric">Unit price</th><th>Discount</th><th class="numeric">Total</th><th class="numeric">Tax %</th><th class="numeric">Total after tax</th><th></th></tr></thead>
            <tbody>${lineRows}</tbody>
            <tfoot>
              <tr><td colspan="6">Original total</td><td class="numeric" data-inv-base>${money(totals.base)}</td><td></td><td class="numeric" data-inv-base2>${money(totals.base)}</td><td></td></tr>
              <tr><td colspan="6">Discount total</td><td class="numeric" data-inv-discount>${totals.discount ? '−' : ''}${money(totals.discount)}</td><td></td><td class="numeric" data-inv-discount2>${totals.discount ? '−' : ''}${money(totals.discount)}</td><td></td></tr>
              <tr><td colspan="6">Net total</td><td class="numeric" data-inv-net>${money(totals.net)}</td><td></td><td class="numeric" data-inv-net2>${money(totals.net)}</td><td></td></tr>
              <tr><td colspan="4">${isSales ? 'Sales tax authority' : 'Purchase tax authority'}</td><td colspan="4"><select name="taxAuthority" class="inline-input" data-inv-tax-authority aria-label="Tax authority">${taxAuthorityOptions.map((a) => `<option value="${e(a.id)}" ${a.id === taxAuthority ? 'selected' : ''}>${e(a.name)}${a.registration ? ' · ' + e(a.registration) : ''}</option>`).join('')}</select></td><td class="numeric" data-inv-tax>${money(totals.tax)}</td><td></td></tr>
              <tr><td colspan="6">Invoice total</td><td colspan="2"></td><td class="numeric" data-inv-gross><strong>${money(totals.gross)}</strong></td><td></td></tr>
            </tfoot>
          </table></div>
          ${lineCustom(lines[0] || {}, 0)}
          <div class="related"><button type="button" class="button" data-inv-add-line>Add item row</button></div>
        </div>
        <div class="panel-body">
          <div class="record-summary invoice-due"><div><small>Gross ${isSales ? 'receivable' : 'payable'}</small><span data-inv-gross2>${money(totals.gross)}</span></div><div><small>Withholding</small><span data-inv-wht-total>${money(whtTotal)}</span></div><div><small>Net ${isSales ? 'receivable' : 'payable'}</small><strong data-inv-due>${money(netDue)}</strong></div><div><small>Advances applied</small><span data-inv-adv-total>${money(advanceApplied)}</span></div><div><small>Balance after advances</small><strong data-inv-balance>${money(balanceAfter)}</strong></div></div>
          <div class="section-title">${isSales ? 'Withholding by customer' : 'Withholding from supplier'}</div>
          <div class="table-scroll"><table class="invoice-lines inv-wht">
            <thead><tr><th>Type</th><th>Rate / amount</th><th>Withholding base</th><th class="numeric">Amount</th><th></th></tr></thead>
            <tbody>${whtRows}</tbody>
          </table></div>
          <div class="related"><button type="button" class="button" data-inv-add-wht>Add withholding row</button></div>
          <p class="form-note">${isSales ? 'Advance tax withheld by the customer reduces what we receive; it is our asset, not a cost.' : 'Withholding from a supplier is money we deduct and owe to the authority.'} Net ${isSales ? 'receivable' : 'payable'} after withholding is the amount the control account carries.</p>
        </div>
        <div class="panel-body form-grid">${evidenceSection('invoice-' + kind, INV_FILES[kind])}${ledgerIllustration(isSales ? 'Accounting entry preview' : 'Accounting entry preview', entry, isSales ? 'Receivable carries the net due after customer withholding; tax and advance tax sit in their own accounts.' : 'Payable carries the net due after withholding; input tax and withholding payable sit in their own accounts.')}
          ${INV_PAY[kind] && tenderTotal > 0 ? ledgerIllustration(isSales ? 'Receipt entry preview' : 'Payment entry preview', paymentEntryLines(isSales ? 'receive' : 'pay', draft ? draft.party : '', tenders.map((t) => ({account: t.account, amount: t.amount}))), `Creates ${nextDocNumber(isSales ? 'receipt' : 'payment', draft ? draft.date : '2026-11-30')} as a separate document.${tenderTotal > netDue ? ` Total received exceeds the net due by ${money(round2(tenderTotal - netDue))}; the excess is kept as an advance and is not part of this entry.` : ''}`) : ''}
          ${stockEntry.length ? ledgerIllustration(isSales ? 'Inventory entry preview' : 'Inventory receipt preview', stockEntry, isSales ? 'Goods issued at cost: cost of sales against inventory, using the item default accounts. This is the cost side of the sale; the invoice line carries the revenue.' : 'Goods received at the amount after discount and before sales tax: inventory against goods received clearing, using the item default accounts. The bill itself debits clearing, so the clearing account nets out.') : ''}
          ${advanceApplied > 0 ? ledgerIllustration('Advance application preview', isSales ? [{account: '203001', party: draft ? draft.party : '', debit: advanceApplied, credit: 0}, {account: receivableControl(), party: draft ? draft.party : '', debit: 0, credit: advanceApplied}] : [{account: payableControl(), party: draft ? draft.party : '', debit: advanceApplied, credit: 0}, {account: '102005', party: draft ? draft.party : '', debit: 0, credit: advanceApplied}], 'Applying an advance moves value already received or paid onto this document; it does not create a new cash movement.') : ''}</div>
        <div class="panel-body"><div class="related"><button type="button" class="button" data-inv-draft>Save draft</button><button type="button" class="button primary" data-inv-save>${isSales ? 'Post invoice' : 'Post bill'}</button><button type="button" class="button" data-form-cancel>Cancel</button></div>
          <p class="form-note">A saved document is numbered and appears in the register; no ledger entry is written until it is posted.</p></div>
      </form>`}
    </section>`;
  }

  function auditDoc(action, id, detail = '', kind = '') { DOC_AUDIT.push({at: new Date().toISOString(), action, id, detail, kind, actor: 'A. Rehman'}); }
  function invoiceStockMoves(id) { return STOCK_MOVES.filter((m) => !m.cancelled && m.invoice === id); }
  function invoiceInventoryStatus(r) {
    if (r.state === 'cancelled') return 'Cancelled';
    if (r.state === 'draft') return 'Draft';
    if (r.state === 'pending') return 'Pending approval';
    const trackedLines = (r.lines || []).filter((l) => { const item = ITEMS.find((i) => i.code === l.item); return item && item.tracked; });
    if (!trackedLines.length) return 'N/A';
    const ordered = round2(trackedLines.reduce((n, l) => n + (Number(l.qty) || 0), 0));
    const expected = r.kind === 'sales' ? 'issue' : 'receipt';
    const reverse = r.kind === 'sales' ? 'receipt' : 'issue';
    let moved = 0;
    invoiceStockMoves(r.id).forEach((m) => {
      if (m.type === expected) moved += Math.abs(Number(m.qty) || 0);
      else if (m.type === reverse) moved -= Math.abs(Number(m.qty) || 0);
    });
    moved = round2(Math.max(0, moved));
    if (moved <= 0.004) return 'Not recorded';
    if (moved + 0.004 >= ordered) return r.kind === 'sales' ? 'Fully issued' : 'Fully received';
    return 'Partial';
  }
  function invoicePaymentStatus(r) {
    if (r.state === 'cancelled') return 'Cancelled';
    if (r.state === 'draft') return 'Draft';
    if (r.state === 'pending') return 'Pending approval';
    if ((r.credit || 0) > 0.005) return r.kind === 'sales' ? 'Customer credit' : 'Supplier credit';
    if (r.returned >= r.gross && r.gross > 0) return 'Returned';
    if ((r.balance ?? 0) <= 0.005 && r.gross > 0) return r.kind === 'sales' ? 'Paid' : 'Settled';
    if ((r.paid || 0) > 0) return 'Partially paid';
    return 'Unpaid';
  }
  function invoiceLinks(id, kind) {
    const payments = PAYMENTS.filter((p) => paymentIsEffective(p) && (p.allocations || []).some((a) => a.id === id));
    const stock = invoiceStockMoves(id);
    const returns = RETURNS[kind].filter((r) => r.invoiceId === id);
    const advances = ADVANCE_APPLIED.filter((a) => !a.releasedAt && a.docId === id);
    return {payments, stock, returns, advances, total: payments.length + stock.length + returns.length + advances.length};
  }
  function allocationsForInvoice(payment, invoiceId) {
    return (payment.allocations || []).filter((allocation) => (allocation.id || allocation.documentId) === invoiceId);
  }
  function allocatedToInvoice(payments, invoiceId) {
    return round2((payments || []).reduce((total, payment) => total + allocationsForInvoice(payment, invoiceId).reduce((sum, allocation) => sum + Number(allocation.amount || 0), 0), 0));
  }
  function releaseInvoiceAllocations(payments, invoiceId, date, reason) {
    let released = 0;
    for (const payment of payments || []) {
      const matches = allocationsForInvoice(payment, invoiceId);
      if (!matches.length) continue;
      const amount = round2(matches.filter((allocation) => !allocation.releasedAt).reduce((sum, allocation) => sum + Number(allocation.amount || 0), 0));
      if (!amount) continue;
      for (const allocation of matches.filter((entry) => !entry.releasedAt)) {
        allocation.releasedAt = date;
        allocation.releaseReason = reason || 'Invoice cancelled';
        allocation.releaseHistory = [...(allocation.releaseHistory || []), {date, reason: reason || 'Invoice cancelled'}];
      }
      payment.unallocated = round2((Number(payment.unallocated) || 0) + amount);
      payment.history = [...(payment.history || []), {at: date, action: 'unallocated', detail: `${money(amount)} released because ${invoiceId} was cancelled; funds retained. ${reason || ''}`.trim()}];
      released = round2(released + amount);
    }
    return released;
  }
  function clearInvoiceLinks() {
    return 'Linked records are retained. Cancel the invoice through the document workflow; logical deletion follows successful cancellation and never removes cash, stock, returns or partner evidence.';
  }
  function statusText(label, kind = '') { return `<span class="status-text ${kind}"><i aria-hidden="true"></i>${e(label)}</span>`; }
  function invoiceStatus(r) { if (r.state === 'cancelled') return 'cancelled'; if (r.state === 'draft') return 'draft'; if (r.state === 'pending') return 'pending approval'; return r.returned >= r.gross && r.gross > 0 ? 'returned' : r.returned > 0 ? 'partly returned' : 'posted'; }
  function invoiceColValue(r, key) {
    const custom = key.startsWith('custom_') ? customFieldByKey(key) : null;
    if (custom) return customFieldValue(r, custom);
    if (key === 'state') return invoiceStatus(r); if (key === 'payment') return invoicePaymentStatus(r); if (key === 'inventory') return invoiceInventoryStatus(r); return (r[key] ?? '');
  }
  function invoiceColValues(kind, key) {
    const rows = invoiceRows(kind);
    const flat = key === 'project' ? rows.flatMap((r) => r.projects || []) : key === 'location' ? rows.flatMap((r) => r.locations || []) : rows.map((r) => invoiceColValue(r, key));
    return [...new Set(flat.map((v) => String(v ?? '')))].filter((v) => v !== '').sort((a, b) => a.localeCompare(b, undefined, {numeric: true})).slice(0, 200);
  }
  function invoiceColLabel(key, v) { return ['net', 'tax', 'gross', 'returned', 'paid', 'balance'].includes(key) ? money(Number(v) || 0) : v; }
  function returnColValue(r, key) { const custom = key.startsWith('custom_') ? customFieldByKey(key) : null; if (custom) return customFieldValue(r, custom); return r[key] ?? ''; }
  function returnColValues(key) {
    return [...new Set(RETURNS.sales.concat(RETURNS.purchase).map((r) => String(returnColValue(r, key))))].sort((a, b) => a.localeCompare(b, undefined, {numeric: true})).slice(0, 200);
  }
  function returnColLabel(key, v) { return ['net', 'tax', 'gross'].includes(key) ? money(Number(v) || 0) : v; }
  function stockEditor(kind, code) {
    return `<section class="panel"><div class="panel-head"><h2>Inventory recording has moved</h2><span class="badge">Inventory module</span></div><div class="panel-body"><p>Invoice-linked receipts and issues are now recorded from <strong>Inventory → Inventory ledger</strong>, where partial quantities, warehouse and movement status are kept together.</p><div class="related"><button type="button" class="button" data-module="inventory" data-tab="movements">Open Inventory ledger</button></div></div></section>`;
  }
  function invoicesView(kind) {
    const isSales = kind === 'sales';
    const tab = INV_TAB[kind] === 'returns' ? 'returns' : 'invoices';
    const tabs = `<div class="tabs" role="tablist" aria-label="${isSales ? 'Sales invoice' : 'Purchase bill'} views"><button role="tab" aria-selected="${tab === 'invoices'}" data-inv-tab="${kind}:invoices">${isSales ? 'Invoices' : 'Purchase bills'}</button><button role="tab" aria-selected="${tab === 'returns'}" data-inv-tab="${kind}:returns">Returns</button></div>`;
    if (tab === 'returns') {
      const f = FILTERS.invoiceReturns;
      let returns = RETURNS[kind].slice().filter((r) => hit(f.q, r.id, r.invoiceId, r.party, r.date, r.reason)
        && (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to)
        && Object.entries(f.cf || {}).every(([k, v]) => !v || !v.length || v.includes(String(returnColValue(r, k)))));
      returns = returns.sort((a, b) => { const x = returnColValue(a, f.sort.key), y = returnColValue(b, f.sort.key); const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, {numeric: true}); return f.sort.dir === 'desc' ? -d : d; });
      const returnPages = Math.max(1, Math.ceil(returns.length / RETURN_PAGE_SIZE));
      const returnPage = Math.min(Math.max(1, RETURN_PAGE), returnPages);
      const returnStart = (returnPage - 1) * RETURN_PAGE_SIZE;
      const returnRows = returns.slice(returnStart, returnStart + RETURN_PAGE_SIZE);
      const returnPager = `<div class="table-footer"><span>Showing ${returns.length ? returnStart + 1 : 0}–${Math.min(returnStart + RETURN_PAGE_SIZE, returns.length)} of ${returns.length} returns · page ${returnPage} of ${returnPages}</span><div class="related">${returnPage > 1 ? '<button type="button" class="button" data-return-page="prev">Previous</button>' : ''}${returnPage < returnPages ? '<button type="button" class="button" data-return-page="next">Next</button>' : ''}</div></div>`;
      const allReturnCols = [['date', 'Date'], ['id', 'Return'], ['invoiceId', 'Original'], ['party', 'Party'], ['net', 'Net', 'numeric'], ['tax', 'Tax', 'numeric'], ['gross', 'Gross', 'numeric'], ['reason', 'Reason']];
      const returnCustom = customFieldColumns(isSales ? 'Sales return' : 'Purchase return');
      const cols = [...allReturnCols.filter(([key]) => RETURN_BASE_COLUMNS.includes(key) || RETURN_VISIBLE.has(key)), ...returnCustom.map(({key, label}) => [key, label])];
      const cells = {
        date: (r) => `<td class="col col-date">${e(r.date)}</td>`,
        id: (r) => `<td class="col col-id mono">${e(r.id)}</td>`,
        invoiceId: (r) => `<td class="col col-invoiceId mono">${e(r.invoiceId)}</td>`,
        party: (r) => `<td class="col col-party">${e(r.party)}</td>`,
        net: (r) => `<td class="col col-net numeric">${money(r.net)}</td>`,
        tax: (r) => `<td class="col col-tax numeric">${money(r.tax)}</td>`,
        gross: (r) => `<td class="col col-gross numeric">${money(r.gross)}</td>`,
        reason: (r) => `<td class="col col-reason">${e(r.reason)}</td>`,
      };
      returnCustom.forEach(({key, field}) => { cells[key] = (r) => `<td class="col col-custom">${customFieldCell(r, field)}</td>`; });
      return tabs + `<form class="filterbar" data-filter="invoiceReturns" data-inv-filter="returns">
          ${filterInput('invoiceReturns', f.q, 'Return number, party, invoice')}
          <label>From<input type="date" name="from" value="${e(f.from || '')}"></label>
          <label>To<input type="date" name="to" value="${e(f.to || '')}"></label>
          <button class="button" type="button" data-inv-reset="${kind}:returns">Reset</button>
          <button class="button primary" type="button" data-new-return="${kind}">New return</button>
        </form>
        <section class="panel">
          <div class="panel-head"><h2>Returns</h2><div class="related"><span class="badge">${returns.length} of ${RETURNS[kind].length} documents</span><details class="form-menu"><summary class="button">Columns</summary><div class="menu check-menu">${RETURN_OPTIONAL_COLUMNS.map(([key, label]) => `<label class="menu-check"><input type="checkbox" data-return-col="${key}" ${RETURN_VISIBLE.has(key) ? 'checked' : ''}> ${label}</label>`).join('')}</div></details><button class="button" data-export-table>Export CSV</button></div></div>
          <div class="table-scroll" data-hscroll><table class="pay-register">
            <thead><tr>${cols.map(([key, label, cls]) => {
              const sel = (f.cf && f.cf[key]) || [];
              return `<th class="col col-${key} ${cls || ''}"><div class="th-flex"><button class="sortable" data-inv-sort="returns:${key}" aria-sort="${f.sort.key === key ? (f.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">${label}<span class="sort-mark">${f.sort.key === key ? (f.sort.dir === 'asc' ? '▲' : '▼') : ''}</span></button><button type="button" class="col-filter-btn" data-invf="returns:${key}" aria-label="Filter ${e(label)}" aria-expanded="false">${icon('chevron')}${sel.length ? `<b>${sel.length}</b>` : ''}</button></div>
                <div class="col-filter-panel" data-invp="returns:${key}" hidden><div class="gl-sortrow"><span class="gl-sortlabel">Sort</span><button type="button" class="sort-toggle ${f.sort.key === key ? 'active' : ''}" data-invtoggle="returns:${key}">${f.sort.key === key ? (f.sort.dir === 'asc' ? '↑' : '↓') : '↕'}</button></div>
                <div class="ms-searchrow"><input class="ms-search inv-filter-search" type="search" placeholder="Search values" aria-label="Search values"></div>
                <div class="ms-head"><button type="button" class="text-button" data-invall="returns:${key}">Select all</button><span class="ms-count">${returnColValues(key).length}</span><button type="button" class="text-button" data-invnone="returns:${key}">Clear</button></div>
                <div class="ms-list">${returnColValues(key).map((v) => `<label class="ms-row"><input class="check" type="checkbox" value="${e(v)}" ${sel.includes(v) ? 'checked' : ''}><span>${e(returnColLabel(key, v))}</span></label>`).join('') || '<div class="ms-empty">No values</div>'}</div>
                <div class="gl-applyrow"><button type="button" class="button primary" data-invapply="returns:${key}">Apply filter</button></div></div></th>`;
            }).join('')}</tr></thead>
            <tbody>${returnRows.map((r) => `<tr class="row-link" data-inv-open-return="${kind}:${e(r.id)}">${cols.map(([key]) => cells[key](r)).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}">No returns match these filters.</td></tr>`}</tbody>
            <tfoot><tr>${['net', 'tax', 'gross'].every((key) => cols.some(([k]) => k === key)) ? `<td colspan="4">Total shown</td><td class="numeric">${money(round2(returns.reduce((n, r) => n + r.net, 0)))}</td><td class="numeric">${money(round2(returns.reduce((n, r) => n + r.tax, 0)))}</td><td class="numeric">${money(round2(returns.reduce((n, r) => n + r.gross, 0)))}</td><td colspan="${returnCustom.length}"></td><td></td>` : `<td colspan="${cols.length}">Total shown · net ${money(round2(returns.reduce((n, r) => n + r.net, 0)))} · tax ${money(round2(returns.reduce((n, r) => n + r.tax, 0)))} · gross ${money(round2(returns.reduce((n, r) => n + r.gross, 0)))}</td>`}</tr></tfoot>
          </table></div>
          ${returnPager}<div class="table-footer">A return reduces the original document's balance. Partial returns are allowed; the original stays posted and keeps its number.</div>
        </section>`;
    }
    const f = FILTERS.invoices;
    const all = invoiceRows(kind);
    const allCols = [['date', 'Date'], ['id', 'Number'], ['party', isSales ? 'Customer' : 'Supplier'], ['project', 'Project'], ['due', 'Due'], ['net', 'Net', 'numeric'], ['tax', 'Tax', 'numeric'], ['gross', 'Gross', 'numeric'], ['returned', 'Returned', 'numeric'], ['paid', 'Paid', 'numeric'], ['balance', 'Balance', 'numeric'], ['state', 'Status'], ['payment', 'Payment'], ['inventory', 'Inventory status']];
    const invoiceCustom = customFieldColumns(isSales ? 'Sales invoice' : 'Purchase bill');
    const cols = [...allCols.filter(([key]) => INVOICE_BASE_COLUMNS.includes(key) || INVOICE_VISIBLE.has(key)), ...invoiceCustom.map(({key, label}) => [key, label])];
    const visibleKeys = cols.map(([key]) => key);
    const netIndex = Math.max(0, visibleKeys.indexOf('net'));
    const balanceIndex = visibleKeys.indexOf('balance');
    const trailing = Math.max(0, visibleKeys.length - balanceIndex - 1) + 1;
    const totalCells = visibleKeys.slice(netIndex, balanceIndex + 1);
    let rows = all.filter((r) => hit(f.q, r.id, r.party, r.date, r.due)
      && (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to)
      && Object.entries(f.cf || {}).every(([k, v]) => !v || !v.length || (k === 'project' ? (r.projects || [r.project]).some((x) => v.includes(x)) : k === 'location' ? (r.locations || [r.location]).some((x) => v.includes(x)) : v.includes(String(invoiceColValue(r, k))))));
    rows = rows.slice().sort((a, b) => { const x = invoiceColValue(a, f.sort.key), y = invoiceColValue(b, f.sort.key); const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, {numeric: true}); return f.sort.dir === 'desc' ? -d : d; });
    const pages = Math.max(1, Math.ceil(rows.length / INVOICE_PAGE_SIZE));
    const page = Math.min(Math.max(1, INVOICE_PAGE), pages);
    const pageStart = (page - 1) * INVOICE_PAGE_SIZE;
    const pageRows = rows.slice(pageStart, pageStart + INVOICE_PAGE_SIZE);
    const pager = `<div class="table-footer"><span>Showing ${rows.length ? pageStart + 1 : 0}–${Math.min(pageStart + INVOICE_PAGE_SIZE, rows.length)} of ${rows.length} documents · page ${page} of ${pages}</span><div class="related">${page > 1 ? '<button type="button" class="button" data-invoice-page="prev">Previous</button>' : ''}${page < pages ? '<button type="button" class="button" data-invoice-page="next">Next</button>' : ''}</div></div>`;
    const cells = {
      date: (r) => `<td class="col col-date">${e(r.date)}</td>`,
      id: (r) => `<td class="col col-id mono">${e(r.id)}</td>`,
      party: (r) => `<td class="col col-party" title="${e(r.party)}">${e(r.party)}</td>`,
      project: (r) => `<td class="col col-project" title="${e(r.project || '')}">${e(r.project || '—')}</td>`,
      due: (r) => `<td class="col col-due">${e(r.due || '—')}</td>`,
      net: (r) => `<td class="col col-net numeric">${money(r.net)}</td>`,
      tax: (r) => `<td class="col col-tax numeric">${money(r.tax)}</td>`,
      gross: (r) => `<td class="col col-gross numeric">${money(r.gross)}</td>`,
      returned: (r) => `<td class="col col-returned numeric">${r.returned ? money(r.returned) : '—'}</td>`,
      paid: (r) => `<td class="col col-paid numeric">${r.paid ? money(r.paid) : '—'}</td>`,
      balance: (r) => `<td class="col col-balance numeric">${money(r.balance)}</td>`,
      state: (r) => `<td class="col col-state">${statusText(invoiceStatus(r), invoiceStatus(r) === 'posted' ? 'good' : invoiceStatus(r) === 'draft' || invoiceStatus(r) === 'pending approval' ? 'warn' : '')}</td>`,
      payment: (r) => { const st = invoicePaymentStatus(r); return `<td class="col col-payment">${statusText(st, ['Paid', 'Settled'].includes(st) ? 'good' : st === 'Returned' || st === 'Cancelled' ? 'warn' : '')}</td>`; },
      inventory: (r) => { const st = invoiceInventoryStatus(r); return `<td class="col col-inventory">${statusText(st, st === 'N/A' ? '' : st === 'Fully received' || st === 'Fully issued' ? 'good' : 'warn')}</td>`; },
    };
    invoiceCustom.forEach(({key, field}) => { cells[key] = (r) => `<td class="col col-custom">${customFieldCell(r, field)}</td>`; });
    return tabs + `<form class="filterbar" data-filter="invoices" data-inv-filter="main">
        ${filterInput('invoices', f.q, 'Number, party, date')}
        <label>From<input type="date" name="from" value="${e(f.from || '')}"></label>
        <label>To<input type="date" name="to" value="${e(f.to || '')}"></label>
        <button class="button" type="button" data-inv-reset="${kind}:main">Reset</button>
      </form>
      <section class="panel">
        <div class="panel-head"><h2>${isSales ? 'Sales invoices' : 'Purchase bills'}</h2><div class="related"><span class="badge">${rows.length} of ${all.length} documents</span><details class="form-menu"><summary class="button">Columns</summary><div class="menu check-menu">${INVOICE_OPTIONAL_COLUMNS.map(([key, label]) => `<label class="menu-check"><input type="checkbox" data-inv-col="${key}" ${INVOICE_VISIBLE.has(key) ? 'checked' : ''}> ${label}</label>`).join('')}</div></details><button class="button" data-export-table>Export CSV</button></div></div>
        <div class="table-scroll" data-hscroll><table class="pay-register inv-register">
          <thead><tr>${cols.map(([key, label, cls]) => {
            const sel = (f.cf && f.cf[key]) || [];
            return `<th class="col col-${key} ${cls || ''}"><div class="th-flex"><button class="sortable" data-inv-sort="main:${key}" aria-sort="${f.sort.key === key ? (f.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">${label}<span class="sort-mark">${f.sort.key === key ? (f.sort.dir === 'asc' ? '▲' : '▼') : ''}</span></button><button type="button" class="col-filter-btn" data-invf="main:${key}" aria-label="Filter ${e(label)}" aria-expanded="false">${icon('chevron')}${sel.length ? `<b>${sel.length}</b>` : ''}</button></div>
              <div class="col-filter-panel" data-invp="main:${key}" hidden><div class="gl-sortrow"><span class="gl-sortlabel">Sort</span><button type="button" class="sort-toggle ${f.sort.key === key ? 'active' : ''}" data-invtoggle="main:${key}">${f.sort.key === key ? (f.sort.dir === 'asc' ? '↑' : '↓') : '↕'}</button></div>
              <div class="ms-searchrow"><input class="ms-search inv-filter-search" type="search" placeholder="Search values" aria-label="Search values"></div>
              <div class="ms-head"><button type="button" class="text-button" data-invall="main:${key}">Select all</button><span class="ms-count">${invoiceColValues(kind, key).length}</span><button type="button" class="text-button" data-invnone="main:${key}">Clear</button></div>
              <div class="ms-list">${invoiceColValues(kind, key).map((v) => `<label class="ms-row"><input class="check" type="checkbox" value="${e(v)}" ${sel.includes(v) ? 'checked' : ''}><span>${e(invoiceColLabel(key, v))}</span></label>`).join('') || '<div class="ms-empty">No values</div>'}</div>
              <div class="gl-applyrow"><button type="button" class="button primary" data-invapply="main:${key}">Apply filter</button></div></div></th>`;
          }).join('')}<th></th></tr></thead>
          <tbody>${pageRows.map((r) => `<tr class="row-link" data-inv-row="${kind}:${e(r.id)}">${cols.map(([key]) => cells[key](r)).join('')}<td><details class="form-menu"><summary class="icon-button" aria-label="Actions">${icon('more')}</summary><div class="menu"><button type="button" data-inv-open="${kind}:${e(r.id)}">Open</button><button type="button" data-inv-return="${kind}:${e(r.id)}">Return</button>${r.session && r.state !== 'cancelled' ? `<button type="button" data-inv-row-cancel="${e(r.id)}">Cancel document</button>` : ''}${r.state === 'cancelled' ? `<button type="button" data-inv-row-delete="${e(r.id)}">Delete document</button>` : ''}</div></details></td></tr>`).join('') || `<tr><td colspan="${cols.length + 1}">No documents match these filters.</td></tr>`}</tbody>
          <tfoot><tr><td colspan="${netIndex}">Total shown · ${rows.length} of ${all.length}</td>${totalCells.map((key) => `<td class="numeric">${money(round2(rows.reduce((n, r) => n + (key === 'paid' ? (r.paid || 0) : Number(r[key] || 0)), 0)))}</td>`).join('')}<td colspan="${trailing}"></td></tr></tfoot>
        </table></div>
        <div class="table-footer">Returned, Paid and Balance follow every return and receipt, partial or complete. Click a row to open the document; the menu also offers its return.</div>${pager}
        ${DOC_AUDIT.filter((a) => a.kind === kind).length ? `<div class="panel-body"><div class="section-title">Document activity</div><div class="table-scroll"><table class="invoice-lines"><thead><tr><th>When</th><th>Action</th><th>Reference</th><th>Detail</th><th>Actor</th></tr></thead><tbody>${DOC_AUDIT.filter((a) => a.kind === kind).slice(-8).reverse().map((a) => `<tr><td>${e(a.at.replace('T', ' ').slice(0, 16))}</td><td>${e(a.action)}</td><td class="mono">${e(a.id)}</td><td>${e(a.detail)}</td><td>${e(a.actor)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
      </section>`;
  }

  function defaultReturnLines(inv) {
    return (inv.lines || []).map((l, index) => {
      const qty = Number(l.qty) || 1;
      const originalNet = invLineNet(l);
      const taxPolicy = inv.accountingPolicy?.taxAfterDiscount ?? inv.taxAfterDiscount ?? TAX_AFTER_DISCOUNT;
      const originalTax = mathLineTax(l, {taxAfterDiscount: taxPolicy});
      return {sourceLine: l.sourceLine || index + 1, item: l.item || '', account: l.account || '', qty: l.qty || '1', returnQty: l.qty || '1', condition: 'sellable', price: String(round2(originalNet / qty)), unitNet: String(originalNet / qty), originalNet, originalTax, taxAfterDiscount: taxPolicy, tax: l.tax || '0', discountType: l.discountType || '', discountValue: l.discountValue || '', added: false};
    });
  }
  function retLineCalc(l) {
    if (l.netAmount !== undefined && l.taxAmount !== undefined) return {net: round2(Number(l.netAmount) || 0), tax: round2(Number(l.taxAmount) || 0), gross: round2(Number(l.netAmount || 0) + Number(l.taxAmount || 0))};
    const qty = Number(l.returnQty) || 0;
    const originalQty = Number(l.originalQty ?? l.qty) || 0;
    const full = l.originalNet !== undefined && originalQty > 0 && Math.abs(qty - originalQty) < 0.000001;
    const unit = Number(l.unitNet ?? l.price) || 0;
    const net = full ? round2(Number(l.originalNet)) : round2(qty * unit);
    const tax = full && l.originalTax !== undefined
      ? round2(Number(l.originalTax))
      : (l.originalTax !== undefined && originalQty > 0 ? round2(Number(l.originalTax) * qty / originalQty) : round2(net * (Number(l.tax) || 0) / 100));
    return {net, tax, gross: round2(net + tax)};
  }
  function cumulativeReturnValue(total, qty, originalQty) {
    const value = Number(total) || 0;
    const quantity = Number(qty) || 0;
    const original = Number(originalQty) || 0;
    if (!(original > 0)) return round2(value);
    if (quantity >= original - 1e-9) return round2(value);
    return round2(value * Math.max(0, quantity) / original);
  }
  function priorReturnState(kind, invoiceId, sourceLine, original, originalNet, originalTax) {
    const prior = RETURNS[kind]
      .filter((row) => row.invoiceId === invoiceId)
      .flatMap((row) => row.lines || [])
      .filter((line) => line.sourceLine !== undefined && line.sourceLine !== '' ? Number(line.sourceLine) === Number(sourceLine) : line.item === original.item);
    let qty = 0; let net = 0; let tax = 0;
    for (const line of prior) {
      const quantity = roundQuantity(Number(line.returnQty) || 0, original.item);
      const throughBefore = cumulativeReturnValue(originalNet, qty, Number(original.qty));
      const throughAfter = cumulativeReturnValue(originalNet, roundQuantity(qty + quantity, original.item), Number(original.qty));
      const taxBefore = cumulativeReturnValue(originalTax, qty, Number(original.qty));
      const taxAfter = cumulativeReturnValue(originalTax, roundQuantity(qty + quantity, original.item), Number(original.qty));
      net = round2(net + (line.netAmount !== undefined ? Number(line.netAmount) : round2(throughAfter - throughBefore)));
      tax = round2(tax + (line.taxAmount !== undefined ? Number(line.taxAmount) : round2(taxAfter - taxBefore)));
      qty = roundQuantity(qty + quantity, original.item);
    }
    return {qty, net, tax};
  }
  function allocateReturnLine(original, qty, prior, taxPolicy = TAX_AFTER_DISCOUNT, originalTax = null) {
    const originalQty = Number(original.qty) || 0;
    const originalNet = invLineNet(original);
    const lineTax = originalTax === null || originalTax === undefined ? mathLineTax(original, {taxAfterDiscount: taxPolicy}) : Number(originalTax);
    const cumulativeQty = roundQuantity(Number(prior.qty || 0) + Number(qty), original.item);
    const net = round2(cumulativeReturnValue(originalNet, cumulativeQty, originalQty) - Number(prior.net || 0));
    const tax = round2(cumulativeReturnValue(lineTax, cumulativeQty, originalQty) - Number(prior.tax || 0));
    return {net: Math.max(0, net), tax: Math.max(0, tax), gross: round2(Math.max(0, net) + Math.max(0, tax)), cumulativeQty};
  }
  function soldUnitCost(invoiceId, itemCode) {
    const sold = STOCK_MOVES.filter((m) => m.invoice === invoiceId && m.item === itemCode && Number(m.qty) < 0);
    const qty = sold.reduce((n, m) => n + Math.abs(Number(m.qty) || 0), 0);
    const value = sold.reduce((n, m) => n + Math.abs(Number(m.value) || 0), 0);
    return qty > 0 ? round2(value / qty) : round2(averageCost(itemCode) || 0);
  }
  // A supplier return consumes the batches actually received on the original
  // purchase before any other open layer. This keeps the stock subledger and
  // the inventory control posting on the same valuation.
  function purchaseReturnPicks(inv, itemCode, warehouse, qty) {
    const picks = [];
    let left = round2(qty);
    const receipts = STOCK_MOVES
      .filter((m) => m.invoice === inv.id && m.item === itemCode && Number(m.qty) > 0 && m.batch)
      .slice()
      .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id).localeCompare(String(b.id)));
    for (const movement of receipts) {
      if (left <= 0.005) break;
      const batch = BATCHES.find((b) => b.id === movement.batch);
      if (!batch || Number(batch.remaining) <= 0.005) continue;
      const take = round2(Math.min(left, Number(batch.remaining)));
      batch.remaining = round2(Number(batch.remaining) - take);
      if (batch.remaining <= 0.005) batch.status = 'depleted';
      picks.push({batch: batch.id, qty: take, unitCost: Number(batch.unitCost ?? movement.unitCost) || 0});
      left = round2(left - take);
    }
    if (left > 0.005) picks.push(...allocateBatches(itemCode, warehouse, left));
    return picks;
  }
  function returnStockCost(kind, inv, l) {
    const qty = Number(l.returnQty) || 0;
    if (!qty || !inv) return 0;
    const item = ITEMS.find((i) => i.code === l.item) || {};
    if (!item.tracked) return 0;
    if (kind === 'sales') return round2(qty * soldUnitCost(inv.id, l.item));
    return round2(retLineCalc(l).net);
  }
  function returnDetail(kind, r) {
    const isSales = kind === 'sales';
    const lines = r.lines || [];
    const posting = r.postingLines || [];
    const debit = round2(posting.reduce((n, l) => n + Number(l.debit || 0), 0));
    const credit = round2(posting.reduce((n, l) => n + Number(l.credit || 0), 0));
    const stockCost = round2(Number(r.restockCost || 0));
    return `<section class="panel">
      <div class="panel-head"><h2>${e(r.id)} · ${isSales ? 'Sales return' : 'Purchase return'}</h2><span class="badge">Against ${e(r.invoiceId)}</span></div>
      <div class="panel-body"><div class="record-summary">
        <div><small>Date</small>${e(r.date)}</div>
        <div><small>${isSales ? 'Customer' : 'Supplier'}</small>${e(r.party)}</div>
        <div><small>Net</small>${money(r.net)}</div>
        <div><small>Tax</small>${money(r.tax)}</div>
        <div><small>Gross credit</small>${money(r.gross)}</div>
        <div><small>Reason</small>${e(r.reason || '—')}</div>
      </div>${r.notes ? `<p class="form-note">${e(r.notes)}</p>` : ''}</div>
      <div class="panel-body"><div class="section-title">Returned lines</div>
        <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th>Account</th><th class="numeric">Return qty</th>${isSales ? '<th>Custody</th>' : ''}<th class="numeric">Unit price</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Gross</th></tr></thead><tbody>
        ${lines.map((l) => {
          const item = ITEMS.find((i) => i.code === l.item) || {};
          const c = retLineCalc(l);
          return `<tr><td>${e(item.code || l.item || '—')}${item.name ? ` · ${e(item.name)}` : ''}</td><td>${e(l.account)}</td><td class="numeric">${e(l.returnQty)}</td>${isSales ? `<td>${item.tracked ? (l.restock === false || l.condition === 'damaged' ? 'Damaged — written off' : 'Sellable — restocked') : 'Not tracked'}</td>` : ''}<td class="numeric">${money(l.price)}</td><td class="numeric">${money(c.net)}</td><td class="numeric">${money(c.tax)}</td><td class="numeric">${money(c.gross)}</td></tr>`;
        }).join('') || `<tr><td colspan="${isSales ? 8 : 7}">No lines retained.</td></tr>`}
        </tbody></table></div></div>
      <div class="panel-body"><div class="section-title">Posted effects</div>
        <div class="table-scroll"><table class="compact-table"><thead><tr><th>Account</th><th>Party</th><th>Project</th><th>Location</th><th class="numeric">Debit</th><th class="numeric">Credit</th></tr></thead><tbody>
        ${posting.map((l) => `<tr><td>${e(l.account)} · ${e((accounts().find((a) => a.code === l.account) || {}).name || '')}</td><td>${e(l.party || '—')}</td><td>${e(l.project || '—')}</td><td>${e(l.location || '—')}</td><td class="numeric">${l.debit ? money(l.debit) : '—'}</td><td class="numeric">${l.credit ? money(l.credit) : '—'}</td></tr>`).join('') || '<tr><td colspan="6">No posting lines retained.</td></tr>'}
        </tbody><tfoot><tr><td colspan="4">Balanced effects</td><td class="numeric">${money(debit)}</td><td class="numeric">${money(credit)}</td></tr></tfoot></table></div>
        <p class="form-note">${isSales ? `Sellable tracked goods reverse inventory and cost of sales at their original cost (${money(stockCost)}). Damaged goods stay written off: revenue and tax reverse, but their cost remains expensed and no stock returns.` : 'Tracked goods return to the supplier at net; the payable and input tax reverse.'}</p>
      </div>
      <div class="panel-body"><div class="related"><button type="button" class="button" data-inv-open="${kind === 'sales' ? 'sales' : 'purchases'}:${e(r.invoiceId)}">Open original document</button><button type="button" class="button" data-return-back>Back to returns</button></div></div>
    </section>`;
  }
  function returnEditor(kind, invoiceId) {
    const isSales = kind === 'sales';
    const existing = invoiceId ? RETURNS[kind].find((r) => r.id === invoiceId) : null;
    if (existing) return returnDetail(kind, existing);
    const open = invoiceRows(kind).filter((r) => r.balance > 0 && (r.state || 'posted') === 'posted');
    const draft = RET_DRAFT[kind];
    if (invoiceId && draft.invoice !== invoiceId) {
      const inv = open.find((r) => r.id === invoiceId);
      draft.invoice = invoiceId;
      draft.lines = inv ? defaultReturnLines(inv) : [];
    }
    const selected = open.find((r) => r.id === draft.invoice) || null;
    const lines = selected ? (draft.lines.length ? draft.lines : defaultReturnLines(selected)) : [];
    const totals = lines.reduce((n, l) => { const c = retLineCalc(l); return {net: round2(n.net + c.net), tax: round2(n.tax + c.tax), gross: round2(n.gross + c.gross)}; }, {net: 0, tax: 0, gross: 0});
    const rows = lines.map((l, i) => `<tr data-ret-line="${i}" data-source-line="${e(l.sourceLine || i + 1)}">
      <td><select data-ret-field="item" class="inline-input" aria-label="Return line ${i + 1} item"><option value="">Choose item</option>${activeItems().map((it) => `<option value="${e(it.code)}" ${it.code === l.item ? 'selected' : ''}>${e(it.code)} · ${e(it.name)}</option>`).join('')}</select></td>
      <td><select data-ret-field="account" class="inline-input">${accounts().filter((a) => (isSales ? a.type === 'income' : a.type === 'expense')).map((a) => `<option value="${a.code}" ${a.code === l.account ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></td>
      <td class="numeric">${e(l.qty)}</td>
      <td><input class="numeric" data-ret-field="returnQty" value="${e(l.returnQty)}" inputmode="decimal" aria-label="Return quantity ${i + 1}"></td>
      ${isSales ? `<td><select data-ret-field="condition" class="inline-input" aria-label="Custody for line ${i + 1}"><option value="sellable" ${l.condition !== 'damaged' ? 'selected' : ''}>Sellable — restock</option><option value="damaged" ${l.condition === 'damaged' ? 'selected' : ''}>Damaged — write off</option></select></td>` : ''}
      <td class="numeric" data-price="${e(l.price)}">${l.added ? `<input class="numeric" data-ret-field="price" value="${e(l.price)}" inputmode="decimal" aria-label="Return unit price ${i + 1}">` : money(l.price)}</td>
      <td class="numeric" data-ret-net>${money(retLineCalc(l).net)}</td>
      <td><input class="numeric" data-ret-field="tax" value="${e(l.tax)}" inputmode="decimal" aria-label="Return tax rate ${i + 1}"></td>
      <td class="numeric" data-ret-tax>${money(retLineCalc(l).tax)}</td>
      <td class="numeric" data-ret-gross>${money(retLineCalc(l).gross)}</td>
      <td><button type="button" class="text-button" data-ret-remove="${i}">Remove</button></td>
    </tr>`).join('');
    return `<section class="panel">
      <div class="panel-head"><h2>New ${isSales ? 'sales return' : 'purchase return'}</h2><span class="badge">Against the original document</span></div>
      <form data-return-form="${kind}" data-form-def="${isSales ? 'Sales return' : 'Purchase return'}">
        <div class="panel-body form-grid">
          <label>Original document<select name="invoice" class="inline-input" required><option value="">Choose a document</option>${open.map((r) => `<option value="${e(r.id)}" ${selected && selected.id === r.id ? 'selected' : ''}>${e(r.id)} · ${e(r.party)} · ${e(r.date)}</option>`).join('')}</select></label>
          <label>Date<input name="date" type="date" value="${e(draft.date)}" required></label>
          <label>Reason<select name="reason" class="inline-input">${['Damaged goods', 'Wrong item', 'Over-delivery', 'Price correction', 'Other'].map((r) => `<option ${draft.reason === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
          <label class="wide">Notes<input name="notes" maxlength="120" value="${e(draft.notes || '')}" placeholder="What is being returned"></label>
          ${customFieldInputs(isSales ? 'Sales return' : 'Purchase return', {})}
        </div>
        ${selected ? `<div class="panel-body"><div class="record-summary"><div><small>${isSales ? 'Customer' : 'Supplier'}</small>${e(selected.party)}</div><div><small>Invoice</small>${e(selected.id)}</div><div><small>Invoice total</small>${money(selected.gross)}</div><div><small>Already returned</small>${money(selected.returned)}</div></div>
          <p class="form-note">The complete document is loaded below. Change the returned quantity or amount per row. The refund or credit goes to the party's own control account (${isSales ? 'receivable' : 'payable'}); if the document was already paid, the party balance becomes a credit rather than a separate refund account.</p></div>
          <div class="panel-body"><div class="section-title">Lines returned</div>
            <div class="table-scroll"><table class="invoice-lines ret-items"><thead><tr><th>Item</th><th>Account</th><th class="numeric">Qty sold</th><th class="numeric">Return qty</th>${isSales ? '<th>Custody</th>' : ''}<th class="numeric">Unit price</th><th class="numeric">Net</th><th class="numeric">Tax %</th><th class="numeric">Tax</th><th class="numeric">Total</th><th></th></tr></thead>
            <tbody>${rows || `<tr><td colspan="${isSales ? 11 : 10}">This document has no lines.</td></tr>`}</tbody>
            <tfoot><tr><td colspan="${isSales ? 6 : 5}">Return total</td><td class="numeric" data-ret-total-net>${money(totals.net)}</td><td></td><td class="numeric" data-ret-total-tax>${money(totals.tax)}</td><td class="numeric" data-ret-total-gross><strong>${money(totals.gross)}</strong></td><td></td></tr></tfoot></table></div>
            <div class="related"><button type="button" class="button" data-ret-add>Add return row</button></div>
          </div>
          <div class="panel-body form-grid">${(() => {
            const retAuthority = (TAX_AUTHORITIES.find((a) => a.id === selected.taxAuthority) || defaultAuthorityFor(isSales ? 'output' : 'input')).name;
            const entry = isSales
              ? [{account: '404001', party: '', debit: totals.net, credit: 0}, {account: TAX_DEFAULTS.output, party: '', authority: retAuthority, debit: totals.tax, credit: 0}, {account: selected.controlAccount || receivableControl(), party: selected.party, debit: 0, credit: totals.gross}]
              : (() => {
                const trackedNet = round2(lines.filter((l) => (ITEMS.find((i) => i.code === l.item) || {}).tracked).reduce((n, l) => n + retLineCalc(l).net, 0));
                const otherNet = round2(totals.net - trackedNet);
                const rows = [{account: selected.controlAccount || payableControl(), party: selected.party, debit: totals.gross, credit: 0}, {account: TAX_DEFAULTS.input, party: '', authority: retAuthority, debit: 0, credit: totals.tax}];
                if (otherNet) rows.push({account: '505001', party: '', debit: 0, credit: otherNet});
                if (trackedNet) rows.push({account: itemAccountFor('inventory'), party: '', debit: 0, credit: trackedNet});
                return rows;
              })();
            const tracked = lines.filter((l) => (ITEMS.find((i) => i.code === l.item) || {}).tracked);
            const invValue = round2(tracked.reduce((n, l) => n + retLineCalc(l).net, 0));
            return ledgerIllustration(isSales ? 'Illustrative sales return' : 'Illustrative purchase return', entry, isSales ? 'Sales returns and output tax reverse against the customer receivable. Inventory and cost of sales reverse separately below.' : 'The payable is debited; input tax is credited. Non-tracked lines credit purchase returns, tracked lines credit inventory at their net amount.');
          })()}${(() => {
            if (!isSales) return '';
            const restock = lines.filter((l) => (ITEMS.find((i) => i.code === l.item) || {}).tracked && l.condition !== 'damaged');
            const invValue = round2(restock.reduce((n, l) => n + returnStockCost('sales', selected, l), 0));
            return invValue ? ledgerIllustration('Illustrative inventory reversal', [{account: '103001', party: '', debit: invValue, credit: 0}, {account: '501001', party: '', debit: 0, credit: invValue}], 'Sellable returned goods come back into inventory at their original cost, reversing cost of sales. Damaged goods stay written off and do not reverse inventory or cost of sales.') : '';
          })()}</div>` : '<div class="panel-body"><p class="form-note">Choose the original document first; its complete line detail then appears here.</p></div>'}
        <div class="panel-body"><div class="related"><button class="button primary" ${selected ? '' : 'disabled'}>Save return</button><button type="button" class="button" data-form-cancel>Cancel</button></div>
          <p class="form-note">A return keeps the original document and reduces its balance. It is numbered in the return series and retains the original inventory cost and refund relationship. For sales returns, choose whether each tracked line is sellable and returns to stock or damaged and stays written off.</p></div>
      </form>
    </section>`;
  }
  function captureInvoice(kind, root) {
    const isSales = kind === 'sales';
    const form = root.querySelector('[data-invoice-form]');
    const draft = INV_DRAFT[invKey(kind)];
    if (!form) return draft;
    const val = (tr, sel) => { const el = tr.querySelector(sel); return el ? el.value : ''; };
    const v = Object.fromEntries(new FormData(form));
    const lines = [...root.querySelectorAll('[data-inv-line]')].map((tr, index) => ({
      item: val(tr, '[data-inv-field="item"]'),
      account: val(tr, '[data-inv-field="account"]'),
      project: val(tr, '[data-inv-field="project"]'),
      qty: val(tr, '[data-inv-field="qty"]'),
      price: val(tr, '[data-inv-field="price"]'),
      discountType: val(tr, '[data-inv-field="discountType"]'),
      discountValue: val(tr, '[data-inv-field="discountValue"]'),
      tax: val(tr, '[data-inv-field="tax"]'),
      custom: Object.fromEntries([...root.querySelectorAll(`[data-line-custom="${index}"]`)].map((el) => [el.dataset.lineField, el.value])),
    }));
    const withholding = [...root.querySelectorAll('[data-inv-wht]')].map((tr) => ({
      type: val(tr, '[data-wht-field="type"]'),
      rate: val(tr, '[data-wht-field="rate"]'),
      custom: val(tr, '[data-wht-field="custom"]'),
      basis: val(tr, '[data-wht-field="basis"]'),
    }));
    INV_PAY[kind] = v.recordPayment === 'yes';
    draft.commissionPlan = v.commissionPlan || '';
    draft.commissionEmployee = v.commissionEmployee || '';
    const tenderRows = [...root.querySelectorAll('[data-inv-tender]')].map((tr) => ({
      method: val(tr, '[data-inv-tender-field="method"]'),
      account: val(tr, '[data-inv-tender-field="account"]'),
      amount: val(tr, '[data-inv-tender-field="amount"]'),
    }));
    if (tenderRows.length) INV_TENDERS[kind] = tenderRows;
    const advances = [...root.querySelectorAll('[data-inv-adv-row]')].map((tr) => ({
      advance: (tr.querySelector('[data-inv-adv]') || {}).value || '',
      amount: (tr.querySelector('[data-inv-adv-amount]') || {}).value || '',
    }));
    const custom = readCustomFields(form, isSales ? 'Sales invoice' : 'Purchase bill', draft.custom || {});
    Object.assign(draft, {party: v.party, date: v.date, due: v.due, terms: v.terms, reference: v.reference, location: v.location, description: v.description, lines, withholding, advances, taxAuthority: v.taxAuthority || draft.taxAuthority || '', stockMove: v.stockMove || 'no', warehouse: v.warehouse || 'HQ', custom});
    return draft;
  }
  const invoiceCancellationImpact = (target) => {
    const kind = target?.kind === 'purchase' ? 'purchase' : 'sales';
    if (!target) return {ok: false, reason: 'Document not found.'};
    if (target.state === 'cancelled') return {ok: false, reason: 'This document is already cancelled.', reconciled: true};
    const links = invoiceLinks(target.id, kind);
    if (links.returns.length) return {ok: false, reason: `Cancellation is blocked while ${links.returns.length} return/credit note remains linked. Resolve the returns first; a genuine return is a subsequent economic event, not a cancellation.`, links};
    const stockPreview = links.stock.length ? previewInventoryCancellationCollection(links.stock) : {ok: true, movements: 0, affected: 0, removedValue: 0, cogsDelta: 0, stockValueDelta: 0, originalClosingValue: 0, correctedClosingValue: 0, destinations: {}};
    if (!stockPreview.ok) return {ok: false, reason: `Cancellation blocked: ${stockPreview.reason}`, links};
    return {ok: true, links, stockPreview, paid: allocatedToInvoice(links.payments, target.id), advanceApplied: round2(links.advances.reduce((n, a) => n + Number(a.amount || 0), 0)), stockValue: stockPreview.removedValue, cogsDelta: stockPreview.cogsDelta, affectedIssues: stockPreview.affected};
  };
  const cancelInvoiceDocument = (target, {date = BUSINESS_TODAY, reason = 'Erroneous transaction cancelled'} = {}) => {
    const kind = target?.kind === 'purchase' ? 'purchase' : 'sales';
    if (target && target.date && String(date) < String(target.date)) return {ok: false, reason: `A cancellation dated ${date} cannot precede the document dated ${target.date}.`};
    const impact = invoiceCancellationImpact(target);
    if (!impact.ok) return impact;
    const {links, paid} = impact;
    try {
      runTransaction(() => {
        releaseInvoiceAllocations(links.payments, target.id, date, `Invoice ${target.id} cancelled: ${reason}`);
        links.payments.forEach((payment) => releaseSettlementEvents({settlementId: payment.id, documentId: target.id, date, reason: `Invoice ${target.id} cancelled: ${reason}`}));
        CREDIT_APPLICATIONS.filter((row) => creditApplicationRemaining(row) > 0.005 && (row.sourceId === target.id || row.targetId === target.id)).forEach((row) => {
          releaseCreditApplicationAmount(row, {date, reason: `Document ${target.id} cancelled: ${reason}`});
        });
        links.advances.forEach((a) => {
          const advance = ADVANCES.find((x) => x.id === a.advanceId);
          if (advance) advance.applied = round2(Math.max(0, Number(advance.applied || 0) - Number(a.amount || 0)));
          a.releasedAt = date; a.releasedBy = target.id; a.releaseReason = 'Invoice cancelled';
          a.releaseHistory = [...(a.releaseHistory || []), {date, reason: 'Invoice cancelled', by: target.id}];
          releaseSettlementEvents({settlementId: a.id, documentId: target.id, date, reason: 'Invoice cancelled'});
        });
        if (links.stock.length) {
          const applied = applyInventoryCancellationCollection(links.stock, {date, source: 'Invoice cancellation', sourceId: target.id});
          if (!applied.ok) throw new Error(applied.reason);
        }
        const commissions = reverseCommissionForSource({sourceDocId: target.id, date, sourceId: 'CANCEL-' + target.id, reason: `Invoice ${target.id} cancelled: ${reason}`});
        if (!commissions.ok) throw new Error(commissions.reason);
        target.state = 'cancelled'; target.cancelledAt = date; target.cancellationReason = reason;
        auditDoc('cancel', target.id, `Cancelled; ${links.payments.length} settlements retained/unallocated, ${links.stock.length} stock movements reversed`, kind);
      }, 'invoice-cancel');
    } catch (error) {
      return {ok: false, reason: `Cancellation failed; nothing was changed: ${error.message}`};
    }
    return {ok: true, target, paid, stockMovements: links.stock.length, stockValue: impact.stockValue, cogsDelta: impact.cogsDelta, affectedIssues: impact.affectedIssues};
  };
  function bindInvoices(kind, rerender, notify, navigate, dirty) {
    const isSales = kind === 'sales';
    const tabOf = kind === 'sales' ? 'invoices' : 'bills';
    const docModule = kind === 'sales' ? 'sales' : 'purchases';
    const goBack = () => navigate({module: docModule, tab: tabOf});
    document.querySelector('[data-return-back]')?.addEventListener('click', () => { INV_TAB[kind] = 'returns'; goBack(); });
    document.querySelectorAll('[data-invoice-page]').forEach((b) => b.addEventListener('click', () => { INVOICE_PAGE = Math.max(1, INVOICE_PAGE + (b.dataset.invoicePage === 'next' ? 1 : -1)); rerender(); }));
    document.querySelectorAll('[data-return-page]').forEach((b) => b.addEventListener('click', () => { RETURN_PAGE = Math.max(1, RETURN_PAGE + (b.dataset.returnPage === 'next' ? 1 : -1)); rerender(); }));
    document.querySelectorAll('[data-return-col]').forEach((input) => input.addEventListener('change', () => { if (input.checked) RETURN_VISIBLE.add(input.dataset.returnCol); else RETURN_VISIBLE.delete(input.dataset.returnCol); rerender(); }));
    document.querySelectorAll('[data-inv-col]').forEach((input) => input.addEventListener('change', () => {
      if (input.checked) INVOICE_VISIBLE.add(input.dataset.invCol); else INVOICE_VISIBLE.delete(input.dataset.invCol);
      rerender();
    }));
    const statutorySection = document.querySelector('.statutory-panel')?.closest('section');
    const routeModule = new URLSearchParams(location.hash.slice(1)).get('module');
    if (statutorySection && routeModule === docModule) {
      const statCode = new URLSearchParams(location.hash.slice(1)).get('code') || statutorySection.querySelector('.panel-head h2')?.textContent.trim() || '';
      const statSource = invoiceRows(kind).find((r) => r.id === statCode);
      statutorySection.querySelectorAll('[data-stat-submit]').forEach((b) => b.addEventListener('click', () => {
        const authority = b.dataset.statSubmit;
        if (!statSource) { notify('Open a posted invoice before submitting.'); return; }
        if (!accessCan('integrations', authority.toLowerCase(), 'transmit') && !accessCan('integrations', authority.toLowerCase() + '-register', 'transmit')) { notify('The current user is not permitted to transmit this statutory invoice.'); return; }
        try { const result = simulateSubmission({authority, invoice: statSource, user: currentUser().name}); notify(`${authority} ${result.simulated ? 'simulated acknowledgement' : result.status} recorded for ${statSource.id}. No data left SAVEN.`); rerender(); } catch (error) { notify(error.message); }
      }));
      statutorySection.querySelectorAll('[data-stat-print]').forEach((b) => b.addEventListener('click', () => {
        if (!statSource) return;
        const authority = b.dataset.statPrint === 'standard' ? '' : b.dataset.statPrint;
        if (!authority) {
          openPrintDialog({snapshot: buildInvoiceSnapshot(statSource, {kind, state: statSource.state}), defaultAudience: 'party', onNotify: notify});
          return;
        }
        printDocument(invoicePrintHtml(statSource, authority, submissionFor(statSource.id, authority), null));
      }));
    }
    const openInvoicePayment = (target) => {
      if (!target || target.state === 'cancelled') return;
      const balance = round2(target.balance ?? target.netDue ?? target.gross ?? 0);
      if (balance <= 0.005) { notify(`${target.id} is already settled; no balance is open.`); return; }
      PAY_FORM = {direction: kind === 'sales' ? 'receive' : 'pay', party: target.party, date: target.date || '2026-11-30', notes: `Settlement of ${target.id}`, lines: [{doc: target.id, method: 'bank', account: '', amount: balance.toFixed(2)}]};
      notify('Payment form prepared from ' + target.id + '. Choose the account and save.');
      navigate({module: 'accounting', tab: 'payments', mode: 'editor'});
    };
    const openInvoiceStock = (target) => {
      if (!target || target.state === 'cancelled') return;
      navigate({module: 'inventory', tab: 'movements', mode: 'editor', form: kind === 'sales' ? 'invoice-stock-sales' : 'invoice-stock-purchase', code: target.id});
    };
    const requireInvoiceAction = (target, action) => {
      const moduleId = target?.kind === 'purchase' ? 'purchases' : 'sales';
      const pageId = target?.kind === 'purchase' ? 'bills' : 'invoices';
      if (!accessCan(moduleId, pageId, action)) throw new Error(`The current user is not permitted to ${action} this document.`);
    };
    const cancelInvoice = (target) => {
      if (!target) return;
      requireInvoiceAction(target, 'cancel');
      const impact = invoiceCancellationImpact(target);
      if (!impact.ok) { notify(impact.reason); return; }
      const preview = [`${target.id} cancellation impact`, '', `Receivable/payable effect: ${money(target.netDue ?? target.gross)}`, `Settlements to unallocate (payments are retained): ${money(impact.paid)}`, `Stock movements to reverse: ${impact.links.stock.length} · value ${money(impact.stockValue)}`, `Downstream inventory issues recalculated: ${impact.affectedIssues} · COGS/destination difference ${money(impact.cogsDelta)}`, `Inventory value change: ${money(impact.stockPreview.stockValueDelta)} · closing ${money(impact.stockPreview.originalClosingValue)} → ${money(impact.stockPreview.correctedClosingValue)}`, `Advance applications to release: ${money(impact.advanceApplied)}`, `Returns: ${impact.links.returns.length} (must be resolved first)`, '', 'Confirm cancellation? The document stays in the register as Cancelled; genuine settlements are preserved as unallocated party funds.'].join('\n');
      if (!window.confirm(preview)) return;
      const result = cancelInvoiceDocument(target, {date: BUSINESS_TODAY, reason: 'Erroneous transaction cancelled'});
      if (!result.ok) { notify(result.reason); return; }
      notify(`${target.id} cancelled. Settlements were retained as unallocated funds; stock and advances were corrected atomically. The document remains in the register.`);
      goBack();
    };
    const deleteInvoice = (target) => {
      if (!target) return;
      requireInvoiceAction(target, 'delete');
      if (target.state !== 'cancelled') { notify('Cancel the document before deleting it.'); return; }
      const links = invoiceLinks(target.id, kind);
      if (links.payments.length || links.stock.length || links.returns.length || links.advances.length) { notify('Linked documents or settlements remain. Resolve them before deleting; genuine cash movements cannot be deleted with the invoice.'); return; }
      target.deleted = true; target.deletedAt = BUSINESS_TODAY;
      auditDoc('delete', target.id, 'Logically deleted from ordinary registers; original and audit retained', kind);
      notify(`${target.id} removed from ordinary registers and search. Its identity, history and audit remain retained and the number is not reused.`);
      goBack();
    };
    document.querySelectorAll('[data-inv-tab]').forEach((b) => b.addEventListener('click', () => {
      const [k, t] = b.dataset.invTab.split(':');
      if (k !== kind) return;
      INV_TAB[kind] = t;
      rerender();
    }));
    const invFilter = (scope) => scope === 'returns' ? FILTERS.invoiceReturns : FILTERS.invoices;
    document.querySelector('[data-inv-reset]')?.addEventListener('click', () => {
      const scope = document.querySelector('[data-inv-reset]').dataset.invReset.split(':')[1];
      if (scope === 'returns') Object.assign(FILTERS.invoiceReturns, {q: '', from: '', to: '', cf: {}});
      else Object.assign(FILTERS.invoices, {q: '', from: '', to: '', party: '', cf: {}});
      rerender();
    });
    document.querySelectorAll('[data-inv-sort]').forEach((b) => b.addEventListener('click', () => {
      const [scope, key] = b.dataset.invSort.split(':');
      const f = invFilter(scope);
      f.sort = {key, dir: f.sort.key === key && f.sort.dir === 'asc' ? 'desc' : 'asc'};
      rerender();
    }));
    let invOpen = '';
    const closeInvMenus = (except) => {
      document.querySelectorAll('[data-invp]').forEach((p) => { if (p !== except) p.hidden = true; });
      document.querySelectorAll('[data-invf]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    };
    const openInvMenu = (scope, key) => {
      const btn = document.querySelector(`[data-invf="${scope}:${key}"]`);
      const panel = document.querySelector(`[data-invp="${scope}:${key}"]`);
      if (!btn || !panel) return;
      closeInvMenus(panel);
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      const r = btn.getBoundingClientRect();
      panel.classList.add('col-filter-panel--fixed');
      const left = r.left > window.innerWidth / 2 ? r.right - 270 : r.left;
      panel.style.left = Math.round(Math.min(Math.max(8, left), window.innerWidth - 278)) + 'px';
      const top = Math.round(r.bottom + 4);
      panel.style.top = top + 'px';
      panel.style.maxHeight = Math.max(220, Math.min(380, window.innerHeight - top - 12)) + 'px';
      const search = panel.querySelector('.inv-filter-search');
      if (search) { search.value = ''; search.focus(); }
      invOpen = scope + ':' + key;
    };
    document.querySelectorAll('[data-invf]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const [scope, key] = b.dataset.invf.split(':');
      if (invOpen === b.dataset.invf) { closeInvMenus(); invOpen = ''; return; }
      openInvMenu(scope, key);
    }));
    document.addEventListener('click', (ev) => {
      if (ev.target.closest('.col-filter-panel') || ev.target.closest('[data-invf]')) return;
      closeInvMenus(); invOpen = '';
    });
    document.querySelectorAll('[data-invp]').forEach((panel) => {
      panel.addEventListener('click', (ev) => ev.stopPropagation());
      panel.querySelector('.inv-filter-search')?.addEventListener('input', (ev) => {
        const q = ev.target.value.toLowerCase();
        panel.querySelectorAll('.ms-row').forEach((row) => { row.hidden = q && !row.textContent.toLowerCase().includes(q); });
      });
      panel.querySelector('[data-invall]')?.addEventListener('click', () => { panel.querySelectorAll('input[type=checkbox]').forEach((b) => { if (!b.closest('.ms-row').hidden) b.checked = true; }); });
      panel.querySelector('[data-invnone]')?.addEventListener('click', () => { panel.querySelectorAll('input[type=checkbox]').forEach((b) => { b.checked = false; }); });
    });
    document.querySelectorAll('[data-invapply]').forEach((b) => b.addEventListener('click', () => {
      const [scope, key] = b.dataset.invapply.split(':');
      const panel = document.querySelector(`[data-invp="${scope}:${key}"]`);
      const f = invFilter(scope);
      f.cf = {...(f.cf || {}), [key]: [...panel.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.value)};
      closeInvMenus(); invOpen = '';
      rerender();
    }));
    document.querySelectorAll('[data-invtoggle]').forEach((b) => b.addEventListener('click', () => {
      const [scope, key] = b.dataset.invtoggle.split(':');
      const f = invFilter(scope);
      f.sort = {key, dir: f.sort.key === key && f.sort.dir === 'asc' ? 'desc' : 'asc'};
      closeInvMenus(); invOpen = '';
      rerender();
    }));
    document.querySelectorAll('[data-inv-row]').forEach((tr) => tr.addEventListener('click', (ev) => {
      if (ev.target.closest('details, button, select, input, a')) return;
      const [k, id] = tr.dataset.invRow.split(':');
      if (k !== kind) return;
      navigate({module: docModule, tab: tabOf, mode: 'editor', form: 'invoice', code: id});
    }));
    document.querySelectorAll('[data-inv-open]').forEach((b) => b.addEventListener('click', () => {
      const [k, id] = b.dataset.invOpen.split(':');
      if (k !== kind) return;
      navigate({module: docModule, tab: tabOf, mode: 'editor', form: 'invoice', code: id});
    }));
    document.querySelectorAll('[data-inv-row-cancel]').forEach((b) => b.addEventListener('click', () => cancelInvoice(INVOICES.find((x) => x.id === b.dataset.invRowCancel))));
    document.querySelectorAll('[data-inv-row-delete]').forEach((b) => b.addEventListener('click', () => deleteInvoice(INVOICES.find((x) => x.id === b.dataset.invRowDelete))));
    document.querySelectorAll('[data-inv-return]').forEach((b) => b.addEventListener('click', () => {
      const [k, id] = b.dataset.invReturn.split(':');
      if (k !== kind) return;
      navigate({module: docModule, tab: tabOf, mode: 'editor', form: 'return', code: id});
    }));
    document.querySelectorAll('[data-new-return]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.newReturn !== kind) return;
      navigate({module: docModule, tab: tabOf, mode: 'editor', form: 'return', code: ''});
    }));
    document.querySelectorAll('[data-inv-open-return]').forEach((b) => b.addEventListener('click', () => {
      const [k, id] = b.dataset.invOpenReturn.split(':');
      if (k !== kind) return;
      navigate({module: docModule, tab: tabOf, mode: 'editor', form: 'return', code: id});
    }));

    const root = document.querySelector(`[data-invoice-form="${kind}"]`)?.closest('section');
    if (root) {
      const form = root.querySelector(`[data-invoice-form="${kind}"]`);
      document.querySelector('[data-form-cancel]')?.addEventListener('click', goBack);
      form?.addEventListener('submit', (ev) => ev.preventDefault());
      const editingCode = form?.querySelector('[name="editingCode"]')?.value || root.querySelector('.panel-head h2')?.textContent.trim() || '';
      const sourceNow = editingCode ? invoiceRows(kind).find((r) => r.id === editingCode) : null;
      root.querySelectorAll('[data-stat-submit]').forEach((b) => b.addEventListener('click', () => {
        const authority = b.dataset.statSubmit;
        if (!sourceNow) { notify('Open a posted invoice before submitting.'); return; }
        if (!accessCan('integrations', authority.toLowerCase(), 'transmit') && !accessCan('integrations', authority.toLowerCase() + '-register', 'transmit')) { notify('The current user is not permitted to transmit this statutory invoice.'); return; }
        try {
          const result = simulateSubmission({authority, invoice: sourceNow, user: currentUser().name});
          notify(`${authority} ${result.simulated ? 'simulated acknowledgement' : result.status} recorded for ${sourceNow.id}. No data left SAVEN.`);
          rerender();
        } catch (error) { notify(error.message); }
      }));
      root.querySelectorAll('[data-stat-print]').forEach((b) => b.addEventListener('click', () => {
        if (!sourceNow) return;
        const authority = b.dataset.statPrint === 'standard' ? '' : b.dataset.statPrint;
        const submission = authority ? submissionFor(sourceNow.id, authority) : null;
        if (!authority) {
          openPrintDialog({snapshot: buildInvoiceSnapshot(sourceNow, {kind, state: sourceNow.state}), defaultAudience: 'party', onNotify: notify});
          return;
        }
        printDocument(invoicePrintHtml(sourceNow, authority, submission, null));
      }));
      root.querySelector('[data-inv-menu-return]')?.addEventListener('click', () => { if (sourceNow) navigate({module: docModule, tab: tabOf, mode: 'editor', form: 'return', code: sourceNow.id}); });
      root.querySelector('[data-inv-menu-duplicate]')?.addEventListener('click', () => { if (!sourceNow) return; if ((sourceNow.lines || []).some((l) => !l.item || !ITEMS.some((i) => i.code === l.item))) { notify('This sample document has no item codes; create a new document instead of duplicating it.'); return; } const copy = {...sourceNow, id: nextInvoiceNumber(kind), date: '2026-11-30', due: '2026-12-30', session: true, state: 'draft'}; INVOICES.push({...copy, kind, net: sourceNow.net, tax: sourceNow.tax, gross: sourceNow.gross, netDue: sourceNow.netDue ?? sourceNow.gross}); notify('Document duplicated into a new draft.'); navigate({module: docModule, tab: tabOf, mode: 'editor', form: 'invoice', code: copy.id}); });
      root.querySelector('[data-inv-menu-submit]')?.addEventListener('click', () => { const target = INVOICES.find((x) => x.id === editingCode); if (!target) return; target.state = 'pending'; const request = approvalRequest(target, kind); auditDoc('submit', target.id, 'Submitted for approval ' + request.id, kind); notify(`${target.id} submitted for approval as ${request.id}.`); goBack(); });
      root.querySelector('[data-inv-menu-approve]')?.addEventListener('click', () => { const target = INVOICES.find((x) => x.id === editingCode); if (!target) return; target.state = 'posted'; freezeInvoicePosting(target, kind); approvalRecordDecision(target.id, 'approved', 'Approved and posted from the document.'); auditDoc('approve', target.id, 'Approved and posted', kind); notify(`${target.id} approved and posted.`); goBack(); });
      root.querySelector('[data-inv-menu-return-draft]')?.addEventListener('click', () => { const target = INVOICES.find((x) => x.id === editingCode); if (!target) return; target.state = 'draft'; approvalRecordDecision(target.id, 'returned', 'Returned to draft by approver.'); auditDoc('return', target.id, 'Returned to draft by approver', kind); notify(`${target.id} returned to draft.`); goBack(); });
      root.querySelector('[data-inv-menu-cancel]')?.addEventListener('click', (ev) => { ev.stopImmediatePropagation(); const routeCode = new URLSearchParams(location.hash.slice(1)).get('code'); const target = INVOICES.find((x) => x.id === editingCode) || INVOICES.find((x) => x.id === routeCode); cancelInvoice(target); });
      root.querySelector('[data-inv-menu-delete]')?.addEventListener('click', () => deleteInvoice(INVOICES.find((x) => x.id === editingCode)));
      root.querySelector('[data-inv-menu-payment]')?.addEventListener('click', () => openInvoicePayment(sourceNow));
      root.querySelector('[data-inv-menu-stock]')?.addEventListener('click', () => openInvoiceStock(sourceNow));
      root.querySelector('[data-inv-print]')?.addEventListener('click', () => {
        const current = invoiceRows(kind).find((row) => row.id === (form?.querySelector('[name="editingCode"]')?.value || '')) || null;
        if (!current) { notify('Save the draft before printing it as a document.'); return; }
        openPrintDialog({snapshot: buildInvoiceSnapshot(current, {kind, state: current.state}), defaultAudience: 'party', onNotify: notify});
      });
      const recalc = () => {
        const d = captureInvoice(kind, root);
        const t = invoiceTotals(kind, d.lines);
        const wht = invoiceWhtTotal(d.withholding, t);
        const due = invoiceNetDue(t, d.withholding);
        root.querySelectorAll('[data-inv-line]').forEach((tr, i) => {
          const net = tr.querySelector('[data-line-net]'); if (net) net.textContent = money(invLineNet(d.lines[i]));
          const gross = tr.querySelector('[data-line-gross]'); if (gross) gross.textContent = money(invLineGross(d.lines[i]));
        });
        const put = (sel, value) => root.querySelectorAll(sel).forEach((el) => { el.textContent = value; });
        put('[data-inv-base]', money(t.base));
        put('[data-inv-base2]', money(t.base));
        put('[data-inv-discount]', (t.discount ? '−' : '') + money(t.discount));
        put('[data-inv-discount2]', (t.discount ? '−' : '') + money(t.discount));
        put('[data-inv-net]', money(t.net));
        put('[data-inv-net2]', money(t.net));
        put('[data-inv-tax]', money(t.tax));
        put('[data-inv-gross]', money(t.gross));
        put('[data-inv-gross2]', money(t.gross));
        put('[data-inv-wht-total]', money(wht));
        const tenders = [...root.querySelectorAll('[data-inv-tender]')].map((tr) => Number(tr.querySelector('[data-inv-tender-field="amount"]').value) || 0);
        const paid = round2(tenders.reduce((n, x) => n + x, 0));
        const advTotal = round2((d.advances || []).reduce((n, a) => n + (Number(a.amount) || 0), 0));
        put('[data-inv-due]', money(due));
        put('[data-inv-adv-total]', money(advTotal));
        put('[data-inv-balance]', money(round2(Math.max(due - Math.min(paid, due) - advTotal, 0))));
        put('[data-inv-diff]', money(round2(Math.max(due - Math.min(paid, due) - advTotal, 0))));
        put('[data-inv-paid]', money(paid));
        root.querySelectorAll('[data-inv-badge]').forEach((el) => { el.textContent = (kind === 'sales' ? 'Receivable' : 'Payable') + ' ' + money(due); });
        root.querySelectorAll('[data-inv-wht]').forEach((tr, i) => { const cell = tr.querySelector('[data-wht-amount]'); if (cell) cell.textContent = money(whtAmount(d.withholding[i], t)); });
      };
      form?.addEventListener('input', (ev) => {
        if (!ev.target.matches('[data-inv-field="qty"], [data-inv-field="price"], [data-inv-field="discountValue"], [data-inv-field="tax"], [data-wht-field="custom"], [data-inv-tender-field="amount"], [data-inv-adv], [data-inv-adv-amount]')) return;
        captureInvoice(kind, root);
        recalc();
      });
      form?.addEventListener('change', (ev) => {
        const isSelect = ev.target.matches('select');
        const numeric = ev.target.matches('[data-inv-field="qty"], [data-inv-field="price"], [data-inv-field="discountValue"], [data-inv-field="tax"], [data-wht-field="custom"], [data-inv-tender-field="amount"], [data-inv-adv], [data-inv-adv-amount]');
        if (!isSelect && !numeric) return;
        const before = captureInvoice(kind, root);
        if (isSelect && ev.target.matches('[data-inv-field="item"]')) {
          const tr = ev.target.closest('[data-inv-line]');
          const i = Number(tr.dataset.invLine);
          const item = ITEMS.find((x) => x.code === before.lines[i].item);
          if (item) {
            before.lines[i].account = kind === 'sales' ? (itemAccountFor('income', item) || item.income) : (item.tracked ? (itemAccountFor('clearing', item) || '204001') : (itemAccountFor('expense', item) || item.expense));
            const rate = invTaxRateFor(item.code, kind, root.querySelector('[name=date]')?.value || '2026-11-30');
            if (rate !== '') before.lines[i].tax = rate;
            const rule = defaultWhtRule(item.code, kind);
            if (rule) {
              if (!before.withholding.length) before.withholding.push({type: kind === 'sales' ? 'advance_income' : 'withholding_income', rate: '', basis: 'net', custom: ''});
              before.withholding.forEach((w) => {
                if (w.rate) return;
                w.rate = String(rule.rate);
                w.basis = 'net';
                w.type = rule.kind === 'advance_income' ? 'advance_income' : 'withholding_income';
              });
            }
          }
        }
        if (isSelect && ev.target.matches('[data-inv-tender-field="method"]')) {
          const tr = ev.target.closest('[data-inv-tender]');
          const i = Number(tr.dataset.invTender);
          INV_TENDERS[kind][i].account = '';
        }
        rerender();
      });
      root.querySelector('[data-inv-add-line]')?.addEventListener('click', () => {
        const d = captureInvoice(kind, root);
        d.lines.push({item: '', account: kind === 'sales' ? '402001' : '502001', project: '', qty: '1', price: '0.00', discountType: '', discountValue: '', tax: '10'});
        rerender();
      });
      root.querySelectorAll('[data-inv-line-remove]').forEach((b) => b.addEventListener('click', () => {
        const d = captureInvoice(kind, root);
        d.lines.splice(Number(b.dataset.invLineRemove), 1);
        if (!d.lines.length) d.lines.push({item: '', account: kind === 'sales' ? '402001' : '502001', project: '', qty: '1', price: '0.00', discountType: '', discountValue: '', tax: '10'});
        rerender();
      }));
      root.querySelector('[data-inv-add-wht]')?.addEventListener('click', () => {
        const d = captureInvoice(kind, root);
        d.withholding.push({type: kind === 'sales' ? 'advance_income' : 'withholding_income', rate: '', basis: 'net', custom: ''});
        rerender();
      });
      root.querySelectorAll('[data-wht-remove]').forEach((b) => b.addEventListener('click', () => {
        const d = captureInvoice(kind, root);
        d.withholding.splice(Number(b.dataset.whtRemove), 1);
        rerender();
      }));
      root.querySelector('[data-inv-add-tender]')?.addEventListener('click', () => {
        captureInvoice(kind, root);
        INV_TENDERS[kind].push({method: 'bank', account: '', amount: ''});
        rerender();
      });
      root.querySelectorAll('[data-inv-tender-remove]').forEach((b) => b.addEventListener('click', () => {
        captureInvoice(kind, root);
        INV_TENDERS[kind].splice(Number(b.dataset.invTenderRemove), 1);
        if (!INV_TENDERS[kind].length) INV_TENDERS[kind].push({method: 'bank', account: '', amount: ''});
        rerender();
      }));
      root.querySelector('[data-inv-adv-add]')?.addEventListener('click', () => {
        const d = captureInvoice(kind, root);
        d.advances = d.advances || [];
        d.advances.push({advance: '', amount: ''});
        rerender();
      });
      root.querySelectorAll('[data-inv-adv-remove]').forEach((b) => b.addEventListener('click', () => {
        const d = captureInvoice(kind, root);
        (d.advances || []).splice(Number(b.dataset.invAdvRemove), 1);
        rerender();
      }));
      const zone = root.querySelector('[data-evidence]');
      const fileInput = zone?.querySelector('[data-evidence-input]');
      zone?.addEventListener('click', (ev) => {
        if (ev.target.closest('label, button, input')) return;
        fileInput?.click();
      });
      fileInput?.addEventListener('change', (ev) => {
        INV_FILES[kind].push(...[...ev.target.files].map((f) => ({name: f.name, size: f.size})));
        ev.target.value = '';
        rerender();
      });
      form?.addEventListener('paste', (ev) => {
        const files = ev.clipboardData ? [...ev.clipboardData.files] : [];
        if (!files.length) return;
        ev.preventDefault();
        INV_FILES[kind].push(...files.map((f) => ({name: f.name, size: f.size})));
        rerender();
      });
      zone?.addEventListener('dragover', (ev) => ev.preventDefault());
      zone?.addEventListener('drop', (ev) => {
        ev.preventDefault();
        INV_FILES[kind].push(...[...ev.dataTransfer.files].map((f) => ({name: f.name, size: f.size})));
        rerender();
      });
      root.querySelectorAll('[data-evidence-remove]').forEach((b) => b.addEventListener('click', () => {
        INV_FILES[kind].splice(Number(b.dataset.evidenceRemove), 1);
        rerender();
      }));
      form?.addEventListener('input', () => { if (dirty) dirty(true); });
      root.querySelector('[data-inv-draft]')?.addEventListener('click', () => {
        if (!accessCan(docModule, tabOf, sourceNow ? 'edit' : 'create')) { notify('The current user is not permitted to save this document as a draft.'); return; }
        const draft = captureInvoice(kind, root);
        if (!draft.party) { notify('Choose a party first.'); return; }
        if (!draft.date || !draft.due) { notify('Choose the document date and due date.'); return; }
        if (draft.due < draft.date) { notify('The due date cannot be before the document date.'); return; }
        const missingItem = draft.lines.find((l) => !l.item || !ITEMS.some((i) => i.code === l.item));
        if (missingItem) { notify('Choose an item on every line. Free-text lines are not allowed here.'); return; }
        const badLine = draft.lines.find((l) => !l.account || !accounts().some((a) => a.code === l.account && a.active !== false) || Number(l.qty) <= 0 || Number(l.price) < 0 || Number(l.tax) < 0 || Number(l.tax) > 100);
        if (badLine) { notify('Every line needs a valid account, a quantity greater than zero, a non-negative price and a tax rate from 0 to 100.'); return; }
        const totals = invoiceTotals(kind, draft.lines);
        if (totals.net <= 0) { notify('Enter at least one item with a quantity and a price.'); return; }
        const badWht = (draft.withholding || []).find((w) => w.rate === 'custom' ? !(Number(w.custom) >= 0) : (Number(w.rate) < 0 || Number(w.rate) > 100));
        if (badWht) { notify('Every withholding amount or rate must be zero or more; a rate cannot exceed 100.'); return; }
        if (invoiceWhtTotal(draft.withholding, totals) > totals.gross + 0.005) { notify('Withholding cannot be more than the document total.'); return; }
        const netDue = invoiceNetDue(totals, draft.withholding);
        const editing = form.querySelector('[name="editingCode"]')?.value || '';
        const existing = editing ? INVOICES.find((x) => x.id === editing) : null;
        if (existing && existing.state === 'posted') { notify('A posted document is read-only. Duplicate it or cancel it before editing.'); return; }
        const values = {party: draft.party, date: draft.date, due: draft.due, terms: draft.terms, reference: draft.reference, location: draft.location, description: draft.description, lines: draft.lines, withholding: draft.withholding, advances: draft.advances || [], taxAuthority: draft.taxAuthority || '', custom: draft.custom || {}, commissionPlan: draft.commissionPlan || '', commissionPlanSnapshot: draft.commissionPlan ? commissionPlanSnapshot(draft.commissionPlan) : null, commissionEmployee: draft.commissionEmployee || '', discount: totals.discount, net: totals.net, tax: totals.tax, gross: totals.gross, netDue, state: 'draft', session: true, accountingPolicy: {taxAfterDiscount: TAX_AFTER_DISCOUNT}};
        let invId = editing;
        if (existing) Object.assign(existing, values);
        else {
          invId = nextInvoiceNumber(kind);
          INVOICES.push({id: invId, kind, ...values, files: INV_FILES[kind].slice()});
        }
        auditDoc(existing ? 'draft-update' : 'draft-create', invId, 'Draft saved; no ledger, payment or stock effect', kind);
        if (dirty) dirty(false);
        notify(`${invId} saved as a draft. Submit it to post.`);
        navigate({module: docModule, tab: tabOf, mode: 'editor', form: 'invoice', code: invId});
      });
      root.querySelector('[data-inv-save]')?.addEventListener('click', () => {
        if (!accessCan(docModule, tabOf, sourceNow && sourceNow.state === 'draft' ? 'submit' : sourceNow ? 'approve' : 'create')) { notify('The current user is not permitted to post this document.'); return; }
        const draft = captureInvoice(kind, root);
        if (!draft.party) { notify('Choose a party first.'); return; }
        if (!draft.date || !draft.due) { notify('Choose the document date and due date.'); return; }
        if (draft.due < draft.date) { notify('The due date cannot be before the document date.'); return; }
        const lockProblem = postingProblem(draft.date);
        if (lockProblem) { notify(lockProblem); return; }
        const missingItem = draft.lines.find((l) => !l.item || !ITEMS.some((i) => i.code === l.item));
        if (missingItem) { notify('Choose an item on every line. Free-text lines are not allowed here.'); return; }
        const badLine = draft.lines.find((l) => !l.account || !accounts().some((a) => a.code === l.account && a.active !== false) || Number(l.qty) <= 0 || Number(l.price) < 0 || Number(l.tax) < 0 || Number(l.tax) > 100);
        if (badLine) { notify('Every line needs a valid account, a quantity greater than zero, a non-negative price and a tax rate from 0 to 100.'); return; }
        const totals = invoiceTotals(kind, draft.lines);
        if (totals.net <= 0) { notify('Enter at least one item with a quantity and a price.'); return; }
        const badWht = (draft.withholding || []).find((w) => w.rate === 'custom' ? !(Number(w.custom) >= 0) : (Number(w.rate) < 0 || Number(w.rate) > 100));
        if (badWht) { notify('Every withholding amount or rate must be zero or more; a rate cannot exceed 100.'); return; }
        const wht = invoiceWhtTotal(draft.withholding, totals);
        if (wht > totals.gross + 0.005) { notify('Withholding cannot be more than the document total.'); return; }
        const netDue = invoiceNetDue(totals, draft.withholding);
        const reviewThreshold = Number(String(APPROVAL_POLICY.reviewAbove).replace(/[^0-9.]/g, '')) || 0;
        const editingForReview = document.querySelector('[data-invoice-form="' + kind + '"] [name="editingCode"]')?.value || '';
        const openApproval = editingForReview ? approvalForDoc(editingForReview) : null;
        const needsReview = (reviewThreshold > 0 && netDue > reviewThreshold + 0.005) || !withinLimit('submit', netDue) || Boolean(openApproval && ['pending', 'returned', 'rejected'].includes(openApproval.status));
        if (INV_PAY[kind]) {
          const tendered = round2(INV_TENDERS[kind].reduce((n, t) => n + (Number(t.amount) || 0), 0));
          if (tendered > netDue + 0.005) { notify('The tender is more than the net due. Record the excess as a customer advance instead of overpaying this document.'); return; }
          const badTender = INV_TENDERS[kind].filter((t) => Number(t.amount) > 0).find((t) => !CASH_BANK.some((c) => c.name === t.account && (t.method === 'cash' ? c.kind === 'cash' : c.kind === 'bank')));
          if (badTender) { notify('Choose a cash or bank sub-account that matches each tender method.'); return; }
        }
        const partyRecord = PARTIES.find((p) => p.name === draft.party);
        if (partyRecord && partyRecord.status === 'Hold') { notify(`${draft.party} is on credit hold. Release the hold in Accounting → Parties before posting.`); return; }
        if (isSales && partyRecord && Number(partyRecord.limit) > 0) {
          const open = round2(openItems(partyRecord).reduce((n, x) => n + x.outstanding, 0));
          if (open + netDue > Number(partyRecord.limit) + 0.005) { notify(`This invoice would take ${draft.party} to ${money(open + netDue)}, above the ${money(partyRecord.limit)} credit limit.`); return; }
        }
        const commissionSnapshot = draft.commissionPlan ? commissionPlanSnapshot(draft.commissionPlan) : null;
        const editing = form.querySelector('[name="editingCode"]')?.value || '';
        if (!isSales && draft.reference && INVOICES.some((x) => x.kind === 'purchase' && x.reference === draft.reference && x.id !== editing)) { notify('That supplier invoice number is already recorded.'); return; }
        let invId = editing;
        try {
          runTransaction(() => {
        if (editing) {
          const links = invoiceLinks(editing, kind);
          if (links.total) throw new Error('This document has linked payments, inventory, returns or advances. Cancel and remove them before editing it.');
        }
        if (editing) {
          const target = INVOICES.find((x) => x.id === editing);
          if (target) Object.assign(target, {party: draft.party, date: draft.date, due: draft.due, terms: draft.terms, reference: draft.reference, location: draft.location, description: draft.description, lines: draft.lines, withholding: draft.withholding, advances: draft.advances || [], taxAuthority: draft.taxAuthority || '', custom: draft.custom || {}, commissionPlan: draft.commissionPlan || '', commissionEmployee: draft.commissionEmployee || '', discount: totals.discount, net: totals.net, tax: totals.tax, gross: totals.gross, netDue, state: needsReview ? 'pending' : 'posted', session: true});
          auditDoc('update', invId, needsReview ? 'Updated and resubmitted for review' : 'Document updated', kind);
          notify(needsReview ? `${invId} updated and resubmitted for approval.` : 'Document updated for this session.');
        } else {
          invId = nextInvoiceNumber(kind);
          INVOICES.push({id: invId, kind, state: needsReview ? 'pending' : 'posted', party: draft.party, date: draft.date, due: draft.due, terms: draft.terms, reference: draft.reference, location: draft.location, description: draft.description, lines: draft.lines, withholding: draft.withholding, advances: draft.advances || [], taxAuthority: draft.taxAuthority || '', custom: draft.custom || {}, commissionPlan: draft.commissionPlan || '', commissionPlanSnapshot: commissionSnapshot, commissionEmployee: draft.commissionEmployee || '', discount: totals.discount, net: totals.net, tax: totals.tax, gross: totals.gross, netDue, files: INV_FILES[kind].slice(), session: true, accountingPolicy: {taxAfterDiscount: TAX_AFTER_DISCOUNT}});
          auditDoc('create', invId, needsReview ? 'Saved and submitted for review' : 'Document posted', kind);
          notify(needsReview ? `${invId} is above the ${money(reviewThreshold)} review threshold and was submitted for approval.` : `Saved for this session: ${draft.party} · ${kind === 'sales' ? 'net receivable' : 'net payable'} ${netDue.toFixed(2)}.`);
        }
        if (isSales && !needsReview && draft.commissionPlan) {
          const commission = accrueCommissionForInvoice({invoiceId: invId, base: totals.net, party: draft.party, date: draft.date, employee: draft.commissionEmployee || 'EMP-003', planCode: draft.commissionPlan, sourceId: 'INV-' + invId, notes: `Posted sales invoice ${invId}`});
          if (!commission.ok) throw new Error(commission.reason);
        }
        if (needsReview) { const pendingInv = INVOICES.find((x) => x.id === invId); if (pendingInv) approvalRequest(pendingInv, kind); }
        if (INV_PAY[kind] && !needsReview) {
          const tenders = INV_TENDERS[kind].filter((t) => Number(t.amount) > 0);
          const total = round2(tenders.reduce((n, t) => n + Number(t.amount), 0));
          if (tenders.length && total > 0) {
            const applied = Math.min(total, netDue);
            const key = kind === 'sales' ? 'receipt' : 'payment';
            const number = nextDocNumber(key, draft.date);
            NUMBERING[key].next = (NUMBERING[key].next || 1) + 1;
            let left = applied;
            const allocations = tenders.map((t) => {
              const amount = round2(Math.min(Number(t.amount) || 0, left));
              left = round2(left - amount);
              const sub = CASH_BANK.find((c) => c.name === t.account);
              return {allocationId: nextAllocationId(), id: invId, amount, method: t.method, account: t.account || '', accountControl: sub ? sub.control : ''};
            }).filter((a) => a.amount > 0);
            const tenderPayment = {id: number, date: draft.date, party: draft.party, account: tenders.length > 1 ? `${tenders.length} accounts` : (tenders[0].account || ''), amount: total, direction: kind === 'sales' ? 'receive' : 'pay', method: tenders.length > 1 ? `${tenders.length} rows` : tenders[0].method, reference: '', notes: '', against: invId, allocations, advance: round2(total - applied), tenders, session: true};
            PAYMENTS.push(tenderPayment);
            logPaymentSettlement(tenderPayment);
          }
          INV_PAY[kind] = false;
          INV_TENDERS[kind] = [{method: 'bank', account: '', amount: ''}];
        }
        const advLines = (draft.advances || []).filter((a) => a.advance && Number(a.amount) > 0);
        if (advLines.length) {
          if (editing) {
            ADVANCE_APPLIED.filter((x) => !x.releasedAt && x.docId === editing).forEach((x) => { const a = ADVANCES.find((y) => y.id === x.advanceId); if (a) a.applied = round2(a.applied - x.amount); x.releasedAt = BUSINESS_TODAY; x.releasedBy = 'invoice-edit'; x.releaseReason = 'Replaced during invoice edit'; x.releaseHistory = [...(x.releaseHistory || []), {date: BUSINESS_TODAY, reason: 'Replaced during invoice edit', by: 'invoice-edit'}]; releaseSettlementEvents({settlementId: x.id, date: BUSINESS_TODAY, reason: 'Replaced during invoice edit'}); });
          }
          const paidByCash = Math.min(round2(INV_TENDERS[kind].reduce((n, t) => n + (Number(t.amount) || 0), 0)), netDue);
          const advTotal = round2(advLines.reduce((n, a) => n + Number(a.amount), 0));
          if (paidByCash + advTotal > netDue + 0.005) throw new Error('Payments and advances together are more than the net due.');
          for (const row of advLines) {
            const advance = ADVANCES.find((a) => a.id === row.advance);
            if (!advance) throw new Error('Choose a valid advance.');
            if (Number(row.amount) > advanceOpen(advance) + 0.005) throw new Error(`The amount is more than ${advance.id} has available.`);
            advance.applied = round2(advance.applied + Number(row.amount));
            const invoiceApplication = {id: nextAdvanceAppId(), advanceId: advance.id, docId: invId, party: draft.party, amount: round2(Number(row.amount)), date: draft.date, inInvoice: true};
            ADVANCE_APPLIED.push(invoiceApplication);
            logAdvanceApplication(invoiceApplication);
          }
        }
          }, 'invoice-post');
        } catch (error) { notify(`Invoice was not posted: ${error.message}`); return; }
        const postedInvoice = INVOICES.find((x) => x.id === invId);
        if (postedInvoice && (postedInvoice.state || 'posted') === 'posted') freezeInvoicePosting(postedInvoice, kind);
        INV_FILES[kind] = [];
        INV_DRAFT[invKey(kind)] = {...INV_DRAFT[invKey(kind)], party: '', description: kind === 'sales' ? 'Service invoiced' : 'Supplier bill',
          lines: [{item: '', account: kind === 'sales' ? '402001' : '502001', project: '', qty: '1', price: '0.00', discountType: '', discountValue: '', tax: '10'}],
          withholding: [{type: kind === 'sales' ? 'advance_income' : 'withholding_income', rate: '', basis: 'net', custom: ''}], advances: [], taxAuthority: '', commissionPlan: '', commissionEmployee: '', stockMove: 'no', warehouse: 'HQ'};
        if (dirty) dirty(false);
        navigate({module: docModule, tab: tabOf, mode: 'editor', form: 'invoice', code: invId});
      });
    }

    const stockForm = document.querySelector('[data-stock-form]');
    stockForm?.querySelector('[data-stock-cancel]')?.addEventListener('click', goBack);
    stockForm?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!stockForm.reportValidity()) return;
      const v = Object.fromEntries(new FormData(stockForm));
      const lockProblem = postingProblem(v.date);
      if (lockProblem) { notify(lockProblem); return; }
      const inv = invoiceRows(kind).find((r) => r.id === v.invoice);
      if (!inv) { notify('The document is not in the register.'); return; }
      if ((inv.state || 'posted') !== 'posted') { notify('Only a posted document can move stock.'); return; }
      const tracked = (inv.lines || []).filter((l) => (ITEMS.find((i) => i.code === l.item) || {}).tracked);
      if (!tracked.length) { notify('No tracked items on this document.'); return; }
      const moveStart = STOCK_MOVES.length;
      try {
        runTransaction(() => {
          for (const line of tracked) {
            const item = ITEMS.find((i) => i.code === line.item) || {};
            const quantity = roundQuantity(Number(line.qty) || 0, line.item);
            if (!quantity) continue;
            const location = (WAREHOUSES.find((w) => w.code === v.warehouse) || {}).location || '';
            if (kind === 'sales') inventoryCommands.commandStockIssue({date: v.date, item: line.item, warehouse: v.warehouse, qty: quantity, source: 'Delivery note', reference: inv.id, project: line.project || '', location}, {type: 'ui', command: 'inventory.issue'});
            else inventoryCommands.commandStockReceipt({date: v.date, item: line.item, warehouse: v.warehouse, qty: quantity, unitCost: Number(line.price) || item.purchasePrice || 0, source: 'Goods receipt', reference: inv.id, project: line.project || '', location}, {type: 'ui', command: 'inventory.receipt'});
          }
          STOCK_MOVES.slice(moveStart).forEach((movement) => { movement.invoice = inv.id; movement.sourceType = kind === 'sales' ? 'sales-invoice' : 'goods-receipt'; });
        }, 'invoice-stock-post');
      } catch (error) { notify(`Inventory was not recorded; nothing was changed: ${error.message}`); return; }
      notify(`${kind === 'sales' ? 'Goods issue' : 'Goods receipt'} recorded for ${inv.id} on ${v.date}; the inventory ledger and general ledger now share the movement date.`);
      goBack();
    });
    if (!document.querySelector(`[data-invoice-form="${kind}"]`)) {
      const sec = document.querySelector('.form-menu')?.closest('section');
      const routeCode = new URLSearchParams(location.hash.slice(1)).get('code') || '';
      const codeNow = routeCode || sec?.querySelector('.panel-head h2')?.textContent.trim() || '';
      const src = codeNow ? invoiceRows(kind).find((r) => r.id === codeNow) : null;
      sec?.querySelector('[data-inv-menu-return]')?.addEventListener('click', () => { if (src) navigate({module: docModule, tab: tabOf, mode: 'editor', form: 'return', code: src.id}); });
      sec?.querySelector('[data-inv-menu-payment]')?.addEventListener('click', () => openInvoicePayment(src));
      sec?.querySelector('[data-inv-menu-stock]')?.addEventListener('click', () => openInvoiceStock(src));
      sec?.querySelector('[data-inv-menu-submit]')?.addEventListener('click', () => { const target = INVOICES.find((x) => x.id === src?.id); if (!target) return; target.state = 'pending'; const request = approvalRequest(target, kind); auditDoc('submit', target.id, 'Submitted for approval ' + request.id, kind); notify(`${target.id} submitted for approval as ${request.id}.`); navigate({module: kind === 'sales' ? 'sales' : 'purchases', tab: kind === 'sales' ? 'invoices' : 'bills'}); });
      sec?.querySelector('[data-inv-menu-approve]')?.addEventListener('click', () => { const target = INVOICES.find((x) => x.id === src?.id); if (!target) return; target.state = 'posted'; freezeInvoicePosting(target, kind); approvalRecordDecision(target.id, 'approved', 'Approved and posted from the document.'); auditDoc('approve', target.id, 'Approved and posted', kind); notify(`${target.id} approved and posted.`); navigate({module: kind === 'sales' ? 'sales' : 'purchases', tab: kind === 'sales' ? 'invoices' : 'bills'}); });
      sec?.querySelector('[data-inv-menu-return-draft]')?.addEventListener('click', () => { const target = INVOICES.find((x) => x.id === src?.id); if (!target) return; target.state = 'draft'; approvalRecordDecision(target.id, 'returned', 'Returned to draft by approver.'); auditDoc('return', target.id, 'Returned to draft by approver', kind); notify(`${target.id} returned to draft.`); navigate({module: kind === 'sales' ? 'sales' : 'purchases', tab: kind === 'sales' ? 'invoices' : 'bills'}); });
      sec?.querySelector('[data-inv-commission]')?.addEventListener('click', () => {
        const commission = COMMISSIONS.find((c) => c.sourceDocId === src?.id && c.eventType === 'invoice' && !c.reversalOf);
        if (!commission) { notify('No commission has been accrued for this invoice.'); return; }
        navigate({module: 'people', tab: 'commissions', mode: 'editor', form: 'commission', code: commission.id});
      });
      sec?.querySelector('[data-inv-menu-cancel]')?.addEventListener('click', () => cancelInvoice(INVOICES.find((x) => x.id === src?.id)));
      sec?.querySelector('[data-inv-menu-delete]')?.addEventListener('click', () => deleteInvoice(INVOICES.find((x) => x.id === src?.id)));
      sec?.querySelector('[data-inv-menu-duplicate]')?.addEventListener('click', () => {
        if (!src) return;
        if ((src.lines || []).some((l) => !l.item || !ITEMS.some((i) => i.code === l.item))) { notify('This sample document has no item codes; create a new document instead of duplicating it.'); return; }
        const id = nextInvoiceNumber(kind);
        INVOICES.push({...src, id, kind, date: '2026-11-30', due: '2026-12-30', state: 'draft', session: true, netDue: src.netDue ?? src.gross, lines: src.lines || [], withholding: src.withholding || []});
        navigate({module: docModule, tab: tabOf, mode: 'editor', form: 'invoice', code: id});
      });
      sec?.querySelector('[data-inv-print]')?.addEventListener('click', () => {
        if (!src) { notify('No document is open to print.'); return; }
        openPrintDialog({snapshot: buildInvoiceSnapshot(src, {kind, state: src.state}), defaultAudience: 'party', onNotify: notify});
      });
    }
    const retForm = document.querySelector(`[data-return-form="${kind}"]`);
    document.querySelector(`[data-return-form="${kind}"] [data-form-cancel]`)?.addEventListener('click', goBack);
    const captureRet = () => {
      if (!retForm) return {v: {}, lines: []};
      const v = Object.fromEntries(new FormData(retForm));
      const lines = [...retForm.querySelectorAll('[data-ret-line]')].map((tr) => {
        const sourceLine = Number(tr.dataset.sourceLine || 0) || undefined;
        const draftLine = (RET_DRAFT[kind].lines || []).find((entry) => Number(entry.sourceLine) === sourceLine) || {};
        return {
          sourceLine,
          item: (tr.querySelector('[data-ret-field="item"]') || {}).value || '',
          account: (tr.querySelector('[data-ret-field="account"]') || {}).value || '',
          qty: (tr.querySelector('[data-ret-field="qty"]') || {}).value || draftLine.qty || '1',
          returnQty: (tr.querySelector('[data-ret-field="returnQty"]') || {}).value || '',
          price: (tr.querySelector('[data-ret-field="price"]') || {}).value || (tr.querySelector('[data-price]') || {}).dataset?.price || '0',
          unitNet: draftLine.unitNet,
          originalQty: draftLine.originalQty,
          originalNet: draftLine.originalNet,
          originalTax: draftLine.originalTax,
          taxAfterDiscount: draftLine.taxAfterDiscount,
          tax: (tr.querySelector('[data-ret-field="tax"]') || {}).value || '0',
          condition: (tr.querySelector('[data-ret-field="condition"]') || {}).value || 'sellable',
        };
      });
      RET_DRAFT[kind] = {...RET_DRAFT[kind], invoice: v.invoice || '', date: v.date, reason: v.reason, notes: v.notes || '', lines};
      return {v, lines};
    };
    retForm?.querySelector('[name="invoice"]')?.addEventListener('change', (ev) => {
      const inv = invoiceRows(kind).find((r) => r.id === ev.target.value);
      RET_DRAFT[kind] = {...RET_DRAFT[kind], invoice: ev.target.value, lines: inv ? defaultReturnLines(inv) : []};
      rerender();
    });
    retForm?.querySelector('[data-ret-add]')?.addEventListener('click', () => {
      captureRet();
      RET_DRAFT[kind].lines.push({item: '', account: kind === 'sales' ? '402001' : '502001', qty: '1', returnQty: '1', price: '0.00', tax: '0', added: true});
      rerender();
    });
    retForm?.querySelectorAll('[data-ret-remove]').forEach((b) => b.addEventListener('click', () => {
      captureRet();
      RET_DRAFT[kind].lines.splice(Number(b.dataset.retRemove), 1);
      rerender();
    }));
    retForm?.addEventListener('input', (ev) => {
      if (!ev.target.matches('[data-ret-field="returnQty"], [data-ret-field="price"], [data-ret-field="tax"]')) return;
      const tr = ev.target.closest('[data-ret-line]');
      const l = captureRet().lines[Number(tr.dataset.retLine)];
      const c = retLineCalc(l);
      tr.querySelector('[data-ret-net]').textContent = money(c.net);
      tr.querySelector('[data-ret-tax]').textContent = money(c.tax);
      tr.querySelector('[data-ret-gross]').textContent = money(c.gross);
      const all = captureRet().lines;
      const totals = all.reduce((n, x) => { const y = retLineCalc(x); return {net: round2(n.net + y.net), tax: round2(n.tax + y.tax), gross: round2(n.gross + y.gross)}; }, {net: 0, tax: 0, gross: 0});
      retForm.querySelector('[data-ret-total-net]').textContent = money(totals.net);
      retForm.querySelector('[data-ret-total-tax]').textContent = money(totals.tax);
      retForm.querySelector('[data-ret-total-gross]').innerHTML = `<strong>${money(totals.gross)}</strong>`;
    });
    retForm?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!retForm.reportValidity()) return;
      const {v, lines} = captureRet();
      const inv = invoiceRows(kind).find((r) => r.id === v.invoice);
      if (!inv) { notify('Choose a document to return against.'); return; }
      if ((inv.state || 'posted') !== 'posted') { notify('Only a posted document can be returned.'); return; }
      const lockProblem = postingProblem(v.date);
      if (lockProblem) { notify(lockProblem); return; }
      const missingReturnItem = lines.find((l) => !l.item || !ITEMS.some((i) => i.code === l.item));
      if (missingReturnItem) { notify('Choose an item on every return line.'); return; }
      try { requireEventChronology(v.date, [{date: inv.date, label: `document ${inv.id}`}], 'Return'); } catch (error) { notify(error.message); return; }
      const referenced = lines.map((l) => Number(l.sourceLine)).filter((value) => Number.isFinite(value) && value > 0);
      if (new Set(referenced).size !== referenced.length) { notify('Each original line can appear only once in a return transaction.'); return; }
      const overLine = lines.find((l) => {
        const sourceLine = Number(l.sourceLine);
        const original = sourceLine ? (inv.lines || [])[sourceLine - 1] : null;
        const prior = original ? RETURNS[kind].filter((r) => r.invoiceId === inv.id).flatMap((r) => r.lines || []).filter((entry) => entry.sourceLine !== undefined && entry.sourceLine !== '' ? Number(entry.sourceLine) === sourceLine : entry.item === original.item).reduce((sum, entry) => sum + (Number(entry.returnQty) || 0), 0) : 0;
        const available = original ? Number(original.qty) - prior : Number(l.qty);
        return Number(l.returnQty) > available + 0.005;
      });
      if (overLine) { notify(`The return quantity for ${overLine.item} is more than the remaining original quantity.`); return; }
      const totals = lines.reduce((n, l) => { const c = retLineCalc(l); return {net: round2(n.net + c.net), tax: round2(n.tax + c.tax), gross: round2(n.gross + c.gross)}; }, {net: 0, tax: 0, gross: 0});
      if (totals.gross <= 0) { notify('Enter at least one returned quantity or amount.'); return; }
      if (totals.gross > inv.gross - inv.returned + 0.005) { notify('The return is more than the document still carries.'); return; }
      let returned;
      try {
        returned = commandReturn(kind, {
          invoice: inv.id,
          date: v.date,
          reason: v.reason,
          notes: v.notes || '',
          custom: readCustomFields(retForm, kind === 'sales' ? 'Sales return' : 'Purchase return', {}),
          lines: lines.map((line) => ({sourceLine: line.sourceLine, qty: line.returnQty, condition: line.condition})),
        }, {type: 'ui', command: kind === 'sales' ? 'sales.return.create' : 'purchasing.return.create'});
      } catch (error) { notify(`Return was not saved: ${error.message}`); return; }
      INV_TAB[kind] = 'returns';
      notify(`Return saved: ${inv.id} · ${totals.gross.toFixed(2)}. Its balance is now ${round2(inv.balance - totals.gross).toFixed(2)}.`);
      goBack();
    });
  }

  /* ------------------------------------------------------------- items */
  function itemDefaultsView() {
    const events = [['inventory', 'Inventory asset'], ['cogs', 'Cost of sales'], ['income', 'Sales income'], ['expense', 'Purchase expense'], ['clearing', 'Goods received clearing']];
    const groups = [...new Set([...ITEM_GROUPS.map((g) => g.name), ...ITEMS.map((i) => i.group).filter(Boolean)])];
    return `<section class="panel">
      <div class="panel-head"><h2>Default item accounts</h2><span class="badge">Rules by event and group</span></div>
      <div class="table-scroll"><table><thead><tr><th>Default account for</th><th>Item group</th><th>Account</th><th></th></tr></thead>
        <tbody>${ITEM_ACCOUNT_RULES.map((r, i) => `<tr data-item-rule="${i}"><td><select data-rule-field="event" class="inline-input" aria-label="Rule ${i + 1} event">${events.map(([k, l]) => `<option value="${k}" ${r.event === k ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
          <td><select data-rule-field="group" class="inline-input" aria-label="Rule ${i + 1} item group"><option value="">All items</option>${groups.map((g) => `<option value="${e(g)}" ${r.group === g ? 'selected' : ''}>${e(g)}</option>`).join('')}</select></td>
          <td><select data-rule-field="account" class="inline-input" aria-label="Rule ${i + 1} account">${accounts().map((a) => `<option value="${a.code}" ${a.code === r.account ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></td>
          <td><button type="button" class="text-button" data-rule-remove="${i}">Remove</button></td></tr>`).join('')}</tbody></table></div>
      <div class="related"><button type="button" class="button" data-rule-add>Add rule</button><button type="button" class="button primary" data-rule-save>Save defaults</button></div>
      <div class="table-footer">A group rule wins over the all-items rule. These accounts fill item lines and the inventory and cost-of-sales entries; an item form can still name its own income or expense head. Stored for this session.</div>
    </section>`;
  }
  function bindItemDefaults(rerender, notify) {
    document.querySelector('[data-rule-add]')?.addEventListener('click', () => { ITEM_ACCOUNT_RULES.push({event: 'inventory', group: '', account: '103001'}); rerender(); });
    document.querySelectorAll('[data-rule-remove]').forEach((b) => b.addEventListener('click', () => { ITEM_ACCOUNT_RULES.splice(Number(b.dataset.ruleRemove), 1); rerender(); }));
    document.querySelector('[data-rule-save]')?.addEventListener('click', () => {
      document.querySelectorAll('[data-item-rule]').forEach((tr, i) => { ITEM_ACCOUNT_RULES[i] = {event: tr.querySelector('[data-rule-field="event"]').value, group: tr.querySelector('[data-rule-field="group"]').value, account: tr.querySelector('[data-rule-field="account"]').value}; });
      notify('Default item accounts saved for this session.');
      rerender();
    });
  }
  function itemsView() {
    const f = FILTERS.items;
    const rows = ITEMS.filter((i) => hit(f.q, i.code, i.name, i.group, i.unit, i.description)
      && (!f.group || i.group === f.group) && (!f.stock || (f.stock === 'tracked' ? i.tracked : !i.tracked)) && (!f.status || (i.status || 'Active') === f.status));
    const accountName = (code) => (accounts().find((a) => a.code === code) || {}).name || code;
    const ruleName = (code) => (TAX_RULES.find((r) => r.code === code) || {}).name || 'No tax';
    const tracked = ITEMS.filter((i) => i.tracked).length;
    const itemPages = Math.max(1, Math.ceil(rows.length / ITEM_PAGE_SIZE));
    const itemPage = Math.min(Math.max(1, ITEM_PAGE), itemPages);
    const itemStart = (itemPage - 1) * ITEM_PAGE_SIZE;
    const itemRows = rows.slice(itemStart, itemStart + ITEM_PAGE_SIZE);
    const itemPager = `<div class="table-footer"><span>Showing ${rows.length ? itemStart + 1 : 0}–${Math.min(itemStart + ITEM_PAGE_SIZE, rows.length)} of ${rows.length} items · page ${itemPage} of ${itemPages}</span><div class="related">${itemPage > 1 ? '<button type="button" class="button" data-item-page="prev">Previous</button>' : ''}${itemPage < itemPages ? '<button type="button" class="button" data-item-page="next">Next</button>' : ''}</div></div>`;
    const editingRow = editRecord('item', ITEMS) || {};
    const itemCustom = customFieldColumns('Item');
    const v = (key, fallback = '') => (editingRow[key] !== undefined ? editingRow[key] : fallback);
    return `<form class="filterbar" data-filter="items">
        ${filterInput('items', f.q, 'Code, name, group, description')}
        <label>Group<select name="group"><option value="">All groups</option>${ITEM_GROUPS.map((g) => `<option value="${e(g.name)}" ${f.group === g.name ? 'selected' : ''}>${e(g.name)}</option>`).join('')}</select></label>
        <label>Stock<select name="stock"><option value="">All items</option><option value="tracked" ${f.stock === 'tracked' ? 'selected' : ''}>Tracked</option><option value="service" ${f.stock === 'service' ? 'selected' : ''}>Service / untracked</option></select></label>
        <label>Status<select name="status"><option value="">All states</option><option ${f.status === 'Active' ? 'selected' : ''}>Active</option><option ${f.status === 'Archived' ? 'selected' : ''}>Archived</option></select></label>
        <button class="button" type="button" data-filter-reset="items">Reset</button>
      </form>
      <section class="panel">
        <div class="panel-head"><h2>Items</h2><div class="related"><span class="badge">${rows.length} of ${ITEMS.length}</span><button class="button" data-export-table>Export CSV</button></div></div>
        <div class="table-scroll" data-hscroll><table>
          <thead><tr><th>Code</th><th>Barcode</th><th>Item</th><th>Group</th><th>Unit</th><th>Income head</th><th>Expense head</th><th>Sales tax</th><th>Purchase tax</th><th>Costing</th><th>Batches</th><th class="numeric">On hand</th><th>Stock</th>${itemCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}<th></th></tr></thead>
          <tbody>${itemRows.map((i) => `<tr class="row-link" data-edit="item:${e(i.code)}"><td class="mono">${e(i.code)}</td><td>${e(i.barcode || '—')}</td><td>${i.image ? `<img src="${e(i.image)}" alt="" width="28" height="28"> ` : ''}${e(i.name)}</td><td>${e(i.group || 'General')}</td><td>${e(i.unit)}</td><td>${e(i.income)} · ${e(accountName(i.income))}</td><td>${e(i.expense)} · ${e(accountName(i.expense))}</td><td>${e(ruleName(i.salesTax || i.tax))}</td><td>${e(ruleName(i.purchaseTax || i.tax))}</td><td>${e(i.costingPolicy === 'fifo' ? 'FIFO' : i.costingPolicy === 'specific' ? 'Specific' : 'Weighted avg')}</td><td>${i.batchPolicy === 'required' ? badge('Required') : i.batchPolicy === 'optional' ? badge('Optional') : 'Off'}</td><td class="numeric">${i.tracked ? stockOf(i.code) : 'N/A'}</td><td>${i.tracked ? badge('Tracked', 'good') : badge('Service / N/A')}</td>${itemCustom.map(({field}) => `<td>${customFieldCell(i, field)}</td>`).join('')}<td class="row-go">›</td></tr>`).join('') || `<tr><td colspan="${14 + itemCustom.length}">No items match these filters.</td></tr>`}</tbody>
        </table></div>
        ${itemPager}<div class="table-footer">The item master is shared with Inventory. Accounting stores the accounts and the tax default; Inventory owns quantity, valuation and movement. An item line appears in the ledger only when an invoice or bill is posted.</div>
      </section>
`;
  }

  function itemEditor(code) {
    const editingRow = code ? (ITEMS.find((i) => i.code === code) || {}) : {};
    const v = (key, fallback = '') => (editingRow[key] !== undefined ? editingRow[key] : fallback);
    return `<section class="panel">
      <div class="panel-head"><h2>${editingRow.code ? e(editingRow.name) : 'New item'}</h2><span class="badge">${editingRow.code ? `Editing ${e(editingRow.code)}` : 'Accounts and tax default'}</span></div>
      <form data-item-form data-form-def="Item" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(editingRow.code || '')}">
        <label>Code<input name="code" required pattern="[A-Z0-9-]{2,20}" value="${e(v('code'))}" ${editingRow.code ? 'readonly' : ''} placeholder="ITM-BOX"></label>
        <label>Barcode<input name="barcode" maxlength="30" value="${e(v('barcode'))}"></label>
        <label>Name<input name="name" required maxlength="70" value="${e(v('name'))}" placeholder="Shipping box"></label>
        <label>Group<input name="group" maxlength="30" value="${e(v('group'))}" placeholder="Packaging"></label>
        <label>Unit<input name="unit" required maxlength="10" value="${e(v('unit', 'piece'))}"></label>
        <label>Quantity decimals<input name="quantityPrecision" inputmode="numeric" min="0" max="6" value="${e(v('quantityPrecision', v('qtyDecimals', '')))}" placeholder="Use unit default"></label>
        <label class="wide">Description<input name="description" maxlength="120" value="${e(v('description'))}" placeholder="What the item is; prints on documents"></label>
        <div class="wide"><div class="section-title">Item image</div><div class="related">${(ITEM_IMAGE_DRAFT || editingRow.image) ? `<img src="${e(ITEM_IMAGE_DRAFT || editingRow.image)}" alt="Item image preview" width="72" height="72">` : '<span class="badge">No image</span>'}<label class="button">Choose image<input type="file" accept="image/png,image/jpeg,image/webp" data-item-image class="sr-only"></label></div><small class="secondary">Stored as a protected item attachment and reused in POS.</small></div>
        <label>Income head<select name="income" class="inline-input">${accounts().filter((a) => a.type === 'income').map((a) => `<option value="${a.code}" ${a.code === v('income', '402001') ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></label>
        <label>Expense head<select name="expense" class="inline-input">${accounts().filter((a) => a.type === 'expense').map((a) => `<option value="${a.code}" ${a.code === v('expense', '502001') ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></label>
        <label>Sales tax default<select name="salesTax" class="inline-input"><option value="">No tax</option>${TAX_RULES.filter((r) => r.kind === 'output').map((r) => `<option value="${r.code}" ${r.code === v('salesTax', v('tax')) ? 'selected' : ''}>${e(r.name)} · ${r.rate}%</option>`).join('')}</select></label>
        <label>Purchase tax default<select name="purchaseTax" class="inline-input"><option value="">No tax</option>${TAX_RULES.filter((r) => r.kind === 'input').map((r) => `<option value="${r.code}" ${r.code === v('purchaseTax', v('tax')) ? 'selected' : ''}>${e(r.name)} · ${r.rate}%</option>`).join('')}</select></label>
        <label>Stock<select name="tracked" class="inline-input"><option value="no" ${v('tracked') ? '' : 'selected'}>Service or untracked</option><option value="yes" ${v('tracked') ? 'selected' : ''}>Tracked in Inventory</option></select></label>
        <label>Batch tracking<select name="batchPolicy" class="inline-input"><option value="none" ${v('batchPolicy', 'none') === 'none' ? 'selected' : ''}>Off — quantity only</option><option value="optional" ${v('batchPolicy') === 'optional' ? 'selected' : ''}>Optional — capture purchase batches</option><option value="required" ${v('batchPolicy') === 'required' ? 'selected' : ''}>Required — batch on every movement</option></select><small class="secondary">Turning it on with stock creates one opening batch per warehouse. Turning it off hides selection but keeps history.</small></label>
        <label>Batch issue method<select name="batchMethod" class="inline-input"><option value="fifo" ${v('batchMethod', 'fifo') === 'fifo' ? 'selected' : ''}>FIFO — oldest first</option><option value="fefo" ${v('batchMethod', 'fefo') === 'fefo' ? 'selected' : ''}>FEFO — earliest expiry first</option></select></label>
        <label>Costing policy<select name="costingPolicy" class="inline-input"><option value="weighted-average" ${v('costingPolicy', 'weighted-average') === 'weighted-average' ? 'selected' : ''}>Weighted average</option><option value="fifo" ${v('costingPolicy') === 'fifo' ? 'selected' : ''}>FIFO cost layers</option><option value="specific" ${v('costingPolicy') === 'specific' ? 'selected' : ''}>Specific identification</option></select><small class="secondary">Used by sales, POS, inventory issues, transfers, returns and manufacturing. Specific identification requires batch or cost-layer selection.</small></label>
        <label>Reorder point<input name="reorder" inputmode="decimal" value="${e(v('reorder', '0'))}"></label>
        <label>Lead time (days)<input name="leadTime" inputmode="numeric" value="${e(v('leadTime', '0'))}"></label>
        <label>Sale price<input name="salePrice" inputmode="decimal" value="${e(v('salePrice', '0.00'))}"></label>
        <label>Purchase price<input name="purchasePrice" inputmode="decimal" value="${e(v('purchasePrice', '0.00'))}"></label>
        <label>Status<select name="status" class="inline-input"><option ${v('status', 'Active') === 'Active' ? 'selected' : ''}>Active</option><option ${v('status') === 'Archived' ? 'selected' : ''}>Archived</option></select></label>
        ${customFieldInputs('Item', editingRow)}
        <div class="related"><button class="button primary">${editingRow.code ? 'Save changes' : 'Add item'}</button><button type="button" class="button" data-form-cancel>Cancel</button></div>
      </form>
    </section>`;
  }

  function bindItems(rerender, notify, navigate) {
    const goBack = () => navigate({module: 'inventory', tab: 'items'});
    const formNow = document.querySelector('[data-item-form]');
    const context = formNow?.querySelector('[name="editingCode"]')?.value || '';
    if (!formNow) { ITEM_IMAGE_CONTEXT = '__list__'; ITEM_IMAGE_DRAFT = ''; ITEM_IMAGE_FILE_DRAFT = ''; ITEM_IMAGE_META = null; }
    else if (context !== ITEM_IMAGE_CONTEXT) { ITEM_IMAGE_CONTEXT = context; ITEM_IMAGE_DRAFT = ''; ITEM_IMAGE_FILE_DRAFT = ''; ITEM_IMAGE_META = null; }
    document.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
      const [type, code] = b.dataset.edit.split(':');
      if (type !== 'item') return;
      navigate({module: 'inventory', tab: 'items', mode: 'editor', code});
    }));
    document.querySelectorAll('[data-item-page]').forEach((b) => b.addEventListener('click', () => { ITEM_PAGE = Math.max(1, ITEM_PAGE + (b.dataset.itemPage === 'next' ? 1 : -1)); rerender(); }));
    document.querySelector('[data-item-form] [data-form-cancel]')?.addEventListener('click', () => { ITEM_IMAGE_DRAFT = ''; ITEM_IMAGE_FILE_DRAFT = ''; ITEM_IMAGE_META = null; goBack(); });
    document.querySelector('[data-item-image]')?.addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) { notify('Choose a PNG, JPEG or WebP image.'); return; }
      if (file.size > 5 * 1024 * 1024) { notify('Item images must be 5 MB or smaller.'); return; }
      const editingCode = document.querySelector('[data-item-form] [name="editingCode"]')?.value || '';
      const reader = new FileReader();
      reader.onload = () => {
        ITEM_IMAGE_META = {name: file.name, type: file.type, size: file.size, dataUrl: String(reader.result || '')};
        ITEM_IMAGE_DRAFT = ITEM_IMAGE_META.dataUrl; ITEM_IMAGE_FILE_DRAFT = '';
        const section = document.querySelector('[data-item-image]')?.closest('.wide');
        const related = section?.querySelector('.related');
        if (related) {
          related.querySelector('.badge')?.remove();
          let preview = related.querySelector('img');
          if (!preview) { preview = document.createElement('img'); preview.alt = 'Item image preview'; preview.width = 72; preview.height = 72; related.prepend(preview); }
          preview.src = ITEM_IMAGE_META.dataUrl;
        }
        notify('Item image attached. It will be stored with the item when you save.');
      };
      reader.onerror = () => notify('The image could not be read.');
      reader.readAsDataURL(file);
    });
    document.querySelector('[data-item-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      if (!form.reportValidity()) return;
      const v2 = Object.fromEntries(new FormData(form));
      const editingCode = v2.editingCode || '';
      if (!editingCode && ITEMS.some((i) => i.code === v2.code)) { notify('That item code already exists.'); return; }
      const salePrice = Number(v2.salePrice), purchasePrice = Number(v2.purchasePrice), reorder = Number(v2.reorder), leadTime = Number(v2.leadTime);
      if (!Number.isFinite(salePrice) || salePrice < 0 || !Number.isFinite(purchasePrice) || purchasePrice < 0) { notify('Sale and purchase prices must be zero or more.'); return; }
      if (!Number.isFinite(reorder) || reorder < 0 || !Number.isInteger(leadTime) || leadTime < 0) { notify('Reorder point and lead time must be zero or more.'); return; }
      const tracked = v2.tracked === 'yes';
      const batchPolicy = tracked && ['optional', 'required'].includes(v2.batchPolicy) ? v2.batchPolicy : 'none';
      const costingPolicy = ['fifo', 'specific'].includes(v2.costingPolicy) ? v2.costingPolicy : 'weighted-average';
      if (costingPolicy === 'specific' && batchPolicy === 'none') { notify('Specific identification requires batch tracking or an explicit cost-layer workflow.'); return; }
      if (ITEM_IMAGE_META) {
        const file = addDriveFile({name: ITEM_IMAGE_META.name, folder: 'FLD-ITEMS', type: ITEM_IMAGE_META.type, size: ITEM_IMAGE_META.size, system: true, linkedType: 'item', linkedId: v2.code, dataUrl: ITEM_IMAGE_META.dataUrl});
        ITEM_IMAGE_DRAFT = file.dataUrl; ITEM_IMAGE_FILE_DRAFT = file.id;
      }
      const requestedPrecision = v2.quantityPrecision === '' ? null : Number(v2.quantityPrecision);
      if (requestedPrecision !== null && (!Number.isInteger(requestedPrecision) || requestedPrecision < 0 || requestedPrecision > 6)) { notify('Quantity decimals must be an integer from 0 to 6.'); return; }
      const precision = requestedPrecision ?? quantityPrecision({unit: v2.unit});
      const record = {code: v2.code, name: v2.name, barcode: v2.barcode || '', group: v2.group || 'General', unit: v2.unit, description: v2.description || '', income: v2.income, expense: v2.expense, tax: v2.salesTax || v2.tax, salesTax: v2.salesTax || '', purchaseTax: v2.purchaseTax || '', tracked, salePrice: round2(salePrice), purchasePrice: round2(purchasePrice), reorder: round2(reorder), leadTime, quantityPrecision: precision, qtyDecimals: precision, batchPolicy, batchMethod: v2.batchMethod === 'fefo' ? 'fefo' : 'fifo', costingPolicy, status: v2.status || 'Active', custom: readCustomFields(form, 'Item', editingCode ? (ITEMS.find((i) => i.code === editingCode)?.custom || {}) : {}), image: ITEM_IMAGE_DRAFT || (editingCode ? (ITEMS.find((i) => i.code === editingCode)?.image || '') : ''), imageFileId: ITEM_IMAGE_FILE_DRAFT || (editingCode ? (ITEMS.find((i) => i.code === editingCode)?.imageFileId || '') : '')};
      if (editingCode) {
        const target = ITEMS.find((i) => i.code === editingCode);
        if (target) {
          const wasBatch = target.batchPolicy && target.batchPolicy !== 'none';
          Object.assign(target, record);
          if (!wasBatch && record.batchPolicy !== 'none') target.batchOpeningDone = false;
        }
        notify('Item updated for this session.');
      } else {
        ITEMS.push(record);
        notify('Item added for this session. Its accounts and tax default are ready for invoices.');
      }
      if (record.imageFileId) { const file = fileById(record.imageFileId); if (file) file.linkedId = v2.code; }
      ITEM_IMAGE_DRAFT = ''; ITEM_IMAGE_FILE_DRAFT = ''; ITEM_IMAGE_META = null;
      navigate({module: 'inventory', tab: 'items', mode: 'editor', code: v2.code});
    });
  }

  /* -------------------------------------------------------------- taxes */
  function taxRule(code) { return TAX_RULES.find((r) => r.code === code) || {}; }
  function taxLinesOf(kind) {
    const acc = kind === 'sales' ? '202001' : '104001';
    const out = [];
    for (const d of fixture(getCompany())) {
      const tax = d.lines.filter((l) => l.account === acc);
      if (!tax.length) continue;
      const base = round2(d.lines.filter((l) => (kind === 'sales' ? String(l.account).startsWith('4') : (String(l.account).startsWith('5') || String(l.account).startsWith('6'))))
        .reduce((n, l) => n + (kind === 'sales' ? num(l.credit) - num(l.debit) : num(l.debit) - num(l.credit)), 0));
      for (const l of tax) out.push({id: d.id, date: d.date, party: d.party, base, tax: round2(kind === 'sales' ? num(l.credit) - num(l.debit) : num(l.debit) - num(l.credit)), project: l.project || d.project || '', location: l.location || d.location || ''});
    }
    return out.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  }
  function taxRegisterPanel(kind) {
    const lines = taxLinesOf(kind);
    const base = round2(lines.reduce((n, l) => n + l.base, 0));
    const tax = round2(lines.reduce((n, l) => n + l.tax, 0));
    const effective = base ? round2((tax / base) * 100) : 0;
    return `<section class="panel">
      <div class="panel-head"><h2>${kind === 'sales' ? 'Output tax' : 'Input tax'} register</h2><span class="badge">${lines.length} tax lines</span></div>
      <div class="table-scroll" data-hscroll><table>
        <thead><tr><th>Date</th><th>Voucher</th><th>Party</th><th class="numeric">Base</th><th class="numeric">Tax</th><th>Project</th><th>Location</th></tr></thead>
        <tbody>${lines.map((l) => `<tr><td>${e(l.date)}</td><td><button class="text-button" data-ac="source" data-value="${e(l.id)}">${e(l.id)}</button></td><td>${e(l.party)}</td><td class="numeric">${money(l.base)}</td><td class="numeric">${money(l.tax)}</td><td>${e(l.project || '—')}</td><td>${e(l.location || '—')}</td></tr>`).join('') || '<tr><td colspan="7">No tax lines in this period.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="3">Total · effective ${effective}%</td><td class="numeric">${money(base)}</td><td class="numeric">${money(tax)}</td><td colspan="2"></td></tr></tfoot>
      </table></div>
    </section>`;
  }
  /* ---- shared register formatting for the tax module ------------------ */
  function taxColumnValue(row, key) { return row[key] ?? ''; }
  function taxColumnValues(rows, key, valueFn) {
    const value = valueFn || taxColumnValue;
    return [...new Set(rows.map((r) => String(value(r, key) ?? '')).filter((v) => v !== ''))].sort((a, b) => a.localeCompare(b, undefined, {numeric: true})).slice(0, 200);
  }
  function taxColumnLabel(key, value) {
    if (['amount', 'tax', 'base', 'balance'].includes(key)) return money(Number(value) || 0);
    if (key === 'rate') return value === 'custom' ? 'Custom' : value === 'adjustment' ? 'Adjustment' : value + '%';
    return value;
  }
  function taxTableHead(prefix, state, cols, rows, valueFn) {
    const value = valueFn || taxColumnValue;
    return `<thead><tr>${cols.map(([key, label, cls, filterable = true]) => {
      const selected = (state.cf && state.cf[key]) || [];
      const values = filterable ? taxColumnValues(rows, key, value) : [];
      const panel = filterable ? `<div class="col-filter-panel" data-col-panel="${key}" data-col-prefix="${prefix}" hidden>
        <div class="gl-sortrow"><span class="gl-sortlabel">Sort</span><button type="button" class="sort-toggle ${state.sort.key === key ? 'active' : ''}" data-col-toggle="${key}" data-col-prefix="${prefix}">${state.sort.key === key ? (state.sort.dir === 'asc' ? '↑' : '↓') : '↕'}</button></div>
        <div class="ms-searchrow"><input class="ms-search col-menu-search" type="search" placeholder="Search values" aria-label="Search ${e(label)} values"></div>
        <div class="ms-head"><button type="button" class="text-button" data-col-all="${key}" data-col-prefix="${prefix}">Select all</button><span class="ms-count">${values.length}</span><button type="button" class="text-button" data-col-none="${key}" data-col-prefix="${prefix}">Clear</button></div>
        <div class="ms-list">${values.map((v) => `<label class="ms-row"><input class="check" type="checkbox" value="${e(v)}" ${selected.includes(v) ? 'checked' : ''}><span>${e(taxColumnLabel(key, v))}</span></label>`).join('') || '<div class="ms-empty">No values</div>'}</div>
        <div class="gl-applyrow"><button type="button" class="button primary" data-col-apply="${key}" data-col-prefix="${prefix}">Apply filter</button></div>
      </div>` : '';
      return `<th class="col col-${key} ${cls || ''}"><div class="th-flex"><button class="sortable" data-col-sort="${key}" data-col-prefix="${prefix}" aria-sort="${state.sort.key === key ? (state.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">${label}<span class="sort-mark">${state.sort.key === key ? (state.sort.dir === 'asc' ? '▲' : '▼') : ''}</span></button>${filterable ? `<button type="button" class="col-filter-btn" data-col-filter="${key}" data-col-prefix="${prefix}" aria-label="Filter ${e(label)}" aria-expanded="false">${icon('chevron')}${selected.length ? `<b>${selected.length}</b>` : ''}</button>` : ''}</div>${panel}</th>`;
    }).join('')}</tr></thead>`;
  }
  function taxFilterRows(rows, state, valueFn) {
    const value = valueFn || taxColumnValue;
    return rows.filter((row) => Object.entries(state.cf || {}).every(([key, selected]) => !selected || !selected.length || selected.includes(String(value(row, key) ?? ''))));
  }
  function taxSortRows(rows, state, valueFn) {
    const value = valueFn || taxColumnValue;
    return rows.slice().sort((a, b) => {
      const x = value(a, state.sort.key), y = value(b, state.sort.key);
      const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, {numeric: true});
      return state.sort.dir === 'desc' ? -d : d;
    });
  }
  function bindTaxColumnMenus(prefix, state, rerender) {
    let open = '';
    const close = (except) => {
      document.querySelectorAll(`[data-col-panel][data-col-prefix="${prefix}"]`).forEach((p) => { if (p !== except) p.hidden = true; });
      document.querySelectorAll(`[data-col-filter][data-col-prefix="${prefix}"]`).forEach((b) => b.setAttribute('aria-expanded', 'false'));
      open = '';
    };
    const openMenu = (key) => {
      const btn = document.querySelector(`[data-col-filter="${key}"][data-col-prefix="${prefix}"]`);
      const panel = document.querySelector(`[data-col-panel="${key}"][data-col-prefix="${prefix}"]`);
      if (!btn || !panel) return;
      close(panel);
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      const r = btn.getBoundingClientRect();
      panel.classList.add('col-filter-panel--fixed');
      const left = r.left > window.innerWidth / 2 ? r.right - 270 : r.left;
      panel.style.left = Math.round(Math.min(Math.max(8, left), window.innerWidth - 278)) + 'px';
      const top = Math.round(r.bottom + 4);
      panel.style.top = top + 'px';
      panel.style.maxHeight = Math.max(220, Math.min(380, window.innerHeight - top - 12)) + 'px';
      const search = panel.querySelector('.col-menu-search');
      if (search) { search.value = ''; search.focus(); }
      open = key;
    };
    document.querySelectorAll(`[data-col-filter][data-col-prefix="${prefix}"]`).forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const key = b.dataset.colFilter;
      if (open === key) { close(); return; }
      openMenu(key);
    }));
    document.addEventListener('click', (ev) => {
      if (ev.target.closest(`[data-col-panel][data-col-prefix="${prefix}"]`) || ev.target.closest(`[data-col-filter][data-col-prefix="${prefix}"]`)) return;
      close();
    });
    document.querySelectorAll(`[data-col-panel][data-col-prefix="${prefix}"]`).forEach((panel) => {
      panel.addEventListener('click', (ev) => ev.stopPropagation());
      panel.querySelector('.col-menu-search')?.addEventListener('input', (ev) => {
        const q = ev.target.value.toLowerCase();
        panel.querySelectorAll('.ms-row').forEach((row) => { row.hidden = q && !row.textContent.toLowerCase().includes(q); });
      });
    });
    document.querySelectorAll(`[data-col-all][data-col-prefix="${prefix}"]`).forEach((b) => b.addEventListener('click', () => {
      const panel = document.querySelector(`[data-col-panel="${b.dataset.colAll}"][data-col-prefix="${prefix}"]`);
      panel?.querySelectorAll('input[type=checkbox]').forEach((box) => { if (!box.closest('.ms-row').hidden) box.checked = true; });
    }));
    document.querySelectorAll(`[data-col-none][data-col-prefix="${prefix}"]`).forEach((b) => b.addEventListener('click', () => {
      const panel = document.querySelector(`[data-col-panel="${b.dataset.colNone}"][data-col-prefix="${prefix}"]`);
      panel?.querySelectorAll('input[type=checkbox]').forEach((box) => { box.checked = false; });
    }));
    document.querySelectorAll(`[data-col-apply][data-col-prefix="${prefix}"]`).forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.colApply;
      const panel = document.querySelector(`[data-col-panel="${key}"][data-col-prefix="${prefix}"]`);
      state.cf = {...(state.cf || {}), [key]: [...panel.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.value)};
      close();
      rerender();
    }));
    document.querySelectorAll(`[data-col-sort][data-col-prefix="${prefix}"]`).forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.colSort;
      state.sort = {key, dir: state.sort.key === key && state.sort.dir === 'asc' ? 'desc' : 'asc'};
      close();
      rerender();
    }));
    document.querySelectorAll(`[data-col-toggle][data-col-prefix="${prefix}"]`).forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.colToggle;
      state.sort = {key, dir: state.sort.key === key && state.sort.dir === 'asc' ? 'desc' : 'asc'};
      close();
      rerender();
    }));
  }

  function nextTaxRuleCode() { return 'TAX-' + String(TAX_RULE_SEQ).padStart(4, '0'); }
  function ruleScopeOf(rule) {
    const groups = (rule.groups && rule.groups.length ? rule.groups : (rule.group ? [rule.group] : (rule.scope === 'group' && rule.scopeValue ? [rule.scopeValue] : [])));
    const items = rule.items || [];
    if (rule.scope === 'items' || rule.scopeType === 'items' || (items.length && !groups.length)) return {type: 'items', items};
    if (groups.length) return {type: 'groups', groups};
    return {type: 'all'};
  }
  function itemGroupOf(code) { const item = ITEMS.find((i) => i.code === code); return (item && item.group) || 'General'; }
  function scopeOverlap(a, b) {
    if (a.type === 'all' && b.type === 'all') return ['All items'];
    if (a.type === 'all' || b.type === 'all') return [];
    if (a.type === 'groups' && b.type === 'groups') return a.groups.filter((g) => b.groups.includes(g));
    if (a.type === 'items' && b.type === 'items') return a.items.filter((i) => b.items.includes(i));
    const groups = a.type === 'groups' ? a.groups : b.groups;
    const items = a.type === 'items' ? a.items : b.items;
    return items.filter((i) => groups.includes(itemGroupOf(i))).map((i) => `${i} (${itemGroupOf(i)})`);
  }
  function taxRuleConflicts(candidate, editingCode) {
    const candidateScope = ruleScopeOf(candidate);
    const conflicts = [];
    TAX_RULES.forEach((rule) => {
      if (rule.code === editingCode) return;
      if ((rule.status || 'Active') !== 'Active') return;
      if (rule.kind !== candidate.kind) return;
      const from = candidate.from, to = candidate.to || '9999-12-31';
      const otherFrom = rule.from, otherTo = rule.to || '9999-12-31';
      if (!(from <= otherTo && otherFrom <= to)) return;
      const overlaps = scopeOverlap(candidateScope, ruleScopeOf(rule));
      if (overlaps.length) conflicts.push({rule, overlaps});
    });
    return conflicts;
  }
  function ruleConflictMessage(conflicts) {
    const first = conflicts[0];
    const labels = first.overlaps.join(', ');
    const more = conflicts.length > 1 ? ` It also conflicts with ${conflicts.slice(1).map((c) => c.rule.code).join(', ')}.` : '';
    return `This rule overlaps ${first.rule.code} (${first.rule.name}) on: ${labels}. Remove ${labels} from ${first.rule.code} or remove it from this rule.${more}`;
  }
  function taxRulesPanel() {
    const f = TAX_RULE_FILTER;
    const all = TAX_RULES.map((r) => ({
      ...r,
      nature: taxKindLabel(r.kind),
      scopeLabel: (() => { const s = ruleScopeOf(r); return s.type === 'items' ? 'Specific items' : s.type === 'groups' ? 'Groups · ' + s.groups.join(', ') : 'All items'; })(),
      effective: r.from + (r.to ? ' → ' + r.to : ''),
      statusLabel: r.status || 'Active',
    }));
    const searched = all.filter((r) => !f.q || (r.code + ' ' + r.name + ' ' + r.nature + ' ' + r.scopeLabel + ' ' + (r.description || '')).toLowerCase().includes(f.q.toLowerCase()));
    const rows = taxSortRows(taxFilterRows(searched, f), f);
    const cols = [['code', 'Rule no.', '', false], ['name', 'Rule'], ['nature', 'Nature'], ['rate', 'Rate', 'numeric', false], ['scopeLabel', 'Scope'], ['effective', 'Effective', '', false], ['statusLabel', 'Status']];
    const taxCustom = customFieldColumns('Tax rule');
    return `<form class="filterbar" data-tax-rule-filter>
        <label>Search<input type="search" name="q" value="${e(f.q)}" placeholder="Rule number, name, nature, scope"></label>
        <button class="button" type="button" data-tax-rule-reset>Reset</button>
      </form>
      <section class="panel">
      <div class="panel-head"><h2>Tax rules</h2><div class="related"><span class="badge">${rows.length} of ${TAX_RULES.length} rules</span><button class="button" data-export-table>Export CSV</button></div></div>
      <div class="table-scroll" data-hscroll><table class="tax-register">
        ${taxTableHead('taxrule', f, cols, all).replace('</tr>', taxCustom.map(({label}) => `<th>${e(label)}</th>`).join('') + '</tr>')}
        <tbody>${rows.map((r) => `<tr class="row-link" data-edit="tax:${e(r.code)}"><td class="mono">${e(r.code)}</td><td>${e(r.name)}${r.description ? `<small class="secondary">${e(r.description)}</small>` : ''}</td><td>${e(r.nature)}</td><td class="numeric">${r.rate}%</td><td>${e(r.scopeLabel)}</td><td>${e(r.effective)}</td><td>${badge(r.statusLabel, r.statusLabel === 'Active' ? 'good' : 'warn')}</td>${taxCustom.map(({field}) => `<td>${customFieldCell(r, field)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${7 + taxCustom.length}">No tax rule matches these filters.</td></tr>`}</tbody>
      </table></div>
      <div class="table-footer">A rule is a default. The number is assigned by the system; the name is yours. The authority is not part of the rule: it comes from Taxes → Default accounts, and a document can override it. Any document line may still override the rate or switch tax off.</div>
    </section>`;
  }

  function taxEditor(code) {
    const editingRow = code ? (TAX_RULES.find((r) => r.code === code) || {}) : {};
    const v = (key, fallback = '') => (editingRow[key] !== undefined ? editingRow[key] : fallback);
    const existingScope = ruleScopeOf(editingRow);
    const scopeType = editingRow.code ? existingScope.type : 'groups';
    const existingGroups = existingScope.type === 'groups' ? existingScope.groups : [];
    const ruleNumber = editingRow.code || nextTaxRuleCode();
    return `<section class="panel">
      <div class="panel-head"><h2>${editingRow.code ? e(editingRow.name) : 'New tax rule'}</h2><span class="badge">${editingRow.code ? `Editing ${e(editingRow.code)}` : 'System numbered'}</span></div>
      <form data-tax-form data-form-def="Tax rule" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(editingRow.code || '')}">
        <label>Rule no. (system)<input name="code" readonly value="${e(ruleNumber)}"><small class="secondary">Assigned in order, TAX-0001, TAX-0002, …</small></label>
        <label>Name<input name="name" required maxlength="70" value="${e(v('name'))}" placeholder="Sales tax 10%"></label>
        <label>Nature<select name="kind" class="inline-input">${TAX_KINDS.map(([k, l]) => `<option value="${k}" ${v('kind', 'output') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label>Rate %<input name="rate" required inputmode="decimal" value="${e(v('rate', '10.00'))}"></label>
        <div class="wide"><p class="form-note">Price basis: <strong>tax exclusive</strong>. The line price is net; tax is added. There is no inclusive-price mode. The control account and default authority for this nature are set under <strong>Default accounts</strong>; a document can change the authority.</p></div>
        <label>Applies to<select name="scopeType" class="inline-input"><option value="all" ${scopeType === 'all' ? 'selected' : ''}>All items (fallback)</option><option value="groups" ${scopeType === 'groups' ? 'selected' : ''}>Item groups</option><option value="items" ${scopeType === 'items' ? 'selected' : ''}>Specific items</option></select></label>
        ${ms('tax-groups', 'Item groups', ITEM_GROUPS.map((g) => [g.name, `${g.name} · ${g.description}`]), existingGroups, '', 'Choose item groups')}
        ${ms('tax-items', 'Items', ITEMS.map((it) => [it.code, `${it.code} · ${it.name}`]), v('items', []), '', 'Choose items')}
        <div class="wide" data-tax-rule-conflict hidden></div>
        <label>Effective from<input name="from" type="date" value="${e(v('from', '2026-11-01'))}" required></label>
        <label>Effective to<input name="to" type="date" value="${e(v('to'))}"></label>
        <label>Status<select name="status" class="inline-input"><option ${v('status', 'Active') === 'Active' ? 'selected' : ''}>Active</option><option ${v('status') === 'Archived' ? 'selected' : ''}>Archived</option></select></label>
        <label>Override on a line<select name="override" class="inline-input"><option value="yes" ${v('override', 'yes') === 'yes' ? 'selected' : ''}>Allowed</option><option value="no" ${v('override') === 'no' ? 'selected' : ''}>Not allowed</option></select></label>
        <label class="wide">Description<input name="description" maxlength="100" value="${e(v('description'))}" placeholder="What the rule covers and where it comes from"></label>
        ${ms('tax-projects', 'Allowed projects', PROJECTS.map((p) => [p.code, `${p.code} · ${p.name}`]), v('projects', []))}
        ${ms('tax-locations', 'Allowed locations', LOCATIONS.map((l) => [l.code, `${l.code} · ${l.name}`]), v('locations', []))}
        ${customFieldInputs('Tax rule', editingRow)}
        <div class="related"><button class="button primary">${editingRow.code ? 'Save changes' : 'Add tax rule'}</button><button type="button" class="button" data-form-cancel>Cancel</button></div>
      </form>
      <div class="panel-body"><p class="form-note">Scope narrows where the rule is offered; the effective dates decide when it applies. The rule number is generated and never reused. <strong>All items</strong> is the fallback; specific group or item rules must not overlap each other for the same nature and effective period. Rules never post on their own — they fill a document line, and the document posts the tax with its authority.</p></div>
    </section>`;
  }

  function taxPanel(id) {
    if (id === 'authorities') return taxAuthoritiesPanel();
    if (id === 'entries') return taxEntriesPanel();
    if (id === 'parties') return taxPartyBalancesPanel();
    if (id === 'adjustments') return taxEntryPanel();
    if (id === 'reconciliation') return taxPartyBalancesPanel();
    if (id === 'defaults') return taxDefaultsPanel();
    return taxRulesPanel();
  }
  function taxDefaultsPanel() {
    const accountOption = (code, side) => accounts().filter((a) => a.subtype === 'tax' && a.type === side).map((a) => `<option value="${a.code}" ${a.code === code ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('');
    const authorityOption = (kind, id) => `<option value="">Use no default</option>${TAX_AUTHORITIES.filter((a) => authorityHas(a, kind) && a.active !== false).map((a) => `<option value="${e(a.id)}" ${a.id === id ? 'selected' : ''}>${e(a.name)}${a.registration ? ' · ' + e(a.registration) : ''}</option>`).join('')}`;
    const side = {input: 'asset', output: 'liability', advance_income: 'asset', advance_sales: 'asset', withholding_income: 'liability', withholding_sales: 'liability'};
    return `<section class="panel">
      <div class="panel-head"><h2>Default tax accounts and authorities</h2><span class="badge">Used by documents</span></div>
      <form class="panel-body" data-tax-defaults>
        <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Tax nature</th><th>Control account</th><th>Default authority</th></tr></thead><tbody>
          ${TAX_KINDS.map(([kind, label]) => `<tr><td>${e(label)}</td><td><select name="${kind}" class="inline-input" aria-label="${e(label)} control account">${accountOption(TAX_DEFAULTS[taxNatureMeta(kind).defaultKey], side[kind])}</select></td><td><select name="${kind}Authority" class="inline-input" aria-label="${e(label)} default authority">${authorityOption(kind, TAX_DEFAULT_AUTHORITIES[kind])}</select></td></tr>`).join('')}
        </tbody></table></div>
        <div class="related"><button class="button primary">Save default accounts</button></div>
      </form>
      <div class="panel-body"><div class="section-title">Closing accounts</div>
        <form class="form-grid" data-tax-closing-accounts>
          <label>Final sales tax payable<select name="finalPayable" class="inline-input">${accountOption(TAX_CLOSING_ACCOUNTS.finalPayable, 'liability')}</select></label>
          <label>Final sales tax receivable<select name="finalReceivable" class="inline-input">${accountOption(TAX_CLOSING_ACCOUNTS.finalReceivable, 'asset')}</select></label>
          <label>Income tax payable<select name="incomeTaxPayable" class="inline-input">${accounts().filter((a) => a.type === 'liability' && a.subtype !== 'tax').map((a) => `<option value="${a.code}" ${a.code === TAX_CLOSING_ACCOUNTS.incomeTaxPayable ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></label>
          <label>Income tax expense<select name="incomeTaxExpense" class="inline-input">${accounts().filter((a) => a.type === 'expense' && a.subtype !== 'tax').map((a) => `<option value="${a.code}" ${a.code === TAX_CLOSING_ACCOUNTS.incomeTaxExpense ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('')}</select></label>
          <div class="related"><button class="button primary">Save closing accounts</button></div>
        </form></div>
      <div class="panel-body"><div class="section-title">Sales tax basis for calculation</div>
        <form class="form-grid" data-tax-calc>
          <label>Sales tax and discounts<select name="afterDiscount" class="inline-input"><option value="yes" ${TAX_AFTER_DISCOUNT ? 'selected' : ''}>Tax the discounted amount</option><option value="no" ${TAX_AFTER_DISCOUNT ? '' : 'selected'}>Tax the original amount</option></select></label>
          <div class="wide"><p class="form-note">Some authorities tax the original price before a discount, others tax what the customer pays. This is a policy, not a document choice.</p></div>
          <div class="related"><button class="button primary">Save tax calculation</button></div>
        </form></div>
        <div class="panel-body"><p class="form-note">Each nature has one control account and one default authority. Only tax-subtype accounts of the correct side are offered, and only authorities assigned to that nature. These defaults fill invoices, bills and rules; a document can change its authority. Stored for this session.</p></div>
    </section>`;
  }
  function advanceOpen(a, asOf = '') {
    const cutoff = asOf || '9999-12-31';
    const applied = advanceAppliedAt(a.id, cutoff);
    return round2(Math.max(0, Number(a.amount || 0) - applied));
  }
  function advanceEntryLines(direction, party, account, amount) {
    const amt = round2(Number(amount) || 0);
    const sub = CASH_BANK.find((c) => c.name === account);
    const code = sub ? sub.control : account;
    if (!amt || !code) return [];
    return direction === 'receive'
      ? [{account: code, party: sub ? sub.name : '', debit: amt, credit: 0}, {account: '203001', party, debit: 0, credit: amt}]
      : [{account: '102005', party, debit: amt, credit: 0}, {account: code, party: sub ? sub.name : '', debit: 0, credit: amt}];
  }
  function advanceApplicationLines(advance, amount) {
    const amt = round2(Number(amount) || 0);
    if (!advance || !amt) return [];
    return advance.direction === 'receive'
      ? [{account: '203001', party: advance.party, debit: amt, credit: 0}, {account: receivableControl(), party: advance.party, debit: 0, credit: amt}]
      : [{account: payableControl(), party: advance.party, debit: amt, credit: 0}, {account: '102005', party: advance.party, debit: 0, credit: amt}];
  }
  function advancesView() {
    const tab = ADV_TAB === 'transactions' ? 'transactions' : 'balances';
    const advanceCustom = customFieldColumns('Advance');
    const tabs = `<div class="tabs" role="tablist" aria-label="Advance views"><button type="button" role="tab" aria-selected="${tab === 'balances'}" data-adv-tab="balances">Balances <span class="badge">${ADVANCES.length}</span></button><button type="button" role="tab" aria-selected="${tab === 'transactions'}" data-adv-tab="transactions">Transactions <span class="badge">${ADVANCES.length + ADVANCE_APPLIED.length}</span></button></div>`;
    const rows = ADVANCES.slice();
    if (tab === 'transactions') {
      const tx = [
        ...rows.map((a) => ({date: a.date, ref: a.id, party: a.party, type: a.direction === 'receive' ? 'Advance received' : 'Advance paid', amount: a.amount, doc: '—', state: advanceOpen(a) > 0 ? 'Open' : 'Applied'})),
        ...ADVANCE_APPLIED.map((x) => { const a = ADVANCES.find((y) => y.id === x.advanceId) || {}; return {date: x.date, ref: x.id || x.advanceId, party: x.party || a.party || '', type: (x.releasedAt ? 'Released ' : 'Applied ') + x.advanceId, amount: x.amount, doc: x.docId, state: x.releasedAt ? 'Released' : 'Applied'}; }),
      ].filter((t) => !ADV_FILTER_PARTY || t.party === ADV_FILTER_PARTY).sort((a, b) => b.date.localeCompare(a.date) || b.ref.localeCompare(a.ref));
      return tabs + `<section class="panel">
        <div class="panel-head"><h2>Advance transactions</h2><div class="related">${ADV_FILTER_PARTY ? `<button type="button" class="text-button" data-adv-clear-party>Party · ${e(ADV_FILTER_PARTY)} ×</button>` : ''}<span class="badge">${tx.length} entries</span><button type="button" class="button" data-adv-apply-new>Apply to invoice</button></div></div>
        <div class="table-scroll"><table><thead><tr><th>Date</th><th>Reference</th><th>Party</th><th>Type</th><th class="numeric">Amount</th><th>Document</th><th>State</th>${advanceCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}</tr></thead>
          <tbody>${tx.map((t) => { const advance = ADVANCES.find((a) => a.id === t.ref); return `<tr class="row-link" data-adv-open="${e(t.ref)}"><td>${e(t.date)}</td><td class="mono">${e(t.ref)}</td><td>${e(t.party)}</td><td>${e(t.type)}</td><td class="numeric">${money(t.amount)}</td><td class="mono">${e(t.doc)}</td><td>${badge(t.state, t.state === 'Applied' ? 'good' : 'warn')}</td>${advanceCustom.map(({field}) => `<td>${advance ? customFieldCell(advance, field) : '—'}</td>`).join('')}</tr>`; }).join('') || `<tr><td colspan="${7 + advanceCustom.length}">No advance activity yet. Record an advance or apply one to an invoice.</td></tr>`}</tbody></table></div>
        <div class="table-footer">Every advance voucher and every application to an invoice appears here. Open means money is still unapplied.</div>
      </section>`;
    }
    const byParty = new Map();
    rows.forEach((a) => {
      const key = a.party + '|' + a.direction;
      const row = byParty.get(key) || {party: a.party, direction: a.direction, count: 0, total: 0, applied: 0, balance: 0};
      row.count++; row.total = round2(row.total + a.amount); row.applied = round2(row.applied + a.applied); row.balance = round2(row.balance + advanceOpen(a));
      byParty.set(key, row);
    });
    const list = [...byParty.values()].sort((a, b) => a.party.localeCompare(b.party));
    return tabs + `<section class="panel">
      <div class="panel-head"><h2>Advance balances by party</h2><div class="related"><span class="badge">${list.length} parties</span><button type="button" class="button" data-adv-apply-new>Apply to invoice</button></div></div>
      <div class="table-scroll"><table><thead><tr><th>Party</th><th>Type</th><th class="numeric">Advances</th><th class="numeric">Total</th><th class="numeric">Applied</th><th class="numeric">Balance</th></tr></thead>
        <tbody>${list.map((r) => `<tr class="row-link" data-adv-party="${e(r.party)}"><td>${e(r.party)}</td><td>${r.direction === 'receive' ? 'Received from customer' : 'Paid to supplier'}</td><td class="numeric">${r.count}</td><td class="numeric">${money(r.total)}</td><td class="numeric">${money(r.applied)}</td><td class="numeric">${money(r.balance)}</td></tr>`).join('') || '<tr><td colspan="6">No advances recorded yet. Use New advance.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="2">Total</td><td class="numeric">${list.reduce((n, r) => n + r.count, 0)}</td><td class="numeric">${money(round2(list.reduce((n, r) => n + r.total, 0)))}</td><td class="numeric">${money(round2(list.reduce((n, r) => n + r.applied, 0)))}</td><td class="numeric">${money(round2(list.reduce((n, r) => n + r.balance, 0)))}</td></tr></tfoot></table></div>
      <div class="table-footer">Balances are per party and direction. A customer advance is money we hold; a supplier advance is money they hold. Applying one reduces the balance and the invoice.</div>
    </section>`;
  }
  function applyAdvanceEditor() {
    const open = ADVANCES.filter((a) => advanceOpen(a) > 0);
    const parties = [...new Set(open.map((a) => a.party))];
    const party = ADV_APPLY_PARTY || (open[0] ? open[0].party : '');
    const advances = open.filter((a) => a.party === party);
    const docs = (party ? openItems(PARTIES.find((p) => p.name === party)) : []).filter((d) => party);
    return `<section class="panel">
      <div class="panel-head"><h2>Apply an advance</h2><span class="badge">Against an invoice or bill</span></div>
      ${advances.length ? `<form data-adv-apply class="panel-body form-grid">
        <label>Party<select name="party" class="inline-input">${parties.map((p) => `<option ${p === party ? 'selected' : ''}>${e(p)}</option>`).join('')}</select></label>
        <label>Advance<select name="advance" class="inline-input">${advances.map((a) => `<option value="${a.id}">${e(a.id)} · ${money(advanceOpen(a))} available</option>`).join('')}</select></label>
        <label>Document<select name="doc" class="inline-input">${docs.map((d) => `<option value="${d.id}">${e(d.id)} · ${money(d.outstanding)} due</option>`).join('') || '<option value="">No open document</option>'}</select></label>
        <label>Amount to apply<input name="amount" inputmode="decimal" placeholder="0.00" required></label>
        <label>Date<input name="date" type="date" value="2026-11-30"></label>
        <div class="related"><button class="button primary">Apply advance</button><button type="button" class="button" data-form-cancel>Cancel</button></div>
      </form><div class="panel-body form-grid" data-adv-apply-preview>${ledgerIllustration('Advance application preview', [], 'Choose an advance and amount to preview the application.')}</div><div class="panel-body"><p class="form-note">The advance balance and the document outstanding both reduce. No new cash moves; this is an application of money already received or paid.</p></div>`
      : '<div class="panel-body"><p class="form-note">There is no open advance to apply.</p><div class="related"><button type="button" class="button" data-form-cancel>Cancel</button></div></div>'}
    </section>`;
  }
  function advanceRecord(code) {
    const app = ADVANCE_APPLIED.find((x) => x.id === code);
    const advance = app ? ADVANCES.find((a) => a.id === app.advanceId) : ADVANCES.find((a) => a.id === code);
    if (!advance) return `<section class="panel"><div class="panel-body"><p>That advance is not in the register.</p><div class="related"><button type="button" class="button" data-adv-record-close>Back to advances</button></div></div></section>`;
    const apps = ADVANCE_APPLIED.filter((x) => !x.releasedAt && x.advanceId === advance.id);
    return `<section class="panel">
      <div class="panel-head"><h2>${e(app ? app.id : advance.id)}</h2><div class="related">${badge(app ? 'Advance application' : advance.direction === 'receive' ? 'Advance received' : 'Advance paid', app ? 'plum' : '')}</div></div>
      <div class="panel-body"><div class="record-summary">
        <div><small>${app ? 'Advance' : 'Party'}</small>${e(app ? app.advanceId : advance.party)}</div>
        <div><small>Date</small>${e(app ? app.date : advance.date)}</div>
        <div><small>Amount</small>${money(app ? app.amount : advance.amount)}</div>
        <div><small>${app ? 'Document' : 'Applied'}</small>${app ? `<button type="button" class="text-button mono" data-adv-record-doc="${e(app.docId)}">${e(app.docId)}</button>` : money(advance.applied)}</div>
      </div>
      ${!app ? `<div class="record-summary invoice-subsummary"><div><small>Unapplied</small>${money(advanceOpen(advance))}</div><div><small>Method</small>${e(advance.method || '—')}</div><div><small>Account</small>${e(advance.account || '—')}</div></div>` : ''}
      ${advance.notes ? `<p class="form-note">${e(advance.notes)}</p>` : ''}
      </div>
      ${!app ? `<div class="table-scroll"><table><thead><tr><th>Application</th><th>Date</th><th>Document</th><th class="numeric">Amount</th></tr></thead><tbody>${apps.map((x) => `<tr class="row-link" data-adv-open="${e(x.id)}"><td class="mono">${e(x.id)}</td><td>${e(x.date)}</td><td class="mono">${e(x.docId)}</td><td class="numeric">${money(x.amount)}</td></tr>`).join('') || '<tr><td colspan="4">Not applied to any document yet.</td></tr>'}</tbody></table></div>` : ''}
      <div class="panel-body"><div class="related">
        ${!app && advanceOpen(advance) > 0 ? `<button type="button" class="button" data-adv-record-apply="${e(advance.id)}">Apply to invoice</button>` : ''}
        <button type="button" class="button" data-adv-record-print>Print</button>
        <button type="button" class="button" data-adv-record-close>Close</button>
      </div><p class="form-note">Read-only record. The voucher and its applications are separate documents; printing uses the browser.</p></div>
    </section>`;
  }
  function advanceEditor() {
    const parties = PARTIES;
    const method0 = 'bank';
    return `<section class="panel">
      <div class="panel-head"><h2>New advance</h2><span class="badge">Separate voucher</span></div>
      <form data-adv-form data-form-def="Advance" class="panel-body form-grid">
        <label>Party<select name="party" class="inline-input" required><option value="">Choose a party</option>${parties.map((p) => `<option value="${e(p.name)}">${e(p.name)} · ${e(p.code)}</option>`).join('')}</select></label>
        <label>Direction<select name="direction" class="inline-input"><option value="receive">Received from customer</option><option value="pay">Paid to supplier</option></select></label>
        <label>Date<input name="date" type="date" value="2026-11-30" required></label>
        <label>Amount<input name="amount" inputmode="decimal" placeholder="0.00" required></label>
        <label>Method<select name="method" class="inline-input"><option value="bank">Bank transfer</option><option value="cash">Cash</option></select></label>
        <label>Cash / bank sub-account<select name="account" class="inline-input"><option value="">Choose sub-account</option>${CASH_BANK.map((c) => `<option value="${e(c.name)}">${e(c.name)} · ${c.control} · ${c.kind}</option>`).join('')}</select></label>
        <label class="wide">Notes<input name="notes" maxlength="100" placeholder="What this advance is for"></label>
        ${customFieldInputs('Advance', {})}
        <div class="related"><button class="button primary">Record advance</button><button type="button" class="button" data-form-cancel>Cancel</button></div>
      </form>
      <div class="panel-body form-grid" data-adv-preview>${ledgerIllustration('Illustrative advance voucher', [], 'Fill the party, amount and account to preview the voucher.')}</div>
      <div class="panel-body"><p class="form-note">The voucher is numbered ADV-YYYY-nnnn and appears in the advances register. It is not applied to any invoice until you use Adjust against a document.</p></div>
    </section>`;
  }
  function bindAdvances(rerender, notify, navigate) {
    const goBack = () => navigate({module: 'accounting', tab: 'advances'});
    document.querySelectorAll('[data-adv-tab]').forEach((b) => b.addEventListener('click', () => {
      ADV_TAB = b.dataset.advTab;
      rerender();
      try { window.scrollTo({top: 0, behavior: 'auto'}); } catch {}
    }));
    document.querySelectorAll('[data-adv-apply-new]').forEach((b) => b.addEventListener('click', () => navigate({module: 'accounting', tab: 'advances', mode: 'editor', form: 'apply'})));
    document.querySelectorAll('[data-adv-open]').forEach((tr) => tr.addEventListener('click', (ev) => {
      if (ev.target.closest('button, a, select, input')) return;
      navigate({module: 'accounting', tab: 'advances', mode: 'editor', code: tr.dataset.advOpen});
    }));
    document.querySelectorAll('[data-adv-party]').forEach((tr) => tr.addEventListener('click', () => { ADV_FILTER_PARTY = tr.dataset.advParty; ADV_TAB = 'transactions'; rerender(); window.scrollTo({top: 0}); }));
    document.querySelector('[data-adv-clear-party]')?.addEventListener('click', () => { ADV_FILTER_PARTY = ''; rerender(); });
    document.querySelector('[data-adv-record-close]')?.addEventListener('click', goBack);
    document.querySelector('[data-adv-record-print]')?.addEventListener('click', () => {
      const code = new URLSearchParams(location.hash.slice(1)).get('code');
      const advance = ADVANCES.find((row) => row.id === code);
      if (!advance) { notify('Open a saved advance before printing.'); return; }
      const applied = ADVANCE_APPLIED.filter((row) => row.ref === advance.id);
      const snapshot = buildSimpleSnapshot({
        documentType: advance.direction === 'receive' ? 'receipt' : 'payment',
        documentId: advance.id, documentNumber: advance.id, state: advance.state || 'posted', date: advance.date,
        party: advance.party, reference: advance.reference || '',
        lines: [{description: `${advance.direction === 'receive' ? 'Advance received from customer' : 'Advance paid to supplier'} · ${advance.account || ''}`, amount: Number(advance.amount || 0)}],
        totals: {amount: Number(advance.amount || 0)},
        notes: `Advance ${advance.id}. Applied ${money(applied.reduce((sum, row) => sum + Number(row.amount || 0), 0))}; open ${money(advanceOpen(advance))}. No new cash moves when an advance is applied.`,
      });
      openPrintDialog({snapshot, defaultAudience: 'party', onNotify: notify});
    });
    document.querySelector('[data-adv-record-apply]')?.addEventListener('click', (ev) => { ADV_APPLY_PARTY = (ADVANCES.find((a) => a.id === ev.target.dataset.advRecordApply) || {}).party || ''; navigate({module: 'accounting', tab: 'advances', mode: 'editor', form: 'apply'}); });
    document.querySelectorAll('[data-adv-record-doc]').forEach((b) => b.addEventListener('click', () => { const id = b.dataset.advRecordDoc; const sales = /SI/i.test(id); navigate({module: sales ? 'sales' : 'purchases', tab: sales ? 'invoices' : 'bills', mode: 'editor', form: 'invoice', code: id}); }));
    document.querySelector('[data-adv-form] [data-form-cancel]')?.addEventListener('click', goBack);
    document.querySelector('[data-adv-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      if (!form.reportValidity()) return;
      const v = Object.fromEntries(new FormData(form));
      const amount = round2(Number(v.amount) || 0);
      if (amount <= 0) { notify('Enter an amount greater than zero.'); return; }
      const advLock = postingProblem(v.date); if (advLock) { notify(advLock); return; }
      const sub = CASH_BANK.find((c) => c.name === v.account);
      if (!sub || (v.method === 'cash' ? sub.kind !== 'cash' : sub.kind !== 'bank')) { notify('Choose a cash or bank sub-account that matches the method.'); return; }
      ADVANCES.push({id: 'ADV-2026-' + String(ADV_SEQ++).padStart(4, '0'), party: v.party, direction: v.direction, date: v.date, amount, applied: 0, method: v.method === 'cash' ? 'Cash' : 'Bank transfer', account: v.account, accountControl: sub.control, notes: v.notes || '', custom: readCustomFields(form, 'Advance', {})});
      notify('Advance recorded.');
      goBack();
    });
    const advForm = document.querySelector('[data-adv-form]');
    const recalcAdv = () => {
      if (!advForm) return;
      const v = Object.fromEntries(new FormData(advForm));
      const box = document.querySelector('[data-adv-preview]');
      if (box) box.innerHTML = ledgerIllustration('Illustrative advance voucher', advanceEntryLines(v.direction, v.party, v.account, v.amount), 'Received money debits the cash or bank account and credits customer advances; paid money debits supplier advances and credits cash or bank.');
    };
    advForm?.addEventListener('input', recalcAdv);
    advForm?.addEventListener('change', (ev) => {
      if (ev.target.name === 'method') {
        const kind = ev.target.value === 'cash' ? 'cash' : 'bank';
        const acc = advForm.querySelector('[name="account"]');
        acc.innerHTML = '<option value="">Choose sub-account</option>' + CASH_BANK.filter((c) => c.kind === kind).map((c) => `<option value="${e(c.name)}">${e(c.name)} · ${c.control}</option>`).join('');
      }
      recalcAdv();
    });
    document.querySelector('[data-adv-apply] [name="party"]')?.addEventListener('change', (ev) => { ADV_APPLY_PARTY = ev.target.value; rerender(); });
    const applyBox = () => {
      const f = document.querySelector('[data-adv-apply]');
      if (!f) return;
      const v = Object.fromEntries(new FormData(f));
      const advance = ADVANCES.find((a) => a.id === v.advance);
      const box = document.querySelector('[data-adv-apply-preview]');
      if (box) box.innerHTML = ledgerIllustration('Advance application preview', advanceApplicationLines(advance, v.amount), 'Applying an advance moves value already received or paid onto the document; no new cash moves.');
    };
    document.querySelector('[data-adv-apply]')?.addEventListener('input', applyBox);
    document.querySelector('[data-adv-apply]')?.addEventListener('change', applyBox);
    document.querySelector('[data-adv-apply]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      const v = Object.fromEntries(new FormData(form));
      const advance = ADVANCES.find((a) => a.id === v.advance);
      const amount = round2(Number(v.amount) || 0);
      if (!advance) { notify('Choose an advance.'); return; }
      if (!v.doc) { notify('Choose an open document.'); return; }
      if (amount <= 0) { notify('Enter an amount greater than zero.'); return; }
      const applyLock = postingProblem(v.date || advance.date); if (applyLock) { notify(applyLock); return; }
      if (amount > advanceOpen(advance) + 0.005) { notify('The amount is more than the advance available.'); return; }
      const party = PARTIES.find((p) => p.name === advance.party);
      const doc = openItems(party).find((d) => d.id === v.doc);
      if (!doc) { notify('That document is not open for this party.'); return; }
      if (amount > doc.outstanding + 0.005) { notify('The amount is more than the document outstanding.'); return; }
      advance.applied = round2(advance.applied + amount);
      const applyRecord = {id: nextAdvanceAppId(), advanceId: advance.id, docId: v.doc, party: advance.party, amount, date: v.date || advance.date};
      ADVANCE_APPLIED.push(applyRecord);
      logAdvanceApplication(applyRecord);
      notify(`Applied ${amount.toFixed(2)} from ${advance.id} to ${v.doc}.`);
      goBack();
    });
  }
  function revenueRows() { return invoiceRows('sales').filter((r) => (r.state || 'posted') === 'posted'); }
  function itemSalesRows() {
    return revenueRows().flatMap((inv) => (inv.lines || []).filter((l) => l.item).map((l) => ({
      party: inv.party, item: l.item, qty: Number(l.qty) || 0, net: invLineNet(l), tax: invLineTax(l), gross: invLineGross(l),
    })));
  }
  function revenuePage() {
    const invoices = revenueRows();
    const itemRows = itemSalesRows();
    const net = round2(invoices.reduce((n, r) => n + r.net, 0));
    const tax = round2(invoices.reduce((n, r) => n + r.tax, 0));
    const gross = round2(invoices.reduce((n, r) => n + r.gross, 0));
    const parties = new Set(invoices.map((r) => r.party));
    const byParty = new Map();
    invoices.forEach((r) => {
      const row = byParty.get(r.party) || {party: r.party, count: 0, net: 0, tax: 0, gross: 0, paid: 0, balance: 0};
      row.count++; row.net = round2(row.net + r.net); row.tax = round2(row.tax + r.tax); row.gross = round2(row.gross + r.gross);
      row.paid = round2(row.paid + (r.paid || 0)); row.balance = round2(row.balance + r.balance);
      byParty.set(r.party, row);
    });
    const byItem = new Map();
    itemRows.forEach((r) => {
      const item = ITEMS.find((i) => i.code === r.item);
      const row = byItem.get(r.item) || {item: r.item, name: item ? item.name : r.item, qty: 0, net: 0, tax: 0, gross: 0, invoices: new Set(), customers: new Set()};
      row.qty = round2(row.qty + r.qty); row.net = round2(row.net + r.net); row.tax = round2(row.tax + r.tax); row.gross = round2(row.gross + r.gross);
      row.invoices.add(r.party + '|' + r.gross); row.customers.add(r.party);
      byItem.set(r.item, row);
    });
    const partyList = [...byParty.values()].sort((a, b) => b.net - a.net);
    const itemList = [...byItem.values()].sort((a, b) => b.net - a.net);
    const topParty = partyList[0];
    const topItem = itemList[0];
    return `<div class="dash-stats">${[['Revenue · net', money(net)], ['Sales tax', money(tax)], ['Gross invoiced', money(gross)], ['Customers', String(parties.size)], ['Items sold', itemRows.length ? String(round2(itemRows.reduce((n, r) => n + r.qty, 0))) : '—'], ['Top customer', topParty ? topParty.party : '—'], ['Top item', topItem ? topItem.name : '—']].map(([label, value]) => `<div class="stat"><span class="stat-label">${label}</span><strong class="value">${value}</strong></div>`).join('')}</div>${itemRows.length ? '' : '<p class="form-note">Item-level revenue is unavailable because the sample invoices carry account lines rather than item codes.</p>'}
      <div class="tabs" role="tablist" aria-label="Revenue views"><button role="tab" aria-selected="${REV_TAB === 'customer'}" data-rev-tab="customer">By customer</button><button role="tab" aria-selected="${REV_TAB === 'item'}" data-rev-tab="item">By item</button></div>
      ${REV_TAB === 'item' ? `<section class="panel"><div class="panel-head"><h2>Sales by item</h2><span class="badge">${itemList.length} items</span></div>
        <div class="table-scroll"><table><thead><tr><th>Item</th><th>Name</th><th class="numeric">Qty</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Gross</th><th class="numeric">Customers</th><th class="numeric">Invoices</th></tr></thead>
        <tbody>${itemList.map((r) => `<tr><td class="mono">${e(r.item)}</td><td>${e(r.name)}</td><td class="numeric">${r.qty}</td><td class="numeric">${money(r.net)}</td><td class="numeric">${money(r.tax)}</td><td class="numeric">${money(r.gross)}</td><td class="numeric">${r.customers.size}</td><td class="numeric">${r.invoices.size}</td></tr>`).join('') || '<tr><td colspan="8">No item lines yet. Save a sales invoice with items to populate this view; sample invoices carry accounts, not item codes.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="2">Total</td><td class="numeric">${round2(itemList.reduce((n, r) => n + r.qty, 0))}</td><td class="numeric">${money(round2(itemList.reduce((n, r) => n + r.net, 0)))}</td><td class="numeric">${money(round2(itemList.reduce((n, r) => n + r.tax, 0)))}</td><td class="numeric">${money(round2(itemList.reduce((n, r) => n + r.gross, 0)))}</td><td colspan="2"></td></tr></tfoot></table></div>
        <div class="table-footer">Every saved sales invoice line is kept with its item, quantity and values, so item-wise statistics work for inventory and non-inventory items alike. Cancelled or returned documents need their own adjustment; returns are not netted here yet.</div></section>`
      : `<section class="panel"><div class="panel-head"><h2>Sales by customer</h2><span class="badge">${partyList.length} customers</span></div>
        <div class="table-scroll"><table><thead><tr><th>Customer</th><th class="numeric">Invoices</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Gross</th><th class="numeric">Paid</th><th class="numeric">Balance</th><th class="numeric">Share</th></tr></thead>
        <tbody>${partyList.map((r) => `<tr><td>${e(r.party)}</td><td class="numeric">${r.count}</td><td class="numeric">${money(r.net)}</td><td class="numeric">${money(r.tax)}</td><td class="numeric">${money(r.gross)}</td><td class="numeric">${money(r.paid)}</td><td class="numeric">${money(r.balance)}</td><td class="numeric">${net ? (Math.round((r.net / net) * 1000) / 10).toFixed(1) : '0.0'}%</td></tr>`).join('') || '<tr><td colspan="8">No sales yet.</td></tr>'}</tbody>
        <tfoot><tr><td>Total</td><td class="numeric">${partyList.reduce((n, r) => n + r.count, 0)}</td><td class="numeric">${money(net)}</td><td class="numeric">${money(tax)}</td><td class="numeric">${money(gross)}</td><td class="numeric">${money(round2(partyList.reduce((n, r) => n + r.paid, 0)))}</td><td class="numeric">${money(round2(partyList.reduce((n, r) => n + r.balance, 0)))}</td><td class="numeric">100%</td></tr></tfoot></table></div>
        <div class="table-footer">Net, tax and gross come from the invoice register; Paid and Balance follow receipts and returns. Fixture invoices are included by customer even though they carry no item codes.</div></section>`}`;
  }
  function customReportRecords(form) {
    const labelled = (rows, label) => rows.map((record) => ({id: record.code || record.id, label: label(record), record}));
    if (form === 'Party') return labelled(PARTIES, (r) => `${r.code} · ${r.name}`);
    if (form === 'Item') return labelled(ITEMS, (r) => `${r.code} · ${r.name}`);
    if (form === 'Cash / bank sub-account') return labelled(CASH_BANK, (r) => `${r.code} · ${r.name}`);
    if (form === 'Asset') return labelled(ASSETS, (r) => `${r.code} · ${r.name}`);
    if (form === 'Project') return labelled(PROJECTS, (r) => `${r.code} · ${r.name}`);
    if (form === 'Employee') return labelled(EMPLOYEES, (r) => `${r.code} · ${r.name}`);
    if (form === 'Sales invoice') return labelled(invoiceRows('sales'), (r) => `${r.id} · ${r.party || '—'}`);
    if (form === 'Purchase bill') return labelled(invoiceRows('purchase'), (r) => `${r.id} · ${r.party || '—'}`);
    if (form === 'Receipt / payment') return labelled(paymentRows(), (r) => `${r.id} · ${r.party || '—'}`);
    if (form === 'Journal entry') return labelled(journalDocs(), (r) => `${r.id} · ${r.narrative || r.description || 'Journal'}`);
    if (form === 'Tax rule') return labelled(TAX_RULES, (r) => `${r.code} · ${r.name}`);
    if (form === 'POS profile') return labelled(globalThis.__SAVEN_POS_PROFILES__ || [], (r) => `${r.code} · ${r.name}`);
    if (form === 'Payment method') return labelled(globalThis.__SAVEN_POS_METHODS__ || [], (r) => `${r.id} · ${r.name}`);
    if (form === 'Discount rule') return labelled(globalThis.__SAVEN_POS_DISCOUNTS__ || [], (r) => `${r.code} · ${r.name}`);
    return [];
  }
  function customFieldsReport() {
    const forms = CUSTOM_FIELD_FORMS.filter((form) => customReportFields(form).length);
    const activeForm = forms.includes(CUSTOM_REPORT_FORM) ? CUSTOM_REPORT_FORM : (forms[0] || '');
    const fields = customReportFields(activeForm);
    const rows = activeForm ? customReportRecords(activeForm) : [];
    const shown = rows.slice(0, 100);
    return `<form class="filterbar" data-custom-report-form>
        <label>Form<select name="form">${forms.map((form) => `<option value="${e(form)}" ${form === activeForm ? 'selected' : ''}>${e(form)}</option>`).join('')}</select></label>
        <button class="button" type="button" data-export-table>Export CSV</button>
      </form>
      <section class="panel">
        <div class="panel-head"><h2>Custom field report · ${e(activeForm || 'No fields')}</h2><div class="related"><span class="badge">${fields.length} reportable field${fields.length === 1 ? '' : 's'}</span><span class="badge">${rows.length} record${rows.length === 1 ? '' : 's'}</span><span class="badge">${shown.length === rows.length ? 'All shown' : `First ${shown.length}`}</span></div></div>
        <div class="table-scroll" data-hscroll><table><thead><tr><th>Record</th>${fields.map((field) => `<th>${e(field.name)}</th>`).join('')}</tr></thead><tbody>${shown.map((row) => `<tr><td class="mono">${e(row.label)}</td>${fields.map((field) => `<td>${customFieldCell(row.record, field)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${fields.length + 1}">No records for this form in the current session.</td></tr>`}</tbody></table></div>
        <div class="table-footer">Only active fields with <strong>Expose in reports</strong> enabled appear here. Values keep the field identity and version even after a rename. This report is operational metadata; it does not replace the authoritative ledger or statutory records.</div>
      </section>`;
  }
  function reportPage(id) {
    if (id === 'library') { const items = [['Ageing','Open documents by party and age bucket','ageing'],['Trial balance','Opening, period and closing debit and credit by account','trial'],['Profit & loss','Income and expenses for the selected period','profit'],['Financial position','Assets, liabilities and equity at the end date','position'],['Cash flow','Opening cash, receipts, payments and closing cash','cashflow'],['Equity','Opening equity, result and movements','equity'],['Revenue','Invoice and item revenue with party detail','revenue'],['Tax ledger','Tax entries by nature, authority and period','taxes/entries'],['Stock balances','Item and warehouse quantity and value','inventory/balances'],['Asset register','Cost, accumulated depreciation and net book value','assets/register'],['Payroll cost','Gross, deductions and net by run','people/payroll'],['Custom fields','Configured field values by form','custom']]; return `<section class="panel"><div class="panel-head"><h2>Reports</h2><span class="badge">${items.length} reports</span></div><div class="panel-body"><div class="grid">${items.map(([title, detail, target]) => `<button type="button" class="workflow-card report-card" data-report-open="${e(target)}"><h3>${e(title)}</h3><p>${e(detail)}</p><small>Open report ↗</small></button>`).join('')}</div></div></section>`; }
    if (id === 'revenue') return revenuePage();
    if (id === 'trial') return trialView ? trialView() : '';
    if (id === 'profit') return reportProfit();
    if (id === 'position') return reportPosition();
    if (id === 'cashflow') return reportCashflow();
    if (id === 'equity') return reportEquity();
    if (id === 'custom') return customFieldsReport();
    return ageing();
  }
  function taxPage(id) {
    if (id === 'reconciliation') TAX_ACTIVE = 'parties';
    else if (TAX_TABS.some(([k]) => k === id)) TAX_ACTIVE = id;
    return `<div id="tax-panel">${taxPanel(TAX_ACTIVE)}</div>`;
  }
  function taxStatusLabel(status) { return ({draft: 'Draft', pending: 'Pending approval', posted: 'Posted', cancelled: 'Cancelled'})[status] || 'Posted'; }
  function taxStatusBadge(status) { const st = status || 'posted'; return badge(taxStatusLabel(st), st === 'posted' ? 'good' : st === 'cancelled' || st === 'pending' ? 'warn' : ''); }
  function taxAudit(action, id, detail = '') { TAX_AUDIT.push({at: new Date().toISOString(), action, id, detail, actor: 'A. Rehman'}); }
  function taxKindLabel(kind) {
    const row = TAX_AUTHORITY_KINDS.find(([k]) => k === kind);
    return row ? row[1] : kind;
  }
  function authorityHas(a, kind) { return (a.kinds || []).includes(kind); }
  function taxNatureMeta(kind) { return TAX_NATURE_META[kind] || TAX_NATURE_META.input; }
  function taxControlAccount(kind) { const meta = taxNatureMeta(kind); return TAX_DEFAULTS[meta.defaultKey] || meta.fallback; }
  function suggestedOffsetAccount(kind) {
    return taxNatureMeta(kind).side === 'asset' ? '503002' : '403001';
  }
  function legacyOffsetAccount(record) {
    return record.offsetAccount || (record.offset === 'party' ? taxNatureMeta(record.kind).party : suggestedOffsetAccount(record.kind));
  }
  function taxOffsetAccountLabel(code) {
    if (!code) return '—';
    const account = accounts().find((a) => a.code === code);
    return account ? `${code} · ${account.name}` : code;
  }
  function taxAdjustmentEntry(kind, party, direction, amount, offsetAccount, authority, offsetSub) {
    const meta = taxNatureMeta(kind);
    const control = taxControlAccount(kind);
    const increase = direction === 'increase';
    const debitControl = meta.side === 'asset' ? increase : !increase;
    const offset = offsetAccount || suggestedOffsetAccount(kind);
    const authorityName = (TAX_AUTHORITIES.find((a) => a.id === authority) || {}).name || '';
    const offsetDef = accounts().find((a) => a.code === offset);
    const useSub = Boolean(offsetSub && offsetDef && ['bank', 'cash'].includes(offsetDef.control));
    return [
      {account: control, party: party || '', authority: authorityName, debit: debitControl ? amount : 0, credit: debitControl ? 0 : amount},
      {account: offset, party: useSub ? offsetSub : (party || ''), authority: '', debit: debitControl ? 0 : amount, credit: debitControl ? amount : 0},
    ];
  }
  const TAX_SETTLEMENT_TYPES = [
    ['input-output', 'Input tax offset against output tax', ['input', 'output'], 'control', 'input'],
    ['withholding-income', 'Withholding income tax paid', ['withholding_income'], 'bank', 'withholding_income'],
    ['withholding-sales', 'Withholding sales tax paid', ['withholding_sales'], 'bank', 'withholding_sales'],
    ['advance-income', 'Advance income tax applied', ['advance_income'], 'expense', 'advance_income'],
    ['advance-sales-output', 'Advance sales tax applied to output tax', ['advance_sales', 'output'], 'control', 'advance_sales'],
    ['advance-sales-expense', 'Advance sales tax written off', ['advance_sales'], 'expense', 'advance_sales'],
    ['output-payment', 'Output tax paid to authority', ['output'], 'bank', 'output'],
  ];
  function settlementMeta(type) {
    const row = TAX_SETTLEMENT_TYPES.find(([id]) => id === type) || TAX_SETTLEMENT_TYPES[0];
    return {id: row[0], label: row[1], sources: row[2], target: row[3], adjNature: row[4]};
  }
  function taxAdjustmentTaxEntry(record, documentId) {
    const authority = TAX_AUTHORITIES.find((a) => a.id === record.authority) || {name: '—'};
    return {id: 'TE-' + documentId + '-A', date: record.date, document: documentId, docKind: 'adjustment', party: record.party, kind: record.kind, authority: record.authority, authorityName: authority.name, base: 0, rate: 'adjustment', amount: record.direction === 'decrease' ? -record.amount : record.amount, period: record.period || record.date.slice(0, 7)};
  }
  function openTaxEntries(kind, authorityId, periods, extra = [], asOf = '') {
    const all = taxEntries(extra);
    const positive = all.filter((e) => e.kind === kind && e.authority === authorityId && e.amount > 0 && (!asOf || e.date <= asOf) && (!periods || !periods.length || periods.includes(e.period)));
    const settled = new Map();
    all.filter((e) => e.docKind === 'settlement' && e.kind === kind && e.settledEntry && (!asOf || e.date <= asOf)).forEach((e) => {
      settled.set(e.settledEntry, round2((settled.get(e.settledEntry) || 0) + Math.abs(e.amount)));
    });
    return positive.map((e) => ({...e, open: round2(e.amount - (settled.get(e.id) || 0))}))
      .filter((e) => e.open > 0)
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  }
  function settlementPeriods(type, authorityId, extra = []) {
    const meta = settlementMeta(type);
    const periods = new Set();
    meta.sources.forEach((kind) => openTaxEntries(kind, authorityId, [], extra).forEach((e) => periods.add(e.period)));
    return [...periods].sort();
  }
  function netTaxBalance(kind, authorityId, periods, extra = [], asOf = '') {
    return round2(taxEntries(extra)
      .filter((e) => e.kind === kind && e.authority === authorityId && (!asOf || e.date <= asOf) && (!periods || !periods.length || periods.includes(e.period)))
      .reduce((n, e) => n + e.amount, 0));
  }
  function settlementCapacity(type, authorityId, periods, extra = [], asOf = '') {
    const meta = settlementMeta(type);
    const totals = {};
    meta.sources.forEach((kind) => {
      const openSum = round2(openTaxEntries(kind, authorityId, periods, extra, asOf).reduce((n, e) => n + e.open, 0));
      totals[kind] = round2(Math.max(0, Math.min(openSum, netTaxBalance(kind, authorityId, periods, extra, asOf))));
    });
    const values = meta.sources.map((kind) => totals[kind]);
    return {capacity: round2(Math.min(...values)), totals, meta};
  }
  function allocateOpen(entries, amount) {
    let remaining = round2(amount);
    const allocations = [];
    for (const entry of entries) {
      if (remaining <= 0.004) break;
      const take = round2(Math.min(entry.open, remaining));
      if (take <= 0.004) continue;
      allocations.push({sourceId: entry.id, kind: entry.kind, party: entry.party, authority: entry.authority, period: entry.period, amount: take});
      remaining = round2(remaining - take);
    }
    return {allocations, remaining};
  }
  function buildSettlementAllocations(type, authorityId, periods, amount, extra = [], asOf = '') {
    const meta = settlementMeta(type);
    const allocations = [];
    for (const kind of meta.sources) {
      const open = openTaxEntries(kind, authorityId, periods, extra, asOf);
      const result = allocateOpen(open, amount);
      allocations.push(...result.allocations);
    }
    return allocations;
  }
  function openTotal(kind, authorityId, asOf) {
    return round2(openTaxEntries(kind, authorityId, [], [], asOf).reduce((n, e) => n + e.open, 0));
  }
  function closingGlLine(account, debit, credit, party = '', authority = '') {
    return {account, party, authority, debit: debit || 0, credit: credit || 0};
  }
  function buildSalesClosing(authorityId, effectiveDate, filedOn, reference, reason, settleNow, bankAccount) {
    const auth = TAX_AUTHORITIES.find((a) => a.id === authorityId);
    if (!auth || ['input', 'output', 'advance_sales', 'final_sales'].some((kind) => !authorityHas(auth, kind))) return {error: 'Choose a sales tax authority assigned to input, output, advance sales and final sales payable.'};
    if (!effectiveDate) return {error: 'Choose the period-end date.'};
    if (effectiveDate > todayISO()) return {error: 'The period-end date cannot be in the future.'};
    if (!filedOn) return {error: 'Choose the filed-on date.'};
    if (filedOn < effectiveDate) return {error: 'Filed-on date cannot be before the period-end date. Choose the date the period actually ended.'};
    if (filedOn > todayISO()) return {error: 'The filed-on date cannot be in the future.'};
    const inputOpen = openTotal('input', authorityId, effectiveDate);
    const outputOpen = openTotal('output', authorityId, effectiveDate);
    const advanceOpen = openTotal('advance_sales', authorityId, effectiveDate);
    const inputNet = netTaxBalance('input', authorityId, [], [], effectiveDate);
    const outputNet = netTaxBalance('output', authorityId, [], [], effectiveDate);
    const advanceNet = netTaxBalance('advance_sales', authorityId, [], [], effectiveDate);
    if (inputNet < -0.004 || outputNet < -0.004 || advanceNet < -0.004) return {error: 'A tax control has a negative balance. Adjust it before closing.'};
    const input = round2(Math.max(0, Math.min(inputOpen, inputNet)));
    const output = round2(Math.max(0, Math.min(outputOpen, outputNet)));
    const advance = round2(Math.max(0, Math.min(advanceOpen, advanceNet)));
    if (input + output + advance <= 0.004) return {error: 'There is no open input, output or advance sales tax to close.'};
    const net = round2(output - input - advance);
    if (settleNow && !bankControlFor(bankAccount)) return {error: 'Choose a valid bank or cash sub-account.'};
    const allocations = [
      ...allocateOpen(openTaxEntries('input', authorityId, [], [], effectiveDate), input).allocations,
      ...allocateOpen(openTaxEntries('output', authorityId, [], [], effectiveDate), output).allocations,
      ...allocateOpen(openTaxEntries('advance_sales', authorityId, [], [], effectiveDate), advance).allocations,
    ];
    const entry = [
      closingGlLine(taxControlAccount('output'), output, 0, '', authorityId),
      closingGlLine(taxControlAccount('input'), 0, input, '', authorityId),
      closingGlLine(taxControlAccount('advance_sales'), 0, advance, '', authorityId),
    ];
    if (net > 0.004) {
      if (settleNow) entry.push(closingGlLine(bankControlFor(bankAccount) || bankAccount, 0, net, bankAccount, ''));
      else entry.push(closingGlLine(TAX_CLOSING_ACCOUNTS.finalPayable, 0, net, 'Unallocated', authorityId));
    } else if (net < -0.004) {
      if (settleNow) entry.push(closingGlLine(bankControlFor(bankAccount) || bankAccount, -net, 0, bankAccount, ''));
      else entry.push(closingGlLine(TAX_CLOSING_ACCOUNTS.finalReceivable, -net, 0, 'Unallocated', authorityId));
    }
    const totalDebit = round2(entry.reduce((n, l) => n + l.debit, 0));
    const totalCredit = round2(entry.reduce((n, l) => n + l.credit, 0));
    if (Math.abs(totalDebit - totalCredit) > 0.005) return {error: 'The sales tax closing does not balance.'};
    const finalEntry = !settleNow && Math.abs(net) > 0.004 ? {kind: 'final_sales', party: 'Unallocated', authority: authorityId, amount: net, date: effectiveDate, period: effectiveDate.slice(0, 7)} : null;
    return {input, output, advance, net, allocations, entry, finalEntry, amounts: {input, output, advance, net}};
  }
  function buildWithholdingClosing(nature, authorityId, effectiveDate, amount, bankAccount, reason) {
    const auth = TAX_AUTHORITIES.find((a) => a.id === authorityId);
    if (!auth || !authorityHas(auth, nature)) return {error: 'Choose an authority assigned to that withholding nature.'};
    if (!effectiveDate) return {error: 'Choose the payment date.'};
    if (effectiveDate > todayISO()) return {error: 'The payment date cannot be in the future.'};
    if (!bankControlFor(bankAccount)) return {error: 'Choose a valid bank or cash sub-account.'};
    const open = openTaxEntries(nature, authorityId, [], [], effectiveDate);
    const openSum = round2(open.reduce((n, e) => n + e.open, 0));
    const net = netTaxBalance(nature, authorityId, [], [], effectiveDate);
    if (net < -0.004) return {error: 'The withholding control is negative. Adjust it before paying.'};
    const total = round2(Math.max(0, Math.min(openSum, net)));
    const target = amount === '' || amount === undefined ? total : round2(Number(amount) || 0);
    if (total <= 0.004) return {error: 'There is no open withholding balance for that authority.'};
    if (target <= 0) return {error: 'Enter a withholding amount greater than zero.'};
    if (target > total + 0.005) return {error: `The withholding amount is more than the open ${money(total)}.`};
    const allocations = allocateOpen(open, target).allocations;
    const entry = [
      closingGlLine(taxControlAccount(nature), target, 0, '', authorityId),
      closingGlLine(bankControlFor(bankAccount) || bankAccount, 0, target, bankAccount, ''),
    ];
    return {total, amount: target, allocations, entry};
  }
  function buildFinalSalesPayment(authorityId, effectiveDate, amount, bankAccount) {
    const auth = TAX_AUTHORITIES.find((a) => a.id === authorityId);
    if (!auth || !authorityHas(auth, 'final_sales')) return {error: 'Choose an authority assigned to final sales tax payable.'};
    if (!effectiveDate) return {error: 'Choose the payment date.'};
    if (effectiveDate > todayISO()) return {error: 'The payment date cannot be in the future.'};
    if (!bankControlFor(bankAccount)) return {error: 'Choose a valid bank or cash sub-account.'};
    const open = openTaxEntries('final_sales', authorityId, [], [], effectiveDate);
    const openSum = round2(open.reduce((n, e) => n + e.open, 0));
    const net = netTaxBalance('final_sales', authorityId, [], [], effectiveDate);
    if (net < -0.004) return {error: 'Final sales tax is in a receivable position, not payable.'};
    const total = round2(Math.max(0, Math.min(openSum, net)));
    const target = amount === '' || amount === undefined ? total : round2(Number(amount) || 0);
    if (total <= 0.004) return {error: 'There is no final sales tax payable for that authority.'};
    if (target <= 0) return {error: 'Enter a payment amount greater than zero.'};
    if (target > total + 0.005) return {error: `The payment is more than the final payable ${money(total)}.`};
    const allocations = allocateOpen(open, target).allocations;
    const entry = [
      closingGlLine(TAX_CLOSING_ACCOUNTS.finalPayable, target, 0, 'Unallocated', authorityId),
      closingGlLine(bankControlFor(bankAccount) || bankAccount, 0, target, bankAccount, ''),
    ];
    return {total, amount: target, allocations, entry};
  }
  function buildIncomeTaxClosing(authorityId, effectiveDate, amount, targetAccount, reason, filedOn) {
    const auth = TAX_AUTHORITIES.find((a) => a.id === authorityId);
    if (!auth || !authorityHas(auth, 'advance_income')) return {error: 'Choose an authority assigned to advance income tax.'};
    if (!effectiveDate) return {error: 'Choose the period-end date.'};
    if (effectiveDate > todayISO()) return {error: 'The period-end date cannot be in the future.'};
    if (!filedOn) return {error: 'Choose the filed-on date.'};
    if (filedOn < effectiveDate) return {error: 'Filed-on date cannot be before the period-end date. Choose the date the period actually ended.'};
    if (filedOn > todayISO()) return {error: 'The filed-on date cannot be in the future.'};
    const targetAccountDef = accounts().find((a) => a.code === targetAccount && a.active !== false && a.subtype !== 'tax');
    if (!targetAccountDef) return {error: 'Choose a valid non-tax income tax account.'};
    const open = openTaxEntries('advance_income', authorityId, [], [], effectiveDate);
    const openSum = round2(open.reduce((n, e) => n + e.open, 0));
    const net = netTaxBalance('advance_income', authorityId, [], [], effectiveDate);
    if (net < -0.004) return {error: 'Advance income tax is negative. Adjust it before closing.'};
    const total = round2(Math.max(0, Math.min(openSum, net)));
    const target = amount === '' || amount === undefined ? total : round2(Number(amount) || 0);
    if (total <= 0.004) return {error: 'There is no open advance income tax for that authority.'};
    if (target <= 0) return {error: 'Enter an advance amount greater than zero.'};
    if (target > total + 0.005) return {error: `The amount is more than the open advance ${money(total)}.`};
    const allocations = allocateOpen(open, target).allocations;
    const entry = [
      closingGlLine(targetAccount, target, 0, '', ''),
      closingGlLine(taxControlAccount('advance_income'), 0, target, '', authorityId),
    ];
    return {total, amount: target, allocations, entry};
  }
  function bankControlFor(name) {
    const sub = CASH_BANK.find((c) => c.name === name);
    return sub ? sub.control : '';
  }
  function settlementGlLines(type, authorityId, amount, offsetAccount, bankAccount) {
    const meta = settlementMeta(type);
    const auth = (TAX_AUTHORITIES.find((a) => a.id === authorityId) || {}).name || '';
    const bankCode = bankControlFor(bankAccount) || offsetAccount;
    const control = (kind) => taxControlAccount(kind);
    if (type === 'input-output') return [
      {account: control('output'), party: '', authority: auth, debit: amount, credit: 0},
      {account: control('input'), party: '', authority: auth, debit: 0, credit: amount},
    ];
    if (type === 'advance-sales-output') return [
      {account: control('output'), party: '', authority: auth, debit: amount, credit: 0},
      {account: control('advance_sales'), party: '', authority: auth, debit: 0, credit: amount},
    ];
    if (type === 'withholding-income' || type === 'withholding-sales') return [
      {account: control(meta.sources[0]), party: '', authority: auth, debit: amount, credit: 0},
      {account: bankCode, party: bankAccount || '', authority: '', debit: 0, credit: amount},
    ];
    if (type === 'output-payment') return [
      {account: control('output'), party: '', authority: auth, debit: amount, credit: 0},
      {account: bankCode, party: bankAccount || '', authority: '', debit: 0, credit: amount},
    ];
    // advance income / advance sales expense
    return [
      {account: offsetAccount, party: '', authority: '', debit: amount, credit: 0},
      {account: control(meta.sources[0]), party: '', authority: auth, debit: 0, credit: amount},
    ];
  }
  function settlementNatureLabel(type) {
    const meta = settlementMeta(type);
    return meta.sources.map(taxKindLabel).join(' ↔ ');
  }
  function settlementPartyLabel(record) {
    const parties = [...new Set((record.allocations || []).map((a) => a.party).filter(Boolean))];
    if (!parties.length) return '—';
    if (parties.length === 1) return parties[0];
    return `${parties.length} parties`;
  }
  function settlementPeriodLabel(record) {
    const periods = record.periods && record.periods.length ? record.periods : [...new Set((record.allocations || []).map((a) => a.period))];
    return periods.length ? periods.join(', ') : '—';
  }
  function settlementTargetLabel(record) {
    if (!record) return '—';
    let base;
    if (record.type === 'input-output' || record.type === 'advance-sales-output') base = 'Output tax control';
    else if (record.type === 'withholding-income' || record.type === 'withholding-sales' || record.type === 'output-payment') base = record.bankAccount || 'Bank / cash';
    else base = taxOffsetAccountLabel(record.offsetAccount);
    if (record.adjustment) base += ' · adj ' + taxOffsetAccountLabel(record.adjustment.offsetAccount);
    return base;
  }
  function defaultAuthorityFor(kind) {
    return TAX_AUTHORITIES.find((a) => a.id === TAX_DEFAULT_AUTHORITIES[kind] && a.active !== false && authorityHas(a, kind))
      || TAX_AUTHORITIES.find((a) => authorityHas(a, kind) && a.active !== false)
      || {id: '', name: '—', registration: ''};
  }
  function documentAuthority(doc, kind) {
    return (doc && TAX_AUTHORITIES.find((a) => a.id === doc.taxAuthority)) || defaultAuthorityFor(kind);
  }
  function taxEntries(extra = []) {
    const entries = [];
    INVOICES.filter((inv) => (inv.state || 'posted') === 'posted').forEach((inv) => {
      const totals = invoiceTotals(inv.kind, inv.lines || []);
      const kind = inv.kind === 'sales' ? 'output' : 'input';
      (inv.lines || []).forEach((l, i) => {
        const amount = invLineTax(l);
        if (!amount) return;
        const authority = documentAuthority(inv, kind);
        entries.push({id: 'TE-' + inv.id + '-' + i, date: inv.date, document: inv.id, docKind: inv.kind, party: inv.party, kind, authority: authority.id, authorityName: authority.name, base: invLineNet(l), rate: l.tax, amount, period: inv.date.slice(0, 7)});
      });
      (inv.withholding || []).forEach((w, i) => {
        if (!w.rate) return;
        const amount = whtAmount(w, totals);
        if (!amount) return;
        const k = w.type === 'advance_sales' ? 'advance_sales' : w.type === 'advance' || w.type === 'advance_income' ? 'advance_income' : w.type === 'sales' || w.type === 'withholding_sales' ? 'withholding_sales' : 'withholding_income';
        const auth = (TAX_AUTHORITIES.find((a) => a.id === inv.taxAuthority && authorityHas(a, k))) || defaultAuthorityFor(k);
        entries.push({id: 'TE-' + inv.id + '-W' + i, date: inv.date, document: inv.id, docKind: inv.kind, party: inv.party, kind: k, authority: auth.id, authorityName: auth.name, base: totals.net, rate: w.rate === 'custom' ? 'custom' : w.rate, amount, period: inv.date.slice(0, 7)});
      });
    });
    fixture(getCompany()).forEach((d) => {
      if (d.docType !== 'sales-invoice' && d.docType !== 'purchase-bill') return;
      const sale = d.docType === 'sales-invoice';
      const kind = sale ? 'output' : 'input';
      const authority = TAX_AUTHORITIES.find((a) => a.id === TAX_FIXTURE_AUTHORITIES[kind]) || defaultAuthorityFor(kind);
      const taxLine = d.lines.find((l) => l.account === (sale ? '202001' : '104001'));
      const base = round2(d.lines.filter((l) => (sale ? String(l.account).startsWith('4') : String(l.account).startsWith('5'))).reduce((n, l) => n + (sale ? num(l.credit) - num(l.debit) : num(l.debit) - num(l.credit)), 0));
      const amount = round2(taxLine ? (sale ? num(taxLine.credit) - num(taxLine.debit) : num(taxLine.debit) - num(taxLine.credit)) : 0);
      if (amount) entries.push({id: 'TE-' + d.id, date: d.date, document: d.id, docKind: sale ? 'sales' : 'purchase', party: d.party, kind, authority: authority.id, authorityName: authority.name, base, rate: base ? round2(amount / base * 100) : 0, amount, period: d.date.slice(0, 7)});
      d.lines.forEach((l, i) => {
        const map = {'102002': 'advance_income', '102004': 'advance_sales', '202005': 'withholding_income', '202002': 'withholding_sales'};
        if (!map[l.account]) return;
        const amt = round2(sale ? num(l.debit) - num(l.credit) : num(l.credit) - num(l.debit));
        if (!amt) return;
        const whtAuth = TAX_AUTHORITIES.find((a) => a.id === TAX_FIXTURE_AUTHORITIES[map[l.account]]) || defaultAuthorityFor(map[l.account]); entries.push({id: 'TE-' + d.id + '-W' + i, date: d.date, document: d.id, docKind: sale ? 'sales' : 'purchase', party: d.party, kind: map[l.account], authority: whtAuth.id, authorityName: whtAuth.name, base: amt, rate: 'custom', amount: amt, period: d.date.slice(0, 7)});
      });
    });
    OPERATIONAL_DOCUMENTS.forEach((d) => {
      if (!(d.tax > 0) || (d.kind !== 'sales' && d.kind !== 'purchase')) return;
      const kind = d.kind === 'sales' ? 'output' : 'input';
      const authority = TAX_AUTHORITIES.find((a) => a.id === (d.taxAuthority || TAX_FIXTURE_AUTHORITIES[kind])) || defaultAuthorityFor(kind);
      entries.push({id: 'TE-' + d.id, date: d.date, document: d.id, docKind: d.kind, party: d.party, kind, authority: authority.id, authorityName: authority.name, base: d.net, rate: d.net ? round2((d.tax / d.net) * 100) : 0, amount: d.tax, period: d.date.slice(0, 7)});
    });
    TAX_OPENING_ENTRIES.filter((e) => !TAX_OPENING_DELETED.has(e.id)).forEach((e) => {
      const authority = TAX_AUTHORITIES.find((a) => a.id === e.authority) || {name: '—'};
      entries.push({id: 'TE-' + e.id, date: e.date, document: e.id, docKind: 'opening', party: e.party, kind: e.kind, authority: e.authority, authorityName: authority.name, base: e.base, rate: e.rate, amount: e.amount, period: e.period});
    });
    RETURNS.sales.concat(RETURNS.purchase).forEach((r) => {
      const sale = r.docType === 'sales-credit-note' || r.kind === 'sales';
      const kind = sale ? 'output' : 'input';
      const authority = documentAuthority(r, kind);
      const rate = r.net ? round2((r.tax / r.net) * 100) : 0;
      entries.push({id: 'TE-' + r.id, date: r.date, document: r.id, docKind: sale ? 'sales-return' : 'purchase-return', party: r.party, kind, authority: authority.id, authorityName: authority.name, base: r.net, rate, amount: -round2(r.tax), period: r.date.slice(0, 7)});
    });
    TAX_ADJUSTMENTS.filter((r) => !r.deleted && (r.status || 'posted') === 'posted').forEach((r) => {
      const authority = TAX_AUTHORITIES.find((a) => a.id === r.authority) || {name: '—'};
      entries.push({id: 'TE-' + r.id, date: r.date, document: r.id, docKind: 'adjustment', party: r.party, kind: r.kind, authority: r.authority, authorityName: authority.name, base: 0, rate: 'adjustment', amount: r.direction === 'decrease' ? -r.amount : r.amount, period: r.period || r.date.slice(0, 7)});
    });
    TAX_SETTLEMENTS.forEach((st) => {
      if (st.adjustment) {
        const a = st.adjustment;
        const authority = TAX_AUTHORITIES.find((x) => x.id === a.authority) || {name: '—'};
        entries.push({id: 'TE-' + st.id + '-A', date: st.date, document: st.id, docKind: 'adjustment', party: a.party, kind: a.kind, authority: a.authority, authorityName: authority.name, base: 0, rate: 'adjustment', amount: a.direction === 'decrease' ? -a.amount : a.amount, period: a.period || st.date.slice(0, 7)});
      }
      (st.allocations || []).forEach((a, i) => {
        const authority = TAX_AUTHORITIES.find((x) => x.id === a.authority) || {name: '—'};
        entries.push({id: 'TE-' + st.id + '-S' + i, date: st.date, document: st.id, docKind: 'settlement', party: a.party, kind: a.kind, authority: a.authority, authorityName: authority.name, base: 0, rate: 'settlement', amount: -a.amount, period: a.period || st.date.slice(0, 7), settledEntry: a.sourceId});
      });
    });
    TAX_CLOSINGS.filter((cl) => (cl.status || 'posted') === 'posted').forEach((cl) => {
      const authority = TAX_AUTHORITIES.find((a) => a.id === cl.authority) || {name: '—'};
      (cl.allocations || []).forEach((a, i) => {
        entries.push({id: 'TE-' + cl.id + '-C' + i, date: cl.effectiveDate, document: cl.id, docKind: 'closing', party: a.party, kind: a.kind, authority: a.authority, authorityName: (TAX_AUTHORITIES.find((x) => x.id === a.authority) || {}).name || authority.name, base: 0, rate: 'closing', amount: -a.amount, period: a.period || cl.effectiveDate.slice(0, 7), settledEntry: a.sourceId});
      });
      if (cl.finalEntry) {
        entries.push({id: 'TE-' + cl.id + '-F', date: cl.effectiveDate, document: cl.id, docKind: 'closing', party: cl.finalEntry.party, kind: 'final_sales', authority: cl.finalEntry.authority, authorityName: authority.name, base: 0, rate: 'closing', amount: cl.finalEntry.amount, period: cl.finalEntry.period || cl.effectiveDate.slice(0, 7)});
      }
    });
    entries.push(...extra);
    return entries.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }
  function taxAuthoritiesPanel() {
    const entries = taxEntries();
    const kind = TAX_AUTH_TAB;
    const f = TAX_AUTH_FILTER;
    const all = TAX_AUTHORITIES.filter((a) => authorityHas(a, kind)).map((a) => {
      const mine = entries.filter((e) => e.kind === kind && e.authority === a.id && (!f.asof || e.date <= f.asof));
      return {...a, count: mine.length, base: round2(mine.reduce((n, e) => n + Number(e.base || 0), 0)), tax: round2(mine.reduce((n, e) => n + Number(e.amount || 0), 0))};
    });
    const searched = all.filter((a) => !f.q || (a.name + ' ' + a.registration + ' ' + a.frequency).toLowerCase().includes(f.q.toLowerCase()));
    const rows = taxSortRows(taxFilterRows(searched, f), f);
    const cols = [['name', 'Authority'], ['registration', 'Registration'], ['frequency', 'Frequency'], ['count', 'Entries', 'numeric', false], ['base', 'Taxable base', 'numeric', false], ['tax', 'Tax balance', 'numeric', false]];
    const control = taxControlAccount(kind);
    const controlName = (accounts().find((a) => a.code === control) || {}).name || 'Unknown account';
    return `<div class="tabs" role="tablist" aria-label="Authority tax kinds">${TAX_AUTHORITY_KINDS.map(([k, label]) => `<button type="button" role="tab" aria-selected="${kind === k}" data-tax-auth-kind="${k}">${label}</button>`).join('')}</div>
      <form class="filterbar" data-tax-auth-filter>
        <label>Search<input type="search" name="q" value="${e(f.q)}" placeholder="Authority, registration"></label>
        <label>Balances as at<input type="date" name="asof" value="${e(f.asof)}"></label>
        <button class="button" type="button" data-tax-auth-reset>Reset</button>
        <button class="button primary" type="button" data-tax-auth-new>New authority</button>
      </form>
      <section class="panel"><div class="panel-head"><h2>${e(taxKindLabel(kind))} authorities</h2><div class="related"><span class="badge">Control ${e(control)} · ${e(controlName)}</span><span class="badge">${rows.length} of ${all.length} authorities</span><button class="button" data-export-table>Export CSV</button></div></div>
      <div class="table-scroll"><table class="tax-register">
        ${taxTableHead('taxauth', f, cols, all).replace('</tr>', customFieldColumns('Tax authority').map(({label}) => `<th>${e(label)}</th>`).join('') + '</tr>')}
        <tbody>${rows.map((a) => `<tr class="row-link" data-tax-auth-open="${e(a.id)}"><td>${e(a.name)}${a.active === false ? ' · archived' : ''}</td><td class="mono">${e(a.registration)}</td><td>${e(a.frequency)}</td><td class="numeric">${a.count}</td><td class="numeric">${money(a.base)}</td><td class="numeric">${money(a.tax)}</td>${customFieldColumns('Tax authority').map(({field}) => `<td>${customFieldCell(a, field)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${6 + customColumnCount('Tax authority')}">No authority for this kind.</td></tr>`}</tbody>
      <tfoot><tr><td colspan="3">Total</td><td class="numeric">${rows.reduce((n, a) => n + a.count, 0)}</td><td class="numeric">${money(round2(rows.reduce((n, a) => n + a.base, 0)))}</td><td class="numeric">${money(round2(rows.reduce((n, a) => n + a.tax, 0)))}</td><td colspan="${customColumnCount('Tax authority')}"></td></tr></tfoot></table></div>
      <div class="table-footer">An authority can serve several tax natures; it appears in every tab it is assigned to. Balance is the sum of tax entries up to the chosen date. These authority balances add up to the nature's control account; the Parties tab shows the same entries by party. Click a row to edit the authority.</div></section>`;
  }
  function taxAuthorityEditor(code) {
    const a = code ? TAX_AUTHORITIES.find((x) => x.id === code) : null;
    const v = (k, d = '') => (a && a[k] !== undefined ? a[k] : d);
    return `<section class="panel">
      <div class="panel-head"><h2>${a ? e(a.name) : 'New tax authority'}</h2><span class="badge">Global register</span></div>
      <form data-tax-authority-form data-form-def="Tax authority" class="panel-body form-grid">
        <input type="hidden" name="editingId" value="${e(a ? a.id : '')}">
        <label>Name<input name="name" required maxlength="70" value="${e(v('name'))}" placeholder="FBR"></label>
        <label>Registration<input name="registration" maxlength="40" value="${e(v('registration'))}" placeholder="STRN / VAT number"></label>
        <label>Filing frequency<select name="frequency" class="inline-input">${['Monthly', 'Quarterly', 'Yearly', 'On demand'].map((x) => `<option ${v('frequency', 'Monthly') === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label>Status<select name="status" class="inline-input"><option ${v('active', true) ? 'selected' : ''}>Active</option><option ${v('active', true) ? '' : 'selected'}>Archived</option></select></label>
        <div class="wide"><span class="ms-label">Applies to tax and settlement natures</span><div class="checkgrid" data-auth-kinds>${TAX_AUTHORITY_KINDS.map(([k, l]) => `<label class="checkgrid-row"><input type="checkbox" value="${k}" ${(v('kinds', []) || []).includes(k) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
        ${customFieldInputs('Tax authority', a || {})}
        <div class="related"><button class="button primary">${a ? 'Save changes' : 'Add authority'}</button><button type="button" class="button" data-tax-authority-cancel>Cancel</button></div>
      </form>
      <div class="panel-body"><p class="form-note">One authority can cover several tax or settlement natures. Authorities are sub-accounts of the relevant control. The default authority per tax nature is set under Default accounts; closing uses the final sales tax authority selected on the closing.</p></div>
    </section>`;
  }
  function taxEntriesPanel() {
    const f = TAX_ENTRY_FILTER;
    const all = taxEntries().map((e) => ({...e, kindLabel: taxKindLabel(e.kind), authorityLabel: e.authorityName || '—', rateLabel: e.rate === 'custom' ? 'Custom' : e.rate === 'adjustment' ? 'Adjustment' : e.rate + '%'}));
    const searched = all.filter((e) => (!f.q || (e.document + ' ' + e.party + ' ' + e.authorityLabel).toLowerCase().includes(f.q.toLowerCase()))
      && (!f.from || e.date >= f.from) && (!f.to || e.date <= f.to));
    const rows = taxSortRows(taxFilterRows(searched, f), f);
    const cols = [['date', 'Date', '', false], ['document', 'Document'], ['party', 'Party'], ['kindLabel', 'Kind'], ['authorityLabel', 'Authority'], ['base', 'Taxable base', 'numeric', false], ['rateLabel', 'Rate'], ['amount', 'Tax', 'numeric', false], ['period', 'Period']];
    return `<form class="filterbar" data-tax-entry-filter>
        <label>Search<input type="search" name="q" value="${e(f.q)}" placeholder="Document, party, authority"></label>
        <label>From<input type="date" name="from" value="${e(f.from)}"></label>
        <label>To<input type="date" name="to" value="${e(f.to)}"></label>
        <button class="button" type="button" data-tax-entry-reset>Reset</button>
      </form>
      <section class="panel"><div class="panel-head"><h2>Posted entries</h2><div class="related"><span class="badge">${rows.length} of ${all.length} entries</span><button class="button" data-export-table>Export CSV</button></div></div>
      <div class="table-scroll"><table class="tax-register">
        ${taxTableHead('taxentry', f, cols, all)}
        <tbody>${rows.map((e) => `<tr class="row-link" data-tax-doc="${e.docKind}:${e.document}"><td>${e.date}</td><td class="mono">${e.document}</td><td>${e.party}</td><td>${e.kindLabel}</td><td>${e.authorityLabel}</td><td class="numeric">${e.base ? money(e.base) : '—'}</td><td class="numeric">${e.rateLabel}</td><td class="numeric">${money(e.amount)}</td><td>${e.period}</td></tr>`).join('') || '<tr><td colspan="9">No tax entries match these filters.</td></tr>'}</tbody>
      <tfoot><tr><td colspan="5">Total shown</td><td class="numeric">${money(round2(rows.reduce((n, e) => n + e.base, 0)))}</td><td></td><td class="numeric">${money(round2(rows.reduce((n, e) => n + e.amount, 0)))}</td><td></td></tr></tfoot></table></div>
      <div class="table-footer">Entries come from invoices, bills, returns, adjustments and closings; they are never typed here. Click a row to open the document or voucher that created it.</div></section>`;
  }
  function taxPartyBalancesPanel() {
    const f = TAX_PARTY_FILTER;
    const kind = TAX_PARTY_TAB;
    const entries = taxEntries().filter((e) => e.kind === kind && (!f.asof || e.date <= f.asof));
    const map = new Map();
    entries.forEach((e) => {
      const key = e.party + '|' + e.kind;
      const row = map.get(key) || {key, party: e.party, kind: e.kind, tax: 0, count: 0};
      row.tax = round2(row.tax + e.amount); row.count++;
      map.set(key, row);
    });
    const all = [...map.values()].filter((r) => Math.abs(r.tax) > 0.005).map((r) => ({...r, kindLabel: taxKindLabel(r.kind), status: TAX_PARTY_STATUS.get(r.key) === 'Verified' ? 'Verified' : 'Unverified'}));
    const searched = all.filter((r) => !f.q || r.party.toLowerCase().includes(f.q.toLowerCase()));
    const rows = taxSortRows(taxFilterRows(searched, f), f);
    const cols = [['party', 'Party'], ['count', 'Entries', 'numeric', false], ['tax', 'Tax balance', 'numeric', false], ['status', 'Verification']];
    const totalTax = round2(rows.reduce((n, r) => n + r.tax, 0));
    const control = taxControlAccount(kind);
    const controlName = (accounts().find((a) => a.code === control) || {}).name || 'Unknown account';
    return `<div class="tabs" role="tablist" aria-label="Party balance tax natures">${TAX_AUTHORITY_KINDS.map(([k, label]) => `<button type="button" role="tab" aria-selected="${kind === k}" data-tax-party-kind="${k}">${label}</button>`).join('')}</div>
      <form class="filterbar" data-tax-party-filter>
        <label>Search<input type="search" name="q" value="${e(f.q)}" placeholder="Party"></label>
        <label>Balances as at<input type="date" name="asof" value="${e(f.asof)}"></label>
        <button class="button" type="button" data-tax-party-reset>Reset</button>
      </form>
      <section class="panel"><div class="panel-head"><h2>${e(taxKindLabel(kind))} party balances</h2><div class="related">${f.asof ? `<span class="badge">as at ${e(f.asof)}</span>` : ''}<span class="badge">${rows.length} of ${all.length} parties</span><span class="badge">${money(totalTax)}</span><button class="button" data-export-table>Export CSV</button></div></div>
      <div class="table-scroll"><table class="tax-register">
        ${taxTableHead('taxparty', f, cols, all)}
        <tbody>${rows.map((r) => `<tr><td>${e(r.party)}</td><td class="numeric">${r.count}</td><td class="numeric">${money(r.tax)}</td><td><div class="status-actions">${badge(r.status, r.status === 'Verified' ? 'good' : '')}<button type="button" class="text-button" data-tax-party="${e(r.key)}">${r.status === 'Verified' ? 'Mark unverified' : 'Mark verified'}</button></div></td></tr>`).join('') || '<tr><td colspan="4">No party tax entries for this nature yet.</td></tr>'}</tbody>
        <tfoot><tr><td>Total</td><td class="numeric">${rows.reduce((n, r) => n + r.count, 0)}</td><td class="numeric">${money(totalTax)}</td><td></td></tr></tfoot></table></div>
      <div class="table-footer">${e(taxKindLabel(kind))} control account: <strong>${e(control)} · ${e(controlName)}</strong>. A party balance is the net of that party's entries for this nature; the authority balance is the same entries grouped by authority; the control is the total of both. Mark a row verified or unverified. Use the Adjustments page to adjust a party and its authority when a claim is invalid or a filing changes.</div></section>`;
  }
  function taxEntryDetail(documentId) {
    const rows = taxEntries().filter((e) => e.document === documentId || e.id === documentId);
    if (!rows.length) {
      return `<section class="panel"><div class="panel-head"><h2>Tax entry not found</h2></div><div class="panel-body"><p>No tax entry matches <strong>${e(documentId)}</strong>.</p><div class="related"><button class="button" data-tax-detail-back="entries">Back to Tax ledger</button></div></div></section>`;
    }
    const first = rows[0];
    const adjustment = TAX_ADJUSTMENTS.find((r) => r.id === documentId);
    const closing = TAX_CLOSINGS.find((r) => r.id === documentId);
    const voucher = adjustment || closing;
    const entry = adjustment ? (adjustment.entry || taxAdjustmentEntry(adjustment.kind, adjustment.party, adjustment.direction, adjustment.amount, adjustment.offsetAccount, adjustment.authority, adjustment.offsetSub)) : (closing && closing.entry ? closing.entry : []);
    const sourceLabel = first.docKind === 'opening' ? 'Synthetic opening balance' : first.docKind === 'adjustment' ? 'Adjustment voucher' : first.docKind === 'closing' ? 'Closing voucher' : first.docKind === 'sales' ? 'Sales invoice' : first.docKind === 'purchase' ? 'Purchase bill' : first.docKind === 'sales-return' ? 'Sales return' : first.docKind === 'purchase-return' ? 'Purchase return' : first.docKind === 'settlement' ? 'Legacy settlement' : 'Tax entry';
    const parties = [...new Set(rows.map((r) => r.party).filter(Boolean))];
    const authorities = [...new Set(rows.map((r) => r.authorityName || r.authority).filter(Boolean))];
    const natures = [...new Set(rows.map((r) => taxKindLabel(r.kind)))];
    const total = round2(rows.reduce((n, r) => n + Number(r.amount || 0), 0));
    const backTab = first.docKind === 'adjustment' || first.docKind === 'closing' || first.docKind === 'settlement' ? 'adjustments' : 'entries';
    return `<section class="panel">
      <div class="panel-head"><h2>${e(documentId)}</h2><span class="badge">${e(sourceLabel)} · ${rows.length} tax ${rows.length === 1 ? 'entry' : 'entries'}</span></div>
      <div class="panel-body">
        <div class="form-grid">
          <label>Date<input value="${e(first.date)}" readonly></label>
          <label>Period<input value="${e(first.period || first.date.slice(0, 7))}" readonly></label>
          <label>Tax nature<input value="${e(natures.join(', '))}" readonly></label>
          <label>Authority<input value="${e(authorities.join(', ') || '—')}" readonly></label>
          <label>Party<input value="${e(parties.join(', ') || '—')}" readonly></label>
          <label>Total tax movement<input value="${e(money(total))}" readonly></label>
        </div>
        <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Nature</th><th>Party</th><th>Authority</th><th>Period</th><th class="numeric">Base</th><th>Rate</th><th class="numeric">Tax</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${e(taxKindLabel(r.kind))}</td><td>${e(r.party || '—')}</td><td>${e(r.authorityName || r.authority || '—')}</td><td>${e(r.period || '—')}</td><td class="numeric">${r.base ? money(r.base) : '—'}</td><td class="numeric">${r.rate === 'custom' ? 'Custom' : r.rate === 'adjustment' || r.rate === 'closing' ? '—' : e(r.rate) + '%'}</td><td class="numeric">${money(r.amount)}</td></tr>`).join('')}</tbody></table></div>
        ${entry.length ? ledgerIllustration('Voucher entry', entry, 'The voucher posts to the tax control and the selected offset/target. The tax entries above retain party, authority and period detail.') : `<p class="form-note">Opening/synthetic tax entry. No source document or posted voucher exists in this session.</p>`}
        ${closing && closing.allocations && closing.allocations.length ? `<div class="section-title">Settled tax entries</div><div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Party</th><th>Nature</th><th>Period</th><th class="numeric">Amount</th></tr></thead><tbody>${closing.allocations.map((a) => `<tr><td>${e(a.party)}</td><td>${e(taxKindLabel(a.kind))}</td><td>${e(a.period)}</td><td class="numeric">${money(a.amount)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      </div>
      <div class="related"><button class="button" data-tax-detail-back="${backTab}">Back to ${backTab === 'adjustments' ? 'Tax entry' : 'Tax ledger'}</button>${first.docKind === 'sales' || first.docKind === 'purchase' ? `<button class="button" data-tax-detail-source="${e(first.docKind)}:${e(first.document)}">Open source document</button>` : ''}<button class="button" data-tax-detail-print>Print</button>${first.docKind === 'opening' ? `<button class="button" data-tax-detail-delete="${e(first.document)}">Delete opening entry</button>` : ''}</div>
    </section>`;
  }
  function taxEntryPanel() {
    const f = TAX_ADJUSTMENT_FILTER;
    const authorityName = (id) => (TAX_AUTHORITIES.find((a) => a.id === id) || {}).name || '—';
    const adjustmentRows = TAX_ADJUSTMENTS.filter((r) => !r.deleted).map((r) => ({
      id: r.id,
      date: r.date,
      typeLabel: 'Adjustment',
      natureLabel: taxKindLabel(r.kind),
      party: r.party,
      authorityLabel: authorityName(r.authority),
      periodLabel: r.period || r.date.slice(0, 7),
      amount: (r.direction === 'decrease' ? -1 : 1) * r.amount,
      offsetLabel: taxOffsetAccountLabel(legacyOffsetAccount(r)),
      reason: r.reason,
      entry: r.entry || taxAdjustmentEntry(r.kind, r.party, r.direction, r.amount, legacyOffsetAccount(r), r.authority),
      kind: 'adjustment',
      status: r.status || 'posted',
    }));
    const closingRows = TAX_CLOSINGS.map((r) => {
      const baseAuthority = authorityName(r.authority);
      if (r.kind === 'withholding') {
        return {
          id: r.id, date: r.effectiveDate, typeLabel: 'Withholding payment',
          natureLabel: taxKindLabel(r.nature), party: settlementPartyLabel(r),
          authorityLabel: baseAuthority, periodLabel: settlementPeriodLabel(r),
          amount: r.amount, offsetLabel: r.bankAccount || 'Bank / cash', reason: r.reason,
          entry: r.entry || [], allocations: r.allocations || [], kind: 'closing', status: r.status || 'posted',
        };
      }
      if (r.kind === 'sales-return') {
        return {
          id: r.id, date: r.effectiveDate, typeLabel: 'Sales tax closing',
          natureLabel: 'Input ↔ Output ↔ Advance sales', party: settlementPartyLabel(r) + ' · final Unallocated',
          authorityLabel: baseAuthority, periodLabel: `${r.effectiveDate}${r.filedOn ? ' · filed ' + r.filedOn : ''}${r.reference ? ' · ' + r.reference : ''}`,
          amount: r.net, offsetLabel: r.settleNow ? (r.bankAccount || 'Bank / cash') : (r.net >= 0 ? 'Final sales tax payable' : 'Final sales tax receivable'),
          reason: r.reason, entry: r.entry || [], allocations: r.allocations || [], kind: 'closing', status: r.status || 'posted',
        };
      }
      if (r.kind === 'final-payment') {
        return {
          id: r.id, date: r.effectiveDate, typeLabel: 'Final sales payment',
          natureLabel: 'Final sales tax payable', party: 'Unallocated',
          authorityLabel: baseAuthority, periodLabel: r.effectiveDate,
          amount: r.amount, offsetLabel: r.bankAccount || 'Bank / cash', reason: r.reason,
          entry: r.entry || [], allocations: r.allocations || [], kind: 'closing', status: r.status || 'posted',
        };
      }
      return {
        id: r.id, date: r.effectiveDate, typeLabel: 'Income tax closing',
        natureLabel: 'Advance income tax', party: settlementPartyLabel(r),
        authorityLabel: baseAuthority, periodLabel: `${r.effectiveDate}${r.filedOn ? ' · filed ' + r.filedOn : ''}${r.reference ? ' · ' + r.reference : ''}`,
        amount: r.amount, offsetLabel: taxOffsetAccountLabel(r.targetAccount), reason: r.reason,
        entry: r.entry || [], allocations: r.allocations || [], kind: 'closing', status: r.status || 'posted',
      };
    });
    const all = adjustmentRows.concat(closingRows).map((r) => ({...r, statusLabel: taxStatusLabel(r.status)})).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    const searched = all.filter((r) => (!f.q || (r.id + ' ' + r.typeLabel + ' ' + r.statusLabel + ' ' + r.natureLabel + ' ' + r.party + ' ' + r.authorityLabel + ' ' + r.reason).toLowerCase().includes(f.q.toLowerCase()))
      && (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to));
    const rows = taxSortRows(taxFilterRows(searched, f), f);
    const cols = [['date', 'Date', '', false], ['id', 'Reference'], ['typeLabel', 'Entry type'], ['statusLabel', 'Status'], ['natureLabel', 'Nature'], ['party', 'Party'], ['authorityLabel', 'Authority'], ['periodLabel', 'Period'], ['amount', 'Amount', 'numeric', false], ['offsetLabel', 'Offset / target'], ['reason', 'Reason']];
    const taxEntryCustom = customFieldColumns('Tax entry');
    return `<form class="filterbar" data-tax-adj-filter>
        <label>Search<input type="search" name="q" value="${e(f.q)}" placeholder="Reference, type, party, authority, reason"></label>
        <label>From<input type="date" name="from" value="${e(f.from)}"></label>
        <label>To<input type="date" name="to" value="${e(f.to)}"></label>
        <button class="button" type="button" data-tax-adj-reset>Reset</button>
        <button class="button primary" type="button" data-tax-adj-new>New tax entry</button>
      </form>
      <section class="panel"><div class="panel-head"><h2>Tax entry vouchers</h2><div class="related"><span class="badge">${rows.length} of ${all.length} entries</span><button class="button" data-export-table>Export CSV</button></div></div>
      <div class="table-scroll"><table class="adj-register tax-register">
        ${taxTableHead('taxadj', f, cols, all).replace('</tr>', taxEntryCustom.map(({label}) => `<th>${e(label)}</th>`).join('') + '</tr>')}
        <tbody>${rows.map((r) => `<tr class="row-link" data-tax-adj-toggle="${e(r.id)}"><td>${r.date}</td><td class="mono">${e(r.id)}</td><td>${e(r.typeLabel)}</td><td>${taxStatusBadge(r.status)}</td><td>${e(r.natureLabel)}</td><td>${e(r.party)}</td><td>${e(r.authorityLabel)}</td><td>${e(r.periodLabel)}</td><td class="numeric">${r.amount < 0 ? '−' : ''}${money(Math.abs(r.amount))}${r.adjustmentAmount ? `<small class="secondary">adj ${r.adjustmentDirection === 'decrease' ? '−' : '+'}${money(r.adjustmentAmount)}</small>` : ''}</td><td>${e(r.offsetLabel)}</td><td>${e(r.reason)}</td>${taxEntryCustom.map(({field}) => `<td>${customFieldCell(r, field)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${11 + taxEntryCustom.length}">No tax entry vouchers yet. Use New tax entry.</td></tr>`}</tbody></table></div>
      <div class="table-footer">Adjustments change one tax balance by the amount you choose; the remainder carries forward. Withholding payment pays open withholding to bank/cash. Closing works at the effective date, closes all open balances for the authority, creates negative tax entries per party/period, and moves the net to Final sales tax payable or pays it.</div>
      ${TAX_AUDIT.length ? `<div class="panel-body"><div class="section-title">Audit trail</div><div class="table-scroll"><table class="invoice-lines"><thead><tr><th>When</th><th>Action</th><th>Reference</th><th>Detail</th><th>Actor</th></tr></thead><tbody>${TAX_AUDIT.slice(-8).reverse().map((a) => `<tr><td>${e(a.at.replace('T', ' ').slice(0, 16))}</td><td>${e(a.action)}</td><td class="mono">${e(a.id)}</td><td>${e(a.detail)}</td><td>${e(a.actor)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}</section>`;
  }
  function taxEntryEditor(code) {
    const adj = code ? TAX_ADJUSTMENTS.find((r) => r.id === code) : null;
    const cl = code ? TAX_CLOSINGS.find((r) => r.id === code) : null;
    const opening = code ? TAX_OPENING_ENTRIES.find((r) => r.id === code || 'TE-' + r.id === code) : null;
    if (opening && !adj && !cl) return taxEntryDetail(code);
    const edit = Boolean(adj || cl);
    const entryTypeValue = adj ? 'adjustment' : cl ? (cl.kind === 'withholding' ? 'withholding' : 'closing') : 'adjustment';
    const adjKindValue = adj ? adj.kind : 'input';
    const adjAuthorityValue = adj ? adj.authority : 'AUTH-FBR';
    const adjPartyValue = adj ? (adj.party === 'Unallocated' ? '__unallocated__' : adj.party) : '';
    const adjDirectionValue = adj ? adj.direction : 'decrease';
    const adjAmountValue = adj ? String(adj.amount) : '';
    const adjOffsetValue = adj ? adj.offsetAccount : '503002';
    const adjOffsetSubValue = adj ? (adj.offsetSub || '') : '';
    const dateValue = adj ? adj.date : cl ? cl.effectiveDate : todayISO();
    const reasonValue = adj ? (adj.reason || '') : cl ? (cl.reason || '') : '';
    const closeKindValue = cl ? cl.kind : 'sales-return';
    const closeAuthorityValue = cl ? cl.authority : 'AUTH-SRB';
    const periodEndValue = cl ? cl.effectiveDate : '2026-06-30';
    const filedOnValue = cl ? (cl.filedOn || '') : '2026-07-05';
    const closeReferenceValue = cl ? (cl.reference || '') : '';
    const closeAmountValue = cl && (cl.kind === 'final-payment' || cl.kind === 'income-tax') ? String(cl.amount) : '';
    const closeTargetValue = cl && cl.targetAccount ? cl.targetAccount : TAX_CLOSING_ACCOUNTS.incomeTaxPayable;
    const closeBankValue = cl ? (cl.bankAccount || '') : '';
    const settleNowValue = cl && cl.settleNow ? 'checked' : '';
    const whtKindValue = cl && cl.nature ? cl.nature : 'withholding_income';
    const whtAuthorityValue = cl ? cl.authority : 'AUTH-FBR';
    const whtAmountValue = cl && cl.kind === 'withholding' ? String(cl.amount) : '';
    const whtBankValue = cl ? (cl.bankAccount || '') : '';
    const accountOptions = (selected) => accounts().filter((a) => a.active !== false && a.subtype !== 'tax').map((a) => `<option value="${a.code}" ${a.code === selected ? 'selected' : ''}>${a.code} · ${e(a.name)}</option>`).join('');
    const bankOptions = (selected) => CASH_BANK.map((c) => `<option value="${e(c.name)}" ${c.name === selected ? 'selected' : ''}>${e(c.name)} · ${c.control}</option>`).join('');
    const authorityOptions = (selected) => TAX_AUTHORITIES.map((a) => `<option value="${e(a.id)}" ${a.id === selected ? 'selected' : ''}>${e(a.name)}</option>`).join('');
    const adjAuthorityOptions = (kind, selected) => TAX_AUTHORITIES.filter((a) => a.active !== false && authorityHas(a, kind)).map((a) => `<option value="${e(a.id)}" ${a.id === selected ? 'selected' : ''}>${e(a.name)}</option>`).join('');
    const selected = (value, current) => value === current ? 'selected' : '';
    const status = adj ? (adj.status || 'posted') : cl ? (cl.status || 'posted') : 'new';
    const editable = status === 'new' || status === 'draft';
    const statusLabel = status === 'new' ? 'New' : taxStatusLabel(status);
    const statusClass = status === 'posted' ? 'good' : status === 'cancelled' || status === 'pending' ? 'warn' : '';
    let menu = '';
    if (status === 'new' || status === 'draft') menu += '<button type="button" data-tax-entry-action="save">Save draft</button><button type="button" data-tax-entry-action="submit">Submit</button><button type="button" data-tax-entry-action="approval">Submit for approval</button>';
    if (status === 'pending') menu += '<button type="button" data-tax-entry-action="approve">Approve &amp; post</button>';
    if (status === 'draft' || status === 'pending') menu += '<button type="button" data-tax-entry-action="cancel">Cancel entry</button>';
    if (status === 'posted' && adj) menu += '<button type="button" data-tax-entry-action="reverse">Create reversing draft</button>';
    if (status === 'cancelled' && !(adj || cl).wasPosted) menu += '<button type="button" data-tax-entry-action="delete">Delete draft record</button>';
    const linkNote = (adj && adj.reversalOf) || (cl && cl.reversalOf) ? `<p class="form-note">Linked correction of ${e((adj && adj.reversalOf) || (cl && cl.reversalOf))}. The original posted voucher remains in the ledger.</p>` : '';
    const callout = status === 'posted'
      ? `<div class="callout wide" role="status"><strong>Posted voucher.</strong> The content is read-only and the posted effect is retained. ${adj ? 'Create a reversing draft to correct it; the original and the reversal remain linked in the register.' : 'Posted closings are corrected in a later period; the original closing is never removed.'}</div>${linkNote}`
      : status === 'pending'
        ? '<div class="callout wide" role="status"><strong>Pending approval.</strong> No tax effect until approved. Approve &amp; post or cancel it.</div>'
        : status === 'cancelled'
          ? `<div class="callout wide" role="status"><strong>Cancelled ${(adj || cl).wasPosted ? 'correction' : 'draft'}.</strong> ${(adj || cl).wasPosted ? 'The posted original and its correction remain in the register and ledger.' : 'It never posted, so it has no tax effect. Delete the draft record if it is no longer needed.'}</div>`
          : status === 'draft'
            ? `<div class="callout wide" role="status"><strong>Draft.</strong> No tax effect until submitted. Submit posts it; Submit for approval sends it for review.</div>${linkNote}`
            : '';
    return `<section class="panel">
      <div class="panel-head"><div><div class="eyebrow">Tax entry · ${statusLabel}</div><h2>${edit ? 'Tax entry ' + e(code) : 'New tax entry'}</h2></div><div class="related"><span class="badge ${statusClass}">${status === 'posted' ? 'Posted · read-only' : statusLabel}</span><button type="button" class="icon-button" data-tax-entry-print aria-label="Print" title="Print">${icon('printer')}</button><details class="form-menu"><summary class="icon-button" aria-label="More actions" title="More actions">${icon('more')}</summary><div class="menu">${menu}</div></details></div></div>
      <form class="panel-body form-grid" data-tax-entry-form data-entry-status="${status}" data-form-def="Tax entry">
        <input type="hidden" name="editingId" value="${e(code || '')}">
        ${callout}
        <label>Entry type<select name="entryType" class="inline-input" ${editable ? '' : 'disabled'}>
          <option value="adjustment" ${selected('adjustment', entryTypeValue)}>Adjustment</option>
          <option value="withholding" ${selected('withholding', entryTypeValue)}>Withholding payment</option>
          <option value="closing" ${selected('closing', entryTypeValue)}>Closing</option>
        </select></label>
        <label data-entry-date>Entry date<input name="date" type="date" value="${e(dateValue)}" required></label>
        <label class="wide">Reason<input name="reason" maxlength="160" required value="${e(reasonValue)}" placeholder="Unclaimable input, withholding deposit, monthly filing"></label>

        <div class="wide" data-entry-adjustment>
          <div class="section-title">Adjustment</div>
          <div class="form-grid">
            <label>Tax nature<select name="adjKind" class="inline-input">${TAX_KINDS.map(([k, l]) => `<option value="${k}" ${selected(k, adjKindValue)}>${l}</option>`).join('')}</select></label>
            <label>Authority<select name="adjAuthority" class="inline-input">${adjAuthorityOptions(adjKindValue, adjAuthorityValue)}</select></label>
            <label>Party<select name="adjParty" class="inline-input"><option value="">Choose party</option><option value="__unallocated__" ${selected('__unallocated__', adjPartyValue)}>Unallocated — authority-level difference</option>${PARTIES.map((p) => `<option value="${e(p.name)}" ${selected(p.name, adjPartyValue)}>${e(p.name)} · ${e(p.code)}</option>`).join('')}</select></label>
            <label>Direction<select name="adjDirection" class="inline-input"><option value="decrease" ${selected('decrease', adjDirectionValue)}>Decrease the tax balance</option><option value="increase" ${selected('increase', adjDirectionValue)}>Increase the tax balance</option></select></label>
            <label>Amount<input name="adjAmount" inputmode="decimal" value="${e(adjAmountValue)}" placeholder="0.00"></label>
            <label>Offset account<select name="adjOffset" class="inline-input">${accountOptions(adjOffsetValue)}</select></label>
            <label class="wide" data-adj-sub-wrap hidden>Bank / cash sub-account<select name="adjOffsetSub" class="inline-input">${bankOptions(adjOffsetSubValue)}</select></label>
          </div>
        </div>

        <div class="wide" data-entry-withholding>
          <div class="section-title">Withholding payment</div>
          <div class="form-grid">
            <label>Withholding nature<select name="whtKind" class="inline-input"><option value="withholding_income" ${selected('withholding_income', whtKindValue)}>Withholding — income tax</option><option value="withholding_sales" ${selected('withholding_sales', whtKindValue)}>Withholding — sales tax</option></select></label>
            <label>Authority<select name="whtAuthority" class="inline-input">${authorityOptions(whtAuthorityValue)}</select></label>
            <label>Amount<input name="whtAmount" inputmode="decimal" value="${e(whtAmountValue)}" placeholder="Blank = all open"></label>
            <label>Pay from bank / cash<select name="whtBank" class="inline-input">${bankOptions(whtBankValue)}</select></label>
          </div>
        </div>

        <div class="wide" data-entry-closing>
          <div class="section-title">Closing</div>
          <div class="form-grid">
            <label>Closing kind<select name="closeKind" class="inline-input" ${editable ? '' : 'disabled'}><option value="sales-return" ${selected('sales-return', closeKindValue)}>Sales tax return closing</option><option value="final-payment" ${selected('final-payment', closeKindValue)}>Final sales tax payment</option><option value="income-tax" ${selected('income-tax', closeKindValue)}>Income tax closing</option></select></label>
            <label>Authority<select name="closeAuthority" class="inline-input">${authorityOptions(closeAuthorityValue)}</select></label>
            <label>Period end / effective date<input name="periodEnd" type="date" value="${e(periodEndValue)}" max="${todayISO()}" required></label>
            <label>Filed on<input name="filedOn" type="date" value="${e(filedOnValue)}" max="${todayISO()}"></label>
            <label>Reference<input name="closeReference" maxlength="60" value="${e(closeReferenceValue)}" placeholder="Return / acknowledgement"></label>
            <label data-close-amount-wrap hidden>Amount<input name="closeAmount" inputmode="decimal" value="${e(closeAmountValue)}" placeholder="Blank = all open"></label>
            <label data-close-target-wrap hidden>Income tax account<select name="closeTarget" class="inline-input">${accountOptions(closeTargetValue)}</select></label>
            <label data-close-bank-wrap>Bank / cash<select name="closeBank" class="inline-input">${bankOptions(closeBankValue)}</select></label>
            <div class="wide" data-close-pay-wrap><span class="ms-label">Sales tax return payment</span><label class="checkgrid-row"><input type="checkbox" name="closeSettleNow" ${settleNowValue}> Pay the final balance now from the selected bank / cash</label></div>
            <p class="wide form-note" data-close-note>Sales tax return closes all open input, output and advance sales up to the period end and transfers the net to Final sales tax payable. Filed-on must be on or after the period end and cannot be in the future.</p>
          </div>
        </div>

        <div class="wide" data-tax-entry-preview></div>
        ${customFieldInputs('Tax entry', adj || cl || opening || {})}
        <div class="related"><button type="button" class="button" data-form-cancel>Back to register</button></div>
      </form>
      <div class="panel-body"><p class="form-note">Adjustment works for any of the six tax natures: choose the nature, then the authority and offset follow it. It changes one tax balance by the amount you choose and leaves the rest to carry forward. Withholding payment pays open withholding to bank/cash. Closing works at the period-end date: it closes all open balances for that authority up to that date, creates negative tax entries per party/period, and moves the net to the final sales tax payable control or pays it.</p></div>
    </section>`;
  }
  function taxesView() {
    const current = TAX_TABS.some(([k]) => k === TAX_ACTIVE) ? TAX_ACTIVE : 'rules';
    return '';
  }
  function bindTaxes(rerender, notify, navigate) {
    const goRules = () => navigate({module: 'tax', tab: 'rules'});
    const goAdjustments = () => navigate({module: 'tax', tab: 'adjustments'});
    document.querySelectorAll('[data-tax-tab]').forEach((btn) => btn.addEventListener('click', () => {
      TAX_ACTIVE = btn.dataset.taxTab;
      rerender();
    }));
    document.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
      const [type, code] = b.dataset.edit.split(':');
      if (type !== 'tax') return;
      navigate({module: 'tax', tab: 'rules', mode: 'editor', code});
    }));
    const ruleFilter = document.querySelector('[data-tax-rule-filter]');
    if (ruleFilter) {
      let timer = 0;
      ruleFilter.addEventListener('input', (ev) => {
        TAX_RULE_FILTER.q = ev.target.value;
        clearTimeout(timer); timer = setTimeout(() => rerender(), 150);
      });
    }
    document.querySelector('[data-tax-rule-reset]')?.addEventListener('click', () => { Object.assign(TAX_RULE_FILTER, {q: '', cf: {}}); rerender(); });
    bindTaxColumnMenus('taxrule', TAX_RULE_FILTER, rerender);
    document.querySelector('[data-tax-form] [data-form-cancel]')?.addEventListener('click', goRules);
    const scopeSel = document.querySelector('[data-tax-form] [name="scopeType"]');
    if (scopeSel) {
      const groupsBox = document.querySelector('.ms[data-ms="tax-groups"]');
      const itemsBox = document.querySelector('.ms[data-ms="tax-items"]');
      const syncScope = () => {
        const mode = scopeSel.value;
        if (groupsBox) groupsBox.classList.toggle('scope-off', mode !== 'groups');
        if (itemsBox) itemsBox.classList.toggle('scope-off', mode !== 'items');
      };
      scopeSel.addEventListener('change', syncScope);
      syncScope();
    }
    const ruleForm = document.querySelector('[data-tax-form]');
    ruleForm?.addEventListener('input', () => { const box = ruleForm.querySelector('[data-tax-rule-conflict]'); if (box) { box.hidden = true; box.innerHTML = ''; } });
    ruleForm?.addEventListener('change', () => { const box = ruleForm.querySelector('[data-tax-rule-conflict]'); if (box) { box.hidden = true; box.innerHTML = ''; } });
    document.querySelectorAll('[data-tax-auth-kind]').forEach((b) => b.addEventListener('click', () => { TAX_AUTH_TAB = b.dataset.taxAuthKind; rerender(); }));
    const af = document.querySelector('[data-tax-auth-filter]');
    if (af) {
      const apply = () => {
        const v = Object.fromEntries(new FormData(af));
        TAX_AUTH_FILTER.q = v.q || '';
        TAX_AUTH_FILTER.asof = v.asof || '';
      };
      af.addEventListener('input', (ev) => { apply(); if (ev.target.type === 'search') { clearTimeout(af._t); af._t = setTimeout(() => rerender(), 150); } });
      af.addEventListener('change', () => { apply(); rerender(); });
    }
    document.querySelector('[data-tax-auth-reset]')?.addEventListener('click', () => { Object.assign(TAX_AUTH_FILTER, {q: '', asof: '', cf: {}}); rerender(); });
    document.querySelector('[data-tax-auth-new]')?.addEventListener('click', () => navigate({module: 'tax', tab: 'authorities', mode: 'editor', form: 'authority', code: ''}));
    document.querySelectorAll('[data-tax-auth-open]').forEach((tr) => tr.addEventListener('click', (ev) => { if (ev.target.closest('button')) return; navigate({module: 'tax', tab: 'authorities', mode: 'editor', form: 'authority', code: tr.dataset.taxAuthOpen}); }));
    bindTaxColumnMenus('taxauth', TAX_AUTH_FILTER, rerender);
    const authorityForm = document.querySelector('[data-tax-authority-form]');
    authorityForm?.querySelector('[data-tax-authority-cancel]')?.addEventListener('click', () => navigate({module: 'tax', tab: 'authorities'}));
    authorityForm?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!authorityForm.reportValidity()) return;
      const v = Object.fromEntries(new FormData(authorityForm));
      const kinds = [...authorityForm.querySelectorAll('[data-auth-kinds] input:checked')].map((b) => b.value);
      if (!kinds.length) { notify('Choose at least one tax nature for the authority.'); return; }
      const editing = v.editingId || '';
      if (editing) {
        const target = TAX_AUTHORITIES.find((a) => a.id === editing);
        if (target) Object.assign(target, {name: v.name, registration: v.registration || '', frequency: v.frequency, kinds, active: v.status === 'Active', custom: readCustomFields(authorityForm, 'Tax authority', target.custom || {})});
        notify('Tax authority updated for this session.');
      } else {
        TAX_AUTHORITIES.push({id: 'AUTH-' + String(TAX_AUTH_SEQ++), name: v.name, registration: v.registration || '', frequency: v.frequency, kinds, active: v.status === 'Active', custom: readCustomFields(authorityForm, 'Tax authority', {})});
        notify('Tax authority added for this session.');
      }
      navigate({module: 'tax', tab: 'authorities'});
    });
    const ef = document.querySelector('[data-tax-entry-filter]');
    if (ef) {
      const apply = () => {
        const v = Object.fromEntries(new FormData(ef));
        TAX_ENTRY_FILTER.q = v.q || '';
        TAX_ENTRY_FILTER.from = v.from || '';
        TAX_ENTRY_FILTER.to = v.to || '';
      };
      let timer = 0;
      ef.addEventListener('input', (ev) => {
        apply();
        if (ev.target.matches('input[type="search"], input[type="text"]')) { clearTimeout(timer); timer = setTimeout(() => rerender(), 150); return; }
        rerender();
      });
      ef.addEventListener('change', () => { apply(); rerender(); });
    }
    document.querySelector('[data-tax-entry-reset]')?.addEventListener('click', () => { Object.assign(TAX_ENTRY_FILTER, {q: '', from: '', to: '', cf: {}}); rerender(); });
    document.querySelectorAll('[data-tax-doc]').forEach((tr) => tr.addEventListener('click', () => {
      const [kind, id] = tr.dataset.taxDoc.split(':');
      if (kind === 'sales-return' || kind === 'purchase-return') {
        INV_TAB[kind.startsWith('sales') ? 'sales' : 'purchase'] = 'returns';
        navigate({module: kind.startsWith('sales') ? 'sales' : 'purchases', tab: kind.startsWith('sales') ? 'invoices' : 'bills'});
        return;
      }
      if (kind === 'adjustment' || kind === 'settlement' || kind === 'closing') {
        navigate({module: 'tax', tab: 'entries', mode: 'editor', form: 'entry', code: id});
        return;
      }
      if (kind === 'opening') {
        navigate({module: 'tax', tab: 'entries', mode: 'editor', form: 'entry-detail', code: id});
        return;
      }
      navigate({module: kind === 'sales' ? 'sales' : 'purchases', tab: kind === 'sales' ? 'invoices' : 'bills', mode: 'editor', form: 'invoice', code: id});
    }));
    bindTaxColumnMenus('taxentry', TAX_ENTRY_FILTER, rerender);
    document.querySelectorAll('[data-tax-party-kind]').forEach((b) => b.addEventListener('click', () => {
      TAX_PARTY_TAB = b.dataset.taxPartyKind;
      rerender();
    }));
    const pf = document.querySelector('[data-tax-party-filter]');
    if (pf) {
      const apply = () => {
        const v = Object.fromEntries(new FormData(pf));
        TAX_PARTY_FILTER.q = v.q || '';
        TAX_PARTY_FILTER.asof = v.asof || '';
      };
      let timer = 0;
      pf.addEventListener('input', (ev) => {
        apply();
        if (ev.target.matches('input[type="search"], input[type="text"]')) { clearTimeout(timer); timer = setTimeout(() => rerender(), 150); return; }
        rerender();
      });
      pf.addEventListener('change', () => { apply(); rerender(); });
    }
    document.querySelector('[data-tax-party-reset]')?.addEventListener('click', () => { Object.assign(TAX_PARTY_FILTER, {q: '', asof: '', cf: {}}); rerender(); });
    bindTaxColumnMenus('taxparty', TAX_PARTY_FILTER, rerender);
    const rf = document.querySelector('[data-tax-adj-filter]');
    if (rf) {
      const apply = () => {
        const v = Object.fromEntries(new FormData(rf));
        TAX_ADJUSTMENT_FILTER.q = v.q || '';
        TAX_ADJUSTMENT_FILTER.from = v.from || '';
        TAX_ADJUSTMENT_FILTER.to = v.to || '';
      };
      let timer = 0;
      rf.addEventListener('input', (ev) => {
        apply();
        if (ev.target.matches('input[type="search"], input[type="text"]')) { clearTimeout(timer); timer = setTimeout(() => rerender(), 150); return; }
        rerender();
      });
      rf.addEventListener('change', () => { apply(); rerender(); });
    }
    document.querySelector('[data-tax-adj-reset]')?.addEventListener('click', () => { Object.assign(TAX_ADJUSTMENT_FILTER, {q: '', from: '', to: '', cf: {}}); rerender(); });
    document.querySelector('[data-tax-adj-new]')?.addEventListener('click', () => navigate({module: 'tax', tab: 'adjustments', mode: 'editor', form: 'entry', code: ''}));
    bindTaxColumnMenus('taxadj', TAX_ADJUSTMENT_FILTER, rerender);
    document.querySelectorAll('[data-tax-adj-toggle]').forEach((tr) => tr.addEventListener('click', (ev) => {
      if (ev.target.closest('button, a, input, select')) return;
      navigate({module: 'tax', tab: 'adjustments', mode: 'editor', form: 'entry', code: tr.dataset.taxAdjToggle});
    }));
    document.querySelectorAll('[data-tax-detail-back]').forEach((b) => b.addEventListener('click', () => navigate({module: 'tax', tab: b.dataset.taxDetailBack})));
    document.querySelector('[data-tax-detail-print]')?.addEventListener('click', () => {
      const code = new URLSearchParams(location.hash.slice(1)).get('code');
      const first = (TAX_ADJUSTMENTS.find((row) => row.id === code) || TAX_CLOSINGS.find((row) => row.id === code) || {});
      const lines = (first.entry || []).map((line) => ({description: `${line.account} ${line.description || ''}`, debit: Number(line.debit || 0) || undefined, credit: Number(line.credit || 0) || undefined}));
      const snapshot = buildSimpleSnapshot({documentType: 'journal', documentId: code || first.id || 'TAX-DETAIL', documentNumber: code || first.id || 'Tax detail', state: first.status || 'posted', date: first.effectiveDate || first.date, party: first.party || first.reason || 'Tax ledger', reference: first.reference || '', lines: lines.length ? lines : [{description: first.reason || 'Tax entry', amount: Number(first.amount || first.net || 0)}], totals: {debit: lines.reduce((sum, line) => sum + Number(line.debit || 0), 0), credit: lines.reduce((sum, line) => sum + Number(line.credit || 0), 0), amount: Number(first.amount || first.net || 0)}, notes: first.reason || ''});
      openPrintDialog({snapshot, defaultAudience: 'internal', onNotify: notify});
    });
    document.querySelectorAll('[data-tax-detail-delete]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.taxDetailDelete;
      if (!window.confirm('Delete opening entry ' + id + ' from this session?')) return;
      TAX_OPENING_DELETED.add(id);
      notify('Opening tax entry deleted from this session.');
      navigate({module: 'tax', tab: 'entries'});
    }));
    document.querySelectorAll('[data-tax-detail-source]').forEach((b) => b.addEventListener('click', () => {
      const [kind, id] = b.dataset.taxDetailSource.split(':');
      navigate({module: kind === 'sales' ? 'sales' : 'purchases', tab: kind === 'sales' ? 'invoices' : 'bills', mode: 'editor', form: 'invoice', code: id});
    }));
    document.querySelectorAll('[data-tax-party]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.taxParty;
      TAX_PARTY_STATUS.set(key, TAX_PARTY_STATUS.get(key) === 'Verified' ? 'Unverified' : 'Verified');
      rerender();
    }));
    const entryForm = document.querySelector('[data-tax-entry-form]');
    if (entryForm) {
      const $ = (name) => entryForm.querySelector(`[name="${name}"]`);
      const typeSelect = $('entryType');
      const adjSection = entryForm.querySelector('[data-entry-adjustment]');
      const whtSection = entryForm.querySelector('[data-entry-withholding]');
      const closeSection = entryForm.querySelector('[data-entry-closing]');
      const dateWrap = entryForm.querySelector('[data-entry-date]');
      const adjOffset = $('adjOffset');
      const adjSubWrap = entryForm.querySelector('[data-adj-sub-wrap]');
      const adjSub = $('adjOffsetSub');
      const closeKind = $('closeKind');
      const closeAmountWrap = entryForm.querySelector('[data-close-amount-wrap]');
      const closeTargetWrap = entryForm.querySelector('[data-close-target-wrap]');
      const closeBankWrap = entryForm.querySelector('[data-close-bank-wrap]');
      const closePayWrap = entryForm.querySelector('[data-close-pay-wrap]');
      const closeNote = entryForm.querySelector('[data-close-note]');
      const settleNow = $('closeSettleNow');
      const previewBox = entryForm.querySelector('[data-tax-entry-preview]');
      const partyOf = (value) => value === '__unallocated__' ? 'Unallocated' : value;
      const syncAdjustmentSub = () => {
        const account = accounts().find((a) => a.code === adjOffset.value);
        const subs = account && ['bank', 'cash'].includes(account.control) ? CASH_BANK.filter((c) => c.control === account.code) : [];
        adjSubWrap.hidden = !subs.length;
        if (subs.length) adjSub.innerHTML = subs.map((c) => `<option value="${e(c.name)}">${e(c.name)} · ${c.control}</option>`).join('');
      };
      const syncClosing = () => {
        const kind = closeKind.value;
        const sales = kind === 'sales-return';
        const income = kind === 'income-tax';
        const periodEndInput = $('periodEnd');
        const filedOnInput = $('filedOn');
        if (periodEndInput) periodEndInput.max = todayISO();
        if (filedOnInput) {
          filedOnInput.max = todayISO();
          filedOnInput.min = periodEndInput && periodEndInput.value ? periodEndInput.value : '';
        }
        closeAmountWrap.hidden = sales;
        closeTargetWrap.hidden = !income;
        closePayWrap.hidden = !sales;
        closeBankWrap.hidden = income || (sales && !settleNow.checked);
        if (closeNote) {
          closeNote.textContent = sales
            ? 'Sales tax return closes all open input, output and advance sales up to the period end and transfers the net to Final sales tax payable. Tick Pay now to settle it immediately from the selected bank/cash.'
            : kind === 'final-payment'
              ? 'Pays the open Final sales tax payable for that authority. The amount is blank = all open.'
              : 'Applies open advance income tax to the selected income tax payable or expense account; the remaining advance carries forward.';
        }
      };
      const syncAdjustmentAuthority = (preserveOffset = false) => {
        const kind = $('adjKind').value;
        const authority = $('adjAuthority');
        const valid = TAX_AUTHORITIES.filter((a) => a.active !== false && authorityHas(a, kind));
        const current = authority.value;
        const preferred = valid.some((a) => a.id === current) ? current : (valid.find((a) => a.id === TAX_DEFAULT_AUTHORITIES[kind]) || valid[0] || {}).id || '';
        authority.innerHTML = valid.map((a) => `<option value="${e(a.id)}" ${a.id === preferred ? 'selected' : ''}>${e(a.name)}</option>`).join('');
        if (preferred) authority.value = preferred;
        authority.dispatchEvent(new Event('change', {bubbles: true}));
        const offset = $('adjOffset');
        const nextOffset = suggestedOffsetAccount(kind);
        if (!preserveOffset && (!offset.value || offset.value === '503002' || offset.value === '403001') && offset.value !== nextOffset) {
          offset.value = nextOffset;
          offset.dispatchEvent(new Event('change', {bubbles: true}));
        }
      };
      const syncSections = () => {
        const type = typeSelect.value;
        adjSection.hidden = type !== 'adjustment';
        whtSection.hidden = type !== 'withholding';
        closeSection.hidden = type !== 'closing';
        dateWrap.hidden = type === 'closing';
        if (type === 'withholding' && !$('whtAuthority').value) $('whtAuthority').value = 'AUTH-FBR';
        if (type === 'closing') syncClosing();
      };
      const adjustmentDraft = () => {
        const v = Object.fromEntries(new FormData(entryForm));
        const amount = round2(Number(v.adjAmount) || 0);
        return {date: v.date, period: v.date.slice(0, 7), kind: v.adjKind, authority: v.adjAuthority, party: partyOf(v.adjParty), direction: v.adjDirection, amount, offsetAccount: v.adjOffset, offsetSub: v.adjOffsetSub, reason: v.reason};
      };
      const preview = () => {
        syncSections();
        const type = typeSelect.value;
        const recordedId = entryForm.querySelector('[name="editingId"]')?.value || '';
        const recordedClosing = recordedId ? TAX_CLOSINGS.find((r) => r.id === recordedId) : null;
        const recordedAdjustment = recordedId ? TAX_ADJUSTMENTS.find((r) => r.id === recordedId) : null;
        const entryStatus = entryForm.dataset.entryStatus || 'new';
        const recorded = recordedAdjustment || recordedClosing;
        if (entryStatus === 'cancelled') {
          previewBox.innerHTML = ledgerIllustration('Cancelled tax entry', [], 'This voucher has no tax effect. It stays in the register until deleted; the audit log keeps the record.');
          return;
        }
        if ((entryStatus === 'posted' || entryStatus === 'pending') && recorded) {
          const recordedEntry = recorded.entry || (recordedAdjustment ? taxAdjustmentEntry(recordedAdjustment.kind, recordedAdjustment.party, recordedAdjustment.direction, recordedAdjustment.amount, recordedAdjustment.offsetAccount, recordedAdjustment.authority, recordedAdjustment.offsetSub) : []);
          previewBox.innerHTML = ledgerIllustration(entryStatus === 'pending' ? 'Pending approval' : 'Posted tax entry', recordedEntry, entryStatus === 'pending' ? 'No tax effect until this voucher is approved and posted.' : 'Posted voucher; the tax effect is included in the ledger and balances.');
          return;
        }
        const chunks = [];
        if (type === 'adjustment') {
          const adj = adjustmentDraft();
          if (adj.amount > 0) {
            const entry = taxAdjustmentEntry(adj.kind, adj.party, adj.direction, adj.amount, adj.offsetAccount, adj.authority, adj.offsetSub);
            chunks.push(ledgerIllustration('Illustrative adjustment entry', entry, `Adjustment control ${taxControlAccount(adj.kind)} · party ${adj.party || '—'} · authority ${(TAX_AUTHORITIES.find((a) => a.id === adj.authority) || {}).name || '—'}. The remaining balance carries forward.`));
          }
        }
        if (type === 'withholding') {
          if (recordedClosing && recordedClosing.kind === 'withholding') chunks.push(ledgerIllustration('Recorded withholding payment', recordedClosing.entry || [], 'Recorded voucher. Submit changes recalculates the payment from the open withholding.'));
          else {
            const v = Object.fromEntries(new FormData(entryForm));
            const built = buildWithholdingClosing(v.whtKind, v.whtAuthority, v.date, v.whtAmount, v.whtBank, v.reason);
            if (built.error) chunks.push(ledgerIllustration('Illustrative withholding payment', [], built.error));
            else chunks.push(ledgerIllustration('Illustrative withholding payment', built.entry, `Pays ${money(built.amount)} of open withholding to ${v.whtBank}. The remaining withholding stays open.`));
          }
        }
        if (type === 'closing') {
          if (recordedClosing) {
            chunks.push(ledgerIllustration('Recorded tax closing', recordedClosing.entry || [], 'Recorded voucher. Submit changes recalculates the closing from the current open balances.'));
          } else {
          const v = Object.fromEntries(new FormData(entryForm));
          const ck = v.closeKind || closeKind.value;
          if (ck === 'sales-return') {
            const built = buildSalesClosing(v.closeAuthority, v.periodEnd, v.filedOn, v.closeReference, v.reason, settleNow.checked, v.closeBank);
            if (built.error) chunks.push(ledgerIllustration('Illustrative sales tax closing', [], built.error));
            else chunks.push(ledgerIllustration('Illustrative sales tax closing', built.entry, `Output ${money(built.output)} − input ${money(built.input)} − advance ${money(built.advance)} = ${built.net >= 0 ? 'payable' : 'receivable'} ${money(Math.abs(built.net))}. Balance date ${v.periodEnd}; filed ${v.filedOn || '—'}.`));
          } else if (ck === 'final-payment') {
            const built = buildFinalSalesPayment(v.closeAuthority, v.periodEnd, v.closeAmount, v.closeBank);
            if (built.error) chunks.push(ledgerIllustration('Illustrative final sales payment', [], built.error));
            else chunks.push(ledgerIllustration('Illustrative final sales payment', built.entry, `Pays ${money(built.amount)} of final sales tax payable for ${(TAX_AUTHORITIES.find((a) => a.id === v.closeAuthority) || {}).name || '—'} from ${v.closeBank}.`));
          } else {
            if (!v.filedOn) { notify('Choose the filed-on date.'); return; }
        const built = buildIncomeTaxClosing(v.closeAuthority, v.periodEnd, v.closeAmount, v.closeTarget, v.reason, v.filedOn);
            if (built.error) chunks.push(ledgerIllustration('Illustrative income tax closing', [], built.error));
            else chunks.push(ledgerIllustration('Illustrative income tax closing', built.entry, `Applies ${money(built.amount)} of advance income tax to ${taxOffsetAccountLabel(v.closeTarget)}; the remaining advance carries forward.`));
          }
          }
        }
        previewBox.innerHTML = chunks.join('') || ledgerIllustration('Illustrative tax entry', [], 'Choose the entry type and fill the section to preview the entry.');
      };
      entryForm.addEventListener('input', preview);
      entryForm.addEventListener('change', (ev) => {
        if (ev.target === typeSelect) syncSections();
        if (ev.target === $('adjKind')) syncAdjustmentAuthority();
        if (ev.target === adjOffset) syncAdjustmentSub();
        if (ev.target === closeKind) {
          if (closeKind.value === 'income-tax') $('closeAuthority').value = 'AUTH-FBR';
          else $('closeAuthority').value = 'AUTH-SRB';
          syncClosing();
        }
        if (ev.target === settleNow) syncClosing();
        if (ev.target === $('periodEnd')) syncClosing();
        if (ev.target === $('whtKind')) $('whtAuthority').value = $('whtKind').value === 'withholding_income' ? 'AUTH-FBR' : 'AUTH-SRB';
        preview();
      });
      syncAdjustmentSub();
      syncAdjustmentAuthority(true);
      syncSections();
      syncClosing();
      preview();
      const currentRecord = () => {
        const id = entryForm.querySelector('[name="editingId"]')?.value;
        return id ? (TAX_ADJUSTMENTS.find((r) => r.id === id) || TAX_CLOSINGS.find((r) => r.id === id) || null) : null;
      };
      const statusOf = (record) => record ? (record.status || 'posted') : 'new';
      const nextAdjustmentId = () => 'ADJ-2026-' + String(TAX_ADJUSTMENT_SEQ++).padStart(4, '0');
      const nextClosingId = () => 'CLS-2026-' + String(TAX_CLOSING_SEQ++).padStart(4, '0');
      const formValues = () => Object.fromEntries(new FormData(entryForm));
      const formType = (v) => v.entryType || typeSelect.value;
      const draftClosing = (v, id) => {
        const ck = v.closeKind || closeKind.value;
        if (ck === 'withholding') return {id, status: 'draft', kind: 'withholding', nature: v.whtKind, authority: v.whtAuthority, effectiveDate: v.date, filedOn: v.date, amount: v.whtAmount === '' ? '' : round2(Number(v.whtAmount) || 0), bankAccount: v.whtBank, reason: v.reason};
        if (ck === 'sales-return') return {id, status: 'draft', kind: 'sales-return', authority: v.closeAuthority, effectiveDate: v.periodEnd, filedOn: v.filedOn, reference: v.closeReference, amount: 0, net: 0, settleNow: settleNow.checked, bankAccount: v.closeBank, reason: v.reason};
        if (ck === 'final-payment') return {id, status: 'draft', kind: 'final-payment', authority: v.closeAuthority, effectiveDate: v.periodEnd, filedOn: v.periodEnd, amount: v.closeAmount === '' ? '' : round2(Number(v.closeAmount) || 0), bankAccount: v.closeBank, reason: v.reason};
        return {id, status: 'draft', kind: 'income-tax', authority: v.closeAuthority, effectiveDate: v.periodEnd, filedOn: v.filedOn, reference: v.closeReference, amount: v.closeAmount === '' ? '' : round2(Number(v.closeAmount) || 0), targetAccount: v.closeTarget, reason: v.reason};
      };
      const saveDraft = () => {
        const v = formValues();
        const type = formType(v);
        if (!entryForm.reportValidity()) return;
        const id = v.editingId || (type === 'adjustment' ? nextAdjustmentId() : nextClosingId());
        if (type === 'adjustment') {
          const record = {id, status: 'draft', date: v.date, period: v.date.slice(0, 7), kind: v.adjKind, authority: v.adjAuthority, party: partyOf(v.adjParty), direction: v.adjDirection, amount: round2(Number(v.adjAmount) || 0), offsetAccount: v.adjOffset, offsetSub: v.adjOffsetSub || '', reason: v.reason, custom: readCustomFields(entryForm, 'Tax entry', currentRecord()?.custom || {}), ...(currentRecord()?.reversalOf ? {reversalOf: currentRecord().reversalOf} : {})};
          const index = TAX_ADJUSTMENTS.findIndex((r) => r.id === id);
          if (index >= 0) TAX_ADJUSTMENTS[index] = record; else TAX_ADJUSTMENTS.push(record);
        } else if (type === 'withholding') {
          const record = {id, status: 'draft', kind: 'withholding', nature: v.whtKind, authority: v.whtAuthority, effectiveDate: v.date, filedOn: v.date, amount: v.whtAmount === '' ? '' : round2(Number(v.whtAmount) || 0), bankAccount: v.whtBank, reason: v.reason, custom: readCustomFields(entryForm, 'Tax entry', currentRecord()?.custom || {}), ...(currentRecord()?.reversalOf ? {reversalOf: currentRecord().reversalOf} : {})};
          const index = TAX_CLOSINGS.findIndex((r) => r.id === id);
          if (index >= 0) TAX_CLOSINGS[index] = record; else TAX_CLOSINGS.push(record);
        } else {
          const record = {...draftClosing(v, id), custom: readCustomFields(entryForm, 'Tax entry', currentRecord()?.custom || {})};
          const index = TAX_CLOSINGS.findIndex((r) => r.id === id);
          if (index >= 0) TAX_CLOSINGS[index] = record; else TAX_CLOSINGS.push(record);
        }
        taxAudit('save draft', id, 'Draft saved; no tax effect');
        notify('Saved as a draft. No tax effect until submitted.');
        goAdjustments();
      };
      const postEntry = (action) => {
        const v = formValues();
        const type = formType(v);
        const editingId = v.editingId || '';
        const existing = currentRecord();
        if (existing) {
          const oldStatus = statusOf(existing);
          if (!['new', 'draft'].includes(oldStatus)) { notify('This tax entry is ' + taxStatusLabel(oldStatus).toLowerCase() + '; only a draft can be submitted.'); return; }
          const oldType = TAX_ADJUSTMENTS.includes(existing) ? 'adjustment' : existing.kind === 'withholding' ? 'withholding' : 'closing';
          if (oldType !== type) { notify('Recorded vouchers keep their entry type. Create a new tax entry instead.'); return; }
          if (oldType === 'closing' && existing.kind !== (v.closeKind || closeKind.value)) { notify('Recorded closings keep their closing kind. Create a new tax entry instead.'); return; }
        }
        if (type === 'closing') {
          if (v.periodEnd && v.periodEnd > todayISO()) { notify('The period-end date cannot be in the future.'); return; }
          if (v.filedOn && v.periodEnd && v.filedOn < v.periodEnd) { notify('Filed-on date cannot be before the period-end date. Choose the date the period actually ended.'); return; }
          if (v.filedOn && v.filedOn > todayISO()) { notify('The filed-on date cannot be in the future.'); return; }
        }
        if (type === 'withholding' && v.date > todayISO()) { notify('The payment date cannot be in the future.'); return; }
        const taxLockDate = type === 'closing' ? v.periodEnd : v.date;
        const taxLockProblem = postingProblem(taxLockDate);
        if (taxLockProblem) { notify(taxLockProblem); return; }
        if (!entryForm.reportValidity()) return;
        const nextStatus = action === 'approval' ? 'pending' : 'posted';
        if (type === 'adjustment') {
          if (v.date > todayISO()) { notify('The adjustment date cannot be in the future.'); return; }
          const amount = round2(Number(v.adjAmount) || 0);
          if (amount <= 0) { notify('Enter the adjustment amount.'); return; }
          if (!v.adjParty) { notify('Choose the adjustment party or Unallocated.'); return; }
          const auth = TAX_AUTHORITIES.find((a) => a.id === v.adjAuthority);
          if (!auth || !authorityHas(auth, v.adjKind)) { notify('The adjustment authority does not handle that tax nature.'); return; }
          const offset = accounts().find((a) => a.code === v.adjOffset && a.active !== false);
          if (!offset) { notify('Choose an active adjustment offset account.'); return; }
          if (offset.subtype === 'tax') { notify('Adjustment offset cannot be a tax control account.'); return; }
          if (v.adjOffset === taxControlAccount(v.adjKind)) { notify('The adjustment offset must differ from the tax control.'); return; }
          if (v.adjDirection === 'decrease') {
            const balance = round2(taxEntries().filter((e) => e.kind === v.adjKind).reduce((n, e) => n + (Number(e.amount) || 0), 0));
            if (amount > balance + 0.005) { notify(`The decrease is more than the ${money(balance)} ${v.adjKind} control balance. Post an increase first or reduce the amount.`); return; }
          }
          const subs = ['bank', 'cash'].includes(offset.control) ? CASH_BANK.filter((c) => c.control === offset.code) : [];
          if (subs.length && !v.adjOffsetSub) { notify('Choose the bank or cash sub-account for the adjustment.'); return; }
          const adjustment = {date: v.date, period: v.date.slice(0, 7), kind: v.adjKind, authority: v.adjAuthority, party: partyOf(v.adjParty), direction: v.adjDirection, amount, offsetAccount: v.adjOffset, offsetSub: subs.length ? v.adjOffsetSub : '', reason: v.reason};
          const id = editingId || nextAdjustmentId();
          const entry = taxAdjustmentEntry(adjustment.kind, adjustment.party, adjustment.direction, adjustment.amount, adjustment.offsetAccount, adjustment.authority, adjustment.offsetSub);
          const record = {...adjustment, id, status: nextStatus, entry, wasPosted: nextStatus === 'posted', ...(existing?.reversalOf ? {reversalOf: existing.reversalOf} : {})};
          const index = TAX_ADJUSTMENTS.findIndex((r) => r.id === id);
          if (index >= 0) TAX_ADJUSTMENTS[index] = record; else TAX_ADJUSTMENTS.push(record);
          if (nextStatus === 'pending') createApprovalRequest({docType: 'Tax adjustment', docId: id, party: v.adjParty, amount, docModule: 'tax', docTab: 'adjustments'});
          taxAudit(action === 'approval' ? 'submit for approval' : 'submit', id, action === 'approval' ? 'Pending approval; no tax effect' : 'Posted; tax effect applied');
          notify(action === 'approval' ? 'Tax adjustment submitted for approval. No tax effect until approved.' : 'Tax adjustment posted. The tax effect is now in the ledger.');
          goAdjustments();
          return;
        }
        if (type === 'withholding') {
          const oldIndex = editingId ? TAX_CLOSINGS.findIndex((r) => r.id === editingId) : -1;
          const oldRecord = oldIndex >= 0 ? TAX_CLOSINGS.splice(oldIndex, 1)[0] : null;
          const built = buildWithholdingClosing(v.whtKind, v.whtAuthority, v.date, v.whtAmount, v.whtBank, v.reason);
          if (built.error) { if (oldRecord) TAX_CLOSINGS.splice(oldIndex, 0, oldRecord); notify(built.error); return; }
          const id = editingId || nextClosingId();
          const record = {id, status: nextStatus, kind: 'withholding', nature: v.whtKind, authority: v.whtAuthority, effectiveDate: v.date, filedOn: v.date, amount: built.amount, bankAccount: v.whtBank, allocations: built.allocations, entry: built.entry, reason: v.reason, wasPosted: nextStatus === 'posted'};
          if (oldRecord) TAX_CLOSINGS.splice(oldIndex, 0, record); else TAX_CLOSINGS.push(record);
          if (nextStatus === 'pending') createApprovalRequest({docType: 'Withholding payment', docId: id, party: '', amount: built.amount, docModule: 'tax', docTab: 'adjustments'});
          taxAudit(action === 'approval' ? 'submit for approval' : 'submit', id, action === 'approval' ? 'Pending approval; no tax effect' : 'Posted; withholding paid');
          notify(action === 'approval' ? 'Withholding payment submitted for approval. No tax effect until approved.' : 'Withholding payment posted. The selected open withholding is paid; any remainder stays open.');
          goAdjustments();
          return;
        }
        if ((v.closeKind || closeKind.value) === 'sales-return') {
          if (!v.periodEnd) { notify('Choose the period-end date.'); return; }
          if (!v.filedOn) { notify('Choose the filed-on date.'); return; }
          if (settleNow.checked && !v.closeBank) { notify('Choose the bank or cash account for payment.'); return; }
          const oldIndex = editingId ? TAX_CLOSINGS.findIndex((r) => r.id === editingId) : -1;
          const oldRecord = oldIndex >= 0 ? TAX_CLOSINGS.splice(oldIndex, 1)[0] : null;
          const built = buildSalesClosing(v.closeAuthority, v.periodEnd, v.filedOn, v.closeReference, v.reason, settleNow.checked, v.closeBank);
          if (built.error) { if (oldRecord) TAX_CLOSINGS.splice(oldIndex, 0, oldRecord); notify(built.error); return; }
          const id = editingId || nextClosingId();
          const record = {id, status: nextStatus, kind: 'sales-return', authority: v.closeAuthority, effectiveDate: v.periodEnd, filedOn: v.filedOn, reference: v.closeReference, amount: Math.abs(built.net), net: built.net, amounts: built.amounts, allocations: built.allocations, entry: built.entry, finalEntry: built.finalEntry, settleNow: settleNow.checked, bankAccount: v.closeBank, reason: v.reason, wasPosted: nextStatus === 'posted'};
          if (oldRecord) TAX_CLOSINGS.splice(oldIndex, 0, record); else TAX_CLOSINGS.push(record);
          taxAudit(action === 'approval' ? 'submit for approval' : 'submit', id, action === 'approval' ? 'Pending approval; no tax effect' : 'Posted; sales tax closed');
          notify(action === 'approval' ? 'Sales tax closing submitted for approval. No tax effect until approved.' : settleNow.checked ? 'Sales tax closing posted and final balance paid.' : 'Sales tax closing posted; the net is in Final sales tax payable.');
          goAdjustments();
          return;
        }
        if ((v.closeKind || closeKind.value) === 'final-payment') {
          const oldIndex = editingId ? TAX_CLOSINGS.findIndex((r) => r.id === editingId) : -1;
          const oldRecord = oldIndex >= 0 ? TAX_CLOSINGS.splice(oldIndex, 1)[0] : null;
          const built = buildFinalSalesPayment(v.closeAuthority, v.periodEnd, v.closeAmount, v.closeBank);
          if (built.error) { if (oldRecord) TAX_CLOSINGS.splice(oldIndex, 0, oldRecord); notify(built.error); return; }
          const id = editingId || nextClosingId();
          const record = {id, status: nextStatus, kind: 'final-payment', authority: v.closeAuthority, effectiveDate: v.periodEnd, filedOn: v.periodEnd, amount: built.amount, bankAccount: v.closeBank, allocations: built.allocations, entry: built.entry, reason: v.reason, wasPosted: nextStatus === 'posted'};
          if (oldRecord) TAX_CLOSINGS.splice(oldIndex, 0, record); else TAX_CLOSINGS.push(record);
          taxAudit(action === 'approval' ? 'submit for approval' : 'submit', id, action === 'approval' ? 'Pending approval; no tax effect' : 'Posted; final sales paid');
          notify(action === 'approval' ? 'Final sales payment submitted for approval. No tax effect until approved.' : 'Final sales tax payment posted; the authority payable is reduced.');
          goAdjustments();
          return;
        }
        if (!v.filedOn) { notify('Choose the filed-on date.'); return; }
        const oldIndex = editingId ? TAX_CLOSINGS.findIndex((r) => r.id === editingId) : -1;
        const oldRecord = oldIndex >= 0 ? TAX_CLOSINGS.splice(oldIndex, 1)[0] : null;
        const built = buildIncomeTaxClosing(v.closeAuthority, v.periodEnd, v.closeAmount, v.closeTarget, v.reason, v.filedOn);
        if (built.error) { if (oldRecord) TAX_CLOSINGS.splice(oldIndex, 0, oldRecord); notify(built.error); return; }
        const id = editingId || nextClosingId();
        const record = {id, status: nextStatus, kind: 'income-tax', authority: v.closeAuthority, effectiveDate: v.periodEnd, filedOn: v.filedOn, reference: v.closeReference, amount: built.amount, targetAccount: v.closeTarget, allocations: built.allocations, entry: built.entry, reason: v.reason, wasPosted: nextStatus === 'posted'};
        if (oldRecord) TAX_CLOSINGS.splice(oldIndex, 0, record); else TAX_CLOSINGS.push(record);
        taxAudit(action === 'approval' ? 'submit for approval' : 'submit', id, action === 'approval' ? 'Pending approval; no tax effect' : 'Posted; advance income applied');
        notify(action === 'approval' ? 'Income tax closing submitted for approval. No tax effect until approved.' : 'Income tax closing posted; advance income tax is applied and the remainder carries forward.');
        goAdjustments();
      };
      const statusAction = (action) => {
        const record = currentRecord();
        if (!record) return;
        const status = statusOf(record);
        if (action === 'approve') {
          if (status !== 'pending') { notify('Only a pending tax entry can be approved.'); return; }
          record.status = 'posted';
          record.wasPosted = true;
          taxAudit('approve', record.id, 'Approved and posted');
          notify('Tax entry approved and posted.');
          goAdjustments();
          return;
        }
        if (action === 'reverse') {
          if (status !== 'posted' || !TAX_ADJUSTMENTS.includes(record)) { notify('Only a posted tax adjustment can be reversed.'); return; }
          const id = nextAdjustmentId();
          TAX_ADJUSTMENTS.push({...record, id, status: 'draft', date: todayISO(), period: todayISO().slice(0, 7), direction: record.direction === 'decrease' ? 'increase' : 'decrease', reason: `Reversal of ${record.id}`, reversalOf: record.id, entry: undefined, wasPosted: false});
          taxAudit('reverse draft', id, `Linked reversal of ${record.id}`);
          notify(`Created ${id} as a linked reversal draft of ${record.id}. Review and submit it.`);
          navigate({module: 'tax', tab: 'adjustments', mode: 'editor', form: 'entry', code: id});
          return;
        }
        if (action === 'cancel') {
          if (status === 'cancelled') { notify('This tax entry is already cancelled.'); return; }
          if (status === 'posted') { notify('Posted tax entries are immutable. Use Create reversing draft so the original and correction both remain.'); return; }
          if (status === 'pending') approvalRecordDecision(record.id, 'cancelled', 'Cancelled by the preparer before posting');
          record.status = 'cancelled';
          taxAudit('cancel', record.id, 'Cancelled before posting; no tax effect');
          notify('Tax entry cancelled before posting. No tax effect was created.');
          goAdjustments();
          return;
        }
        if (action === 'delete') {
          if (status !== 'cancelled') { notify('Cancel the draft before deleting it.'); return; }
          if (record.wasPosted) { notify('A posted tax entry is retained. Its reversing draft is the correction; it cannot be deleted.'); return; }
          record.deleted = true; record.deletedAt = BUSINESS_TODAY; record.deletedBy = 'A. Rehman'; record.deletionReason = 'Logical deletion after cancellation';
          taxAudit('delete', record.id, 'Removed from ordinary registers; original and audit retained');
          notify('Cancelled draft removed from ordinary registers; its identity and audit remain retained.');
          goAdjustments();
        }
      };
      const entryStatus = entryForm.dataset.entryStatus || 'new';
      if (!['new', 'draft'].includes(entryStatus)) entryForm.querySelectorAll('input:not([type="hidden"]),select,textarea').forEach((el) => { el.disabled = true; });
      entryForm.querySelector('[data-form-cancel]')?.addEventListener('click', goAdjustments);
      document.querySelector('[data-tax-entry-print]')?.addEventListener('click', () => {
        const record = currentRecord() || {};
        const values = entryForm ? Object.fromEntries(new FormData(entryForm)) : {};
        const lines = (record.entry || []).map((line) => ({description: `${line.account} ${line.description || ''}`, debit: Number(line.debit || 0) || undefined, credit: Number(line.credit || 0) || undefined}));
        const amount = Number(values.adjAmount || values.whtAmount || record.amount || record.net || 0);
        const snapshot = buildSimpleSnapshot({documentType: 'journal', documentId: record.id || values.editingId || 'NEW-TAX', documentNumber: record.id || values.editingId || 'New tax entry', state: record.status || values.entryStatus || 'draft', date: values.date || record.effectiveDate, party: values.adjParty || values.whtParty || 'Tax authority', reference: values.reference || '', lines: lines.length ? lines : [{description: `${values.entryType || record.kind || 'Tax entry'} · ${values.reason || record.reason || ''}`, amount}], totals: {debit: lines.reduce((sum, line) => sum + Number(line.debit || 0), 0), credit: lines.reduce((sum, line) => sum + Number(line.credit || 0), 0), amount}, notes: values.reason || record.reason || ''});
        openPrintDialog({snapshot, defaultAudience: 'internal', onNotify: notify});
      });
      document.querySelectorAll('[data-tax-entry-action]').forEach((b) => b.addEventListener('click', () => {
        const action = b.dataset.taxEntryAction;
        if (action === 'save') saveDraft();
        else if (action === 'submit' || action === 'approval') postEntry(action);
        else statusAction(action);
      }));
      entryForm.addEventListener('submit', (ev) => ev.preventDefault());
    }
    document.querySelector('[data-tax-closing-accounts]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(ev.target));
      Object.assign(TAX_CLOSING_ACCOUNTS, {finalPayable: v.finalPayable, finalReceivable: v.finalReceivable, incomeTaxPayable: v.incomeTaxPayable, incomeTaxExpense: v.incomeTaxExpense});
      TAX_DEFAULTS.finalSales = v.finalPayable;
      notify('Closing accounts saved for this session.');
      rerender();
    });
    document.querySelector('[data-tax-defaults]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(ev.target));
      const next = {...TAX_DEFAULTS};
      TAX_KINDS.forEach(([kind]) => {
        next[taxNatureMeta(kind).defaultKey] = v[kind];
        TAX_DEFAULT_AUTHORITIES[kind] = v[kind + 'Authority'] || '';
      });
      TAX_DEFAULTS = next;
      notify('Default tax accounts and authorities saved for this session.');
      rerender();
    });
    document.querySelector('[data-tax-calc]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(ev.target));
      TAX_AFTER_DISCOUNT = v.afterDiscount !== 'no';
      notify(TAX_AFTER_DISCOUNT ? 'Tax will be calculated after discounts.' : 'Tax will be calculated on the original amount.');
      rerender();
    });
    document.querySelector('[data-tax-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      if (!form.reportValidity()) return;
      const v = Object.fromEntries(new FormData(form));
      const editingCode = v.editingCode || '';
      const box = (n) => form.querySelector(`.ms[data-ms="${n}"]`);
      const groups = box('tax-groups') ? picked(box('tax-groups')) : [];
      const items = box('tax-items') ? picked(box('tax-items')) : [];
      const rate = Number(v.rate);
      if (!Number.isFinite(rate) || rate < 0 || rate > 100) { notify('Enter a tax rate from 0 to 100.'); return; }
      if (!String(v.name || '').trim()) { notify('Give the tax rule a name.'); return; }
      if (!v.from) { notify('Choose the date the rule takes effect.'); return; }
      if (v.to && v.to < v.from) { notify('The effective-to date cannot be before the effective-from date.'); return; }
      const scopeType = ['all', 'groups', 'items'].includes(v.scopeType) ? v.scopeType : 'all';
      if (scopeType === 'groups' && !groups.length) { notify('Choose at least one item group, or use All items.'); return; }
      if (scopeType === 'items' && !items.length) { notify('Choose at least one item, or use All items.'); return; }
      const code = editingCode || nextTaxRuleCode();
      const record = {code, name: v.name, kind: v.kind, rate, basis: 'exclusive', scopeType, groups: scopeType === 'groups' ? groups : [], group: scopeType === 'groups' ? (groups[0] || '') : '', items: scopeType === 'items' ? items : [], scope: scopeType, scopeValue: '', from: v.from, to: v.to || '', status: v.status || 'Active', override: v.override || 'yes', description: v.description || '', projects: box('tax-projects') ? picked(box('tax-projects')) : [], locations: box('tax-locations') ? picked(box('tax-locations')) : [], custom: readCustomFields(form, 'Tax rule', editingCode ? (TAX_RULES.find((r) => r.code === editingCode)?.custom || {}) : {})};
      const conflicts = taxRuleConflicts(record, editingCode);
      if (conflicts.length) {
        const message = ruleConflictMessage(conflicts);
        const conflictBox = form.querySelector('[data-tax-rule-conflict]');
        if (conflictBox) { conflictBox.hidden = false; conflictBox.innerHTML = `<div class="callout callout--error"><strong>Conflicting tax rule</strong><p>${e(message)}</p></div>`; }
        notify(message);
        return;
      }
      if (editingCode) {
        const target = TAX_RULES.find((r) => r.code === editingCode);
        if (target) Object.assign(target, record);
        notify('Tax rule updated for this session.');
      } else {
        TAX_RULES.push(record);
        TAX_RULE_SEQ++;
        notify(`Tax rule ${code} added for this session.`);
      }
      goRules();
    });
  }

  /* ------------------------------------------------------------ reports */
  const REPORT_TABS = [['ageing', 'Ageing'], ['trial', 'Trial balance'], ['profit', 'Profit & loss'], ['position', 'Financial position'], ['cashflow', 'Cash flow'], ['equity', 'Equity'], ['custom', 'Custom fields']];
  let CUSTOM_REPORT_FORM = '';
  const line = (label, value, cls = '') => `<div class="statement-line ${cls}"><span>${e(label)}</span><strong class="numeric">${value}</strong></div>`;

  function reportProfit() {
    const tb = rows();
    const income = tb.filter((a) => a.type === 'income');
    const expense = tb.filter((a) => a.type === 'expense');
    const amount = (a) => (a.type === 'income' ? round2(num(a.credit) - num(a.debit)) : round2(num(a.debit) - num(a.credit)));
    const totalIncome = round2(income.reduce((n, a) => n + amount(a), 0));
    const totalExpense = round2(expense.reduce((n, a) => n + amount(a), 0));
    const profit = round2(totalIncome - totalExpense);
    return `<section class="panel">
      <div class="panel-head"><h2>Profit or loss</h2><div class="related"><span class="badge">${e(range().from)} to ${e(range().to)}</span><button type="button" class="button" data-report-print="profit">Print</button></div></div>
      <div class="panel-body">
        <div class="section-title">Income</div>
        ${income.map((a) => line(`${a.code} · ${a.name}`, money(amount(a)))).join('') || line('No income accounts', money(0))}
        ${line('Total income', money(totalIncome), 'total')}
        <div class="section-title">Expenses</div>
        ${expense.map((a) => line(`${a.code} · ${a.name}`, money(amount(a)))).join('') || line('No expense accounts', money(0))}
        ${line('Total expenses', money(totalExpense), 'total')}
        ${line('Result for the period', money(profit), 'total')}
      </div>
      <div class="table-footer">Built from the same ledger as the trial balance, so the totals cannot disagree. No statutory presentation, comparative or tax computation is implied.</div>
    </section>`;
  }

  function reportPosition() {
    const tb = rows();
    const value = (a) => round2(num(a.closingDebit) - num(a.closingCredit));
    const assets = tb.filter((a) => a.type === 'asset');
    const liabilities = tb.filter((a) => a.type === 'liability');
    const equity = tb.filter((a) => a.type === 'equity');
    const st = statements(postedDocs(range().to), range(), accounts());
    const totalAssets = round2(assets.reduce((n, a) => n + value(a), 0));
    const totalLiabilities = round2(liabilities.reduce((n, a) => n - value(a), 0));
    const totalCapital = round2(equity.reduce((n, a) => n - value(a), 0));
    const accumulated = round2(num(st.accumulatedProfit));
    const totalEquity = round2(totalCapital + accumulated);
    const balanced = Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01;
    return `<section class="panel">
      <div class="panel-head"><h2>Financial position</h2><div class="related"><button type="button" class="button" data-report-print="position">Print</button></div></div>
      <div class="panel-body">
        <div class="section-title">Assets</div>
        ${assets.map((a) => line(`${a.code} · ${a.name}`, money(value(a)))).join('')}
        ${line('Total assets', money(totalAssets), 'total')}
        <div class="section-title">Liabilities</div>
        ${liabilities.map((a) => line(`${a.code} · ${a.name}`, money(-value(a)))).join('')}
        ${line('Total liabilities', money(totalLiabilities), 'total')}
        <div class="section-title">Equity</div>
        ${equity.map((a) => line(`${a.code} · ${a.name}`, money(-value(a)))).join('')}
        ${line('Accumulated result', money(accumulated))}
        ${line('Total equity', money(totalEquity), 'total')}
      </div>
      <div class="section-title">Control reconciliation</div>
      <div class="table-scroll"><table><thead><tr><th>Control</th><th class="numeric">Ledger</th><th class="numeric">Subledger</th><th class="numeric">Difference</th></tr></thead><tbody>${(() => { const r = coreReconciliation(range().to); return [['Receivables', r.receivables.control, r.receivables.expected, r.receivables.difference], ['Payables', r.payables.control, r.payables.expected, r.payables.difference], ['Inventory', r.inventory.ledger, r.inventory.subledger, r.inventory.difference], ['WIP', r.wip.ledger, r.wip.subledger, r.wip.difference], ['Assets', r.assets.ledger, r.assets.subledger, r.assets.difference]].map(([label, ledger, subledger, difference]) => `<tr><td>${e(label)}</td><td class="numeric">${money(ledger)}</td><td class="numeric">${money(subledger)}</td><td class="numeric"><span class="${difference === 0 ? 'positive' : 'negative'}">${money(difference)}</span></td></tr>`).join(''); })()}</tbody></table></div>
      <div class="table-footer">All history through ${e(range().to)}. Accumulated result is the income less expenses of every period, not just this one. Control reconciliation uses the same authoritative settlement, stock, WIP and asset evidence as the operational registers.</div>
    </section>`;
  }

  function cashFlowAccounts() {
    return accounts().filter((a) => ['cash', 'bank'].includes(a.subtype) || ['cash', 'bank'].includes(a.control));
  }
  function cashFlowClass(doc, cashSet) {
    const others = (doc.lines || []).filter((l) => !cashSet.has(l.account));
    if (!others.length) return 'transfer';
    if ((doc.source || '').toLowerCase().includes('asset')) return 'investing';
    if (others.some((l) => { const a = accounts().find((x) => x.code === l.account) || {}; return a.type === 'equity' || (a.group || '').toLowerCase().includes('capital'); })) return 'financing';
    if (others.some((l) => { const a = accounts().find((x) => x.code === l.account) || {}; return (a.group || '').toLowerCase().includes('fixed asset') || (a.group || '').toLowerCase().includes('accumulated depreciation'); })) return 'investing';
    return 'operating';
  }
  function reportCashflow() {
    const cashSet = new Set(cashFlowAccounts().map((a) => a.code));
    const docs = postedDocs(range().to).slice().sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    let opening = 0;
    const flows = {operating: 0, investing: 0, financing: 0};
    const bySource = new Map();
    let inflow = 0, outflow = 0;
    for (const d of docs) {
      const cashLines = (d.lines || []).filter((l) => cashSet.has(l.account));
      if (!cashLines.length) continue;
      const net = round2(cashLines.reduce((n, l) => n + num(l.debit) - num(l.credit), 0));
      if (d.date < range().from) { opening = round2(opening + net); continue; }
      if (d.date > range().to) continue;
      const cls = cashFlowClass(d, cashSet);
      if (cls !== 'transfer') {
        inflow = round2(inflow + cashLines.reduce((n, l) => n + num(l.debit), 0));
        outflow = round2(outflow + cashLines.reduce((n, l) => n + num(l.credit), 0));
        flows[cls] = round2(flows[cls] + net);
      }
      bySource.set(d.source, round2((bySource.get(d.source) || 0) + net));
    }
    const movement = round2(flows.operating + flows.investing + flows.financing), closing = round2(opening + movement);
    const accountsUsed = cashFlowAccounts().map((a) => `${a.code} ${a.name}`).join(' · ');
    return `<section class="panel">
      <div class="panel-head"><h2>Cash movement statement</h2><span class="badge">Direct, from configured cash and bank accounts</span></div>
      <div class="panel-body">
        ${line('Opening cash and bank', money(opening))}
        ${line('Operating activities', money(flows.operating))}
        ${line('Investing activities', money(flows.investing))}
        ${line('Financing activities', money(flows.financing))}
        ${line('Net movement', money(movement), 'total')}
        ${line('Closing cash and bank', money(closing), 'total')}
        <div class="section-title">Movement by document type</div>
        ${[...bySource.entries()].filter(([, value]) => Math.abs(value) > 0.005).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([source, value]) => line(source, money(value))).join('') || '<p class="form-note">No cash movement in this period.</p>'}
      </div>
      <div class="table-footer">Cash accounts come from the chart's cash and bank control accounts. Fixed assets are investing, equity is financing and everything else is operating; transfers between cash accounts cancel out. The indirect statement is not implemented.</div>
    </section>`;
  }

  function reportEquity() {
    const tb = rows();
    const value = (a) => round2(num(a.closingDebit) - num(a.closingCredit));
    const equity = tb.filter((a) => a.type === 'equity');
    const st = statements(postedDocs(range().to), range(), accounts());
    const capital = round2(equity.reduce((n, a) => n - value(a), 0));
    const accumulated = round2(num(st.accumulatedProfit));
    return `<section class="panel">
      <div class="panel-head"><h2>Equity</h2><span class="badge">${equity.length} accounts</span></div>
      <div class="panel-body">
        ${equity.map((a) => line(`${a.code} · ${a.name}`, money(-value(a)))).join('')}
        ${line('Capital introduced', money(capital), 'total')}
        ${line('Accumulated result', money(accumulated))}
        ${line('Total equity', money(capital + accumulated), 'total')}
      </div>
      <div class="table-footer">Capital and accumulated result only. Dividends, drawings and equity movements would need their own accounts before they can appear here.</div>
    </section>`;
  }

  function reportsView() {
    const current = REPORT_TABS.some(([k]) => k === REPORT_TAB) ? REPORT_TAB : 'ageing';
    const body = current === 'trial' ? (trialView ? trialView() : '') : current === 'profit' ? reportProfit() : current === 'position' ? reportPosition() : current === 'cashflow' ? reportCashflow() : current === 'equity' ? reportEquity() : ageing();
    return '';
  }

  function bindReports(rerender, navigate) {
    document.querySelectorAll('[data-report-print]').forEach((button) => button.addEventListener('click', () => {
      if (!accessCan('reports', button.dataset.reportPrint === 'position' ? 'position' : 'profit', 'view')) { notify('The current user cannot print this report.'); return; }
      const tb = rows();
      const kind = button.dataset.reportPrint;
      let columns; let reportRows; let title;
      if (kind === 'position') {
        title = 'Financial position';
        columns = [{label: 'Type'}, {label: 'Group'}, {label: 'Account'}, {label: 'Name'}, {label: 'Closing balance'}];
        reportRows = tb.filter((a) => ['asset', 'liability', 'equity'].includes(a.type)).map((a) => [a.type, a.group, a.code, a.name, round2(num(a.closingDebit) - num(a.closingCredit))]);
      } else {
        title = 'Profit or loss';
        columns = [{label: 'Type'}, {label: 'Group'}, {label: 'Account'}, {label: 'Name'}, {label: 'Period amount'}];
        reportRows = tb.filter((a) => ['income', 'expense'].includes(a.type)).map((a) => [a.type, a.group, a.code, a.name, a.type === 'income' ? round2(num(a.credit) - num(a.debit)) : round2(num(a.debit) - num(a.credit))]);
      }
      const snapshot = buildReportSnapshot({title, period: `${range().from} to ${range().to}`, columns, rows: reportRows, notes: kind === 'position' ? 'All history through the end date. Posted documents only.' : 'Income less expenses for the period. Posted documents only.'});
      openPrintDialog({snapshot, defaultAudience: 'internal', onNotify: notify, format: {...resolvePrintFormat('report'), name: `${title} · A4`, lineColumns: columns.map((c) => c.label), totals: []}});
    }));
    document.querySelectorAll('[data-report-open]').forEach((b) => b.addEventListener('click', () => { const parts = b.dataset.reportOpen.includes('/') ? b.dataset.reportOpen.split('/') : ['reports', b.dataset.reportOpen]; const module = parts[0] === 'taxes' ? 'tax' : parts[0]; navigate({module, tab: parts[1]}); }));
    document.querySelectorAll('[data-custom-report-form] select[name=form]').forEach((select) => select.addEventListener('change', () => { CUSTOM_REPORT_FORM = select.value; rerender(); }));
    document.querySelectorAll('[data-report-tab]').forEach((b) => b.addEventListener('click', () => {
      REPORT_TAB = b.dataset.reportTab;
      rerender();
    }));
    document.querySelectorAll('[data-rev-tab]').forEach((b) => b.addEventListener('click', () => {
      REV_TAB = b.dataset.revTab;
      rerender();
    }));
    document.querySelectorAll('[data-ageing-tab]').forEach((b) => b.addEventListener('click', () => {
      AGEING_TAB = b.dataset.ageingTab;
      AGEING_PARTY = '';
      rerender();
    }));
    document.querySelectorAll('[data-ageing-party]').forEach((row) => row.addEventListener('click', () => {
      AGEING_PARTY = row.dataset.ageingParty;
      rerender();
    }));
    document.querySelectorAll('[data-ageing-clear]').forEach((b) => b.addEventListener('click', () => {
      AGEING_PARTY = '';
      rerender();
    }));
    document.querySelectorAll('[data-ageing-refresh]').forEach((b) => b.addEventListener('click', () => {
      const input = document.querySelector('[data-ageing-filter] input[name="asof"]');
      AGEING_ASOF = input && input.value ? input.value : '';
      AGEING_PARTY = '';
      rerender();
    }));
    document.querySelectorAll('[data-ageing-print]').forEach((b) => b.addEventListener('click', () => {
      const kind = AGEING_TAB === 'ap' ? 'ap' : 'ar';
      const asOf = AGEING_ASOF || BUSINESS_TODAY;
      const summary = ageingSummary(kind, asOf);
      const columns = [{label: 'Party code'}, {label: 'Party name'}, {label: 'Current'}, {label: '1–30'}, {label: '31–60'}, {label: '61–90'}, {label: '90+'}, {label: 'Total'}];
      const rows = summary.parts.map((party) => [party.id || '—', party.name, party.buckets.Current || 0, party.buckets['1–30'] || 0, party.buckets['31–60'] || 0, party.buckets['61–90'] || 0, party.buckets['90+'] || 0, party.balance]);
      const snapshot = buildReportSnapshot({title: `${kind === 'ar' ? 'Receivables' : 'Payables'} ageing`, asAt: asOf, columns, rows, notes: `Open documents only, aged from due date as at ${asOf}. Control difference is reported separately and never distributed across parties.`});
      openPrintDialog({snapshot, defaultAudience: 'internal', onNotify: notify, format: {...resolvePrintFormat('report'), name: `${kind === 'ar' ? 'Receivables' : 'Payables'} ageing · A4`, lineColumns: columns.map((c) => c.label), totals: []}});
    }));
    document.querySelectorAll('[data-ageing-export]').forEach((b) => b.addEventListener('click', () => {
      const kind = AGEING_TAB === 'ap' ? 'ap' : 'ar';
      const summary = ageingSummary(kind, AGEING_ASOF || BUSINESS_TODAY);
      const cell = (v) => '"' + String(v ?? '').replaceAll('"', '""') + '"';
      const rows = [['Party code', 'Party name', 'Not due', '1-30 days', '31-60', '61-90', '91+', 'Total outstanding'], ...summary.parts.map((p) => [p.id, p.name, p.buckets.Current, p.buckets['1–30'], p.buckets['31–60'], p.buckets['61–90'], p.buckets['90+'], p.balance]), ['', 'Grand total', summary.out.Current, summary.out['1–30'], summary.out['31–60'], summary.out['61–90'], summary.out['90+'], summary.total]];
      const blob = new Blob([rows.map((r) => r.map(cell).join(',')).join('\r\n')], {type: 'text/csv'});
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'SA7EN-ageing-' + kind + '.csv'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }));
  }

  /* ------------------------------------------------------ period close */
  const CLOSE_STEPS = [
    ['tb', 'Trial balance agrees', 'Closing debits equal credits'],
    ['tax', 'Tax registers agree', 'Output and input tax against their control accounts'],
    ['ar', 'Party control schedules', 'Receivable and payable balances against the party ledgers'],
    ['bank', 'Bank and cash proof', 'Statement reconciliation is not built yet'],
    ['drafts', 'No unposted drafts', 'Drafts are visible in the journal register'],
    ['signoff', 'Named sign-off', 'The person who locks the period'],
  ];
  function closeView() {
    const tb = rows();
    const dr = round2(tb.reduce((n, a) => n + num(a.closingDebit), 0));
    const cr = round2(tb.reduce((n, a) => n + num(a.closingCredit), 0));
    const balanced = Math.abs(dr - cr) < 0.01;
    const kpi = (label, value, basis) => `<section class="stat"><span class="stat-label">${e(label)}</span><strong class="value numeric">${value}</strong><small>${e(basis)}</small></section>`;
    return `<div class="stats">
        ${kpi('Closing debit', money(dr), 'All heads')}
        ${kpi('Closing credit', money(cr), balanced ? 'Agrees' : 'Difference to investigate')}
        ${kpi('Period', 'Nov 2026', periodLocked('2026-11-30') ? 'Locked' : 'Open')}
      </div>
      <section class="panel">
        <div class="panel-head"><h2>Close checklist</h2><span class="badge ${balanced ? 'good' : 'warn'}">${balanced ? 'Trial balance agrees' : 'Trial balance differs'}</span></div>
        <div class="panel-body">
          <ul class="close-list">${CLOSE_STEPS.map(([id, title, detail]) => `<li><div><strong>${e(title)}</strong><small class="secondary">${e(detail)}</small></div><label class="check-inline"><input type="checkbox" data-close-step="${id}" ${id === 'tb' && balanced ? 'checked' : ''} ${periodLocked('2026-11-30') ? 'disabled' : ''}> Done</label></li>`).join('')}</ul>
        </div>
        <form class="panel-body form-grid" data-close-form>
          <label>Signed off by<input name="signoff" maxlength="60" placeholder="Name of the person closing" ${periodLocked('2026-11-30') ? 'disabled' : ''}></label>
          <label>Lock date<input name="lockdate" type="date" value="2026-11-30" ${periodLocked('2026-11-30') ? 'disabled' : ''}></label>
          <div class="related"><button class="button primary" data-close-lock ${periodLocked('2026-11-30') ? 'disabled' : ''}>${periodLocked('2026-11-30') ? 'Period locked' : 'Lock November 2026'}</button><button type="button" class="button" data-close-reopen ${periodLocked('2026-11-30') ? '' : 'disabled'}>Reopen for this session</button></div>
        </form>
        <div class="panel-body"><p class="form-note">Locking is a session state here. In the real build it writes an immutable close record, blocks posting into the period and requires the business administrator to reopen with a reason. Bank reconciliation is the one checklist line that cannot be ticked yet.</p></div>
      </section>`;
  }
  function bindClose(rerender, notify) {
    document.querySelector('[data-close-lock]')?.addEventListener('click', () => {
      if (!document.querySelector('[data-close-form]')?.reportValidity()) return;
      if (!document.querySelector('[data-close-step="signoff"]')?.checked) {
        document.querySelector('[data-close-step="signoff"]').checked = true;
        rerender();
        notify('Signed off. Lock the period now.');
        return;
      }
      lockPeriod('2026-11-01', '2026-11-30');
      notify('November 2026 locked for this session. Posting into it should now be refused.');
      rerender();
    });
    document.querySelector('[data-close-reopen]')?.addEventListener('click', () => {
      unlockPeriod('2026-11-01', '2026-11-30');
      notify('Period reopened for this session. A real reopen needs a reason and an administrator.');
      rerender();
    });
  }

  /* ----------------------------------------------------------- settings */
  const field = (label, value, hint = '', name = '') => `<label>${e(label)}<input ${name ? `name="${name}"` : ''} value="${e(value)}">${hint ? `<small class="secondary">${e(hint)}</small>` : ''}</label>`;
  /* -------------------------------------- settings master-data editors */
  function accountEditor(code) {
    const a = code ? (accounts().find((x) => x.code === code) || {}) : {};
    const v = (k, d = '') => (a[k] !== undefined ? a[k] : d);
    return `<section class="panel">
      <div class="panel-head"><h2>${a.code ? e(a.name) : 'New accounting head'}</h2><span class="badge">${a.code ? `Editing ${e(a.code)}` : 'Adds to the chart'}</span></div>
      <form data-settings-form="heads" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(a.code || '')}">
        <label>Code<input name="code" required pattern="[0-9]{6}" maxlength="6" minlength="6" value="${e(v('code'))}" ${a.code ? 'readonly' : ''} placeholder="501001"></label>
        <label>Name<input name="name" required maxlength="80" value="${e(v('name'))}" placeholder="Marketing expense"></label>
        <label>Accounting head<select name="type" class="inline-input">${['expense', 'income', 'asset', 'liability', 'equity'].map((t) => `<option value="${t}" ${v('type', 'expense') === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>Accounting group<select name="group" class="inline-input">${ACCOUNT_GROUPS.map((g) => `<option value="${e(g.name)}" ${g.name === (v('group') || (ACCOUNT_GROUPS.find((x) => x.class === v('type', 'expense')) || {}).name) ? 'selected' : ''}>${e((ACCOUNT_CLASSES.find(([k]) => k === g.class) || [g.class, g.class])[1])} · ${e(g.name)}</option>`).join('')}</select></label>
        <label>Control<select name="control" class="inline-input">${[['', 'Ordinary posting account'], ['receivable', 'Receivable control — customer on every line'], ['payable', 'Payable control — supplier on every line'], ['bank', 'Bank control — needs a bank sub-account'], ['cash', 'Cash control — needs a cash sub-account']].map(([k, l]) => `<option value="${k}" ${v('control') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="wide">Description<input name="description" maxlength="100" value="${e(v('description'))}" placeholder="What this head is used for"></label>
        <label>State<select name="status" class="inline-input"><option ${v('active', true) ? 'selected' : ''}>Active</option><option ${v('active', true) ? '' : 'selected'}>Archived</option></select></label>
        <div class="related"><button class="button primary">${a.code ? 'Save changes' : 'Add head'}</button><button type="button" class="button" data-settings-cancel>Cancel</button></div>
      </form>
      <div class="panel-body"><p class="form-note">The class decides where the head sits in the trial balance; the control flag decides whether every line needs a party. A new head is available in the chart, the journal picker and the reports immediately.</p></div>
    </section>`;
  }

  function projectEditorForm(code) {
    const p = code ? (PROJECTS.find((x) => x.code === code) || {}) : {};
    const v = (k, d = '') => (p[k] !== undefined ? p[k] : d);
    return `<section class="panel">
      <div class="panel-head"><h2>${p.code ? e(p.name) : 'New project'}</h2><span class="badge">${p.code ? `Editing ${e(p.code)}` : 'Data field'}</span></div>
      <form data-settings-form="project" data-form-def="Project" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(p.code || '')}">
        <label>Code<input name="code" required pattern="[A-Z0-9-]{2,20}" value="${e(v('code'))}" ${p.code ? 'readonly' : ''} placeholder="PRJ-NORTH"></label>
        <label>Name<input name="name" required maxlength="60" value="${e(v('name'))}" placeholder="North depot"></label>
        <label>Manager<input name="manager" maxlength="40" value="${e(v('manager'))}"></label>
        <label>State<select name="status" class="inline-input">${['active', 'on hold', 'closed'].map((x) => `<option value="${x}" ${v('status', 'active') === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label>Start date<input name="start" type="date" value="${e(v('start'))}"></label>
        <label>End date<input name="end" type="date" value="${e(v('end'))}"></label>
        <label>Budget<input name="budget" inputmode="decimal" value="${e(v('budget', '0.00'))}"></label>
        <label class="wide">Description<input name="description" maxlength="100" value="${e(v('description'))}"></label>
        ${customFieldInputs('Project', p)}
        <div class="related"><button class="button primary">${p.code ? 'Save changes' : 'Add project'}</button><button type="button" class="button" data-settings-cancel>Cancel</button></div>
      </form>
    </section>`;
  }

  function locationEditorForm(code) {
    const l = code ? (LOCATIONS.find((x) => x.code === code) || {}) : {};
    const v = (k, d = '') => (l[k] !== undefined ? l[k] : d);
    return `<section class="panel">
      <div class="panel-head"><h2>${l.code ? e(l.name) : 'New location'}</h2><span class="badge">${l.code ? `Editing ${e(l.code)}` : 'A branch is a kind'}</span></div>
      <form data-settings-form="location" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(l.code || '')}">
        <label>Code<input name="code" required pattern="[A-Z0-9-]{2,20}" value="${e(v('code'))}" ${l.code ? 'readonly' : ''} placeholder="BR-KHI-03"></label>
        <label>Name<input name="name" required maxlength="60" value="${e(v('name'))}" placeholder="Saddar branch"></label>
        <label>Kind<select name="kind" class="inline-input">${['branch', 'office', 'outlet', 'warehouse', 'site'].map((x) => `<option value="${x}" ${v('kind', 'branch') === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label>Address<input name="address" maxlength="80" value="${e(v('address'))}"></label>
        <label>Contact<input name="contact" maxlength="50" value="${e(v('contact'))}"></label>
        <label>Phone<input name="phone" maxlength="30" value="${e(v('phone'))}"></label>
        <label class="wide">Notes<input name="notes" maxlength="100" value="${e(v('notes'))}"></label>
        <div class="related"><button class="button primary">${l.code ? 'Save changes' : 'Add location'}</button><button type="button" class="button" data-settings-cancel>Cancel</button></div>
      </form>
    </section>`;
  }

  function groupEditor(kind, code) {
    const list = kind === 'party' ? PARTY_GROUPS : ITEM_GROUPS;
    const g = code ? (list.find((x) => x.code === code) || {}) : {};
    const v = (k, d = '') => (g[k] !== undefined ? g[k] : d);
    return `<section class="panel">
      <div class="panel-head"><h2>${g.code ? e(g.name) : kind === 'party' ? 'New party group' : 'New item group'}</h2><span class="badge">${g.code ? `Editing ${e(g.code)}` : 'Group'}</span></div>
      <form data-settings-form="${kind === 'party' ? 'partygroups' : 'itemgroups'}" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(g.code || '')}">
        <label>Code<input name="code" required pattern="[A-Z0-9-]{2,20}" value="${e(v('code'))}" ${g.code ? 'readonly' : ''} placeholder="RET"></label>
        <label>Name<input name="name" required maxlength="50" value="${e(v('name'))}" placeholder="Retail"></label>
        ${kind === 'party' ? `<label>Applies to<select name="kind" class="inline-input">${[['customer', 'Customers'], ['supplier', 'Suppliers'], ['both', 'Both']].map(([k, l]) => `<option value="${k}" ${v('kind', 'both') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
        <label class="wide">Description<input name="description" maxlength="100" value="${e(v('description'))}"></label>
        <div class="related"><button class="button primary">${g.code ? 'Save changes' : 'Add group'}</button><button type="button" class="button" data-settings-cancel>Cancel</button></div>
      </form>
    </section>`;
  }

  function accountGroupsView() {
    const groups = ACCOUNT_GROUPS.slice().sort((a, b) => a.class.localeCompare(b.class) || a.code.localeCompare(b.code));
    const groupCustom = customFieldColumns('Account group');
    const classLabel = (c) => (ACCOUNT_CLASSES.find(([k]) => k === c) || [c, c])[1];
    return `<section class="panel">
      <div class="panel-head"><h2>Accounting groups</h2><div class="related"><span class="badge">${groups.length} groups</span><button class="button" data-ac="new-group-page">New group</button></div></div>
      <div class="table-scroll"><table><thead><tr><th>Class</th><th>Group no</th><th>Name</th><th>Description</th><th class="numeric">Accounts</th><th>Status</th>${groupCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}<th></th></tr></thead>
      <tbody>${groups.map((g) => `<tr class="row-link" data-ac="open-group" data-value="${e(g.id)}"><td>${e(classLabel(g.class))}</td><td class="mono">${e(g.code)}</td><td>${e(g.name)}</td><td>${e(g.description || '')}</td><td class="numeric">${accounts().filter((a) => accountGroupFor(a) === g.name).length}</td><td>${badge(g.active ? 'Active' : 'Archived', g.active ? 'good' : 'warn')}</td>${groupCustom.map(({field}) => `<td>${customFieldCell(g, field)}</td>`).join('')}<td class="row-go">›</td></tr>`).join('')}</tbody></table></div>
      <div class="table-footer">Accounting heads are only Assets, Liabilities, Equity, Income and Expenses. Every account belongs to one group inside its class; the group number becomes the middle segment of the six-digit account code.</div>
    </section>`;
  }
  function accountGroupEditor(code) {
    const g = code ? ACCOUNT_GROUPS.find((x) => x.id === code) : null;
    const cls = g ? g.class : 'asset';
    const v = (k, d = '') => (g && g[k] !== undefined ? g[k] : d);
    return `<section class="panel">
      <div class="panel-head"><h2>${g ? e(g.name) : 'New accounting group'}</h2><span class="badge">${g ? 'Editing ' + e(g.class) + ' ' + e(g.code) : 'Next number by class'}</span></div>
      <form data-group-form data-form-def="Account group" class="panel-body form-grid">
        <input type="hidden" name="editingId" value="${e(g ? g.id : '')}">
        <label>Accounting head<select name="class" class="inline-input">${ACCOUNT_CLASSES.map(([k, l]) => `<option value="${k}" ${k === cls ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label>Group no<input name="code" readonly value="${e(g ? g.code : nextGroupCode('asset'))}"></label>
        <label>Name<input name="name" required maxlength="60" value="${e(v('name'))}" placeholder="Fixed assets"></label>
        <label>Status<select name="status" class="inline-input"><option ${v('active', true) ? 'selected' : ''}>Active</option><option ${v('active', true) ? '' : 'selected'}>Archived</option></select></label>
        <label class="wide">Description<input name="description" maxlength="120" value="${e(v('description'))}"></label>
        ${customFieldInputs('Account group', g || {})}
        <div class="related"><button class="button primary">${g ? 'Save changes' : 'Add group'}</button><button type="button" class="button" data-group-cancel>Cancel</button></div>
      </form>
      <div class="panel-body"><p class="form-note">The group number is assigned in sequence inside the accounting head and is never reused. The six-digit account code will be head + group number + account number.</p></div>
    </section>`;
  }
  function bindAccountGroups(rerender, notify, navigate) {
    const form = document.querySelector('[data-group-form]');
    form?.querySelector('[data-group-cancel]')?.addEventListener('click', () => navigate({module: 'accounting', tab: 'coa'}));
    form?.querySelector('[name="class"]')?.addEventListener('change', (ev) => {
      form.querySelector('[name="code"]').value = nextGroupCode(ev.target.value);
    });
    form?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!form.reportValidity()) return;
      const v = Object.fromEntries(new FormData(form));
      const editing = v.editingId || '';
      if (editing) {
        const target = ACCOUNT_GROUPS.find((g) => g.id === editing);
        if (target) Object.assign(target, {name: v.name, description: v.description || '', active: v.status === 'Active', custom: readCustomFields(form, 'Account group', target.custom || {})});
        notify('Accounting group updated for this session.');
      } else {
        const code = nextGroupCode(v.class);
        ACCOUNT_GROUPS.push({id: v.class + '-' + code, class: v.class, code, name: v.name, description: v.description || '', active: v.status === 'Active', custom: readCustomFields(form, 'Account group', {})});
        notify('Accounting group added for this session.');
      }
      navigate({module: 'accounting', tab: 'coa'});
    });
  }
  function chartAccountEditor(code) {
    const a = code ? (accounts().find((x) => x.code === code) || {}) : {};
    const v = (k, d = '') => (a[k] !== undefined ? a[k] : d);
    return `<section class="panel">
      <div class="panel-head"><h2>${a.code ? e(a.name) : 'New account'}</h2><span class="badge">${a.code ? `Editing ${e(a.code)}` : 'Adds to the chart'}</span></div>
      <form data-chart-form data-form-def="Chart account" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(a.code || '')}">
        <label>Code<input name="code" required pattern="[0-9]{6}" maxlength="6" minlength="6" value="${e(v('code'))}" ${a.code ? 'readonly' : ''} placeholder="501001"></label>
        <label>Name<input name="name" required maxlength="80" value="${e(v('name'))}" placeholder="Marketing expense"></label>
        <label>Accounting head<select name="type" class="inline-input">${['expense', 'income', 'asset', 'liability', 'equity'].map((t) => `<option value="${t}" ${v('type', 'expense') === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>Accounting group<select name="group" class="inline-input">${ACCOUNT_GROUPS.map((g) => `<option value="${e(g.name)}" ${g.name === (v('group') || (ACCOUNT_GROUPS.find((x) => x.class === v('type', 'expense')) || {}).name) ? 'selected' : ''}>${e((ACCOUNT_CLASSES.find(([k]) => k === g.class) || [g.class, g.class])[1])} · ${e(g.name)}</option>`).join('')}</select></label>
        <label>Control<select name="control" class="inline-input">${[['', 'Ordinary posting account'], ['receivable', 'Receivable control — customer on every line'], ['payable', 'Payable control — supplier on every line'], ['bank', 'Bank control — needs a bank sub-account'], ['cash', 'Cash control — needs a cash sub-account']].map(([k, l]) => `<option value="${k}" ${v('control') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label>Subtype<select name="subtype" class="inline-input"><option value="" ${v('subtype') === '' ? 'selected' : ''}>Ordinary</option><option value="tax" ${v('subtype') === 'tax' ? 'selected' : ''}>Tax account</option><option value="control" ${v('subtype') === 'control' ? 'selected' : ''}>Control account</option><option value="bank" ${v('subtype') === 'bank' ? 'selected' : ''}>Bank account</option><option value="cash" ${v('subtype') === 'cash' ? 'selected' : ''}>Cash account</option><option value="advance" ${v('subtype') === 'advance' ? 'selected' : ''}>Advance account</option></select></label>
        <label class="wide">Description<input name="description" maxlength="100" value="${e(v('description'))}" placeholder="What this account is used for"></label>
        <label>State<select name="status" class="inline-input"><option ${v('active', true) ? 'selected' : ''}>Active</option><option ${v('active', true) ? '' : 'selected'}>Archived</option></select></label>
        ${customFieldInputs('Chart account', a)}
        <div class="related"><button class="button primary">${a.code ? 'Save changes' : 'Add account'}</button><button type="button" class="button" data-chart-cancel>Cancel</button></div>
      </form>
      <div class="panel-body"><p class="form-note">The class decides the trial balance section; the control flag decides whether every line needs a party or sub-account. A new account is available in the journal picker immediately.</p></div>
    </section>`;
  }

  function bindChartAccount(rerender, notify, navigate) {
    const back = () => navigate({module: 'accounting', tab: 'coa'});
    document.querySelector('[data-chart-cancel]')?.addEventListener('click', back);
    document.querySelector('[data-chart-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      if (!form.reportValidity()) return;
      const v = Object.fromEntries(new FormData(form));
      const editing = v.editingCode || '';
      if (!editing && accounts().some((a) => a.code === v.code)) { notify('That account code already exists.'); return; }
      const chosenGroup = ACCOUNT_GROUPS.find((g) => g.name === v.group);
      if (chosenGroup && chosenGroup.class !== v.type) { notify('Choose an accounting group inside the selected accounting head.'); return; }
      const group = v.group || {asset: 'Other assets', liability: 'Loans and other', equity: 'Capital and reserves', income: 'Other income', expense: 'Operating expenses'}[v.type];
      const record = {code: v.code, name: v.name, type: v.type, group, control: v.control || '', subtype: v.subtype || '', description: v.description || '', currency: 'PKR', active: v.status === 'Active', custom: readCustomFields(form, 'Chart account', editing ? (accounts().find((a) => a.code === editing)?.custom || {}) : {})};
      if (editing) { const target = accounts().find((a) => a.code === editing); if (target) Object.assign(target, record); notify('Account updated for this session.'); }
      else { accounts().push(record); notify('Account added for this session.'); }
      back();
    });
  }

  function centreEditorForm(code) {
    const c = code ? (COST_CENTRES.find((x) => x.code === code) || {}) : {};
    const v = (k, d = '') => (c[k] !== undefined ? c[k] : d);
    return `<section class="panel">
      <div class="panel-head"><h2>${c.code ? e(c.name) : 'New cost centre'}</h2><span class="badge">${c.code ? `Editing ${e(c.code)}` : 'Data field'}</span></div>
      <form data-settings-form="centre" class="panel-body form-grid">
        <input type="hidden" name="editingCode" value="${e(c.code || '')}">
        <label>Code<input name="code" required pattern="[A-Z0-9-]{2,20}" value="${e(v('code'))}" ${c.code ? 'readonly' : ''} placeholder="CC-ADM"></label>
        <label>Name<input name="name" required maxlength="50" value="${e(v('name'))}" placeholder="Administration"></label>
        <label>State<select name="status" class="inline-input"><option ${v('archived') ? '' : 'selected'}>Active</option><option ${v('archived') ? 'selected' : ''}>Archived</option></select></label>
        <label class="wide">Description<input name="description" maxlength="100" value="${e(v('description'))}"></label>
        <div class="related"><button class="button primary">${c.code ? 'Save changes' : 'Add cost centre'}</button><button type="button" class="button" data-settings-cancel>Cancel</button></div>
      </form>
    </section>`;
  }

  function printTemplatePreview(t, sample = null) {
    const fields = new Set(t.fields || []);
    const docNo = sample?.id || 'DEMO-2026-001';
    const docDate = sample?.date || '30 Nov 2026';
    const partyName = sample?.party || 'Atlas Studio';
    const dueDate = sample?.due || '30 Dec 2026';
    const net = Number(sample?.net || 15000); const tax = Number(sample?.tax || 1500); const gross = Number(sample?.gross || 16500);
    const lineRows = sample?.lines?.length ? sample.lines.slice(0, 6).map((l) => ({description: l.description || l.item || 'Line item', qty: l.qty || 1, price: Number(l.price || 0), amount: round2(Number(l.qty || 1) * Number(l.price || 0))})) : [{description: 'Professional services', qty: 1, price: 10000, amount: 10000}, {description: 'Support retainer', qty: 1, price: 5000, amount: 5000}];
    const narrow = (t.paper || t.size) === '80 mm';
    return `<div class="print-template-preview ${narrow ? 'receipt' : ''}" style="max-width:${narrow ? '320px' : '720px'}">
      <header><div class="preview-identity">${t.logo ? '<span class="preview-logo">SA7EN</span>' : ''}<strong>${e(t.header || SETTINGS_STATE.company.legalName || 'Business')}</strong><small>${e(SETTINGS_STATE.company.address || '')} · ${e(SETTINGS_STATE.company.phone || '')}</small></div><div><h3>${e(t.document)}</h3><small>${t.audience === 'Internal' ? 'Internal voucher' : 'Party copy'}</small></div></header>
      <div class="preview-facts">${fields.has('Document number') ? `<span>No. ${e(docNo)}</span>` : ''}${fields.has('Date') ? `<span>Date ${e(docDate)}</span>` : ''}${fields.has('Party') ? `<span>${e(partyName)}</span>` : ''}${fields.has('Reference') ? '<span>Ref. DEMO-REF</span>' : ''}${fields.has('Due date') ? `<span>Due ${e(dueDate)}</span>` : ''}</div>
      <table><thead><tr><th>Description</th><th class="numeric">Qty</th><th class="numeric">Rate</th><th class="numeric">Amount</th></tr></thead><tbody>${lineRows.map((l) => `<tr><td>${e(l.description)}</td><td class="numeric">${e(l.qty)}</td><td class="numeric">${money(l.price)}</td><td class="numeric">${money(l.amount)}</td></tr>`).join('')}</tbody>${fields.has('Totals') ? `<tfoot><tr><td colspan="3">Net</td><td class="numeric">${money(net)}</td></tr><tr><td colspan="3">Tax</td><td class="numeric">${money(tax)}</td></tr><tr><td colspan="3"><strong>Total</strong></td><td class="numeric"><strong>${money(gross)}</strong></td></tr></tfoot>` : ''}</table>
      ${fields.has('Bank details') ? '<p class="preview-note">Bank: Standard Bank — current 0123456789</p>' : ''}${fields.has('Terms') ? '<p class="preview-note">Payment terms 30 days. Please quote the document number.</p>' : ''}
      <footer><span>${e(t.footer || SETTINGS_STATE.company.legalName || 'Business')}</span>${fields.has('Page number') ? '<span>Page 1 of 1</span>' : ''}</footer>
      <div class="preview-status">${t.qr ? 'QR only after a real authority acknowledgement; simulation has no official QR.' : 'No authority QR or official reference in this preview.'}</div>
    </div>`;
  }
  function printTemplateEditor(code) {
    const t = code ? PRINT_TEMPLATES.find((x) => x.name === code) : null;
    if (code && !t) return `<section class="panel"><div class="panel-body"><p>Template not found.</p><div class="related"><button class="button" data-print-designer-back>Back to templates</button></div></div></section>`;
    const d = t || {document: PRINT_DOCUMENTS[0], name: '', audience: 'Party', paper: 'A4', orientation: 'Portrait', margin: 12, copies: 1, logo: true, qr: false, header: SETTINGS_STATE.company.legalName || 'Northstar Trading (Pvt) Ltd', footer: SETTINGS_STATE.company.legalName || 'Northstar Trading (Pvt) Ltd', fields: ['Document number', 'Date', 'Party', 'Lines', 'Totals', 'Terms'], version: 1, status: 'Draft', defaultFor: ''};
    const fieldChoices = ['Document number', 'Date', 'Party', 'Reference', 'Due date', 'Lines', 'Totals', 'Page number', 'Bank details', 'Terms'];
    return `<section class="panel"><div class="panel-head"><h2>${t ? e(t.name) : 'New print template'}</h2><div class="related">${t ? badge('Version ' + (t.version || 1)) : ''}${t ? badge(t.status || 'Active', t.status === 'Archived' ? 'warn' : 'good') : ''}<button type="button" class="icon-button" data-print-preview-print aria-label="Print preview">${icon('printer')}</button></div></div>
      <form data-print-template-form class="panel-body form-grid">
        <input type="hidden" name="editingName" value="${e(t ? t.name : '')}">
        <input type="hidden" name="version" value="${e(t ? t.version || 1 : 1)}">
        <label>Template name<input name="name" required maxlength="50" value="${e(d.name)}" placeholder="A4 invoice"></label>
        <label>Document type<select name="document" class="inline-input">${PRINT_DOCUMENTS.map((doc) => `<option ${doc === d.document ? 'selected' : ''}>${e(doc)}</option>`).join('')}</select></label>
        <label>Audience<select name="audience" class="inline-input"><option ${d.audience === 'Party' ? 'selected' : ''}>Party</option><option ${d.audience === 'Internal' ? 'selected' : ''}>Internal</option></select></label>
        <label>Paper<select name="paper" class="inline-input"><option ${d.paper === 'A4' ? 'selected' : ''}>A4</option><option ${d.paper === 'A5' ? 'selected' : ''}>A5</option><option ${d.paper === '80 mm' ? 'selected' : ''}>80 mm</option></select></label>
        <label>Orientation<select name="orientation" class="inline-input"><option ${d.orientation !== 'Landscape' ? 'selected' : ''}>Portrait</option><option ${d.orientation === 'Landscape' ? 'selected' : ''}>Landscape</option></select></label>
        <label>Margin (mm)<input name="margin" type="number" min="0" max="30" value="${e(d.margin)}"></label>
        <label>Copies<input name="copies" type="number" min="1" max="5" value="${e(d.copies)}"></label>
        <label>Status<select name="status" class="inline-input"><option ${d.status !== 'Archived' ? 'selected' : ''}>Active</option><option ${d.status === 'Archived' ? 'selected' : ''}>Archived</option></select></label>
        <label>Show logo<select name="logo" class="inline-input"><option value="yes" ${d.logo ? 'selected' : ''}>Yes</option><option value="no" ${d.logo ? '' : 'selected'}>No</option></select></label>
        <label>QR<select name="qr" class="inline-input"><option value="no" ${d.qr ? '' : 'selected'}>No</option><option value="yes" ${d.qr ? 'selected' : ''}>After real acknowledgement</option></select></label>
        <label>Preview record<select name="sample" class="inline-input">${invoiceRows('sales').slice(0, 40).map((r) => `<option value="${e(r.id)}">${e(r.id)} · ${e(r.party)}</option>`).join('') || '<option value="">No posted invoice</option>'}</select></label>
        <label class="wide">Header / letterhead<input name="header" maxlength="120" value="${e(d.header || '')}"></label>
        <label class="wide">Footer<input name="footer" maxlength="120" value="${e(d.footer || '')}"></label>
        <div class="wide"><div class="section-title">Visible fields</div><div class="form-grid">${fieldChoices.map((field) => `<label class="check-inline"><input type="checkbox" name="fields" value="${field}" ${(d.fields || []).includes(field) ? 'checked' : ''}> ${field}</label>`).join('')}</div></div>
        <label class="check-inline wide"><input type="checkbox" name="isDefault" value="yes" ${d.defaultFor === d.document ? 'checked' : ''}> Default template for this document type</label>
        <div class="related"><button class="button primary">${t ? 'Save template version' : 'Create template'}</button>${t ? '<button type="button" class="button" data-print-duplicate>Duplicate as custom</button><button type="button" class="button" data-print-archive>Archive</button>' : ''}<button type="button" class="button" data-print-designer-back>Back to templates</button></div>
        <p class="form-note wide">Saving an existing template creates a new version and retains prior versions in the backend contract. Standard formats stay available; duplicate creates a custom version. Official QR/reference is never fabricated.</p>
      </form>
      <div class="panel-body"><div class="section-title">Live preview</div><div data-print-preview>${printTemplatePreview(d, invoiceRows('sales')[0] || null)}</div></div>
      <div class="panel-body"><div class="section-title">Version history</div><div class="table-scroll"><table><thead><tr><th class="numeric">Version</th><th>Saved</th><th>Status</th><th>Change</th></tr></thead><tbody>${(t?.versions || []).slice().reverse().map((ver) => `<tr><td class="numeric">${ver.version}</td><td>${e(ver.at)}</td><td>${badge(ver.status || 'Active', ver.status === 'Archived' ? 'warn' : 'good')}</td><td class="secondary">${e(ver.summary || 'Saved template version')}</td></tr>`).join('') || '<tr><td colspan="4">Version 1 will be created when this template is saved.</td></tr>'}</tbody></table></div><p class="form-note">Historical documents retain the template version used when they were printed. This fixture keeps version metadata in the session; the backend must retain the full immutable body and output evidence.</p></div>
    </section>`;
  }
  function readPrintTemplate(form) {
    const v = Object.fromEntries(new FormData(form));
    return {...v, margin: Number(v.margin) || 0, copies: Number(v.copies) || 1, version: Number(v.version) || 1, logo: v.logo === 'yes', qr: v.qr === 'yes', fields: [...form.querySelectorAll('input[name=fields]:checked')].map((x) => x.value), defaultFor: v.isDefault === 'yes' ? v.document : ''};
  }
  function settingsEditor(form, code) {
    if (form === 'print-template') return printTemplateEditor(code);
    if (form === 'comm-template') return templateEditor(code);
    if (form === 'comm-consent') return consentEditor();
    if (form === 'heads') return accountEditor(code);
    if (form === 'project') return projectEditorForm(code);
    if (form === 'location') return locationEditorForm(code);
    if (form === 'partygroups') return groupEditor('party', code);
    if (form === 'itemgroups') return groupEditor('item', code);
    if (form === 'centre') return centreEditorForm(code);
    return `<section class="panel"><div class="panel-head"><h2>Unknown form</h2></div><div class="panel-body"><p class="form-note">This settings form does not exist.</p></div></section>`;
  }

  function bindSettingsEditors(rerender, notify, navigate) {
    const printForm = document.querySelector('[data-print-template-form]');
    if (printForm) {
      const backToPrint = () => navigate({module: 'settings', tab: 'print'});
      const refresh = () => { const box = document.querySelector('[data-print-preview]'); if (box) box.innerHTML = printTemplatePreview(readPrintTemplate(printForm), invoiceRows('sales').find((r) => r.id === printForm.elements.sample?.value) || invoiceRows('sales')[0] || null); };
      printForm.addEventListener('input', refresh);
      printForm.addEventListener('change', refresh);
      document.querySelector('[data-print-designer-back]')?.addEventListener('click', backToPrint);
      document.querySelector('[data-print-preview-print]')?.addEventListener('click', () => { const preview = document.querySelector('[data-print-preview]'); if (!preview || !preview.innerHTML.trim()) { notify('The print preview is empty.'); return; } printStandaloneHtml(preview.innerHTML, {title: printForm.elements.name?.value || 'Print preview'}); });
      printForm.addEventListener('submit', (ev) => {
        ev.preventDefault();
        if (!printForm.reportValidity()) return;
        const v = readPrintTemplate(printForm);
        if (!v.name || !v.document) { notify('Template name and document type are required.'); return; }
        const editing = v.editingName || '';
        if (PRINT_TEMPLATES.some((t) => t.name === v.name && t.name !== editing)) { notify('That template name already exists.'); return; }
        if (v.defaultFor) PRINT_TEMPLATES.forEach((t) => { if (t.document === v.document && t.name !== editing) t.defaultFor = ''; });
        const nextVersion = editing ? (Number(v.version) || 1) + 1 : 1;
        const rec = {document: v.document, name: v.name, audience: v.audience, paper: v.paper, size: v.paper, orientation: v.orientation, margin: v.margin, copies: v.copies, logo: v.logo, qr: v.qr, header: v.header, footer: v.footer, fields: v.fields, version: nextVersion, status: v.status || 'Active', defaultFor: v.defaultFor, updated: BUSINESS_TODAY};
        const existing = PRINT_TEMPLATES.find((t) => t.name === editing);
        if (existing) {
          const versions = existing.versions || [{version: existing.version || 1, at: existing.updated || BUSINESS_TODAY, status: existing.status || 'Active', summary: 'Initial template'}];
          Object.assign(existing, rec, {versions: [...versions, {version: nextVersion, at: BUSINESS_TODAY, status: v.status || 'Active', summary: `Saved by ${currentUser().name}`}]});
        } else {
          PRINT_TEMPLATES.push({...rec, versions: [{version: 1, at: BUSINESS_TODAY, status: v.status || 'Active', summary: `Created by ${currentUser().name}`}]});
        }
        syncTemplateToEngine({...rec, versions: undefined}, {summary: existing ? 'Designer version saved' : 'Designer template created'});
        notify(existing ? 'Template saved as a new version.' : 'Template created.');
        navigate({module: 'settings', tab: 'print'});
      });
      document.querySelector('[data-print-duplicate]')?.addEventListener('click', () => {
        const src = PRINT_TEMPLATES.find((t) => t.name === printForm.querySelector('[name=editingName]').value);
        if (!src) return;
        let name = src.name + ' copy'; let n = 2;
        while (PRINT_TEMPLATES.some((t) => t.name === name)) name = src.name + ' copy ' + n++;
        const copy = {...src, name, version: 1, status: 'Active', defaultFor: '', updated: BUSINESS_TODAY, versions: [{version: 1, at: BUSINESS_TODAY, status: 'Active', summary: `Duplicated from ${src.name}`}]};
        PRINT_TEMPLATES.push(copy);
        syncTemplateToEngine(copy, {create: true, summary: `Duplicated from ${src.name}`});
        notify(`Custom template ${name} created.`);
        navigate({module: 'settings', tab: 'print', mode: 'editor', form: 'print-template', code: name});
      });
      document.querySelector('[data-print-archive]')?.addEventListener('click', () => {
        const src = PRINT_TEMPLATES.find((t) => t.name === printForm.querySelector('[name=editingName]').value);
        if (!src) return;
        src.status = 'Archived'; src.defaultFor = ''; syncTemplateToEngine(src, {summary: 'Designer format archived'}); notify('Template archived. Historical output references remain.');
        backToPrint();
      });
      return;
    }
    const back = () => navigate({module: 'settings', tab: 'accounting'});
    document.querySelector('[data-settings-cancel]')?.addEventListener('click', back);
    document.querySelectorAll('[data-settings-form]').forEach((form) => form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!form.reportValidity()) return;
      const kind = form.dataset.settingsForm;
      const v = Object.fromEntries(new FormData(form));
      const editing = v.editingCode || '';
      if (kind === 'heads') {
        if (!editing && accounts().some((a) => a.code === v.code)) { notify('That head code already exists.'); return; }
        const record = {code: v.code, name: v.name, type: v.type, group: v.group || 'Assets', control: v.control || '', description: v.description || '', currency: 'PKR', active: v.status === 'Active'};
        if (editing) { const target = accounts().find((a) => a.code === editing); if (target) Object.assign(target, record); notify('Accounting head updated for this session.'); }
        else { accounts().push(record); notify('Accounting head added. It is available in the chart and the journal picker.'); }
        SETUP_TAB = 'heads';
      } else if (kind === 'project') {
        if (!editing && PROJECTS.some((p) => p.code === v.code)) { notify('That project code already exists.'); return; }
        const record = {code: v.code, name: v.name, manager: v.manager || '', status: v.status, start: v.start || '', end: v.end || '', budget: round2(Number(v.budget) || 0), description: v.description || '', custom: readCustomFields(form, 'Project', editing ? (PROJECTS.find((x) => x.code === editing)?.custom || {}) : {})};
        if (editing) { Object.assign(PROJECTS.find((p) => p.code === editing), record); notify('Project updated for this session.'); }
        else { PROJECTS.push({...record, accounts: []}); notify('Project added for this session.'); }
        SETUP_TAB = 'projects';
      } else if (kind === 'location') {
        if (!editing && LOCATIONS.some((l) => l.code === v.code)) { notify('That location code already exists.'); return; }
        const record = {code: v.code, name: v.name, kind: v.kind, address: v.address || '', contact: v.contact || '', phone: v.phone || '', notes: v.notes || ''};
        if (editing) { Object.assign(LOCATIONS.find((l) => l.code === editing), record); notify('Location updated for this session.'); }
        else { LOCATIONS.push(record); notify('Location added for this session.'); }
        SETUP_TAB = 'locations';
      } else if (kind === 'centre') {
        if (!editing && COST_CENTRES.some((c) => c.code === v.code)) { notify('That cost centre code already exists.'); return; }
        const record = {code: v.code, name: v.name, description: v.description || '', archived: v.status === 'Archived'};
        if (editing) { Object.assign(COST_CENTRES.find((c) => c.code === editing), record); notify('Cost centre updated for this session.'); }
        else { COST_CENTRES.push(record); notify('Cost centre added for this session.'); }
        SETUP_TAB = 'centres';
      } else if (kind === 'partygroups' || kind === 'itemgroups') {
        const list = kind === 'partygroups' ? PARTY_GROUPS : ITEM_GROUPS;
        if (!editing && list.some((g) => g.code === v.code)) { notify('That group code already exists.'); return; }
        const record = {code: v.code, name: v.name, description: v.description || ''};
        if (kind === 'partygroups') record.kind = v.kind || 'both';
        if (editing) { Object.assign(list.find((g) => g.code === editing), record); notify('Group updated for this session.'); }
        else { list.push(record); notify('Group added for this session.'); }
        SETUP_TAB = kind === 'partygroups' ? 'partygroups' : 'itemgroups';
      }
      try { sessionStorage.setItem('sa7en:settings-tab', SETUP_TAB); } catch {}
      back();
    }));
  }

  function settingsOverview() {
    const canSales = accessCan('sales', 'invoices', 'view');
    const canBuy = accessCan('purchases', 'bills', 'view');
    const canAccounting = accessCan('accounting', 'coa', 'view');
    const canItems = accessCan('inventory', 'items', 'view');
    const canAssets = accessCan('assets', 'register', 'view');
    const canTax = accessCan('tax', 'rules', 'view');
    const canPrint = accessCan('settings', 'print', 'view');
    const openSales = canSales ? invoiceRows('sales').filter((r) => r.balance > 0.005).length : 0;
    const openBills = canBuy ? invoiceRows('purchase').filter((r) => r.balance > 0.005).length : 0;
    const meta = (allowed, text) => allowed ? text : 'Not in your access scope';
    const link = (label, module, tab) => `<button type="button" class="text-button" data-module="${module}" data-tab="${tab}">${label} →</button>`;
    const cat = (id) => SETTINGS_CATEGORIES.find((c) => c.id === id) || {name: id, description: ''};
    const card = (category, metaText, actions) => `<section class="module-card"><h3>${e(category.name)}</h3><p>${e(category.description)}</p><small>${e(metaText)}</small><div class="related">${actions.join('')}</div></section>`;
    return `<div class="callout"><strong>Configure by business area.</strong> Common settings come first; advanced options stay inside their category. Capability changes are versioned and never rewrite posted history.</div>
      <div class="module-grid">
        ${card(cat('business'), `${SETTINGS_STATE.company.legalName || 'Business'} · ${SETTINGS_STATE.company.fiscalYear || 'Fiscal year not set'}`, [link('Implementation guide', 'settings', 'onboarding'), link('Company', 'settings', 'company'), link('Periods', 'settings', 'periods')])}
        ${card(cat('features'), meta(accessCan('settings', 'features', 'view'), `${enabledCapabilities().length} capabilities enabled`), [link('Features & workflows', 'settings', 'features')])}
        ${card(cat('accounting'), meta(canAccounting, `${accounts().length} accounts · ${chart.length} chart heads`), [link('Accounting', 'settings', 'accounting'), link('Forms', 'settings', 'forms'), link('Saved views', 'settings', 'views')])}
        ${card(cat('sales-purchases'), meta(canSales && canBuy, `${openSales} open sales · ${openBills} open bills`), [link('Sales settings', 'settings', 'sales-purchases'), link('Sales invoices', 'sales', 'invoices'), link('Purchase bills', 'purchases', 'bills'), link('Approval authority', 'access', 'approval-authority')])}
        ${card(cat('items-production'), meta(canItems, `${ITEMS.length} items · ${WAREHOUSES.length} warehouses`), [link('Items defaults', 'settings', 'inventory'), link('Production defaults', 'settings', 'manufacturing'), link('Stock balances', 'inventory', 'balances')])}
        ${card(cat('assets'), meta(canAssets, `${ASSETS.length} assets · ${ASSET_CATEGORIES.length} groups`), [link('Asset settings', 'settings', 'assets-settings'), link('Asset groups', 'assets', 'categories'), link('Asset register', 'assets', 'register'), link('Depreciation', 'assets', 'depreciation')])}
        ${card(cat('pos'), 'Profiles, methods, discounts and sessions', [link('POS settings', 'settings', 'pos-settings'), link('Profiles', 'pos', 'profiles'), link('Payment methods', 'pos', 'tenders'), link('Discounts', 'pos', 'discounts'), link('Cash sessions', 'pos', 'tills')])}
        ${card(cat('tax'), meta(canTax, `${TAX_RULES.length} rules · ${TAX_AUTHORITIES.length} authorities`), [link('Tax settings', 'settings', 'tax-settings'), link('Tax rules', 'tax', 'rules'), link('Authorities', 'tax', 'authorities'), link('Default accounts', 'tax', 'defaults')])}
        ${card(cat('documents-print'), meta(canPrint, `${PRINT_TEMPLATES.length} print templates`), [link('Print & templates', 'settings', 'print'), link('Communications', 'settings', 'communications')])}
        ${card(cat('integrations'), 'FBR, PRA, email and external systems', [link('Integration settings', 'settings', 'integration-settings'), link('Integrations', 'integrations', 'overview'), link('Reconciliation', 'integrations', 'reconciliation')])}
        ${card(cat('administration'), 'Audit, export and recovery', [link('Administration', 'settings', 'administration-settings'), link('Roles & Access', 'access', 'users'), link('Log export requests', 'logs', 'requests'), link('Support tickets', 'support', 'tickets'), link('Data export', 'admin', 'export')])}
      </div>`;
  }
  const settingsLink = (label, description, module, tab) => `<div class="quiet-row"><div><strong>${e(label)}</strong><small>${e(description)}</small></div><button type="button" class="text-button" data-module="${module}" data-tab="${tab}">Open</button></div>`;
  function onboardingView() {
    const company = SETTINGS_STATE.company;
    const accountCodes = new Set(accounts().map((a) => a.code));
    const controls = [receivableControl(), payableControl(), '103001', '202001', '402001'];
    const customers = PARTIES.filter((p) => p.type === 'customer').length;
    const suppliers = PARTIES.filter((p) => p.type === 'supplier').length;
    const ledgerAccounts = accounts();
    const imports = IMPORT_BATCHES.filter((b) => b.state === 'completed');
    const openingDone = imports.some((b) => String(b.type || '').startsWith('opening'));
    const inventoryOn = moduleEnabled('inventory');
    const financeReady = COMM_CHANNELS.email.enabled && Boolean(COMM_CHANNELS.email.sender) && Boolean(COMM_CHANNELS.email.host);
    const capPreset = CAPABILITY_STATE.preset && CAPABILITY_STATE.preset !== 'demo' ? preset(CAPABILITY_STATE.preset) : null;
    const steps = [
      {group: 'Foundation', title: 'Business identity and tax registration', why: 'Every document, tax report and statutory submission uses this legal identity.', done: Boolean(company.legalName && company.taxId), evidence: `${company.legalName || 'Not set'} · NTN ${company.taxId || 'Not set'}`, module: 'settings', tab: 'company'},
      {group: 'Foundation', title: 'Fiscal calendar and active period', why: 'Posting, periods, tax returns and payroll runs depend on the same calendar.', done: Boolean(company.fiscalYear && company.currentPeriod), evidence: `${company.fiscalYear || 'Not set'} · current ${company.currentPeriod || 'Not set'}`, module: 'settings', tab: 'periods'},
      {group: 'Foundation', title: 'Starting capabilities and workflow preset', why: 'Capabilities decide which modules and controls are active; dependencies and effective dates are versioned.', done: Boolean(capPreset), evidence: capPreset ? `${capPreset.name} preset selected` : 'Demo preset — review the business shape', module: 'settings', tab: 'features'},
      {group: 'Accounting', title: 'Chart of accounts and control accounts', why: 'Receivables, payables, inventory, tax and revenue need distinct control accounts before posting.', done: controls.every((c) => accountCodes.has(c)), evidence: `${ledgerAccounts.length} heads · ${controls.filter((c) => accountCodes.has(c)).length}/${controls.length} key controls`, module: 'accounting', tab: 'coa'},
      {group: 'Accounting', title: 'Tax rules and authorities', why: 'Rates, effective dates, authority balances and returns depend on reviewed tax configuration.', done: TAX_RULES.length > 0, evidence: `${TAX_RULES.length} rules · ${TAX_AUTHORITIES.length} authorities`, module: 'tax', tab: 'rules'},
      {group: 'Accounting', title: 'Cash and bank accounts', why: 'Receipts, payments and reconciliation require at least one controlled cash/bank account with references.', done: CASH_BANK.length > 0, evidence: `${CASH_BANK.length} accounts`, module: 'accounting', tab: 'cash'},
      {group: 'Accounting', title: 'Opening balances imported and reconciled', why: 'Opening receivables, payables, stock and ledger must balance once; control differences must be zero before trading.', done: openingDone, evidence: openingDone ? `${imports.length} completed import batches` : 'No completed opening import', module: 'import', tab: 'opening'},
      {group: 'Operations', title: 'Customers and suppliers', why: 'Sales, buying, receipts and payments need party records with terms, limits and access scope.', done: customers > 0 && suppliers > 0, evidence: `${customers} customers · ${suppliers} suppliers`, module: 'accounting', tab: 'parties'},
      {group: 'Operations', title: 'Items, services and warehouses', why: 'Stock, pricing and cost of sales need a defined catalogue before invoicing or production.', done: ITEMS.length > 0, optional: !inventoryOn, evidence: inventoryOn ? `${ITEMS.length} items · ${WAREHOUSES.length} warehouses` : 'Inventory capability is off', module: 'inventory', tab: 'items'},
      {group: 'Access & documents', title: 'Users, roles and effective access', why: 'Navigation, actions, approvals and resources must match each person’s authority; hiding a control is not security.', done: Boolean(currentUser()?.roleIds?.length), evidence: `${(currentUser()?.roleIds || []).length} role assignment(s) for the selected user`, module: 'access', tab: 'effective-access'},
      {group: 'Access & documents', title: 'Approval policy', why: 'Review thresholds, self-approval and stages must be defined before higher-value documents are posted.', done: Boolean(APPROVAL_POLICY.reviewAbove), evidence: `Independent review above ${money(Number(String(APPROVAL_POLICY.reviewAbove).replace(/[^0-9.]/g, '')) || 0)}`, module: 'access', tab: 'approval-authority'},
      {group: 'Access & documents', title: 'Document print templates', why: 'Invoices, receipts and statements need a default template, letterhead and truthful statutory status.', done: PRINT_TEMPLATES.length > 0, evidence: `${PRINT_TEMPLATES.filter((t) => t.status !== 'Archived').length} active templates`, module: 'settings', tab: 'print'},
      {group: 'Access & documents', title: 'Communication channels and consent', why: 'Delivering documents requires a configured sender, consent records and a retained delivery log.', done: financeReady, evidence: financeReady ? `${COMM_CHANNELS.email.sender} · simulation only` : 'Email sender or SMTP host not configured', module: 'settings', tab: 'communications'},
    ];
    const required = steps.filter((s) => !s.optional);
    const done = required.filter((s) => s.done).length;
    const open = required.filter((s) => !s.done);
    const pct = Math.round((done / required.length) * 100);
    const groups = ['Foundation', 'Accounting', 'Operations', 'Access & documents'];
    const recommended = moduleEnabled('manufacturing') ? 'production' : moduleEnabled('pos') ? 'retail' : moduleEnabled('projects') ? 'projects' : 'trading';
    const recommendedPreset = preset(recommended);
    const rowFor = (step) => `<div class="quiet-row"><div><strong>${e(step.title)}</strong><small>${e(step.why)}</small><small class="secondary">${e(step.evidence)}</small></div><div class="related">${step.optional ? badge('Optional', '') : step.done ? badge('Done', 'good') : badge('Open', 'warn')}<button type="button" class="text-button" data-module="${step.module}" data-tab="${step.tab}">${step.done ? 'Review' : 'Set up'} →</button></div></div>`;
    return `<div class="callout"><strong>Guided implementation, not a completion badge.</strong> Readiness is derived from the current configuration and records in this session. A page existing is never counted as setup; evidence is shown beside every step.</div>
    <div class="stats">
      <section class="stat"><span class="stat-label">Required readiness</span><strong class="value numeric">${pct}%</strong><small>${done} of ${required.length} steps</small></section>
      <section class="stat"><span class="stat-label">Open required steps</span><strong class="value numeric">${open.length}</strong><small>Ordered below</small></section>
      <section class="stat"><span class="stat-label">Enabled capabilities</span><strong class="value numeric">${enabledCapabilities().length}</strong><small>${e(CAPABILITY_STATE.preset || 'demo')} preset</small></section>
      <section class="stat"><span class="stat-label">Completed imports</span><strong class="value numeric">${imports.length}</strong><small>${openingDone ? 'Opening recorded' : 'Opening not yet imported'}</small></section>
    </div>
    ${groups.map((group) => `<section class="panel"><div class="panel-head"><h2>${e(group)}</h2><span class="badge">${steps.filter((s) => s.group === group && !s.optional).length} required</span></div><div class="panel-body">${steps.filter((s) => s.group === group).map(rowFor).join('')}</div></section>`).join('')}
    <section class="panel"><div class="panel-head"><h2>Next actions</h2><span class="badge">${open.length ? 'Finish these first' : 'All required steps recorded'}</span></div><div class="panel-body">${open.length ? open.slice(0, 5).map((step, i) => `<div class="quiet-row"><div><strong>${i + 1}. ${e(step.title)}</strong><small>${e(step.why)}</small></div><button type="button" class="button" data-module="${step.module}" data-tab="${step.tab}">Open step →</button></div>`).join('') : `<p>Every required readiness step has evidence in this session. Continue with a representative sale, receipt, return, purchase, payment and reconciliation before any production data is used.</p>`}</div></section>
    <section class="panel"><div class="panel-head"><h2>Recommended configuration</h2><div class="related">${badge('Suggestion only')}</div></div><div class="panel-body"><p><strong>${e(recommendedPreset?.name || 'Trading')}</strong> — ${e(recommendedPreset?.description || 'Sell and buy with inventory and payments.')}</p><p class="form-note">Presets change capability activation and remain subject to dependencies, effective dates, package entitlement and owner review. Open Features &amp; workflows to preview the exact changes before applying anything.</p><div class="related"><button type="button" class="button" data-module="settings" data-tab="features">Review presets →</button></div></div></section>
    <section class="panel"><div class="panel-head"><h2>Implementation checks</h2></div><div class="panel-body"><ul class="task-list"><li><span>Run one complete sales → receipt → return and purchase → bill → payment cycle in the current period.</span>${badge('Required', 'warn')}</li><li><span>Reconcile trial balance, debtors, creditors, stock and tax before using real data.</span>${badge('Required', 'warn')}</li><li><span>Import master data and opening balances through numbered batches; never create duplicates manually as well.</span>${badge('Required', 'warn')}</li><li><span>Confirm tax rates, statutory onboarding and print/reference formats with the taxpayer’s adviser.</span>${badge('Required', 'warn')}</li><li><span>Do not treat this browser session as production configuration; server persistence, audit and backup are separate.</span>${badge('Boundary')}</li></ul></div></section>`;
  }
  function settingsView(page) {
    const current = SETTINGS_TABS.some(([k]) => k === page) ? page : 'overview';
    const category = current === 'overview' ? null : settingsCategoryFor(current);
    const body = current === 'overview' ? settingsOverview()
      : current === 'features' ? featureView()
      : current === 'sales-purchases' ? `<section class="panel"><div class="panel-head"><h2>Sales &amp; purchase defaults</h2><span class="badge">Applies to new documents</span></div>
          <form class="panel-body form-grid" data-settings-save="sales">
            <label>Default payment terms (days)<input name="defaultTerms" type="number" min="0" max="365" value="${e(SETTINGS_STATE.sales.defaultTerms ?? 30)}"></label>
            <div class="related"><button class="button primary">Save sales &amp; purchase defaults</button></div>
            <p class="form-note wide">The default term fills new sales invoice and purchase bill drafts. Existing posted documents retain their own dates, due dates and terms.</p>
          </form>
          <div class="panel-body"><div class="section-title">Connected workflows</div>${settingsLink('Sales invoices and returns', 'Customer invoices, returns, allocations and receipts', 'sales', 'invoices')}${settingsLink('Purchase bills and returns', 'Supplier bills, returns, allocations and payments', 'purchases', 'bills')}${settingsLink('Approval authority', 'Review thresholds, stages and delegated authority', 'access', 'approval-authority')}</div>
        </section>`
      : current === 'assets-settings' ? `<section class="panel"><div class="panel-head"><h2>Asset defaults</h2><span class="badge">Applies to new assets and register view</span></div>
          <form class="panel-body form-grid" data-settings-save="assets-settings">
            <label>Default register view<select name="defaultView" class="inline-input"><option value="basic" ${(SETTINGS_STATE.assets.defaultView || 'basic') === 'basic' ? 'selected' : ''}>Basic — compact cost, depreciation and NBV</option><option value="comprehensive" ${SETTINGS_STATE.assets.defaultView === 'comprehensive' ? 'selected' : ''}>Comprehensive — revaluation and components</option></select></label>
            <label>Default useful life (years)<input name="defaultLife" type="number" min="1" max="50" value="${e(SETTINGS_STATE.assets.defaultLife ?? 7)}"></label>
            <label>Default method<select name="defaultMethod" class="inline-input"><option ${(SETTINGS_STATE.assets.defaultMethod || 'straight line') === 'straight line' ? 'selected' : ''}>straight line</option><option ${SETTINGS_STATE.assets.defaultMethod === 'reducing balance' ? 'selected' : ''}>reducing balance</option></select></label>
            <div class="related"><button class="button primary">Save asset defaults</button></div>
            <p class="form-note wide">New assets use this life and method unless an asset-specific or category assumption overrides them. Changing defaults affects future entries only; posted movements and depreciation are retained.</p>
          </form>
          <div class="panel-body"><div class="section-title">Asset records</div>${settingsLink('Asset groups', 'Categories, methods, rates and ledger accounts', 'assets', 'categories')}${settingsLink('Asset register', 'Current and as-at register with reconciliation', 'assets', 'register')}${settingsLink('Depreciation', 'Period charge and posted runs', 'assets', 'depreciation')}</div>
        </section>`
      : current === 'pos-settings' ? `<section class="panel"><div class="panel-head"><h2>Point of sale settings</h2><span class="badge">Authoritative module records</span></div>
          <div class="panel-body"><p class="form-note">POS profiles, payment methods and discount rules are edited in their dedicated module editors. This page is the settings index; it does not duplicate those records.</p></div>
          <div class="panel-body">${settingsLink('POS profiles', 'Users/roles, location, warehouse, methods, limits and receipt defaults', 'pos', 'profiles')}${settingsLink('Payment methods', 'Cash/card/bank tender methods and cash-bank accounts', 'pos', 'tenders')}${settingsLink('Discount rules', 'Percentage/fixed scope, limits, dates and approval', 'pos', 'discounts')}${settingsLink('Till sessions', 'Opening float, sales, cash counts and close', 'pos', 'tills')}</div>
        </section>`
      : current === 'tax-settings' ? `<section class="panel"><div class="panel-head"><h2>Tax settings</h2><span class="badge">Authoritative tax registers</span></div>
          <div class="panel-body"><p class="form-note">Tax rules, authorities, control accounts and closing records are maintained in the Tax module. This page links to the authoritative registers; it does not create a second tax configuration.</p></div>
          <div class="panel-body">${settingsLink('Tax rules', 'Rate, scope, effective dates and per-line override', 'tax', 'rules')}${settingsLink('Authorities', 'Registration, frequency, six natures and balances', 'tax', 'authorities')}${settingsLink('Default accounts', 'Control accounts, authorities, closing accounts and calculation basis', 'tax', 'defaults')}${settingsLink('Tax ledger', 'Posted entries, adjustments and closings', 'tax', 'entries')}</div>
        </section>`
      : current === 'integration-settings' ? `<section class="panel"><div class="panel-head"><h2>Integration settings</h2><span class="badge">Entitlement and permission controlled</span></div>
          <div class="panel-body"><p class="form-note">Connector configuration, credentials, mappings, logs and exceptions live in the Integrations module. Statutory submission and official references remain linked records only; no production network call is made by this fixture.</p></div>
          <div class="panel-body">${settingsLink('Integrations overview', 'Connector status, package entitlement and submission summary', 'integrations', 'overview')}${settingsLink('FBR setup', 'FBR registration, connectivity and classification', 'integrations', 'fbr')}${settingsLink('PRA setup', 'PRA registration, POS identity and service classification', 'integrations', 'pra')}${settingsLink('Reconciliation', 'Per-authority comparison and exceptions', 'integrations', 'reconciliation')}</div>
        </section>`
      : current === 'administration-settings' ? `<section class="panel"><div class="panel-head"><h2>Administration</h2><span class="badge">Operational boundaries</span></div>
          <div class="panel-body"><p class="form-note">Audit, export and recovery evidence are administrative capabilities. Backup/recovery and production support remain server operations with separate authorization.</p></div>
          <div class="panel-body">${settingsLink('Audit log', 'Every state change with actor, before/after and correlation', 'admin', 'audit')}${settingsLink('Data export', 'Scoped company or tenant export with evidence', 'admin', 'export')}${settingsLink('Roles & Access', 'Users, roles, resource scope and effective access', 'access', 'users')}${settingsLink('Approvals', 'Pending, decided and returned requests', 'approvals', 'pending')}</div>
        </section>`
      : current.startsWith('communication-') ? communicationsView(invoiceRows, current.replace('communication-', ''))
      : current === 'onboarding' ? onboardingView()
      : current === 'communications' ? communicationsView(invoiceRows)
      : current === 'accounting' ? setup()
      : current === 'inventory' ? `<section class="panel">
          <div class="panel-head"><h2>Inventory defaults</h2><span class="badge">Session values</span></div>
          <form class="panel-body form-grid" data-settings-save="inventory">
            <label>Costing method<select name="costing" class="inline-input"><option>Weighted average</option><option>FIFO</option></select></label>
            <label>Negative stock<select name="negative" class="inline-input"><option>Not allowed</option><option>Warn only</option><option>Allowed</option></select></label>
            ${field('Default warehouse', 'WH-KHI · Central warehouse', '', 'warehouse')}
            ${field('Default receipt warehouse', 'WH-KHI', '', 'receiptWarehouse')}
            ${field('Inventory account', '103001 · Inventory — finished goods', '', 'inventoryAccount')}
            ${field('Goods received not invoiced', '204001 · Goods received clearing', '', 'grniAccount')}
            ${field('Issue / cost of sales', '502001 · Operating expenses', '', 'issueAccount')}
            ${field('Stock adjustment', '502001 · Operating expenses', '', 'adjustAccount')}
            <label>Capitalise landed cost<select name="landed" class="inline-input"><option>Yes, into stock value</option><option>No, expense</option></select></label>
            <label>Count tolerance %<input name="tolerance" value="2" inputmode="decimal"></label>
            <div class="related"><button class="button primary">Save inventory defaults</button></div>
          </form>
          <div class="panel-body"><p class="form-note">These defaults are read by the inventory forms. The accounts will be validated against the chart when posting is connected.</p></div>
        </section>`
      : current === 'manufacturing' ? `<section class="panel">
          <div class="panel-head"><h2>Manufacturing defaults</h2><span class="badge">Session values</span></div>
          <form class="panel-body form-grid" data-settings-save="manufacturing">
            <label>Material issue<select name="issue" class="inline-input"><option>Manual from the work order</option><option>Automatic on release</option></select></label>
            <label>BOM required<select name="bomRequired" class="inline-input"><option>Yes</option><option>No, allow ad-hoc</option></select></label>
            ${field('Default work centre', 'WC-PRINT · Printing', '', 'centre')}
            ${field('Scrap account', '502001 · Operating expenses', '', 'scrapAccount')}
            ${field('Labour account', '205001 · Labour clearing', '', 'labourAccount')}
            ${field('Overhead account', '504002 · Overhead applied', '', 'overheadAccount')}
            ${field('WIP account', '103002 · Work in progress', '', 'wipAccount')}
            <label>Close order after output<select name="autoClose" class="inline-input"><option>No, close manually</option><option>Yes</option></select></label>
            <div class="related"><button class="button primary">Save manufacturing defaults</button></div>
          </form>
          <div class="panel-body"><p class="form-note">These defaults drive the BOM and work-order forms. Posting to the accounts is backend work.</p></div>
        </section>`
      : current === 'periods' ? `<section class="panel">
          <div class="panel-head"><h2>Periods</h2><span class="badge ${periodLocked('2026-11-30') ? 'good' : ''}">${periodLocked('2026-11-30') ? 'November locked' : 'November open'}</span></div>
          <div class="table-scroll" data-hscroll><table><thead><tr><th>Period</th><th>From</th><th>To</th><th>State</th><th></th></tr></thead><tbody>
            ${[['Jul 2026', '2026-07-01', '2026-07-31'], ['Aug 2026', '2026-08-01', '2026-08-31'], ['Sep 2026', '2026-09-01', '2026-09-30'], ['Oct 2026', '2026-10-01', '2026-10-31'], ['Nov 2026', '2026-11-01', '2026-11-30']].map(([label, from, to]) => {
              const locked = label === 'Nov 2026' && periodLocked('2026-11-30');
              return `<tr><td>${label}</td><td>${from}</td><td>${to}</td><td>${badge(locked ? 'Locked' : 'Open', locked ? 'good' : '')}</td><td>${label === 'Nov 2026' ? `<button class="text-button" data-period-toggle>${locked ? 'Reopen' : 'Lock'}</button>` : ''}</td></tr>`;
            }).join('')}
          </tbody></table></div>
          <div class="panel-body"><p class="form-note">The close checklist lives in Accounting → Period close. This page is the list of periods and their state; locking here and there is the same switch.</p></div>
        </section>`
      : current === 'forms' ? (() => {
          const fields = allCustomFields();
          const editing = fields.find((f) => f.id === CUSTOM_FIELD_EDIT) || null;
          const forms = Object.keys(FORM_DEFINITIONS);
          const target = FORMS_LAYOUT_TARGET();
          const layout = layoutFor(target);
          const definition = FORM_DEFINITIONS[target];
          const standardFields = Object.entries(definition.fields);
          const previewFields = orderedStandardFields(target);
          return `<section class="panel">
          <div class="panel-head"><h2>Form definitions</h2><div class="related"><span class="badge">${forms.length} forms</span><span class="badge">${fields.filter((f) => f.active !== false).length} active custom fields</span><span class="badge">${fields.length} defined</span></div></div>
          <div class="table-scroll" data-hscroll><table class="forms-register"><thead><tr><th>Form</th><th class="numeric">Standard fields</th><th class="numeric">Visible</th><th class="numeric">Custom</th><th class="numeric">Layout version</th><th>Last change</th><th></th></tr></thead><tbody>
            ${forms.map((name) => { const summary = formDefinitionSummary(name); const usage = customFieldUsage(name); return `<tr><td>${e(name)}</td><td class="numeric">${summary.total}</td><td class="numeric">${summary.visible}</td><td class="numeric">${usage.active}</td><td class="numeric">${summary.version}</td><td>${e(summary.lastChange)}</td><td><button type="button" class="text-button" data-form-layout-target="${e(name)}">Edit layout</button></td></tr>`; }).join('')}
          </tbody></table></div>
          <div class="panel-body"><p class="form-note">Standard fields keep stable identities and may be hidden, reordered, defaulted or made read-only only where the business permits. Mandatory accounting, authorization and system-derived fields cannot be concealed or made optional.</p></div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>${e(target)} layout</h2><div class="related"><span class="badge">Version ${layout.version}</span><button type="button" class="button" data-form-layout-reset="${e(target)}">Restore defaults</button></div></div>
          <form data-form-layout-form="${e(target)}" class="panel-body">
            <div class="table-scroll"><table class="form-layout-register"><thead><tr><th>Standard field</th><th>Visible</th><th>Required</th><th>Read-only</th><th>Order</th><th>Default</th><th>Show when</th><th>Field permission</th></tr></thead><tbody>
              ${standardFields.map(([key, field]) => { const state = layout.fields[key] || {}; const mandatory = Boolean(field.mandatory); return `<tr data-layout-row="${e(key)}"><td><strong>${e(field.label)}</strong><small class="secondary mono">${e(key)}${mandatory ? ' · mandatory' : ''}</small></td><td><input type="checkbox" data-layout-visible aria-label="${e(field.label)} visible" ${state.visible !== false ? 'checked' : ''} ${mandatory ? 'disabled' : ''}></td><td><input type="checkbox" data-layout-required aria-label="${e(field.label)} required" ${state.required || mandatory ? 'checked' : ''} ${mandatory ? 'disabled' : ''}></td><td><input type="checkbox" data-layout-readonly aria-label="${e(field.label)} read-only" ${state.readOnly ? 'checked' : ''}></td><td><input data-layout-order aria-label="${e(field.label)} order" type="number" min="0" max="999" value="${e(state.order || 0)}" class="inline-input"></td><td><input data-layout-default aria-label="${e(field.label)} default value" maxlength="40" value="${e(state.defaultValue || '')}" class="inline-input"></td><td><select data-layout-condition-field aria-label="${e(field.label)} condition field" class="inline-input"><option value="">Always</option>${standardFields.filter(([k]) => k !== key).map(([k, f]) => `<option value="${e(k)}" ${state.conditionField === k ? 'selected' : ''}>${e(f.label)}</option>`).join('')}</select><input data-layout-condition-value aria-label="${e(field.label)} condition value" maxlength="30" value="${e(state.conditionValue || '')}" placeholder="Value" class="inline-input"></td><td><input data-layout-permission aria-label="${e(field.label)} field permission" maxlength="40" value="${e(state.permission || '')}" placeholder="field key" class="inline-input"></td></tr>`; }).join('')}
            </tbody></table></div>
            <div class="related"><button class="button primary">Save layout version</button></div>
            <p class="form-note">Conditional fields appear only when the controlling field equals one of the listed values. Permissions are rechecked by server commands; hiding a field is not authorization.</p>
          </form>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>Custom fields</h2><div class="related"><span class="badge">${fields.filter((f) => f.active !== false).length} active</span><span class="badge">${fields.filter((f) => f.active === false).length} archived</span></div></div>
          <div class="table-scroll" data-hscroll><table class="custom-fields-register"><thead><tr><th>Field</th><th>Form / section</th><th>Type</th><th>Scope</th><th>Required</th><th>Register</th><th>Dimension</th><th>Status</th><th class="numeric">Version</th><th></th></tr></thead><tbody>
            ${fields.map((field) => `<tr><td><strong>${e(field.name)}</strong><small class="secondary mono">${e(field.id)}</small></td><td>${e(field.form)}<small class="secondary">${e(field.section || 'Custom fields')} · order ${field.order || 0}</small></td><td>${e(field.type)}</td><td>${e(field.scope || 'header')}</td><td>${field.required ? 'Yes' : 'No'}${field.readOnly ? '<small class="secondary">read-only</small>' : ''}</td><td>${field.register === false ? 'No' : 'Yes'}${field.report === false ? '<small class="secondary">not reported</small>' : ''}</td><td>${e(field.dimension || '—')}</td><td>${badge(field.active === false ? 'Archived' : 'Active', field.active === false ? 'warn' : 'good')}</td><td class="numeric">${field.version || 1}</td><td>${field.active === false ? `<button type="button" class="text-button" data-cf-restore="${e(field.id)}">Restore</button>` : `<button type="button" class="text-button" data-cf-edit="${e(field.id)}">Edit</button><button type="button" class="text-button" data-cf-archive="${e(field.id)}">Archive</button>`}</td></tr>`).join('') || '<tr><td colspan="10">No custom fields defined. Add one below; it will appear on the selected form immediately.</td></tr>'}
          </tbody></table></div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>${editing ? `Edit ${e(editing.name)}` : 'Add a custom field'}</h2><div class="related">${editing ? `<span class="badge">Version ${editing.version || 1}</span><span class="badge">${e(editing.form)}</span>` : '<span class="badge">Stable identity + version</span>'}</div></div>
          <form data-field-form class="panel-body form-grid">
            <input type="hidden" name="editingId" value="${e(editing?.id || '')}">
            <label>Form<select name="form" class="inline-input" ${editing ? 'disabled' : ''}>${CUSTOM_FIELD_FORMS.map((n) => `<option ${editing?.form === n ? 'selected' : ''}>${n}</option>`).join('')}</select>${editing ? `<small class="secondary">A field cannot move between forms; create a new field instead.</small>` : ''}</label>
            <label>Field label<input name="name" required maxlength="40" value="${e(editing?.name || '')}" placeholder="Cost centre note"></label>
            <label>Type<select name="type" class="inline-input">${customFieldTypeOptions(editing?.type || 'Text')}</select></label>
            <label>Section<input name="section" maxlength="40" value="${e(editing?.section || 'Custom fields')}"></label>
            <label>Order<input name="order" type="number" min="0" max="999" value="${e(editing?.order || 0)}"></label>
            <label>Required<select name="required" class="inline-input"><option value="no" ${editing?.required ? '' : 'selected'}>Optional</option><option value="yes" ${editing?.required ? 'selected' : ''}>Required</option></select></label>
            <label>Read-only<select name="readOnly" class="inline-input"><option value="no" ${editing?.readOnly ? '' : 'selected'}>Editable</option><option value="yes" ${editing?.readOnly ? 'selected' : ''}>Read-only</option></select></label>
            <label>Default value<input name="defaultValue" maxlength="40" value="${e(editing?.defaultValue || '')}"></label>
            <label>Choice options<input name="options" maxlength="120" value="${e((editing?.options || []).join(', '))}" placeholder="Open, On hold, Closed"><small class="secondary">Comma separated; used by the Choice type.</small></label>
            <label>Reference entity<input name="referenceEntity" maxlength="40" value="${e(editing?.referenceEntity || '')}" placeholder="Entity id or target"></label>
            <label>Scope<select name="scope" class="inline-input"><option value="header" ${editing?.scope !== 'line' ? 'selected' : ''}>Header</option><option value="line" ${editing?.scope === 'line' ? 'selected' : ''}>Line</option></select></label>
            <label>Accounting dimension<input name="dimension" maxlength="40" value="${e(editing?.dimension || '')}" placeholder="Optional formal dimension"></label>
            <label>Show when field<select name="conditionField" class="inline-input"><option value="">Always</option>${Object.entries(FORM_DEFINITIONS[editing?.form || 'Party']?.fields || {}).map(([k, f]) => `<option value="${e(k)}" ${editing?.conditionField === k ? 'selected' : ''}>${e(f.label)}</option>`).join('')}</select></label>
            <label>Equals value<input name="conditionValue" maxlength="40" value="${e(editing?.conditionValue || '')}" placeholder="e.g. Bank transfer"></label>
            <label>Field permission<input name="permission" maxlength="40" value="${e(editing?.permission || '')}" placeholder="Optional field key"></label>
            <label class="check-inline">Show in register<select name="register" class="inline-input"><option value="yes" ${editing?.register === false ? '' : 'selected'}>Yes</option><option value="no" ${editing?.register === false ? 'selected' : ''}>No</option></select></label>
            <label class="check-inline">Expose in reports<select name="report" class="inline-input"><option value="yes" ${editing?.report === false ? '' : 'selected'}>Yes</option><option value="no" ${editing?.report === false ? 'selected' : ''}>No</option></select></label>
            <label>Help text<input name="help" maxlength="70" value="${e(editing?.help || '')}" placeholder="Shown under the field"></label>
            <div class="related"><button class="button primary">${editing ? 'Save field version' : 'Add field'}</button>${editing ? '<button type="button" class="button" data-cf-cancel>Cancel edit</button>' : ''}</div>
          </form>
          <div class="panel-body"><p class="form-note">Values are stored under the stable field identity and field version, never by a normalised label alone. Renaming, archiving and reconfiguring retain historical meaning. Formal accounting dimensions remain distinct from ordinary informational fields; user customisation never removes mandatory accounting information, authorization rules or system-derived values.</p></div>
        </section>
        <section class="panel"><div class="panel-head"><h2>Preview · ${e(target)}</h2><span class="badge">${previewFields.length} standard + ${fields.filter((f) => f.form === target && f.active !== false).length} custom</span></div><div class="panel-body form-grid">${previewFields.map(({definition: f}) => `<label>${e(f.label)}${f.required ? ' *' : ''}<input placeholder="${e(f.label)}" ${f.required ? 'required' : ''}></label>`).join('')}${customFieldInputs(target, {}, {scope: 'header'})}</div><p class="form-note">Preview uses the shared form grid. Required, read-only, conditional and permission rules are applied by the matching editor; server commands must independently revalidate them.</p></section>`;
        })()
      : current === 'views' ? `<section class="panel">
          <div class="panel-head"><h2>Saved view register</h2><span class="badge">${SAVED_VIEWS.length} views</span></div>
          <div class="table-scroll" data-hscroll><table><thead><tr><th>Name</th><th>Scope</th><th>Columns, filters, sort</th></tr></thead><tbody>${SAVED_VIEWS.map((v) => `<tr><td>${e(v.name)}</td><td>${e(v.scope)}</td><td>${e(v.detail)}</td></tr>`).join('')}</tbody></table></div>
          <div class="panel-body"><div class="section-title">Add a saved view</div></div>
          <form data-view-form class="panel-body form-grid">
            <label>Name<input name="name" required maxlength="40" placeholder="Overdue customers"></label>
            <label>Scope<select name="scope" class="inline-input">${['Journal entries', 'General ledger', 'Parties', 'Payments', 'Items', 'Taxes'].map((n) => `<option>${n}</option>`).join('')}</select></label>
            <label>Detail<input name="detail" maxlength="70" placeholder="Filter, columns and sort"></label>
            <label>Shared<select name="shared" class="inline-input"><option value="yes">Everyone in the business</option><option value="no">Only me</option></select></label>
            <div class="related"><button class="button primary">Save view</button></div>
          </form>
        </section>`
      : current === 'print' ? `<section class="panel">
          <div class="panel-head"><h2>Template register</h2><div class="related"><span class="badge">${PRINT_TEMPLATES.length} templates</span><button type="button" class="button primary" data-action="new">New template</button><button type="button" class="button" data-export-table>Export CSV</button></div></div>
          <div class="table-scroll" data-hscroll><table><thead><tr><th>Document</th><th>Template</th><th>Audience</th><th>Paper</th><th class="numeric">Version</th><th>Default</th><th>Status</th><th>Updated</th><th></th></tr></thead><tbody>${PRINT_TEMPLATES.filter((t) => hit(FILTERS.print.q, t.document, t.name, t.size, t.footer, t.audience)).map((t) => `<tr class="row-link" data-print-edit="${e(t.name)}"><td>${e(t.document)}</td><td>${e(t.name)}</td><td>${e(t.audience || 'Party')}</td><td>${e(t.paper || t.size)} ${e(t.orientation || 'Portrait')}</td><td class="numeric">${t.version || 1}</td><td>${t.defaultFor === t.document ? badge('Default', 'good') : '—'}</td><td>${badge(t.status || 'Active', t.status === 'Archived' ? 'warn' : 'good')}</td><td>${e(t.updated || '—')}</td><td class="row-go">›</td></tr>`).join('')}</tbody></table></div>
          <div class="panel-body"><p class="form-note">A template is associated with one document type. Open a template for versioned fields, paper/orientation, letterhead, header/footer, column visibility, page numbering and preview. Standard templates remain immutable; duplicate creates a custom version.</p></div>
        </section>`
      : `<form class="two-column" data-settings-save="company">
          <section class="panel">
            <div class="panel-head"><h2>Business identity</h2><span class="badge">Session only</span></div>
            <div class="panel-body form-grid">
              ${field('Legal name', SETTINGS_STATE.company.legalName, '', 'legalName')}
              ${field('Trading name', SETTINGS_STATE.company.tradingName, '', 'tradingName')}
              ${field('Tax identity', SETTINGS_STATE.company.taxId, '', 'taxId')}
              ${field('Registration', SETTINGS_STATE.company.registration, '', 'registration')}
              <label>Primary currency<select name="currency" class="inline-input">${['PKR','USD','GBP','AED','EUR','SAR','CNY'].map((c) => `<option value="${c}" ${c === CURRENCIES.primary ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
              ${field('Fiscal year', SETTINGS_STATE.company.fiscalYear, '', 'fiscalYear')}
              ${field('Current period', SETTINGS_STATE.company.currentPeriod, '', 'currentPeriod')}
              ${field('Week starts', SETTINGS_STATE.company.weekStart, '', 'weekStart')}
              ${ms('currency-allowed', 'Allowed currencies', ['PKR','USD','GBP','AED','EUR','SAR','CNY'].map((c) => [c, c]), CURRENCIES.allowed)}
              <p class="form-note wide">Every document can use an allowed currency; the exchange rate is entered on the document and the ledger keeps the primary currency.</p>
              ${field('Time zone', SETTINGS_STATE.company.timezone, '', 'timezone')}
              ${field('Date format', SETTINGS_STATE.company.dateFormat, 'Prints on documents', 'dateFormat')}
            </div>
          </section>
          <section class="panel">
            <div class="panel-head"><h2>Addresses and contact</h2></div>
            <div class="panel-body form-grid">
              ${field('Registered address', SETTINGS_STATE.company.address, '', 'address')}
              ${field('City', SETTINGS_STATE.company.city, '', 'city')}
              ${field('Country', SETTINGS_STATE.company.country, '', 'country')}
              ${field('Phone', SETTINGS_STATE.company.phone, '', 'phone')}
              ${field('Email', SETTINGS_STATE.company.email, '', 'email')}
              ${field('Website', SETTINGS_STATE.company.website, '', 'website')}
            </div>
            <div class="panel-body"><div class="related"><button class="button primary">Save company settings</button></div>
              <p class="form-note">The business is chosen once at sign-in. Its identity prints on every document; changing the base currency or fiscal year after posting needs a migration, not a form.</p></div>
          </section>
        </form>`;
    if (current === 'overview') return `<div id="settings-panel">${body}</div>`;
    const pages = category ? category.pages : SETTINGS_TABS;
    return `<div class="related"><button type="button" class="text-button" data-module="settings" data-tab="overview">All settings</button>${category ? `<span class="badge">${e(category.name)}</span>` : ''}</div>
      <div class="tabs" role="tablist" aria-label="Settings sections">${pages.map(([id, label]) => `<button role="tab" aria-selected="${current === id}" data-module="settings" data-tab="${id}">${label}</button>`).join('')}</div>
      <div id="settings-panel">${body}</div>`;
  }

  function bindTableExports() {
    document.querySelectorAll('[data-export-table]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const panel = btn.closest('section') || document;
        const table = panel.querySelector('table');
        if (!table) return;
        const rows = [...table.querySelectorAll('tr')].map((tr) => [...tr.children].map((td) => td.textContent.replace(/\s+/g, ' ').trim()));
        const safe = (c) => { const text = String(c ?? ''); return /^[=+\-@]/.test(text) ? "'" + text : text; };
        const csv = rows.map((r) => r.map((c) => `"${safe(c).replaceAll('"', '""')}"`).join(',')).join('\r\n');
        const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
        const a = document.createElement('a');
        a.href = url;
        a.download = `SA7EN-${(table.closest('section')?.querySelector('h2')?.textContent || 'register').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    });
  }

  /* Single-select polish: the native select stays in the form (value, required
     validation, FormData) but the visible control is our own button and list. */
  let ssBound = false;
  function filterSS(panel) {
    const q = (panel.querySelector('.ss-search')?.value || '').trim().toLowerCase();
    panel.querySelectorAll('.ss-option').forEach((b) => { b.hidden = Boolean(q) && !b.textContent.toLowerCase().includes(q); });
    const any = [...panel.querySelectorAll('.ss-option')].some((b) => !b.hidden);
    let empty = panel.querySelector('.ss-empty');
    if (!empty) { empty = document.createElement('span'); empty.className = 'ss-empty'; empty.textContent = 'No match'; panel.querySelector('.ss-options')?.appendChild(empty); }
    if (empty) empty.hidden = any;
  }
  function enhanceSelects() {
    document.querySelectorAll('select').forEach((sel) => {
      if (sel.dataset.ss || sel.multiple || sel.size > 1) return;
      if (sel.closest('.ss') || sel.closest('.topbar') || sel.closest('.sidebar') || sel.closest('dialog')) return;
      if (sel.hidden || sel.closest('[hidden]')) return;
      const wrap = document.createElement('span');
      wrap.className = 'ss';
      sel.parentNode.insertBefore(wrap, sel);
      wrap.appendChild(sel);
      sel.classList.add('ss-native');
      sel.dataset.ss = '1';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ss-trigger';
      btn.setAttribute('aria-haspopup', 'listbox');
      btn.setAttribute('aria-expanded', 'false');
      const labelNode = sel.closest('label')?.childNodes[0];
      const labelText = sel.getAttribute('aria-label') || (labelNode && labelNode.nodeType === 3 ? labelNode.textContent.trim() : '') || sel.name || 'option';
      btn.setAttribute('aria-label', 'Choose ' + labelText);
      const text = document.createElement('span');
      text.className = 'ss-text';
      const caret = document.createElement('span');
      caret.className = 'ss-caret';
      caret.setAttribute('aria-hidden', 'true');
      btn.append(text, caret);
      const panel = document.createElement('div');
      panel.className = 'ss-panel';
      panel.setAttribute('role', 'listbox');
      panel.hidden = true;
      wrap.append(btn, panel);
      const sync = () => {
        const opt = sel.options[sel.selectedIndex];
        text.textContent = opt ? opt.textContent.replace(/\s+/g, ' ').trim() : '';
        text.classList.toggle('is-placeholder', !sel.value);
        btn.disabled = sel.disabled;
      };
      const build = () => {
        panel.innerHTML = '<div class="ss-searchrow"><input class="ss-search" type="search" placeholder="Search" aria-label="Search options" autocomplete="off"></div><div class="ss-options"></div>';
        const list = panel.querySelector('.ss-options');
        [...sel.options].forEach((opt, i) => {
          if (opt.hidden) return;
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'ss-option' + (i === sel.selectedIndex ? ' is-selected' : '');
          b.setAttribute('role', 'option');
          b.setAttribute('aria-selected', String(i === sel.selectedIndex));
          b.dataset.index = String(i);
          if (opt.disabled) b.disabled = true;
          const span = document.createElement('span');
          span.textContent = opt.textContent.replace(/\s+/g, ' ').trim();
          b.appendChild(span);
          list.appendChild(b);
        });
        if (!list.children.length) {
          const none = document.createElement('span');
          none.className = 'ss-empty';
          none.textContent = 'No options';
          list.appendChild(none);
        }
      };
      const close = () => {
        panel.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
        if (panel.dataset.ssFloat && panel.parentElement === document.body && wrap.isConnected) {
          wrap.appendChild(panel);
          delete panel.dataset.ssFloat;
        }
      };
      const open = () => {
        if (sel.disabled) return;
        document.querySelectorAll('.ss-panel').forEach((p) => { if (p !== panel) p.hidden = true; });
        build();
        if (panel.parentElement !== document.body) {
          const id = 'ssp-' + Math.random().toString(36).slice(2, 9);
          panel.id = id;
          panel.dataset.ssOwner = id;
          panel.dataset.ssFloat = '1';
          document.body.appendChild(panel);
        }
        panel.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        panel.classList.add('ss-panel--fixed');
        const r = btn.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const width = Math.max(220, Math.min(r.width, vw - 16));
        panel.style.width = Math.round(width) + 'px';
        panel.style.left = Math.round(Math.min(Math.max(8, r.left), Math.max(8, vw - width - 8))) + 'px';
        const below = Math.round(vh - r.bottom - 8);
        const above = Math.round(r.top - 8);
        const wanted = Math.min(340, Math.max(120, panel.scrollHeight || 240));
        const placeAbove = below < Math.min(wanted, 220) && above > below;
        const room = Math.max(120, placeAbove ? above : below);
        const height = Math.min(wanted, room);
        panel.style.maxHeight = Math.round(height) + 'px';
        panel.style.top = Math.round(placeAbove ? Math.max(8, r.top - height - 4) : Math.min(r.bottom + 4, vh - height - 8)) + 'px';
        const search = panel.querySelector('.ss-search');
        if (search) { search.value = ''; search.focus(); }
        filterSS(panel);
        panel.querySelector('.is-selected')?.scrollIntoView({block: 'nearest'});
      };
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (panel.hidden) open(); else close();
      });
      panel.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const opt = ev.target.closest('.ss-option');
        if (!opt) return;
        sel.selectedIndex = Number(opt.dataset.index);
        sel.dispatchEvent(new Event('change', {bubbles: true}));
        sync();
        close();
      });
      panel.addEventListener('input', (ev) => { if (ev.target.classList.contains('ss-search')) filterSS(panel); });
      sel.addEventListener('change', sync);
      sync();
    });
  }
  function bindSelects() {
    document.querySelectorAll('body > .ss-panel').forEach((p) => p.remove());
    if (!ssBound) {
      ssBound = true;
      document.addEventListener('click', (ev) => {
        document.querySelectorAll('.form-menu[open]').forEach((d) => {
          if (!d.contains(ev.target) || ev.target.closest('.menu button')) d.open = false;
        });
        if (ev.target.closest('.ss') || ev.target.closest('.ss-panel')) return;
        document.querySelectorAll('.ss-panel').forEach((p) => { p.hidden = true; });
      });
      document.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Escape') return;
        document.querySelectorAll('.ss-panel').forEach((p) => { p.hidden = true; });
      });
      window.addEventListener('resize', () => {
        document.querySelectorAll('.ss-panel').forEach((p) => { p.hidden = true; });
      });
      window.addEventListener('scroll', (ev) => {
        const inside = ev.target && ev.target.nodeType === 1 && ev.target.closest('.ss-panel');
        if (inside) return;   // scrolling the option list is not leaving the control
        document.querySelectorAll('.ss-panel').forEach((p) => {
          p.hidden = true;
          if (p.dataset.ssFloat && p.parentElement === document.body) p.remove();
        });
      }, true);
    }
    enhanceSelects();
  }

  function bindRegisterFilters(rerender) {
    document.querySelectorAll('[data-filter]').forEach((form) => {
      const key = form.dataset.filter;
      if (!FILTERS[key]) return;
      const apply = () => { FILTERS[key] = {...FILTERS[key], ...Object.fromEntries(new FormData(form))}; if (key === 'invoices' || key === 'invoiceReturns') { INVOICE_PAGE = 1; RETURN_PAGE = 1; } if (key === 'payments') PAY_PAGE = 1; if (key === 'parties') PARTY_PAGE = 1; };
      let searchTimer = 0;
      form.addEventListener('input', (ev) => {
        apply();
        const {name} = ev.target;
        const pos = ev.target.selectionStart;
        const restore = () => {
          const again = document.querySelector(`[data-filter="${key}"] [name="${name}"]`);
          if (!again) return;
          again.focus({preventScroll: true});
          try { again.setSelectionRange(pos, pos); } catch {}
        };
        if (ev.target.matches('input[type="search"], input[type="text"]')) {
          clearTimeout(searchTimer);
          searchTimer = setTimeout(() => { rerender(); requestAnimationFrame(restore); }, 150);
          return;
        }
        rerender();
      });
      form.addEventListener('change', () => { apply(); rerender(); });
    });
    document.querySelectorAll('[data-filter-reset]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.filterReset;
      FILTERS[key] = Object.fromEntries(Object.keys(FILTERS[key] || {}).map((k) => [k, '']));
      rerender();
    }));
  }

  function bindSettingsView(rerender, notify) {
    bindCommunications(rerender, notify, navigate, invoiceRows);
    if (document.querySelector('[data-feature-preset], [data-feature-open], [data-feature-apply]')) bindFeatures({rerender, notify});
    document.querySelectorAll('[data-settings-save="inventory"], [data-settings-save="manufacturing"]').forEach((form) => {
      const saved = SETTINGS_STATE[form.dataset.settingsSave];
      if (!saved) return;
      for (const [name, value] of Object.entries(saved)) {
        const el = form.elements[name];
        if (el && !el.disabled) el.value = value;
      }
    });
    document.querySelectorAll('[data-settings-save]').forEach((f) => f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (f.dataset.settingsSave === 'sales') {
        const v = Object.fromEntries(new FormData(f));
        const days = Math.max(0, Math.min(365, Number(v.defaultTerms) || 0));
        updateSettingsSection('sales', {defaultTerms: days}, {reason: 'Sales default terms saved', actor: currentUser().name});
        for (const kind of ['sales', 'purchase']) {
          INV_DRAFT[kind].terms = String(days);
          if (INV_DRAFT[kind].date) INV_DRAFT[kind].due = new Date(Date.parse(INV_DRAFT[kind].date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
        }
        notify('Sales and purchase default terms saved. New drafts use the new terms; posted documents are unchanged.');
        rerender();
        return;
      }
      if (f.dataset.settingsSave === 'assets-settings') {
        const v = Object.fromEntries(new FormData(f));
        updateSettingsSection('assets', {
          defaultView: v.defaultView === 'comprehensive' ? 'comprehensive' : 'basic',
          defaultLife: Math.max(1, Math.min(50, Number(v.defaultLife) || 7)),
          defaultMethod: v.defaultMethod === 'reducing balance' ? 'reducing balance' : 'straight line',
        }, {reason: 'Asset defaults saved', actor: currentUser().name});
        notify('Asset defaults saved. They apply to new assets and the default register view.');
        rerender();
        return;
      }
      if (f.dataset.settingsSave === 'company') {
        const v = Object.fromEntries(new FormData(f));
        const box = f.querySelector('.ms');
        const chosen = box ? [...box.querySelectorAll('input[type=checkbox]:checked')].map((b) => b.value) : CURRENCIES.allowed;
        updateSettingsSection('company', {legalName: v.legalName || SETTINGS_STATE.company.legalName, tradingName: v.tradingName || SETTINGS_STATE.company.tradingName, taxId: v.taxId || '', registration: v.registration || '', fiscalYear: v.fiscalYear || '', currentPeriod: v.currentPeriod || '', currency: v.currency || SETTINGS_STATE.company.currency, weekStart: v.weekStart || 'Monday', timezone: v.timezone || 'Asia/Karachi', dateFormat: v.dateFormat || 'DD MMM YYYY', address: v.address || '', city: v.city || '', country: v.country || '', phone: v.phone || '', email: v.email || '', website: v.website || ''}, {reason: 'Company settings saved', actor: currentUser().name});
        CURRENCIES.primary = v.currency || CURRENCIES.primary;
        CURRENCIES.allowed = chosen.length ? [...new Set([CURRENCIES.primary, ...chosen])] : [CURRENCIES.primary];
        notify('Company settings saved for this session.');
        rerender();
        return;
      }
      if (f.dataset.settingsSave === 'approvals') {
        const v = Object.fromEntries(new FormData(f));
        Object.assign(APPROVAL_POLICY, {reviewAbove: v.reviewAbove || '0.00', selfApproval: v.selfApproval || 'Not permitted', stages: v.stages || '1', secondAbove: v.secondAbove || '0.00', secondApprover: v.secondApprover || 'A. Rehman', periodLock: v.periodLock || 'Requires checklist and sign-off', reopenAuthority: v.reopenAuthority || 'Business administrator only', closedPeriod: v.closedPeriod || 'Administrator, with reason', correction: v.correction || ''});
        notify('Approval and period policy saved for this session.');
        rerender();
        return;
      }
      if (f.dataset.settingsSave === 'numbering') {
        const v = Object.fromEntries(new FormData(f));
        const set = (name, prefix, next) => {
          NUMBERING[name].prefix = prefix;
          NUMBERING[name].next = Math.max(1, Number(next) || 1);
          NUMBERING[name].padding = Math.max(2, Math.min(8, Number(v.padding) || 4));
        };
        set('journal', v.journalPrefix || 'JV', v.journalNext);
        set('sales', v.salesPrefix || 'SI-', v.salesNext);
        set('purchase', v.purchasePrefix || 'PI-', v.purchaseNext);
        set('payment', v.paymentPrefix || 'PAY', v.paymentNext);
        set('receipt', v.receiptPrefix || 'RCPT', v.receiptNext);
        notify(`Numbering saved. The next journal is ${NUMBERING.journal.prefix}-MM-YYYY-${String(NUMBERING.journal.next).padStart(NUMBERING.journal.padding, '0')}.`);
        rerender();
        return;
      }
      if (f.dataset.settingsSave === 'defaults') {
        const v = Object.fromEntries(new FormData(f));
        const label = (code) => {
          const account = accounts().find((entry) => entry.code === code);
          return account ? `${code} · ${account.name}` : code;
        };
        if (v.ar) updateSettingsSection('sales', {receivableControl: label(v.ar)}, {reason: 'Receivable control mapping saved', actor: currentUser().name});
        if (v.ap) updateSettingsSection('purchases', {payableControl: label(v.ap)}, {reason: 'Payable control mapping saved', actor: currentUser().name});
        const inventoryPatch = {};
        if (v.inventory) inventoryPatch.inventoryAccount = label(v.inventory);
        if (v.rounding) inventoryPatch.roundingAccount = label(v.rounding);
        if (v.bank) inventoryPatch.bankControl = label(v.bank);
        if (v.cash) inventoryPatch.cashControl = label(v.cash);
        if (Object.keys(inventoryPatch).length) updateSettingsSection('inventory', inventoryPatch, {reason: 'Inventory and cash control mappings saved', actor: currentUser().name});
        notify('Control account mappings saved. New postings use the new accounts; existing documents retain their original mappings.');
        rerender();
        return;
      }
      if (['inventory', 'manufacturing'].includes(f.dataset.settingsSave)) {
        updateSettingsSection(f.dataset.settingsSave, Object.fromEntries(new FormData(f)), {reason: `${f.dataset.settingsSave} defaults saved`, actor: currentUser().name});
        notify('Defaults saved for this session. They now fill the corresponding forms.');
        rerender();
        return;
      }
      notify('Settings saved for this session. A real deployment versions these values and applies them from their effective date.');
      rerender();
    }));
    document.querySelector('[data-person-new]')?.addEventListener('click', () => { PERSON_EDIT = ''; rerender(); });
    document.querySelector('[data-person-cancel]')?.addEventListener('click', () => { PERSON_EDIT = ''; rerender(); });
    document.querySelectorAll('[data-person-open]').forEach((tr) => tr.addEventListener('click', (ev) => { if (ev.target.closest('button')) return; PERSON_EDIT = tr.dataset.personOpen; rerender(); }));
    document.querySelectorAll('[data-person-toggle]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const person = PEOPLE.find((p) => p.email === b.dataset.personToggle);
      if (!person) return;
      if (person.role === 'Business owner' && person.status === 'Active') { notify('Transfer the protected owner role before suspending the current owner.'); return; }
      person.status = person.status === 'Active' ? 'Suspended' : 'Active';
      notify(`${person.name} ${person.status === 'Active' ? 'reactivated' : 'suspended'}.`);
      rerender();
    }));
    document.querySelector('[data-role-check]')?.addEventListener('submit', (ev) => {
      ev.preventDefault(); const f = ev.target; const v = Object.fromEntries(new FormData(f)); const r = ROLES.find((x) => x.id === v.role);
      if (!r) return; const allowed = r.protected || r.permissions.includes(v.permission);
      const box = document.querySelector('[data-role-check-result]'); if (box) box.innerHTML = `<div class="record-summary"><div><small>Role</small>${e(r.name)}</div><div><small>Permission</small>${e(v.permission)}</div><div><small>Decision</small>${badge(allowed ? 'Allowed' : 'Denied', allowed ? 'good' : 'warn')}</div></div><p class="form-note">The server must enforce this same decision on every request, export and API call; the screen alone is not authorization.</p>`;
    });
    document.querySelector('[data-people-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      if (!form.reportValidity()) return;
      const v = Object.fromEntries(new FormData(form));
      const editing = v.editingEmail || '';
      const existing = editing ? PEOPLE.find((p) => p.email === editing) : null;
      if (!editing && PEOPLE.some((p) => p.email.toLowerCase() === v.email.toLowerCase())) { notify('That email already has access.'); return; }
      if (v.role === 'Business owner' && (!existing || existing.role !== 'Business owner') && PEOPLE.some((p) => p.role === 'Business owner' && p.status === 'Active')) { notify('The protected owner role already has an active holder. Transfer owner authority instead.'); return; }
      if (existing && existing.role === 'Business owner' && v.role !== 'Business owner' && PEOPLE.filter((p) => p.role === 'Business owner' && p.status === 'Active').length <= 1) { notify('One active owner must remain. Transfer owner authority first.'); return; }
      const record = {name: v.name, email: v.email, phone: v.phone || '', role: v.role, scope: v.scope || '—', status: v.status || 'Invited'};
      if (existing) Object.assign(existing, record); else PEOPLE.push(record);
      PERSON_EDIT = '';
      notify(existing ? 'Person updated.' : 'Invitation recorded for this session. Delivery and acceptance need the backend.');
      rerender();
    });
    document.querySelector('[data-role-new]')?.addEventListener('click', () => { ROLE_EDIT = ''; rerender(); });
    document.querySelector('[data-role-cancel]')?.addEventListener('click', () => { ROLE_EDIT = ''; rerender(); });
    document.querySelectorAll('[data-role-open]').forEach((tr) => tr.addEventListener('click', () => { ROLE_EDIT = tr.dataset.roleOpen; rerender(); }));
    document.querySelector('[data-role-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      if (!form.reportValidity()) return;
      const v = Object.fromEntries(new FormData(form));
      const permissions = [...form.querySelectorAll('input[name="permissions"]:checked')].map((b) => b.value);
      if (!permissions.length) { notify('Choose at least one permission.'); return; }
      const editingId = v.editingId || '';
      const role = editingId ? ROLES.find((r) => r.id === editingId) : null;
      if (role && role.protected) { notify('The protected owner role cannot be edited.'); return; }
      if (role) {
        if (ROLES.some((r) => r.id !== role.id && r.name.toLowerCase() === v.name.toLowerCase())) { notify('That role name already exists.'); return; }
        const oldName = role.name;
        role.name = v.name;
        role.description = v.description || '';
        role.permissions = permissions;
        PEOPLE.filter((p) => p.role === oldName).forEach((p) => { p.role = role.name; });
        notify('Role updated.');
      } else {
        if (ROLES.some((r) => r.name.toLowerCase() === v.name.toLowerCase())) { notify('That role name already exists.'); return; }
        ROLES.push({id: 'role-' + String(ROLES.length + 1), name: v.name, description: v.description || '', permissions, protected: false});
        notify('Role created.');
      }
      ROLE_EDIT = '';
      rerender();
    });
    document.querySelectorAll('[data-cf-edit]').forEach((b) => b.addEventListener('click', () => { CUSTOM_FIELD_EDIT = b.dataset.cfEdit; rerender(); }));
    document.querySelector('[data-cf-cancel]')?.addEventListener('click', () => { CUSTOM_FIELD_EDIT = ''; rerender(); });
    document.querySelectorAll('[data-cf-archive]').forEach((b) => b.addEventListener('click', () => {
      const result = archiveCustomField(b.dataset.cfArchive, {reason: 'Archived in Settings → Forms & fields'});
      if (!result.ok) { notify(result.reason); return; }
      CUSTOM_FIELD_EDIT = '';
      notify('Field archived. Historical values and its definition are retained.');
      rerender();
    }));
    document.querySelectorAll('[data-cf-restore]').forEach((b) => b.addEventListener('click', () => {
      const result = restoreCustomField(b.dataset.cfRestore);
      if (!result.ok) { notify(result.reason); return; }
      notify('Field restored to its form.');
      rerender();
    }));
    document.querySelectorAll('[data-form-layout-target]').forEach((b) => b.addEventListener('click', () => { FORM_LAYOUT_TARGET = b.dataset.formLayoutTarget; rerender(); }));
    document.querySelector('[data-form-layout-reset]')?.addEventListener('click', (ev) => {
      const form = ev.currentTarget.dataset.formLayoutReset;
      const result = resetFormLayout(form);
      if (!result.ok) { notify(result.reason); return; }
      notify(`${form} layout restored to defaults.`);
      rerender();
    });
    document.querySelector('[data-form-layout-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      const target = form.dataset.formLayoutForm;
      for (const row of form.querySelectorAll('[data-layout-row]')) {
        const key = row.dataset.layoutRow;
        const result = setFormField(target, key, {
          visible: row.querySelector('[data-layout-visible]').checked,
          required: row.querySelector('[data-layout-required]').checked,
          readOnly: row.querySelector('[data-layout-readonly]').checked,
          order: Number(row.querySelector('[data-layout-order]').value) || 0,
          defaultValue: row.querySelector('[data-layout-default]').value,
          conditionField: row.querySelector('[data-layout-condition-field]').value,
          conditionValue: row.querySelector('[data-layout-condition-value]').value,
          permission: row.querySelector('[data-layout-permission]').value,
        }, {bumpVersion: false});
        if (!result.ok) { notify(result.reason); return; }
      }
      const layout = layoutFor(target);
      layout.version = Number(layout.version || 1) + 1;
      layout.history = [...(layout.history || []), {at: '2026-12-03', action: 'Layout saved', by: 'A. Rehman', version: layout.version}];
      notify(`${target} layout saved as version ${layout.version}.`);
      rerender();
    });
    document.querySelector('[data-field-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      if (!form.reportValidity()) return;
      const v = Object.fromEntries(new FormData(form));
      const editing = v.editingId || '';
      const options = String(v.options || '').split(',').map((x) => x.trim()).filter(Boolean);
      const extras = {
        section: v.section || 'Custom fields', order: Number(v.order) || 0,
        readOnly: v.readOnly === 'yes', defaultValue: v.defaultValue || '',
        conditionField: v.conditionField || '', conditionValue: v.conditionValue || '',
        permission: v.permission || '', scope: v.scope || 'header', dimension: v.dimension || '',
        register: v.register !== 'no', report: v.report !== 'no', referenceEntity: v.referenceEntity || '',
      };
      if (editing) {
        const current = allCustomFields().find((f) => f.id === editing);
        const result = updateCustomField(editing, {name: v.name, type: v.type, required: v.required === 'yes', help: v.help || '', options, ...extras, summary: 'Edited in Settings → Forms & fields'});
        if (!result.ok) { notify(result.reason); return; }
        CUSTOM_FIELD_EDIT = '';
        notify(`Field saved as version ${result.field.version} for ${current?.form || 'the form'}.`);
      } else {
        const result = addCustomField({form: v.form, name: v.name, type: v.type, required: v.required === 'yes', help: v.help || '', options, ...extras});
        if (!result.ok) { notify(result.reason); return; }
        notify('Custom field added to the form for this session.');
      }
      rerender();
    });
    document.querySelector('[data-view-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      if (!form.reportValidity()) return;
      const v = Object.fromEntries(new FormData(form));
      SAVED_VIEWS.push({name: v.name, scope: v.scope, detail: (v.detail || 'Default columns') + (v.shared === 'no' ? ' · private' : ' · shared')});
      notify('View saved for this session.');
      rerender();
    });
    document.querySelectorAll('[data-print-edit]').forEach((tr) => tr.addEventListener('click', () => {
      navigate({module: 'settings', tab: 'print', mode: 'editor', form: 'print-template', code: tr.dataset.printEdit});
    }));
    document.querySelectorAll('[data-print-edit-old]').forEach((tr) => tr.addEventListener('click', () => {
      const t = PRINT_TEMPLATES.find((x) => x.name === tr.dataset.printEditOld);
      const form = document.querySelector('[data-print-form]');
      if (!t || !form) return;
      form.elements.editingName.value = t.name;
      form.elements.document.value = t.document;
      form.elements.name.value = t.name;
      form.elements.size.value = t.size;
      form.elements.copies.value = t.copies || 1;
      form.elements.footer.value = t.footer;
      form.elements.logo.value = t.logo ? 'yes' : 'no';
      form.elements.qr.value = t.qr ? 'yes' : 'no';
      form.elements.margin.value = t.margin || 12;
    }));
    document.querySelector('[data-print-cancel]')?.addEventListener('click', () => rerender());
    document.querySelector('[data-print-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      if (!form.reportValidity()) return;
      const v = Object.fromEntries(new FormData(form));
      const rec = {document: v.document, name: v.name, size: v.size, logo: v.logo === 'yes', qr: v.qr === 'yes', copies: Number(v.copies) || 1, margin: Number(v.margin) || 12, footer: v.footer};
      const editing = v.editingName;
      if (editing) { const t = PRINT_TEMPLATES.find((x) => x.name === editing); if (t) Object.assign(t, rec); notify('Print template updated for this session.'); }
      else { if (PRINT_TEMPLATES.some((t) => t.name === rec.name)) { notify('That template name already exists.'); return; } PRINT_TEMPLATES.push(rec); notify('Print template added for this session.'); }
      rerender();
    });
    document.querySelector('[data-period-toggle]')?.addEventListener('click', () => {
      if (periodLocked('2026-11-30')) { unlockPeriod('2026-11-01', '2026-11-30'); notify('November 2026 reopened for this session.'); } else { lockPeriod('2026-11-01', '2026-11-30'); notify('November 2026 locked for this session.'); }
      rerender();
    });
  }

  const projectsView = () => projectsScreen(getCompany());

  const PLANNED = {
    parties: ['Parties', 'One register for customers and suppliers: type, group, tax identity, currency, credit limit, payment terms, opening and current balance, overdue amount and status. Opening a party shows its ledger, its documents and its ageing in one place.', ['Credit limits and payment terms per party', 'Allowed projects and locations, chosen on the party form', 'Opening balance and running ledger', 'Documents, allocations and ageing', 'Hold, block and reactivate']],
    registers: ['Registers', 'Document registers by type — sales invoices, purchase invoices, payments and journals — filtered by party, date range, amount and state. This answers “every transaction with this party in this period” without opening the ledger.', ['Filter by party, type, period, amount, state', 'Column totals and export', 'Row opens the document']],
    payments: ['Payments', 'Money in and money out settled against the party\'s open invoices or bills. Each row picks the document, the method and the cash or bank sub-account, shows the system outstanding and records the amount set off, so one payment can settle several documents in full or in part. Tax belongs to the invoice, not here.', ['Receipts and supplier payments', 'A row per invoice or bill, fetched by party', 'System outstanding, partial or full set-off', 'Numbered PAY- and RCPT- in month and year order']],
    banking: ['Banking & cash', 'Bank and cash accounts with balances and a cash-flow strip, a register per account, and reconciliation with statement import, suggested matches and unmatched lines. A reconciliation cannot be closed with a difference.', ['Bank and cash account list', 'Each bank or cash sub-account records its allowed projects and locations', 'Cash-flow summary', 'Account register', 'Statement import and reconciliation']],
    items: ['Items', 'Light item master for accounting: code, name, unit, income account, expense account, tax treatment and an “inventory tracked” flag. Tracked items are the only ones the Inventory module will value.', ['Sell and buy accounts per item', 'Tax treatment', 'Inventory-tracked flag', 'No quantities or valuation here']],
    sales: ['Sales invoices', 'Customer invoice with item or free-text lines, tax, due date and payment terms. Posting creates a receivable open item, updates the party balance and writes the ledger entry.', ['Line items with tax', 'Due date and terms', 'Submit, cancel with reversal, print', 'Credit note against the original']],
    purchases: ['Purchase invoices', 'Supplier bill mirroring the sales invoice, posting to payables and to expense or inventory-clearing. Used for expenses when the Buying module is off, and as the accounting record of a bill when it is on.', ['Line items with tax', 'Due date and terms', 'Expense or inventory clearing', 'Cancel with reversal']],
  };

  function planned(id) {
    const [title, text, contains] = PLANNED[id] || ['Being built', 'This page is mapped but not built yet.', []];
    return `<section class="panel">
      <div class="panel-head"><h2>${e(title)}</h2>${badge('Being built')}</div>
      <div class="panel-body">
        <p>${e(text)}</p>
        <div class="section-title">What it will contain</div>
        <ul class="contract-list">${contains.map((c) => `<li>${e(c)}</li>`).join('')}</ul>
        <div class="callout"><strong>Not connected yet.</strong> This page is part of the agreed accounting map. It does not post, allocate or change any balance.</div>
        <p class="form-note">Full page map: docs/design/ACCOUNTING_MODULE_MAP.md.</p>
      </div>
    </section>`;
  }

  function addInvoiceFromOrder({kind, party, date, due, reference = '', description = '', lines = [], order = ''}) {
    const clean = lines.map((l) => ({item: l.item, account: l.account, project: l.project || '', qty: String(l.qty), price: String(l.price), discountType: l.discountType || '', discountValue: l.discountValue || '', tax: String(l.tax)}));
    const totals = invoiceTotals(kind, clean);
    const id = nextInvoiceNumber(kind);
    INVOICES.push({id, kind, state: 'draft', party, date, due, terms: String(SETTINGS_STATE.sales.defaultTerms ?? 30), reference, location: 'HQ', description, lines: clean, withholding: [], advances: [], taxAuthority: '', discount: totals.discount, net: totals.net, tax: totals.tax, gross: totals.gross, netDue: round2(totals.net + totals.tax), session: true, sourceOrder: order, files: [], accountingPolicy: {taxAfterDiscount: TAX_AFTER_DISCOUNT}});
    auditDoc('order-convert', id, `Created from ${order || 'order'}`, kind);
    return id;
  }

  function addPosSale({party = 'Walk-in customer', date, lines = [], tenders = [], profile = '', reference = '', location = 'HQ'}) {
    const saleLines = lines.map((line) => ({...line, account: line.account || (ITEMS.find((item) => item.code === line.item) || {}).income || '402001'}));
    const totals = invoiceTotals('sales', saleLines);
    const gross = round2(totals.net + totals.tax);
    const paid = round2((tenders || []).reduce((n, t) => n + (Number(t.amount) || 0), 0));
    if (paid + 0.005 < gross) throw new Error(`Tendered ${paid.toFixed(2)} is less than the ${gross.toFixed(2)} sale total.`);
    const change = round2(Math.max(paid - gross, 0));
    const settlement = [];
    for (const t of tenders || []) {
      const amount = round2(Number(t.amount) || 0);
      if (!(amount > 0)) continue;
      const sub = CASH_BANK.find((c) => c.code === t.accountCode || c.name === t.account);
      settlement.push({amount, method: t.method || 'cash', methodId: t.methodId || '', account: t.account || '', accountCode: t.accountCode || '', accountControl: sub ? sub.control : '', changeAllowed: !!t.changeAllowed || t.method === 'cash'});
    }
    let changeLeft = change;
    for (let i = settlement.length - 1; i >= 0 && changeLeft > 0.005; i--) {
      if (!settlement[i].changeAllowed) continue;
      const take = Math.min(settlement[i].amount, changeLeft);
      settlement[i].amount = round2(settlement[i].amount - take);
      changeLeft = round2(changeLeft - take);
    }
    let remaining = gross;
    for (const s of settlement) {
      s.amount = round2(Math.min(s.amount, remaining));
      remaining = round2(Math.max(0, remaining - s.amount));
    }
    if (changeLeft > 0.005) throw new Error('Change can only be returned through a cash or change-enabled payment method.');
    const allocations = settlement.filter((a) => a.amount > 0).map((a) => ({allocationId: nextAllocationId(), id: '', amount: a.amount, method: a.method, methodId: a.methodId, account: a.account, accountCode: a.accountCode, accountControl: a.accountControl}));
    const id = nextInvoiceNumber('sales');
    allocations.forEach((a) => { a.id = id; });
    const invoice = {id, kind: 'sales', state: 'posted', party, date, due: date, terms: '0', reference: reference || profile || 'POS', location, description: `POS sale ${profile || ''}`.trim(), lines: saleLines, withholding: [], advances: [], taxAuthority: '', discount: totals.discount, net: totals.net, tax: totals.tax, gross: totals.gross, netDue: gross, session: true, source: 'POS', files: [], accountingPolicy: {taxAfterDiscount: TAX_AFTER_DISCOUNT}};
    INVOICES.push(invoice);
    freezeInvoicePosting(invoice, 'sales');
    const number = nextDocNumber('receipt', date);
    NUMBERING.receipt.next = (NUMBERING.receipt.next || 1) + 1;
    const posPayment = {id: number, date, party, account: allocations.length > 1 ? `${allocations.length} accounts` : (allocations[0]?.account || ''), amount: gross, direction: 'receive', method: allocations.length > 1 ? 'Split tender' : (allocations[0]?.method || 'cash'), reference: reference || '', notes: `POS sale ${profile || ''}`.trim(), against: id, allocations, advance: 0, tenders: (tenders || []).map((t) => ({...t, amount: round2(Number(t.amount) || 0)})), settledTenders: settlement.filter((t) => t.amount > 0), change, session: true};
    PAYMENTS.push(posPayment);
    logPaymentSettlement(posPayment);
    validatePaymentProjection(posPayment);
    auditDoc('pos-sale', id, `${profile || 'POS'} · ${money(gross)}`, 'sales');
    return {id, paymentId: number, totals, change, issuedIdentity: invoice.issuedIdentity};
  }

  function addPosReturn({invoiceId, date, lines = [], reason = 'Customer return', refund = null, till = '', warehouse = '', restock = true, cost = 0}) {
    const inv = INVOICES.find((i) => i.id === invoiceId);
    if (!inv || inv.kind !== 'sales') throw new Error('Choose a completed POS sale.');
    if ((inv.state || 'posted') !== 'posted') throw new Error('Only a posted sale can be returned.');
    assertChronology(date, [{date: inv.date, label: `POS sale ${inv.id}`}], 'POS return');
    const sourceLines = inv.lines || [];
    const seen = new Set();
    const clean = lines.map((l) => {
      const sourceIndex = Number(l.sourceLine) > 0 ? Number(l.sourceLine) - 1 : sourceLines.findIndex((original, index) => original.item === l.item && !seen.has(index + 1));
      const original = sourceLines[sourceIndex] || l;
      const sourceLine = sourceIndex >= 0 ? sourceIndex + 1 : 0;
      if (sourceLine && seen.has(sourceLine)) throw new Error(`Line ${sourceLine} appears more than once in this POS return.`);
      if (sourceLine) seen.add(sourceLine);
      const originalQty = Number(original.qty) || Number(l.qty) || 1;
      const originalNet = invLineNet(original);
      const taxPolicy = inv.accountingPolicy?.taxAfterDiscount ?? inv.taxAfterDiscount ?? TAX_AFTER_DISCOUNT;
      const originalTax = mathLineTax(original, {taxAfterDiscount: taxPolicy});
      const prior = priorReturnState('sales', inv.id, sourceLine, original, originalNet, originalTax);
      const qty = roundQuantity(Number(l.returnQty), original.item);
      const available = roundQuantity(originalQty - prior.qty, original.item);
      if (qty > available + (0.5 / (10 ** quantityPrecision(original.item)))) throw new Error(`Return quantity for ${original.item} exceeds the ${available} remaining on the original line.`);
      const allocation = allocateReturnLine(original, qty, prior, taxPolicy, originalTax);
      const unitNet = originalQty ? originalNet / originalQty : Number(l.price) || 0;
      return {item: original.item || l.item, account: original.account || l.account, qty: original.qty || l.qty, returnQty: String(qty), price: String(round2(unitNet)), unitNet: String(unitNet), originalQty, originalNet, originalTax, taxAfterDiscount: taxPolicy, tax: original.tax ?? l.tax, discount: Number(l.discount) || 0, restock: l.restock !== false, cost: round2(Number(l.cost) || 0), discountType: '', discountValue: '', added: false, sourceLine, condition: l.condition || 'sellable', netAmount: allocation.net, taxAmount: allocation.tax, gross: allocation.gross};
    }).filter((l) => Number(l.returnQty) > 0);
    if (!clean.length) throw new Error('Choose at least one line and quantity to return.');
    for (const l of clean) {
      const original = sourceLines[(Number(l.sourceLine) || 0) - 1] || l;
      const prior = priorReturnState('sales', inv.id, l.sourceLine, original, invLineNet(original), mathLineTax(original, {taxAfterDiscount: inv.accountingPolicy?.taxAfterDiscount ?? inv.taxAfterDiscount ?? TAX_AFTER_DISCOUNT}));
      const available = roundQuantity(Number(original.qty || l.qty) - prior.qty, original.item);
      if (Number(l.returnQty) > available + (0.5 / (10 ** quantityPrecision(original.item)))) throw new Error(`Return quantity for ${l.item} exceeds the ${available} remaining on the original line.`);
    }
    const totals = clean.reduce((sum, line) => { const calc = retLineCalc(line); return {net: round2(sum.net + calc.net), tax: round2(sum.tax + calc.tax), gross: round2(sum.gross + calc.gross)}; }, {net: 0, tax: 0, gross: 0});
    const net = totals.net, tax = totals.tax;
    const gross = totals.gross;
    if (gross <= 0) throw new Error('The return has no value.');
    if (gross > inv.gross - returnedFor('sales', inv.id) + 0.005) throw new Error('The return is more than the sale still carries.');
    const retId = 'SR-2026-' + String(RET_SEQ.sales++);
    const restockCost = round2(clean.filter((l) => l.restock).reduce((n, l) => n + l.cost, 0));
    const stockByAccount = new Map();
    for (const l of clean.filter((x) => x.restock && x.cost > 0)) {
      const item = ITEMS.find((i) => i.code === l.item) || {};
      const key = `${itemAccountFor('inventory', item) || '103001'}|${itemAccountFor('cogs', item) || '501001'}`;
      stockByAccount.set(key, round2((stockByAccount.get(key) || 0) + l.cost));
    }
    const stockPosting = [];
    for (const [key, value] of stockByAccount) {
      const [inventory, cogs] = key.split('|');
      stockPosting.push({account: inventory, party: '', debit: value, credit: 0, location: warehouse}, {account: cogs, party: '', debit: 0, credit: value, location: warehouse});
    }
    const returnControl = inv.controlAccount || inv.posting?.controlAccount || receivableControl();
    const posReturn = {id: retId, invoiceId: inv.id, date, party: inv.party, net, tax, gross, reason, notes: `POS return${till ? ' · ' + till : ''}`, lines: clean, session: true, source: 'POS', taxAuthority: inv.taxAuthority || TAX_DEFAULT_AUTHORITIES.output, warehouse, restock, restockCost, controlAccount: returnControl, accountingPolicy: inv.accountingPolicy || {taxAfterDiscount: true}, cost: round2(Number(cost) || 0), postingLines: [{account: '404001', party: '', debit: net, credit: 0}, {account: '202001', party: '', debit: tax, credit: 0}, {account: returnControl, party: inv.party, debit: 0, credit: gross}, ...stockPosting]};
    RETURNS.sales.push(posReturn);
    logReturn(posReturn);
    let refundId = '';
    if (refund && refund.method && Math.abs(round2(Number(refund.amount) || 0) - gross) > 0.005) throw new Error(`The refund ${round2(Number(refund.amount) || 0).toFixed(2)} does not equal the return value ${gross.toFixed(2)}.`);
    if (refund && refund.method && refund.amount > 0) {
      const number = nextDocNumber('payment', date);
      NUMBERING.payment.next = (NUMBERING.payment.next || 1) + 1;
      const refundSub = CASH_BANK.find((c) => c.code === refund.accountCode || c.name === refund.account);
      PAYMENTS.push({id: number, date, party: inv.party, account: refund.account || '', amount: round2(refund.amount), direction: 'pay', method: refund.method, reference: till, notes: `POS refund ${retId}`, against: retId, allocations: [], advance: 0, tenders: [{...refund, accountControl: refundSub ? refundSub.control : ''}], refundKind: 'sales', controlAccount: inv.controlAccount || inv.posting?.controlAccount || receivableControl(), session: true});
      refundId = number;
    }
    auditDoc('pos-return', retId, `${inv.id} · ${money(gross)}`, 'sales');
    return {id: retId, refundId, net, tax, gross, restock, restockCost};
  }

  function abortPosSale(id, paymentId) {
    const at = '2026-11-30';
    const invoice = INVOICES.find((x) => x.id === id);
    if (invoice && ((invoice.state || 'posted') === 'posted' || PAYMENTS.some((payment) => payment.against === id && !payment.deleted))) throw new Error('A completed POS sale cannot be aborted. Use the governed document cancellation workflow so stock, settlement and accounting effects reverse together.');
    if (invoice) {
      invoice.deleted = true;
      invoice.deletedAt = at;
      invoice.deletedBy = 'POS abort';
      invoice.deletionReason = 'Aborted before completion';
      invoice.state = invoice.state === 'posted' ? 'cancelled' : 'draft';
    }
    PAYMENTS.forEach((payment) => {
      if (payment.id === paymentId || payment.against === id) {
        payment.deleted = true;
        payment.deletedAt = at;
        payment.deletedBy = 'POS abort';
        payment.deletionReason = 'Aborted before completion';
        payment.state = 'cancelled';
      }
    });
    STOCK_MOVES.forEach((movement) => {
      if (movement.invoice === id) {
        movement.cancelled = true;
        movement.cancelledAt = at;
        movement.cancelledBy = 'POS abort';
        movement.cancellationReason = 'Aborted before completion';
        movement.qty = 0;
        movement.value = 0;
        movement.effectiveValue = 0;
      }
    });
  }

  const overview = dashboard;
  /* ------------------------------------------------ canonical Core commands */
  let COMMAND_SEQ = 0;
  function commandProblem(message) { const error = new Error(message); error.command = true; throw error; }
  function resolveParty(value, type) {
    const party = PARTIES.find((p) => p.code === value || p.name === value);
    if (!party) commandProblem(`Unknown ${type} ${value}.`);
    if (party.type !== type) commandProblem(`${party.name} is a ${party.type}, not a ${type}.`);
    if ((party.status || 'Active') === 'Hold') commandProblem(`${party.name} is on credit hold.`);
    if (!resourceAllowed(type === 'customer' ? 'customers' : 'suppliers', party.code)) commandProblem(`${party.name} is outside the current resource scope.`);
    return party;
  }
  function resolveItem(value) {
    const item = ITEMS.find((i) => i.code === value || i.name === value);
    if (!item || (item.status || 'Active') === 'Archived') commandProblem(`Unknown or archived item ${value}.`);
    if (!resourceAllowed('items', item.code)) commandProblem(`${item.name} is outside the current item scope.`);
    return item;
  }
  function resolveAccount(value, label = 'account') {
    const account = accounts().find((a) => a.code === value && a.active !== false);
    if (!account) commandProblem(`Unknown or inactive ${label} ${value}.`);
    return account;
  }
  function resolveTax(kind, item, explicit) {
    if (explicit !== undefined && explicit !== '') { const n = Number(explicit); if (!(n >= 0 && n <= 100)) commandProblem('Tax rate must be from 0 to 100.'); return n; }
    const code = kind === 'sales' ? (item.salesTax || item.tax) : (item.purchaseTax || item.tax);
    const rule = TAX_RULES.find((r) => r.code === code && r.kind === (kind === 'sales' ? 'output' : 'input') && (r.status || 'Active') !== 'Archived');
    return rule ? Number(rule.rate) || 0 : 0;
  }
  function commandInvoice(kind, payload, source = {}) {
    const isSales = kind === 'sales';
    const party = resolveParty(payload.party, isSales ? 'customer' : 'supplier');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(payload.date || ''))) commandProblem('Document date must be an ISO date.');
    const due = payload.due || payload.date;
    if (due < payload.date) commandProblem('Due date cannot be before the document date.');
    const lock = postingProblem(payload.date); if (lock) commandProblem(lock);
    const lines = (payload.lines || []).map((line) => {
      const item = resolveItem(line.item);
      const account = line.account || (isSales ? item.income : (item.tracked ? '204001' : item.expense));
      resolveAccount(account, 'account');
      const qty = roundQuantity(Number(line.qty), item.code); const price = Number(line.price);
      if (!(qty > 0)) commandProblem(`Quantity for ${item.code} must be greater than zero.`);
      if (!(price >= 0)) commandProblem(`Price for ${item.code} must not be negative.`);
      return {item: item.code, account, project: line.project || '', qty: String(qty), price: String(price), discountType: line.discountType || '', discountValue: String(line.discountValue || ''), tax: String(resolveTax(kind, item, line.tax)), description: line.description || item.name};
    });
    if (!lines.length) commandProblem('At least one line is required.');
    const totals = invoiceTotals(kind, lines);
    if (!(totals.net > 0)) commandProblem('Document net total must be greater than zero.');
    if (source.recordId) {
      const linked = INVOICES.find((x) => x.kind === kind && !x.deleted && x.sourceAttribution?.recordId === source.recordId && x.sourceAttribution?.command === (isSales ? 'sales.invoice.create' : 'purchasing.bill.create'));
      if (linked) return {ok: true, status: 'reconciled', documents: [{type: isSales ? 'sales-invoice' : 'purchase-bill', id: linked.id, state: linked.state}], totals: {net: linked.net, tax: linked.tax, gross: linked.gross}, reconciled: true, message: `${linked.id} is already linked to this application record.`};
    }
    if (!isSales && payload.reference) {
      const duplicate = INVOICES.find((x) => x.kind === 'purchase' && !x.deleted && x.reference && x.reference === payload.reference);
      if (duplicate) commandProblem(`Supplier invoice ${payload.reference} is already recorded as ${duplicate.id}.`);
    }
    if (isSales && Number(party.limit) > 0) {
      const open = round2(openItems(party).reduce((n, x) => n + x.outstanding, 0));
      if (open + round2(totals.net + totals.tax) > Number(party.limit) + 0.005) commandProblem(`This document would take ${party.name} above the ${money(party.limit)} credit limit.`);
    }
    const id = nextInvoiceNumber(kind);
    const invoice = {id, kind, state: 'draft', party: party.name, date: payload.date, due, terms: String(SETTINGS_STATE.sales.defaultTerms ?? 30), reference: payload.reference || '', location: payload.location || 'HQ', description: [source.applicationName, payload.description || source.recordId || ''].filter(Boolean).join(' · '), lines, withholding: [], advances: [], taxAuthority: payload.taxAuthority || '', discount: totals.discount, net: totals.net, tax: totals.tax, gross: totals.gross, netDue: round2(totals.net + totals.tax), session: true, sourceOrder: payload.order || '', files: [], custom: {}, accountingPolicy: {taxAfterDiscount: TAX_AFTER_DISCOUNT}, sourceAttribution: {...source, command: isSales ? 'sales.invoice.create' : 'purchasing.bill.create'}};
    INVOICES.push(invoice);
    auditDoc('command-create', id, `Created by canonical ${isSales ? 'sales.invoice.create' : 'purchasing.bill.create'} from ${source.type || 'command'}`, kind);
    return {ok: true, status: 'draft', documents: [{type: isSales ? 'sales-invoice' : 'purchase-bill', id, state: 'draft'}], totals: {net: totals.net, tax: totals.tax, gross: totals.gross, discount: totals.discount}, message: `Draft ${isSales ? 'sales invoice' : 'purchase bill'} ${id} created. Core review and posting remain separate.`};
  }
  function commandJournal(payload, source = {}) {
    const lock = postingProblem(payload.date); if (lock) commandProblem(lock);
    const lines = (payload.lines || []).map((line) => {
      resolveAccount(line.account, 'journal account');
      const debit = round2(Number(line.debit) || 0), credit = round2(Number(line.credit) || 0);
      if (debit < 0 || credit < 0) commandProblem('Journal debit and credit cannot be negative.');
      if (debit && credit) commandProblem('A journal line cannot carry both debit and credit.');
      if (!debit && !credit) commandProblem('A journal line needs a debit or credit.');
      if (line.party && !PARTIES.some((p) => p.name === line.party || p.code === line.party)) commandProblem(`Unknown journal party ${line.party}.`);
      if (line.project && !PROJECTS.some((p) => p.code === line.project)) commandProblem(`Unknown project ${line.project}.`);
      return {account: line.account, debit: debit.toFixed(2), credit: credit.toFixed(2), party: line.party || '', project: line.project || '', location: line.location || payload.location || 'HQ', costCentre: line.costCentre || ''};
    });
    if (lines.length < 2) commandProblem('A journal needs at least two lines.');
    const debit = round2(lines.reduce((n, l) => n + Number(l.debit), 0)), credit = round2(lines.reduce((n, l) => n + Number(l.credit), 0));
    if (Math.abs(debit - credit) > 0.005) commandProblem(`Journal is not balanced: debit ${debit}, credit ${credit}.`);
    if (!(debit > 0)) commandProblem('Journal total must be greater than zero.');
    if (source.recordId) {
      const linked = J.session.find((d) => d.sourceAttribution?.recordId === source.recordId && d.sourceAttribution?.command === 'accounting.journal.prepare' && !d.deleted);
      if (linked) return {ok: true, status: 'reconciled', documents: [{type: 'journal', id: linked.id, state: linked.state || 'draft'}], totals: {debit, credit}, reconciled: true, message: `${linked.id} is already linked to this application record.`};
    }
    const id = `GL-STU-${String(Date.now()).slice(-6)}-${String(++COMMAND_SEQ).padStart(3, '0')}`;
    const journal = {id, date: payload.date, narrative: [source.applicationName, payload.narrative].filter(Boolean).join(' · '), party: '', source: payload.source || 'Canonical command', subtype: payload.subtype || 'Studio proposal', reference: payload.reference || '', location: payload.location || 'HQ', state: 'draft', lines, sourceAttribution: {...source, command: 'accounting.journal.prepare'}};
    J.session.push(journal);
    auditDoc('command-journal', id, `Prepared by accounting.journal.prepare from ${source.type || 'command'}`, 'journal');
    return {ok: true, status: 'draft', documents: [{type: 'journal', id, state: 'draft'}], totals: {debit, credit}, message: `Draft journal ${id} prepared with no ledger effect.`};
  }
  function commandPayment(direction, payload, source = {}) {
    const isReceipt = direction === 'receive';
    const party = resolveParty(payload.party, isReceipt ? 'customer' : 'supplier');
    const lock = postingProblem(payload.date); if (lock) commandProblem(lock);
    const cash = CASH_BANK.find((c) => c.code === payload.cashAccount || c.name === payload.cashAccount);
    if (!cash || !['cash', 'bank'].includes(cash.kind)) commandProblem('Choose an existing cash or bank sub-account.');
    if (!resourceAllowed('cashBank', cash.code)) commandProblem('The cash account is outside the current resource scope.');
    const kind = isReceipt ? 'sales' : 'purchase';
    const requested = new Map();
    for (const allocation of payload.allocations || []) requested.set(allocation.document, round2((requested.get(allocation.document) || 0) + (Number(allocation.amount) || 0)));
    const allocations = (payload.allocations || []).map((allocation) => {
      const invoice = invoiceRows(kind).find((r) => r.id === allocation.document);
      if (!invoice) commandProblem(`Unknown ${isReceipt ? 'sales invoice' : 'purchase bill'} ${allocation.document}.`);
      if (String(invoice.date || '') > String(payload.date || '')) commandProblem(`${allocation.document} is dated ${invoice.date}, after the ${payload.date} receipt/payment date.`);
      if (invoice.party !== party.name) commandProblem(`${allocation.document} belongs to ${invoice.party}, not ${party.name}.`);
      if ((invoice.state || 'posted') === 'cancelled') commandProblem(`${allocation.document} is cancelled; a new settlement cannot be allocated to it.`);
      const historical = invoiceRows(kind, payload.date).find((row) => row.id === allocation.document);
      const historicalState = historical ? historical.state : invoice.state;
      if (['draft', 'pending'].includes(historicalState)) commandProblem(`${allocation.document} is ${historicalState} as at ${payload.date}; post it before allocating a settlement.`);
      const amount = round2(allocation.amount);
      if (!(amount > 0)) commandProblem('Allocation amount must be greater than zero.');
      const totalForDocument = requested.get(allocation.document);
      const historicalBalance = historical ? historical.balance : invoice.balance;
      if (totalForDocument > historicalBalance + 0.005) commandProblem(`Allocations totalling ${totalForDocument} exceed the ${historicalBalance} balance on ${invoice.id} as at ${payload.date}.`);
      const capacity = settlementCapacityProblem({documentId: invoice.id, documentDate: invoice.date, netDue: invoice.netDue ?? invoice.gross, gross: invoice.gross, candidate: {date: payload.date, amount: totalForDocument, kind: 'allocation'}});
      if (capacity) commandProblem(capacity);
      return {allocationId: nextAllocationId(), doc: invoice.id, id: invoice.id, documentId: invoice.id, docType: isReceipt ? 'sales-invoice' : 'purchase-bill', amount, method: cash.kind, account: cash.name};
    });
    if (!allocations.length) commandProblem('At least one allocation is required.');
    const total = round2(allocations.reduce((n, a) => n + a.amount, 0));
    const numberingKey = isReceipt ? 'receipt' : 'payment';
    const number = nextDocNumber(numberingKey, payload.date);
    const entryLines = paymentEntryLines(direction, party.name, allocations);
    runTransaction(() => {
      NUMBERING[numberingKey].next = (NUMBERING[numberingKey].next || 1) + 1;
      const commandPaymentRecord = {id: number, date: payload.date, party: party.name, account: cash.name, amount: total, withheld: 0, net: total, direction, method: cash.kind === 'cash' ? 'Cash' : 'Bank transfer', reference: payload.reference || '', notes: payload.notes || '', against: allocations.map((a) => a.doc).join(', '), allocations, advance: 0, tenders: allocations.map((a) => ({method: cash.kind, account: cash.name, accountControl: cash.control, reference: '', amount: a.amount})), files: [], session: true, controlAccount: isReceipt ? receivableControl() : payableControl(), sourceAttribution: {...source, command: isReceipt ? 'payments.receipt.allocate' : 'payments.payment.allocate'}};
      PAYMENTS.push(commandPaymentRecord);
      logPaymentSettlement(commandPaymentRecord);
      validatePaymentProjection(commandPaymentRecord);
      const assignments = [...new Set(allocations.map((a) => a.doc))].map((id) => { const invoice = INVOICES.find((x) => x.id === id); return invoice && invoice.commissionPlan ? {invoiceId: id, planCode: invoice.commissionPlan, planSnapshot: invoice.commissionPlanSnapshot || commissionPlanSnapshot(invoice.commissionPlan), employee: invoice.commissionEmployee || '', externalAgent: invoice.commissionExternalAgent || '', party: invoice.party || ''} : null; }).filter(Boolean);
      const settled = applyCommissionForPayment({paymentId: number, allocations: allocations.map((a) => ({invoiceId: a.doc, amount: a.amount})), assignments, date: payload.date, sourceId: 'CMD-' + number});
      if (!settled.ok) throw new Error(settled.reason);
    }, 'command-payment');
    auditDoc('command-payment', number, `${isReceipt ? 'Receipt' : 'Payment'} allocated via canonical command`, isReceipt ? 'sales' : 'purchase');
    return {ok: true, status: 'posted', documents: [{type: isReceipt ? 'receipt' : 'payment', id: number, allocationCount: allocations.length}], totals: {amount: total}, message: `${isReceipt ? 'Receipt' : 'Payment'} ${number} recorded and allocated.`};
  }
  function commandCreditApply(payload) {
    const kind = payload.kind === 'purchase' ? 'purchase' : 'sales';
    const lock = postingProblem(payload.date); if (lock) commandProblem(lock);
    const amount = round2(payload.amount);
    if (!(amount > 0)) commandProblem('Credit application amount must be greater than zero.');
    const source = invoiceRows(kind, payload.date).find((row) => row.id === payload.source);
    const target = invoiceRows(kind, payload.date).find((row) => row.id === payload.target);
    if (!source || !target) commandProblem('Choose valid source and target documents.');
    if (source.id === target.id) commandProblem('A credit cannot be applied to itself.');
    if (source.party !== target.party) commandProblem('Credit can only be applied within the same party account.');
    if ((source.state || 'posted') !== 'posted' || (target.state || 'posted') !== 'posted') commandProblem('Both documents must be posted.');
    if (amount > Number(source.credit || 0) + 0.005) commandProblem(`Only ${Number(source.credit || 0).toFixed(2)} credit is available on ${source.id}.`);
    if (amount > Number(target.balance || 0) + 0.005) commandProblem(`The application exceeds the ${Number(target.balance || 0).toFixed(2)} balance on ${target.id}.`);
    const capacity = creditCapacityProblem({kind, sourceId: source.id, targetId: target.id, amount, date: payload.date});
    if (capacity) commandProblem(capacity);
    const id = 'CRD-2026-' + String(CREDIT_APPLICATIONS.length + 1).padStart(4, '0');
    runTransaction(() => {
      CREDIT_APPLICATIONS.push({id, date: payload.date, kind, sourceId: source.id, targetId: target.id, party: source.party, amount, sourceAttribution: {type: 'canonical', command: 'payments.credit.allocate'}});
    }, 'command-credit-apply');
    auditDoc('command-credit', id, `${amount} from ${source.id} to ${target.id}`, kind);
    return {ok: true, status: 'posted', documents: [{type: 'credit-application', id, source: source.id, target: target.id}], totals: {amount}, message: `Credit ${amount} from ${source.id} applied to ${target.id}.`};
  }
  function commandPartyUpsert(payload) {
    const name = String(payload.name || '').trim();
    if (!name) commandProblem('Party name is required.');
    if (!['customer', 'supplier'].includes(payload.type)) commandProblem('Party type must be customer or supplier.');
    const existing = payload.code ? PARTIES.find((p) => p.code === payload.code) : PARTIES.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (existing && existing.type !== payload.type) commandProblem(`${existing.name} is already a ${existing.type}.`);
    if (!existing && !accessCan('accounting', 'parties', 'create')) commandProblem('The current user is not permitted to create parties.');
    const record = {code: existing?.code || payload.code || nextPartyCode(), name, type: payload.type, group: payload.group || 'General', control: existing?.control || partyControl(payload.type), terms: Number(payload.terms ?? 30), limit: round2(Number(payload.limit) || 0), opening: existing?.opening || 0, status: payload.status || 'Active', taxId: payload.taxId || '', contact: payload.contact || '', phone: payload.phone || '', email: payload.email || '', address: existing?.address || '', bankName: existing?.bankName || '', bankAccount: existing?.bankAccount || '', currency: CURRENCIES.primary, notes: existing?.notes || '', projects: existing?.projects || [], locations: existing?.locations || [], custom: existing?.custom || {}};
    runTransaction(() => { if (existing) Object.assign(existing, record); else PARTIES.push(record); }, 'command-party-upsert');
    auditDoc('command-master', record.code, `${existing ? 'Updated' : 'Created'} party via canonical command`, 'master');
    return {ok: true, status: existing ? 'updated' : 'created', documents: [{type: 'party', id: record.code}], totals: null, message: `Party ${record.code} · ${record.name} ${existing ? 'updated' : 'created'}.`};
  }
  function commandItemUpsert(payload) {
    const name = String(payload.name || '').trim();
    if (!name) commandProblem('Item name is required.');
    const existing = payload.code ? ITEMS.find((i) => i.code === payload.code) : ITEMS.find((i) => i.name.toLowerCase() === name.toLowerCase());
    if (!existing && !accessCan('inventory', 'items', 'create')) commandProblem('The current user is not permitted to create items.');
    const code = existing?.code || payload.code || ('ITM-' + String(ITEMS.length + 1).padStart(3, '0'));
    const income = resolveAccount(payload.income || existing?.income || '402001', 'income account').code;
    const expense = resolveAccount(payload.expense || existing?.expense || '502001', 'expense account').code;
    const unit = payload.unit || existing?.unit || 'piece';
    const requestedPrecision = payload.quantityPrecision ?? existing?.quantityPrecision ?? existing?.qtyDecimals;
    const precision = Number.isInteger(Number(requestedPrecision)) ? Number(requestedPrecision) : quantityPrecision({unit});
    if (!(precision >= 0 && precision <= 6)) commandProblem('Quantity precision must be an integer from 0 to 6.');
    const record = {code, name, barcode: existing?.barcode || '', group: payload.group || 'General', unit, description: existing?.description || '', income, expense, tax: payload.salesTax || existing?.tax || '', salesTax: payload.salesTax || existing?.salesTax || '', purchaseTax: payload.purchaseTax || existing?.purchaseTax || '', tracked: Boolean(payload.tracked ?? existing?.tracked), salePrice: round2(Number(payload.salePrice ?? existing?.salePrice) || 0), purchasePrice: round2(Number(payload.purchasePrice ?? existing?.purchasePrice) || 0), reorder: existing?.reorder || 0, leadTime: existing?.leadTime || 0, quantityPrecision: precision, qtyDecimals: precision, batchPolicy: existing?.batchPolicy || 'none', batchMethod: existing?.batchMethod || 'fifo', costingPolicy: existing?.costingPolicy || 'weighted-average', status: payload.status || existing?.status || 'Active', custom: existing?.custom || {}};
    runTransaction(() => { if (existing) Object.assign(existing, record); else ITEMS.push(record); }, 'command-item-upsert');
    auditDoc('command-master', code, `${existing ? 'Updated' : 'Created'} item via canonical command`, 'master');
    return {ok: true, status: existing ? 'updated' : 'created', documents: [{type: 'item', id: code}], totals: null, message: `Item ${code} · ${name} ${existing ? 'updated' : 'created'}.`};
  }
  function commandReport(payload) {
    const token = String(payload.report || '');
    const filters = payload.filters && typeof payload.filters === 'object' ? payload.filters : {};
    const pagePermission = token === 'stock-balances' ? ['inventory', 'balances', 'view']
      : token === 'payments' ? ['accounting', 'payments', 'view']
        : token === 'invoices' ? ['sales', 'invoices', 'view']
          : token === 'bills' ? ['purchases', 'bills', 'view']
            : token === 'profit-loss' ? ['reports', 'profit', 'view']
              : token === 'financial-position' ? ['reports', 'position', 'view']
                : token === 'equity' ? ['reports', 'equity', 'view']
                  : ['reports', 'trial', 'view'];
    if (!accessCan(...pagePermission)) return {ok: false, status: 'rejected', reason: `The current user cannot read ${token}.`, documents: []};
    const limit = Math.min(Math.max(Number(payload.limit) || 200, 1), 1000);
    const from = filters.from || range().from;
    const requestedTo = filters.to || range().to;
    // An explicit as-at date governs the historical position and therefore the
    // effective period end. The requested end is retained for traceability.
    const to = filters.asOf ? filters.asOf : requestedTo;
    const asOf = to;
    const text = String(filters.q || filters.party || filters.account || filters.item || '').toLowerCase();
    const within = (date) => (!from || String(date || '') >= String(from)) && (!to || String(date || '') <= String(to));
    const matches = (...parts) => !text || parts.filter(Boolean).join(' ').toLowerCase().includes(text);
    if (token === 'trial-balance') {
      const data = trial(postedDocs(asOf), {from, to}, accounts())
        .filter((row) => (!filters.type || row.type === filters.type) && (!filters.group || row.group === filters.group) && (!filters.account || row.code === filters.account) && matches(row.code, row.name, row.group, row.type));
      const debit = round2(data.reduce((n, row) => n + Number(row.closingDebit || 0), 0));
      const credit = round2(data.reduce((n, row) => n + Number(row.closingCredit || 0), 0));
      return {ok: true, status: 'read', documents: [], totals: {rows: data.length, debit, credit, from, to, asOf, requestedTo}, data: data.slice(0, limit)};
    }
    if (token === 'profit-loss') {
      const tb = trial(postedDocs(asOf), {from, to}, accounts());
      const data = tb.filter((row) => ['income', 'expense'].includes(row.type) && (!filters.account || row.code === filters.account) && (!filters.type || row.type === filters.type) && matches(row.code, row.name, row.group, row.type));
      const income = round2(data.filter((row) => row.type === 'income').reduce((sum, row) => sum + Number(row.credit || 0) - Number(row.debit || 0), 0));
      const expense = round2(data.filter((row) => row.type === 'expense').reduce((sum, row) => sum + Number(row.debit || 0) - Number(row.credit || 0), 0));
      return {ok: true, status: 'read', documents: [], totals: {rows: data.length, income, expense, profit: round2(income - expense), from, to, asOf}, data: data.slice(0, limit)};
    }
    if (token === 'financial-position' || token === 'equity') {
      const sheet = statements(postedDocs(asOf), {from, to}, accounts());
      const tb = trial(postedDocs(asOf), {from, to}, accounts());
      const data = tb.filter((row) => ['asset', 'liability', 'equity'].includes(row.type) && (!filters.account || row.code === filters.account) && (!filters.type || row.type === filters.type) && matches(row.code, row.name, row.group, row.type));
      return {ok: true, status: 'read', documents: [], totals: {rows: data.length, assets: round2(sheet.assets), liabilities: round2(sheet.liabilities), capital: round2(sheet.capital), accumulatedProfit: round2(sheet.accumulatedProfit), equity: round2(sheet.equity), balanced: sheet.balanced, from, to, asOf}, data: data.slice(0, limit)};
    }
    if (token === 'invoices' || token === 'bills') {
      const kind = token === 'bills' || filters.kind === 'purchase' ? 'purchase' : 'sales';
      let data = invoiceRows(kind, asOf).filter((row) => within(row.date) && (!filters.state || (row.state || 'posted') === filters.state) && (!filters.party || row.party === filters.party) && matches(row.id, row.party, row.reference, row.description));
      data = data.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
      return {ok: true, status: 'read', documents: [], totals: {rows: data.length, gross: round2(data.reduce((n, row) => n + Number(row.gross || 0), 0)), balance: round2(data.reduce((n, row) => n + Number(row.balance || 0), 0)), credits: round2(data.reduce((n, row) => n + Number(row.credit || 0), 0)), from, to, asOf}, data: data.slice(0, limit).map((row) => ({id: row.id, kind: row.kind, date: row.date, party: row.party, gross: row.gross, returned: row.returned, paid: row.paid, refunded: row.refunded, balance: row.balance, credit: row.credit, state: row.state}))};
    }
    if (token === 'payments') {
      const direction = filters.direction === 'receive' || filters.direction === 'pay' ? filters.direction : '';
      let data = PAYMENTS.filter((row) => !row.deleted && (!row.cancelledAt || String(row.cancelledAt) > String(asOf)) && ((row.state || 'posted') !== 'cancelled' || (row.cancelledAt && String(row.cancelledAt) > String(asOf))) && within(row.date) && (!direction || row.direction === direction) && (!filters.party || row.party === filters.party) && matches(row.id, row.party, row.reference, row.notes));
      data = data.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
      return {ok: true, status: 'read', documents: [], totals: {rows: data.length, amount: round2(data.reduce((n, row) => n + Number(row.amount || 0), 0)), from, to, asOf}, data: data.slice(0, limit).map((row) => ({id: row.id, date: row.date, party: row.party, direction: row.direction, amount: row.amount, reference: row.reference, allocations: (row.allocations || []).length}))};
    }
    if (token === 'stock-balances') {
      let data = stockBalances(asOf).filter((row) => resourceAllowed('items', row.item) && resourceAllowed('warehouses', row.warehouse) && (!filters.warehouse || row.warehouse === filters.warehouse) && (!filters.item || row.item === filters.item) && matches(row.item, row.warehouse));
      data = data.slice().sort((a, b) => String(a.item).localeCompare(String(b.item)) || String(a.warehouse).localeCompare(String(b.warehouse)));
      return {ok: true, status: 'read', documents: [], totals: {rows: data.length, qty: round2(data.reduce((n, row) => n + Number(row.qty || 0), 0)), value: round2(data.reduce((n, row) => n + Number(row.value || 0), 0)), asOf}, data: data.slice(0, limit).map((row) => ({item: row.item, warehouse: row.warehouse, qty: row.qty, value: row.value, avg: row.avg, last: row.last}))};
    }
    return {ok: false, status: 'rejected', reason: `Report ${token} is not exposed by this command version.`, documents: []};
  }
  function commandSearch(payload) {
    const q = String(payload.query || '').toLowerCase().trim();
    if (!q) commandProblem('Search query is required.');
    const limit = Math.min(Math.max(Number(payload.limit) || 50, 1), 200);
    const types = Array.isArray(payload.types) && payload.types.length ? payload.types : ['party', 'item', 'invoice', 'bill', 'journal', 'payment'];
    const out = [];
    const push = (type, id, label, extra = {}) => { if (out.length < limit) out.push({type, id, label, ...extra}); };
    // Every result type is gated by its own page permission and resource scope;
    // one broad search permission must never expose another module's records.
    if (types.includes('party') && accessCan('accounting', 'parties', 'view')) PARTIES.filter((p) => resourceAllowed(p.type === 'customer' ? 'customers' : 'suppliers', p.code) && `${p.code} ${p.name}`.toLowerCase().includes(q)).forEach((p) => push('party', p.code, `${p.code} · ${p.name}`));
    if (types.includes('item') && accessCan('inventory', 'items', 'view')) ITEMS.filter((i) => resourceAllowed('items', i.code) && `${i.code} ${i.name}`.toLowerCase().includes(q)).forEach((i) => push('item', i.code, `${i.code} · ${i.name}`));
    if (types.includes('invoice') && accessCan('sales', 'invoices', 'view')) invoiceRows('sales').filter((r) => `${r.id} ${r.party}`.toLowerCase().includes(q)).forEach((r) => push('invoice', r.id, `${r.id} · ${r.party}`, {balance: r.balance, state: r.state}));
    if (types.includes('bill') && accessCan('purchases', 'bills', 'view')) invoiceRows('purchase').filter((r) => `${r.id} ${r.party}`.toLowerCase().includes(q)).forEach((r) => push('bill', r.id, `${r.id} · ${r.party}`, {balance: r.balance, state: r.state}));
    if (types.includes('journal') && accessCan('accounting', 'journals', 'view')) journalDocs().filter((d) => `${d.id} ${d.narrative || ''} ${d.party || ''}`.toLowerCase().includes(q)).forEach((d) => push('journal', d.id, `${d.id} · ${d.narrative || 'Journal'}`));
    if (types.includes('payment') && accessCan('accounting', 'payments', 'view')) PAYMENTS.filter((p) => `${p.id} ${p.party}`.toLowerCase().includes(q)).forEach((p) => push('payment', p.id, `${p.id} · ${p.party}`));
    return {ok: true, status: 'read', documents: out.map((x) => ({type: x.type, id: x.id})), totals: {matches: out.length}, data: out};
  }

  function commandReturn(kind, payload, source = {}) {
    const isSales = kind === 'sales';
    const inv = invoiceRows(kind).find((r) => r.id === payload.invoice);
    if (!inv) commandProblem(`Unknown ${isSales ? 'sales invoice' : 'purchase bill'} ${payload.invoice}.`);
    if ((inv.state || 'posted') !== 'posted') commandProblem('Only a posted document can be returned.');
    const lock = postingProblem(payload.date); if (lock) commandProblem(lock);
    const tolerances = (item) => 0.5 / (10 ** quantityPrecision(item));
    const seenSourceLines = new Set();
    const lines = (payload.lines || []).map((line) => {
      const index = Number(line.sourceLine) - 1;
      const original = (inv.lines || [])[index];
      if (!original) commandProblem(`Original line ${line.sourceLine} does not exist on ${inv.id}.`);
      if (seenSourceLines.has(index + 1)) commandProblem(`Original line ${index + 1} is referenced more than once in this return. Combine it into one line so each source line is returned only once per transaction.`);
      seenSourceLines.add(index + 1);
      const qty = roundQuantity(Number(line.qty), original.item);
      if (!(qty > 0)) commandProblem(`Return quantity for line ${line.sourceLine} must be greater than zero.`);
      const originalQty = Number(original.qty) || 0;
      const originalNet = invLineNet(original);
      const taxPolicy = inv.accountingPolicy?.taxAfterDiscount ?? inv.taxAfterDiscount ?? TAX_AFTER_DISCOUNT;
      const originalTax = mathLineTax(original, {taxAfterDiscount: taxPolicy});
      const prior = priorReturnState(kind, inv.id, index + 1, original, originalNet, originalTax);
      const remaining = roundQuantity(originalQty - prior.qty, original.item);
      if (qty > remaining + tolerances(original.item)) commandProblem(`Return quantity ${qty} exceeds the ${remaining} remaining on ${original.item} line ${index + 1}.`);
      const allocation = allocateReturnLine(original, qty, prior, taxPolicy, originalTax);
      const unitNet = originalQty ? originalNet / originalQty : Number(original.price) || 0;
      return {sourceLine: index + 1, item: original.item, account: original.account, qty: original.qty, returnQty: String(qty), price: String(round2(unitNet)), unitNet: String(unitNet), originalQty, originalNet, originalTax, taxAfterDiscount: taxPolicy, tax: original.tax, discountType: original.discountType || '', discountValue: original.discountValue || '', condition: line.condition || 'sellable', netAmount: allocation.net, taxAmount: allocation.tax, gross: allocation.gross};
    });
    if (!lines.length) commandProblem('At least one return line is required.');
    assertChronology(payload.date, [{date: inv.date, label: `document ${inv.id}`}], 'Return');
    const totals = lines.reduce((n, l) => { const c = retLineCalc(l); return {net: round2(n.net + c.net), tax: round2(n.tax + c.tax), gross: round2(n.gross + c.gross)}; }, {net: 0, tax: 0, gross: 0});
    if (!(totals.gross > 0)) commandProblem('Return total must be greater than zero.');
    if (totals.gross > inv.gross - inv.returned + 0.005) commandProblem('The return is more than the document still carries.');
    const retId = (isSales ? 'SR-2026-' : 'PR-2026-') + String(RET_SEQ[kind]++);
    const warehouse = ((WAREHOUSES.find((w) => w.location === inv.location) || {}).code) || 'WH-KHI';
    const trackedBack = lines.filter((l) => { const item = ITEMS.find((i) => i.code === l.item) || {}; if (!item.tracked || Number(l.returnQty) <= 0) return false; if (isSales && l.condition === 'damaged') return false; return STOCK_MOVES.some((m) => m.invoice === inv.id && m.item === l.item && (isSales ? Number(m.qty) < 0 : Number(m.qty) > 0)); });
    const prepared = trackedBack.map((l) => { const qty = Number(l.returnQty) || 0; const unitCost = isSales ? soldUnitCost(inv.id, l.item) : round2(retLineCalc(l).net / qty); return {...l, qty, unitCost, cost: round2(unitCost * qty), picks: null}; });
    runTransaction(() => {
      for (const l of prepared) {
        if (!isSales && batchPolicyOf(l.item) !== 'none') {
          const picks = purchaseReturnPicks(inv, l.item, warehouse, l.qty);
          l.picks = picks;
          l.cost = round2(picks.reduce((n, pick) => n + Number(pick.qty) * Number(pick.unitCost), 0));
          l.unitCost = l.qty ? round2(l.cost / l.qty) : 0;
        }
      }
      const stockByAccount = new Map();
      for (const l of prepared) {
        const item = ITEMS.find((i) => i.code === l.item) || {};
        const cost = l.cost !== undefined ? round2(l.cost) : round2((Number(l.qty) || 0) * (Number(l.unitCost) || 0));
        if (!cost) continue;
        const key = `${itemAccountFor('inventory', item) || '103001'}|${itemAccountFor('cogs', item) || '501001'}`;
        stockByAccount.set(key, round2((stockByAccount.get(key) || 0) + cost));
      }
      const trackedCost = round2([...stockByAccount.values()].reduce((n, v) => n + v, 0));
      const trackedInvoiceNet = round2(prepared.reduce((n, l) => n + retLineCalc(l).net, 0));
      const nonTrackedNet = round2(totals.net - trackedInvoiceNet);
      const stockPosting = [];
      for (const [key, cost] of stockByAccount) {
        const [inventory, cogs] = key.split('|');
        if (isSales) stockPosting.push({account: inventory, party: '', debit: cost, credit: 0, project: inv.project || '', location: warehouse}, {account: cogs, party: '', debit: 0, credit: cost, project: inv.project || '', location: warehouse});
        else stockPosting.push({account: inventory, party: '', debit: 0, credit: cost, project: inv.project || '', location: warehouse});
      }
      const valuationDifference = round2(trackedInvoiceNet - trackedCost);
      const control = inv.controlAccount || inv.posting?.controlAccount || (isSales ? receivableControl() : payableControl());
      const postingLines = isSales
        ? [{account: '404001', party: '', debit: totals.net, credit: 0}, {account: '202001', party: '', debit: totals.tax, credit: 0}, {account: control, party: inv.party, debit: 0, credit: totals.gross}, ...stockPosting]
        : [{account: control, party: inv.party, debit: totals.gross, credit: 0}, {account: '104001', party: '', debit: 0, credit: totals.tax}, ...(nonTrackedNet > 0.005 ? [{account: '505001', party: '', debit: 0, credit: nonTrackedNet}] : []), ...(Math.abs(valuationDifference) > 0.005 ? [{account: '505001', party: '', debit: valuationDifference < 0 ? round2(-valuationDifference) : 0, credit: valuationDifference > 0 ? valuationDifference : 0}] : []), ...stockPosting];
      const commandReturn = {id: retId, kind, docType: isSales ? 'sales-credit-note' : 'purchase-credit-note', invoiceId: inv.id, date: payload.date, party: inv.party, net: totals.net, tax: totals.tax, gross: totals.gross, reason: payload.reason, notes: payload.notes || '', custom: payload.custom || {}, lines, session: true, taxAuthority: inv.taxAuthority || TAX_DEFAULT_AUTHORITIES[isSales ? 'output' : 'input'], warehouse, restockCost: trackedCost, postingLines, controlAccount: control, accountingPolicy: inv.accountingPolicy || {taxAfterDiscount: true}, sourceAttribution: {...source, command: isSales ? 'sales.return.create' : 'purchasing.return.create'}};
      RETURNS[kind].push(commandReturn);
      logReturn(commandReturn);
      if (isSales) { const recovery = recoverCommissionForReturn({invoiceId: inv.id, returnId: retId, base: totals.net, date: payload.date, sourceId: 'RET-' + retId, reason: payload.reason || 'Sales return'}); if (!recovery.ok) throw new Error(recovery.reason); }
      for (const l of prepared) {
        const item = ITEMS.find((i) => i.code === l.item) || {};
        if (isSales) {
          let batch = '';
          if (batchPolicyOf(l.item) !== 'none') { ensureOpeningBatches(l.item); batch = addBatch({item: l.item, warehouse, qty: l.qty, unitCost: l.unitCost, source: 'Sales return', reference: retId, received: payload.date}).id; }
          registerStockMovement({id: 'MV-' + String(4001 + STOCK_MOVES.length), session: true, returnKind: kind, date: payload.date, type: 'receipt', item: l.item, warehouse, qty: l.qty, unitCost: l.unitCost, value: round2(l.unitCost * l.qty), source: 'Return', sourceType: 'sales-return', sourceDocument: retId, reference: retId, invoice: inv.id, project: l.project || '', location: warehouse, reason: payload.reason || '', batch, cogsAccount: itemAccountFor('cogs', item), inventoryAccount: itemAccountFor('inventory', item)});
        } else {
          const picks = l.picks || [{batch: '', qty: l.qty, unitCost: l.unitCost}];
          for (const pick of picks) registerStockMovement({id: 'MV-' + String(4001 + STOCK_MOVES.length), session: true, returnKind: kind, date: payload.date, type: 'issue', item: l.item, warehouse, qty: -pick.qty, unitCost: pick.unitCost, value: round2(-pick.unitCost * pick.qty), source: 'Return', sourceType: 'purchase-return', sourceDocument: retId, reference: retId, invoice: inv.id, project: l.project || '', location: warehouse, reason: payload.reason || '', batch: pick.batch || '', cogsAccount: itemAccountFor('cogs', item), inventoryAccount: itemAccountFor('inventory', item)});
        }
      }
    }, 'command-return');
    auditDoc('command-return', retId, `Return against ${inv.id} via canonical command`, kind);
    return {ok: true, status: 'posted', documents: [{type: isSales ? 'sales-return' : 'purchase-return', id: retId, invoice: inv.id}], totals: {net: totals.net, tax: totals.tax, gross: totals.gross}, message: `Return ${retId} posted against ${inv.id}.`};
  }

  function commandCancel(payload, source = {}) {
    const kind = payload.kind;
    const lock = postingProblem(payload.date); if (lock) commandProblem(lock);
    if (!payload.reason) commandProblem('A cancellation reason is required.');
    if (kind === 'journal') {
      const doc = J.session.find((d) => d.id === payload.document);
      if (!doc) commandProblem('Journal not found.');
      if (doc.date && String(payload.date) < String(doc.date)) commandProblem(`A cancellation dated ${payload.date} cannot precede the journal dated ${doc.date}.`);
      if (CANCELLED.has(doc.id)) return {ok: true, status: 'reconciled', documents: [{type: 'journal', id: doc.id, state: 'cancelled'}], message: `${doc.id} was already cancelled.`, reconciled: true};
      const deps = journalDependencies(doc.id);
      if (deps.length) commandProblem(`Journal is linked to ${deps.length} dependent record(s) and cannot be cancelled.`);
      CANCELLED.add(doc.id); CANCELLED_AT.set(doc.id, payload.date);
      doc.cancelledAt = payload.date; doc.cancellationReason = payload.reason;
      auditDoc('command-cancel', doc.id, payload.reason, 'journal');
      return {ok: true, status: 'cancelled', documents: [{type: 'journal', id: doc.id, state: 'cancelled'}], totals: null, message: `${doc.id} cancelled; history retained.`};
    }
    if (kind === 'payment') {
      const payment = PAYMENTS.find((p) => p.id === payload.document);
      if (!payment) commandProblem('Payment not found.');
      if (payment.state === 'cancelled') return {ok: true, status: 'reconciled', documents: [{type: 'payment', id: payment.id, state: 'cancelled'}], message: `${payment.id} was already cancelled.`, reconciled: true};
      runTransaction(() => {
        const cancelled = cancelPaymentRecord(payment, {date: payload.date, sourceId: 'CMD-CANCEL-' + payment.id, reason: payload.reason});
        if (!cancelled.ok) commandProblem(cancelled.reason);
        releaseUnsupportedCreditApplications({date: payload.date, reason: `Source payment ${payment.id} cancelled`});
        const commissions = reverseCommissionsForPayment({paymentId: payment.id, date: payload.date, sourceId: 'CMD-CANCEL-' + payment.id, reason: payload.reason});
        if (!commissions.ok) commandProblem(commissions.reason);
      }, 'command-payment-cancel');
      auditDoc('command-cancel', payment.id, payload.reason, 'payment');
      return {ok: true, status: 'cancelled', documents: [{type: 'payment', id: payment.id, state: 'cancelled'}], totals: null, message: `${payment.id} cancelled; unallocated funds and history retained.`};
    }
    if (kind === 'stock') {
      const movement = STOCK_MOVES.find((m) => m.id === payload.document && !m.cancelled);
      if (!movement) commandProblem('Stock movement not found or already cancelled.');
      const applied = applyInventoryCancellationCollection([movement], {date: payload.date, source: 'Command cancellation', sourceId: 'CMD-CANCEL-' + movement.id});
      if (!applied.ok) commandProblem(applied.reason);
      movement.cancelled = true; movement.cancelledAt = payload.date; movement.cancellationReason = payload.reason;
      auditDoc('command-cancel', movement.id, payload.reason, 'stock');
      return {ok: true, status: 'cancelled', documents: [{type: 'stock-movement', id: movement.id, state: 'cancelled'}], totals: {stockValueDelta: applied.stockValueDelta, cogsDelta: applied.cogsDelta}, message: `Stock movement ${movement.id} cancelled with dependent valuation recalculation.`};
    }
    if (kind === 'sales' || kind === 'purchase') {
      const target = INVOICES.find((x) => x.id === payload.document);
      if (!target) commandProblem('Only a session document created in this run can be cancelled through this adapter.');
      if (target.state === 'cancelled') return {ok: true, status: 'reconciled', documents: [{type: kind === 'sales' ? 'sales-invoice' : 'purchase-bill', id: target.id, state: 'cancelled'}], message: `${target.id} was already cancelled.`, reconciled: true};
      const result = cancelInvoiceDocument(target, {date: payload.date, reason: payload.reason});
      if (!result.ok) commandProblem(result.reason);
      auditDoc('command-cancel', target.id, payload.reason, kind);
      return {ok: true, status: 'cancelled', documents: [{type: kind === 'sales' ? 'sales-invoice' : 'purchase-bill', id: target.id, state: 'cancelled'}], totals: {settlementsUnallocated: result.paid, stockMovementsReversed: result.stockMovements}, message: `${target.id} cancelled; genuine settlements retained and dependent stock/commission effects reversed.`};
    }
    commandProblem(`Cancellation for ${kind} is not connected in this command version.`);
  }

  function commandReverse(payload, source = {}) {
    const lock = postingProblem(payload.date); if (lock) commandProblem(lock);
    if (!payload.reason) commandProblem('A reversal reason is required.');
    const original = journalDocs().find((d) => d.id === payload.journal) || J.session.find((d) => d.id === payload.journal);
    if (!original) commandProblem('Journal not found.');
    if ((original.state || 'posted') !== 'posted') commandProblem('Only a posted journal has an effect to reverse.');
    if (original.date && String(payload.date) < String(original.date)) commandProblem(`A reversal dated ${payload.date} cannot precede the original journal dated ${original.date}.`);
    if (CANCELLED.has(original.id)) commandProblem('The original journal is cancelled; no reversal is required.');
    if (J.session.some((row) => row.reversalOf === original.id && !CANCELLED.has(row.id))) commandProblem(`A reversal for ${original.id} is already retained; one source can have only one active reversal.`);
    const id = 'JE-2026-R' + String(900 + J.session.length + 1);
    const reversal = {id, date: payload.date, narrative: `Reversal of ${original.id} · ${payload.reason}`, party: original.party || '', source: 'Reversal', subtype: 'Reversal', reference: original.reference || original.id, location: original.location || 'HQ', state: 'draft', reversalOf: original.id, lines: (original.lines || []).map((l) => ({account: l.account, debit: l.credit, credit: l.debit, party: l.party || '', project: l.project || '', location: l.location || 'HQ', costCentre: l.costCentre || ''})), sourceAttribution: {...source, command: 'document.reverse'}};
    J.session.push(reversal);
    auditDoc('command-reverse', id, `Reversal of ${original.id}: ${payload.reason}`, 'journal');
    return {ok: true, status: 'draft', documents: [{type: 'journal', id, reversalOf: original.id}], totals: {debit: original.lines.reduce((n, l) => n + Number(l.credit || 0), 0), credit: original.lines.reduce((n, l) => n + Number(l.debit || 0), 0)}, message: `Draft reversal ${id} linked to ${original.id}. Post it in Core to complete the correction.`};
  }

  function commandApproval(payload, source = {}) {
    const request = approvalRequestById(payload.request);
    if (!request) commandProblem('Approval request not found.');
    if (!['approve', 'return', 'reject'].includes(payload.decision)) commandProblem('Decision must be approve, return or reject.');
    if (request.status === 'approved' && payload.decision === 'approve') return {ok: true, status: 'reconciled', documents: [{type: 'approval', id: request.id, state: 'approved'}], message: `${request.id} is already approved.`, reconciled: true};
    const decided = decideApprovalRequest({requestId: request.id, action: payload.decision, remarks: payload.remarks || ''});
    if (!decided.ok) commandProblem(decided.reason);
    auditDoc('command-approval', request.id, `${payload.decision} · ${payload.remarks || ''} · ${source.type || 'command'}`, 'approval');
    return {ok: true, status: decided.status, documents: [{type: 'approval', id: request.id, state: decided.status}], totals: {amount: request.amount}, message: decided.message};
  }

  function commandAdvanceCreate(payload) {
    const direction = payload.direction === 'pay' ? 'pay' : 'receive';
    const party = resolveParty(payload.party, direction === 'receive' ? 'customer' : 'supplier');
    const lock = postingProblem(payload.date); if (lock) commandProblem(lock);
    const amount = round2(payload.amount); if (!(amount > 0)) commandProblem('Advance amount must be greater than zero.');
    const cash = CASH_BANK.find((c) => c.code === payload.cashAccount || c.name === payload.cashAccount);
    if (!cash) commandProblem('Choose an existing cash or bank sub-account.');
    const id = 'ADV-2026-' + String(ADV_SEQ++).padStart(4, '0');
    const control = direction === 'receive' ? '203001' : '102005';
    runTransaction(() => {
      ADVANCES.push({id, party: party.name, direction, date: payload.date, amount, applied: 0, method: payload.method || (cash.kind === 'cash' ? 'Cash' : 'Bank transfer'), account: cash.name, accountControl: cash.control, notes: payload.notes || ''});
    }, 'command-advance-create');
    auditDoc('command-advance', id, `${direction} advance recorded via canonical command`, 'advance');
    return {ok: true, status: 'posted', documents: [{type: 'advance', id, direction}], totals: {amount}, message: `Advance ${id} recorded for ${party.name}.`};
  }
  function assertChronology(date, dependencies, label = 'Transaction') {
    try { requireEventChronology(date, dependencies, label); } catch (error) { commandProblem(error.message); }
  }

  function commandAdvanceApply(payload) {
    const lock = postingProblem(payload.date); if (lock) commandProblem(lock);
    const advance = ADVANCES.find((a) => a.id === payload.advance);
    if (!advance) commandProblem('Advance not found.');
    const amount = round2(payload.amount); if (!(amount > 0)) commandProblem('Applied amount must be greater than zero.');
    const remaining = round2(Number(advance.amount) - Number(advance.applied || 0));
    if (amount > remaining + 0.005) commandProblem(`Only ${remaining} remains on ${advance.id}.`);
    const kind = advance.direction === 'receive' ? 'sales' : 'purchase';
    const invoice = invoiceRows(kind).find((r) => r.id === payload.document);
    if (!invoice) commandProblem('Document not found.');
    if (invoice.party !== advance.party) commandProblem(`${invoice.id} belongs to ${invoice.party}, not ${advance.party}.`);
    if ((invoice.state || 'posted') === 'cancelled') commandProblem(`${invoice.id} is cancelled; an advance cannot be applied to it.`);
    assertChronology(payload.date, [{date: advance.date, label: `advance ${advance.id}`}, {date: invoice.date, label: `document ${invoice.id}`}], 'Advance application');
    const historical = invoiceRows(kind, payload.date).find((r) => r.id === payload.document);
    if (!historical) commandProblem(`${invoice.id} is not effective as at ${payload.date}.`);
    if (!['posted'].includes(historical.state)) commandProblem('Only a posted document can receive an advance.');
    if (amount > historical.balance + 0.005) commandProblem(`Amount exceeds the ${historical.balance} balance on ${invoice.id} as at ${payload.date}.`);
    const appliedAt = advanceAppliedAt(advance.id, payload.date);
    const availableAt = round2(Number(advance.amount) - appliedAt);
    if (amount > availableAt + 0.005) commandProblem(`Only ${availableAt} of ${advance.id} is available as at ${payload.date}.`);
    if (Number(advance.applied || 0) + amount > Number(advance.amount) + 0.005) commandProblem(`The application would exceed the original ${advance.amount} advance.`);
    const capacity = settlementCapacityProblem({documentId: invoice.id, documentDate: invoice.date, netDue: invoice.netDue ?? invoice.gross, gross: invoice.gross, candidate: {date: payload.date, amount, kind: 'advance-application'}});
    if (capacity) commandProblem(capacity);
    const applicationId = nextAdvanceAppId();
    runTransaction(() => {
      advance.applied = round2(Number(advance.applied || 0) + amount);
      const commandApplication = {id: applicationId, advanceId: advance.id, docId: invoice.id, party: advance.party, amount, date: payload.date};
      ADVANCE_APPLIED.push(commandApplication);
      logAdvanceApplication(commandApplication);
    }, 'command-advance-apply');
    auditDoc('command-advance', applicationId, `Advance ${advance.id} applied to ${invoice.id}`, kind);
    return {ok: true, status: 'posted', documents: [{type: 'advance-application', id: applicationId, advance: advance.id, document: invoice.id}], totals: {amount}, message: `Advance ${advance.id} applied to ${invoice.id}.`};
  }

  function commandTaxEntry(payload, source = {}) {
    const lock = postingProblem(payload.date); if (lock) commandProblem(lock);
    const amount = round2(payload.amount); if (!(amount > 0)) commandProblem('Tax adjustment amount must be greater than zero.');
    if (!['increase', 'decrease'].includes(payload.direction)) commandProblem('Direction must be increase or decrease.');
    const authority = TAX_AUTHORITIES.find((a) => a.id === payload.authority || a.name === payload.authority);
    if (!authority) commandProblem('Choose a valid tax authority.');
    const account = resolveAccount(payload.offsetAccount, 'offset account');
    const party = payload.party ? (PARTIES.find((p) => p.code === payload.party || p.name === payload.party) || null) : null;
    const id = 'ADJ-2026-' + String(TAX_ADJUSTMENT_SEQ++).padStart(4, '0');
    const record = {id, status: 'draft', date: payload.date, period: payload.date.slice(0, 7), kind: payload.kind, authority: authority.id, party: party?.name || '', direction: payload.direction, amount, offsetAccount: account.code, offsetSub: '', reason: payload.reason, sourceAttribution: {...source, command: 'tax.entry.prepare'}};
    TAX_ADJUSTMENTS.push(record);
    taxAudit('command draft', id, 'Draft prepared by canonical command; no tax effect');
    return {ok: true, status: 'draft', documents: [{type: 'tax-entry', id, state: 'draft'}], totals: {amount}, message: `Draft tax entry ${id} prepared with no tax effect until submitted and posted in Core.`};
  }
  function commandDocumentSubmit(payload) {
    const kind = payload.kind === 'purchase' ? 'purchase' : 'sales';
    const invoice = INVOICES.find((row) => row.id === payload.document && row.kind === kind && !row.deleted);
    if (!invoice) throw new Error(`Document ${payload.document} was not found.`);
    if (!['draft', 'returned'].includes(invoice.state || 'draft')) throw new Error(`Document ${invoice.id} is ${invoice.state || 'posted'}; only a draft or returned document can be submitted.`);
    invoice.state = 'pending';
    const request = approvalRequest(invoice, kind);
    auditDoc('submit', invoice.id, `Submitted for approval ${request.id}`, kind);
    return {ok: true, status: 'pending', documents: [{type: kind === 'sales' ? 'sales-invoice' : 'purchase-bill', id: invoice.id, state: 'pending'}, {type: 'approval', id: request.id, state: request.status}], totals: {amount: request.amount}, message: `${invoice.id} submitted for approval as ${request.id}.`};
  }
  function commandDocumentDelete(payload) {
    const kind = payload.kind === 'purchase' ? 'purchase' : 'sales';
    const invoice = INVOICES.find((row) => row.id === payload.document && row.kind === kind && !row.deleted);
    if (!invoice) throw new Error(`Document ${payload.document} was not found.`);
    if ((invoice.state || 'posted') !== 'cancelled') throw new Error('Cancel the document before deleting it.');
    const links = invoiceLinks(invoice.id, kind);
    if (links.payments.length || links.stock.length || links.returns.length || links.advances.length) throw new Error('Linked settlements, stock, returns or advances remain. Resolve them before deletion.');
    invoice.deleted = true; invoice.deletedAt = payload.date; invoice.deletionReason = payload.reason;
    auditDoc('delete', invoice.id, payload.reason, kind);
    return {ok: true, status: 'deleted', documents: [{type: kind === 'sales' ? 'sales-invoice' : 'purchase-bill', id: invoice.id, state: 'deleted'}], totals: null, message: `${invoice.id} logically deleted; identity and audit retained.`};
  }
  function commandOrderInvoice(payload) {
    const id = addInvoiceFromOrder(payload);
    const invoice = INVOICES.find((row) => row.id === id);
    return {ok: true, status: 'draft', documents: [{type: payload.kind === 'purchase' ? 'purchase-bill' : 'sales-invoice', id, state: 'draft'}], totals: {net: invoice?.net || 0, tax: invoice?.tax || 0, gross: invoice?.gross || 0}, message: `Draft ${id} created from ${payload.order || 'order'}.`};
  }
  function commandSettingsUpdate(payload) {
    const result = updateSettingsSection(payload.section, payload.patch || {}, {reason: payload.reason || '', actor: currentUser().name});
    return {ok: true, status: 'updated', documents: [{type: 'settings', id: payload.section, state: 'updated'}], totals: null, changed: result.after, message: `Settings ${payload.section} updated with ${Object.keys(result.after).length} changed value(s).`};
  }
  function commandAccessRoleSave(payload) {
    if (!adminCan('manageRoles')) throw new Error('The current identity has no administrative role-management capability.');
    const role = saveRole(payload.role || {});
    return {ok: true, status: role.id ? 'updated' : 'created', documents: [{type: 'access-role', id: role.id, state: role.protected ? 'protected' : 'active'}], totals: null, message: `Role ${role.name} saved.`};
  }
  function commandAccessUserSave(payload) {
    if (!adminCan('manageUsers')) throw new Error('The current identity has no administrative user-management capability.');
    const user = saveUser(payload.user || {});
    return {ok: true, status: user.id ? 'updated' : 'invited', documents: [{type: 'access-user', id: user.id, state: user.status}], totals: null, message: `User ${user.name} saved.`};
  }
  function commandAccessAdminDelegate(payload) {
    if (!adminCan('manageUsers') && !adminCan('manageApprovalAuthority')) throw new Error('The current identity has no administrative delegation capability.');
    const capabilities = delegateAdmin({userId: payload.userId, capabilities: payload.capabilities || [], reason: payload.reason});
    return {ok: true, status: 'updated', documents: [{type: 'access-delegation', id: payload.userId, state: 'active'}], totals: null, capabilities, message: `Administrative capabilities updated for ${payload.userId}.`};
  }
  function commandPrintSave(payload) {
    const format = savePrintFormat(payload.format, payload.patch || {}, {summary: payload.summary || 'Template saved', actor: currentUser().name});
    return {ok: true, status: 'updated', documents: [{type: 'print-template', id: format.id, version: format.version, state: format.status}], totals: null, message: `Print format ${format.id} saved as version ${format.version}.`};
  }
  function commandJournalUpdate(payload) {
    const ok = updateJournalDoc(payload.journal, {date: payload.date || undefined, narrative: payload.narrative || undefined, reference: payload.reference || undefined, lines: payload.lines || undefined});
    if (!ok) throw new Error(`Journal ${payload.journal} is not in the draft register.`);
    return {ok: true, status: 'draft', documents: [{type: 'journal', id: payload.journal, state: 'draft'}], totals: null, message: `Draft journal ${payload.journal} updated.`};
  }
  function commandJournalCancel(payload, source = {}) {
    cancelJournalDoc(payload.journal, payload.date, payload.reason);
    auditDoc('command-journal-cancel', payload.journal, payload.reason, 'journal');
    return {ok: true, status: 'cancelled', documents: [{type: 'journal', id: payload.journal, state: 'cancelled'}], totals: null, message: `Journal ${payload.journal} cancelled; history retained.`};
  }
  function commandJournalDelete(payload) {
    deleteJournalDoc(payload.journal, payload.date);
    auditDoc('command-journal-delete', payload.journal, payload.reason || 'Logical deletion', 'journal');
    return {ok: true, status: 'deleted', documents: [{type: 'journal', id: payload.journal, state: 'deleted'}], totals: null, message: `Journal ${payload.journal} logically deleted; identity and audit retained.`};
  }
  function commandJournalDuplicate(payload) {
    const id = duplicateJournalDoc(payload.journal);
    if (!id) throw new Error(`Journal ${payload.journal} was not found.`);
    return {ok: true, status: 'draft', documents: [{type: 'journal', id, state: 'draft'}], totals: null, message: `Journal ${payload.journal} duplicated into draft ${id}.`};
  }
  function commandPosSale(payload) {
    const result = addPosSale(payload);
    return {ok: true, status: 'posted', documents: [{type: 'pos-sale', id: result.id, payment: result.paymentId, change: result.change}], totals: {...result.totals, change: result.change}, change: result.change, message: `POS sale ${result.id} completed and settled.`};
  }
  function commandPosReturn(payload) {
    const result = addPosReturn({invoiceId: payload.invoice, date: payload.date, reason: payload.reason, lines: payload.lines, refund: payload.refund || null, till: payload.till || '', warehouse: payload.warehouse || ''});
    return {ok: true, status: 'posted', documents: [{type: 'pos-return', id: result.id, refund: result.refundId || ''}], totals: {net: result.net, tax: result.tax, gross: result.gross}, message: `POS return ${result.id} retained${result.refundId ? ' with refund ' + result.refundId : ''}.`};
  }
  function commandPosAbort(payload) {
    abortPosSale(payload.sale, payload.payment || '');
    return {ok: true, status: 'cancelled', documents: [{type: 'pos-sale', id: payload.sale, state: 'aborted'}], totals: {}, message: `POS attempt ${payload.sale} aborted.`};
  }
  const commandApi = {
    'settings.update': commandSettingsUpdate,
    'access.role.save': commandAccessRoleSave,
    'access.user.save': commandAccessUserSave,
    'access.admin.delegate': commandAccessAdminDelegate,
    'document.submit': commandDocumentSubmit,
    'document.delete': commandDocumentDelete,
    'sales.order.invoice.create': commandOrderInvoice,
    'print.template.save': commandPrintSave,
    'accounting.journal.update': commandJournalUpdate,
    'accounting.journal.cancel': commandJournalCancel,
    'accounting.journal.delete': commandJournalDelete,
    'accounting.journal.duplicate': commandJournalDuplicate,
    'pos.sale.complete': commandPosSale,
    'pos.return.create': commandPosReturn,
    'pos.sale.abort': commandPosAbort,
    'sales.invoice.create': (payload, source) => commandInvoice('sales', payload, source),
    'purchasing.bill.create': (payload, source) => commandInvoice('purchase', payload, source),
    'accounting.journal.prepare': commandJournal,
    'payments.receipt.allocate': (payload, source) => commandPayment('receive', payload, source),
    'payments.payment.allocate': (payload, source) => commandPayment('pay', payload, source),
    'payments.credit.allocate': commandCreditApply,
    'master.party.upsert': commandPartyUpsert,
    'master.item.upsert': commandItemUpsert,
    'report.read': commandReport,
    'search.read': commandSearch,
    'sales.return.create': (payload, source) => commandReturn('sales', payload, source),
    'purchasing.return.create': (payload, source) => commandReturn('purchase', payload, source),
    'document.cancel': commandCancel,
    'document.reverse': commandReverse,
    'approval.decide': commandApproval,
    'payments.advance.create': commandAdvanceCreate,
    'payments.advance.apply': commandAdvanceApply,
    'tax.entry.prepare': commandTaxEntry,
  };

  return {commands: commandApi, paymentsForAudit: () => PAYMENTS, settlementReconciliation, coreReconciliation, settlementEventsFor: (id) => settlementHistory(id), approvalRequest, decideApprovalRequest, addPosSale, addPosReturn, abortPosSale, addInvoiceFromOrder, addImportedInvoice, approvalsView, approvalDetail, bindApprovals, approvalRequests: () => APPROVAL_REQUESTS, overview, dashboard, gl, bindGL, journalRegister, bindJournal, journalDocById, updateJournalDoc, cancelJournalDoc, deleteJournalDoc, duplicateJournalDoc, reverseJournalDoc, journalDocsForLedger: (asOf = '') => postedDocs(asOf), addJournalDoc: (doc) => J.session.push(doc), setup, bindSetup, bindDimension, taxesView, bindTaxes, taxPage, taxAuthorityEditor, taxEntryEditor, taxEntryDetail, reportPage, advances: advancesView, advanceEditor, advanceRecord, applyAdvanceEditor, stockEditor, bindAdvances, itemDefaults: itemDefaultsView, bindItemDefaults, accountGroups: accountGroupsView, accountGroupEditor, bindAccountGroups, accountGroupFor, cashBank: cashBankView, cashEditor, bindCashBank, cashReconView: () => reconView('cash'), partyReconView: () => reconView('party'), cashReconEditor: (code) => reconEditor('cash', code), partyReconEditor: (code) => reconEditor('party', code), bindRecon, items: itemsView, itemEditor, bindItems, partyEditor, taxEditor, paymentEditor, invoiceEditor, reports: reportsView, bindReports, parties: partiesView, bindParties, payments: paymentsView, bindPayments, invoices: invoicesView, invoiceEditor, invoiceRows, returns: () => RETURNS.sales, returnEditor, bindInvoices, close: closeView, bindClose, settings: settingsView, settingsEditor, chartAccountEditor, bindChartAccount, bindSettings: bindSettingsView, bindSettingsEditors, bindRegisterFilters, bindSelects, bindTableExports, projectsView, bindProjectForm, receivables: () => partyScreen('ar'), payables: () => partyScreen('ap'), ageing, approvals, planned};

}
