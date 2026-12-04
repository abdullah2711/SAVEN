// Cross-system seeded relationship integrity. Definitions, installed releases,
// operational records, references and Core output fields must all resolve.
import test from 'node:test';
import assert from 'node:assert/strict';
import {STUDIO_INSTALLATIONS, installedDefinition, releaseForVersion, appById, entityById, fieldByKey, recordsFor, STUDIO_RELEASES, validateApp} from '../docs/design/save/ui/studio-model.js';
import {INVOICES} from '../docs/design/save/ui/screens.js';

test('every seeded installation executes a retained release with resolvable records and fields', () => {
  assert.ok(STUDIO_INSTALLATIONS.length > 0);
  for (const installation of STUDIO_INSTALLATIONS) {
    const app = installedDefinition(installation);
    assert.ok(app, `${installation.id} has no installed definition`);
    assert.ok(STUDIO_RELEASES.some((release) => release.id === installation.releaseId), `${installation.id} release is not retained`);
    assert.equal(releaseForVersion(installation.appId, installation.appVersion)?.id, installation.releaseId);
    assert.equal(validateApp(app).ok, true, `${installation.id} definition is invalid`);
    for (const entity of app.entities) {
      const rows = recordsFor(installation, entity.id);
      for (const record of rows) {
        const workflow = (app.workflows || []).find((item) => item.entityId === entity.id);
        if (workflow) assert.ok(workflow.states.includes(record.state), `${installation.id}/${record.id} has state ${record.state} outside its workflow`);
        for (const field of entity.fields) {
          const value = record.values?.[field.key];
          if (field.required && !fieldVisibleForTest(app, field, record.values)) continue;
          if (field.required) assert.ok(value !== undefined && value !== '', `${installation.id}/${record.id}.${field.key} is required`);
          if (field.type === 'reference' && value) {
            const target = entityById(app, field.reference.entityId);
            assert.ok(target, `${entity.name}.${field.key} target is missing`);
            assert.ok(recordsFor(installation, target.id).some((row) => row.id === value && !row.deleted), `${installation.id}/${record.id}.${field.key} references missing ${value}`);
          }
          if (field.type === 'choice' && value) assert.ok(field.options.includes(value), `${installation.id}/${record.id}.${field.key} has invalid choice ${value}`);
        }
      }
    }
    for (const command of app.coreCommands || []) {
      assert.ok(entityById(app, command.entityId), `${installation.id} command entity is missing`);
      assert.ok(fieldByKey(entityById(app, command.entityId), command.outputField), `${installation.id} output field is missing`);
    }
  }
});

test('seeded Core output references never point at missing documents', () => {
  for (const installation of STUDIO_INSTALLATIONS) {
    const app = installedDefinition(installation);
    for (const entity of app.entities) {
      for (const record of recordsFor(installation, entity.id)) {
        for (const command of (app.coreCommands || []).filter((item) => item.entityId === entity.id)) {
          const value = record.values?.[command.outputField];
          if (!value) continue;
          if (/invoice|bill/i.test(command.outputField)) assert.ok(INVOICES.some((invoice) => invoice.id === value), `${installation.id}/${record.id} points at missing ${command.outputField} ${value}`);
        }
      }
    }
  }
});

function fieldVisibleForTest(app, field, values) {
  if (!field.visibleWhen?.field) return true;
  return String(values?.[field.visibleWhen.field] ?? '') === String(field.visibleWhen.value ?? '');
}
