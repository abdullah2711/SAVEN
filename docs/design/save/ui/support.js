// Customer support tickets. Support access is commercial-entitlement and
// authorization controlled; submitting a ticket never grants support staff
// unrestricted access to accounting records.
import {escape as e} from './model.js';
import {currentUser} from './access-store.js';

const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
export const SUPPORT_TICKETS = [
  {id: 'SUP-2026-0001', subject: 'Opening balance ageing check', category: 'Accounting', priority: 'Normal', status: 'Open', openedBy: 'A. Rehman', opened: '2026-11-29 10:12', updated: '2026-11-30 09:04', related: 'IMP-2026-0002', description: 'Please confirm the imported opening receivable appears in the correct ageing bucket.', messages: [{by: 'A. Rehman', at: '2026-11-29 10:12', text: 'Please confirm the imported opening receivable appears in the correct ageing bucket.'}, {by: 'Economic Systems support', at: '2026-11-30 09:04', text: 'We are reviewing the retained batch and will respond with the reconciliation.'}]},
  {id: 'SUP-2026-0002', subject: 'FBR connector test result', category: 'Integrations', priority: 'High', status: 'Resolved', openedBy: 'S. Ali', opened: '2026-11-22 15:30', updated: '2026-11-24 11:10', related: 'FBR', description: 'Sandbox test returns a configuration warning.', messages: [{by: 'S. Ali', at: '2026-11-22 15:30', text: 'Sandbox test returns a configuration warning.'}, {by: 'Economic Systems support', at: '2026-11-24 11:10', text: 'The sandbox credential reference was corrected. No production submission was made.'}]},
];
let SEQ = 2;
const date = () => '2026-11-30 12:00';
export function view(tab = 'tickets', code = '') {
  if (tab === 'new') return newTicket();
  if (tab === 'closed') return register('Resolved');
  if (code) return detail(code);
  return register();
}
function register(filter) {
  const rows = SUPPORT_TICKETS.filter((t) => !filter || t.status === filter).slice().reverse();
  return `<div class="callout"><strong>Support entitlement.</strong> This module is available only with the applicable support entitlement and user authorization. Security incidents, account recovery and essential service communication remain available outside premium support.</div>
  <section class="panel"><div class="panel-head"><h2>Ticket register</h2><div class="related">${badge(rows.length + ' tickets')}<button type="button" class="button primary" data-module="support" data-tab="new">New ticket</button></div></div><div class="table-scroll"><table><thead><tr><th>Ticket</th><th>Subject</th><th>Category</th><th>Priority</th><th>Status</th><th>Opened by</th><th>Updated</th><th>Related</th></tr></thead><tbody>${rows.map((t) => `<tr class="row-link" data-support-open="${e(t.id)}"><td class="mono">${e(t.id)}</td><td>${e(t.subject)}</td><td>${e(t.category)}</td><td>${e(t.priority)}</td><td>${badge(t.status, t.status === 'Resolved' ? 'good' : t.status === 'Reopened' ? 'warn' : '')}</td><td>${e(t.openedBy)}</td><td>${e(t.updated)}</td><td class="mono">${e(t.related || '—')}</td></tr>`).join('') || '<tr><td colspan="8">No tickets in this view.</td></tr>'}</tbody></table></div><div class="table-footer">Ticket conversations and resolution history are retained. Support staff receive only the references explicitly shared with the ticket unless separate authorization is granted.</div></section>`;
}
function newTicket() {
  return `<section class="panel"><div class="panel-head"><h2>New support ticket</h2><span class="badge">Customer request</span></div><form data-support-form class="panel-body form-grid">
    <label>Subject<input name="subject" maxlength="120" required></label><label>Category<select name="category"><option>Accounting</option><option>Inventory</option><option>Payroll</option><option>Integrations</option><option>Access</option><option>Import</option><option>Other</option></select></label>
    <label>Priority<select name="priority"><option>Normal</option><option>High</option><option>Urgent</option><option>Low</option></select></label><label>Related SAVEN record<input name="related" maxlength="60" placeholder="Invoice, import batch, payroll run or integration reference"></label>
    <label class="wide">Description<textarea name="description" maxlength="1200" required placeholder="What happened, what you expected and any safe reference."></textarea></label>
    <label class="wide">Attachment reference<input name="attachment" maxlength="120" placeholder="Optional permitted evidence reference; do not include passwords or full confidential exports."></label>
    <div class="related"><button class="button primary">Submit ticket</button><button type="button" class="button" data-module="support" data-tab="tickets">Cancel</button></div>
    <p class="form-note wide">Submitting a ticket does not grant support access to your accounting data. Share only the references needed to investigate.</p>
  </form></section>`;
}
function detail(code) {
  const t = SUPPORT_TICKETS.find((x) => x.id === code);
  if (!t) return `<section class="panel"><div class="panel-body"><p>Ticket not found.</p></div></section>`;
  return `<section class="panel"><div class="panel-head"><h2>${e(t.id)} · ${e(t.subject)}</h2><div class="related">${badge(t.status, t.status === 'Resolved' ? 'good' : '')}${badge(t.priority)}<button type="button" class="text-button" data-module="support" data-tab="tickets">Back to tickets</button></div></div><div class="panel-body"><div class="record-summary"><div><small>Category</small>${e(t.category)}</div><div><small>Opened by</small>${e(t.openedBy)}</div><div><small>Updated</small>${e(t.updated)}</div><div><small>Related record</small>${e(t.related || '—')}</div></div><p class="form-note">${e(t.description)}</p></div>
  <div class="panel-body"><div class="section-title">Conversation</div>${t.messages.map((m) => `<div class="activity-item"><span class="activity-dot"></span><div><strong>${e(m.by)}</strong><small>${e(m.at)}</small><p>${e(m.text)}</p></div></div>`).join('')}</div>
  <form class="panel-body form-grid" data-support-reply="${e(t.id)}"><label class="wide">Reply<input name="text" maxlength="800" required placeholder="Add information or a response."></label><div class="related"><button class="button primary">Send reply</button>${t.status === 'Resolved' ? `<button type="button" class="button" data-support-reopen="${e(t.id)}">Reopen ticket</button>` : ''}</div></form></section>`;
}

export function bind(render, notify, navigate) {
  document.querySelectorAll('[data-support-open]').forEach((tr) => tr.addEventListener('click', () => navigate({module: 'support', tab: 'tickets', code: tr.dataset.supportOpen})));
  document.querySelector('[data-support-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const form = ev.target; if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form));
    const id = 'SUP-2026-' + String(++SEQ).padStart(4, '0');
    SUPPORT_TICKETS.push({id, subject: v.subject, category: v.category, priority: v.priority, status: 'Open', openedBy: currentUser().name, opened: date(), updated: date(), related: v.related || v.attachment || '', description: v.description, messages: [{by: currentUser().name, at: date(), text: v.description}]});
    globalThis.__SAVEN_AUDIT__?.({module: 'support', record: id, action: 'Support ticket submitted', category: 'Support', reason: v.category});
    notify(`Support ticket ${id} submitted.`); navigate({module: 'support', tab: 'tickets', code: id});
  });
  document.querySelectorAll('[data-support-reply]').forEach((form) => form.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!form.reportValidity()) return;
    const t = SUPPORT_TICKETS.find((x) => x.id === form.dataset.supportReply); if (!t) return;
    const v = Object.fromEntries(new FormData(form));
    t.messages.push({by: currentUser().name, at: date(), text: v.text}); t.updated = date(); t.status = t.status === 'Resolved' ? 'Reopened' : t.status;
    notify('Reply retained on the ticket.'); render();
  }));
  document.querySelectorAll('[data-support-reopen]').forEach((b) => b.addEventListener('click', () => {
    const t = SUPPORT_TICKETS.find((x) => x.id === b.dataset.supportReopen); if (!t) return;
    t.status = 'Reopened'; t.updated = date(); notify(`${t.id} reopened.`); render();
  }));
}
