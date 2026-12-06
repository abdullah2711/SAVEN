// Shared document-oriented print engine. A print is a frozen snapshot rendered
// through one versioned format; it is never the application page.
// The browser fixture generates print HTML and uses the browser's own print/PDF
// dialog. Production PDF/scheduler delivery belongs to the PostgreSQL backend.
import {escape as e} from './model.js';
import {currentUser, canField, fieldDenials, authorize} from './access-store.js';
import {registerArray} from './transaction.js';
import {SETTINGS_STATE} from './settings-store.js';
import {CASH_BANK, ITEMS} from './accounting-model.js';
import {lineBase, lineDiscount as mathLineDiscount, lineNet, lineTax, lineGross, invoiceTotals} from './invoice-math.js';

const PRINT_PERMISSION = {
  'sales-invoice': {module: 'sales', page: 'invoices'},
  'purchase-bill': {module: 'purchases', page: 'bills'},
  'pos-receipt': {module: 'pos', page: 'transactions'},
  'receipt': {module: 'accounting', page: 'payments'},
  'payment': {module: 'accounting', page: 'payments'},
  'journal': {module: 'accounting', page: 'journals'},
  'quotation': {module: 'sales', page: 'quotations'},
  'sales-order': {module: 'sales', page: 'orders'},
  'purchase-order': {module: 'purchases', page: 'orders'},
  'goods-receipt': {module: 'inventory', page: 'receipts'},
  'delivery-note': {module: 'inventory', page: 'delivery'},
  'stock-transfer': {module: 'inventory', page: 'transfers'},
  'stock-adjustment': {module: 'inventory', page: 'adjustments'},
  'stock-count': {module: 'inventory', page: 'counts'},
  'production': {module: 'manufacturing', page: 'orders'},
  'material-consumption': {module: 'manufacturing', page: 'production'},
  'asset-acquisition': {module: 'assets', page: 'register'},
  'asset-disposal': {module: 'assets', page: 'register'},
  'asset-movement': {module: 'assets', page: 'register'},
  'asset-register': {module: 'assets', page: 'register'},
  'depreciation-schedule': {module: 'assets', page: 'depreciation'},
  'payslip': {module: 'people', page: 'payslips'},
  'payroll-register': {module: 'people', page: 'payroll'},
  'party-statement': {module: 'reports', page: 'ageing'},
  'trial-balance': {module: 'reports', page: 'trial'},
  'financial-statements': {module: 'reports', page: 'position'},
  'report': {module: 'reports', page: 'trial'},
  'studio-document': {module: 'studio', page: 'applications'},
};
const money = (value) => Number(value || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const nowStamp = () => '2026-11-30';
const itemLabel = (code) => (code ? ((ITEMS.find((item) => item.code === code) || {}).name || code) : '');
export function businessIdentity() {
  const company = SETTINGS_STATE.company || {};
  return {legalName: company.legalName || company.tradingName || 'SAVEN Business', tradingName: company.tradingName || '', address: [company.address, company.city, company.country].filter(Boolean).join(', '), taxId: company.taxId || '', registration: company.registration || '', phone: company.phone || '', email: company.email || '', website: company.website || ''};
}
export function bankDetails() {
  const account = (CASH_BANK || []).find((entry) => entry.kind === 'bank' && entry.status !== 'archived');
  return account ? `${account.name}${account.currency ? ' · ' + account.currency : ''}` : '';
}
const hash = (text) => { let value = 0; for (let i = 0; i < String(text).length; i += 1) value = ((value << 5) - value + String(text).charCodeAt(i)) | 0; return `fixture-${Math.abs(value).toString(16).padStart(8, '0')}`; };

export const PRINT_DOCUMENT_TYPES = [
  ['sales-invoice', 'Sales invoice'], ['purchase-bill', 'Purchase bill'], ['pos-receipt', 'POS transaction'],
  ['receipt', 'Customer receipt'], ['payment', 'Supplier payment'], ['quotation', 'Quotation'],
  ['sales-order', 'Sales order'], ['purchase-order', 'Purchase order'], ['goods-receipt', 'Goods received note'],
  ['delivery-note', 'Goods delivery note'], ['stock-transfer', 'Stock transfer'], ['stock-adjustment', 'Stock adjustment'],
  ['stock-count', 'Stock count'], ['journal', 'Journal voucher'], ['payslip', 'Payslip'],
  ['payroll-register', 'Payroll register'], ['production', 'Production document'], ['material-consumption', 'Material consumption'],
  ['asset-acquisition', 'Asset acquisition'], ['asset-disposal', 'Asset disposal'], ['asset-movement', 'Asset movement'],
  ['asset-register', 'Asset register'], ['depreciation-schedule', 'Depreciation schedule'],
  ['bill-of-material', 'Bill of material'], ['party-statement', 'Party statement'],
  ['trial-balance', 'Trial balance'], ['financial-statements', 'Financial statements'],
  ['report', 'Accounting report'], ['studio-document', 'Application document'],
];

const baseFormat = (documentType, label, index, audience = 'party') => {
  const thermal = documentType === 'pos-receipt' || documentType === 'receipt' || documentType === 'payment';
  const internal = ['journal', 'payroll-register', 'material-consumption', 'asset-movement', 'report'].includes(documentType) || audience === 'internal';
  const isJournal = documentType === 'journal';
  const isPayment = documentType === 'receipt' || documentType === 'payment';
  return {
    id: `PF-${String(index + 1).padStart(3, '0')}-${documentType.toUpperCase()}`,
    documentType,
    name: `${label} · ${internal ? 'internal' : 'standard'}`,
    audience: internal ? 'internal' : 'party',
    paper: thermal ? '80mm' : 'A4',
    orientation: 'portrait',
    margins: thermal ? 3 : 12,
    copies: documentType === 'sales-invoice' || documentType === 'delivery-note' ? 2 : 1,
    status: 'active',
    version: 1,
    defaultFor: documentType,
    identity: {logo: true, showTaxId: true, showContact: true},
    header: '',
    footer: '',
    fields: thermal ? ['documentNumber', 'date', 'party', 'lines', 'totals'] : ['documentNumber', 'date', 'dueDate', 'party', 'lines', 'totals', 'taxBreakup', 'bank', 'terms'],
    lineColumns: isJournal ? ['description', 'debit', 'credit'] : isPayment ? ['description', 'amount'] : thermal ? ['description', 'qty', 'total'] : ['description', 'qty', 'rate', 'discount', 'net', 'tax', 'total'],
    totals: isJournal ? ['debit', 'credit'] : isPayment ? ['amount'] : documentType === 'pos-receipt' ? ['subtotal', 'discount', 'tax', 'gross', 'paid', 'change'] : thermal ? ['gross', 'paid', 'change'] : ['subtotal', 'discount', 'net', 'tax', 'withholding', 'gross', 'paid', 'returned', 'balance'],
    blocks: ['identity', 'facts', 'party', 'lines', 'totals', 'taxBreakup', 'bank', 'terms', 'status'],
    versions: [],
  };
};

export const PRINT_FORMATS = PRINT_DOCUMENT_TYPES.map(([documentType, label], index) => {
  const format = baseFormat(documentType, label, index);
  format.versions = [{version: 1, at: nowStamp(), status: 'active', summary: 'Initial standard format', body: JSON.parse(JSON.stringify({...format, versions: []}))}];
  return format;
});
registerArray(PRINT_FORMATS, 'print-formats');

// Internal format for accounting vouchers is seeded separately so one document
// type can have both a party and an internal format.
const journalInternal = JSON.parse(JSON.stringify(PRINT_FORMATS.find((format) => format.documentType === 'journal')));
journalInternal.id = 'PF-INT-JOURNAL';
journalInternal.name = 'Journal voucher · internal';
journalInternal.audience = 'internal';
journalInternal.defaultFor = '';
journalInternal.version = 1;
journalInternal.versions = [{version: 1, at: nowStamp(), status: 'active', summary: 'Initial internal voucher', body: JSON.parse(JSON.stringify({...journalInternal, versions: []}))}];
PRINT_FORMATS.push(journalInternal);

export function createPrintFormat({documentType, name, audience = 'party', paper = 'A4', orientation = 'portrait', margins = 12, copies = 1, fields = [], lineColumns = [], totals = [], status = 'active', defaultFor = '', summary = 'Format created'}) {
  const sequence = PRINT_FORMATS.length + 1;
  const format = {id: `PF-${String(sequence).padStart(3, '0')}-${String(documentType || 'DOC').toUpperCase()}-${sequence}`, documentType, name, audience, paper, orientation, margins, copies, status, version: 1, defaultFor, identity: {logo: true, showTaxId: true, showContact: true}, header: '', footer: '', fields, lineColumns, totals, blocks: ['identity', 'facts', 'party', 'lines', 'totals', 'taxBreakup', 'bank', 'terms', 'status'], versions: []};
  format.versions = [{version: 1, at: nowStamp(), status, summary, body: JSON.parse(JSON.stringify({...format, versions: []}))}];
  PRINT_FORMATS.push(format);
  return format;
}

export function savePrintFormat(formatId, patch = {}, {summary = 'Format updated', actor = ''} = {}) {
  const format = PRINT_FORMATS.find((row) => row.id === formatId);
  if (!format) throw new Error(`Print format ${formatId} does not exist.`);
  const next = {...format, ...patch, version: Number(format.version || 1) + 1};
  next.versions = [...(format.versions || []), {version: next.version, at: nowStamp(), status: next.status || 'active', summary: `${summary}${actor ? ` · ${actor}` : ''}`, body: JSON.parse(JSON.stringify({...next, versions: []}))}];
  Object.assign(format, next);
  return format;
}

export const PRINT_OUTPUTS = [];
registerArray(PRINT_OUTPUTS, 'print-outputs');
let OUTPUT_SEQ = PRINT_OUTPUTS.length;

export function resolvePrintFormat(documentType, {audience = '', formatId = ''} = {}) {
  if (formatId) {
    const exact = PRINT_FORMATS.find((format) => format.id === formatId && format.status !== 'archived');
    if (exact) return exact;
    throw new Error(`Print format ${formatId} is unavailable or archived.`);
  }
  const candidates = PRINT_FORMATS.filter((format) => format.documentType === documentType && format.status === 'active' && (!audience || format.audience === audience));
  const preferred = candidates.find((format) => format.defaultFor === documentType) || candidates[0];
  if (!preferred) throw new Error(`No active print format is configured for ${documentType}${audience ? ` (${audience})` : ''}.`);
  return preferred;
}

export function formatsFor(documentType, {audience = ''} = {}) {
  return PRINT_FORMATS.filter((format) => format.documentType === documentType && format.status === 'active' && (!audience || format.audience === audience || format.audience === 'internal'));
}

function safeLines(snapshot) {
  return (snapshot.lines || []).map((line, index) => {
    const qty = Number(line.qty ?? 0);
    const rate = Number(line.rate ?? line.price ?? 0);
    const gross = qty * rate;
    const discount = Number(line.discount ?? mathLineDiscount(line) ?? 0);
    const net = Number(line.net ?? (gross - discount));
    const tax = Number(line.taxAmount ?? line.tax ?? 0);
    return {
      key: line.key || `L${index + 1}`,
      description: line.description || line.item || line.account || 'Line',
      code: line.code || '',
      qty, rate, discount, tax, net,
      total: Number(line.total ?? (net + tax)),
      debit: line.debit,
      credit: line.credit,
      amount: line.amount,
      cells: line.cells || {},
      custom: line.custom || {},
    };
  });
}

function withholdingAmount(record, totals) {
  if (record === null || record === undefined) return 0;
  if (typeof record === 'number') return round2(record);
  if (record.amount !== undefined && record.amount !== '') return round2(record.amount);
  if (record.rate === 'custom') return round2(record.custom || 0);
  if (record.custom !== undefined && record.custom !== '' && !Number.isFinite(Number(record.rate))) return round2(record.custom);
  const base = record.basis === 'gross' ? totals.gross : record.basis === 'tax' ? totals.tax : totals.net;
  return round2(base * (Number(record.rate) || 0) / 100);
}

function invoiceWithholdingTotal(invoice, totals) {
  if (invoice.withholdingTotal !== undefined) return round2(invoice.withholdingTotal);
  if (Array.isArray(invoice.withholding)) return round2(invoice.withholding.reduce((sum, record) => sum + withholdingAmount(record, totals), 0));
  return round2(invoice.withholding || 0);
}

export function buildInvoiceSnapshot(invoice, {kind = 'sales', state = '', documentType = '', currentIdentity = false} = {}) {
  const isPurchase = kind === 'purchase';
  const taxAfterDiscount = invoice.accountingPolicy?.taxAfterDiscount ?? invoice.taxAfterDiscount ?? true;
  const computed = (invoice.lines || []).map((line) => ({
    description: line.description || itemLabel(line.item) || ((invoice.lines || []).length === 1 && invoice.description ? invoice.description : 'Line item'),
    item: line.item,
    account: line.account,
    qty: Number(line.qty || 0),
    price: Number(line.price || 0),
    discount: mathLineDiscount(line),
    net: lineNet(line),
    tax: lineTax(line, {taxAfterDiscount}),
    total: lineGross(line, {taxAfterDiscount}),
  }));
  const authoritative = invoiceTotals(invoice.lines || [], {taxAfterDiscount});
  const lines = safeLines({lines: computed});
  const gross = Number(invoice.gross ?? authoritative.gross);
  const net = Number(invoice.net ?? authoritative.net);
  const tax = Number(invoice.tax ?? authoritative.tax);
  const discount = Number(invoice.discount ?? authoritative.discount);
  const withholding = invoiceWithholdingTotal(invoice, {gross, net, tax});
  const netDue = invoice.netDue !== undefined ? round2(Number(invoice.netDue) || 0) : round2(Math.max(gross - withholding, 0));
  const paid = Number(invoice.paid || 0);
  const returned = Number(invoice.returned || 0);
  const balance = invoice.balance !== undefined ? round2(Number(invoice.balance) || 0) : round2(Math.max(netDue - paid - returned, 0));
  return {
    documentType: documentType || (isPurchase ? 'purchase-bill' : 'sales-invoice'),
    documentId: invoice.id,
    documentNumber: invoice.id,
    state: state || invoice.state || 'posted',
    date: invoice.date,
    dueDate: invoice.due,
    reference: invoice.reference || invoice.sourceOrder || '',
    business: currentIdentity ? businessIdentity() : (invoice.issuedIdentity?.business || businessIdentity()),
    bank: currentIdentity ? bankDetails() : (invoice.issuedIdentity?.bank || bankDetails()),
    identityMode: currentIdentity ? 'explicit-current-reissue' : (invoice.issuedIdentity ? 'original-issued' : 'current'),
    renderingVersion: currentIdentity ? Number(invoice.issuedIdentity?.renderingVersion || 1) + 1 : Number(invoice.issuedIdentity?.renderingVersion || 1),
    originalIdentity: invoice.issuedIdentity?.business || null,
    party: {name: invoice.party || '', code: '', registration: ''},
    currency: {code: 'PKR', symbol: 'PKR', decimals: 2},
    lines,
    totals: {subtotal: round2(net + discount), discount, net, tax, withholding, gross, netDue, paid, returned, balance},
    custom: invoice.custom || {},
    taxBreakup: tax ? [{authority: invoice.taxAuthority || 'Tax', base: net, rate: '', amount: tax}] : [],
    authority: invoice.taxAuthority || '',
    source: invoice.source || '',
    permissions: {fieldDenials: fieldDenials(currentUser())},
  };
}

export function buildPosSnapshot(sale) {
  const policy = sale.accountingPolicy?.taxAfterDiscount ?? sale.taxAfterDiscount ?? true;
  const computed = (sale.lines || []).map((line) => ({
    description: line.description || itemLabel(line.item) || 'Line item',
    item: line.item,
    qty: Number(line.qty || 0),
    price: Number(line.price || 0),
    discount: mathLineDiscount(line),
    net: lineNet(line),
    tax: lineTax(line, {taxAfterDiscount: policy}),
    total: lineGross(line, {taxAfterDiscount: policy}),
  }));
  const lines = safeLines({lines: computed});
  const authoritative = invoiceTotals(sale.lines || [], {taxAfterDiscount: policy});
  const net = Number(sale.net || authoritative.net);
  const discount = Number(sale.discount ?? authoritative.discount);
  return {
    documentType: 'pos-receipt',
    documentId: sale.id,
    documentNumber: sale.id,
    state: sale.status || 'completed',
    date: sale.date,
    business: sale.issuedIdentity?.business || businessIdentity(),
    bank: sale.issuedIdentity?.bank || bankDetails(),
    identityMode: sale.issuedIdentity ? 'original-issued' : 'current',
    party: {name: sale.customer || 'Walk-in customer', code: '', registration: ''},
    currency: {code: 'PKR', symbol: 'PKR', decimals: 2},
    lines,
    totals: {subtotal: round2(net + discount), discount, net, tax: Number(sale.tax ?? authoritative.tax), gross: Number(sale.gross || authoritative.gross), paid: Number(sale.paid || 0), returned: Number(sale.returned || 0), balance: 0, change: Number(sale.change || 0)},
    custom: {},
    taxBreakup: Number(sale.tax || authoritative.tax || 0) ? [{authority: 'Tax', base: Number(sale.net || authoritative.net), rate: '', amount: Number(sale.tax ?? authoritative.tax)}] : [],
    source: 'POS',
  };
}

export function buildSimpleSnapshot({documentType, documentId, documentNumber = '', state = 'posted', date = '', dueDate = '', party = '', reference = '', lines = [], totals = {}, custom = {}, taxBreakup = [], currency = {code: 'PKR', symbol: 'PKR', decimals: 2}, source = '', notes = ''}) {
  const cleanLines = safeLines({lines});
  return {documentType, documentId: documentId || documentNumber, documentNumber: documentNumber || documentId, state, date, dueDate, reference, business: businessIdentity(), bank: bankDetails(), party: typeof party === 'string' ? {name: party} : party, currency, lines: cleanLines, totals, custom, taxBreakup, source, notes, permissions: {fieldDenials: fieldDenials(currentUser())}};
}

export function buildJournalSnapshot(journal) {
  const lines = (journal.lines || []).map((line, index) => ({
    description: [line.account, line.description || line.narrative || '', line.party ? `· ${line.party}` : '', line.project ? `· ${line.project}` : '', line.location ? `· ${line.location}` : '', line.costCentre ? `· ${line.costCentre}` : ''].filter(Boolean).join(' '),
    debit: Number(line.debit || 0) || undefined,
    credit: Number(line.credit || 0) || undefined,
    key: `L${index + 1}`,
  }));
  const debit = round2(lines.reduce((sum, line) => sum + Number(line.debit || 0), 0));
  const credit = round2(lines.reduce((sum, line) => sum + Number(line.credit || 0), 0));
  return buildSimpleSnapshot({
    documentType: 'journal',
    documentId: journal.editingId || journal.id || journal.number || 'DRAFT-JOURNAL',
    documentNumber: journal.number || journal.id || 'Draft journal',
    state: journal.locked ? (journal.state || 'posted') : 'draft',
    date: journal.date,
    reference: journal.reference || journal.number || '',
    party: journal.narrative || 'Internal journal',
    notes: journal.narrative || '',
    lines,
    totals: {debit, credit},
  });
}

export function buildPaymentSnapshot(payment, kind = 'receipt') {
  const allocations = payment.allocations || [];
  const lines = allocations.length ? allocations.map((allocation, index) => ({
    description: `${allocation.id || allocation.document || payment.against || 'Document'}${allocation.method ? ` · ${allocation.method}` : ''}${allocation.account ? ` · ${allocation.account}` : ''}`,
    amount: Number(allocation.amount || 0),
    key: `L${index + 1}`,
  })) : [{description: payment.against ? `Settlement of ${payment.against}` : payment.notes || 'Unallocated receipt', amount: Number(payment.amount || 0)}];
  return buildSimpleSnapshot({
    documentType: kind === 'payment' ? 'payment' : 'receipt',
    documentId: payment.id,
    documentNumber: payment.id,
    state: payment.state || 'posted',
    date: payment.date,
    party: payment.party || '',
    reference: payment.reference || '',
    lines,
    totals: {amount: Number(payment.amount || 0)},
    notes: payment.notes || '',
  });
}

export function buildOrderSnapshot(order) {
  const type = order.docType === 'quotation' ? 'quotation' : order.module === 'purchases' ? (order.docType === 'rfq' ? 'purchase-order' : 'purchase-order') : 'sales-order';
  const orderPolicy = order.accountingPolicy?.taxAfterDiscount ?? order.taxAfterDiscount ?? true;
  const lines = (order.lines || []).map((line, index) => ({
    description: line.description || line.item || 'Line', item: line.item,
    qty: Number(line.qty || 0), rate: Number(line.price || 0),
    discount: mathLineDiscount(line), net: lineNet(line), tax: lineTax(line, {taxAfterDiscount: orderPolicy}), total: lineGross(line, {taxAfterDiscount: orderPolicy}), key: `L${index + 1}`,
  }));
  const net = round2(lines.reduce((sum, line) => sum + line.net, 0));
  const tax = round2(lines.reduce((sum, line) => sum + line.tax, 0));
  return buildSimpleSnapshot({
    documentType: type,
    documentId: order.id,
    documentNumber: order.id,
    state: order.status || 'draft',
    date: order.date,
    dueDate: order.due || order.validUntil || '',
    party: order.party || '',
    reference: order.reference || '',
    lines,
    totals: {subtotal: round2(net + lines.reduce((sum, line) => sum + line.discount, 0)), discount: round2(lines.reduce((sum, line) => sum + line.discount, 0)), net, tax, gross: round2(net + tax)},
    notes: order.description || '',
  });
}

export function buildStockSnapshot(document, kind = 'goods-receipt') {
  const lines = (document.lines || [document]).map((line, index) => ({
    description: `${line.item || document.item || 'Item'}${line.warehouse || document.warehouse ? ` · ${line.warehouse || document.warehouse}` : ''}${line.batch || document.batch ? ` · batch ${line.batch || document.batch}` : ''}`,
    qty: Number(line.qty ?? document.qty ?? 0),
    rate: Number(line.value || document.value || 0),
    net: Number(line.value || document.value || 0),
    total: Number(line.value || document.value || 0),
    key: `L${index + 1}`,
  }));
  const value = round2(lines.reduce((sum, line) => sum + Number(line.total || 0), 0));
  return buildSimpleSnapshot({
    documentType: kind,
    documentId: document.id,
    documentNumber: document.id,
    state: document.status || 'posted',
    date: document.date,
    party: document.party || '',
    reference: document.reference || document.source || '',
    lines,
    totals: {subtotal: value, net: value, gross: value},
    notes: document.notes || '',
  });
}

export function buildAssetSnapshot(asset, movement = null) {
  const type = movement?.type === 'disposal' ? 'asset-disposal' : movement?.type ? 'asset-movement' : 'asset-acquisition';
  const lines = movement ? [{description: `${movement.type} · ${movement.reference || movement.source || ''}`, amount: Number(movement.amount || 0)}] : [{description: `${asset.name} · ${asset.category || ''} · in service ${asset.inService || asset.date || ''}`, amount: Number(asset.cost || 0)}];
  return buildSimpleSnapshot({
    documentType: type,
    documentId: movement?.id || asset.code,
    documentNumber: movement?.id || asset.code,
    state: asset.status === 'disposed' ? 'disposed' : 'posted',
    date: movement?.date || asset.date,
    party: asset.custodian || asset.supplier || '',
    reference: movement?.reference || asset.invoiceRef || '',
    lines,
    totals: {amount: Number(movement?.amount ?? asset.cost ?? 0)},
    notes: asset.notes || movement?.notes || '',
  });
}

export function buildPayrollSnapshot(run, payslip = null) {
  const slips = payslip ? [payslip] : (run.payslips || []);
  const lines = slips.flatMap((slip) => [
    ...(slip.earnings || []).map((earning) => ({description: `${slip.name || slip.employee} · ${earning.name}`, amount: Number(earning.amount || 0)})),
    ...(slip.deductions || []).map((deduction) => ({description: `${slip.name || slip.employee} · ${deduction.name}`, amount: -Number(deduction.amount || 0)})),
  ]);
  const gross = round2(slips.reduce((sum, slip) => sum + Number(slip.gross || 0), 0));
  const net = round2(slips.reduce((sum, slip) => sum + Number(slip.net || 0), 0));
  return buildSimpleSnapshot({
    documentType: payslip ? 'payslip' : 'payroll-register',
    documentId: payslip ? `${run.id}-${payslip.employee}` : run.id,
    documentNumber: payslip ? `${run.id} · ${payslip.employee}` : run.id,
    state: run.status || 'draft',
    date: run.date,
    party: payslip ? payslip.name : `${slips.length} employees`,
    reference: run.period,
    lines,
    totals: {gross, net, amount: net},
    notes: `Payroll period ${run.period || ''}. Gross ${money(gross)}; net ${money(net)}.`,
  });
}

export function buildReportSnapshot({title, period = '', asAt = '', columns = [], rows = [], totals = {}, notes = ''}) {
  const keys = columns.map((column) => column.label);
  const lines = rows.map((row, index) => {
    const cells = {};
    keys.forEach((key, columnIndex) => { cells[key] = typeof row === 'object' && !Array.isArray(row) ? row[key] : row[columnIndex]; });
    return {description: String(Array.isArray(row) ? row[0] : row[keys[0]] ?? ''), cells, key: `R${index + 1}`};
  });
  return buildSimpleSnapshot({
    documentType: 'report',
    documentId: title,
    documentNumber: title,
    state: 'posted',
    date: asAt || period,
    party: period ? `Period ${period}` : '',
    lines,
    totals,
    notes,
  });
}

const has = (format, field) => (format.fields || []).includes(field);
const lineVisible = (format, key) => (format.lineColumns || []).includes(key);
const blocked = (snapshot, field) => (snapshot.permissions?.fieldDenials || []).includes(field);

function statusBanner(state) {
  if (state === 'draft') return '<div class="print-status print-status-draft">DRAFT · NOT A TAX INVOICE</div>';
  if (state === 'cancelled') return '<div class="print-status print-status-cancelled">CANCELLED · NO ACCOUNTING EFFECT</div>';
  if (state === 'pending') return '<div class="print-status print-status-draft">PENDING APPROVAL · NOT A TAX INVOICE</div>';
  return '';
}

function pageRule(format) {
  const paper = String(format.paper || 'A4').toUpperCase();
  const size = format.orientation === 'landscape' ? `${paper} landscape` : paper === '80MM' ? '80mm auto' : paper;
  const margin = Number(format.margins ?? 12);
  return `@page{size:${size};margin:${Number.isFinite(margin) ? margin : 12}mm}`;
}

function paperClass(format) {
  const paper = String(format.paper || 'A4').toLowerCase().replace(/\s+/g, '');
  const orientation = format.orientation === 'landscape' ? 'landscape' : 'portrait';
  return `print-paper-${paper} print-${orientation}`;
}

function lineCell(key, line) {
  if (key === 'description') return `${e(line.description)}${line.code ? `<small class="print-code">${e(line.code)}</small>` : ''}`;
  if (key === 'debit') return line.debit !== undefined ? e(money(line.debit)) : '—';
  if (key === 'credit') return line.credit !== undefined ? e(money(line.credit)) : '—';
  if (key === 'amount') return line.amount !== undefined ? e(money(line.amount)) : '—';
  if (key === 'qty') return e(String(line.qty));
  if (key === 'rate') return e(money(line.rate));
  if (key === 'discount') return line.discount ? e(money(line.discount)) : '—';
  if (key === 'net') return e(money(line.net));
  if (key === 'tax') return line.tax ? e(money(line.tax)) : '—';
  if (key === 'total') return e(money(line.total));
  return e(String(line.cells?.[key] ?? line.custom?.[key] ?? ''));
}

const columnLabel = (key) => ({description: 'Description', qty: 'Qty', rate: 'Rate', discount: 'Discount', net: 'Net', tax: 'Tax', total: 'Total', debit: 'Debit', credit: 'Credit', amount: 'Amount'}[key] || key);

export function renderPrintHtml(snapshot, format = resolvePrintFormat(snapshot.documentType)) {
  const lines = snapshot.lines || [];
  const totals = snapshot.totals || {};
  const columns = (format.lineColumns || []).filter((key) => lineVisible(format, key));
  const identity = snapshot.identity || {};
  const status = statusBanner(snapshot.state);
  const header = `<div class="print-facts"><span><b>${e(snapshot.documentNumber || '')}</b></span>${snapshot.date ? `<span>${e(snapshot.date)}</span>` : ''}${snapshot.dueDate && has(format, 'dueDate') ? `<span>Due ${e(snapshot.dueDate)}</span>` : ''}${snapshot.reference ? `<span>Ref ${e(snapshot.reference)}</span>` : ''}</div>`;
  const party = has(format, 'party') ? `<div class="print-party"><small>${format.audience === 'internal' ? 'Party / account' : 'Bill to'}</small><strong>${e(snapshot.party?.name || '')}</strong>${snapshot.party?.registration ? `<span>${e(snapshot.party.registration)}</span>` : ''}</div>` : '';
  const lineTable = `<table class="print-lines"><thead><tr>${columns.map((key) => `<th class="${['qty', 'rate', 'discount', 'net', 'tax', 'total'].includes(key) ? 'numeric' : ''}">${e(columnLabel(key))}</th>`).join('')}</tr></thead><tbody>${lines.map((line) => `<tr>${columns.map((key) => `<td class="${['qty', 'rate', 'discount', 'net', 'tax', 'total'].includes(key) ? 'numeric' : ''}">${lineCell(key, line)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${columns.length}">No lines</td></tr>`}</tbody></table>`;
  const totalRows = (format.totals || []).map((key) => ({subtotal: ['Subtotal', totals.subtotal], discount: ['Discount', totals.discount], net: ['Net', totals.net], tax: ['Tax', totals.tax], withholding: ['Withholding', totals.withholding], gross: ['Total', totals.gross], paid: ['Paid', totals.paid], returned: ['Returned', totals.returned], balance: ['Balance', totals.balance], change: ['Change', totals.change], debit: ['Total debit', totals.debit], credit: ['Total credit', totals.credit], amount: ['Amount', totals.amount]}[key])).filter((row) => row && row[1] !== undefined && row[1] !== null);
  const totalsTable = totalRows.length ? `<div class="print-totals">${totalRows.map(([label, value], index) => `<div class="${index === totalRows.length - 1 ? 'print-grand-total' : ''}"><span>${e(label)}</span><strong>${blocked(snapshot, 'reports.cogs') && label === 'Balance' ? '—' : e(money(value))}</strong></div>`).join('')}</div>` : '';
  const tax = has(format, 'taxBreakup') && (snapshot.taxBreakup || []).length ? `<div class="print-block"><h3>Tax break-up</h3><table class="print-mini"><thead><tr><th>Authority</th><th class="numeric">Base</th><th class="numeric">Amount</th></tr></thead><tbody>${snapshot.taxBreakup.map((row) => `<tr><td>${e(row.authority || '')}</td><td class="numeric">${e(money(row.base))}</td><td class="numeric">${e(money(row.amount))}</td></tr>`).join('')}</tbody></table></div>` : '';
  const custom = Object.entries(snapshot.custom || {}).filter(([, value]) => value !== '' && value !== null && value !== undefined).length ? `<div class="print-block"><h3>Additional information</h3><dl class="print-custom">${Object.entries(snapshot.custom).filter(([, value]) => value !== '' && value !== null && value !== undefined).map(([key, value]) => `<div><dt>${e(key.replaceAll('_', ' '))}</dt><dd>${e(String(value))}</dd></div>`).join('')}</dl></div>` : '';
  const notes = has(format, 'terms') ? `<div class="print-block print-terms"><h3>Terms</h3><p>${e(snapshot.notes || 'Payment terms as agreed. Please quote the document number.')}</p></div>` : '';
  const authority = snapshot.authorityStatus === 'simulated-acknowledged' ? '<div class="print-simulation">SIMULATED AUTHORITY ACKNOWLEDGEMENT · NOT OFFICIAL · NO QR</div>' : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(snapshot.documentNumber || 'SAVEN document')}</title><style>${pageRule(format)}</style><link rel="stylesheet" href="/ui/print.css"></head><body class="${paperClass(format)}"><main class="print-sheet">${status}${`<header class="print-head"><div class="print-brand"><span class="print-logo" aria-hidden="true"></span><strong>${e(snapshot.business?.legalName || 'SAVEN Business')}</strong><small>${e(snapshot.business?.address || '')}</small></div>${header}</header>`}${party}${authority}${has(format, 'lines') ? lineTable : ''}${has(format, 'totals') ? totalsTable : ''}${tax}${custom}${notes}${has(format, 'bank') && snapshot.bank ? `<div class="print-block print-bank"><h3>Payment details</h3><p>${e(snapshot.bank)}</p></div>` : ''}<footer class="print-foot"><span>${e(format.footer || snapshot.business?.legalName || 'SAVEN')}</span><span>${e(format.name)} · v${e(format.version)}</span><span class="print-printed">Printed ${e(nowStamp())} · ${e(currentUser().name)}</span></footer></main></body></html>`;
}

function printInIframe(html, {title = 'SAVEN document', onClose = null} = {}) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.className = 'print-frame';
  document.body.appendChild(frame);
  frame.srcdoc = html;
  const oldTitle = document.title;
  const cleanup = () => { document.title = oldTitle; frame.remove(); if (onClose) onClose(); };
  frame.addEventListener('load', () => {
    document.title = title;
    try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (error) { cleanup(); throw error; }
    setTimeout(cleanup, 60000);
  }, {once: true});
  return frame;
}

export function recordPrintOutput({snapshot, format, mode}) {
  const output = {id: 'POUT-' + String(++OUTPUT_SEQ).padStart(6, '0'), documentType: snapshot.documentType, documentId: snapshot.documentId, documentNumber: snapshot.documentNumber, formatId: format.id, formatVersion: format.version, identityMode: snapshot.identityMode || 'current', renderingVersion: Number(snapshot.renderingVersion || 1), mode, actor: currentUser().id, at: nowStamp(), bodyHash: hash(JSON.stringify(snapshot)), result: 'ok'};
  PRINT_OUTPUTS.push(output);
  return output;
}

export function printStandaloneHtml(html, {title = 'SAVEN document'} = {}) {
  const source = String(html || '').trim();
  if (!source) throw new Error('There is no document content to print.');
  if (/^<!doctype|^<html/i.test(source)) return printInIframe(source, {title});
  const css = [...document.styleSheets].flatMap((sheet) => {
    try { return [...sheet.cssRules].map((rule) => rule.cssText); } catch { return []; }
  }).join('\n');
  const full = `<!doctype html><html><head><meta charset="utf-8"><title>${e(title)}</title><style>${css}</style><style>html,body{margin:0;padding:0;background:#fff;color:#111}body{font:12px/1.5 system-ui,sans-serif}.shell,.design-notice,#toast,.print-dialog-bar{display:none!important}</style></head><body>${source}</body></html>`;
  return printInIframe(full, {title});
}

export function openPrintDialog({snapshot, defaultAudience = 'party', onNotify = null, format = null, permission = null} = {}) {
  const dialog = document.querySelector('#detail-dialog');
  if (!dialog) return;
  const target = permission || PRINT_PERMISSION[snapshot.documentType];
  if (target) {
    const decision = authorize({module: target.module, page: target.page, action: 'print', state: snapshot.state || ''});
    if (!decision.allowed) { onNotify?.(`${decision.reason} Printing was refused; no document was generated.`); return; }
  }
  const override = format ? {...format, id: format.id || 'PF-ADHOC', version: format.version || 1} : null;
  let formats = override ? [override] : formatsFor(snapshot.documentType, {audience: defaultAudience});
  if (!formats.length) formats = override ? [override] : formatsFor(snapshot.documentType);
  if (!formats.length) { onNotify?.(`No active print format is configured for ${snapshot.documentType}.`); return; }
  let selected = formats.find((item) => item.defaultFor === snapshot.documentType) || formats[0];
  dialog.innerHTML = `<div class="dialog-heading"><div><div class="eyebrow">Print · ${e(snapshot.documentNumber || snapshot.documentId || '')}</div><h2 id="detail-title">${e(snapshot.documentNumber || 'Document')}</h2></div><button class="icon-button" data-close="detail" aria-label="Close print">×</button></div><div class="dialog-content print-dialog"><div class="print-dialog-bar"><label>Format<select data-print-format>${formats.map((format) => `<option value="${e(format.id)}" ${format.id === selected.id ? 'selected' : ''}>${e(format.name)} · v${format.version}</option>`).join('')}</select></label><div class="related"><button class="button primary" data-print-action>Print / Save PDF</button></div></div><iframe class="print-preview-frame" title="Print preview" data-print-preview></iframe><p class="form-note">The preview and print use the selected format and frozen document snapshot. The application shell, navigation and controls are not part of the document.</p></div>`;
  const preview = dialog.querySelector('[data-print-preview]');
  const selector = dialog.querySelector('[data-print-format]');
  const refresh = () => { selected = override || resolvePrintFormat(snapshot.documentType, {formatId: selector.value}); preview.srcdoc = renderPrintHtml(snapshot, selected); };
  selector.addEventListener('change', refresh);
  dialog.querySelector('[data-print-action]').addEventListener('click', () => {
    const html = renderPrintHtml(snapshot, selected);
    recordPrintOutput({snapshot, format: selected, mode: snapshot.identityMode === 'explicit-current-reissue' ? 'reissue-current-identity' : 'print'});
    printInIframe(html, {title: snapshot.documentNumber || 'SAVEN document'});
  });
  refresh();
  if (!dialog.open) dialog.showModal();
  else dialog.focus();
}

export function printOutputCount() { return PRINT_OUTPUTS.length; }
