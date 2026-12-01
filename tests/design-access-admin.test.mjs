// Administrative delegation is separate from ordinary business roles.
import test from 'node:test';
import assert from 'node:assert/strict';
import {adminCan, adminCapabilities, can, delegateAdmin, visibleModules, userById} from '../docs/design/save/ui/access-store.js';

test('auditor receives only the pre-delegated read-oriented administration', () => {
  assert.equal(adminCan('viewAccess', userById('u-auditor')), true);
  assert.equal(adminCan('viewHistory', userById('u-auditor')), true);
  assert.equal(adminCan('manageUsers', userById('u-auditor')), false);
  assert.ok(visibleModules(userById('u-auditor')).includes('access'));
  assert.ok(visibleModules(userById('u-auditor')).includes('logs'));
});

test('cashier cannot see administrative access or comprehensive logs', () => {
  assert.deepEqual(adminCapabilities(userById('u-cashier')), []);
  assert.equal(can('access', 'users', 'view', 'u-cashier'), false);
  assert.equal(can('logs', 'requests', 'view', 'u-cashier'), false);
  assert.ok(!visibleModules(userById('u-cashier')).includes('access'));
});

test('a delegated administrator can grant bounded capabilities without elevating their own authority', () => {
  const granted = delegateAdmin({userId: 'u-accountant', capabilities: ['viewAccess', 'reviewPermissions', 'manageUsers'], reason: 'Delegated access administrator', actor: userById('u-owner')});
  assert.ok(granted.includes('manageUsers'));
  assert.equal(adminCan('manageUsers', userById('u-accountant')), true);
  assert.equal(adminCan('manageRoles', userById('u-accountant')), false);
  assert.throws(() => delegateAdmin({userId: 'u-accountant', capabilities: ['manageRoles'], reason: 'Self elevation', actor: userById('u-accountant')}), /cannot elevate their own authority/);
});
