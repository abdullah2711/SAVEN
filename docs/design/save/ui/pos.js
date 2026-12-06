// Point of sale: profiles, tills, checkout, tenders, discounts, returns and
// cash counts. Session fixture; every completed sale creates a session invoice
// and posts stock through the shared movement ledger.
import {escape as e} from './model.js';
import {ITEMS, TAX_RULES, PARTIES, CASH_BANK, LOCATIONS} from './accounting-model.js';
import {WAREHOUSES, STOCK_MOVES, stockBalances, stockOf, stockQuantityAt, averageCost, addBatch, allocateBatches, batchPolicyOf, ensureOpeningBatches, openBatches, registerStockMovement, roundQuantity} from './ops-model.js';
import {postingProblem} from './periods.js';
import {itemAccountFor} from './item-accounts.js';
import {issueValuation, costingPolicy, batchIssueCost} from './costing.js';
import {commandStockIssue} from './inventory.js';
import {registerArray, registerObject, runTransaction} from './transaction.js';
import {currentUser, can, resourceAllowed, limitFor, withinLimit, canField} from './access-store.js';
import {simulateSubmission, submissionFor, isEnabled as integrationEnabled, integrationProblem, INTEGRATION_CONFIG} from './integrations-store.js';
import {invoicePrintHtml, printDocument} from './integrations.js';
import {openPrintDialog, buildPosSnapshot, buildReportSnapshot} from './print-engine.js';
import {customFieldInputs, readCustomFields, customFieldColumns, customFieldCell} from './custom-fields.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const today = '2026-11-30';
const itemOf = (code) => ITEMS.find((i) => i.code === code) || {};
const activeItems = () => ITEMS.filter((i) => (i.status || 'Active') !== 'Archived');
const taxRate = (item) => {
  const rec = itemOf(item);
  const rule = TAX_RULES.find((r) => r.code === (rec.salesTax || rec.tax) && r.kind === 'output' && (r.status || 'Active') !== 'Archived');
  return rule ? Number(rule.rate) || 0 : 0;
};
const saleNet = (l) => round2(Math.max(0, (Number(l.qty) || 0) * (Number(l.price) || 0) - (l.discountType === 'amount' ? Number(l.discount) || 0 : (Number(l.qty) || 0) * (Number(l.price) || 0) * (Number(l.discount) || 0) / 100)));
const saleTax = (l) => round2(saleNet(l) * (Number(l.tax) || 0) / 100);
const saleTotals = (lines) => ({net: round2(lines.reduce((n, l) => n + saleNet(l), 0)), tax: round2(lines.reduce((n, l) => n + saleTax(l), 0))});

export const POS_METHODS = [
  {id: 'PM-CASH-01', name: 'Front desk cash', type: 'cash', accountCode: 'CB-0003', account: 'Front desk — A. Khan', active: true, changeAllowed: true},
  {id: 'PM-CARD-01', name: 'Card settlement', type: 'bank', accountCode: 'CB-0001', account: 'Standard Bank — current 0123456789', active: true, changeAllowed: false},
  {id: 'PM-BANK-01', name: 'Bank transfer', type: 'bank', accountCode: 'CB-0002', account: 'Meezan Bank — current 0987654321', active: true, changeAllowed: false},
];
export const POS_PROFILES = [
  {code: 'POS-01', name: 'Counter 01', warehouse: 'WH-OUT', location: 'OUT-KHI-01', users: ['A. Khan'], methods: ['PM-CASH-01', 'PM-CARD-01'], discountMax: 10, returnMax: 5000, allowReturns: true, allowPriceOverride: false, requireReturnApproval: false, itemGroups: [], items: [], receiptHeader: 'SA7EN Northstar Trading', receiptFooter: 'Thank you. Exchange within 7 days with this receipt.', requireTill: true, defaultCustomer: 'Walk-in customer', allowHold: true, active: true},
  {code: 'POS-02', name: 'Counter 02', warehouse: 'WH-OUT', location: 'OUT-LHE-02', users: ['S. Ali'], methods: ['PM-CASH-01', 'PM-BANK-01'], discountMax: 5, returnMax: 10000, allowReturns: false, allowPriceOverride: false, requireReturnApproval: true, itemGroups: ['Packaging'], items: [], receiptHeader: 'SA7EN Northstar Trading', receiptFooter: 'Counter 02 receipt', requireTill: true, defaultCustomer: 'Walk-in customer', allowHold: true, active: true},
];
globalThis.__SAVEN_POS_PROFILES__ = POS_PROFILES;
export const TILLS = [
  {id: 'TILL-2026-001', profile: 'POS-01', opened: '2026-11-30 09:00', closed: '', openingFloat: 5000, cash: 0, card: 0, status: 'open', counted: null, variance: 0},
];
export const POS_SALES = [];
export const POS_RETURNS = [];
export const CASH_COUNTS = [];
export const POS_DISCOUNTS = [
  {code: 'DISC-STAFF', name: 'Staff discount', type: 'percent', percent: 10, scope: 'all', scopeValue: '', profiles: ['POS-01', 'POS-02'], maxPercent: 10, from: '2026-07-01', to: '2027-06-30', requiresApproval: false, active: true},
  {code: 'DISC-PROMO', name: 'Packaging promotion', type: 'percent', percent: 5, scope: 'category', scopeValue: 'Packaging', profiles: ['POS-01'], maxPercent: 5, from: '2026-11-01', to: '2026-12-31', requiresApproval: false, active: true},
];
globalThis.__SAVEN_POS_METHODS__ = POS_METHODS;
globalThis.__SAVEN_POS_DISCOUNTS__ = POS_DISCOUNTS;
export const POS_DISCOUNT_OVERRIDES = [];
export const POS_DISCOUNT_APPLICATIONS = [];
function discountRuleFor(item, profile, percent, amount = 0, date = today) {
  return POS_DISCOUNTS.find((d) => d.active && d.profiles.includes(profile) && (!d.from || d.from <= date) && (!d.to || d.to >= date) && (d.scope === 'all' || (d.scope === 'category' && item.group === d.scopeValue) || (d.scope === 'item' && item.code === d.scopeValue)) && (d.type === 'amount' ? Number(d.maxAmount ?? d.amount ?? 0) >= Number(amount) : Number(d.maxPercent ?? d.percent) >= Number(percent)));
}

const CART = {profile: 'POS-01', till: 'TILL-2026-001', customer: 'Walk-in customer', lines: [], payments: []};
const HELD = [];
const UI = {focus: false, payment: false, cash: '', returnSale: '', category: ''};
const TX = {q: '', type: '', profile: ''};
let TX_PAGE = 1;
const TX_PAGE_SIZE = 50;
registerObject(CART, 'pos-cart');
registerArray(HELD, 'pos-holds');
registerArray(POS_METHODS, 'pos-methods');
registerArray(POS_PROFILES, 'pos-profiles');
registerArray(TILLS, 'pos-sessions');
registerArray(POS_SALES, 'pos-sales');
registerArray(POS_RETURNS, 'pos-returns');
registerArray(CASH_COUNTS, 'pos-cash-counts');
registerArray(POS_DISCOUNTS, 'pos-discount-rules');
registerArray(POS_DISCOUNT_OVERRIDES, 'pos-discount-overrides');
registerArray(POS_DISCOUNT_APPLICATIONS, 'pos-discount-applications');
const F = {q: '', category: '', sale: '', line: '0', qty: '1', reason: 'Customer return'};

function availableAt(item, warehouse, asOf = today) {
  return stockQuantityAt(item, warehouse, asOf);
}
function activeTill() { return TILLS.find((t) => t.id === CART.till && t.status === 'open'); }
function profileOf(code) { return POS_PROFILES.find((p) => p.code === code) || POS_PROFILES[0]; }
function allowedProfiles() { const user = currentUser(); const owner = user.roleIds.includes('owner'); return POS_PROFILES.filter((p) => p.active && resourceAllowed('posProfiles', p.code) && (owner || (p.users || []).includes(user.name))); }
function currentProfile() { const allowed = allowedProfiles(); if (!allowed.some((p) => p.code === CART.profile)) CART.profile = (allowed[0] || {code: ''}).code; return profileOf(CART.profile); }
function effectiveDiscountLimit() { const profile = currentProfile(); const limit = limitFor('discountPercent'); return round2(Math.min(Number(profile.discountMax) || 0, limit === Infinity ? 100 : limit)); }
function conditionLabel(restock) { return restock ? 'Sellable — restocked' : 'Damaged / scrap — not restocked'; }
function posInvoiceRecord(sale) {
  return {id: sale.id, kind: 'sales', state: 'posted', date: sale.date, time: sale.time, party: sale.customer || 'Walk-in customer', net: sale.net, tax: sale.tax, gross: sale.gross, paid: sale.paid, change: sale.change, tenders: sale.tenders || [], operator: sale.operator, till: sale.till, profile: sale.profile, lines: (sale.lines || []).map((l) => ({item: l.item, description: itemOf(l.item).name || l.item, qty: l.qty, price: l.price, discount: l.discount || 0, discountType: l.discountType || '', discountValue: l.discount || 0, tax: l.tax || 0})), buyerRegistrationType: 'Unregistered'};
}
function posStatutoryPanel(sale) {
  if (!sale) return '';
  return `<div class="panel-body statutory-panel"><div class="section-title">Statutory e-invoicing</div><div class="record-summary">${['FBR', 'PRA'].map((authority) => { const sub = submissionFor(sale.id, authority); if (!sub) return `<div><small>${authority}</small>${badge('Not submitted', 'warn')}</div>`; const label = sub.status === 'simulated-acknowledged' ? 'Simulated acknowledgement' : sub.status === 'rejected' ? 'Rejected (simulated)' : sub.status; return `<div><small>${authority}</small>${badge(label, sub.status === 'simulated-acknowledged' ? 'good' : sub.status === 'rejected' ? 'warn' : '')}<span class="mono">${e(sub.authorityReference || sub.responseCode)}</span></div>`; }).join('')}</div><div class="related">${['FBR', 'PRA'].map((authority) => { const current = submissionFor(sale.id, authority); const acknowledged = current?.status === 'simulated-acknowledged'; const label = acknowledged ? `${authority} acknowledged (simulated)` : current?.status === 'rejected' ? `Retry ${authority} (simulated)` : `Submit to ${authority} (simulated)`; return `<button type="button" class="button" data-pos-stat-submit="${authority}:${e(sale.id)}" ${integrationEnabled(authority) && (can('integrations', authority.toLowerCase(), 'transmit') || can('integrations', authority.toLowerCase() + '-register', 'transmit')) && !acknowledged ? '' : 'disabled'} title="${e(integrationProblem(authority) || (acknowledged ? 'This receipt already has a retained simulated acknowledgement.' : 'Simulated only; no data leaves SAVEN.'))}">${label}</button>`; }).join('')}<button type="button" class="button" data-pos-stat-print="FBR:${e(sale.id)}">FBR receipt</button><button type="button" class="button" data-pos-stat-print="PRA:${e(sale.id)}">PRA receipt</button><button type="button" class="button" data-pos-stat-print="pos:${e(sale.id)}">POS receipt</button></div><p class="form-note">Statutory submission is linked to the original POS sale and creates no duplicate invoice, receipt, tax, stock or COGS effect. Official references and QR codes appear only after a real authorized authority acknowledgement.</p></div>`;
}
function effectiveReturnLimit() { const profile = currentProfile(); const roleLimit = limitFor('posRefund'); return round2(Math.min(Number(profile.returnMax ?? Infinity), roleLimit === Infinity ? Number.MAX_SAFE_INTEGER : roleLimit)); }
function saleById(id) { return POS_SALES.find((s) => s.id === id); }
function returnsFor(id) { return POS_RETURNS.filter((r) => r.sale === id); }

function dashboard() {
  const todaySales = POS_SALES.filter((s) => s.date === today && s.status === 'completed');
  const gross = round2(todaySales.reduce((n, s) => n + s.gross, 0));
  const open = TILLS.filter((t) => t.status === 'open');
  const expected = round2(open.reduce((n, t) => n + t.openingFloat + t.cash, 0));
  return `<div class="stats">
      <section class="stat"><span class="stat-label">Sales today</span><strong class="value numeric">${money(gross)}</strong><small>${todaySales.length} completed sale${todaySales.length === 1 ? '' : 's'}</small></section>
      <section class="stat"><span class="stat-label">Open tills</span><strong class="value numeric">${open.length}</strong><small>${open.map((t) => t.profile).join(', ') || 'None'}</small></section>
      <section class="stat"><span class="stat-label">Expected cash</span><strong class="value numeric">${money(expected)}</strong><small>Float plus cash sales</small></section>
      <section class="stat"><span class="stat-label">Returns today</span><strong class="value numeric">${POS_RETURNS.filter((r) => r.date === today).length}</strong><small>Refunded from the till</small></section>
    </div>
    <div class="two-column">
      <section class="panel"><div class="panel-head"><h2>Open tills</h2><button class="text-button" data-pos-tab="tills">Open tills ↗</button></div><div class="table-scroll"><table><thead><tr><th>Till</th><th>Profile</th><th>Opened</th><th class="numeric">Float</th><th class="numeric">Cash sales</th><th class="numeric">Card sales</th></tr></thead><tbody>${open.map((t) => `<tr><td class="mono">${e(t.id)}</td><td>${e(profileOf(t.profile).name)}</td><td>${e(t.opened)}</td><td class="numeric">${money(t.openingFloat)}</td><td class="numeric">${money(t.cash)}</td><td class="numeric">${money(t.card)}</td></tr>`).join('') || '<tr><td colspan="6">No open till.</td></tr>'}</tbody></table></div></section>
      <section class="panel"><div class="panel-head"><h2>Recent sales</h2><button class="text-button" data-pos-tab="returns">Returns ↗</button></div><div class="table-scroll"><table><thead><tr><th>Receipt</th><th>Profile</th><th class="numeric">Gross</th><th>Status</th></tr></thead><tbody>${POS_SALES.slice(-6).reverse().map((s) => `<tr><td class="mono">${e(s.id)}</td><td>${e(profileOf(s.profile).name)}</td><td class="numeric">${money(s.gross)}</td><td>${badge(s.status, 'good')}</td></tr>`).join('') || '<tr><td colspan="4">No sales yet. Open Checkout to start.</td></tr>'}</tbody></table></div></section>
    </div>
    <section class="panel"><div class="panel-head"><h2>Stock at the counter</h2><span class="badge">${e(profileOf(CART.profile).warehouse)}</span></div><div class="table-scroll"><table><thead><tr><th>Item</th><th class="numeric">On hand</th><th class="numeric">Price</th><th>Tax</th></tr></thead><tbody>${activeItems().filter((i) => i.tracked).map((i) => `<tr><td class="mono">${e(i.code)} · ${e(i.name)}</td><td class="numeric">${availableAt(i.code, profileOf(CART.profile).warehouse)}</td><td class="numeric">${money(i.salePrice || 0)}</td><td class="numeric">${taxRate(i.code)}%</td></tr>`).join('')}</tbody></table></div></section>`;
}

function methodById(id) { return POS_METHODS.find((m) => m.id === id) || POS_METHODS[0]; }
function checkout() {
  const profile = currentProfile();
  if (!profile.code) return `<section class="panel"><div class="panel-head"><h2>No POS profile assigned</h2>${badge('Access restricted', 'warn')}</div><div class="panel-body"><p>${e(currentUser().name)} is not authorized to operate an active POS profile. Ask an administrator to assign a profile in Resource access.</p></div></section>`;
  const till = activeTill();
  const totals = saleTotals(CART.lines);
  const gross = round2(totals.net + totals.tax);
  const paid = round2(CART.payments.reduce((n, p) => n + (Number(p.amount) || 0), 0));
  const remaining = round2(Math.max(gross - paid, 0));
  const change = round2(Math.max(paid - gross, 0));
  const methods = POS_METHODS.filter((m) => m.active && profile.methods.includes(m.id) && resourceAllowed('cashBank', m.accountCode));
  const restricted = (i) => (!profile.items?.length || profile.items.includes(i.code)) && (!profile.itemGroups?.length || profile.itemGroups.includes(i.group));
  const baseItems = activeItems().filter((i) => restricted(i) && (i.status || 'Active') !== 'Archived');
  const catalogue = baseItems.filter((i) => (!F.category || i.group === F.category) && (!F.q || [i.code, i.name, i.barcode, i.group].join(' ').toLowerCase().includes(F.q.toLowerCase())));
  const categories = [...new Set(baseItems.map((i) => i.group).filter(Boolean))];
  const cartRows = CART.lines.map((l, i) => {
    const item = itemOf(l.item);
    const lineGross = round2(saleNet(l) + saleTax(l));
    return `<div class="pos-cart-line" data-pos-cart="${i}">
      <div class="pos-cart-main"><div class="pos-line-name">${item.image ? `<img src="${e(item.image)}" alt="" width="30" height="30">` : `<span class="pos-line-mark">${e((item.name || '?').slice(0, 1))}</span>`}<span><strong>${e(item.name || l.item)}</strong><small>${e(item.code || l.item)} · ${e(item.group || '')}</small></span></div><div class="pos-line-total"><strong>${money(lineGross)}</strong><button type="button" class="text-button" data-pos-remove="${i}" aria-label="Remove ${e(item.name)}">×</button></div></div>
      <div class="pos-cart-controls">
        <div class="pos-qty"><button type="button" class="icon-button" data-pos-qty-minus="${i}" aria-label="Decrease ${e(item.name)}">−</button><input class="numeric" data-pos-qty="${i}" value="${e(l.qty)}" inputmode="decimal" aria-label="Quantity for ${e(item.name)}"><button type="button" class="icon-button" data-pos-qty-plus="${i}" aria-label="Increase ${e(item.name)}">+</button></div>
        <label class="pos-mini-field">Price<input class="numeric" data-pos-price="${i}" value="${e(l.price)}" inputmode="decimal" aria-label="Price for ${e(item.name)}" ${profile.allowPriceOverride ? '' : 'readonly'}></label>
        <label class="pos-mini-field">Discount<span class="pos-discount"><input class="numeric" data-pos-discount="${i}" value="${e(l.discount)}" inputmode="decimal" aria-label="Discount for ${e(item.name)}"><select data-pos-discount-type="${i}" aria-label="Discount type"><option value="percent" ${l.discountType !== 'amount' ? 'selected' : ''}>%</option><option value="amount" ${l.discountType === 'amount' ? 'selected' : ''}>PKR</option></select></span></label>
      </div>
    </div>`;
  }).join('');
  const paymentRows = CART.payments.map((p, i) => `<tr><td>${e(methodById(p.methodId).name)}<small class="secondary">${e(methodById(p.methodId).account)}</small></td><td class="numeric">${money(p.amount)}</td><td><button type="button" class="text-button" data-pos-pay-remove="${i}">×</button></td></tr>`).join('');
  const heldRows = HELD.map((h) => `<tr><td class="mono">${e(h.id)}</td><td>${e(h.at)}</td><td>${e(h.customer)}</td><td class="numeric">${money(h.gross)}</td><td><button type="button" class="text-button" data-pos-resume="${e(h.id)}">Resume</button></td></tr>`).join('');
  const paymentPanel = UI.payment ? `<div class="pos-payment-overlay" role="dialog" aria-modal="true" aria-label="Payment"><section class="pos-payment-panel">
      <div class="pos-payment-head"><div><span class="eyebrow">Amount payable</span><strong class="pos-payable">${money(gross)}</strong></div><div class="pos-payment-balance"><span>Paid ${money(paid)}</span><span class="${remaining > 0 ? 'warn-text' : 'good-text'}">Remaining ${money(remaining)}</span></div></div>
      <div class="pos-method-grid">${methods.map((m) => `<button type="button" class="pos-method ${remaining <= 0 ? 'used' : ''}" data-pos-tender="${e(m.id)}" ${remaining <= 0 ? 'disabled' : ''}><strong>${e(m.name)}</strong><small>${e(m.account)}${m.changeAllowed ? ' · change allowed' : ''}</small><span>${remaining > 0 ? 'Take ' + money(m.type === 'cash' && Number(UI.cash) > remaining ? Number(UI.cash) : remaining) : 'Settled'}</span></button>`).join('') || '<p class="form-note">No payment method is enabled for this profile.</p>'}</div>
      <div class="form-grid"><label>Cash received<input data-pos-cash name="cash" inputmode="decimal" value="${e(UI.cash)}" placeholder="${e(remaining.toFixed(2))}"><small class="secondary">Enter cash received; change is calculated when the cash method is selected.</small></label><label>Change due<input value="${money(round2(Math.max((Number(UI.cash) || paid) - gross, 0)))}" readonly></label></div>
      <form data-pos-payment class="panel-body form-grid"><label>Split method<select name="method">${methods.map((m) => `<option value="${e(m.id)}">${e(m.name)} · ${e(m.account)}</option>`).join('')}</select></label><label>Amount<input name="amount" inputmode="decimal" value="${e(remaining.toFixed(2))}"></label><div class="related"><button class="button">Add split payment</button></div></form>
      <div class="table-scroll"><table><thead><tr><th>Method</th><th class="numeric">Amount</th><th></th></tr></thead><tbody>${paymentRows || '<tr><td colspan="3">No payment captured.</td></tr>'}</tbody></table></div>
      <form data-pos-complete class="pos-complete"><label>Receipt reference<input name="reference" value="POS-${POS_SALES.length + 1}"></label><div class="related"><button class="button primary" ${CART.lines.length && till && paid + 0.005 >= gross ? '' : 'disabled'}>Complete sale</button><button type="button" class="button" data-pos-pay-close>Back to cart</button></div></form>
      <p class="form-note">${till ? 'Settlement is linked to Cash & Bank sub-accounts and the open session.' : 'Open a session before completing settlement.'} Card tenders are configured bank accounts; no card-machine integration is claimed.</p>
    </section></div>` : '';
  return `<div class="pos-workstation ${UI.focus ? 'pos-focus-mode' : ''}">
      <section class="panel pos-catalog-panel"><div class="panel-head"><h2>Item selection</h2><div class="related">${badge(profile.name)}${badge(profile.warehouse)}</div></div>
        <form class="filterbar pos-search" data-pos-search><label>Barcode / search<input type="search" name="q" value="${e(F.q)}" placeholder="Scan barcode, name or code" autofocus></label><label>Category<select name="category"><option value="">All categories</option>${categories.map((g) => `<option ${F.category === g ? 'selected' : ''}>${e(g)}</option>`).join('')}</select></label></form>
        <div class="pos-category-chips"><button type="button" class="${!F.category ? 'active' : ''}" data-pos-category="">All</button>${categories.map((g) => `<button type="button" class="${F.category === g ? 'active' : ''}" data-pos-category="${e(g)}">${e(g)}</button>`).join('')}</div>
        <div class="pos-product-grid">${catalogue.map((i) => { const available = i.tracked ? availableAt(i.code, profile.warehouse) : null; const soldOut = i.tracked && available <= 0.005; return `<button type="button" class="pos-product ${soldOut ? 'sold-out' : ''}" data-pos-quick="${e(i.code)}" ${soldOut ? 'disabled' : ''}><span class="pos-product-media">${i.image ? `<img src="${e(i.image)}" alt="">` : `<span class="product-symbol">${e((i.name || '?').slice(0, 2).toUpperCase())}</span>`}</span><strong>${e(i.name)}</strong><small>${e(i.code)} · ${e(i.group || 'Uncategorised')}</small><span class="pos-product-price">${money(i.salePrice || 0)}</span><span class="pos-product-stock ${soldOut ? 'warn-text' : ''}">${i.tracked ? (soldOut ? 'Unavailable' : available + ' available') : 'Service · no stock'}</span></button>`; }).join('') || '<div class="empty"><h2>No item matches</h2><p>Clear the search, choose another category, or check the profile item restrictions.</p></div>'}</div>
      </section>
      <section class="panel pos-cart-panel"><div class="panel-head"><h2>Active transaction</h2><div class="related">${badge(till ? 'Session ' + till.id : 'No open session', till ? 'good' : 'warn')}${UI.focus ? '<button type="button" class="text-button" data-pos-focus>Exit focus</button>' : ''}</div></div>
        <form data-pos-context class="panel-body form-grid"><label>Profile<select name="profile">${allowedProfiles().map((p) => `<option value="${e(p.code)}" ${p.code === CART.profile ? 'selected' : ''}>${e(p.name)}</option>`).join('')}</select></label><label>Session<select name="till">${TILLS.filter((t) => t.status === 'open' && t.profile === CART.profile).map((t) => `<option value="${e(t.id)}" ${t.id === CART.till ? 'selected' : ''}>${e(t.id)}</option>`).join('') || '<option value="">No open session</option>'}</select></label><label>Customer<select name="customer">${['Walk-in customer', ...PARTIES.filter((p) => p.type === 'customer').map((p) => p.name)].map((name) => `<option ${CART.customer === name ? 'selected' : ''}>${e(name)}</option>`).join('')}</select></label><label>Operator<input value="${e(currentUser().name)}" readonly></label></form>
        <div class="pos-pay-strip"><div class="pos-total"><span>Total payable</span><strong>${money(gross)}</strong><small>${money(totals.net)} net · ${money(totals.tax)} tax</small></div><div class="related"><button type="button" class="button primary pos-pay" data-pos-pay ${CART.lines.length && methods.length ? '' : 'disabled'}>Pay</button><button type="button" class="button" data-pos-hold ${profile.allowHold && CART.lines.length ? '' : 'disabled'}>Hold</button><button type="button" class="button" data-pos-focus>${UI.focus ? 'Exit focus' : 'Focus mode'}</button></div></div>
        <div class="pos-cart-scroll">${cartRows || '<div class="pos-empty-cart"><strong>Ready for the next customer</strong><span>Scan a barcode or choose a product. The cart stays compact; settlement opens only when needed.</span></div>'}</div>
        <div class="panel-body pos-summary"><div class="record-summary"><div><small>Net</small>${money(totals.net)}</div><div><small>Tax</small>${money(totals.tax)}</div><div><small>Items</small>${CART.lines.reduce((n, l) => n + Number(l.qty || 0), 0)}</div><div><small>Paid</small>${money(paid)}</div><div><small>Remaining</small>${money(remaining)}</div></div></div>
        ${paymentPanel}
        <div class="panel-body"><div class="related"><button type="button" class="text-button" data-pos-new-sale>New sale</button><button type="button" class="text-button" data-pos-clear ${CART.lines.length ? '' : 'disabled'}>Clear cart</button><button type="button" class="text-button" data-module="pos" data-tab="returns">Return</button><button type="button" class="text-button" data-module="pos" data-tab="transactions">Transactions</button></div>${HELD.length ? `<details class="review-controls pos-held"><summary>Held transactions (${HELD.length})</summary><div class="table-scroll"><table><thead><tr><th>Hold</th><th>Time</th><th>Customer</th><th class="numeric">Value</th><th></th></tr></thead><tbody>${heldRows}</tbody></table></div></details>` : ''}</div>
        ${(() => { const last = POS_SALES.at(-1); if (!last) return ''; return `<div class="panel-body pos-last-receipt"><div class="section-title">Last receipt · ${e(last.id)}</div><div class="record-summary"><div><small>Total</small>${money(last.gross)}</div><div><small>Paid</small>${money(last.paid)}</div><div><small>Change</small>${money(last.change)}</div><div><small>Tenders</small>${e(last.tenders.map((t) => t.methodName || t.method).join(' + '))}</div></div><div class="related"><button type="button" class="button" data-pos-receipt="${e(last.id)}">View receipt</button></div></div>`; })()}
      </section>
    </div>
    <div class="pos-mobile-cart" ${CART.lines.length ? '' : 'hidden'}>
      <div><strong>${CART.lines.reduce((n, l) => n + Number(l.qty || 0), 0)} item${CART.lines.reduce((n, l) => n + Number(l.qty || 0), 0) === 1 ? '' : 's'}</strong><span>${money(gross)}</span></div>
      <button type="button" class="button primary" data-pos-mobile-cart>Open cart</button>
    </div>`;
}

function receiptView(id) {
  const sale = saleById(id); if (!sale) return '<section class="panel"><div class="panel-body"><p>Receipt not found.</p></div></section>';
  const returned = round2(POS_RETURNS.filter((r) => r.sale === id && r.status !== 'cancelled').reduce((n, r) => n + r.refund, 0));
  return `<section class="panel"><div class="panel-head"><h2>Receipt ${e(sale.id)}</h2><div class="related"><span class="badge">${e(sale.date)}</span><button class="button" data-pos-print>Print</button></div></div><div class="panel-body"><div class="record-summary"><div><small>Profile</small>${e(profileOf(sale.profile).name)}</div><div><small>Operator</small>${e(sale.operator)}</div><div><small>Customer</small>${e(sale.customer)}</div><div><small>Till</small>${e(sale.till)}</div></div></div><div class="table-scroll"><table><thead><tr><th>Item</th><th class="numeric">Qty</th><th class="numeric">Price</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Total</th></tr></thead><tbody>${sale.lines.map((l) => `<tr><td>${e(itemOf(l.item).name || l.item)}</td><td class="numeric">${l.qty}</td><td class="numeric">${money(l.price)}</td><td class="numeric">${money(saleNet(l))}</td><td class="numeric">${money(saleTax(l))}</td><td class="numeric">${money(saleNet(l) + saleTax(l))}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">Total</td><td class="numeric">${money(sale.net)}</td><td class="numeric">${money(sale.tax)}</td><td class="numeric"><strong>${money(sale.gross)}</strong></td></tr></tfoot></table></div><div class="panel-body"><div class="record-summary"><div><small>Paid</small>${money(sale.paid)}</div><div><small>Change</small>${money(sale.change)}</div><div><small>Returned</small>${money(returned)}</div><div><small>Remaining</small>${money(round2(sale.gross - returned))}</div>${sale.tenders.map((t) => `<div><small>${e(t.methodName || t.method)}</small>${money(t.amount)}</div>`).join('')}</div><p class="form-note">Returns are recorded against this receipt from the Returns tab. Re-print after a return to show the remaining balance.</p>${posStatutoryPanel(sale)}</div></section>`;
}

function transactionsPage() {
  const lineDiscount = (sale) => round2((sale.lines || []).reduce((n, l) => n + (l.discountType === 'amount' ? Number(l.discount) || 0 : round2((Number(l.qty) || 0) * (Number(l.price) || 0) * (Number(l.discount) || 0) / 100)), 0));
  const rows = POS_SALES.map((s) => ({type: 'Sale', id: s.id, datetime: `${s.date} ${s.time || ''}`.trim(), profile: profileOf(s.profile).name, profileCode: s.profile, operator: s.operator || '', customer: s.customer || 'Walk-in customer', net: s.net, discount: lineDiscount(s), tax: s.tax, gross: s.gross, tender: s.tenders.map((t) => t.methodName || t.method).join(' + '), status: s.status, related: s.paymentId || ''}))
    .concat(POS_RETURNS.map((r) => { const sale = saleById(r.sale); return {type: r.status === 'credited' ? 'Return · credit' : 'Return · refund', id: r.id, datetime: `${r.date} ${r.time || ''}`.trim(), profile: sale ? profileOf(sale.profile).name : '', profileCode: sale?.profile || '', operator: r.operator || '', customer: sale?.customer || 'Walk-in customer', net: -r.net, discount: 0, tax: -r.tax, gross: -r.refund, tender: r.methodName, status: r.status, related: r.sale + (r.refundId ? ' · ' + r.refundId : '')}; }))
    .filter((r) => (!TX.q || [r.id, r.profile, r.operator, r.customer, r.related].join(' ').toLowerCase().includes(TX.q.toLowerCase())) && (!TX.type || (TX.type === 'sale' ? r.type === 'Sale' : r.type !== 'Sale')) && (!TX.profile || r.profileCode === TX.profile))
    .sort((a, b) => b.datetime.localeCompare(a.datetime) || b.id.localeCompare(a.id));
  const pages = Math.max(1, Math.ceil(rows.length / TX_PAGE_SIZE));
  const page = Math.min(Math.max(1, TX_PAGE), pages);
  const pageStart = (page - 1) * TX_PAGE_SIZE;
  const pageRows = rows.slice(pageStart, pageStart + TX_PAGE_SIZE);
  const pager = `<div class="table-footer"><span>Showing ${rows.length ? pageStart + 1 : 0}–${Math.min(pageStart + TX_PAGE_SIZE, rows.length)} of ${rows.length} transactions · page ${page} of ${pages}</span><div class="related">${page > 1 ? '<button type="button" class="button" data-tx-page="prev">Previous</button>' : ''}${page < pages ? '<button type="button" class="button" data-tx-page="next">Next</button>' : ''}</div></div>`;
  const cols = [['Number', 'id'], ['Date / time', 'datetime'], ['Type', 'type'], ['Profile', 'profile'], ['Operator', 'operator'], ['Customer', 'customer'], ['Net', 'net'], ['Discount', 'discount'], ['Tax', 'tax'], ['Total', 'gross'], ['Settlement', 'tender'], ['Status', 'status']];
  return `<section class="panel"><div class="panel-head"><h2>POS transactions</h2><div class="related"><span class="badge">${POS_SALES.length} sales</span><span class="badge">${POS_RETURNS.length} returns</span><button type="button" class="button" data-pos-tx-export>Export CSV</button><button type="button" class="button" data-pos-tx-print>Print</button></div></div>
    <form class="filterbar" data-pos-tx-filter><label>Search<input name="q" type="search" value="${e(TX.q)}" placeholder="Receipt, customer, operator"></label><label>Type<select name="type"><option value="">Sales and returns</option><option value="sale" ${TX.type === 'sale' ? 'selected' : ''}>Sales</option><option value="return" ${TX.type === 'return' ? 'selected' : ''}>Returns</option></select></label><label>Profile<select name="profile"><option value="">All profiles</option>${POS_PROFILES.map((p) => `<option value="${e(p.code)}" ${TX.profile === p.code ? 'selected' : ''}>${e(p.name)}</option>`).join('')}</select></label><button class="button" type="submit">Apply</button></form>
    <div class="table-scroll"><table><thead><tr>${cols.map(([label, key]) => `<th class="${['net','discount','tax','gross'].includes(key) ? 'numeric' : ''}">${e(label)}</th>`).join('')}<th>Linked record</th></tr></thead><tbody>${pageRows.map((r) => `<tr class="row-link" ${r.type === 'Sale' ? `data-pos-receipt="${e(r.id)}"` : ''}>${cols.map(([, key]) => `<td class="${['net','discount','tax','gross'].includes(key) ? 'numeric' : ''}">${key === 'status' ? badge(r[key], r[key] === 'completed' || r[key] === 'refunded' || r[key] === 'credited' ? 'good' : 'warn') : ['net','discount','tax','gross'].includes(key) ? money(r[key]) : e(r[key])}</td>`).join('')}<td class="mono">${e(r.related)}</td></tr>`).join('') || `<tr><td colspan="13">${TX.q || TX.type || TX.profile ? 'No POS transaction matches these filters.' : 'No completed sales or returns in this session.'}</td></tr>`}</tbody><tfoot><tr><td colspan="6">Total · ${rows.length} transactions</td><td class="numeric">${money(round2(rows.reduce((n, r) => n + r.net, 0)))}</td><td class="numeric">${money(round2(rows.reduce((n, r) => n + r.discount, 0)))}</td><td class="numeric">${money(round2(rows.reduce((n, r) => n + r.tax, 0)))}</td><td class="numeric">${money(round2(rows.reduce((n, r) => n + r.gross, 0)))}</td><td colspan="3"></td></tr></tfoot></table></div>
    <div class="table-footer">One register covers sales and returns. Negative amounts are returns linked to their original receipt and refund document; a POS sale automatically generates its invoice, settlement, tax and stock issue.</div>${pager}</section>`;
}
function tillsPage() {
  const profileCodes = allowedProfiles().map((p) => p.code);
  const visibleTills = TILLS.filter((t) => profileCodes.includes(t.profile));
  return `<section class="panel"><div class="panel-head"><h2>Till sessions</h2><div class="related"><span class="badge">${visibleTills.filter((t) => t.status === 'open').length} open</span></div></div>
    <div class="table-scroll"><table><thead><tr><th>Till</th><th>Profile</th><th>Opened</th><th>Closed</th><th class="numeric">Float</th><th class="numeric">Cash</th><th class="numeric">Card</th><th class="numeric">Counted</th><th class="numeric">Variance</th><th>Status</th></tr></thead><tbody>${visibleTills.map((t) => `<tr><td class="mono">${e(t.id)}</td><td>${e(profileOf(t.profile).name)}</td><td>${e(t.opened)}</td><td>${e(t.closed || '—')}</td><td class="numeric">${money(t.openingFloat)}</td><td class="numeric">${money(t.cash)}</td><td class="numeric">${money(t.card)}</td><td class="numeric">${t.counted === null ? '—' : money(t.counted)}</td><td class="numeric">${money(t.variance)}</td><td>${badge(t.status, t.status === 'open' ? 'good' : '')}</td></tr>`).join('')}</tbody></table></div>
    <div class="panel-body"><div class="section-title">Open or close a till</div></div>
    <form data-pos-till class="panel-body form-grid">
      <label>Action<select name="action" class="inline-input"><option value="open">Open a till</option><option value="close">Close a till</option></select></label>
      <label>Profile<select name="profile" class="inline-input">${allowedProfiles().map((p) => `<option value="${e(p.code)}">${e(p.name)}</option>`).join('')}</select></label>
      <label>Till ID<input name="id" value="TILL-2026-${String(TILLS.length + 1).padStart(3, '0')}"></label>
      <label>Opening float / counted cash<input name="amount" inputmode="decimal" value="0.00"></label>
      <div class="related"><button class="button primary">Save till</button></div>
    </form>
    <div class="panel-body"><p class="form-note">Closing a till records counted cash and variance. The difference remains visible and requires a supervisor reason in the backend.</p></div></section>`;
}

function tendersPage() {
  const methodCustom = customFieldColumns('Payment method');
  return `<section class="panel"><div class="panel-head"><h2>Payment methods</h2><div class="related"><span class="badge">${POS_METHODS.filter((m) => m.active).length} active</span></div></div><div class="table-scroll"><table class="pos-register"><thead><tr><th>Method</th><th>Name</th><th>Type</th><th>Cash &amp; bank account</th><th>Change</th><th>Status</th>${methodCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}<th></th></tr></thead><tbody>${POS_METHODS.map((m) => `<tr><td class="mono">${e(m.id)}</td><td>${e(m.name)}</td><td>${e(m.type)}</td><td>${e(m.account)}<small class="secondary">${e(m.accountCode || '')}</small></td><td>${m.changeAllowed ? 'Allowed' : '—'}</td><td>${badge(m.active ? 'Active' : 'Inactive', m.active ? 'good' : '')}</td>${methodCustom.map(({field}) => `<td>${customFieldCell(m, field)}</td>`).join('')}<td><button class="text-button" data-pos-method-edit="${e(m.id)}">Edit</button> <button class="text-button" data-pos-method-toggle="${e(m.id)}">${m.active ? 'Deactivate' : 'Activate'}</button></td></tr>`).join('')}</tbody></table></div>
    <div class="panel-body"><p class="form-note">Every method references an existing Cash &amp; Bank sub-account. Create or edit a method on its own page. Deactivation preserves historical settlements; it does not delete the account.</p></div></section>`;
}
const posStatus = (label, kind = '') => `<span class="status-text ${kind}"><i aria-hidden="true"></i>${e(label)}</span>`;
function discountsPage() {
  const discountCustom = customFieldColumns('Discount rule');
  return `<section class="panel"><div class="panel-head"><h2>Discount rules</h2><div class="related"><span class="badge">${POS_DISCOUNTS.filter((d) => d.active).length} active</span></div></div>
    <div class="table-scroll"><table class="discount-register pos-register"><thead><tr><th>Code</th><th>Rule</th><th>Type</th><th class="numeric">Value</th><th>Scope</th><th>Profiles</th><th>Effective</th><th>Authorization</th>${discountCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}</tr></thead><tbody>${POS_DISCOUNTS.map((d) => `<tr class="row-link" data-pos-discount-edit="${e(d.code)}"><td class="mono">${e(d.code)}<small class="secondary">${posStatus(d.active ? 'Active' : 'Inactive', d.active ? 'good' : 'warn')}</small></td><td>${e(d.name)}</td><td>${e(d.type === 'amount' ? 'Fixed amount' : 'Percentage')}</td><td class="numeric">${d.type === 'amount' ? money(d.amount || d.percent || 0) : Number(d.percent || 0) + '%'}${(d.type === 'amount' ? money(d.maxAmount || d.amount || 0) : Number(d.maxPercent || d.percent || 0) + '%') !== (d.type === 'amount' ? money(d.amount || d.percent || 0) : Number(d.percent || 0) + '%') ? `<small class="secondary">Max ${d.type === 'amount' ? money(d.maxAmount || d.amount || 0) : Number(d.maxPercent || d.percent || 0) + '%'}</small>` : ''}</td><td>${e(d.scope === 'all' ? 'All items' : d.scope + ': ' + d.scopeValue)}</td><td>${e((d.profiles || []).join(', ') || 'All')}</td><td>${e(d.from || '—')}<small class="secondary">to ${e(d.to || 'open')}</small></td><td>${d.requiresApproval ? 'Supervisor approval' : 'Profile limits'}</td>${discountCustom.map(({field}) => `<td>${customFieldCell(d, field)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${8 + discountCustom.length}">No discount rules.</td></tr>`}</tbody></table></div>
    <div class="panel-body"><div class="section-title">Recorded discounts</div></div>
    <div class="table-scroll"><table class="discount-log"><thead><tr><th>Reference</th><th>Sale</th><th>Item</th><th>Type</th><th class="numeric">Value</th><th>Rule</th><th>Operator</th><th>Recorded</th></tr></thead><tbody>${POS_DISCOUNT_APPLICATIONS.map((o) => `<tr><td class="mono">${e(o.id)}</td><td class="mono">${e(o.sale)}</td><td>${e(itemOf(o.item).name || o.item)}</td><td>${e(o.type === 'amount' ? 'Amount' : 'Percent')}</td><td class="numeric">${o.type === 'amount' ? money(o.amount) : Number(o.percent || 0) + '%'}</td><td>${e(o.rule)}</td><td>${e(o.operator)}</td><td>${e(o.date)}</td></tr>`).join('') || '<tr><td colspan="8">No discounts recorded.</td></tr>'}</tbody></table></div>
    <div class="panel-body"><p class="form-note">A line discount is valid only when an active rule matches the item, profile and date. Price-override permission and discount authority are separate. A rule requiring approval must route the transaction to an authorized reviewer.</p></div></section>`;
}

function discountEditor(code) {
  const d = code ? POS_DISCOUNTS.find((x) => x.code === code) : null;
  return `<section class="panel"><div class="panel-head"><h2>${d ? e(d.code + ' · ' + d.name) : 'New discount rule'}</h2><div class="related">${d ? badge('Editing rule') : badge('New rule')}</div></div><form data-pos-discount data-form-def="Discount rule" class="panel-body form-grid"><input type="hidden" name="editing" value="${e(d ? d.code : '')}"><label>Code<input name="code" required maxlength="20" value="${e(d ? d.code : '')}" ${d ? 'readonly' : ''}></label><label>Name<input name="name" required maxlength="50" value="${e(d ? d.name : '')}"></label><label>Type<select name="type"><option value="percent" ${!d || d.type !== 'amount' ? 'selected' : ''}>Percentage</option><option value="amount" ${d && d.type === 'amount' ? 'selected' : ''}>Fixed amount</option></select></label><label>Value<input name="value" inputmode="decimal" required value="${e(d ? (d.type === 'amount' ? d.amount || 0 : d.percent || 0) : 0)}"></label><label>Maximum per line<input name="maxValue" inputmode="decimal" value="${e(d ? (d.type === 'amount' ? d.maxAmount || d.amount || 0 : d.maxPercent || d.percent || 0) : 0)}"></label><label>Scope<select name="scope"><option value="all" ${!d || d.scope === 'all' ? 'selected' : ''}>All items</option><option value="category" ${d && d.scope === 'category' ? 'selected' : ''}>Item group</option><option value="item" ${d && d.scope === 'item' ? 'selected' : ''}>Specific item</option></select></label><label>Group / item<input name="scopeValue" value="${e(d ? d.scopeValue : '')}" placeholder="Packaging or ITM-PACK"></label><div class="wide"><div class="section-title">Eligible POS profiles</div><div class="form-grid">${POS_PROFILES.map((p) => `<label class="check-inline"><input type="checkbox" name="profiles" value="${e(p.code)}" ${!d || (d.profiles || []).includes(p.code) ? 'checked' : ''}> ${e(p.name)}</label>`).join('')}</div></div><label>From<input name="from" type="date" value="${e(d ? d.from : today)}"></label><label>To<input name="to" type="date" value="${e(d ? d.to || '' : '')}"></label><label>Authorization<select name="requiresApproval"><option value="no" ${!d || !d.requiresApproval ? 'selected' : ''}>Within authorized limits</option><option value="yes" ${d && d.requiresApproval ? 'selected' : ''}>Requires supervisor approval</option></select></label><label>Status<select name="active"><option value="yes" ${!d || d.active ? 'selected' : ''}>Active</option><option value="no" ${d && !d.active ? 'selected' : ''}>Inactive</option></select></label>${customFieldInputs("Discount rule", d)}
<div class="related"><button class="button primary">Save discount rule</button><button type="button" class="button" data-pos-discount-cancel>Cancel</button></div><p class="form-note">Percentage and fixed-amount rules are evaluated against the item, profile, effective dates and maximum authority. Price override and discount override remain separate permissions.</p></form></section>`;
}

function returnsPage() {
  const sales = POS_SALES.filter((s) => s.status === 'completed');
  const sale = saleById(UI.returnSale) || sales.at(-1) || null;
  const profile = currentProfile();
  const allowed = can('pos', 'returns', 'create') && profile.allowReturns;
  const methodList = POS_METHODS.filter((m) => m.active && profile.methods.includes(m.id) && resourceAllowed('cashBank', m.accountCode));
  const remainingFor = (s, i) => roundQuantity(Math.max(0, Number(s.lines[i].qty) - POS_RETURNS.filter((r) => r.sale === s.id && r.line === i).reduce((n, r) => n + Number(r.qty), 0)), s.lines[i].item);
  const lineRows = sale ? sale.lines.map((l, i) => { const remaining = remainingFor(sale, i); const item = itemOf(l.item); return `<tr data-pos-return-row="${i}"><td><label class="check-inline"><input type="checkbox" data-pos-return-check="${i}" ${remaining > 0 ? '' : 'disabled'}> ${e(item.name || l.item)}<small class="secondary">${e(l.item)} · sold ${l.qty} · returned ${round2(l.qty - remaining)} · available ${remaining}</small></label></td><td class="numeric">${money(l.price)}</td><td class="numeric">${l.discountType === 'amount' ? money(l.discount) : l.discount + '%'}</td><td><input class="numeric" data-pos-return-qty="${i}" value="${remaining > 0 ? remaining : 0}" inputmode="decimal" aria-label="Return quantity for ${e(item.name)}" ${remaining > 0 ? '' : 'disabled'}></td><td><select data-pos-return-condition="${i}" aria-label="Returned goods condition"><option value="sellable">Sellable — restock</option><option value="damaged">Damaged / scrap — do not restock</option></select></td><td class="numeric" data-pos-return-value="${i}">${money(round2(remaining * Number(l.price) * (1 - (Number(l.discount) || 0) / 100)))}</td></tr>`; }).join('') : '';
  return `<section class="panel"><div class="panel-head"><h2>Returns at the workstation</h2><div class="related">${badge(profile.name)}${badge('Refund limit ' + money(effectiveReturnLimit()))}${badge(POS_RETURNS.length + ' returns')}</div></div>
    <form class="filterbar" data-pos-return-sale-form><label>Find original sale<select name="sale" data-pos-return-sale>${sales.slice().reverse().map((s) => `<option value="${e(s.id)}" ${sale && s.id === sale.id ? 'selected' : ''}>${e(s.id)} · ${e(s.customer || 'Walk-in customer')} · ${e(s.date)} · ${money(s.gross)}</option>`).join('') || '<option value="">No completed sale</option>'}</select></label><span class="badge">${sale ? e(sale.profile) + ' · ' + e(sale.operator) : 'No sale'}</span></form>
    ${allowed ? '' : `<div class="panel-body error" role="alert">Returns are not enabled for ${e(profile.name)} or this user. A supervisor with return authority and an authorized current session must process the refund.</div>`}
    ${sale ? `<form data-pos-return class="panel-body"><input type="hidden" name="sale" value="${e(sale.id)}"><div class="table-scroll"><table><thead><tr><th>Original line</th><th class="numeric">Price</th><th>Discount</th><th>Return qty</th><th>Condition</th><th class="numeric">Value</th></tr></thead><tbody>${lineRows || '<tr><td colspan="6">This sale has no returnable lines.</td></tr>'}</tbody></table></div>
      <div class="form-grid"><label>Reason<select name="reason"><option>Customer return</option><option>Damaged item</option><option>Wrong item supplied</option><option>Warranty replacement</option><option>Other authorized reason</option></select></label><label>Refund method<select name="method"><option value="credit">Customer credit — no cash refund</option>${methodList.map((m) => `<option value="${e(m.id)}">${e(m.name)} · ${e(m.account)}</option>`).join('')}</select></label><label>Current session<select name="session">${TILLS.filter((t) => t.status === 'open' && allowedProfiles().some((p) => p.code === t.profile)).map((t) => `<option value="${e(t.id)}" ${t.id === CART.till ? 'selected' : ''}>${e(t.id)} · ${e(profileOf(t.profile).name)}</option>`).join('') || '<option value="">No open session</option>'}</select></label><label>Approval<select name="approval"><option value="no">Within configured authority</option><option value="yes">Requires supervisor approval</option></select></label></div>
      <div class="related"><button class="button primary" ${allowed ? '' : 'disabled'}>Complete return</button><span class="muted">Returns use original prices, tax and cost. Current-session authority and profile determine the refund route.</span></div></form>` : '<div class="panel-body"><p>Complete a sale before recording a return.</p></div>'}
    <div class="table-scroll"><table><thead><tr><th>Return</th><th>Original sale</th><th>Date</th><th>Customer</th><th class="numeric">Refund</th><th>Method</th><th>Stock</th><th>Status</th></tr></thead><tbody>${POS_RETURNS.slice().reverse().map((r) => `<tr><td class="mono">${e(r.id)}</td><td class="mono">${e(r.sale)}</td><td>${e(r.date)}</td><td>${e(saleById(r.sale)?.customer || '—')}</td><td class="numeric">${money(r.refund)}</td><td>${e(r.methodName)}</td><td>${r.restocked ? 'Restocked' : 'Written off'}</td><td>${badge(r.status, 'good')}</td></tr>`).join('') || '<tr><td colspan="8">No returns recorded.</td></tr>'}</tbody></table></div>
    <div class="table-footer">Select the original lines and quantities; damaged goods are not returned to saleable stock.</div></section>`;
}

function countsPage() {
  const codes = allowedProfiles().map((p) => p.code);
  const visible = TILLS.filter((t) => codes.includes(t.profile));
  return `<section class="panel"><div class="panel-head"><h2>Cash counts</h2><span class="badge">${CASH_COUNTS.length} counts</span></div><div class="table-scroll"><table><thead><tr><th>Count</th><th>Till</th><th class="numeric">Expected</th><th class="numeric">Counted</th><th class="numeric">Variance</th><th>Reason</th></tr></thead><tbody>${CASH_COUNTS.map((c) => `<tr><td class="mono">${e(c.id)}</td><td class="mono">${e(c.till)}</td><td class="numeric">${money(c.expected)}</td><td class="numeric">${money(c.counted)}</td><td class="numeric">${money(c.counted - c.expected)}</td><td>${e(c.reason || '—')}</td></tr>`).join('') || '<tr><td colspan="6">No cash counts yet.</td></tr>'}</tbody></table></div>
    <div class="panel-body"><div class="section-title">Record a cash count</div></div>
    <form data-pos-count class="panel-body form-grid"><label>Till<select name="till" class="inline-input">${visible.map((t) => `<option value="${e(t.id)}">${e(t.id)} · ${e(profileOf(t.profile).name)}</option>`).join('')}</select></label><label>Counted cash<input name="counted" inputmode="decimal" value="0.00"></label><label class="wide">Reason / supervisor note<input name="reason" value=""></label><div class="related wide"><button class="button primary">Record count</button></div></form></section>`;
}

function profilesPage() {
  const profileCustom = customFieldColumns('POS profile');
  return `<section class="panel"><div class="panel-head"><h2>POS profiles</h2><div class="related"><span class="badge">${POS_PROFILES.length} profiles</span></div></div><div class="table-scroll"><table class="pos-register"><thead><tr><th>Code</th><th>Profile</th><th>Warehouse / location</th><th>Operators</th><th>Payment methods</th><th class="numeric">Discount limit</th><th>Returns</th><th>Status</th>${profileCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}<th></th></tr></thead><tbody>${POS_PROFILES.map((p) => `<tr><td class="mono">${e(p.code)}</td><td>${e(p.name)}</td><td>${e(p.warehouse)} · ${e(p.location || '—')}</td><td>${e((p.users || []).join(', ') || '—')}</td><td>${e(p.methods.map((id) => methodById(id).name).join(', '))}</td><td class="numeric">${p.discountMax}%</td><td>${p.allowReturns ? 'Allowed' : 'Not allowed'}</td><td>${badge(p.active ? 'Active' : 'Inactive', p.active ? 'good' : '')}</td>${profileCustom.map(({field}) => `<td>${customFieldCell(p, field)}</td>`).join('')}<td><button class="text-button" data-pos-profile-edit="${e(p.code)}">Edit</button></td></tr>`).join('')}</tbody></table></div>
    <div class="panel-body"><p class="form-note">Profiles bind one warehouse, one location and one permitted payment set. A checkout cannot mix another profile's stock or tender. Use <strong>New profile</strong> to create one on a dedicated page.</p></div></section>`;
}

export function editor(form, code) {
  if (form === 'discount') return discountEditor(code);
  if (form === 'method') {
    const m = code ? POS_METHODS.find((x) => x.id === code) : null;
    return `<section class="panel"><div class="panel-head"><h2>${m ? e(m.id + ' · ' + m.name) : 'New payment method'}</h2><span class="badge">${m ? 'Payment method' : 'Create'}</span></div><form data-pos-method data-form-def="Payment method" class="panel-body form-grid"><input type="hidden" name="editing" value="${e(m ? m.id : '')}"><label>Name<input name="name" required maxlength="40" value="${e(m ? m.name : '')}"></label><label>Type<select name="type"><option value="cash" ${m && m.type === 'cash' ? 'selected' : ''}>Cash</option><option value="bank" ${m && m.type === 'bank' ? 'selected' : ''}>Bank / card</option></select></label><label>Cash &amp; bank sub-account<select name="accountCode">${CASH_BANK.map((c) => `<option value="${e(c.code)}" ${m && (m.accountCode === c.code || (!m.accountCode && m.account === c.name)) ? 'selected' : ''}>${e(c.name)} · ${e(c.control)}</option>`).join('')}</select></label><label>Change allowed<select name="change"><option value="yes" ${!m || m.changeAllowed ? 'selected' : ''}>Yes</option><option value="no" ${m && !m.changeAllowed ? 'selected' : ''}>No</option></select></label>${customFieldInputs("Payment method", m)}
<div class="related"><button class="button primary">Save payment method</button><button type="button" class="button" data-pos-method-cancel>Cancel</button></div></form><div class="panel-body"><p class="form-note">Saving keeps this saved method open. The code is permanent and historical tenders keep their original cash or bank account.</p></div></section>`;
  }
  if (form === 'profile') {
    const p = code ? POS_PROFILES.find((x) => x.code === code) : null;
    const groups = [...new Set(activeItems().map((i) => i.group).filter(Boolean))];
    return `<section class="panel"><div class="panel-head"><h2>${p ? e(p.code + ' · ' + p.name) : 'New profile'}</h2><span class="badge">${p ? 'POS profile' : 'Create'}</span></div><form data-pos-profile data-form-def="POS profile" class="panel-body form-grid"><input type="hidden" name="editing" value="${e(p ? p.code : '')}"><label>Code<input name="code" required maxlength="20" value="${e(p ? p.code : '')}" ${p ? 'readonly' : ''}></label><label>Name<input name="name" required maxlength="40" value="${e(p ? p.name : '')}"></label><label>Warehouse<select name="warehouse">${WAREHOUSES.map((w) => `<option value="${e(w.code)}" ${p && p.warehouse === w.code ? 'selected' : ''}>${e(w.code)} · ${e(w.name)}</option>`).join('')}</select></label><label>Location<select name="location">${LOCATIONS.map((l) => `<option value="${e(l.code)}" ${p && p.location === l.code ? 'selected' : ''}>${e(l.code)} · ${e(l.name)}</option>`).join('')}</select></label><label>Authorized operators<input name="users" value="${e(p ? (p.users || []).join(', ') : 'A. Khan')}" placeholder="Names, comma separated"></label><label>Default customer<input name="defaultCustomer" value="${e(p ? p.defaultCustomer : 'Walk-in customer')}"></label><label>Discount limit %<input name="discountMax" inputmode="decimal" value="${e(p ? p.discountMax : 0)}"></label><label>Refund limit PKR<input name="returnMax" inputmode="decimal" value="${e(p ? p.returnMax : 0)}"></label><label>Returns<select name="allowReturns"><option value="yes" ${!p || p.allowReturns ? 'selected' : ''}>Allowed</option><option value="no" ${p && !p.allowReturns ? 'selected' : ''}>Not allowed</option></select></label><label>Price override<select name="allowPriceOverride"><option value="no" ${!p || !p.allowPriceOverride ? 'selected' : ''}>Not allowed</option><option value="yes" ${p && p.allowPriceOverride ? 'selected' : ''}>Allowed</option></select></label><label>Return approval<select name="requireReturnApproval"><option value="no" ${!p || !p.requireReturnApproval ? 'selected' : ''}>Use user/profile limits</option><option value="yes" ${p && p.requireReturnApproval ? 'selected' : ''}>Always require supervisor</option></select></label><label>Cash session<select name="requireTill"><option value="yes" ${!p || p.requireTill ? 'selected' : ''}>Required before sale</option><option value="no" ${p && !p.requireTill ? 'selected' : ''}>Not required</option></select></label><label>Hold / resume<select name="allowHold"><option value="yes" ${!p || p.allowHold ? 'selected' : ''}>Allowed</option><option value="no" ${p && !p.allowHold ? 'selected' : ''}>Not allowed</option></select></label><div class="wide"><div class="section-title">Permitted payment methods</div><div class="form-grid">${POS_METHODS.map((m) => `<label class="check-inline"><input type="checkbox" name="methods" value="${e(m.id)}" ${(!p && m.active) || (p && p.methods.includes(m.id)) ? 'checked' : ''}> ${e(m.name)} · ${e(m.account)}</label>`).join('')}</div></div><div class="wide"><div class="section-title">Item restrictions</div><p class="form-note">Leave both sections empty for all eligible items. Selecting groups or items narrows the catalogue.</p><div class="form-grid">${groups.map((g) => `<label class="check-inline"><input type="checkbox" name="itemGroups" value="${e(g)}" ${p && (p.itemGroups || []).includes(g) ? 'checked' : ''}> ${e(g)}</label>`).join('')}</div><div class="form-grid">${activeItems().map((i) => `<label class="check-inline"><input type="checkbox" name="items" value="${e(i.code)}" ${p && (p.items || []).includes(i.code) ? 'checked' : ''}> ${e(i.code)} · ${e(i.name)}</label>`).join('')}</div></div><div class="wide"><div class="section-title">Receipt configuration</div><div class="form-grid"><label>Receipt header<input name="receiptHeader" value="${e(p ? p.receiptHeader : 'SA7EN Northstar Trading')}"></label><label>Receipt footer<input name="receiptFooter" value="${e(p ? p.receiptFooter : 'Thank you')}"></label></div></div>${customFieldInputs("POS profile", p)}
<div class="related"><button class="button primary">Save profile</button><button type="button" class="button" data-pos-profile-cancel>Cancel</button></div></form><div class="panel-body"><p class="form-note">Saving keeps this profile open. A profile without at least one payment method cannot complete a sale. Operational sessions, opening floats and cash counts are associated with the profile; no separate till master is required.</p></div></section>`;
  }
  return `<section class="panel"><div class="panel-body"><p>Choose a POS form.</p></div></section>`;
}
export function view(tab = 'dashboard', code = '') {
  if (typeof document !== 'undefined' && tab !== 'checkout') document.documentElement.dataset.posFocus = 'false';
  if (tab === 'checkout') return checkout();
  if (tab === 'receipt') return receiptView(code);
  if (tab === 'transactions') return transactionsPage();
  if (tab === 'tills') return tillsPage();
  if (tab === 'tenders') return tendersPage();
  if (tab === 'discounts') return discountsPage();
  if (tab === 'returns') return returnsPage();
  if (tab === 'counts') return countsPage();
  if (tab === 'profiles') return profilesPage();
  return dashboard();
}

function addCartItem(itemCode, qty, price, discount, notify, render) {
  const item = itemOf(itemCode); if (!item.code) { notify('Choose a valid item.'); return false; }
  if (!can('pos', 'checkout', 'create')) { notify('Your configuration does not permit creating POS sales.'); return false; }
  const profile = currentProfile();
  const allowed = (!profile.items?.length || profile.items.includes(item.code)) && (!profile.itemGroups?.length || profile.itemGroups.includes(item.group));
  if (!allowed) { notify(`${item.name} is outside this profile's item restrictions.`); return false; }
  if (!(qty > 0)) { notify('Quantity must be greater than zero.'); return false; }
  if ((Number(discount) || 0) < 0 || (Number(discount) || 0) > effectiveDiscountLimit()) { notify(`Discount must be between 0 and ${effectiveDiscountLimit()}% for this user and profile.`); return false; }
  if ((Number(discount) || 0) > 0 && !discountRuleFor(item, CART.profile, Number(discount)) && !profile.allowPriceOverride) { notify('No active discount rule authorises that percentage for this item and profile.'); return false; }
  const existing = CART.lines.find((l) => l.item === itemCode);
  const nextQty = (existing?.qty || 0) + qty;
  if (item.tracked && nextQty > availableAt(item.code, profile.warehouse) + 0.005) { notify(`Only ${availableAt(item.code, profile.warehouse)} of ${item.name} is at this counter.`); return false; }
  if (existing) { existing.qty = nextQty; existing.price = Number(price) || existing.price; existing.discount = Number(discount) || existing.discount; }
  else CART.lines.push({item: item.code, qty, price: Number(price) || item.salePrice || 0, discount: Number(discount) || 0, discountType: 'percent', tax: taxRate(item.code)});
  render(); return true;
}

export function bind(render, notify, navigate, posSale, posReturn, posAbort) {
  document.querySelectorAll('[data-pos-tab]').forEach((b) => b.addEventListener('click', () => navigate({module: 'pos', tab: b.dataset.posTab})));
  document.querySelector('[data-pos-search]')?.addEventListener('input', (ev) => { const f = ev.target.form; const v = Object.fromEntries(new FormData(f)); F.q = v.q || ''; F.category = v.category || ''; const term = F.q.trim().toLowerCase(); document.querySelectorAll('[data-pos-quick]').forEach((button) => { button.hidden = Boolean(term) && !button.textContent.toLowerCase().includes(term); }); const grid = document.querySelector('.pos-product-grid'); let empty = grid?.querySelector('[data-pos-local-empty]'); const visible = [...(grid?.querySelectorAll('[data-pos-quick]') || [])].some((b) => !b.hidden); if (grid && !visible && !empty) { empty = document.createElement('div'); empty.className = 'empty'; empty.setAttribute('data-pos-local-empty', ''); empty.innerHTML = '<h2>No item matches</h2><p>Clear the search, choose another category, or check the profile item restrictions.</p>'; grid.appendChild(empty); } else if (empty && visible) empty.remove(); });
  document.querySelector('[data-pos-search]')?.addEventListener('submit', (ev) => { ev.preventDefault(); const v = Object.fromEntries(new FormData(ev.target)); const term = String(v.q || '').trim().toLowerCase(); const exact = activeItems().find((i) => i.barcode && i.barcode.toLowerCase() === term) || activeItems().find((i) => i.code.toLowerCase() === term); if (exact) { addCartItem(exact.code, 1, Number(exact.salePrice) || 0, 0, notify, render); F.q = ''; render(); const again = document.querySelector('[data-pos-search] [name=q]'); if (again) again.focus(); } });
  document.querySelector('[data-pos-search] [name="category"]')?.addEventListener('change', (ev) => { const v = Object.fromEntries(new FormData(ev.target.form)); F.q = v.q || ''; F.category = v.category || ''; render(); });
  document.querySelectorAll('[data-pos-category]').forEach((b) => b.addEventListener('click', () => { F.category = b.dataset.posCategory; render(); }));
  document.querySelector('[data-pos-context]')?.addEventListener('change', (ev) => { const v = Object.fromEntries(new FormData(ev.target.form)); if (v.profile !== CART.profile) { if (!allowedProfiles().some((p) => p.code === v.profile)) { notify('That POS profile is outside your resource scope.'); render(); return; } if (CART.lines.length && !confirm('Hold or discard the current cart before switching profile? Choose OK to hold it.')) { render(); return; } if (CART.lines.length) { HELD.push({id: 'HOLD-' + String(HELD.length + 1).padStart(3, '0'), at: today + ' ' + new Date().toISOString().slice(11, 16), profile: CART.profile, till: CART.till, customer: CART.customer, lines: CART.lines.slice(), payments: CART.payments.slice(), gross: round2(saleTotals(CART.lines).net + saleTotals(CART.lines).tax)}); } CART.profile = v.profile; CART.lines = []; CART.payments = []; UI.payment = false; UI.cash = ''; const t = TILLS.find((x) => x.status === 'open' && x.profile === CART.profile); CART.till = t?.id || ''; CART.customer = profileOf(CART.profile).defaultCustomer || 'Walk-in customer'; notify('Profile changed; the previous cart was held and tender cleared to prevent mixing stock or payment methods.'); render(); return; } if (v.till) CART.till = v.till; if (v.customer) CART.customer = v.customer; render(); });
  document.querySelector('[data-pos-mobile-cart]')?.addEventListener('click', () => document.querySelector('.pos-cart-panel')?.scrollIntoView({behavior: 'smooth', block: 'start'}));
  document.querySelectorAll('[data-pos-quick]').forEach((b) => b.addEventListener('click', () => {
    const item = itemOf(b.dataset.posQuick); if (!item.code) return;
    addCartItem(item.code, 1, Number(item.salePrice) || 0, 0, notify, render);
  }));
  document.querySelectorAll('[data-pos-qty]').forEach((input) => input.addEventListener('change', () => { const i = Number(input.dataset.posQty); const q = Number(input.value); if (!(q > 0)) { notify('Quantity must be greater than zero.'); render(); return; } CART.lines[i].qty = q; render(); }));
  document.querySelectorAll('[data-pos-qty-plus]').forEach((b) => b.addEventListener('click', () => { const i = Number(b.dataset.posQtyPlus); const line = CART.lines[i]; if (!line) return; const item = itemOf(line.item); const next = round2(Number(line.qty) + 1); if (item.tracked && next > availableAt(item.code, currentProfile().warehouse) + 0.005) { notify(`Only ${availableAt(item.code, currentProfile().warehouse)} of ${item.name} is available.`); return; } line.qty = next; render(); }));
  document.querySelectorAll('[data-pos-qty-minus]').forEach((b) => b.addEventListener('click', () => { const i = Number(b.dataset.posQtyMinus); const line = CART.lines[i]; if (!line) return; if (Number(line.qty) <= 1) { CART.lines.splice(i, 1); } else line.qty = round2(Number(line.qty) - 1); render(); }));
  document.querySelectorAll('[data-pos-price]').forEach((input) => input.addEventListener('change', () => { const i = Number(input.dataset.posPrice); const p = Number(input.value); if (!(p >= 0)) { notify('Price cannot be negative.'); render(); return; } CART.lines[i].price = p; render(); }));
  document.querySelectorAll('[data-pos-discount]').forEach((input) => input.addEventListener('change', () => { const i = Number(input.dataset.posDiscount); const line = CART.lines[i]; if (!line) return; const value = Number(input.value) || 0; const type = input.closest('.pos-discount')?.querySelector('[data-pos-discount-type]')?.value || 'percent'; const profile = currentProfile(); const max = effectiveDiscountLimit(); const grossLine = round2(Number(line.qty) * Number(line.price)); if (value < 0) { notify('Discount cannot be negative.'); render(); return; } if (type === 'percent' && value > max) { notify(`Discount must be between 0 and ${max}% for this user and profile.`); render(); return; } if (type === 'amount' && value > grossLine * (profile.discountMax || 0) / 100 + 0.005) { notify('Discount amount exceeds the configured profile authority.'); render(); return; } if (value > 0 && !discountRuleFor(itemOf(line.item), CART.profile, type === 'percent' ? value : 0, type === 'amount' ? value : 0) && !(profile.allowPriceOverride && can('pos', 'checkout', 'edit'))) { notify('No active discount rule authorises that discount for this item and profile.'); render(); return; } line.discount = value; line.discountType = type; render(); }));
  document.querySelectorAll('[data-pos-discount-type]').forEach((select) => select.addEventListener('change', () => { const i = Number(select.dataset.posDiscountType); const line = CART.lines[i]; if (!line) return; line.discountType = select.value; line.discount = 0; render(); }));
  document.querySelectorAll('[data-pos-remove]').forEach((b) => b.addEventListener('click', () => { CART.lines.splice(Number(b.dataset.posRemove), 1); render(); }));
  document.querySelector('[data-pos-pay]')?.addEventListener('click', () => { if (!can('pos', 'checkout', 'create')) { notify('Your configuration does not permit completing POS sales.'); return; } if (!activeTill() && currentProfile().requireTill) { notify('Open a POS session before payment.'); return; } UI.payment = true; render(); requestAnimationFrame(() => document.querySelector('.pos-payment-panel')?.scrollIntoView({block: 'nearest'})); });
  document.querySelector('[data-pos-pay-close]')?.addEventListener('click', () => { UI.payment = false; render(); });
  document.querySelectorAll('[data-pos-cash]').forEach((input) => input.addEventListener('input', () => { UI.cash = input.value; }));
  document.querySelectorAll('[data-pos-tender]').forEach((b) => b.addEventListener('click', () => {
    const method = POS_METHODS.find((m) => m.id === b.dataset.posTender && m.active);
    if (!method) return;
    const totals = saleTotals(CART.lines); const gross = round2(totals.net + totals.tax); const paid = round2(CART.payments.reduce((n, p) => n + (Number(p.amount) || 0), 0)); const remaining = round2(Math.max(gross - paid, 0));
    const amount = round2(method.type === 'cash' && Number(UI.cash) > remaining ? Number(UI.cash) : remaining);
    if (!(amount > 0)) return;
    CART.payments.push({methodId: method.id, amount}); UI.cash = ''; render();
  }));
  document.querySelectorAll('[data-pos-pay-remove]').forEach((b) => b.addEventListener('click', () => { CART.payments.splice(Number(b.dataset.posPayRemove), 1); render(); }));
  document.querySelector('[data-pos-new-sale]')?.addEventListener('click', () => { if (CART.lines.length && !confirm('Discard the current cart and start a new sale?')) return; CART.lines = []; CART.payments = []; UI.payment = false; UI.cash = ''; render(); });
  document.querySelector('[data-pos-focus]')?.addEventListener('click', () => { UI.focus = !UI.focus; document.documentElement.dataset.posFocus = UI.focus ? 'true' : 'false'; render(); });
  document.querySelector('[data-pos-hold]')?.addEventListener('click', () => { if (!CART.lines.length) { notify('The cart is empty.'); return; } const totals = saleTotals(CART.lines); HELD.push({id: 'HOLD-' + String(HELD.length + 1).padStart(3, '0'), at: today + ' ' + new Date().toISOString().slice(11, 16), profile: CART.profile, till: CART.till, customer: CART.customer, lines: CART.lines.slice(), payments: CART.payments.slice(), gross: round2(totals.net + totals.tax)}); CART.lines = []; CART.payments = []; UI.payment = false; UI.cash = ''; notify('Transaction held. Resume it from the held list.'); render(); });
  document.querySelectorAll('[data-pos-resume]').forEach((b) => b.addEventListener('click', () => { const i = HELD.findIndex((h) => h.id === b.dataset.posResume); if (i < 0) return; if (CART.lines.length && !confirm('Replace the current cart with the held transaction?')) return; const h = HELD.splice(i, 1)[0]; CART.profile = h.profile; CART.till = h.till; CART.customer = h.customer; CART.lines = h.lines; CART.payments = h.payments; UI.payment = false; notify('Held transaction resumed.'); render(); }));
  document.querySelector('[data-pos-payment]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f));
    const method = POS_METHODS.find((m) => m.id === v.method && m.active);
    if (!method || !profileOf(CART.profile).methods.includes(method.id)) { notify('Choose a payment method enabled for this profile.'); return; }
    const amount = Number(v.amount) || 0; if (!(amount > 0)) { notify('Payment amount must be greater than zero.'); return; }
    CART.payments.push({methodId: method.id, amount});
    render();
  });
  const complete = document.querySelector('[data-pos-complete]');
  complete?.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!complete.reportValidity()) return;
    if (!can('pos', 'checkout', 'create')) { notify('Your configuration does not permit completing POS sales.'); return; }
    if (!profileOf(CART.profile).allowReturns && false) { notify('Profile is inactive.'); return; }
    if (!CART.lines.length) { notify('The cart is empty.'); return; }
    const till = activeTill(); if (!till) { notify('Open a till before completing a sale.'); return; }
    const v = Object.fromEntries(new FormData(complete)); const t = saleTotals(CART.lines), gross = round2(t.net + t.tax), paid = round2(CART.payments.reduce((n, p) => n + (Number(p.amount) || 0), 0));
    if (paid + 0.005 < gross) { notify(`Payments ${money(paid)} are less than the ${money(gross)} total.`); return; }
    const changeDue = round2(Math.max(paid - gross, 0));
    const changeCapacity = round2(CART.payments.reduce((n, p) => n + (methodById(p.methodId).changeAllowed ? Number(p.amount) || 0 : 0), 0));
    if (changeDue > 0.005 && changeCapacity + 0.005 < changeDue) { notify(`Change ${money(changeDue)} must be paid from a change-enabled cash method.`); return; }
    const problem = postingProblem(today); if (problem) { notify(problem); return; }
    const warehouse = profileOf(CART.profile).warehouse;
    const short = CART.lines.find((l) => itemOf(l.item).tracked && CART.lines.filter((x) => x.item === l.item).reduce((n, x) => n + x.qty, 0) > availableAt(l.item, warehouse) + 0.005);
    if (short) { notify(`Not enough ${short.item} at ${warehouse}.`); return; }
    const batchShort = CART.lines.filter((l) => itemOf(l.item).tracked && batchPolicyOf(l.item) !== 'none').find((l) => { ensureOpeningBatches(l.item); return openBatches(l.item, warehouse).reduce((n, b) => n + b.remaining, 0) < CART.lines.filter((x) => x.item === l.item).reduce((n, x) => n + x.qty, 0) + 0.005; });
    if (batchShort) { notify(`Not enough available batch quantity for ${batchShort.item}.`); return; }
    const lines = CART.lines.map((l) => ({item: l.item, account: itemOf(l.item).income || '402001', qty: String(l.qty), price: String(l.price), discountType: l.discount ? (l.discountType === 'amount' ? 'customAmt' : 'customPct') : '', discountValue: l.discount ? String(l.discount) : '', tax: String(l.tax)}));
    const tenders = CART.payments.map((p) => { const m = POS_METHODS.find((x) => x.id === p.methodId); return {method: m.type, methodId: m.id, methodName: m.name, amount: p.amount, account: m.account, accountCode: m.accountCode, changeAllowed: !!m.changeAllowed}; });
    let sale;
    try {
      sale = runTransaction(() => {
        const saleResult = posSale({party: CART.customer || 'Walk-in customer', date: today, lines, tenders, profile: CART.profile, reference: v.reference, location: profileOf(CART.profile).location || 'HQ'});
        const moveStart = STOCK_MOVES.length;
        for (const l of CART.lines) {
          const item = itemOf(l.item); if (!item.tracked) continue;
          if (costingPolicy(l.item).includes('specific') || costingPolicy(l.item).includes('identification')) throw new Error(`Specific identification for ${l.item} requires a selected batch; use the batch issue workflow.`);
          commandStockIssue({date: today, item: l.item, warehouse, qty: l.qty, source: 'POS sale', reference: saleResult.id, location: warehouse, reason: ''}, {type: 'pos', command: 'inventory.issue'});
        }
        STOCK_MOVES.slice(moveStart).forEach((movement) => { movement.invoice = saleResult.id; movement.source = 'POS sale'; movement.sourceType = 'pos-sale'; });
        const change = round2(Math.max(paid - gross, 0));
        const completed = {id: saleResult.id, date: today, time: new Date().toISOString().slice(11, 19), profile: CART.profile, till: CART.till, operator: currentUser().name, customer: CART.customer || 'Walk-in customer', lines: CART.lines.slice(), net: t.net, tax: t.tax, gross, tenders, paid, change, status: 'completed', reference: v.reference || '', paymentId: saleResult.paymentId, issuedIdentity: saleResult.issuedIdentity || null};
        POS_SALES.push(completed);
        CART.lines.filter((l) => Number(l.discount) > 0).forEach((l, i) => { const rule = discountRuleFor(itemOf(l.item), CART.profile, l.discountType === 'amount' ? 0 : Number(l.discount), l.discountType === 'amount' ? Number(l.discount) : 0); const lineGross = round2(Number(l.qty) * Number(l.price)); const value = l.discountType === 'amount' ? Number(l.discount) : round2(lineGross * Number(l.discount) / 100); POS_DISCOUNT_APPLICATIONS.push({id: 'DAP-' + String(POS_DISCOUNT_APPLICATIONS.length + 1).padStart(3, '0'), sale: completed.id, line: i + 1, item: l.item, percent: l.discountType === 'amount' ? 0 : l.discount, amount: value, type: l.discountType || 'percent', rule: rule ? rule.code : 'Manual override', operator: currentUser().name, date: today}); if (!rule) POS_DISCOUNT_OVERRIDES.push({id: 'DOV-' + String(POS_DISCOUNT_OVERRIDES.length + 1).padStart(3, '0'), sale: completed.id, item: l.item, percent: l.discountType === 'amount' ? 0 : l.discount, reason: profileOf(CART.profile).allowPriceOverride ? 'Profile price-override permission' : 'Manual override', operator: currentUser().name, date: today}); });
        const cashPaid = round2(CART.payments.reduce((n, p) => n + (POS_METHODS.find((m) => m.id === p.methodId)?.type === 'cash' ? p.amount : 0), 0));
        till.cash = round2(till.cash + Math.max(cashPaid - change, 0));
        till.card = round2(till.card + (paid - cashPaid));
        return completed;
      }, 'pos-sale');
    } catch (error) { notify(`Sale was not completed: ${error.message}`); return; }
    CART.lines = []; CART.payments = []; CART.customer = profileOf(CART.profile).defaultCustomer || 'Walk-in customer'; UI.payment = false; UI.cash = '';
    const autoSubmitted = [];
    ['FBR', 'PRA'].forEach((authority) => {
      if (!integrationEnabled(authority) || !INTEGRATION_CONFIG[authority].autoSubmit || (!can('integrations', authority.toLowerCase(), 'transmit') && !can('integrations', authority.toLowerCase() + '-register', 'transmit'))) return;
      try { const result = simulateSubmission({authority, invoice: posInvoiceRecord(sale), user: currentUser().name}); autoSubmitted.push(`${authority} ${result.authorityReference}`); } catch (error) { /* sale remains complete; exception is visible in the integration register */ }
    });
    notify(`Sale ${sale.id} completed. Change ${money(sale.change)}.${autoSubmitted.length ? ' Simulated statutory acknowledgements: ' + autoSubmitted.join(', ') + '.' : ''}`);
    navigate({module: 'pos', tab: 'checkout'});
  });
  const till = document.querySelector('[data-pos-till]');
  till?.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!till.reportValidity()) return; const v = Object.fromEntries(new FormData(till));
    if (v.action === 'open') {
      if (!String(v.id || '').trim()) { notify('Enter a session id.'); return; }
      if (TILLS.some((t) => t.id === v.id)) { notify('That session id has already been used; choose a new id.'); return; }
      if (!allowedProfiles().some((p) => p.code === v.profile)) { notify('Choose an active POS profile within your resource scope.'); return; }
      TILLS.push({id: v.id, profile: v.profile, opened: `${today} 09:00`, closed: '', openingFloat: Number(v.amount) || 0, cash: 0, card: 0, status: 'open', counted: null, variance: 0}); notify('Till opened.');
    } else {
      const row = TILLS.find((t) => t.id === v.id && t.status === 'open'); if (!row) { notify('Choose an open till.'); return; }
      row.status = 'closed'; row.closed = `${today} 18:00`; row.counted = Number(v.amount) || 0; row.variance = round2(row.counted - (row.openingFloat + row.cash)); notify(`Till closed. Variance ${money(row.variance)}.`);
    }
    render();
  });
  document.querySelector('[data-pos-tx-filter]')?.addEventListener('submit', (ev) => { ev.preventDefault(); const v = Object.fromEntries(new FormData(ev.target)); TX.q = v.q || ''; TX.type = v.type || ''; TX.profile = v.profile || ''; TX_PAGE = 1; render(); });
  document.querySelectorAll('[data-tx-page]').forEach((b) => b.addEventListener('click', () => { TX_PAGE = Math.max(1, TX_PAGE + (b.dataset.txPage === 'next' ? 1 : -1)); render(); }));
  document.querySelector('[data-pos-tx-print]')?.addEventListener('click', () => {
    const columns = ['Number', 'Date', 'Type', 'Profile', 'Operator', 'Customer', 'Net', 'Discount', 'Tax', 'Gross', 'Status'];
    const rows = [
      ...POS_SALES.map((sale) => [sale.id, sale.date, 'Sale', sale.profile, sale.operator || '', sale.customer || 'Walk-in customer', sale.net, sale.discount || 0, sale.tax, sale.gross, sale.status]),
      ...POS_RETURNS.map((ret) => [ret.id, ret.date, 'Return', saleById(ret.sale)?.profile || '', ret.operator || '', saleById(ret.sale)?.customer || '', -Number(ret.net || 0), 0, -Number(ret.tax || 0), -Number(ret.refund || 0), ret.status]),
    ];
    if (!rows.length) { notify('No POS transactions are available to print.'); return; }
    openPrintDialog({snapshot: buildReportSnapshot({title: 'POS transaction register', period: today, columns, rows, notes: 'Authorized POS transaction projection. Returns are shown as negative values.'}), defaultAudience: 'internal', onNotify: notify});
  });
  document.querySelector('[data-pos-tx-export]')?.addEventListener('click', () => {
    const rows = [['Number', 'Date / time', 'Type', 'Profile', 'Operator', 'Customer', 'Net', 'Discount', 'Tax', 'Total', 'Settlement', 'Status', 'Linked record']];
    const lineDiscount = (sale) => round2((sale.lines || []).reduce((n, l) => n + (l.discountType === 'amount' ? Number(l.discount) || 0 : round2((Number(l.qty) || 0) * (Number(l.price) || 0) * (Number(l.discount) || 0) / 100)), 0));
    POS_SALES.forEach((s) => rows.push([s.id, `${s.date} ${s.time || ''}`.trim(), 'Sale', s.profile, s.operator || '', s.customer || 'Walk-in customer', s.net, lineDiscount(s), s.tax, s.gross, s.tenders.map((t) => t.methodName || t.method).join(' + '), s.status, s.paymentId || '']));
    POS_RETURNS.forEach((r) => { const sale = saleById(r.sale); rows.push([r.id, `${r.date} ${r.time || ''}`.trim(), r.status === 'credited' ? 'Return · credit' : 'Return · refund', sale?.profile || '', r.operator || '', sale?.customer || '', -r.net, 0, -r.tax, -r.refund, r.methodName, r.status, r.sale + (r.refundId ? ' · ' + r.refundId : '')]); });
    const csv = rows.map((row) => row.map((x) => '"' + String(x ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'})); a.download = 'SA7EN-pos-transactions.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  document.querySelectorAll('[data-pos-receipt]').forEach((b) => b.addEventListener('click', () => { navigate({module: 'pos', tab: 'receipt', code: b.dataset.posReceipt}); }));
  document.querySelector('[data-pos-print]')?.addEventListener('click', () => {
    const code = new URLSearchParams(location.hash.slice(1)).get('code');
    const sale = code ? saleById(code) : null;
    if (!sale) { notify('Open a completed sale receipt before printing.'); return; }
    openPrintDialog({snapshot: buildPosSnapshot(sale), defaultAudience: 'party', onNotify: notify});
  });
  document.querySelectorAll('[data-pos-stat-submit]').forEach((b) => b.addEventListener('click', () => {
    const [authority, saleId] = b.dataset.posStatSubmit.split(':');
    const sale = saleById(saleId); if (!sale) { notify('Receipt not found.'); return; }
    if (!can('integrations', authority.toLowerCase(), 'transmit') && !can('integrations', authority.toLowerCase() + '-register', 'transmit')) { notify('The current user is not permitted to transmit this statutory receipt.'); return; }
    try { const result = simulateSubmission({authority, invoice: posInvoiceRecord(sale), user: currentUser().name}); notify(`${authority} simulated acknowledgement recorded: ${result.authorityReference}. No data left SAVEN.`); render(); } catch (error) { notify(error.message); }
  }));
  document.querySelectorAll('[data-pos-stat-print]').forEach((b) => b.addEventListener('click', () => {
    const [format, saleId] = b.dataset.posStatPrint.split(':');
    const sale = saleById(saleId); if (!sale) return;
    const authority = format === 'FBR' || format === 'PRA' ? format : '';
    if (!authority) { openPrintDialog({snapshot: buildPosSnapshot(sale), defaultAudience: 'party', onNotify: notify}); return; }
    printDocument(invoicePrintHtml(posInvoiceRecord(sale), authority, submissionFor(sale.id, authority)));
  }));
  document.querySelector('[data-pos-return-sale]')?.addEventListener('change', (ev) => { UI.returnSale = ev.target.value; render(); });
  document.querySelectorAll('[data-pos-return-check]').forEach((box) => box.addEventListener('change', () => { const row = box.closest('tr'); const qty = row?.querySelector('[data-pos-return-qty]'); if (qty) qty.disabled = !box.checked; }));
  const ret = document.querySelector('[data-pos-return]');
  ret?.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!ret.reportValidity()) return; const v = Object.fromEntries(new FormData(ret));
    const sale = saleById(v.sale); if (!sale) { notify('Choose a completed sale.'); return; }
    const profile = currentProfile();
    if (!can('pos', 'returns', 'create') || !profile.allowReturns) { notify('Returns are not enabled for this user and operating profile.'); return; }
    const selected = [...ret.querySelectorAll('[data-pos-return-check]:checked')].map((box) => Number(box.dataset.posReturnCheck));
    if (!selected.length) { notify('Select at least one original line to return.'); return; }
    const lines = [];
    for (const index of selected) {
      const l = sale.lines[index]; if (!l) continue;
      const qty = Number(ret.querySelector('[data-pos-return-qty="' + index + '"]')?.value) || 0;
      const already = roundQuantity(POS_RETURNS.filter((r) => r.sale === sale.id && r.line === index && r.status !== 'cancelled').reduce((n, r) => n + Number(r.qty), 0), l.item);
      const remaining = roundQuantity(Number(l.qty) - already, l.item);
      if (qty <= 0 || qty > remaining + 0.005) { notify(`Return quantity for ${itemOf(l.item).name || l.item} must be between 0.01 and ${remaining}.`); return; }
      const condition = ret.querySelector('[data-pos-return-condition="' + index + '"]')?.value || 'sellable';
      lines.push({index, l, qty, condition, restock: condition === 'sellable'});
    }
    const method = v.method === 'credit' ? null : POS_METHODS.find((m) => m.id === v.method && m.active && profile.methods.includes(m.id) && resourceAllowed('cashBank', m.accountCode));
    if (v.method !== 'credit' && !method) { notify('Choose a refund method enabled for the current profile and session.'); return; }
    const session = method ? TILLS.find((t) => t.id === v.session && t.status === 'open') : null;
    if (method && !session) { notify('A cash or bank refund needs an open current session. Customer credit does not.'); return; }
    let net = 0, tax = 0;
    lines.forEach(({l, qty}) => { const ratio = Number(qty) / Number(l.qty); net = round2(net + saleNet(l) * ratio); tax = round2(tax + saleTax(l) * ratio); });
    const refund = round2(net + tax);
    if (refund > effectiveReturnLimit() + 0.005) { notify(`Refund ${money(refund)} exceeds the ${money(effectiveReturnLimit())} authority for this user and profile. Route it to a supervisor.`); return; }
    if (profile.requireReturnApproval || v.approval === 'yes') { notify('This return requires supervisor approval. It has not been processed or refunded.'); return; }
    const costFor = ({l, qty}) => { const item = itemOf(l.item); if (!item.tracked) return 0; const sold = STOCK_MOVES.filter((m) => m.invoice === sale.id && m.item === l.item && Number(m.qty) < 0); const soldQty = sold.reduce((n, m) => n + Math.abs(Number(m.qty) || 0), 0); const soldValue = sold.reduce((n, m) => n + Math.abs(Number(m.value) || 0), 0); const unit = soldQty > 0 ? round2(soldValue / soldQty) : averageCost(l.item); return round2(unit * qty); };
    const totalCost = round2(lines.reduce((n, line) => n + costFor(line), 0));
    let result;
    try {
      result = runTransaction(() => {
        const created = posReturn({invoiceId: sale.id, date: today, lines: lines.map(({index, l, qty, restock}) => ({sourceLine: index + 1, item: l.item, account: l.account, qty: l.qty, returnQty: qty, price: l.price, tax: l.tax, discount: l.discount, restock, cost: costFor({l, qty})})), reason: v.reason, refund: method ? {method: method.type, methodId: method.id, methodName: method.name, account: method.account, accountCode: method.accountCode, amount: refund} : null, till: session ? session.id : '', warehouse: profile.warehouse, restock: lines.every((x) => x.restock), cost: totalCost});
        for (const {index, l, qty, restock} of lines) {
          const item = itemOf(l.item);
          if (item.tracked && restock) {
            if (batchPolicyOf(l.item) !== 'none') { ensureOpeningBatches(l.item); const batch = addBatch({item: l.item, warehouse: profile.warehouse, qty, unitCost: round2(costFor({l, qty}) / qty), source: 'POS return', reference: created.id, received: today}).id; registerStockMovement({id: 'MV-POS-' + String(STOCK_MOVES.length + 1), date: today, type: 'receipt', item: l.item, warehouse: profile.warehouse, qty, unitCost: round2(costFor({l, qty}) / qty), value: costFor({l, qty}), session: true, returnKind: 'sales', source: 'POS return', sourceType: 'pos-return', sourceDocument: created.id, reference: created.id, invoice: sale.id, project: '', location: '', reason: v.reason, batch, cogsAccount: itemAccountFor('cogs', item), inventoryAccount: itemAccountFor('inventory', item)}); }
            else { const unitCost = round2(costFor({l, qty}) / qty); registerStockMovement({id: 'MV-POS-' + String(STOCK_MOVES.length + 1), date: today, type: 'receipt', item: l.item, warehouse: profile.warehouse, qty, unitCost, value: costFor({l, qty}), session: true, returnKind: 'sales', source: 'POS return', sourceType: 'pos-return', sourceDocument: created.id, reference: created.id, invoice: sale.id, project: '', location: '', reason: v.reason, batch: '', cogsAccount: itemAccountFor('cogs', item), inventoryAccount: itemAccountFor('inventory', item)}); }
          }
          POS_RETURNS.push({id: created.id, sale: sale.id, line: index, date: today, time: new Date().toISOString().slice(11, 19), qty: roundQuantity(qty, l.item), net: created.net, tax: created.tax, refund: created.gross, reason: v.reason, methodId: method ? method.id : 'credit', methodName: method ? method.name : 'Customer credit', refundId: created.refundId || '', till: session ? session.id : '', restocked: restock, condition: conditionLabel(restock), cost: costFor({l, qty}), operator: currentUser().name, status: method ? 'refunded' : 'credited'});
        }
        if (method && method.type === 'cash' && session) session.cash = round2(Math.max(0, session.cash - refund));
        return created;
      }, 'pos-return');
    } catch (error) { notify(`Return was not completed: ${error.message}`); return; }
    notify(`Return ${result.id}: ${money(refund)} ${method ? `refunded via ${method.name} from ${session.id}` : 'credited to the customer'}; ${lines.every((x) => x.restock) ? 'stock received' : 'damaged goods written off'}.`);
    UI.returnSale = sale.id; render();
  });
  document.querySelectorAll('[data-pos-discount-new]').forEach((b) => b.addEventListener('click', () => navigate({module: 'pos', tab: 'discounts', mode: 'editor', form: 'discount', code: ''})));
  document.querySelectorAll('[data-pos-discount-edit]').forEach((b) => b.addEventListener('click', () => navigate({module: 'pos', tab: 'discounts', mode: 'editor', form: 'discount', code: b.dataset.posDiscountEdit})));
  document.querySelector('[data-pos-discount-cancel]')?.addEventListener('click', () => navigate({module: 'pos', tab: 'discounts'}));
  document.querySelector('[data-pos-discount]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f));
    const type = v.type === 'amount' ? 'amount' : 'percent';
    const value = Number(v.value) || 0, maxValue = Number(v.maxValue) || value;
    if (!(value > 0) || (type === 'percent' && value > 100) || (type === 'percent' && maxValue > 100) || maxValue < value) { notify('Enter a valid discount and maximum; percentages cannot exceed 100.'); return; }
    const profiles = [...f.querySelectorAll('input[name=profiles]:checked')].map((b) => b.value);
    if (!profiles.length) { notify('Choose at least one eligible POS profile.'); return; }
    if (v.scope !== 'all' && !String(v.scopeValue || '').trim()) { notify('Choose the eligible item group or item.'); return; }
    const editing = v.editing || '';
    if (!editing && POS_DISCOUNTS.some((d) => d.code === v.code)) { notify('That discount code already exists.'); return; }
    const record = {code: v.code, name: v.name, type, percent: type === 'percent' ? value : 0, amount: type === 'amount' ? value : 0, maxPercent: type === 'percent' ? maxValue : 0, maxAmount: type === 'amount' ? maxValue : 0, scope: v.scope || 'all', scopeValue: v.scopeValue || '', profiles, requiresApproval: v.requiresApproval === 'yes', active: v.active !== 'no', from: v.from || today, to: v.to || '', custom: readCustomFields(f, 'Discount rule', editing ? (POS_DISCOUNTS.find((x) => x.code === editing)?.custom || {}) : {})};
    if (editing) { const row = POS_DISCOUNTS.find((d) => d.code === editing); if (row) Object.assign(row, record); notify('Discount rule updated.'); }
    else { POS_DISCOUNTS.push(record); notify('Discount rule created.'); }
    navigate({module: 'pos', tab: 'discounts', mode: 'editor', form: 'discount', code: record.code});
  });
  document.querySelector('[data-pos-count]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f)), t = TILLS.find((x) => x.id === v.till); if (!t) { notify('Choose a till.'); return; }
    const expected = round2(t.openingFloat + t.cash), counted = Number(v.counted) || 0; t.counted = counted; t.variance = round2(counted - expected);
    CASH_COUNTS.push({id: 'CNT-2026-' + String(CASH_COUNTS.length + 1).padStart(3, '0'), till: t.id, expected, counted, reason: v.reason || ''}); notify(`Cash count recorded. Variance ${money(t.variance)}.`); render();
  });
  document.querySelector('[data-pos-method-cancel]')?.addEventListener('click', () => navigate({module: 'pos', tab: 'tenders'}));
  document.querySelector('[data-pos-profile-cancel]')?.addEventListener('click', () => navigate({module: 'pos', tab: 'profiles'}));
  document.querySelectorAll('[data-pos-method-new]').forEach((b) => b.addEventListener('click', () => navigate({module: 'pos', tab: 'tenders', mode: 'editor', form: 'method', code: ''})));
  document.querySelectorAll('[data-pos-method-edit]').forEach((b) => b.addEventListener('click', () => navigate({module: 'pos', tab: 'tenders', mode: 'editor', form: 'method', code: b.dataset.posMethodEdit})));
  document.querySelectorAll('[data-pos-method-toggle]').forEach((b) => b.addEventListener('click', () => { const m = POS_METHODS.find((x) => x.id === b.dataset.posMethodToggle); if (!m) return; m.active = !m.active; notify(`Payment method ${m.name} ${m.active ? 'activated' : 'deactivated'}.`); render(); }));
  document.querySelector('[data-pos-method]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f));
    const editing = v.editing || ''; const account = CASH_BANK.find((c) => c.code === v.accountCode); if (!account) { notify('Choose a cash or bank sub-account.'); return; } const record = {name: v.name, type: v.type, accountCode: account.code, account: account.name, changeAllowed: v.change === 'yes', active: true, custom: readCustomFields(f, 'Payment method', editing ? (POS_METHODS.find((x) => x.id === editing)?.custom || {}) : {})};
    if (editing) { const m = POS_METHODS.find((x) => x.id === editing); if (m) Object.assign(m, record); notify('Payment method updated.'); }
    else { if (POS_METHODS.some((m) => m.accountCode === account.code && m.name.toLowerCase() === v.name.toLowerCase())) { notify('That payment method already exists for this account.'); return; } POS_METHODS.push({id: 'PM-' + String(POS_METHODS.length + 1).padStart(3, '0'), ...record}); notify('Payment method added.'); }
    navigate({module: 'pos', tab: 'tenders', mode: 'editor', form: 'method', code: editing || POS_METHODS[POS_METHODS.length - 1].id});
  });
  document.querySelectorAll('[data-pos-profile-new]').forEach((b) => b.addEventListener('click', () => navigate({module: 'pos', tab: 'profiles', mode: 'editor', form: 'profile', code: ''})));
  document.querySelectorAll('[data-pos-profile-edit]').forEach((b) => b.addEventListener('click', () => navigate({module: 'pos', tab: 'profiles', mode: 'editor', form: 'profile', code: b.dataset.posProfileEdit})));
  document.querySelector('[data-pos-profile]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f)); const methods = [...f.querySelectorAll('input[name="methods"]:checked')].map((b) => b.value);
    if (!methods.length) { notify('Choose at least one payment method.'); return; }
    const editing = v.editing || ''; const record = {code: v.code, name: v.name, warehouse: v.warehouse, location: v.location || '', users: String(v.users || '').split(',').map((x) => x.trim()).filter(Boolean), methods, discountMax: Number(v.discountMax) || 0, returnMax: Number(v.returnMax) || 0, allowReturns: v.allowReturns === 'yes', allowPriceOverride: v.allowPriceOverride === 'yes', requireReturnApproval: v.requireReturnApproval === 'yes', requireTill: v.requireTill !== 'no', allowHold: v.allowHold !== 'no', defaultCustomer: v.defaultCustomer || 'Walk-in customer', receiptHeader: v.receiptHeader || '', receiptFooter: v.receiptFooter || '', itemGroups: [...f.querySelectorAll('input[name=itemGroups]:checked')].map((b) => b.value), items: [...f.querySelectorAll('input[name=items]:checked')].map((b) => b.value), active: true, custom: readCustomFields(f, 'POS profile', editing ? (POS_PROFILES.find((x) => x.code === editing)?.custom || {}) : {})};
    if (editing) { const p = POS_PROFILES.find((x) => x.code === editing); if (p) Object.assign(p, record); notify('POS profile updated.'); }
    else { if (POS_PROFILES.some((p) => p.code === v.code)) { notify('That profile code already exists.'); return; } POS_PROFILES.push(record); notify('POS profile added.'); }
    navigate({module: 'pos', tab: 'profiles', mode: 'editor', form: 'profile', code: editing || v.code});
  });
}
