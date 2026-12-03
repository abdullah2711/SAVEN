// Release migration integrity: an upgrade must validate existing records
// against the target definition, refuse incompatible activation without damage,
// and accept an explicit migration only when it resolves every blocker.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newApp, addEntity, addField, addWorkflow, publishApp, installFromCatalogue,
  createRecord, upgradePreview, upgradeInstallation, installedDefinition,
  recordsFor,
} from '../docs/design/save/ui/studio-model.js';

test('an incompatible upgrade is refused and the installed application remains intact', () => {
  const created = newApp({name: 'Upgrade integrity probe', key: 'upgrade_integrity_probe'});
  assert.equal(created.ok, true, created.reason);
  const app = created.app;
  assert.equal(addEntity(app, {name: 'Case', plural: 'Cases'}).ok, true);
  const entity = app.entities[0];
  assert.equal(addField(app, entity.id, {key: 'code', label: 'Code', type: 'text', required: false}).ok, true);
  const v1 = publishApp(app, {visibility: 'official', notes: 'Base release'});
  assert.equal(v1.ok, true, v1.reason);
  const installed = installFromCatalogue(app.id, 'BIZ-NORTH');
  assert.equal(installed.ok, true, installed.reason);
  const installation = installed.installation;
  const record = createRecord({installation, app: v1.release.definition, entityId: entity.id, values: {name: 'Open case', code: 'ABC'}});
  assert.equal(record.ok, true, record.reason);

  assert.equal(addField(app, entity.id, {key: 'mandatory', label: 'Mandatory reference', type: 'text', required: true}).ok, true);
  const v2 = publishApp(app, {visibility: 'official', notes: 'Requires migration'});
  assert.equal(v2.ok, true, v2.reason);
  const blocked = upgradePreview(installation);
  assert.equal(blocked.ok, true);
  assert.ok(blocked.blockers.some((message) => message.includes('Mandatory reference')));
  const refused = upgradeInstallation(installation);
  assert.equal(refused.ok, false);
  assert.match(refused.reason, /Mandatory reference/);
  assert.equal(installation.appVersion, 1);
  assert.equal(installedDefinition(installation).version, 1);
  assert.equal(recordsFor(installation, entity.id)[0].values.mandatory, undefined);

  const mapped = upgradePreview(installation, 2, {defaults: {[`${entity.id}.mandatory`]: 'REQ-1'}});
  assert.equal(mapped.ok, true);
  assert.equal(mapped.blockers.length, 0, mapped.blockers.join(' '));
  const upgraded = upgradeInstallation(installation, 2, {defaults: {[`${entity.id}.mandatory`]: 'REQ-1'}});
  assert.equal(upgraded.ok, true, upgraded.reason);
  assert.equal(installation.appVersion, 2);
  const migrated = recordsFor(installation, entity.id)[0];
  assert.equal(migrated.values.mandatory, 'REQ-1');
  assert.equal(migrated.values.code, 'ABC');
  assert.equal(migrated.values.name, 'Open case');
  assert.ok(migrated.fieldHistory.some((entry) => entry.release === 2));
});

test('field type changes and workflow state changes require explicit migration maps', () => {
  const created = newApp({name: 'Typed migration probe', key: 'typed_migration_probe'});
  assert.equal(created.ok, true, created.reason);
  const app = created.app;
  assert.equal(addEntity(app, {name: 'Ticket', plural: 'Tickets'}).ok, true);
  const entity = app.entities[0];
  assert.equal(addField(app, entity.id, {key: 'reference', label: 'Reference', type: 'text'}).ok, true);
  const v1 = publishApp(app, {visibility: 'official', notes: 'Text reference'});
  assert.equal(v1.ok, true, v1.reason);
  const installed = installFromCatalogue(app.id, 'BIZ-NORTH');
  assert.equal(installed.ok, true, installed.reason);
  const installation = installed.installation;
  assert.equal(createRecord({installation, app: v1.release.definition, entityId: entity.id, values: {name: 'Ticket one', reference: 'ABC'}}).ok, true);

  entity.fields.find((field) => field.key === 'reference').type = 'integer';
  const v2 = publishApp(app, {visibility: 'official', notes: 'Integer reference'});
  assert.equal(v2.ok, true, v2.reason);
  const blocked = upgradePreview(installation);
  assert.ok(blocked.blockers.some((message) => message.includes('Reference must be a whole number')));
  assert.equal(upgradeInstallation(installation).ok, false);
  const mapped = upgradePreview(installation, 2, {values: {[`${entity.id}.reference`]: {ABC: '101'}}});
  assert.equal(mapped.blockers.length, 0, mapped.blockers.join(' '));
  assert.equal(upgradeInstallation(installation, 2, {values: {[`${entity.id}.reference`]: {ABC: '101'}}}).ok, true);
  assert.equal(recordsFor(installation, entity.id)[0].values.reference, '101');

  const workflow = addWorkflow(app, {entityId: entity.id, name: 'Ticket lifecycle', states: ['Draft', 'Final'], initial: 'Draft'});
  assert.equal(workflow.ok, true, workflow.reason);
  const v3 = publishApp(app, {visibility: 'official', notes: 'Workflow release'});
  assert.equal(v3.ok, true, v3.reason);
  const stateBlocked = upgradePreview(installation);
  assert.ok(stateBlocked.blockers.some((message) => message.includes('state')));
  const stateMapped = upgradePreview(installation, 3, {states: {[`${entity.id}.Active`]: 'Final'}});
  assert.equal(stateMapped.blockers.length, 0, stateMapped.blockers.join(' '));
  assert.equal(upgradeInstallation(installation, 3, {states: {[`${entity.id}.Active`]: 'Final'}}).ok, true);
  assert.equal(recordsFor(installation, entity.id)[0].state, 'Final');
});
