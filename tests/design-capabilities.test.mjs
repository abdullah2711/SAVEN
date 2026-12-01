import test, {beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {
  CAPABILITY_STATE, CAPABILITY_HISTORY, resetCapabilities, clearImpactProviders,
  isEffectivelyEnabled, moduleEnabled, pageEnabled, setCapability, applyPreset,
  presetPreview, registerImpactProvider, capabilityHistory, entitlement,
} from '../docs/design/save/ui/capabilities-store.js';

beforeEach(() => {
  resetCapabilities();
  clearImpactProviders();
});

test('the demo starts with launch capabilities and hides subsequent-release modules', () => {
  assert.equal(isEffectivelyEnabled('ACC-CORE'), true);
  assert.equal(isEffectivelyEnabled('SELL-CORE'), true);
  assert.equal(isEffectivelyEnabled('INV-CORE'), true);
  assert.equal(isEffectivelyEnabled('POS-CORE'), true);
  assert.equal(isEffectivelyEnabled('INV-MFG'), true);
  assert.equal(isEffectivelyEnabled('PROJ-BASIC'), true);
  assert.equal(isEffectivelyEnabled('PEOPLE-PAYROLL'), true);
  assert.equal(isEffectivelyEnabled('HRM-SPECIALIST'), false);
  assert.equal(isEffectivelyEnabled('CRM-CORE'), false);
  assert.equal(isEffectivelyEnabled('FIN-BI'), false);
  assert.equal(moduleEnabled('sales'), true);
  assert.equal(moduleEnabled('people'), true);
  assert.equal(moduleEnabled('crm'), false);
  assert.equal(pageEnabled('sales', 'invoices'), true);
  assert.equal(pageEnabled('inventory', 'batches'), true);
  assert.equal(pageEnabled('assets', 'impairment'), false);
});

test('disabling a dependency is refused until its enabled dependents are disabled', () => {
  assert.throws(() => setCapability('SELL-CORE', false, {reason: 'Test disable'}), /Disable .* before Selling core/);
  assert.equal(isEffectivelyEnabled('SELL-CORE'), true);
  setCapability('SELL-QUOTES', false, {reason: 'Test disable'});
  setCapability('SELL-FULFIL', false, {reason: 'Test disable'});
  assert.equal(isEffectivelyEnabled('SELL-CORE'), true);
  assert.throws(() => setCapability('SELL-CORE', false, {reason: 'Test disable'}), /before Selling core/);
});

test('foundational capabilities cannot be disabled', () => {
  for (const id of ['ACC-CORE', 'ACCESS-CORE', 'SETTINGS-FEATURES']) {
    assert.throws(() => setCapability(id, false, {reason: 'Test disable'}), /foundational/);
    assert.equal(isEffectivelyEnabled(id), true);
  }
});

test('subsequent-release capability needs explicit review and entitlement', () => {
  assert.throws(() => setCapability('HRM-SPECIALIST', true, {reason: 'Pilot'}), /subsequent-release/);
  assert.equal(setCapability('HRM-SPECIALIST', true, {reason: 'Pilot review', review: true}), true);
  assert.equal(isEffectivelyEnabled('HRM-SPECIALIST'), true);
  assert.equal(moduleEnabled('people'), true);
  assert.equal(entitlement().model.namedAiSeats, 2);
  assert.equal(setCapability('AI-ASSISTANT', true, {reason: 'Named pilot seat'}), true);
  assert.equal(moduleEnabled('assistant'), true);
});

test('accounting-sensitive impact blocks an immediate disable but allows a future effective date', () => {
  registerImpactProvider(({capability}) => capability.id === 'ACC-BANK-REC'
    ? [{label: 'Unreconciled bank lines', count: 4, blocker: true}]
    : []);
  assert.throws(() => setCapability('ACC-BANK-REC', false, {reason: 'Switch off'}), /open work/);
  assert.equal(setCapability('ACC-BANK-REC', false, {reason: 'Month-end transition', effectiveDate: '2026-12-15'}), true);
  assert.equal(isEffectivelyEnabled('ACC-BANK-REC'), true);
  assert.equal(isEffectivelyEnabled('ACC-BANK-REC', '2026-12-15'), false);
});

test('preset application changes the enabled set and page visibility together', () => {
  const preview = presetPreview('retail');
  assert.ok(preview.changes.some((change) => change.id === 'INV-MFG' && change.to === false));
  assert.equal(applyPreset('retail', {reason: 'Retail configuration'}), true);
  assert.equal(CAPABILITY_STATE.preset, 'retail');
  assert.equal(moduleEnabled('sales'), true);
  assert.equal(pageEnabled('sales', 'invoices'), true);
  assert.equal(pageEnabled('sales', 'quotations'), false);
  assert.equal(moduleEnabled('manufacturing'), false);
  assert.equal(moduleEnabled('assets'), false);
  assert.equal(moduleEnabled('pos'), true);
  assert.ok(CAPABILITY_HISTORY.length > 0);
  assert.ok(CAPABILITY_HISTORY.every((row) => row.reason.includes('Retail configuration')));
});

test('history records actor, reason, direction, version and effective date', () => {
  setCapability('AI-ASSISTANT', true, {reason: 'Named pilot', actor: 'S. Iqbal', effectiveDate: '2026-12-01'});
  const rows = capabilityHistory();
  const last = rows.at(-1);
  assert.equal(last.actor, 'S. Iqbal');
  assert.equal(last.reason, 'Named pilot');
  assert.equal(last.capability, 'AI-ASSISTANT');
  assert.equal(last.from, false);
  assert.equal(last.to, true);
  assert.equal(last.effectiveDate, '2026-12-01');
  assert.ok(last.policyVersion >= 2);
});

test('invalid reasons and unknown capabilities are rejected without changing state', () => {
  assert.throws(() => setCapability('ACC-CORE', false, {reason: '  '}), /reason/);
  assert.throws(() => setCapability('NOT-A-CAPABILITY', true, {reason: 'Test'}), /Unknown capability/);
  assert.equal(isEffectivelyEnabled('ACC-CORE'), true);
  assert.equal(CAPABILITY_HISTORY.length, 0);
});
