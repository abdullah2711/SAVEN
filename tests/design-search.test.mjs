// Global search registry: actual records, full eligibility, ranking and access filtering.
import test from 'node:test';
import assert from 'node:assert/strict';
import {searchBusiness, groupResults} from '../docs/design/save/ui/search-registry.js';

const ctx = (overrides = {}) => ({
  can: () => true,
  pageEnabled: () => true,
  resourceAllowed: () => true,
  accounts: () => [{code: '101001', name: 'Cash', type: 'asset', group: 'Cash and bank', active: true}],
  invoiceRows: (kind) => [{id: kind === 'sales' ? 'INV-SEARCH-001' : 'BILL-SEARCH-001', kind, party: 'Atlas Studio', date: '2026-11-30', due: '2026-12-30', state: 'posted', balance: 50, gross: 110, net: 100, tax: 10}],
  returns: () => [],
  journals: () => Array.from({length: 45}, (_, i) => ({id: 'GL-SEARCH-' + String(i + 1).padStart(3, '0'), date: '2026-11-30', narrative: 'Search journal ' + i, state: 'posted'})),
  approvals: () => [],
  ...overrides,
});

test('exact identifiers rank before names and partial matches', () => {
  const results = searchBusiness('INV-SEARCH-001', ctx());
  assert.equal(results[0].type, 'Sales invoice');
  assert.equal(results[0].id, 'INV-SEARCH-001');
  assert.equal(results[0].score, 0);
});

test('search covers the full eligible dataset before display and multiple entity types', () => {
  const journals = searchBusiness('GL-SEARCH', ctx());
  assert.equal(journals.filter((r) => r.type === 'Journal').length, 45);
  const atlas = searchBusiness('Atlas', ctx());
  assert.ok(atlas.some((r) => r.type === 'Party'));
  assert.ok(atlas.some((r) => r.type === 'Sales invoice'));
});

test('grouping preserves exact-identifier priority across types', () => {
  const groups = groupResults(searchBusiness('INV-SEARCH-001', ctx()));
  assert.equal(groups[0][0], 'Sales invoice');
});

test('pages and records outside effective access are absent', () => {
  const restricted = searchBusiness('journal', ctx({can: (module, page) => !(module === 'accounting' && page === 'journals')}));
  assert.ok(!restricted.some((r) => r.type === 'Journal'));
  assert.ok(!restricted.some((r) => r.route && r.route.module === 'accounting' && r.route.tab === 'journals'));
});

test('resource restrictions remove restricted parties and items from results', () => {
  const restricted = searchBusiness('Atlas', ctx({resourceAllowed: (type, value) => type !== 'customers' || value !== 'CUS-101'}));
  assert.ok(!restricted.some((r) => r.type === 'Party' && r.id === 'CUS-101'));
});
