// Core business-command service. The service is composed from the actual Core
// module adapters; it never writes a second ledger, stock or document store.
import {COMMAND_BY_ID, previewBusinessCommand, executeBusinessCommand} from './business-commands.js';
import {businessById, membershipFor, entitlementFor} from './platform-store.js';
import {installationById} from './studio-model.js';
import {can, withinLimit, currentUser, setCurrentUser, userById, resourceAllowed, canField} from './access-store.js';
import {postingProblem} from './periods.js';
import {previewTransaction} from './transaction.js';

const permissionParts = (permission) => String(permission || '').split('.').filter(Boolean);
const money = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function createCoreCommandService(adapters = {}) {
  function authoritativeAmount(totals = {}) {
    const value = totals.gross ?? totals.amount ?? totals.cost ?? totals.charge ?? totals.value ?? totals.debit ?? 0;
    return money(value);
  }

  function withEnvelopeIdentity(envelope, fn) {
    const previous = currentUser();
    try {
      setCurrentUser(envelope.identityId);
      return fn();
    } finally {
      if (previous?.id) setCurrentUser(previous.id);
    }
  }

  function quote(envelope) {
    const method = adapters[envelope.command];
    if (typeof method !== 'function') return {ok: false, status: 'unavailable', totals: {}, blockers: [`No connected Core adapter exists for ${envelope.command}.`]};
    try {
      const result = withEnvelopeIdentity(envelope, () => previewTransaction(() => method(envelope.payload, envelope.source || {}, envelope)));
      const ok = Boolean(result && result.ok !== false && result.status !== 'failed' && result.status !== 'unavailable');
      return {
        ok,
        status: result?.status || (ok ? 'preview' : 'failed'),
        totals: result?.totals || {},
        blockers: ok ? [] : [result?.reason || 'The authoritative Core preview was blocked.'],
        result,
      };
    } catch (error) {
      return {ok: false, status: 'failed', totals: {}, blockers: [error.message], result: {ok: false, reason: error.message}};
    }
  }

  function authorityFor(envelope, authoritativeQuote = null) {
    const business = businessById(envelope.businessId);
    if (!business) return {ok: false, reason: 'Unknown business.'};
    const membership = membershipFor(envelope.identityId, envelope.businessId);
    if (!membership) return {ok: false, reason: 'The identity has no active membership in this business.'};
    if (envelope.membershipId && membership.id !== envelope.membershipId) return {ok: false, reason: 'The supplied membership does not belong to this identity and business.'};
    const entitlement = entitlementFor(envelope.businessId);
    if (!entitlement.core) return {ok: false, reason: 'Core is not entitled for this business.'};
    if (envelope.source?.type === 'studio') {
      const installation = installationById(envelope.source.installationId);
      if (!installation) return {ok: false, reason: 'The source application installation does not exist.'};
      if (installation.businessId !== envelope.businessId) return {ok: false, reason: 'The source installation belongs to another business.'};
      if (installation.status !== 'Active') return {ok: false, reason: `The source installation is ${installation.status}; new Core effects are blocked while retained evidence stays available.`};
      if (envelope.source.applicationId && installation.appId !== envelope.source.applicationId) return {ok: false, reason: 'The source application does not match the installation.'};
      if (envelope.source.releaseId && installation.releaseId && envelope.source.releaseId !== installation.releaseId) return {ok: false, reason: 'The source release does not match the active installation release.'};
    }
    const definition = COMMAND_BY_ID[envelope.command];
    if (!definition) return {ok: false, reason: `Unknown command ${envelope.command}.`};
    const kindPermissions = {sales: 'sales.invoices.edit', purchase: 'purchases.bills.edit', journal: 'accounting.journals.edit', payment: 'accounting.payments.edit', stock: 'inventory.movements.edit'};
    const kindSensitive = ['document.cancel', 'document.submit', 'document.delete'];
    const effectivePermission = kindSensitive.includes(envelope.command) ? (kindPermissions[envelope.payload?.kind] || definition.permission) : definition.permission;
    const [module, page, action] = permissionParts(effectivePermission);
    // Permission is evaluated for the envelope identity, not whichever Core
    // user happens to be selected in the browser. Membership and permission
    // must agree on the same principal.
    const principal = userById(envelope.identityId) || (membership?.identityId ? userById(membership.identityId) : null);
    if (!principal) return {ok: false, reason: 'The command identity is not an active access principal.'};
    if (membership?.identityId && envelope.identityId && membership.identityId !== envelope.identityId) return {ok: false, reason: 'The membership does not belong to the command identity.'};
    if (module && page && action && !can(module, page, action, principal)) return {ok: false, reason: `${principal.name} has no ${effectivePermission} authority.`};
    for (const [resourceType, keys] of Object.entries(definition.resources || {})) {
      for (const key of keys) {
        const value = envelope.payload?.[key];
        if (value === undefined || value === null || value === '') continue;
        if (!resourceAllowed(resourceType, value, principal)) return {ok: false, reason: `${resourceType} ${value} is outside ${principal.name}'s resource scope.`};
      }
    }
    for (const field of definition.fields || []) {
      if (!canField(field, principal)) return {ok: false, reason: `The ${field} field is restricted for ${principal.name}.`};
    }
    const amount = authoritativeAmount(authoritativeQuote?.totals || {});
    const limitAction = envelope.command === 'approval.decide' ? 'approve'
      : /^(assets|inventory|wip|manufacturing|payroll|tax|document)/.test(envelope.command) ? 'post'
      : 'submit';
    if (amount > 0 && !withinLimit(limitAction, amount, principal)) return {ok: false, reason: `The authoritative transaction value ${money(amount)} is above ${principal.name}'s ${limitAction} authority.`};
    return {ok: true, reason: `${effectivePermission} granted to ${principal.name} via ${membership.id}; Core entitlement active; authoritative value ${money(amount)}.`, membership, business, entitlement, amount};
  }

  function preview(envelope, authoritativeQuote = null) {
    const definition = COMMAND_BY_ID[envelope.command];
    if (authoritativeQuote) {
      if (!authoritativeQuote.ok) {
        return {ok: false, effect: definition?.summary || '', totals: authoritativeQuote.totals || {}, warnings: [], blockers: authoritativeQuote.blockers || ['The authoritative Core preview was blocked.'], reason: (authoritativeQuote.blockers || []).join(' ')};
      }
      return {ok: true, effect: definition?.summary || '', totals: authoritativeQuote.totals || {}, warnings: [], blockers: [], previewStatus: authoritativeQuote.status, previewResult: authoritativeQuote.result};
    }
    // A command without a connected adapter must fail closed rather than display an invented total.
    return {ok: false, effect: definition?.summary || '', totals: {}, warnings: [], blockers: [`No authoritative Core preview is available for ${envelope.command}.`], reason: `No authoritative Core preview is available for ${envelope.command}.`};
  }
  function execute(envelope) {
    const method = adapters[envelope.command];
    if (typeof method !== 'function') return {ok: false, status: 'unavailable', reason: `No connected Core adapter exists for ${envelope.command}.`};
    try {
      const result = withEnvelopeIdentity(envelope, () => method(envelope.payload, envelope.source || {}, envelope));
      if (!result || result.ok === false) return {...result, ok: false, status: result?.status || 'failed'};
      return {ok: true, status: result.status || 'completed', ...result, documents: result.documents || [], totals: result.totals || {}};
    } catch (error) {
      return {ok: false, status: 'failed', reason: error.message, documents: []};
    }
  }

  return {
    authorize: authorityFor,
    quote,
    preview,
    execute,
    previewEnvelope: (envelope) => previewBusinessCommand(envelope, {authorize: authorityFor, preview, quote}),
    executeEnvelope: (envelope) => executeBusinessCommand(envelope, {authorize: authorityFor, preview, quote, execute}),
  };
}

export function commandEnvelope({command, payload, source = {}, identityId, businessId, membershipId, idempotencyKey, correlationId, expectedPreview}) {
  const definition = COMMAND_BY_ID[command];
  return {
    identityId: identityId || currentUser().id,
    businessId: businessId || 'BIZ-NORTH',
    membershipId: membershipId || '',
    product: 'core',
    command,
    commandVersion: definition?.version || 1,
    payload,
    idempotencyKey: idempotencyKey || `${command}:${source.applicationId || ''}:${source.installationId || ''}:${source.recordId || ''}:${correlationId || Date.now()}`,
    correlationId: correlationId || `COR-${Date.now().toString(36)}`,
    requestedAt: new Date().toISOString(),
    expectedPreview,
    source: {type: 'core', ...source},
  };
}
