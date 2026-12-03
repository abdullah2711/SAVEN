// Platform entitlement and seat administration controls. These are fixture
// commands, but the refusal rules and retained audit are the contract the
// backend must independently enforce.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLATFORM_ENTITLEMENTS, PLATFORM_AUDIT,
  entitlementFor, businessById,
  setProductEntitlement, setAiSeats, setApplicationSeats,
} from '../docs/design/save/ui/platform-store.js';

const snapshot = () => ({
  cedar: {...PLATFORM_ENTITLEMENTS['BIZ-CEDAR']},
  cedarBusiness: {...businessById('BIZ-CEDAR')},
  north: {...PLATFORM_ENTITLEMENTS['BIZ-NORTH']},
  northBusiness: {...businessById('BIZ-NORTH')},
});
const restore = (saved) => {
  Object.assign(PLATFORM_ENTITLEMENTS['BIZ-CEDAR'], saved.cedar);
  Object.assign(businessById('BIZ-CEDAR'), saved.cedarBusiness);
  Object.assign(PLATFORM_ENTITLEMENTS['BIZ-NORTH'], saved.north);
  Object.assign(businessById('BIZ-NORTH'), saved.northBusiness);
};

test('product entitlement changes require a reason, a known product and a real business', () => {
  const saved = snapshot();
  try {
    assert.equal(setProductEntitlement('BIZ-CEDAR', 'studio', false, {reason: ''}).ok, false);
    assert.equal(setProductEntitlement('BIZ-CEDAR', 'unknown', false, {reason: 'Test'}).ok, false);
    assert.equal(setProductEntitlement('BIZ-MISSING', 'studio', false, {reason: 'Test'}).ok, false);
    assert.equal(entitlementFor('BIZ-CEDAR').studio, true);
  } finally { restore(saved); }
});

test('Publisher depends on Studio and Studio cannot be disabled while Publisher remains active', () => {
  const saved = snapshot();
  try {
    const enablePublisher = setProductEntitlement('BIZ-CEDAR', 'publisher', true, {reason: 'Owner approved publication'});
    assert.equal(enablePublisher.ok, true, enablePublisher.reason);
    assert.equal(entitlementFor('BIZ-CEDAR').publisher, true);

    const disableStudio = setProductEntitlement('BIZ-CEDAR', 'studio', false, {reason: 'Attempted downgrade'});
    assert.equal(disableStudio.ok, false);
    assert.match(disableStudio.reason, /Disable Publisher/);

    assert.equal(setProductEntitlement('BIZ-CEDAR', 'publisher', false, {reason: 'Publisher retired'}).ok, true);
    assert.equal(setProductEntitlement('BIZ-CEDAR', 'studio', false, {reason: 'Studio retired'}).ok, true);
    assert.equal(entitlementFor('BIZ-CEDAR').studio, false);
    assert.equal(entitlementFor('BIZ-CEDAR').aiSeats, 0, 'Disabling Studio must release named AI seats');
    assert.equal(businessById('BIZ-CEDAR').studio, false);

    const enablePublisherWithoutStudio = setProductEntitlement('BIZ-CEDAR', 'publisher', true, {reason: 'Invalid publication'});
    assert.equal(enablePublisherWithoutStudio.ok, false);
    assert.match(enablePublisherWithoutStudio.reason, /requires Studio/);
  } finally { restore(saved); }
});

test('AI and application seat changes validate bounds, product availability, reason and audit', () => {
  const saved = snapshot();
  try {
    assert.equal(setAiSeats('BIZ-CEDAR', -1, {reason: 'Test'}).ok, false);
    assert.equal(setAiSeats('BIZ-CEDAR', 101, {reason: 'Test'}).ok, false);
    assert.equal(setAiSeats('BIZ-CEDAR', 2.5, {reason: 'Test'}).ok, false);
    assert.equal(setAiSeats('BIZ-CEDAR', 2, {reason: ''}).ok, false);
    assert.equal(setApplicationSeats('BIZ-CEDAR', 501, {reason: 'Test'}).ok, false);
    assert.equal(setApplicationSeats('BIZ-CEDAR', 0, {reason: ''}).ok, false);

    const before = PLATFORM_AUDIT.length;
    const ai = setAiSeats('BIZ-CEDAR', 3, {reason: 'Extra named seat for the workshop lead'});
    assert.equal(ai.ok, true, ai.reason);
    assert.equal(entitlementFor('BIZ-CEDAR').aiSeats, 3);
    const app = setApplicationSeats('BIZ-CEDAR', 5, {reason: 'Additional application operators'});
    assert.equal(app.ok, true, app.reason);
    assert.equal(entitlementFor('BIZ-CEDAR').appSeats, 5);
    assert.equal(PLATFORM_AUDIT.length, before + 2);
    assert.match(PLATFORM_AUDIT.at(-2).action, /AI seats/);
    assert.match(PLATFORM_AUDIT.at(-1).action, /Application seats/);
  } finally { restore(saved); }
});

test('AI seats cannot be granted to a business with neither Core nor Studio', () => {
  const saved = snapshot();
  try {
    Object.assign(PLATFORM_ENTITLEMENTS['BIZ-CEDAR'], {core: false, studio: false});
    const result = setAiSeats('BIZ-CEDAR', 1, {reason: 'No product to attach the seat'});
    assert.equal(result.ok, false);
    assert.match(result.reason, /no product/i);
  } finally { restore(saved); }
});
