// Audit log export requests. The customer does not browse an unrestricted live
// event register; a scoped request is reviewed and processed by the operator.
import {escape as e} from './model.js';
import {currentUser} from './access-store.js';

const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
const date = () => '2026-11-30';
export const LOG_REQUESTS = [
  {id: 'LOG-2026-0001', requestedBy: 'A. Rehman', scope: '2026-11-01 to 2026-11-30 · accounting, access', format: 'CSV', reason: 'Month-end review', status: 'Ready', submitted: '2026-11-29 09:12', completed: '2026-11-29 11:40', delivery: 'Secure download link · expires 7 days'},
  {id: 'LOG-2026-0002', requestedBy: 'S. Ali', scope: '2026-11-25 · integrations and statutory submissions', format: 'XLSX', reason: 'FBR reconciliation evidence', status: 'Under review', submitted: '2026-11-30 08:05', completed: '', delivery: 'Pending operator review'},
  {id: 'LOG-2026-0003', requestedBy: 'A. Rehman', scope: '2026-10-01 to 2026-10-31 · payroll and approvals', format: 'CSV', reason: 'Independent audit sample', status: 'Delivered', submitted: '2026-11-14 14:20', completed: '2026-11-15 10:02', delivery: 'Secure link delivered · downloaded 2026-11-15'},
];
let SEQ = 3;
export function view(tab = 'requests', code = '') {
  if (tab === 'new') return newRequest();
  if (tab === 'help') return help();
  return register();
}
function register() {
  return `<div class="callout"><strong>Central log export requests.</strong> Ordinary document activity remains available in its record. Comprehensive cross-system event exports are requested here, reviewed by an authorized operator, generated within resource limits and delivered through a scoped link.</div>
  <section class="panel"><div class="panel-head"><h2>Request register</h2><div class="related">${badge(LOG_REQUESTS.length + ' requests')}<button type="button" class="button primary" data-module="logs" data-tab="new">New request</button></div></div><div class="table-scroll"><table><thead><tr><th>Request</th><th>Requested by</th><th>Scope</th><th>Submitted</th><th>Status</th><th>Completed</th><th>Delivery</th><th></th></tr></thead><tbody>${LOG_REQUESTS.slice().reverse().map((r) => `<tr><td class="mono">${e(r.id)}</td><td>${e(r.requestedBy)}</td><td>${e(r.scope)}</td><td>${e(r.submitted)}</td><td>${badge(r.status, /Delivered|Ready/.test(r.status) ? 'good' : /Rejected|Failed/.test(r.status) ? 'warn' : '')}</td><td>${e(r.completed || '—')}</td><td>${e(r.delivery)}</td><td>${['Requested', 'Under review'].includes(r.status) ? `<button type="button" class="text-button" data-log-cancel="${e(r.id)}">Cancel</button>` : ''}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Statuses: Requested → Under review → Processing → Ready → Delivered, with retained failed, rejected and cancelled outcomes. Every request, operator action, applied filter and delivery is itself audited.</div></section>`;
}
function newRequest() {
  return `<section class="panel"><div class="panel-head"><h2>New log export request</h2><span class="badge">Scoped export</span></div><form data-log-request-form class="panel-body form-grid">
    <label>From<input type="date" name="from" value="2026-11-01" required></label><label>To<input type="date" name="to" value="2026-11-30" required></label>
    <label>Users<input name="users" maxlength="120" placeholder="All eligible users, or names"></label><label>Modules<input name="modules" maxlength="160" placeholder="Accounting, inventory, integrations"></label>
    <label>Event categories<select name="categories"><option>All applicable categories</option><option>Financial and accounting</option><option>Security and access</option><option>AI and integration</option><option>Import, print and export</option></select></label>
    <label>Format<select name="format"><option>CSV</option><option>XLSX</option></select></label>
    <label class="wide">Reason / instructions<textarea name="reason" maxlength="500" required placeholder="Explain the audit, dispute or review this export supports."></textarea></label>
    <div class="related"><button class="button primary">Submit request</button><button type="button" class="button" data-module="logs" data-tab="requests">Cancel</button></div>
    <p class="form-note wide">The export never includes another customer's information, credentials, secrets or unrelated infrastructure records. The operator records applied filters and delivery evidence.</p>
  </form></section>`;
}
function help() {
  return `<section class="panel"><div class="panel-head"><h2>What is logged</h2><span class="badge">Retained audit model</span></div><div class="panel-body"><p>Authentication and sessions; record creation, changes, submission, approval, cancellation and deletion; accounting postings and corrections; settings, roles and capabilities; imports, exports, printing and downloads; AI requests/proposals/confirmations; integration transmissions and retries; administrative, backup, recovery and support operations.</p><p class="form-note">Every event retains event id, timestamp, company, actor and role, module/record, action, category, relevant before/after values, outcome, reason, source, correlation id and policy version. Passwords, tokens, secrets and unnecessary confidential document contents are excluded. Export requests are logged separately with scope, processing and delivery evidence.</p></div></section>`;
}

export function bind(render, notify, navigate) {
  document.querySelector('[data-log-request-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const form = ev.target; if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form));
    if (v.from > v.to) { notify('The start date must be on or before the end date.'); return; }
    const id = 'LOG-2026-' + String(++SEQ).padStart(4, '0');
    LOG_REQUESTS.push({id, requestedBy: currentUser().name, scope: `${v.from} to ${v.to} · ${v.modules || 'all applicable modules'}`, format: v.format, reason: v.reason, status: 'Requested', submitted: date() + ' 12:00', completed: '', delivery: 'Awaiting operator review'});
    notify(`Log export request ${id} submitted for operator review.`); navigate({module: 'logs', tab: 'requests'});
  });
  document.querySelectorAll('[data-log-cancel]').forEach((b) => b.addEventListener('click', () => {
    const row = LOG_REQUESTS.find((r) => r.id === b.dataset.logCancel); if (!row) return;
    row.status = 'Cancelled'; row.delivery = 'Cancelled by requester'; row.completed = date(); notify(`${row.id} cancelled.`); render();
  }));
}
