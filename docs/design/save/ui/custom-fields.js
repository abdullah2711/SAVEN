// System-wide custom form fields. A field belongs to one business form, keeps
// its identity and version history, and is rendered and read through the same
// helpers everywhere so required rules, choice options and archive state agree.
import {CUSTOM_FIELDS} from './accounting-model.js';
import {registerArray} from './transaction.js';

registerArray(CUSTOM_FIELDS, 'custom-fields');

export const CUSTOM_FIELD_FORMS = ['Journal entry', 'Sales invoice', 'Purchase bill', 'Receipt / payment', 'Party', 'Item', 'Cash / bank sub-account', 'Asset', 'Project', 'Employee', 'Tax rule', 'POS profile', 'Payment method', 'Discount rule', 'Sales return', 'Purchase return', 'Sales order', 'Purchase order', 'Warehouse', 'Batch', 'WIP cost', 'WIP release', 'Employment contract', 'Leave request', 'Chart account', 'Advance', 'Tax entry', 'Bill of material', 'Work order', 'Tax authority', 'Account group', 'Payroll run', 'Attendance', 'Commission'];
const TYPES = ['Text', 'Number', 'Date', 'Yes / no', 'Choice', 'Reference'];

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
  if (field.section === undefined) field.section = 'Custom fields';
  if (field.order === undefined) field.order = 0;
  if (field.readOnly === undefined) field.readOnly = false;
  if (field.defaultValue === undefined) field.defaultValue = '';
  if (field.conditionField === undefined) field.conditionField = '';
  if (field.conditionValue === undefined) field.conditionValue = '';
  if (field.permission === undefined) field.permission = '';
  if (field.scope === undefined) field.scope = 'header';
  if (field.dimension === undefined) field.dimension = '';
  if (field.register === undefined) field.register = true;
  if (field.report === undefined) field.report = true;
  if (field.referenceEntity === undefined) field.referenceEntity = '';
  return field;
}

export function allCustomFields() {
  return CUSTOM_FIELDS.map(normalize);
}

export function activeFields(form, scope = '') {
  return allCustomFields().filter((field) => field.form === form && field.active !== false && (!scope || (field.scope || 'header') === scope)).sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
}

export function fieldKey(name) { return 'custom_' + slug(name); }

export function customValues(record = {}, form = '') {
  const out = {};
  for (const field of activeFields(form)) {
    const names = [field.name, ...(field.previousNames || [])];
    let value;
    if (record.custom && Object.prototype.hasOwnProperty.call(record.custom, field.id)) value = record.custom[field.id];
    if (value === undefined) {
      for (const name of names) {
        if (record.custom && Object.prototype.hasOwnProperty.call(record.custom, name)) { value = record.custom[name]; break; }
        if (record[fieldKey(name)] !== undefined) { value = record[fieldKey(name)]; break; }
      }
    }
    out[field.name] = value !== undefined ? value : '';
    out[fieldKey(field.name)] = out[field.name];
  }
  return out;
}

export function customFieldInputs(form, record = {}, {className = '', scope = 'header'} = {}) {
  const fields = activeFields(form, scope);
  if (!fields.length) return '';
  const values = customValues(record, form);
  const allowed = (key) => !key || typeof globalThis.__SAVEN_CAN_FIELD__ !== 'function' || globalThis.__SAVEN_CAN_FIELD__(key);
  const sections = [...new Set(fields.filter((f) => allowed(f.permission)).map((f) => f.section || 'Custom fields'))];
  return sections.map((section) => {
    const rows = fields.filter((f) => (f.section || 'Custom fields') === section && allowed(f.permission));
    if (!rows.length) return '';
    return `<div class="wide" data-custom-section="${escape(section)}"><div class="section-title">${escape(section)}</div><div class="form-grid">${rows.map((field) => {
      const name = fieldKey(field.name);
      const value = values[field.name] ?? field.defaultValue ?? '';
      const required = field.required ? 'required' : '';
      const readOnly = field.readOnly ? 'readonly' : '';
      const help = field.help ? `<small class="secondary">${escape(field.help)}</small>` : '';
      const condition = field.conditionField ? `data-condition-field="${escape(field.conditionField)}" data-condition-value="${escape(field.conditionValue)}"` : '';
      let control;
      if (field.type === 'Number') control = `<input name="${name}" inputmode="decimal" value="${escape(value)}" ${required} ${readOnly}>`;
      else if (field.type === 'Date') control = `<input name="${name}" type="date" value="${escape(value)}" ${required} ${readOnly}>`;
      else if (field.type === 'Yes / no') control = `<select name="${name}" ${required} ${field.readOnly ? 'disabled' : ''}><option value="">—</option><option value="yes" ${value === 'yes' ? 'selected' : ''}>Yes</option><option value="no" ${value === 'no' ? 'selected' : ''}>No</option></select>`;
      else if (field.type === 'Choice') control = `<select name="${name}" ${required} ${field.readOnly ? 'disabled' : ''}><option value="">Choose</option>${(field.options || []).map((option) => `<option value="${escape(option)}" ${String(value) === String(option) ? 'selected' : ''}>${escape(option)}</option>`).join('')}</select>`;
      else if (field.type === 'Reference') control = `<input name="${name}" value="${escape(value)}" placeholder="${escape(field.referenceEntity || 'Reference')}" ${required} ${readOnly}>`;
      else control = `<input name="${name}" maxlength="160" value="${escape(value)}" ${required} ${readOnly}>`;
      return `<label class="${className}" data-custom-field="${escape(field.id)}" data-custom-version="${field.version}" ${condition}>${escape(field.name)}${field.required ? ' *' : ''}${control}${help}${field.dimension ? `<small class="secondary">Accounting dimension · ${escape(field.dimension)}</small>` : ''}</label>`;
    }).join('')}</div></div>`;
  }).join('');
}

export function readCustomFields(source, form, existing = {}) {
  const data = source instanceof FormData ? source : new FormData(source);
  const out = {...(existing || {})};
  for (const field of activeFields(form)) {
    const key = fieldKey(field.name);
    const value = data.has(key) ? String(data.get(key) ?? '') : (out[field.id] ?? out[field.name] ?? '');
    out[field.id] = value;
    out[field.name] = value;
  }
  return out;
}

export function customFieldColumns(form, scope = 'header') {
  return activeFields(form).filter((field) => (scope === 'all' || (field.scope || 'header') === scope) && field.register !== false).map((field) => ({key: fieldKey(field.name), label: field.name, field}));
}

export function customFieldByKey(key) {
  return allCustomFields().find((field) => field.active !== false && fieldKey(field.name) === key) || null;
}

export function customFieldValue(record, field) {
  const values = customValues(record, field.form);
  const value = values[field.name];
  return value === undefined ? '' : value;
}

export function customReportFields(form, scope = 'header') {
  return activeFields(form)
    .filter((field) => (scope === 'all' || (field.scope || 'header') === scope) && field.report !== false)
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
}

export function customFieldCell(record, field) {
  const value = customFieldValue(record, field);
  if (value === '') return '—';
  if (field.type === 'Number' && Number.isFinite(Number(value))) return money(Number(value));
  if (field.type === 'Yes / no') return value === 'yes' ? 'Yes' : value === 'no' ? 'No' : '—';
  return escape(value);
}

export function addCustomField({form, name, type = 'Text', required = false, help = '', options = [], section = 'Custom fields', order = 0, readOnly = false, defaultValue = '', conditionField = '', conditionValue = '', permission = '', scope = 'header', dimension = '', register = true, report = true, referenceEntity = '', actor = 'A. Rehman', at = '2026-11-30'} = {}) {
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
    section: section || 'Custom fields', order: Number(order) || 0, readOnly: Boolean(readOnly), defaultValue: String(defaultValue ?? ''), conditionField: String(conditionField || ''), conditionValue: String(conditionValue || ''), permission: String(permission || ''), scope: scope || 'header', dimension: String(dimension || ''), register: register !== false, report: report !== false, referenceEntity: String(referenceEntity || ''),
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
  const changed = nextName !== field.name || nextType !== field.type || Boolean(patch.required) !== Boolean(field.required) || String(patch.help ?? field.help) !== String(field.help) || nextOptions.join('|') !== (field.options || []).join('|') || (patch.section !== undefined && String(patch.section) !== String(field.section)) || (patch.order !== undefined && Number(patch.order) !== Number(field.order)) || (patch.readOnly !== undefined && Boolean(patch.readOnly) !== Boolean(field.readOnly)) || (patch.defaultValue !== undefined && String(patch.defaultValue) !== String(field.defaultValue)) || (patch.conditionField !== undefined && String(patch.conditionField) !== String(field.conditionField)) || (patch.conditionValue !== undefined && String(patch.conditionValue) !== String(field.conditionValue)) || (patch.permission !== undefined && String(patch.permission) !== String(field.permission)) || (patch.scope !== undefined && String(patch.scope) !== String(field.scope)) || (patch.dimension !== undefined && String(patch.dimension) !== String(field.dimension)) || (patch.referenceEntity !== undefined && String(patch.referenceEntity) !== String(field.referenceEntity));
  if (!changed) return {ok: true, field, unchanged: true};
  if (nextName !== field.name) field.previousNames = [...new Set([...(field.previousNames || []), field.name])];
  Object.assign(field, {
    name: nextName,
    type: nextType,
    required: patch.required !== undefined ? Boolean(patch.required) : field.required,
    help: patch.help !== undefined ? String(patch.help) : field.help,
    options: nextOptions,
    section: patch.section !== undefined ? String(patch.section) : field.section,
    order: patch.order !== undefined ? Number(patch.order) || 0 : field.order,
    readOnly: patch.readOnly !== undefined ? Boolean(patch.readOnly) : field.readOnly,
    defaultValue: patch.defaultValue !== undefined ? String(patch.defaultValue) : field.defaultValue,
    conditionField: patch.conditionField !== undefined ? String(patch.conditionField) : field.conditionField,
    conditionValue: patch.conditionValue !== undefined ? String(patch.conditionValue) : field.conditionValue,
    permission: patch.permission !== undefined ? String(patch.permission) : field.permission,
    scope: patch.scope !== undefined ? String(patch.scope) : field.scope,
    dimension: patch.dimension !== undefined ? String(patch.dimension) : field.dimension,
    register: patch.register !== undefined ? Boolean(patch.register) : field.register,
    report: patch.report !== undefined ? Boolean(patch.report) : field.report,
    referenceEntity: patch.referenceEntity !== undefined ? String(patch.referenceEntity) : field.referenceEntity,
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

export function bindCustomFieldConditions(root) {
  root.querySelectorAll('[data-custom-field][data-condition-field]').forEach((label) => {
    const key = label.dataset.conditionField;
    const source = root.querySelector(`[name="${key}"]`) || root.querySelector(`[name="custom_${key}"]`);
    if (!source) return;
    const apply = () => {
      const wanted = String(label.dataset.conditionValue || '').split(',').map((x) => x.trim()).filter(Boolean);
      const value = String(source.value || '');
      label.hidden = wanted.length ? !wanted.includes(value) : !value;
    };
    source.addEventListener('change', apply);
    source.addEventListener('input', apply);
    apply();
  });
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

export function customFieldSummary(form, record = {}, {label = 'Additional information'} = {}) {
  const fields = activeFields(form, 'header');
  if (!fields.length) return '';
  return `<div class="section-title">${escape(label)}</div><div class="record-summary">${fields.map((field) => `<div><small>${escape(field.name)}</small>${customFieldCell(record, field)}</div>`).join('')}</div>`;
}
