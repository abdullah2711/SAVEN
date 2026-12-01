// People & Access workspace: users, roles, resource scopes, financial
// authority, effective access and retained access history. The simulation is
// deliberately browser-side; server enforcement is specified in the handover.
import {escape as e} from './model.js';
import {catalog} from './catalog.js';
import {PAGE_MAP} from './pages-map.js';
import {
  ACCESS_USERS, ACCESS_ROLES, ACCESS_HISTORY, currentUser, userById, roleById,
  userRoleNames, roleUsage, pageActions, roleMatrix, visibleModules, visiblePages,
  effectiveAccess, explain, can, canField, scopeFor, limitFor, resourceOptions, adminCapabilities, adminCan, delegateAdmin, ADMIN_CAPABILITIES, ADMIN_DELEGATIONS, ADMIN_HISTORY,
  labelForResource, saveRole, saveUser, recordAccessChange, setCurrentUser,
  fieldDenials, resourceAllowed,
} from './access-store.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
const plain = (n) => (n === Infinity ? 'Unlimited' : (n === null || n === undefined ? 'Not configured' : money(n)));
const ACTIONS = ['view', 'create', 'edit', 'submit', 'approve', 'cancel', 'delete', 'export', 'configure', 'transmit', 'reconcile', 'print'];
const ACTION_LABELS = {view: 'View', configure: 'Configure', transmit: 'Transmit', reconcile: 'Reconcile', print: 'Print', create: 'Create', edit: 'Edit draft', submit: 'Submit', approve: 'Approve', cancel: 'Cancel', delete: 'Delete eligible drafts', export: 'Export'};
const LIMIT_KEYS = [['prepare', 'Prepare documents'], ['submit', 'Submit documents'], ['post', 'Post directly'], ['approve', 'Approve documents'], ['discountPercent', 'POS discount authority (%)'], ['posRefund', 'POS refund authority (PKR)']];
const FIELD_KEYS = [['items.purchasePrice', 'Item purchase cost'], ['inventory.unitCost', 'Inventory unit cost'], ['inventory.value', 'Inventory value'], ['reports.cogs', 'Cost of sales and margin'], ['people.salary', 'Employee salary'], ['people.bank', 'Employee bank details'], ['payroll.gross', 'Payroll gross'], ['payroll.net', 'Payroll net pay']];
const RESOURCE_LABELS = {companies: 'Company', branches: 'Branch / location', projects: 'Project', costCentres: 'Cost centre', warehouses: 'Warehouse', itemGroups: 'Item group', items: 'Item', customers: 'Customer', suppliers: 'Supplier', accounts: 'Ledger account', cashBank: 'Cash & bank sub-account', employees: 'Employee', departments: 'Department', posProfiles: 'POS profile', driveFolders: 'Drive folder'};
const TYPE_ORDER = ['companies', 'branches', 'projects', 'costCentres', 'warehouses', 'itemGroups', 'items', 'customers', 'suppliers', 'accounts', 'cashBank', 'employees', 'departments', 'posProfiles', 'driveFolders'];
let RES_USER = currentUser().id, EFF_USER = currentUser().id, ROLE_SEARCH = '', USER_SEARCH = '', RESULT = null;

const moduleTitle = (id) => (catalog.modules.find((m) => m.id === id) || {}).title || id;
function tabsFor() { return ''; }

function userScopeSummary(user) {
  const selectedTypes = TYPE_ORDER.filter((type) => scopeFor(user, type).mode === 'selected');
  if (!selectedTypes.length) return 'All eligible resources';
  return selectedTypes.slice(0, 3).map((type) => `${RESOURCE_LABELS[type]}: ${scopeFor(user, type).selected.length}`).join(' · ') + (selectedTypes.length > 3 ? ` · +${selectedTypes.length - 3}` : '');
}
function usersView() {
  const q = USER_SEARCH.toLowerCase();
  const rows = ACCESS_USERS.filter((u) => !q || [u.name, u.email, userRoleNames(u), u.job, u.status].join(' ').toLowerCase().includes(q));
  return `${tabsFor('people')}<div class="stats">
    <section class="stat"><span class="stat-label">Application users</span><strong class="value numeric">${ACCESS_USERS.length}</strong><small>${ACCESS_USERS.filter((u) => u.status === 'Active').length} active · ERP users are not employees</small></section>
    <section class="stat"><span class="stat-label">Protected owner</span><strong class="value">${ACCESS_USERS.filter((u) => u.status === 'Active' && u.roleIds.includes('owner')).length}</strong><small>Exactly one active principal</small></section>
    <section class="stat"><span class="stat-label">Custom roles</span><strong class="value numeric">${ACCESS_ROLES.filter((r) => !r.protected).length}</strong><small>Page/action grants and resource scope</small></section>
  </div>
  <section class="panel"><div class="panel-head"><h2>User register</h2><div class="related"><span class="badge">${rows.length} shown</span></div></div>
    <form class="filterbar" data-access-user-search><label>Search<input name="q" type="search" value="${e(USER_SEARCH)}" placeholder="Name, email, role or status"></label><button class="button" type="submit">Apply</button></form>
    <div class="table-scroll"><table class="users-register"><thead><tr><th>User</th><th>Email</th><th>Employee / job</th><th>Roles</th><th>Scope</th><th>MFA</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((u) => `<tr class="row-link" data-access-user-open="${e(u.id)}"><td>${e(u.name)}${u.roleIds.includes('owner') ? ' · protected' : ''}</td><td>${e(u.email)}</td><td>${e(u.employee || '—')}<small class="secondary">${e(u.job || 'No linked employee')}</small></td><td>${e(userRoleNames(u))}</td><td>${e(userScopeSummary(u))}</td><td>${u.mfa ? 'Enabled' : 'Not enrolled'}</td><td>${badge(u.status, u.status === 'Active' ? 'good' : 'warn')}</td><td><button type="button" class="text-button" data-access-effective="${e(u.id)}">Effective access</button></td></tr>`).join('') || '<tr><td colspan="8">No user matches.</td></tr>'}</tbody></table></div>
    <div class="table-footer">Users are application identities. Employees are HR records and do not automatically receive access. An invited user cannot act until activated.</div>
  </section>`;
}

function rolesView() {
  const q = ROLE_SEARCH.toLowerCase();
  const rows = ACCESS_ROLES.filter((r) => !q || [r.name, r.description].join(' ').toLowerCase().includes(q));
  return `${tabsFor('roles')}<section class="panel"><div class="panel-head"><h2>Role register</h2><div class="related"><span class="badge">${ACCESS_ROLES.length} roles</span></div></div>
    <form class="filterbar" data-access-role-search><label>Search<input name="q" type="search" value="${e(ROLE_SEARCH)}" placeholder="Role or description"></label><button class="button" type="submit">Apply</button></form>
    <div class="table-scroll"><table class="roles-register"><thead><tr><th>Role</th><th>Description</th><th class="numeric">Pages</th><th class="numeric">Users</th><th>Field restrictions</th><th>State</th></tr></thead><tbody>${rows.map((r) => { const pages = Object.values(r.grants || {}).reduce((n, pagesObj) => n + Object.keys(pagesObj).length, 0); return `<tr class="row-link" data-access-role-open="${e(r.id)}"><td>${e(r.name)}${r.protected ? ' · protected' : ''}</td><td>${e(r.description)}</td><td class="numeric">${r.protected ? 'All' : pages}</td><td class="numeric">${roleUsage(r.id)}</td><td>${r.fieldDenies?.length ? e(r.fieldDenies.join(', ')) : 'None'}</td><td>${badge(r.protected ? 'Protected definition' : 'Configurable', r.protected ? 'good' : '')}</td></tr>`; }).join('') || '<tr><td colspan="6">No role matches.</td></tr>'}</tbody></table></div>
    <div class="table-footer">A custom role name never confers protected owner authority. The role matrix grants page actions; resource scope and effective decisions are shown under Effective access.</div></section>`;
}

function resourceCard(type, user) {
  const mode = scopeFor(user, type);
  const options = resourceOptions(type);
  return `<section class="panel" data-resource-card="${type}"><div class="panel-head"><h2>${e(RESOURCE_LABELS[type])}</h2><div class="related">${badge(mode.mode === 'all' ? 'All eligible' : `${mode.selected.length} selected`, mode.mode === 'all' ? 'good' : 'warn')}</div></div>
    <div class="panel-body form-grid">
      <label>Policy<select data-resource-mode="${type}"><option value="all" ${mode.mode === 'all' ? 'selected' : ''}>All eligible resources</option><option value="selected" ${mode.mode === 'selected' ? 'selected' : ''}>Only selected resources</option></select></label>
      <label>Search resources<input type="search" data-resource-search="${type}" placeholder="Filter ${e(RESOURCE_LABELS[type].toLowerCase())}"></label>
    </div>
    <div class="panel-body resource-grid">${options.map((value) => { const checked = mode.mode === 'all' || mode.selected.map(String).includes(String(value)); return `<label class="check-inline" data-resource-option="${type}"><input type="checkbox" data-resource-value="${type}" value="${e(value)}" ${checked ? 'checked' : ''} ${mode.mode === 'all' ? 'disabled' : ''}> ${e(labelForResource(type, value))}</label>`; }).join('')}</div>
  </section>`;
}
function resourceView() {
  const user = userById(RES_USER) || currentUser();
  return `${tabsFor('resource-access')}<section class="panel"><div class="panel-head"><h2>Resource access</h2><div class="related">${badge('User-specific scope')}</div></div><form class="filterbar" data-access-resource-user><label>User<select name="user">${ACCESS_USERS.map((u) => `<option value="${e(u.id)}" ${u.id === user.id ? 'selected' : ''}>${e(u.name)} · ${e(userRoleNames(u))}</option>`).join('')}</select></label><button class="button" type="submit">Open scope</button></form>
    <div class="panel-body"><p class="form-note">An empty explicit selection means the user has no access to that resource. It is not the same as unrestricted access. Module access does not imply access to every record.</p></div></section>
    <form data-access-resource-form data-user="${e(user.id)}">${TYPE_ORDER.map((type) => resourceCard(type, user)).join('')}<div class="panel-body"><div class="related"><button class="button primary">Save resource scope</button><button type="reset" class="button">Reset changes</button></div><p class="form-note">Saved scope applies to navigation, record lists, forms, selectors, reports, exports, approvals and search results for this user.</p></div></form>`;
}

function authorityView() {
  const user = userById(RES_USER) || currentUser();
  return `${tabsFor('approval-authority')}<section class="panel"><div class="panel-head"><h2>Approval authority and limits</h2><div class="related">${badge('Configurable')}</div></div><form class="filterbar" data-access-resource-user><label>User<select name="user">${ACCESS_USERS.map((u) => `<option value="${e(u.id)}" ${u.id === user.id ? 'selected' : ''}>${e(u.name)} · ${e(userRoleNames(u))}</option>`).join('')}</select></label><button class="button" type="submit">Open limits</button></form>
    <form data-access-authority-form data-user="${e(user.id)}" class="panel-body form-grid">
      ${LIMIT_KEYS.map(([key, label]) => `<label>${e(label)}<input name="${key}" inputmode="decimal" value="${limitFor(key, user) === Infinity ? '' : e(limitFor(key, user))}" placeholder="Blank means unlimited"><small class="secondary">Configurable limit. Blank is unlimited; 0 denies the action.</small></label>`).join('')}
      <label>Currency<input value="PKR" readonly></label><label>Authority basis<select><option>Document gross amount</option><option>Net amount</option><option>Approval amount</option></select></label>
      <div class="wide"><div class="section-title">Approval responsibility</div><div class="form-grid"><label class="check-inline"><input type="checkbox" name="approvalQueue" checked> May receive assigned approval work</label><label class="check-inline"><input type="checkbox" name="selfApproval"> May approve own submission (policy controlled)</label><label class="check-inline"><input type="checkbox" name="multiStage"> Eligible for second-stage approval</label></div></div>
      <div class="related"><button class="button primary">Save authority</button></div>
      <p class="form-note">Limits distinguish preparation, submission, direct posting and approval. A legitimate amount above the limit is routed to an appropriately authorized approval policy rather than rejected by the whole business.</p>
    </form></section>`;
}

function effectiveView() {
  const user = userById(EFF_USER) || currentUser();
  const eff = effectiveAccess(user);
  const check = RESULT && RESULT.user === user.id ? RESULT : null;
  return `${tabsFor('effective-access')}<section class="panel"><div class="panel-head"><h2>Effective access</h2><div class="related">${badge(eff.modules.length + ' modules')}${badge(eff.pages.length + ' pages')}</div></div><form class="filterbar" data-access-effective-user><label>User<select name="user">${ACCESS_USERS.map((u) => `<option value="${e(u.id)}" ${u.id === user.id ? 'selected' : ''}>${e(u.name)} · ${e(u.status)}</option>`).join('')}</select></label><button class="button" type="submit">Review user</button></form>
    <div class="panel-body"><div class="record-summary"><div><small>User</small>${e(user.name)}</div><div><small>Roles</small>${e(userRoleNames(user))}</div><div><small>Status</small>${badge(user.status, user.status === 'Active' ? 'good' : 'warn')}</div><div><small>Company</small>${e(user.company)}</div><div><small>Branch</small>${e(user.branch)}</div><div><small>MFA</small>${user.mfa ? 'Enabled' : 'Not enrolled'}</div></div></div>
    <div class="panel-body"><div class="section-title">Module and page permissions</div><div class="table-scroll"><table><thead><tr><th>Module</th><th class="numeric">Visible pages</th><th>Restricted resources</th></tr></thead><tbody>${eff.modules.map((module) => { const restricted = TYPE_ORDER.filter((type) => eff.scope[type].mode === 'selected').map((type) => `${RESOURCE_LABELS[type]} (${eff.scope[type].selected.length})`); return `<tr><td>${e(moduleTitle(module))}</td><td class="numeric">${visiblePages(module, user).length}</td><td>${e(restricted.join(', ') || 'All eligible')}</td></tr>`; }).join('') || '<tr><td colspan="3">No module access.</td></tr>'}</tbody></table></div></div>
    <div class="panel-body"><div class="section-title">Resource scope</div><div class="silent-chips">${TYPE_ORDER.map((type) => `<span class="badge ${eff.scope[type].mode === 'all' ? 'good' : 'warn'}">${e(RESOURCE_LABELS[type])}: ${eff.scope[type].mode === 'all' ? 'All' : eff.scope[type].selected.length + ' selected'}</span>`).join('')}</div></div>
    <div class="two-column"><section class="panel"><div class="panel-head"><h2>Financial authority</h2></div><div class="panel-body">${LIMIT_KEYS.map(([key, label]) => `<div class="statement-line"><span>${e(label)}</span><strong>${plain(eff.limits[key])}</strong></div>`).join('')}</div></section><section class="panel"><div class="panel-head"><h2>Field restrictions</h2></div><div class="panel-body">${eff.fieldDenials.length ? eff.fieldDenials.map((key) => `<div class="statement-line"><span>${e((FIELD_KEYS.find(([k]) => k === key) || [key, key])[1])}</span>${badge('Denied', 'warn')}</div>`).join('') : '<p class="form-note">No field-level restriction applies.</p>'}<p class="form-note">Field restrictions must also apply to totals, exports, search previews and report drill-through.</p></div></section></div>
    <section class="panel"><div class="panel-head"><h2>Check a proposed operation</h2><span class="badge">Deterministic explanation</span></div><form data-access-check class="panel-body form-grid"><input type="hidden" name="user" value="${e(user.id)}"><label>Module<select name="module">${Object.keys(PAGE_MAP).filter((m) => PAGE_MAP[m].length).map((m) => `<option value="${e(m)}">${e(moduleTitle(m))}</option>`).join('')}</select></label><label>Page<select name="page">${(PAGE_MAP[Object.keys(PAGE_MAP)[0]] || []).map(([id, label]) => `<option value="${e(id)}">${e(label)}</option>`).join('')}</select></label><label>Action<select name="action">${Object.entries(ACTION_LABELS).map(([id, label]) => `<option value="${id}">${e(label)}</option>`).join('')}</select></label><label>Resource type<select name="resourceType"><option value="">No resource check</option>${TYPE_ORDER.map((type) => `<option value="${type}">${e(RESOURCE_LABELS[type])}</option>`).join('')}</select></label><label>Resource value<input name="resourceValue" placeholder="Code or name"></label><label>Amount<input name="amount" inputmode="decimal" placeholder="Only for a configured limit"></label><div class="related"><button class="button primary">Explain decision</button></div></form><div class="panel-body">${check ? `<div class="record-summary"><div><small>Decision</small>${badge(check.allowed ? 'Allowed' : 'Denied', check.allowed ? 'good' : 'warn')}</div><div><small>Reason</small>${e(check.reason)}</div><div><small>Resource</small>${e(check.resource || 'Not checked')}</div><div><small>Limit</small>${e(check.limit || 'No amount limit')}</div></div><p class="form-note">${e(check.backend)}</p>` : '<p class="form-note">Choose a user, module, page, action and optional resource or amount. The result shows why the configured simulation allows or denies the operation.</p>'}</div></section>
    <section class="panel"><div class="panel-head"><h2>Visible page actions</h2><span class="badge">${eff.pages.length} pages</span></div><div class="table-scroll"><table><thead><tr><th>Module</th><th>Page</th><th>Available actions</th></tr></thead><tbody>${eff.pages.slice(0, 80).map((p) => `<tr><td>${e(moduleTitle(p.module))}</td><td>${e(p.label)}</td><td>${pageActions(p.module, p.page).filter((a) => explain(user, p.module, p.page, a).allowed).map((a) => badge(ACTION_LABELS[a] || a)).join(' ')}</td></tr>`).join('') || '<tr><td colspan="3">No visible pages.</td></tr>'}</tbody></table></div><div class="table-footer">Showing ${Math.min(eff.pages.length, 80)} of ${eff.pages.length} visible pages. Effective access is a review, not a production security boundary.</div></section>`;
}

function administratorsView() {
  const canManage = adminCan('manageUsers') || adminCan('assignPermissions');
  return `${tabsFor('administrators')}<div class="callout"><strong>Administrative authority is separate.</strong> Ordinary roles do not grant access to this workspace. Only the protected owner or an explicitly delegated administrator may view or change it, and no one may exceed the authority delegated to them.</div>
  <section class="panel"><div class="panel-head"><h2>Administrative delegations</h2><span class="badge">${ADMIN_DELEGATIONS.length} records</span></div><div class="table-scroll"><table><thead><tr><th>User</th><th>Administrative capabilities</th><th>Granted by</th><th>Granted</th><th>Reason</th></tr></thead><tbody>${ADMIN_DELEGATIONS.map((d) => { const u = userById(d.userId); return `<tr><td>${e(u ? u.name : d.userId)}${u?.roleIds?.includes('owner') ? ' ' + badge('Protected owner', 'good') : ''}</td><td>${d.capabilities.includes('*') ? badge('All') : d.capabilities.map((c) => badge(ADMIN_CAPABILITIES.find(([id]) => id === c)?.[1] || c)).join(' ')}</td><td>${e(d.grantedBy)}</td><td>${e(d.grantedAt)}</td><td class="secondary">${e(d.reason || '—')}</td></tr>`; }).join('')}</tbody></table></div><div class="table-footer">Delegated administrators cannot obtain the protected owner definition, elevate their own authority or modify protected owner-level controls.</div></section>
  ${canManage ? `<section class="panel"><div class="panel-head"><h2>Delegate access administration</h2><span class="badge">Within this module</span></div><form data-admin-delegation-form class="panel-body form-grid"><label>User<select name="userId">${ACCESS_USERS.filter((u) => !u.roleIds.includes('owner')).map((u) => `<option value="${e(u.id)}">${e(u.name)} · ${e(userRoleNames(u))}</option>`).join('')}</select></label><div class="wide"><div class="section-title">Capabilities</div><div class="form-grid">${ADMIN_CAPABILITIES.map(([id, label]) => `<label class="check-inline"><input type="checkbox" name="capability" value="${id}"> ${e(label)}</label>`).join('')}</div></div><label class="wide">Reason<input name="reason" maxlength="160" required placeholder="Why this administrative authority is required"></label><div class="related"><button class="button primary">Save delegation</button></div><p class="form-note wide">The effective date, previous authority and actor are retained. Delegation does not grant ordinary business-record access and does not override explicit denial.</p></form></section>` : ''}
  <section class="panel"><div class="panel-head"><h2>Administrative delegation history</h2><span class="badge">${ADMIN_HISTORY.length} entries</span></div><div class="table-scroll"><table><thead><tr><th>When</th><th>Actor</th><th>Target</th><th>Change</th></tr></thead><tbody>${ADMIN_HISTORY.slice().reverse().map((h) => `<tr><td>${e(h.at)}</td><td>${e(h.actor)}</td><td>${e(h.target)}</td><td>${e(h.detail)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function historyView() {
  return `${tabsFor('access-history')}<section class="panel"><div class="panel-head"><h2>Access history</h2><div class="related">${badge(ACCESS_HISTORY.length + ' entries')}</div></div><div class="table-scroll"><table><thead><tr><th>When</th><th>Actor</th><th>Target</th><th>Change</th><th>Detail</th></tr></thead><tbody>${ACCESS_HISTORY.slice().reverse().map((h) => `<tr><td>${e(h.at)}</td><td>${e(h.actor)}</td><td>${e(h.target)}</td><td>${e(h.kind)}</td><td>${e(h.detail)}</td></tr>`).join('') || '<tr><td colspan="5">No access changes recorded.</td></tr>'}</tbody></table></div><div class="table-footer">Permission, role, user, resource and authority changes are retained. A real system also records before/after values and the authentication context.</div></section>`;
}

export function view(tab = 'users') {
  if (tab === 'roles') return rolesView();
  if (tab === 'resource-access') return resourceView();
  if (tab === 'approval-authority') return authorityView();
  if (tab === 'effective-access') return effectiveView();
  if (tab === 'access-history') return historyView();
  if (tab === 'administrators') return administratorsView();
  return usersView();
}

function userEditor(code) {
  const user = code ? userById(code) : null;
  const isOwner = Boolean(user && user.roleIds.includes('owner'));
  const selectedRoles = user ? user.roleIds : ['bookkeeper'];
  return `<section class="panel"><div class="panel-head"><h2>${user ? e(user.name) : 'New user'}</h2><div class="related">${badge(user ? user.status : 'Invite')}</div></div><form data-access-user-form class="panel-body form-grid"><input type="hidden" name="editingId" value="${e(user ? user.id : '')}"><label>Name<input name="name" required value="${e(user ? user.name : '')}"></label><label>Email<input name="email" type="email" required value="${e(user ? user.email : '')}"></label><label>Linked employee<select name="employee"><option value="">No employee link</option>${['EMP-001', 'EMP-002', 'EMP-003', 'EMP-004', 'EMP-005', 'EMP-006'].map((code) => `<option value="${code}" ${user && user.employee === code ? 'selected' : ''}>${code}</option>`).join('')}</select></label><label>Job title<input name="job" value="${e(user ? user.job : '')}"></label><label>Status<select name="status"><option ${!user || (user && user.status === 'Invited') ? 'selected' : ''}>Invited</option><option ${user && user.status === 'Active' ? 'selected' : ''}>Active</option><option ${user && user.status === 'Suspended' ? 'selected' : ''}>Suspended</option></select></label><label>Branch<input name="branch" value="${e(user ? user.branch : 'HQ')}"></label><div class="wide"><div class="section-title">Roles</div>${isOwner ? '<input type="hidden" name="roleIds" value="owner">' : ''}<div class="form-grid">${ACCESS_ROLES.map((r) => `<label class="check-inline"><input type="checkbox" name="roleIds" value="${e(r.id)}" ${selectedRoles.includes(r.id) ? 'checked' : ''} ${isOwner && r.protected ? 'checked disabled' : ''}> ${e(r.name)}${r.protected ? ' · protected' : ''}</label>`).join('')}</div><p class="form-note">Multiple roles combine grants. The protected owner role cannot be acquired by naming a custom role Owner or Administrator.</p></div><div class="wide"><div class="section-title">Personal field restrictions</div><div class="form-grid">${FIELD_KEYS.map(([key, label]) => `<label class="check-inline"><input type="checkbox" name="fieldDenies" value="${e(key)}" ${user && user.fieldDenies?.includes(key) ? 'checked' : ''}> Deny ${e(label)}</label>`).join('')}</div></div><div class="related"><button class="button primary">Save user</button><button type="button" class="button" data-access-cancel="people">Cancel</button></div><p class="form-note">Saving keeps the user open. Resource scopes, financial authority, approvals and field restrictions are configured in the other People &amp; Access destinations.</p></form></section>`;
}

function roleEditor(code) {
  const role = code ? roleById(code) : null;
  const matrix = roleMatrix();
  const modules = [...new Set(matrix.map((m) => m.module))];
  const has = (module, page, action) => Boolean(role && (role.grants?.[module]?.[page] || []).includes(action));
  return `<section class="panel"><div class="panel-head"><h2>${role ? e(role.name) : 'New role'}</h2><div class="related">${role && role.protected ? badge('Protected owner definition', 'good') : badge('Custom role')}</div></div><form data-access-role-form class="panel-body"><input type="hidden" name="editingId" value="${e(role ? role.id : '')}"><div class="form-grid"><label>Role name<input name="name" required maxlength="50" value="${e(role ? role.name : '')}" ${role && role.protected ? 'disabled' : ''}></label><label class="wide">Description<input name="description" maxlength="140" value="${e(role ? role.description : '')}" ${role && role.protected ? 'disabled' : ''}></label></div>
    <div class="section-title">Page and action matrix</div><p class="form-note">Populate from the registered pages. Actions not supported by a page are not shown. Module toggles are convenience controls; the individual grants are what is saved.</p>
    <div class="related"><button type="button" class="button" data-role-grant="view">Grant view on all pages</button><button type="button" class="button" data-role-clear>Clear all grants</button></div>
    ${modules.map((module) => { const rows = matrix.filter((m) => m.module === module); return `<details class="review-controls role-module" data-role-module="${e(module)}"><summary>${e(moduleTitle(module))} · ${rows.length} pages</summary><div class="table-scroll"><table class="access-matrix"><thead><tr><th>Page</th>${ACTIONS.map((a) => `<th>${e(ACTION_LABELS[a])}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><td>${e(r.label)}</td>${ACTIONS.map((a) => `<td>${r.actions.includes(a) ? `<input type="checkbox" name="grant" value="${e(module)}|${e(r.page)}|${a}" data-role-action="${e(module)}" ${has(module, r.page, a) ? 'checked' : ''} ${role && role.protected ? 'disabled' : ''} aria-label="${e(r.label + ' ' + ACTION_LABELS[a])}">` : '<span class="muted">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`; }).join('')}
    <div class="section-title">Field restrictions</div><div class="form-grid">${FIELD_KEYS.map(([key, label]) => `<label class="check-inline"><input type="checkbox" name="fieldDenies" value="${e(key)}" ${role && role.fieldDenies?.includes(key) ? 'checked' : ''} ${role && role.protected ? 'disabled' : ''}> Deny ${e(label)}</label>`).join('')}</div>
    <div class="section-title">Role default limits</div><div class="form-grid">${LIMIT_KEYS.map(([key, label]) => `<label>${e(label)}<input name="limit_${key}" inputmode="decimal" value="${role && role.limits?.[key] !== undefined && role.limits?.[key] !== null ? e(role.limits[key]) : ''}" placeholder="Blank means unlimited" ${role && role.protected ? 'disabled' : ''}></label>`).join('')}</div>
    <div class="related"><button class="button primary" ${role && role.protected ? 'disabled' : ''}>${role ? 'Save role' : 'Create role'}</button><button type="button" class="button" data-access-cancel="roles">Cancel</button></div><p class="form-note">Users may have additional resource scope and personal limits. Explicit denial overrides granted roles; the protected owner cannot be denied or edited.</p></form></section>`;
}

export function editor(kind, code) {
  if (kind === 'role') return roleEditor(code);
  return userEditor(code);
}

export function bind(render, notify, navigate) {
  document.querySelector('[data-admin-delegation-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const form = ev.target; if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form)); const caps = [...form.querySelectorAll('input[name=capability]:checked')].map((x) => x.value);
    try { delegateAdmin({userId: v.userId, capabilities: caps, reason: v.reason}); globalThis.__SAVEN_AUDIT__?.({module: 'access', record: v.userId, action: 'Administrative delegation changed', category: 'Access', reason: v.reason}); notify('Administrative delegation saved and retained.'); render(); } catch (error) { notify(error.message); }
  });
  document.querySelectorAll('[data-access-user-search]').forEach((form) => form.addEventListener('submit', (ev) => { ev.preventDefault(); USER_SEARCH = Object.fromEntries(new FormData(form)).q || ''; render(); }));
  document.querySelectorAll('[data-access-role-search]').forEach((form) => form.addEventListener('submit', (ev) => { ev.preventDefault(); ROLE_SEARCH = Object.fromEntries(new FormData(form)).q || ''; render(); }));
  document.querySelectorAll('[data-access-new-user]').forEach((b) => b.addEventListener('click', () => navigate({module: 'access', tab: 'users', mode: 'editor', form: 'user', code: ''})));
  document.querySelectorAll('[data-access-new-role]').forEach((b) => b.addEventListener('click', () => navigate({module: 'access', tab: 'roles', mode: 'editor', form: 'role', code: ''})));
  document.querySelectorAll('[data-access-user-open]').forEach((tr) => tr.addEventListener('click', () => navigate({module: 'access', tab: 'users', mode: 'editor', form: 'user', code: tr.dataset.accessUserOpen})));
  document.querySelectorAll('[data-access-role-open]').forEach((tr) => tr.addEventListener('click', () => navigate({module: 'access', tab: 'roles', mode: 'editor', form: 'role', code: tr.dataset.accessRoleOpen})));
  document.querySelectorAll('[data-access-effective]').forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); EFF_USER = b.dataset.accessEffective; RESULT = null; navigate({module: 'access', tab: 'effective-access'}); }));
  document.querySelectorAll('[data-access-resource-user], [data-access-effective-user]').forEach((form) => form.addEventListener('submit', (ev) => { ev.preventDefault(); const v = Object.fromEntries(new FormData(form)); RES_USER = v.user; EFF_USER = v.user; render(); }));
  document.querySelectorAll('[data-access-authority-form]').forEach((form) => form.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!form.reportValidity()) return;
    const user = userById(form.dataset.user); if (!user) return;
    const v = Object.fromEntries(new FormData(form));
    user.limits = Object.fromEntries(LIMIT_KEYS.map(([key]) => [key, v[key] === '' ? null : Number(v[key])]).filter(([, value]) => value !== null));
    recordAccessChange({target: user.name, kind: 'Financial authority', detail: 'Preparation, submission, posting, approval, discount or refund limits updated.'});
    notify('Authority limits saved for ' + user.name + '. Historical posted documents are unchanged.');
    render();
  }));
  document.querySelectorAll('[data-resource-mode]').forEach((select) => select.addEventListener('change', () => { const type = select.dataset.resourceMode; const card = select.closest('[data-resource-card]'); if (!card) return; card.querySelectorAll('[data-resource-value="' + type + '"]').forEach((box) => { box.disabled = select.value === 'all'; if (select.value === 'all') box.checked = true; }); }));
  document.querySelectorAll('[data-resource-search]').forEach((input) => input.addEventListener('input', () => { const type = input.dataset.resourceSearch; const term = input.value.toLowerCase(); document.querySelectorAll('[data-resource-option="' + type + '"]').forEach((label) => { label.hidden = term && !label.textContent.toLowerCase().includes(term); }); }));
  document.querySelectorAll('[data-access-resource-form]').forEach((form) => form.addEventListener('submit', (ev) => {
    ev.preventDefault(); const user = userById(form.dataset.user); if (!user) return;
    try {
      const scope = {};
      for (const type of TYPE_ORDER) {
        const mode = form.querySelector('[data-resource-mode="' + type + '"]')?.value || 'all';
        const values = [...form.querySelectorAll('[data-resource-value="' + type + '"]:checked')].map((box) => box.value);
        scope[type] = {mode, selected: mode === 'all' ? [] : values};
      }
      user.scope = scope;
      recordAccessChange({target: user.name, kind: 'Resource scope', detail: 'Resource policies updated. Empty selected scopes deny access; they are not treated as unrestricted.'});
      notify('Resource scope saved for ' + user.name + '. Record lists, selectors and exports now use the configured scope.');
      render();
    } catch (error) { notify(error.message); }
  }));
  const check = document.querySelector('[data-access-check]');
  if (check) {
    const moduleSelect = check.querySelector('[name=module]');
    const pageSelect = check.querySelector('[name=page]');
    const fillPages = () => { pageSelect.innerHTML = (PAGE_MAP[moduleSelect.value] || []).map(([id, label]) => `<option value="${e(id)}">${e(label)}</option>`).join(''); };
    moduleSelect.addEventListener('change', fillPages);
    check.addEventListener('submit', (ev) => {
      ev.preventDefault(); const v = Object.fromEntries(new FormData(check)); const user = userById(v.user); EFF_USER = v.user;
      const decision = explain(user, v.module, v.page, v.action);
      let resource = null, limit = null;
      if (v.resourceType) { const allowed = resourceAllowed(v.resourceType, v.resourceValue || '', user); resource = `${RESOURCE_LABELS[v.resourceType]} ${v.resourceValue || '(blank)'}: ${allowed ? 'permitted' : 'outside scope'}`; if (!allowed) decision.allowed = false, decision.reason = 'Resource is outside the configured scope.'; }
      if (v.amount) { const actionLimit = v.action === 'approve' ? 'approve' : v.action === 'submit' ? 'submit' : 'post'; limit = `${ACTION_LABELS[v.action]} limit ${plain(limitFor(actionLimit, user))}`; if (Number(v.amount) > limitFor(actionLimit, user)) { decision.allowed = false; decision.reason = 'Amount exceeds the configured ' + ACTION_LABELS[v.action].toLowerCase() + ' limit; route it to an authorized approval.'; } }
      RESULT = {user: user.id, allowed: decision.allowed, reason: decision.reason, resource, limit, backend: 'The server must independently re-evaluate identity, membership, entitlement, resource scope, limits, approvals and period locks before executing any command.'};
      render();
    });
  }
  document.querySelectorAll('[data-access-user-form]').forEach((form) => form.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!form.reportValidity()) return;
    try {
      const v = Object.fromEntries(new FormData(form));
      const roleIds = [...form.querySelectorAll('input[name=roleIds]:checked')].map((b) => b.value);
      const fieldDenies = [...form.querySelectorAll('input[name=fieldDenies]:checked')].map((b) => b.value);
      if (!roleIds.length) { notify('Choose at least one role.'); return; }
      const user = saveUser({id: v.editingId || '', name: v.name, email: v.email, employee: v.employee, job: v.job, roleIds, status: v.status || 'Invited', branch: v.branch, fieldDenies});
      notify('User saved. Effective access and all dependent selectors now reflect the change.');
      navigate({module: 'access', tab: 'users', mode: 'editor', form: 'user', code: user.id});
    } catch (error) { notify(error.message); }
  }));
  document.querySelectorAll('[data-access-role-form]').forEach((form) => form.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!form.reportValidity()) return;
    try {
      const v = Object.fromEntries(new FormData(form));
      const grants = {};
      [...form.querySelectorAll('input[name=grant]:checked')].forEach((box) => { const [module, page, action] = box.value.split('|'); grants[module] = grants[module] || {}; grants[module][page] = grants[module][page] || []; grants[module][page].push(action); });
      const fieldDenies = [...form.querySelectorAll('input[name=fieldDenies]:checked')].map((b) => b.value);
      const limits = {};
      for (const [key] of LIMIT_KEYS) { const value = v['limit_' + key]; if (value !== '' && value !== undefined) limits[key] = Number(value); }
      const role = saveRole({id: v.editingId || '', name: v.name, description: v.description, grants, fieldDenies, limits});
      notify('Role saved. The role matrix and every affected user decision were recalculated.');
      navigate({module: 'access', tab: 'roles', mode: 'editor', form: 'role', code: role.id});
    } catch (error) { notify(error.message); }
  }));
  document.querySelectorAll('[data-role-grant]').forEach((b) => b.addEventListener('click', () => { const action = b.dataset.roleGrant; document.querySelectorAll('input[name=grant]').forEach((box) => { if (box.value.endsWith('|' + action)) box.checked = true; }); }));
  document.querySelectorAll('[data-role-clear]').forEach((b) => b.addEventListener('click', () => { document.querySelectorAll('input[name=grant]').forEach((box) => { box.checked = false; }); }));
  document.querySelectorAll('[data-access-cancel]').forEach((b) => b.addEventListener('click', () => navigate({module: 'access', tab: b.dataset.accessCancel === 'people' ? 'users' : b.dataset.accessCancel})));
}
