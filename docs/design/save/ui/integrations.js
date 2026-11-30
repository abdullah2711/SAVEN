// Integrations workspace: independent FBR/PRA setup, statutory registers,
// exceptions, reconciliation and simulated document printing.
import {escape as e} from './model.js';
import {LOCATIONS, chart} from './accounting-model.js';
import {SETTINGS_STATE} from './settings-store.js';
import {currentUser, can as accessCan, resourceAllowed} from './access-store.js';
import {
  AUTHORITIES, INTEGRATION_CONFIG, PACKAGE_ENTITLEMENTS, INTEGRATION_HISTORY, SUBMISSIONS,
  submissionsFor, submissionFor, latestSubmission, integrationProblem, integrationSummary,
  reconciliationRows, simulateSubmission, saveIntegrationConfig, setIntegrationEnabled,
  testIntegration, isEnabled, isEntitled, configFor,
} from './integrations-store.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
const TABS = [['overview', 'Overview'], ['fbr', 'FBR Digital Invoicing'], ['pra', 'PRA Electronic Invoicing'], ['fbr-register', 'FBR Invoice Register'], ['pra-register', 'PRA Invoice Register'], ['exceptions', 'Exceptions'], ['reconciliation', 'Reconciliation']];
const STATUS_KIND = (status) => /simulated-acknowledged|submitted|active|consistent|ready|enabled/i.test(status) ? 'good' : /reject|unconfirm|exception|error|not configured|disabled/i.test(status) ? 'warn' : '';
let TAB = 'overview', FILTER = {q: '', status: '', authority: ''};
const invoiceRows = (ctx) => (ctx?.invoiceRows ? ctx.invoiceRows('sales') : []).filter((r) => (r.state || 'posted') === 'posted' && (!r.location || resourceAllowed('branches', r.location)));
const creditRows = (ctx) => (ctx?.returns ? ctx.returns() : []).filter((r) => r.status !== 'cancelled').map((r) => ({id: r.id, kind: 'credit-note', state: 'posted', date: r.date, party: r.party, net: -Number(r.net || 0), tax: -Number(r.tax || 0), gross: -Number(r.gross || 0), lines: (r.lines || []).map((l) => ({item: l.item, description: l.description || l.item, qty: l.returnQty || l.qty, price: l.price, discount: l.discount || 0, tax: l.tax || 0})), originalInvoice: r.invoiceId, buyerRegistrationType: 'Unregistered'}));
const allStatutoryDocs = (ctx) => [...invoiceRows(ctx), ...creditRows(ctx)];

function tabs() {
  return `<div class="tabs" role="tablist" aria-label="Integrations views">${TABS.map(([id, label]) => `<button type="button" role="tab" aria-selected="${TAB === id}" data-integrations-tab="${id}">${e(label)}</button>`).join('')}</div>`;
}
function statusBanner() {
  return `<div class="callout"><strong>Simulation boundary.</strong> This build validates configuration and records simulated submission outcomes only. It never calls FBR or PRA and never fabricates an official invoice number or verification QR. Production activation requires the authorized backend connector, credentials and authority registration.</div>`;
}
function connectorCard(authority, ctx) {
  const a = AUTHORITIES[authority]; const config = INTEGRATION_CONFIG[authority];
  const problem = integrationProblem(authority);
  const sub = SUBMISSIONS.filter((s) => s.authority === authority);
  return `<section class="panel"><div class="panel-head"><h2>${e(a.name)}</h2><div class="related">${badge(config.status, isEnabled(authority) ? 'good' : 'warn')}${badge(PACKAGE_ENTITLEMENTS[authority] ? 'Package included' : 'Not in package')}</div></div><div class="panel-body"><div class="record-summary connector-facts"><div><small>Environment</small>${e(config.environment)}</div><div><small>Registration</small>${e(config.sellerNTNCNIC || config.registrationNo || 'Not set')}</div><div><small>Auto submit</small>${config.autoSubmit ? 'Configured' : 'Manual'}</div><div><small>Attempts</small>${sub.length}</div><div><small>Last test</small>${e(config.lastTest || 'Not tested')}</div><div><small>Route</small>${e(a.integrationRoute.split('.')[0])}</div></div><p class="form-note">${e(problem || 'Ready for simulated manual submission. Production credentials and authority connectivity are backend responsibilities.')}</p><div class="related"><button type="button" class="button" data-integrations-tab="${authority.toLowerCase()}">Configure</button><button type="button" class="button" data-integrations-tab="${authority.toLowerCase()}-register">Open register</button></div></div></section>`;
}
function overview(ctx) {
  const invoices = invoiceRows(ctx); const summary = integrationSummary(invoices);
  return `${tabs()}${statusBanner()}<div class="stats">
    <section class="stat"><span class="stat-label">Statutory invoices</span><strong class="value numeric">${summary.total}</strong><small>Posted sales invoices in scope</small></section>
    <section class="stat"><span class="stat-label">Simulated acknowledgements</span><strong class="value numeric">${summary.submitted}</strong><small>Never official submissions</small></section>
    <section class="stat"><span class="stat-label">Unsubmitted</span><strong class="value numeric">${summary.unsubmitted}</strong><small>Compliance remains visible</small></section>
    <section class="stat"><span class="stat-label">Exceptions</span><strong class="value numeric">${summary.exceptions}</strong><small>Rejected, unconfirmed or pending</small></section>
  </div><div class="connector-grid">${connectorCard('FBR', ctx)}${connectorCard('PRA', ctx)}</div>
  <section class="panel"><div class="panel-head"><h2>Integration activity</h2><span class="badge">${INTEGRATION_HISTORY.length} retained</span></div><div class="table-scroll"><table><thead><tr><th>When</th><th>User</th><th>Authority</th><th>Action</th><th>Detail</th></tr></thead><tbody>${INTEGRATION_HISTORY.slice().reverse().slice(0, 12).map((h) => `<tr><td>${e(h.at)}</td><td>${e(h.actor)}</td><td>${e(h.authority)}</td><td>${e(h.action)}</td><td>${e(h.detail)}</td></tr>`).join('')}</tbody></table></div></section>`;
}

function configView(authority) {
  const a = AUTHORITIES[authority]; const config = INTEGRATION_CONFIG[authority];
  const canConfigure = accessCan('integrations', authority.toLowerCase(), 'configure');
  const entitled = isEntitled(authority); const problem = integrationProblem(authority);
  const configured = !problem || problem.includes('disabled');
  const steps = [['Package entitlement', entitled], ['Company registration', Boolean(config.sellerNTNCNIC || config.registrationNo)], ['Locations and classification', Boolean((config.locations || []).length)], ['Credential reference', Boolean(config.credentialRef)], ['Connection test', Boolean(config.lastTest)], ['Activation', Boolean(config.enabled)]];
  return `${tabs()}${statusBanner()}<section class="panel"><div class="panel-head"><h2>${e(a.name)} setup</h2><div class="related">${badge(config.status, isEnabled(authority) ? 'good' : 'warn')}${badge(entitled ? 'Included in package' : 'Not in package')}</div></div>
    <div class="panel-body"><div class="setup-steps">${steps.map(([label, done], i) => `<div class="setup-step ${done ? 'done' : ''}"><span>${i + 1}</span><strong>${e(label)}</strong>${done ? badge('Done', 'good') : badge('Open', 'warn')}</div>`).join('')}</div></div>
    <form data-int-config="${authority}" class="panel-body">
      <div class="form-grid"><label>Environment<select name="environment"><option value="sandbox" ${config.environment === 'sandbox' ? 'selected' : ''}>Sandbox / testing</option><option value="production" ${config.environment === 'production' ? 'selected' : ''}>Production</option></select></label><label>Automatic submission<select name="autoSubmit"><option value="no" ${!config.autoSubmit ? 'selected' : ''}>Manual only</option><option value="yes" ${config.autoSubmit ? 'selected' : ''}>Submit automatically after posting</option></select></label><label>Credential reference<input name="credentialRef" value="${e(config.credentialRef || '')}" placeholder="vault://company/fbr-token"><small class="secondary">Reference only. Never enter a token or password here.</small></label><label>Authorized locations<select name="locations" multiple size="4">${LOCATIONS.map((l) => `<option value="${e(l.code)}" ${(config.locations || []).includes(l.code) ? 'selected' : ''}>${e(l.code)} · ${e(l.name)}</option>`).join('')}</select></label></div>
      ${authority === 'FBR' ? `<div class="section-title">FBR registration</div><div class="form-grid"><label>Seller NTN / CNIC<input name="sellerNTNCNIC" value="${e(config.sellerNTNCNIC || '')}"></label><label>Business name<input name="sellerBusinessName" value="${e(config.sellerBusinessName || '')}"></label><label>Province<input name="sellerProvince" value="${e(config.sellerProvince || '')}"></label><label>Address<input name="sellerAddress" value="${e(config.sellerAddress || '')}"></label><label>Licensed integrator / route<input name="licenseIntegrator" value="${e(config.licenseIntegrator || '')}"></label><label>Scenario ID<input name="scenarioId" value="${e(config.scenarioId || '')}"></label></div><div class="section-title">Item classification</div><div class="table-scroll"><table><thead><tr><th>Item</th><th>HS code</th><th>UoM</th><th>Sale type</th></tr></thead><tbody>${Object.keys(config.itemMappings || {}).map((code) => `<tr><td class="mono">${e(code)}</td><td><input data-int-map="${authority}|${e(code)}|hsCode" value="${e(config.itemMappings[code].hsCode || '')}"></td><td><input data-int-map="${authority}|${e(code)}|uoM" value="${e(config.itemMappings[code].uoM || '')}"></td><td><input data-int-map="${authority}|${e(code)}|saleType" value="${e(config.itemMappings[code].saleType || '')}"></td></tr>`).join('')}</tbody></table></div><p class="form-note">${e(config.classificationNote || '')}</p>` : `<div class="section-title">PRA registration</div><div class="form-grid"><label>PRA registration number<input name="registrationNo" value="${e(config.registrationNo || '')}"></label><label>POS ID<input name="posId" value="${e(config.posId || '')}"></label><label>Business name<input name="businessName" value="${e(config.businessName || '')}"></label><label>Service category<input name="serviceCategory" value="${e(config.serviceCategory || '')}"></label><label>Software fiscal-device reference<input name="fiscalDeviceRef" value="${e(config.fiscalDeviceRef || '')}"></label></div><p class="form-note">PRA onboarding issues registration, POS ID, service category and fiscal-device references. Do not reuse FBR credentials or payload fields.</p>`}
      <div class="related">${canConfigure ? `<button type="submit" class="button primary">Save configuration</button><button type="button" class="button" data-int-test="${authority}">Test connection (simulated)</button><button type="button" class="button" data-int-toggle="${authority}" ${config.enabled ? '' : (configured ? '' : 'disabled')}>${config.enabled ? 'Disable connector' : 'Enable connector'}</button>` : badge('Read-only: configuration permission required', 'warn')}</div>
      <p class="form-note">${e(problem || config.lastTestResult || 'Configuration complete. Enable the connector after testing.')}</p>
    </form></section>`;
}

function registerRows(authority, ctx) {
  const invoices = allStatutoryDocs(ctx);
  const rows = invoices.map((invoice) => { const submission = submissionFor(invoice.id, authority); return {invoice, submission, status: submission ? submission.status : 'Not submitted', registration: invoice.buyerRegistration || invoice.ntn || 'Unregistered', type: invoice.kind === 'credit-note' ? 'Credit note' : 'Invoice'}; }).filter((row) => (!FILTER.q || [row.invoice.id, row.invoice.party, row.registration, row.submission?.authorityReference].join(' ').toLowerCase().includes(FILTER.q.toLowerCase())) && (!FILTER.status || row.status === FILTER.status));
  return {rows, invoices};
}
function registerView(authority, ctx) {
  const {rows} = registerRows(authority, ctx);
  const total = rows.reduce((n, r) => n + Number(r.invoice.gross || 0), 0);
  return `${tabs()}<section class="panel"><div class="panel-head"><h2>${authority === 'FBR' ? 'FBR submissions' : 'PRA submissions'}</h2><div class="related">${badge(rows.length + ' invoices')}<button type="button" class="button" data-int-export="${authority}">Export CSV</button><button type="button" class="button" data-int-print-register>Print</button></div></div>
    <form class="filterbar" data-int-filter><label>Search<input name="q" type="search" value="${e(FILTER.q)}" placeholder="Invoice, customer, registration, reference"></label><label>Status<select name="status"><option value="">All statuses</option>${['Not submitted', 'simulated-acknowledged', 'rejected', 'unconfirmed', 'pending', 'not applicable', 'corrected'].map((s) => `<option value="${e(s)}" ${FILTER.status === s ? 'selected' : ''}>${e(s)}</option>`).join('')}</select></label><button class="button" type="submit">Apply</button></form>
    <div class="table-scroll"><table class="int-register"><thead><tr><th>SAVEN document</th><th>Date</th><th>Customer</th><th>NTN / registration</th><th class="numeric">Net amount</th><th class="numeric">Tax</th><th class="numeric">Gross amount</th><th>Authority reference</th><th>Submitted on</th><th>Status</th></tr></thead><tbody>${rows.map(({invoice, submission, status, registration}) => `<tr><td><button type="button" class="text-button mono" data-int-open="${e(invoice.originalInvoice || invoice.id)}">${e(invoice.id)}</button>${invoice.kind === 'credit-note' ? '<small class="secondary">Credit note</small>' : ''}</td><td>${e(invoice.date)}</td><td>${e(invoice.party)}</td><td>${e(registration)}</td><td class="numeric">${money(invoice.net)}</td><td class="numeric">${money(invoice.tax)}</td><td class="numeric">${money(invoice.gross)}</td><td class="mono">${e(submission?.authorityReference || '—')}${submission?.simulated ? ' ' + badge('simulated', 'warn') : ''}</td><td>${e(submission?.submittedOn || '—')}</td><td>${badge(status.replaceAll('-', ' '), STATUS_KIND(status))}</td></tr>`).join('') || '<tr><td colspan="10">No invoices in this register.</td></tr>'}</tbody><tfoot><tr><td colspan="4">Total</td><td class="numeric">${money(rows.reduce((n, r) => n + Number(r.invoice.net || 0), 0))}</td><td class="numeric">${money(rows.reduce((n, r) => n + Number(r.invoice.tax || 0), 0))}</td><td class="numeric">${money(total)}</td><td colspan="3"></td></tr></tfoot></table></div>
    <div class="table-footer">Submitted status is simulated until the authorized production connector acknowledges the invoice. Not submitted does not mean exempt; compliance remains visible. One SAVEN invoice remains one accounting document regardless of submission attempts.</div></section>`;
}

function exceptionsView(ctx) {
  const invoices = invoiceRows(ctx);
  const rows = SUBMISSIONS.filter((s) => ['rejected', 'unconfirmed', 'pending'].includes(s.status)).slice().reverse();
  return `${tabs()}<section class="panel"><div class="panel-head"><h2>Transmission exceptions</h2><div class="related">${badge(rows.length + (rows.length === 1 ? ' exception' : ' exceptions'))}<button type="button" class="button" data-int-export="">Export CSV</button></div></div><div class="table-scroll"><table><thead><tr><th>Attempt</th><th>Authority</th><th>Invoice</th><th>Date</th><th>Status</th><th>Response</th><th>Attempted by</th><th></th></tr></thead><tbody>${rows.map((s) => `<tr><td class="mono">${e(s.id)}</td><td>${e(s.authority)}</td><td><button type="button" class="text-button mono" data-int-open="${e(s.invoiceId)}">${e(s.invoiceId)}</button></td><td>${e(s.submittedOn)}</td><td>${badge(s.status.replaceAll('-', ' '), 'warn')}</td><td>${e(s.responseMessage)}</td><td>${e(s.user)}</td><td><button type="button" class="text-button" data-int-submit="${s.authority}:${e(s.invoiceId)}">Retry</button></td></tr>`).join('') || '<tr><td colspan="8">No transmission exceptions.</td></tr>'}</tbody></table></div><div class="table-footer">Retrying uses a new attempt linked to the same SAVEN invoice. No duplicate revenue, receivable, tax, settlement or inventory effect is created.</div></section>`;
}

function reconciliationView(ctx) {
  const invoices = invoiceRows(ctx); const rows = reconciliationRows(invoices);
  const matched = rows.filter((r) => r.status === 'consistent').length;
  const notSubmitted = rows.filter((r) => r.status === 'not submitted').length;
  const fbrDifferences = rows.filter((r) => r.fbrDifference !== null && Math.abs(r.fbrDifference) > 0.005).length;
  const praDifferences = rows.filter((r) => r.praDifference !== null && Math.abs(r.praDifference) > 0.005).length;
  const authority = (submission, difference, label) => `<td class="recon-authority"><span>${submission ? badge(submission.status.replaceAll('-', ' '), submission.status === 'rejected' ? 'warn' : 'good') : badge('Not submitted')}</span><strong class="numeric">${submission ? money(submission.gross) : '—'}</strong><small class="${difference && Math.abs(difference) > 0.005 ? 'warn-text' : 'secondary'}">${difference === null ? 'No record' : difference === 0 ? 'No difference' : 'Difference ' + money(difference)}</small></td>`;
  return `${tabs()}<section class="panel"><div class="panel-head"><h2>Statutory reconciliation</h2><div class="related">${badge(rows.length + ' invoices')}${badge(matched + ' matched', 'good')}${badge(notSubmitted + ' not submitted')}${badge(fbrDifferences + ' FBR · ' + praDifferences + ' PRA differences', fbrDifferences || praDifferences ? 'warn' : 'good')}</div></div><div class="table-scroll"><table class="recon-register"><thead><tr><th rowspan="2">SAVEN document</th><th rowspan="2">Date</th><th rowspan="2">Customer</th><th rowspan="2" class="numeric">SAVEN gross</th><th colspan="3">FBR Digital Invoicing</th><th colspan="3">PRA Electronic Invoicing</th><th rowspan="2">Reconciliation</th></tr><tr><th>Status</th><th class="numeric">Gross</th><th class="numeric">Difference</th><th>Status</th><th class="numeric">Gross</th><th class="numeric">Difference</th></tr></thead><tbody>${rows.map(({invoice, fbr, pra, fbrDifference, praDifference, status}) => `<tr><td><button type="button" class="text-button mono" data-int-open="${e(invoice.id)}">${e(invoice.id)}</button>${invoice.kind === 'credit-note' ? '<small class="secondary">Credit note</small>' : ''}</td><td>${e(invoice.date)}</td><td>${e(invoice.party)}</td><td class="numeric">${money(invoice.gross)}</td>${authority(fbr, fbrDifference, 'FBR')}${authority(pra, praDifference, 'PRA')}<td>${badge(status === 'consistent' ? (fbr && pra ? 'matches both' : fbr ? 'matches FBR' : pra ? 'matches PRA' : 'consistent') : status, status === 'consistent' ? 'good' : status === 'not submitted' ? '' : 'warn')}</td></tr>`).join('') || '<tr><td colspan="11">No posted invoices to reconcile.</td></tr>'}</tbody></table></div><div class="table-footer">FBR and PRA records are compared separately. A difference in one authority is never offset by the other authority, and a missing submission is shown as not submitted rather than as a zero-value record.</div></section>`;
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function view(tab = 'overview', code = '', ctx = {}) {
  TAB = TABS.some(([id]) => id === tab) ? tab : 'overview';
  if (TAB === 'fbr') return configView('FBR');
  if (TAB === 'pra') return configView('PRA');
  if (TAB === 'fbr-register') return registerView('FBR', ctx);
  if (TAB === 'pra-register') return registerView('PRA', ctx);
  if (TAB === 'exceptions') return exceptionsView(ctx);
  if (TAB === 'reconciliation') return reconciliationView(ctx);
  return overview(ctx);
}

export function bind(render, notify, navigate, ctx = {}) {
  document.querySelectorAll('[data-integrations-tab]').forEach((b) => b.addEventListener('click', () => navigate({module: 'integrations', tab: b.dataset.integrationsTab})));
  document.querySelectorAll('[data-int-open]').forEach((b) => b.addEventListener('click', () => navigate({module: 'sales', tab: 'invoices', mode: 'editor', form: 'invoice', code: b.dataset.intOpen})));
  document.querySelectorAll('[data-int-filter]').forEach((form) => form.addEventListener('submit', (ev) => { ev.preventDefault(); const v = Object.fromEntries(new FormData(form)); FILTER = {q: v.q || '', status: v.status || '', authority: FILTER.authority}; render(); }));
  document.querySelectorAll('[data-int-export]').forEach((b) => b.addEventListener('click', () => {
    const authority = b.dataset.intExport || 'FBR'; const {rows} = registerRows(authority, ctx);
    const data = [['SAVEN invoice', 'Date', 'Customer', 'Registration', 'Net', 'Tax', 'Gross', 'Authority reference', 'Submitted on', 'Status'], ...rows.map(({invoice, submission, status, registration}) => [invoice.id, invoice.date, invoice.party, registration, invoice.net, invoice.tax, invoice.gross, submission?.authorityReference || '', submission?.submittedOn || '', status])];
    const text = data.map((row) => row.map((x) => '"' + String(x ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'text/csv'})); a.download = `SA7EN-${authority}-statutory-register.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }));
  document.querySelectorAll('[data-int-print-register]').forEach((b) => b.addEventListener('click', () => window.print()));
  document.querySelectorAll('[data-int-config]').forEach((form) => form.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!form.reportValidity()) return;
    const authority = form.dataset.intConfig;
    if (!accessCan('integrations', authority.toLowerCase(), 'configure')) { notify('The current user is not permitted to configure this integration.'); return; }
    try {
      const v = Object.fromEntries(new FormData(form));
      const locations = [...form.querySelectorAll('[name=locations] option:checked')].map((o) => o.value);
      const itemMappings = JSON.parse(JSON.stringify(INTEGRATION_CONFIG[authority].itemMappings || {}));
      form.querySelectorAll('[data-int-map]').forEach((input) => { const [, code, key] = input.dataset.intMap.split('|'); itemMappings[code] = itemMappings[code] || {}; itemMappings[code][key] = input.value; });
      saveIntegrationConfig(authority, {environment: v.environment, autoSubmit: v.autoSubmit === 'yes', credentialRef: v.credentialRef, locations, sellerNTNCNIC: v.sellerNTNCNIC, sellerBusinessName: v.sellerBusinessName, sellerProvince: v.sellerProvince, sellerAddress: v.sellerAddress, licenseIntegrator: v.licenseIntegrator, scenarioId: v.scenarioId, registrationNo: v.registrationNo, posId: v.posId, businessName: v.businessName, serviceCategory: v.serviceCategory, fiscalDeviceRef: v.fiscalDeviceRef, itemMappings}, currentUser().name);
      notify('Configuration saved. No network connection was attempted.');
      render();
    } catch (error) { notify(error.message); }
  }));
  document.querySelectorAll('[data-int-test]').forEach((b) => b.addEventListener('click', () => {
    if (!accessCan('integrations', b.dataset.intTest.toLowerCase(), 'configure')) { notify('The current user is not permitted to test this integration.'); return; }
    try { const result = testIntegration(b.dataset.intTest, currentUser().name); notify(result.ok ? 'Simulated configuration test passed. No authority was contacted.' : result.result); render(); } catch (error) { notify(error.message); }
  }));
  document.querySelectorAll('[data-int-toggle]').forEach((b) => b.addEventListener('click', () => {
    const authority = b.dataset.intToggle;
    if (!accessCan('integrations', authority.toLowerCase(), 'configure')) { notify('The current user is not permitted to change this integration.'); return; }
    try { setIntegrationEnabled(authority, !INTEGRATION_CONFIG[authority].enabled, currentUser().name); notify(`${AUTHORITIES[authority].name} ${INTEGRATION_CONFIG[authority].enabled ? 'enabled' : 'disabled'}. Historical submissions are retained.`); render(); } catch (error) { notify(error.message); }
  }));
  document.querySelectorAll('[data-int-submit]').forEach((b) => b.addEventListener('click', () => {
    const [authority, invoiceId] = b.dataset.intSubmit.split(':');
    if (!accessCan('integrations', authority.toLowerCase(), 'transmit')) { notify('The current user is not permitted to transmit statutory invoices.'); return; }
    const invoice = allStatutoryDocs(ctx).find((r) => r.id === invoiceId);
    if (!invoice) { notify('The source invoice could not be loaded.'); return; }
    try { const submission = simulateSubmission({authority, invoice, user: currentUser().name}); notify(`${authority} simulated acknowledgement recorded for ${invoiceId}: ${submission.authorityReference}. No data left SAVEN.`); render(); } catch (error) { notify(error.message); }
  }));
}

function posReceiptHtml(invoice, submission = null) {
  const config = INTEGRATION_CONFIG.FBR;
  const lines = invoice.lines || [];
  return `<article class="statutory-print-sheet receipt-sheet"><header class="receipt-head"><div><span class="eyebrow">SA7EN · SALES RECEIPT</span><h1>${e(config.sellerBusinessName || 'Northstar Trading (Pvt) Ltd')}</h1><p>${e(config.sellerAddress || '')}</p><p>NTN ${e(config.sellerNTNCNIC || 'Not configured')}</p></div><div class="print-meta"><strong>${e(invoice.id)}</strong><span>${e(invoice.date)}${invoice.time ? ' · ' + e(invoice.time) : ''}</span><span>${e(invoice.party || 'Walk-in customer')}</span><span>${e(invoice.operator ? 'Served by ' + invoice.operator : '')}${invoice.till ? ' · ' + e(invoice.till) : ''}</span></div></header>
    <table class="print-lines receipt-lines"><thead><tr><th>Item</th><th class="numeric">Qty</th><th class="numeric">Amount</th></tr></thead><tbody>${lines.map((l) => `<tr><td>${e(l.description || l.item || '')}<small>${e(l.tax)}% tax</small></td><td class="numeric">${e(l.qty)}</td><td class="numeric">${money(Number(l.qty) * Number(l.price) * (1 - (Number(l.discount) || 0) / 100) * (1 + (Number(l.tax) || 0) / 100))}</td></tr>`).join('')}</tbody></table>
    <section class="receipt-totals"><div><span>Net</span><strong>${money(invoice.net)}</strong></div><div><span>Tax</span><strong>${money(invoice.tax)}</strong></div><div class="receipt-total"><span>Total</span><strong>${money(invoice.gross)}</strong></div>${(invoice.tenders || []).length ? (invoice.tenders || []).map((t) => `<div><span>${e(t.methodName || t.method)}</span><strong>${money(t.amount)}</strong></div>`).join('') : invoice.paid !== undefined ? `<div><span>Paid</span><strong>${money(invoice.paid)}</strong></div>` : ''}${invoice.paid !== undefined ? `<div><span>Change</span><strong>${money(invoice.change || 0)}</strong></div>` : ''}</section>
    <footer class="receipt-foot"><span>Thank you for your business.</span><span>${submission?.simulated ? 'Statutory submission simulated — not an official acknowledgement.' : 'SAVEN sales receipt'}</span></footer></article>`;
}

export function invoicePrintHtml(invoice, format = 'standard', submission = null) {
  if (format === 'pos') return posReceiptHtml(invoice, submission);
  const authority = format === 'FBR' || format === 'PRA' ? format : '';
  const config = authority ? INTEGRATION_CONFIG[authority] : null;
  const company = SETTINGS_STATE.company;
  const sellerName = authority ? (config?.sellerBusinessName || config?.businessName || company.legalName) : company.legalName;
  const sellerAddress = authority ? (config?.sellerAddress || `${company.address}, ${company.city}`) : `${company.address}, ${company.city}, ${company.country}`;
  const sellerTax = authority === 'FBR' ? config?.sellerNTNCNIC : authority === 'PRA' ? config?.registrationNo : company.taxId;
  const accountLabel = (code) => (chart.find((a) => a.code === code) || {}).name || '';
  const lineLabel = (line) => line.description || line.item || ((invoice.lines || []).length === 1 && invoice.description ? invoice.description : line.account ? `${accountLabel(line.account) || 'Account'} · ${line.account}` : 'Line item');
  const docLabel = invoice.kind === 'credit-note' ? 'credit note' : invoice.kind === 'debit-note' ? 'debit note' : 'invoice';
  const title = authority ? `${authority} electronic ${docLabel}` : 'SAVEN tax invoice';
  const simulated = submission?.simulated;
  return `<article class="statutory-print-sheet"><header><div><span class="eyebrow">SA7EN${authority ? ' · ' + authority : ''}</span><h1>${e(title)}</h1><p>${e(sellerName)}</p><p class="print-seller-meta">${e(sellerAddress)}</p>${authority ? '' : `<p class="print-seller-meta">Tax registration ${e(sellerTax || 'Not configured')}</p>`}</div><div class="print-meta"><strong>${e(invoice.id)}</strong><span>${e(invoice.date)}</span></div></header>
    <div class="print-banner">${authority && simulated ? 'SIMULATED STATUTORY DOCUMENT — NOT SUBMITTED TO ' + authority + '. NOT VERIFIABLE.' : authority ? 'NOT SUBMITTED TO ' + authority : 'SAVEN BUSINESS DOCUMENT'}</div>
    <section class="print-parties"><div><small>Bill to</small><strong>${e(invoice.party)}</strong><span>${e(invoice.buyerRegistration || invoice.ntn || 'Registration not provided')}</span></div><div><small>Invoice</small><strong>${e(invoice.id)}</strong><span>${e(invoice.date)}</span>${invoice.due ? `<span>Due ${e(invoice.due)}</span>` : ''}</div></section>
    ${authority ? `<section class="print-registration">${authority === 'FBR' ? `<div><small>Seller NTN / CNIC</small>${e(config?.sellerNTNCNIC || 'Not configured')}</div><div><small>Buyer registration type</small>${e(invoice.buyerRegistrationType || 'Unregistered')}</div><div><small>Licensed route</small>${e(AUTHORITIES.FBR.integrationRoute.split('.')[0])}</div>` : `<div><small>PRA registration</small>${e(config?.registrationNo || 'Not configured')}</div><div><small>POS ID</small>${e(config?.posId || 'Not configured')}</div><div><small>Service category</small>${e(config?.serviceCategory || 'Not configured')}</div>`}</section>` : ''}
    <table class="print-lines"><thead><tr><th>Description</th>${authority === 'FBR' ? '<th>HS code</th>' : ''}<th class="numeric">Qty</th><th class="numeric">Rate</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Total</th></tr></thead><tbody>${(invoice.lines || []).map((l) => `<tr><td>${e(lineLabel(l))}</td>${authority === 'FBR' ? `<td>${e((config.itemMappings[l.item] || {}).hsCode || '—')}</td>` : ''}<td class="numeric">${e(l.qty)}</td><td class="numeric">${money(l.price)}</td><td class="numeric">${money(Number(l.qty) * Number(l.price) * (1 - (Number(l.discount) || 0) / 100))}</td><td class="numeric">${money(Number(l.qty) * Number(l.price) * (1 - (Number(l.discount) || 0) / 100) * (Number(l.tax) || 0) / 100)}</td><td class="numeric">${money(Number(l.qty) * Number(l.price) * (1 - (Number(l.discount) || 0) / 100) * (1 + (Number(l.tax) || 0) / 100))}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="${authority === 'FBR' ? 4 : 3}">Totals</td><td class="numeric">${money(invoice.net)}</td><td class="numeric">${money(invoice.tax)}</td><td class="numeric"><strong>${money(invoice.gross)}</strong></td></tr></tfoot></table>
    ${authority ? `<section class="print-authority"><div><small>${e(AUTHORITIES[authority].officialReferenceLabel)}</small><strong>${e(submission?.authorityReference || 'Not submitted')}</strong></div><div><small>${e(AUTHORITIES[authority].verificationLabel)}</small>${submission?.qrPayload ? '<div class="print-qr-placeholder">Simulated acknowledgement: verification QR is not available and must not be treated as official.</div>' : '<div class="print-qr-placeholder">No official QR. Not submitted.</div>'}</div><div><small>Response</small><span>${e(submission?.responseMessage || 'No authority response')}</span></div></section>` : ''}
    <footer><div><span>${authority ? AUTHORITIES[authority].legalBasis : 'SAVEN business document · not a statutory e-invoice'}</span><small class="print-contact">${e(company.phone)} · ${e(company.email)} · ${e(company.website)}</small></div><span>Printed ${new Date().toISOString().slice(0, 10)} · ${e(currentUser().name)}</span></footer></article>`;
}

export function printDocument(html) {
  const root = document.createElement('div');
  root.className = 'statutory-print-root';
  root.innerHTML = html;
  document.body.appendChild(root);
  document.body.classList.add('printing-statutory');
  window.print();
  setTimeout(() => { document.body.classList.remove('printing-statutory'); root.remove(); }, 800);
}
