// Shared platform identity, business membership and product entitlement.
// This is the common layer behind Core, Studio, Publisher and Ops. It is a
// session fixture: no production identity provider or commercial activation.
import {registerArray, registerObject} from './transaction.js';

export const PLATFORM_BUSINESSES = [
  {id: 'BIZ-NORTH', name: 'Northstar Trading', legalName: 'Northstar Trading (Pvt) Ltd', deployment: 'Cloud', status: 'Active', core: true, studio: true, publisher: false, createdAt: '2026-07-01'},
  {id: 'BIZ-CEDAR', name: 'Cedar Workshop', legalName: 'Cedar Workshop', deployment: 'Fully Private', status: 'Active', core: false, studio: true, publisher: false, createdAt: '2026-10-04'},
  {id: 'BIZ-ECON', name: 'Economic Systems', legalName: 'Economic Systems', deployment: 'Publisher', status: 'Active', core: false, studio: true, publisher: true, createdAt: '2026-06-01'},
];

export const PLATFORM_ENTITLEMENTS = {
  'BIZ-NORTH': {core: true, studio: true, publisher: false, catalogue: true, aiSeats: 2, aiBudget: 25, appSeats: 8, studioPlan: 'Studio Business', corePlan: 'Core Business', support: true},
  'BIZ-CEDAR': {core: false, studio: true, publisher: false, catalogue: true, aiSeats: 1, aiBudget: 10, appSeats: 3, studioPlan: 'Studio Business', corePlan: '', support: false},
  'BIZ-ECON': {core: false, studio: true, publisher: true, catalogue: true, aiSeats: 2, aiBudget: 40, appSeats: 25, studioPlan: 'Publisher', corePlan: '', support: true},
};

export const PLATFORM_IDENTITIES = [
  {id: 'u-owner', name: 'A. Rehman', email: 'owner@northstar.pk', status: 'Active', mfa: true},
  {id: 'u-accountant', name: 'S. Iqbal', email: 's.iqbal@northstar.pk', status: 'Active', mfa: true},
  {id: 'u-cedar', name: 'M. Cedar', email: 'owner@cedar.example', status: 'Active', mfa: true},
  {id: 'u-publisher', name: 'E. Systems', email: 'studio@economicsystems.cc', status: 'Active', mfa: true},
  {id: 'u-applicant', name: 'External applicant', email: 'applicant@example.invalid', status: 'Active', mfa: false},
];

export const PLATFORM_MEMBERSHIPS = [
  {id: 'MEM-001', identityId: 'u-owner', businessId: 'BIZ-NORTH', roles: ['core.owner', 'studio.owner', 'studio.builder', 'studio.publisher', 'ai.user'], status: 'Active'},
  {id: 'MEM-002', identityId: 'u-accountant', businessId: 'BIZ-NORTH', roles: ['core.accountant', 'ai.user'], status: 'Active'},
  {id: 'MEM-003', identityId: 'u-cedar', businessId: 'BIZ-CEDAR', roles: ['studio.owner', 'studio.builder', 'app.user'], status: 'Active'},
  {id: 'MEM-004', identityId: 'u-publisher', businessId: 'BIZ-ECON', roles: ['studio.owner', 'studio.builder', 'studio.publisher', 'ai.user'], status: 'Active'},
  {id: 'MEM-005', identityId: 'u-applicant', businessId: 'BIZ-CEDAR', roles: ['app.participant'], status: 'Active'},
  {id: 'MEM-006', identityId: 'u-owner', businessId: 'BIZ-ECON', roles: ['studio.publisher'], status: 'Active'},
  {id: 'MEM-007', identityId: 'u-owner', businessId: 'BIZ-CEDAR', roles: ['studio.publisher'], status: 'Active'},
];

export const PLATFORM_SESSION = {businessId: 'BIZ-NORTH', identityId: 'u-owner', portal: 'studio'};
export const PLATFORM_AUDIT = [];
registerArray(PLATFORM_BUSINESSES, 'platform-businesses');
registerObject(PLATFORM_ENTITLEMENTS, 'platform-entitlements');
registerArray(PLATFORM_IDENTITIES, 'platform-identities');
registerArray(PLATFORM_MEMBERSHIPS, 'platform-memberships');
registerObject(PLATFORM_SESSION, 'platform-session');
registerArray(PLATFORM_AUDIT, 'platform-audit');

export const businessById = (id) => PLATFORM_BUSINESSES.find((b) => b.id === id) || null;
export const identityById = (id) => PLATFORM_IDENTITIES.find((u) => u.id === id) || null;
export const membershipFor = (identityId, businessId) => PLATFORM_MEMBERSHIPS.find((m) => m.identityId === identityId && m.businessId === businessId && m.status === 'Active') || null;
export const currentPlatformBusiness = () => businessById(PLATFORM_SESSION.businessId) || PLATFORM_BUSINESSES[0];
export const currentPlatformIdentity = () => identityById(PLATFORM_SESSION.identityId) || PLATFORM_IDENTITIES[0];
export const entitlementFor = (businessId = PLATFORM_SESSION.businessId) => PLATFORM_ENTITLEMENTS[businessId] || {core: false, studio: false, publisher: false, catalogue: false, aiSeats: 0, aiBudget: 0, appSeats: 0};

export function platformAudit(action, detail, {businessId = PLATFORM_SESSION.businessId, actor = currentPlatformIdentity().name} = {}) {
  const entry = {id: 'PA-' + String(PLATFORM_AUDIT.length + 1).padStart(4, '0'), at: '2026-12-03 ' + new Date().toISOString().slice(11, 19), businessId, actor, action, detail};
  PLATFORM_AUDIT.push(entry);
  return entry;
}

export function switchStudioBusiness(businessId, identityId = PLATFORM_SESSION.identityId) {
  if (!businessById(businessId)) return {ok: false, reason: 'Unknown business.'};
  const membership = membershipFor(identityId, businessId);
  if (!membership) return {ok: false, reason: 'The selected identity is not a member of that business.'};
  if (!entitlementFor(businessId).studio) return {ok: false, reason: 'Studio is not entitled for that business.'};
  PLATFORM_SESSION.businessId = businessId;
  PLATFORM_SESSION.identityId = identityId;
  platformAudit('Studio business switched', `${businessId} as ${identityId}`);
  return {ok: true, business: businessById(businessId), membership};
}

export function switchStudioIdentity(identityId) {
  const membership = membershipFor(identityId, PLATFORM_SESSION.businessId);
  if (!membership) return {ok: false, reason: 'That identity has no Studio membership in the current business.'};
  PLATFORM_SESSION.identityId = identityId;
  platformAudit('Studio identity switched', identityId);
  return {ok: true, membership};
}

export function studioRoles(businessId = PLATFORM_SESSION.businessId, identityId = PLATFORM_SESSION.identityId) {
  return membershipFor(identityId, businessId)?.roles || [];
}

export function studioCan(action, businessId = PLATFORM_SESSION.businessId, identityId = PLATFORM_SESSION.identityId) {
  const ent = entitlementFor(businessId);
  if (!ent.studio) return {allowed: false, reason: 'Studio is not entitled for this business.'};
  const roles = studioRoles(businessId, identityId);
  if (!roles.length) return {allowed: false, reason: 'The identity has no Studio membership.'};
  if (roles.includes('studio.owner')) return {allowed: true, reason: 'Studio owner authority.'};
  const map = {
    'app.view': ['studio.builder', 'app.user', 'app.approver', 'app.participant'],
    'app.record': ['studio.builder', 'app.user', 'app.approver', 'app.participant'],
    'app.approve': ['studio.builder', 'app.approver'],
    'app.configure': ['studio.builder'],
    'studio.build': ['studio.builder'],
    'studio.publish': ['studio.publisher'],
    'studio.grant': ['studio.publisher'],
    'ai.use': ['studio.builder', 'studio.publisher'],
  };
  const allowed = (map[action] || []).some((role) => roles.includes(role));
  return {allowed, reason: allowed ? `Granted by ${roles.join(', ')}.` : `No Studio role grants ${action}.`};
}

export function aiSeatAvailable(businessId = PLATFORM_SESSION.businessId, identityId = PLATFORM_SESSION.identityId) {
  const ent = entitlementFor(businessId);
  const roles = studioRoles(businessId, identityId);
  if (!(Number(ent.aiSeats) > 0)) return {allowed: false, reason: 'No AI seat is entitled for this business.'};
  if (!roles.includes('ai.user') && !roles.includes('studio.owner') && !roles.includes('studio.publisher')) return {allowed: false, reason: 'This identity has no named AI seat.'};
  return {allowed: true, reason: `${ent.aiSeats} named Studio AI seat(s) available.`};
}

export function setProductEntitlement(businessId, product, enabled, {actor = currentPlatformIdentity().name, reason = ''} = {}) {
  const business = businessById(businessId);
  const ent = PLATFORM_ENTITLEMENTS[businessId];
  if (!business || !ent) return {ok: false, reason: 'Business not found.'};
  if (!['core', 'studio', 'publisher', 'catalogue', 'support'].includes(product)) return {ok: false, reason: 'Unknown product entitlement.'};
  if (!String(reason || '').trim()) return {ok: false, reason: 'Record the reason for this entitlement change.'};
  if (product === 'publisher' && enabled && !ent.studio) return {ok: false, reason: 'Publisher requires Studio.'};
  if (product === 'studio' && !enabled && ent.publisher) return {ok: false, reason: 'Disable Publisher before disabling Studio.'};
  ent[product] = Boolean(enabled);
  if (product === 'studio') business.studio = Boolean(enabled);
  if (product === 'core') business.core = Boolean(enabled);
  if (product === 'publisher') business.publisher = Boolean(enabled);
  if (product === 'studio' && !enabled) ent.aiSeats = 0;
  platformAudit('Product entitlement changed', `${businessId} · ${product} → ${enabled ? 'enabled' : 'disabled'} · ${reason}`, {businessId, actor});
  return {ok: true, business, entitlement: ent};
}

export function setAiSeats(businessId, seats, {actor = currentPlatformIdentity().name, reason = ''} = {}) {
  const business = businessById(businessId);
  const ent = PLATFORM_ENTITLEMENTS[businessId];
  if (!business || !ent) return {ok: false, reason: 'Business not found.'};
  const value = Number(seats);
  if (!Number.isInteger(value) || value < 0 || value > 100) return {ok: false, reason: 'AI seats must be a whole number from 0 to 100.'};
  if (!ent.studio && !ent.core) return {ok: false, reason: 'The business has no product that can use AI seats.'};
  if (!String(reason || '').trim()) return {ok: false, reason: 'Record the reason for this AI seat change.'};
  ent.aiSeats = value;
  ent.aiBudget = Math.max(Number(ent.aiBudget || 0), value * 10);
  platformAudit('AI seats changed', `${businessId} · ${value} named seat(s) · ${reason}`, {businessId, actor});
  return {ok: true, business, entitlement: ent};
}

export function setApplicationSeats(businessId, seats, {actor = currentPlatformIdentity().name, reason = ''} = {}) {
  const business = businessById(businessId);
  const ent = PLATFORM_ENTITLEMENTS[businessId];
  if (!business || !ent) return {ok: false, reason: 'Business not found.'};
  const value = Number(seats);
  if (!Number.isInteger(value) || value < 0 || value > 500) return {ok: false, reason: 'Application seats must be a whole number from 0 to 500.'};
  if (!String(reason || '').trim()) return {ok: false, reason: 'Record the reason for this application-seat change.'};
  ent.appSeats = value;
  platformAudit('Application seats changed', `${businessId} · ${value} · ${reason}`, {businessId, actor});
  return {ok: true, business, entitlement: ent};
}

export function platformSummary() {
  const activeBusinesses = PLATFORM_BUSINESSES.filter((b) => b.status === 'Active');
  return {
    businesses: activeBusinesses.length,
    coreBusinesses: activeBusinesses.filter((b) => entitlementFor(b.id).core).length,
    studioBusinesses: activeBusinesses.filter((b) => entitlementFor(b.id).studio).length,
    publishers: activeBusinesses.filter((b) => entitlementFor(b.id).publisher).length,
    aiSeats: activeBusinesses.reduce((n, b) => n + Number(entitlementFor(b.id).aiSeats || 0), 0),
  };
}
