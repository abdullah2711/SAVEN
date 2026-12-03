// SAVEN Studio, Publisher and application runtime. Studio is a separate product
// portal: it does not require Core, a chart of accounts or accounting setup.
import {escape as e} from './model.js';
import {icon} from './icons.js';
import {
  PLATFORM_BUSINESSES, PLATFORM_IDENTITIES, PLATFORM_SESSION, entitlementFor,
  currentPlatformBusiness, currentPlatformIdentity, membershipFor, studioCan,
  studioRoles, aiSeatAvailable, switchStudioBusiness, switchStudioIdentity, platformAudit,
} from './platform-store.js';
import {
  STUDIO_APPS, STUDIO_INSTALLATIONS, STUDIO_RELEASES, STUDIO_GRANTS, STUDIO_AUDIT,
  STUDIO_AI_PROPOSALS, STUDIO_AI_RUNS, STUDIO_TEMPLATES, FIELD_TYPES,
  appById, installationById, appsForBusiness, catalogueApps, entityById, fieldByKey,
  registerForEntity, formForEntity, workflowForEntity, recordsFor, auditStudio,
  validateValues, createRecord, updateRecord, transitionRecord, deleteRecord, validateApp,
  newApp, addEntity, addField, addRelationship, addFormSection, updateRegister, addDocument, addCoreCommand, addPermissionGrant, addValidationRule, publishApp, shareApp, installFromCatalogue, upgradePreview,
  upgradeInstallation, setInstallationStatus, appUsage, studioSummary, evaluateFormula,
} from './studio-model.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const badge = (text, kind = '') => `<span class="badge ${kind}">${e(text)}</span>`;
const statusKind = (status) => /published|active|approved|paid|complete|hired|issued|open|official/i.test(status) ? 'good' : /draft|proposed|pending|scheduled|screening|interview|submitted|part paid/i.test(status) ? '' : /reject|cancel|retired|uninstalled|closed|fail/i.test(status) ? 'warn' : '';
const nowDate = '2026-12-03';

export const STUDIO_TABS = [
  ['dashboard', 'Studio home'],
  ['applications', 'Applications'],
  ['builder', 'Builder'],
  ['catalogue', 'Catalogue'],
  ['publisher', 'Publisher'],
  ['ai', 'Studio AI'],
  ['settings', 'Plan & AI'],
];

let UI = {q: '', filter: '', page: 1, aiPrompt: '', aiTemplate: '', aiProposal: '', builderEntity: '', notice: ''};

const currentBusiness = () => currentPlatformBusiness();
const currentEnt = () => entitlementFor(currentBusiness().id);
const currentMembership = () => membershipFor(currentPlatformIdentity().id, currentBusiness().id);
const canBuild = () => studioCan('studio.build').allowed;
const canPublish = () => studioCan('studio.publish').allowed;
const canUseAI = () => aiSeatAvailable().allowed;
const currentInstallation = (code) => installationById(code) || null;
const appForInstallation = (installation) => installation ? appById(installation.appId) : null;
const ownedApps = () => STUDIO_APPS.filter((a) => a.ownerBusinessId === currentBusiness().id || (currentEnt().publisher && a.ownerType === 'publisher'));
const newId = (prefix, list) => prefix + '-' + String(list.length + 1).padStart(4, '0');

function nav(route) { return new URLSearchParams(Object.fromEntries(Object.entries(route).filter(([, v]) => v !== undefined && v !== ''))).toString(); }
function studioLink(route, label, extra = '') { return `<button type="button" class="text-button" data-studio-nav="${e(nav({module: 'studio', ...route}))}" ${extra}>${label}</button>`; }
function routeButton(route, label, extra = '', cls = 'button') { return `<button type="button" class="${cls}" data-studio-nav="${e(nav({module: 'studio', ...route}))}" ${extra}>${label}</button>`; }
function studioHeading(title, description, actions = '') { return `<div class="page-heading"><div><div class="eyebrow">${e(currentBusiness().name)} · Studio workspace</div><h1>${e(title)}</h1><p>${e(description)}</p></div><div class="actions">${actions}</div></div>`; }
function panel(title, body, related = '') { return `<section class="panel"><div class="panel-head"><h2>${e(title)}</h2><div class="related">${related}</div></div>${body}</section>`; }
function stat(label, value, note) { return `<section class="stat"><span class="stat-label">${e(label)}</span><strong class="value numeric">${e(value)}</strong><small>${e(note)}</small></section>`; }
function emptyPanel(title, text, action = '') { return `<section class="panel empty"><div class="empty-mark">◇</div><h2>${e(title)}</h2><p>${e(text)}</p>${action ? `<div class="related">${action}</div>` : ''}</section>`; }
function appBadge(app) { return badge(app.status === 'published' ? `Published v${app.version}` : app.status, statusKind(app.status)); }
function installFor(appId, businessId = currentBusiness().id) { return STUDIO_INSTALLATIONS.find((i) => i.appId === appId && i.businessId === businessId && i.status !== 'Uninstalled') || null; }
function entityName(app, id) { return entityById(app, id)?.name || id; }
function recordLabel(app, entity, record) { const field = entity?.labelField || 'id'; return record?.values?.[field] || record?.id || '(record)'; }
function referenceOptions(app, installation, field, selected = '') {
  const target = entityById(app, field.reference?.entityId);
  if (!target || !installation) return '';
  return recordsFor(installation, target.id).filter((r) => !r.deleted).map((r) => `<option value="${e(r.id)}" ${String(selected) === String(r.id) ? 'selected' : ''}>${e(recordLabel(app, target, r))}</option>`).join('');
}

/* ------------------------------------------------------------------ layout */
export function view(tab = 'dashboard', route = {}, ctx = {}) {
  UI.q = route.q || UI.q;
  if (!currentEnt().studio) return emptyPanel('Studio is not entitled', `The business ${currentBusiness().name} has no Studio subscription. Core access does not grant Studio, and Studio does not require Core.`, routeButton({tab: 'settings'}, 'Review plan'));
  if (tab === 'applications') return applicationsView(route, ctx);
  if (tab === 'builder') return builderView(route, ctx);
  if (tab === 'catalogue') return catalogueView(route, ctx);
  if (tab === 'publisher') return publisherView(route, ctx);
  if (tab === 'ai') return aiView(route, ctx);
  if (tab === 'settings') return settingsView(route, ctx);
  return dashboardView(route, ctx);
}

/* --------------------------------------------------------------- dashboard */
function dashboardView(route, ctx) {
  const summary = studioSummary();
  const installed = appsForBusiness();
  const ai = aiSeatAvailable();
  return studioHeading('Studio home', 'Applications, builder, catalogue, Publisher and native Studio AI in one product context.')+`<div class="callout"><strong>SAVEN Studio workspace.</strong> This portal is independent of Core. Applications own their records; financial actions appear only when the same business has an enabled Core entitlement.</div>
  <div class="stats">${stat('Installed applications', String(summary.installed), 'Business-specific installations')}${stat('Application records', String(summary.records), 'Across installed applications')}${stat('Catalogue', String(summary.catalogue), 'Official and privately granted')}${stat('Studio AI', ai.allowed ? `${summary.aiSeats} seat${summary.aiSeats === 1 ? '' : 's'}` : 'No seat', ai.allowed ? 'Named seat available' : 'Manual builder remains available')}</div>
  <div class="two-column">
    <section class="panel"><div class="panel-head"><h2>Installed applications</h2><div class="related">${routeButton({tab: 'catalogue'}, 'Open catalogue')}</div></div><div class="panel-body">${installed.map(({installation, app}) => `<div class="quiet-row"><div><strong>${e(app.name)}</strong><small>${e(installation.businessName)} · v${installation.appVersion} · ${e(installation.status)} · ${Object.values(installation.data || {}).reduce((n, rows) => n + rows.filter((r) => !r.deleted).length, 0)} records</small></div>${routeButton({tab: 'applications', code: installation.id}, 'Operate')}</div>`).join('') || '<p class="form-note">No application installed. Open the catalogue or create a private application.</p>'}</div></section>
    <section class="panel"><div class="panel-head"><h2>Build and publish</h2></div><div class="panel-body"><div class="quiet-row"><div><strong>Application builder</strong><small>Data model, forms, registers, workflows, permissions and Core mappings</small></div>${routeButton({tab: 'builder'}, 'Open builder')}</div><div class="quiet-row"><div><strong>Studio AI</strong><small>${ai.allowed ? 'Describe an application, reuse catalogue functionality or extend an existing definition' : 'AI seat not enabled; all manual builder tools remain available'}</small></div>${routeButton({tab: 'ai'}, ai.allowed ? 'Ask Studio AI' : 'Review AI seat')}</div><div class="quiet-row"><div><strong>Publisher</strong><small>${currentEnt().publisher ? 'Economic Systems publisher workspace' : 'Private sharing and customer-owned applications'}</small></div>${routeButton({tab: 'publisher'}, 'Open publisher')}</div></div></section>
  </div>
  <section class="panel"><div class="panel-head"><h2>Recent Studio activity</h2><span class="badge">${STUDIO_AUDIT.length} events</span></div><div class="table-scroll"><table><thead><tr><th>Event</th><th>Action</th><th>Actor</th><th>Detail</th></tr></thead><tbody>${STUDIO_AUDIT.slice().reverse().slice(0, 8).map((a) => `<tr><td>${e(a.at)}</td><td>${e(a.action)}</td><td>${e(a.actor)}</td><td class="secondary">${e(a.detail)}</td></tr>`).join('') || '<tr><td colspan="4">No Studio change recorded.</td></tr>'}</tbody></table></div><div class="table-footer">Application definitions and records are session-only in this fixture. A production backend must isolate definitions, installations, records and audit per business.</div></section>`;
}

/* ------------------------------------------------------------- applications */
function applicationsView(route, ctx) {
  if (route.code) {
    const installation = currentInstallation(route.code);
    if (!installation) return emptyPanel('Application installation not found', 'The installation may belong to another business.', routeButton({tab: 'applications'}, 'Back to applications'));
    return runtimeView(installation, route, ctx);
  }
  const installed = appsForBusiness();
  return studioHeading('Applications', 'Operate published applications with isolated records, forms, registers, workflows and authorized Core actions.')+`<div class="filterbar"><label>Search<input type="search" data-studio-q value="${e(UI.q)}" placeholder="Application, entity or record"></label><span class="badge">${installed.length} installed</span>${routeButton({tab: 'catalogue'}, 'Catalogue', '', 'button primary')}</div>
  <div class="grid">${installed.map(({installation, app}) => `<button type="button" class="workflow-card" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id}))}"><h3>${e(app.name)}</h3><p>${e(app.description)}</p><small>${e(installation.businessName)} · v${installation.appVersion} · ${e(installation.status)} · ${Object.values(installation.data || {}).reduce((n, rows) => n + rows.filter((r) => !r.deleted).length, 0)} records</small></button>`).join('') || '<p class="form-note">No applications installed for this business.</p>'}</div>
  ${panel('What this workspace is', '<div class="panel-body"><p>Application operation is separate from application development. Staff using a published recruitment or school application see its registers, forms and workflows here; builder controls appear only in the Builder tab.</p></div>')}`;
}

function runtimeView(installation, route, ctx) {
  const app = appForInstallation(installation);
  if (!app) return emptyPanel('Definition missing', 'The installed application definition is unavailable.');
  if (installation.status !== 'Active') {
    return studioHeading(app.name, `${installation.businessName} · application ${installation.status.toLowerCase()}`)+`<section class="panel"><div class="panel-head"><h2>Application ${e(installation.status.toLowerCase())}</h2>${badge(installation.status, 'warn')}</div><div class="panel-body"><p>Ordinary application access and scheduled jobs stop while the installation is ${e(installation.status.toLowerCase())}. Existing records, definitions, history and any posted Core evidence remain retained.</p><div class="related">${canBuild() ? `<button class="button primary" data-studio-install-status="Active" data-studio-install="${e(installation.id)}">Re-enable application</button>` : ''}${routeButton({tab: 'applications'}, 'All applications')}</div></div></section>`;
  }
  const entityId = route.screen || '';
  if (route.form === 'reports') return appReports(installation, app);
  if (!entityId) {
    return `<div class="panel-head"><div><div class="eyebrow">${e(installation.businessName)} · v${installation.appVersion}</div><h1>${e(app.name)}</h1><p>${e(app.description)}</p></div><div class="related">${badge(installation.status, statusKind(installation.status))}${canBuild() ? routeButton({tab: 'builder', code: app.id}, 'Open builder') : ''}${routeButton({tab: 'applications'}, 'All applications')}${routeButton({tab: 'applications', code: installation.id, form: 'reports'}, 'Reports & documents')}${canBuild() ? `<button class="button" data-studio-install-status="Disabled" data-studio-install="${e(installation.id)}">Disable</button><button class="button" data-studio-install-status="Uninstalled" data-studio-install="${e(installation.id)}">Uninstall</button>` : ''}</div></div>
    <div class="stats">${app.entities.map((entity) => stat(entity.plural, String(recordsFor(installation, entity.id).filter((r) => !r.deleted).length), `${entity.fields.length} fields`)).join('')}</div>
    <div class="grid">${app.entities.map((entity) => `<button type="button" class="workflow-card" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, screen: entity.id, form: 'register'}))}"><h3>${e(entity.plural)}</h3><p>${e(entity.fields.slice(0, 4).map((f) => f.label).join(' · '))}</p><small>Open register →</small></button>`).join('')}</div>
    ${app.coreCommands?.length ? `<section class="panel"><div class="panel-head"><h2>Core commands</h2>${badge(currentEnt().core ? 'Core available' : 'Core not entitled', currentEnt().core ? 'good' : 'warn')}</div><div class="table-scroll"><table><thead><tr><th>Command</th><th>Entity</th><th>Canonical operation</th><th>Status</th></tr></thead><tbody>${app.coreCommands.map((cmd) => `<tr><td>${e(cmd.label)}</td><td>${e(entityName(app, cmd.entityId))}</td><td class="mono">${e(cmd.command)}</td><td>${badge(currentEnt().core ? 'Available with Core' : 'Unavailable without Core', currentEnt().core ? 'good' : 'warn')}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Studio never maintains a second accounting engine. A Core command receives the same permission, period, approval, valuation and reconciliation checks as a native form.</div></section>` : ''}`;
  }
  const entity = entityById(app, entityId);
  if (!entity) return emptyPanel('Entity not found', 'Choose another register.', routeButton({tab: 'applications', code: installation.id}, 'Back to application'));
  if (route.form === 'new' || route.mode) return recordFormView(installation, app, entity, route, ctx);
  return registerView(installation, app, entity, route, ctx);
}

function appReports(installation, app) {
  const rows = app.entities.map((entity) => {
    const records = recordsFor(installation, entity.id).filter((r) => !r.deleted);
    const amounts = entity.fields.filter((f) => ['currency', 'decimal'].includes(f.type)).map((field) => ({field, total: round2(records.reduce((n, r) => n + (Number(r.values[field.key]) || 0), 0))}));
    const states = [...new Set(records.map((r) => r.state))].map((state) => `${state}: ${records.filter((r) => r.state === state).length}`).join(' · ');
    return {entity, records, amounts, states};
  });
  return `<div class="panel-head"><div><div class="eyebrow">${e(installation.businessName)} · ${e(app.name)}</div><h2>Reports and documents</h2><p>Application-owned operational reporting. These figures are not Core accounting balances.</p></div><div class="related">${badge(installation.status, statusKind(installation.status))}<button class="button" data-studio-print>Print report</button>${routeButton({tab: 'applications', code: installation.id}, 'Application home')}</div></div>
  <div class="stats">${rows.map(({entity, records}) => stat(entity.plural, String(records.length), 'Active records')).join('')}</div>
  <section class="panel"><div class="panel-head"><h2>Entity summaries</h2><span class="badge">${rows.length} entities</span></div><div class="table-scroll"><table><thead><tr><th>Entity</th><th>States</th><th>Numeric totals</th></tr></thead><tbody>${rows.map(({entity, states, amounts}) => `<tr><td>${e(entity.name)}</td><td class="secondary">${e(states || 'No records')}</td><td>${amounts.map(({field, total}) => `${e(field.label)} ${money(total)}`).join('<br>') || '—'}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Filtered registers, aggregations and related-record views read application-owned records. Core financial drill-through is available only through authorized canonical commands and links.</div></section>
  ${panel('Documents', `<div class="table-scroll"><table><thead><tr><th>Document</th><th>Entity</th><th>Format</th><th>Fields</th><th></th></tr></thead><tbody>${(app.documents || []).map((doc) => `<tr><td>${e(doc.name)}</td><td>${e(entityName(app, doc.entityId))}</td><td>${e(doc.format)}</td><td class="secondary">${e((doc.fields || []).join(', '))}</td><td><button class="button" data-studio-print>Preview / print</button></td></tr>`).join('') || '<tr><td colspan="5">No document defined.</td></tr>'}</tbody></table></div><div class="table-footer">Print output uses the shared SAVEN document shell. Official statutory references appear only after a real authority acknowledgement.</div>`)}
  ${panel('Scheduled work', `<div class="table-body"><p class="form-note" style="padding:18px">No scheduled job is configured for this application in the design fixture. A production runtime must retain job identity, scope, idempotency, retry, cancellation and completion evidence. Disabling or uninstalling the installation stops active jobs without deleting records or audit history.</p></div>`)}`;
}

function registerView(installation, app, entity, route, ctx) {
  const reg = registerForEntity(app, entity.id);
  const filters = {};
  const rows = recordsFor(installation, entity.id).filter((r) => !r.deleted)
    .filter((r) => !UI.q || Object.values(r.values).join(' ').toLowerCase().includes(UI.q.toLowerCase()) || r.id.toLowerCase().includes(UI.q.toLowerCase()))
    .filter((r) => Object.entries(filters).every(([key, value]) => !value || String(r.values[key]) === value))
    .sort((a, b) => String(a.values[reg?.sort.key || entity.labelField] ?? '').localeCompare(String(b.values[reg?.sort.key || entity.labelField] ?? ''), undefined, {numeric: true}));
  const pageSize = reg?.pageSize || 20;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(Math.max(1, UI.page), pages);
  const slice = rows.slice((page - 1) * pageSize, page * pageSize);
  const cols = (reg?.columns || entity.fields.slice(0, 6).map((f) => f.key)).map((key) => fieldByKey(entity, key)).filter(Boolean);
  return `<div class="panel-head"><div><div class="eyebrow">${e(installation.businessName)} · ${e(app.name)}</div><h2>${e(entity.plural)}</h2></div><div class="related">${badge(rows.length + ' records')}${canBuild() ? routeButton({tab: 'builder', code: app.id, screen: entity.id, form: 'forms'}, 'Form builder') : ''}${routeButton({tab: 'applications', code: installation.id}, 'Application home')}${badge(installation.status, statusKind(installation.status))}</div></div>
  <form class="filterbar" data-studio-filter><label>Search<input type="search" name="q" value="${e(UI.q)}" placeholder="Search ${e(entity.plural.toLowerCase())}"></label>${(reg?.filters || []).slice(0, 2).map((key) => { const field = fieldByKey(entity, key); return field ? `<label>${e(field.label)}<select name="${e(key)}"><option value="">All</option>${(field.options || []).map((o) => `<option>${e(o)}</option>`).join('')}</select></label>` : ''; }).join('')}<button class="button" type="button" data-studio-reset>Reset</button><button class="button primary" type="button" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, screen: entity.id, form: 'new'}))}">New ${e(entity.name.toLowerCase())}</button></form>
  <section class="panel"><div class="panel-head"><h2>${e(reg?.name || entity.plural)}</h2><div class="related"><span class="badge">${rows.length} rows</span><button class="button" data-studio-export>Export CSV</button></div></div><div class="table-scroll"><table class="studio-register"><thead><tr><th>Record</th>${cols.map((f) => `<th class="${['integer', 'decimal', 'currency'].includes(f.type) ? 'numeric' : ''}">${e(f.label)}</th>`).join('')}<th>State</th><th></th></tr></thead><tbody>${slice.map((record) => `<tr class="row-link" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, screen: entity.id, mode: record.id}))}"><td class="mono">${e(record.id)}</td>${cols.map((f) => `<td class="${['integer', 'decimal', 'currency'].includes(f.type) ? 'numeric' : ''}">${cellValue(record, f)}</td>`).join('')}<td>${badge(record.state, statusKind(record.state))}</td><td class="row-go">›</td></tr>`).join('') || `<tr><td colspan="${cols.length + 3}">No ${e(entity.plural.toLowerCase())} match these filters.</td></tr>`}</tbody></table></div>
  <div class="table-footer"><span>Showing ${rows.length ? (page - 1) * pageSize + 1 : 0}–${Math.min(page * pageSize, rows.length)} of ${rows.length} ${e(entity.plural.toLowerCase())} · page ${page} of ${pages}</span><div class="related">${page > 1 ? `<button class="button" type="button" data-studio-page="prev">Previous</button>` : ''}${page < pages ? `<button class="button" type="button" data-studio-page="next">Next</button>` : ''}</div></div>
  <div class="panel-body"><p class="form-note">Studio registers inherit the shared SAVEN table, form, status, keyboard and responsive standards. Search, column selection, export and record navigation are part of the application definition.</p></div></section>`;
}

function cellValue(record, field) {
  const value = record.values[field.key];
  if (value === undefined || value === '') return '—';
  if (field.type === 'currency') return money(value);
  if (field.type === 'reference') return `<span class="mono">${e(value)}</span>`;
  if (field.type === 'boolean') return value === 'yes' ? 'Yes' : 'No';
  return e(value);
}

function recordFormView(installation, app, entity, route, ctx) {
  const childRelation = route.form && route.form.startsWith('new-child:') ? app.entities.flatMap((e) => e.relationships || []).find((r) => r.id === route.form.slice(10)) : null;
  const parent = childRelation ? recordsFor(installation, childRelation.fromEntityId).find((r) => r.id === route.mode && !r.deleted) : null;
  const editing = !childRelation && route.mode && route.mode !== 'new' ? recordsFor(installation, entity.id).find((r) => r.id === route.mode) : null;
  if ((route.mode && route.mode !== 'new' && !editing && !childRelation) || (childRelation && !parent)) return emptyPanel('Record not found', 'The record may have been logically deleted.', routeButton({tab: 'applications', code: installation.id, screen: entity.id, form: 'register'}, 'Back to register'));
  const formDef = formForEntity(app, entity.id);
  const fields = formDef ? formDef.sections.flatMap((section) => section.fields.map((key) => ({section, field: fieldByKey(entity, key)})).filter((x) => x.field)) : entity.fields.map((field) => ({section: {label: 'Details'}, field}));
  const wf = workflowForEntity(app, entity.id);
  const transitions = wf && editing ? wf.transitions.filter((t) => t.from === editing.state) : [];
  const coreCommands = (app.coreCommands || []).filter((cmd) => cmd.entityId === entity.id);
  return `<div class="panel-head"><div><div class="eyebrow">${e(app.name)} · ${e(entity.name)}</div><h2>${editing ? e(recordLabel(app, entity, editing)) : `New ${e(entity.name.toLowerCase())}${parent ? ' · ' + e(recordLabel(app, entityById(app, childRelation.fromEntityId), parent)) : ''}`}</h2></div><div class="related">${editing ? badge(editing.state, statusKind(editing.state)) : badge('New', '')}${routeButton({tab: 'applications', code: installation.id, screen: entity.id, form: 'register'}, 'Back to register')}</div></div>
  <section class="panel"><div class="panel-head"><h2>${editing ? e(editing.id) : 'Record details'}</h2><div class="related">${editing ? badge('Updated ' + editing.updatedAt, '') : badge('Draft')}${editing ? `<button class="button" data-studio-print>Print</button>` : ''}</div></div>
  <form data-studio-record-form="${e(entity.id)}" data-studio-install="${e(installation.id)}" data-studio-record="${e(editing?.id || '')}" class="panel-body form-grid">
    ${[...new Set(fields.map((x) => x.section.label))].map((sectionLabel) => `<div class="wide"><div class="section-title">${e(sectionLabel)}</div><div class="form-grid">${fields.filter((x) => x.section.label === sectionLabel).map(({field}) => fieldInput(app, installation, field, editing, childRelation && field.key === childRelation.field ? parent?.id : '')).join('')}</div></div>`).join('')}
    <div class="related wide"><button class="button primary" type="submit">${editing ? 'Save record' : 'Create record'}</button><button class="button" type="button" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, screen: entity.id, form: 'register'}))}">Cancel</button></div>
  </form></section>
  ${editing ? relatedRecordsView(installation, app, entity, editing) : ''}
  ${editing ? `<div class="two-column"><section class="panel"><div class="panel-head"><h2>Workflow</h2><span class="badge">${e(editing.state)}</span></div><div class="panel-body">${transitions.length ? `<div class="related">${transitions.map((t) => `<button type="button" class="button primary" data-studio-transition="${e(t.id)}" data-studio-install="${e(installation.id)}" data-studio-entity="${e(entity.id)}" data-studio-record="${e(editing.id)}">${e(t.label)}</button>`).join('')}</div><p class="form-note">Transitions recheck the configured permission, current state and required fields. Notifications are recorded as retained events; no external message is sent by this fixture.</p>` : `<p class="form-note">No transition is available from ${e(editing.state)}. ${wf ? 'A later step or an authorized correction is required.' : 'This entity has no workflow.'}</p>`}</div></section>
  <section class="panel"><div class="panel-head"><h2>History</h2></div><div class="table-scroll"><table><thead><tr><th>At</th><th>Action</th><th>By</th><th>State</th></tr></thead><tbody>${(editing.history || []).slice().reverse().map((h) => `<tr><td>${e(h.at)}</td><td>${e(h.action)}</td><td>${e(h.by)}</td><td>${e(h.state || '')}</td></tr>`).join('')}</tbody></table></div></section></div>` : ''}
  ${coreCommands.length ? `<section class="panel"><div class="panel-head"><h2>Core actions</h2>${badge(currentEnt().core ? 'Core available' : 'Core not entitled', currentEnt().core ? 'good' : 'warn')}</div><div class="table-scroll"><table><thead><tr><th>Action</th><th>Canonical command</th><th>Expected effect</th><th></th></tr></thead><tbody>${coreCommands.map((cmd) => `<tr><td>${e(cmd.label)}</td><td class="mono">${e(cmd.command)}</td><td class="secondary">${e(coreEffect(cmd))}</td><td>${editing ? `<button type="button" class="button ${currentEnt().core ? 'primary' : ''}" data-studio-core="${e(cmd.id)}" data-studio-install="${e(installation.id)}" data-studio-entity="${e(entity.id)}" data-studio-record="${e(editing.id)}" ${currentEnt().core ? '' : 'disabled'}>${currentEnt().core ? 'Run command' : 'Core not entitled'}</button>` : 'Save the record first'}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">A Studio command does not implement accounting locally. It submits a canonical Core request; Core rechecks authority, period, approval, limits, valuation and reconciliation.</div></section>` : ''}
  ${editing && canBuild() ? `<div class="panel-body"><button type="button" class="text-button" data-studio-delete="${e(editing.id)}" data-studio-install="${e(installation.id)}" data-studio-entity="${e(entity.id)}">Logically delete this record</button><p class="form-note">Deletion requires build authority, hides the record from ordinary registers and retains its identity and history.</p></div>` : ''}`;
}

function relatedRecordsView(installation, app, entity, record) {
  const relationships = (entity.relationships || []).filter((r) => ['one-to-many', 'one-to-one'].includes(r.type));
  if (!relationships.length) return '';
  const singles = relationships.filter((r) => r.type === 'one-to-one').map((rel) => {
    const child = entityById(app, rel.toEntityId);
    if (!child) return '';
    const row = recordsFor(installation, child.id).find((r) => !r.deleted && String(r.values[rel.field] || '') === record.id);
    const shown = child.fields.filter((f) => f.register).slice(0, 4);
    return `<section class="panel"><div class="panel-head"><h2>${e(rel.label || child.name)}</h2><div class="related">${badge(row ? 'Linked record' : 'Not linked')}${row ? routeButton({tab: 'applications', code: installation.id, screen: child.id, mode: row.id}, 'Open ' + child.name.toLowerCase()) : routeButton({tab: 'applications', code: installation.id, screen: child.id, form: 'new-child:' + rel.id, mode: record.id}, 'Add ' + child.name.toLowerCase())}</div></div><div class="panel-body">${row ? `<div class="record-summary"><div><small>Record</small>${e(recordLabel(app, child, row))}</div><div><small>State</small>${badge(row.state, statusKind(row.state))}</div>${shown.map((f) => `<div><small>${e(f.label)}</small>${cellValue(row, f)}</div>`).join('')}</div>` : `<p class="form-note">No ${e(child.name.toLowerCase())} is linked yet. A one-to-one relationship permits one linked record; add it without leaving this ${e(entity.name.toLowerCase())}.</p>`}</div></section>`;
  }).join('');
  return singles + relationships.filter((r) => r.type === 'one-to-many').map((rel) => {
    const child = entityById(app, rel.toEntityId);
    if (!child) return '';
    const rows = recordsFor(installation, child.id).filter((r) => !r.deleted && String(r.values[rel.field] || '') === record.id);
    const cols = child.fields.filter((f) => f.register).slice(0, 4);
    return `<section class="panel"><div class="panel-head"><h2>${e(rel.label || child.plural)}</h2><div class="related">${badge(rows.length + ' linked')}${routeButton({tab: 'applications', code: installation.id, screen: child.id, form: 'new-child:' + rel.id, mode: record.id}, 'Add ' + child.name.toLowerCase())}</div></div><div class="table-scroll"><table><thead><tr><th>Record</th>${cols.map((f) => `<th>${e(f.label)}</th>`).join('')}<th>State</th></tr></thead><tbody>${rows.map((row) => `<tr class="row-link" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, screen: child.id, mode: row.id}))}"><td class="mono">${e(row.id)}</td>${cols.map((f) => `<td>${cellValue(row, f)}</td>`).join('')}<td>${badge(row.state, statusKind(row.state))}</td></tr>`).join('') || `<tr><td colspan="${cols.length + 2}">No linked ${e(child.plural.toLowerCase())} yet.</td></tr>`}</tbody></table></div><div class="table-footer">Child records are retained independently and reference this ${e(entity.name.toLowerCase())}; add or open them without leaving the application runtime.</div></section>`;
  }).join('');
}

function fieldInput(app, installation, field, record, preselect = '') {
  const value = preselect || (record?.values?.[field.key] ?? field.defaultValue ?? '');
  const required = field.required ? 'required' : '';
  const readOnly = field.readOnly || field.type === 'calculated' ? 'readonly' : '';
  const name = `field_${field.key}`;
  if (field.type === 'choice') return `<label>${e(field.label)}${field.required ? ' *' : ''}<select name="${name}" ${required}>${field.options.map((o) => `<option ${String(value) === String(o) ? 'selected' : ''}>${e(o)}</option>`).join('')}</select>${field.help ? `<small class="secondary">${e(field.help)}</small>` : ''}</label>`;
  if (field.type === 'boolean') return `<label>${e(field.label)}<select name="${name}"><option value="yes" ${value === 'yes' ? 'selected' : ''}>Yes</option><option value="no" ${value !== 'yes' ? 'selected' : ''}>No</option></select></label>`;
  if (field.type === 'reference') return `<label>${e(field.label)}${field.required ? ' *' : ''}<select name="${name}" ${required}><option value="">Choose ${e(entityById(app, field.reference?.entityId)?.name || 'record')}</option>${referenceOptions(app, installation, field, value)}</select></label>`;
  if (field.type === 'attachment') return `<label>${e(field.label)}<input name="${name}" value="${e(value)}" placeholder="Attachment reference"></label>`;
  return `<label>${e(field.label)}${field.required ? ' *' : ''}<input name="${name}" type="${field.type === 'date' ? 'date' : field.type === 'datetime' ? 'datetime-local' : ['integer', 'decimal', 'currency'].includes(field.type) ? 'number' : 'text'}" step="${field.type === 'integer' ? '1' : '0.01'}" value="${e(value)}" ${required} ${readOnly}>${field.type === 'calculated' ? '<small class="secondary">Calculated from the definition</small>' : field.help ? `<small class="secondary">${e(field.help)}</small>` : ''}</label>`;
}

function coreEffect(cmd) {
  if (cmd.command === 'sales.invoice.create') return 'Creates a draft Core sales invoice; posting and approval remain Core actions.';
  if (cmd.command === 'accounting.journal.prepare') return 'Prepares a draft Core journal linked to this application record.';
  return 'Canonical Core command.';
}

/* ----------------------------------------------------------------- builder */
function builderView(route, ctx) {
  if (!canBuild()) return emptyPanel('Builder authority required', 'Your Studio membership does not include application development.', routeButton({tab: 'applications'}, 'Open applications'));
  const app = route.code ? appById(route.code) : null;
  if (!app) {
    return studioHeading('Builder', 'Develop private applications, reuse catalogue definitions and publish governed releases.', routeButton({tab: 'ai'}, 'Describe with AI', '', 'button primary'))+`<div class="stats">${stat('Editable applications', String(ownedApps().length), 'Private drafts and publisher library')}${stat('Published definitions', String(STUDIO_APPS.filter((a) => a.status === 'published').length), 'Reusable releases')}${stat('Installed businesses', String(new Set(STUDIO_INSTALLATIONS.map((i) => i.businessId)).size), 'Isolated installations')}${stat('AI seat', canUseAI() ? 'Available' : 'Not enabled', canUseAI() ? 'Studio AI can draft definitions' : 'Manual builder only')}</div>
    <div class="two-column"><section class="panel"><div class="panel-head"><h2>Your applications</h2></div><div class="table-scroll"><table><thead><tr><th>Application</th><th>Owner</th><th>Version</th><th>Status</th><th>Visibility</th><th></th></tr></thead><tbody>${ownedApps().map((a) => `<tr><td><strong>${e(a.name)}</strong><small class="secondary">${e(a.id)}</small></td><td>${e(a.ownerType === 'publisher' ? 'Economic Systems' : currentBusiness().name)}</td><td class="numeric">v${a.version}</td><td>${appBadge(a)}</td><td>${e(a.visibility)}</td><td>${routeButton({tab: 'builder', code: a.id}, 'Open')}</td></tr>`).join('') || '<tr><td colspan="6">No application yet. Create one below or ask Studio AI.</td></tr>'}</tbody></table></div></section>
    <section class="panel"><div class="panel-head"><h2>New application</h2></div><form class="panel-body form-grid" data-studio-app-form><label>Name<input name="name" required maxlength="60" placeholder="Fleet maintenance"></label><label>Key<input name="key" maxlength="30" placeholder="fleet"></label><label>Start from<select name="template"><option value="">Blank application</option>${STUDIO_TEMPLATES.map((t) => `<option value="${e(t.id)}">${e(t.name)} · v${t.version}</option>`).join('')}</select></label><label class="wide">Description<input name="description" maxlength="140"></label><div class="related"><button class="button primary">Create draft</button></div><p class="form-note wide">A cloned application receives private ownership and its own definition identity. Customer data is never copied from the source installation.</p></form></section></div>
    ${panel('Studio AI reuse', '<div class="panel-body"><p>Studio AI searches the authorised catalogue before generating a new definition. When a suitable application exists, it proposes configuration or extension instead of rebuilding it.</p><div class="related">' + routeButton({tab: 'ai'}, 'Open Studio AI') + '</div></div>')}`;
  }
  const formName = route.form || 'overview';
  const validation = validateApp(app);
  const tabs = [['overview', 'Overview'], ['data', 'Data model'], ['forms', 'Forms'], ['registers', 'Registers'], ['workflows', 'Workflows'], ['permissions', 'Permissions'], ['validation', 'Validation'], ['documents', 'Documents'], ['core', 'Core commands'], ['publish', 'Publish']];
  return `<div class="panel-head"><div><div class="eyebrow">${e(app.ownerType === 'publisher' ? 'Publisher library' : currentBusiness().name)} · ${e(app.id)}</div><h1>${e(app.name)}</h1><p>${e(app.description)}</p></div><div class="related">${appBadge(app)}${badge(validation.ok ? 'Definition valid' : validation.errors.length + ' errors', validation.ok ? 'good' : 'warn')}${routeButton({tab: 'builder'}, 'All applications')}${app.status === 'published' ? routeButton({tab: 'catalogue', code: app.id}, 'Preview catalogue') : ''}</div></div>
  <div class="tabs" role="tablist">${tabs.map(([id, label]) => `<button role="tab" aria-selected="${formName === id}" data-studio-nav="${e(nav({module: 'studio', tab: 'builder', code: app.id, form: id}))}">${label}</button>`).join('')}</div>
  ${formName === 'overview' ? builderOverview(app, validation) : formName === 'data' ? builderData(app, route) : formName === 'forms' ? builderForms(app, route) : formName === 'registers' ? builderRegisters(app, route) : formName === 'workflows' ? builderWorkflows(app, route) : formName === 'permissions' ? builderPermissions(app) : formName === 'validation' ? builderValidation(app) : formName === 'documents' ? builderDocuments(app, route) : formName === 'core' ? builderCore(app) : builderPublish(app, validation)}`;
}

function builderOverview(app, validation) {
  return `<div class="stats">${stat('Entities', String(app.entities.length), 'Structured records')}${stat('Fields', String(app.entities.reduce((n, e) => n + e.fields.length, 0)), 'Typed and calculated')}${stat('Forms', String(app.forms.length), 'Shared design system')}${stat('Registers', String(app.registers.length), 'Search, filter, page')}${stat('Workflows', String(app.workflows.length), 'Governed transitions')}</div>
  <div class="two-column"><section class="panel"><div class="panel-head"><h2>Definition</h2></div><div class="panel-body"><div class="record-summary"><div><small>Owner</small>${e(app.ownerType === 'publisher' ? 'Economic Systems' : currentBusiness().name)}</div><div><small>Visibility</small>${e(app.visibility)}</div><div><small>Version</small>v${app.version}</div><div><small>Installed</small>${STUDIO_INSTALLATIONS.filter((i) => i.appId === app.id).length} business(es)</div><div><small>Created</small>${e(app.createdAt)}</div><div><small>Updated</small>${e(app.updatedAt)}</div></div><p class="form-note">Definitions are versioned and inspectable. A published release distributes the definition, not another customer's records, attachments or private configuration.</p></div></section>
  <section class="panel"><div class="panel-head"><h2>Validation</h2><span class="badge ${validation.ok ? 'good' : 'warn'}">${validation.ok ? 'Ready' : validation.errors.length + ' errors'}</span></div><div class="panel-body">${validation.errors.length ? `<ul class="contract-list">${validation.errors.map((x) => `<li>${e(x)}</li>`).join('')}</ul>` : '<p>All entity, form, register, workflow and reference identities resolve.</p>'}${validation.warnings.length ? `<div class="callout"><strong>Warnings</strong><ul>${validation.warnings.map((x) => `<li>${e(x)}</li>`).join('')}</ul></div>` : ''}<div class="related">${routeButton({tab: 'builder', code: app.id, form: 'publish'}, 'Review release', '', 'button primary')}</div></div></section></div>
  ${panel('Version history', `<div class="table-scroll"><table><thead><tr><th>Version</th><th>At</th><th>Status</th><th>Summary</th></tr></thead><tbody>${(app.versions || []).slice().reverse().map((v) => `<tr><td class="numeric">v${v.version}</td><td>${e(v.at)}</td><td>${badge(v.status, statusKind(v.status))}</td><td>${e(v.summary)}</td></tr>`).join('')}</tbody></table></div>`)}`;
}

function builderData(app, route) {
  const selected = route.screen || UI.builderEntity || app.entities[0]?.id || '';
  const entity = entityById(app, selected);
  const relationshipPanel = panel('Relationships and child records', `<div class="table-scroll"><table><thead><tr><th>Parent</th><th>Child</th><th>Reference field</th><th>Type</th><th>Label</th></tr></thead><tbody>${app.entities.flatMap((x) => (x.relationships || []).filter((r) => r.type !== 'many-to-one').map((r) => `<tr><td>${e(x.name)}</td><td>${e(entityName(app, r.toEntityId))}</td><td class="mono">${e(r.field)}</td><td>${e(r.type)}</td><td>${e(r.label)}</td></tr>`)).join('') || '<tr><td colspan="5">No relationship. Child records and line tables need an explicit parent/child reference.</td></tr>'}</tbody></table></div><form class="panel-body form-grid" data-studio-relationship-form="${e(app.id)}"><label>Parent entity<select name="from">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label>Child entity<select name="to">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label>Child reference field<input name="field" required placeholder="job"></label><label>Label<input name="label" placeholder="Applicants"></label><label>Type<select name="type"><option value="one-to-many">One to many / line table</option><option value="one-to-one">One to one</option></select></label><div class="related"><button class="button primary">Add relationship</button></div><p class="form-note wide">The child field must already exist as a reference field. A one-to-many relationship appears as a linked child table; one-to-one appears as a single linked record. Many-to-many is represented by an explicit join entity with two one-to-many relationships.</p></form>`);
  return `<div class="two-column"><section class="panel"><div class="panel-head"><h2>Entities</h2><span class="badge">${app.entities.length}</span></div><div class="panel-body">${app.entities.map((eDef) => `<div class="quiet-row"><div><strong>${e(eDef.name)}</strong><small>${e(eDef.id)} · ${eDef.fields.length} fields · ${eDef.relationships.length} relationships</small></div><button type="button" class="text-button" data-studio-nav="${e(nav({module: 'studio', tab: 'builder', code: app.id, form: 'data', screen: eDef.id}))}">Edit</button></div>`).join('')}</div><form class="panel-body form-grid" data-studio-entity-form="${e(app.id)}"><label>Entity name<input name="name" required maxlength="40" placeholder="Vehicle"></label><label>Plural<input name="plural" maxlength="40" placeholder="Vehicles"></label><div class="related"><button class="button primary">Add entity</button></div></form></section>
  <section class="panel"><div class="panel-head"><h2>${entity ? 'Fields · ' + e(entity.name) : 'Choose an entity'}</h2>${entity ? badge(entity.id, '') : ''}</div>${entity ? `<div class="table-scroll"><table><thead><tr><th>Field</th><th>Type</th><th>Required</th><th>Reference</th><th>Formula</th></tr></thead><tbody>${entity.fields.map((f) => `<tr><td><strong>${e(f.label)}</strong><small class="secondary mono">${e(f.key)}</small></td><td>${e(f.type)}</td><td>${f.required ? 'Yes' : 'No'}</td><td>${e(f.reference?.entityId || '—')}</td><td class="mono">${e(f.formula || '—')}</td></tr>`).join('')}</tbody></table></div><form class="panel-body form-grid" data-studio-field-form="${e(app.id)}" data-studio-entity="${e(entity.id)}"><label>Field label<input name="label" required maxlength="40"></label><label>Key<input name="key" maxlength="30"></label><label>Type<select name="type">${FIELD_TYPES.map((t) => `<option>${t}</option>`).join('')}</select></label><label>Required<select name="required"><option value="no">Optional</option><option value="yes">Required</option></select></label><label>Choice options<input name="options" placeholder="Open, Closed"></label><label>Reference entity<select name="reference"><option value="">None</option>${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label>Formula<input name="formula" placeholder="qty * rate"></label><div class="related"><button class="button primary">Add field</button></div><p class="form-note wide">Stable field keys are stored on records. Labels may change without changing stored values.</p></form>` : '<div class="panel-body"><p class="form-note">Choose an entity to inspect its fields.</p></div>'}</section></div>${relationshipPanel}`;
}

function builderForms(app, route) {
  const entity = entityById(app, route.screen) || app.entities[0];
  const formDef = entity ? formForEntity(app, entity.id) : null;
  return `<div class="panel-head"><h2>Forms</h2><div class="related">${entity ? `<select data-studio-entity-picker="${e(app.id)}">${app.entities.map((x) => `<option value="${e(x.id)}" ${x.id === entity.id ? 'selected' : ''}>${e(x.name)}</option>`).join('')}</select>` : ''}${badge(formDef ? `${formDef.sections.length} sections` : 'No form')}</div></div>
  <div class="two-column"><section class="panel"><div class="panel-head"><h2>${formDef ? e(formDef.name) : 'Form'}</h2></div><div class="panel-body">${formDef ? formDef.sections.map((section) => `<div class="section-title">${e(section.label)}</div><ul class="task-list">${section.fields.map((key) => { const f = fieldByKey(entity, key); return `<li><span>${e(f?.label || key)}${f?.required ? ' *' : ''}</span>${badge(f?.type || 'missing', f ? '' : 'warn')}</li>`; }).join('')}</ul>`).join('') : '<p>Choose an entity with a form.</p>'}<p class="form-note">Forms use the shared SAVEN form grid, validation, reference selectors, required markers and action placement. Standard accounting fields cannot be hidden by an application definition.</p></div></section>
  <section class="panel"><div class="panel-head"><h2>Field placement</h2></div><div class="panel-body">${entity && formDef ? `<form data-studio-form-fields="${e(app.id)}" data-studio-entity="${e(entity.id)}"><div class="form-grid">${entity.fields.map((f) => { const included = formDef.sections.some((s) => s.fields.includes(f.key)); return `<label class="check-inline"><input type="checkbox" name="field_${e(f.key)}" ${included ? 'checked' : ''}> ${e(f.label)}</label>`; }).join('')}</div><div class="related"><button class="button primary">Save form fields</button></div></form>` : '<p>Choose an entity.</p>'}</div></section></div>
  ${panel('Form preview', entity ? `<div class="panel-body form-grid">${(formDef?.sections || []).flatMap((s) => s.fields).map((key) => fieldByKey(entity, key)).filter(Boolean).map((f) => `<label>${e(f.label)}${f.required ? ' *' : ''}<input placeholder="${e(f.type)}" ${f.required ? 'required' : ''}></label>`).join('')}</div>` : '')}
  ${panel('Add form section', entity && formDef ? `<form class="panel-body form-grid" data-studio-section-form="${e(app.id)}" data-studio-entity="${e(entity.id)}"><label>Section label<input name="label" required maxlength="40" placeholder="Commercial terms"></label><label>Fields<input name="fields" placeholder="field_one, field_two"><small class="secondary">Comma-separated stable field keys.</small></label><div class="related"><button class="button primary">Add section</button></div></form>` : '<div class="panel-body"><p class="form-note">Choose an entity with a form.</p></div>')}`;
}

function builderRegisters(app, route) {
  const entity = entityById(app, route.screen) || app.entities[0];
  const reg = entity ? registerForEntity(app, entity.id) : null;
  return `<div class="panel-head"><h2>Registers</h2><div class="related">${entity ? `<select data-studio-entity-picker="${e(app.id)}">${app.entities.map((x) => `<option value="${e(x.id)}" ${x.id === entity.id ? 'selected' : ''}>${e(x.name)}</option>`).join('')}</select>` : ''}${badge(reg ? `${reg.columns.length} columns` : 'No register')}</div></div>
  <div class="two-column"><section class="panel"><div class="panel-head"><h2>${reg ? e(reg.name) : 'Register'}</h2></div><div class="panel-body">${reg ? `<form data-studio-register-form="${e(app.id)}" data-studio-entity="${e(entity.id)}"><div class="form-grid">${entity.fields.map((f) => `<label class="check-inline"><input type="checkbox" name="col_${e(f.key)}" ${reg.columns.includes(f.key) ? 'checked' : ''}> ${e(f.label)}</label>`).join('')}</div><div class="form-grid"><label>Filter fields<input name="filters" value="${e((reg.filters || []).join(', '))}" placeholder="status, category"></label><label>Search fields<input name="searchFields" value="${e((reg.searchFields || []).join(', '))}" placeholder="name, reference"></label><label>Sort field<input name="sortKey" value="${e(reg.sort?.key || '')}"></label><label>Direction<select name="sortDir"><option value="asc" ${reg.sort?.dir !== 'desc' ? 'selected' : ''}>Ascending</option><option value="desc" ${reg.sort?.dir === 'desc' ? 'selected' : ''}>Descending</option></select></label><label>Rows per page<input name="pageSize" type="number" min="5" max="200" value="${reg.pageSize}"></label></div><div class="related"><button class="button primary">Save register</button></div></form>` : '<p>Choose an entity.</p>'}<p class="form-note">Registers support search, filters, sorting, pagination, configured columns and authorized export.</p></div></section>
  <section class="panel"><div class="panel-head"><h2>Preview</h2></div><div class="panel-body"><div class="table-scroll"><table><thead><tr>${(reg?.columns || []).map((key) => `<th>${e(fieldByKey(entity, key)?.label || key)}</th>`).join('')}</tr></thead><tbody><tr>${(reg?.columns || []).map((key) => `<td class="secondary">${e(fieldByKey(entity, key)?.type || '—')}</td>`).join('')}</tr></tbody></table></div><div class="table-footer">Row example · sorted by ${e(reg?.sort.key || 'record')} · ${reg?.pageSize || 20} per page</div></div></section></div>`;
}

function builderWorkflows(app, route) {
  const entity = entityById(app, route.screen) || app.entities[0];
  const wf = entity ? workflowForEntity(app, entity.id) : null;
  return `<div class="panel-head"><h2>Workflows</h2><div class="related">${entity ? `<select data-studio-entity-picker="${e(app.id)}">${app.entities.map((x) => `<option value="${e(x.id)}" ${x.id === entity.id ? 'selected' : ''}>${e(x.name)}</option>`).join('')}</select>` : ''}${wf ? badge(wf.states.join(' → '), '') : badge('No workflow')}</div></div>
  <div class="two-column"><section class="panel"><div class="panel-head"><h2>${wf ? e(wf.name) : 'Workflow'}</h2></div><div class="panel-body">${wf ? `<div class="pipeline">${wf.states.map((s) => `<span class="${s === wf.initial ? 'current' : ''}">${e(s)}</span>`).join('')}</div><div class="table-scroll"><table><thead><tr><th>Transition</th><th>From</th><th>To</th><th>Authority</th><th>Required</th></tr></thead><tbody>${wf.transitions.map((t) => `<tr><td>${e(t.label)}</td><td>${e(t.from)}</td><td>${e(t.to)}</td><td>${e(t.permission)}</td><td>${e((t.requires || []).join(', ') || '—')}</td></tr>`).join('')}</tbody></table></div><form class="panel-body form-grid" data-studio-workflow-form="${e(app.id)}" data-studio-entity="${e(entity.id)}"><label>Transition label<input name="label" required maxlength="40"></label><label>From<select name="from">${wf.states.map((s) => `<option>${e(s)}</option>`).join('')}</select></label><label>To<select name="to">${wf.states.map((s) => `<option>${e(s)}</option>`).join('')}</select></label><label>Authority<select name="permission"><option value="submit">Submit</option><option value="approve">Approve</option></select></label><div class="related"><button class="button">Add transition</button></div></form>` : '<p>Choose an entity with a workflow.</p>'}<p class="form-note">Workflow transitions are declarative and permission-checked. Arbitrary code execution is not part of the MVP.</p></div></section>
  <section class="panel"><div class="panel-head"><h2>Notifications</h2></div><div class="panel-body"><ul class="task-list">${wf ? wf.transitions.filter((t) => t.notification).map((t) => `<li><span>${e(t.label)} → ${e(t.notification)}</span>${badge('Recorded', 'good')}</li>`).join('') || '<li><span>No notification configured.</span></li>' : ''}</ul><p class="form-note">Notifications are retained as application events. External delivery requires an authorized communication channel.</p></div></section></div>`;
}

function builderPermissions(app) {
  return `${panel('Application roles', `<div class="table-scroll"><table><thead><tr><th>Role</th><th>Entities</th><th>Actions</th></tr></thead><tbody>${(app.permissions || []).map((p) => `<tr><td>${e(p.role)}</td><td>${e(p.entities.map((id) => entityName(app, id)).join(', '))}</td><td>${e(p.actions.join(', '))}</td></tr>`).join('') || '<tr><td colspan="3">No role configured.</td></tr>'}</tbody></table></div><form class="panel-body form-grid" data-studio-permission-form="${e(app.id)}"><label>Role name<input name="role" required maxlength="40"></label><label>Entity<select name="entity">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label class="wide">Actions<input name="actions" value="view, create, edit, submit" placeholder="view, create, edit, submit, approve"></label><div class="related"><button class="button primary">Add role grant</button></div></form>`, `<span class="badge">${(app.permissions || []).length} roles</span>`)}
  ${panel('Authority boundary', '<div class="panel-body"><p>Application roles grant only application-record actions. Platform operators, Studio publishers, business administrators, Core financial users and external participants remain separate authorities. An application role never grants Core accounting access or another business\'s records.</p></div>')}`;
}

function builderValidation(app) {
  return `${panel('Application validations', `<div class="table-scroll"><table><thead><tr><th>Rule</th><th>Entity</th><th>Field</th><th>Type</th><th>Message</th></tr></thead><tbody>${(app.validations || []).map((v) => `<tr><td class="mono">${e(v.id)}</td><td>${e(entityName(app, v.entityId))}</td><td>${e(v.field)}</td><td>${e(v.type)}</td><td>${e(v.message)}</td></tr>`).join('') || '<tr><td colspan="5">No validation rule.</td></tr>'}</tbody></table></div><form class="panel-body form-grid" data-studio-validation-form="${e(app.id)}"><label>Entity<select name="entity">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label>Field key<input name="field" required></label><label>Rule<select name="type"><option value="min">Minimum</option><option value="max">Maximum</option><option value="unique">Unique</option></select></label><label>Value<input name="value"></label><label class="wide">Message<input name="message" required maxlength="100"></label><div class="related"><button class="button primary">Add rule</button></div></form>`, `<span class="badge">${(app.validations || []).length} rules</span>`)}
  <div class="callout"><strong>Core cannot be weakened by an application rule.</strong> Application validations add operational constraints; they do not replace Core authorization, period, tax, approval, valuation or reconciliation rules.</div>`;
}

function builderDocuments(app, route) {
  return panel('Application documents', `<div class="table-scroll"><table><thead><tr><th>Document</th><th>Entity</th><th>Format</th><th>Visible fields</th></tr></thead><tbody>${(app.documents || []).map((doc) => `<tr><td>${e(doc.name)}</td><td>${e(entityName(app, doc.entityId))}</td><td>${e(doc.format)}</td><td class="secondary">${e((doc.fields || []).join(', ') || '—')}</td></tr>`).join('') || '<tr><td colspan="4">No document format.</td></tr>'}</tbody></table></div><form class="panel-body form-grid" data-studio-document-form="${e(app.id)}"><label>Entity<select name="entity">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label>Document name<input name="name" required maxlength="60" placeholder="Fee bill"></label><label>Format<select name="format"><option>A4</option><option>A5</option><option>80 mm</option></select></label><label>Visible fields<input name="fields" placeholder="name, total, dueDate"></label><div class="related"><button class="button primary">Add document</button></div><p class="form-note wide">Documents use the shared SAVEN print shell. Official statutory references and QR codes appear only after a real authority acknowledgement.</p></form>`, `<span class="badge">${(app.documents || []).length} formats</span>`);
}

function builderCore(app) {
  return `${panel('Canonical Core commands', `<div class="table-scroll"><table><thead><tr><th>Action</th><th>Command</th><th>Entity</th><th>Mapping</th><th>Core required</th></tr></thead><tbody>${(app.coreCommands || []).map((cmd) => `<tr><td>${e(cmd.label)}</td><td class="mono">${e(cmd.command)}</td><td>${e(entityName(app, cmd.entityId))}</td><td class="secondary">${e(Object.entries(cmd.mapping || {}).map(([k, v]) => `${k} ← ${v}`).join(' · '))}</td><td>${cmd.requiresCore ? badge('Yes', 'warn') : badge('No')}</td></tr>`).join('') || '<tr><td colspan="5">No Core command. The application remains standalone.</td></tr>'}</tbody></table></div><form class="panel-body form-grid" data-studio-command-form="${e(app.id)}"><label>Action label<input name="label" required maxlength="60" placeholder="Create sales invoice"></label><label>Canonical command<select name="command"><option value="sales.invoice.create">sales.invoice.create</option><option value="accounting.journal.prepare">accounting.journal.prepare</option></select></label><label>Source entity<select name="entity">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label class="wide">Mapping<input name="mapping" placeholder="party: customer, amount: total, description: period"><small class="secondary">Comma-separated target: source field pairs.</small></label><div class="related"><button class="button primary">Add Core command</button></div></form><div class="panel-body"><p class="form-note">Studio applications submit typed canonical commands. They never post journals, alter balances or calculate authoritative accounting values themselves. A Core command is unavailable when the business has no enabled Core entitlement.</p></div>`, `<span class="badge">${(app.coreCommands || []).length} mappings</span>`)}
  ${panel('Standalone operation', '<div class="panel-body"><p>Applications without Core commands operate entirely on application-owned records. Activating Core later adds authorized references and commands without deleting application data or requiring a manually configured external connector.</p></div>')}`;
}

function builderPublish(app, validation) {
  const releases = STUDIO_RELEASES.filter((r) => r.appId === app.id).slice().reverse();
  const grants = STUDIO_GRANTS.filter((g) => g.appId === app.id);
  return `<div class="two-column"><section class="panel"><div class="panel-head"><h2>Release readiness</h2>${badge(validation.ok ? 'Valid' : 'Errors', validation.ok ? 'good' : 'warn')}</div><div class="panel-body"><ul class="task-list"><li><span>Definition identities and references</span>${badge(validation.ok ? 'Pass' : 'Blocked', validation.ok ? 'good' : 'warn')}</li><li><span>Form, register and workflow configuration</span>${badge(app.forms.length && app.registers.length ? 'Pass' : 'Incomplete', app.forms.length && app.registers.length ? 'good' : 'warn')}</li><li><span>No customer records in the definition</span>${badge('Confirmed', 'good')}</li><li><span>Runtime preview inspected</span>${badge('Required before publication', '')}</li></ul>${validation.errors.length ? `<div class="callout"><strong>Resolve before release</strong><ul>${validation.errors.map((x) => `<li>${e(x)}</li>`).join('')}</ul></div>` : ''}</div></section>
  <section class="panel"><div class="panel-head"><h2>Publish</h2><span class="badge">${canPublish() ? 'Publisher authority' : 'Read-only'}</span></div><form class="panel-body form-grid" data-studio-publish-form="${e(app.id)}"><label>Visibility<select name="visibility"><option value="official">Official catalogue</option><option value="private">Private publisher library</option><option value="customer">Customer-owned / selected sharing</option></select></label><label class="wide">Release notes<input name="notes" maxlength="120" value="Release ${app.version + 1}"></label><div class="related"><button class="button primary" ${canPublish() && validation.ok ? '' : 'disabled'}>Publish new version</button></div><p class="form-note wide">Publishing increments the definition version. Installed customers remain on their current version until an authorized upgrade; customer records and configuration are never overwritten.</p></form></section></div>
  ${panel('Distribution', `<div class="table-scroll"><table><thead><tr><th>Release</th><th>Version</th><th>At</th><th>Publisher</th><th>Checks</th><th>Notes</th></tr></thead><tbody>${releases.map((r) => `<tr><td class="mono">${e(r.id)}</td><td class="numeric">v${r.version}</td><td>${e(r.at)}</td><td>${e(r.publisher)}</td><td class="secondary">${e(r.checks.join(' · '))}</td><td>${e(r.notes)}</td></tr>`).join('') || '<tr><td colspan="6">No release.</td></tr>'}</tbody></table></div>`)}
  ${panel('Grants and installations', `<div class="table-scroll"><table><thead><tr><th>Business</th><th>Type</th><th>Version</th><th>Granted</th><th>Installation</th></tr></thead><tbody>${grants.map((g) => { const inst = installFor(app.id, g.businessId); return `<tr><td>${e(businessByIdName(g.businessId))}</td><td>${e(g.type)}</td><td class="numeric">v${g.version}</td><td>${e(g.grantedAt)}</td><td>${inst ? badge(`Installed v${inst.appVersion}`, 'good') : badge('Not installed')}</td></tr>`; }).join('') || '<tr><td colspan="5">No grant.</td></tr>'}</tbody></table></div>${canPublish() ? `<form class="panel-body form-grid" data-studio-grant-form="${e(app.id)}"><label>Business<select name="business">${PLATFORM_BUSINESSES.filter((b) => b.id !== currentBusiness().id && entitlementFor(b.id).studio).map((b) => `<option value="${e(b.id)}">${e(b.name)} · ${e(entitlementFor(b.id).core ? 'Core + Studio' : 'Studio only')}</option>`).join('')}</select></label><label>Type<select name="type"><option value="private">Private grant</option><option value="customer">Customer-owned share</option></select></label><div class="related"><button class="button primary">Grant access</button></div></form>` : ''}`)}`;
}

/* --------------------------------------------------------------- catalogue */
function catalogueView(route, ctx) {
  const apps = catalogueApps();
  const detail = route.code ? appById(route.code) : null;
  const installedIds = new Set(STUDIO_INSTALLATIONS.filter((i) => i.businessId === currentBusiness().id && i.status !== 'Uninstalled').map((i) => i.appId));
  if (detail) {
    const grant = STUDIO_GRANTS.find((g) => g.appId === detail.id && g.businessId === currentBusiness().id && g.status === 'Active');
    const canInstall = detail.visibility === 'official' || grant;
    return `<div class="panel-head"><div><div class="eyebrow">Catalogue · ${e(detail.visibility)}</div><h1>${e(detail.name)}</h1><p>${e(detail.description)}</p></div><div class="related">${appBadge(detail)}${routeButton({tab: 'catalogue'}, 'Back to catalogue')}</div></div>
    <div class="stats">${stat('Publisher', detail.publisherName || 'Customer', detail.ownerType)}${stat('Entities', String(detail.entities.length), 'Operational records')}${stat('Workflows', String(detail.workflows.length), 'Governed states')}${stat('Core commands', String((detail.coreCommands || []).length), detail.coreCommands?.length ? 'Requires Core when run' : 'Standalone')}</div>
    <div class="two-column"><section class="panel"><div class="panel-head"><h2>What is included</h2></div><div class="panel-body"><ul class="task-list">${detail.entities.map((x) => `<li><span>${e(x.name)} · ${x.fields.length} fields</span>${badge(x.plural)}</li>`).join('')}</ul><p class="form-note">The release includes definitions, forms, registers, workflows and supported commands. It does not include another customer's records, attachments, credentials or private configuration.</p></div></section>
    <section class="panel"><div class="panel-head"><h2>Installation</h2><span class="badge">${installedIds.has(detail.id) ? 'Installed' : canInstall ? 'Available' : 'Private grant required'}</span></div><div class="panel-body">${installedIds.has(detail.id) ? `<p>This application is already installed for ${e(currentBusiness().name)}.</p><div class="related">${routeButton({tab: 'applications', code: installFor(detail.id).id}, 'Open application', '', 'button primary')}</div>` : canInstall ? `<form data-studio-install-form="${e(detail.id)}"><p>Installing creates an isolated copy of the definition for ${e(currentBusiness().name)}. Existing customer data is not copied.</p><div class="related"><button class="button primary">Install application</button></div></form>` : `<p>This application is private. Ask the publisher to grant ${e(currentBusiness().name)} access, or install an official catalogue release.</p>`}</div></section></div>
    ${panel('Release history', `<div class="table-scroll"><table><thead><tr><th>Version</th><th>At</th><th>Status</th><th>Summary</th></tr></thead><tbody>${(detail.versions || []).slice().reverse().map((v) => `<tr><td class="numeric">v${v.version}</td><td>${e(v.at)}</td><td>${badge(v.status, statusKind(v.status))}</td><td>${e(v.summary)}</td></tr>`).join('')}</tbody></table></div>`)}`;
  }
  return studioHeading('Application catalogue', 'Official releases and privately granted applications. Installation creates a business-specific definition and empty record set.', routeButton({tab: 'builder'}, 'Builder'))+`<div class="filterbar"><label>Search<input type="search" data-studio-q value="${e(UI.q)}" placeholder="Application or capability"></label><span class="badge">${apps.length} available</span></div>
  <div class="grid">${apps.filter((a) => !UI.q || `${a.name} ${a.description} ${a.entities.map((x) => x.name).join(' ')}`.toLowerCase().includes(UI.q.toLowerCase())).map((a) => { const inst = installFor(a.id); return `<button type="button" class="workflow-card" data-studio-nav="${e(nav({module: 'studio', tab: 'catalogue', code: a.id}))}"><h3>${e(a.name)}</h3><p>${e(a.description)}</p><small>${e(a.publisherName || 'Customer')} · v${a.version} · ${a.visibility}${inst ? ' · Installed' : ''}</small></button>`; }).join('') || '<p class="form-note">No application matches this search.</p>'}</div>`;
}

/* --------------------------------------------------------------- publisher */
function publisherView(route, ctx) {
  const publisherEntitled = currentEnt().publisher;
  const apps = STUDIO_APPS.filter((a) => a.ownerType === 'publisher' || a.ownerBusinessId === currentBusiness().id);
  const detail = route.code ? appById(route.code) : null;
  if (detail) {
    return builderView({...route, tab: 'builder', form: route.form || 'publish'}, ctx);
  }
  return studioHeading('Economic Systems Publisher', 'Develop applications voluntarily, retain a private library, validate releases and distribute governed definitions without customer data.', `${badge(publisherEntitled ? 'Publisher authority' : 'Customer sharing only', publisherEntitled ? 'good' : '')}${routeButton({tab: 'builder'}, 'New application', '', 'button primary')}`)+`
  ${!publisherEntitled ? '<div class="callout"><strong>Customer-owned sharing.</strong> This business can keep applications private or share selected definitions. Official catalogue publication is reserved for an authorised Economic Systems publisher.</div>' : ''}
  <div class="stats">${stat('Publisher applications', String(apps.length), 'Private and official releases')}${stat('Published releases', String(STUDIO_RELEASES.length), 'Retained release history')}${stat('Active grants', String(STUDIO_GRANTS.filter((g) => g.status === 'Active').length), 'Private, catalogue and customer')}${stat('Installations', String(STUDIO_INSTALLATIONS.filter((i) => i.status !== 'Uninstalled').length), 'Isolated business copies')}</div>
  <section class="panel"><div class="panel-head"><h2>Application library</h2><div class="related"><span class="badge">${apps.length} definitions</span></div></div><div class="table-scroll"><table><thead><tr><th>Application</th><th>Owner</th><th>Version</th><th>Status</th><th>Visibility</th><th>Installs</th><th>Grants</th><th></th></tr></thead><tbody>${apps.map((a) => { const validation = validateApp(a); return `<tr><td><strong>${e(a.name)}</strong><small class="secondary">${e(a.description)}</small></td><td>${e(a.publisherName || businessByIdName(a.ownerBusinessId))}</td><td class="numeric">v${a.version}</td><td>${appBadge(a)}${validation.ok ? '' : badge(validation.errors.length + ' errors', 'warn')}</td><td>${e(a.visibility)}</td><td class="numeric">${STUDIO_INSTALLATIONS.filter((i) => i.appId === a.id && i.status !== 'Uninstalled').length}</td><td class="numeric">${STUDIO_GRANTS.filter((g) => g.appId === a.id && g.status === 'Active').length}</td><td>${routeButton({tab: 'publisher', code: a.id, form: 'publish'}, 'Manage')}</td></tr>`; }).join('') || '<tr><td colspan="8">No publisher application.</td></tr>'}</tbody></table></div></section>
  ${panel('Distribution history', `<div class="table-scroll"><table><thead><tr><th>Release</th><th>Application</th><th>Version</th><th>At</th><th>Status</th><th>Notes</th></tr></thead><tbody>${STUDIO_RELEASES.slice().reverse().slice(0, 20).map((r) => `<tr><td class="mono">${e(r.id)}</td><td>${e(appById(r.appId)?.name || r.appId)}</td><td class="numeric">v${r.version}</td><td>${e(r.at)}</td><td>${badge(r.status, statusKind(r.status))}</td><td>${e(r.notes)}</td></tr>`).join('')}</tbody></table></div>`)}
  ${panel('Data isolation', '<div class="panel-body"><p>Publication distributes the definition and supported release components only. Customer records, attachments, credentials, private mappings and business configuration remain inside the originating installation. Two customers installing the same release receive isolated data stores and independent permissions.</p></div>')}`;
}

/* ----------------------------------------------------------------- Studio AI */
function aiView(route, ctx) {
  const ai = aiSeatAvailable();
  const proposal = STUDIO_AI_PROPOSALS.find((p) => p.id === (route.code || UI.aiProposal));
  return studioHeading('Studio AI', 'Describe an application in ordinary language. AI proposes an inspectable definition, reuses the catalogue first and never publishes or changes a customer record without confirmation.', `${badge(ai.allowed ? 'Named seat available' : 'No AI seat', ai.allowed ? 'good' : 'warn')}${badge('Deterministic local adapter', '')}`)+`
  ${!ai.allowed ? `<div class="callout"><strong>AI seat not enabled.</strong> ${e(ai.reason)} The full visual builder remains available without AI.</div>` : ''}
  <div class="two-column"><section class="panel"><div class="panel-head"><h2>Describe an application</h2></div><form class="panel-body form-grid" data-studio-ai-form><label class="wide">What should the application do?<textarea name="prompt" rows="5" required placeholder="Build a small fleet-management application with vehicles, maintenance jobs, drivers and an approval step before a job is completed.">${e(UI.aiPrompt)}</textarea></label><label>Start from<select name="template"><option value="">Let Studio AI search the catalogue</option>${STUDIO_TEMPLATES.map((t) => `<option value="${e(t.id)}">${e(t.name)}</option>`).join('')}</select></label><label>Seat<select name="seat"><option>Named Studio AI seat</option><option>Publisher seat</option></select></label><div class="related"><button class="button primary" ${ai.allowed ? '' : 'disabled'}>Generate proposal</button></div><p class="form-note wide">The adapter is local and deterministic. No prompt, record or credential leaves the browser. The proposal is a draft definition, not a live application.</p></form></section>
  <section class="panel"><div class="panel-head"><h2>How Studio AI reuses work</h2></div><div class="panel-body"><ol class="task-list"><li><span>Search the authorised catalogue and publisher library.</span>${badge('First', 'good')}</li><li><span>Prefer configuration or extension of an existing definition.</span>${badge('Reuse', 'good')}</li><li><span>Generate only missing entities, fields, forms, workflows and validations.</span>${badge('Inspectable')}</li><li><span>Show validation, Core mappings and test scenarios before apply.</span>${badge('Human approval')}</li><li><span>Never publish, install or mutate records from the model response alone.</span>${badge('Boundary', 'warn')}</li></ol></div></section></div>
  ${proposal ? aiProposalView(proposal) : ''}
  ${panel('Studio AI runs', `<div class="table-scroll"><table><thead><tr><th>Run</th><th>At</th><th>Seat</th><th>Prompt</th><th>Mode</th><th>Status</th><th class="numeric">Units</th></tr></thead><tbody>${STUDIO_AI_RUNS.slice().reverse().map((r) => `<tr><td class="mono">${e(r.id)}</td><td>${e(r.at)}</td><td>${e(r.seat)}</td><td class="secondary">${e(r.prompt)}</td><td>${e(r.mode)}</td><td>${badge(r.status, statusKind(r.status))}</td><td class="numeric">${r.units}</td></tr>`).join('') || '<tr><td colspan="7">No Studio AI run.</td></tr>'}</tbody></table></div><div class="table-footer">Usage is simulated. Production requires durable seat assignment, budget reservation, provider reconciliation, retention and data-processing terms.</div>`)}`;
}

function aiProposalView(proposal) {
  const app = proposal.appId ? appById(proposal.appId) : null;
  return `<section class="panel"><div class="panel-head"><h2>${e(proposal.id)} · ${proposal.mode === 'reuse' ? 'Catalogue reuse proposal' : 'New application proposal'}</h2><div class="related">${badge(proposal.status, statusKind(proposal.status))}${badge(proposal.mode === 'reuse' ? 'Reuse existing' : 'Draft generation')}</div></div><div class="panel-body">
    <div class="record-summary"><div><small>Request</small>${e(proposal.prompt)}</div><div><small>Catalogue match</small>${e(app ? app.name + ' v' + app.version : 'No exact match')}</div><div><small>Core mapping</small>${e(proposal.definition?.coreCommands?.length ? 'Optional Core commands' : 'Standalone')}</div></div>
    ${app ? `<div class="callout"><strong>Reuse before regeneration.</strong> ${e(app.name)} already covers ${e(app.entities.map((x) => x.name).join(', '))}. Configure or extend this definition rather than creating an overlapping application.</div>` : ''}
    ${proposal.definition ? `<div class="stats">${stat('Entities', String(proposal.definition.entities.length), 'Proposed records')}${stat('Fields', String(proposal.definition.entities.reduce((n, e) => n + e.fields.length, 0)), 'Typed fields')}${stat('Workflows', String(proposal.definition.workflows.length), 'Governed states')}${stat('Valid', proposal.validation?.ok ? 'Yes' : 'Review', 'Schema validation')}</div><div class="section-title">Proposed entities</div><div class="table-scroll"><table><thead><tr><th>Entity</th><th>Fields</th><th>Relationship</th></tr></thead><tbody>${proposal.definition.entities.map((entity) => `<tr><td>${e(entity.name)}</td><td>${e(entity.fields.map((f) => f.label).join(', '))}</td><td>${e(entity.relationships.map((r) => r.type).join(', ') || '—')}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="section-title" style="margin-top:20px">Test scenarios</div><ul class="task-list">${(proposal.tests || []).map((t) => `<li><span>${e(t)}</span>${badge('Retained', 'good')}</li>`).join('')}</ul>
    <div class="related"><button type="button" class="button primary" data-studio-ai-apply="${e(proposal.id)}" ${proposal.status === 'applied' || (proposal.mode === 'new' && !proposal.definition) ? 'disabled' : ''}>${proposal.status === 'applied' ? 'Applied' : 'Create editable draft'}</button>${app ? routeButton({tab: 'builder', code: app.id}, 'Open existing builder', '', 'button') : ''}<button type="button" class="button" data-studio-nav="${e(nav({module: 'studio', tab: 'ai'}))}">New request</button></div>
    <p class="form-note">${proposal.mode === 'reuse' ? 'Applying the reuse proposal opens the existing definition for configuration; it does not clone customer records.' : 'Applying creates a new private draft owned by this business. Nothing is published or installed automatically.'}</p>
  </div></section>`;
}

/* ----------------------------------------------------------------- settings */
function settingsView(route, ctx) {
  const ent = currentEnt();
  const business = currentBusiness();
  const membership = currentMembership();
  return studioHeading('Studio plan & AI', 'Product entitlement, named AI seats, business membership and application usage are independent layers.', `${badge(ent.studio ? 'Studio entitled' : 'No Studio', ent.studio ? 'good' : 'warn')}${badge(ent.core ? 'Core available' : 'Studio only', ent.core ? 'good' : '')}`)+`
  <div class="stats">${stat('Studio plan', ent.studioPlan || 'Not entitled', business.deployment)}${stat('Core', ent.core ? 'Entitled' : 'Not entitled', ent.core ? 'Optional product' : 'No accounting dependency')}${stat('AI seats', String(ent.aiSeats), 'Independent of Integrations')}${stat('Application seats', String(ent.appSeats), 'Studio memberships')}</div>
  <div class="two-column"><section class="panel"><div class="panel-head"><h2>Business context</h2><span class="badge">Shared identity</span></div><form class="panel-body form-grid" data-studio-business-form><label>Business<select name="business">${PLATFORM_BUSINESSES.filter((b) => entitlementFor(b.id).studio && membershipFor(currentPlatformIdentity().id, b.id)).map((b) => `<option value="${e(b.id)}" ${b.id === business.id ? 'selected' : ''}>${e(b.name)} · ${e(entitlementFor(b.id).core ? 'Core + Studio' : 'Studio only')}</option>`).join('')}</select></label><label>Identity<select name="identity">${PLATFORM_IDENTITIES.filter((u) => membershipFor(u.id, business.id)).map((u) => `<option value="${e(u.id)}" ${u.id === currentPlatformIdentity().id ? 'selected' : ''}>${e(u.name)} · ${e(studioRoles(business.id, u.id).join(', '))}</option>`).join('')}</select></label><div class="related"><button class="button primary">Switch context</button></div><p class="form-note wide">One SAVEN identity may belong to several businesses. Product access, role grants and AI seats are evaluated per membership.</p></form></section>
  <section class="panel"><div class="panel-head"><h2>Product boundary</h2></div><div class="panel-body"><div class="account-properties"><div><dt>Core</dt><dd>${ent.core ? 'Accounting, documents, financial controls and reports' : 'Not entitled. Studio applications operate without a chart of accounts.'}</dd></div><div><dt>Studio</dt><dd>Application definitions, runtime, catalogue and publisher</dd></div><div><dt>Publisher</dt><dd>${ent.publisher ? 'Economic Systems publications and private grants' : 'Customer-owned private/shared applications only'}</dd></div><div><dt>AI</dt><dd>${ent.aiSeats ? `${ent.aiSeats} named Studio seat(s); no Integrations purchase required` : 'No AI seat. Manual builder remains available.'}</dd></div></div></div></section></div>
  ${panel('Application usage', `<div class="table-scroll"><table><thead><tr><th>Installation</th><th>Application</th><th>Business</th><th>Version</th><th>Status</th><th class="numeric">Records</th><th>Actions</th></tr></thead><tbody>${appUsage().filter((x) => x.installation.businessId === business.id).map((x) => `<tr><td class="mono">${e(x.installation.id)}</td><td>${e(x.app?.name || x.installation.appId)}</td><td>${e(x.installation.businessName)}</td><td class="numeric">v${x.installation.appVersion}</td><td>${badge(x.installation.status, statusKind(x.installation.status))}</td><td class="numeric">${x.records}</td><td>${routeButton({tab: 'applications', code: x.installation.id}, 'Open')}</td></tr>`).join('') || '<tr><td colspan="7">No installation.</td></tr>'}</tbody></table></div>`)}
  ${panel('Upgrade and retention', `<div class="table-scroll"><table><thead><tr><th>Application</th><th>Installed</th><th>Available</th><th>Preview</th><th></th></tr></thead><tbody>${appsForBusiness().map(({installation, app}) => `<tr><td>${e(app.name)}</td><td class="numeric">v${installation.appVersion}</td><td class="numeric">v${app.version}</td><td>${badge(installation.appVersion === app.version ? 'Current' : 'Upgrade available', installation.appVersion === app.version ? 'good' : 'warn')}</td><td>${canBuild() && installation.appVersion !== app.version ? `<button class="button" data-studio-upgrade="${e(installation.id)}">Upgrade</button>` : ''}</td></tr>`).join('')}</tbody></table></div><div class="panel-body"><p class="form-note">Upgrades retain records and business configuration. Disable or uninstall stops active access and jobs but does not delete posted Core records or required audit evidence.</p></div>`)}`;
}

/* -------------------------------------------------------------------- bind */
export function bind(render, notify, navigate, route = {}, ctx = {}) {
  const go = (next) => navigate({module: 'studio', ...next});
  document.querySelectorAll('[data-studio-nav]').forEach((b) => b.addEventListener('click', () => {
    const params = new URLSearchParams(b.dataset.studioNav);
    navigate(Object.fromEntries(params.entries()));
  }));
  document.querySelectorAll('[data-studio-q]').forEach((input) => input.addEventListener('input', () => { UI.q = input.value; clearTimeout(input._t); input._t = setTimeout(render, 180); }));
  document.querySelector('[data-studio-reset]')?.addEventListener('click', () => { UI.q = ''; UI.page = 1; render(); });
  document.querySelectorAll('[data-studio-page]').forEach((b) => b.addEventListener('click', () => { UI.page = Math.max(1, UI.page + (b.dataset.studioPage === 'next' ? 1 : -1)); render(); }));
  document.querySelector('[data-studio-entity-picker]')?.addEventListener('change', (ev) => {
    const code = ev.target.dataset.studioEntityPicker;
    go({tab: 'builder', code, form: route.form || 'forms', screen: ev.target.value});
  });
  document.querySelector('[data-studio-app-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form));
    const result = newApp({name: v.name, key: v.key, description: v.description, template: v.template, ownerBusinessId: currentBusiness().id, ownerType: currentEnt().publisher ? 'publisher' : 'customer'});
    if (!result.ok) { notify(result.reason); return; }
    notify(`${result.app.name} created as a private draft.`);
    go({tab: 'builder', code: result.app.id, form: 'data'});
  });
  document.querySelector('[data-studio-entity-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.reportValidity()) return;
    const app = appById(form.dataset.studioEntityForm);
    const v = Object.fromEntries(new FormData(form));
    const result = addEntity(app, {name: v.name, plural: v.plural});
    if (!result.ok) { notify(result.reason); return; }
    notify(`Entity ${result.entity.name} added.`);
    go({tab: 'builder', code: app.id, form: 'data', screen: result.entity.id});
  });
  document.querySelector('[data-studio-field-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.reportValidity()) return;
    const app = appById(form.dataset.studioFieldForm);
    const v = Object.fromEntries(new FormData(form));
    const result = addField(app, form.dataset.studioEntity, {key: v.key, label: v.label, type: v.type, required: v.required === 'yes', options: v.options, referenceEntityId: v.reference, formula: v.formula});
    if (!result.ok) { notify(result.reason); return; }
    notify(`Field ${result.field.label} added.`);
    render();
  });
  document.querySelector('[data-studio-form-fields]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioFormFields);
    const entity = entityById(app, form.dataset.studioEntity);
    const formDef = entity ? formForEntity(app, entity.id) : null;
    if (!formDef) return;
    const selected = [...form.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.name.replace(/^field_/, ''));
    formDef.sections = [{id: formDef.sections[0]?.id || `SEC-${app.id}`, label: 'Details', fields: selected}];
    auditStudio('Form definition updated', `${app.name} · ${entity.name} · ${selected.length} fields`);
    notify('Form fields saved for this draft.');
    render();
  });
  document.querySelector('[data-studio-register-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioRegisterForm);
    const v = Object.fromEntries(new FormData(form));
    const result = updateRegister(app, form.dataset.studioEntity, {
      columns: [...form.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.name.replace(/^col_/, '')),
      filters: v.filters, sortKey: v.sortKey, sortDir: v.sortDir, pageSize: v.pageSize, searchFields: v.searchFields,
    });
    if (!result.ok) { notify(result.reason); return; }
    notify('Register configuration saved for this draft.');
    render();
  });
  document.querySelector('[data-studio-relationship-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioRelationshipForm);
    const v = Object.fromEntries(new FormData(form));
    const result = addRelationship(app, {fromEntityId: v.from, toEntityId: v.to, field: v.field, label: v.label, type: v.type});
    if (!result.ok) { notify(result.reason); return; }
    notify('Relationship added. The child table is available in the parent runtime.');
    render();
  });
  document.querySelector('[data-studio-section-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioSectionForm);
    const v = Object.fromEntries(new FormData(form));
    const result = addFormSection(app, form.dataset.studioEntity, {label: v.label, fields: v.fields});
    if (!result.ok) { notify(result.reason); return; }
    notify('Form section added.');
    render();
  });
  document.querySelector('[data-studio-document-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioDocumentForm);
    const v = Object.fromEntries(new FormData(form));
    const result = addDocument(app, {entityId: v.entity, name: v.name, format: v.format, fields: v.fields});
    if (!result.ok) { notify(result.reason); return; }
    notify('Application document added.');
    render();
  });
  document.querySelector('[data-studio-command-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioCommandForm);
    const v = Object.fromEntries(new FormData(form));
    const mapping = Object.fromEntries(String(v.mapping || '').split(',').map((part) => part.split(':').map((x) => x.trim())).filter((x) => x[0] && x[1]));
    const result = addCoreCommand(app, {label: v.label, command: v.command, entityId: v.entity, mapping});
    if (!result.ok) { notify(result.reason); return; }
    notify('Core command mapped to the application entity.');
    render();
  });
  document.querySelector('[data-studio-workflow-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioWorkflowForm);
    const wf = workflowForEntity(app, form.dataset.studioEntity);
    if (!wf) return;
    const v = Object.fromEntries(new FormData(form));
    wf.transitions.push({id: 'TR-' + String(wf.transitions.length + 1).padStart(3, '0'), from: v.from, to: v.to, label: v.label, permission: v.permission, requires: []});
    auditStudio('Workflow transition added', `${app.name} · ${v.from} → ${v.to}`);
    notify('Workflow transition added.');
    render();
  });
  document.querySelector('[data-studio-permission-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioPermissionForm);
    const v = Object.fromEntries(new FormData(form));
    const result = addPermissionGrant(app, {role: v.role, entityId: v.entity, actions: v.actions});
    if (!result.ok) { notify(result.reason); return; }
    auditStudio('Application role added', `${app.name} · ${v.role}`);
    notify('Application role added.');
    render();
  });
  document.querySelector('[data-studio-validation-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioValidationForm);
    const v = Object.fromEntries(new FormData(form));
    const result = addValidationRule(app, {entityId: v.entity, field: v.field, type: v.type, value: v.value, message: v.message});
    if (!result.ok) { notify(result.reason); return; }
    auditStudio('Validation added', `${app.name} · ${v.field} ${v.type}`);
    notify('Validation rule added.');
    render();
  });
  document.querySelector('[data-studio-publish-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioPublishForm);
    const v = Object.fromEntries(new FormData(form));
    const result = publishApp(app, {visibility: v.visibility, notes: v.notes});
    if (!result.ok) { notify(result.reason); return; }
    notify(`${app.name} published as v${result.release.version}.`);
    render();
  });
  document.querySelector('[data-studio-grant-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioGrantForm);
    const v = Object.fromEntries(new FormData(form));
    const result = shareApp(app, v.business, {type: v.type});
    if (!result.ok) { notify(result.reason); return; }
    notify(`${app.name} granted to ${businessByIdName(v.business)}.`);
    render();
  });
  document.querySelector('[data-studio-install-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const appId = ev.target.dataset.studioInstallForm;
    const result = installFromCatalogue(appId, currentBusiness().id);
    if (!result.ok) { notify(result.reason); return; }
    notify(`${appById(appId).name} installed with an isolated record store.`);
    go({tab: 'applications', code: result.installation.id});
  });
  document.querySelector('[data-studio-business-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const v = Object.fromEntries(new FormData(ev.target));
    const switched = switchStudioBusiness(v.business, v.identity);
    if (!switched.ok) { notify(switched.reason); return; }
    const identity = switchStudioIdentity(v.identity);
    if (!identity.ok) { notify(identity.reason); return; }
    notify(`Studio context switched to ${businessByIdName(v.business)}.`);
    navigate({module: 'studio', tab: 'dashboard'});
  });
  document.querySelector('[data-studio-record-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.reportValidity()) return;
    const installation = currentInstallation(form.dataset.studioInstall);
    const app = appForInstallation(installation);
    const entityId = form.dataset.studioRecordForm;
    const entity = entityById(app, entityId);
    const values = {};
    for (const field of entity.fields) {
      const input = form.querySelector(`[name="field_${field.key}"]`);
      if (input) values[field.key] = input.value;
    }
    const recordId = form.dataset.studioRecord;
    const relId = route.form && route.form.startsWith('new-child:') ? route.form.slice(10) : '';
    const relationship = relId ? app.entities.flatMap((x) => x.relationships || []).find((r) => r.id === relId) : null;
    if (relationship && route.mode) values[relationship.field] = route.mode;
    const result = recordId
      ? updateRecord({installation, app, entityId, recordId, values})
      : createRecord({installation, app, entityId, values});
    if (!result.ok) { notify(result.reason); return; }
    notify(recordId ? 'Application record saved.' : `${entity.name} created as ${result.record.id}.`);
    go({tab: 'applications', code: installation.id, screen: entityId, form: 'register'});
  });
  document.querySelectorAll('[data-studio-transition]').forEach((b) => b.addEventListener('click', () => {
    const installation = currentInstallation(b.dataset.studioInstall);
    const app = appForInstallation(installation);
    const result = transitionRecord({installation, app, entityId: b.dataset.studioEntity, recordId: b.dataset.studioRecord, transitionId: b.dataset.studioTransition});
    if (!result.ok) { notify(result.reason); return; }
    notify(`${result.transition.label}: ${result.record.state}.`);
    render();
  }));
  document.querySelectorAll('[data-studio-delete]').forEach((b) => b.addEventListener('click', () => {
    if (!confirm('Logically delete this application record? It will leave ordinary registers but retain identity and history.')) return;
    const installation = currentInstallation(b.dataset.studioInstall);
    const app = appForInstallation(installation);
    const result = deleteRecord({installation, app, entityId: b.dataset.studioEntity, recordId: b.dataset.studioDelete});
    if (!result.ok) { notify(result.reason); return; }
    notify('Record logically deleted; history retained.');
    go({tab: 'applications', code: installation.id, screen: b.dataset.studioEntity, form: 'register'});
  }));
  document.querySelectorAll('[data-studio-core]').forEach((b) => b.addEventListener('click', () => {
    const installation = currentInstallation(b.dataset.studioInstall);
    const app = appForInstallation(installation);
    const entity = entityById(app, b.dataset.studioEntity);
    const record = recordsFor(installation, entity.id).find((r) => r.id === b.dataset.studioRecord);
    const command = (app.coreCommands || []).find((c) => c.id === b.dataset.studioCore);
    if (!currentEnt().core) { notify('Core is not entitled for this business. The application remains standalone.'); return; }
    if (!record || !command) return;
    try {
      const result = runCoreCommand(command, record, app, installation, ctx);
      if (!result.ok) { notify(result.reason); return; }
      notify(result.message);
      if (result.route) navigate(result.route); else render();
    } catch (error) {
      notify(`Core command failed: ${error.message}`);
    }
  }));
  document.querySelector('[data-studio-print]')?.addEventListener('click', () => window.print());
  document.querySelectorAll('[data-studio-export]').forEach((b) => b.addEventListener('click', () => {
    const table = b.closest('section')?.querySelector('table');
    if (!table) return;
    const rows = [...table.querySelectorAll('tr')].map((tr) => [...tr.children].map((td) => '"' + td.innerText.replaceAll('"', '""').replaceAll('\n', ' ') + '"').join(','));
    const blob = new Blob([rows.join('\n')], {type: 'text/csv'});
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'studio-register.csv';
    link.click();
    notify('Application register exported from the authorized view.');
  }));
  document.querySelectorAll('[data-studio-install-status]').forEach((b) => b.addEventListener('click', () => {
    const installation = currentInstallation(b.dataset.studioInstall);
    const status = b.dataset.studioInstallStatus;
    if (!installation) return;
    if (status === 'Uninstalled' && !confirm('Uninstall this application? Access and jobs stop, but records, definitions and audit history are retained.')) return;
    const result = setInstallationStatus(installation, status, status === 'Uninstalled' ? 'Customer uninstalled; retained history' : `Status changed to ${status}`);
    if (!result.ok) { notify(result.reason); return; }
    notify(status === 'Uninstalled' ? 'Application uninstalled; records and history retained.' : `Application ${status.toLowerCase()}.`);
    if (status === 'Uninstalled') navigate({module: 'studio', tab: 'applications'}); else render();
  }));
  document.querySelectorAll('[data-studio-upgrade]').forEach((b) => b.addEventListener('click', () => {
    const installation = currentInstallation(b.dataset.studioUpgrade);
    if (!installation) return;
    const preview = upgradePreview(installation);
    if (!confirm(`${preview.app.name}: v${preview.current} → v${preview.target}\n\n${preview.changes.join('\n')}\n\nExisting records and configuration are retained.`)) return;
    const result = upgradeInstallation(installation);
    if (!result.ok) { notify(result.reason); return; }
    notify(`Application upgraded to v${result.installation.appVersion}; records and configuration retained.`);
    render();
  }));
  document.querySelector('[data-studio-ai-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!aiSeatAvailable().allowed) { notify('AI seat not enabled.'); return; }
    const v = Object.fromEntries(new FormData(form));
    UI.aiPrompt = v.prompt;
    const proposal = generateStudioProposal(v.prompt, v.template);
    UI.aiProposal = proposal.id;
    notify(`Proposal ${proposal.id} prepared. Review the definition before applying it.`);
    go({tab: 'ai', code: proposal.id});
  });
  document.querySelectorAll('[data-studio-ai-apply]').forEach((b) => b.addEventListener('click', () => {
    const proposal = STUDIO_AI_PROPOSALS.find((p) => p.id === b.dataset.studioAiApply);
    if (!proposal || proposal.status === 'applied') return;
    const result = applyStudioProposal(proposal);
    if (!result.ok) { notify(result.reason); return; }
    proposal.status = 'applied';
    notify(`${result.app.name} created as an editable private draft.`);
    go({tab: 'builder', code: result.app.id, form: 'data'});
  }));
  document.querySelector('[data-studio-filter]')?.addEventListener('input', (ev) => {
    if (ev.target.name === 'q') { UI.q = ev.target.value; clearTimeout(ev.target._t); ev.target._t = setTimeout(render, 180); }
  });
}

function businessByIdName(id) { return PLATFORM_BUSINESSES.find((b) => b.id === id)?.name || id; }

function runCoreCommand(command, record, app, installation, ctx) {
  if (!ctx || !ctx.core) return {ok: false, reason: 'Core command adapter is unavailable.'};
  const entity = entityById(app, command.entityId);
  const values = {...record.values};
  if (entity) for (const field of entity.fields.filter((f) => f.type === 'calculated')) values[field.key] = evaluateFormula(field.formula, values);
  if (command.command === 'sales.invoice.create') {
    const amount = Number(values.net || values.netClaim || values.totalAmount || values.amount || 0);
    if (!(amount > 0)) return {ok: false, reason: 'The application record has no positive amount to invoice.'};
    const party = record.values.client || record.values.guardian || 'Atlas Studio';
    const description = `${app.name} · ${record.id} · ${record.values.period || record.values.name || ''}`;
    const id = ctx.core.addInvoice({kind: 'sales', party: 'Atlas Studio', date: nowDate, due: '2027-01-02', reference: record.id, description, lines: [{item: 'SRV-CONSULT', qty: 1, price: amount, tax: 10}], order: record.id});
    record.values.coreInvoice = id;
    record.history = [...(record.history || []), {at: nowDate, action: 'Core sales invoice created', by: currentPlatformIdentity().name, state: record.state, detail: id}];
    auditStudio('Canonical Core invoice created', `${app.name} · ${record.id} → ${id}`);
    return {ok: true, message: `Draft Core invoice ${id} created. Review, approve and post it in Core.`, route: {module: 'sales', tab: 'invoices', mode: 'editor', form: 'invoice', code: id}};
  }
  if (command.command === 'accounting.journal.prepare') {
    const amount = Number(values.amount || values.totalAmount || 0);
    if (!(amount > 0)) return {ok: false, reason: 'The application record has no positive amount.'};
    const id = 'GL-STU-' + String(Date.now()).slice(-6);
    const journal = {id, date: nowDate, narrative: `${app.name} · ${record.id} · ${values.type || values.period || ''}`, party: '', source: 'Studio application', subtype: 'Studio proposal', reference: record.id, state: 'draft', lines: [{account: '503002', debit: amount, credit: 0}, {account: '201001', debit: 0, credit: amount}]};
    ctx.core.addJournal(journal);
    record.values.journalRef = id;
    record.history = [...(record.history || []), {at: nowDate, action: 'Core journal prepared', by: currentPlatformIdentity().name, state: record.state, detail: id}];
    auditStudio('Canonical Core journal prepared', `${app.name} · ${record.id} → ${id}`);
    return {ok: true, message: `Draft Core journal ${id} prepared. It has no ledger effect until reviewed and posted in Core.`, route: {module: 'accounting', tab: 'journals', mode: 'editor', code: id}};
  }
  return {ok: false, reason: `Unsupported canonical command ${command.command}.`};
}

function generateStudioProposal(prompt, templateId) {
  const text = String(prompt || '').toLowerCase();
  const explicit = templateId ? appById(templateId) : null;
  const stop = new Set(['application', 'applications', 'build', 'create', 'with', 'from', 'that', 'this', 'small', 'system', 'management', 'approvals', 'approval', 'workflow', 'records', 'record', 'custom', 'business', 'need', 'needs', 'want', 'make']);
  const words = text.split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !stop.has(w));
  const scored = explicit ? [{app: explicit, score: 99}] : STUDIO_APPS.map((a) => {
    const hay = `${a.key} ${a.name} ${a.description} ${a.entities.map((x) => `${x.name} ${x.key}`).join(' ')}`.toLowerCase();
    return {app: a, score: words.filter((w) => hay.includes(w)).length};
  }).filter((x) => x.score >= 2).sort((a, b) => b.score - a.score);
  const matches = scored.map((x) => x.app);
  if (matches.length) {
    const app = matches[0];
    const proposal = {
      id: 'SAP-' + String(STUDIO_AI_PROPOSALS.length + 1).padStart(4, '0'),
      at: '2026-12-03 ' + new Date().toISOString().slice(11, 19), prompt, mode: 'reuse', appId: app.id,
      definition: null, validation: {ok: true, errors: [], warnings: []}, status: 'preview',
      tests: ['Open the existing definition', 'Configure the requested fields or workflow', 'Preview a register and one record', 'Publish a new version only after validation'],
    };
    STUDIO_AI_PROPOSALS.push(proposal);
    STUDIO_AI_RUNS.push({id: 'SAR-' + String(STUDIO_AI_RUNS.length + 1).padStart(4, '0'), at: proposal.at, seat: 'Named Studio AI seat', prompt, mode: 'reuse', status: 'answered', units: Math.max(1, Math.ceil(prompt.length / 40))});
    platformAudit('Studio AI proposal', `${proposal.id} · reuse ${app.id}`);
    return proposal;
  }
  const cleaned = String(prompt || '').replace(/^(build|create|make|design)\s+(a|an|the)?\s*/i, '').split(/[.!?]/)[0].trim();
  const label = (cleaned.split(/\s+/).slice(0, 4).join(' ') || 'Custom application').replace(/^\w/, (c) => c.toUpperCase());
  const key = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24) || 'custom';
  const app = {
    id: 'APP-' + String(STUDIO_APPS.length + 1).padStart(6, '0'), key, name: label, description: prompt,
    ownerType: 'customer', ownerBusinessId: currentBusiness().id, publisherName: currentBusiness().name,
    visibility: 'private', status: 'draft', version: 1, template: '',
    entities: [
      {id: `ENT-${key}-REQUEST`.toUpperCase(), key: 'request', name: 'Request', plural: 'Requests', labelField: 'title', relationships: [], fields: [
        {id: `FLD-${key}-REQUEST-TITLE`.toUpperCase(), key: 'title', label: 'Title', type: 'text', required: true, unique: false, readOnly: false, options: [], reference: null, formula: '', defaultValue: '', help: '', section: 'Request', order: 0, permission: '', register: true, report: true, scope: 'header', dimension: ''},
        {id: `FLD-${key}-REQUEST-OWNER`.toUpperCase(), key: 'owner', label: 'Owner', type: 'text', required: true, unique: false, readOnly: false, options: [], reference: null, formula: '', defaultValue: '', help: '', section: 'Request', order: 1, permission: '', register: true, report: true, scope: 'header', dimension: ''},
        {id: `FLD-${key}-REQUEST-DUEDATE`.toUpperCase(), key: 'dueDate', label: 'Due date', type: 'date', required: false, unique: false, readOnly: false, options: [], reference: null, formula: '', defaultValue: '', help: '', section: 'Request', order: 2, permission: '', register: true, report: true, scope: 'header', dimension: ''},
        {id: `FLD-${key}-REQUEST-AMOUNT`.toUpperCase(), key: 'amount', label: 'Amount', type: 'currency', required: false, unique: false, readOnly: false, options: [], reference: null, formula: '', defaultValue: '', help: '', section: 'Request', order: 3, permission: '', register: true, report: true, scope: 'header', dimension: ''},
        {id: `FLD-${key}-REQUEST-NOTES`.toUpperCase(), key: 'notes', label: 'Notes', type: 'text', required: false, unique: false, readOnly: false, options: [], reference: null, formula: '', defaultValue: '', help: '', section: 'Request', order: 4, permission: '', register: true, report: false, scope: 'header', dimension: ''},
      ]},
    ],
    forms: [{id: `FRM-${key}-REQUEST`.toUpperCase(), entityId: `ENT-${key}-REQUEST`.toUpperCase(), name: 'Request', sections: [{id: `SEC-${key}-REQUEST`.toUpperCase(), label: 'Request', fields: ['title', 'owner', 'dueDate', 'amount', 'notes']}], actions: ['save', 'submit']}],
    registers: [{id: `REG-${key}-REQUEST`.toUpperCase(), entityId: `ENT-${key}-REQUEST`.toUpperCase(), name: 'Requests', columns: ['title', 'owner', 'dueDate', 'amount'], filters: ['dueDate'], sort: {key: 'title', dir: 'asc'}, pageSize: 20, searchFields: ['title', 'owner']}],
    workflows: [{id: `WF-${key}-REQUEST`.toUpperCase(), entityId: `ENT-${key}-REQUEST`.toUpperCase(), name: 'Request workflow', initial: 'Draft', states: ['Draft', 'Submitted', 'Approved', 'Closed'], transitions: [{id: 'TR-1', from: 'Draft', to: 'Submitted', label: 'Submit request', permission: 'submit', requires: ['title', 'owner'], set: {}, notification: 'Owner notified'}, {id: 'TR-2', from: 'Submitted', to: 'Approved', label: 'Approve request', permission: 'approve', requires: [], set: {}, notification: ''}, {id: 'TR-3', from: 'Approved', to: 'Closed', label: 'Close request', permission: 'submit', requires: [], set: {}, notification: ''}]}],
    permissions: [{role: 'Requester', actions: ['view', 'create', 'edit', 'submit'], entities: [`ENT-${key}-REQUEST`.toUpperCase()]}, {role: 'Approver', actions: ['view', 'approve', 'export'], entities: [`ENT-${key}-REQUEST`.toUpperCase()]}],
    validations: [], documents: [], coreCommands: [],
    versions: [{version: 1, at: '2026-12-03', status: 'Draft', summary: 'Studio AI draft'}], createdAt: '2026-12-03', updatedAt: '2026-12-03',
  };
  const validation = validateApp(app);
  const proposal = {id: 'SAP-' + String(STUDIO_AI_PROPOSALS.length + 1).padStart(4, '0'), at: '2026-12-03 ' + new Date().toISOString().slice(11, 19), prompt, mode: 'new', appId: '', definition: app, validation, status: 'preview', tests: ['Create a request record', 'Submit it for approval', 'Approve it with the configured role', 'Confirm the register and mobile layout']};
  STUDIO_AI_PROPOSALS.push(proposal);
  STUDIO_AI_RUNS.push({id: 'SAR-' + String(STUDIO_AI_RUNS.length + 1).padStart(4, '0'), at: proposal.at, seat: 'Named Studio AI seat', prompt, mode: 'new', status: 'answered', units: Math.max(1, Math.ceil(prompt.length / 30))});
  platformAudit('Studio AI proposal', `${proposal.id} · new draft`);
  return proposal;
}

function applyStudioProposal(proposal) {
  if (proposal.mode === 'reuse') {
    const app = appById(proposal.appId);
    return app ? {ok: true, app, reused: true} : {ok: false, reason: 'Existing application not found.'};
  }
  const definition = proposal.definition;
  if (!definition) return {ok: false, reason: 'The proposal has no definition.'};
  const result = newApp({name: definition.name, key: definition.key, description: definition.description, ownerBusinessId: currentBusiness().id, ownerType: 'customer'});
  if (!result.ok) return result;
  Object.assign(result.app, {entities: definition.entities, forms: definition.forms, registers: definition.registers, workflows: definition.workflows, permissions: definition.permissions, validations: definition.validations, documents: definition.documents, coreCommands: definition.coreCommands});
  auditStudio('Studio AI draft applied', `${result.app.id} · ${proposal.id}`);
  return {ok: true, app: result.app};
}

export function studioContextLine() {
  return `${currentBusiness().name} · Studio`;
}
