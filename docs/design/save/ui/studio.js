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
  appById, installationById, appsForBusiness, catalogueApps, entityById, fieldByKey, installedDefinition, latestRelease, releaseForVersion,
  registerForEntity, formForEntity, workflowForEntity, isTerminalState, recordsFor, auditStudio,
  validateValues, createRecord, updateRecord, transitionRecord, deleteRecord, validateApp,
  newApp, addEntity, addField, addRelationship, addFormSection, updateRegister, addDocument, addCoreCommand, addPermissionGrant, addValidationRule, addWorkflow, addWorkflowTransition, addReport, publishApp, shareApp, installFromCatalogue, upgradePreview,
  upgradeInstallation, setInstallationStatus, appUsage, studioSummary, evaluateFormula,
  visibleRecordsFor, appAccess, addAutomation, addIntegration, integrationPayload, runAutomations, retryAutomationEvent, fieldVisible, assignAppRole, coreLockedFields,
} from './studio-model.js';
import {COMMAND_BY_ID, COMMAND_DEFINITIONS, buildPayloadFromMapping} from './business-commands.js';
import {printDocument} from './integrations.js';
import {openPrintDialog, buildReportSnapshot} from './print-engine.js';
import {commandEnvelope} from './core-command-service.js';
import {metricStrip,metricTile,panel as dashPanel,dataTable as dashTable,donutChart,barList,emptyState as dashEmpty,compactMoney,integer,pct} from './dash-ui.js';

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

export function tabs() {
  return [
    ['dashboard', 'Studio home'],
    ['applications', 'Applications'],
    ...(canBuild() ? [['builder', 'Builder'], ['catalogue', 'Catalogue']] : []),
    ...(canPublish() ? [['publisher', 'Publisher']] : []),
    ...(aiSeatAvailable().allowed ? [['ai', 'Studio AI']] : []),
    ['settings', 'Plan & AI'],
  ];
}

const canUseAI = () => aiSeatAvailable().allowed;
const currentInstallation = (code) => installationById(code) || null;
const appForInstallation = (installation) => installedDefinition(installation);
const draftForInstallation = (installation) => installation ? appById(installation.appId) : null;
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
  const labelField = field.reference?.labelField || target.labelField;
  return recordsFor(installation, target.id).filter((r) => !r.deleted).map((r) => `<option value="${e(r.id)}" ${String(selected) === String(r.id) ? 'selected' : ''}>${e(r.values?.[labelField] || recordLabel(app, target, r))}</option>`).join('');
}

/* ------------------------------------------------------------------ layout */
export function view(tab = 'dashboard', route = {}, ctx = {}) {
  UI.q = route.q || UI.q;
  if (!currentEnt().studio) return emptyPanel('Studio is not entitled', `The business ${currentBusiness().name} has no Studio subscription. Core access does not grant Studio, and Studio does not require Core.`, routeButton({tab: 'settings'}, 'Review plan'));
  if (tab === 'applications') return applicationsView(route, ctx);
  if (tab === 'builder') return canBuild() ? builderView(route, ctx) : emptyPanel('Builder authority required', 'Your Studio membership does not include application development.', routeButton({tab: 'applications'}, 'Open applications'));
  if (tab === 'catalogue') return canBuild() || canPublish() ? catalogueView(route, ctx) : emptyPanel('Catalogue authority required', 'Your Studio membership does not include application installation or publication.', routeButton({tab: 'applications'}, 'Open applications'));
  if (tab === 'publisher') return canPublish() ? publisherView(route, ctx) : emptyPanel('Publisher authority required', 'Your Studio membership does not include publication or distribution.', routeButton({tab: 'applications'}, 'Open applications'));
  if (tab === 'ai') return aiSeatAvailable().allowed ? aiView(route, ctx) : emptyPanel('AI seat not enabled', 'The AI assistant is not enabled for this identity. Other authorized Studio functions remain available.', routeButton({tab: 'applications'}, 'Open applications'));
  if (tab === 'settings') return settingsView(route, ctx);
  return dashboardView(route, ctx);
}

/* --------------------------------------------------------------- dashboard */
function dashboardView(route, ctx) {
  const summary = studioSummary();
  const installed = appsForBusiness();
  const ai = aiSeatAvailable();
  const appRows = installed.map(({installation, app}) => ({
    name: app.name,
    business: installation.businessName,
    version: `v${installation.appVersion}`,
    status: installation.status,
    records: Object.values(installation.data || {}).reduce((total, rows) => total + rows.filter((row) => !row.deleted).length, 0),
    route: nav({module: 'studio', tab: 'applications', code: installation.id}),
  }));
  const recordItems = appRows.slice().sort((a, b) => b.records - a.records).map((row) => ({label: row.name, value: row.records, display: integer(row.records), detail: `${row.version} · ${row.status}`}));
  const activity = STUDIO_AUDIT.slice().reverse().slice(0, 8).map((entry) => ({at: entry.at, action: entry.action, actor: entry.actor, detail: entry.detail}));
  return studioHeading('Studio home', 'Applications, builder, catalogue, Publisher and native Studio AI in one product context.')
    + `<div class="callout"><strong>SAVEN Studio workspace.</strong> This portal is independent of Core. Applications own their records; financial actions appear only when the same business has an enabled Core entitlement.</div>`
    + metricStrip([
      metricTile({label: 'Installed applications', display: integer(summary.installed), detail: 'Business-specific installations'}),
      metricTile({label: 'Application records', display: integer(summary.records), detail: 'Across installed applications'}),
      metricTile({label: 'Catalogue', display: integer(summary.catalogue), detail: 'Official and privately granted'}),
      metricTile({label: 'Studio AI', display: ai.allowed ? `${integer(summary.aiSeats)} seat${summary.aiSeats === 1 ? '' : 's'}` : 'No seat', detail: ai.allowed ? 'Named seat available' : 'Manual builder remains available'}),
    ])
    + `<div class="dash-layout">${dashPanel('Installed applications', appRows.length ? dashTable([
      {label: 'Application', key: 'name'},
      {label: 'Business', key: 'business'},
      {label: 'Version', key: 'version'},
      {label: 'Status', key: 'status', render: (row) => badge(row.status, statusKind(row.status))},
      {label: 'Records', key: 'records', numeric: true, render: (row) => integer(row.records)},
    ], appRows, {routeAttr: 'data-studio-nav', empty: 'No application installed.'}) : dashEmpty('No application installed. Open the catalogue or create a private application.'), {span: 7, hint: 'Operate a published application with its isolated records, forms, registers and workflows.'})}${dashPanel('Build and publish', `<div class="dash-quiet-list"><div class="quiet-row"><div><strong>Application builder</strong><small>Data model, forms, registers, workflows, permissions and Core mappings</small></div>${routeButton({tab: 'builder'}, 'Open builder')}</div><div class="quiet-row"><div><strong>Studio AI</strong><small>${ai.allowed ? 'Describe an application, reuse catalogue functionality or extend an existing definition' : 'AI seat not enabled; all manual builder tools remain available'}</small></div>${routeButton({tab: 'ai'}, ai.allowed ? 'Ask Studio AI' : 'Review AI seat')}</div><div class="quiet-row"><div><strong>Publisher</strong><small>${currentEnt().publisher ? 'Economic Systems publisher workspace' : 'Private sharing and customer-owned applications'}</small></div>${routeButton({tab: 'publisher'}, 'Open publisher')}</div></div>`, {span: 5, hint: 'Application design and Publisher remain in Studio; platform operations does not duplicate them.'})}</div>`
    + `<div class="dash-layout">${dashPanel('Records by application', recordItems.some((item) => item.value) ? barList(recordItems, {format: (value) => integer(value)}) : dashEmpty('No application records have been created yet.'), {span: 5, hint: 'Application-owned records only. Definitions, published releases and customer configuration remain distinct.'})}${dashPanel('Recent Studio activity', activity.length ? dashTable([
      {label: 'Event', key: 'at'},
      {label: 'Action', key: 'action'},
      {label: 'Actor', key: 'actor'},
      {label: 'Detail', key: 'detail', className: 'wrap'},
    ], activity, {empty: 'No Studio change recorded.', className: 'dash-table-fixed'}) : dashEmpty('No Studio change recorded.'), {span: 7, hint: 'Definitions, releases, grants and administrative changes are retained as Studio audit events.'})}</div>`;
}

/* ------------------------------------------------------------- applications */
function applicationsView(route, ctx) {
  if (route.code) {
    const installation = currentInstallation(route.code);
    if (!installation) return emptyPanel('Application installation not found', 'The installation may belong to another business.', routeButton({tab: 'applications'}, 'Back to applications'));
    return runtimeView(installation, route, ctx);
  }
  const installed = appsForBusiness();
  return studioHeading('Applications', 'Operate published applications with isolated records, forms, registers, workflows and authorized Core actions.')+`<div class="filterbar"><label>Search<input type="search" data-studio-q value="${e(UI.q)}" placeholder="Application, entity or record"></label><span class="badge">${installed.length} installed</span>${canBuild() ? routeButton({tab: 'catalogue'}, 'Catalogue', '', 'button primary') : ''}</div>
  <div class="grid">${installed.map(({installation, app}) => `<button type="button" class="workflow-card" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id}))}"><h3>${e(app.name)}</h3><p>${e(app.description)}</p><small>${e(installation.businessName)} · ${e(installation.status)} · ${Object.values(installation.data || {}).reduce((n, rows) => n + rows.filter((r) => !r.deleted).length, 0)} records</small></button>`).join('') || '<p class="form-note">No applications installed for this business.</p>'}</div>
  ${panel('What this workspace is', '<div class="panel-body"><p>Application operation is separate from application development. Staff using a published recruitment or school application see its registers, forms and workflows here; builder controls appear only in the Builder tab.</p></div>')}`;
}

function applicationTabs(installation, app, active = '') {
  const items = app.entities.filter((entity) => appAccess(app, installation, entity.id, 'view').allowed).map((entity) => [entity.id, entity.plural]);
  return `<div class="tabs" role="tablist" aria-label="${e(app.name)} sections"><button type="button" role="tab" aria-selected="${active === 'dashboard'}" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, form: 'dashboard'}))}">Dashboard</button>${items.map(([id, label]) => `<button type="button" role="tab" aria-selected="${active === id}" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, screen: id, form: 'register'}))}">${e(label)}</button>`).join('')}<button type="button" role="tab" aria-selected="${active === 'reports'}" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, form: 'reports'}))}">Reports & documents</button></div>`;
}

function reportRowsFor(installation, app, report) {
  const entity = entityById(app, report.entityId);
  if (!entity) return {entity: null, rows: [], totals: []};
  const records = visibleRecordsFor(installation, app, entity.id);
  const rows = records.map((record) => ({record, values: reportMetrics(installation, app, report, record)}));
  const totals = (report.columns || []).filter((column) => column.numeric).map((column) => ({label: column.label, value: round2(rows.reduce((sum, row) => sum + (Number(row.values[column.label]) || 0), 0)), format: column.format}));
  return {entity, rows, totals};
}

function appDashboard(installation, app) {
  const accessible = app.entities.filter((entity) => appAccess(app, installation, entity.id, 'view').allowed);
  const records = accessible.flatMap((entity) => visibleRecordsFor(installation, app, entity.id).map((record) => ({entity, record})));
  const stateMap = new Map();
  for (const {record} of records) stateMap.set(record.state || 'Unspecified', (stateMap.get(record.state || 'Unspecified') || 0) + 1);
  const states = [...stateMap.entries()].map(([label, value]) => ({label, value})).sort((a, b) => b.value - a.value);
  const workflowRecords = records.filter(({entity}) => workflowForEntity(app, entity.id));
  const openCount = workflowRecords.filter(({entity, record}) => isTerminalState(app, entity.id, record.state) === false).length;
  const openDetail = workflowRecords.length ? 'Workflow records with a valid next step' : 'No workflow configured';
  const report = (app.reports || [])[0] || null;
  const reportModel = report ? reportRowsFor(installation, app, report) : null;
  const currencyTotals = (reportModel?.totals || []).filter((total) => total.format === 'currency');
  const firstEntity = reportModel?.entity || accessible[0];
  const registerRoute = (entity) => nav({module: 'studio', tab: 'applications', code: installation.id, screen: entity?.id || '', form: 'register'});
  const metrics = [
    metricTile({label: 'Application records', display: integer(records.length), detail: `${accessible.length} accessible register${accessible.length === 1 ? '' : 's'}`, route: firstEntity ? registerRoute(firstEntity) : '', routeAttr: 'data-studio-nav'}),
    metricTile({label: 'Open items', display: integer(openCount), detail: openDetail, route: firstEntity ? registerRoute(firstEntity) : '', routeAttr: 'data-studio-nav'}),
  ];
  if (currencyTotals.length) {
    for (const total of currencyTotals.slice(-3)) metrics.push(metricTile({label: total.label, display: compactMoney(total.value), detail: 'Report total · application-owned', route: registerRoute(reportModel.entity), routeAttr: 'data-studio-nav', title: `${total.label}: PKR ${money(total.value)}`}));
  } else {
    for (const entity of accessible.slice(0, 3)) {
      const count = visibleRecordsFor(installation, app, entity.id).length;
      metrics.push(metricTile({label: entity.plural, display: integer(count), detail: 'Records in this register', route: registerRoute(entity), routeAttr: 'data-studio-nav'}));
    }
  }
  const volumeItems = accessible.map((entity) => ({label: entity.plural, value: visibleRecordsFor(installation, app, entity.id).length, display: integer(visibleRecordsFor(installation, app, entity.id).length), detail: entity.name}));
  const reportColumns = [];
  const reportColumnsSeen = new Set();
  const addReportColumn = (column) => { if (column && !reportColumnsSeen.has(column.label)) { reportColumnsSeen.add(column.label); reportColumns.push(column); } };
  for (const column of (report?.columns || []).slice(0, 2)) addReportColumn(column);
  for (const column of (report?.columns || []).filter((column) => column.numeric).slice(-3)) addReportColumn(column);
  const reportLabelField = reportModel?.entity ? fieldByKey(reportModel.entity, reportModel.entity.labelField) : null;
  const reportTable = reportModel?.entity ? dashTable([
    {label: reportLabelField?.label || reportModel.entity.name, key: 'label'},
    ...reportColumns.map((column) => ({
      label: column.label,
      numeric: column.numeric,
      render: (row) => {
        const value = row.values[column.label];
        if (value === 'Restricted') return badge('Restricted', 'warn');
        if (value === undefined || value === null || value === '') return '—';
        return column.format === 'currency' ? `PKR ${money(value)}` : column.numeric ? e(money(value)) : e(String(value));
      },
    })),
    {label: 'State', key: 'state', render: (row) => badge(row.state, statusKind(row.state))},
  ], reportModel.rows.map(({record, values}) => ({label: reportLabelField ? cellText(record, reportLabelField, app, installation) || recordLabel(app, reportModel.entity, record) : recordLabel(app, reportModel.entity, record), values, state: record.state, route: nav({module: 'studio', tab: 'applications', code: installation.id, screen: reportModel.entity.id, mode: record.id})})), {routeAttr: 'data-studio-nav', empty: 'No records for this report.'}) : dashEmpty('No operational report is configured for this application. Register records remain available.');
  const recent = records.slice().sort((a, b) => String(b.record.updatedAt || b.record.createdAt || '').localeCompare(String(a.record.updatedAt || a.record.createdAt || ''))).slice(0, 8);
  const recordIdentity = (entity, record) => record.values?.name || record.values?.description || record.values?.code || record.values?.admissionNo || record.id || record.values?.period || recordLabel(app, entity, record);
  const recentTable = dashTable([
    {label: 'Register', key: 'entityName'},
    {label: 'Record', key: 'label'},
    {label: 'State', key: 'state', render: (row) => badge(row.state, statusKind(row.state))},
    {label: 'Updated', key: 'updated'},
  ], recent.map(({entity, record}) => ({entityName: entity.plural, label: recordIdentity(entity, record), state: record.state || '—', updated: record.updatedAt || record.createdAt || '—', route: nav({module: 'studio', tab: 'applications', code: installation.id, screen: entity.id, mode: record.id})})), {routeAttr: 'data-studio-nav', empty: 'No application records have been created yet.'});
  return studioHeading(app.name, `${installation.businessName} · application dashboard from application-owned records`, routeButton({tab: 'applications', code: installation.id}, 'Open registers') + routeButton({tab: 'applications', code: installation.id, form: 'reports'}, 'Reports & documents'))
    + applicationTabs(installation, app, 'dashboard')
    + `<div class="dash-meta"><span>${e(installation.businessName)} · ${e(installation.status)} · v${e(installation.appVersion)}</span><span class="dash-freshness"><i></i>Application-owned records · no Core ledger data</span></div>`
    + metricStrip(metrics)
    + `<div class="dash-layout">${dashPanel('Records by state', states.length ? donutChart(states, {centerFormat: (value) => integer(value), legendFormat: (value) => integer(value), tipFormat: (value) => `${integer(value)} records`, totalLabel: 'Records'}) : dashEmpty('No records are available in this installation.'), {span: 5, hint: 'Application workflow states, respecting the current role and record scope.'})}${dashPanel('Register volume', volumeItems.some((item) => item.value) ? barList(volumeItems, {format: (value) => integer(value), empty: 'No records are available in this installation.'}) : dashEmpty('No records are available in this installation.'), {span: 7, hint: 'Active application records by register. Definitions, releases and customer records remain distinct.'})}</div>`
    + `<div class="dash-layout">${dashPanel(report ? report.name : 'Operational report', reportTable, {span: 12, hint: report ? 'Report totals read application-owned records and respect entity access. They are not Core ledger balances.' : 'Configure a report in the Builder to surface application totals here.'})}</div>`
    + `<div class="dash-layout">${dashPanel('Recent application activity', recentTable, {span: 12, hint: 'Latest retained records across the accessible registers. Definitions and customer records are never shared between businesses.'})}</div>`;
}

function runtimeView(installation, route, ctx) {
  const app = appForInstallation(installation);
  if (!app) return emptyPanel('Definition missing', 'The installed application definition is unavailable.');
  if (installation.status !== 'Active') {
    return studioHeading(app.name, `${installation.businessName} · application ${installation.status.toLowerCase()}`)+`<section class="panel"><div class="panel-head"><h2>Application ${e(installation.status.toLowerCase())}</h2>${badge(installation.status, 'warn')}</div><div class="panel-body"><p>Ordinary application access and scheduled jobs stop while the installation is ${e(installation.status.toLowerCase())}. Existing records, definitions, history and any posted Core evidence remain retained.</p><div class="related">${canBuild() ? `<button class="button primary" data-studio-install-status="Active" data-studio-install="${e(installation.id)}">Re-enable application</button>` : ''}${routeButton({tab: 'applications'}, 'All applications')}</div></div></section>`;
  }
  const entityId = route.screen || '';
  if (route.form === 'dashboard') return appDashboard(installation, app);
  if (route.form === 'reports') return appReports(installation, app);
  if (!entityId) {
    return `<div class="panel-head"><div><div class="eyebrow">${e(installation.businessName)}</div><h1>${e(app.name)}</h1><p>${e(app.description)}</p></div><div class="related">${badge(installation.status, statusKind(installation.status))}${routeButton({tab: 'applications'}, 'All applications')}${routeButton({tab: 'applications', code: installation.id, form: 'dashboard'}, 'Dashboard')}${routeButton({tab: 'applications', code: installation.id, form: 'reports'}, 'Reports & documents')}</div></div>
    ${applicationTabs(installation, app)}
    <div class="stats">${app.entities.map((entity) => { const records = visibleRecordsFor(installation, app, entity.id); return stat(entity.plural, String(records.length), records.length ? 'Active records' : 'No records yet'); }).join('')}</div>
    <section class="panel"><div class="panel-head"><h2>Operational registers</h2><span class="badge">${app.entities.length} areas</span></div><div class="table-scroll"><table><thead><tr><th>Register</th><th class="numeric">Active records</th><th>Latest update</th><th></th></tr></thead><tbody>${app.entities.filter((entity) => appAccess(app, installation, entity.id, 'view').allowed).map((entity) => { const records = visibleRecordsFor(installation, app, entity.id); const latest = records.map((row) => row.updatedAt).filter(Boolean).sort().at(-1) || '—'; return `<tr class="row-link" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, screen: entity.id, form: 'register'}))}"><td><strong>${e(entity.plural)}</strong></td><td class="numeric">${records.length}</td><td>${e(latest)}</td><td class="row-go">›</td></tr>`; }).join('')}</tbody></table></div></section>
    ${app.coreCommands?.length ? `<section class="panel"><div class="panel-head"><h2>Core actions</h2>${badge(currentEnt().core ? 'Core available' : 'Core not entitled', currentEnt().core ? 'good' : 'warn')}</div><div class="table-scroll"><table><thead><tr><th>Action</th><th>Applies to</th><th>Effect</th><th>Status</th></tr></thead><tbody>${app.coreCommands.map((cmd) => `<tr><td>${e(cmd.label)}</td><td>${e(entityName(app, cmd.entityId))}</td><td class="secondary">${e(coreEffect(cmd))}</td><td>${badge(currentEnt().core ? 'Available' : 'Core not entitled', currentEnt().core ? 'good' : 'warn')}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Core actions create or update authorized Core documents. Accounting, approval, posting, tax, valuation and reconciliation remain Core responsibilities.</div></section>` : ''}
    ${canBuild() ? `<section class="panel"><div class="panel-head"><h2>Application access</h2>${badge('Administrator only')}</div><div class="table-scroll"><table><thead><tr><th>User</th><th>Business membership</th><th>Application role</th></tr></thead><tbody>${PLATFORM_IDENTITIES.filter((u) => membershipFor(u.id, installation.businessId)).map((u) => `<tr><td>${e(u.name)}</td><td class="secondary">${e(studioRoles(installation.businessId, u.id).join(', '))}</td><td>${e(installation.config?.appRoles?.[u.id] || (studioCan('studio.build', installation.businessId, u.id).allowed ? 'Administrator' : 'No application role'))}</td></tr>`).join('')}</tbody></table></div><form class="panel-body form-grid" data-studio-role-form="${e(installation.id)}"><label>User<select name="identity">${PLATFORM_IDENTITIES.filter((u) => membershipFor(u.id, installation.businessId)).map((u) => `<option value="${e(u.id)}">${e(u.name)}</option>`).join('')}</select></label><label>Application role<select name="role"><option value="">No application role</option>${(app.permissions || []).map((grant) => `<option value="${e(grant.role)}">${e(grant.role)}</option>`).join('')}</select></label><div class="related"><button class="button primary">Assign role</button></div><p class="form-note wide">Application roles govern records inside this installation only. They never grant Core accounting, Studio builder, Publisher or another business's authority.</p></form></section>
    <section class="panel"><div class="panel-head"><h2>Application administration</h2>${badge('Administrator only')}</div><div class="panel-body"><p class="form-note">Disabling or uninstalling stops ordinary access and scheduled jobs. Records, configuration and history remain retained. This is an administrative action, separate from daily application work.</p><div class="related"><button class="button" data-studio-install-status="Disabled" data-studio-install="${e(installation.id)}">Disable application</button><button class="button" data-studio-install-status="Uninstalled" data-studio-install="${e(installation.id)}">Uninstall application</button></div></div></section>` : ''}`;
  }
  const entity = entityById(app, entityId);
  if (!entity) return emptyPanel('Entity not found', 'Choose another register.', routeButton({tab: 'applications', code: installation.id}, 'Back to application'));
  if (route.form === 'new' || route.mode) return recordFormView(installation, app, entity, route, ctx);
  return registerView(installation, app, entity, route, ctx);
}

function reportMetrics(installation, app, report, record) {
  const values = {};
  for (const column of report.columns || []) {
    if (column.type === 'related-sum') {
      const childEntity = entityById(app, column.entityId);
      if (!childEntity || !appAccess(app, installation, column.entityId, 'view').allowed) { values[column.label] = 'Restricted'; continue; }
      const related = visibleRecordsFor(installation, app, column.entityId).filter((row) => !row.deleted && String(row.values?.[column.foreignKey] || '') === record.id);
      values[column.label] = round2(related.reduce((sum, row) => sum + (Number(row.values?.[column.field]) || 0), 0));
    } else if (column.type === 'difference') {
      values[column.label] = round2((Number(values[column.left]) || 0) - (Number(values[column.right]) || 0));
    } else {
      values[column.label] = record.values?.[column.field] ?? '';
    }
  }
  return values;
}

function reportTable(installation, app, report) {
  const entity = entityById(app, report.entityId);
  if (!entity) return '';
  const rows = visibleRecordsFor(installation, app, entity.id).map((record) => ({record, values: reportMetrics(installation, app, report, record)}));
  const numeric = (report.columns || []).filter((column) => column.numeric);
  const restricted = (column) => rows.some((row) => row.values[column.label] === 'Restricted');
  const totals = Object.fromEntries(numeric.map((column) => [column.label, restricted(column) ? 'Restricted' : round2(rows.reduce((sum, row) => sum + (Number(row.values[column.label]) || 0), 0))]));
  const cell = (column, value) => value === 'Restricted' ? badge('Restricted', 'warn') : e(column.format === 'currency' ? money(value) : String(value ?? '—'));
  return panel(report.name, `<div class="table-scroll"><table><thead><tr><th>${e(fieldByKey(entity, entity.labelField)?.label || 'Record')}</th>${(report.columns || []).map((column) => `<th class="${column.numeric ? 'numeric' : ''}">${e(column.label)}</th>`).join('')}<th>State</th></tr></thead><tbody>${rows.map(({record, values}) => `<tr><td>${e(cellText(record, fieldByKey(entity, entity.labelField), app, installation))}</td>${(report.columns || []).map((column) => `<td class="${column.numeric ? 'numeric' : ''}">${cell(column, values[column.label])}</td>`).join('')}<td>${badge(record.state, statusKind(record.state))}</td></tr>`).join('') || `<tr><td colspan="${(report.columns || []).length + 2}">No records for this report.</td></tr>`}</tbody><tfoot><tr><td>Total</td>${(report.columns || []).map((column) => `<td class="${column.numeric ? 'numeric' : ''}">${column.numeric ? (totals[column.label] === 'Restricted' ? badge('Restricted', 'warn') : e(column.format === 'currency' ? money(totals[column.label]) : String(totals[column.label]))) : ''}</td>`).join('')}<td></td></tr></tfoot></table></div><div class="table-footer">Configured report from ${e(entity.plural.toLowerCase())}. Figures are application-owned operational totals, not Core ledger balances.</div>`);
}

function appReports(installation, app) {
  const rows = app.entities.filter((entity) => appAccess(app, installation, entity.id, 'view').allowed).map((entity) => {
    const records = visibleRecordsFor(installation, app, entity.id);
    const amounts = entity.fields.filter((f) => ['currency', 'decimal'].includes(f.type)).map((field) => ({field, total: round2(records.reduce((n, r) => n + (Number(r.values[field.key]) || 0), 0))}));
    const states = [...new Set(records.map((r) => r.state))].map((state) => `${state}: ${records.filter((r) => r.state === state).length}`).join(' · ');
    return {entity, records, amounts, states};
  });
  return `<div class="panel-head"><div><div class="eyebrow">${e(installation.businessName)} · ${e(app.name)}</div><h2>Reports and documents</h2><p>Operational totals from this application's own records.</p></div><div class="related">${badge(installation.status, statusKind(installation.status))}<button class="button" data-studio-print>Print report</button>${routeButton({tab: 'applications', code: installation.id}, 'Application home')}</div></div>
  ${applicationTabs(installation, app, 'reports')}
  <div class="stats">${rows.map(({entity, records}) => stat(entity.plural, String(records.length), 'Active records')).join('')}</div>
  ${(app.reports || []).length ? (app.reports || []).map((report) => reportTable(installation, app, report)).join('') : panel('Operational reports', '<div class="panel-body"><p class="form-note">No operational report is configured for this application. Registers, entity summaries, documents and automation evidence remain available. A report can be added in the Builder without changing defined records.</p></div>')}
  <section class="panel"><div class="panel-head"><h2>Entity summaries</h2><span class="badge">${rows.length} entities</span></div><div class="table-scroll"><table><thead><tr><th>Entity</th><th>States</th><th>Numeric totals</th></tr></thead><tbody>${rows.map(({entity, states, amounts}) => `<tr><td>${e(entity.name)}</td><td class="secondary">${e(states || 'No records')}</td><td>${amounts.map(({field, total}) => `${e(field.label)} ${money(total)}`).join('<br>') || '—'}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Filtered registers, aggregations and related-record views read application-owned records. Core financial drill-through is available only through authorized canonical commands and links.</div></section>
  ${panel('Documents', `<div class="table-scroll"><table><thead><tr><th>Document</th><th>Entity</th><th>Format</th><th>Fields</th></tr></thead><tbody>${(app.documents || []).map((doc) => `<tr><td>${e(doc.name)}</td><td>${e(entityName(app, doc.entityId))}</td><td>${e(doc.format)}</td><td class="secondary">${e((doc.fields || []).join(', '))}</td></tr>`).join('') || '<tr><td colspan="4">No document defined.</td></tr>'}</tbody></table></div><div class="table-footer">Open a record to preview and print its configured document. Official statutory references appear only after a real authority acknowledgement.</div>`)}
  ${panel('Automation events', `<div class="table-scroll"><table><thead><tr><th>At</th><th>Automation</th><th>Record</th><th>Execution</th><th>Status</th><th>Attempts</th><th></th></tr></thead><tbody>${(installation.events || []).slice().reverse().map((event) => `<tr><td>${e(event.at)}</td><td>${e(event.automation)}</td><td class="mono">${e(event.recordLabel)}</td><td>${e(event.message)}</td><td>${badge(event.status, event.status === 'completed' ? 'good' : 'warn')}</td><td class="numeric">${event.attempts || 1}</td><td>${event.status === 'failed' && canBuild() ? `<button type="button" class="text-button" data-studio-retry-automation="${e(event.id)}" data-studio-install="${e(installation.id)}">Retry</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7">No automation event recorded.</td></tr>'}</tbody></table></div><div class="panel-body"><div class="related">${canBuild() && (app.automations || []).some((rule) => rule.trigger === 'schedule') ? `<button type="button" class="button primary" data-studio-run-automations="${e(installation.id)}">Run due scheduled actions</button>` : ''}</div><p class="form-note">Actions create an in-application notification or queue an integration payload. Execution is idempotent; failures retain their reason and can be retried without duplicating a completed action.</p></div>`, `<span class="badge">${(installation.events || []).length} events</span>`)}
  ${panel('Application notifications', `<div class="table-scroll"><table><thead><tr><th>At</th><th>Notification</th><th>Record</th><th>Status</th></tr></thead><tbody>${(installation.notifications || []).slice().reverse().map((notification) => `<tr><td>${e(notification.at)}</td><td>${e(notification.message)}</td><td class="mono">${e(notification.recordId)}</td><td>${badge(notification.status, notification.status === 'queued' ? 'good' : 'warn')}</td></tr>`).join('') || '<tr><td colspan="4">No application notification queued.</td></tr>'}</tbody></table></div><div class="table-footer">A notification is an in-application record. External email, SMS or messaging delivery requires an authorized communications adapter.</div>`)}
  ${panel('Integration activity', `<div class="table-scroll"><table><thead><tr><th>At</th><th>Mapping</th><th>Record</th><th>Target</th><th>Status</th></tr></thead><tbody>${(installation.integrationLog || []).slice().reverse().map((entry) => `<tr><td>${e(entry.at)}</td><td>${e(entry.integration)}</td><td class="mono">${e(entry.recordId)}</td><td>${e(entry.target)}</td><td>${badge('Prepared', 'good')}</td></tr>`).join('') || '<tr><td colspan="5">No integration payload prepared.</td></tr>'}</tbody></table></div><div class="table-footer">Payload preparation is local. Production delivery, authentication, retry and reconciliation require an authorized backend connector.</div>`)}
`;
}

function registerView(installation, app, entity, route, ctx) {
  const view = appAccess(app, installation, entity.id, 'view');
  if (!view.allowed) return emptyPanel('Register not available', view.reason, routeButton({tab: 'applications', code: installation.id}, 'Application home'));
  const canCreate = appAccess(app, installation, entity.id, 'create').allowed;
  const reg = registerForEntity(app, entity.id);
  if (UI.filterEntity !== entity.id) { UI.filters = {}; UI.q = ''; UI.page = 1; UI.filterEntity = entity.id; }
  const filters = UI.filters || {};
  const searchFields = (reg?.searchFields || []).map((key) => fieldByKey(entity, key)).filter(Boolean);
  const searchable = (record) => (searchFields.length ? searchFields : entity.fields).map((field) => cellText(record, field, app, installation)).join(' ');
  const sortField = fieldByKey(entity, reg?.sort?.key || entity.labelField);
  const direction = reg?.sort?.dir === 'desc' ? -1 : 1;
  const rows = visibleRecordsFor(installation, app, entity.id)
    .filter((r) => !UI.q || searchable(r).toLowerCase().includes(UI.q.toLowerCase()) || r.id.toLowerCase().includes(UI.q.toLowerCase()))
    .filter((r) => Object.entries(filters).every(([key, value]) => !value || String(r.values[key]) === value))
    .sort((a, b) => direction * String(a.values[sortField?.key || entity.labelField] ?? '').localeCompare(String(b.values[sortField?.key || entity.labelField] ?? ''), undefined, {numeric: true}));
  const pageSize = reg?.pageSize || 20;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(Math.max(1, UI.page), pages);
  const slice = rows.slice((page - 1) * pageSize, page * pageSize);
  const cols = (reg?.columns || entity.fields.slice(0, 6).map((f) => f.key)).map((key) => fieldByKey(entity, key)).filter(Boolean);
  return `<div class="panel-head"><div><div class="eyebrow">${e(installation.businessName)} · ${e(app.name)}</div><h2>${e(entity.plural)}</h2></div><div class="related">${badge(rows.length + ' records')}${routeButton({tab: 'applications', code: installation.id}, 'Application home')}${badge(installation.status, statusKind(installation.status))}</div></div>
  ${applicationTabs(installation, app, entity.id)}
  <form class="filterbar" data-studio-filter><label>Search<input type="search" name="q" value="${e(UI.q)}" placeholder="Search ${e(entity.plural.toLowerCase())}"></label>${(reg?.filters || []).map((key) => { const field = fieldByKey(entity, key); if (!field) return ''; if (field.options?.length) return `<label>${e(field.label)}<select name="${e(key)}"><option value="">All</option>${field.options.map((o) => `<option ${UI.filters?.[key] === o ? 'selected' : ''}>${e(o)}</option>`).join('')}</select></label>`; return `<label>${e(field.label)}<input name="${e(key)}" type="${field.type === 'date' ? 'date' : 'text'}" value="${e(UI.filters?.[key] || '')}"></label>`; }).join('')}<button class="button" type="button" data-studio-reset>Reset</button>${canCreate ? `<button class="button primary" type="button" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, screen: entity.id, form: 'new'}))}">New ${e(entity.name.toLowerCase())}</button>` : ''}</form>
  <section class="panel"><div class="panel-head"><h2>Register</h2><div class="related"><span class="badge">${rows.length} rows</span><button class="button" data-studio-export>Export CSV</button></div></div><div class="table-scroll"><table class="studio-register"><thead><tr><th>${e(entity.labelField ? (fieldByKey(entity, entity.labelField)?.label || 'Record') : 'Record')}</th>${cols.filter((f) => f.key !== entity.labelField).map((f) => `<th class="${['integer', 'decimal', 'currency'].includes(f.type) ? 'numeric' : ''}">${e(f.label)}</th>`).join('')}<th>State</th><th></th></tr></thead><tbody>${slice.map((record) => `<tr class="row-link" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, screen: entity.id, mode: record.id}))}"><td>${cellValue(record, fieldByKey(entity, entity.labelField), app, installation)}</td>${cols.filter((f) => f.key !== entity.labelField).map((f) => `<td class="${['integer', 'decimal', 'currency'].includes(f.type) ? 'numeric' : ''}">${cellValue(record, f, app, installation)}</td>`).join('')}<td>${badge(record.state, statusKind(record.state))}</td><td class="row-go">›</td></tr>`).join('') || `<tr><td colspan="${cols.length + 2}">No ${e(entity.plural.toLowerCase())} match these filters.</td></tr>`}</tbody></table></div>
  <div class="table-footer"><span>Showing ${rows.length ? (page - 1) * pageSize + 1 : 0}–${Math.min(page * pageSize, rows.length)} of ${rows.length} ${e(entity.plural.toLowerCase())} · page ${page} of ${pages}</span><div class="related">${page > 1 ? `<button class="button" type="button" data-studio-page="prev">Previous</button>` : ''}${page < pages ? `<button class="button" type="button" data-studio-page="next">Next</button>` : ''}</div></div>
  <div class="panel-body"><p class="form-note">Search, filter, sort, page, export and open the records you are authorized to see.</p></div></section>`;
}

function referenceLabel(app, installation, field, value) {
  const target = entityById(app, field.reference?.entityId);
  const linked = target && installation ? recordsFor(installation, target.id).find((row) => row.id === value && !row.deleted) : null;
  const labelField = field.reference?.labelField || target?.labelField;
  return linked ? (linked.values?.[labelField] || recordLabel(app, target, linked)) : value;
}

function cellText(record, field, app, installation) {
  const value = record.values[field.key];
  if (value === undefined || value === '') return '';
  if (field.type === 'currency' || field.format === 'currency') return money(value);
  if (field.type === 'reference') return referenceLabel(app, installation, field, value);
  if (field.type === 'boolean') return value === 'yes' ? 'Yes' : 'No';
  return String(value);
}

function cellValue(record, field, app, installation) {
  const value = record.values[field.key];
  if (value === undefined || value === '') return '—';
  if (field.type === 'currency' || field.format === 'currency') return money(value);
  if (field.type === 'reference') return e(referenceLabel(app, installation, field, value));
  if (field.type === 'boolean') return value === 'yes' ? 'Yes' : 'No';
  return e(value);
}

function recordFormView(installation, app, entity, route, ctx) {
  const childRelation = route.form && route.form.startsWith('new-child:') ? app.entities.flatMap((e) => e.relationships || []).find((r) => r.id === route.form.slice(10)) : null;
  const parent = childRelation ? recordsFor(installation, childRelation.fromEntityId).find((r) => r.id === route.mode && !r.deleted) : null;
  const editing = !childRelation && route.mode && route.mode !== 'new' ? recordsFor(installation, entity.id).find((r) => r.id === route.mode && !r.deleted) : null;
  if ((route.mode && route.mode !== 'new' && !editing && !childRelation) || (childRelation && !parent)) return emptyPanel('Record not found', 'The record may have been logically deleted or is outside your access.', routeButton({tab: 'applications', code: installation.id, screen: entity.id, form: 'register'}, 'Back to register'));
  const formAccess = appAccess(app, installation, entity.id, editing ? 'view' : 'create', editing);
  if (!formAccess.allowed) return emptyPanel('Record not available', formAccess.reason, routeButton({tab: 'applications', code: installation.id, screen: entity.id, form: 'register'}, 'Back to register'));
  const canEdit = appAccess(app, installation, entity.id, 'edit', editing).allowed;
  const formDef = formForEntity(app, entity.id);
  const fields = formDef ? formDef.sections.flatMap((section) => section.fields.map((key) => ({section, field: fieldByKey(entity, key)})).filter((x) => x.field)) : entity.fields.map((field) => ({section: {label: 'Details'}, field}));
  const initialValues = editing?.values || Object.fromEntries(entity.fields.filter((field) => field.defaultValue !== '' && field.defaultValue !== undefined).map((field) => [field.key, field.defaultValue]));
  const lockedCore = editing ? new Set(coreLockedFields(app, entity.id, editing)) : new Set();
  const wf = workflowForEntity(app, entity.id);
  const transitions = wf && editing ? wf.transitions.filter((t) => t.from === editing.state && appAccess(app, installation, entity.id, t.permission === 'approve' ? 'approve' : 'submit', editing).allowed) : [];
  const coreCommands = (app.coreCommands || []).filter((cmd) => cmd.entityId === entity.id);
  const integrations = (app.integrations || []).filter((item) => item.entityId === entity.id);
  const documents = (app.documents || []).filter((item) => item.entityId === entity.id);
  return `<div class="panel-head"><div><div class="eyebrow">${e(app.name)} · ${e(entity.name)}</div><h2>${editing ? e(recordLabel(app, entity, editing)) : `New ${e(entity.name.toLowerCase())}${parent ? ' · ' + e(recordLabel(app, entityById(app, childRelation.fromEntityId), parent)) : ''}`}</h2></div><div class="related">${editing ? badge(editing.state, statusKind(editing.state)) : badge('New', '')}${routeButton({tab: 'applications', code: installation.id, screen: entity.id, form: 'register'}, 'Back to register')}</div></div>
  ${applicationTabs(installation, app, entity.id)}
  <section class="panel"><div class="panel-head"><h2>${editing ? 'Details' : 'New record'}</h2><div class="related">${editing ? badge('Updated ' + editing.updatedAt, '') : badge('Draft')}${editing ? `<button class="button" data-studio-print>Print</button>` : ''}</div></div>
  <form data-studio-record-form="${e(entity.id)}" data-studio-install="${e(installation.id)}" data-studio-integrations="${(app.integrations || []).length}" data-studio-record="${e(editing?.id || '')}" class="panel-body form-grid">
    ${[...new Set(fields.map((x) => x.section.label))].map((sectionLabel) => `<div class="wide"><div class="section-title">${e(sectionLabel)}</div><div class="form-grid">${fields.filter((x) => x.section.label === sectionLabel).map(({field}) => fieldInput(app, installation, field, editing, childRelation && field.key === childRelation.field ? parent?.id : '', initialValues, lockedCore)).join('')}</div></div>`).join('')}
    <div class="related wide">${canEdit || !editing ? `<button class="button primary" type="submit">${editing ? 'Save record' : 'Create record'}</button>` : ''}<button class="button" type="button" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, screen: entity.id, form: 'register'}))}">Cancel</button></div>
  </form></section>
  ${editing ? relatedRecordsView(installation, app, entity, editing) : ''}
  ${editing ? `<div class="two-column"><section class="panel"><div class="panel-head"><h2>Workflow</h2><span class="badge">${e(editing.state)}</span></div><div class="panel-body">${transitions.length ? `<div class="related">${transitions.map((t) => `<button type="button" class="button primary" data-studio-transition="${e(t.id)}" data-studio-install="${e(installation.id)}" data-studio-entity="${e(entity.id)}" data-studio-record="${e(editing.id)}">${e(t.label)}</button>`).join('')}</div><p class="form-note">State changes are recorded with the actor and time. Required fields and your permission are rechecked before each transition.</p>` : `<p class="form-note">No transition is available from ${e(editing.state)}. ${wf ? 'A later step or an authorized correction is required.' : 'This entity has no workflow.'}</p>`}</div></section>
  <section class="panel"><div class="panel-head"><h2>History</h2></div><div class="table-scroll"><table><thead><tr><th>At</th><th>Action</th><th>By</th><th>State</th></tr></thead><tbody>${(editing.history || []).slice().reverse().map((h) => `<tr><td>${e(h.at)}</td><td>${e(h.action)}</td><td>${e(h.by)}</td><td>${e(h.state || '')}</td></tr>`).join('')}</tbody></table></div></section></div>` : ''}
  ${coreCommands.length && canEdit ? `<section class="panel"><div class="panel-head"><h2>Core actions</h2>${badge(currentEnt().core ? 'Core available' : 'Core not entitled', currentEnt().core ? 'good' : 'warn')}</div><div class="table-scroll"><table><thead><tr><th>Action</th><th>Effect</th><th></th></tr></thead><tbody>${coreCommands.map((cmd) => { const preview = UI.corePreview && UI.corePreview.commandId === cmd.id && UI.corePreview.recordId === editing?.id ? UI.corePreview : null; return `<tr><td>${e(cmd.label)}</td><td class="secondary">${e(coreEffect(cmd))}</td><td>${editing ? `<button type="button" class="button" data-studio-core-preview="${e(cmd.id)}" data-studio-install="${e(installation.id)}" data-studio-entity="${e(entity.id)}" data-studio-record="${e(editing.id)}" ${currentEnt().core ? '' : 'disabled'}>Preview</button> <button type="button" class="button ${currentEnt().core ? 'primary' : ''}" data-studio-core="${e(cmd.id)}" data-studio-install="${e(installation.id)}" data-studio-entity="${e(entity.id)}" data-studio-record="${e(editing.id)}" ${currentEnt().core && preview ? '' : 'disabled'}>${currentEnt().core ? (preview ? 'Confirm and run' : 'Preview first') : 'Core not entitled'}</button>` : 'Save the record first'}</td></tr>${preview ? `<tr><td colspan="3"><div class="callout"><strong>${e(cmd.label)} preview</strong><div class="record-summary">${Object.entries(preview.totals || {}).map(([key, value]) => { const shown = typeof value === 'number' && !Number.isInteger(value) ? money(value) : String(value); return `<div><small>${e(key)}</small>${e(shown)}</div>`; }).join('') || '<div><small>Effect</small>No monetary total</div>'}</div>${preview.blockers?.length ? `<p role="alert">${e(preview.blockers.join(' '))}</p>` : '<p class="form-note">No blocking issue found. Running the command rechecks authority and period and stores the result against this record.</p>'}</div></td></tr>` : ''}`; }).join('')}</tbody></table></div><div class="table-footer">Core rechecks authority, period, approval, limits, valuation and reconciliation before the action completes.</div></section>` : ''}
  ${editing && documents.length ? `<section class="panel"><div class="panel-head"><h2>Documents</h2><span class="badge">${documents.length} format${documents.length === 1 ? '' : 's'}</span></div><div class="panel-body"><div class="related">${documents.map((doc) => `<button type="button" class="button" data-studio-document="${e(doc.id)}">Preview ${e(doc.name)}</button>`).join('')}</div>${UI.documentPreview && UI.documentPreview.recordId === editing.id ? `<div class="callout"><strong>${e(UI.documentPreview.name)} · ${e(UI.documentPreview.format)}</strong><div class="record-summary">${UI.documentPreview.rows.map(([label, value]) => `<div><small>${e(label)}</small>${e(value || '—')}</div>`).join('')}</div><div class="related"><button type="button" class="button primary" data-studio-document-print="${e(UI.documentPreview.docId)}">Print ${e(UI.documentPreview.name)}</button></div><p class="form-note">Application document only. No statutory reference or official verification is implied.</p></div>` : '<p class="form-note">Preview a configured document before printing. Print output uses the shared SAVEN document shell.</p>'}</div></section>` : ''}
  ${editing && integrations.length ? `<section class="panel"><div class="panel-head"><h2>Integration payload</h2><span class="badge">Prepared locally</span></div><div class="panel-body"><div class="related">${integrations.map((integration) => `<button type="button" class="button" data-studio-integration="${e(integration.id)}" data-studio-install="${e(installation.id)}" data-studio-record="${e(editing.id)}">Prepare ${e(integration.name)}</button>`).join('')}</div>${UI.integrationPreview && UI.integrationPreview.recordId === editing.id ? `<div class="table-scroll"><table><thead><tr><th>External property</th><th>Value</th></tr></thead><tbody>${Object.entries(UI.integrationPreview.payload).map(([key, value]) => `<tr><td class="mono">${e(key)}</td><td>${e(String(value))}</td></tr>`).join('')}</tbody></table></div><p class="form-note">${e(UI.integrationPreview.message)} The payload is retained in the application export log for an authorized connector.</p>` : '<p class="form-note">Prepare an inspectable outbound payload from the configured mapping. No external endpoint is contacted by this fixture.</p>'}</div></section>` : ''}
  ${editing && canBuild() ? `<div class="panel-body"><button type="button" class="text-button" data-studio-delete="${e(editing.id)}" data-studio-install="${e(installation.id)}" data-studio-entity="${e(entity.id)}">Remove record</button><p class="form-note">The record leaves ordinary registers but its identity and history are retained.</p></div>` : ''}`;
}

function relatedRecordsView(installation, app, entity, record) {
  const relationships = (entity.relationships || []).filter((r) => ['one-to-many', 'one-to-one'].includes(r.type));
  if (!relationships.length) return '';
  const singles = relationships.filter((r) => r.type === 'one-to-one').map((rel) => {
    const child = entityById(app, rel.toEntityId);
    if (!child) return '';
    const row = visibleRecordsFor(installation, app, child.id).find((r) => String(r.values[rel.field] || '') === record.id);
    const shown = child.fields.filter((f) => f.register).slice(0, 4);
    return `<section class="panel"><div class="panel-head"><h2>${e(rel.label || child.name)}</h2><div class="related">${badge(row ? 'Linked record' : 'Not linked')}${row ? routeButton({tab: 'applications', code: installation.id, screen: child.id, mode: row.id}, 'Open ' + child.name.toLowerCase()) : routeButton({tab: 'applications', code: installation.id, screen: child.id, form: 'new-child:' + rel.id, mode: record.id}, 'Add ' + child.name.toLowerCase())}</div></div><div class="panel-body">${row ? `<div class="record-summary"><div><small>Record</small>${e(recordLabel(app, child, row))}</div><div><small>State</small>${badge(row.state, statusKind(row.state))}</div>${shown.map((f) => `<div><small>${e(f.label)}</small>${cellValue(row, f, app, installation)}</div>`).join('')}</div>` : `<p class="form-note">No ${e(child.name.toLowerCase())} is linked yet. A one-to-one relationship permits one linked record; add it without leaving this ${e(entity.name.toLowerCase())}.</p>`}</div></section>`;
  }).join('');
  return singles + relationships.filter((r) => r.type === 'one-to-many').map((rel) => {
    const child = entityById(app, rel.toEntityId);
    if (!child) return '';
    const rows = visibleRecordsFor(installation, app, child.id).filter((r) => String(r.values[rel.field] || '') === record.id);
    const cols = child.fields.filter((f) => f.register).slice(0, 4);
    return `<section class="panel"><div class="panel-head"><h2>${e(rel.label || child.plural)}</h2><div class="related">${badge(rows.length + ' linked')}${routeButton({tab: 'applications', code: installation.id, screen: child.id, form: 'new-child:' + rel.id, mode: record.id}, 'Add ' + child.name.toLowerCase())}</div></div><div class="table-scroll"><table><thead><tr><th>Record</th>${cols.map((f) => `<th>${e(f.label)}</th>`).join('')}<th>State</th></tr></thead><tbody>${rows.map((row) => `<tr class="row-link" data-studio-nav="${e(nav({module: 'studio', tab: 'applications', code: installation.id, screen: child.id, mode: row.id}))}"><td>${e(recordLabel(app, child, row))}</td>${cols.map((f) => `<td>${cellValue(row, f, app, installation)}</td>`).join('')}<td>${badge(row.state, statusKind(row.state))}</td></tr>`).join('') || `<tr><td colspan="${cols.length + 2}">No linked ${e(child.plural.toLowerCase())} yet.</td></tr>`}</tbody></table></div><div class="table-footer">Child records are retained independently and reference this ${e(entity.name.toLowerCase())}; add or open them without leaving the application runtime.</div></section>`;
  }).join('');
}

function fieldInput(app, installation, field, record, preselect = '', values = null, locked = null) {
  const current = values || record?.values || {};
  const visible = fieldVisible(field, current);
  const condition = field.visibleWhen ? ` data-studio-cond data-studio-when-field="${e(field.visibleWhen.field)}" data-studio-when-value="${e(field.visibleWhen.value)}"` : '';
  const hidden = visible ? '' : ' hidden';
  const disabled = visible ? '' : ' disabled';
  const value = preselect || (record?.values?.[field.key] ?? field.defaultValue ?? '');
  const required = field.required && visible ? 'required' : '';
  const coreLocked = Boolean(locked?.has(field.key));
  const readOnly = field.readOnly || field.type === 'calculated' || coreLocked || (field.readOnlyIn || []).includes(record?.state) ? 'readonly' : '';
  const name = `field_${field.key}`;
  const help = coreLocked ? '<small class="secondary">Locked because this record has produced a Core transaction.</small>' : field.type === 'calculated' ? '<small class="secondary">Calculated automatically</small>' : field.help ? `<small class="secondary">${e(field.help)}</small>` : '';
  if (field.type === 'choice') return `<label${condition}${hidden}>${e(field.label)}${field.required ? ' *' : ''}<select name="${name}" ${required} ${disabled}>${field.options.map((o) => `<option ${String(value) === String(o) ? 'selected' : ''}>${e(o)}</option>`).join('')}</select>${help}</label>`;
  if (field.type === 'boolean') return `<label${condition}${hidden}>${e(field.label)}<select name="${name}" ${disabled}><option value="yes" ${value === 'yes' ? 'selected' : ''}>Yes</option><option value="no" ${value !== 'yes' ? 'selected' : ''}>No</option></select>${help}</label>`;
  if (field.type === 'reference') return `<label${condition}${hidden}>${e(field.label)}${field.required ? ' *' : ''}<select name="${name}" ${required} ${disabled}><option value="">Choose ${e(entityById(app, field.reference?.entityId)?.name || 'record')}</option>${referenceOptions(app, installation, field, value)}</select>${help}</label>`;
  if (field.type === 'attachment') return `<label${condition}${hidden}>${e(field.label)}<input name="${name}" value="${e(value)}" placeholder="Attachment reference" ${disabled}>${help}</label>`;
  return `<label${condition}${hidden}>${e(field.label)}${field.required ? ' *' : ''}<input name="${name}" type="${field.type === 'date' ? 'date' : field.type === 'datetime' ? 'datetime-local' : ['integer', 'decimal', 'currency'].includes(field.type) ? 'number' : 'text'}" step="${field.type === 'integer' ? '1' : '0.01'}" value="${e(value)}" ${required} ${readOnly} ${disabled}>${help}</label>`;
}

function coreEffect(cmd) {
  return COMMAND_BY_ID[cmd.command]?.summary || 'Canonical Core command.';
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
  const tabs = [['overview', 'Overview'], ['data', 'Data model'], ['forms', 'Forms'], ['registers', 'Registers'], ['workflows', 'Workflows'], ['permissions', 'Permissions'], ['validation', 'Validation'], ['documents', 'Documents'], ['reports', 'Reports'], ['automation', 'Automation'], ['integrations', 'Integrations'], ['core', 'Core commands'], ['publish', 'Publish']];
  return `<div class="panel-head"><div><div class="eyebrow">${e(app.ownerType === 'publisher' ? 'Publisher library' : currentBusiness().name)} · ${e(app.id)}</div><h1>${e(app.name)}</h1><p>${e(app.description)}</p></div><div class="related">${appBadge(app)}${badge(validation.ok ? 'Definition valid' : validation.errors.length + ' errors', validation.ok ? 'good' : 'warn')}${routeButton({tab: 'builder'}, 'All applications')}${app.status === 'published' ? routeButton({tab: 'catalogue', code: app.id}, 'Preview catalogue') : ''}</div></div>
  <div class="tabs" role="tablist">${tabs.map(([id, label]) => `<button role="tab" aria-selected="${formName === id}" data-studio-nav="${e(nav({module: 'studio', tab: 'builder', code: app.id, form: id}))}">${label}</button>`).join('')}</div>
  ${formName === 'overview' ? builderOverview(app, validation) : formName === 'data' ? builderData(app, route) : formName === 'forms' ? builderForms(app, route) : formName === 'registers' ? builderRegisters(app, route) : formName === 'workflows' ? builderWorkflows(app, route) : formName === 'permissions' ? builderPermissions(app) : formName === 'validation' ? builderValidation(app) : formName === 'documents' ? builderDocuments(app, route) : formName === 'reports' ? builderReports(app) : formName === 'automation' ? builderAutomation(app) : formName === 'integrations' ? builderIntegrations(app) : formName === 'core' ? builderCore(app) : builderPublish(app, validation)}`;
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
  <section class="panel"><div class="panel-head"><h2>${entity ? 'Fields · ' + e(entity.name) : 'Choose an entity'}</h2>${entity ? badge(entity.id, '') : ''}</div>${entity ? `<div class="table-scroll"><table><thead><tr><th>Field</th><th>Type</th><th>Required</th><th>Reference</th><th>Formula</th></tr></thead><tbody>${entity.fields.map((f) => `<tr><td><strong>${e(f.label)}</strong><small class="secondary mono">${e(f.key)}</small></td><td>${e(f.type)}</td><td>${f.required ? 'Yes' : 'No'}</td><td>${e(f.reference?.entityId || '—')}</td><td class="mono">${e(f.formula || '—')}</td></tr>`).join('')}</tbody></table></div><form class="panel-body form-grid" data-studio-field-form="${e(app.id)}" data-studio-entity="${e(entity.id)}"><label>Field label<input name="label" required maxlength="40"></label><label>Key<input name="key" maxlength="30"></label><label>Type<select name="type">${FIELD_TYPES.map((t) => `<option>${t}</option>`).join('')}</select></label><label>Required<select name="required"><option value="no">Optional</option><option value="yes">Required</option></select></label><label>Choice options<input name="options" placeholder="Open, Closed"></label><label>Reference entity<select name="reference"><option value="">None</option>${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label>Formula<input name="formula" placeholder="qty * rate"></label><label>Show when<input name="condition" placeholder="status=Rejected"><small class="secondary">Optional field=value condition.</small></label><label>Read-only states<input name="readOnlyIn" placeholder="Approved, Issued"><small class="secondary">Comma-separated workflow states.</small></label><label>Display format<select name="format"><option value="">Default</option><option value="currency">Currency</option><option value="decimal">Decimal</option></select></label><div class="related"><button class="button primary">Add field</button></div><p class="form-note wide">Stable field keys are stored on records. Labels may change without changing stored values. A conditional field is hidden and not validated until its condition matches.</p></form>` : '<div class="panel-body"><p class="form-note">Choose an entity to inspect its fields.</p></div>'}</section></div>${relationshipPanel}`;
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
  <div class="two-column"><section class="panel"><div class="panel-head"><h2>${wf ? e(wf.name) : 'Workflow'}</h2></div><div class="panel-body">${wf ? `<div class="pipeline">${wf.states.map((s) => `<span class="${s === wf.initial ? 'current' : ''}">${e(s)}</span>`).join('')}</div><div class="table-scroll"><table><thead><tr><th>Transition</th><th>From</th><th>To</th><th>Authority</th><th>Required</th></tr></thead><tbody>${wf.transitions.map((t) => `<tr><td>${e(t.label)}</td><td>${e(t.from)}</td><td>${e(t.to)}</td><td>${e(t.permission)}</td><td>${e((t.requires || []).join(', ') || '—')}</td></tr>`).join('')}</tbody></table></div><form class="panel-body form-grid" data-studio-workflow-form="${e(app.id)}" data-studio-entity="${e(entity.id)}"><label>Transition label<input name="label" required maxlength="40"></label><label>From<select name="from">${wf.states.map((s) => `<option>${e(s)}</option>`).join('')}</select></label><label>To<select name="to">${wf.states.map((s) => `<option>${e(s)}</option>`).join('')}</select></label><label>Authority<select name="permission"><option value="submit">Submit</option><option value="approve">Approve</option></select></label><label>Required fields<input name="requires" placeholder="status, approvedOn"></label><label>Notification<input name="notification" maxlength="80" placeholder="Guardian notified"></label><div class="related"><button class="button">Add transition</button></div></form>` : `<form class="panel-body form-grid" data-studio-new-workflow="${e(app.id)}" data-studio-entity="${e(entity.id)}"><label>Workflow name<input name="name" maxlength="60" placeholder="${e(entity.name)} lifecycle"></label><label>States<input name="states" required placeholder="Draft, Approved, Issued, Completed, Cancelled"></label><label>Initial state<input name="initial" placeholder="Draft"></label><div class="related"><button class="button primary">Create workflow</button></div><p class="form-note wide">Define the business states once. Transitions and field availability are then configured against those states.</p></form>`}<p class="form-note">Workflow transitions are declarative and permission-checked. Arbitrary code execution is not part of the MVP.</p></div></section>
  <section class="panel"><div class="panel-head"><h2>Notifications</h2></div><div class="panel-body"><ul class="task-list">${wf ? wf.transitions.filter((t) => t.notification).map((t) => `<li><span>${e(t.label)} → ${e(t.notification)}</span>${badge('Recorded', 'good')}</li>`).join('') || '<li><span>No notification configured.</span></li>' : ''}</ul><p class="form-note">Notifications are retained as application events. External delivery requires an authorized communication channel.</p></div></section></div>`;
}

function builderPermissions(app) {
  return `${panel('Application roles', `<div class="table-scroll"><table><thead><tr><th>Role</th><th>Entities</th><th>Actions</th><th>Record scope</th></tr></thead><tbody>${(app.permissions || []).map((p) => `<tr><td>${e(p.role)}</td><td>${e(p.entities.map((id) => entityName(app, id)).join(', '))}</td><td>${e(p.actions.join(', '))}</td><td>${e(p.scope === 'own' ? 'Own records' : 'All records')}</td></tr>`).join('') || '<tr><td colspan="4">No role configured.</td></tr>'}</tbody></table></div><form class="panel-body form-grid" data-studio-permission-form="${e(app.id)}"><label>Role name<input name="role" required maxlength="40"></label><label>Entity<select name="entity">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label class="wide">Actions<input name="actions" value="view, create, edit, submit" placeholder="view, create, edit, submit, approve"></label><label>Record scope<select name="scope"><option value="all">All records</option><option value="own">Own records only</option></select><small class="secondary">Record ownership is stamped on creation.</small></label><div class="related"><button class="button primary">Add role grant</button></div></form>`, `<span class="badge">${(app.permissions || []).length} roles</span>`)}
  ${panel('Authority boundary', '<div class="panel-body"><p>Application roles grant only application-record actions. Platform operators, Studio publishers, business administrators, Core financial users and external participants remain separate authorities. An application role never grants Core accounting access or another business\'s records.</p></div>')}`;
}

function builderReports(app) {
  return `${panel('Operational reports', `<div class="table-scroll"><table><thead><tr><th>Report</th><th>Entity</th><th>Columns</th></tr></thead><tbody>${(app.reports || []).map((report) => `<tr><td>${e(report.name)}</td><td>${e(entityName(app, report.entityId))}</td><td class="secondary">${e((report.columns || []).map((column) => column.label).join(', '))}</td></tr>`).join('') || '<tr><td colspan="3">No operational report configured.</td></tr>'}</tbody></table></div><form class="panel-body form-grid" data-studio-report-form="${e(app.id)}"><label>Report name<input name="name" required maxlength="60" placeholder="Fee billing and collection"></label><label>Entity<select name="entity">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label class="wide">Columns<input name="fields" placeholder="dueDate, amount, concession, net"><small class="secondary">Comma-separated field keys. Totals are shown for numeric and currency fields.</small></label><div class="related"><button class="button primary">Add report</button></div><p class="form-note wide">Reports read application-owned records and respect the current role's entity access. Related-record aggregates and variance columns remain inspectable in the shared report runtime.</p></form>`, `<span class="badge">${(app.reports || []).length} reports</span>`)}`;
}

function builderAutomation(app) {
  return `${panel('Scheduled and event-driven actions', `<div class="table-scroll"><table><thead><tr><th>Name</th><th>Entity</th><th>Trigger</th><th>Date / timing</th><th>Execution</th></tr></thead><tbody>${(app.automations || []).map((rule) => `<tr><td>${e(rule.name)}</td><td>${e(entityName(app, rule.entityId))}</td><td>${e(rule.trigger)}</td><td>${rule.trigger === 'schedule' ? `${e(rule.field)} ${Number(rule.offsetDays) >= 0 ? '+' : ''}${Number(rule.offsetDays)} day(s)` : 'On record event'}</td><td>${e(rule.action === 'integration' ? 'Queue integration payload' : 'Create application notification')} · ${e(rule.message || rule.name)}</td></tr>`).join('') || '<tr><td colspan="5">No automation configured. Applications operate manually.</td></tr>'}</tbody></table></div><form class="panel-body form-grid" data-studio-automation-form="${e(app.id)}"><label>Name<input name="name" required maxlength="60" placeholder="Remind guardian before due date"></label><label>Entity<select name="entity">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label>Trigger<select name="trigger"><option value="schedule">Scheduled from a date field</option><option value="create">Record created</option><option value="transition">Workflow transition</option></select></label><label>Date field<input name="field" placeholder="dueDate"><small class="secondary">Required for a scheduled action.</small></label><label>Offset days<input name="offsetDays" type="number" value="0"></label><label>Action<select name="action"><option value="notification">Create application notification</option><option value="integration">Queue integration payload</option></select></label><label class="wide">Recorded message<input name="message" maxlength="120" placeholder="Fee reminder prepared"></label><div class="related"><button class="button primary">Add automation</button></div><p class="form-note wide">Scheduled actions are evaluated against the business date. Event actions run when a record is created or a workflow transition completes. Execution is idempotent, retained in the application event log and does not send an external message.</p></form>`, `<span class="badge">${(app.automations || []).length} automations</span>`)}
  ${panel('Event delivery boundary', '<div class="panel-body"><p>Automation records a durable application event for an authorized connector or notification adapter. The browser fixture does not contact an external provider; production delivery must retain provider acceptance, retry, cancellation and failure evidence.</p></div>')}`;
}

function builderIntegrations(app) {
  return `${panel('External integration mappings', `<div class="table-scroll"><table><thead><tr><th>Mapping</th><th>Entity</th><th>Direction</th><th>Target</th><th>Fields</th></tr></thead><tbody>${(app.integrations || []).map((integration) => `<tr><td>${e(integration.name)}</td><td>${e(entityName(app, integration.entityId))}</td><td>${e(integration.direction)}</td><td>${e(integration.target)}</td><td class="secondary">${e(Object.entries(integration.fields).map(([external, key]) => `${external} ← ${key}`).join(' · '))}</td></tr>`).join('') || '<tr><td colspan="5">No external mapping configured. The application operates entirely on its own records.</td></tr>'}</tbody></table></div><form class="panel-body form-grid" data-studio-integration-form="${e(app.id)}" data-studio-app-integrations="${(app.integrations || []).length}"><label>Mapping name<input name="name" required maxlength="60" placeholder="Accounts system export"></label><label>Entity<select name="entity">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label>Target name<input name="target" maxlength="60" placeholder="Authorized connector"></label><label class="wide">Field mapping<textarea name="fields" rows="3" placeholder="student_name: name, outstanding: balance"></textarea><small class="secondary">Comma-separated external property : application field key.</small></label><div class="related"><button class="button primary">Add mapping</button></div><p class="form-note wide">A mapping prepares an inspectable payload from authorized application records. No endpoint, credential or external connection is configured by this frontend fixture. The backend must own authentication, delivery, retry and reconciliation.</p></form>`, `<span class="badge">${(app.integrations || []).length} mappings</span>`)}`;
}

function builderValidation(app) {
  return `${panel('Application validations', `<div class="table-scroll"><table><thead><tr><th>Rule</th><th>Entity</th><th>Field</th><th>Type</th><th>Message</th></tr></thead><tbody>${(app.validations || []).map((v) => `<tr><td class="mono">${e(v.id)}</td><td>${e(entityName(app, v.entityId))}</td><td>${e(v.field)}</td><td>${e(v.type)}</td><td>${e(v.message)}</td></tr>`).join('') || '<tr><td colspan="5">No validation rule.</td></tr>'}</tbody></table></div><form class="panel-body form-grid" data-studio-validation-form="${e(app.id)}"><label>Entity<select name="entity">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label>Field key<input name="field" required></label><label>Rule<select name="type"><option value="min">Minimum</option><option value="max">Maximum</option><option value="unique">Unique</option></select></label><label>Value<input name="value"></label><label class="wide">Message<input name="message" required maxlength="100"></label><div class="related"><button class="button primary">Add rule</button></div></form>`, `<span class="badge">${(app.validations || []).length} rules</span>`)}
  <div class="callout"><strong>Core cannot be weakened by an application rule.</strong> Application validations add operational constraints; they do not replace Core authorization, period, tax, approval, valuation or reconciliation rules.</div>`;
}

function builderDocuments(app, route) {
  return panel('Application documents', `<div class="table-scroll"><table><thead><tr><th>Document</th><th>Entity</th><th>Format</th><th>Visible fields</th></tr></thead><tbody>${(app.documents || []).map((doc) => `<tr><td>${e(doc.name)}</td><td>${e(entityName(app, doc.entityId))}</td><td>${e(doc.format)}</td><td class="secondary">${e((doc.fields || []).join(', ') || '—')}</td></tr>`).join('') || '<tr><td colspan="4">No document format.</td></tr>'}</tbody></table></div><form class="panel-body form-grid" data-studio-document-form="${e(app.id)}"><label>Entity<select name="entity">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label>Document name<input name="name" required maxlength="60" placeholder="Fee bill"></label><label>Format<select name="format"><option>A4</option><option>A5</option><option>80 mm</option></select></label><label>Visible fields<input name="fields" placeholder="name, total, dueDate"></label><div class="related"><button class="button primary">Add document</button></div><p class="form-note wide">Documents use the shared SAVEN print shell. Official statutory references and QR codes appear only after a real authority acknowledgement.</p></form>`, `<span class="badge">${(app.documents || []).length} formats</span>`);
}

function mappingSummary(mapping = {}) {
  const keys = Object.keys(mapping || {});
  return keys.length ? `${keys.length} mapped field${keys.length === 1 ? '' : 's'}: ${keys.join(', ')}` : 'No mapping';
}

function commandSchemaHtml(commandId) {
  const definition = COMMAND_BY_ID[commandId];
  if (!definition) return '<p class="form-note">Choose a canonical command.</p>';
  return `<div class="table-scroll"><table><thead><tr><th>Payload field</th><th>Type</th><th>Required</th><th>Default</th></tr></thead><tbody>${Object.entries(definition.payload).map(([key, spec]) => `<tr><td class="mono">${e(key)}</td><td>${e(spec.type)}</td><td>${spec.required ? 'Yes' : 'Optional'}</td><td>${spec.default !== undefined ? e(String(spec.default)) : '—'}</td></tr>`).join('')}</tbody></table></div><p class="form-note">${e(definition.summary)}</p>`;
}

function commandMappingTemplate(commandId, entity) {
  const definition = COMMAND_BY_ID[commandId];
  if (!definition || !entity) return {};
  const template = {};
  for (const [key, spec] of Object.entries(definition.payload)) {
    if (key === 'lines' || key === 'allocations') {
      const relationship = (entity.relationships || []).find((r) => r.type === 'one-to-many');
      template[key] = relationship ? {child: {relationship: relationship.id, fields: {item: 'item', qty: 'qty', price: 'price', tax: 'tax'}}} : [{item: {field: ''}, qty: {literal: 1}, price: {field: ''}, tax: {literal: 0}}];
      continue;
    }
    if (key === 'date') { template[key] = {today: true}; continue; }
    if (entity.fields.some((f) => f.key === key)) { template[key] = {field: key}; continue; }
    if (spec.type === 'party' || spec.type === 'customer' || spec.type === 'supplier') {
      const reference = entity.fields.find((f) => f.type === 'reference');
      template[key] = reference ? {reference: reference.key, property: 'name'} : {field: ''};
      continue;
    }
    if (spec.default !== undefined) { template[key] = {literal: spec.default}; continue; }
    template[key] = {field: ''};
  }
  return template;
}

function builderCore(app) {
  const first = COMMAND_DEFINITIONS[0]?.id || '';
  return `${panel('Canonical Core commands', `<div class="table-scroll"><table><thead><tr><th>Action</th><th>Command</th><th>Entity</th><th>Mapping</th><th>Result field</th></tr></thead><tbody>${(app.coreCommands || []).map((cmd) => `<tr><td>${e(cmd.label)}</td><td class="mono">${e(cmd.command)}</td><td>${e(entityName(app, cmd.entityId))}</td><td class="secondary">${e(mappingSummary(cmd.mapping))}</td><td class="mono">${e(cmd.outputField || '—')}</td></tr>`).join('') || '<tr><td colspan="5">No Core command. The application remains standalone.</td></tr>'}</tbody></table></div><form class="panel-body form-grid" data-studio-command-form="${e(app.id)}"><label>Action label<input name="label" required maxlength="60" placeholder="Create sales invoice"></label><label>Canonical command<select name="command">${COMMAND_DEFINITIONS.map((definition) => `<option value="${e(definition.id)}">${e(definition.id)}</option>`).join('')}</select></label><label>Source entity<select name="entity">${app.entities.map((x) => `<option value="${e(x.id)}">${e(x.name)}</option>`).join('')}</select></label><label>Result field<input name="outputField" maxlength="40" placeholder="coreInvoice"></label><label class="wide">Typed mapping (JSON)<textarea name="mapping" rows="7" placeholder='{"party":{"reference":"client","property":"name"}}'></textarea><small class="secondary">Each payload field maps from an entity field, a literal, today's business date, a referenced record property or a child-record relationship. The payload schema below is authoritative.</small></label><div class="wide" data-command-schema>${commandSchemaHtml(first)}</div><div class="related"><button type="button" class="button" data-command-template>Generate mapping template</button><button class="button primary">Add Core command</button></div></form><div class="panel-body"><p class="form-note">A Studio command submits a typed payload to the canonical Core service. It never posts journals, alters balances or calculates authoritative accounting values itself. The Core service rechecks entitlement, permission, period, limits, references, approval, valuation and idempotency.</p></div>`, `<span class="badge">${(app.coreCommands || []).length} mappings</span>`)}
  ${panel('Standalone operation', '<div class="panel-body"><p>Applications without Core commands operate entirely on application-owned records. Activating Core later adds authorized references and commands without deleting application data or requiring a manually configured external connector.</p></div>')}`;
}

function builderPublish(app, validation) {
  const releases = STUDIO_RELEASES.filter((r) => r.appId === app.id).slice().reverse();
  const grants = STUDIO_GRANTS.filter((g) => g.appId === app.id);
  return `<div class="two-column"><section class="panel"><div class="panel-head"><h2>Release readiness</h2>${badge(validation.ok ? 'Valid' : 'Errors', validation.ok ? 'good' : 'warn')}</div><div class="panel-body"><ul class="task-list"><li><span>Definition identities and references</span>${badge(validation.ok ? 'Pass' : 'Blocked', validation.ok ? 'good' : 'warn')}</li><li><span>Form, register and workflow configuration</span>${badge(app.forms.length && app.registers.length ? 'Pass' : 'Incomplete', app.forms.length && app.registers.length ? 'good' : 'warn')}</li><li><span>No customer records in the definition</span>${badge('Confirmed', 'good')}</li><li><span>Runtime preview inspected</span>${badge('Required before publication', '')}</li></ul>${validation.errors.length ? `<div class="callout"><strong>Resolve before release</strong><ul>${validation.errors.map((x) => `<li>${e(x)}</li>`).join('')}</ul></div>` : ''}</div></section>
  <section class="panel"><div class="panel-head"><h2>Publish</h2><span class="badge">${canPublish() ? 'Publisher authority' : 'Read-only'}</span></div><form class="panel-body form-grid" data-studio-publish-form="${e(app.id)}" data-studio-release-integrations="${(latestRelease(app.id)?.definition?.integrations || []).length}" data-studio-app-integrations="${(app.integrations || []).length}"><label>Visibility<select name="visibility"><option value="official">Official catalogue</option><option value="private">Private publisher library</option><option value="customer">Customer-owned / selected sharing</option></select></label><label class="wide">Release notes<input name="notes" maxlength="120" value="Release ${app.version + 1}"></label><div class="related"><button class="button primary" ${canPublish() && validation.ok ? '' : 'disabled'}>Publish new version</button></div><p class="form-note wide">Publishing increments the definition version. Installed customers remain on their current version until an authorized upgrade; customer records and configuration are never overwritten.</p></form></section></div>
  ${panel('Distribution', `<div class="table-scroll"><table><thead><tr><th>Release</th><th>Version</th><th>At</th><th>Publisher</th><th>Checksum</th><th>Notes</th></tr></thead><tbody>${releases.map((r) => `<tr><td class="mono">${e(r.id)}</td><td class="numeric">v${r.version}</td><td>${e(r.at)}</td><td>${e(r.publisher)}</td><td class="mono">${e(r.checksum || '—')}</td><td>${e(r.notes)}</td></tr>`).join('') || '<tr><td colspan="6">No release.</td></tr>'}</tbody></table></div><div class="panel-body"><p class="form-note">Published releases are immutable definition snapshots. A new development edit does not change an installed customer until an authorized upgrade selects a retained release.</p></div>`)}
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
    ${panel('Release history', `<div class="table-scroll"><table><thead><tr><th>Version</th><th>At</th><th>Status</th><th>Checksum</th><th>Summary</th></tr></thead><tbody>${STUDIO_RELEASES.filter((r) => r.appId === detail.id).slice().reverse().map((r) => `<tr><td class="numeric">v${r.version}</td><td>${e(r.at)}</td><td>${badge(r.status, statusKind(r.status))}</td><td class="mono">${e(r.checksum || '—')}</td><td>${e(r.notes)}</td></tr>`).join('') || '<tr><td colspan="5">No published release.</td></tr>'}</tbody></table></div>`)}`;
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
    ${proposal.findings?.length ? `<div class="section-title">Review findings</div><ul class="contract-list">${proposal.findings.map((finding) => `<li>${e(finding)}</li>`).join('')}</ul>` : ''}
    ${proposal.extensions?.length ? `<div class="section-title">Proposed changes</div><div class="table-scroll"><table><thead><tr><th>Entity</th><th>Field</th><th>Type</th><th>Options</th></tr></thead><tbody>${proposal.extensions.map((x) => `<tr><td>${e(x.entityKey)}</td><td>${e(x.label)}</td><td>${e(x.type)}</td><td class="secondary">${e((x.options || []).join(', ') || '—')}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${proposal.definition ? `<div class="stats">${stat('Entities', String(proposal.definition.entities.length), 'Proposed records')}${stat('Fields', String(proposal.definition.entities.reduce((n, e) => n + e.fields.length, 0)), 'Typed fields')}${stat('Workflows', String(proposal.definition.workflows.length), 'Governed states')}${stat('Valid', proposal.validation?.ok ? 'Yes' : 'Review', 'Schema validation')}</div><div class="section-title">Proposed entities</div><div class="table-scroll"><table><thead><tr><th>Entity</th><th>Fields</th><th>Relationship</th></tr></thead><tbody>${proposal.definition.entities.map((entity) => `<tr><td>${e(entity.name)}</td><td>${e(entity.fields.map((f) => f.label).join(', '))}</td><td>${e(entity.relationships.map((r) => r.type).join(', ') || '—')}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="section-title" style="margin-top:20px">Test scenarios</div><ul class="task-list">${(proposal.tests || []).map((t) => `<li><span>${e(t)}</span>${badge('Retained', 'good')}</li>`).join('')}</ul>
    <div class="related"><button type="button" class="button primary" data-studio-ai-apply="${e(proposal.id)}" ${proposal.status === 'applied' || (proposal.mode === 'new' && !proposal.definition) ? 'disabled' : ''}>${proposal.status === 'applied' ? 'Applied' : proposal.mode === 'review' ? 'Open reviewed application' : proposal.mode === 'extend' ? 'Apply changes to draft' : 'Create editable draft'}</button>${app ? routeButton({tab: 'builder', code: app.id}, 'Open existing builder', '', 'button') : ''}<button type="button" class="button" data-studio-nav="${e(nav({module: 'studio', tab: 'ai'}))}">New request</button></div>
    <p class="form-note">${proposal.mode === 'review' ? 'The review identifies structural gaps; it does not change the definition. Applying opens the existing application for correction and publication preparation.' : proposal.mode === 'reuse' ? 'Applying the reuse proposal opens the existing definition for configuration; it does not clone customer records.' : proposal.mode === 'extend' ? 'Applying adds the proposed fields and workflow changes to the existing draft. Nothing is published or installed automatically.' : 'Applying creates a new private draft owned by this business. Nothing is published or installed automatically.'}</p>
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
  ${panel('Upgrade and retention', `<div class="table-scroll"><table><thead><tr><th>Application</th><th>Installed</th><th>Available</th><th>Preview</th><th></th></tr></thead><tbody>${appsForBusiness().map(({installation, app}) => { const available = latestRelease(app.id); const availableVersion = available?.version || installation.appVersion; return `<tr><td>${e(app.name)}</td><td class="numeric">v${installation.appVersion}</td><td class="numeric">v${availableVersion}</td><td>${badge(installation.appVersion === availableVersion ? 'Current release' : 'Upgrade available', installation.appVersion === availableVersion ? 'good' : 'warn')}</td><td>${canBuild() && installation.appVersion !== availableVersion ? `<button class="button" data-studio-upgrade="${e(installation.id)}">Preview upgrade</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div><div class="panel-body"><p class="form-note">Upgrades retain records and business configuration. Disable or uninstall stops active access and jobs but does not delete posted Core records or required audit evidence.</p></div>`)}
  ${UI.upgrade ? (() => { const installation = installationById(UI.upgrade.id); if (!installation) return ''; const preview = upgradePreview(installation, UI.upgrade.version, UI.upgrade.migration || {}); return panel('Release migration preview', `<div class="two-column"><div class="panel-body"><div class="record-summary"><div><small>Application</small>${e(preview.app?.name || '')}</div><div><small>Installed</small>v${preview.current}</div><div><small>Target</small>v${preview.target}</div><div><small>Checksum</small><span class="mono">${e(preview.targetRelease?.checksum || '—')}</span></div></div><div class="section-title">Changes</div><ul class="task-list">${(preview.changes || []).map((change) => `<li><span>${e(change)}</span></li>`).join('')}</ul></div><div class="panel-body"><div class="section-title">Migration requirements</div>${preview.blockers?.length ? `<ul class="contract-list">${preview.blockers.map((blocker) => `<li>${e(blocker)}</li>`).join('')}</ul>` : '<p class="form-note">No integrity blocker was found. Existing records and configuration can be upgraded.</p>'}<label>Migration mapping (JSON)<textarea rows="5" data-studio-migration placeholder='{"defaults":{"ENT-....field":"value"},"values":{},"states":{}}'>${e(JSON.stringify(UI.upgrade.migration || {}, null, 2))}</textarea><small class="secondary">Optional defaults, value mappings and workflow-state mappings. Invalid mappings are refused before activation.</small></label><div class="related"><button type="button" class="button primary" data-studio-upgrade-apply="${e(installation.id)}" data-studio-upgrade-version="${e(preview.target)}">Apply validated upgrade</button><button type="button" class="button" data-studio-upgrade-cancel>Cancel</button></div></div></div>`, preview.blockers?.length ? `<span class="badge warn">${preview.blockers.length} blockers</span>` : badge('Ready', 'good')); })() : ''}`;
}

/* -------------------------------------------------------------------- bind */
function studioDocumentHtml(installation, app, entity, doc, record) {
  const rows = (doc.fields || []).map((key) => { const field = fieldByKey(entity, key); return `<tr><th>${e(field?.label || key)}</th><td>${e(String(record.values[key] ?? ''))}</td></tr>`; }).join('');
  return `<article class="print-document"><header><div><small>${e(installation.businessName)}</small><h1>${e(doc.name)}</h1></div><div><small>Application</small>${e(app.name)}</div></header><table class="print-lines"><tbody>${rows}</tbody></table><footer><span>Application document · not a statutory document</span><span>${e(record.values[entity.labelField] || record.id)} · printed ${new Date().toISOString().slice(0, 10)}</span></footer></article>`;
}

export function bind(render, notify, navigate, route = {}, ctx = {}) {
  const go = (next) => navigate({module: 'studio', ...next});
  document.querySelectorAll('[data-studio-nav]').forEach((b) => b.addEventListener('click', () => {
    const params = new URLSearchParams(b.dataset.studioNav);
    navigate(Object.fromEntries(params.entries()));
  }));
  document.querySelectorAll('[data-studio-q]').forEach((input) => input.addEventListener('input', () => { UI.q = input.value; clearTimeout(input._t); input._t = setTimeout(render, 180); }));
  document.querySelector('[data-studio-reset]')?.addEventListener('click', () => { UI.q = ''; UI.page = 1; UI.filters = {}; render(); });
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
    const [conditionField, conditionValue] = String(v.condition || '').split('=').map((x) => x.trim());
    const result = addField(app, form.dataset.studioEntity, {key: v.key, label: v.label, type: v.type, required: v.required === 'yes', options: v.options, referenceEntityId: v.reference, formula: v.formula, visibleWhen: conditionField && conditionValue !== undefined ? {field: conditionField, value: conditionValue} : null, readOnlyIn: v.readOnlyIn, format: v.format});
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
  const commandForm = document.querySelector('[data-studio-command-form]');
  commandForm?.querySelector('[name="command"]')?.addEventListener('change', (ev) => {
    const schema = commandForm.querySelector('[data-command-schema]');
    if (schema) schema.innerHTML = commandSchemaHtml(ev.target.value);
  });
  commandForm?.querySelector('[data-command-template]')?.addEventListener('click', () => {
    const app = appById(commandForm.dataset.studioCommandForm);
    const entity = entityById(app, commandForm.querySelector('[name="entity"]').value);
    const template = commandMappingTemplate(commandForm.querySelector('[name="command"]').value, entity);
    commandForm.querySelector('[name="mapping"]').value = JSON.stringify(template, null, 2);
  });
  commandForm?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioCommandForm);
    const v = Object.fromEntries(new FormData(form));
    let mapping;
    try { mapping = JSON.parse(String(v.mapping || '{}')); } catch (error) { notify(`Mapping is not valid JSON: ${error.message}`); return; }
    const result = addCoreCommand(app, {label: v.label, command: v.command, entityId: v.entity, mapping, outputField: v.outputField || ''});
    if (!result.ok) { notify(result.reason); return; }
    notify('Core command mapped with validated payload fields.');
    render();
  });
  document.querySelector('[data-studio-new-workflow]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioNewWorkflow);
    const v = Object.fromEntries(new FormData(form));
    const result = addWorkflow(app, {entityId: form.dataset.studioEntity, name: v.name, states: v.states, initial: v.initial});
    if (!result.ok) { notify(result.reason); return; }
    notify('Application workflow created.');
    render();
  });
  document.querySelector('[data-studio-workflow-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioWorkflowForm);
    const wf = workflowForEntity(app, form.dataset.studioEntity);
    if (!wf) return;
    const v = Object.fromEntries(new FormData(form));
    const result = addWorkflowTransition(app, {workflowId: wf.id, from: v.from, to: v.to, label: v.label, permission: v.permission, requires: v.requires, notification: v.notification});
    if (!result.ok) { notify(result.reason); return; }
    notify('Workflow transition added.');
    render();
  });
  document.querySelector('[data-studio-report-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.reportValidity()) return;
    const app = appById(form.dataset.studioReportForm);
    const v = Object.fromEntries(new FormData(form));
    const result = addReport(app, {name: v.name, entityId: v.entity, fields: v.fields});
    if (!result.ok) { notify(result.reason); return; }
    notify('Application report added.');
    render();
  });
  document.querySelector('[data-studio-automation-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.reportValidity()) return;
    const app = appById(form.dataset.studioAutomationForm);
    const v = Object.fromEntries(new FormData(form));
    const result = addAutomation(app, {name: v.name, entityId: v.entity, trigger: v.trigger, field: v.field, offsetDays: Number(v.offsetDays) || 0, action: v.action, message: v.message});
    if (!result.ok) { notify(result.reason); return; }
    notify('Application automation added.');
    render();
  });
  document.querySelector('[data-studio-integration-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.reportValidity()) return;
    const app = appById(form.dataset.studioIntegrationForm);
    const v = Object.fromEntries(new FormData(form));
    const result = addIntegration(app, {name: v.name, entityId: v.entity, target: v.target, fields: v.fields});
    if (!result.ok) { notify(result.reason); return; }
    notify('External mapping added.');
    render();
  });
  document.querySelector('[data-studio-permission-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const app = appById(form.dataset.studioPermissionForm);
    const v = Object.fromEntries(new FormData(form));
    const result = addPermissionGrant(app, {role: v.role, entityId: v.entity, actions: v.actions, scope: v.scope === 'own' ? 'own' : 'all'});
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
  const recordForm = document.querySelector('[data-studio-record-form]');
  if (recordForm) {
    const applyConditions = () => {
      recordForm.querySelectorAll('[data-studio-cond]').forEach((label) => {
        const source = recordForm.querySelector(`[name="field_${label.dataset.studioWhenField}"]`);
        const input = label.querySelector('input, select, textarea');
        const visible = !source || String(source.value) === String(label.dataset.studioWhenValue);
        label.hidden = !visible;
        if (input) input.disabled = !visible;
      });
    };
    recordForm.addEventListener('change', applyConditions);
    recordForm.addEventListener('input', applyConditions);
    applyConditions();
  }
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
      if (input && !input.disabled) values[field.key] = input.value;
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
  document.querySelectorAll('[data-studio-core-preview]').forEach((b) => b.addEventListener('click', () => {
    const installation = currentInstallation(b.dataset.studioInstall);
    const app = appForInstallation(installation);
    const entity = entityById(app, b.dataset.studioEntity);
    const record = recordsFor(installation, entity.id).find((r) => r.id === b.dataset.studioRecord);
    const command = (app.coreCommands || []).find((c) => c.id === b.dataset.studioCorePreview);
    if (!record || !command) return;
    const preview = previewCoreCommand(command, record, app, installation, ctx);
    if (!preview.ok) { notify(preview.reason || 'Preview blocked.'); }
    UI.corePreview = {commandId: command.id, recordId: record.id, totals: preview.totals || {}, blockers: preview.blockers || [], version: preview.previewVersion || ''};
    render();
  }));
  document.querySelectorAll('[data-studio-core]').forEach((b) => b.addEventListener('click', () => {
    const installation = currentInstallation(b.dataset.studioInstall);
    const app = appForInstallation(installation);
    const entity = entityById(app, b.dataset.studioEntity);
    const record = recordsFor(installation, entity.id).find((r) => r.id === b.dataset.studioRecord);
    const command = (app.coreCommands || []).find((c) => c.id === b.dataset.studioCore);
    if (!currentEnt().core) { notify('Core is not entitled for this business. The application remains standalone.'); return; }
    if (!record || !command) return;
    const reviewed = UI.corePreview && UI.corePreview.commandId === command.id && UI.corePreview.recordId === record.id ? UI.corePreview : null;
    if (!reviewed?.version) { notify('Preview this command and review the actual effect before executing it.'); return; }
    try {
      const result = runCoreCommand(command, record, app, installation, ctx, reviewed.version);
      if (!result.ok) { notify(result.reason); return; }
      UI.corePreview = null;
      notify(result.message);
      if (result.route) navigate(result.route); else render();
    } catch (error) {
      notify(`Core command failed: ${error.message}`);
    }
  }));
  document.querySelector('[data-studio-role-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const installation = currentInstallation(form.dataset.studioRoleForm);
    const app = appForInstallation(installation);
    const v = Object.fromEntries(new FormData(form));
    const result = assignAppRole(installation, app, v.identity, v.role);
    if (!result.ok) { notify(result.reason); return; }
    notify('Application role assigned.');
    render();
  });
  document.querySelectorAll('[data-studio-run-automations]').forEach((b) => b.addEventListener('click', () => {
    const installation = currentInstallation(b.dataset.studioRunAutomations);
    const app = appForInstallation(installation);
    const result = runAutomations(installation, app);
    if (!result.ok) { notify(result.reason); return; }
    notify(result.message);
    render();
  }));
  document.querySelectorAll('[data-studio-retry-automation]').forEach((b) => b.addEventListener('click', () => {
    const installation = currentInstallation(b.dataset.studioInstall);
    const app = appForInstallation(installation);
    const result = retryAutomationEvent(installation, app, b.dataset.studioRetryAutomation);
    if (!result.ok) { notify(result.reason); return; }
    notify(result.event.status === 'completed' ? 'Automation retry completed.' : 'Automation retry failed; the retained event is still visible.');
    render();
  }));
  document.querySelectorAll('[data-studio-integration]').forEach((b) => b.addEventListener('click', () => {
    const installation = currentInstallation(b.dataset.studioInstall);
    const app = appForInstallation(installation);
    const result = integrationPayload(installation, app, b.dataset.studioIntegration, b.dataset.studioRecord);
    if (!result.ok) { notify(result.reason); return; }
    UI.integrationPreview = {recordId: b.dataset.studioRecord, payload: result.payload, message: result.message};
    notify(result.message);
    render();
  }));
  document.querySelectorAll('[data-studio-document]').forEach((b) => b.addEventListener('click', () => {
    const installation = currentInstallation(route.code);
    const app = appForInstallation(installation);
    const doc = (app.documents || []).find((item) => item.id === b.dataset.studioDocument);
    const entity = doc ? entityById(app, doc.entityId) : null;
    const record = entity ? recordsFor(installation, entity.id).find((row) => row.id === route.mode && !row.deleted) : null;
    if (!doc || !entity || !record) { notify('Document or record not found.'); return; }
    const rows = (doc.fields || []).map((key) => { const field = fieldByKey(entity, key); return [field?.label || key, String(record.values[key] ?? '')]; });
    UI.documentPreview = {recordId: record.id, docId: doc.id, name: doc.name, format: doc.format, rows};
    render();
  }));
  document.querySelectorAll('[data-studio-document-print]').forEach((b) => b.addEventListener('click', () => {
    const installation = currentInstallation(route.code);
    const app = appForInstallation(installation);
    const doc = (app.documents || []).find((item) => item.id === b.dataset.studioDocumentPrint);
    const entity = doc ? entityById(app, doc.entityId) : null;
    const record = entity ? recordsFor(installation, entity.id).find((row) => row.id === route.mode && !row.deleted) : null;
    if (!doc || !entity || !record) { notify('Document or record not found.'); return; }
    printDocument(studioDocumentHtml(installation, app, entity, doc, record));
  }));
  document.querySelector('[data-studio-print]')?.addEventListener('click', () => {
    const tables = [...document.querySelectorAll('.dash-table')];
    const rows = [];
    for (const table of tables) {
      const section = table.closest('.dash-panel')?.querySelector('.dash-panel-head h3')?.textContent || 'Studio';
      for (const tr of table.querySelectorAll('tbody tr')) {
        const cells = [...tr.children].map((cell) => cell.innerText.replace(/\s+/g, ' ').trim());
        if (cells.length) rows.push([section, cells[0], cells.slice(1).join(' · ')]);
      }
    }
    if (!rows.length) { notify('No tabular Studio data is visible to print.'); return; }
    openPrintDialog({snapshot: buildReportSnapshot({title: document.querySelector('h1')?.textContent || 'Studio dashboard', columns: ['Section', 'Item', 'Value'], rows, notes: 'Authorized Studio projection; no private Core journal or restricted data is included.'}), defaultAudience: 'internal', onNotify: notify});
  });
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
    const preview = upgradePreview(installation, null, UI.upgrade?.id === installation.id ? UI.upgrade.migration || {} : {});
    UI.upgrade = {id: installation.id, version: preview.target, migration: UI.upgrade?.id === installation.id ? UI.upgrade.migration || {} : {}};
    render();
  }));
  document.querySelector('[data-studio-upgrade-apply]')?.addEventListener('click', (ev) => {
    const installation = currentInstallation(ev.target.dataset.studioUpgradeApply);
    if (!installation) return;
    let migration = {};
    try { migration = JSON.parse(document.querySelector('[data-studio-migration]')?.value || '{}'); } catch (error) { notify(`Migration mapping is not valid JSON: ${error.message}`); return; }
    const result = upgradeInstallation(installation, Number(ev.target.dataset.studioUpgradeVersion), migration);
    if (!result.ok) { notify(result.reason); UI.upgrade = {id: installation.id, version: Number(ev.target.dataset.studioUpgradeVersion), migration}; render(); return; }
    UI.upgrade = null;
    notify(`Application upgraded to v${result.installation.appVersion}; records and configuration retained.`);
    render();
  });
  document.querySelector('[data-studio-upgrade-cancel]')?.addEventListener('click', () => { UI.upgrade = null; render(); });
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
    notify(result.reviewed ? `${result.app.name} opened for review. Correct the findings in the builder.` : result.extended ? `${result.app.name} draft updated with the proposed changes.` : `${result.app.name} created as an editable private draft.`);
    go({tab: 'builder', code: result.app.id, form: 'data'});
  }));
  const studioFilter = document.querySelector('[data-studio-filter]');
  studioFilter?.addEventListener('input', (ev) => {
    if (ev.target.name === 'q') { UI.q = ev.target.value; clearTimeout(ev.target._t); ev.target._t = setTimeout(render, 180); return; }
    UI.filters = {...(UI.filters || {}), [ev.target.name]: ev.target.value};
    UI.page = 1;
    clearTimeout(ev.target._t); ev.target._t = setTimeout(render, 180);
  });
  studioFilter?.addEventListener('change', (ev) => {
    if (ev.target.name === 'q') return;
    UI.filters = {...(UI.filters || {}), [ev.target.name]: ev.target.value};
    UI.page = 1;
    render();
  });
}

function businessByIdName(id) { return PLATFORM_BUSINESSES.find((b) => b.id === id)?.name || id; }

function commandRoute(commandId, result) {
  const document = result.documents?.[0] || {};
  if (commandId === 'sales.invoice.create') return {module: 'sales', tab: 'invoices', mode: 'editor', form: 'invoice', code: document.id};
  if (commandId === 'purchasing.bill.create') return {module: 'purchases', tab: 'bills', mode: 'editor', form: 'invoice', code: document.id};
  if (commandId === 'accounting.journal.prepare') return {module: 'accounting', tab: 'journals', mode: 'editor', code: document.id};
  if (commandId.startsWith('payments.')) return {module: 'accounting', tab: 'payments'};
  if (commandId.startsWith('inventory.')) return {module: 'inventory', tab: 'movements'};
  if (commandId.startsWith('wip.')) return {module: 'wip', tab: commandId === 'wip.release' ? 'release' : 'costs'};
  if (commandId === 'assets.acquire') return {module: 'assets', tab: 'register'};
  if (commandId === 'assets.depreciation.run') return {module: 'assets', tab: 'depreciation'};
  return null;
}

const OUTPUT_FIELD = {
  'sales.invoice.create': 'coreInvoice',
  'purchasing.bill.create': 'coreBill',
  'accounting.journal.prepare': 'journalRef',
  'payments.receipt.allocate': 'coreReceipt',
  'payments.payment.allocate': 'corePayment',
  'inventory.issue': 'coreStockIssue',
  'inventory.receipt': 'coreStockReceipt',
  'inventory.transfer': 'coreStockTransfer',
  'wip.cost.accumulate': 'coreWipCost',
  'wip.release': 'coreWipRelease',
  'assets.acquire': 'coreAsset',
  'assets.depreciation.run': 'coreDepreciationRun',
};

function coreEnvelope(command, record, app, installation, ctx) {
  const definition = COMMAND_BY_ID[command.command];
  if (!definition) return {ok: false, reason: `Unsupported canonical command ${command.command}.`};
  const payload = {...(command.payload || {}), ...buildPayloadFromMapping(definition, command.mapping || {}, record, app, installation)};
  const envelope = commandEnvelope({
    command: command.command,
    payload,
    source: {type: 'studio', applicationId: app.id, applicationName: app.name, installationId: installation.id, releaseId: installation.releaseId || '', recordId: record.id, commandId: command.id},
    identityId: ctx.core.identityId,
    businessId: ctx.core.businessId,
    membershipId: ctx.core.membershipId,
    idempotencyKey: `${installation.id}:${record.id}:${command.id}`,
  });
  return {ok: true, envelope, definition, payload};
}

function previewCoreCommand(command, record, app, installation, ctx) {
  if (!ctx?.core?.enabled) return {ok: false, reason: 'Core is not entitled for this business. The application remains standalone.'};
  const service = ctx.core.commands;
  if (!service) return {ok: false, reason: 'The canonical Core command service is unavailable.'};
  const built = coreEnvelope(command, record, app, installation, ctx);
  if (!built.ok) return built;
  return {...service.previewEnvelope(built.envelope), envelope: built.envelope, command: built.definition};
}

function runCoreCommand(command, record, app, installation, ctx, expectedPreview = '') {
  if (!expectedPreview) return {ok: false, reason: 'Preview the command effect and confirm the same preview before executing.'};
  if (!ctx?.core?.enabled) return {ok: false, reason: 'Core is not entitled for this business. The application remains standalone.'};
  const service = ctx.core.commands;
  if (!service) return {ok: false, reason: 'The canonical Core command service is unavailable.'};
  const built = coreEnvelope(command, record, app, installation, ctx);
  if (!built.ok) return built;
  const envelope = built.envelope;
  const result = service.executeEnvelope({...envelope, expectedPreview});
  if (!result.ok) return {ok: false, reason: result.reason || 'The Core command failed.', result};
  const outputField = command.outputField || OUTPUT_FIELD[command.command] || '';
  const link = result.documents?.[0]?.id || '';
  const entity = (app.entities || []).find((item) => item.id === command.entityId);
  const currentInstallation = installationById(installation.id) || installation;
  const currentRecord = (entity ? recordsFor(currentInstallation, entity.id) : []).find((row) => row.id === record.id && !row.deleted) || record;
  if (outputField && link) currentRecord.values[outputField] = link;
  if (link) currentRecord.coreLinks = [...(currentRecord.coreLinks || []), {command: command.command, document: link, status: result.status, correlationId: envelope.correlationId, at: nowStampValue(), releaseId: installation.releaseId || ''}];
  currentRecord.history = [...(currentRecord.history || []), {at: nowStampValue(), action: `${command.command} ${result.replayed ? 'replayed' : 'executed'}`, by: currentPlatformIdentity().name, state: currentRecord.state, detail: `${link || result.status} · ${envelope.correlationId}`, idempotencyKey: envelope.idempotencyKey, correlationId: envelope.correlationId, releaseId: installation.releaseId || ''}];
  auditStudio('Canonical Core command', `${app.name} · ${record.id} → ${command.command} · ${link || result.status} · ${envelope.correlationId}`);
  return {
    ok: true,
    message: `${result.message || 'Core command completed.'}${result.replayed ? ' Original result retained for this idempotency key.' : ''}`,
    route: commandRoute(command.command, result),
    result,
  };
}

function nowStampValue() {
  return '2026-12-03 ' + new Date().toISOString().slice(11, 19);
}


function aiField(key, label, type = 'text', extra = {}) {
  return {key, label, type, required: Boolean(extra.required), unique: Boolean(extra.unique), readOnly: Boolean(extra.readOnly), options: extra.options || [], reference: extra.reference || null, formula: extra.formula || '', defaultValue: extra.defaultValue || '', help: extra.help || '', section: extra.section || 'Details', order: Number(extra.order || 0), permission: '', register: extra.register !== false, report: extra.report !== false, scope: 'header', dimension: extra.dimension || ''};
}
function aiEntity(appKey, key, name, plural, fields) {
  return {id: `ENT-${appKey}-${key}`.toUpperCase(), key, name, plural, labelField: fields[0]?.key || 'name', fields: fields.map((field, index) => ({...field, id: `FLD-${appKey}-${key}-${field.key}`.toUpperCase(), order: field.order ?? index})), relationships: []};
}
function aiForm(appKey, entity) {
  const fields = entity.fields.map((f) => f.key);
  return {id: `FRM-${appKey}-${entity.key}`.toUpperCase(), entityId: entity.id, name: entity.name, sections: [{id: `SEC-${appKey}-${entity.key}`.toUpperCase(), label: entity.name, fields: fields.slice(0, 6)}], actions: ['save', 'submit']};
}
function aiRegister(appKey, entity) {
  const columns = entity.fields.filter((f) => f.register).slice(0, 6).map((f) => f.key);
  return {id: `REG-${appKey}-${entity.key}`.toUpperCase(), entityId: entity.id, name: entity.plural, columns, filters: entity.fields.filter((f) => ['choice', 'date', 'boolean'].includes(f.type)).slice(0, 2).map((f) => f.key), sort: {key: columns[0] || 'name', dir: 'asc'}, pageSize: 20, searchFields: columns.slice(0, 3)};
}
function aiWorkflow(appKey, entity, states, transitions) {
  return {id: `WF-${appKey}-${entity.key}`.toUpperCase(), entityId: entity.id, name: `${entity.name} workflow`, initial: states[0], states, transitions: transitions.map((t, index) => ({id: `TR-${appKey}-${entity.key}-${index + 1}`.toUpperCase(), from: t[0], to: t[1], label: t[2], permission: t[3] || 'submit', requires: [], set: {}, notification: ''}))};
}
function aiDefinition(key, name, description, entitySpecs, {workflow, permissions, validations = [], documents = [], coreCommands = []} = {}) {
  const entities = entitySpecs.map((spec) => aiEntity(key, spec.key, spec.name, spec.plural, spec.fields));
  const primary = entities[0];
  return {
    id: 'APP-AI', key, name, description, ownerType: 'customer', ownerBusinessId: currentBusiness().id, publisherName: currentBusiness().name,
    visibility: 'private', status: 'draft', version: 1, template: '', entities,
    forms: entities.map((entity) => aiForm(key, entity)), registers: entities.map((entity) => aiRegister(key, entity)),
    workflows: workflow ? [aiWorkflow(key, primary, workflow.states, workflow.transitions)] : [],
    permissions: permissions || entities.map((entity, index) => ({role: index === 0 ? 'Operator' : 'Reviewer', actions: index === 0 ? ['view', 'create', 'edit', 'submit', 'export'] : ['view', 'approve', 'export'], entities: [entity.id]})),
    validations, documents, coreCommands,
    versions: [{version: 1, at: '2026-12-03', status: 'Draft', summary: 'Studio AI draft'}], createdAt: '2026-12-03', updatedAt: '2026-12-03',
  };
}
function aiBlueprint(text) {
  if (/fleet|vehicle|lorry|truck|maintenance|workshop|mechanic/.test(text)) {
    return aiDefinition('fleet_maintenance', 'Fleet maintenance', 'Vehicles, maintenance jobs, inspections and workshop costs.', [
      {key: 'vehicle', name: 'Vehicle', plural: 'Vehicles', fields: [aiField('registration', 'Registration', 'text', {required: true, unique: true, section: 'Vehicle'}), aiField('make', 'Make', 'text', {section: 'Vehicle'}), aiField('model', 'Model', 'text', {section: 'Vehicle'}), aiField('odometer', 'Odometer km', 'integer', {section: 'Usage'}), aiField('status', 'Status', 'choice', {options: ['Active', 'Workshop', 'Retired'], section: 'Usage'}), aiField('nextService', 'Next service', 'date', {section: 'Usage'})]},
      {key: 'job', name: 'Maintenance job', plural: 'Maintenance jobs', fields: [aiField('vehicle', 'Vehicle', 'reference', {required: true, reference: {entityId: 'ENT-FLEET_MAINTENANCE-VEHICLE', labelField: 'registration'}, section: 'Job'}), aiField('scheduled', 'Scheduled', 'date', {required: true, section: 'Job'}), aiField('serviceType', 'Service type', 'choice', {options: ['Preventive', 'Repair', 'Inspection', 'Tyres'], section: 'Job'}), aiField('technician', 'Technician', 'text', {section: 'Job'}), aiField('cost', 'Cost', 'currency', {section: 'Commercial'}), aiField('status', 'Status', 'choice', {options: ['Draft', 'Scheduled', 'In progress', 'Completed'], section: 'Job'}), aiField('notes', 'Notes', 'text', {section: 'Job'})]},
      {key: 'inspection', name: 'Inspection', plural: 'Inspections', fields: [aiField('job', 'Maintenance job', 'reference', {required: true, reference: {entityId: 'ENT-FLEET_MAINTENANCE-JOB', labelField: 'scheduled'}, section: 'Inspection'}), aiField('inspectedOn', 'Inspected on', 'date', {required: true, section: 'Inspection'}), aiField('result', 'Result', 'choice', {options: ['Pass', 'Advisory', 'Fail'], section: 'Inspection'}), aiField('detail', 'Detail', 'text', {section: 'Inspection'})]},
    ], {workflow: {states: ['Draft', 'Scheduled', 'In progress', 'Completed'], transitions: [['Draft', 'Scheduled', 'Schedule job', 'submit'], ['Scheduled', 'In progress', 'Start work', 'submit'], ['In progress', 'Completed', 'Complete job', 'approve']]}});
  }
  if (/clinic|patient|doctor|medical|appointment|health/.test(text)) {
    return aiDefinition('clinic_appointments', 'Clinic appointments', 'Patients, appointments, clinical notes and follow-up.', [
      {key: 'patient', name: 'Patient', plural: 'Patients', fields: [aiField('name', 'Patient name', 'text', {required: true, section: 'Patient'}), aiField('dateOfBirth', 'Date of birth', 'date', {section: 'Patient'}), aiField('phone', 'Phone', 'text', {section: 'Contact'}), aiField('email', 'Email', 'text', {section: 'Contact'}), aiField('status', 'Status', 'choice', {options: ['Active', 'Inactive'], section: 'Patient'})]},
      {key: 'appointment', name: 'Appointment', plural: 'Appointments', fields: [aiField('patient', 'Patient', 'reference', {required: true, reference: {entityId: 'ENT-CLINIC_APPOINTMENTS-PATIENT', labelField: 'name'}, section: 'Appointment'}), aiField('practitioner', 'Practitioner', 'text', {required: true, section: 'Appointment'}), aiField('startsAt', 'Starts at', 'datetime', {required: true, section: 'Appointment'}), aiField('reason', 'Reason', 'text', {section: 'Appointment'}), aiField('status', 'Status', 'choice', {options: ['Scheduled', 'Completed', 'Cancelled'], section: 'Appointment'})]},
      {key: 'note', name: 'Clinical note', plural: 'Clinical notes', fields: [aiField('appointment', 'Appointment', 'reference', {required: true, reference: {entityId: 'ENT-CLINIC_APPOINTMENTS-APPOINTMENT', labelField: 'startsAt'}, section: 'Note'}), aiField('recordedAt', 'Recorded at', 'datetime', {required: true, section: 'Note'}), aiField('note', 'Note', 'text', {section: 'Note'}), aiField('followUp', 'Follow-up', 'date', {section: 'Note'})]},
    ], {workflow: {states: ['Scheduled', 'Completed', 'Cancelled'], transitions: [['Scheduled', 'Completed', 'Complete appointment', 'submit'], ['Scheduled', 'Cancelled', 'Cancel appointment', 'approve']]}});
  }
  if (/field service|technician|repair visit|site visit|maintenance visit|engineer/.test(text)) {
    return aiDefinition('field_service', 'Field service', 'Sites, work orders, technician visits and follow-up.', [
      {key: 'site', name: 'Site', plural: 'Sites', fields: [aiField('customer', 'Customer', 'text', {required: true, section: 'Site'}), aiField('address', 'Address', 'text', {section: 'Site'}), aiField('contact', 'Contact', 'text', {section: 'Site'}), aiField('status', 'Status', 'choice', {options: ['Active', 'Inactive'], section: 'Site'})]},
      {key: 'workorder', name: 'Work order', plural: 'Work orders', fields: [aiField('site', 'Site', 'reference', {required: true, reference: {entityId: 'ENT-FIELD_SERVICE-SITE', labelField: 'customer'}, section: 'Work order'}), aiField('title', 'Title', 'text', {required: true, section: 'Work order'}), aiField('priority', 'Priority', 'choice', {options: ['Low', 'Normal', 'High', 'Urgent'], section: 'Work order'}), aiField('scheduled', 'Scheduled', 'date', {section: 'Work order'}), aiField('technician', 'Technician', 'text', {section: 'Work order'}), aiField('status', 'Status', 'choice', {options: ['Draft', 'Scheduled', 'In progress', 'Completed'], section: 'Work order'}), aiField('charge', 'Charge', 'currency', {section: 'Commercial'})]},
      {key: 'visit', name: 'Visit', plural: 'Visits', fields: [aiField('workOrder', 'Work order', 'reference', {required: true, reference: {entityId: 'ENT-FIELD_SERVICE-WORKORDER', labelField: 'title'}, section: 'Visit'}), aiField('arrivedAt', 'Arrived at', 'datetime', {section: 'Visit'}), aiField('workDone', 'Work done', 'text', {section: 'Visit'}), aiField('followUp', 'Follow-up', 'date', {section: 'Visit'})]},
    ], {workflow: {states: ['Draft', 'Scheduled', 'In progress', 'Completed'], transitions: [['Draft', 'Scheduled', 'Schedule work order', 'submit'], ['Scheduled', 'In progress', 'Start visit', 'submit'], ['In progress', 'Completed', 'Complete visit', 'approve']]}});
  }
  if (/member|membership|association|club|subscription/.test(text)) {
    return aiDefinition('membership_management', 'Membership management', 'Members, plans, subscriptions and renewals.', [
      {key: 'member', name: 'Member', plural: 'Members', fields: [aiField('name', 'Member name', 'text', {required: true, section: 'Member'}), aiField('email', 'Email', 'text', {section: 'Contact'}), aiField('phone', 'Phone', 'text', {section: 'Contact'}), aiField('joinedOn', 'Joined on', 'date', {section: 'Member'}), aiField('status', 'Status', 'choice', {options: ['Active', 'Lapsed', 'Inactive'], section: 'Member'})]},
      {key: 'plan', name: 'Plan', plural: 'Plans', fields: [aiField('name', 'Plan name', 'text', {required: true, unique: true, section: 'Plan'}), aiField('fee', 'Fee', 'currency', {required: true, section: 'Plan'}), aiField('period', 'Period', 'choice', {options: ['Monthly', 'Quarterly', 'Annual'], section: 'Plan'})]},
      {key: 'subscription', name: 'Subscription', plural: 'Subscriptions', fields: [aiField('member', 'Member', 'reference', {required: true, reference: {entityId: 'ENT-MEMBERSHIP_MANAGEMENT-MEMBER', labelField: 'name'}, section: 'Subscription'}), aiField('plan', 'Plan', 'reference', {required: true, reference: {entityId: 'ENT-MEMBERSHIP_MANAGEMENT-PLAN', labelField: 'name'}, section: 'Subscription'}), aiField('startsOn', 'Starts on', 'date', {required: true, section: 'Subscription'}), aiField('endsOn', 'Ends on', 'date', {section: 'Subscription'}), aiField('status', 'Status', 'choice', {options: ['Active', 'Lapsed', 'Cancelled'], section: 'Subscription'})]},
    ], {workflow: {states: ['Active', 'Lapsed', 'Cancelled'], transitions: [['Active', 'Lapsed', 'Mark lapsed', 'approve'], ['Lapsed', 'Active', 'Renew membership', 'submit'], ['Active', 'Cancelled', 'Cancel membership', 'approve']]}});
  }
  if (/volunteer|roster|shift|assignment/.test(text)) {
    return aiDefinition('volunteer_roster', 'Volunteer roster', 'Volunteers, shifts, assignments and attendance.', [
      {key: 'volunteer', name: 'Volunteer', plural: 'Volunteers', fields: [aiField('name', 'Volunteer name', 'text', {required: true, section: 'Volunteer'}), aiField('email', 'Email', 'text', {section: 'Contact'}), aiField('phone', 'Phone', 'text', {section: 'Contact'}), aiField('skills', 'Skills', 'text', {section: 'Volunteer'}), aiField('status', 'Status', 'choice', {options: ['Active', 'Inactive'], section: 'Volunteer'})]},
      {key: 'shift', name: 'Shift', plural: 'Shifts', fields: [aiField('title', 'Shift title', 'text', {required: true, section: 'Shift'}), aiField('startsAt', 'Starts at', 'datetime', {required: true, section: 'Shift'}), aiField('endsAt', 'Ends at', 'datetime', {required: true, section: 'Shift'}), aiField('location', 'Location', 'text', {section: 'Shift'}), aiField('places', 'Places', 'integer', {section: 'Shift'})]},
      {key: 'assignment', name: 'Assignment', plural: 'Assignments', fields: [aiField('volunteer', 'Volunteer', 'reference', {required: true, reference: {entityId: 'ENT-VOLUNTEER_ROSTER-VOLUNTEER', labelField: 'name'}, section: 'Assignment'}), aiField('shift', 'Shift', 'reference', {required: true, reference: {entityId: 'ENT-VOLUNTEER_ROSTER-SHIFT', labelField: 'title'}, section: 'Assignment'}), aiField('assignedOn', 'Assigned on', 'date', {required: true, section: 'Assignment'}), aiField('attendance', 'Attendance', 'choice', {options: ['Expected', 'Attended', 'No show'], section: 'Assignment'})]},
    ], {workflow: {states: ['Expected', 'Attended', 'No show'], transitions: [['Expected', 'Attended', 'Record attendance', 'submit'], ['Expected', 'No show', 'Mark no show', 'approve']]}});
  }
  return null;
}
export function generateStudioProposal(prompt, templateId) {
  const text = String(prompt || '').toLowerCase();
  const explicit = templateId ? appById(templateId) : null;
  const stop = new Set(['application', 'applications', 'build', 'create', 'with', 'from', 'that', 'this', 'small', 'system', 'management', 'approvals', 'approval', 'workflow', 'records', 'record', 'custom', 'business', 'need', 'needs', 'want', 'make', 'please', 'also', 'into', 'have']);
  const words = text.split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !stop.has(w));
  const scored = explicit ? [{app: explicit, score: 99}] : STUDIO_APPS.map((a) => {
    const hay = `${a.key} ${a.name} ${a.description} ${a.entities.map((x) => `${x.name} ${x.key}`).join(' ')}`.toLowerCase();
    const direct = text.includes(a.name.toLowerCase()) || text.includes(a.key.toLowerCase()) || text.includes(a.id.toLowerCase()) ? 10 : 0;
    return {app: a, score: direct + words.filter((w) => hay.includes(w)).length};
  }).filter((x) => x.score >= 2).sort((a, b) => b.score - a.score);
  const matches = scored.map((x) => x.app);
  const extensionIntent = /\b(add|extend|modify|change|include|new field|another field)\b/.test(text);
  const proposalId = 'SAP-' + String(STUDIO_AI_PROPOSALS.length + 1).padStart(4, '0');
  const stamp = '2026-12-03 ' + new Date().toISOString().slice(11, 19);
  if (matches.length && extensionIntent && !explicit) {
    const app = matches[0];
    const primary = app.entities[0];
    const label = /inspection/.test(text) ? 'Inspection date' : /payment|fee|collect/.test(text) ? 'Payment status' : /approval|review/.test(text) ? 'Approval notes' : /date|schedule/.test(text) ? 'Scheduled date' : 'Additional notes';
    const type = /date|schedule/.test(text) ? 'date' : /payment|status/.test(text) ? 'choice' : /approval/.test(text) ? 'text' : 'text';
    const options = type === 'choice' ? ['Pending', 'Paid', 'Overdue'] : [];
    const proposal = {
      id: proposalId, at: stamp, prompt, mode: 'extend', appId: app.id,
      definition: null, validation: {ok: true, errors: [], warnings: []}, status: 'preview',
      extensions: [{entityKey: primary.key, fieldKey: label.toLowerCase().replace(/[^a-z0-9]+/g, '_'), label, type, options}],
      tests: [`Open ${app.name}`, `Add ${label} to ${primary.name}`, 'Save a record and confirm the new field appears in the register', 'Publish a new release only after reviewing the change'],
    };
    STUDIO_AI_PROPOSALS.push(proposal);
    STUDIO_AI_RUNS.push({id: 'SAR-' + String(STUDIO_AI_RUNS.length + 1).padStart(4, '0'), at: proposal.at, seat: 'Named Studio AI seat', prompt, mode: 'extend', status: 'answered', units: Math.max(1, Math.ceil(prompt.length / 40))});
    platformAudit('Studio AI proposal', `${proposal.id} · extend ${app.id}`);
    return proposal;
  }
  const reviewIntent = /\b(review|missing|inconsisten|validate|audit|gap)\b/.test(text);
  if (matches.length && reviewIntent && !explicit) {
    const app = matches[0];
    const findings = [];
    for (const entity of app.entities) {
      if (!(app.forms || []).some((form) => form.entityId === entity.id)) findings.push(`${entity.name} has no record form.`);
      if (!(app.registers || []).some((reg) => reg.entityId === entity.id)) findings.push(`${entity.name} has no register.`);
      if (!(app.workflows || []).some((wf) => wf.entityId === entity.id) && entity.fields.some((f) => f.key === 'status')) findings.push(`${entity.name} has a status field but no workflow.`);
      const reg = (app.registers || []).find((item) => item.entityId === entity.id);
      if (reg && reg.columns.length < Math.min(3, entity.fields.length)) findings.push(`${entity.name} exposes only ${reg.columns.length} register column(s).`);
    }
    for (const grant of app.permissions || []) {
      for (const entityId of grant.entities || []) if (!app.entities.some((entity) => entity.id === entityId)) findings.push(`Role ${grant.role} targets a missing entity.`);
    }
    if (!(app.documents || []).length) findings.push('No document format is configured.');
    if (!(app.automations || []).length) findings.push('No scheduled or event-driven action is configured.');
    if (!findings.length) findings.push('No structural gap was detected. Review data quality, permissions and operational acceptance before publication.');
    const proposal = {
      id: proposalId, at: stamp, prompt, mode: 'review', appId: app.id,
      definition: null, findings, validation: validateApp(app), status: 'preview',
      tests: [`Open ${app.name}`, 'Confirm each finding against the intended business process', 'Correct the definition in the builder', 'Re-run validation and preview one register and record', 'Publish only after the release checks pass'],
    };
    STUDIO_AI_PROPOSALS.push(proposal);
    STUDIO_AI_RUNS.push({id: 'SAR-' + String(STUDIO_AI_RUNS.length + 1).padStart(4, '0'), at: proposal.at, seat: 'Named Studio AI seat', prompt, mode: 'review', status: 'answered', units: Math.max(1, Math.ceil(prompt.length / 40))});
    platformAudit('Studio AI proposal', `${proposal.id} · review ${app.id}`);
    return proposal;
  }
  if (matches.length) {
    const app = matches[0];
    const proposal = {
      id: proposalId, at: stamp, prompt, mode: 'reuse', appId: app.id,
      definition: null, validation: {ok: true, errors: [], warnings: []}, status: 'preview',
      tests: [`Open ${app.name}`, 'Inspect the matching entities and fields', 'Add any missing fields or workflow steps in the builder', 'Preview a register and one record', 'Publish a new version only after validation'],
    };
    STUDIO_AI_PROPOSALS.push(proposal);
    STUDIO_AI_RUNS.push({id: 'SAR-' + String(STUDIO_AI_RUNS.length + 1).padStart(4, '0'), at: proposal.at, seat: 'Named Studio AI seat', prompt, mode: 'reuse', status: 'answered', units: Math.max(1, Math.ceil(prompt.length / 40))});
    platformAudit('Studio AI proposal', `${proposal.id} · reuse ${app.id}`);
    return proposal;
  }
  const blueprint = aiBlueprint(text) || (() => {
    const nouns = words.slice(0, 1).map((w) => w.replace(/^\w/, (c) => c.toUpperCase()));
    const primary = nouns[0] || 'Case';
    const key = primary.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'case_tracking';
    return aiDefinition(key, `${primary} tracking`, `Operational ${primary.toLowerCase()} records with activities and follow-up.`, [
      {key: 'primary', name: primary, plural: primary + 's', fields: [aiField('name', `${primary} name`, 'text', {required: true, section: primary}), aiField('reference', 'Reference', 'text', {section: primary}), aiField('startedOn', 'Started on', 'date', {section: primary}), aiField('status', 'Status', 'choice', {options: ['Open', 'In progress', 'Closed'], section: primary}), aiField('notes', 'Notes', 'text', {section: primary})]},
      {key: 'activity', name: 'Activity', plural: 'Activities', fields: [aiField('primary', primary, 'reference', {required: true, reference: {entityId: `ENT-${key.toUpperCase()}-PRIMARY`, labelField: 'name'}, section: 'Activity'}), aiField('activityDate', 'Activity date', 'date', {required: true, section: 'Activity'}), aiField('detail', 'Detail', 'text', {section: 'Activity'}), aiField('outcome', 'Outcome', 'choice', {options: ['Pending', 'Done', 'Blocked'], section: 'Activity'})]},
    ], {workflow: {states: ['Open', 'In progress', 'Closed'], transitions: [['Open', 'In progress', 'Start work', 'submit'], ['In progress', 'Closed', 'Close record', 'approve']]}});
  })();
  const app = blueprint;
  app.id = 'APP-' + String(STUDIO_APPS.length + 1).padStart(6, '0');
  const validation = validateApp(app);
  const proposal = {id: proposalId, at: stamp, prompt, mode: 'new', appId: '', definition: app, validation, status: 'preview', tests: [`Create a ${app.entities[0].name.toLowerCase()} record`, `Add a linked ${app.entities[1].name.toLowerCase()}`, 'Use the workflow to move the record through its states', 'Open the register, filter and export it', 'Publish a private draft when the definition is ready']};
  STUDIO_AI_PROPOSALS.push(proposal);
  STUDIO_AI_RUNS.push({id: 'SAR-' + String(STUDIO_AI_RUNS.length + 1).padStart(4, '0'), at: proposal.at, seat: 'Named Studio AI seat', prompt, mode: 'new', status: 'answered', units: Math.max(1, Math.ceil(prompt.length / 30))});
  platformAudit('Studio AI proposal', `${proposal.id} · new ${app.key} draft`);
  return proposal;
}

export function applyStudioProposal(proposal) {
  if (proposal.mode === 'reuse') {
    const app = appById(proposal.appId);
    return app ? {ok: true, app, reused: true} : {ok: false, reason: 'Existing application not found.'};
  }
  if (proposal.mode === 'review') {
    const app = appById(proposal.appId);
    return app ? {ok: true, app, reviewed: true} : {ok: false, reason: 'Existing application not found.'};
  }
  if (proposal.mode === 'extend') {
    const app = appById(proposal.appId);
    if (!app) return {ok: false, reason: 'Existing application not found.'};
    for (const extension of proposal.extensions || []) {
      const entity = app.entities.find((x) => x.key === extension.entityKey);
      if (!entity) return {ok: false, reason: `Entity ${extension.entityKey} not found.`};
      const result = addField(app, entity.id, {key: extension.fieldKey, label: extension.label, type: extension.type, options: extension.options || []});
      if (!result.ok) return result;
    }
    app.draftDirty = true;
    auditStudio('Studio AI draft extended', `${app.id} · ${proposal.id}`);
    return {ok: true, app, extended: true};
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
