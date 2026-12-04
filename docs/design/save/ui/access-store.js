// Simulated identity, role, resource-scope and authority model.
// This is a browser-session demonstration of intended access behaviour. The
// backend must re-evaluate every decision server-side; hiding a control is not
// authorization.
import {PAGE_MAP} from './pages-map.js';
import {moduleEnabled, pageEnabled} from './capabilities-store.js';
import {PARTIES, ITEMS, ITEM_GROUPS, PROJECTS, COST_CENTRES, CASH_BANK, LOCATIONS} from './accounting-model.js';
import {WAREHOUSES} from './ops-model.js';
import {EMPLOYEES, DEPARTMENTS} from './hrm.js';
import {registerArray, registerObject, runTransaction} from './transaction.js';

const BUILT = (module, pageId) => (PAGE_MAP[module] || []).some(([id, , , state]) => id === pageId && state === 'built');
const PRIMARY_PAGES = {inventory: new Set(['items', 'entries', 'balances', 'movements', 'batches'])};
const ACTIONS = ['view', 'create', 'edit', 'submit', 'approve', 'cancel', 'delete', 'export'];
const APPROVE_PAGES = new Set(['accounting:journals', 'accounting:payments', 'accounting:close', 'sales:invoices', 'purchases:bills', 'tax:entries', 'tax:adjustments', 'people:payroll', 'people:commissions', 'people:leave', 'assets:depreciation', 'inventory:adjustments', 'settings:periods', 'approvals:pending']);
const NO_CREATE = new Set(['overview:overview', 'overview:standard', 'overview:mine', 'overview:designer', 'accounting:dashboard', 'accounting:ledger', 'sales:dashboard', 'purchases:dashboard', 'inventory:dashboard', 'inventory:balances', 'inventory:reorder', 'inventory:reports', 'manufacturing:dashboard', 'pos:dashboard', 'assets:dashboard', 'people:dashboard', 'tax:parties', 'tax:entries', 'reports:ageing', 'reports:trial', 'reports:profit', 'reports:position', 'reports:cashflow', 'reports:equity', 'reports:revenue', 'reports:library', 'approvals:pending', 'approvals:mine', 'approvals:returned', 'approvals:rejected', 'approvals:completed', 'approvals:policy', 'import:history', 'import:opening', 'import:templates', 'import:validation', 'drive:dashboard', 'drive:quotas', 'drive:retention', 'settings:company', 'settings:accounting', 'settings:inventory', 'settings:manufacturing', 'settings:people', 'settings:roles', 'settings:periods', 'settings:forms', 'settings:views', 'settings:print', 'settings:resource-access', 'settings:approval-authority', 'settings:effective-access', 'settings:access-history']);

export function pageActions(module, page) {
  if (!BUILT(module, page)) return [];
  const key = module + ':' + page;
  if (module === 'integrations') { if (page === 'overview') return ['view', 'configure', 'export']; if (page === 'exceptions') return ['view', 'transmit', 'reconcile', 'export']; if (page === 'reconciliation') return ['view', 'reconcile', 'export']; if (page.endsWith('-register')) return ['view', 'transmit', 'print', 'export']; return ['view', 'configure', 'transmit', 'print', 'export']; }
  if (module === 'reports' || module === 'finance' || module === 'projects' || module === 'crm') return ['view', 'export'];
  if (module === 'approvals') return ['view', 'approve', 'export'];
  if (module === 'settings') return page === 'people' || page === 'roles' || page === 'resource-access' || page === 'approval-authority' || page === 'effective-access' || page === 'access-history' ? ['view', 'edit', 'export'] : ['view', 'edit', 'export'];
  if (module === 'import') return page === 'new' ? ['view', 'create', 'edit', 'export'] : ['view', 'export'];
  if (module === 'home' || page === 'dashboard') return ['view', 'export'];
  const list = ['view', 'export'];
  if (!NO_CREATE.has(key)) list.push('create', 'edit');
  if (['accounting', 'sales', 'purchases', 'tax', 'inventory', 'manufacturing', 'assets', 'people', 'pos', 'drive'].includes(module) && page !== 'dashboard') list.push('submit', 'cancel', 'delete');
  if (APPROVE_PAGES.has(key)) list.push('approve');
  return [...new Set(list)];
}

const allScope = () => ({mode: 'all', selected: []});
const selected = (...values) => ({mode: 'selected', selected: values});
const scope = (overrides = {}) => Object.fromEntries(['companies', 'branches', 'projects', 'costCentres', 'warehouses', 'itemGroups', 'items', 'customers', 'suppliers', 'accounts', 'cashBank', 'employees', 'departments', 'posProfiles', 'driveFolders'].map((type) => [type, overrides[type] || allScope()]));

const grantsFor = (allowed) => {
  const out = {};
  for (const [module, pages] of Object.entries(PAGE_MAP)) {
    for (const [page, , , state] of pages) {
      if (state !== 'built') continue;
      const actions = pageActions(module, page).filter((action) => allowed(module, page, action));
      if (!actions.length) continue;
      out[module] = out[module] || {};
      out[module][page] = actions;
    }
  }
  return out;
};
const allActions = () => true;
const viewOnly = (module, page, action) => action === 'view' || action === 'export';
const operational = (module, page, action) => action !== 'approve';
const roleGrants = (modules, actions = operational, pages = null) => grantsFor((module, page, action) => modules.includes(module) && (!pages || pages.includes(module + ':' + page)) && actions(module, page, action));

export const ACCESS_ROLES = [
  {id: 'owner', name: 'Business owner', description: 'Protected ultimate-owner definition. Exactly one active holder.', protected: true, grants: grantsFor(allActions), fieldDenies: [], limits: {}, resourceScopes: {}},
  {id: 'accountant', name: 'Accountant', description: 'Accounting, tax, buying/selling, assets and reports; approval authority within configured limits.', protected: false, grants: roleGrants(['overview', 'accounting', 'sales', 'purchases', 'tax', 'assets', 'inventory', 'import', 'drive', 'reports', 'approvals', 'integrations'], (m, p, a) => a !== 'approve' || ['approvals', 'sales', 'purchases', 'accounting', 'tax'].includes(m)), fieldDenies: ['people.salary', 'people.bank'], limits: {submit: null, post: null, approve: 1000000}, resourceScopes: {}},
  {id: 'bookkeeper', name: 'Bookkeeper', description: 'Prepares and submits routine documents; approval and deletion remain restricted.', protected: false, grants: roleGrants(['overview', 'accounting', 'sales', 'purchases', 'inventory', 'reports', 'import', 'integrations'], (m, p, a) => m === 'integrations' ? ['view', 'transmit', 'print', 'export'].includes(a) : ['view', 'create', 'edit', 'submit', 'export'].includes(a)), fieldDenies: ['people.salary', 'people.bank', 'reports.cogs'], limits: {submit: 250000, approve: 0}, resourceScopes: {}},
  {id: 'cashier', name: 'Cashier', description: 'POS checkout, returns, receipts and assigned cash profile only.', protected: false, grants: roleGrants(['overview', 'pos', 'sales', 'integrations'], (m, p, a) => m === 'integrations' ? ['view', 'transmit', 'print'].includes(a) : p === 'invoices' ? (a === 'view' || a === 'export') : a !== 'approve', ['overview:overview', 'overview:standard', 'overview:mine', 'overview:designer', 'pos:checkout', 'pos:returns', 'pos:transactions', 'pos:receipt', 'pos:tills', 'pos:counts', 'sales:invoices', 'integrations:fbr-register', 'integrations:pra-register']), fieldDenies: ['items.purchasePrice', 'inventory.unitCost', 'inventory.value', 'reports.cogs', 'people.salary'], limits: {discountPercent: 10, posRefund: 5000}, resourceScopes: {}},
  {id: 'storekeeper', name: 'Storekeeper', description: 'Stock operations in assigned warehouses and items; cost visibility is restricted.', protected: false, grants: roleGrants(['overview', 'inventory', 'manufacturing', 'purchases', 'reports'], (m, p, a) => p === 'items' || p === 'balances' ? (a === 'view' || a === 'export') : a !== 'approve', ['overview:overview', 'overview:standard', 'overview:mine', 'overview:designer', 'inventory:items', 'inventory:warehouses', 'inventory:balances', 'inventory:movements', 'inventory:batches', 'inventory:receipts', 'inventory:delivery', 'inventory:transfers', 'inventory:counts', 'inventory:adjustments', 'inventory:reorder', 'manufacturing:production', 'manufacturing:orders', 'purchases:receipts', 'reports:trial']), fieldDenies: ['inventory.unitCost', 'inventory.value', 'items.purchasePrice', 'reports.cogs'], limits: {}, resourceScopes: {}},
  {id: 'salesperson', name: 'Salesperson', description: 'Assigned customers and projects; quotation/order authoring but invoice posting is not granted.', protected: false, grants: roleGrants(['overview', 'sales', 'reports'], (m, p, a) => p === 'invoices' ? (a === 'view' || a === 'export') : a !== 'approve', ['overview:overview', 'overview:standard', 'overview:mine', 'overview:designer', 'sales:dashboard', 'sales:quotations', 'sales:orders', 'sales:invoices', 'sales:parties', 'reports:revenue', 'reports:ageing']), fieldDenies: ['items.purchasePrice', 'inventory.unitCost', 'inventory.value', 'people.salary', 'reports.cogs'], limits: {submit: 100000}, resourceScopes: {}},
  {id: 'attendance', name: 'Attendance officer', description: 'Attendance, calendars and leave for assigned departments; payroll and salary fields are denied.', protected: false, grants: roleGrants(['overview', 'people'], (m, p, a) => p === 'employees' ? (a === 'view' || a === 'export') : a !== 'approve', ['people:dashboard', 'people:employees', 'people:attendance', 'people:calendars', 'people:leave']), fieldDenies: ['people.salary', 'people.bank', 'payroll.net', 'payroll.gross'], limits: {}, resourceScopes: {}},
  {id: 'manager', name: 'Approving manager', description: 'Reviews assigned documents within configured approval limits.', protected: false, grants: roleGrants(['overview', 'approvals', 'sales', 'purchases', 'accounting', 'reports', 'assets'], (m, p, a) => ['view', 'approve', 'export'].includes(a)), fieldDenies: ['people.salary'], limits: {approve: 500000, submit: 100000}, resourceScopes: {}},
  {id: 'auditor', name: 'Auditor', description: 'Read-only access with separately configurable export permission.', protected: false, grants: roleGrants(['overview', 'accounting', 'sales', 'purchases', 'tax', 'inventory', 'assets', 'people', 'reports', 'drive', 'import', 'approvals', 'integrations'], (m, p, a) => a === 'view' || a === 'export'), fieldDenies: [], limits: {}, resourceScopes: {}},
];
registerArray(ACCESS_ROLES, 'access-roles');

export const ACCESS_USERS = [
  {id: 'u-owner', name: 'A. Rehman', email: 'owner@northstar.pk', employee: 'EMP-001', job: 'Business owner', roleIds: ['owner'], status: 'Active', company: 'Northstar Trading', branch: 'HQ', scope: scope(), limits: {}, fieldDenies: [], denies: {}, mfa: true},
  {id: 'u-accountant', name: 'S. Iqbal', email: 's.iqbal@northstar.pk', employee: 'EMP-001', job: 'Accountant', roleIds: ['accountant'], status: 'Active', company: 'Northstar Trading', branch: 'HQ', scope: scope({projects: selected('PRJ-MERIDIAN', 'PRJ-FALCON'), cashBank: selected('CB-0001'), branches: selected('HQ', 'WH-KHI')}), limits: {approve: 750000}, fieldDenies: [], denies: {}, mfa: true},
  {id: 'u-bookkeeper', name: 'N. Farooq', email: 'n.farooq@northstar.pk', employee: 'EMP-001', job: 'Bookkeeper', roleIds: ['bookkeeper'], status: 'Active', company: 'Northstar Trading', branch: 'HQ', scope: scope(), limits: {}, fieldDenies: [], denies: {}, mfa: false},
  {id: 'u-cashier', name: 'A. Khan', email: 'a.khan@northstar.pk', employee: 'EMP-002', job: 'Cashier', roleIds: ['cashier'], status: 'Active', company: 'Northstar Trading', branch: 'OUT-KHI-01', scope: scope({branches: selected('OUT-KHI-01'), warehouses: selected('WH-OUT'), posProfiles: selected('POS-01'), cashBank: selected('CB-0003'), customers: allScope()}), limits: {discountPercent: 10, posRefund: 5000}, fieldDenies: [], denies: {}, mfa: false},
  {id: 'u-storekeeper', name: 'S. Ali', email: 's.ali@northstar.pk', employee: 'EMP-002', job: 'Storekeeper', roleIds: ['storekeeper'], status: 'Active', company: 'Northstar Trading', branch: 'WH-KHI', scope: scope({branches: selected('WH-KHI'), warehouses: selected('WH-KHI'), items: selected('ITM-INK', 'ITM-PACK'), itemGroups: selected('Printing', 'Packaging')}), limits: {}, fieldDenies: [], denies: {}, mfa: false},
  {id: 'u-salesperson', name: 'M. Sana', email: 'm.sana@northstar.pk', employee: 'EMP-003', job: 'Salesperson', roleIds: ['salesperson'], status: 'Active', company: 'Northstar Trading', branch: 'HQ', scope: scope({customers: selected('CUS-101', 'CUS-102', 'CUS-103', 'CUS-104', 'CUS-105'), projects: selected('PRJ-MERIDIAN'), branches: selected('HQ', 'OUT-KHI-01')}), limits: {submit: 100000}, fieldDenies: [], denies: {}, mfa: false},
  {id: 'u-attendance', name: 'H. Qureshi', email: 'h.qureshi@northstar.pk', employee: 'EMP-005', job: 'Attendance officer', roleIds: ['attendance'], status: 'Active', company: 'Northstar Trading', branch: 'HQ', scope: scope({departments: selected('Finance', 'Operations')}), limits: {}, fieldDenies: [], denies: {}, mfa: false},
  {id: 'u-manager', name: 'F. Manager', email: 'manager@northstar.pk', employee: 'EMP-001', job: 'Approving manager', roleIds: ['manager'], status: 'Active', company: 'Northstar Trading', branch: 'HQ', scope: scope({projects: selected('PRJ-MERIDIAN'), branches: selected('HQ', 'WH-KHI')}), limits: {approve: 500000}, fieldDenies: [], denies: {}, mfa: true},
  {id: 'u-auditor', name: 'R. Auditor', email: 'auditor@northstar.pk', employee: '', job: 'External auditor', roleIds: ['auditor'], status: 'Active', company: 'Northstar Trading', branch: 'HQ', scope: scope(), limits: {}, fieldDenies: [], denies: {}, mfa: true},
  {id: 'u-invited', name: 'New invitee', email: 'invitee@northstar.pk', employee: '', job: '', roleIds: ['bookkeeper'], status: 'Invited', company: 'Northstar Trading', branch: 'HQ', scope: scope(), limits: {}, fieldDenies: [], denies: {}, mfa: false},
];
registerArray(ACCESS_USERS, 'access-users');

export const CURRENT = {userId: 'u-owner'};
registerObject(CURRENT, 'access-current-user');
export const AUTH_DENIALS = [];
let AUTH_DENIAL_SEQ = 0;
export class AuthorizationError extends Error {
  constructor(decision) {
    super(decision.reason || 'The operation is not authorized.');
    this.name = 'AuthorizationError';
    this.code = 'AUTHORIZATION_DENIED';
    this.decision = decision;
  }
}
function pushDenial(decision) {
  AUTH_DENIALS.push({id: 'DEN-' + String(++AUTH_DENIAL_SEQ).padStart(5, '0'), at: '2026-11-30 ' + new Date().toISOString().slice(11, 19), user: decision.user?.id || '', actor: decision.user?.name || '', module: decision.module, page: decision.page, action: decision.action, resource: decision.resource || null, reason: decision.reason, state: decision.state || ''});
  return decision;
}
export function authorize({module, page, action = 'view', user = currentUser(), resource = null, fields = [], amount = null, limitAction = 'submit', state = ''} = {}) {
  const base = {user, module, page, action, resource, state};
  if (!user || user.status !== 'Active') return pushDenial({...base, allowed: false, reason: 'The identity is not an active user.'});
  if (!module || !page || !action) return pushDenial({...base, allowed: false, reason: 'The operation is missing its module, page or action.'});
  if (!moduleEnabled(module)) return pushDenial({...base, allowed: false, reason: `The ${module} capability is not enabled for this business.`});
  if (!pageEnabled(module, page)) return pushDenial({...base, allowed: false, reason: `The ${module}/${page} page is not enabled for this business.`});
  const decision = explain(user, module, page, action);
  if (!decision.allowed) return pushDenial({...base, allowed: false, reason: decision.reason});
  const resources = Array.isArray(resource) ? resource : resource ? [resource] : [];
  for (const entry of resources) {
    if (!entry || !entry.type) continue;
    const values = Array.isArray(entry.value) ? entry.value : [entry.value];
    for (const value of values) {
      if (value === undefined || value === null || value === '') continue;
      if (!resourceAllowed(entry.type, value, user)) return pushDenial({...base, allowed: false, reason: `${value} is outside the ${entry.type} resource scope.`});
    }
  }
  for (const field of fields || []) {
    if (field && !canField(field, user)) return pushDenial({...base, allowed: false, reason: `The ${field} field is restricted for this user.`});
  }
  if (amount !== null && amount !== undefined && Number.isFinite(Number(amount)) && !withinLimit(limitAction, Number(amount), user)) return pushDenial({...base, allowed: false, reason: `The amount ${Number(amount).toFixed(2)} exceeds the ${limitAction} authority limit.`});
  return {...base, allowed: true, role: decision.role || '', reason: decision.reason || ''};
}
export function requireAuthorized(operation) {
  const decision = authorize(operation);
  if (!decision.allowed) throw new AuthorizationError(decision);
  return decision;
}
export function denyCount() { return AUTH_DENIALS.length; }

export const ACCESS_HISTORY = [
  {id: 'AH-001', at: '2026-11-29 16:20', actor: 'A. Rehman', target: 'M. Sana', kind: 'Role assignment', detail: 'Salesperson role assigned; customers CUS-101 to CUS-105 and PRJ-MERIDIAN scoped.'},
  {id: 'AH-002', at: '2026-11-29 16:24', actor: 'A. Rehman', target: 'S. Ali', kind: 'Resource scope', detail: 'Warehouse WH-KHI and items ITM-INK / ITM-PACK only; cost fields denied.'},
  {id: 'AH-003', at: '2026-11-30 09:05', actor: 'A. Rehman', target: 'F. Manager', kind: 'Approval limit', detail: 'Approval authority raised to PKR 500,000; submission remains PKR 100,000.'},
  {id: 'AH-004', at: '2026-11-30 09:12', actor: 'A. Rehman', target: 'R. Auditor', kind: 'Export permission', detail: 'Read-only access retained; export remains explicitly granted.'},
];
registerArray(ACCESS_HISTORY, 'access-history');
let HISTORY_SEQ = ACCESS_HISTORY.length;

export const userById = (id) => ACCESS_USERS.find((u) => u.id === id) || null;
export const roleById = (id) => ACCESS_ROLES.find((r) => r.id === id) || null;
export const currentUser = () => userById(CURRENT.userId) || ACCESS_USERS[0];
export function setCurrentUser(id) {
  if (!userById(id)) throw new Error('That synthetic user does not exist.');
  CURRENT.userId = id;
  return currentUser();
}
export function activeUsers() { return ACCESS_USERS.filter((u) => u.status === 'Active'); }
export function userRoles(user) { return (typeof user === 'string' ? userById(user) : user)?.roleIds?.map(roleById).filter(Boolean) || []; }
export function userRoleNames(user) { return userRoles(user).map((r) => r.name).join(', ') || 'No role'; }
export function recordAccessChange({actor = currentUser().name, target, kind, detail}) {
  const entry = {id: 'AH-' + String(++HISTORY_SEQ).padStart(3, '0'), at: '2026-11-30 ' + new Date().toISOString().slice(11, 16), actor, target, kind, detail};
  ACCESS_HISTORY.push(entry);
  return entry;
}

function denied(user, module, page, action) {
  return Boolean(user.denies?.[module]?.[page]?.includes(action) || user.denies?.[module]?.[page]?.includes('*') || user.denies?.[module]?.['*']?.includes(action));
}
export function explain(userOrId, module, page, action = 'view') {
  const user = typeof userOrId === 'string' ? userById(userOrId) : userOrId;
  if (!user) return {allowed: false, reason: 'Unknown user.'};
  if (user.status !== 'Active') return {allowed: false, reason: `${user.name} is ${user.status.toLowerCase()}; no effective access.`};
  if (!pageActions(module, page).includes(action)) return {allowed: false, reason: `${module}/${page} does not support the ${action} action.`};
  if (denied(user, module, page, action)) return {allowed: false, reason: `Explicit denial on ${module}/${page}:${action} overrides every granted role.`};
  const roles = userRoles(user);
  if (roles.some((role) => role.protected)) return {allowed: true, reason: `${user.name} holds the protected owner role.`, role: 'Business owner'};
  if (module === 'access') {
    const caps = adminCapabilities(user);
    const needed = page === 'approval-authority' ? 'manageApprovalAuthority' : page === 'access-history' || page === 'administrators' ? 'viewHistory' : action === 'view' ? 'viewAccess' : page === 'roles' ? 'manageRoles' : 'manageUsers';
    return caps.includes(needed) ? {allowed: true, reason: `Administrative delegation grants ${needed}.`, role: 'Delegated administrator'} : {allowed: false, reason: `Access administration is not delegated (${needed} required).`};
  }
  if (module === 'logs') {
    return adminCapabilities(user).includes('viewHistory') ? {allowed: true, reason: 'Administrative delegation permits audit-log requests.', role: 'Audit administrator'} : {allowed: false, reason: 'Comprehensive log exports require administrative delegation.'};
  }
  if (module === 'support' && ['view', 'create'].includes(action)) return {allowed: true, reason: 'Active business user may raise and read permitted support tickets.', role: 'Support user'};
  const role = roles.find((r) => (r.grants?.[module]?.[page] || []).includes(action));
  if (role) return {allowed: true, reason: `${role.name} grants ${module}/${page}:${action}.`, role: role.name};
  return {allowed: false, reason: `No assigned role grants ${module}/${page}:${action}.`};
}
export const can = (module, page, action = 'view', user = currentUser()) => explain(user, module, page, action).allowed;
export const canCurrent = (module, page, action = 'view') => can(module, page, action, currentUser());
export function visibleModules(user = currentUser()) {
  return Object.keys(PAGE_MAP).filter((module) => moduleEnabled(module) && (PAGE_MAP[module] || []).some(([page, , , state]) => state === 'built' && can(module, page, 'view', user)));
}
export function visiblePages(module, user = currentUser()) {
  return (PAGE_MAP[module] || []).filter(([page, , , state]) => state === 'built' && pageEnabled(module, page) && can(module, page, 'view', user) && (!PRIMARY_PAGES[module] || PRIMARY_PAGES[module].has(page)));
}
export function canField(key, user = currentUser()) {
  if (!user || user.status !== 'Active') return false;
  if (user.fieldAllows?.includes(key)) return true;
  if (user.fieldDenies?.includes(key)) return false;
  if (userRoles(user).some((r) => r.protected)) return true;
  return !userRoles(user).some((r) => (r.fieldDenies || []).includes(key));
}
export function fieldDenials(user = currentUser()) {
  const roleDenies = userRoles(user).flatMap((r) => r.fieldDenies || []);
  return [...new Set([...roleDenies, ...(user.fieldDenies || [])])];
}
const SCOPE_ALIASES = {locations: 'branches'};
const KNOWN_SCOPES = new Set(['companies', 'branches', 'projects', 'costCentres', 'warehouses', 'itemGroups', 'items', 'customers', 'suppliers', 'accounts', 'cashBank', 'employees', 'departments', 'posProfiles', 'driveFolders']);
export function scopeFor(user, type) {
  const key = SCOPE_ALIASES[type] || type;
  if (!KNOWN_SCOPES.has(key)) return {mode: 'selected', selected: []};
  const own = user.scope?.[key];
  const roleScopes = userRoles(user).map((r) => r.resourceScopes?.[key]).filter(Boolean);
  if (own?.mode === 'selected') return {mode: 'selected', selected: own.selected};
  if (roleScopes.length) {
    const selectedValues = [...new Set(roleScopes.flatMap((s) => s.selected || []))];
    if (roleScopes.every((s) => s.mode === 'all')) return allScope();
    return {mode: 'selected', selected: selectedValues};
  }
  return allScope();
}
export function resourceAllowed(type, value, user = currentUser()) {
  if (!user || user.status !== 'Active') return false;
  const key = SCOPE_ALIASES[type] || type;
  if (!KNOWN_SCOPES.has(key)) return false;
  if (userRoles(user).some((r) => r.protected)) return true;
  const limit = scopeFor(user, key);
  if (limit.mode === 'all') return true;
  return limit.selected.map(String).includes(String(value));
}
export function limitFor(action, user = currentUser()) {
  if (!user) return 0;
  if (userRoles(user).some((r) => r.protected)) return Infinity;
  if (user.limits?.[action] !== undefined) return user.limits[action];
  const values = userRoles(user).map((r) => r.limits?.[action]).filter((v) => v !== undefined && v !== null && Number.isFinite(Number(v))).map(Number);
  return values.length ? Math.max(...values) : Infinity;
}
export function withinLimit(action, amount, user = currentUser()) {
  const limit = limitFor(action, user);
  return limit === Infinity || Number(amount) <= Number(limit);
}

export function effectiveAccess(userOrId) {
  const user = typeof userOrId === 'string' ? userById(userOrId) : userOrId;
  if (!user) return null;
  const roles = userRoles(user);
  const modules = visibleModules(user);
  const pages = modules.flatMap((module) => visiblePages(module, user).map(([page, label]) => ({module, page, label})));
  return {
    user, roles, modules, pages,
    scope: Object.fromEntries(['companies', 'branches', 'projects', 'costCentres', 'warehouses', 'itemGroups', 'items', 'customers', 'suppliers', 'accounts', 'cashBank', 'employees', 'departments', 'posProfiles', 'driveFolders'].map((type) => [type, scopeFor(user, type)])),
    fieldDenials: fieldDenials(user),
    limits: Object.fromEntries(['prepare', 'submit', 'post', 'approve', 'discountPercent', 'posRefund'].map((action) => [action, limitFor(action, user)])),
    denials: user.denies || {},
    reasons: modules.slice(0, 6).map((module) => ({module, pages: visiblePages(module, user).length})),
  };
}

export function roleUsage(roleId) {
  return ACCESS_USERS.filter((u) => u.roleIds.includes(roleId)).length;
}
export function saveRole(role) {
  const existing = role.id ? roleById(role.id) : null;
  if (existing) {
    if (existing.protected) throw new Error('The protected owner role cannot be edited.');
    Object.assign(existing, {name: role.name, description: role.description, grants: role.grants, fieldDenies: role.fieldDenies || [], limits: role.limits || {}});
    recordAccessChange({target: existing.name, kind: 'Role revision', detail: 'Role definition, page actions, field restrictions or authority limits updated.'});
    return existing;
  }
  if (ACCESS_ROLES.some((r) => r.name.toLowerCase() === role.name.toLowerCase())) throw new Error('That role name already exists.');
  const record = {id: 'role-' + String(ACCESS_ROLES.length + 1), name: role.name, description: role.description || '', protected: false, grants: role.grants || {}, fieldDenies: role.fieldDenies || [], limits: role.limits || {}, resourceScopes: {}};
  ACCESS_ROLES.push(record);
  recordAccessChange({target: record.name, kind: 'Role created', detail: 'Custom role created with explicit page and action grants.'});
  return record;
}
export function saveUser(user) {
  const existing = user.id ? userById(user.id) : null;
  if (existing) {
    if (existing.roleIds.includes('owner') && !user.roleIds.includes('owner') && ACCESS_USERS.filter((u) => u.status === 'Active' && u.roleIds.includes('owner')).length <= 1) throw new Error('One active owner must remain. Transfer owner authority before changing this user.');
    if (user.roleIds.includes('owner') && !existing.roleIds.includes('owner') && ACCESS_USERS.some((u) => u.id !== existing.id && u.status === 'Active' && u.roleIds.includes('owner'))) throw new Error('The protected owner role already has an active holder.');
    Object.assign(existing, {name: user.name, email: user.email, employee: user.employee || '', job: user.job || '', roleIds: user.roleIds, status: user.status, scope: user.scope || existing.scope, limits: user.limits || {}, fieldDenies: user.fieldDenies || [], denies: user.denies || {}});
    recordAccessChange({target: existing.name, kind: 'User access revision', detail: 'Roles, status, resource scope, limits or field restrictions updated.'});
    return existing;
  }
  if (ACCESS_USERS.some((u) => u.email.toLowerCase() === user.email.toLowerCase())) throw new Error('That email already has access.');
  if (user.roleIds.includes('owner') && ACCESS_USERS.some((u) => u.status === 'Active' && u.roleIds.includes('owner'))) throw new Error('The protected owner role already has an active holder.');
  const record = {id: 'u-' + String(ACCESS_USERS.length + 1), name: user.name, email: user.email, employee: user.employee || '', job: user.job || '', roleIds: user.roleIds, status: user.status || 'Invited', company: 'Northstar Trading', branch: user.branch || 'HQ', scope: user.scope || scope(), limits: user.limits || {}, fieldDenies: user.fieldDenies || [], denies: user.denies || {}, mfa: false};
  ACCESS_USERS.push(record);
  recordAccessChange({target: record.name, kind: 'User invited', detail: 'Synthetic invitation created with the selected roles and scope.'});
  return record;
}
export function roleMatrix() {
  return Object.entries(PAGE_MAP).flatMap(([module, pages]) => pages.filter(([, , , state]) => state === 'built').map(([page, label]) => ({module, page, label, actions: pageActions(module, page)})));
}
export function resourceOptions(type) {
  const map = {
    companies: ['Northstar Trading', 'Cedar Manufacturing'],
    branches: LOCATIONS.map((l) => l.code),
    projects: PROJECTS.map((p) => p.code),
    costCentres: COST_CENTRES.map((c) => c.code),
    warehouses: WAREHOUSES.map((w) => w.code),
    itemGroups: ITEM_GROUPS.map((g) => g.name),
    items: ITEMS.map((i) => i.code),
    customers: PARTIES.filter((p) => p.type === 'customer').map((p) => p.code),
    suppliers: PARTIES.filter((p) => p.type === 'supplier').map((p) => p.code),
    accounts: ['101001', '101002', '101003', '102001', '201001', '301001', '401001', '402001', '501001', '502001', '503003', '504001'],
    cashBank: CASH_BANK.map((c) => c.code),
    employees: EMPLOYEES.map((e) => e.code),
    departments: DEPARTMENTS,
    posProfiles: [...new Set(['POS-01', 'POS-02', ...((globalThis.__SAVEN_POS_PROFILES__ || []).map((p) => p.code))])],
    driveFolders: ['Personal', 'Finance evidence', 'Payroll restricted', 'Inventory attachments', 'Sales documents', 'Purchase documents'],
  };
  return map[type] || [];
}
export function labelForResource(type, value) {
  if (type === 'items') return value + ' · ' + ((ITEMS.find((i) => i.code === value) || {}).name || '');
  if (type === 'customers' || type === 'suppliers') return value + ' · ' + ((PARTIES.find((p) => p.code === value) || {}).name || '');
  if (type === 'warehouses') return value + ' · ' + ((WAREHOUSES.find((w) => w.code === value) || {}).name || '');
  if (type === 'cashBank') return value + ' · ' + ((CASH_BANK.find((c) => c.code === value) || {}).name || '');
  if (type === 'employees') return value + ' · ' + ((EMPLOYEES.find((e) => e.code === value) || {}).name || '');
  if (type === 'posProfiles') return value + ' · ' + (((globalThis.__SAVEN_POS_PROFILES__ || []).find((p) => p.code === value) || {'POS-01': {name: 'Counter 01'}, 'POS-02': {name: 'Counter 02'}}[value] || {}).name || '');
  return String(value);
}

/** Transactional wrapper for multi-record access edits. */
export function applyAccessChange(fn, label = 'access-change') {
  return runTransaction(fn, label);
}

// Administrative access to the Roles & Access workspace is separate from
// ordinary business-role permissions. Only explicit delegations grant it.
export const ADMIN_CAPABILITIES = [
  ['viewAccess', 'View access'], ['reviewPermissions', 'Review effective permissions'], ['viewHistory', 'View access history'],
  ['manageUsers', 'Manage users'], ['manageRoles', 'Manage roles'], ['assignPermissions', 'Assign permissions'], ['manageApprovalAuthority', 'Manage approval authority'],
];
export const ADMIN_DELEGATIONS = [
  {userId: 'u-owner', capabilities: ADMIN_CAPABILITIES.map(([id]) => id), grantedBy: 'Protected owner definition', grantedAt: '2026-07-01', reason: 'Ultimate business owner'},
  {userId: 'u-auditor', capabilities: ['viewAccess', 'reviewPermissions', 'viewHistory'], grantedBy: 'u-owner', grantedAt: '2026-11-01', reason: 'Independent internal audit'},
];
export const ADMIN_HISTORY = [
  {at: '2026-11-01 09:00', actor: 'A. Rehman', target: 'R. Auditor', detail: 'Granted view access, effective-permission review and access-history review.'},
];
export function adminCapabilities(user = currentUser()) {
  if (!user) return [];
  const row = [...ADMIN_DELEGATIONS].reverse().find((d) => d.userId === user.id);
  return row ? row.capabilities : [];
}
export function adminCan(capability, user = currentUser()) {
  return adminCapabilities(user).includes(capability);
}
export function delegateAdmin({userId, capabilities, reason, actor = currentUser()}) {
  const target = userById(userId);
  if (!target) throw new Error('Choose a valid user.');
  if (!adminCan('viewAccess', actor)) throw new Error('Only an authorized administrator may delegate access administration.');
  if (!capabilities.length) throw new Error('Choose at least one administrative capability.');
  if (target.id === actor.id && !target.roleIds.includes('owner')) throw new Error('A delegated administrator cannot elevate their own authority.');
  const previous = adminCapabilities(target);
  ADMIN_DELEGATIONS.push({userId, capabilities, grantedBy: actor.id, grantedAt: '2026-11-30', reason: String(reason || '').trim()});
  ADMIN_HISTORY.push({at: '2026-11-30 12:00', actor: actor.name, target: target.name, detail: `Administrative capabilities set to ${capabilities.join(', ')}. Previously ${previous.join(', ') || 'none'}. Reason: ${String(reason || '').trim() || 'not stated'}.`});
  recordAccessChange({actor: actor.name, target: target.name, kind: 'Administrative delegation', detail: `Capabilities: ${capabilities.join(', ')}. Reason: ${String(reason || '').trim() || 'not stated'}`});
  return adminCapabilities(target);
}
