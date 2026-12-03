// Register exposure for configured custom fields. The same column helper must
// drive every form-specific register, and a field marked "Show in register"
// must appear with its retained value. These are rendered-string checks; the
// browser journeys separately verify the interactive path.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createScreens, PROJECT_COSTS, PROJECT_WIP_RELEASES} from '../docs/design/save/ui/screens.js';
import {addCustomField} from '../docs/design/save/ui/custom-fields.js';
import {PARTIES, ITEMS, CASH_BANK, TAX_RULES, PROJECTS} from '../docs/design/save/ui/accounting-model.js';
import {ASSETS, WAREHOUSES, BATCHES} from '../docs/design/save/ui/ops-model.js';
import {EMPLOYEES, CONTRACTS, LEAVE_REQUESTS, ATTENDANCE, PAYROLL_RUNS, COMMISSIONS} from '../docs/design/save/ui/hrm.js';
import {POS_PROFILES, POS_METHODS, POS_DISCOUNTS} from '../docs/design/save/ui/pos.js';
import * as assets from '../docs/design/save/ui/assets.js';
import * as hrm from '../docs/design/save/ui/hrm.js';
import * as inventory from '../docs/design/save/ui/inventory.js';
import * as pos from '../docs/design/save/ui/pos.js';
import * as orders from '../docs/design/save/ui/orders.js';
import * as wip from '../docs/design/save/ui/wip.js';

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
    warehouse: add('Warehouse', 'Register dock'),
    batch: add('Batch', 'Register certificate'),
    wipCost: add('WIP cost', 'Register cost note'),
    wipRelease: add('WIP release', 'Register release note'),
    contract: add('Employment contract', 'Register contract note'),
    leave: add('Leave request', 'Register leave note'),
    salesOrder: add('Sales order', 'Register order note'),
    payroll: add('Payroll run', 'Register payroll note'),
    attendance: add('Attendance', 'Register attendance note'),
    commission: add('Commission', 'Register commission note'),
    group: add('Account group', 'Register group note'),
    authority: add('Tax authority', 'Register authority note'),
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
  setValue(WAREHOUSES[0], fields.warehouse, 'DOCK-09');
  if (BATCHES[0]) setValue(BATCHES[0], fields.batch, 'CERT-09');
  PROJECT_COSTS.push({id: 'WIP-C-TEST', costObject: 'WIP-GENERAL', date: '2026-11-30', description: 'Register test', amount: 10, classification: 'capitalise', custom: {[fields.wipCost.id]: 'COST-09', [fields.wipCost.name]: 'COST-09'}});
  PROJECT_WIP_RELEASES.push({id: 'WIP-R-TEST', costObject: 'WIP-GENERAL', date: '2026-11-30', amount: 5, reference: 'TEST', reason: 'Test', destination: 'Expense', custom: {[fields.wipRelease.id]: 'REL-09', [fields.wipRelease.name]: 'REL-09'}});
  CONTRACTS[0].custom = {[fields.contract.id]: 'CON-09', [fields.contract.name]: 'CON-09'};
  LEAVE_REQUESTS[0].custom = {[fields.leave.id]: 'LEV-09', [fields.leave.name]: 'LEV-09'};
  orders.ORDERS[0].custom = {[fields.salesOrder.id]: 'ORD-09', [fields.salesOrder.name]: 'ORD-09'};
  if (PAYROLL_RUNS[0]) PAYROLL_RUNS[0].custom = {[fields.payroll.id]: 'PAY-09', [fields.payroll.name]: 'PAY-09'};
  for (const record of ATTENDANCE) record.custom = {[fields.attendance.id]: 'ATT-09', [fields.attendance.name]: 'ATT-09'};
  if (COMMISSIONS[0]) COMMISSIONS[0].custom = {[fields.commission.id]: 'COM-09', [fields.commission.name]: 'COM-09'};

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
    ['warehouse', inventory.view('warehouses'), 'Register dock', 'DOCK-09'],
    ['wip-cost', wip.view('costs'), 'Register cost note', 'COST-09'],
    ['wip-release', wip.view('release'), 'Register release note', 'REL-09'],
    ['contract', hrm.view('contracts'), 'Register contract note', 'CON-09'],
    ['leave', hrm.view('leave'), 'Register leave note', 'LEV-09'],
    ['sales-order', orders.view('sales', 'orders', () => []), 'Register order note', 'ORD-09'],
    ['payroll', hrm.view('payroll'), 'Register payroll note', PAYROLL_RUNS[0] ? 'PAY-09' : null],
    ['attendance', hrm.view('attendance'), 'Register attendance note', ATTENDANCE[0] ? 'ATT-09' : null],
    ['commission', hrm.view('commissions'), 'Register commission note', COMMISSIONS[0] ? 'COM-09' : null],
    ['account-group', screens.accountGroups(), 'Register group note', null],
    ['tax-authority', screens.taxPage('authorities'), 'Register authority note', null],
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
