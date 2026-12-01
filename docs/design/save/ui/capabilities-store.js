// Capability activation for the design fixture. The readable contract lives in
// contracts/capability-catalog-v1.json; this store applies dependency,
// entitlement, impact and effective-date rules and retains every transition.
// It is simulated configuration, not production entitlement or authorization.
import {CAPABILITY_CONTRACT} from './capability-catalog.js';
import {registerArray, registerObject, runTransaction} from './transaction.js';
import {BUSINESS_TODAY} from './periods.js';

const contract = CAPABILITY_CONTRACT;
const CAPABILITIES = contract.capabilities || [];
const BY_ID = new Map(CAPABILITIES.map((c) => [c.id, c]));

const DEMO_ENABLED = new Set([
  'ACC-CORE', 'ACC-TAX', 'ACC-BANK-REC',
  'SELL-CORE', 'SELL-QUOTES', 'SELL-FULFIL',
  'BUY-CORE', 'BUY-ORDERS', 'BUY-MATCHING',
  'INV-CORE', 'INV-BATCHES',
  'ASSET-CORE',
  'POS-CORE', 'POS-SESSIONS',
  'INV-MFG', 'PROJ-BASIC',
  'DOC-PRINT', 'DRIVE-CORE', 'IMPORT-CORE',
  'INTEGRATIONS-CORE', 'INTEGRATIONS-STATUTORY', 'APPROVALS-CORE', 'ACCESS-CORE', 'SETTINGS-FEATURES', 'PEOPLE-PAYROLL',
  'OVERVIEW-CORE', 'WIP-CORE', 'LOGS-CORE', 'SUPPORT-CORE',
]);

const defaultState = () => Object.fromEntries(CAPABILITIES.map((c) => [c.id, {
  enabled: DEMO_ENABLED.has(c.id),
  previousEnabled: DEMO_ENABLED.has(c.id),
  effectiveFrom: BUSINESS_TODAY,
  policyVersion: 1,
}]));

export const CAPABILITY_STATE = {
  version: 1,
  preset: 'demo',
  capabilities: defaultState(),
};
export const CAPABILITY_HISTORY = [];
registerObject(CAPABILITY_STATE, 'capability-state');
registerArray(CAPABILITY_HISTORY, 'capability-history');

const ENTITLEMENT = {
  base: true,
  'integration-upgrade': Boolean(contract.entitlementModel?.integrationUpgrade),
  'ai-seat': Number(contract.entitlementModel?.namedAiSeats || 0) > 0,
  'statutory-addon': true,
  subsequent: true,
  'support-addon': Boolean(contract.entitlementModel?.supportAddon),
  note: 'Design entitlement only. Statutory allocation and prices remain owner decisions.',
};

const impactProviders = new Set();
const money = (n) => Math.round((Number(n) || 0) * 100) / 100;

function stateOf(id) {
  return CAPABILITY_STATE.capabilities[id] || null;
}

export function capability(id) {
  return BY_ID.get(id) || null;
}

export function capabilities() {
  return CAPABILITIES.map((c) => ({...c, state: {...stateOf(c.id)}}));
}

export function capabilityHistory() {
  return CAPABILITY_HISTORY.slice();
}

export function entitlement() {
  return {...ENTITLEMENT, model: contract.entitlementModel};
}

export function isEffectivelyEnabled(id, asOf = BUSINESS_TODAY) {
  const cap = BY_ID.get(id);
  const state = stateOf(id);
  if (!cap || !state) return false;
  const active = state.effectiveFrom > asOf ? Boolean(state.previousEnabled) : Boolean(state.enabled);
  if (!active) return false;
  if (cap.entitlement && ENTITLEMENT[cap.entitlement] === false) return false;
  return (cap.dependencies || []).every((dependency) => isEffectivelyEnabled(dependency, asOf));
}

export function enabledCapabilities(asOf = BUSINESS_TODAY) {
  return CAPABILITIES.filter((c) => isEffectivelyEnabled(c.id, asOf)).map((c) => c.id);
}

export function moduleEnabled(moduleId, asOf = BUSINESS_TODAY) {
  return CAPABILITIES.some((c) => (c.modules || []).includes(moduleId) && isEffectivelyEnabled(c.id, asOf));
}

export function pageEnabled(moduleId, tab, asOf = BUSINESS_TODAY) {
  const exact = CAPABILITIES.filter((c) => (c.pages || []).includes(`${moduleId}:${tab}`));
  if (exact.length) return exact.some((c) => isEffectivelyEnabled(c.id, asOf));
  return moduleEnabled(moduleId, asOf);
}

export function dependentsOf(id) {
  return CAPABILITIES.filter((c) => (c.dependencies || []).includes(id));
}

export function registerImpactProvider(fn) {
  if (typeof fn !== 'function') throw new Error('An impact provider must be a function.');
  impactProviders.add(fn);
  return () => impactProviders.delete(fn);
}

export function clearImpactProviders() {
  impactProviders.clear();
}

export function impactFor(id) {
  const cap = BY_ID.get(id);
  if (!cap) return [];
  const rows = [];
  for (const provider of impactProviders) {
    let result;
    try { result = provider({capability: cap, id}); } catch { result = []; }
    for (const row of Array.isArray(result) ? result : [result]) {
      if (!row || !row.label) continue;
      rows.push({id: row.id || row.label, label: row.label, count: Number(row.count) || 0, amount: money(row.amount), blocker: Boolean(row.blocker), hint: row.hint || ''});
    }
  }
  return rows;
}

function assertEntitled(cap, review = false) {
  if (!ENTITLEMENT[cap.entitlement]) throw new Error(`${cap.name} is not entitled for this business.`);
  if (cap.launch === 'subsequent' && !review) throw new Error(`${cap.name} is subsequent-release scope. Confirm review activation explicitly.`);
}

function assertDependencies(cap) {
  for (const dependency of cap.dependencies || []) {
    if (!isEffectivelyEnabled(dependency)) {
      const dep = BY_ID.get(dependency);
      throw new Error(`Enable ${dep ? dep.name : dependency} before ${cap.name}.`);
    }
  }
}

function assertNoEnabledDependents(id) {
  const blocking = dependentsOf(id).filter((c) => isEffectivelyEnabled(c.id));
  if (blocking.length) throw new Error(`Disable ${blocking.map((c) => c.name).join(', ')} before ${BY_ID.get(id).name}.`);
}

function assertImpact(cap, enabled, effectiveDate) {
  if (enabled || !['behavior', 'accounting-sensitive'].includes(cap.transition)) return;
  const blockers = impactFor(cap.id).filter((row) => row.blocker && (row.count > 0 || Math.abs(row.amount) > 0.004));
  if (!blockers.length) return;
  if (effectiveDate > BUSINESS_TODAY) return;
  throw new Error(`${cap.name} has open work that must be resolved or transitioned on a future date: ${blockers.map((row) => `${row.label} ${row.count || money(row.amount)}`).join('; ')}.`);
}

export function setCapability(id, enabled, {reason = '', effectiveDate = BUSINESS_TODAY, actor = 'A. Rehman', review = false} = {}) {
  const cap = BY_ID.get(id);
  const state = stateOf(id);
  if (!cap || !state) throw new Error(`Unknown capability ${id}.`);
  if (!reason.trim()) throw new Error('Record the reason for this capability change.');
  if (effectiveDate < BUSINESS_TODAY) throw new Error('The effective date cannot be before today.');
  if (cap.locked && !enabled) throw new Error(`${cap.name} is foundational and cannot be disabled.`);
  if (state.enabled === Boolean(enabled) && state.effectiveFrom >= BUSINESS_TODAY) return false;
  if (enabled) {
    assertEntitled(cap, review);
    assertDependencies(cap);
  } else {
    assertNoEnabledDependents(id);
    assertImpact(cap, false, effectiveDate);
  }
  return runTransaction(() => {
    const from = state.enabled;
    const previousEnabled = state.effectiveFrom > BUSINESS_TODAY ? state.previousEnabled : from;
    state.previousEnabled = previousEnabled;
    state.enabled = Boolean(enabled);
    state.effectiveFrom = effectiveDate;
    state.policyVersion = Number(state.policyVersion || 1) + 1;
    CAPABILITY_HISTORY.push({
      at: new Date().toISOString(),
      actor,
      capability: id,
      capabilityName: cap.name,
      from,
      to: Boolean(enabled),
      effectiveDate,
      reason: reason.trim(),
      policyVersion: state.policyVersion,
    });
    return true;
  }, 'capability-change');
}

function presetById(id) {
  return (contract.presets || []).find((p) => p.id === id) || null;
}

export function preset(id) {
  return presetById(id);
}

export function presetPreview(id) {
  const p = presetById(id);
  if (!p) throw new Error(`Unknown preset ${id}.`);
  const desired = new Set(p.capabilities);
  const changes = [];
  for (const cap of CAPABILITIES) {
    const want = desired.has(cap.id);
    const have = isEffectivelyEnabled(cap.id);
    if (want !== have) {
      const impacts = impactFor(cap.id).filter((row) => row.blocker && (row.count > 0 || Math.abs(row.amount) > 0.004));
      changes.push({id: cap.id, name: cap.name, from: have, to: want, transition: cap.transition, launch: cap.launch, impacts});
    }
  }
  return {preset: p, changes};
}

function topological(list, reverse = false) {
  const remaining = new Map(list.map((c) => [c.id, c]));
  const ordered = [];
  while (remaining.size) {
    const ready = [...remaining.values()].filter((c) => (c.dependencies || []).every((d) => !remaining.has(d)));
    if (!ready.length) throw new Error('Capability dependencies contain a cycle.');
    for (const cap of ready) { ordered.push(cap); remaining.delete(cap.id); }
  }
  return reverse ? ordered.reverse() : ordered;
}

export function applyPreset(id, {reason = '', effectiveDate = BUSINESS_TODAY, actor = 'A. Rehman'} = {}) {
  const p = presetById(id);
  if (!p) throw new Error(`Unknown preset ${id}.`);
  if (!reason.trim()) throw new Error('Record the reason for this capability change.');
  const desired = new Set(p.capabilities);
  const enable = topological(CAPABILITIES.filter((c) => desired.has(c.id) && !isEffectivelyEnabled(c.id)));
  const disable = topological(CAPABILITIES.filter((c) => !desired.has(c.id) && isEffectivelyEnabled(c.id)), true);
  for (const cap of enable) {
    assertEntitled(cap, false);
    for (const d of cap.dependencies || []) if (!desired.has(d)) throw new Error(`${cap.name} needs ${BY_ID.get(d)?.name || d}, which is not in the preset.`);
  }
  for (const cap of disable) {
    const blocking = dependentsOf(cap.id).filter((c) => desired.has(c.id) && isEffectivelyEnabled(c.id));
    if (blocking.length) throw new Error(`${cap.name} is still required by ${blocking.map((c) => c.name).join(', ')}.`);
    assertImpact(cap, false, effectiveDate);
  }
  return runTransaction(() => {
    for (const cap of disable) setCapability(cap.id, false, {reason: `Preset ${p.name}: ${reason}`, effectiveDate, actor});
    for (const cap of enable) setCapability(cap.id, true, {reason: `Preset ${p.name}: ${reason}`, effectiveDate, actor});
    CAPABILITY_STATE.preset = id;
    return true;
  }, 'capability-preset');
}

export function resetCapabilities() {
  CAPABILITY_STATE.version = 1;
  CAPABILITY_STATE.preset = 'demo';
  CAPABILITY_STATE.capabilities = defaultState();
  CAPABILITY_HISTORY.splice(0, CAPABILITY_HISTORY.length);
  return true;
}
