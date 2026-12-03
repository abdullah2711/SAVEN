import test, {beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {FORM_DEFINITIONS, FORM_LAYOUTS, layoutFor, setFormField, resetFormLayout, formDefinitionSummary, orderedStandardFields} from '../docs/design/save/ui/form-definitions.js';
import {CUSTOM_FIELDS} from '../docs/design/save/ui/accounting-model.js';
import {addCustomField, customValues, customFieldInputs} from '../docs/design/save/ui/custom-fields.js';

beforeEach(() => {
  for (const form of Object.keys(FORM_DEFINITIONS)) resetFormLayout(form);
  CUSTOM_FIELDS.splice(0, CUSTOM_FIELDS.length);
});

test('mandatory accounting and authorization fields cannot be hidden or made optional', () => {
  assert.equal(FORM_DEFINITIONS['Sales invoice'].fields.party.mandatory, true);
  assert.equal(setFormField('Sales invoice', 'party', {visible: false}).ok, false);
  assert.equal(setFormField('Sales invoice', 'party', {required: false}).ok, false);
  assert.equal(layoutFor('Sales invoice').fields.party.visible, true);
  assert.equal(layoutFor('Sales invoice').fields.party.required, true);
  assert.equal(setFormField('Sales invoice', 'terms', {visible: false}).ok, true);
  assert.equal(layoutFor('Sales invoice').fields.terms.visible, false);
});

test('standard-field ordering, defaults, read-only and conditional rules are versioned', () => {
  const before = layoutFor('Party').version;
  const first = setFormField('Party', 'contact', {order: 5, defaultValue: 'Finance desk', readOnly: true});
  assert.equal(first.ok, true);
  assert.equal(first.layout.version, before + 1);
  assert.equal(first.layout.fields.contact.order, 5);
  assert.equal(first.layout.fields.contact.defaultValue, 'Finance desk');
  assert.equal(first.layout.fields.contact.readOnly, true);
  const second = setFormField('Party', 'bankAccount', {conditionField: 'kind', conditionValue: 'Bank'});
  assert.equal(second.ok, true);
  assert.equal(second.layout.fields.bankAccount.conditionField, 'kind');
  assert.equal(second.layout.version, before + 2);
  assert.ok(second.layout.history.length >= 3);
  assert.equal(formDefinitionSummary('Party').conditional, 1);
});

test('a form layout can be restored to its default definition', () => {
  setFormField('Party', 'notes', {visible: false});
  assert.equal(layoutFor('Party').fields.notes.visible, false);
  const reset = resetFormLayout('Party');
  assert.equal(reset.ok, true);
  assert.equal(layoutFor('Party').fields.notes.visible, true);
  assert.equal(layoutFor('Party').version, 1);
});

test('ordered standard fields omit hidden fields while retaining section identity', () => {
  setFormField('Party', 'contact', {visible: false});
  const fields = orderedStandardFields('Party', 'contact');
  assert.equal(fields.some((f) => f.key === 'contact'), false);
  assert.ok(fields.every((f) => f.section.id === 'contact'));
});

test('custom values prefer the stable field identity and remain readable after a label rename', () => {
  const created = addCustomField({form: 'Party', name: 'Relationship tier', type: 'Choice', options: ['Gold', 'Silver']});
  const field = created.field;
  const record = {custom: {[field.id]: 'Gold', 'Relationship tier': 'Old label value'}};
  assert.equal(customValues(record, 'Party')['Relationship tier'], 'Gold');
  assert.match(customFieldInputs('Party', record), /data-custom-version="1"/);
  assert.match(customFieldInputs('Party', record), /value="Gold" selected/);
});

test('every customisable Core form has a standard-field definition and every definition is customisable', async () => {
  const {CUSTOM_FIELD_FORMS} = await import('../docs/design/save/ui/custom-fields.js');
  const {FORM_DEFINITIONS} = await import('../docs/design/save/ui/form-definitions.js');
  assert.deepEqual([...CUSTOM_FIELD_FORMS].sort(), Object.keys(FORM_DEFINITIONS).sort());
  assert.ok(CUSTOM_FIELD_FORMS.length >= 25);
});
