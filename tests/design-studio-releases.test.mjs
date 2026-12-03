// Publisher and installation version isolation. These tests prove that an
// installed application executes its own immutable release, not the mutable
// development definition, and that upgrades/rollbacks are separate operations.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newApp, addEntity, addField, publishApp, installFromCatalogue, shareApp,
  installedDefinition, upgradePreview, upgradeInstallation, latestRelease,
} from '../docs/design/save/ui/studio-model.js';
import {PLATFORM_SESSION as SESSION} from '../docs/design/save/ui/platform-store.js';

function buildApp(name, key) {
  const created = newApp({name, key, ownerBusinessId: 'BIZ-NORTH', ownerType: 'publisher'});
  assert.equal(created.ok, true, created.reason);
  const app = created.app;
  assert.equal(addEntity(app, {name: 'Request', plural: 'Requests'}).ok, true);
  const entity = app.entities[0];
  assert.equal(addField(app, entity.id, {key: 'title', label: 'Title', type: 'text', required: true}).ok, true);
  return {app, entity};
}

test('two customers can operate different immutable releases while a third version is developed', () => {
  const {app, entity} = buildApp('Release isolation probe', 'release_isolation_probe');
  const v1 = publishApp(app, {visibility: 'official', notes: 'Version one'});
  assert.equal(v1.ok, true, v1.reason);
  assert.equal(v1.release.version, 1);
  assert.ok(v1.release.definition);
  assert.ok(v1.release.checksum);
  const north = installFromCatalogue(app.id, 'BIZ-NORTH');
  const cedar = installFromCatalogue(app.id, 'BIZ-CEDAR');
  assert.equal(north.ok, true, north.reason);
  assert.equal(cedar.ok, true, cedar.reason);
  assert.notEqual(north.installation.releaseId, null);
  assert.equal(installedDefinition(north.installation).version, 1);

  assert.equal(addField(app, entity.id, {key: 'priority', label: 'Priority', type: 'choice', options: ['Low', 'High']}).ok, true);
  const v2 = publishApp(app, {visibility: 'official', notes: 'Version two'});
  assert.equal(v2.ok, true, v2.reason);
  assert.equal(v2.release.version, 2);
  assert.equal(installedDefinition(north.installation).version, 1, 'publishing must not change an installed release');
  assert.equal(installedDefinition(cedar.installation).version, 1);
  assert.equal(installedDefinition(north.installation).entities[0].fields.some((f) => f.key === 'priority'), false);
  assert.equal(v2.release.definition.entities[0].fields.some((f) => f.key === 'priority'), true);

  const preview = upgradePreview(north.installation);
  assert.equal(preview.ok, true, preview.reason);
  assert.equal(preview.current, 1);
  assert.equal(preview.target, 2);
  assert.ok(preview.changes.some((x) => x.includes('Priority')));
  const upgraded = upgradeInstallation(north.installation);
  assert.equal(upgraded.ok, true, upgraded.reason);
  assert.equal(north.installation.appVersion, 2);
  assert.equal(installedDefinition(north.installation).entities[0].fields.some((f) => f.key === 'priority'), true);
  assert.equal(cedar.installation.appVersion, 1, 'the other customer deliberately remains on v1');
  assert.equal(installedDefinition(cedar.installation).entities[0].fields.some((f) => f.key === 'priority'), false);

  const rolledBack = upgradeInstallation(north.installation, 1);
  assert.equal(rolledBack.ok, true, rolledBack.reason);
  assert.equal(north.installation.appVersion, 1);
  assert.equal(installedDefinition(north.installation).entities[0].fields.some((f) => f.key === 'priority'), false);
  assert.ok(north.installation.history.some((h) => h.action === 'Compatible rollback'));
});

test('a release is immutable and a private application is unavailable until explicitly shared', () => {
  const {app, entity} = buildApp('Private release probe', 'private_release_probe');
  const published = publishApp(app, {visibility: 'private', notes: 'Private one'});
  assert.equal(published.ok, true, published.reason);
  assert.equal(Object.isFrozen(published.release.definition), true);
  assert.equal(Object.isFrozen(published.release.definition.entities[0].fields[0]), true);
  const before = installFromCatalogue(app.id, 'BIZ-CEDAR');
  assert.equal(before.ok, false);
  assert.match(before.reason, /private/i);
  const shared = shareApp(app, 'BIZ-CEDAR', {type: 'private'});
  assert.equal(shared.ok, true, shared.reason);
  assert.equal(shared.grant.version, latestRelease(app.id).version);
  const after = installFromCatalogue(app.id, 'BIZ-CEDAR');
  assert.equal(after.ok, true, after.reason);
  assert.equal(installedDefinition(after.installation).version, latestRelease(app.id).version);
  assert.equal(addField(app, entity.id, {key: 'internalNote', label: 'Internal note', type: 'text'}).ok, true);
  const v2 = publishApp(app, {visibility: 'private', notes: 'Private two'});
  assert.equal(v2.ok, true, v2.reason);
  assert.equal(installedDefinition(after.installation).version, 1, 'new private release does not alter the installed copy');
});

test('a customer-owned application can make its own publication decision', () => {
  const original = {...SESSION};
  try {
    const created = newApp({name: 'Customer field service', key: 'customer_field_service', ownerBusinessId: 'BIZ-CEDAR', ownerType: 'customer'});
    assert.equal(created.ok, true, created.reason);
    assert.equal(addEntity(created.app, {name: 'Visit', plural: 'Visits'}).ok, true);
    const entity = created.app.entities[0];
    assert.equal(addField(created.app, entity.id, {key: 'site', label: 'Site', type: 'text'}).ok, true);
    SESSION.businessId = 'BIZ-CEDAR';
    SESSION.identityId = 'u-cedar';
    const published = publishApp(created.app, {visibility: 'customer', notes: 'Customer publication'});
    assert.equal(published.ok, true, published.reason);
    assert.equal(published.release.definition.ownerType, 'customer');
    assert.equal(published.release.definition.ownerBusinessId, 'BIZ-CEDAR');
    const another = newApp({name: 'Another customer app', key: 'another_customer_app', ownerBusinessId: 'BIZ-CEDAR', ownerType: 'customer'});
    assert.equal(addEntity(another.app, {name: 'Item', plural: 'Items'}).ok, true);
    SESSION.businessId = 'BIZ-NORTH';
    SESSION.identityId = 'u-owner';
    const crossBusiness = publishApp(another.app, {visibility: 'customer', notes: 'Not the owner'});
    assert.equal(crossBusiness.ok, false);
    assert.match(crossBusiness.reason, /owning business|publisher/);
  } finally {
    SESSION.businessId = original.businessId;
    SESSION.identityId = original.identityId;
  }
});
