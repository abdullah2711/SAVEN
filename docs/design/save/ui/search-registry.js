// Central business search registry. Providers draw from actual session records;
// no synthetic catalogue records or planned pages are indexed. Ranking keeps
// exact identifiers first and searches the full eligible set before rendering.
import {PAGE_MAP, NAV_PAGES} from './pages-map.js';
import {PARTIES, ITEMS, PROJECTS, TAX_RULES, CASH_BANK} from './accounting-model.js';
import {ASSETS, WAREHOUSES, BATCHES, STOCK_MOVES} from './ops-model.js';
import {PRODUCTIONS} from './manufacturing.js';
import {EMPLOYEES, PAYROLL_RUNS, COMMISSIONS, COMMISSION_PLANS} from './hrm.js';
import {IMPORT_BATCHES} from './import-store.js';
import {DRIVE_FILES} from './drive-store.js';
import {EXTERNAL_RUNS, SUBMISSIONS} from './integrations-store.js';
import {PROJECT_BOQ, PROJECT_COSTS} from './screens.js';
import {COMM_TEMPLATES, COMM_CONSENT} from './communications.js';
import {LOG_REQUESTS} from './logs.js';
import {SUPPORT_TICKETS} from './support.js';

const norm = (value) => String(value ?? '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const TYPE_ORDER = ['Page', 'Setting', 'Account', 'Party', 'Item', 'Warehouse', 'Batch', 'Sales invoice', 'Purchase bill', 'Return', 'Journal', 'Stock movement', 'Asset', 'Production', 'Project', 'BOQ line', 'WIP cost', 'Employee', 'Payroll run', 'Commission', 'Commission plan', 'Tax rule', 'Approval', 'Import batch', 'File', 'Integration run', 'Statutory submission', 'Communication template', 'Consent record', 'Log request', 'Support ticket'];
const typeRank = (type) => { const i = TYPE_ORDER.indexOf(type); return i < 0 ? 99 : i; };

function scoreFor(entry, term) {
  const n = norm(term);
  if (!n) return 99;
  const id = norm(entry.id || '');
  const name = norm(entry.name || entry.title || '');
  const hay = norm([entry.id, entry.name, entry.title, entry.subtitle, entry.aliases, entry.type].filter(Boolean).join(' '));
  if (!hay.includes(n)) return null;
  if (id === n) return 0;
  if (name === n) return 1;
  if (id.startsWith(n) || name.startsWith(n)) return 2;
  const tokens = n.split(' ').filter(Boolean);
  if (tokens.every((token) => hay.includes(token))) return 3;
  return 4;
}

export function searchBusiness(term, ctx = {}) {
  const q = String(term || '').trim();
  const can = (module, tab) => !ctx.can || ctx.can(module, tab, 'view');
  const allowed = (type, value) => !ctx.resourceAllowed || !value || ctx.resourceAllowed(type, value);
  const add = (results, entry) => { if (!entry.route || !can(entry.route.module, entry.route.tab || 'workspace')) return; const score = scoreFor(entry, q); if (score !== null) results.push({...entry, score}); };
  const results = [];
  const accounts = ctx.accounts ? ctx.accounts() : [];
  const invoices = ctx.invoiceRows ? [...ctx.invoiceRows('sales'), ...ctx.invoiceRows('purchase')] : [];
  const returns = ctx.returns ? ctx.returns() : [];
  const journals = ctx.journals ? ctx.journals() : [];
  const approvals = ctx.approvals ? ctx.approvals() : [];

  // Destinations: only built pages that the current user may view. Settings
  // local pages remain exact destinations but are not mirrored in the sidebar.
  for (const [module, pages] of Object.entries(PAGE_MAP)) {
    for (const [tab, label, description, state] of pages) {
      if (state !== 'built' || state === 'hidden') continue;
      if (ctx.pageEnabled && !ctx.pageEnabled(module, tab)) continue;
      add(results, {type: module === 'settings' ? 'Setting' : 'Page', title: label, subtitle: `${module.replaceAll('-', ' ')} · page destination`, aliases: description, route: {module, tab}});
    }
  }
  for (const a of accounts.filter((x) => allowed('accounts', x.code))) add(results, {type: 'Account', id: a.code, title: `${a.code} · ${a.name}`, subtitle: `${a.type} · ${a.group} · ${a.active === false ? 'Archived' : 'Active'}`, aliases: `${a.control || ''} ${a.subtype || ''}`, route: {module: 'accounting', tab: 'coa', mode: 'editor', code: a.code}});
  for (const p of PARTIES.filter((x) => allowed(x.type === 'customer' ? 'customers' : 'suppliers', x.code))) add(results, {type: 'Party', id: p.code, title: `${p.code} · ${p.name}`, subtitle: `${p.type} · ${p.group || 'General'} · ${p.status || 'Active'}`, aliases: `${p.contact || ''} ${p.phone || ''}`, route: {module: 'accounting', tab: 'parties', mode: 'editor', code: p.code}});
  for (const i of ITEMS.filter((x) => allowed('items', x.code))) add(results, {type: 'Item', id: i.code, title: `${i.code} · ${i.name}`, subtitle: `${i.unit || ''} · ${i.group || ''} · ${i.tracked ? 'Stock tracked' : 'Service / non-stock'}`, aliases: `${i.barcode || ''} ${i.description || ''}`, route: {module: 'inventory', tab: 'items', mode: 'editor', code: i.code}});
  for (const w of WAREHOUSES) add(results, {type: 'Warehouse', id: w.code, title: `${w.code} · ${w.name}`, subtitle: w.location || 'Warehouse', route: {module: 'inventory', tab: 'warehouses', mode: 'editor', form: 'warehouse', code: w.code}});
  for (const b of BATCHES) add(results, {type: 'Batch', id: b.id, title: `${b.id} · ${b.item}`, subtitle: `${b.warehouse || ''} · ${b.qty ?? ''} · ${b.expiry || 'No expiry'}`, route: {module: 'inventory', tab: 'batches'}});
  for (const inv of invoices) { const module = inv.kind === 'sales' ? 'sales' : 'purchases'; const tab = inv.kind === 'sales' ? 'invoices' : 'bills'; add(results, {type: inv.kind === 'sales' ? 'Sales invoice' : 'Purchase bill', id: inv.id, title: `${inv.id} · ${inv.party}`, subtitle: `${inv.date} · ${inv.state || 'posted'} · balance ${Number(inv.balance || 0).toFixed(2)}`, aliases: `${inv.reference || ''} ${inv.description || ''}`, route: {module, tab, mode: 'editor', form: 'invoice', code: inv.id}}); }
  for (const r of returns) add(results, {type: 'Return', id: r.id, title: `${r.id} · ${r.party || r.invoiceId || ''}`, subtitle: `${r.date || ''} · ${r.status || ''} · against ${r.invoiceId || '—'}`, route: {module: 'sales', tab: 'invoices', mode: 'editor', form: 'return', code: r.invoiceId || r.id}});
  for (const j of journals) add(results, {type: 'Journal', id: j.id, title: `${j.id} · ${j.narrative || j.description || 'Journal'}`, subtitle: `${j.date || ''} · ${j.state || j.status || 'posted'} · ${j.party || ''}`, aliases: j.reference || '', route: {module: 'accounting', tab: 'journals', mode: 'editor', code: j.id}});
  for (const m of STOCK_MOVES) add(results, {type: 'Stock movement', id: m.id, title: `${m.id} · ${m.item || ''}`, subtitle: `${m.date || ''} · ${m.type || ''} · ${m.warehouse || ''} · qty ${m.qty ?? ''}`, aliases: `${m.reference || ''} ${m.source || ''}`, route: {module: 'inventory', tab: 'entries'}});
  for (const a of ASSETS) add(results, {type: 'Asset', id: a.code, title: `${a.code} · ${a.name}`, subtitle: `${a.category || ''} · ${a.location || ''} · ${a.status || ''}`, aliases: `${a.serial || ''} ${a.custodian || ''}`, route: {module: 'assets', tab: 'register', mode: 'editor', form: 'asset', code: a.code}});
  for (const p of PRODUCTIONS) add(results, {type: 'Production', id: p.id, title: `${p.id} · ${p.item}`, subtitle: `${p.date || ''} · qty ${p.qty ?? ''} · batch ${p.batch || '—'}`, aliases: p.description || '', route: {module: 'manufacturing', tab: 'production', code: p.id}});
  for (const p of PROJECTS.filter((x) => allowed('projects', x.code))) add(results, {type: 'Project', id: p.code, title: `${p.code} · ${p.name}`, subtitle: `${p.status || ''} · ${p.manager || ''}`, route: {module: 'projects', tab: 'projects', mode: 'editor', code: p.code}});
  for (const b of PROJECT_BOQ) add(results, {type: 'BOQ line', id: b.id, title: `${b.id} · ${b.description}`, subtitle: `${b.project || ''} · ${b.unit || ''} · budget ${Number(b.budget || 0).toFixed(2)}`, route: {module: 'projects', tab: 'costs'}});
  for (const c of PROJECT_COSTS) add(results, {type: 'WIP cost', id: c.id, title: `${c.id} · ${c.description}`, subtitle: `${c.project || 'Unassigned'} · ${c.date || ''} · ${Number(c.amount || 0).toFixed(2)}`, route: {module: 'wip', tab: 'costs'}});
  for (const e of EMPLOYEES.filter((x) => allowed('employees', x.code))) add(results, {type: 'Employee', id: e.code, title: `${e.code} · ${e.name}`, subtitle: `${e.department || ''} · ${e.position || ''} · ${e.status || ''}`, route: {module: 'people', tab: 'employees', mode: 'editor', code: e.code}});
  for (const r of PAYROLL_RUNS) add(results, {type: 'Payroll run', id: r.id, title: `${r.id} · ${r.period || ''}`, subtitle: `${r.status || ''} · ${r.date || ''}`, route: {module: 'people', tab: 'payroll', code: r.id}});
  for (const c of COMMISSIONS) add(results, {type: 'Commission', id: c.id, title: `${c.id} · ${c.employee || ''}`, subtitle: `${c.period || ''} · ${c.status || ''}`, route: {module: 'people', tab: 'commissions', mode: 'editor', form: 'commission', code: c.id}});
  for (const p of COMMISSION_PLANS) add(results, {type: 'Commission plan', id: p.code, title: `${p.code} · ${p.name}`, subtitle: `${p.metric || ''} · ${p.basis || ''} ${p.rate ?? ''} · ${p.status || ''}`, route: {module: 'people', tab: 'commissions'}});
  for (const t of TAX_RULES) add(results, {type: 'Tax rule', id: t.code, title: `${t.code} · ${t.name}`, subtitle: `${t.rate ?? ''}% · ${t.scope || ''} · ${t.status || ''}`, route: {module: 'tax', tab: 'rules', mode: 'editor', code: t.code}});
  for (const a of approvals) add(results, {type: 'Approval', id: a.id, title: `${a.id} · ${a.docType || 'Approval'}`, subtitle: `${a.party || ''} · ${a.amount ?? ''} · ${a.status || ''}`, route: {module: 'approvals', tab: 'pending', mode: 'editor', code: a.id}});
  for (const b of IMPORT_BATCHES) add(results, {type: 'Import batch', id: b.number, title: `${b.number} · ${b.label || b.type}`, subtitle: `${b.state || ''} · ${b.filename || ''} · ${b.rowCount ?? ''} rows`, route: {module: 'import', tab: 'history', code: b.number}});
  for (const f of DRIVE_FILES.filter((x) => allowed('driveFolders', x.folder))) add(results, {type: 'File', id: f.id, title: `${f.name} · ${f.id}`, subtitle: `${f.folder || ''} · ${f.scanState || ''}`, route: {module: 'drive', tab: 'files'}});
  for (const r of EXTERNAL_RUNS) add(results, {type: 'Integration run', id: r.id, title: `${r.id} · ${r.source}`, subtitle: `${r.status || ''} · ${r.at || ''} · ${r.succeeded ?? ''} succeeded`, route: {module: 'integrations', tab: 'sync-log'}});
  for (const s of SUBMISSIONS) add(results, {type: 'Statutory submission', id: s.id, title: `${s.id} · ${s.authority}`, subtitle: `${s.invoiceId || ''} · ${s.status || ''} · ${s.authorityReference || 'No official reference'}`, route: {module: 'integrations', tab: s.authority === 'PRA' ? 'pra-register' : 'fbr-register'}});
  for (const t of COMM_TEMPLATES) add(results, {type: 'Communication template', id: t.id, title: `${t.id} · ${t.name}`, subtitle: `${t.channel || ''} · ${t.document || ''} · version ${t.version || 1}`, route: {module: 'settings', tab: 'communications'}});
  for (const c of COMM_CONSENT) add(results, {type: 'Consent record', id: `${c.party}:${c.channel}`, title: `${c.party} · ${c.channel}`, subtitle: `${c.status || ''} · ${c.basis || ''}`, route: {module: 'settings', tab: 'communications'}});
  for (const r of LOG_REQUESTS) add(results, {type: 'Log request', id: r.id, title: `${r.id} · ${r.status}`, subtitle: `${r.scope || ''} · ${r.requestedBy || ''}`, route: {module: 'logs', tab: 'requests'}});
  for (const t of SUPPORT_TICKETS) add(results, {type: 'Support ticket', id: t.id, title: `${t.id} · ${t.subject}`, subtitle: `${t.category || ''} · ${t.status || ''} · ${t.priority || ''}`, route: {module: 'support', tab: 'tickets', code: t.id}});

  // Deduplicate equal title+route+type, then rank and group.
  const seen = new Set();
  const unique = results.filter((r) => { const key = `${r.type}|${r.id || r.title}|${r.route.module}|${r.route.tab}|${r.route.code || ''}`; if (seen.has(key)) return false; seen.add(key); return true; });
  unique.sort((a, b) => (a.score - b.score) || (typeRank(a.type) - typeRank(b.type)) || a.title.localeCompare(b.title));
  return unique;
}

export function groupResults(results) {
  const groups = [];
  for (const type of TYPE_ORDER) {
    const items = results.filter((r) => r.type === type);
    if (items.length) groups.push([type, items]);
  }
  const other = results.filter((r) => !TYPE_ORDER.includes(r.type));
  if (other.length) groups.push(['Other', other]);
  // Preserve exact-identifier priority across groups: a group whose best match
  // is exact must appear before a group with only partial matches.
  return groups.sort((a, b) => Math.min(...a[1].map((x) => x.score)) - Math.min(...b[1].map((x) => x.score)) || typeRank(a[0]) - typeRank(b[0]));
}
