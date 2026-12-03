import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  STUDIO_APPS, STUDIO_INSTALLATIONS, STUDIO_GRANTS, STUDIO_RELEASES,
  appById, installationById, appsForBusiness, catalogueApps, recordsFor,
  newApp, addEntity, addField, validateApp, publishApp, installFromCatalogue,
  createRecord, updateRecord, transitionRecord, upgradePreview, upgradeInstallation, shareApp,
  setInstallationStatus, studioSummary, workflowForEntity, entityById, formForEntity, registerForEntity,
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

import {addRelationship, addFormSection, updateRegister, addDocument, addCoreCommand, addPermissionGrant, addValidationRule} from '../docs/design/save/ui/studio-model.js';

test('Studio relationships, child records, form sections, register filters, documents and commands are versioned definitions', () => {
  const created = newApp({name: 'Service desk', key: 'service_desk_test', ownerBusinessId: 'BIZ-NORTH', ownerType: 'customer'});
  assert.equal(created.ok, true);
  const app = created.app;
  assert.equal(addEntity(app, {name: 'Ticket', plural: 'Tickets'}).ok, true);
  const ticket = app.entities[0];
  assert.equal(addField(app, ticket.id, {key: 'title', label: 'Title', type: 'text', required: true}).ok, true);
  assert.equal(addEntity(app, {name: 'Work note', plural: 'Work notes'}).ok, true);
  const note = app.entities[1];
  assert.equal(addField(app, note.id, {key: 'ticket', label: 'Ticket', type: 'reference', referenceEntityId: ticket.id}).ok, true);
  const relationship = addRelationship(app, {fromEntityId: ticket.id, toEntityId: note.id, field: 'ticket', label: 'Work notes', type: 'one-to-many'});
  assert.equal(relationship.ok, true, relationship.reason);
  assert.equal((ticket.relationships || []).length, 1);
  const section = addFormSection(app, ticket.id, {label: 'Resolution', fields: ['title']});
  assert.equal(section.ok, true, section.reason);
  assert.equal(formForEntity(app, ticket.id).sections.some((s) => s.label === 'Resolution'), true);
  const reg = updateRegister(app, ticket.id, {columns: ['title'], filters: ['title'], sortKey: 'title', sortDir: 'desc', pageSize: 35, searchFields: ['title']});
  assert.equal(reg.ok, true, reg.reason);
  assert.equal(registerForEntity(app, ticket.id).pageSize, 35);
  assert.equal(registerForEntity(app, ticket.id).sort.dir, 'desc');
  const doc = addDocument(app, {entityId: ticket.id, name: 'Ticket advice', format: 'A4', fields: ['title']});
  assert.equal(doc.ok, true);
  assert.equal(app.documents.length, 1);
  const cmd = addCoreCommand(app, {label: 'Create invoice', command: 'sales.invoice.create', entityId: ticket.id, mapping: {party: {literal: 'Atlas Studio'}, date: {today: true}, due: {today: true}, lines: [{item: {literal: 'SRV-CONSULT'}, qty: {literal: 1}, price: {literal: 100}, tax: {literal: 0}}]}, outputField: 'coreInvoice'});
  assert.equal(cmd.ok, true, cmd.reason);
  assert.equal(app.coreCommands.length, 1);
  assert.equal(addPermissionGrant(app, {role: 'Agent', entityId: ticket.id, actions: ['view', 'create']}).ok, true);
  assert.equal(addValidationRule(app, {entityId: ticket.id, field: 'title', type: 'min', value: 1, message: 'Title required'}).ok, true);
  assert.equal(validateApp(app).ok, true);
});

test('a child record created from a relationship retains the parent reference and appears in the parent register', () => {
  const app = appById('APP-RECRUIT');
  const installation = STUDIO_INSTALLATIONS.find((i) => i.appId === 'APP-RECRUIT' && i.businessId === 'BIZ-NORTH');
  const applicantEntity = app.entities.find((e) => e.key === 'applicant');
  const interviewEntity = app.entities.find((e) => e.key === 'interview');
  const parent = recordsFor(installation, applicantEntity.id)[0];
  const rel = app.entities.flatMap((e) => e.relationships || []).find((r) => r.fromEntityId === applicantEntity.id && r.toEntityId === interviewEntity.id && r.field === 'applicant');
  assert.ok(rel);
  const before = recordsFor(installation, interviewEntity.id).length;
  const child = createRecord({installation, app, entityId: interviewEntity.id, state: 'Scheduled', values: {applicant: parent.id, scheduledAt: '2026-12-10T10:00', interviewer: 'M. Cedar', mode: 'Video', outcome: 'Pending', feedback: ''}});
  assert.equal(child.ok, true, child.reason);
  assert.equal(child.record.values.applicant, parent.id);
  assert.equal(recordsFor(installation, interviewEntity.id).length, before + 1);
  assert.equal(recordsFor(installation, interviewEntity.id).filter((r) => r.values.applicant === parent.id).length >= 1, true);
});


test('canonical command registry defines shared Core operations and marks only connected adapters as available', () => {
  const contract = JSON.parse(readFileSync(new URL('../contracts/canonical-business-commands-v1.json', import.meta.url), 'utf8'));
  assert.ok(contract.commands.length >= 8);
  assert.ok(contract.commands.some((c) => c.id === 'sales.invoice.create' && c.implementedInFixture));
  assert.ok(contract.commands.some((c) => c.id === 'accounting.journal.prepare' && c.implementedInFixture));
  assert.ok(contract.commands.some((c) => c.id === 'inventory.issue' && c.implementedInFixture));
  assert.ok(contract.commands.some((c) => c.id === 'payments.receipt.allocate' && c.implementedInFixture));
  assert.deepEqual(contract.studioRegistry.definedNotConnected, []);
  assert.ok(contract.envelope.required.includes('idempotencyKey') && contract.envelope.required.includes('membershipId'));
});

test('Studio designers refuse invalid relationships, sections, registers, documents, commands and validations', () => {
  const created = newApp({name: 'Control desk', key: 'control_desk_test', ownerBusinessId: 'BIZ-NORTH', ownerType: 'customer'});
  assert.equal(created.ok, true);
  const app = created.app;
  assert.equal(addEntity(app, {name: 'Request', plural: 'Requests'}).ok, true);
  const request = app.entities[0];
  assert.equal(addField(app, request.id, {key: 'title', label: 'Title', type: 'text', required: true}).ok, true);
  assert.equal(addEntity(app, {name: 'Action', plural: 'Actions'}).ok, true);
  const action = app.entities[1];
  assert.equal(addField(app, action.id, {key: 'request', label: 'Request', type: 'reference', referenceEntityId: request.id}).ok, true);

  assert.equal(addRelationship(app, {fromEntityId: request.id, toEntityId: action.id, field: 'missing', label: 'Actions'}).ok, false);
  assert.equal(addRelationship(app, {fromEntityId: request.id, toEntityId: request.id, field: 'title', label: 'Self'}).ok, false);
  assert.equal(addRelationship(app, {fromEntityId: request.id, toEntityId: action.id, field: 'request', label: 'Actions'}).ok, true);
  assert.equal(addRelationship(app, {fromEntityId: request.id, toEntityId: action.id, field: 'request', label: 'Actions'}).ok, false);
  assert.equal(addRelationship(app, {fromEntityId: request.id, toEntityId: action.id, field: 'request', label: 'Join table', type: 'many-to-many'}).ok, false);
  assert.equal(addField(app, action.id, {key: 'single_request', label: 'Single request', type: 'reference', referenceEntityId: request.id}).ok, true);
  assert.equal(addRelationship(app, {fromEntityId: request.id, toEntityId: action.id, field: 'single_request', label: 'Single action', type: 'one-to-one'}).ok, true);

  assert.equal(addFormSection(app, request.id, {label: 'Resolution', fields: ['missing']}).ok, false);
  assert.equal(addFormSection(app, request.id, {label: '', fields: ['title']}).ok, false);

  assert.equal(updateRegister(app, request.id, {columns: ['missing']}).ok, false);
  const pageSize = updateRegister(app, request.id, {columns: ['title'], pageSize: 9999});
  assert.equal(pageSize.ok, true);
  assert.equal(registerForEntity(app, request.id).pageSize, 200);

  assert.equal(addDocument(app, {entityId: request.id, name: '', format: 'A4', fields: ['title']}).ok, false);
  assert.equal(addDocument(app, {entityId: 'ENT-MISSING', name: 'Advice'}).ok, false);

  assert.equal(addCoreCommand(app, {label: 'Post payroll', command: 'payroll.run.post', entityId: request.id}).ok, false);
  assert.equal(addCoreCommand(app, {label: '', command: 'sales.invoice.create', entityId: request.id}).ok, false);

  assert.equal(addValidationRule(app, {entityId: request.id, field: 'missing', message: 'Required'}).ok, false);
  assert.equal(addValidationRule(app, {entityId: request.id, field: 'title', message: ''}).ok, false);
  assert.equal(addPermissionGrant(app, {role: '', entityId: request.id, actions: ['view']}).ok, false);
});
