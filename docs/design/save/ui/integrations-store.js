// Simulated statutory e-invoicing connectors. No network call is made and no
// official number or QR is fabricated. All acknowledgements are explicitly
// marked simulated and retained with a production handover contract.
import {registerArray, registerObject, runTransaction} from './transaction.js';

export const AUTHORITIES = {
  FBR: {
    id: 'FBR', name: 'FBR Digital Invoicing', short: 'FBR', jurisdiction: 'Federal',
    legalBasis: 'Sales Tax Act 1990 / Sales Tax Rules 2006, Digital Invoicing (SRO 709(I)/2025 and related)',
    integrationRoute: 'Licensed integrator / PRAL digital invoicing API. Bearer token issued through FBR IRIS for the registered NTN.',
    sandboxEndpoint: 'https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata_sb',
    productionEndpoint: 'https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata',
    validateEndpoint: 'https://gw.fbr.gov.pk/di_data/v1/di/validateinvoicedata',
    required: ['sellerNTNCNIC', 'sellerBusinessName', 'sellerProvince', 'sellerAddress', 'licenseIntegrator', 'credentialRef'],
    fields: ['invoiceType', 'invoiceDate', 'sellerNTNCNIC', 'sellerBusinessName', 'sellerProvince', 'sellerAddress', 'buyerNTNCNIC', 'buyerBusinessName', 'buyerProvince', 'buyerAddress', 'buyerRegistrationType', 'invoiceRefNo', 'scenarioId', 'items'],
    itemFields: ['hsCode', 'productDescription', 'rate', 'uoM', 'quantity', 'totalValues', 'valueSalesExcludingST', 'fixedNotifiedValueOrRetailPrice', 'salesTaxApplicable', 'salesTaxWithheldAtSource', 'extraTax', 'furtherTax', 'sroScheduleNo', 'fedPayable', 'discount', 'saleType', 'sroItemSerialNo'],
    officialReferenceLabel: 'IRN / FBR invoice number',
    verificationLabel: 'FBR verification QR',
    note: 'Production integration requires an authorized licensed-integrator arrangement and FBR-issued credentials. The endpoint values are documented for backend implementation and are never called by this browser fixture.'
  },
  PRA: {
    id: 'PRA', name: 'PRA Electronic Invoicing', short: 'PRA', jurisdiction: 'Punjab',
    legalBasis: 'Punjab Sales Tax on Services Act / Punjab Electronic Invoice Monitoring System Rules',
    integrationRoute: 'PRA e-IMS / Software Fiscal Device registration and authorized POS integration. Registration, POS ID, fiscal device reference and credentials are issued through PRA onboarding.',
    sandboxEndpoint: 'Configured by PRA onboarding / authorized integrator',
    productionEndpoint: 'Configured by PRA onboarding / authorized integrator',
    validateEndpoint: 'PRA e-IMS verification service',
    required: ['registrationNo', 'posId', 'businessName', 'serviceCategory', 'fiscalDeviceRef', 'credentialRef'],
    fields: ['posId', 'invoiceNumber', 'invoiceDate', 'serviceCategory', 'taxRate', 'amount', 'tax', 'total', 'qrPayload'],
    itemFields: ['description', 'quantity', 'rate', 'amount', 'tax', 'total'],
    officialReferenceLabel: 'PRA fiscal invoice number',
    verificationLabel: 'PRA e-IMS verification QR',
    note: 'PRA does not share FBR’s payload or registration process. The exact software-fiscal-device messages are supplied through PRA onboarding and must be implemented against the issued specification, not guessed.'
  }
};

const all = () => ({mode: 'all', selected: []});
const scope = (values = {}) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, {mode: 'selected', selected: value}]));

export const INTEGRATION_CONFIG = {
  FBR: {
    id: 'FBR', enabled: true, status: 'Sandbox ready (simulated)', environment: 'sandbox',
    sellerNTNCNIC: '1234567-8', sellerBusinessName: 'Northstar Trading (Pvt) Ltd', sellerProvince: 'Sindh', sellerAddress: 'Office 4, Clifton Block 5, Karachi',
    licenseIntegrator: 'PRAL / authorized integrator (simulated arrangement)', credentialRef: 'vault://northstar/fbr-sandbox', scenarioId: 'SN001',
    locations: ['HQ', 'OUT-KHI-01'], autoSubmit: false, lastTest: '2026-11-30 09:40', lastTestResult: 'Configuration shape accepted; no network call made.',
    itemMappings: { 'ITM-PACK': {hsCode: '4819.1000', uoM: 'Numbers, pieces, units', saleType: 'Goods at standard rate (default)'}, 'ITM-INK': {hsCode: '3215.1100', uoM: 'Numbers, pieces, units', saleType: 'Goods at standard rate (default)'}, 'SRV-CONSULT': {hsCode: '9983.0000', uoM: 'Numbers, pieces, units', saleType: 'Services at standard rate'}, 'SRV-SUPPORT': {hsCode: '9983.0000', uoM: 'Numbers, pieces, units', saleType: 'Services at standard rate'} },
    classificationNote: 'Synthetic demo mapping only. Official HS code, sale type, SRO and rate classification must be confirmed by the taxpayer/integrator before production activation.'
  },
  PRA: {
    id: 'PRA', enabled: false, status: 'Not configured', environment: 'sandbox',
    registrationNo: '', posId: '', businessName: 'Northstar Trading (Pvt) Ltd', serviceCategory: '', fiscalDeviceRef: '', credentialRef: '',
    locations: [], autoSubmit: false, lastTest: '', lastTestResult: '',
    itemMappings: {}, classificationNote: 'PRA registration, POS ID and service-category mapping are issued during e-IMS onboarding.'
  }
};
registerObject(INTEGRATION_CONFIG, 'integration-config');

export const PACKAGE_ENTITLEMENTS = {package: 'Business', integrations: true, FBR: true, PRA: true};
registerObject(PACKAGE_ENTITLEMENTS, 'integration-entitlements');

export const SUBMISSIONS = [];
registerArray(SUBMISSIONS, 'statutory-submissions');
export const INTEGRATION_HISTORY = [
  {id: 'INT-H-001', at: '2026-11-30 09:40', actor: 'A. Rehman', authority: 'FBR', action: 'Sandbox test', detail: 'Configuration fields validated. No network call made.'},
  {id: 'INT-H-002', at: '2026-11-30 09:42', actor: 'A. Rehman', authority: 'FBR', action: 'Enabled', detail: 'Sandbox connector enabled for manual invoice submission.'},
];
registerArray(INTEGRATION_HISTORY, 'integration-history');
let SUB_SEQ = 0;
let HISTORY_SEQ = INTEGRATION_HISTORY.length;

const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
const now = () => '2026-11-30 ' + new Date().toISOString().slice(11, 19);
const entitlement = (authority) => Boolean(PACKAGE_ENTITLEMENTS.integrations && PACKAGE_ENTITLEMENTS[authority]);
const configured = (authority) => {
  const config = INTEGRATION_CONFIG[authority];
  return Boolean(config && AUTHORITIES[authority].required.every((key) => String(config[key] || '').trim()));
};
export const isEntitled = entitlement;
export const isConfigured = configured;
export const isEnabled = (authority) => Boolean(INTEGRATION_CONFIG[authority]?.enabled && entitlement(authority) && configured(authority));
export const configFor = (authority) => INTEGRATION_CONFIG[authority] || null;
export const submissionsFor = (invoiceId, authority = '') => SUBMISSIONS.filter((s) => s.invoiceId === invoiceId && (!authority || s.authority === authority));
export const submissionFor = (invoiceId, authority) => submissionsFor(invoiceId, authority).sort((a, b) => b.attempt - a.attempt)[0] || null;
export const latestSubmission = (invoiceId) => SUBMISSIONS.filter((s) => s.invoiceId === invoiceId).sort((a, b) => b.attempt - a.attempt)[0] || null;

export function integrationProblem(authority) {
  if (!AUTHORITIES[authority]) return 'Unknown integration.';
  if (!entitlement(authority)) return `${AUTHORITIES[authority].name} is not included in the current package. Contact Economic Systems; historical records remain available.`;
  if (!configured(authority)) return `${AUTHORITIES[authority].name} is not fully configured. Complete the guided setup and required registration fields.`;
  if (!INTEGRATION_CONFIG[authority].enabled) return `${AUTHORITIES[authority].name} is disabled. Historical submissions are retained.`;
  return '';
}

function itemMapping(authority, itemCode) {
  return (INTEGRATION_CONFIG[authority].itemMappings || {})[itemCode] || null;
}

export function buildPayload(authority, invoice) {
  const config = INTEGRATION_CONFIG[authority];
  if (!config) throw new Error('Unknown authority.');
  const isSales = invoice.kind === 'sales';
  const lines = (invoice.lines || []).filter((line) => line.item || line.description);
  const items = lines.map((line) => {
    const mapping = itemMapping(authority, line.item) || {};
    const qty = Number(line.qty) || 0;
    const price = Number(line.price) || 0;
    const net = money(qty * price * (1 - (Number(line.discount) || 0) / 100));
    const tax = money(net * (Number(line.tax) || 0) / 100);
    if (authority === 'FBR') return {hsCode: mapping.hsCode || '', productDescription: line.description || line.item || '', rate: String(line.tax || 0) + '%', uoM: mapping.uoM || '', quantity: qty, totalValues: money(net + tax), valueSalesExcludingST: net, fixedNotifiedValueOrRetailPrice: 0, salesTaxApplicable: tax, salesTaxWithheldAtSource: 0, extraTax: 0, furtherTax: 0, sroScheduleNo: '', fedPayable: 0, discount: 0, saleType: mapping.saleType || '', sroItemSerialNo: ''};
    return {description: line.description || line.item || '', quantity: qty, rate: price, amount: net, tax, total: money(net + tax)};
  });
  if (authority === 'FBR') {
    return {invoiceType: invoice.kind === 'credit-note' ? 'Credit Note' : invoice.kind === 'debit-note' ? 'Debit Note' : invoice.kind === 'sales' ? 'Sale Invoice' : 'Purchase Invoice', invoiceDate: invoice.date, sellerNTNCNIC: config.sellerNTNCNIC, sellerBusinessName: config.sellerBusinessName, sellerProvince: config.sellerProvince, sellerAddress: config.sellerAddress, buyerNTNCNIC: invoice.buyerRegistration || '', buyerBusinessName: invoice.party || '', buyerProvince: invoice.buyerProvince || '', buyerAddress: invoice.buyerAddress || '', buyerRegistrationType: invoice.buyerRegistrationType || 'Unregistered', invoiceRefNo: invoice.reference || invoice.id, scenarioId: config.scenarioId || '', items};
  }
  return {posId: config.posId, invoiceNumber: invoice.id, invoiceDate: invoice.date, serviceCategory: config.serviceCategory || '', taxRate: invoice.taxRate || '', amount: money(invoice.net), tax: money(invoice.tax), total: money(invoice.gross), items, qrPayload: null};
}

function validateInvoice(authority, invoice) {
  const errors = [];
  if (!invoice || !invoice.id || !invoice.date) errors.push('A posted invoice with a date is required.');
  if ((invoice.state || 'posted') !== 'posted') errors.push('Only a posted invoice can be submitted.');
  if (!(Math.abs(Number(invoice.gross)) > 0)) errors.push('The invoice value must be non-zero.');
  const config = INTEGRATION_CONFIG[authority];
  if (authority === 'FBR') {
    (invoice.lines || []).forEach((line, index) => {
      const mapping = itemMapping(authority, line.item);
      if (!mapping?.hsCode) errors.push(`Line ${index + 1}${line.item ? ' (' + line.item + ')' : ''} has no HS-code classification.`);
    });
    if (!String(invoice.party || '').trim()) errors.push('Buyer name is required.');
    if (!['Registered', 'Unregistered'].includes(invoice.buyerRegistrationType || 'Unregistered')) errors.push('Buyer registration type is invalid.');
    if (!config.sellerNTNCNIC) errors.push('Seller NTN/CNIC is required.');
    if (!config.credentialRef) errors.push('Credential reference is required.');
  } else {
    if (!config.posId) errors.push('PRA POS ID is required.');
    if (!config.fiscalDeviceRef) errors.push('PRA fiscal-device reference is required.');
    if (!config.serviceCategory) errors.push('PRA service category is required.');
  }
  return [...new Set(errors)];
}

export function simulateSubmission({authority, invoice, user = 'A. Rehman', note = ''}) {
  const problem = integrationProblem(authority);
  if (problem) throw new Error(problem);
  const existing = submissionFor(invoice.id, authority);
  if (existing && ['simulated-acknowledged', 'pending'].includes(existing.status)) return {...existing, duplicateRetry: true};
  const invoiceErrors = validateInvoice(authority, invoice);
  const attempt = (existing?.attempt || 0) + 1;
  const failed = invoiceErrors.length > 0;
  const record = {
    id: 'SUB-' + authority + '-' + String(++SUB_SEQ).padStart(5, '0'),
    authority, invoiceId: invoice.id, invoiceKind: invoice.kind || 'sales', originalInvoice: invoice.originalInvoice || '', invoiceDate: invoice.date,
    party: invoice.party || '', buyerRegistration: invoice.buyerRegistration || invoice.ntn || '',
    net: money(invoice.net), tax: money(invoice.tax), gross: money(invoice.gross),
    status: failed ? 'rejected' : 'simulated-acknowledged', simulated: true,
    authorityReference: failed ? '' : 'SIM-' + authority + '-' + String(SUB_SEQ).padStart(5, '0'),
    verificationUrl: failed ? '' : `SIMULATED-NOT-VERIFIABLE://${authority}/${invoice.id}`,
    qrPayload: failed ? '' : `SIMULATED-QR-NOT-VERIFIABLE:${authority}:${invoice.id}`,
    submittedOn: now(), responseCode: failed ? 'VALIDATION_FAILED' : 'SIM-ACK', responseMessage: failed ? invoiceErrors.join(' ') : 'Simulated acknowledgement recorded. No data left SAVEN and this is not an official authority reference.',
    attempt, user, note, payload: buildPayload(authority, invoice), history: [{at: now(), action: failed ? 'rejected' : 'simulated-acknowledged', by: user, detail: failed ? invoiceErrors.join(' ') : 'No network call made.'}]
  };
  SUBMISSIONS.push(record);
  INTEGRATION_HISTORY.push({id: 'INT-H-' + String(++HISTORY_SEQ).padStart(3, '0'), at: now(), actor: user, authority, action: failed ? 'Submission rejected (simulated)' : 'Submission acknowledged (simulated)', detail: `${invoice.id} · attempt ${attempt}`});
  return record;
}

export function saveIntegrationConfig(authority, patch, actor = 'A. Rehman') {
  if (!AUTHORITIES[authority]) throw new Error('Unknown authority.');
  const config = INTEGRATION_CONFIG[authority];
  if (!entitlement(authority)) throw new Error(`${AUTHORITIES[authority].name} is not included in the current package.`);
  const allowed = ['environment', 'sellerNTNCNIC', 'sellerBusinessName', 'sellerProvince', 'sellerAddress', 'licenseIntegrator', 'credentialRef', 'scenarioId', 'locations', 'autoSubmit', 'registrationNo', 'posId', 'businessName', 'serviceCategory', 'fiscalDeviceRef', 'itemMappings', 'classificationNote'];
  for (const [key, value] of Object.entries(patch)) if (allowed.includes(key)) config[key] = value;
  INTEGRATION_HISTORY.push({id: 'INT-H-' + String(++HISTORY_SEQ).padStart(3, '0'), at: now(), actor, authority, action: 'Configuration updated', detail: 'Registration, connection reference, locations, classification or automatic-submission settings changed.'});
  return config;
}
export function setIntegrationEnabled(authority, enabled, actor = 'A. Rehman') {
  if (!AUTHORITIES[authority]) throw new Error('Unknown authority.');
  if (enabled && !entitlement(authority)) throw new Error(`${AUTHORITIES[authority].name} is not included in the current package.`);
  if (enabled && !configured(authority)) throw new Error(`${AUTHORITIES[authority].name} is not fully configured. Complete the guided setup and required registration fields.`);
  INTEGRATION_CONFIG[authority].enabled = Boolean(enabled);
  INTEGRATION_CONFIG[authority].status = enabled ? (INTEGRATION_CONFIG[authority].environment === 'production' ? 'Active (simulated)' : 'Sandbox ready (simulated)') : 'Disabled';
  INTEGRATION_HISTORY.push({id: 'INT-H-' + String(++HISTORY_SEQ).padStart(3, '0'), at: now(), actor, authority, action: enabled ? 'Enabled' : 'Disabled', detail: enabled ? 'Connector enabled for simulated submissions.' : 'Connector disabled. Historical submissions and references retained.'});
  return INTEGRATION_CONFIG[authority];
}
export function testIntegration(authority, actor = 'A. Rehman') {
  if (!AUTHORITIES[authority]) throw new Error('Unknown authority.');
  if (!entitlement(authority)) throw new Error('This connector is not included in the current package.');
  const missing = AUTHORITIES[authority].required.filter((key) => !String(INTEGRATION_CONFIG[authority][key] || '').trim());
  const result = missing.length ? 'Configuration incomplete: ' + missing.join(', ') : 'Configuration shape accepted; no network call made.';
  INTEGRATION_CONFIG[authority].lastTest = now();
  INTEGRATION_CONFIG[authority].lastTestResult = result;
  INTEGRATION_CONFIG[authority].status = missing.length ? 'Configuration incomplete' : 'Validated (simulated)';
  INTEGRATION_HISTORY.push({id: 'INT-H-' + String(++HISTORY_SEQ).padStart(3, '0'), at: now(), actor, authority, action: 'Connection test', detail: result});
  return {ok: !missing.length, result, missing};
}
export function integrationSummary(invoices = []) {
  const total = invoices.length;
  const submitted = invoices.filter((inv) => ['simulated-acknowledged', 'submitted'].includes(submissionFor(inv.id, 'FBR')?.status) || ['simulated-acknowledged', 'submitted'].includes(submissionFor(inv.id, 'PRA')?.status)).length;
  const exceptions = SUBMISSIONS.filter((s) => ['rejected', 'unconfirmed', 'pending'].includes(s.status)).length;
  const byAuthority = Object.fromEntries(['FBR', 'PRA'].map((authority) => [authority, {submitted: SUBMISSIONS.filter((s) => s.authority === authority && ['simulated-acknowledged', 'submitted'].includes(s.status)).length, exceptions: SUBMISSIONS.filter((s) => s.authority === authority && ['rejected', 'unconfirmed', 'pending'].includes(s.status)).length, enabled: isEnabled(authority), entitled: entitlement(authority)}]));
  return {total, submitted, exceptions, byAuthority, unsubmitted: Math.max(0, total - submitted)};
}
export function reconciliationRows(invoices = []) {
  return invoices.map((inv) => {
    const fbr = submissionFor(inv.id, 'FBR');
    const pra = submissionFor(inv.id, 'PRA');
    const fbrDifference = fbr ? money(Number(fbr.gross) - Number(inv.gross)) : null;
    const praDifference = pra ? money(Number(pra.gross) - Number(inv.gross)) : null;
    const rejected = fbr?.status === 'rejected' || pra?.status === 'rejected';
    const unconfirmed = fbr?.status === 'unconfirmed' || pra?.status === 'unconfirmed';
    const differences = [fbrDifference, praDifference].filter((v) => v !== null);
    const mismatch = differences.some((v) => Math.abs(v) > 0.005);
    return {
      invoice: inv, fbr, pra, fbrDifference, praDifference,
      status: !fbr && !pra ? 'not submitted' : rejected ? 'exception' : unconfirmed ? 'unconfirmed' : mismatch ? 'difference' : 'consistent',
    };
  });
}
export function resetSubmission(invoiceId, authority) {
  const rows = SUBMISSIONS.filter((s) => s.invoiceId === invoiceId && s.authority === authority);
  return rows;
}

// ---------------------------------------------------------------------------
// External integration journeys (synthetic sources, no network access).
// Customers sync and bank-statement ingestion are represented end to end:
// preview -> validate -> run -> retained outcome/exception -> reconciliation.
// No accounting document is posted by these journeys.
// ---------------------------------------------------------------------------

export const EXTERNAL_SOURCES = {
  SHOPIFY: {
    id: 'SHOPIFY', name: 'Shopify (synthetic)', kind: 'Commerce', entity: 'Customers', direction: 'Inbound',
    endpointRef: 'config://northstar/shopify-development', credentialRef: 'vault://northstar/shopify-dev',
    status: 'Ready (synthetic)', lastRun: '2026-11-29 18:00', note: 'Development store export supplied as a local fixture. No Shopify API is called.',
  },
  BANK: {
    id: 'BANK', name: 'Bank statement feed (synthetic)', kind: 'Banking', entity: 'Statement lines', direction: 'Inbound',
    endpointRef: 'config://northstar/bank-statement-feed', credentialRef: 'vault://northstar/bank-feed-dev',
    status: 'Ready (synthetic)', lastRun: '2026-11-30 08:15', note: 'Statement lines are supplied as a local fixture for matching. No bank connection is opened.',
  },
};

export const EXTERNAL_TARGETS = {
  SHOPIFY: ['party.externalId', 'party.name', 'party.email', 'party.phone', 'party.status'],
  BANK: ['statement.date', 'statement.reference', 'statement.description', 'statement.amount'],
};
export const EXTERNAL_SOURCE_FIELDS = {
  SHOPIFY: ['customer.id', 'customer.name', 'customer.email', 'customer.phone', 'customer.status'],
  BANK: ['line.date', 'line.reference', 'line.description', 'line.amount'],
};

export const EXTERNAL_MAPPINGS = {
  SHOPIFY: [
    {source: 'customer.id', target: 'party.externalId', required: true, transform: 'trim'},
    {source: 'customer.name', target: 'party.name', required: true, transform: 'trim'},
    {source: 'customer.email', target: 'party.email', required: true, transform: 'lowercase'},
    {source: 'customer.phone', target: 'party.phone', required: false, transform: 'trim'},
    {source: 'customer.status', target: 'party.status', required: true, transform: 'lowercase'},
  ],
  BANK: [
    {source: 'line.date', target: 'statement.date', required: true, transform: 'iso-date'},
    {source: 'line.reference', target: 'statement.reference', required: true, transform: 'trim'},
    {source: 'line.description', target: 'statement.description', required: false, transform: 'trim'},
    {source: 'line.amount', target: 'statement.amount', required: true, transform: 'decimal'},
  ],
};

const EXTERNAL_BATCHES = {
  SHOPIFY: [
    {sourceId: 'SHP-C-1001', name: 'Crescent Textiles', email: 'ap@crescent.example', phone: '+92 300 2222222', status: 'active'},
    {sourceId: 'SHP-C-1002', name: 'Atlas Studio', email: 'billing@atlas.example', phone: '', status: 'active'},
    {sourceId: 'SHP-C-1003', name: '', email: 'unknown@example.invalid', phone: '', status: 'active'},
    {sourceId: 'SHP-C-1004', name: 'Orbit Retail', email: '', phone: '+92 300 3333333', status: 'active'},
  ],
  BANK: [
    {sourceId: 'STMT-001', date: '2026-11-28', reference: 'RCPT-2026-0012', description: 'Atlas Studio receipt', amount: 16500},
    {sourceId: 'STMT-002', date: '2026-11-29', reference: 'PAY-2026-0031', description: 'Willow Supplies payment', amount: -4200},
    {sourceId: 'STMT-003', date: '2026-11-29', reference: 'UNKNOWN-778', description: 'Unidentified credit', amount: 900},
  ],
};

export const EXTERNAL_CUSTOMERS = [
  {party: 'Atlas Studio', externalId: 'SHP-C-0901', email: 'billing@atlas.example', status: 'linked', runId: 'RUN-2026-0001', at: '2026-11-29 18:00'},
];

let SAVEN_BANK_REFS = {'RCPT-2026-0012': 16500, 'PAY-2026-0031': -4200};
export const EXTERNAL_RUNS = [
  {id: 'RUN-2026-0001', source: 'SHOPIFY', at: '2026-11-29 18:00', actor: 'A. Rehman', received: 2, succeeded: 2, exceptions: 0, status: 'completed', correlation: 'CORR-SYNC-0001', detail: 'Customer records matched to the party master by external id and email.'},
];
export const EXTERNAL_OUTCOMES = [
  {id: 'OUT-2026-0001', runId: 'RUN-2026-0001', source: 'SHOPIFY', sourceId: 'SHP-C-0901', targetRef: 'Atlas Studio', result: 'updated', reason: 'Existing customer linked by external id.'},
  {id: 'OUT-2026-0002', runId: 'RUN-2026-0001', source: 'SHOPIFY', sourceId: 'SHP-C-0902', targetRef: 'Linden Design', result: 'created', reason: 'New customer created in the staging master.'},
];
export const EXTERNAL_EXCEPTIONS = [
  {id: 'EXT-EX-0001', runId: 'RUN-2026-0001', source: 'BANK', sourceId: 'STMT-OLD-09', reason: 'Statement amount does not match the referenced SAVEN receipt.', status: 'open', resolution: '', at: '2026-11-29 08:10'},
];

let RUN_SEQ = 1;
let OUT_SEQ = 2;
let EX_SEQ = 1;
const stamp = () => '2026-11-30 ' + new Date().toISOString().slice(11, 19);

export function externalPreview(source) {
  const records = (EXTERNAL_BATCHES[source] || []).map((record) => ({...record, problem: validateRecord(source, record)}));
  const mappings = EXTERNAL_MAPPINGS[source] || [];
  const missingRequired = mappings.filter((m) => m.required && !m.target).length;
  return {records, mappings, missingRequired, source: EXTERNAL_SOURCES[source]};
}

function validateRecord(source, record) {
  if (source === 'SHOPIFY') {
    if (!record.sourceId) return 'Source customer id is missing.';
    if (!record.name) return 'Customer name is required.';
    if (!record.email) return 'Customer email is required for this mapping.';
    return '';
  }
  if (source === 'BANK') {
    if (!record.date) return 'Statement date is required.';
    if (!record.reference) return 'Statement reference is required.';
    if (!Number.isFinite(Number(record.amount)) || Number(record.amount) === 0) return 'Statement amount is missing or zero.';
    return '';
  }
  return 'Unknown source entity.';
}

export function runExternalSync(source, actor = 'A. Rehman') {
  const preview = externalPreview(source);
  if (!EXTERNAL_SOURCES[source]) throw new Error('Unknown integration source.');
  if (preview.missingRequired) throw new Error('Required mapping targets are missing. Validate the mapping before running the sync.');
  const runId = 'RUN-2026-' + String(++RUN_SEQ).padStart(4, '0');
  let succeeded = 0;
  const outcomes = [];
  runTransaction(() => {
    for (const record of preview.records) {
      const problem = validateRecord(source, record);
      if (problem) {
        EXTERNAL_EXCEPTIONS.push({id: 'EXT-EX-' + String(++EX_SEQ).padStart(4, '0'), runId, source, sourceId: record.sourceId, reason: problem, status: 'open', resolution: '', at: stamp()});
        outcomes.push({id: 'OUT-2026-' + String(++OUT_SEQ).padStart(4, '0'), runId, source, sourceId: record.sourceId, targetRef: '', result: 'exception', reason: problem});
        continue;
      }
      let targetRef = record.sourceId;
      let result = 'created';
      if (source === 'SHOPIFY') {
        const existing = EXTERNAL_CUSTOMERS.find((c) => c.externalId === record.sourceId || c.party === record.name);
        targetRef = record.name;
        if (existing) { Object.assign(existing, {email: record.email, status: 'linked', runId, at: stamp()}); result = 'updated'; }
        else EXTERNAL_CUSTOMERS.push({party: record.name, externalId: record.sourceId, email: record.email, status: 'linked', runId, at: stamp()});
      } else {
        const expected = SAVEN_BANK_REFS[record.reference];
        if (expected === undefined) {
          const reason = 'No SAVEN receipt or payment matches this statement reference.';
          EXTERNAL_EXCEPTIONS.push({id: 'EXT-EX-' + String(++EX_SEQ).padStart(4, '0'), runId, source, sourceId: record.sourceId, reason, status: 'open', resolution: '', at: stamp()});
          outcomes.push({id: 'OUT-2026-' + String(++OUT_SEQ).padStart(4, '0'), runId, source, sourceId: record.sourceId, targetRef: '', result: 'exception', reason});
          continue;
        }
        if (Math.abs(Number(expected) - Number(record.amount)) > 0.005) {
          const reason = 'Statement amount does not match the referenced SAVEN document.';
          EXTERNAL_EXCEPTIONS.push({id: 'EXT-EX-' + String(++EX_SEQ).padStart(4, '0'), runId, source, sourceId: record.sourceId, reason, status: 'open', resolution: '', at: stamp()});
          outcomes.push({id: 'OUT-2026-' + String(++OUT_SEQ).padStart(4, '0'), runId, source, sourceId: record.sourceId, targetRef: '', result: 'exception', reason});
          continue;
        }
        targetRef = record.reference; result = 'matched';
      }
      succeeded += 1;
      outcomes.push({id: 'OUT-2026-' + String(++OUT_SEQ).padStart(4, '0'), runId, source, sourceId: record.sourceId, targetRef, result, reason: 'Validated against the active mapping and local source records.'});
    }
    EXTERNAL_OUTCOMES.push(...outcomes);
    const exceptions = outcomes.filter((o) => o.result === 'exception').length;
    EXTERNAL_RUNS.push({id: runId, source, at: stamp(), actor, received: preview.records.length, succeeded, exceptions, status: exceptions ? 'completed with exceptions' : 'completed', correlation: 'CORR-SYNC-' + String(RUN_SEQ).padStart(4, '0'), detail: `${preview.source.entity} sync validated against the active mapping. No external network call was made.`});
    EXTERNAL_SOURCES[source].lastRun = stamp();
  }, 'external-sync');
  return EXTERNAL_RUNS.at(-1);
}

export function saveExternalMapping(source, rows, actor = 'A. Rehman') {
  if (!EXTERNAL_SOURCES[source]) throw new Error('Unknown integration source.');
  if (!Array.isArray(rows) || rows.length !== EXTERNAL_MAPPINGS[source].length) throw new Error('Every existing mapping row must be retained.');
  const allowedTargets = EXTERNAL_TARGETS[source] || [];
  const allowedSources = EXTERNAL_SOURCE_FIELDS[source] || [];
  const seenSources = new Set();
  const seenTargets = new Set();
  for (const row of rows) {
    if (!allowedSources.includes(row.source)) throw new Error(`Source field ${row.source || '(blank)'} is not allow-listed.`);
    if (!allowedTargets.includes(row.target)) throw new Error(`Target ${row.target || '(blank)'} is not allow-listed.`);
    if (seenSources.has(row.source)) throw new Error(`Source field ${row.source} is mapped more than once.`);
    if (seenTargets.has(row.target)) throw new Error(`Target ${row.target} is mapped more than once.`);
    if (!String(row.transform || '').trim()) throw new Error(`Mapping ${row.source} needs a transform.`);
    seenSources.add(row.source);
    seenTargets.add(row.target);
  }
  if (EXTERNAL_SOURCE_FIELDS[source].some((field) => !seenSources.has(field))) throw new Error('Every source field must retain a mapping row.');
  const required = new Set(EXTERNAL_MAPPINGS[source].filter((m) => m.required).map((m) => m.source));
  if ([...required].some((field) => !rows.find((r) => r.source === field))) throw new Error('A required mapping row cannot be removed.');
  EXTERNAL_MAPPINGS[source] = rows.map((r) => ({...r, required: required.has(r.source)}));
  INTEGRATION_HISTORY.push({id: 'INT-H-' + String(++HISTORY_SEQ).padStart(3, '0'), at: stamp(), actor, authority: source, action: 'Mapping updated', detail: `${rows.length} allow-listed field mappings retained. No external call made.`});
  return EXTERNAL_MAPPINGS[source];
}

export function resolveExternalException(id, resolution, actor = 'A. Rehman') {
  const row = EXTERNAL_EXCEPTIONS.find((x) => x.id === id);
  if (!row) throw new Error('Exception not found.');
  if (!String(resolution || '').trim()) throw new Error('A resolution note is required.');
  row.status = 'resolved';
  row.resolution = String(resolution).trim();
  row.resolvedBy = actor;
  row.resolvedAt = stamp();
  return row;
}

export function retryExternalException(id, actor = 'A. Rehman') {
  const row = EXTERNAL_EXCEPTIONS.find((x) => x.id === id);
  if (!row) throw new Error('Exception not found.');
  const record = (EXTERNAL_BATCHES[row.source] || []).find((r) => r.sourceId === row.sourceId);
  if (!record) {
    const outcome = {id: 'OUT-2026-' + String(++OUT_SEQ).padStart(4, '0'), runId: row.runId, source: row.source, sourceId: row.sourceId, targetRef: '', result: 'exception', reason: 'The source record is no longer present in the staged batch.'};
    EXTERNAL_OUTCOMES.push(outcome);
    return outcome;
  }
  const problem = validateRecord(row.source, record);
  if (problem) {
    row.reason = problem;
    return {result: 'exception', reason: problem};
  }
  const outcome = {id: 'OUT-2026-' + String(++OUT_SEQ).padStart(4, '0'), runId: row.runId, source: row.source, sourceId: row.sourceId, targetRef: record.reference || record.name, result: 'retried', reason: `Retry by ${actor}; the original exception remains retained.`};
  EXTERNAL_OUTCOMES.push(outcome);
  row.status = 'retried';
  row.resolution = 'Retried after correction; original reason and evidence retained.';
  return outcome;
}

export function externalSummary() {
  const open = EXTERNAL_EXCEPTIONS.filter((x) => x.status === 'open').length;
  const resolved = EXTERNAL_EXCEPTIONS.filter((x) => x.status !== 'open').length;
  const customers = EXTERNAL_CUSTOMERS.length;
  const matched = EXTERNAL_OUTCOMES.filter((o) => o.result === 'matched').length;
  return {open, resolved, customers, matched, runs: EXTERNAL_RUNS.length};
}
