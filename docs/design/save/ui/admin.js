// Administration controls: sessions, auth events, audit, export requests,
// backups and security policy. Session fixture; no server identity is claimed.
import {escape as e} from './model.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
const today = new Date().toISOString().slice(0, 10);

export const ADMIN_SESSIONS = [
  {id: 'SES-001', user: 'A. Rehman', realm: 'app', device: 'Chrome · Windows', started: '2026-11-30 08:12', last: '2026-11-30 11:45', status: 'Active'},
  {id: 'SES-002', user: 'S. Iqbal', realm: 'app', device: 'Firefox · Linux', started: '2026-11-30 09:03', last: '2026-11-30 10:20', status: 'Active'},
  {id: 'SES-003', user: 'A. Khan', realm: 'app', device: 'Safari · iPad', started: '2026-11-29 16:44', last: '2026-11-29 17:05', status: 'Expired'},
];
export const AUTH_EVENTS = [
  {at: '2026-11-30 08:12', user: 'A. Rehman', event: 'Sign-in', result: 'Success', source: '103.22.xx.xx'},
  {at: '2026-11-30 08:10', user: 'unknown@example.test', event: 'Sign-in', result: 'Failed', source: '45.61.xx.xx'},
  {at: '2026-11-29 17:05', user: 'A. Khan', event: 'Session expired', result: 'Expired', source: '39.45.xx.xx'},
  {at: '2026-11-29 09:22', user: 'S. Iqbal', event: 'Password changed', result: 'Success', source: '103.22.xx.xx'},
];
export const ADMIN_AUDIT = [
  {at: '2026-11-30 11:02', actor: 'A. Rehman', action: 'Journal posted', record: 'JV-2026-0008', detail: 'Office expenses 100.00'},
  {at: '2026-11-30 10:15', actor: 'S. Iqbal', action: 'Invoice submitted', record: 'SI-2026-301', detail: 'Awaiting approval'},
  {at: '2026-11-30 09:44', actor: 'A. Rehman', action: 'Role updated', record: 'Accountant', detail: 'Approval permission added'},
  {at: '2026-11-29 18:20', actor: 'A. Rehman', action: 'Period locked', record: 'Nov 2026', detail: 'Checklist and sign-off'},
];
export const BACKUPS = [
  {id: 'BKP-2026-001', at: '2026-11-29 23:00', size: '18.4 MB', state: 'Verified', restore: 'Not tested'},
  {id: 'BKP-2026-002', at: '2026-11-28 23:00', size: '18.1 MB', state: 'Verified', restore: 'Rehearsed 2026-11-28'},
];
export const EXPORTS = [];
export const SECURITY = {sessionTimeout: '30 minutes', mfa: 'Required for administrators', password: '14+ characters, no reuse', ipAllow: 'Owner server and operator VPN', lockout: '8 attempts / 15 minutes'};

function dashboard() {
  const active = ADMIN_SESSIONS.filter((s) => s.status === 'Active');
  const failed = AUTH_EVENTS.filter((a) => a.result === 'Failed').length;
  const last = BACKUPS[0];
  return `<div class="stats">
      <section class="stat"><span class="stat-label">Active sessions</span><strong class="value numeric">${active.length}</strong><small>${ADMIN_SESSIONS.length} recorded</small></section>
      <section class="stat"><span class="stat-label">Failed sign-ins</span><strong class="value numeric">${failed}</strong><small>Review source and lockout</small></section>
      <section class="stat"><span class="stat-label">Last backup</span><strong class="value numeric">${last ? last.at : '—'}</strong><small>${last ? last.state : 'No backup recorded'}</small></section>
      <section class="stat"><span class="stat-label">Audit events</span><strong class="value numeric">${ADMIN_AUDIT.length}</strong><small>Session records</small></section>
    </div>
    <div class="two-column">
      <section class="panel"><div class="panel-head"><h2>Security posture</h2><span class="badge good">Configured</span></div><div class="panel-body"><div class="statement-line"><span>Session timeout</span><strong>${e(SECURITY.sessionTimeout)}</strong></div><div class="statement-line"><span>MFA</span><strong>${e(SECURITY.mfa)}</strong></div><div class="statement-line"><span>Lockout</span><strong>${e(SECURITY.lockout)}</strong></div><div class="statement-line total"><span>IP allowlist</span><strong>${e(SECURITY.ipAllow)}</strong></div><div class="related"><button class="text-button" data-admin-tab="security">Open security policy ↗</button></div></div></section>
      <section class="panel"><div class="panel-head"><h2>Recent audit</h2><button class="text-button" data-admin-tab="audit">Open audit ↗</button></div><div class="table-scroll"><table><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Record</th></tr></thead><tbody>${ADMIN_AUDIT.slice(-5).reverse().map((a) => `<tr><td>${e(a.at)}</td><td>${e(a.actor)}</td><td>${e(a.action)}</td><td class="mono">${e(a.record)}</td></tr>`).join('')}</tbody></table></div></section>
    </div>`;
}
function authPage() {
  return `<section class="panel"><div class="panel-head"><h2>Active sessions</h2><span class="badge">${ADMIN_SESSIONS.filter((s) => s.status === 'Active').length} active</span></div><div class="table-scroll"><table><thead><tr><th>Session</th><th>User</th><th>Realm</th><th>Device</th><th>Started</th><th>Last seen</th><th>Status</th><th></th></tr></thead><tbody>${ADMIN_SESSIONS.map((s) => `<tr><td class="mono">${e(s.id)}</td><td>${e(s.user)}</td><td>${e(s.realm)}</td><td>${e(s.device)}</td><td>${e(s.started)}</td><td>${e(s.last)}</td><td>${badge(s.status, s.status === 'Active' ? 'good' : '')}</td><td>${s.status === 'Active' ? `<button class="text-button" data-admin-revoke="${e(s.id)}">Revoke</button>` : ''}</td></tr>`).join('')}</tbody></table></div></section>
    <section class="panel"><div class="panel-head"><h2>Sign-in events</h2></div><div class="table-scroll"><table><thead><tr><th>When</th><th>User</th><th>Event</th><th>Result</th><th>Source</th></tr></thead><tbody>${AUTH_EVENTS.map((a) => `<tr><td>${e(a.at)}</td><td>${e(a.user)}</td><td>${e(a.event)}</td><td>${badge(a.result, a.result === 'Success' ? 'good' : 'warn')}</td><td class="mono">${e(a.source)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function auditPage() {
  return `<section class="panel"><div class="panel-head"><h2>Audit trail</h2><span class="badge">${ADMIN_AUDIT.length} events</span><button class="text-button" data-admin-export="audit">Export audit CSV</button></div><div class="table-scroll"><table><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Record</th><th>Detail</th></tr></thead><tbody>${ADMIN_AUDIT.slice().reverse().map((a) => `<tr><td>${e(a.at)}</td><td>${e(a.actor)}</td><td>${e(a.action)}</td><td class="mono">${e(a.record)}</td><td>${e(a.detail)}</td></tr>`).join('')}</tbody></table></div><div class="panel-body"><p class="form-note">This is the session audit. Backend audit must be append-only, scoped and retained independently of the browser.</p></div></section>`;
}
function exportPage() {
  return `<section class="panel"><div class="panel-head"><h2>Data exports</h2><span class="badge">${EXPORTS.length} requests</span></div><div class="table-scroll"><table><thead><tr><th>Request</th><th>Scope</th><th>Requested</th><th>Status</th><th>Rows</th></tr></thead><tbody>${EXPORTS.map((x) => `<tr><td class="mono">${e(x.id)}</td><td>${e(x.scope)}</td><td>${e(x.at)}</td><td>${badge(x.status, x.status === 'Ready' ? 'good' : '')}</td><td class="numeric">${x.rows || '—'}</td></tr>`).join('') || '<tr><td colspan="5">No export requests.</td></tr>'}</tbody></table></div>
    <form data-admin-export-form class="panel-body form-grid"><label>Scope<select name="scope" class="inline-input"><option>Complete business data</option><option>Accounting only</option><option>Inventory only</option><option>Audit only</option></select></label><label>Reason<input name="reason" required maxlength="120"></label><div class="related"><button class="button primary">Request export</button></div></form><div class="panel-body"><p class="form-note">Exports require owner authorization and are generated server-side. Browser CSV buttons export only the visible register; they are not a complete data export.</p></div></section>`;
}
function backupsPage() {
  return `<section class="panel"><div class="panel-head"><h2>Backups</h2><span class="badge">${BACKUPS.length} copies</span><button class="text-button" data-admin-backup>Create backup</button></div><div class="table-scroll"><table><thead><tr><th>Backup</th><th>Created</th><th>Size</th><th>Verification</th><th>Restore rehearsal</th><th></th></tr></thead><tbody>${BACKUPS.map((b) => `<tr><td class="mono">${e(b.id)}</td><td>${e(b.at)}</td><td>${e(b.size)}</td><td>${badge(b.state, 'good')}</td><td>${e(b.restore)}</td><td><button class="text-button" data-admin-restore="${e(b.id)}">Dry-run restore</button></td></tr>`).join('')}</tbody></table></div><div class="panel-body"><p class="form-note">A backup is not accepted until integrity, foreign keys and an independent restore are verified. Creating a backup here records a session request only.</p></div></section>`;
}
function securityPage() {
  return `<section class="panel"><div class="panel-head"><h2>Security policy</h2><span class="badge">Session values</span></div><form data-admin-security class="panel-body form-grid">
    <label>Session timeout<select name="sessionTimeout" class="inline-input">${['15 minutes', '30 minutes', '1 hour', '4 hours'].map((x) => `<option ${SECURITY.sessionTimeout === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
    <label>MFA<select name="mfa" class="inline-input">${['Required for administrators', 'Required for everyone', 'Optional'].map((x) => `<option ${SECURITY.mfa === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
    <label>Password policy<input name="password" value="${e(SECURITY.password)}"></label>
    <label>IP allowlist<input name="ipAllow" value="${e(SECURITY.ipAllow)}"></label>
    <label>Lockout<input name="lockout" value="${e(SECURITY.lockout)}"></label>
    <div class="related"><button class="button primary">Save policy</button></div>
  </form><div class="panel-body"><p class="form-note">Policy changes are session-only here. The backend must version, audit and enforce them; hiding a control is not enforcement.</p></div></section>`;
}

export function view(tab = 'dashboard') {
  if (tab === 'auth') return authPage();
  if (tab === 'audit') return auditPage();
  if (tab === 'export') return exportPage();
  if (tab === 'backups') return backupsPage();
  if (tab === 'security') return securityPage();
  return dashboard();
}

export function bind(render, notify, navigate) {
  document.querySelectorAll('[data-admin-tab]').forEach((b) => b.addEventListener('click', () => navigate({module: 'admin', tab: b.dataset.adminTab})));
  document.querySelectorAll('[data-admin-revoke]').forEach((b) => b.addEventListener('click', () => { const s = ADMIN_SESSIONS.find((x) => x.id === b.dataset.adminRevoke); if (s) { s.status = 'Revoked'; ADMIN_AUDIT.push({at: new Date().toISOString().slice(0, 16).replace('T', ' '), actor: 'A. Rehman', action: 'Session revoked', record: s.id, detail: s.user}); notify('Session revoked for this session.'); render(); } }));
  document.querySelectorAll('[data-admin-restore]').forEach((b) => b.addEventListener('click', () => { const x = BACKUPS.find((v) => v.id === b.dataset.adminRestore); if (x) { x.restore = 'Dry-run performed'; notify(`Dry-run restore request recorded for ${x.id}.`); render(); } }));
  document.querySelector('[data-admin-backup]')?.addEventListener('click', () => { const id = 'BKP-2026-' + String(BACKUPS.length + 1).padStart(3, '0'); BACKUPS.unshift({id, at: new Date().toISOString().slice(0, 16).replace('T', ' '), size: '19.0 MB', state: 'Requested', restore: 'Not tested'}); notify('Backup request recorded; server execution is not connected.'); render(); });
  document.querySelector('[data-admin-export]')?.addEventListener('click', () => { const rows = [['When', 'Actor', 'Action', 'Record', 'Detail'], ...ADMIN_AUDIT.map((a) => [a.at, a.actor, a.action, a.record, a.detail])]; const csv = rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\r\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'})); a.download = 'audit.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
  document.querySelector('[data-admin-export-form]')?.addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f)); EXPORTS.push({id: 'EXP-2026-' + String(EXPORTS.length + 1).padStart(3, '0'), scope: v.scope, at: new Date().toISOString().slice(0, 16).replace('T', ' '), status: 'Queued', rows: 0, reason: v.reason}); notify('Export request recorded; no file is generated in this preview.'); render(); });
  document.querySelector('[data-admin-security]')?.addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target; if (!f.reportValidity()) return; Object.assign(SECURITY, Object.fromEntries(new FormData(f))); notify('Security policy saved for this session.'); render(); });
}
