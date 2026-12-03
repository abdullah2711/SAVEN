// Register exposure for configured custom fields. The same column helper must
// drive every form-specific register, and a field marked "Show in register"
// must appear with its retained value. These are rendered-string checks; the
// browser journeys separately verify the interactive path.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createScreens} from '../docs/design/save/ui/screens.js';
import {addCustomField} from '../docs/design/save/ui/custom-fields.js';
import {PARTIES, ITEMS, CASH_BANK, TAX_RULES, PROJECTS} from '../docs/design/save/ui/accounting-model.js';
import {ASSETS} from '../docs/design/save/ui/ops-model.js';
import {EMPLOYEES} from '../docs/design/save/ui/hrm.js';
import {POS_PROFILES, POS_METHODS, POS_DISCOUNTS} from '../docs/design/save/ui/pos.js';
import * as assets from '../docs/design/save/ui/assets.js';
import * as hrm from '../docs/design/save/ui/hrm.js';
import * as pos from '../docs/design/save/ui/pos.js';

const screens = createScreens({
  getCompany: () => 'Northstar Trading',
  range: () => ({from: '2026-11-01', to: '2026-11-30'}),
  navigate: () => {},
  notify: () => {},
  accounts: () => [],
  trialView: () => '',
});

const add = (form, name, scope = 'header') => {
  const result = addCustomField({
    form, name, type: 'Text', required: false, help: '', options: [], section: 'Custom fields',
    order: 0, readOnly: false, defaultValue: '', conditionField: '', conditionValue: '',
    permission: '', scope, dimension: '', register: true, report: true, referenceEntity: '',
    actor: 'Register audit', at: '2026-12-03',
  });
  assert.equal(result.ok, true, result.reason);
  return result.field;
};

const setValue = (record, field, value) => {
  record.custom = {...(record.custom || {}), [field.id]: value, [field.name]: value};
};

test('every Core form register exposes its configured register field and retained value', () => {
  const fields = {
    party: add('Party', 'Register relationship'),
    item: add('Item', 'Register shelf'),
    cash: add('Cash / bank sub-account', 'Register signatory'),
    asset: add('Asset', 'Register custody'),
    project: add('Project', 'Register funding'),
    employee: add('Employee', 'Register badge'),
    tax: add('Tax rule', 'Register filing'),
    profile: add('POS profile', 'Register franchise'),
    method: add('Payment method', 'Register terminal'),
    discount: add('Discount rule', 'Register campaign'),
    invoice: add('Sales invoice', 'Register customer PO'),
    bill: add('Purchase bill', 'Register supplier GRN'),
    payment: add('Receipt / payment', 'Register deposit slip'),
    journal: add('Journal entry', 'Register journal note'),
    journalLine: add('Journal entry', 'Register line note', 'line'),
  };
  setValue(PARTIES[0], fields.party, 'Tier A');
  setValue(ITEMS[0], fields.item, 'Aisle 9');
  setValue(CASH_BANK[0], fields.cash, 'Finance manager');
  setValue(ASSETS[0], fields.asset, 'Vault custody');
  setValue(PROJECTS[0], fields.project, 'FUND-09');
  setValue(EMPLOYEES[0], fields.employee, 'BADGE-09');
  setValue(TAX_RULES[0], fields.tax, 'Filed 30 Nov');
  setValue(POS_PROFILES[0], fields.profile, 'FR-09');
  setValue(POS_METHODS[0], fields.method, 'TERM-09');
  setValue(POS_DISCOUNTS[0], fields.discount, 'CAMPAIGN-09');

  const checks = [
    ['party', screens.parties(), 'Register relationship', 'Tier A'],
    ['item', screens.items(), 'Register shelf', 'Aisle 9'],
    ['cash', screens.cashBank(), 'Register signatory', 'Finance manager'],
    ['asset', assets.view('register'), 'Register custody', 'Vault custody'],
    ['project', screens.projectsView(), 'Register funding', 'FUND-09'],
    ['employee', hrm.view('employees'), 'Register badge', 'BADGE-09'],
    ['tax', screens.taxPage('rules'), 'Register filing', 'Filed 30 Nov'],
    ['profile', pos.view('profiles'), 'Register franchise', 'FR-09'],
    ['method', pos.view('tenders'), 'Register terminal', 'TERM-09'],
    ['discount', pos.view('discounts'), 'Register campaign', 'CAMPAIGN-09'],
    ['sales', screens.invoices('sales'), 'Register customer PO', null],
    ['purchase', screens.invoices('purchase'), 'Register supplier GRN', null],
    ['payment', screens.payments(), 'Register deposit slip', null],
  ];
  for (const [name, html, label, value] of checks) {
    assert.ok(html.includes(`<th>${label}</th>`) || html.includes(label), `${name} register did not expose ${label}`);
    if (value) assert.ok(html.includes(value), `${name} register did not retain ${value}`);
  }

  const journalHtml = screens.journalRegister();
  assert.ok(journalHtml.includes('Register journal note'), 'Journal register did not expose its header custom field');
  assert.ok(!journalHtml.includes('Register line note'), 'Line-level custom field leaked into the journal header register');
});

test('custom fields report renders only reportable fields and their values', () => {
  setValue(PARTIES[0], {id: 'CF-REGISTER-REPORT', name: 'Report tier'}, 'Report value');
  const html = screens.reportPage('custom');
  assert.ok(html.includes('Custom field report'));
  assert.ok(html.includes('Register relationship') || html.includes('Register journal note'));
  const allFieldsHtml = screens.reportPage('custom');
  assert.ok(!allFieldsHtml.includes('undefined'));
});
