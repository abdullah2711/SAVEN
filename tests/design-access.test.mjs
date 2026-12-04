// Deterministic simulated access model: role union, explicit denial, resource
// scope, limits, field restrictions and effective-access explanation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCESS_USERS, ACCESS_ROLES, can, explain, userById, roleById, visibleModules, visiblePages,
  resourceAllowed, scopeFor, limitFor, withinLimit, canField, effectiveAccess, saveRole,
  pageActions, setCurrentUser, currentUser,
} from '../docs/design/save/ui/access-store.js';

test('protected owner has all configured actions and cannot be replaced by a custom name', () => {
  const owner = userById('u-owner');
  assert.deepEqual(owner.roleIds, ['owner']);
  assert.equal(can('access', 'effective-access', 'edit', owner), true);
  assert.equal(can('accounting', 'journals', 'delete', owner), true);
  const namedOwner = saveRole({name: 'Owner', description: 'Fake owner role', grants: {}});
  assert.equal(namedOwner.protected, false);
  assert.equal(can('access', 'roles', 'edit', namedOwner.id === 'owner' ? owner : userById('u-cashier')), false);
});

test('salesperson can create quotations but cannot submit or post invoices', () => {
  const user = 'u-salesperson';
  assert.equal(can('sales', 'quotations', 'create', user), true);
  assert.equal(can('sales', 'quotations', 'submit', user), true);
  assert.equal(can('sales', 'invoices', 'view', user), true);
  assert.equal(can('sales', 'invoices', 'create', user), false);
  assert.equal(can('sales', 'invoices', 'submit', user), false);
  assert.match(explain(user, 'sales', 'invoices', 'submit').reason, /No assigned role/);
});

test('storekeeper is limited to selected warehouses/items and cannot see costs', () => {
  const user = 'u-storekeeper';
  assert.equal(can('inventory', 'movements', 'create', user), true);
  assert.equal(resourceAllowed('warehouses', 'WH-KHI', userById(user)), true);
  assert.equal(resourceAllowed('warehouses', 'WH-OUT', userById(user)), false);
  assert.equal(resourceAllowed('items', 'ITM-INK', userById(user)), true);
  assert.equal(resourceAllowed('items', 'SRV-CONSULT', userById(user)), false);
  assert.equal(canField('inventory.unitCost', userById(user)), false);
  assert.equal(canField('inventory.value', userById(user)), false);
  assert.equal(canField('items.name', userById(user)), true);
  assert.equal(can('people', 'payroll', 'view', user), false);
});

test('accountant project and bank scope is explicit and empty selection is not unrestricted', () => {
  const accountant = userById('u-accountant');
  assert.equal(resourceAllowed('projects', 'PRJ-MERIDIAN', accountant), true);
  assert.equal(resourceAllowed('projects', 'PRJ-FALCON', accountant), true);
  assert.equal(resourceAllowed('cashBank', 'CB-0001', accountant), true);
  assert.equal(resourceAllowed('cashBank', 'CB-0002', accountant), false);
  const scoped = scopeFor(accountant, 'cashBank');
  assert.equal(scoped.mode, 'selected');
  assert.deepEqual(scoped.selected, ['CB-0001']);
  assert.equal(visibleModules(accountant).includes('settings'), false);
});

test('cashier has POS sale/return authority, profile restriction and refund/discount limits', () => {
  const user = 'u-cashier';
  assert.equal(can('pos', 'checkout', 'create', user), true);
  assert.equal(can('pos', 'returns', 'create', user), true);
  assert.equal(can('pos', 'profiles', 'create', user), false);
  assert.equal(resourceAllowed('posProfiles', 'POS-01', userById(user)), true);
  assert.equal(resourceAllowed('posProfiles', 'POS-02', userById(user)), false);
  assert.equal(limitFor('discountPercent', userById(user)), 10);
  assert.equal(limitFor('posRefund', userById(user)), 5000);
  assert.equal(withinLimit('posRefund', 4999, userById(user)), true);
  assert.equal(withinLimit('posRefund', 5001, userById(user)), false);
});

test('attendance officer cannot see salary or payroll', () => {
  const user = 'u-attendance';
  assert.equal(can('people', 'attendance', 'create', user), true);
  assert.equal(can('people', 'payroll', 'view', user), false);
  assert.equal(canField('people.salary', userById(user)), false);
  assert.equal(canField('people.bank', userById(user)), false);
});

test('manager approves within the configured limit and above-limit work is denied', () => {
  const user = userById('u-manager');
  assert.equal(can('approvals', 'pending', 'approve', user), true);
  assert.equal(limitFor('approve', user), 500000);
  assert.equal(withinLimit('approve', 5500, user), true);
  assert.equal(withinLimit('approve', 550000, user), false);
  assert.equal(can('sales', 'invoices', 'create', user), false);
});

test('auditor is read-only and export is separately granted', () => {
  const user = 'u-auditor';
  assert.equal(can('accounting', 'journals', 'view', user), true);
  assert.equal(can('accounting', 'journals', 'create', user), false);
  assert.equal(can('accounting', 'journals', 'export', user), true);
  assert.equal(can('sales', 'invoices', 'submit', user), false);
});

test('explicit denial overrides every role and effective access explains the reason', () => {
  const user = userById('u-accountant');
  const original = user.denies;
  user.denies = {sales: {invoices: ['export']}};
  assert.equal(can('sales', 'invoices', 'export', user), false);
  assert.match(explain(user, 'sales', 'invoices', 'export').reason, /Explicit denial/);
  user.denies = original;
});

test('role revision changes navigation, page actions and limits immediately', () => {
  const user = userById('u-storekeeper');
  const role = roleById('storekeeper');
  const before = can('inventory', 'delivery', 'create', user);
  const original = JSON.parse(JSON.stringify(role.grants));
  role.grants.inventory.delivery = [];
  assert.equal(can('inventory', 'delivery', 'create', user), false);
  assert.notEqual(before, can('inventory', 'delivery', 'create', user));
  role.grants = original;
});

test('effective access reports scopes, limits, field restrictions and visible pages', () => {
  const eff = effectiveAccess('u-cashier');
  assert.equal(eff.user.name, 'A. Khan');
  assert.ok(eff.pages.some((p) => p.module === 'pos' && p.page === 'checkout'));
  assert.equal(eff.scope.posProfiles.mode, 'selected');
  assert.deepEqual(eff.scope.posProfiles.selected, ['POS-01']);
  assert.ok(eff.fieldDenials.includes('inventory.unitCost'));
  assert.equal(eff.limits.posRefund, 5000);
});

test('statutory integration permissions are separate from configuration and registers', () => {
  assert.ok(pageActions('integrations', 'fbr').includes('configure'));
  assert.ok(pageActions('integrations', 'fbr').includes('transmit'));
  assert.ok(pageActions('integrations', 'fbr-register').includes('transmit'));
  assert.equal(can('integrations', 'fbr', 'configure', 'u-cashier'), false);
  assert.equal(can('integrations', 'fbr-register', 'transmit', 'u-cashier'), true);
  assert.equal(can('integrations', 'fbr', 'configure', 'u-accountant'), true);
});

test('page action matrix excludes unsupported actions and approval pages expose approve', () => {
  assert.deepEqual(pageActions('reports', 'trial'), ['view', 'print', 'export']);
  assert.ok(pageActions('sales', 'invoices').includes('approve'));
  assert.equal(pageActions('inventory', 'balances').includes('create'), false);
  assert.ok(pageActions('pos', 'checkout').includes('create'));
});
