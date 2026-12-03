// Application-engine acceptance: conditional fields, record-level authority,
// scheduled/event-driven actions and external payload preparation. These tests
// assert model outcomes rather than only builder controls.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newApp, addEntity, addField, addAutomation, addIntegration, addPermissionGrant, retryAutomationEvent,
  publishApp, installFromCatalogue, installedDefinition, createRecord, updateRecord,
  validateValues, runAutomations, integrationPayload, visibleRecordsFor, appAccess,
  installationById, appById, validateApp,
} from '../docs/design/save/ui/studio-model.js';
import {PLATFORM_SESSION, switchStudioBusiness, switchStudioIdentity} from '../docs/design/save/ui/platform-store.js';

test('conditional fields hide and skip validation until their condition matches', () => {
  const created = newApp({name: 'Conditional field probe', key: 'conditional_field_probe'});
  assert.equal(created.ok, true, created.reason);
  const app = created.app;
  assert.equal(addEntity(app, {name: 'Case', plural: 'Cases'}).ok, true);
  const entity = app.entities[0];
  assert.equal(addField(app, entity.id, {key: 'status', label: 'Status', type: 'choice', options: ['Open', 'Rejected']}).ok, true);
  const reason = addField(app, entity.id, {key: 'reason', label: 'Rejection reason', type: 'text', required: true, visibleWhen: {field: 'status', value: 'Rejected'}});
  assert.equal(reason.ok, true, reason.reason);
  const open = validateValues(app, entity, {name: 'A case', status: 'Open', reason: ''});
  assert.equal(open.ok, true, open.errors.join(' '));
  const rejected = validateValues(app, entity, {name: 'A case', status: 'Rejected', reason: ''});
  assert.equal(rejected.ok, false);
  assert.ok(rejected.errors.some((message) => message.includes('Rejection reason')));
  const explained = validateValues(app, entity, {name: 'A case', status: 'Rejected', reason: 'Duplicate request'});
  assert.equal(explained.ok, true, explained.errors.join(' '));
});

test('record-level grants restrict lists and edits to records the identity owns', () => {
  const original = {...PLATFORM_SESSION};
  try {
    assert.equal(switchStudioBusiness('BIZ-CEDAR', 'u-cedar').ok, true);
    const installation = installationById('INST-106');
    const app = installedDefinition(installation);
    const created = createRecord({installation, app, entityId: 'ENT-RECRUIT-APPLICANT', values: {name: 'Cedar Owned Candidate', email: 'owned@cedar.example', phone: '0300-0000000', job: 'JOB-101', appliedOn: '2026-12-03'}});
    assert.equal(created.ok, true, created.reason);
    assert.equal(created.record.ownerId, 'u-cedar');
    assert.equal(switchStudioIdentity('u-applicant').ok, true);
    const visible = visibleRecordsFor(installation, app, 'ENT-RECRUIT-APPLICANT');
    assert.ok(visible.every((record) => record.ownerId === 'u-applicant'), 'applicant must not see another owner\'s records');
    assert.equal(visible.some((record) => record.id === created.record.id), false);
    const denied = updateRecord({installation, app, entityId: 'ENT-RECRUIT-APPLICANT', recordId: created.record.id, values: {notes: 'Tampered'}});
    assert.equal(denied.ok, false);
    assert.match(denied.reason, /own|only change/i);
    const own = createRecord({installation, app, entityId: 'ENT-RECRUIT-APPLICANT', values: {name: 'Applicant Own Record', email: 'applicant@example.test', phone: '0300-1111111', job: 'JOB-101', appliedOn: '2026-12-03'}});
    assert.equal(own.ok, true, own.reason);
    assert.equal(own.record.ownerId, 'u-applicant');
    assert.ok(visibleRecordsFor(installation, app, 'ENT-RECRUIT-APPLICANT').some((record) => record.id === own.record.id));
    assert.equal(appAccess(app, installation, 'ENT-RECRUIT-APPLICANT', 'approve', own.record).allowed, false);
  } finally {
    PLATFORM_SESSION.businessId = original.businessId;
    PLATFORM_SESSION.identityId = original.identityId;
    PLATFORM_SESSION.portal = original.portal;
  }
});

test('scheduled and event-driven actions run once, retain events and respect offsets', () => {
  const created = newApp({name: 'Automation probe', key: 'automation_probe'});
  assert.equal(created.ok, true, created.reason);
  const app = created.app;
  assert.equal(addEntity(app, {name: 'Task', plural: 'Tasks'}).ok, true);
  const entity = app.entities[0];
  assert.equal(addField(app, entity.id, {key: 'duedate', label: 'Due date', type: 'date', required: true}).ok, true);
  const due = addAutomation(app, {name: 'Due reminder', entityId: entity.id, trigger: 'schedule', field: 'duedate', offsetDays: -1, message: 'Task is due'});
  assert.equal(due.ok, true, due.reason);
  const onCreate = addAutomation(app, {name: 'Created notice', entityId: entity.id, trigger: 'create', message: 'Task created'});
  assert.equal(onCreate.ok, true, onCreate.reason);
  const invalid = addAutomation(app, {name: 'No date', entityId: entity.id, trigger: 'schedule', field: 'name'});
  assert.equal(invalid.ok, false);
  const validation = validateApp(app);
  assert.equal(validation.ok, true, validation.errors.join(' '));
  const published = publishApp(app, {visibility: 'official', notes: 'Automation release'});
  assert.equal(published.ok, true, published.reason);
  const installed = installFromCatalogue(app.id, 'BIZ-NORTH');
  assert.equal(installed.ok, true, installed.reason);
  const installation = installed.installation;
  const definition = installedDefinition(installation);
  const record = createRecord({installation, app: definition, entityId: entity.id, values: {name: 'Inspect site', duedate: '2026-12-02'}});
  assert.equal(record.ok, true, record.reason);
  assert.ok((installation.events || []).some((event) => event.automation === 'Created notice' && event.recordId === record.record.id));
  const firstRun = runAutomations(installation, definition, {today: '2026-12-03'});
  assert.equal(firstRun.ok, true, firstRun.reason);
  assert.equal(firstRun.ran, 1);
  assert.equal(firstRun.events[0].status, 'completed');
  assert.ok((installation.notifications || []).some((notification) => notification.message === 'Task is due'));
  const secondRun = runAutomations(installation, definition, {today: '2026-12-03'});
  assert.equal(secondRun.ok, true, secondRun.reason);
  assert.equal(secondRun.ran, 0, 'the same scheduled event must not be recorded twice');
  const future = createRecord({installation, app: definition, entityId: entity.id, values: {name: 'Future task', duedate: '2026-12-20'}});
  assert.equal(future.ok, true, future.reason);
  const thirdRun = runAutomations(installation, definition, {today: '2026-12-03'});
  assert.equal(thirdRun.ran, 0, 'a future task must not run early');
});

test('external mappings prepare an inspectable payload and retain an idempotent export event', () => {
  const created = newApp({name: 'Integration probe', key: 'integration_probe'});
  assert.equal(created.ok, true, created.reason);
  const app = created.app;
  assert.equal(addEntity(app, {name: 'Student', plural: 'Students'}).ok, true);
  const entity = app.entities[0];
  assert.equal(addField(app, entity.id, {key: 'balance', label: 'Balance', type: 'currency'}).ok, true);
  const mapping = addIntegration(app, {name: 'Accounts export', entityId: entity.id, target: 'Authorized accounts connector', fields: 'student_name: name, outstanding: balance'});
  assert.equal(mapping.ok, true, mapping.reason);
  const invalid = addIntegration(app, {name: 'Broken', entityId: entity.id, fields: 'name: missing'});
  assert.equal(invalid.ok, false);
  const published = publishApp(app, {visibility: 'official', notes: 'Integration release'});
  assert.equal(published.ok, true, published.reason);
  const installed = installFromCatalogue(app.id, 'BIZ-NORTH');
  assert.equal(installed.ok, true, installed.reason);
  const installation = installed.installation;
  const definition = installedDefinition(installation);
  const record = createRecord({installation, app: definition, entityId: entity.id, values: {name: 'Ayesha Khan', balance: '4500.00'}});
  assert.equal(record.ok, true, record.reason);
  const prepared = integrationPayload(installation, definition, mapping.integration.id, record.record.id);
  assert.equal(prepared.ok, true, prepared.reason);
  assert.deepEqual(prepared.payload, {student_name: 'Ayesha Khan', outstanding: '4500.00'});
  assert.equal(prepared.event.status, 'prepared');
  const replay = integrationPayload(installation, definition, mapping.integration.id, record.record.id);
  assert.equal(replay.ok, true);
  assert.equal(replay.replayed, true);
  assert.equal(installation.integrationLog.length, 1);
});

test('a failed automation retains its reason and can be retried after the mapping is corrected', () => {
  const created = newApp({name: 'Automation retry probe', key: 'automation_retry_probe'});
  assert.equal(created.ok, true, created.reason);
  const app = created.app;
  assert.equal(addEntity(app, {name: 'Dispatch', plural: 'Dispatches'}).ok, true);
  const entity = app.entities[0];
  assert.equal(addAutomation(app, {name: 'Queue dispatch', entityId: entity.id, trigger: 'create', action: 'integration', message: 'Dispatch payload'}).ok, true);
  assert.equal(publishApp(app, {visibility: 'official', notes: 'Retry release'}).ok, true);
  const installed = installFromCatalogue(app.id, 'BIZ-NORTH');
  assert.equal(installed.ok, true, installed.reason);
  const installation = installed.installation;
  const record = createRecord({installation, app: installedDefinition(installation), entityId: entity.id, values: {name: 'Dispatch one'}});
  assert.equal(record.ok, true, record.reason);
  const failed = installation.events.find((event) => event.automation === 'Queue dispatch');
  assert.equal(failed.status, 'failed');
  assert.match(failed.message, /integration mapping/i);
  const retryFailed = retryAutomationEvent(installation, installedDefinition(installation), failed.id);
  assert.equal(retryFailed.ok, true);
  assert.equal(retryFailed.event.status, 'failed');
  assert.equal(retryFailed.event.attempts, 2);
  const mapping = addIntegration(app, {name: 'Dispatch export', entityId: entity.id, fields: 'dispatch_name: name'});
  assert.equal(mapping.ok, true, mapping.reason);
  const retried = retryAutomationEvent(installation, app, failed.id);
  assert.equal(retried.ok, true, retried.reason);
  assert.equal(retried.event.status, 'completed');
  assert.equal(retried.event.attempts, 3);
  assert.ok(installation.integrationLog.some((entry) => entry.integration === 'Dispatch export'));
  assert.equal(retryAutomationEvent(installation, app, failed.id).ok, false);
});
