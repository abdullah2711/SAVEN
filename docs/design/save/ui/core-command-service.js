// Core business-command service. The service is composed from the actual Core
// module adapters; it never writes a second ledger, stock or document store.
import {COMMAND_BY_ID, previewBusinessCommand, executeBusinessCommand} from './business-commands.js';
import {businessById, membershipFor, entitlementFor} from './platform-store.js';
import {can, withinLimit, currentUser, resourceAllowed} from './access-store.js';
import {postingProblem} from './periods.js';

const permissionParts = (permission) => String(permission || '').split('.').filter(Boolean);
const money = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function createCoreCommandService(adapters = {}) {
  function authorityFor(envelope) {
    const business = businessById(envelope.businessId);
    if (!business) return {ok: false, reason: 'Unknown business.'};
    const membership = membershipFor(envelope.identityId, envelope.businessId);
    if (!membership) return {ok: false, reason: 'The identity has no active membership in this business.'};
    const entitlement = entitlementFor(envelope.businessId);
    if (!entitlement.core) return {ok: false, reason: 'Core is not entitled for this business.'};
    const definition = COMMAND_BY_ID[envelope.command];
    if (!definition) return {ok: false, reason: `Unknown command ${envelope.command}.`};
    const [module, page, action] = permissionParts(definition.permission);
    if (module && page && action && !can(module, page, action)) return {ok: false, reason: `${currentUser().name} has no ${definition.permission} authority.`};
    const amount = Number(envelope.payload?.amount || (envelope.payload?.lines || []).reduce((n, line) => n + (Number(line.amount ?? line.price) || 0), 0) || 0);
    if (amount > 0 && !withinLimit('submit', amount)) return {ok: false, reason: `The amount ${money(amount)} is above the current submission authority.`};
    return {ok: true, reason: `${definition.permission} granted to ${membership.id}; Core entitlement active.`, membership, business, entitlement};
  }

  function preview(envelope) {
    const definition = COMMAND_BY_ID[envelope.command];
    const payload = envelope.payload || {};
    const warnings = [];
    const blockers = [];
    let totals = {};
    if (['sales.invoice.create', 'purchasing.bill.create', 'sales.quote.create', 'sales.order.create', 'purchasing.order.create'].includes(envelope.command)) {
      const lines = payload.lines || [];
      let net = 0, tax = 0;
      for (const line of lines) {
        const qty = Number(line.qty) || 0;
        const price = Number(line.price) || 0;
        const discount = line.discountType === 'percent' ? qty * price * (Number(line.discountValue) || 0) / 100 : (line.discountType === 'amount' ? Number(line.discountValue) || 0 : 0);
        const lineNet = Math.max(0, qty * price - discount);
        net += lineNet;
        tax += lineNet * (Number(line.tax) || 0) / 100;
      }
      totals = {net: money(net), tax: money(tax), gross: money(net + tax), lines: lines.length};
      if (!lines.length) blockers.push('At least one line is required.');
      if (!payload.party) blockers.push('A resolved party or supplier is required.');
      if (payload.date && postingProblem(payload.date)) blockers.push(postingProblem(payload.date));
    } else if (envelope.command === 'accounting.journal.prepare') {
      const debit = money((payload.lines || []).reduce((n, l) => n + (Number(l.debit) || 0), 0));
      const credit = money((payload.lines || []).reduce((n, l) => n + (Number(l.credit) || 0), 0));
      totals = {debit, credit, balanced: Math.abs(debit - credit) < 0.005};
      if (!totals.balanced) blockers.push(`Journal is not balanced: debit ${debit}, credit ${credit}.`);
      if (payload.date && postingProblem(payload.date)) blockers.push(postingProblem(payload.date));
    } else if (envelope.command.startsWith('payments.advance')) {
      totals = {amount: money(payload.amount)};
      if (!(Number(payload.amount) > 0)) blockers.push('Advance amount must be greater than zero.');
      if (payload.date && postingProblem(payload.date)) blockers.push(postingProblem(payload.date));
    } else if (envelope.command.startsWith('payments.')) {
      const amount = money((payload.allocations || []).reduce((n, a) => n + (Number(a.amount) || 0), 0));
      totals = {amount, allocations: (payload.allocations || []).length};
      if (!(amount > 0)) blockers.push('At least one positive allocation is required.');
      if (payload.date && postingProblem(payload.date)) blockers.push(postingProblem(payload.date));
    } else if (envelope.command.startsWith('inventory.')) {
      const qty = Number(payload.qty) || 0;
      const value = money(qty * (Number(payload.unitCost) || 0));
      totals = {qty, value};
      if (!(qty > 0)) blockers.push('Quantity must be greater than zero.');
      if (payload.date && postingProblem(payload.date)) blockers.push(postingProblem(payload.date));
    } else if (envelope.command.startsWith('wip.')) {
      totals = {amount: money(payload.amount), costObject: payload.costObject || ''};
      if (!(Number(payload.amount) > 0)) blockers.push('Amount must be greater than zero.');
      if (payload.date && postingProblem(payload.date)) blockers.push(postingProblem(payload.date));
    } else if (envelope.command === 'manufacturing.order.create') {
      totals = {qty: Number(payload.qty) || 0, due: payload.due || ''};
      if (!(Number(payload.qty) > 0)) blockers.push('Quantity must be greater than zero.');
    } else if (envelope.command === 'payroll.run.create') {
      totals = {period: payload.period || ''};
      if (!/^\d{4}-\d{2}$/.test(String(payload.period || ''))) blockers.push('Payroll period must be YYYY-MM.');
    } else if (envelope.command === 'tax.entry.prepare') {
      totals = {amount: money(payload.amount), direction: payload.direction || ''};
      if (!(Number(payload.amount) > 0)) blockers.push('Tax entry amount must be greater than zero.');
    } else if (envelope.command.startsWith('assets.')) {
      totals = {cost: money(payload.cost), date: payload.date || ''};
      if (!(Number(payload.cost) > 0) && envelope.command === 'assets.acquire') blockers.push('Acquisition cost must be greater than zero.');
      if (payload.date && postingProblem(payload.date)) blockers.push(postingProblem(payload.date));
    } else {
      totals = {records: (payload.lines || payload.allocations || []).length};
    }
    if (payload.party && typeof payload.party === 'string' && (envelope.command.startsWith('sales.') || envelope.command.startsWith('payments.receipt'))) {
      if (!resourceAllowed('customers', payload.party)) warnings.push(`Customer resource scope will be rechecked by the Core adapter.`);
    }
    if (payload.party && typeof payload.party === 'string' && (envelope.command.startsWith('purchasing.') || envelope.command.startsWith('payments.payment'))) {
      if (!resourceAllowed('suppliers', payload.party)) warnings.push(`Supplier resource scope will be rechecked by the Core adapter.`);
    }
    return {ok: blockers.length === 0, effect: definition?.summary || '', totals, warnings, blockers, reason: blockers.join(' ') || undefined};
  }

  function execute(envelope) {
    const method = adapters[envelope.command];
    if (typeof method !== 'function') return {ok: false, status: 'unavailable', reason: `No connected Core adapter exists for ${envelope.command}.`};
    try {
      const result = method(envelope.payload, envelope.source || {}, envelope);
      if (!result || result.ok === false) return {...result, ok: false, status: result?.status || 'failed'};
      return {ok: true, status: result.status || 'completed', ...result, documents: result.documents || [], totals: result.totals || {}};
    } catch (error) {
      return {ok: false, status: 'failed', reason: error.message, documents: []};
    }
  }

  return {
    authorize: authorityFor,
    preview,
    execute,
    previewEnvelope: (envelope) => previewBusinessCommand(envelope, {authorize: authorityFor, preview}),
    executeEnvelope: (envelope) => executeBusinessCommand(envelope, {authorize: authorityFor, preview, execute}),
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
