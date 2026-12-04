// Studio application definitions, installations and runtime primitives.
// Definitions are versioned and inspectable. Application records live inside
// isolated business installations; no Core accounting table is mutated here.
import {registerArray, runTransaction} from './transaction.js';
import {businessById, entitlementFor, platformAudit, currentPlatformBusiness, currentPlatformIdentity, studioCan, studioRoles, membershipFor} from './platform-store.js';
import {COMMAND_BY_ID} from './business-commands.js';

const round = (n) => Math.round((Number(n) || 0) * 100) / 100;
const nowStamp = () => '2026-12-03 ' + new Date().toISOString().slice(11, 19);

export const FIELD_TYPES = ['text', 'integer', 'decimal', 'currency', 'date', 'datetime', 'boolean', 'choice', 'reference', 'attachment', 'calculated'];
export const STUDIO_APPS = [];
export const STUDIO_INSTALLATIONS = [];
export const STUDIO_RELEASES = [];
export const STUDIO_GRANTS = [];
export const STUDIO_AUDIT = [];
export const STUDIO_AI_PROPOSALS = [];
export const STUDIO_AI_RUNS = [];
registerArray(STUDIO_APPS, 'studio-apps');
registerArray(STUDIO_INSTALLATIONS, 'studio-installations');
registerArray(STUDIO_RELEASES, 'studio-releases');
registerArray(STUDIO_GRANTS, 'studio-grants');
registerArray(STUDIO_AUDIT, 'studio-audit');
registerArray(STUDIO_AI_PROPOSALS, 'studio-ai-proposals');
registerArray(STUDIO_AI_RUNS, 'studio-ai-runs');

let RECORD_SEQ = 1000;
let APP_SEQ = 100;
let INSTALL_SEQ = 100;
let GRANT_SEQ = 20;
let RELEASE_SEQ = 20;
const deepClone = (value) => JSON.parse(JSON.stringify(value));
const deepFreeze = (value) => { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); for (const key of Object.keys(value)) deepFreeze(value[key]); } return value; };
const checksum = (value) => { let h = 2166136261; const text = JSON.stringify(value); for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return ('00000000' + (h >>> 0).toString(16)).slice(-8); };
export function releaseForVersion(appId, version) { return STUDIO_RELEASES.find((r) => r.appId === appId && Number(r.version) === Number(version) && r.status === 'Published') || null; }
export function latestRelease(appId) { return STUDIO_RELEASES.filter((r) => r.appId === appId && r.status === 'Published').sort((a, b) => Number(b.version) - Number(a.version))[0] || null; }

function appGrant(app, role, entityId) {
  return (app.permissions || []).find((p) => p.role === role && (p.entities || []).includes(entityId)) || null;
}

export function appRoleFor(app, installation, identityId = currentPlatformIdentity().id) {
  const assigned = installation?.config?.appRoles?.[identityId];
  if (assigned && (app.permissions || []).some((p) => p.role === assigned)) return assigned;
  if (studioCan('studio.build').allowed) return 'Administrator';
  return '';
}

export function appAccess(app, installation, entityId, action, record = null) {
  if (studioCan('app.configure').allowed) return {allowed: true, role: 'Administrator', reason: 'Application administration authority.'};
  if (!studioCan('app.view').allowed) return {allowed: false, role: '', reason: 'This identity has no Studio application access.'};
  const role = appRoleFor(app, installation);
  if (!role) return {allowed: false, role: '', reason: 'No application role is assigned to this identity.'};
  const grant = appGrant(app, role, entityId);
  if (!grant) return {allowed: false, role, reason: `The ${role} role has no access to this entity.`};
  if (!(grant.actions || []).includes(action)) return {allowed: false, role, reason: `The ${role} role cannot ${action} this entity.`};
  if (grant.scope === 'own' && record && record.ownerId && record.ownerId !== currentPlatformIdentity().id) {
    return {allowed: false, role, reason: `The ${role} role may only change records it owns.`};
  }
  return {allowed: true, role, reason: `${role} · ${action} grant${grant.scope === 'own' ? ' (own records)' : ''}.`};
}

export function assignAppRole(installation, app, identityId, role) {
  if (!studioCan('app.configure').allowed) return {ok: false, reason: 'No application administration authority.'};
  if (!membershipFor(identityId, installation.businessId)) return {ok: false, reason: 'The identity has no membership in this business.'};
  if (role && !(app.permissions || []).some((grant) => grant.role === role)) return {ok: false, reason: 'Choose a role configured on this application.'};
  installation.config = installation.config || {};
  installation.config.appRoles = {...(installation.config.appRoles || {})};
  if (role) installation.config.appRoles[identityId] = role;
  else delete installation.config.appRoles[identityId];
  auditStudio('Application role assigned', `${app.name} · ${identityId} · ${role || 'No application role'}`);
  return {ok: true, roles: installation.config.appRoles};
}

export function visibleRecordsFor(installation, app, entityId) {
  const rows = recordsFor(installation, entityId).filter((r) => !r.deleted);
  if (studioCan('app.configure').allowed) return rows;
  const access = appAccess(app, installation, entityId, 'view');
  if (!access.allowed) return [];
  const grant = appGrant(app, access.role, entityId);
  return grant?.scope === 'own' ? rows.filter((r) => r.ownerId === currentPlatformIdentity().id) : rows;
}

export function fieldVisible(field, values = {}) {
  if (!field?.visibleWhen?.field) return true;
  return String(values?.[field.visibleWhen.field] ?? '') === String(field.visibleWhen.value ?? '');
}
export function installedDefinition(installation) {
  if (!installation) return null;
  const release = installation.releaseId ? STUDIO_RELEASES.find((r) => r.id === installation.releaseId) : releaseForVersion(installation.appId, installation.appVersion);
  return release?.definition || null;
}


const fld = (appKey, entityKey, key, label, type = 'text', extra = {}) => ({
  id: `FLD-${appKey}-${entityKey}-${key}`.toUpperCase(),
  key, label, type,
  required: Boolean(extra.required),
  unique: Boolean(extra.unique),
  readOnly: Boolean(extra.readOnly),
  options: extra.options || [],
  reference: extra.reference || null,
  formula: extra.formula || '',
  defaultValue: extra.defaultValue ?? '',
  help: extra.help || '',
  section: extra.section || 'Details',
  order: Number(extra.order || 0),
  permission: extra.permission || '',
  register: extra.register !== false,
  report: extra.report !== false,
  scope: extra.scope || 'header',
  visibleWhen: extra.visibleWhen || null,
  readOnlyIn: extra.readOnlyIn || [],
  format: extra.format || '',
  dimension: extra.dimension || '',
});

const entity = (appKey, key, name, plural, fields, extra = {}) => ({
  id: `ENT-${appKey}-${key}`.toUpperCase(),
  key, name, plural,
  labelField: extra.labelField || fields[0]?.key,
  fields,
  relationships: extra.relationships || [],
  title: extra.title || name,
});

const register = (appKey, entityDef, extra = {}) => ({
  id: `REG-${appKey}-${entityDef.key}`.toUpperCase(),
  entityId: entityDef.id,
  name: extra.name || entityDef.plural,
  columns: extra.columns || entityDef.fields.filter((f) => f.register).slice(0, 7).map((f) => f.key),
  filters: extra.filters || entityDef.fields.filter((f) => ['choice', 'boolean', 'date'].includes(f.type)).slice(0, 2).map((f) => f.key),
  sort: extra.sort || {key: entityDef.fields[0]?.key || 'id', dir: 'asc'},
  pageSize: Number(extra.pageSize || 20),
  searchFields: extra.searchFields || entityDef.fields.filter((f) => f.type === 'text').slice(0, 3).map((f) => f.key),
});

const form = (appKey, entityDef, extra = {}) => ({
  id: `FRM-${appKey}-${entityDef.key}`.toUpperCase(),
  entityId: entityDef.id,
  name: extra.name || entityDef.name,
  sections: extra.sections || [...new Set(entityDef.fields.map((f) => f.section || 'Details'))].map((label, index) => ({
    id: `SEC-${appKey}-${entityDef.key}-${index + 1}`.toUpperCase(),
    label,
    fields: entityDef.fields.filter((f) => (f.section || 'Details') === label).map((f) => f.key),
  })),
  actions: extra.actions || ['save', 'submit'],
});

const workflow = (appKey, entityDef, states, transitions, extra = {}) => ({
  id: `WF-${appKey}-${entityDef.key}`.toUpperCase(),
  entityId: entityDef.id,
  name: extra.name || `${entityDef.name} workflow`,
  initial: states[0],
  states,
  transitions,
});

const transition = (appKey, from, to, label, extra = {}) => ({
  id: `TR-${appKey}-${String(from).replace(/\W+/g, '').toUpperCase()}-${String(to).replace(/\W+/g, '').toUpperCase()}`,
  from, to, label,
  permission: extra.permission || 'submit',
  requires: extra.requires || [],
  set: extra.set || {},
  notification: extra.notification || '',
});

function seeder(appKey, installations) {
  return {appKey, installations};
}

/* ------------------------------------------------------------- recruitment */
const recruitmentEntities = [
  entity('recruit', 'job', 'Job', 'Jobs', [
    fld('recruit', 'job', 'title', 'Job title', 'text', {required: true, unique: true, section: 'Job'}),
    fld('recruit', 'job', 'department', 'Department', 'choice', {required: true, options: ['Sales', 'Operations', 'Finance', 'Technology', 'Support'], section: 'Job'}),
    fld('recruit', 'job', 'location', 'Location', 'text', {required: true, section: 'Job'}),
    fld('recruit', 'job', 'employmentType', 'Employment type', 'choice', {options: ['Permanent', 'Contract', 'Part time'], defaultValue: 'Permanent', section: 'Job'}),
    fld('recruit', 'job', 'openings', 'Openings', 'integer', {required: true, section: 'Job'}),
    fld('recruit', 'job', 'closesOn', 'Closes on', 'date', {section: 'Job'}),
    fld('recruit', 'job', 'hiringManager', 'Hiring manager', 'text', {section: 'Job'}),
    fld('recruit', 'job', 'description', 'Description', 'text', {section: 'Description', scope: 'header'}),
  ]),
  entity('recruit', 'applicant', 'Applicant', 'Applicants', [
    fld('recruit', 'applicant', 'name', 'Applicant name', 'text', {required: true, section: 'Applicant'}),
    fld('recruit', 'applicant', 'email', 'Email', 'text', {required: true, unique: true, section: 'Applicant'}),
    fld('recruit', 'applicant', 'phone', 'Phone', 'text', {section: 'Applicant'}),
    fld('recruit', 'applicant', 'job', 'Job', 'reference', {required: true, reference: {entityId: 'ENT-RECRUIT-JOB', labelField: 'title'}, section: 'Application'}),
    fld('recruit', 'applicant', 'source', 'Source', 'choice', {options: ['Website', 'Referral', 'Agency', 'Walk-in'], section: 'Application'}),
    fld('recruit', 'applicant', 'appliedOn', 'Applied on', 'date', {required: true, section: 'Application'}),
    fld('recruit', 'applicant', 'rating', 'Rating', 'decimal', {section: 'Assessment'}),
    fld('recruit', 'applicant', 'notes', 'Notes', 'text', {section: 'Assessment'}),
  ]),
  entity('recruit', 'interview', 'Interview', 'Interviews', [
    fld('recruit', 'interview', 'applicant', 'Applicant', 'reference', {required: true, reference: {entityId: 'ENT-RECRUIT-APPLICANT', labelField: 'name'}, section: 'Interview'}),
    fld('recruit', 'interview', 'scheduledAt', 'Scheduled at', 'datetime', {required: true, section: 'Interview'}),
    fld('recruit', 'interview', 'interviewer', 'Interviewer', 'text', {required: true, section: 'Interview'}),
    fld('recruit', 'interview', 'mode', 'Mode', 'choice', {options: ['On site', 'Video', 'Phone'], defaultValue: 'Video', section: 'Interview'}),
    fld('recruit', 'interview', 'outcome', 'Outcome', 'choice', {options: ['Pending', 'Pass', 'Hold', 'Fail'], defaultValue: 'Pending', section: 'Outcome'}),
    fld('recruit', 'interview', 'feedback', 'Feedback', 'text', {section: 'Outcome'}),
  ]),
];
const recruitmentApp = {
  id: 'APP-RECRUIT', key: 'recruitment', name: 'Recruitment and hiring', description: 'Jobs, applicants, interview scheduling and hiring decisions for a standalone recruitment operation.',
  ownerType: 'publisher', ownerBusinessId: 'BIZ-ECON', publisherName: 'Economic Systems', visibility: 'official', status: 'published', version: 2,
  template: 'recruitment', entities: recruitmentEntities,
  forms: recruitmentEntities.map((e) => form('recruit', e)),
  registers: recruitmentEntities.map((e) => register('recruit', e)),
  workflows: [
    workflow('recruit', recruitmentEntities[0], ['Draft', 'Open', 'Closed'], [transition('recruit', 'Draft', 'Open', 'Open job', {requires: ['title', 'department', 'openings'], notification: 'Hiring manager notified'}), transition('recruit', 'Open', 'Closed', 'Close job', {requires: []})]),
    workflow('recruit', recruitmentEntities[1], ['New', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'], [transition('recruit', 'New', 'Screening', 'Start screening'), transition('recruit', 'Screening', 'Interview', 'Invite to interview', {requires: ['job', 'email']}), transition('recruit', 'Interview', 'Offer', 'Make offer'), transition('recruit', 'Offer', 'Hired', 'Accept and hire', {permission: 'approve'}), transition('recruit', 'Screening', 'Rejected', 'Reject', {permission: 'approve'}), transition('recruit', 'Interview', 'Rejected', 'Reject after interview', {permission: 'approve'})]),
    workflow('recruit', recruitmentEntities[2], ['Scheduled', 'Completed', 'Cancelled'], [transition('recruit', 'Scheduled', 'Completed', 'Record outcome', {requires: ['outcome', 'feedback']}), transition('recruit', 'Scheduled', 'Cancelled', 'Cancel interview')]),
  ],
  permissions: [
    {role: 'Recruiter', actions: ['view', 'create', 'edit', 'submit', 'export'], entities: ['ENT-RECRUIT-JOB', 'ENT-RECRUIT-APPLICANT', 'ENT-RECRUIT-INTERVIEW']},
    {role: 'Hiring manager', actions: ['view', 'approve', 'export'], entities: ['ENT-RECRUIT-JOB', 'ENT-RECRUIT-APPLICANT']},
    {role: 'Interviewer', actions: ['view', 'edit'], entities: ['ENT-RECRUIT-INTERVIEW']},
    {role: 'Applicant', actions: ['view', 'create', 'edit'], entities: ['ENT-RECRUIT-APPLICANT'], scope: 'own'},
  ],
  validations: [
    {id: 'VAL-RECRUIT-1', entityId: 'ENT-RECRUIT-APPLICANT', field: 'email', type: 'expression', expression: 'email includes @', message: 'A valid email address is required.'},
    {id: 'VAL-RECRUIT-2', entityId: 'ENT-RECRUIT-JOB', field: 'openings', type: 'min', value: 1, message: 'At least one opening is required.'},
  ],
  documents: [{id: 'DOC-RECRUIT-OFFER', entityId: 'ENT-RECRUIT-APPLICANT', name: 'Offer letter', format: 'A4', fields: ['name', 'job']}],
  reports: [{id: 'RPT-RECRUIT-PIPELINE', name: 'Applicant pipeline', entityId: 'ENT-RECRUIT-APPLICANT', columns: [{label: 'Job', field: 'job'}, {label: 'Source', field: 'source'}, {label: 'Applied on', field: 'appliedOn'}, {label: 'Rating', field: 'rating', numeric: true}]}],
  coreCommands: [],
  versions: [{version: 2, at: '2026-11-28', status: 'Published', summary: 'Interview scheduling and hiring outcomes'}, {version: 1, at: '2026-10-20', status: 'Published', summary: 'Initial jobs and applicants'}],
  createdAt: '2026-10-20', updatedAt: '2026-11-28',
};

/* ------------------------------------------------------------ school fees */
const schoolEntities = [
  entity('school', 'guardian', 'Guardian', 'Guardians', [
    fld('school', 'guardian', 'name', 'Guardian name', 'text', {required: true, section: 'Guardian'}),
    fld('school', 'guardian', 'phone', 'Phone', 'text', {required: true, section: 'Guardian'}),
    fld('school', 'guardian', 'email', 'Email', 'text', {section: 'Guardian'}),
    fld('school', 'guardian', 'address', 'Address', 'text', {section: 'Guardian'}),
  ]),
  entity('school', 'student', 'Student', 'Students', [
    fld('school', 'student', 'admissionNo', 'Admission no.', 'text', {required: true, unique: true, section: 'Student'}),
    fld('school', 'student', 'name', 'Student name', 'text', {required: true, section: 'Student'}),
    fld('school', 'student', 'guardian', 'Guardian', 'reference', {required: true, reference: {entityId: 'ENT-SCHOOL-GUARDIAN', labelField: 'name'}, section: 'Student'}),
    fld('school', 'student', 'className', 'Class', 'choice', {required: true, options: ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5'], section: 'Student'}),
    fld('school', 'student', 'status', 'Status', 'choice', {options: ['Active', 'Left', 'Graduated'], defaultValue: 'Active', section: 'Student'}),
    fld('school', 'student', 'joinedOn', 'Joined on', 'date', {section: 'Student'}),
    fld('school', 'student', 'concession', 'Concession %', 'decimal', {section: 'Fees'}),
  ]),
  entity('school', 'feeplan', 'Fee plan', 'Fee plans', [
    fld('school', 'feeplan', 'name', 'Plan name', 'text', {required: true, section: 'Plan'}),
    fld('school', 'feeplan', 'className', 'Class', 'choice', {required: true, options: ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5'], section: 'Plan'}),
    fld('school', 'feeplan', 'term', 'Term', 'choice', {required: true, options: ['Term 1', 'Term 2', 'Term 3'], section: 'Plan'}),
    fld('school', 'feeplan', 'tuition', 'Tuition', 'currency', {required: true, section: 'Plan'}),
    fld('school', 'feeplan', 'transport', 'Transport', 'currency', {section: 'Plan'}),
    fld('school', 'feeplan', 'dueDay', 'Due day', 'integer', {defaultValue: 10, section: 'Plan'}),
  ]),
  entity('school', 'feebill', 'Fee bill', 'Fee bills', [
    fld('school', 'feebill', 'student', 'Student', 'reference', {required: true, reference: {entityId: 'ENT-SCHOOL-STUDENT', labelField: 'name'}, section: 'Bill'}),
    fld('school', 'feebill', 'guardian', 'Guardian', 'reference', {required: true, reference: {entityId: 'ENT-SCHOOL-GUARDIAN', labelField: 'name'}, section: 'Bill'}),
    fld('school', 'feebill', 'revenueItem', 'Revenue item', 'choice', {options: ['Consulting hour', 'Implementation service'], defaultValue: 'Consulting hour', section: 'Bill'}),
    fld('school', 'feebill', 'plan', 'Fee plan', 'reference', {required: true, reference: {entityId: 'ENT-SCHOOL-FEEPLAN', labelField: 'name'}, section: 'Bill'}),
    fld('school', 'feebill', 'period', 'Period', 'text', {required: true, section: 'Bill'}),
    fld('school', 'feebill', 'amount', 'Amount', 'currency', {required: true, section: 'Bill'}),
    fld('school', 'feebill', 'concession', 'Concession', 'currency', {section: 'Bill'}),
    fld('school', 'feebill', 'net', 'Net payable', 'calculated', {formula: 'amount - concession', format: 'currency', section: 'Bill'}),
    fld('school', 'feebill', 'dueDate', 'Due date', 'date', {required: true, section: 'Bill'}),
    fld('school', 'feebill', 'internalNote', 'Internal note', 'text', {section: 'Bill'}),
    fld('school', 'feebill', 'coreInvoice', 'Core invoice', 'text', {readOnly: true, section: 'Accounting'}),
  ]),
  entity('school', 'payment', 'Fee payment', 'Fee payments', [
    fld('school', 'payment', 'student', 'Student', 'reference', {required: true, reference: {entityId: 'ENT-SCHOOL-STUDENT', labelField: 'name'}, section: 'Payment'}),
    fld('school', 'payment', 'bill', 'Fee bill', 'reference', {required: true, reference: {entityId: 'ENT-SCHOOL-FEEBILL', labelField: 'period'}, section: 'Payment'}),
    fld('school', 'payment', 'amount', 'Amount', 'currency', {required: true, section: 'Payment'}),
    fld('school', 'payment', 'method', 'Method', 'choice', {options: ['Cash', 'Bank transfer', 'Card'], section: 'Payment'}),
    fld('school', 'payment', 'receivedOn', 'Received on', 'date', {required: true, section: 'Payment'}),
    fld('school', 'payment', 'guardianName', 'Guardian for receipt', 'text', {required: true, defaultValue: 'Imran Yousuf', section: 'Accounting'}),
    fld('school', 'payment', 'coreReceipt', 'Core receipt', 'text', {readOnly: true, section: 'Accounting'}),
  ]),
];
const schoolApp = {
  id: 'APP-SCHOOL', key: 'school', name: 'School fees and students', description: 'Student, guardian, fee-plan and collection workflow with an optional authorised Core invoice command.',
  ownerType: 'publisher', ownerBusinessId: 'BIZ-ECON', publisherName: 'Economic Systems', visibility: 'official', status: 'published', version: 1,
  template: 'school', entities: schoolEntities,
  forms: schoolEntities.map((e) => form('school', e)),
  registers: schoolEntities.map((e) => register('school', e)),
  workflows: [
    workflow('school', schoolEntities[3], ['Draft', 'Issued', 'Part paid', 'Paid'], [transition('school', 'Draft', 'Issued', 'Issue fee bill', {requires: ['student', 'plan', 'amount', 'dueDate'], notification: 'Guardian notified'}), transition('school', 'Issued', 'Part paid', 'Record part payment'), transition('school', 'Part paid', 'Paid', 'Mark paid')]),
  ],
  permissions: [
    {role: 'Registrar', actions: ['view', 'create', 'edit', 'submit', 'export'], entities: ['ENT-SCHOOL-STUDENT', 'ENT-SCHOOL-GUARDIAN']},
    {role: 'Bursar', actions: ['view', 'create', 'edit', 'submit', 'approve', 'export'], entities: ['ENT-SCHOOL-FEEPLAN', 'ENT-SCHOOL-FEEBILL', 'ENT-SCHOOL-PAYMENT']},
  ],
  validations: [
    {id: 'VAL-SCHOOL-1', entityId: 'ENT-SCHOOL-FEEBILL', field: 'amount', type: 'min', value: 1, message: 'A fee bill must be greater than zero.'},
    {id: 'VAL-SCHOOL-2', entityId: 'ENT-SCHOOL-STUDENT', field: 'admissionNo', type: 'unique', message: 'Admission number must be unique.'},
  ],
  documents: [{id: 'DOC-SCHOOL-BILL', entityId: 'ENT-SCHOOL-FEEBILL', name: 'Fee bill', format: 'A4', fields: ['student', 'period', 'amount', 'concession', 'net', 'dueDate']}],
  reports: [{id: 'RPT-SCHOOL-COLLECTION', name: 'Fee billing and collection', entityId: 'ENT-SCHOOL-FEEBILL', columns: [{label: 'Due date', field: 'dueDate'}, {label: 'Charged', field: 'amount', numeric: true, format: 'currency'}, {label: 'Concessions', field: 'concession', numeric: true, format: 'currency'}, {label: 'Net', field: 'net', numeric: true, format: 'currency'}, {label: 'Collected', type: 'related-sum', entityId: 'ENT-SCHOOL-PAYMENT', foreignKey: 'bill', field: 'amount', numeric: true, format: 'currency'}, {label: 'Outstanding', type: 'difference', left: 'Net', right: 'Collected', numeric: true, format: 'currency'}]}, {id: 'RPT-SCHOOL-RECEIPTS', name: 'Fee receipts', entityId: 'ENT-SCHOOL-PAYMENT', columns: [{label: 'Fee bill', field: 'bill'}, {label: 'Received on', field: 'receivedOn'}, {label: 'Method', field: 'method'}, {label: 'Amount', field: 'amount', numeric: true, format: 'currency'}]}],
  coreCommands: [{id: 'CMD-SCHOOL-INVOICE', label: 'Create Core sales invoice', command: 'sales.invoice.create', entityId: 'ENT-SCHOOL-FEEBILL', outputField: 'coreInvoice', mapping: {party: {reference: 'guardian', property: 'name'}, date: {today: true}, due: {field: 'dueDate'}, description: {field: 'period'}, reference: {source: 'record'}, lines: [{item: {field: 'revenueItem'}, qty: {literal: 1}, price: {field: 'net'}, tax: {literal: 0}}]}, requiresCore: true}, {id: 'CMD-SCHOOL-RECEIPT', label: 'Record Core fee receipt', command: 'payments.receipt.allocate', entityId: 'ENT-SCHOOL-PAYMENT', outputField: 'coreReceipt', mapping: {party: {field: 'guardianName'}, date: {field: 'receivedOn'}, cashAccount: {literal: 'CB-0001'}, reference: {source: 'record'}, allocations: [{document: {reference: 'bill', property: 'coreInvoice'}, amount: {field: 'amount'}}]}, requiresCore: true}],
  versions: [{version: 1, at: '2026-11-12', status: 'Published', summary: 'Initial fee billing and collections'}],
  createdAt: '2026-11-12', updatedAt: '2026-11-12',
};

/* ------------------------------------------------------- construction */
const constructionEntities = [
  entity('build', 'contract', 'Contract', 'Contracts', [
    fld('build', 'contract', 'code', 'Contract code', 'text', {required: true, unique: true, section: 'Contract'}),
    fld('build', 'contract', 'project', 'Project', 'text', {required: true, section: 'Contract'}),
    fld('build', 'contract', 'client', 'Client', 'text', {required: true, section: 'Contract'}),
    fld('build', 'contract', 'contractValue', 'Contract value', 'currency', {required: true, section: 'Contract'}),
    fld('build', 'contract', 'startDate', 'Start date', 'date', {section: 'Contract'}),
    fld('build', 'contract', 'endDate', 'End date', 'date', {section: 'Contract'}),
    fld('build', 'contract', 'retentionPct', 'Retention %', 'decimal', {defaultValue: 5, section: 'Contract'}),
  ]),
  entity('build', 'boq', 'BOQ line', 'BOQ lines', [
    fld('build', 'boq', 'contract', 'Contract', 'reference', {required: true, reference: {entityId: 'ENT-BUILD-CONTRACT', labelField: 'code'}, section: 'BOQ'}),
    fld('build', 'boq', 'itemCode', 'Item code', 'text', {required: true, section: 'BOQ'}),
    fld('build', 'boq', 'description', 'Description', 'text', {required: true, section: 'BOQ'}),
    fld('build', 'boq', 'unit', 'Unit', 'text', {section: 'BOQ'}),
    fld('build', 'boq', 'qty', 'Quantity', 'decimal', {required: true, section: 'BOQ'}),
    fld('build', 'boq', 'rate', 'Rate', 'currency', {required: true, section: 'BOQ'}),
    fld('build', 'boq', 'amount', 'Amount', 'calculated', {formula: 'qty * rate', section: 'BOQ'}),
  ]),
  entity('build', 'claim', 'Progress claim', 'Progress claims', [
    fld('build', 'claim', 'contract', 'Contract', 'reference', {required: true, reference: {entityId: 'ENT-BUILD-CONTRACT', labelField: 'code'}, section: 'Claim'}),
    fld('build', 'claim', 'period', 'Period', 'text', {required: true, section: 'Claim'}),
    fld('build', 'claim', 'measuredValue', 'Measured work', 'currency', {required: true, section: 'Claim'}),
    fld('build', 'claim', 'materials', 'Materials on site', 'currency', {section: 'Claim'}),
    fld('build', 'claim', 'retention', 'Retention', 'currency', {section: 'Claim'}),
    fld('build', 'claim', 'netClaim', 'Net claim', 'calculated', {formula: 'measuredValue + materials - retention', format: 'currency', section: 'Claim'}),
    fld('build', 'claim', 'coreInvoice', 'Core invoice', 'text', {readOnly: true, section: 'Accounting'}),
  ]),
  entity('build', 'certification', 'Certification', 'Certifications', [
    fld('build', 'certification', 'claim', 'Progress claim', 'reference', {required: true, reference: {entityId: 'ENT-BUILD-CLAIM', labelField: 'period'}, section: 'Certification'}),
    fld('build', 'certification', 'certifiedBy', 'Certified by', 'text', {required: true, section: 'Certification'}),
    fld('build', 'certification', 'certifiedOn', 'Certified on', 'date', {required: true, section: 'Certification'}),
    fld('build', 'certification', 'certifiedAmount', 'Certified amount', 'currency', {required: true, section: 'Certification'}),
    fld('build', 'certification', 'notes', 'Notes', 'text', {section: 'Certification'}),
  ]),
];
const constructionApp = {
  id: 'APP-BUILD', key: 'construction', name: 'Construction progress', description: 'Contracts, BOQ, measured work, progress claims and certifications with optional Core invoicing.',
  ownerType: 'publisher', ownerBusinessId: 'BIZ-ECON', publisherName: 'Economic Systems', visibility: 'official', status: 'published', version: 1,
  template: 'construction', entities: constructionEntities,
  forms: constructionEntities.map((e) => form('build', e)),
  registers: constructionEntities.map((e) => register('build', e)),
  workflows: [
    workflow('build', constructionEntities[2], ['Draft', 'Submitted', 'Certified', 'Invoiced'], [transition('build', 'Draft', 'Submitted', 'Submit claim', {requires: ['contract', 'period', 'measuredValue']}), transition('build', 'Submitted', 'Certified', 'Certify claim', {permission: 'approve', requires: ['measuredValue']}), transition('build', 'Certified', 'Invoiced', 'Invoice certified claim', {permission: 'approve'})]),
  ],
  permissions: [
    {role: 'Quantity surveyor', actions: ['view', 'create', 'edit', 'submit', 'export'], entities: ['ENT-BUILD-CONTRACT', 'ENT-BUILD-BOQ', 'ENT-BUILD-CLAIM']},
    {role: 'Certifier', actions: ['view', 'approve', 'export'], entities: ['ENT-BUILD-CLAIM', 'ENT-BUILD-CERTIFICATION']},
  ],
  validations: [{id: 'VAL-BUILD-1', entityId: 'ENT-BUILD-CLAIM', field: 'measuredValue', type: 'min', value: 1, message: 'Measured work must be greater than zero.'}],
  documents: [{id: 'DOC-BUILD-CERT', entityId: 'ENT-BUILD-CERTIFICATION', name: 'Certification', format: 'A4', fields: ['claim', 'certifiedBy', 'certifiedAmount']}],
  reports: [{id: 'RPT-BUILD-CLAIMS', name: 'Progress claims and certification', entityId: 'ENT-BUILD-CLAIM', columns: [{label: 'Period', field: 'period'}, {label: 'Measured value', field: 'measuredValue', numeric: true, format: 'currency'}, {label: 'Materials', field: 'materials', numeric: true, format: 'currency'}, {label: 'Retention', field: 'retention', numeric: true, format: 'currency'}, {label: 'Net claim', field: 'netClaim', numeric: true, format: 'currency'}, {label: 'Certified', type: 'related-sum', entityId: 'ENT-BUILD-CERTIFICATION', foreignKey: 'claim', field: 'certifiedAmount', numeric: true, format: 'currency'}, {label: 'Uncertified', type: 'difference', left: 'Net claim', right: 'Certified', numeric: true, format: 'currency'}]}],
  coreCommands: [{id: 'CMD-BUILD-INVOICE', label: 'Create Core sales invoice', command: 'sales.invoice.create', entityId: 'ENT-BUILD-CLAIM', outputField: 'coreInvoice', mapping: {party: {reference: 'contract', property: 'client'}, date: {today: true}, due: {today: true}, description: {field: 'period'}, reference: {source: 'record'}, lines: [{item: {literal: 'SRV-CONSULT'}, qty: {literal: 1}, price: {field: 'netClaim'}, tax: {literal: 0}}]}, requiresCore: true}],
  versions: [{version: 1, at: '2026-11-18', status: 'Published', summary: 'Initial progress certification'}],
  createdAt: '2026-11-18', updatedAt: '2026-11-18',
};

/* ------------------------------------------------------------- lease */
const leaseEntities = [
  entity('lease', 'lease', 'Lease', 'Leases', [
    fld('lease', 'lease', 'code', 'Lease code', 'text', {required: true, unique: true, section: 'Lease'}),
    fld('lease', 'lease', 'lessee', 'Lessee', 'text', {required: true, section: 'Lease'}),
    fld('lease', 'lease', 'asset', 'Leased asset', 'text', {required: true, section: 'Lease'}),
    fld('lease', 'lease', 'startDate', 'Start date', 'date', {required: true, section: 'Lease'}),
    fld('lease', 'lease', 'endDate', 'End date', 'date', {required: true, section: 'Lease'}),
    fld('lease', 'lease', 'monthlyPayment', 'Monthly payment', 'currency', {required: true, section: 'Lease'}),
    fld('lease', 'lease', 'discountRate', 'Discount rate %', 'decimal', {defaultValue: 10, section: 'Lease'}),
    fld('lease', 'lease', 'liability', 'Opening liability', 'currency', {section: 'Lease'}),
    fld('lease', 'lease', 'policy', 'Accounting policy', 'choice', {options: ['IFRS 16 style', 'Operating lease review', 'Local policy review'], defaultValue: 'IFRS 16 style', section: 'Policy'}),
  ]),
  entity('lease', 'schedule', 'Payment schedule', 'Payment schedules', [
    fld('lease', 'schedule', 'lease', 'Lease', 'reference', {required: true, reference: {entityId: 'ENT-LEASE-LEASE', labelField: 'code'}, section: 'Schedule'}),
    fld('lease', 'schedule', 'dueDate', 'Due date', 'date', {required: true, section: 'Schedule'}),
    fld('lease', 'schedule', 'payment', 'Payment', 'currency', {required: true, section: 'Schedule'}),
    fld('lease', 'schedule', 'interest', 'Interest', 'currency', {section: 'Schedule'}),
    fld('lease', 'schedule', 'principal', 'Principal', 'calculated', {formula: 'payment - interest', section: 'Schedule'}),
    fld('lease', 'schedule', 'closingLiability', 'Closing liability', 'currency', {section: 'Schedule'}),
  ]),
  entity('lease', 'proposal', 'Accounting proposal', 'Accounting proposals', [
    fld('lease', 'proposal', 'lease', 'Lease', 'reference', {required: true, reference: {entityId: 'ENT-LEASE-LEASE', labelField: 'code'}, section: 'Proposal'}),
    fld('lease', 'proposal', 'period', 'Period', 'text', {required: true, section: 'Proposal'}),
    fld('lease', 'proposal', 'type', 'Type', 'choice', {required: true, options: ['Interest', 'Depreciation', 'Payment'], section: 'Proposal'}),
    fld('lease', 'proposal', 'amount', 'Amount', 'currency', {required: true, section: 'Proposal'}),
    fld('lease', 'proposal', 'debitAccount', 'Debit account', 'text', {defaultValue: '503002', section: 'Accounting'}),
    fld('lease', 'proposal', 'creditAccount', 'Credit account', 'text', {defaultValue: '201001', section: 'Accounting'}),
    fld('lease', 'proposal', 'journalRef', 'Core journal', 'text', {readOnly: true, section: 'Accounting'}),
  ]),
];
const leaseApp = {
  id: 'APP-LEASE', key: 'lease', name: 'Lease accounting support', description: 'Lease terms, payment schedules and accounting proposals. Policy assumptions require professional validation.',
  ownerType: 'publisher', ownerBusinessId: 'BIZ-ECON', publisherName: 'Economic Systems', visibility: 'official', status: 'published', version: 1,
  template: 'lease', entities: leaseEntities,
  forms: leaseEntities.map((e) => form('lease', e)),
  registers: leaseEntities.map((e) => register('lease', e)),
  workflows: [workflow('lease', leaseEntities[2], ['Proposed', 'Approved', 'Posted', 'Rejected'], [transition('lease', 'Proposed', 'Approved', 'Approve proposal', {permission: 'approve'}), transition('lease', 'Approved', 'Posted', 'Post to Core journal', {permission: 'approve'}), transition('lease', 'Proposed', 'Rejected', 'Reject proposal', {permission: 'approve'})])],
  permissions: [{role: 'Lease accountant', actions: ['view', 'create', 'edit', 'submit', 'approve', 'export'], entities: ['ENT-LEASE-LEASE', 'ENT-LEASE-SCHEDULE', 'ENT-LEASE-PROPOSAL']}],
  validations: [{id: 'VAL-LEASE-1', entityId: 'ENT-LEASE-SCHEDULE', field: 'payment', type: 'min', value: 1, message: 'Scheduled payment must be positive.'}],
  documents: [{id: 'DOC-LEASE-SCHEDULE', entityId: 'ENT-LEASE-SCHEDULE', name: 'Lease schedule', format: 'A4', fields: ['lease', 'dueDate', 'payment', 'interest', 'principal']}],
  reports: [{id: 'RPT-LEASE-SCHEDULE', name: 'Lease liability schedule', entityId: 'ENT-LEASE-SCHEDULE', columns: [{label: 'Due date', field: 'dueDate'}, {label: 'Payment', field: 'payment', numeric: true, format: 'currency'}, {label: 'Interest', field: 'interest', numeric: true, format: 'currency'}, {label: 'Principal', field: 'principal', numeric: true, format: 'currency'}, {label: 'Closing liability', field: 'closingLiability', numeric: true, format: 'currency'}]}],
  coreCommands: [{id: 'CMD-LEASE-JOURNAL', label: 'Prepare Core journal', command: 'accounting.journal.prepare', entityId: 'ENT-LEASE-PROPOSAL', outputField: 'journalRef', mapping: {date: {today: true}, narrative: {field: 'period'}, reference: {source: 'record'}, source: {literal: 'Lease accounting support'}, subtype: {literal: 'Accounting proposal'}, lines: [{account: {field: 'debitAccount'}, debit: {field: 'amount'}, credit: {literal: 0}}, {account: {field: 'creditAccount'}, debit: {literal: 0}, credit: {field: 'amount'}}]}, requiresCore: true}],
  versions: [{version: 1, at: '2026-11-22', status: 'Published', summary: 'Initial lease schedule and proposal support'}],
  createdAt: '2026-11-22', updatedAt: '2026-11-22',
};

/* ------------------------------------------------------- shareholder */
const shareEntities = [
  entity('share', 'class', 'Share class', 'Share classes', [
    fld('share', 'class', 'code', 'Class code', 'text', {required: true, unique: true, section: 'Class'}),
    fld('share', 'class', 'name', 'Class name', 'text', {required: true, section: 'Class'}),
    fld('share', 'class', 'nominalValue', 'Nominal value', 'currency', {required: true, section: 'Class'}),
    fld('share', 'class', 'voting', 'Voting', 'boolean', {defaultValue: 'yes', section: 'Class'}),
    fld('share', 'class', 'dividendRate', 'Dividend rate %', 'decimal', {section: 'Class'}),
  ]),
  entity('share', 'holder', 'Shareholder', 'Shareholders', [
    fld('share', 'holder', 'name', 'Shareholder name', 'text', {required: true, section: 'Shareholder'}),
    fld('share', 'holder', 'type', 'Type', 'choice', {options: ['Individual', 'Company', 'Trust'], section: 'Shareholder'}),
    fld('share', 'holder', 'taxId', 'Tax identity', 'text', {section: 'Shareholder'}),
    fld('share', 'holder', 'status', 'Status', 'choice', {options: ['Active', 'Transferred', 'Inactive'], defaultValue: 'Active', section: 'Shareholder'}),
  ]),
  entity('share', 'holding', 'Holding', 'Holdings', [
    fld('share', 'holding', 'holder', 'Shareholder', 'reference', {required: true, reference: {entityId: 'ENT-SHARE-HOLDER', labelField: 'name'}, section: 'Holding'}),
    fld('share', 'holding', 'class', 'Share class', 'reference', {required: true, reference: {entityId: 'ENT-SHARE-CLASS', labelField: 'name'}, section: 'Holding'}),
    fld('share', 'holding', 'shares', 'Shares', 'integer', {required: true, section: 'Holding'}),
    fld('share', 'holding', 'acquiredOn', 'Acquired on', 'date', {required: true, section: 'Holding'}),
    fld('share', 'holding', 'transferredOn', 'Transferred on', 'date', {section: 'Holding'}),
  ]),
  entity('share', 'dividend', 'Dividend proposal', 'Dividend proposals', [
    fld('share', 'dividend', 'period', 'Period', 'text', {required: true, section: 'Dividend'}),
    fld('share', 'dividend', 'class', 'Share class', 'reference', {required: true, reference: {entityId: 'ENT-SHARE-CLASS', labelField: 'name'}, section: 'Dividend'}),
    fld('share', 'dividend', 'ratePerShare', 'Rate per share', 'currency', {required: true, section: 'Dividend'}),
    fld('share', 'dividend', 'totalAmount', 'Total amount', 'calculated', {formula: 'ratePerShare * shares', format: 'currency', section: 'Dividend'}),
    fld('share', 'dividend', 'shares', 'Eligible shares', 'integer', {required: true, section: 'Dividend'}),
    fld('share', 'dividend', 'paymentDate', 'Payment date', 'date', {section: 'Dividend'}),
    fld('share', 'dividend', 'debitAccount', 'Debit account', 'text', {defaultValue: '302001', section: 'Accounting'}),
    fld('share', 'dividend', 'creditAccount', 'Credit account', 'text', {defaultValue: '201001', section: 'Accounting'}),
    fld('share', 'dividend', 'journalRef', 'Core journal', 'text', {readOnly: true, section: 'Accounting'}),
  ]),
];
const shareholderApp = {
  id: 'APP-SHARE', key: 'shareholder', name: 'Shareholder and dividend management', description: 'Share classes, holdings, entitlement snapshots and dividend proposals with optional Core payment links.',
  ownerType: 'publisher', ownerBusinessId: 'BIZ-ECON', publisherName: 'Economic Systems', visibility: 'official', status: 'published', version: 1,
  template: 'shareholder', entities: shareEntities,
  forms: shareEntities.map((e) => form('share', e)),
  registers: shareEntities.map((e) => register('share', e)),
  workflows: [workflow('share', shareEntities[3], ['Draft', 'Approved', 'Paid'], [transition('share', 'Draft', 'Approved', 'Approve dividend', {permission: 'approve', requires: ['period', 'class', 'ratePerShare']}), transition('share', 'Approved', 'Paid', 'Record payment', {permission: 'approve'})])],
  permissions: [{role: 'Company secretary', actions: ['view', 'create', 'edit', 'submit', 'approve', 'export'], entities: ['ENT-SHARE-CLASS', 'ENT-SHARE-HOLDER', 'ENT-SHARE-HOLDING', 'ENT-SHARE-DIVIDEND']}],
  validations: [{id: 'VAL-SHARE-1', entityId: 'ENT-SHARE-DIVIDEND', field: 'ratePerShare', type: 'min', value: 0.01, message: 'Dividend rate must be positive.'}],
  documents: [{id: 'DOC-SHARE-DIV', entityId: 'ENT-SHARE-DIVIDEND', name: 'Dividend resolution', format: 'A4', fields: ['period', 'class', 'ratePerShare', 'totalAmount']}],
  reports: [{id: 'RPT-SHARE-DIVIDENDS', name: 'Dividend entitlements', entityId: 'ENT-SHARE-DIVIDEND', columns: [{label: 'Period', field: 'period'}, {label: 'Class', field: 'class'}, {label: 'Rate', field: 'ratePerShare', numeric: true, format: 'currency'}, {label: 'Shares', field: 'shares', numeric: true}, {label: 'Total', field: 'totalAmount', numeric: true, format: 'currency'}, {label: 'Payment date', field: 'paymentDate'}]}],
  coreCommands: [{id: 'CMD-SHARE-PAYMENT', label: 'Prepare Core dividend payable', command: 'accounting.journal.prepare', entityId: 'ENT-SHARE-DIVIDEND', outputField: 'journalRef', mapping: {date: {today: true}, narrative: {field: 'period'}, reference: {source: 'record'}, source: {literal: 'Shareholder and dividend management'}, subtype: {literal: 'Dividend proposal'}, lines: [{account: {field: 'debitAccount'}, debit: {field: 'totalAmount'}, credit: {literal: 0}}, {account: {field: 'creditAccount'}, debit: {literal: 0}, credit: {field: 'totalAmount'}}]}, requiresCore: true}],
  versions: [{version: 1, at: '2026-11-25', status: 'Published', summary: 'Initial holdings and dividend proposals'}],
  createdAt: '2026-11-25', updatedAt: '2026-11-25',
};

function linkRelations(app, specs) {
  for (const [fromKey, toKey, field, label, type = 'one-to-many'] of specs) {
    const from = app.entities.find((x) => x.key === fromKey);
    const to = app.entities.find((x) => x.key === toKey);
    if (!from || !to) continue;
    const target = to.fields.find((f) => f.key === field);
    if (!target) continue;
    target.reference = {entityId: from.id, labelField: target.reference?.labelField || from.labelField || from.fields[0]?.key || 'name'};
    from.relationships = [...(from.relationships || []), {id: `REL-${app.key}-${from.key}-${to.key}-${field}`.toUpperCase(), type, fromEntityId: from.id, toEntityId: to.id, field, label: label || to.plural, required: false, onDelete: 'retain'}];
    to.relationships = [...(to.relationships || []), {id: `REL-${app.key}-${to.key}-${from.key}-${field}-UP`.toUpperCase(), type: 'many-to-one', fromEntityId: to.id, toEntityId: from.id, field, label: from.name, required: false, onDelete: 'restrict'}];
  }
}
linkRelations(recruitmentApp, [['job', 'applicant', 'job', 'Applicants'], ['applicant', 'interview', 'applicant', 'Interviews']]);
linkRelations(schoolApp, [['guardian', 'student', 'guardian', 'Students'], ['student', 'feebill', 'student', 'Fee bills'], ['feeplan', 'feebill', 'plan', 'Fee bills']]);
linkRelations(constructionApp, [['contract', 'boq', 'contract', 'BOQ lines'], ['contract', 'claim', 'contract', 'Progress claims'], ['claim', 'certification', 'claim', 'Certifications']]);
linkRelations(leaseApp, [['lease', 'schedule', 'lease', 'Payment schedule'], ['lease', 'proposal', 'lease', 'Accounting proposals']]);
linkRelations(shareholderApp, [['class', 'holding', 'class', 'Holdings'], ['holder', 'holding', 'holder', 'Holdings'], ['class', 'dividend', 'class', 'Dividend proposals']]);

export const STUDIO_TEMPLATES = [recruitmentApp, schoolApp, constructionApp, leaseApp, shareholderApp];

/* --------------------------------------------------------- installation data */
function rec(entityKey, id, values, state, extra = {}) {
  return {id, entityId: `ENT-${entityKey}`, state, values, history: [{at: '2026-11-30 09:00', action: 'Created', by: 'Economic Systems', state}], createdAt: '2026-11-30 09:00', createdBy: 'Economic Systems', updatedAt: '2026-11-30 09:00', ...extra};
}
function seedNorthstar() {
  return {
    'ENT-RECRUIT-JOB': [
      rec('RECRUIT-JOB', 'JOB-001', {title: 'Account manager', department: 'Sales', location: 'Karachi', employmentType: 'Permanent', openings: 2, closesOn: '2026-12-15', hiringManager: 'Sana Ali', description: 'Own a portfolio of wholesale accounts.'}, 'Open'),
      rec('RECRUIT-JOB', 'JOB-002', {title: 'Warehouse supervisor', department: 'Operations', location: 'Karachi', employmentType: 'Permanent', openings: 1, closesOn: '2026-12-20', hiringManager: 'Bilal Khan', description: 'Supervise the central warehouse.'}, 'Open'),
    ],
    'ENT-RECRUIT-APPLICANT': [
      rec('RECRUIT-APPLICANT', 'APP-001', {name: 'Ayesha Malik', email: 'ayesha.malik@example.test', phone: '0300-1112233', job: 'JOB-001', source: 'Referral', appliedOn: '2026-11-20', rating: 4.5, notes: 'Strong wholesale background.'}, 'Interview'),
      rec('RECRUIT-APPLICANT', 'APP-002', {name: 'Hamza Sheikh', email: 'hamza.sheikh@example.test', phone: '0300-4455667', job: 'JOB-001', source: 'Website', appliedOn: '2026-11-22', rating: 4, notes: 'Shortlisted for first interview.'}, 'Screening'),
      rec('RECRUIT-APPLICANT', 'APP-003', {name: 'Nida Qureshi', email: 'nida.qureshi@example.test', phone: '0300-7788990', job: 'JOB-002', source: 'Agency', appliedOn: '2026-11-24', rating: 3.8, notes: 'Warehouse shift experience.'}, 'Offer'),
    ],
    'ENT-RECRUIT-INTERVIEW': [
      rec('RECRUIT-INTERVIEW', 'INT-001', {applicant: 'APP-001', scheduledAt: '2026-12-04T11:00', interviewer: 'Sana Ali', mode: 'Video', outcome: 'Pending', feedback: ''}, 'Scheduled'),
      rec('RECRUIT-INTERVIEW', 'INT-002', {applicant: 'APP-003', scheduledAt: '2026-12-05T15:00', interviewer: 'Bilal Khan', mode: 'On site', outcome: 'Pending', feedback: ''}, 'Scheduled'),
    ],
    'ENT-SCHOOL-GUARDIAN': [
      rec('SCHOOL-GUARDIAN', 'GRD-001', {name: 'Farah Siddiqui', phone: '0321-1112222', email: 'farah@example.test', address: 'Clifton, Karachi'}, 'Active'),
      rec('SCHOOL-GUARDIAN', 'GRD-002', {name: 'Imran Yousuf', phone: '0321-3334444', email: 'imran@example.test', address: 'Gulshan, Karachi'}, 'Active'),
    ],
    'ENT-SCHOOL-STUDENT': [
      rec('SCHOOL-STUDENT', 'STU-001', {admissionNo: 'ADM-2026-001', name: 'Zara Yousuf', guardian: 'GRD-002', className: 'Grade 4', status: 'Active', joinedOn: '2026-08-01', concession: 10}, 'Active'),
      rec('SCHOOL-STUDENT', 'STU-002', {admissionNo: 'ADM-2026-002', name: 'Ali Siddiqui', guardian: 'GRD-001', className: 'Grade 2', status: 'Active', joinedOn: '2026-08-01', concession: 0}, 'Active'),
    ],
    'ENT-SCHOOL-FEEPLAN': [
      rec('SCHOOL-FEEPLAN', 'FPL-001', {name: 'Grade 4 · Term 2', className: 'Grade 4', term: 'Term 2', tuition: 18000, transport: 3000, dueDay: 10}, 'Active'),
      rec('SCHOOL-FEEPLAN', 'FPL-002', {name: 'Grade 2 · Term 2', className: 'Grade 2', term: 'Term 2', tuition: 15000, transport: 2500, dueDay: 10}, 'Active'),
    ],
    'ENT-SCHOOL-FEEBILL': [
      rec('SCHOOL-FEEBILL', 'FEE-001', {student: 'STU-001', guardian: 'GRD-002', revenueItem: 'Consulting hour', plan: 'FPL-001', period: 'Term 2 2026', amount: 21000, concession: 2100, net: 18900, dueDate: '2026-12-10', internalNote: 'Scholarship approved', coreInvoice: ''}, 'Issued'),
      rec('SCHOOL-FEEBILL', 'FEE-002', {student: 'STU-002', guardian: 'GRD-001', revenueItem: 'Consulting hour', plan: 'FPL-002', period: 'Term 2 2026', amount: 17500, concession: 0, net: 17500, dueDate: '2026-12-10', internalNote: '', coreInvoice: ''}, 'Draft'),
    ],
    'ENT-SCHOOL-PAYMENT': [
      rec('SCHOOL-PAYMENT', 'FPAY-001', {student: 'STU-001', bill: 'FEE-001', amount: 10000, method: 'Bank transfer', receivedOn: '2026-11-28', guardianName: 'Imran Yousuf', coreReceipt: ''}, 'Paid'),
    ],
    'ENT-BUILD-CONTRACT': [
      rec('BUILD-CONTRACT', 'CON-001', {code: 'CTR-2026-01', project: 'Atlas warehouse fit-out', client: 'Atlas Studio', contractValue: 12500000, startDate: '2026-09-01', endDate: '2027-03-31', retentionPct: 5}, 'Active'),
    ],
    'ENT-BUILD-BOQ': [
      rec('BUILD-BOQ', 'BOQ-001', {contract: 'CON-001', itemCode: '01', description: 'Site preparation', unit: 'lot', qty: 1, rate: 1500000, amount: 1500000}, 'Active'),
      rec('BUILD-BOQ', 'BOQ-002', {contract: 'CON-001', itemCode: '02', description: 'Steel structure', unit: 'ton', qty: 80, rate: 95000, amount: 7600000}, 'Active'),
    ],
    'ENT-BUILD-CLAIM': [
      rec('BUILD-CLAIM', 'CLM-001', {contract: 'CON-001', period: 'November 2026', measuredValue: 2400000, materials: 350000, retention: 120000, netClaim: 2630000, coreInvoice: ''}, 'Certified'),
    ],
    'ENT-BUILD-CERTIFICATION': [
      rec('BUILD-CERTIFICATION', 'CRT-001', {claim: 'CLM-001', certifiedBy: 'A. Rehman', certifiedOn: '2026-11-29', certifiedAmount: 2630000, notes: 'Measured work agreed with client QS.'}, 'Certified'),
    ],
    'ENT-LEASE-LEASE': [
      rec('LEASE-LEASE', 'LSE-001', {code: 'LSE-001', lessee: 'Northstar Trading', asset: 'Delivery vehicle fleet', startDate: '2026-07-01', endDate: '2030-06-30', monthlyPayment: 185000, discountRate: 11, liability: 7200000, policy: 'IFRS 16 style'}, 'Active'),
    ],
    'ENT-LEASE-SCHEDULE': [
      rec('LEASE-SCHEDULE', 'SCH-001', {lease: 'LSE-001', dueDate: '2026-12-01', payment: 185000, interest: 66000, principal: 119000, closingLiability: 7081000}, 'Scheduled'),
    ],
    'ENT-LEASE-PROPOSAL': [
      rec('LEASE-PROPOSAL', 'LPR-001', {lease: 'LSE-001', period: 'November 2026', type: 'Interest', amount: 66000, debitAccount: '503002', creditAccount: '201001', journalRef: ''}, 'Proposed'),
    ],
    'ENT-SHARE-CLASS': [
      rec('SHARE-CLASS', 'SC-001', {code: 'ORD', name: 'Ordinary shares', nominalValue: 100, voting: 'yes', dividendRate: 8}, 'Active'),
    ],
    'ENT-SHARE-HOLDER': [
      rec('SHARE-HOLDER', 'SH-001', {name: 'A. Rehman', type: 'Individual', taxId: 'NTN-1000001', status: 'Active'}, 'Active'),
      rec('SHARE-HOLDER', 'SH-002', {name: 'Cedar Holdings', type: 'Company', taxId: 'NTN-2000002', status: 'Active'}, 'Active'),
    ],
    'ENT-SHARE-HOLDING': [
      rec('SHARE-HOLDING', 'HLD-001', {holder: 'SH-001', class: 'SC-001', shares: 600000, acquiredOn: '2026-07-01', transferredOn: ''}, 'Active'),
      rec('SHARE-HOLDING', 'HLD-002', {holder: 'SH-002', class: 'SC-001', shares: 400000, acquiredOn: '2026-07-01', transferredOn: ''}, 'Active'),
    ],
    'ENT-SHARE-DIVIDEND': [
      rec('SHARE-DIVIDEND', 'DIV-001', {period: 'FY 2026 interim', class: 'SC-001', ratePerShare: 3, shares: 1000000, totalAmount: 3000000, paymentDate: '2026-12-20', debitAccount: '302001', creditAccount: '201001'}, 'Approved'),
    ],
  };
}
function seedCedar() {
  return {
    'ENT-RECRUIT-JOB': [
      rec('RECRUIT-JOB', 'JOB-101', {title: 'Workshop coordinator', department: 'Operations', location: 'Lahore', employmentType: 'Contract', openings: 1, closesOn: '2026-12-18', hiringManager: 'M. Cedar', description: 'Coordinate workshop scheduling.'}, 'Open'),
    ],
    'ENT-RECRUIT-APPLICANT': [
      rec('RECRUIT-APPLICANT', 'APP-101', {name: 'Sara Khan', email: 'sara.khan@example.test', phone: '0300-2223344', job: 'JOB-101', source: 'Website', appliedOn: '2026-11-26', rating: 4.2, notes: 'Available immediately.'}, 'New'),
    ],
    'ENT-RECRUIT-INTERVIEW': [],
  };
}

function pushSeed(installationId, seed) {
  const installation = STUDIO_INSTALLATIONS.find((i) => i.id === installationId);
  if (installation) installation.data = seed;
}

function install(app, businessId, {status = 'Active', data = null, installedBy = 'Economic Systems', version = null, release = null, config = {}} = {}) {
  const business = businessById(businessId);
  const published = release || latestRelease(app.id);
  if (!published) throw new Error(`No published release exists for ${app.id}.`);
  if (version && Number(version) !== Number(published.version)) throw new Error(`Release v${version} is not the selected immutable release.`);
  const definition = published.definition;
  const id = `INST-${String(++INSTALL_SEQ).padStart(3, '0')}`;
  const installation = {
    id, appId: app.id, appVersion: published.version, releaseId: published.id, releaseChecksum: published.checksum, businessId, businessName: business?.name || businessId,
    status, installedAt: '2026-11-30', installedBy, config: {brand: business?.name || '', ...config},
    data: data || Object.fromEntries(definition.entities.map((e) => [e.id, []])),
    history: [{at: '2026-11-30', action: 'Installed', by: installedBy, version: published.version, releaseId: published.id}], jobs: [], events: [], notifications: [], integrationLog: [],
  };
  STUDIO_INSTALLATIONS.push(installation);
  return installation;
}

// Seed definitions and installations once.
for (const app of STUDIO_TEMPLATES) {
  if (!STUDIO_APPS.some((a) => a.id === app.id)) STUDIO_APPS.push(JSON.parse(JSON.stringify(app)));
}
// Retain a genuine v1 recruitment release so two customers can operate different
// immutable releases of the same application while v2 remains published.
const recruitV1 = deepClone(STUDIO_APPS.find((a) => a.id === 'APP-RECRUIT'));
if (recruitV1) {
  recruitV1.version = 1;
  recruitV1.versions = [{version: 1, at: '2026-10-20', status: 'Published', summary: 'Initial jobs and applicants'}];
  const applicant = recruitV1.entities.find((e) => e.id === 'ENT-RECRUIT-APPLICANT');
  if (applicant) applicant.fields = applicant.fields.filter((f) => !['rating', 'notes', 'source'].includes(f.key));
  const form = recruitV1.forms.find((f) => f.entityId === 'ENT-RECRUIT-APPLICANT');
  if (form) form.sections = form.sections.map((section) => ({...section, fields: section.fields.filter((key) => !['rating', 'notes', 'source'].includes(key))}));
  const register = recruitV1.registers.find((r) => r.entityId === 'ENT-RECRUIT-APPLICANT');
  if (register) { register.columns = register.columns.filter((key) => !['rating', 'notes', 'source'].includes(key)); register.filters = register.filters.filter((key) => !['source'].includes(key)); }
  recruitV1.reports = (recruitV1.reports || []).map((report) => ({...report, columns: (report.columns || []).filter((column) => !['rating', 'notes', 'source'].includes(column.field))}));
  const definition = deepFreeze(deepClone(recruitV1));
  STUDIO_RELEASES.push({id: `REL-${String(++RELEASE_SEQ).padStart(3, '0')}`, appId: recruitV1.id, version: 1, at: '2026-10-20', status: 'Published', publisher: 'Economic Systems', checks: ['Definition validated', 'Representative records tested', 'No customer data included'], notes: 'Initial jobs and applicants', schemaVersion: 1, checksum: checksum(definition), definition});
}
for (const app of STUDIO_TEMPLATES) {
  const definition = deepClone(app);
  STUDIO_RELEASES.push({id: `REL-${String(++RELEASE_SEQ).padStart(3, '0')}`, appId: app.id, version: app.version, at: app.updatedAt, status: 'Published', publisher: 'Economic Systems', checks: ['Definition validated', 'Representative records tested', 'No customer data included'], notes: app.versions[0]?.summary || 'Initial release', schemaVersion: 1, checksum: checksum(definition), definition: deepFreeze(definition)});
}
const northRecruit = install(STUDIO_APPS.find((a) => a.id === 'APP-RECRUIT'), 'BIZ-NORTH');
const northSchool = install(STUDIO_APPS.find((a) => a.id === 'APP-SCHOOL'), 'BIZ-NORTH');
const northBuild = install(STUDIO_APPS.find((a) => a.id === 'APP-BUILD'), 'BIZ-NORTH');
const northLease = install(STUDIO_APPS.find((a) => a.id === 'APP-LEASE'), 'BIZ-NORTH');
const northShare = install(STUDIO_APPS.find((a) => a.id === 'APP-SHARE'), 'BIZ-NORTH');
const cedarRecruit = install(STUDIO_APPS.find((a) => a.id === 'APP-RECRUIT'), 'BIZ-CEDAR', {installedBy: 'M. Cedar', release: releaseForVersion('APP-RECRUIT', 1), config: {appRoles: {'u-cedar': 'Administrator', 'u-applicant': 'Applicant'}}});
for (const [id, seed] of [[northRecruit.id, seedNorthstar()], [cedarRecruit.id, seedCedar()]]) pushSeed(id, seed);
// School/build/lease/share installations share the Northstar demonstration data.
for (const inst of [northSchool, northBuild, northLease, northShare]) {
  const seed = seedNorthstar();
  const keep = inst.appId === 'APP-SCHOOL' ? ['ENT-SCHOOL-GUARDIAN', 'ENT-SCHOOL-STUDENT', 'ENT-SCHOOL-FEEPLAN', 'ENT-SCHOOL-FEEBILL', 'ENT-SCHOOL-PAYMENT'] : inst.appId === 'APP-BUILD' ? ['ENT-BUILD-CONTRACT', 'ENT-BUILD-BOQ', 'ENT-BUILD-CLAIM', 'ENT-BUILD-CERTIFICATION'] : inst.appId === 'APP-LEASE' ? ['ENT-LEASE-LEASE', 'ENT-LEASE-SCHEDULE', 'ENT-LEASE-PROPOSAL'] : ['ENT-SHARE-CLASS', 'ENT-SHARE-HOLDER', 'ENT-SHARE-HOLDING', 'ENT-SHARE-DIVIDEND'];
  pushSeed(inst.id, Object.fromEntries(keep.map((key) => [key, seed[key] || []])));
}
STUDIO_GRANTS.push({id: 'GRT-001', appId: 'APP-RECRUIT', version: 2, businessId: 'BIZ-NORTH', type: 'catalogue', status: 'Active', grantedAt: '2026-11-30', grantedBy: 'Economic Systems'});
STUDIO_GRANTS.push({id: 'GRT-002', appId: 'APP-SCHOOL', version: 1, businessId: 'BIZ-NORTH', type: 'private', status: 'Active', grantedAt: '2026-11-30', grantedBy: 'Economic Systems'});
STUDIO_GRANTS.push({id: 'GRT-003', appId: 'APP-BUILD', version: 1, businessId: 'BIZ-NORTH', type: 'private', status: 'Active', grantedAt: '2026-11-30', grantedBy: 'Economic Systems'});
STUDIO_GRANTS.push({id: 'GRT-004', appId: 'APP-LEASE', version: 1, businessId: 'BIZ-NORTH', type: 'private', status: 'Active', grantedAt: '2026-11-30', grantedBy: 'Economic Systems'});
STUDIO_GRANTS.push({id: 'GRT-005', appId: 'APP-SHARE', version: 1, businessId: 'BIZ-NORTH', type: 'private', status: 'Active', grantedAt: '2026-11-30', grantedBy: 'Economic Systems'});
STUDIO_GRANTS.push({id: 'GRT-006', appId: 'APP-RECRUIT', version: 1, businessId: 'BIZ-CEDAR', type: 'catalogue', status: 'Active', grantedAt: '2026-11-30', grantedBy: 'Economic Systems'});

/* --------------------------------------------------------------- helpers */
export const appById = (id) => STUDIO_APPS.find((a) => a.id === id) || null;
export const installationById = (id) => STUDIO_INSTALLATIONS.find((i) => i.id === id) || null;
export const appsForBusiness = (businessId = currentPlatformBusiness().id) => STUDIO_INSTALLATIONS.filter((i) => i.businessId === businessId && i.status !== 'Uninstalled').map((i) => ({installation: i, app: installedDefinition(i), draft: appById(i.appId)})).filter((x) => x.app);
export const catalogueApps = (businessId = currentPlatformBusiness().id) => STUDIO_APPS.filter((a) => latestRelease(a.id) && (a.visibility === 'official' || STUDIO_GRANTS.some((g) => g.appId === a.id && g.businessId === businessId && g.status === 'Active')));
export const entityById = (app, entityId) => app?.entities.find((e) => e.id === entityId) || null;
export const fieldByKey = (entity, key) => entity?.fields.find((f) => f.key === key) || null;
export const registerForEntity = (app, entityId) => app?.registers.find((r) => r.entityId === entityId) || null;
export const formForEntity = (app, entityId) => app?.forms.find((f) => f.entityId === entityId) || null;
export const workflowForEntity = (app, entityId) => app?.workflows.find((w) => w.entityId === entityId) || null;
// Terminality is derived from the workflow definition, never from a state name.
// null means the entity has no workflow (master data), which must not be
// counted as an open workflow item.
export function isTerminalState(app, entityId, state) {
  const workflow = workflowForEntity(app, entityId);
  if (!workflow) return null;
  return !(workflow.transitions || []).some((transition) => transition.from === state);
}

export const recordsFor = (installation, entityId) => (installation.data[entityId] || []);
export const auditStudio = (action, detail, actor = currentPlatformIdentity().name) => {
  const entry = {id: 'SA-' + String(STUDIO_AUDIT.length + 1).padStart(4, '0'), at: nowStamp(), actor, action, detail};
  STUDIO_AUDIT.push(entry);
  platformAudit(action, detail);
  return entry;
};

export function evaluateFormula(expression, values) {
  if (!expression) return 0;
  const allowed = /^[0-9a-zA-Z_+\-*/().\s]+$/;
  if (!allowed.test(expression)) return 0;
  const tokens = expression.match(/\d+(?:\.\d+)?|[A-Za-z_][A-Za-z0-9_]*|[()+\-*/]/g) || [];
  let at = 0;
  const peek = () => tokens[at];
  const take = () => tokens[at++];
  const expressionValue = () => {
    let value = termValue();
    while (peek() === '+' || peek() === '-') {
      const op = take();
      const right = termValue();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  };
  const termValue = () => {
    let value = factorValue();
    while (peek() === '*' || peek() === '/') {
      const op = take();
      const right = factorValue();
      value = op === '*' ? value * right : right === 0 ? 0 : value / right;
    }
    return value;
  };
  const factorValue = () => {
    const token = take();
    if (token === '(') {
      const value = expressionValue();
      if (take() !== ')') throw new Error('Unbalanced formula');
      return value;
    }
    if (token === '-') return -factorValue();
    if (token === '+') return factorValue();
    if (/^\d/.test(token)) return Number(token);
    return Number(values[token]) || 0;
  };
  try {
    const value = expressionValue();
    return at === tokens.length && Number.isFinite(Number(value)) ? round(Number(value)) : 0;
  } catch { return 0; }
}

function applyCalculated(entity, values) {
  for (const field of entity.fields.filter((f) => f.type === 'calculated')) values[field.key] = evaluateFormula(field.formula, values);
  return values;
}

function defaultValueFor(field) {
  if (field.defaultValue !== undefined && field.defaultValue !== '') {
    if (field.type === 'boolean') return ['yes', 'true', true, '1'].includes(String(field.defaultValue).toLowerCase()) ? 'yes' : 'no';
    return field.defaultValue;
  }
  return field.type === 'boolean' ? 'no' : '';
}

export function validateValues(app, entity, values, {installation = null, recordId = null} = {}) {
  const errors = [];
  const prepared = {...values};
  for (const field of entity.fields) {
    if (prepared[field.key] === undefined || prepared[field.key] === '') prepared[field.key] = defaultValueFor(field);
    if (!fieldVisible(field, prepared)) continue;
    const value = prepared[field.key];
    if (field.required && (value === '' || value === undefined || value === null)) errors.push(`${field.label} is required.`);
    if (field.type === 'integer' && value !== '' && !Number.isInteger(Number(value))) errors.push(`${field.label} must be a whole number.`);
    if (['decimal', 'currency'].includes(field.type) && value !== '' && !Number.isFinite(Number(value))) errors.push(`${field.label} must be a number.`);
    if (field.type === 'choice' && value && !field.options.includes(value)) errors.push(`${field.label} must be one of ${field.options.join(', ')}.`);
    if (field.type === 'reference' && value) {
      const target = app.entities.find((e) => e.id === field.reference?.entityId);
      const targetRecords = target && installation ? recordsFor(installation, target.id) : [];
      if (target && installation && !targetRecords.some((r) => r.id === value && !r.deleted)) errors.push(`${field.label} references a record that is not available.`);
    }
    if (field.unique && value !== '') {
      const rows = installation ? recordsFor(installation, entity.id) : [];
      if (rows.some((r) => r.id !== recordId && !r.deleted && String(r.values[field.key]) === String(value))) errors.push(`${field.label} must be unique.`);
    }
  }
  for (const rule of (app.validations || []).filter((v) => v.entityId === entity.id)) {
    const ruleField = fieldByKey(entity, rule.field);
    if (ruleField && !fieldVisible(ruleField, prepared)) continue;
    const value = prepared[rule.field];
    if (rule.type === 'min' && Number(value) < Number(rule.value)) errors.push(rule.message);
    if (rule.type === 'max' && Number(value) > Number(rule.value)) errors.push(rule.message);
    if (rule.type === 'unique' && installation) {
      const rows = recordsFor(installation, entity.id);
      if (rows.some((r) => r.id !== recordId && !r.deleted && String(r.values[rule.field]) === String(value))) errors.push(rule.message);
    }
    if (rule.type === 'expression' && /includes @/.test(rule.expression) && value && !String(value).includes('@')) errors.push(rule.message);
  }
  return {ok: errors.length === 0, errors, values: applyCalculated(entity, prepared)};
}

export function createRecord({installation, app, entityId, values, actor = currentPlatformIdentity().name, state = null}) {
  const entity = entityById(app, entityId);
  if (!entity) return {ok: false, reason: 'Entity not found.'};
  const access = appAccess(app, installation, entityId, 'create');
  if (!access.allowed) return {ok: false, reason: access.reason};
  const validation = validateValues(app, entity, values, {installation});
  if (!validation.ok) return {ok: false, reason: validation.errors.join(' '), errors: validation.errors};
  const wf = workflowForEntity(app, entityId);
  const record = {
    id: `REC-${entity.key.toUpperCase()}-${++RECORD_SEQ}`,
    entityId, state: state || wf?.initial || 'Active',
    values: validation.values,
    ownerId: currentPlatformIdentity().id,
    ownerName: currentPlatformIdentity().name,
    history: [{at: nowStamp(), action: 'Created', by: actor, state: state || wf?.initial || 'Active'}],
    createdAt: nowStamp(), createdBy: actor, updatedAt: nowStamp(),
  };
  installation.data[entityId] = [...(installation.data[entityId] || []), record];
  const events = fireEventAutomations(installation, app, entity, 'create', record);
  auditStudio('Application record created', `${app.name} · ${entity.name} · ${record.id}`, actor);
  return {ok: true, record, events};
}

function mappingFieldKeys(entry, keys = new Set()) {
  if (entry === undefined || entry === null) return keys;
  if (typeof entry === 'string') { if (!entry.startsWith('literal:')) keys.add(entry); return keys; }
  if (Array.isArray(entry)) { for (const item of entry) mappingFieldKeys(item, keys); return keys; }
  if (typeof entry !== 'object') return keys;
  if (entry.field) keys.add(entry.field);
  if (entry.reference) keys.add(entry.reference);
  for (const value of Object.values(entry)) mappingFieldKeys(value, keys);
  return keys;
}

function coreGovernedFields(app, entityId, record) {
  const governed = new Set();
  for (const command of (app.coreCommands || []).filter((item) => item.entityId === entityId)) {
    if (command.outputField) governed.add(command.outputField);
    if (command.outputField && record?.values?.[command.outputField]) mappingFieldKeys(command.mapping || {}, governed);
  }
  const entity = entityById(app, entityId);
  let expanded = true;
  while (expanded && entity) {
    expanded = false;
    for (const field of entity.fields) {
      if (field.type !== 'calculated' || !governed.has(field.key)) continue;
      for (const token of String(field.formula || '').match(/[A-Za-z_][A-Za-z0-9_]*/g) || []) {
        if (!governed.has(token)) { governed.add(token); expanded = true; }
      }
    }
  }
  return governed;
}

export function coreLockedFields(app, entityId, record) {
  return [...coreGovernedFields(app, entityId, record)];
}

export function updateRecord({installation, app, entityId, recordId, values, actor = currentPlatformIdentity().name}) {
  const entity = entityById(app, entityId);
  const record = recordsFor(installation, entityId).find((r) => r.id === recordId && !r.deleted);
  if (!entity || !record) return {ok: false, reason: 'Record not found.'};
  const access = appAccess(app, installation, entityId, 'edit', record);
  if (!access.allowed) return {ok: false, reason: access.reason};
  const changed = Object.keys(values || {}).filter((key) => String(values[key] ?? '') !== String(record.values?.[key] ?? ''));
  const stateLocked = changed.filter((key) => (fieldByKey(entity, key)?.readOnlyIn || []).includes(record.state));
  if (stateLocked.length) return {ok: false, reason: `The current state ${record.state} does not allow changing ${stateLocked.map((key) => fieldByKey(entity, key)?.label || key).join(', ')}.`};
  const linked = [...coreGovernedFields(app, entityId, record)].filter((key) => values[key] !== undefined && String(values[key]) !== String(record.values?.[key] ?? ''));
  if (linked.length) {
    const labels = linked.map((key) => fieldByKey(entity, key)?.label || key);
    return {ok: false, reason: `This record has produced a Core transaction. ${labels.join(', ')} cannot be changed; use the Core cancellation, return, reversal or correction path and issue a replacement Studio record.`};
  }
  const validation = validateValues(app, entity, {...record.values, ...values}, {installation, recordId});
  if (!validation.ok) return {ok: false, reason: validation.errors.join(' '), errors: validation.errors};
  record.values = validation.values;
  record.updatedAt = nowStamp();
  record.updatedBy = actor;
  record.history = [...(record.history || []), {at: nowStamp(), action: 'Edited', by: actor, state: record.state}];
  auditStudio('Application record edited', `${app.name} · ${entity.name} · ${record.id}`, actor);
  return {ok: true, record};
}

export function transitionRecord({installation, app, entityId, recordId, transitionId, actor = currentPlatformIdentity().name}) {
  const entity = entityById(app, entityId);
  const wf = workflowForEntity(app, entityId);
  const record = recordsFor(installation, entityId).find((r) => r.id === recordId && !r.deleted);
  if (!entity || !wf || !record) return {ok: false, reason: 'Record or workflow not found.'};
  const tr = wf.transitions.find((t) => t.id === transitionId);
  if (!tr) return {ok: false, reason: 'Workflow transition not found.'};
  if (tr.from !== record.state) return {ok: false, reason: `Transition requires state ${tr.from}; record is ${record.state}.`};
  const permission = appAccess(app, installation, entityId, tr.permission === 'approve' ? 'approve' : 'submit', record);
  if (!permission.allowed) return {ok: false, reason: permission.reason};
  const missing = (tr.requires || []).filter((key) => record.values[key] === '' || record.values[key] === undefined);
  if (missing.length) return {ok: false, reason: `Complete required fields first: ${missing.join(', ')}.`};
  const governed = coreGovernedFields(app, entityId, record);
  const lockedSet = Object.keys(tr.set || {}).filter((key) => governed.has(key));
  if (lockedSet.length) return {ok: false, reason: `The workflow cannot change Core-linked field(s): ${lockedSet.join(', ')}.`};
  record.values = {...record.values, ...(tr.set || {})};
  record.state = tr.to;
  record.updatedAt = nowStamp();
  record.updatedBy = actor;
  record.history = [...(record.history || []), {at: nowStamp(), action: tr.label, by: actor, state: tr.to, notification: tr.notification}];
  const events = fireEventAutomations(installation, app, entity, 'transition', record, tr);
  auditStudio('Application workflow transition', `${app.name} · ${record.id} · ${tr.from} → ${tr.to}${tr.notification ? ' · ' + tr.notification : ''}`, actor);
  return {ok: true, record, transition: tr, events};
}

export function deleteRecord({installation, app, entityId, recordId, actor = currentPlatformIdentity().name}) {
  if (!studioCan('app.configure', installation.businessId).allowed) return {ok: false, reason: 'Deleting application records requires build authority.'};
  const record = recordsFor(installation, entityId).find((r) => r.id === recordId);
  if (!record) return {ok: false, reason: 'Record not found.'};
  if (record.deleted) return {ok: true, replayed: true, record};
  const linkedOutputs = (app.coreCommands || []).filter((command) => command.entityId === entityId && command.outputField && record.values?.[command.outputField]).map((command) => record.values[command.outputField]);
  const links = [...(record.coreLinks || []), ...linkedOutputs];
  if (links.length) return {ok: false, reason: `This record is linked to Core transaction(s) ${[...new Set(links)].join(', ')}. Correct or cancel the Core transaction and retain the Studio record for history; logical deletion is blocked.`};
  record.deleted = true;
  record.deletedAt = nowStamp();
  record.deletedBy = actor;
  record.history = [...(record.history || []), {at: nowStamp(), action: 'Logically deleted', by: actor, state: record.state}];
  auditStudio('Application record deleted', `${app.name} · ${record.id}`, actor);
  return {ok: true, record};
}

export function addRelationship(app, {fromEntityId, toEntityId, field, label = '', type = 'one-to-many'} = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  const from = entityById(app, fromEntityId);
  const to = entityById(app, toEntityId);
  if (!from || !to) return {ok: false, reason: 'Choose both relationship entities.'};
  const target = fieldByKey(to, field);
  if (!target) return {ok: false, reason: 'Choose a field on the child entity that references the parent.'};
  if (from.id === to.id) return {ok: false, reason: 'Self-relationships need an explicit advanced definition.'};
  if (!['one-to-many', 'one-to-one'].includes(type)) return {ok: false, reason: 'Many-to-many needs an explicit join entity with two one-to-many relationships.'};
  const id = `REL-${app.key}-${from.key}-${to.key}-${field}`.toUpperCase();
  if ((from.relationships || []).some((r) => r.id === id)) return {ok: false, reason: 'That relationship already exists.'};
  target.reference = {entityId: from.id, labelField: from.labelField || from.fields[0]?.key || 'name'};
  const child = {id, type, fromEntityId: from.id, toEntityId: to.id, field, label: label || to.plural, required: false, onDelete: 'retain'};
  from.relationships = [...(from.relationships || []), child];
  const parent = {id: id + '-UP', type: 'many-to-one', fromEntityId: to.id, toEntityId: from.id, field, label: from.name, required: false, onDelete: 'restrict'};
  to.relationships = [...(to.relationships || []), parent];
  app.updatedAt = '2026-12-03';
  auditStudio('Relationship added', `${app.name} · ${from.name} → ${to.name}.${field}`);
  return {ok: true, relationship: child};
}

export function addFormSection(app, entityId, {label, fields = []} = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  const formDef = formForEntity(app, entityId);
  if (!formDef) return {ok: false, reason: 'Form not found.'};
  if (!label) return {ok: false, reason: 'A section label is required.'};
  const clean = (Array.isArray(fields) ? fields : String(fields).split(',')).map((x) => String(x).trim()).filter(Boolean);
  const entity = entityById(app, entityId);
  const missing = clean.filter((key) => !fieldByKey(entity, key));
  if (missing.length) return {ok: false, reason: `Unknown fields: ${missing.join(', ')}.`};
  const section = {id: `SEC-${app.id}-${formDef.sections.length + 1}`.toUpperCase(), label, fields: clean};
  formDef.sections.push(section);
  app.updatedAt = '2026-12-03';
  auditStudio('Form section added', `${app.name} · ${formDef.name} · ${label}`);
  return {ok: true, section};
}

export function updateRegister(app, entityId, {columns, filters = [], sortKey = '', sortDir = 'asc', pageSize = 20, searchFields = []} = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  const reg = registerForEntity(app, entityId);
  if (!reg) return {ok: false, reason: 'Register not found.'};
  const entity = entityById(app, entityId);
  const cleanColumns = (Array.isArray(columns) ? columns : String(columns).split(',')).map((x) => String(x).trim()).filter(Boolean);
  const missing = cleanColumns.filter((key) => !fieldByKey(entity, key));
  if (missing.length) return {ok: false, reason: `Unknown columns: ${missing.join(', ')}.`};
  reg.columns = cleanColumns.length ? cleanColumns : reg.columns;
  reg.filters = (Array.isArray(filters) ? filters : String(filters).split(',')).map((x) => String(x).trim()).filter(Boolean);
  reg.sort = {key: sortKey || reg.sort.key, dir: sortDir === 'desc' ? 'desc' : 'asc'};
  reg.pageSize = Math.max(5, Math.min(200, Number(pageSize) || 20));
  reg.searchFields = (Array.isArray(searchFields) ? searchFields : String(searchFields).split(',')).map((x) => String(x).trim()).filter(Boolean);
  app.updatedAt = '2026-12-03';
  auditStudio('Register definition updated', `${app.name} · ${reg.name}`);
  return {ok: true, register: reg};
}

export function addDocument(app, {entityId, name, format = 'A4', fields = []} = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  const entity = entityById(app, entityId);
  if (!entity) return {ok: false, reason: 'Entity not found.'};
  if (!name) return {ok: false, reason: 'A document name is required.'};
  const clean = (Array.isArray(fields) ? fields : String(fields).split(',')).map((x) => String(x).trim()).filter(Boolean);
  const missing = clean.filter((key) => !fieldByKey(entity, key));
  if (missing.length) return {ok: false, reason: `Unknown document fields: ${missing.join(', ')}.`};
  const doc = {id: `DOC-${app.id}-${(app.documents || []).length + 1}`.toUpperCase(), entityId, name, format, fields: clean};
  app.documents = [...(app.documents || []), doc];
  app.updatedAt = '2026-12-03';
  auditStudio('Application document added', `${app.name} · ${name}`);
  return {ok: true, document: doc};
}

export function addCoreCommand(app, {label, command, entityId, mapping = {}, outputField = ''} = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  if (!entityById(app, entityId)) return {ok: false, reason: 'Entity not found.'};
  if (!label || !command) return {ok: false, reason: 'A label and canonical command are required.'};
  const definition = COMMAND_BY_ID[command];
  if (!definition) return {ok: false, reason: `Unsupported canonical command ${command}.`};
  const entity = entityById(app, entityId);
  const unknownKeys = Object.keys(mapping || {}).filter((key) => !definition.payload[key]);
  if (unknownKeys.length) return {ok: false, reason: `Mapping targets not in ${command}: ${unknownKeys.join(', ')}.`};
  const missing = Object.entries(definition.payload).filter(([key, spec]) => spec.required && spec.default === undefined && mapping?.[key] === undefined).map(([key]) => key);
  if (missing.length) return {ok: false, reason: `Required payload fields are not mapped: ${missing.join(', ')}.`};
  const invalid = (entry) => {
    if (entry === undefined || entry === null || typeof entry !== 'object') return '';
    if (Array.isArray(entry)) return entry.map(invalid).find(Boolean) || '';
    if (typeof entry !== 'object') return 'must be a field mapping, literal or list';
    if (entry.field && !fieldByKey(entity, entry.field)) return `unknown source field ${entry.field}`;
    if (entry.reference && (!fieldByKey(entity, entry.reference) || fieldByKey(entity, entry.reference).type !== 'reference')) return `reference source ${entry.reference} is not a reference field`;
    if (entry.child && (!entry.relationship || !(entity.relationships || []).some((r) => r.id === entry.relationship))) return 'child mapping needs a relationship on this entity';
    for (const value of Object.values(entry)) { const problem = invalid(value); if (problem) return problem; }
    return '';
  };
  for (const [key, entry] of Object.entries(mapping || {})) { const problem = invalid(entry); if (problem) return {ok: false, reason: `Mapping ${key}: ${problem}.`}; }
  const cmd = {id: `CMD-${app.id}-${(app.coreCommands || []).length + 1}`.toUpperCase(), label, command, entityId, mapping, outputField, requiresCore: true};
  app.coreCommands = [...(app.coreCommands || []), cmd];
  app.updatedAt = '2026-12-03';
  auditStudio('Core command mapped', `${app.name} · ${command}`);
  return {ok: true, command: cmd};
}

export function addWorkflow(app, {entityId, name, initial, states = []} = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  const entity = entityById(app, entityId);
  if (!entity) return {ok: false, reason: 'Entity not found.'};
  const clean = [...new Set((Array.isArray(states) ? states : String(states).split(',')).map((state) => String(state).trim()).filter(Boolean))];
  if (!clean.length) return {ok: false, reason: 'List at least one workflow state.'};
  if (!clean.includes(initial || clean[0])) return {ok: false, reason: 'The initial state must be one of the listed states.'};
  if ((app.workflows || []).some((wf) => wf.entityId === entityId)) return {ok: false, reason: 'This entity already has a workflow.'};
  const workflow = {id: `WF-${app.id}-${(app.workflows || []).length + 1}`.toUpperCase(), entityId, name: name || `${entity.name} workflow`, initial: initial || clean[0], states: clean, transitions: []};
  app.workflows = [...(app.workflows || []), workflow];
  app.updatedAt = '2026-12-03';
  auditStudio('Application workflow added', `${app.name} · ${entity.name} · ${clean.join(' → ')}`);
  return {ok: true, workflow};
}

export function addWorkflowTransition(app, {workflowId, from, to, label, permission = 'submit', requires = [], set = {}, notification = ''} = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  const workflow = (app.workflows || []).find((wf) => wf.id === workflowId);
  if (!workflow) return {ok: false, reason: 'Workflow not found.'};
  if (!label) return {ok: false, reason: 'A transition label is required.'};
  if (!workflow.states.includes(from) || !workflow.states.includes(to)) return {ok: false, reason: 'Choose states from the workflow.'};
  const cleanRequires = Array.isArray(requires) ? requires : String(requires).split(',').map((item) => item.trim()).filter(Boolean);
  const entity = entityById(app, workflow.entityId);
  const missing = cleanRequires.filter((key) => !fieldByKey(entity, key));
  if (missing.length) return {ok: false, reason: `Unknown required field(s): ${missing.join(', ')}.`};
  const transition = {id: `TR-${workflow.id}-${(workflow.transitions || []).length + 1}`.toUpperCase(), from, to, label, permission: permission === 'approve' ? 'approve' : 'submit', requires: cleanRequires, set: set || {}, notification};
  workflow.transitions = [...(workflow.transitions || []), transition];
  app.updatedAt = '2026-12-03';
  auditStudio('Application workflow transition added', `${app.name} · ${workflow.name} · ${from} → ${to}`);
  return {ok: true, transition};
}

export function addPermissionGrant(app, {role, entityId, actions = [], scope = 'all'} = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  if (!role || !entityById(app, entityId)) return {ok: false, reason: 'A role and entity are required.'};
  const clean = (Array.isArray(actions) ? actions : String(actions).split(',')).map((x) => String(x).trim()).filter(Boolean);
  const existing = (app.permissions || []).find((p) => p.role === role);
  if (existing) {
    existing.entities = [...new Set([...existing.entities, entityId])];
    existing.actions = [...new Set([...existing.actions, ...clean])];
    if (scope === 'own') existing.scope = 'own';
  } else {
    app.permissions = [...(app.permissions || []), {role, entities: [entityId], actions: clean, scope: scope === 'own' ? 'own' : 'all'}];
  }
  app.updatedAt = '2026-12-03';
  auditStudio('Application role grant', `${app.name} · ${role} · ${entityId}`);
  return {ok: true, permissions: app.permissions};
}

export function addValidationRule(app, {entityId, field, type = 'min', value = '', message = ''} = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  const entity = entityById(app, entityId);
  if (!entity) return {ok: false, reason: 'Entity not found.'};
  if (!fieldByKey(entity, field)) return {ok: false, reason: 'Field not found on the entity.'};
  if (!message) return {ok: false, reason: 'A validation message is required.'};
  const rule = {id: `VAL-${app.id}-${(app.validations || []).length + 1}`.toUpperCase(), entityId, field, type, value, message};
  app.validations = [...(app.validations || []), rule];
  app.updatedAt = '2026-12-03';
  auditStudio('Validation added', `${app.name} · ${field} ${type}`);
  return {ok: true, validation: rule};
}


const addDays = (date, days) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return '';
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + Number(days || 0));
  return value.toISOString().slice(0, 10);
};

function automationAttempt(installation, app, automation, entity, record) {
  try {
    if (automation.action === 'integration') {
      const integration = automation.integrationId
        ? (app.integrations || []).find((item) => item.id === automation.integrationId)
        : (app.integrations || []).find((item) => item.entityId === entity.id);
      if (!integration) return {ok: false, detail: 'No integration mapping is configured for this entity.'};
      const prepared = integrationPayload(installation, app, integration.id, record.id);
      if (!prepared.ok) return {ok: false, detail: prepared.reason};
      return {ok: true, detail: `${integration.name} payload queued as ${prepared.event.id}.`};
    }
    installation.notifications = installation.notifications || [];
    const notification = {id: `NTF-${String(installation.notifications.length + 1).padStart(4, '0')}`, at: nowStamp(), automationId: automation.id, entityId: entity.id, recordId: record.id, message: automation.message || automation.name, channel: 'in-app', status: 'queued', attempts: 1};
    installation.notifications.push(notification);
    return {ok: true, detail: `Notification ${notification.id} queued in the application inbox.`};
  } catch (error) {
    return {ok: false, detail: error.message};
  }
}

function automationEvent(installation, app, automation, entity, record, extra = {}) {
  installation.events = installation.events || [];
  const key = extra.key || `${automation.id}:${record.id}`;
  const prior = installation.events.find((event) => event.key === key);
  if (prior) return prior;
  const attempt = automationAttempt(installation, app, automation, entity, record);
  const event = {
    id: `EVT-${String(installation.events.length + 1).padStart(4, '0')}`,
    key, at: nowStamp(), automationId: automation.id, automation: automation.name,
    trigger: automation.trigger, action: automation.action || 'notification', entityId: entity.id,
    recordId: record.id, recordLabel: record.values?.[entity.labelField] || record.id,
    message: attempt.detail, status: attempt.ok ? 'completed' : 'failed', attempts: 1, lastAttemptAt: nowStamp(),
  };
  installation.events.push(event);
  record.history = [...(record.history || []), {at: event.at, action: `Automation · ${automation.name}`, by: 'Studio automation', state: record.state, detail: event.message, status: event.status}];
  auditStudio('Application automation recorded', `${app.name} · ${record.id} · ${automation.name} · ${event.status}`);
  return event;
}

export function retryAutomationEvent(installation, app, eventId, actor = currentPlatformIdentity().name) {
  if (!studioCan('app.configure').allowed) return {ok: false, reason: 'No application administration authority to retry automation.'};
  const event = (installation.events || []).find((item) => item.id === eventId);
  if (!event) return {ok: false, reason: 'Automation event not found.'};
  if (event.status !== 'failed') return {ok: false, reason: 'Only a failed automation event can be retried.'};
  const automation = (app.automations || []).find((item) => item.id === event.automationId);
  const entity = automation ? entityById(app, automation.entityId) : null;
  const record = entity ? recordsFor(installation, entity.id).find((row) => row.id === event.recordId && !row.deleted) : null;
  if (!automation || !entity || !record) return {ok: false, reason: 'The automation, entity or record is no longer available.'};
  const attempt = automationAttempt(installation, app, automation, entity, record);
  event.attempts = Number(event.attempts || 1) + 1;
  event.lastAttemptAt = nowStamp();
  event.status = attempt.ok ? 'completed' : 'failed';
  event.message = attempt.detail;
  event.retriedBy = actor;
  event.history = [...(event.history || []), {at: event.lastAttemptAt, by: actor, status: event.status, detail: event.message}];
  auditStudio('Application automation retried', `${app.name} · ${event.id} · ${event.status}`);
  return {ok: true, event};
}

function fireEventAutomations(installation, app, entity, trigger, record, transition = null) {
  const events = [];
  for (const automation of (app.automations || []).filter((item) => item.trigger === trigger && item.entityId === entity.id && item.active !== false)) {
    const key = transition ? `${automation.id}:${record.id}:${transition.id}:${record.history?.length || 0}` : `${automation.id}:${record.id}:create`;
    events.push(automationEvent(installation, app, automation, entity, record, {key}));
  }
  return events;
}

export function runAutomations(installation, app, {today = '2026-12-03', actor = currentPlatformIdentity().name} = {}) {
  if (!studioCan('app.configure').allowed) return {ok: false, reason: 'No application administration authority to run scheduled work.'};
  const scheduled = (app.automations || []).filter((item) => item.trigger === 'schedule' && item.active !== false);
  if (!scheduled.length) return {ok: true, ran: 0, events: [], message: 'No scheduled action is configured.'};
  let ran = 0;
  let failed = 0;
  const events = [];
  runTransaction(() => {
    for (const automation of scheduled) {
      const entity = entityById(app, automation.entityId);
      if (!entity || !automation.field) continue;
      for (const record of recordsFor(installation, entity.id).filter((row) => !row.deleted)) {
        const base = String(record.values?.[automation.field] || '').slice(0, 10);
        const due = addDays(base, automation.offsetDays || 0);
        if (!due || due > today) continue;
        const before = (installation.events || []).length;
        automationEvent(installation, app, automation, entity, record);
        if ((installation.events || []).length > before) { ran += 1; const event = installation.events.at(-1); if (event.status === 'failed') failed += 1; events.push(event); }
      }
    }
  }, 'studio-automation-run');
  auditStudio('Scheduled application work run', `${app.name} · ${ran} event(s) as ${actor} for ${today}`);
  return {ok: true, ran, failed, events, message: ran ? `${ran} scheduled event${ran === 1 ? '' : 's'} recorded${failed ? `; ${failed} failed and can be retried` : ''}.` : 'No scheduled action is due.'};
}

export function addAutomation(app, {name, entityId, trigger = 'schedule', field = '', offsetDays = 0, action = 'notification', integrationId = '', message = ''} = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  const entity = entityById(app, entityId);
  if (!entity) return {ok: false, reason: 'Entity not found.'};
  if (!name) return {ok: false, reason: 'An automation name is required.'};
  if (!['schedule', 'create', 'transition'].includes(trigger)) return {ok: false, reason: 'Choose a schedule, record creation or workflow transition trigger.'};
  if (trigger === 'schedule') {
    const target = fieldByKey(entity, field);
    if (!target || target.type !== 'date') return {ok: false, reason: 'A scheduled automation needs a date field on the entity.'};
  }
  if (!['notification', 'integration'].includes(action)) return {ok: false, reason: 'Choose a notification or integration action.'};
  if (action === 'integration' && integrationId && !(app.integrations || []).some((item) => item.id === integrationId && item.entityId === entityId)) return {ok: false, reason: 'The integration mapping does not target this entity.'};
  const rule = {id: `AUT-${app.id}-${(app.automations || []).length + 1}`.toUpperCase(), name, entityId, trigger, field, offsetDays: Number(offsetDays) || 0, action, integrationId, message: message || name, active: true};
  app.automations = [...(app.automations || []), rule];
  app.updatedAt = '2026-12-03';
  auditStudio('Application automation added', `${app.name} · ${name} · ${trigger}`);
  return {ok: true, automation: rule};
}

export function addIntegration(app, {name, entityId, target = '', fields = {}} = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  const entity = entityById(app, entityId);
  if (!entity) return {ok: false, reason: 'Entity not found.'};
  if (!name) return {ok: false, reason: 'An integration name is required.'};
  const mapping = typeof fields === 'string' ? Object.fromEntries(String(fields).split(',').map((part) => part.split(':').map((x) => x.trim())).filter((x) => x[0] && x[1])) : fields;
  if (!Object.keys(mapping).length) return {ok: false, reason: 'Map at least one external property to an application field.'};
  const missing = Object.values(mapping).filter((key) => !fieldByKey(entity, key));
  if (missing.length) return {ok: false, reason: `Unknown application field(s): ${missing.join(', ')}.`};
  const integration = {id: `INT-${app.id}-${(app.integrations || []).length + 1}`.toUpperCase(), name, entityId, direction: 'outbound', target: target || 'Authorized connector', fields: mapping, active: true};
  app.integrations = [...(app.integrations || []), integration];
  app.updatedAt = '2026-12-03';
  auditStudio('Application integration mapping added', `${app.name} · ${name} · ${entity.name}`);
  return {ok: true, integration};
}

export function integrationPayload(installation, app, integrationId, recordId) {
  const integration = (app.integrations || []).find((item) => item.id === integrationId);
  if (!integration) return {ok: false, reason: 'Integration mapping not found.'};
  const entity = entityById(app, integration.entityId);
  const record = recordsFor(installation, integration.entityId).find((row) => row.id === recordId && !row.deleted);
  if (!entity || !record) return {ok: false, reason: 'Record not found for this integration.'};
  const access = appAccess(app, installation, entity.id, 'view', record);
  if (!access.allowed) return {ok: false, reason: access.reason};
  const payload = {};
  for (const [externalKey, fieldKey] of Object.entries(integration.fields)) {
    const field = fieldByKey(entity, fieldKey);
    if (!field) return {ok: false, reason: `Mapped field ${fieldKey} is no longer available.`};
    let value = record.values?.[fieldKey] ?? '';
    if (field.type === 'reference' && value) {
      const target = entityById(app, field.reference?.entityId);
      const linked = recordsFor(installation, field.reference?.entityId).find((row) => row.id === value && !row.deleted);
      value = linked && target ? linked.values?.[field.reference?.labelField || target.labelField] || linked.id : value;
    }
    payload[externalKey] = value;
  }
  installation.integrationLog = installation.integrationLog || [];
  const key = `${integration.id}:${record.id}:${record.updatedAt || ''}`;
  const prior = installation.integrationLog.find((entry) => entry.key === key);
  if (prior) return {ok: true, payload: prior.payload, event: prior, replayed: true, message: `${integration.name} payload was already prepared for this record version.`};
  const event = {id: `EXP-${String(installation.integrationLog.length + 1).padStart(4, '0')}`, key, at: nowStamp(), integrationId: integration.id, integration: integration.name, target: integration.target, entityId: entity.id, recordId: record.id, payload, status: 'prepared'};
  installation.integrationLog.push(event);
  auditStudio('Application integration payload prepared', `${app.name} · ${integration.name} · ${record.id}`);
  return {ok: true, payload, event, message: `${integration.name} payload prepared. No external endpoint was contacted.`};
}

export function addReport(app, {name, entityId, fields = []} = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  const entity = entityById(app, entityId);
  if (!entity) return {ok: false, reason: 'Entity not found.'};
  if (!name) return {ok: false, reason: 'A report name is required.'};
  const clean = (Array.isArray(fields) ? fields : String(fields).split(',')).map((key) => String(key).trim()).filter(Boolean);
  const columns = clean.map((key) => fieldByKey(entity, key)).filter(Boolean).map((field) => ({label: field.label, field: field.key, numeric: ['currency', 'decimal', 'integer'].includes(field.type), format: field.format || (field.type === 'currency' ? 'currency' : '')}));
  if (!columns.length) return {ok: false, reason: 'Choose at least one valid field for the report.'};
  const report = {id: `RPT-${app.id}-${(app.reports || []).length + 1}`.toUpperCase(), name, entityId, columns};
  app.reports = [...(app.reports || []), report];
  app.updatedAt = '2026-12-03';
  auditStudio('Application report added', `${app.name} · ${name} · ${entity.name}`);
  return {ok: true, report};
}

export function validateApp(app) {
  const errors = [];
  const warnings = [];
  if (!app.name) errors.push('Application name is required.');
  if (!app.entities.length) errors.push('At least one entity is required.');
  const entityIds = new Set(app.entities.map((e) => e.id));
  for (const entityDef of app.entities) {
    if (!entityDef.fields.length) errors.push(`${entityDef.name} needs at least one field.`);
    const keys = new Set();
    for (const field of entityDef.fields) {
      if (keys.has(field.key)) errors.push(`${entityDef.name} has a duplicate field key ${field.key}.`);
      keys.add(field.key);
      if (field.type === 'choice' && !field.options.length) errors.push(`${entityDef.name}.${field.label} is a choice field with no options.`);
      if (field.type === 'reference' && !entityIds.has(field.reference?.entityId)) errors.push(`${entityDef.name}.${field.label} references an unknown entity.`);
      if (field.visibleWhen && (!fieldByKey(entityDef, field.visibleWhen.field) || field.visibleWhen.field === field.key)) errors.push(`${entityDef.name}.${field.label} has an invalid visibility condition.`);
      if (field.type === 'calculated' && !field.formula) errors.push(`${entityDef.name}.${field.label} has no formula.`);
    }
  }
  for (const entityDef of app.entities) {
    for (const rel of entityDef.relationships || []) {
      const target = entityById(app, rel.toEntityId);
      if (!target) errors.push(`${entityDef.name} relationship ${rel.label || rel.id} targets an unknown entity.`);
      if (!['one-to-one', 'one-to-many', 'many-to-one'].includes(rel.type)) errors.push(`${entityDef.name} relationship ${rel.label || rel.id} has unsupported type ${rel.type}.`);
      if (rel.field && !fieldByKey(entityDef, rel.field) && !fieldByKey(target, rel.field)) errors.push(`${entityDef.name} relationship ${rel.label || rel.id} references an unknown field ${rel.field}.`);
    }
  }
  for (const formDef of app.forms) {
    if (!entityIds.has(formDef.entityId)) errors.push(`Form ${formDef.name} targets an unknown entity.`);
    for (const section of formDef.sections) for (const key of section.fields) if (!fieldByKey(entityById(app, formDef.entityId), key)) errors.push(`Form ${formDef.name} references field ${key}.`);
  }
  for (const reg of app.registers) {
    if (!entityIds.has(reg.entityId)) errors.push(`Register ${reg.name} targets an unknown entity.`);
    const target = entityById(app, reg.entityId);
    for (const key of reg.columns) if (!fieldByKey(target, key)) errors.push(`Register ${reg.name} references field ${key}.`);
    for (const key of [...(reg.filters || []), ...(reg.searchFields || [])]) if (!fieldByKey(target, key)) errors.push(`Register ${reg.name} filters on unknown field ${key}.`);
    if (reg.sort?.key && !fieldByKey(target, reg.sort.key)) errors.push(`Register ${reg.name} sorts on unknown field ${reg.sort.key}.`);
  }
  for (const wf of app.workflows) {
    if (!entityIds.has(wf.entityId)) errors.push(`Workflow ${wf.name} targets an unknown entity.`);
    if (!wf.states.includes(wf.initial)) errors.push(`Workflow ${wf.name} initial state is not listed.`);
    for (const tr of wf.transitions) if (!wf.states.includes(tr.from) || !wf.states.includes(tr.to)) errors.push(`Workflow ${wf.name} transition ${tr.label} uses an unknown state.`);
  }
  for (const cmd of app.coreCommands || []) {
    if (!cmd.command) errors.push(`${cmd.label || 'Core command'} has no canonical command.`);
    if (cmd.entityId && !entityIds.has(cmd.entityId)) errors.push(`${cmd.label || 'Core command'} targets an unknown entity.`);
    if (cmd.command && !COMMAND_BY_ID[cmd.command]) errors.push(`${cmd.label || 'Core command'} uses an unconnected command ${cmd.command}.`);
  }
  for (const report of app.reports || []) {
    const target = entityById(app, report.entityId);
    if (!target) errors.push(`Report ${report.name || report.id} targets an unknown entity.`);
    for (const column of report.columns || []) {
      if (column.type === 'related-sum') {
        const related = column.entityId ? entityById(app, column.entityId) : null;
        if (!related || !fieldByKey(related, column.foreignKey) || !fieldByKey(related, column.field)) errors.push(`Report ${report.name} has an invalid related aggregate.`);
      } else if (column.field && !fieldByKey(target, column.field)) errors.push(`Report ${report.name} references unknown field ${column.field}.`);
    }
  }
  for (const doc of app.documents || []) {
    const target = entityById(app, doc.entityId);
    if (!target) errors.push(`Document ${doc.name || doc.id} targets an unknown entity.`);
    for (const key of doc.fields || []) if (!fieldByKey(target, key)) errors.push(`Document ${doc.name || doc.id} references field ${key}.`);
  }
  for (const grant of app.permissions || []) {
    for (const entityId of grant.entities || []) if (!entityIds.has(entityId)) errors.push(`Role ${grant.role || 'Unnamed'} grants an unknown entity ${entityId}.`);
  }
  for (const automation of app.automations || []) {
    const target = entityById(app, automation.entityId);
    if (!target) errors.push(`Automation ${automation.name || automation.id} targets an unknown entity.`);
    if (automation.trigger === 'schedule' && (!automation.field || !fieldByKey(target, automation.field))) errors.push(`Automation ${automation.name || automation.id} needs a date field.`);
  }
  for (const integration of app.integrations || []) {
    const target = entityById(app, integration.entityId);
    if (!target) errors.push(`Integration ${integration.name || integration.id} targets an unknown entity.`);
    for (const [external, key] of Object.entries(integration.fields || {})) if (!fieldByKey(target, key)) errors.push(`Integration ${integration.name || integration.id} maps ${external} to unknown field ${key}.`);
  }
  for (const rule of app.validations || []) {
    const target = entityById(app, rule.entityId);
    if (!target) errors.push(`Validation ${rule.id || rule.message} targets an unknown entity.`);
    else if (!fieldByKey(target, rule.field)) errors.push(`Validation ${rule.id || rule.message} targets an unknown field ${rule.field}.`);
  }
  if (!app.permissions?.length) warnings.push('No application roles are configured.');
  if (!app.workflows?.length) warnings.push('No workflow is configured; records stay in their initial state.');
  return {ok: !errors.length, errors, warnings};
}

export function newApp({name, key, description = '', ownerBusinessId = currentPlatformBusiness().id, ownerType = 'customer', template = ''}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  const sourceApp = template ? STUDIO_APPS.find((a) => a.id === template || a.key === template) : null;
  const source = sourceApp ? (latestRelease(sourceApp.id)?.definition || sourceApp) : null;
  const id = 'APP-' + String(++APP_SEQ).padStart(6, '0');
  const app = source ? cloneDefinition(source, {id, name: name || source.name + ' copy', key: key || source.key, ownerBusinessId, ownerType}) : {
    id, key: key || 'application', name: name || 'Untitled application', description,
    ownerType, ownerBusinessId, publisherName: ownerType === 'publisher' ? businessById(ownerBusinessId)?.name || 'Economic Systems' : businessById(ownerBusinessId)?.name || 'Customer',
    visibility: 'private', status: 'draft', version: 1, template: '',
    entities: [], forms: [], registers: [], workflows: [], permissions: [], validations: [], documents: [], reports: [], coreCommands: [], automations: [], integrations: [],
    versions: [{version: 1, at: '2026-12-03', status: 'Draft', summary: 'Initial draft'}], createdAt: '2026-12-03', updatedAt: '2026-12-03',
  };
  STUDIO_APPS.push(app);
  auditStudio('Application draft created', `${app.id} · ${app.name}`);
  return {ok: true, app};
}

function cloneDefinition(source, {id, name, key, ownerBusinessId, ownerType}) {
  const clone = JSON.parse(JSON.stringify(source));
  clone.id = id; clone.name = name; clone.key = key; clone.ownerBusinessId = ownerBusinessId; clone.ownerType = ownerType;
  clone.visibility = 'private'; clone.status = 'draft'; clone.version = 1; clone.versions = [{version: 1, at: '2026-12-03', status: 'Draft', summary: `Cloned from ${source.name} v${source.version}`}];
  clone.createdAt = '2026-12-03'; clone.updatedAt = '2026-12-03';
  return clone;
}

export function addEntity(app, {name, plural = '', labelField = ''}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  if (!name) return {ok: false, reason: 'Entity name is required.'};
  if (app.entities.some((e) => e.name.toLowerCase() === name.toLowerCase())) return {ok: false, reason: 'That entity already exists.'};
  const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const entityDef = entity(app.key, key, name, plural || name + 's', [fld(app.key, key, 'name', name + ' name', 'text', {required: true, section: 'Details'})]);
  app.entities.push(entityDef);
  app.forms.push(form(app.key, entityDef));
  app.registers.push(register(app.key, entityDef));
  app.updatedAt = '2026-12-03';
  auditStudio('Entity added', `${app.name} · ${name}`);
  return {ok: true, entity: entityDef};
}

export function addField(app, entityId, {key, label, type = 'text', required = false, options = [], referenceEntityId = '', formula = '', visibleWhen = null, readOnlyIn = [], format = ''}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio builder authority.'};
  const entityDef = entityById(app, entityId);
  if (!entityDef) return {ok: false, reason: 'Entity not found.'};
  const cleanKey = String(key || label || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  if (!cleanKey) return {ok: false, reason: 'A field key is required.'};
  if (entityDef.fields.some((f) => f.key === cleanKey)) return {ok: false, reason: 'That field key already exists on the entity.'};
  const condition = visibleWhen && fieldByKey(entityDef, visibleWhen.field) ? {field: visibleWhen.field, value: visibleWhen.value} : null;
  const field = fld(app.key, entityDef.key, cleanKey, label || cleanKey, type, {required, options: Array.isArray(options) ? options : String(options).split(',').map((x) => x.trim()).filter(Boolean), reference: referenceEntityId ? {entityId: referenceEntityId, labelField: entityById(app, referenceEntityId)?.fields[0]?.key || 'name'} : null, formula, visibleWhen: condition});
  entityDef.fields.push(field);
  const formDef = formForEntity(app, entityId);
  if (formDef) {
    const section = formDef.sections.find((s) => s.label === (field.section || 'Details')) || formDef.sections[0];
    if (section) section.fields.push(field.key);
  }
  const reg = registerForEntity(app, entityId);
  if (reg && field.register && reg.columns.length < 8) reg.columns.push(field.key);
  app.updatedAt = '2026-12-03';
  auditStudio('Field added', `${app.name} · ${entityDef.name}.${cleanKey}`);
  return {ok: true, field};
}

export function publishApp(app, {visibility = 'official', notes = ''} = {}) {
  if (!studioCan('studio.publish').allowed) return {ok: false, reason: 'No Studio publication authority. Building an application does not grant release publication.'};
  if (app.ownerType !== 'publisher' && app.ownerBusinessId !== currentPlatformBusiness().id) return {ok: false, reason: 'Only the owning business or the publisher may publish this application.'};
  const validation = validateApp(app);
  if (!validation.ok) return {ok: false, reason: validation.errors.join(' ')};
  const alreadyPublished = (app.versions || []).some((version) => version.status === 'Published') || STUDIO_RELEASES.some((release) => release.appId === app.id);
  const next = alreadyPublished ? Number(app.version || 1) + 1 : Number(app.version || 1);
  app.status = 'published'; app.visibility = visibility === 'customer' ? 'customer' : visibility === 'private' ? 'private' : 'official';
  app.version = next; app.updatedAt = '2026-12-03'; app.draftDirty = false;
  app.versions = [...(app.versions || []), {version: next, at: '2026-12-03', status: 'Published', summary: notes || `Release ${next}`}];
  const definition = deepClone(app);
  const release = deepFreeze({id: `REL-${String(++RELEASE_SEQ).padStart(3, '0')}`, appId: app.id, version: next, at: '2026-12-03', status: 'Published', publisher: app.publisherName, checks: ['Definition validated', 'Runtime preview inspected', 'No customer data included'], notes: notes || `Release ${next}`, schemaVersion: 1, checksum: checksum(definition), definition});
  STUDIO_RELEASES.push(release);
  auditStudio('Application published', `${app.id} v${next} · ${app.visibility} · ${release.checksum}`);
  return {ok: true, app, release};
}

export function shareApp(app, businessId, {type = 'private'} = {}) {
  if (!studioCan('studio.grant').allowed) return {ok: false, reason: 'No publisher grant authority.'};
  if (!businessById(businessId)) return {ok: false, reason: 'Unknown business.'};
  if (!entitlementFor(businessId).studio) return {ok: false, reason: 'The business has no Studio entitlement.'};
  if (STUDIO_GRANTS.some((g) => g.appId === app.id && g.businessId === businessId && g.status === 'Active')) return {ok: false, reason: 'That business already has this application.'};
  const release = latestRelease(app.id);
  if (!release) return {ok: false, reason: 'Publish an immutable release before sharing the application.'};
  const grant = {id: `GRT-${String(++GRANT_SEQ).padStart(3, '0')}`, appId: app.id, version: release.version, releaseId: release.id, businessId, type, status: 'Active', grantedAt: '2026-12-03', grantedBy: currentPlatformIdentity().name};
  STUDIO_GRANTS.push(grant);
  auditStudio('Application shared', `${app.id} → ${businessId} · ${type}`);
  return {ok: true, grant};
}

export function installFromCatalogue(appId, businessId = currentPlatformBusiness().id, version = null) {
  const app = appById(appId);
  if (!app) return {ok: false, reason: 'Application not found.'};
  if (!entitlementFor(businessId).studio) return {ok: false, reason: 'Studio is not entitled for this business.'};
  const grant = STUDIO_GRANTS.find((g) => g.appId === app.id && g.businessId === businessId && g.status === 'Active');
  if (app.visibility !== 'official' && !grant && app.ownerBusinessId !== businessId) return {ok: false, reason: 'This application is private and has not been granted to the business.'};
  if (STUDIO_INSTALLATIONS.some((i) => i.appId === app.id && i.businessId === businessId && i.status !== 'Uninstalled')) return {ok: false, reason: 'The application is already installed.'};
  const release = version ? releaseForVersion(app.id, version) : latestRelease(app.id);
  if (!release) return {ok: false, reason: version ? `Release v${version} is not available.` : 'No published release is available.'};
  if (grant && Number(grant.version) < Number(release.version)) return {ok: false, reason: `The current grant only permits v${grant.version}.`};
  const installation = install(app, businessId, {installedBy: currentPlatformIdentity().name, release});
  auditStudio('Application installed', `${app.id} v${release.version} → ${businessId} · ${release.checksum}`);
  return {ok: true, installation, release};
}

function migrationValues(installation, entity, migration = {}) {
  return recordsFor(installation, entity.id).filter((record) => !record.deleted).map((record) => {
    const values = {...(record.values || {})};
    for (const field of entity.fields) {
      const key = `${entity.id}.${field.key}`;
      const mapped = migration.values?.[key];
      if (mapped && values[field.key] !== undefined && Object.prototype.hasOwnProperty.call(mapped, String(values[field.key]))) {
        values[field.key] = mapped[String(values[field.key])];
      }
      if ((values[field.key] === undefined || values[field.key] === '') && migration.defaults?.[key] !== undefined) values[field.key] = migration.defaults[key];
      if ((values[field.key] === undefined || values[field.key] === '') && field.defaultValue !== undefined && field.defaultValue !== '') values[field.key] = field.defaultValue;
      if ((values[field.key] === undefined || values[field.key] === '') && field.type === 'boolean') values[field.key] = 'no';
    }
    return {record, values};
  });
}

function targetValueProblem(installation, def, entity, field, value, values) {
  if (!fieldVisible(field, values)) return '';
  if (value === undefined || value === null || value === '') return field.required ? `${field.label} is required.` : '';
  if (field.type === 'integer' && !Number.isInteger(Number(value))) return `${field.label} must be a whole number.`;
  if (['decimal', 'currency'].includes(field.type) && !Number.isFinite(Number(value))) return `${field.label} must be a number.`;
  if (field.type === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(String(value)) || Number.isNaN(Date.parse(`${value}T00:00:00Z`)))) return `${field.label} must be a valid date.`;
  if (field.type === 'datetime' && Number.isNaN(Date.parse(String(value)))) return `${field.label} must be a valid date and time.`;
  if (field.type === 'boolean' && !['yes', 'no', 'true', 'false'].includes(String(value))) return `${field.label} must be yes or no.`;
  if (field.type === 'choice' && !(field.options || []).includes(String(value))) return `${field.label} must be one of ${(field.options || []).join(', ')}.`;
  if (field.type === 'reference' && value) {
    const target = entityById(def, field.reference?.entityId);
    const linked = target ? recordsFor(installation, target.id).find((row) => row.id === value && !row.deleted) : null;
    if (!linked) return `${field.label} references a record that is not available in the target release.`;
  }
  return '';
}

function upgradeIntegrity(installation, targetRelease, migration = {}) {
  const def = targetRelease.definition;
  const blockers = [];
  const warnings = [];
  for (const entity of def.entities) {
    const rows = migrationValues(installation, entity, migration);
    for (const row of rows) {
      const governed = coreGovernedFields(def, entity.id, row.record);
      for (const key of governed) {
        const field = fieldByKey(entity, key);
        if (field && String(row.values[key] ?? '') !== String(row.record.values?.[key] ?? '')) blockers.push(`${entity.name} ${row.record.id} has a Core link; migration cannot change financial field '${field.label}'. Correct the linked Core transaction and issue a replacement record.`);
      }
    }
    for (const field of entity.fields) {
      const key = `${entity.id}.${field.key}`;
      for (const row of rows) {
        const problem = targetValueProblem(installation, def, entity, field, row.values[field.key], row.values);
        if (problem) blockers.push(`${entity.name} · ${problem}${migration.values?.[key] || migration.defaults?.[key] !== undefined ? ' (migration applied)' : ' Supply a migration default or value mapping.'}`);
      }
      if (field.unique) {
        const seen = new Map();
        for (const row of rows) {
          const value = row.values[field.key];
          if (value === undefined || value === '') continue;
          if (seen.has(String(value))) blockers.push(`${entity.name}.${field.label} duplicates '${value}' in ${seen.get(String(value))} and ${row.record.id}; map one value before upgrading.`);
          else seen.set(String(value), row.record.id);
        }
      }
    }
    const wf = (def.workflows || []).find((item) => item.entityId === entity.id);
    if (wf) {
      for (const row of rows) {
        const mappedState = migration.states?.[`${entity.id}.${row.record.state}`] || row.record.state;
        if (!wf.states.includes(mappedState)) blockers.push(`${entity.name} ${row.record.id} is in state '${row.record.state}', which is not in the target workflow. Supply a state mapping.`);
      }
    }
    for (const record of rows.map((row) => row.record)) {
      const relationships = (entity.relationships || []).filter((rel) => rel.type === 'one-to-one');
      for (const rel of relationships) {
        const child = entityById(def, rel.toEntityId);
        const linked = child ? recordsFor(installation, child.id).find((row) => !row.deleted && String(row.values?.[rel.field] || '') === record.id) : null;
        if (linked && record.values?.id && String(linked.values?.[rel.field]) !== record.id && !(migration.values?.[`${entity.id}.id`] || {})[String(linked.values?.[rel.field])]) warnings.push(`One-to-one relationship ${rel.label || rel.id} may need reconciliation.`);
      }
    }
  }
  const configuredRoles = Object.values(installation.config?.appRoles || {});
  for (const role of configuredRoles) {
    if (role && role !== 'Administrator' && !(def.permissions || []).some((grant) => grant.role === role)) blockers.push(`Assigned application role '${role}' no longer exists in the target release. Map or reassign it before upgrading.`);
  }
  return {blockers, warnings};
}

function commentChanged(prior, target) {
  return JSON.stringify({command: prior.command, outputField: prior.outputField, mapping: prior.mapping}) !== JSON.stringify({command: target.command, outputField: target.outputField, mapping: target.mapping});
}

export function upgradePreview(installation, targetVersion = null, migration = {}) {
  const app = appById(installation.appId);
  if (!app) return {ok: false, reason: 'Application not found.'};
  const current = Number(installation.appVersion);
  const latest = latestRelease(app.id);
  const target = Number(targetVersion || latest?.version || current);
  const currentRelease = installation.releaseId ? STUDIO_RELEASES.find((r) => r.id === installation.releaseId) : releaseForVersion(app.id, current);
  const targetRelease = releaseForVersion(app.id, target);
  const rollback = target < current;
  const changes = [];
  const blockers = [];
  if (!currentRelease) blockers.push('The installed release snapshot is missing; restore the retained release before changing version.');
  if (!targetRelease) blockers.push(`Release v${target} is not retained or is not published.`);
  if (targetRelease && currentRelease) {
    const currentEntities = new Map(currentRelease.definition.entities.map((e) => [e.id, e]));
    const targetEntities = new Map(targetRelease.definition.entities.map((e) => [e.id, e]));
    for (const [id, targetEntity] of targetEntities) {
      const currentEntity = currentEntities.get(id);
      if (!currentEntity) { changes.push(`New entity ${targetEntity.name}`); continue; }
      const currentFields = new Map(currentEntity.fields.map((f) => [f.key, f]));
      for (const field of targetEntity.fields) {
        const prior = currentFields.get(field.key);
        if (!prior) { changes.push(`New field ${targetEntity.name}.${field.label}`); continue; }
        else if (prior.type !== field.type) changes.push(`Field type change ${targetEntity.name}.${field.label}: ${prior.type} → ${field.type}`);
        else if (Boolean(prior.required) !== Boolean(field.required)) changes.push(`Required change ${targetEntity.name}.${field.label}`);
        if ((prior.formula || '') !== (field.formula || '')) changes.push(`Formula change ${targetEntity.name}.${field.label}: ${prior.formula || '—'} → ${field.formula || '—'}`);
      }
      for (const field of currentEntity.fields) if (!targetEntity.fields.some((f) => f.key === field.key)) changes.push(`Retained historical field ${targetEntity.name}.${field.label} remains readable`);
      if (JSON.stringify(currentEntity.relationships || []) !== JSON.stringify(targetEntity.relationships || [])) changes.push(`Relationship configuration changed for ${targetEntity.name}`);
    }
    for (const id of currentEntities.keys()) if (!targetEntities.has(id)) changes.push(`Removed entity ${currentEntities.get(id).name} is retained as historical data`);
    const currentWorkflows = new Map((currentRelease.definition.workflows || []).map((item) => [item.id, item]));
    for (const workflow of targetRelease.definition.workflows || []) {
      const prior = currentWorkflows.get(workflow.id);
      if (!prior) changes.push(`New workflow ${workflow.name}`);
      else if (JSON.stringify(prior.states) !== JSON.stringify(workflow.states) || JSON.stringify(prior.transitions || []) !== JSON.stringify(workflow.transitions || [])) changes.push(`Workflow configuration changed for ${workflow.name}`);
    }
    const currentCommands = new Map((currentRelease.definition.coreCommands || []).map((item) => [item.id, item]));
    for (const command of targetRelease.definition.coreCommands || []) {
      const prior = currentCommands.get(command.id);
      if (!prior) { changes.push(`New Core command ${command.label}`); continue; }
      if (commentChanged(prior, command)) {
        changes.push(`Core command mapping changed for ${command.label}`);
        const linked = recordsFor(installation, command.entityId).some((record) => (currentRelease.definition.coreCommands || []).filter((item) => item.entityId === command.entityId).some((item) => record.values?.[item.outputField]) || (record.coreLinks || []).length);
        if (linked) blockers.push(`Core command ${command.label} has linked operational records. Correct or close those Core transactions before changing the mapping.`);
      }
    }
    if (rollback) changes.push(`Compatible rollback ${current} → ${target}; operational records remain and no destructive schema revert is performed`);
    if (!rollback && target > current) changes.push(`Upgrade ${current} → ${target}; existing records and customer configuration are retained`);
    const integrity = upgradeIntegrity(installation, targetRelease, migration);
    blockers.push(...integrity.blockers);
    changes.push(...integrity.warnings);
  }
  return {
    ok: true, app, draft: app, current, target, rollback, migration,
    currentRelease, targetRelease, changes: changes.length ? changes : ['The installation is already on this release'],
    blockers,
  };
}

function migrateInstallation(installation, targetRelease, migration = {}) {
  const definition = targetRelease.definition;
  const data = installation.data || (installation.data = {});
  for (const entity of definition.entities) {
    if (!Array.isArray(data[entity.id])) data[entity.id] = [];
    for (const record of data[entity.id]) {
      if (!record.values) record.values = {};
      const before = {...record.values};
      const governedBefore = coreGovernedFields(definition, entity.id, record);
      for (const field of entity.fields) {
        const key = `${entity.id}.${field.key}`;
        const mapped = migration.values?.[key];
        if (mapped && record.values[field.key] !== undefined && Object.prototype.hasOwnProperty.call(mapped, String(record.values[field.key]))) {
          record.values[field.key] = mapped[String(record.values[field.key])];
        }
        if ((record.values[field.key] === undefined || record.values[field.key] === '') && migration.defaults?.[key] !== undefined) record.values[field.key] = migration.defaults[key];
        if (record.values[field.key] === undefined) record.values[field.key] = field.defaultValue !== undefined && field.defaultValue !== '' ? field.defaultValue : (field.type === 'boolean' ? 'no' : '');
      }
      for (const field of entity.fields.filter((item) => item.type === 'calculated')) record.values[field.key] = evaluateFormula(field.formula, record.values);
      for (const key of governedBefore) {
        if (String(record.values[key] ?? '') !== String(before[key] ?? '')) throw new Error(`${entity.name} ${record.id}: migration cannot change Core-linked field ${key}. Correct the linked Core transaction first.`);
      }
      const mappedState = migration.states?.[`${entity.id}.${record.state}`];
      if (mappedState) record.state = mappedState;
      record.fieldHistory = [...(record.fieldHistory || []), {at: nowStamp(), release: targetRelease.version, before, after: {...record.values}, migration}];
      record.history = [...(record.history || []), {at: nowStamp(), action: `Upgraded to v${targetRelease.version}`, by: currentPlatformIdentity().name, state: record.state, detail: `Retained ${record.id} with migration evidence`}];
    }
  }
  installation.schemaVersion = targetRelease.schemaVersion || 1;
  installation.releaseChecksum = targetRelease.checksum;
}

export function upgradeInstallation(installation, targetVersion = null, migration = {}) {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio upgrade authority.'};
  const preview = upgradePreview(installation, targetVersion, migration);
  if (!preview.ok) return preview;
  if (preview.blockers.length) return {ok: false, reason: preview.blockers.join(' '), preview};
  if (preview.target === preview.current && installation.releaseId === preview.targetRelease?.id) return {ok: true, installation, preview, unchanged: true};
  const prior = {appVersion: installation.appVersion, releaseId: installation.releaseId, releaseChecksum: installation.releaseChecksum, data: deepClone(installation.data || {}), config: deepClone(installation.config || {})};
  try {
    runTransaction(() => {
      migrateInstallation(installation, preview.targetRelease, migration);
      installation.appVersion = preview.targetRelease.version;
      installation.releaseId = preview.targetRelease.id;
      installation.history = [...(installation.history || []), {at: '2026-12-03', action: preview.rollback ? 'Compatible rollback' : 'Version upgraded', by: currentPlatformIdentity().name, from: prior.appVersion, to: preview.targetRelease.version, fromRelease: prior.releaseId, toRelease: preview.targetRelease.id, checksum: preview.targetRelease.checksum, migration}];
    }, 'studio-upgrade');
  } catch (error) {
    Object.assign(installation, prior);
    return {ok: false, reason: `Upgrade failed; the prior installed release was preserved: ${error.message}`};
  }
  auditStudio(preview.rollback ? 'Application rolled back' : 'Application upgraded', `${installation.appId} · ${prior.appVersion} → ${preview.targetRelease.version} · ${installation.businessId} · ${preview.targetRelease.checksum}`);
  return {ok: true, installation, preview};
}

export function setInstallationStatus(installation, status, reason = '') {
  if (!studioCan('studio.build').allowed) return {ok: false, reason: 'No Studio installation authority.'};
  installation.status = status;
  installation.history = [...(installation.history || []), {at: '2026-12-03', action: status, by: currentPlatformIdentity().name, reason}];
  auditStudio('Application installation status', `${installation.id} · ${status}${reason ? ' · ' + reason : ''}`);
  return {ok: true, installation};
}

export function appUsage() {
  return STUDIO_INSTALLATIONS.map((i) => ({
    installation: i,
    app: appById(i.appId),
    records: Object.values(i.data || {}).reduce((n, rows) => n + rows.filter((r) => !r.deleted).length, 0),
  }));
}

export function studioSummary() {
  const businessId = currentPlatformBusiness().id;
  const apps = appsForBusiness(businessId);
  const catalogue = catalogueApps(businessId);
  return {
    businessId, installed: apps.length, catalogue: catalogue.length,
    records: apps.reduce((n, x) => n + Object.values(x.installation.data || {}).reduce((m, rows) => m + rows.filter((r) => !r.deleted).length, 0), 0),
    drafts: STUDIO_APPS.filter((a) => a.status === 'draft' && (a.ownerBusinessId === businessId || a.ownerType === 'publisher')).length,
    published: STUDIO_APPS.filter((a) => a.status === 'published').length,
    grants: STUDIO_GRANTS.filter((g) => g.status === 'Active').length,
    aiSeats: entitlementFor(businessId).aiSeats,
  };
}
