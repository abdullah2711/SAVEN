import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STUDIO_APPS, STUDIO_INSTALLATIONS, STUDIO_GRANTS, STUDIO_RELEASES,
  appById, installationById, appsForBusiness, catalogueApps, recordsFor,
  newApp, addEntity, addField, validateApp, publishApp, installFromCatalogue,
  createRecord, updateRecord, transitionRecord, upgradePreview, upgradeInstallation, shareApp,
  setInstallationStatus, studioSummary, workflowForEntity, entityById,
} from '../docs/design/save/ui/studio-model.js';
import {entitlementFor, studioCan, aiSeatAvailable, PLATFORM_SESSION} from '../docs/design/save/ui/platform-store.js';
import {CAPABILITY_CONTRACT} from '../docs/design/save/ui/capability-catalog.js';

test('Studio seeds five functional representative applications with valid definitions', () => {
  assert.equal(STUDIO_APPS.length >= 5, true);
  for (const app of STUDIO_APPS) {
    const result = validateApp(app);
    assert.equal(result.ok, true, `${app.id}: ${result.errors.join('; ')}`);
    assert.ok(app.entities.length > 0);
    assert.ok(app.forms.length > 0);
    assert.ok(app.registers.length > 0);
    assert.ok(app.workflows.length > 0);
  }
  assert.ok(STUDIO_APPS.some((a) => a.key === 'recruitment'));
  assert.ok(STUDIO_APPS.some((a) => a.key === 'school'));
  assert.ok(STUDIO_APPS.some((a) => a.key === 'construction'));
  assert.ok(STUDIO_APPS.some((a) => a.key === 'lease'));
  assert.ok(STUDIO_APPS.some((a) => a.key === 'shareholder'));
});

test('Studio and AI entitlements are independent of Core and Integrations', () => {
  assert.equal(entitlementFor('BIZ-CEDAR').studio, true);
  assert.equal(entitlementFor('BIZ-CEDAR').core, false);
  assert.equal(entitlementFor('BIZ-CEDAR').aiSeats, 1);
  const ai = CAPABILITY_CONTRACT.capabilities.find((c) => c.id === 'AI-ASSISTANT');
  assert.deepEqual(ai.dependencies, []);
  assert.equal(CAPABILITY_CONTRACT.entitlementModel.aiIntegrationsDependency, false);
  assert.ok(CAPABILITY_CONTRACT.products.studio);
  assert.ok(CAPABILITY_CONTRACT.products.publisher);
});

test('a new private Studio application can be built, validated and installed for two businesses with isolated records', () => {
  const created = newApp({name: 'Fleet maintenance', key: 'fleet_test', description: 'Vehicles and maintenance jobs', ownerBusinessId: 'BIZ-NORTH', ownerType: 'customer'});
  assert.equal(created.ok, true);
  const app = created.app;
  assert.equal(addEntity(app, {name: 'Vehicle', plural: 'Vehicles'}).ok, true);
  const vehicle = entityById(app, app.entities[0].id);
  assert.equal(addField(app, vehicle.id, {key: 'plate', label: 'Plate number', type: 'text', required: true}).ok, true);
  assert.equal(validateApp(app).ok, true);
  const published = publishApp(app, {visibility: 'private', notes: 'Fleet private release'});
  assert.equal(published.ok, true);
  assert.equal(app.visibility, 'private');
  assert.equal(installFromCatalogue(app.id, 'BIZ-CEDAR').ok, false, 'a private release needs a grant before another business can install it');
  assert.equal(shareApp(app, 'BIZ-CEDAR', {type: 'private'}).ok, true);
  const north = installFromCatalogue(app.id, 'BIZ-NORTH');
  const cedar = installFromCatalogue(app.id, 'BIZ-CEDAR');
  assert.equal(north.ok, true);
  assert.equal(cedar.ok, true);
  assert.notEqual(north.installation.id, cedar.installation.id);
  const northEntity = entityById(app, vehicle.id);
  const northRecord = createRecord({installation: north.installation, app, entityId: vehicle.id, values: {name: 'Truck 1', plate: 'ABC-123'}});
  assert.equal(northRecord.ok, true, northRecord.reason);
  assert.equal(recordsFor(north.installation, vehicle.id).length, 1);
  assert.equal(recordsFor(cedar.installation, vehicle.id).length, 0, 'the second installation must not receive the first customer record');
  assert.equal(recordsFor(cedar.installation, northEntity.id).length, 0);
});

test('workflow transitions enforce state, required fields and application authority', () => {
  const installation = STUDIO_INSTALLATIONS.find((i) => i.appId === 'APP-RECRUIT' && i.businessId === 'BIZ-NORTH');
  const app = appById('APP-RECRUIT');
  const applicantEntity = app.entities.find((e) => e.key === 'applicant');
  const applicant = recordsFor(installation, applicantEntity.id).find((r) => r.id === 'APP-002');
  assert.equal(applicant.state, 'Screening');
  const transition = workflowForEntity(app, applicantEntity.id).transitions.find((t) => t.from === 'Screening' && t.to === 'Interview');
  const result = transitionRecord({installation, app, entityId: applicantEntity.id, recordId: applicant.id, transitionId: transition.id});
  assert.equal(result.ok, true, result.reason);
  assert.equal(applicant.state, 'Interview');
  const wrong = transitionRecord({installation, app, entityId: applicantEntity.id, recordId: applicant.id, transitionId: transition.id});
  assert.equal(wrong.ok, false);
  const jobEntity = app.entities.find((e) => e.key === 'job');
  const missing = createRecord({installation, app, entityId: jobEntity.id, values: {title: 'Incomplete job'}});
  assert.equal(missing.ok, false);
  assert.match(missing.reason, /required/i);
});

test('application updates retain records and business configuration; disable and uninstall retain history', () => {
  const installation = STUDIO_INSTALLATIONS.find((i) => i.appId === 'APP-SCHOOL' && i.businessId === 'BIZ-NORTH');
  const app = appById('APP-SCHOOL');
  const before = recordsFor(installation, app.entities[0].id).length;
  const preview = upgradePreview(installation);
  assert.equal(preview.ok, true);
  assert.ok(preview.changes.length);
  installation.config.brand = 'Northstar Schools';
  const upgraded = upgradeInstallation(installation);
  assert.equal(upgraded.ok, true);
  assert.equal(recordsFor(installation, app.entities[0].id).length, before);
  assert.equal(installation.config.brand, 'Northstar Schools');
  setInstallationStatus(installation, 'Disabled', 'Test pause');
  assert.equal(installation.status, 'Disabled');
  assert.equal(recordsFor(installation, app.entities[0].id).length, before);
  setInstallationStatus(installation, 'Uninstalled', 'Test uninstall');
  assert.equal(installation.status, 'Uninstalled');
  assert.equal(recordsFor(installation, app.entities[0].id).length, before);
  assert.ok(installation.history.some((h) => h.action === 'Uninstalled'));
});

test('customer-owned private applications stay out of the official catalogue', () => {
  const created = newApp({name: 'Private volunteer roster', key: 'volunteer_private', ownerBusinessId: 'BIZ-CEDAR', ownerType: 'customer'});
  assert.equal(created.ok, true);
  assert.equal(created.app.visibility, 'private');
  assert.equal(created.app.status, 'draft');
  assert.equal(catalogueApps('BIZ-NORTH').some((a) => a.id === created.app.id), false);
  assert.equal(catalogueApps('BIZ-CEDAR').some((a) => a.id === created.app.id), false);
});

test('Studio summary and installation counts remain business-scoped', () => {
  PLATFORM_SESSION.businessId = 'BIZ-CEDAR';
  const summary = studioSummary();
  const cedarApps = appsForBusiness('BIZ-CEDAR');
  assert.ok(cedarApps.length >= 1);
  assert.equal(summary.installed, cedarApps.length);
  assert.ok(cedarApps.every(({installation}) => installation.businessId === 'BIZ-CEDAR'));
  PLATFORM_SESSION.businessId = 'BIZ-NORTH';
  assert.ok(appsForBusiness('BIZ-NORTH').every(({installation}) => installation.businessId === 'BIZ-NORTH'));
});
