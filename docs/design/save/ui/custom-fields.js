// System-wide custom form fields. A field belongs to one business form, keeps
// its identity and version history, and is rendered and read through the same
// helpers everywhere so required rules, choice options and archive state agree.
import {CUSTOM_FIELDS} from './accounting-model.js';
import {registerArray} from './transaction.js';

registerArray(CUSTOM_FIELDS, 'custom-fields');

export const CUSTOM_FIELD_FORMS = ['Journal entry', 'Sales invoice', 'Purchase bill', 'Receipt / payment', 'Party', 'Item', 'Cash / bank sub-account'];
const TYPES = ['Text', 'Number', 'Date', 'Yes / no', 'Choice'];

const escape = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const slug = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'field';
const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});

function normalize(field, index) {
  if (!field.id) field.id = `CF-${String(index + 1).padStart(3, '0')}`;
  if (field.active === undefined) field.active = field.status !== 'Archived';
  if (!field.version) field.version = 1;
  if (!Array.isArray(field.history)) field.history = [{at: field.createdAt || '2026-11-30', action: 'Created', by: field.createdBy || 'A. Rehman', version: field.version}];
  if (field.type === 'Yes / no' && !Array.isArray(field.options)) field.options = ['yes', 'no'];
  if (field.type === 'Choice' && typeof field.options === 'string') field.options = field.options.split(',').map((x) => x.trim()).filter(Boolean);
  return field;
}

export function allCustomFields() {
  return CUSTOM_FIELDS.map(normalize);
}

export function activeFields(form) {
  return allCustomFields().filter((field) => field.form === form && field.active !== false);
}

export function fieldKey(name) { return 'custom_' + slug(name); }

export function customValues(record = {}, form = '') {
  const out = {};
  for (const field of activeFields(form)) {
    const names = [field.name, ...(field.previousNames || [])];
    let value;
    for (const name of names) {
      if (record.custom && Object.prototype.hasOwnProperty.call(record.custom, name)) { value = record.custom[name]; break; }
      if (record[fieldKey(name)] !== undefined) { value = record[fieldKey(name)]; break; }
    }
    out[field.name] = value !== undefined ? value : '';
    out[fieldKey(field.name)] = out[field.name];
  }
  return out;
}

export function customFieldInputs(form, record = {}, {className = ''} = {}) {
  const fields = activeFields(form);
  if (!fields.length) return '';
  const values = customValues(record, form);
  return fields.map((field) => {
    const name = fieldKey(field.name);
    const value = values[field.name] ?? '';
    const required = field.required ? 'required' : '';
    const help = field.help ? `<small class="secondary">${escape(field.help)}</small>` : '';
    let control;
    if (field.type === 'Number') control = `<input name="${name}" inputmode="decimal" value="${escape(value)}" ${required}>`;
    else if (field.type === 'Date') control = `<input name="${name}" type="date" value="${escape(value)}" ${required}>`;
    else if (field.type === 'Yes / no') control = `<select name="${name}" ${required}><option value="">—</option><option value="yes" ${value === 'yes' ? 'selected' : ''}>Yes</option><option value="no" ${value === 'no' ? 'selected' : ''}>No</option></select>`;
    else if (field.type === 'Choice') control = `<select name="${name}" ${required}><option value="">Choose</option>${(field.options || []).map((option) => `<option value="${escape(option)}" ${String(value) === String(option) ? 'selected' : ''}>${escape(option)}</option>`).join('')}</select>`;
    else control = `<input name="${name}" maxlength="160" value="${escape(value)}" ${required}>`;
    return `<label class="${className}" data-custom-field="${escape(field.id)}">${escape(field.name)}${field.required ? ' *' : ''}${control}${help}</label>`;
  }).join('');
}

export function readCustomFields(source, form, existing = {}) {
  const data = source instanceof FormData ? source : new FormData(source);
  const out = {...(existing || {})};
  for (const field of activeFields(form)) {
    const key = fieldKey(field.name);
    if (data.has(key)) out[field.name] = String(data.get(key) ?? '');
    else if (out[field.name] === undefined) out[field.name] = '';
  }
  return out;
}

export function customFieldColumns(form) {
  return activeFields(form).map((field) => ({key: fieldKey(field.name), label: field.name, field}));
}

export function customFieldCell(record, field) {
  const values = customValues(record, field.form);
  const value = values[field.name];
  if (value === undefined || value === '') return '—';
  if (field.type === 'Number' && Number.isFinite(Number(value))) return money(Number(value));
  if (field.type === 'Yes / no') return value === 'yes' ? 'Yes' : value === 'no' ? 'No' : '—';
  return escape(value);
}

export function addCustomField({form, name, type = 'Text', required = false, help = '', options = [], actor = 'A. Rehman', at = '2026-11-30'} = {}) {
  if (!CUSTOM_FIELD_FORMS.includes(form)) return {ok: false, reason: 'Choose a supported form.'};
  const label = String(name || '').trim();
  if (!label) return {ok: false, reason: 'A field label is required.'};
  if (!TYPES.includes(type)) return {ok: false, reason: 'Choose a supported field type.'};
  if (CUSTOM_FIELDS.some((field) => field.form === form && String(field.name).toLowerCase() === label.toLowerCase())) return {ok: false, reason: `The ${form} form already has a field called ${label}.`};
  const parsedOptions = Array.isArray(options) ? options.filter(Boolean) : String(options || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (type === 'Choice' && !parsedOptions.length) return {ok: false, reason: 'A choice field needs at least one option.'};
  const field = normalize({
    id: 'CF-' + String(CUSTOM_FIELDS.length + 1).padStart(3, '0'),
    form, name: label, type, required: Boolean(required), help: String(help || ''), options: type === 'Choice' ? parsedOptions : type === 'Yes / no' ? ['yes', 'no'] : [],
    active: true, version: 1, createdAt: at, updatedAt: at, createdBy: actor, updatedBy: actor,
    history: [{at, action: 'Created', by: actor, version: 1}],
  }, CUSTOM_FIELDS.length);
  CUSTOM_FIELDS.push(field);
  return {ok: true, field};
}

export function updateCustomField(id, patch = {}, {actor = 'A. Rehman', at = '2026-11-30'} = {}) {
  const field = allCustomFields().find((f) => f.id === id);
  if (!field) return {ok: false, reason: 'Custom field not found.'};
  if (field.active === false) return {ok: false, reason: 'Restore an archived field before editing it.'};
  const nextName = patch.name !== undefined ? String(patch.name).trim() : field.name;
  if (!nextName) return {ok: false, reason: 'A field label is required.'};
  if (CUSTOM_FIELDS.some((f) => f.id !== id && f.form === field.form && String(f.name).toLowerCase() === nextName.toLowerCase())) return {ok: false, reason: `The ${field.form} form already has a field called ${nextName}.`};
  const nextType = patch.type || field.type;
  if (!TYPES.includes(nextType)) return {ok: false, reason: 'Choose a supported field type.'};
  const nextOptions = nextType === 'Choice'
    ? (Array.isArray(patch.options) ? patch.options : String(patch.options ?? (field.options || []).join(',')).split(',')).map((x) => String(x).trim()).filter(Boolean)
    : nextType === 'Yes / no' ? ['yes', 'no'] : [];
  if (nextType === 'Choice' && !nextOptions.length) return {ok: false, reason: 'A choice field needs at least one option.'};
  const changed = nextName !== field.name || nextType !== field.type || Boolean(patch.required) !== Boolean(field.required) || String(patch.help ?? field.help) !== String(field.help) || nextOptions.join('|') !== (field.options || []).join('|');
  if (!changed) return {ok: true, field, unchanged: true};
  if (nextName !== field.name) field.previousNames = [...new Set([...(field.previousNames || []), field.name])];
  Object.assign(field, {
    name: nextName,
    type: nextType,
    required: patch.required !== undefined ? Boolean(patch.required) : field.required,
    help: patch.help !== undefined ? String(patch.help) : field.help,
    options: nextOptions,
    version: Number(field.version || 1) + 1,
    updatedAt: at,
    updatedBy: actor,
  });
  field.history = [...(field.history || []), {at, action: 'Updated', by: actor, version: field.version, summary: patch.summary || 'Field definition changed'}];
  return {ok: true, field};
}

export function archiveCustomField(id, {actor = 'A. Rehman', at = '2026-11-30', reason = 'Archived'} = {}) {
  const field = allCustomFields().find((f) => f.id === id);
  if (!field) return {ok: false, reason: 'Custom field not found.'};
  if (field.active === false) return {ok: true, field, replayed: true};
  field.active = false;
  field.archivedAt = at;
  field.archivedBy = actor;
  field.archiveReason = reason;
  field.history = [...(field.history || []), {at, action: 'Archived', by: actor, version: field.version, summary: reason}];
  return {ok: true, field};
}

export function restoreCustomField(id, {actor = 'A. Rehman', at = '2026-11-30'} = {}) {
  const field = allCustomFields().find((f) => f.id === id);
  if (!field) return {ok: false, reason: 'Custom field not found.'};
  if (field.active !== false) return {ok: true, field, replayed: true};
  field.active = true;
  field.restoredAt = at;
  field.restoredBy = actor;
  field.history = [...(field.history || []), {at, action: 'Restored', by: actor, version: field.version}];
  return {ok: true, field};
}

export function customFieldTypeOptions(selected = 'Text') {
  return TYPES.map((type) => `<option ${type === selected ? 'selected' : ''}>${type}</option>`).join('');
}

export function customFieldUsage(form) {
  const fields = allCustomFields().filter((field) => !form || field.form === form);
  return {
    total: fields.length,
    active: fields.filter((field) => field.active !== false).length,
    archived: fields.filter((field) => field.active === false).length,
    lastChange: fields.flatMap((field) => [field.updatedAt, field.createdAt, field.archivedAt, field.restoredAt, ...(field.history || []).map((entry) => entry.at)]).filter(Boolean).sort().at(-1) || '—',
  };
}
