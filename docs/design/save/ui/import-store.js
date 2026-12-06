// Central import module domain: templates, CSV mapping, validation, batch
import {can} from './access-store.js';
// history and duplicate protection. Applying rows is delegated to the caller
// so imports use the same master/report stores as manual entry.
import {registerArray, registerValue, runTransaction} from './transaction.js';
import {postingProblem} from './periods.js';

export const IMPORT_TYPES = [
  {id: 'coa', label: 'Chart of accounts', opening: false, columns: ['Code', 'Name', 'Head', 'Group', 'Control', 'Currency']},
  {id: 'parties', label: 'Customers and suppliers', opening: false, columns: ['Code', 'Name', 'Type', 'Group', 'Terms (days)', 'Credit limit']},
  {id: 'items', label: 'Items and warehouses', opening: false, columns: ['Code', 'Name', 'Unit', 'Group', 'Sale price', 'Cost', 'Tracked', 'Barcode', 'Quantity decimals']},
  {id: 'opening-receivables', label: 'Opening receivables', opening: true, columns: ['Party code', 'Reference', 'Document date', 'Due date', 'Original amount', 'Notes']},
  {id: 'opening-payables', label: 'Opening payables', opening: true, columns: ['Party code', 'Reference', 'Document date', 'Due date', 'Original amount', 'Notes']},
  {id: 'opening-gl', label: 'Opening general ledger', opening: true, columns: ['Account code', 'Reference', 'Date', 'Debit', 'Credit', 'Narrative']},
  {id: 'opening-inventory', label: 'Opening inventory and batches', opening: true, columns: ['Item code', 'Warehouse', 'Quantity', 'Unit cost', 'Batch', 'Expiry', 'Date', 'Reference']},
  {id: 'assets', label: 'Fixed assets and historical balances', opening: true, columns: ['Code', 'Name', 'Category', 'Acquisition date', 'In-service date', 'Cost', 'Accumulated depreciation', 'Revaluation', 'Impairment', 'Life years', 'Method', 'Rate', 'Location', 'Custodian', 'Supplier', 'Document']},
  {id: 'employees', label: 'Employees and opening HR data', opening: true, columns: ['Code', 'Name', 'Department', 'Position', 'Join date', 'Salary', 'Email', 'Phone']},
  {id: 'documents', label: 'Supported transaction documents', opening: false, columns: ['Type', 'Party code', 'Reference', 'Date', 'Due date', 'Amount', 'Tax', 'Notes']},
  {id: 'documents-lines', label: 'Multi-line invoices and bills', opening: false, columns: ['Type', 'Party code', 'Reference', 'Date', 'Due date', 'Line', 'Item code', 'Description', 'Quantity', 'Unit price', 'Discount %', 'Tax %', 'Account code', 'Notes']},
];

export const IMPORT_BATCHES = [];
export const IMPORT_ATTEMPTS = [];
export const IMPORT_SEQ = {value: 0};
registerArray(IMPORT_BATCHES, 'import-batches');
registerArray(IMPORT_ATTEMPTS, 'import-attempts');
registerValue(() => IMPORT_SEQ.value, (v) => { IMPORT_SEQ.value = v; }, 'import-sequence');

export const templateFor = (id) => IMPORT_TYPES.find((t) => t.id === id) || null;
export const batchByNumber = (number) => IMPORT_BATCHES.find((b) => b.number === number) || null;

const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/[\s_]+/g, ' ');

/** RFC-shaped CSV parser: quoted fields, doubled quotes and CRLF. */
export function parseCsv(text) {
  const clean = String(text ?? '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < clean.length; i += 1) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { field += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i += 1;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  while (rows.length && rows[rows.length - 1].every((v) => String(v).trim() === '')) rows.pop();
  const [header = [], ...data] = rows;
  return {headers: header.map((h) => String(h).trim()), rows: data.filter((r) => r.some((v) => String(v).trim() !== ''))};
}

export function autoMapping(typeId, headers) {
  const t = templateFor(typeId);
  if (!t) return {};
  return Object.fromEntries(t.columns.map((column) => {
    const found = headers.findIndex((h) => norm(h) === norm(column));
    return [column, found];
  }));
}

export function templateCsv(typeId) {
  const t = templateFor(typeId);
  if (!t) return '';
  return t.columns.map((c) => '"' + c.replaceAll('"', '""') + '"').join(',') + '\r\n';
}

const money = (v) => {
  const n = Number(String(v ?? '').replaceAll(',', ''));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(String(v))) && new Date(String(v)).toISOString().slice(0, 10) === String(v);
const text = (v) => String(v ?? '').trim();
const truthy = (v) => ['yes', 'true', '1', 'y', 'tracked'].includes(norm(v));

function hashRows(type, rows) {
  const body = type + '|' + rows.map((r) => Object.values(r).map(text).join('|')).join('\n');
  let h = 5381;
  for (let i = 0; i < body.length; i += 1) h = ((h * 33) ^ body.charCodeAt(i)) >>> 0;
  return 'IMP-H-' + h.toString(16).toUpperCase();
}

export function existingSignature(signature) {
  return IMPORT_BATCHES.find((b) => b.signature === signature && b.state === 'completed') || null;
}

/**
 * Validate a mapped import without mutating business records.
 * ctx: {accounts, groups, parties, items, warehouses, assets, employees, batches, invoices}
 */
export function validateImport({type: typeId, text: csvText, mapping = {}, ctx = {}}) {
  const type = templateFor(typeId);
  if (!type) throw new Error('Choose a supported import type.');
  const parsed = parseCsv(csvText);
  if (!parsed.headers.length) throw new Error('The file has no header row.');
  const map = Object.keys(mapping).length ? mapping : autoMapping(typeId, parsed.headers);
  const missing = type.columns.filter((c) => map[c] === undefined || map[c] === null || Number(map[c]) < 0 || Number(map[c]) >= parsed.headers.length);
  if (missing.length) throw new Error(`Map every required column. Missing: ${missing.join(', ')}.`);
  const rows = parsed.rows.map((cells, index) => ({row: index + 2, values: Object.fromEntries(type.columns.map((c) => [c, cells[Number(map[c])] ?? '']))}));
  const errors = [];
  const results = [];
  const seen = new Set();
  const groupsByDocument = new Map();
  const accounts = ctx.accounts || [];
  const groups = ctx.groups || [];
  const parties = ctx.parties || [];
  const items = ctx.items || [];
  const warehouses = ctx.warehouses || [];
  const assets = ctx.assets || [];
  const employees = ctx.employees || [];
  const categories = ctx.categories || [];
  const batches = ctx.batches || [];
  const invoices = ctx.invoices || [];

  const requireText = (values, key, row, list) => { if (!text(values[key])) list.push(`${key} is required`); };
  const requireNumber = (values, key, row, list, {min = 0, positive = false} = {}) => {
    const n = money(values[key]);
    if (!Number.isFinite(n)) list.push(`${key} must be a number`);
    else if (positive && !(n > 0)) list.push(`${key} must be greater than zero`);
    else if (n < min) list.push(`${key} cannot be below ${min}`);
  };
  const requireDate = (values, key, list) => { if (!isDate(values[key])) list.push(`${key} must be YYYY-MM-DD`); };

  for (const row of rows) {
    const v = row.values;
    const rowErrors = [];
    if (typeId === 'coa') {
      const code = text(v.Code);
      if (!/^\d{6}$/.test(code)) rowErrors.push('Code must be exactly six digits');
      if (accounts.some((a) => a.code === code)) rowErrors.push(`Account ${code} already exists`);
      if (seen.has(code)) rowErrors.push(`Account ${code} is duplicated in the file`);
      seen.add(code);
      requireText(v, 'Name', row.row, rowErrors);
      const head = norm(v.Head);
      if (!['asset', 'liability', 'equity', 'income', 'expense'].includes(head)) rowErrors.push('Head must be asset, liability, equity, income or expense');
      const group = text(v.Group);
      if (group && groups.length && !groups.some((g) => norm(g.name) === norm(group) && (!g.class || norm(g.class) === head))) rowErrors.push(`Group ${group} does not belong to ${head}`);
      const control = norm(v.Control);
      if (control && !['cash', 'bank', 'receivable', 'payable', 'tax', 'advance', 'clearing'].includes(control)) rowErrors.push('Control is not a supported control type');
    } else if (typeId === 'parties') {
      const code = text(v.Code), name = text(v.Name), kind = norm(v.Type);
      if (!code) rowErrors.push('Code is required');
      if (!name) rowErrors.push('Name is required');
      if (parties.some((p) => p.code === code || norm(p.name) === norm(name))) rowErrors.push('Party code or name already exists');
      if (seen.has(code)) rowErrors.push('Party code is duplicated in the file');
      seen.add(code);
      if (!['customer', 'supplier'].includes(kind)) rowErrors.push('Type must be customer or supplier');
      if (text(v['Terms (days)']) !== '') requireNumber(v, 'Terms (days)', row.row, rowErrors);
      if (text(v['Credit limit']) !== '') requireNumber(v, 'Credit limit', row.row, rowErrors);
    } else if (typeId === 'items') {
      const code = text(v.Code);
      if (!code) rowErrors.push('Code is required');
      if (items.some((i) => i.code === code)) rowErrors.push('Item code already exists');
      if (seen.has(code)) rowErrors.push('Item code is duplicated in the file');
      seen.add(code);
      requireText(v, 'Name', row.row, rowErrors);
      requireNumber(v, 'Sale price', row.row, rowErrors);
      requireNumber(v, 'Cost', row.row, rowErrors);
      if (text(v.Tracked) !== '' && !['yes', 'no', 'true', 'false', '1', '0'].includes(norm(v.Tracked))) rowErrors.push('Tracked must be yes or no');
      const decimalsRaw = text(v['Quantity decimals'] || v['Qty decimals'] || v.Decimals);
      if (decimalsRaw !== '' && (!Number.isInteger(Number(decimalsRaw)) || Number(decimalsRaw) < 0 || Number(decimalsRaw) > 6)) rowErrors.push('Quantity decimals must be an integer from 0 to 6');
    } else if (typeId === 'opening-receivables' || typeId === 'opening-payables') {
      const kind = typeId === 'opening-receivables' ? 'customer' : 'supplier';
      const code = text(v['Party code']);
      const party = parties.find((p) => p.code === code || norm(p.name) === norm(code));
      if (!party) rowErrors.push(`Party ${code || '(blank)'} was not found`);
      else if (party.type !== kind) rowErrors.push(`${party.name} is not a ${kind}`);
      const ref = text(v.Reference);
      if (!ref) rowErrors.push('Reference is required');
      if (invoices.some((i) => i.id === ref)) rowErrors.push(`Document ${ref} already exists`);
      if (seen.has(ref)) rowErrors.push('Reference is duplicated in the file');
      seen.add(ref);
      requireDate(v, 'Document date', rowErrors);
      if (text(v['Due date'])) requireDate(v, 'Due date', rowErrors);
      requireNumber(v, 'Original amount', row.row, rowErrors, {positive: true});
    } else if (typeId === 'opening-gl') {
      const code = text(v['Account code']);
      if (!accounts.some((a) => a.code === code && a.active !== false)) rowErrors.push(`Account ${code || '(blank)'} is not active`);
      requireDate(v, 'Date', rowErrors);
      const dr = money(v.Debit), cr = money(v.Credit);
      if (!Number.isFinite(dr) || !Number.isFinite(cr)) rowErrors.push('Debit and credit must be numbers');
      else if (!((dr > 0 && cr === 0) || (cr > 0 && dr === 0))) rowErrors.push('Each row needs exactly one positive debit or credit');
    } else if (typeId === 'opening-inventory') {
      const item = text(v['Item code']);
      if (!items.some((i) => i.code === item)) rowErrors.push(`Item ${item || '(blank)'} was not found`);
      if (!warehouses.some((w) => w.code === text(v.Warehouse))) rowErrors.push(`Warehouse ${text(v.Warehouse) || '(blank)'} was not found`);
      requireNumber(v, 'Quantity', row.row, rowErrors, {positive: true});
      requireNumber(v, 'Unit cost', row.row, rowErrors);
      const batch = text(v.Batch);
      if (batch && batches.some((b) => b.id === batch)) rowErrors.push(`Batch ${batch} already exists`);
      if (batch && seen.has(batch)) rowErrors.push('Batch is duplicated in the file');
      if (batch) seen.add(batch);
      requireDate(v, 'Date', rowErrors);
      if (text(v.Expiry)) requireDate(v, 'Expiry', rowErrors);
    } else if (typeId === 'assets') {
      const code = text(v.Code);
      if (!code) rowErrors.push('Code is required');
      if (assets.some((a) => a.code === code)) rowErrors.push('Asset code already exists');
      if (seen.has(code)) rowErrors.push('Asset code is duplicated in the file');
      seen.add(code);
      requireText(v, 'Name', row.row, rowErrors);
      requireText(v, 'Category', row.row, rowErrors);
      if (categories.length && !categories.some((c) => c.code === text(v.Category))) rowErrors.push(`Asset category ${text(v.Category) || '(blank)'} was not found`);
      requireDate(v, 'Acquisition date', rowErrors);
      requireDate(v, 'In-service date', rowErrors);
      if (isDate(v['Acquisition date']) && isDate(v['In-service date']) && text(v['In-service date']) < text(v['Acquisition date'])) rowErrors.push('In-service date cannot precede the acquisition date');
      requireNumber(v, 'Cost', row.row, rowErrors, {positive: true});
      for (const key of ['Accumulated depreciation', 'Revaluation', 'Impairment']) if (text(v[key]) !== '') requireNumber(v, key, row.row, rowErrors);
      if (text(v['Life years']) !== '') requireNumber(v, 'Life years', row.row, rowErrors, {positive: true});
      const cost = money(v.Cost), accum = money(v['Accumulated depreciation']) || 0, reval = money(v.Revaluation) || 0, imp = money(v.Impairment) || 0;
      if (Number.isFinite(cost) && accum + imp > cost + reval + 0.005) rowErrors.push('Opening accumulated depreciation and impairment cannot exceed cost plus revaluation');
    } else if (typeId === 'employees') {
      const code = text(v.Code);
      if (!code) rowErrors.push('Code is required');
      if (employees.some((x) => x.code === code)) rowErrors.push('Employee code already exists');
      if (seen.has(code)) rowErrors.push('Employee code is duplicated in the file');
      seen.add(code);
      requireText(v, 'Name', row.row, rowErrors);
      requireText(v, 'Department', row.row, rowErrors);
      requireDate(v, 'Join date', rowErrors);
      requireNumber(v, 'Salary', row.row, rowErrors);
    } else if (typeId === 'documents-lines') {
      const kind = norm(v.Type);
      if (!['sales invoice', 'purchase bill', 'sales-invoice', 'purchase-bill'].includes(kind)) rowErrors.push('Type must be Sales invoice or Purchase bill');
      const code = text(v['Party code']);
      const party = parties.find((p) => p.code === code || norm(p.name) === norm(code));
      if (!party) rowErrors.push(`Party ${code || '(blank)'} was not found`);
      else if (kind.startsWith('sales') && party.type !== 'customer') rowErrors.push(`${party.name} is not a customer`);
      else if (kind.startsWith('purchase') && party.type !== 'supplier') rowErrors.push(`${party.name} is not a supplier`);
      const ref = text(v.Reference);
      if (!ref) rowErrors.push('Reference is required');
      if (invoices.some((i) => i.id === ref)) rowErrors.push(`Document ${ref} already exists`);
      requireDate(v, 'Date', rowErrors);
      if (text(v['Due date'])) requireDate(v, 'Due date', rowErrors);
      if (isDate(v.Date) && !(templateFor(typeId) || {}).opening) { const lock = postingProblem(text(v.Date)); if (lock) rowErrors.push(lock); }
      requireText(v, 'Description', row.row, rowErrors);
      requireNumber(v, 'Quantity', row.row, rowErrors, {positive: true});
      requireNumber(v, 'Unit price', row.row, rowErrors);
      if (text(v['Discount %'])) requireNumber(v, 'Discount %', row.row, rowErrors, {min: 0});
      if (text(v['Tax %'])) requireNumber(v, 'Tax %', row.row, rowErrors, {min: 0});
      if (text(v['Account code']) && !accounts.some((a) => a.code === text(v['Account code']) && a.active !== false)) rowErrors.push(`Account ${text(v['Account code'])} is not active`);
      const groupKey = kind + '|' + ref;
      if (!groupsByDocument.has(groupKey)) groupsByDocument.set(groupKey, []); groupsByDocument.get(groupKey).push(v);
    } else if (typeId === 'documents') {
      const kind = norm(v.Type);
      if (!['sales invoice', 'purchase bill', 'sales-invoice', 'purchase-bill'].includes(kind)) rowErrors.push('Type must be Sales invoice or Purchase bill');
      const code = text(v['Party code']);
      const part = parties.find((p) => p.code === code || norm(p.name) === norm(code));
      if (!part) rowErrors.push('Party was not found');
      else if (kind.startsWith('sales') && part.type !== 'customer') rowErrors.push('Sales documents need a customer');
      else if (kind.startsWith('purchase') && part.type !== 'supplier') rowErrors.push('Purchase documents need a supplier');
      const ref = text(v.Reference);
      if (!ref) rowErrors.push('Reference is required');
      if (invoices.some((i) => i.id === ref)) rowErrors.push(`Document ${ref} already exists`);
      if (seen.has(ref)) rowErrors.push('Reference is duplicated in the file');
      seen.add(ref);
      requireDate(v, 'Date', rowErrors);
      if (text(v['Due date'])) requireDate(v, 'Due date', rowErrors);
      if (isDate(v.Date) && !(templateFor(typeId) || {}).opening) { const lock = postingProblem(text(v.Date)); if (lock) rowErrors.push(lock); }
      requireNumber(v, 'Amount', row.row, rowErrors, {positive: true});
      if (text(v.Tax) !== '') requireNumber(v, 'Tax', row.row, rowErrors);
      const amount = money(v.Amount), tax = money(v.Tax) || 0;
      if (Number.isFinite(amount) && tax > amount + 0.005) rowErrors.push('Tax cannot exceed the document amount');
    }
    if (rowErrors.length) errors.push(...rowErrors.map((message) => ({row: row.row, message})));
    results.push({...row, errors: rowErrors, status: rowErrors.length ? 'Invalid' : 'Ready'});
  }

  if (typeId === 'opening-gl' && rows.length) {
    const debit = Math.round(rows.reduce((n, r) => n + (money(r.values.Debit) || 0), 0) * 100) / 100;
    const credit = Math.round(rows.reduce((n, r) => n + (money(r.values.Credit) || 0), 0) * 100) / 100;
    if (Math.abs(debit - credit) > 0.005) errors.push({row: 0, message: `Opening ledger is not balanced: debit ${debit.toFixed(2)} and credit ${credit.toFixed(2)}.`});
    const dates = [...new Set(rows.map((r) => text(r.values.Date)).filter(isDate))];
    if (dates.length > 1) errors.push({row: 0, message: 'Opening ledger rows must share one effective date so the batch posts as a single dated opening journal.'});
  }
  const signature = hashRows(typeId, results.map((r) => r.values));
  const duplicate = existingSignature(signature);
  if (duplicate) errors.push({row: 0, message: `This file was already imported as batch ${duplicate.number}. Duplicate imports are blocked.`});
  if (!rows.length) errors.push({row: 0, message: 'The file contains no data rows.'});

  for (const [key, rowsForDocument] of groupsByDocument) {
    const first = rowsForDocument[0]; const refs = rowsForDocument.map((r) => text(r.Reference)).filter(Boolean);
    if (refs.length !== rowsForDocument.length) continue;
    if (new Set(rowsForDocument.map((r) => norm(r.Type))).size > 1) errors.push({row: rowsForDocument[0].row, message: `Document ${refs[0]} mixes sales and purchase line types`});
    if (new Set(rowsForDocument.map((r) => norm(r['Party code']))).size > 1) errors.push({row: rowsForDocument[0].row, message: `Document ${refs[0]} has inconsistent party codes`});
    if (new Set(rowsForDocument.map((r) => text(r.Date))).size > 1) errors.push({row: rowsForDocument[0].row, message: `Document ${refs[0]} has inconsistent dates`});
    if (new Set(rowsForDocument.map((r) => text(r['Due date']))).size > 1) errors.push({row: rowsForDocument[0].row, message: `Document ${refs[0]} has inconsistent due dates`});
  }
  const totals = {};
  const sum = (key) => Math.round(rows.reduce((n, r) => n + (money(r.values[key]) || 0), 0) * 100) / 100;
  if (typeId === 'opening-receivables' || typeId === 'opening-payables') totals.amount = sum('Original amount');
  if (typeId === 'opening-gl') { totals.debit = sum('Debit'); totals.credit = sum('Credit'); }
  if (typeId === 'opening-inventory') { totals.quantity = sum('Quantity'); totals.value = Math.round(rows.reduce((n, r) => n + (money(r.values.Quantity) || 0) * (money(r.values['Unit cost']) || 0), 0) * 100) / 100; }
  if (typeId === 'assets') { totals.cost = sum('Cost'); totals.carrying = Math.round(rows.reduce((n, r) => n + (money(r.values.Cost) || 0) + (money(r.values.Revaluation) || 0) - (money(r.values['Accumulated depreciation']) || 0) - (money(r.values.Impairment) || 0), 0) * 100) / 100; }
  if (typeId === 'documents') { totals.amount = sum('Amount'); totals.tax = sum('Tax'); }
  if (typeId === 'documents-lines') { totals.amount = Math.round(rows.reduce((n, r) => n + (money(r.values.Quantity) || 0) * (money(r.values['Unit price']) || 0) * (1 - (money(r.values['Discount %']) || 0) / 100) * (1 + (money(r.values['Tax %']) || 0) / 100), 0) * 100) / 100; totals.documents = new Set(rows.map((r) => text(r.values.Reference))).size; }
  if (typeId === 'employees') totals.salary = sum('Salary');

  return {type: typeId, label: type.label, headers: parsed.headers, mapping: map, rows: results, errors, results, signature, totals, valid: errors.length === 0, rowCount: rows.length, opening: type.opening};
}

/** Retain failed validation with its row-level errors for reconciliation. */
export function recordAttempt(validation, filename = '', user = 'A. Rehman') {
  if (!validation || validation.valid) return null;
  const existing = IMPORT_ATTEMPTS.find((b) => b.signature === validation.signature);
  if (existing) { existing.filename = filename || existing.filename; existing.checkedAt = '2026-11-30'; existing.errors = validation.errors; existing.results = validation.rows; return existing; }
  const attempt = {
    number: 'IMP-VAL-' + String(IMPORT_ATTEMPTS.length + 1).padStart(3, '0'),
    type: validation.type, label: validation.label, filename: filename || 'pasted.csv', user,
    checkedAt: '2026-11-30', signature: validation.signature, rowCount: validation.rowCount,
    state: 'rejected', totals: validation.totals, mapping: validation.mapping, headers: validation.headers,
    errors: validation.errors, results: validation.rows, errorCount: validation.errors.length,
  };
  IMPORT_ATTEMPTS.push(attempt);
  return attempt;
}

/** Apply validated rows in one simulated transaction and retain the batch. */
export function commitImport({validation, filename = '', user = 'A. Rehman', apply}) {
  if (!can('import', 'new', 'create')) throw new Error('The current user is not permitted to commit imports.');
  if (!validation) throw new Error('Validate the import before confirming it.');
  if (!validation.valid) throw new Error('Resolve every validation error before importing.');
  if (typeof apply !== 'function') throw new Error('The import has no record handler.');
  const duplicate = existingSignature(validation.signature);
  if (duplicate) throw new Error(`This file was already imported as batch ${duplicate.number}.`);
  const number = 'IMP-2026-' + String(++IMPORT_SEQ.value).padStart(4, '0');
  let refs;
  runTransaction(() => {
    refs = apply(validation.rows.map((r) => r.values), number);
    if (!Array.isArray(refs) || refs.length !== validation.rows.length) throw new Error('The import handler did not return one created reference per row.');
    const batch = {
      number, type: validation.type, label: validation.label, filename: filename || 'pasted.csv',
      user, importedAt: '2026-11-30 ' + new Date().toISOString().slice(11, 19), signature: validation.signature,
      rowCount: validation.rowCount, totals: validation.totals, mapping: validation.mapping,
      headers: validation.headers, state: 'completed',
      results: validation.rows.map((r, i) => ({row: r.row, values: r.values, status: 'Imported', created: refs[i], errors: []})),
      errorCount: 0,
    };
    IMPORT_BATCHES.push(batch);
  }, 'import-commit');
  return IMPORT_BATCHES[IMPORT_BATCHES.length - 1];
}

export function importSummary() {
  const completed = IMPORT_BATCHES.filter((b) => b.state === 'completed');
  return {
    batches: completed.length,
    rows: completed.reduce((n, b) => n + b.rowCount, 0),
    opening: completed.filter((b) => (templateFor(b.type) || {}).opening).length,
    errors: completed.reduce((n, b) => n + b.errorCount, 0),
    types: IMPORT_TYPES.map((t) => ({...t, batches: completed.filter((b) => b.type === t.id).length, rows: completed.filter((b) => b.type === t.id).reduce((n, b) => n + b.rowCount, 0)})),
  };
}
