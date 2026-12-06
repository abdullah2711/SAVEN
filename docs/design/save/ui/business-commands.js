// Canonical business command envelope, validation, preview, idempotency and
// source attribution. Studio, AI, integrations and native Core forms all call
// the same command definitions and the same Core adapter methods.
//
// This is a frontend fixture. It models the server contract; it is not a
// production identity, database or message-bus implementation.

import {BUSINESS_TODAY} from './periods.js';
import {snapshotStores, serializeStoreSnapshot} from './transaction.js';
import {emitBusinessEvent} from './business-events.js';

export const COMMAND_SCHEMA_VERSION = 1;
export const COMMAND_ENVELOPE_FIELDS = [
  'identityId', 'businessId', 'membershipId', 'product', 'command', 'commandVersion',
  'payload', 'idempotencyKey', 'correlationId', 'requestedAt',
];

export const COMMAND_DEFINITIONS = [
  {
    id: 'sales.invoice.create', version: 1, product: 'core', permission: 'sales.invoices.create',
    summary: 'Create one sales invoice draft. Core owns approval, posting, tax, receivable, stock, COGS and settlement.',
    payload: {
      kind: {type: 'string', required: false, default: 'sales'},
      party: {type: 'party', required: true},
      date: {type: 'date', required: true},
      due: {type: 'date', required: true},
      reference: {type: 'string', required: false, default: ''},
      description: {type: 'string', required: false, default: ''},
      location: {type: 'string', required: false, default: 'HQ'},
      lines: {type: 'invoice-lines', required: true, min: 1},
      order: {type: 'string', required: false, default: ''},
      taxAuthority: {type: 'string', required: false, default: ''},
    },
  },
  {
    id: 'purchasing.bill.create', version: 1, product: 'core', permission: 'purchases.bills.create',
    summary: 'Create one purchase bill draft. Core owns matching, input tax, payable, stock/GRNI and settlement.',
    payload: {
      kind: {type: 'string', required: false, default: 'purchase'},
      party: {type: 'supplier', required: true},
      date: {type: 'date', required: true},
      due: {type: 'date', required: true},
      reference: {type: 'string', required: false, default: ''},
      description: {type: 'string', required: false, default: ''},
      location: {type: 'string', required: false, default: 'HQ'},
      lines: {type: 'invoice-lines', required: true, min: 1},
      order: {type: 'string', required: false, default: ''},
      taxAuthority: {type: 'string', required: false, default: ''},
    },
  },
  {
    id: 'accounting.journal.prepare', version: 1, product: 'core', permission: 'accounting.journals.create',
    summary: 'Create one balanced journal draft with no ledger effect until normal Core review and posting.',
    payload: {
      date: {type: 'date', required: true},
      narrative: {type: 'string', required: true},
      reference: {type: 'string', required: false, default: ''},
      source: {type: 'string', required: false, default: 'Studio application'},
      subtype: {type: 'string', required: false, default: 'Studio proposal'},
      location: {type: 'string', required: false, default: 'HQ'},
      lines: {type: 'journal-lines', required: true, min: 2},
    },
  },
  {
    id: 'payments.receipt.allocate', version: 1, product: 'core', permission: 'accounting.payments.create',
    summary: 'Create a customer receipt and apply dated allocations to open invoices or advances.',
    payload: {
      party: {type: 'customer', required: true},
      date: {type: 'date', required: true},
      cashAccount: {type: 'cash-account', required: true},
      reference: {type: 'string', required: false, default: ''},
      notes: {type: 'string', required: false, default: ''},
      allocations: {type: 'allocations', required: true, min: 1},
    },
  },
  {
    id: 'payments.payment.allocate', version: 1, product: 'core', permission: 'accounting.payments.create',
    summary: 'Create a supplier payment and apply dated allocations to open bills or advances.',
    payload: {
      party: {type: 'supplier', required: true},
      date: {type: 'date', required: true},
      cashAccount: {type: 'cash-account', required: true},
      reference: {type: 'string', required: false, default: ''},
      notes: {type: 'string', required: false, default: ''},
      allocations: {type: 'allocations', required: true, min: 1},
    },
  },
  {
    id: 'payments.credit.allocate', version: 1, product: 'core', permission: 'accounting.payments.edit',
    summary: 'Apply a customer or supplier credit balance to another document of the same party without duplicating cash or ledger effects.',
    payload: {
      kind: {type: 'string', required: false, default: 'sales', enum: ['sales', 'purchase']},
      source: {type: 'string', required: true},
      target: {type: 'string', required: true},
      amount: {type: 'money-positive', required: true},
      date: {type: 'date', required: true},
    },
  },
  {
    id: 'payments.advance.create', version: 1, product: 'core', permission: 'accounting.advances.create',
    summary: 'Record a customer receipt or supplier payment on account, with the appropriate advance control posting.',
    payload: {
      party: {type: 'party', required: true},
      direction: {type: 'string', required: true, enum: ['receive', 'pay']},
      date: {type: 'date', required: true},
      amount: {type: 'money-positive', required: true},
      cashAccount: {type: 'cash-account', required: true},
      method: {type: 'string', required: false, default: 'Bank transfer'},
      notes: {type: 'string', required: false, default: ''},
    },
  },
  {
    id: 'payments.advance.apply', version: 1, product: 'core', permission: 'accounting.advances.edit',
    summary: 'Apply an existing advance to an open invoice or bill with a linked control-account journal.',
    payload: {
      advance: {type: 'string', required: true},
      document: {type: 'string', required: true},
      amount: {type: 'money-positive', required: true},
      date: {type: 'date', required: true},
    },
  },
  {
    id: 'inventory.issue', version: 1, product: 'core', permission: 'inventory.movements.create',
    summary: 'Issue stock under the configured valuation policy and post the inventory/COGS or expense effect.',
    payload: {
      item: {type: 'item', required: true},
      warehouse: {type: 'warehouse', required: true},
      qty: {type: 'quantity-positive', required: true},
      date: {type: 'date', required: true},
      destinationAccount: {type: 'account', required: false, default: ''},
      source: {type: 'string', required: false, default: 'Studio issue'},
      reference: {type: 'string', required: false, default: ''},
      project: {type: 'string', required: false, default: ''},
      location: {type: 'string', required: false, default: ''},
      reason: {type: 'string', required: false, default: ''},
    },
  },
  {
    id: 'inventory.receipt', version: 1, product: 'core', permission: 'inventory.movements.create',
    summary: 'Receive stock under the configured valuation and batch policy.',
    payload: {
      item: {type: 'item', required: true},
      warehouse: {type: 'warehouse', required: true},
      qty: {type: 'quantity-positive', required: true},
      unitCost: {type: 'money-nonnegative', required: true},
      date: {type: 'date', required: true},
      source: {type: 'string', required: false, default: 'Studio receipt'},
      reference: {type: 'string', required: false, default: ''},
      project: {type: 'string', required: false, default: ''},
      location: {type: 'string', required: false, default: ''},
      reason: {type: 'string', required: false, default: ''},
      expiry: {type: 'date', required: false, default: ''},
      batchId: {type: 'string', required: false, default: ''},
      creditAccount: {type: 'account', required: false, default: ''},
      openingEquity: {type: 'boolean', required: false, default: false},
    },
  },
  {
    id: 'inventory.revalue', version: 1, product: 'core', permission: 'inventory.valuation.edit',
    summary: 'Record a dated inventory value change without changing quantity, with the linked revaluation journal.',
    payload: {
      item: {type: 'item', required: true},
      warehouse: {type: 'warehouse', required: true},
      date: {type: 'date', required: true},
      amount: {type: 'money', required: true},
      reason: {type: 'string', required: true},
      reference: {type: 'string', required: false, default: ''},
      project: {type: 'string', required: false, default: ''},
    },
  },
  {
    id: 'inventory.transfer', version: 1, product: 'core', permission: 'inventory.movements.create',
    summary: 'Transfer stock between warehouses with valuation preserved and no revenue effect.',
    payload: {
      item: {type: 'item', required: true},
      fromWarehouse: {type: 'warehouse', required: true},
      toWarehouse: {type: 'warehouse', required: true},
      qty: {type: 'quantity-positive', required: true},
      date: {type: 'date', required: true},
      reference: {type: 'string', required: false, default: ''},
      project: {type: 'string', required: false, default: ''},
    },
  },
  {
    id: 'wip.cost.accumulate', version: 1, product: 'core', permission: 'wip.costs.create',
    summary: 'Accumulate an eligible recorded source cost against a WIP cost object with remaining-source control.',
    payload: {
      costObject: {type: 'string', required: true},
      sourceDocument: {type: 'string', required: true},
      sourceLine: {type: 'string', required: true},
      amount: {type: 'money-positive', required: true},
      date: {type: 'date', required: true},
      classification: {type: 'string', required: true, enum: ['capitalise', 'expense', 'wip']},
      description: {type: 'string', required: false, default: ''},
    },
  },
  {
    id: 'wip.release', version: 1, product: 'core', permission: 'wip.release.create',
    summary: 'Release available WIP to inventory, an asset, cost of sales or expense with dependent recalculation.',
    payload: {
      costObject: {type: 'string', required: true},
      amount: {type: 'money-positive', required: true},
      date: {type: 'date', required: true},
      destination: {type: 'string', required: true, enum: ['103001', 'asset:category', '501001', '502001']},
      reference: {type: 'string', required: true},
      reason: {type: 'string', required: true},
      outputItem: {type: 'item', required: false, default: ''},
      outputQty: {type: 'quantity-positive', required: false, default: ''},
      outputWarehouse: {type: 'warehouse', required: false, default: ''},
      assetCode: {type: 'string', required: false, default: ''},
      assetName: {type: 'string', required: false, default: ''},
      assetCategory: {type: 'string', required: false, default: 'CAT-FF'},
    },
  },
  {
    id: 'manufacturing.order.create', version: 1, product: 'core', permission: 'manufacturing.orders.create',
    summary: 'Create a planned work order from a valid bill of material without posting production.',
    payload: {
      item: {type: 'item', required: true},
      bom: {type: 'string', required: true},
      qty: {type: 'quantity-positive', required: true},
      due: {type: 'date', required: true},
      warehouse: {type: 'warehouse', required: true},
    },
  },
  {
    id: 'payroll.run.create', version: 1, product: 'core', permission: 'people.payroll.create',
    summary: 'Create a draft payroll run for a period. Calculation, approval, posting and payment remain separate.',
    payload: {
      period: {type: 'string', required: true},
      date: {type: 'date', required: true},
      bankAccount: {type: 'cash-account', required: true},
      notes: {type: 'string', required: false, default: ''},
    },
  },
  {
    id: 'tax.entry.prepare', version: 1, product: 'core', permission: 'tax.adjustments.create',
    summary: 'Prepare a draft tax adjustment with no tax or ledger effect until Core submits and posts it.',
    payload: {
      date: {type: 'date', required: true},
      kind: {type: 'string', required: true},
      authority: {type: 'string', required: true},
      party: {type: 'string', required: false, default: ''},
      direction: {type: 'string', required: true, enum: ['increase', 'decrease']},
      amount: {type: 'money-positive', required: true},
      offsetAccount: {type: 'account', required: true},
      reason: {type: 'string', required: true},
    },
  },
  {
    id: 'assets.acquire', version: 1, product: 'core', permission: 'assets.register.create',
    summary: 'Create an asset acquisition with category, in-service date, cost and settlement treatment.',
    payload: {
      code: {type: 'string', required: true},
      name: {type: 'string', required: true},
      category: {type: 'string', required: true},
      date: {type: 'date', required: true},
      inService: {type: 'date', required: false, default: ''},
      cost: {type: 'money-positive', required: true},
      residual: {type: 'money-nonnegative', required: false, default: 0},
      life: {type: 'number-positive', required: false, default: 7},
      method: {type: 'string', required: false, default: 'straight line'},
      rate: {type: 'money-nonnegative', required: false, default: 15},
      location: {type: 'string', required: false, default: 'HQ'},
      custodian: {type: 'string', required: false, default: ''},
      serial: {type: 'string', required: false, default: ''},
      supplier: {type: 'string', required: false, default: ''},
      invoiceRef: {type: 'string', required: false, default: ''},
      settleAccount: {type: 'account', required: false, default: ''},
      settleParty: {type: 'string', required: false, default: ''},
      registerOnly: {type: 'boolean', required: false, default: false},
    },
  },
  {
    id: 'assets.depreciation.run', version: 1, product: 'core', permission: 'assets.depreciation.create',
    summary: 'Run one depreciation period per accounting period with component movement detail.',
    payload: {
      date: {type: 'date', required: true},
      reference: {type: 'string', required: false, default: 'Monthly depreciation'},
    },
  },
  {
    id: 'master.party.upsert', version: 1, product: 'core', permission: 'accounting.parties.create',
    summary: 'Create or update one party master record with control, terms, credit limit and contact details.',
    payload: {
      code: {type: 'string', required: false, default: ''},
      name: {type: 'string', required: true},
      type: {type: 'string', required: true, enum: ['customer', 'supplier']},
      group: {type: 'string', required: false, default: 'General'},
      terms: {type: 'number-nonnegative', required: false, default: 30},
      limit: {type: 'money-nonnegative', required: false, default: 0},
      status: {type: 'string', required: false, default: 'Active'},
      contact: {type: 'string', required: false, default: ''},
      email: {type: 'string', required: false, default: ''},
      phone: {type: 'string', required: false, default: ''},
      taxId: {type: 'string', required: false, default: ''},
    },
  },
  {
    id: 'master.item.upsert', version: 1, product: 'core', permission: 'inventory.items.create',
    summary: 'Create or update one item master record with accounts, tax, unit and stock policy.',
    payload: {
      code: {type: 'string', required: false, default: ''},
      name: {type: 'string', required: true},
      group: {type: 'string', required: false, default: 'General'},
      unit: {type: 'string', required: false, default: 'piece'},
      income: {type: 'account', required: false, default: '402001'},
      expense: {type: 'account', required: false, default: '502001'},
      salesTax: {type: 'string', required: false, default: ''},
      purchaseTax: {type: 'string', required: false, default: ''},
      tracked: {type: 'boolean', required: false, default: false},
      salePrice: {type: 'money-nonnegative', required: false, default: 0},
      purchasePrice: {type: 'money-nonnegative', required: false, default: 0},
      quantityPrecision: {type: 'number-nonnegative', required: false, default: 0},
    },
  },
  {
    id: 'sales.quote.create', version: 1, product: 'core', permission: 'sales.quotations.create',
    summary: 'Create a sales quotation draft with priced lines and validity.',
    payload: {
      party: {type: 'customer', required: true},
      date: {type: 'date', required: true},
      validUntil: {type: 'date', required: false, default: ''},
      reference: {type: 'string', required: false, default: ''},
      description: {type: 'string', required: false, default: ''},
      lines: {type: 'invoice-lines', required: true, min: 1},
    },
  },
  {
    id: 'sales.order.create', version: 1, product: 'core', permission: 'sales.orders.create',
    summary: 'Create a sales order draft from a quotation or direct lines.',
    payload: {
      party: {type: 'customer', required: true},
      date: {type: 'date', required: true},
      due: {type: 'date', required: true},
      quote: {type: 'string', required: false, default: ''},
      reference: {type: 'string', required: false, default: ''},
      description: {type: 'string', required: false, default: ''},
      lines: {type: 'invoice-lines', required: true, min: 1},
    },
  },
  {
    id: 'purchasing.order.create', version: 1, product: 'core', permission: 'purchases.orders.create',
    summary: 'Create a purchase order draft with supplier, delivery date and priced lines.',
    payload: {
      party: {type: 'supplier', required: true},
      date: {type: 'date', required: true},
      due: {type: 'date', required: true},
      reference: {type: 'string', required: false, default: ''},
      description: {type: 'string', required: false, default: ''},
      lines: {type: 'invoice-lines', required: true, min: 1},
    },
  },
  {
    id: 'sales.return.create', version: 1, product: 'core', permission: 'sales.invoices.create',
    summary: 'Create a return against an original posted sales invoice with original price, tax and cost.',
    payload: {
      invoice: {type: 'string', required: true},
      date: {type: 'date', required: true},
      reason: {type: 'string', required: true},
      lines: {type: 'return-lines', required: true, min: 1},
    },
  },
  {
    id: 'purchasing.return.create', version: 1, product: 'core', permission: 'purchases.bills.create',
    summary: 'Create a return against an original posted purchase bill with batch-aware valuation.',
    payload: {
      invoice: {type: 'string', required: true},
      date: {type: 'date', required: true},
      reason: {type: 'string', required: true},
      lines: {type: 'return-lines', required: true, min: 1},
    },
  },
  {
    id: 'document.cancel', version: 1, product: 'core', permission: 'sales.invoices.edit',
    summary: 'Cancel an eligible document, retain genuine settlements/returns, and reverse dependent effects.',
    payload: {
      document: {type: 'string', required: true},
      kind: {type: 'string', required: true, enum: ['sales', 'purchase', 'journal', 'payment', 'stock']},
      reason: {type: 'string', required: true},
      date: {type: 'date', required: true},
    },
  },
  {
    id: 'document.reverse', version: 1, product: 'core', permission: 'accounting.journals.edit',
    summary: 'Create a linked opposing journal for an eligible accounting correction.',
    payload: {
      journal: {type: 'string', required: true},
      date: {type: 'date', required: true},
      reason: {type: 'string', required: true},
    },
  },
  {
    id: 'approval.decide', version: 1, product: 'core', permission: 'approvals.pending.approve',
    summary: 'Approve, return or reject an approval request after rechecking authority and source state.',
    payload: {
      request: {type: 'string', required: true},
      decision: {type: 'string', required: true, enum: ['approve', 'return', 'reject']},
      remarks: {type: 'string', required: false, default: ''},
    },
  },
  {
    id: 'communication.send', version: 1, product: 'core', permission: 'settings.communications.edit',
    summary: 'Record one authorized communication through a configured channel. Delivery remains simulated in the fixture.',
    payload: {
      channel: {type: 'string', required: true, enum: ['email', 'whatsapp', 'sms']},
      to: {type: 'string', required: true},
      template: {type: 'string', required: false, default: ''},
      subject: {type: 'string', required: false, default: ''},
      body: {type: 'string', required: true},
      party: {type: 'string', required: false, default: ''},
      document: {type: 'string', required: false, default: ''},
    },
  },
  {
    id: 'report.read', version: 1, product: 'core', readOnly: true, permission: 'reports.trial.view',
    summary: 'Read an authorized report or register extract with filters and totals.',
    payload: {
      report: {type: 'string', required: true},
      filters: {type: 'object', required: false, default: {}},
      limit: {type: 'number-nonnegative', required: false, default: 200},
    },
  },
  {
    id: 'search.read', version: 1, product: 'core', readOnly: true, permission: 'overview.overview.view',
    summary: 'Search authorized documents and master data with resource-scope filtering.',
    payload: {
      query: {type: 'string', required: true},
      types: {type: 'array', required: false, default: []},
      limit: {type: 'number-nonnegative', required: false, default: 50},
    },
  },
];

export const COMMAND_BY_ID = Object.fromEntries(COMMAND_DEFINITIONS.map((definition) => [definition.id, definition]));

const JSON_SAFE = (value) => {
  try { return JSON.parse(JSON.stringify(value)); } catch { return String(value); }
};
const hash = (value) => {
  const text = JSON.stringify(JSON_SAFE(value));
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ('00000000' + (h >>> 0).toString(16)).slice(-8);
};
const now = () => new Date().toISOString();
const IDEMPOTENCY = new Map();
const COMMAND_AUDIT = [];

function fieldProblem(type, value, spec) {
  if (value === undefined || value === null || value === '') return spec.required ? 'is required' : '';
  if (spec.enum && !spec.enum.includes(value)) return `must be one of ${spec.enum.join(', ')}`;
  if (type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return 'must be an ISO date';
  if (type === 'money-positive' && !(Number(value) > 0)) return 'must be greater than zero';
  if (type === 'money-nonnegative' && !(Number(value) >= 0)) return 'must not be negative';
  if (type === 'quantity-positive' && !(Number(value) > 0)) return 'must be greater than zero';
  if (type === 'number-positive' && !(Number(value) > 0)) return 'must be greater than zero';
  if (type === 'number-nonnegative' && !(Number(value) >= 0)) return 'must not be negative';
  if (type === 'array' && !Array.isArray(value)) return 'must be a list';
  if (type === 'object' && (typeof value !== 'object' || Array.isArray(value))) return 'must be an object';
  if (type === 'boolean' && typeof value !== 'boolean' && !['yes', 'no', 'true', 'false'].includes(String(value))) return 'must be a boolean';
  if (['invoice-lines', 'journal-lines', 'return-lines', 'allocations'].includes(type)) {
    if (!Array.isArray(value) || value.length < (spec.min || 1)) return `needs at least ${spec.min || 1} line(s)`;
    for (const line of value) {
      if (type === 'journal-lines' && (!line.account || !(Number(line.debit) || Number(line.credit)))) return 'each journal line needs an account and a debit or credit';
      if (type === 'invoice-lines' && (!line.item || !(Number(line.qty) > 0) || !(Number(line.price) >= 0))) return 'each invoice line needs an item, positive quantity and non-negative price';
      if (type === 'return-lines' && (!line.sourceLine || !(Number(line.qty) > 0))) return 'each return line needs the original line and a positive quantity';
      if (type === 'allocations' && (!line.document || !(Number(line.amount) > 0))) return 'each allocation needs a document and a positive amount';
    }
  }
  return '';
}

export function validateCommandPayload(commandId, payload) {
  const definition = COMMAND_BY_ID[commandId];
  if (!definition) return {ok: false, errors: [`Unknown canonical command ${commandId}.`]};
  const errors = [];
  for (const [key, spec] of Object.entries(definition.payload)) {
    const problem = fieldProblem(spec.type, payload?.[key], spec);
    if (problem) errors.push(`${key} ${problem}`);
  }
  return {ok: !errors.length, errors, definition};
}

export function validateCommandEnvelope(envelope) {
  const errors = [];
  for (const key of COMMAND_ENVELOPE_FIELDS) {
    if (envelope?.[key] === undefined || envelope?.[key] === null || envelope?.[key] === '') errors.push(`${key} is required`);
  }
  if (envelope?.product !== 'core') errors.push('Only Core business commands are accepted by this service');
  const definition = COMMAND_BY_ID[envelope?.command];
  if (!definition) errors.push(`Unknown canonical command ${envelope?.command || '(missing)'}`);
  if (definition && Number(envelope.commandVersion) !== definition.version) errors.push(`Command version ${envelope.commandVersion} does not match ${definition.version}`);
  const payload = validateCommandPayload(envelope?.command, envelope?.payload || {});
  errors.push(...payload.errors);
  return {ok: !errors.length, errors, definition};
}

export function businessStateFingerprint() {
  // Append-only audit/outbox stores do not constitute business-state changes
  // for preview freshness or denial rollback checks.
  return hash(serializeStoreSnapshot(snapshotStores().filter((store) => !['business-events', 'authorization-denials', 'allocation-sequence', 'settlement-event-sequence', 'settlement-lifecycle-sequence', 'business-event-sequence', 'journal-cancellation-dates', 'journal-deletion-dates'].includes(store.label))));
}

function quoteShape(quote) {
  if (!quote) return null;
  return {ok: Boolean(quote.ok), status: quote.status || '', totals: quote.totals || {}, blockers: quote.blockers || []};
}

function previewVersion(envelope, quote = null) {
  return hash({command: envelope.command, version: envelope.commandVersion, businessId: envelope.businessId, payload: envelope.payload, source: envelope.source || {}, state: businessStateFingerprint(), effect: quoteShape(quote)});
}

export function previewBusinessCommand(envelope, service) {
  const validation = validateCommandEnvelope(envelope);
  if (!validation.ok) return {ok: false, reason: validation.errors.join('; '), errors: validation.errors};
  // Authorization precedes any adapter/preview execution. A denied request must
  // not run a mutation-capable estimator or advance a sequence.
  const authority = service?.authorize ? service.authorize(envelope, null) : {ok: false, reason: 'No authoritative command authorizer is connected.'};
  if (!authority.ok) return {ok: false, status: 'denied', reason: authority.reason, errors: [authority.reason]};
  const quote = service.quote ? service.quote(envelope) : null;
  const preview = service.preview(envelope, quote);
  if (!preview.ok) return {...preview, errors: preview.errors || [preview.reason]};
  return {...preview, ok: true, previewVersion: previewVersion(envelope, quote), command: envelope.command, definition: validation.definition};
}

export function executeBusinessCommand(envelope, service) {
  const validation = validateCommandEnvelope(envelope);
  if (!validation.ok) return {ok: false, status: 'rejected', reason: validation.errors.join('; '), errors: validation.errors};
  const idKey = `${envelope.identityId}|${envelope.businessId}|${envelope.command}|${envelope.idempotencyKey}`;
  const payloadHash = hash({command: envelope.command, version: envelope.commandVersion, payload: envelope.payload, source: envelope.source || {}});
  const definition = COMMAND_BY_ID[envelope.command];
  const readOnly = Boolean(definition?.readOnly);
  // Authority is re-evaluated before an idempotent replay: revoking a role or
  // disabling an entitlement must take effect immediately.
  const authority = service?.authorize ? service.authorize(envelope, null) : {ok: false, reason: 'No authoritative command authorizer is connected.'};
  if (authority.ok && !readOnly) {
    const prior = IDEMPOTENCY.get(idKey);
    if (prior) {
      if (prior.payloadHash !== payloadHash) return {ok: false, status: 'conflict', reason: 'Idempotency key was already used with a different payload.', correlationId: envelope.correlationId};
      return {...JSON_SAFE(prior.result), replayed: true, correlationId: envelope.correlationId};
    }
  }
  if (!authority.ok) {
    COMMAND_AUDIT.push({
      at: now(), identityId: envelope.identityId, businessId: envelope.businessId, membershipId: envelope.membershipId,
      command: envelope.command, status: 'denied', reason: authority.reason,
      correlationId: envelope.correlationId, idempotencyKey: envelope.idempotencyKey,
      source: envelope.source || {}, payloadHash, result: {reason: authority.reason},
    });
    emitBusinessEvent({type: 'command.denied', aggregateId: envelope.command, aggregateType: 'command', actor: envelope.identityId, origin: envelope.origin || envelope.source?.type || 'ui', correlationId: envelope.correlationId, payload: {command: envelope.command, reason: authority.reason}});
    return {ok: false, status: 'denied', reason: authority.reason, correlationId: envelope.correlationId};
  }
  const quote = service.quote ? service.quote(envelope) : null;
  const limit = service.authorize ? service.authorize(envelope, quote) : {ok: false, reason: 'Authoritative limit recheck unavailable.'};
  if (!limit.ok) {
    COMMAND_AUDIT.push({
      at: now(), identityId: envelope.identityId, businessId: envelope.businessId, membershipId: envelope.membershipId,
      command: envelope.command, status: 'denied', reason: limit.reason,
      correlationId: envelope.correlationId, idempotencyKey: envelope.idempotencyKey,
      source: envelope.source || {}, payloadHash, result: {reason: limit.reason},
    });
    return {ok: false, status: 'denied', reason: limit.reason, correlationId: envelope.correlationId};
  }
  if (envelope.expectedPreview && envelope.expectedPreview !== previewVersion(envelope, quote)) {
    return {ok: false, status: 'stale-preview', reason: 'The command preview is stale because the transaction, balances, configuration or authority changed. Review the current effect and confirm again.', correlationId: envelope.correlationId};
  }
  let result;
  try {
    result = service.execute(envelope);
  } catch (error) {
    result = {ok: false, status: 'failed', reason: error.message};
  }
  const response = {
    ...result,
    command: envelope.command,
    commandVersion: envelope.commandVersion,
    idempotencyKey: envelope.idempotencyKey,
    correlationId: envelope.correlationId,
    source: envelope.source || {},
    executedAt: now(),
    authority: authority.reason || 'Authorized',
  };
  emitBusinessEvent({type: result.ok ? 'command.executed' : 'command.failed', aggregateId: envelope.command, aggregateType: 'command', actor: envelope.identityId, origin: envelope.origin || envelope.source?.type || 'ui', source: envelope.source || {}, correlationId: envelope.correlationId, payload: {command: envelope.command, status: result.status || (result.ok ? 'completed' : 'failed'), documents: (result.documents || []).map((document) => document.id || document), reason: result.reason || ''}});
  COMMAND_AUDIT.push({
    at: now(), identityId: envelope.identityId, businessId: envelope.businessId, membershipId: envelope.membershipId,
    command: envelope.command, status: result.ok ? (result.status || 'completed') : 'failed',
    correlationId: envelope.correlationId, idempotencyKey: envelope.idempotencyKey,
    source: envelope.source || {}, payloadHash, result: result.ok ? {documents: result.documents || [], totals: result.totals || null} : {reason: result.reason},
  });
  if (result.ok && !readOnly) IDEMPOTENCY.set(idKey, {payloadHash, result: JSON_SAFE(response), at: now()});
  return response;
}

export function commandAudit() { return COMMAND_AUDIT.slice(); }
export function commandIdempotencySize() { return IDEMPOTENCY.size; }
export function resetCommandState() { IDEMPOTENCY.clear(); COMMAND_AUDIT.length = 0; }

/* ------------------------------------------------------------- mappings */
export function today() {
  return BUSINESS_TODAY;
}

function mappedValue(entry, record, app, installation) {
  if (entry === undefined) return undefined;
  if (entry === null) return '';
  if (Array.isArray(entry)) return entry.map((item) => mappedValue(item, record, app, installation));
  if (typeof entry !== 'object') {
    const text = String(entry);
    if (text.startsWith('literal:')) return text.slice(8);
    if (text === 'today') return today();
    if (text.startsWith('field:')) return record?.values?.[text.slice(6)] ?? '';
    if (text.startsWith('default:')) return text.slice(8);
    return record?.values?.[text] ?? '';
  }
  if (entry.literal !== undefined) return entry.literal;
  if (entry.today) return today();
  if (entry.field) {
    const raw = record?.values?.[entry.field];
    const value = raw === undefined || raw === null || raw === '' ? (entry.default ?? '') : raw;
    if (entry.transform === 'number' || entry.transform === 'money' || entry.transform === 'quantity') return Number(value) || 0;
    if (entry.transform === 'boolean') return value === true || value === 'yes' || value === 'true';
    if (entry.transform === 'date') return String(value || '').slice(0, 10);
    return value;
  }
  if (entry.source === 'today') return today();
  if (entry.source === 'record') return entry.property ? record?.[entry.property] : record?.id;
  if (entry.source === 'app') return entry.property ? app?.[entry.property] : app?.id;
  if (entry.source === 'installation') return entry.property ? installation?.[entry.property] : installation?.id;
  if (entry.reference) {
    const referenceId = record?.values?.[entry.reference];
    const field = (app?.entities || []).flatMap((x) => x.fields || []).find((f) => f.key === entry.reference && f.type === 'reference');
    const target = field?.reference?.entityId;
    const targetRecord = (installation?.data?.[target] || []).find((r) => !r.deleted && r.id === referenceId);
    if (!targetRecord) return entry.default ?? '';
    const property = entry.property || field?.reference?.labelField || 'name';
    return targetRecord.values?.[property] ?? targetRecord.id;
  }
  if (entry.child) {
    const rel = (app?.entities || []).flatMap((x) => x.relationships || []).find((r) => r.id === entry.relationship);
    if (!rel) return [];
    const rows = (installation?.data?.[rel.toEntityId] || []).filter((r) => !r.deleted && String(r.values?.[rel.field] || '') === record?.id);
    const fields = entry.fields || {};
    return rows.map((row) => Object.fromEntries(Object.entries(fields).map(([target, source]) => [target, mappedValue(source, row, app, installation)])));
  }
  return Object.fromEntries(Object.entries(entry).map(([key, value]) => [key, mappedValue(value, record, app, installation)]));
}

export function buildPayloadFromMapping(definition, mapping = {}, record, app, installation) {
  const payload = {};
  for (const [key, spec] of Object.entries(definition.payload)) {
    const entry = mapping[key];
    let value = entry !== undefined ? mappedValue(entry, record, app, installation) : undefined;
    if (value === undefined || value === '') {
      if (key === 'date') value = today();
      else if (spec.default !== undefined) value = spec.default;
      else if (key === 'kind') value = definition.id.startsWith('purchasing') ? 'purchase' : 'sales';
    }
    if (value !== undefined) payload[key] = value;
  }
  return payload;
}

export function commandSource(envelope) {
  return envelope.source || {type: 'unknown'};
}

export function commandSummaryMarkup() {
  return COMMAND_DEFINITIONS.map((definition) => `<option value="${definition.id}">${definition.id}</option>`).join('');
}
