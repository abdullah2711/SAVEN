// Shared document-oriented print engine. A print is a frozen snapshot rendered
// through one versioned format; it is never the application page.
// The browser fixture generates print HTML and uses the browser's own print/PDF
// dialog. Production PDF/scheduler delivery belongs to the PostgreSQL backend.
import {escape as e} from './model.js';
import {currentUser, canField, fieldDenials} from './access-store.js';
import {registerArray} from './transaction.js';
import {SETTINGS_STATE} from './settings-store.js';
import {CASH_BANK} from './accounting-model.js';

const money = (value) => Number(value || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const nowStamp = () => '2026-11-30';
function businessIdentity() {
  const company = SETTINGS_STATE.company || {};
  return {legalName: company.legalName || company.tradingName || 'SAVEN Business', tradingName: company.tradingName || '', address: [company.address, company.city, company.country].filter(Boolean).join(', '), taxId: company.taxId || '', registration: company.registration || '', phone: company.phone || '', email: company.email || '', website: company.website || ''};
}
function bankDetails() {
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
  ['report', 'Accounting report'], ['studio-document', 'Application document'],
];

const baseFormat = (documentType, label, index, audience = 'party') => {
  const thermal = documentType === 'pos-receipt' || documentType === 'receipt' || documentType === 'payment';
  const internal = ['journal', 'payroll-register', 'material-consumption', 'asset-movement', 'report'].includes(documentType) || audience === 'internal';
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
    lineColumns: thermal ? ['description', 'qty', 'total'] : ['description', 'qty', 'rate', 'discount', 'net', 'tax', 'total'],
    totals: thermal ? ['gross', 'paid', 'change'] : ['subtotal', 'discount', 'net', 'tax', 'withholding', 'gross', 'paid', 'returned', 'balance'],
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
  return (snapshot.lines || []).map((line, index) => ({
    key: line.key || `L${index + 1}`,
    description: line.description || line.item || line.account || 'Line',
    code: line.item || line.account || '',
    qty: Number(line.qty ?? 0),
    rate: Number(line.rate ?? line.price ?? 0),
    discount: Number(line.discount ?? 0),
    tax: Number(line.tax ?? 0),
    net: Number(line.net ?? ((Number(line.qty ?? 0) * Number(line.rate ?? line.price ?? 0)) - Number(line.discount ?? 0))),
    total: Number(line.total ?? ((Number(line.qty ?? 0) * Number(line.rate ?? line.price ?? 0)) - Number(line.discount ?? 0) + Number(line.tax ?? 0))),
    custom: line.custom || {},
  }));
}

export function buildInvoiceSnapshot(invoice, {kind = 'sales', state = '', documentType = ''} = {}) {
  const isPurchase = kind === 'purchase';
  const lines = safeLines({lines: (invoice.lines || []).map((line) => ({
    description: line.description || line.item || line.account || 'Line item',
    item: line.item,
    account: line.account,
    qty: line.qty,
    price: line.price,
    discount: 0,
    tax: Number(line.qty || 0) * Number(line.price || 0) * Number(line.tax || 0) / 100,
    net: Number(line.qty || 0) * Number(line.price || 0),
    total: Number(line.qty || 0) * Number(line.price || 0) * (1 + Number(line.tax || 0) / 100),
  }))});
  const gross = Number(invoice.gross || lines.reduce((sum, line) => sum + line.total, 0));
  const net = Number(invoice.net || lines.reduce((sum, line) => sum + line.net, 0));
  const tax = Number(invoice.tax || round2(gross - net));
  return {
    documentType: documentType || (isPurchase ? 'purchase-bill' : 'sales-invoice'),
    documentId: invoice.id,
    documentNumber: invoice.id,
    state: state || invoice.state || 'posted',
    date: invoice.date,
    dueDate: invoice.due,
    reference: invoice.reference || invoice.sourceOrder || '',
    business: businessIdentity(),
    bank: bankDetails(),
    party: {name: invoice.party || '', code: '', registration: ''},
    currency: {code: 'PKR', symbol: 'PKR', decimals: 2},
    lines,
    totals: {subtotal: net, discount: 0, net, tax, withholding: Number(invoice.withholding || 0), gross, paid: Number(invoice.paid || 0), returned: Number(invoice.returned || 0), balance: Number(invoice.balance ?? round2(gross - Number(invoice.paid || 0) - Number(invoice.returned || 0)))},
    custom: invoice.custom || {},
    taxBreakup: tax ? [{authority: invoice.taxAuthority || 'Tax', base: net, rate: '', amount: tax}] : [],
    authority: invoice.taxAuthority || '',
    source: invoice.source || '',
    permissions: {fieldDenials: fieldDenials(currentUser())},
  };
}

export function buildPosSnapshot(sale) {
  const lines = safeLines({lines: (sale.lines || []).map((line) => ({description: line.description || line.item, item: line.item, qty: line.qty, price: line.price, tax: 0, net: Number(line.qty || 0) * Number(line.price || 0), total: Number(line.qty || 0) * Number(line.price || 0)}))});
  return {
    documentType: 'pos-receipt',
    documentId: sale.id,
    documentNumber: sale.id,
    state: sale.status || 'completed',
    date: sale.date,
    business: businessIdentity(),
    bank: bankDetails(),
    party: {name: sale.customer || 'Walk-in customer', code: '', registration: ''},
    currency: {code: 'PKR', symbol: 'PKR', decimals: 2},
    lines,
    totals: {subtotal: Number(sale.net || 0), discount: Number(sale.discount || 0), net: Number(sale.net || 0), tax: Number(sale.tax || 0), gross: Number(sale.gross || 0), paid: Number(sale.paid || 0), returned: 0, balance: 0, change: Number(sale.change || 0)},
    custom: {},
    taxBreakup: Number(sale.tax || 0) ? [{authority: 'Tax', base: Number(sale.net || 0), rate: '', amount: Number(sale.tax || 0)}] : [],
    source: 'POS',
  };
}

export function buildSimpleSnapshot({documentType, documentId, documentNumber = '', state = 'posted', date = '', dueDate = '', party = '', reference = '', lines = [], totals = {}, custom = {}, taxBreakup = [], currency = {code: 'PKR', symbol: 'PKR', decimals: 2}, source = '', notes = ''}) {
  const cleanLines = safeLines({lines});
  return {documentType, documentId: documentId || documentNumber, documentNumber: documentNumber || documentId, state, date, dueDate, reference, business: businessIdentity(), bank: bankDetails(), party: typeof party === 'string' ? {name: party} : party, currency, lines: cleanLines, totals, custom, taxBreakup, source, notes, permissions: {fieldDenials: fieldDenials(currentUser())}};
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
  if (key === 'qty') return e(String(line.qty));
  if (key === 'rate') return e(money(line.rate));
  if (key === 'discount') return line.discount ? e(money(line.discount)) : '—';
  if (key === 'net') return e(money(line.net));
  if (key === 'tax') return line.tax ? e(money(line.tax)) : '—';
  if (key === 'total') return e(money(line.total));
  return e(String(line.custom?.[key] ?? ''));
}

const columnLabel = (key) => ({description: 'Description', qty: 'Qty', rate: 'Rate', discount: 'Discount', net: 'Net', tax: 'Tax', total: 'Total'}[key] || key);

export function renderPrintHtml(snapshot, format = resolvePrintFormat(snapshot.documentType)) {
  const lines = snapshot.lines || [];
  const totals = snapshot.totals || {};
  const columns = (format.lineColumns || []).filter((key) => lineVisible(format, key));
  const identity = snapshot.identity || {};
  const status = statusBanner(snapshot.state);
  const header = `<div class="print-facts"><span><b>${e(snapshot.documentNumber || '')}</b></span>${snapshot.date ? `<span>${e(snapshot.date)}</span>` : ''}${snapshot.dueDate && has(format, 'dueDate') ? `<span>Due ${e(snapshot.dueDate)}</span>` : ''}${snapshot.reference ? `<span>Ref ${e(snapshot.reference)}</span>` : ''}</div>`;
  const party = has(format, 'party') ? `<div class="print-party"><small>${format.audience === 'internal' ? 'Party / account' : 'Bill to'}</small><strong>${e(snapshot.party?.name || '')}</strong>${snapshot.party?.registration ? `<span>${e(snapshot.party.registration)}</span>` : ''}</div>` : '';
  const lineTable = `<table class="print-lines"><thead><tr>${columns.map((key) => `<th class="${['qty', 'rate', 'discount', 'net', 'tax', 'total'].includes(key) ? 'numeric' : ''}">${e(columnLabel(key))}</th>`).join('')}</tr></thead><tbody>${lines.map((line) => `<tr>${columns.map((key) => `<td class="${['qty', 'rate', 'discount', 'net', 'tax', 'total'].includes(key) ? 'numeric' : ''}">${lineCell(key, line)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${columns.length}">No lines</td></tr>`}</tbody></table>`;
  const totalRows = (format.totals || []).map((key) => ({subtotal: ['Subtotal', totals.subtotal], discount: ['Discount', totals.discount], net: ['Net', totals.net], tax: ['Tax', totals.tax], withholding: ['Withholding', totals.withholding], gross: ['Total', totals.gross], paid: ['Paid', totals.paid], returned: ['Returned', totals.returned], balance: ['Balance', totals.balance], change: ['Change', totals.change]}[key])).filter((row) => row && row[1] !== undefined && row[1] !== null);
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
  const output = {id: 'POUT-' + String(++OUTPUT_SEQ).padStart(6, '0'), documentType: snapshot.documentType, documentId: snapshot.documentId, documentNumber: snapshot.documentNumber, formatId: format.id, formatVersion: format.version, mode, actor: currentUser().id, at: nowStamp(), bodyHash: hash(JSON.stringify(snapshot)), result: 'ok'};
  PRINT_OUTPUTS.push(output);
  return output;
}

export function openPrintDialog({snapshot, defaultAudience = 'party', onNotify = null} = {}) {
  const dialog = document.querySelector('#detail-dialog');
  if (!dialog) return;
  let formats = formatsFor(snapshot.documentType, {audience: defaultAudience});
  if (!formats.length) formats = formatsFor(snapshot.documentType);
  if (!formats.length) { onNotify?.(`No active print format is configured for ${snapshot.documentType}.`); return; }
  let selected = formats.find((format) => format.defaultFor === snapshot.documentType) || formats[0];
  dialog.innerHTML = `<div class="dialog-heading"><div><div class="eyebrow">Print · ${e(snapshot.documentNumber || snapshot.documentId || '')}</div><h2 id="detail-title">${e(snapshot.documentNumber || 'Document')}</h2></div><button class="icon-button" data-close="detail" aria-label="Close print">×</button></div><div class="dialog-content print-dialog"><div class="print-dialog-bar"><label>Format<select data-print-format>${formats.map((format) => `<option value="${e(format.id)}" ${format.id === selected.id ? 'selected' : ''}>${e(format.name)} · v${format.version}</option>`).join('')}</select></label><div class="related"><button class="button primary" data-print-action>Print / Save PDF</button></div></div><iframe class="print-preview-frame" title="Print preview" data-print-preview></iframe><p class="form-note">The preview and print use the selected format and frozen document snapshot. The application shell, navigation and controls are not part of the document.</p></div>`;
  const preview = dialog.querySelector('[data-print-preview]');
  const selector = dialog.querySelector('[data-print-format]');
  const refresh = () => { selected = resolvePrintFormat(snapshot.documentType, {formatId: selector.value}); preview.srcdoc = renderPrintHtml(snapshot, selected); };
  selector.addEventListener('change', refresh);
  dialog.querySelector('[data-print-action]').addEventListener('click', () => {
    const html = renderPrintHtml(snapshot, selected);
    recordPrintOutput({snapshot, format: selected, mode: 'print'});
    printInIframe(html, {title: snapshot.documentNumber || 'SAVEN document'});
  });
  refresh();
  if (!dialog.open) dialog.showModal();
  else dialog.focus();
}

export function printOutputCount() { return PRINT_OUTPUTS.length; }
