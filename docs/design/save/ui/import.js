// Central Import module. Every import is mapped, validated, previewed and
// committed as a numbered batch. Applying rows delegates to the shared master
// and financial stores through the context supplied by accounting-ui.
import {escape as e} from './model.js';
import {PARTIES, ITEMS} from './accounting-model.js';
import {ASSETS, ASSET_CATEGORIES, ASSET_MOVEMENTS, WAREHOUSES, BATCHES, STOCK_MOVES, addBatch, forceBatchTracking, assetCost, assetAccumulated, assetRevaluation, assetImpairment, registerStockMovement} from './ops-model.js';
import {itemAccountFor} from './item-accounts.js';
import {EMPLOYEES} from './hrm.js';
import {postJournal} from './ledger-store.js';
import {commandStockReceipt} from './inventory.js';
import {
  IMPORT_TYPES, IMPORT_BATCHES, IMPORT_ATTEMPTS, templateFor, templateCsv,
  validateImport, commitImport, recordAttempt, importSummary, autoMapping, batchByNumber, parseCsv,
} from './import-store.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const esc = e;
const badge = (t, k = '') => `<span class="badge ${k}">${esc(t)}</span>`;
const TABS = [['new', 'New import'], ['history', 'Import history'], ['opening', 'Opening balances'], ['templates', 'Data templates'], ['validation', 'Validation and reconciliation']];
let ACTIVE_IMPORT_CTX = null;
let TAB = 'new', TYPE = 'coa', CSV_TEXT = '', FILENAME = '', MAPPING = {}, VALIDATION = null, BATCH = '', HEADERS = [], ROUNDTRIP = [];
const CANONICAL_TYPES = ['coa', 'parties', 'items', 'assets'];

const typeLabel = (id) => (templateFor(id) || {}).label || id;
const recordByNumber = (number) => batchByNumber(number) || IMPORT_ATTEMPTS.find((b) => b.number === number) || null;

function download(name, text, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], {type}));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function tabs() { return ''; }

function summaryStats() {
  const s = importSummary();
  return `<div class="stats">
    <section class="stat"><span class="stat-label">Import batches</span><strong class="value numeric">${s.batches}</strong><small>Completed and retained</small></section>
    <section class="stat"><span class="stat-label">Imported rows</span><strong class="value numeric">${s.rows}</strong><small>Across ${s.types.filter((t) => t.batches).length} types</small></section>
    <section class="stat"><span class="stat-label">Opening batches</span><strong class="value numeric">${s.opening}</strong><small>Never silently repeated</small></section>
    <section class="stat"><span class="stat-label">Rejected validations</span><strong class="value numeric">${IMPORT_ATTEMPTS.length}</strong><small>Errors retained for correction</small></section>
  </div>`;
}

function typeCard(t, ctx) {
  const count = IMPORT_BATCHES.filter((b) => b.type === t.id && b.state === 'completed').length;
  return `<button type="button" class="workflow-card" data-import-start="${t.id}"><div class="actions">${badge(t.opening ? 'Opening' : 'Master / document', 'plum')}${count ? badge(count + ' batch' + (count === 1 ? '' : 'es'), 'good') : ''}</div><h3>${esc(t.label)}</h3><p class="form-note">${esc(t.columns.slice(0, 4).join(' · '))}${t.columns.length > 4 ? ' · …' : ''}</p><small>${t.columns.length} mapped columns → validate, preview, confirm</small></button>`;
}

function mappingTable() {
  const t = templateFor(TYPE); if (!t) return '';
  const headers = HEADERS.length ? HEADERS : (VALIDATION ? VALIDATION.headers : []);
  if (!headers.length) return '';
  return `<section class="panel"><div class="panel-head"><h2>Map columns</h2><span class="badge">${headers.length} file columns → ${t.columns.length} target columns</span></div>
    <div class="table-scroll"><table><thead><tr><th>Target column</th><th>Source column</th><th>Example value</th></tr></thead><tbody>${t.columns.map((column) => {
      const chosen = MAPPING[column] ?? -1;
      return `<tr><td><strong>${esc(column)}</strong></td><td><select data-import-map="${esc(column)}"><option value="-1">Not mapped</option>${headers.map((h, i) => `<option value="${i}" ${Number(chosen) === i ? 'selected' : ''}>${esc(h || 'Column ' + (i + 1))}</option>`).join('')}</select></td><td>${esc(VALIDATION?.rows?.[0]?.values?.[column] ?? '')}</td></tr>`;
    }).join('')}</tbody></table></div><div class="table-footer">Auto-mapped by column name. Change a mapping and validate again; the file itself is never altered.</div></section>`;
}

function validationPanel() {
  if (!VALIDATION) return '';
  const v = VALIDATION;
  const errorRows = v.errors.filter((x) => x.row === 0);
  return `<section class="panel"><div class="panel-head"><h2>Validation and preview</h2><div class="related">${badge(`${v.rowCount} rows`)}${badge(v.valid ? 'Ready to import' : `${v.errors.length} error${v.errors.length === 1 ? '' : 's'}`, v.valid ? 'good' : 'warn')}</div></div>
    ${errorRows.length ? `<div class="panel-body error" role="alert">${errorRows.map((x) => `<p>${esc(x.message)}</p>`).join('')}</div>` : ''}
    <div class="table-scroll"><table><thead><tr><th>Row</th><th>Status</th><th>Preview</th><th>Errors</th><th>Created record</th></tr></thead><tbody>${v.rows.map((r) => `<tr><td class="mono">${r.row}</td><td>${badge(r.status, r.status === 'Ready' ? 'good' : 'warn')}</td><td>${esc(Object.values(r.values).filter(Boolean).slice(0, 4).join(' · '))}</td><td>${r.errors.length ? r.errors.map(esc).join('; ') : '—'}</td><td>${esc(r.created || '—')}</td></tr>`).join('')}</tbody></table></div>
    <div class="panel-body"><div class="record-summary">${Object.entries(v.totals || {}).map(([k, val]) => `<div><small>${esc(k)}</small>${money(val)}</div>`).join('')}<div><small>Rows</small>${v.rowCount}</div><div><small>Mapped</small>${Object.values(v.mapping || {}).filter((x) => Number(x) >= 0).length}/${Object.keys(v.mapping || {}).length}</div></div></div>
    <div class="panel-body"><div class="related"><button type="button" class="button primary" data-import-confirm ${v.valid ? '' : 'disabled'}>Confirm import and reconcile</button><button type="button" class="button" data-import-revalidate>Validate again</button></div><p class="form-note">Confirming applies every row in one transaction. A failed row rolls the whole batch back; the batch number, mapping, row results and created references are retained.</p></div>
  </section>`;
}

function newImport() {
  const t = templateFor(TYPE) || IMPORT_TYPES[0];
  return `${tabs()}${summaryStats()}<section class="panel"><div class="panel-head"><h2>Batch setup</h2><div class="related">${badge(t.opening ? 'Opening balance' : 'Master / transaction', 'plum')}<button type="button" class="button" data-import-template>Download template</button></div></div>
    <div class="panel-body form-grid">
      <label>Import type<select data-import-type>${IMPORT_TYPES.map((x) => `<option value="${x.id}" ${x.id === TYPE ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>
      <label>Source file<input type="file" accept=".csv,text/csv" data-import-file></label>
      <label class="wide">CSV content (file or paste)<textarea name="csv" data-import-csv rows="7" placeholder="Select a CSV file or paste its content here.">${esc(CSV_TEXT)}</textarea></label>
      <div class="related"><button type="button" class="button primary" data-import-validate>Validate and preview</button><button type="button" class="button" data-import-reset>Clear</button></div>
    </div>
    <div class="panel-body"><p class="form-note">Standard process: select type → upload file → map columns → validate and preview → confirm or correct. Templates define the accepted columns; values are validated against the live master data and the same rules as manual entry.</p></div>
  </section>${mappingTable()}${validationPanel()}<section class="panel"><div class="panel-head"><h2>Supported imports</h2><span class="badge">${IMPORT_TYPES.length} types</span></div><div class="panel-body"><div class="grid">${IMPORT_TYPES.map((x) => typeCard(x)).join('')}</div></div></section>`;
}

function batchRowsTable(batch) {
  return `<div class="table-scroll"><table><thead><tr><th>Row</th><th>Status</th><th>Values</th><th>Created record</th><th>Errors</th></tr></thead><tbody>${(batch.results || []).map((r) => `<tr><td class="mono">${r.row}</td><td>${badge(r.status, r.status === 'Imported' || r.status === 'Ready' ? 'good' : 'warn')}</td><td>${Object.entries(r.values || {}).filter(([, v]) => String(v ?? '').trim()).map(([k, v]) => esc(k) + ': ' + esc(v)).join(' · ') || '—'}</td><td class="mono">${esc(r.created || '—')}</td><td>${(r.errors || []).map(esc).join('; ') || (batch.errors || []).filter((x) => x.row === r.row).map((x) => esc(x.message)).join('; ') || '—'}</td></tr>`).join('') || '<tr><td colspan="5">No row results were retained.</td></tr>'}</tbody></table></div>`;
}

function batchDetail(batch) {
  const rejected = batch.state !== 'completed';
  return `<section class="panel"><div class="panel-head"><h2>${esc(batch.number)} · ${esc(typeLabel(batch.type))}</h2><div class="related">${badge(batch.state, rejected ? 'warn' : 'good')}<button type="button" class="text-button" data-import-history>Back to history</button></div></div>
    <div class="panel-body"><div class="record-summary"><div><small>Source file</small>${esc(batch.filename)}</div><div><small>Rows</small>${batch.rowCount}</div><div><small>User</small>${esc(batch.user)}</div><div><small>When</small>${esc(batch.importedAt || batch.checkedAt)}</div><div><small>Signature</small>${esc(batch.signature)}</div><div><small>Errors</small>${batch.errorCount || 0}</div></div></div>
    ${Object.keys(batch.totals || {}).length ? `<div class="panel-body"><div class="record-summary">${Object.entries(batch.totals).map(([k, v]) => `<div><small>${esc(k)}</small>${money(v)}</div>`).join('')}</div></div>` : ''}
    ${rejected ? `<div class="panel-body error" role="alert">${(batch.errors || []).map((x) => `<p>${x.row ? 'Row ' + x.row + ': ' : ''}${esc(x.message)}</p>`).join('')}</div>` : ''}
    ${batchRowsTable(batch)}
    <div class="panel-body"><p class="form-note">${rejected ? 'This validation result was retained. Correct the source file and revalidate; nothing was written to a business record.' : 'The batch, mapping, source filename, row results and created record references are retained. Re-importing the same signature is blocked.'}</p></div>
  </section>`;
}

function history() {
  if (BATCH) { const b = recordByNumber(BATCH); if (b) return tabs() + batchDetail(b); }
  const rows = IMPORT_BATCHES.slice().reverse();
  return `${tabs()}<section class="panel"><div class="panel-head"><h2>Import history</h2><div class="related">${badge(rows.length + ' completed batches')}<button type="button" class="button primary" data-import-start="${esc(TYPE)}">New import</button></div></div>
    <div class="table-scroll"><table><thead><tr><th>Batch</th><th>Type</th><th>Source file</th><th class="numeric">Rows</th><th>User</th><th>Imported</th><th>Outcome</th><th>Created records</th></tr></thead><tbody>${rows.map((b) => `<tr class="row-link" data-import-batch="${esc(b.number)}"><td class="mono">${esc(b.number)}</td><td>${esc(b.label)}</td><td>${esc(b.filename)}</td><td class="numeric">${b.rowCount}</td><td>${esc(b.user)}</td><td>${esc(b.importedAt)}</td><td>${badge('Completed', 'good')}</td><td>${(b.results || []).map((r) => esc(r.created)).filter((x) => x && x !== '—').length} references</td></tr>`).join('') || '<tr><td colspan="8">No completed imports yet.</td></tr>'}</tbody></table></div>
    <div class="table-footer">Every confirmed import keeps its batch number, source filename, mapping, row results and created record references. Validation failures are retained separately for reconciliation.</div></section>
    <section class="panel"><div class="panel-head"><h2>Rejected validations</h2><span class="badge">${IMPORT_ATTEMPTS.length}</span></div><div class="table-scroll"><table><thead><tr><th>Attempt</th><th>Type</th><th>Source file</th><th class="numeric">Rows</th><th class="numeric">Errors</th><th>Checked</th><th>Open</th></tr></thead><tbody>${IMPORT_ATTEMPTS.slice().reverse().map((b) => `<tr class="row-link" data-import-batch="${esc(b.number)}"><td class="mono">${esc(b.number)}</td><td>${esc(b.label)}</td><td>${esc(b.filename)}</td><td class="numeric">${b.rowCount}</td><td class="numeric">${b.errorCount}</td><td>${esc(b.checkedAt)}</td><td>${badge('Correct and revalidate', 'warn')}</td></tr>`).join('') || '<tr><td colspan="7">No rejected validations.</td></tr>'}</tbody></table></div></section>`;
}

function opening() {
  const completed = IMPORT_BATCHES.filter((b) => (templateFor(b.type) || {}).opening);
  const total = (id, key) => round2(completed.filter((b) => b.type === id).reduce((n, b) => n + Number(b.totals?.[key] || 0), 0));
  const ar = total('opening-receivables', 'amount'), ap = total('opening-payables', 'amount');
  const glDr = total('opening-gl', 'debit'), glCr = total('opening-gl', 'credit');
  const inv = total('opening-inventory', 'value'), asset = total('assets', 'carrying');
  return `${tabs()}${summaryStats()}<section class="panel"><div class="panel-head"><h2>Opening balances</h2><div class="related">${badge('Financial migration')}<button type="button" class="button primary" data-import-start="opening-gl">Import opening ledger</button></div></div>
    <div class="panel-body"><div class="record-summary"><div><small>Opening receivables</small>${money(ar)}</div><div><small>Opening payables</small>${money(ap)}</div><div><small>Opening ledger debit</small>${money(glDr)}</div><div><small>Opening ledger credit</small>${money(glCr)}</div><div><small>GL balance</small>${Math.abs(glDr - glCr) < 0.005 ? badge('Balanced', 'good') : badge('Difference ' + money(glDr - glCr), 'warn')}</div><div><small>Opening inventory value</small>${money(inv)}</div><div><small>Opening asset carrying</small>${money(asset)}</div></div>
    <p class="form-note">Opening balances are posted through the same ledger and appear in the trial balance, ageing and asset register. Importing the same source again is blocked by file signature; importing a revised file is a separate numbered batch and must reconcile to the previous one.</p></div>
    <div class="table-scroll"><table><thead><tr><th>Opening type</th><th>Batches</th><th class="numeric">Rows</th><th>Last batch</th><th>Reconciliation</th><th></th></tr></thead><tbody>${IMPORT_TYPES.filter((t) => t.opening).map((t) => { const rows = completed.filter((b) => b.type === t.id); const last = rows.at(-1); return `<tr><td><strong>${esc(t.label)}</strong></td><td>${rows.length}</td><td class="numeric">${rows.reduce((n, b) => n + b.rowCount, 0)}</td><td class="mono">${esc(last?.number || '—')}</td><td>${last ? badge('Posted / register reconciled', 'good') : badge('Not imported', 'warn')}</td><td><button type="button" class="text-button" data-import-start="${t.id}">Start import</button></td></tr>`; }).join('')}</tbody></table></div>
    <div class="table-footer">Opening receivable and payable rows create posted opening documents with dated due dates, so ageing derives from actual records rather than a distributed control total. Opening ledger rows must balance before confirmation.</div></section>`;
}

const cell = (value) => '"' + String(value ?? '').replaceAll('"', '""') + '"';
function canonicalRows(typeId, ctx) {
  if (typeId === 'coa') return (ctx.accounts ? ctx.accounts() : []).map((a) => [a.code, a.name, a.type, a.group || '', a.control || '', a.currency || 'PKR']);
  if (typeId === 'parties') return PARTIES.map((p) => [p.code, p.name, p.type, p.group || '', p.terms ?? 0, p.limit ?? 0]);
  if (typeId === 'items') return ITEMS.map((i) => [i.code, i.name, i.unit || '', i.group || '', i.salePrice ?? 0, i.purchasePrice ?? 0, i.tracked ? 'yes' : 'no', i.barcode || '']);
  if (typeId === 'assets') return ASSETS.map((a) => [a.code, a.name, a.category, a.date || a.inService || '', a.inService || a.date || '', assetCost(a) || a.cost || 0, assetAccumulated(a) || 0, assetRevaluation(a) || 0, assetImpairment(a) || 0, a.life || 0, a.method || '', a.rate || 0, a.location || '', a.custodian || '', a.supplier || '', a.invoiceRef || '']);
  return [];
}
function canonicalCsv(typeId, ctx) {
  const type = templateFor(typeId);
  if (!type) throw new Error('Unknown canonical dataset.');
  const rows = canonicalRows(typeId, ctx);
  return {type, rows, csv: [type.columns.map(cell).join(','), ...rows.map((row) => row.map(cell).join(','))].join('\r\n')};
}
function verifyRoundTrip(typeId, ctx) {
  const {type, rows, csv} = canonicalCsv(typeId, ctx);
  const parsed = parseCsv(csv);
  const differences = [];
  if (parsed.headers.join('|') !== type.columns.join('|')) differences.push('Header row changed');
  if (parsed.rows.length !== rows.length) differences.push(`Row count ${rows.length} → ${parsed.rows.length}`);
  parsed.rows.forEach((cells, i) => rows[i].forEach((value, j) => {
    if (String(cells[j] ?? '') !== String(value ?? '')) differences.push(`Row ${i + 2} · ${type.columns[j]}`);
  }));
  return {type: typeId, label: type.label, rows: rows.length, columns: parsed.headers.length, differences, ok: differences.length === 0, at: '2026-11-30 12:00'};
}

const FIELD_HELP = {
  Code:'Unique code. Accounts use six digits; parties/items use the business code.', Name:'Display name used in registers and selectors.', Head:'Accounting class: asset, liability, equity, income or expense.', Group:'Accounting or master group.', Control:'Control type for a control account (cash, bank, receivable, payable, tax, advance, clearing).', Currency:'ISO currency code; PKR in this fixture.',
  Type:'Sales invoice or Purchase bill, or customer/supplier for parties.', 'Party code':'Existing party code or exact party name.', Reference:'Unique document reference retained as the source identity.', Date:'YYYY-MM-DD document/effective date.', 'Document date':'YYYY-MM-DD original document date.', 'Due date':'YYYY-MM-DD due date; used by ageing.', Amount:'Gross or original amount in PKR.', Tax:'Tax amount included in the amount.', Notes:'Safe source note; do not include secrets or full confidential records.',
  Item:'Tracked item code for stock documents.', 'Item code':'Existing item code.', Description:'Line or document description.', Quantity:'Positive decimal quantity.', 'Unit price':'Unit price in PKR.', 'Discount %':'Line discount percentage, 0–100.', 'Tax %':'Line tax percentage, 0–100.', 'Account code':'Active ledger account for the line.', Line:'Line number/reference within the document.', Warehouse:'Existing warehouse code.', 'Unit cost':'Opening unit cost in PKR.', Batch:'Batch/lot identifier.', Expiry:'YYYY-MM-DD batch expiry.', 'Life years':'Useful life in years; converted to months for depreciation.', Method:'straight line or reducing balance.', 'Acquisition date':'YYYY-MM-DD acquisition date.', 'In-service date':'YYYY-MM-DD in-service date.', Cost:'Original cost in PKR.', 'Accumulated depreciation':'Opening accumulated depreciation.', Revaluation:'Opening revaluation amount.', Impairment:'Opening impairment amount.', Location:'Existing location/branch code.', Custodian:'Responsible person.', Supplier:'Supplier name or code.', Salary:'Confidential salary amount; restricted field.', Email:'Contact email.', Phone:'Contact phone.', Department:'Employee department.', Position:'Job title.', 'Join date':'YYYY-MM-DD employment start.'};
const REQUIRED_FIELDS = new Set(['Code','Name','Head','Type','Party code','Reference','Date','Document date','Amount','Quantity','Unit price','Item code','Description','Salary','Department','Join date']);
function fieldDictionary() {
  return `<section class="panel"><div class="panel-head"><h2>Field dictionary</h2><span class="badge">Generated from accepted schemas</span></div><div class="table-scroll"><table><thead><tr><th>Import type</th><th>Field</th><th>Meaning / type</th><th>Required</th><th>Example</th></tr></thead><tbody>${IMPORT_TYPES.flatMap((t) => t.columns.map((c) => `<tr><td>${esc(t.label)}</td><td class="mono">${esc(c)}</td><td>${esc(FIELD_HELP[c] || 'Accepted typed value for this import; see the backend field contract.')}</td><td>${REQUIRED_FIELDS.has(c) ? badge('Yes', 'warn') : 'No'}</td><td class="secondary">${esc(c === 'Code' ? '501099' : c === 'Date' || c.includes('date') || c === 'Expiry' ? '2026-11-30' : c === 'Quantity' ? '1' : c === 'Amount' || c.includes('price') || c === 'Cost' ? '100.00' : c === 'Tax %' || c === 'Discount %' ? '10' : 'Example value')}</td></tr>`)).join('')}</tbody></table></div><div class="table-footer">Templates and dictionaries derive from the supported import contracts. A required field that is missing or invalid blocks the whole batch; values are validated against authoritative masters and accounts.</div></section>`;
}

function templates() {
  return `${tabs()}<section class="panel"><div class="panel-head"><h2>Data templates</h2><span class="badge">${IMPORT_TYPES.length} templates</span></div>
    <div class="table-scroll"><table><thead><tr><th>Import type</th><th>Columns</th><th>Handling</th><th></th></tr></thead><tbody>${IMPORT_TYPES.map((t) => `<tr><td><strong>${esc(t.label)}</strong><small class="secondary">${esc(t.id)}</small></td><td>${t.columns.map(esc).join(' · ')}</td><td>${t.opening ? badge('Opening — reconciliation required', 'warn') : badge('Master / document', 'good')}</td><td><button type="button" class="text-button" data-import-download="${t.id}">Blank template</button>${CANONICAL_TYPES.includes(t.id) ? ` <button type="button" class="text-button" data-import-export="${t.id}">Export current</button>` : ''} <button type="button" class="text-button" data-import-start="${t.id}">Use template</button></td></tr>`).join('')}</tbody></table></div>
    <div class="panel-footer table-footer">Templates contain the accepted columns only. Extra source columns are ignored after mapping; required columns must be mapped before validation.</div></section>
  <section class="panel"><div class="panel-head"><h2>Canonical round-trip</h2><div class="related">${ROUNDTRIP.length ? badge(ROUNDTRIP.filter((r) => r.ok).length + '/' + ROUNDTRIP.length + ' identical', ROUNDTRIP.every((r) => r.ok) ? 'good' : 'warn') : badge('Not verified')}<button type="button" class="button primary" data-import-roundtrip>Verify all</button></div></div>
    <div class="table-scroll"><table><thead><tr><th>Dataset</th><th class="numeric">Rows</th><th class="numeric">Columns</th><th>Result</th><th>Differences</th><th></th></tr></thead><tbody>${(ROUNDTRIP.length ? ROUNDTRIP : CANONICAL_TYPES.map((id) => ({type: id, label: templateFor(id).label, rows: null, columns: null, ok: null, differences: []}))).map((r) => `<tr><td>${esc(r.label)}<small class="secondary">${esc(r.type)}</small></td><td class="numeric">${r.rows === null ? '—' : r.rows}</td><td class="numeric">${r.columns === null ? '—' : r.columns}</td><td>${r.ok === null ? badge('Not run') : r.ok ? badge('Identical', 'good') : badge('Difference', 'warn')}</td><td class="secondary">${esc(r.differences.length ? r.differences.slice(0, 3).join(' · ') : '—')}</td><td><button type="button" class="text-button" data-import-export="${r.type}">Export current</button></td></tr>`).join('')}</tbody></table></div>
    <div class="panel-body"><p class="form-note">The canonical schema check exports current master records, re-parses the CSV and compares every cell. It proves schema, quoting, dates, decimals and row fidelity; successful import into a disposable fixture is tested separately in the domain suite. Duplicate-file protection and record validation remain separate controls.</p></div></section>
  ${fieldDictionary()}`;
}

function validationView() {
  return `${tabs()}<section class="panel"><div class="panel-head"><h2>Validation and reconciliation</h2><div class="related">${badge(IMPORT_ATTEMPTS.length + ' rejected validations')}<button type="button" class="button primary" data-import-start="${esc(TYPE)}">New import</button></div></div>
    <div class="table-scroll"><table><thead><tr><th>Attempt</th><th>Type</th><th class="numeric">Rows</th><th class="numeric">Errors</th><th>Status</th><th>Open</th></tr></thead><tbody>${IMPORT_ATTEMPTS.slice().reverse().map((b) => `<tr class="row-link" data-import-batch="${esc(b.number)}"><td class="mono">${esc(b.number)}</td><td>${esc(b.label)}</td><td class="numeric">${b.rowCount}</td><td class="numeric">${b.errorCount}</td><td>${badge('Rejected — no records written', 'warn')}</td><td>Open row errors</td></tr>`).join('') || '<tr><td colspan="6">No validation failures retained. Current errors appear below after validation.</td></tr>'}</tbody></table></div>
    <div class="table-footer">Errors are row-level and are retained with the source signature. Correct the file, revalidate and confirm; invalid rows never partially import.</div></section>
    ${VALIDATION && !VALIDATION.valid ? `<section class="panel"><div class="panel-head"><h2>Current validation</h2>${badge(VALIDATION.errors.length + ' errors', 'warn')}</div><div class="panel-body error" role="alert">${VALIDATION.errors.map((x) => `<p>${x.row ? 'Row ' + x.row + ': ' : ''}${esc(x.message)}</p>`).join('')}</div>${batchRowsTable({results: VALIDATION.rows, errors: VALIDATION.errors})}</section>` : ''}`;
}

export function view(tab = 'new', code = '', ctx = {}) {
  TAB = TABS.some(([id]) => id === tab) ? tab : 'new';
  if (tab === 'history') BATCH = code || '';
  if (TAB === 'new') return newImport();
  if (TAB === 'history') return history();
  if (TAB === 'opening') return opening();
  if (TAB === 'templates') return templates();
  return validationView();
}

/* ----------------------------------------------------------- apply handlers */
function accountFromRow(v, ctx) {
  const type = String(v.Head || '').trim().toLowerCase();
  const group = String(v.Group || '').trim() || ((ctx.groups || []).find((g) => g.class === type) || {}).name || type;
  return {code: String(v.Code).trim(), name: String(v.Name).trim(), type, group, control: String(v.Control || '').trim().toLowerCase(), subtype: '', currency: String(v.Currency || 'PKR').trim() || 'PKR', active: true};
}
function applyRows(typeId, rows, ctx, batchNo) {
  const accounts = ctx.accounts ? ctx.accounts() : [];
  const addAccount = ctx.addAccount || ((a) => { throw new Error('The chart of accounts is not connected.'); });
  if (typeId === 'opening-gl') {
    const id = 'IMP-' + batchNo + '-GL';
    const lines = rows.map((v) => ({account: String(v['Account code']).trim(), party: '', debit: round2(v.Debit), credit: round2(v.Credit), description: String(v.Narrative || 'Opening balance')}));
    postJournal({id, date: String(rows[0].Date), narrative: 'Opening general-ledger import ' + batchNo, party: '', source: 'Import', subtype: 'Opening', lines, reference: batchNo});
    return rows.map((v, i) => id + ':L' + String(i + 1).padStart(3, '0'));
  }
  const multiDocumentRefs = new Map();
  return rows.map((v, i) => {
    if (typeId === 'coa') { const account = accountFromRow(v, ctx); addAccount(account); return account.code; }
    if (typeId === 'parties') {
      const code = String(v.Code).trim();
      PARTIES.push({code, name: String(v.Name).trim(), type: String(v.Type).trim().toLowerCase(), group: String(v.Group || '').trim() || 'Imported', terms: Number(v['Terms (days)'] || 0), limit: Number(v['Credit limit'] || 0), status: 'Active', taxId: '', projects: [], locations: []});
      return code;
    }
    if (typeId === 'items') {
      const code = String(v.Code).trim();
      const unit = String(v.Unit || '').trim() || 'each';
      const decimalsRaw = v['Quantity decimals'] ?? v['Qty decimals'] ?? v.Decimals;
      const decimals = decimalsRaw !== undefined && decimalsRaw !== '' && Number.isInteger(Number(decimalsRaw)) ? Number(decimalsRaw) : null;
      if (decimals !== null && (decimals < 0 || decimals > 6)) throw new Error(`Item ${code} quantity decimals must be from 0 to 6.`);
      ITEMS.push({code, name: String(v.Name).trim(), group: String(v.Group || '').trim() || 'Imported', unit, description: '', income: '402001', expense: '502001', tax: 'TAX-0001', salesTax: 'TAX-0001', purchaseTax: '', tracked: ['yes', 'true', '1'].includes(String(v.Tracked).toLowerCase()), salePrice: round2(v['Sale price']), purchasePrice: round2(v.Cost), reorder: 0, leadTime: 0, ...(decimals === null ? {} : {quantityPrecision: decimals, qtyDecimals: decimals}), status: 'Active', batchPolicy: 'optional', batchMethod: 'fifo', barcode: String(v.Barcode || '').trim()});
      return code;
    }
    if (typeId === 'opening-receivables' || typeId === 'opening-payables') {
      const kind = typeId === 'opening-receivables' ? 'sales' : 'purchase';
      if (!ctx.addImportedInvoice) throw new Error('Opening documents are not connected.');
      return ctx.addImportedInvoice({kind, party: String(v['Party code']).trim(), date: String(v['Document date']), due: String(v['Due date'] || v['Document date']), amount: round2(v['Original amount']), reference: String(v.Reference).trim(), description: String(v.Notes || 'Opening balance'), opening: true});
    }
    if (typeId === 'opening-inventory') {
      const item = ITEMS.find((x) => x.code === String(v['Item code']).trim());
      const date = String(v.Date);
      const qty = Number(v.Quantity), unitCost = round2(v['Unit cost']);
      const batchRef = String(v.Batch || '').trim() || 'IMP-' + batchNo + '-B' + (i + 1);
      if (item.tracked) forceBatchTracking(item.code);
      const received = commandStockReceipt({item: item.code, warehouse: String(v.Warehouse).trim(), qty, unitCost, date, source: 'Opening import', reference: String(v.Reference || batchNo), reason: 'Opening stock', expiry: String(v.Expiry || ''), batchId: batchRef, openingEquity: true}, {type: 'import', recordId: batchNo});
      return received.documents[0].batch || batchRef;
    }
    if (typeId === 'assets') {
      const code = String(v.Code).trim(), category = String(v.Category).trim();
      const cat = ASSET_CATEGORIES.find((c) => c.code === category) || ASSET_CATEGORIES[0];
      const date = String(v['Acquisition date']), inService = String(v['In-service date']);
      if (inService && date && inService < date) throw new Error(`Asset ${code} has an in-service date before acquisition.`);
      const cost = round2(v.Cost), accum = round2(v['Accumulated depreciation']), revaluation = round2(v.Revaluation), impairment = round2(v.Impairment);
      ASSETS.push({code, name: String(v.Name).trim(), category: cat.code, location: String(v.Location || 'HQ').trim(), custodian: String(v.Custodian || '').trim(), date, inService, cost, residual: 0, life: Number(v['Life years'] || cat.life || 1), method: String(v.Method || cat.method || 'straight line').trim().toLowerCase(), rate: Number(v.Rate || cat.rate || 0), status: 'in use', serial: '', supplier: String(v.Supplier || '').trim(), invoiceRef: String(v.Document || '').trim(), condition: 'good', notes: 'Opening import ' + batchNo, openingImported: true});
      ASSET_MOVEMENTS.push({id: 'AM-IMP-' + batchNo + '-C' + (i + 1), asset: code, date, type: 'acquisition', amount: cost, source: 'Opening import', reference: batchNo, notes: 'Opening acquisition cost'});
      if (accum) ASSET_MOVEMENTS.push({id: 'AM-IMP-' + batchNo + '-D' + (i + 1), asset: code, date: inService, type: 'opening depreciation', amount: accum, component: 'cost', source: 'Opening import', reference: batchNo, notes: 'Opening accumulated depreciation'});
      if (revaluation) ASSET_MOVEMENTS.push({id: 'AM-IMP-' + batchNo + '-R' + (i + 1), asset: code, date, type: 'revaluation', amount: revaluation, source: 'Opening import', reference: batchNo, notes: 'Opening revaluation'});
      if (impairment) ASSET_MOVEMENTS.push({id: 'AM-IMP-' + batchNo + '-I' + (i + 1), asset: code, date, type: 'impairment', amount: impairment, source: 'Opening import', reference: batchNo, notes: 'Opening impairment'});
      const equity = round2(cost + revaluation - accum - impairment);
      postJournal({id: 'IMP-' + batchNo + '-AST' + (i + 1), date, narrative: 'Opening asset · ' + String(v.Name).trim(), party: '', source: 'Import', subtype: 'Opening', lines: [{account: cat.assetAccount, party: '', debit: round2(cost + revaluation), credit: 0}, ...(accum ? [{account: cat.depAccount, party: '', debit: 0, credit: accum}] : []), ...(impairment ? [{account: cat.impairAccount || '107001', party: '', debit: 0, credit: impairment}] : []), {account: '301001', party: '', debit: 0, credit: equity}], reference: batchNo});
      return code;
    }
    if (typeId === 'employees') {
      const code = String(v.Code).trim();
      EMPLOYEES.push({code, name: String(v.Name).trim(), department: String(v.Department).trim(), position: String(v.Position || '').trim(), manager: '', join: String(v['Join date']), separation: '', status: 'Active', email: String(v.Email || '').trim(), phone: String(v.Phone || '').trim(), address: '', bank: '', taxId: '', calendar: 'CAL-MON-FRI', salary: Number(v.Salary || 0), structure: 'STR-PERM', notes: 'Imported ' + batchNo});
      return code;
    }
    if (typeId === 'documents-lines') {
      if (!ctx.addImportedInvoice) throw new Error('Transaction documents are not connected.');
      const kind = String(v.Type).trim().toLowerCase().startsWith('sales') ? 'sales' : 'purchase';
      const ref = String(v.Reference).trim();
      const key = kind + '|' + ref;
      if (multiDocumentRefs.has(key)) return multiDocumentRefs.get(key);
      const documentLines = rows.filter((row) => String(row.Type).trim().toLowerCase().startsWith(kind) && String(row.Reference).trim() === ref);
      const created = ctx.addImportedInvoice({kind, party: String(v['Party code']).trim(), date: String(v.Date), due: String(v['Due date'] || v.Date), reference: ref, description: String(v.Notes || 'Imported multi-line document'), opening: false, lines: documentLines.map((row) => ({item: String(row['Item code'] || '').trim(), description: String(row.Description || '').trim(), quantity: Number(row.Quantity) || 0, price: Number(row['Unit price']) || 0, discount: Number(row['Discount %']) || 0, tax: Number(row['Tax %']) || 0, account: String(row['Account code'] || '').trim()}))});
      multiDocumentRefs.set(key, created);
      return created;
    }
    if (typeId === 'documents') {
      if (!ctx.addImportedInvoice) throw new Error('Transaction documents are not connected.');
      const kind = String(v.Type).trim().toLowerCase().startsWith('sales') ? 'sales' : 'purchase';
      return ctx.addImportedInvoice({kind, party: String(v['Party code']).trim(), date: String(v.Date), due: String(v['Due date'] || v.Date), amount: round2(v.Amount), tax: round2(v.Tax), reference: String(v.Reference).trim(), description: String(v.Notes || 'Imported transaction'), opening: false});
    }
    throw new Error('Unsupported import type ' + typeId);
  });
}

export function commandImportCommit(payload = {}) {
  const ctx = ACTIVE_IMPORT_CTX;
  if (!ctx) throw new Error('The import service has no active business context. Open Import under Controls and retry.');
  const type = String(payload.type || '').trim();
  if (!type) throw new Error('Choose a supported import type.');
  const text = String(payload.text || '');
  if (!text.trim()) throw new Error('The import file is empty.');
  const mapping = payload.mapping && typeof payload.mapping === 'object' ? payload.mapping : {};
  const context = {accounts: ctx.accounts ? ctx.accounts() : [], groups: ctx.groups || [], parties: PARTIES, items: ITEMS, warehouses: WAREHOUSES, assets: ASSETS, categories: ASSET_CATEGORIES, employees: EMPLOYEES, batches: BATCHES, invoices: ctx.invoices ? ctx.invoices() : []};
  const validation = validateImport({type, text, mapping, ctx: context});
  if (!validation.valid) return {ok: false, status: 'rejected', reason: validation.errors.map((entry) => `${entry.row ? 'Row ' + entry.row + ': ' : ''}${entry.message}`).join('; '), errors: validation.errors, validation};
  const batch = commitImport({validation, filename: String(payload.filename || ''), apply: (rows, number) => applyRows(type, rows, ctx, number)});
  return {ok: true, status: 'completed', documents: [{type: 'import-batch', id: batch.number, state: 'completed'}], totals: {rows: batch.rowCount}, validation, batch, message: `${batch.number} imported: ${batch.rowCount} rows. Created references are retained in import history.`};
}

export function bind(render, notify, navigate, ctx = {}) {
  ACTIVE_IMPORT_CTX = ctx;
  document.querySelectorAll('[data-import-tab]').forEach((b) => b.addEventListener('click', () => navigate({module: 'import', tab: b.dataset.importTab})));
  document.querySelectorAll('[data-import-start]').forEach((b) => b.addEventListener('click', () => { TYPE = b.dataset.importStart; CSV_TEXT = ''; FILENAME = ''; MAPPING = {}; VALIDATION = null; HEADERS = []; BATCH = ''; TAB = 'new'; navigate({module: 'import', tab: 'new'}); }));
  document.querySelectorAll('[data-import-template]').forEach((b) => b.addEventListener('click', () => download('SA7EN-import-' + TYPE + '.csv', templateCsv(TYPE))));
  document.querySelectorAll('[data-import-download]').forEach((b) => b.addEventListener('click', () => download('SA7EN-import-' + b.dataset.importDownload + '.csv', templateCsv(b.dataset.importDownload))));
  document.querySelectorAll('[data-import-export]').forEach((b) => b.addEventListener('click', () => {
    try { const out = canonicalCsv(b.dataset.importExport, ctx); download('SA7EN-current-' + b.dataset.importExport + '.csv', out.csv); notify(`${out.rows.length} current ${out.type.label.toLowerCase()} rows exported with the canonical columns.`); }
    catch (error) { notify(error.message); }
  }));
  document.querySelectorAll('[data-import-roundtrip]').forEach((b) => b.addEventListener('click', () => {
    try { ROUNDTRIP = CANONICAL_TYPES.map((id) => verifyRoundTrip(id, ctx)); render(); notify(`${ROUNDTRIP.filter((r) => r.ok).length} of ${ROUNDTRIP.length} canonical round-trips are identical.`); }
    catch (error) { notify(error.message); }
  }));
  document.querySelectorAll('[data-import-batch]').forEach((row) => row.addEventListener('click', () => navigate({module: 'import', tab: 'history', code: row.dataset.importBatch})));
  document.querySelector('[data-import-history]')?.addEventListener('click', () => navigate({module: 'import', tab: 'history'}));
  document.querySelector('[data-import-type]')?.addEventListener('change', (ev) => { TYPE = ev.target.value; MAPPING = {}; VALIDATION = null; HEADERS = []; CSV_TEXT = ''; FILENAME = ''; render(); });
  document.querySelector('[data-import-file]')?.addEventListener('change', (ev) => {
    const file = ev.target.files && ev.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { CSV_TEXT = String(reader.result || ''); FILENAME = file.name; VALIDATION = null; MAPPING = {}; HEADERS = []; render(); };
    reader.onerror = () => notify('The file could not be read. Paste the CSV content instead.');
    reader.readAsText(file);
  });
  document.querySelector('[data-import-csv]')?.addEventListener('input', (ev) => { CSV_TEXT = ev.target.value; });
  document.querySelectorAll('[data-import-map]').forEach((select) => select.addEventListener('change', () => { MAPPING[select.dataset.importMap] = Number(select.value); VALIDATION = null; }));
  const runValidation = () => {
    try {
      const text = document.querySelector('[data-import-csv]')?.value ?? CSV_TEXT;
      CSV_TEXT = text;
      const mapping = {};
      document.querySelectorAll('[data-import-map]').forEach((select) => { mapping[select.dataset.importMap] = Number(select.value); });
      if (Object.keys(mapping).length) MAPPING = mapping;
      const validation = validateImport({
        type: TYPE, text, mapping: MAPPING,
        ctx: {accounts: ctx.accounts ? ctx.accounts() : [], groups: ctx.groups || [], parties: PARTIES, items: ITEMS, warehouses: WAREHOUSES, assets: ASSETS, categories: ASSET_CATEGORIES, employees: EMPLOYEES, batches: BATCHES, invoices: ctx.invoices ? ctx.invoices() : []},
      });
      HEADERS = validation.headers;
      if (!Object.keys(MAPPING).length) MAPPING = autoMapping(TYPE, validation.headers);
      VALIDATION = validation;
      if (!validation.valid) recordAttempt(validation, FILENAME);
      render();
      notify(validation.valid ? `${validation.rowCount} rows validated. Review the preview and confirm.` : `${validation.errors.length} validation errors need correction.`);
    } catch (error) { notify(error.message); }
  };
  document.querySelector('[data-import-validate]')?.addEventListener('click', runValidation);
  document.querySelector('[data-import-revalidate]')?.addEventListener('click', runValidation);
  document.querySelector('[data-import-reset]')?.addEventListener('click', () => { CSV_TEXT = ''; FILENAME = ''; MAPPING = {}; VALIDATION = null; HEADERS = []; render(); });
  document.querySelector('[data-import-confirm]')?.addEventListener('click', () => {
    if (!VALIDATION) return;
    try {
      const result = commandImportCommit({type: TYPE, text: CSV_TEXT, filename: FILENAME, mapping: MAPPING});
      if (!result.ok) throw new Error(result.reason);
      VALIDATION = null; CSV_TEXT = ''; FILENAME = ''; MAPPING = {}; HEADERS = [];
      notify(result.message);
      navigate({module: 'import', tab: 'history', code: result.documents[0].id});
    } catch (error) { notify(error.message); }
  });
}
