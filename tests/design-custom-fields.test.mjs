// System-wide custom form fields: identity, versioning, required rules,
// archive/restore and safe rendering across the supported forms.
import test, {beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {CUSTOM_FIELDS} from '../docs/design/save/ui/accounting-model.js';
import {addCustomField, updateCustomField, archiveCustomField, restoreCustomField, activeFields, allCustomFields, customFieldInputs, customFieldUsage, CUSTOM_FIELD_FORMS} from '../docs/design/save/ui/custom-fields.js';

beforeEach(() => { CUSTOM_FIELDS.splice(0, CUSTOM_FIELDS.length); });

test('a custom field is scoped to one supported form and rejects duplicate labels', () => {
  assert.equal(CUSTOM_FIELD_FORMS.includes('Party'), true);
  const first = addCustomField({form: 'Party', name: 'Relationship tier', type: 'Choice', required: true, options: ['Gold', 'Silver'], help: 'Commercial band'});
  assert.equal(first.ok, true);
  assert.equal(first.field.id, 'CF-001');
  assert.equal(first.field.version, 1);
  assert.equal(first.field.active, true);
  const duplicate = addCustomField({form: 'Party', name: 'relationship tier', type: 'Text'});
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.reason, /already has a field/);
  const otherForm = addCustomField({form: 'Item', name: 'Relationship tier', type: 'Text'});
  assert.equal(otherForm.ok, true);
  const unsupported = addCustomField({form: 'Unknown', name: 'Field'});
  assert.equal(unsupported.ok, false);
  const badChoice = addCustomField({form: 'Party', name: 'Empty choice', type: 'Choice', options: []});
  assert.equal(badChoice.ok, false);
  assert.match(badChoice.reason, /at least one option/);
});

test('rendering carries required state, options and help text for every field type', () => {
  addCustomField({form: 'Sales invoice', name: 'Delivery note', type: 'Text', required: true, help: 'Printed with the invoice'});
  addCustomField({form: 'Sales invoice', name: 'Site code', type: 'Number'});
  addCustomField({form: 'Sales invoice', name: 'Promised date', type: 'Date'});
  addCustomField({form: 'Sales invoice', name: 'Export sale', type: 'Yes / no'});
  addCustomField({form: 'Sales invoice', name: 'Channel', type: 'Choice', options: ['Direct', 'Distributor']});
  const html = customFieldInputs('Sales invoice', {custom: {'Delivery note': 'DN-1', Channel: 'Distributor'}});
  assert.match(html, /name="custom_delivery_note"[^>]*required/);
  assert.match(html, /name="custom_delivery_note"[^>]*value="DN-1"/);
  assert.match(html, /Printed with the invoice/);
  assert.match(html, /name="custom_site_code"[^>]*inputmode="decimal"/);
  assert.match(html, /name="custom_promised_date"[^>]*type="date"/);
  assert.match(html, /name="custom_export_sale"/);
  assert.match(html, /name="custom_channel"/);
  assert.match(html, /value="Distributor" selected/);
});

test('editing increments the version and retains the complete history', () => {
  const created = addCustomField({form: 'Journal entry', name: 'Approval note', type: 'Text', help: 'First help'});
  const updated = updateCustomField(created.field.id, {name: 'Approval reference', required: true, help: 'Second help', summary: 'Renamed for review'});
  assert.equal(updated.ok, true);
  assert.equal(updated.field.name, 'Approval reference');
  assert.equal(updated.field.required, true);
  assert.equal(updated.field.version, 2);
  assert.equal(updated.field.history.length, 2);
  assert.equal(updated.field.history[1].action, 'Updated');
  assert.equal(updated.field.history[1].summary, 'Renamed for review');
  const duplicate = addCustomField({form: 'Journal entry', name: 'Second field'});
  assert.equal(updateCustomField(duplicate.field.id, {name: 'Approval reference'}).ok, false);
});

test('archiving hides the field from new entry while the definition and historical values remain', () => {
  const created = addCustomField({form: 'Party', name: 'Relationship tier', type: 'Choice', options: ['Gold', 'Silver']});
  const party = {code: 'CUS-001', custom: {'Relationship tier': 'Gold'}};
  assert.match(customFieldInputs('Party', party), /Relationship tier/);
  const archived = archiveCustomField(created.field.id, {reason: 'Replaced by segment'});
  assert.equal(archived.ok, true);
  assert.equal(archived.field.active, false);
  assert.equal(archived.field.archiveReason, 'Replaced by segment');
  assert.doesNotMatch(customFieldInputs('Party', party), /Relationship tier/);
  assert.equal(party.custom['Relationship tier'], 'Gold');
  assert.equal(activeFields('Party').length, 0);
  assert.equal(allCustomFields().length, 1);
  const restored = restoreCustomField(created.field.id);
  assert.equal(restored.field.active, true);
  assert.match(customFieldInputs('Party', party), /value="Gold" selected/);
});

test('form usage counts report active, archived and last change per form', () => {
  addCustomField({form: 'Party', name: 'Tier', type: 'Text', at: '2026-11-01'});
  const second = addCustomField({form: 'Party', name: 'Segment', type: 'Text', at: '2026-11-02'});
  archiveCustomField(second.field.id, {at: '2026-11-03'});
  const usage = customFieldUsage('Party');
  assert.equal(usage.total, 2);
  assert.equal(usage.active, 1);
  assert.equal(usage.archived, 1);
  assert.equal(usage.lastChange, '2026-11-03');
});

test('renaming a field keeps the values already stored under the previous label', () => {
  const created = addCustomField({form: 'Party', name: 'Relationship tier', type: 'Choice', options: ['Gold', 'Silver']});
  const party = {code: 'CUS-002', custom: {'Relationship tier': 'Gold'}};
  const updated = updateCustomField(created.field.id, {name: 'Relationship band', help: 'Renamed without losing history'});
  assert.equal(updated.ok, true);
  assert.deepEqual(updated.field.previousNames, ['Relationship tier']);
  assert.match(customFieldInputs('Party', party), /Relationship band/);
  assert.match(customFieldInputs('Party', party), /value="Gold" selected/);
});
