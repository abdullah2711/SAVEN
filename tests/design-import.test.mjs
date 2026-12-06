// Central import module: CSV mapping, row validation, batch history, duplicate
// protection and all-or-nothing commit. No browser or business API is used.
import test, {beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCsv, autoMapping, templateCsv, validateImport, commitImport, recordAttempt,
  IMPORT_BATCHES, IMPORT_ATTEMPTS, importSummary, templateFor,
} from '../docs/design/save/ui/import-store.js';

const accounts = () => [
  {code: '101001', name: 'Cash', type: 'asset', group: 'Cash and bank', active: true},
  {code: '301001', name: 'Owner capital', type: 'equity', group: 'Capital', active: true},
  {code: '501001', name: 'Operating expenses', type: 'expense', group: 'Operating expenses', active: true},
];
const groups = () => [
  {name: 'Cash and bank', class: 'asset'},
  {name: 'Capital', class: 'equity'},
  {name: 'Operating expenses', class: 'expense'},
];
const parties = () => [
  {code: 'CUS-101', name: 'Atlas Studio', type: 'customer'},
  {code: 'SUP-201', name: 'Willow Supplies', type: 'supplier'},
];
const items = () => [{code: 'ITM-PACK', name: 'Packaging carton', tracked: true}];
const warehouses = () => [{code: 'WH-KHI', name: 'Central warehouse'}];
const invoices = () => [{id: 'SI-2026-001'}];
const baseCtx = () => ({accounts: accounts(), groups: groups(), parties: parties(), items: items(), warehouses: warehouses(), assets: [], employees: [], batches: [], invoices: invoices()});

beforeEach(() => {
  IMPORT_BATCHES.splice(0, IMPORT_BATCHES.length);
  IMPORT_ATTEMPTS.splice(0, IMPORT_ATTEMPTS.length);
});

test('CSV parser preserves quoted commas, doubled quotes and CRLF rows', () => {
  const parsed = parseCsv('Code,Name,Note\r\n"101001","Cash, main","He said ""hello"""\r\n');
  assert.deepEqual(parsed.headers, ['Code', 'Name', 'Note']);
  assert.deepEqual(parsed.rows, [['101001', 'Cash, main', 'He said "hello"']]);
});

test('column mapping is derived from templates and can be reordered explicitly', () => {
  const headers = ['Name', 'Code', 'Head', 'Group', 'Control', 'Currency'];
  const map = autoMapping('coa', headers);
  assert.equal(map.Code, 1);
  assert.equal(map.Name, 0);
  const text = 'Name,Code,Head,Group,Control,Currency\r\nMarketing,501002,expense,Operating expenses,,PKR\r\n';
  const v = validateImport({type: 'coa', text, mapping: map, ctx: baseCtx()});
  assert.equal(v.valid, true);
  assert.equal(v.rows[0].values.Code, '501002');
  assert.equal(v.rows[0].values.Name, 'Marketing');
  assert.equal(templateFor('coa').columns.join('|'), 'Code|Name|Head|Group|Control|Currency');
  assert.match(templateCsv('coa'), /"Code","Name"/);
});

test('valid chart import commits one batch with row references and duplicate signature protection', () => {
  const text = 'Code,Name,Head,Group,Control,Currency\n501002,Marketing,expense,Operating expenses,,PKR\n';
  const v = validateImport({type: 'coa', text, ctx: baseCtx()});
  assert.equal(v.valid, true);
  const created = [];
  const batch = commitImport({validation: v, filename: 'accounts.csv', apply: (rows) => rows.map((row) => { created.push(row.Code); return row.Code; })});
  assert.equal(batch.number, 'IMP-2026-0001');
  assert.equal(batch.filename, 'accounts.csv');
  assert.equal(batch.rowCount, 1);
  assert.equal(batch.results[0].created, '501002');
  assert.deepEqual(created, ['501002']);
  assert.equal(importSummary().batches, 1);
  const duplicate = validateImport({type: 'coa', text, ctx: baseCtx()});
  assert.equal(duplicate.valid, false);
  assert.match(duplicate.errors.map((x) => x.message).join(' '), /already imported as batch IMP-2026-0001/);
  assert.throws(() => commitImport({validation: duplicate, apply: () => ['x']}), /Resolve every validation error/);
});

test('duplicate account codes are rejected against masters and within the file', () => {
  const text = 'Code,Name,Head,Group,Control,Currency\n101001,Cash copy,asset,Cash and bank,cash,PKR\n501001,One,expense,Operating expenses,,PKR\n501001,Two,expense,Operating expenses,,PKR\n';
  const v = validateImport({type: 'coa', text, ctx: baseCtx()});
  assert.equal(v.valid, false);
  const messages = v.errors.map((x) => x.message).join(' ');
  assert.match(messages, /already exists/);
  assert.match(messages, /duplicated in the file/);
});

test('opening ledger must balance and failed validation is retained without committing', () => {
  const unbalanced = 'Account code,Reference,Date,Debit,Credit,Narrative\n101001,OPEN-1,2026-07-01,1000,0,Opening cash\n301001,OPEN-1,2026-07-01,0,900,Opening capital\n';
  const v = validateImport({type: 'opening-gl', text: unbalanced, ctx: baseCtx()});
  assert.equal(v.valid, false);
  assert.match(v.errors.map((x) => x.message).join(' '), /not balanced/);
  const attempt = recordAttempt(v, 'opening.csv');
  assert.equal(attempt.state, 'rejected');
  assert.equal(IMPORT_ATTEMPTS.length, 1);
  assert.equal(IMPORT_BATCHES.length, 0);
  assert.throws(() => commitImport({validation: v, apply: () => ['x', 'y']}), /Resolve every validation error/);
  assert.equal(IMPORT_BATCHES.length, 0);
});

test('balanced opening ledger commits with mapped values and created journals', () => {
  const text = 'Account code,Reference,Date,Debit,Credit,Narrative\n101001,OPEN-1,2026-07-01,1000,0,Opening cash\n301001,OPEN-1,2026-07-01,0,1000,Opening capital\n';
  const v = validateImport({type: 'opening-gl', text, ctx: baseCtx()});
  assert.equal(v.valid, true);
  assert.deepEqual(v.totals, {debit: 1000, credit: 1000});
  let received = [];
  const batch = commitImport({validation: v, filename: 'opening-gl.csv', apply: (rows) => { received = rows; return rows.map((row, i) => 'IMP-GL:' + i); }});
  assert.equal(received[0].Debit, '1000');
  assert.equal(received[1].Credit, '1000');
  assert.equal(batch.results[1].created, 'IMP-GL:1');
});

test('opening receivable validates party type and creates one reference per row', () => {
  const bad = 'Party code,Reference,Document date,Due date,Original amount,Notes\nSUP-201,OR-1,2026-07-01,2026-07-31,500,Opening\n';
  const invalid = validateImport({type: 'opening-receivables', text: bad, ctx: baseCtx()});
  assert.equal(invalid.valid, false);
  assert.match(invalid.errors.map((x) => x.message).join(' '), /not a customer/);
  const good = 'Party code,Reference,Document date,Due date,Original amount,Notes\nCUS-101,OR-1,2026-07-01,2026-07-31,500,Opening\n';
  const v = validateImport({type: 'opening-receivables', text: good, ctx: baseCtx()});
  assert.equal(v.valid, true);
  assert.equal(v.totals.amount, 500);
  const batch = commitImport({validation: v, apply: (rows) => rows.map((row) => row.Reference)});
  assert.equal(batch.results[0].created, 'OR-1');
});

test('asset opening balances reject carrying below zero and retain components separately', () => {
  const header = 'Code,Name,Category,Acquisition date,In-service date,Cost,Accumulated depreciation,Revaluation,Impairment,Life years,Method,Rate,Location,Custodian,Supplier,Document\n';
  const bad = validateImport({type: 'assets', text: header + 'AST-900,Press,CAT-FF,2026-07-01,2026-07-01,1000,900,0,200,7,straight line,15,HQ,,,IMP-1\n', ctx: baseCtx()});
  assert.equal(bad.valid, false);
  assert.match(bad.errors.map((x) => x.message).join(' '), /cannot exceed cost plus revaluation/);
  const good = validateImport({type: 'assets', text: header + 'AST-900,Press,CAT-FF,2026-07-01,2026-07-01,1000,400,100,50,7,straight line,15,HQ,,,IMP-1\n', ctx: baseCtx()});
  assert.equal(good.valid, true);
  assert.equal(good.totals.cost, 1000);
  assert.equal(good.totals.carrying, 650);
  const chronology = validateImport({type: 'assets', text: header + 'AST-901,Press,CAT-FF,2026-07-01,2026-06-01,1000,0,0,0,7,straight line,15,HQ,,,IMP-2\n', ctx: baseCtx()});
  assert.equal(chronology.valid, false);
  assert.match(chronology.errors.map((x) => x.message).join(' '), /In-service date cannot precede/);
});

test('transaction documents require matching party type and tax within amount', () => {
  const header = 'Type,Party code,Reference,Date,Due date,Amount,Tax,Notes\n';
  const bad = validateImport({type: 'documents', text: header + 'Sales invoice,SUP-201,SI-2026-900,2026-11-01,2026-11-30,100,20,Imported\n', ctx: baseCtx()});
  assert.equal(bad.valid, false);
  assert.match(bad.errors.map((x) => x.message).join(' '), /need a customer/);
  const tax = validateImport({type: 'documents', text: header + 'Sales invoice,CUS-101,SI-2026-900,2026-11-01,2026-11-30,100,120,Imported\n', ctx: baseCtx()});
  assert.equal(tax.valid, false);
  assert.match(tax.errors.map((x) => x.message).join(' '), /Tax cannot exceed/);
  const good = validateImport({type: 'documents', text: header + 'Sales invoice,CUS-101,SI-2026-900,2026-11-01,2026-11-30,100,20,Imported\n', ctx: baseCtx()});
  assert.equal(good.valid, true);
});

test('a failing apply rolls back and leaves no import batch', () => {
  const text = 'Code,Name,Head,Group,Control,Currency\n501002,Training,expense,Operating expenses,,PKR\n';
  const v = validateImport({type: 'coa', text, ctx: baseCtx()});
  assert.equal(v.valid, true);
  assert.throws(() => commitImport({validation: v, apply: () => { throw new Error('record rejected'); }}), /record rejected/);
  assert.equal(IMPORT_BATCHES.length, 0);
  assert.equal(importSummary().batches, 0);
});

test('IMP-01 ordinary document imports obey the open posting period while approved openings retain their date', () => {
  const ordinary = 'Type,Party code,Reference,Date,Due date,Amount,Tax,Notes\nSales invoice,CUS-101,IMP-OCT-01,2026-10-01,2026-10-31,100,0,October sale\n';
  const invalid = validateImport({type: 'documents', text: ordinary, ctx: baseCtx()});
  assert.equal(invalid.valid, false);
  assert.match(invalid.errors.map((x) => x.message).join(' '), /outside the open period/i);
  const opening = 'Party code,Reference,Document date,Due date,Original amount,Notes\nCUS-101,OPEN-OCT-01,2026-10-01,2026-10-31,500,Approved opening balance\n';
  const valid = validateImport({type: 'opening-receivables', text: opening, ctx: baseCtx()});
  assert.equal(valid.valid, true, JSON.stringify(valid.errors));
});
