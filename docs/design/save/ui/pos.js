// Point of sale: profiles, tills, checkout, tenders, discounts, returns and
// cash counts. Session fixture; every completed sale creates a session invoice
// and posts stock through the shared movement ledger.
import {escape as e} from './model.js';
import {ITEMS, TAX_RULES, PARTIES, CASH_BANK, LOCATIONS} from './accounting-model.js';
import {WAREHOUSES, STOCK_MOVES, stockBalances, stockOf, averageCost, addBatch, allocateBatches, batchPolicyOf, ensureOpeningBatches, openBatches} from './ops-model.js';
import {postingProblem} from './periods.js';
import {itemAccountFor} from './item-accounts.js';
import {registerArray, registerObject, runTransaction} from './transaction.js';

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
const saleNet = (l) => round2((Number(l.qty) || 0) * (Number(l.price) || 0) * (1 - (Number(l.discount) || 0) / 100));
const saleTax = (l) => round2(saleNet(l) * (Number(l.tax) || 0) / 100);
const saleTotals = (lines) => ({net: round2(lines.reduce((n, l) => n + saleNet(l), 0)), tax: round2(lines.reduce((n, l) => n + saleTax(l), 0))});

export const POS_METHODS = [
  {id: 'PM-CASH-01', name: 'Front desk cash', type: 'cash', accountCode: 'CB-0003', account: 'Front desk — A. Khan', active: true, changeAllowed: true},
  {id: 'PM-CARD-01', name: 'Card settlement', type: 'bank', accountCode: 'CB-0001', account: 'Standard Bank — current 0123456789', active: true, changeAllowed: false},
  {id: 'PM-BANK-01', name: 'Bank transfer', type: 'bank', accountCode: 'CB-0002', account: 'Meezan Bank — current 0987654321', active: true, changeAllowed: false},
];
export const POS_PROFILES = [
  {code: 'POS-01', name: 'Counter 01', warehouse: 'WH-OUT', location: 'OUT-KHI-01', users: ['A. Khan'], methods: ['PM-CASH-01', 'PM-CARD-01'], discountMax: 10, allowReturns: true, allowPriceOverride: false, active: true},
  {code: 'POS-02', name: 'Counter 02', warehouse: 'WH-OUT', location: 'OUT-LHE-02', users: ['S. Ali'], methods: ['PM-CASH-01', 'PM-BANK-01'], discountMax: 5, allowReturns: false, allowPriceOverride: false, active: true},
];
export const TILLS = [
  {id: 'TILL-2026-001', profile: 'POS-01', opened: '2026-11-30 09:00', closed: '', openingFloat: 5000, cash: 0, card: 0, status: 'open', counted: null, variance: 0},
];
export const POS_SALES = [];
export const POS_RETURNS = [];
export const CASH_COUNTS = [];
export const POS_DISCOUNTS = [
  {code: 'DISC-STAFF', name: 'Staff discount', percent: 10, scope: 'all', scopeValue: '', profiles: ['POS-01', 'POS-02'], maxPercent: 10, from: '2026-07-01', to: '2027-06-30', requiresApproval: false, active: true},
  {code: 'DISC-PROMO', name: 'Packaging promotion', percent: 5, scope: 'category', scopeValue: 'Packaging', profiles: ['POS-01'], maxPercent: 5, from: '2026-11-01', to: '2026-12-31', requiresApproval: false, active: true},
];
export const POS_DISCOUNT_OVERRIDES = [];
export const POS_DISCOUNT_APPLICATIONS = [];
function discountRuleFor(item, profile, percent, date = today) {
  return POS_DISCOUNTS.find((d) => d.active && d.profiles.includes(profile) && (!d.from || d.from <= date) && (!d.to || d.to >= date) && Number(d.percent) >= Number(percent) && (d.scope === 'all' || (d.scope === 'category' && item.group === d.scopeValue) || (d.scope === 'item' && item.code === d.scopeValue)));
}

const CART = {profile: 'POS-01', till: 'TILL-2026-001', lines: [], payments: []};
registerObject(CART, 'pos-cart');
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

function availableAt(item, warehouse) {
  return round2(stockBalances().filter((r) => r.item === item && r.warehouse === warehouse).reduce((n, r) => n + r.qty, 0));
}
function activeTill() { return TILLS.find((t) => t.id === CART.till && t.status === 'open'); }
function profileOf(code) { return POS_PROFILES.find((p) => p.code === code) || POS_PROFILES[0]; }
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
  const profile = profileOf(CART.profile);
  const till = activeTill();
  const totals = saleTotals(CART.lines);
  const gross = round2(totals.net + totals.tax);
  const paid = round2(CART.payments.reduce((n, p) => n + (Number(p.amount) || 0), 0));
  const change = round2(Math.max(paid - gross, 0));
  const methods = POS_METHODS.filter((m) => m.active && profile.methods.includes(m.id));
  const catalogue = activeItems().filter((i) => (!F.category || i.group === F.category) && (!F.q || [i.code, i.name, i.barcode, i.group].join(' ').toLowerCase().includes(F.q.toLowerCase())));
  const cartRows = CART.lines.map((l, i) => `<tr data-pos-cart="${i}"><td>${itemOf(l.item).image ? `<img src="${e(itemOf(l.item).image)}" alt="" width="28" height="28"> ` : ''}${e(l.item)} · ${e(itemOf(l.item).name || '')}</td><td><input class="numeric" data-pos-qty="${i}" value="${e(l.qty)}" inputmode="decimal" aria-label="Quantity"></td><td><input class="numeric" data-pos-price="${i}" value="${e(l.price)}" inputmode="decimal" aria-label="Price" ${profile.allowPriceOverride ? '' : 'readonly'}></td><td><input class="numeric" data-pos-discount="${i}" value="${e(l.discount)}" inputmode="decimal" aria-label="Discount percent" max="${profile.discountMax}"></td><td class="numeric">${money(saleNet(l))}</td><td class="numeric">${money(saleTax(l))}</td><td class="numeric">${money(saleNet(l) + saleTax(l))}</td><td><button type="button" class="text-button" data-pos-remove="${i}">×</button></td></tr>`).join('');
  const payRows = CART.payments.map((p, i) => `<tr><td>${e(methodById(p.methodId).name)}<small class="secondary">${e(methodById(p.methodId).account)}</small></td><td class="numeric">${money(p.amount)}</td><td><button type="button" class="text-button" data-pos-pay-remove="${i}">×</button></td></tr>`).join('');
  return `<div class="two-column">
      <section class="panel"><div class="panel-head"><h2>Catalogue</h2><div class="related"><span class="badge">${catalogue.length} items</span></div></div>
        <form class="filterbar" data-pos-search><label>Search / barcode<input type="search" name="q" value="${e(F.q)}" placeholder="Name, code or barcode"></label><label>Category<select name="category"><option value="">All</option>${[...new Set(activeItems().map((i) => i.group).filter(Boolean))].map((g) => `<option ${F.category === g ? 'selected' : ''}>${e(g)}</option>`).join('')}</select></label></form>
        <div class="table-scroll"><table><thead><tr><th>Item</th><th>Category</th><th class="numeric">Price</th><th class="numeric">Stock</th><th></th></tr></thead><tbody>${catalogue.map((i) => `<tr><td>${i.image ? `<img src="${e(i.image)}" alt="" width="28" height="28"> ` : ''}${e(i.name)}<small class="secondary">${e(i.code)} · ${e(i.barcode || 'no barcode')}</small></td><td>${e(i.group || '—')}</td><td class="numeric">${money(i.salePrice || 0)}</td><td class="numeric">${i.tracked ? availableAt(i.code, profile.warehouse) : 'N/A'}</td><td><button type="button" class="text-button" data-pos-quick="${e(i.code)}">Add</button></td></tr>`).join('') || '<tr><td colspan="5">No item matches.</td></tr>'}</tbody></table></div>
      </section>
      <section class="panel"><div class="panel-head"><h2>Cart</h2><div class="related"><span class="badge ${till ? 'good' : 'warn'}">${till ? 'Till open' : 'Open a till first'}</span></div></div>
        <form data-pos-context class="panel-body form-grid"><label>Profile<select name="profile">${POS_PROFILES.filter((p) => p.active).map((p) => `<option value="${e(p.code)}" ${p.code === CART.profile ? 'selected' : ''}>${e(p.name)}</option>`).join('')}</select></label><label>Till<select name="till">${TILLS.filter((t) => t.status === 'open' && t.profile === CART.profile).map((t) => `<option value="${e(t.id)}" ${t.id === CART.till ? 'selected' : ''}>${e(t.id)}</option>`).join('') || '<option value="">No open till</option>'}</select></label></form>
        <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th class="numeric">Qty</th><th class="numeric">Price</th><th class="numeric">Disc %</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Gross</th><th></th></tr></thead><tbody>${cartRows || '<tr><td colspan="8">Scan or add an item from the catalogue.</td></tr>'}</tbody></table></div>
        <div class="panel-body"><div class="record-summary"><div><small>Net</small>${money(totals.net)}</div><div><small>Tax</small>${money(totals.tax)}</div><div><small>Total</small>${money(gross)}</div><div><small>Paid</small>${money(paid)}</div><div><small>Change</small>${money(change)}</div></div></div>
        <form data-pos-payment class="panel-body form-grid"><label>Payment method<select name="method">${methods.map((m) => `<option value="${e(m.id)}">${e(m.name)} · ${e(m.account)}</option>`).join('')}</select></label><label>Amount<input name="amount" inputmode="decimal" value="${e(Math.max(gross - paid, 0).toFixed(2))}"></label><div class="related"><button class="button">Add payment</button></div></form>
        <div class="table-scroll"><table><thead><tr><th>Method</th><th class="numeric">Amount</th><th></th></tr></thead><tbody>${payRows || '<tr><td colspan="3">No payment captured.</td></tr>'}</tbody></table></div>
        <form data-pos-complete class="panel-body form-grid"><label>Receipt reference<input name="reference" value="POS-${POS_SALES.length + 1}"></label><div class="related"><button class="button primary" ${CART.lines.length && till && paid + 0.005 >= gross ? '' : 'disabled'}>Complete sale</button></div></form>
        ${(() => { const last = POS_SALES.at(-1); if (!last) return ''; return `<div class="panel-body"><div class="section-title">Last receipt · ${e(last.id)}</div><div class="record-summary"><div><small>Total</small>${money(last.gross)}</div><div><small>Paid</small>${money(last.paid)}</div><div><small>Change</small>${money(last.change)}</div><div><small>Tenders</small>${e(last.tenders.map((t) => t.methodName || t.method).join(' + '))}</div></div><div class="related"><button type="button" class="button" data-pos-receipt="${e(last.id)}">View receipt</button></div></div>`; })()}
        <div class="panel-body"><p class="form-note">One checkout transaction creates the invoice, receipt, tax and stock issue. Split payments are allowed; change is paid from a cash method. Prices and discounts follow the selected profile.</p></div>
      </section>
    </div>`;
}

function receiptView(id) {
  const sale = saleById(id); if (!sale) return '<section class="panel"><div class="panel-body"><p>Receipt not found.</p></div></section>';
  const returned = round2(POS_RETURNS.filter((r) => r.sale === id && r.status !== 'cancelled').reduce((n, r) => n + r.refund, 0));
  return `<section class="panel"><div class="panel-head"><h2>Receipt ${e(sale.id)}</h2><div class="related"><span class="badge">${e(sale.date)}</span><button class="button" data-pos-print>Print</button></div></div><div class="panel-body"><div class="record-summary"><div><small>Profile</small>${e(profileOf(sale.profile).name)}</div><div><small>Operator</small>${e(sale.operator)}</div><div><small>Customer</small>${e(sale.customer)}</div><div><small>Till</small>${e(sale.till)}</div></div></div><div class="table-scroll"><table><thead><tr><th>Item</th><th class="numeric">Qty</th><th class="numeric">Price</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Total</th></tr></thead><tbody>${sale.lines.map((l) => `<tr><td>${e(itemOf(l.item).name || l.item)}</td><td class="numeric">${l.qty}</td><td class="numeric">${money(l.price)}</td><td class="numeric">${money(saleNet(l))}</td><td class="numeric">${money(saleTax(l))}</td><td class="numeric">${money(saleNet(l) + saleTax(l))}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">Total</td><td class="numeric">${money(sale.net)}</td><td class="numeric">${money(sale.tax)}</td><td class="numeric"><strong>${money(sale.gross)}</strong></td></tr></tfoot></table></div><div class="panel-body"><div class="record-summary"><div><small>Paid</small>${money(sale.paid)}</div><div><small>Change</small>${money(sale.change)}</div><div><small>Returned</small>${money(returned)}</div><div><small>Remaining</small>${money(round2(sale.gross - returned))}</div>${sale.tenders.map((t) => `<div><small>${e(t.methodName || t.method)}</small>${money(t.amount)}</div>`).join('')}</div><p class="form-note">Returns are recorded against this receipt from the Returns tab. Re-print after a return to show the remaining balance.</p></div></section>`;
}

function transactionsPage() {
  const rows = POS_SALES.map((s) => ({type: 'Sale', id: s.id, date: s.date, profile: s.profile, operator: s.operator, net: s.net, tax: s.tax, gross: s.gross, tender: s.tenders.map((t) => t.methodName || t.method).join(' + '), status: s.status, related: s.paymentId || ''}))
    .concat(POS_RETURNS.map((r) => ({type: r.methodName === 'Customer credit' ? 'Return · credit' : 'Return · refund', id: r.id, date: r.date, profile: saleById(r.sale)?.profile || '', operator: 'A. Khan', net: -r.net, tax: -r.tax, gross: -r.refund, tender: r.methodName, status: r.status, related: r.sale + (r.refundId ? ' · ' + r.refundId : '')})))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  return `<section class="panel"><div class="panel-head"><h2>POS transactions</h2><div class="related"><span class="badge">${POS_SALES.length} sales</span><span class="badge">${POS_RETURNS.length} returns</span><span class="badge">Net ${money(round2(rows.reduce((n, r) => n + r.gross, 0)))}</span></div></div>
    <div class="table-scroll"><table><thead><tr><th>Type</th><th>Reference</th><th>Date</th><th>Profile</th><th>Operator</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Gross</th><th>Tender / refund</th><th>Status</th><th>Linked record</th></tr></thead><tbody>${rows.map((r) => `<tr class="row-link" ${r.type === 'Sale' ? `data-pos-receipt="${e(r.id)}"` : ''}><td>${e(r.type)}</td><td class="mono">${e(r.id)}</td><td>${e(r.date)}</td><td>${e(profileOf(r.profile).name || r.profile)}</td><td>${e(r.operator)}</td><td class="numeric">${money(r.net)}</td><td class="numeric">${money(r.tax)}</td><td class="numeric">${money(r.gross)}</td><td>${e(r.tender)}</td><td>${badge(r.status, r.status === 'completed' || r.status === 'refunded' ? 'good' : '')}</td><td class="mono">${e(r.related)}</td></tr>`).join('') || '<tr><td colspan="11">No POS transactions yet.</td></tr>'}</tbody></table></div>
    <div class="table-footer">One register covers sales and returns. Returns keep the original sale and refund document; they are not a second unrelated sale. Negative amounts are returns.</div></section>`;
}

function tillsPage() {
  return `<section class="panel"><div class="panel-head"><h2>Till sessions</h2><div class="related"><span class="badge">${TILLS.filter((t) => t.status === 'open').length} open</span></div></div>
    <div class="table-scroll"><table><thead><tr><th>Till</th><th>Profile</th><th>Opened</th><th>Closed</th><th class="numeric">Float</th><th class="numeric">Cash</th><th class="numeric">Card</th><th class="numeric">Counted</th><th class="numeric">Variance</th><th>Status</th></tr></thead><tbody>${TILLS.map((t) => `<tr><td class="mono">${e(t.id)}</td><td>${e(profileOf(t.profile).name)}</td><td>${e(t.opened)}</td><td>${e(t.closed || '—')}</td><td class="numeric">${money(t.openingFloat)}</td><td class="numeric">${money(t.cash)}</td><td class="numeric">${money(t.card)}</td><td class="numeric">${t.counted === null ? '—' : money(t.counted)}</td><td class="numeric">${money(t.variance)}</td><td>${badge(t.status, t.status === 'open' ? 'good' : '')}</td></tr>`).join('')}</tbody></table></div>
    <form data-pos-till class="panel-body form-grid">
      <label>Action<select name="action" class="inline-input"><option value="open">Open a till</option><option value="close">Close a till</option></select></label>
      <label>Profile<select name="profile" class="inline-input">${POS_PROFILES.map((p) => `<option value="${e(p.code)}">${e(p.name)}</option>`).join('')}</select></label>
      <label>Till ID<input name="id" value="TILL-2026-${String(TILLS.length + 1).padStart(3, '0')}"></label>
      <label>Opening float / counted cash<input name="amount" inputmode="decimal" value="0.00"></label>
      <div class="related"><button class="button primary">Save till</button></div>
    </form>
    <div class="panel-body"><p class="form-note">Closing a till records counted cash and variance. The difference remains visible and requires a supervisor reason in the backend.</p></div></section>`;
}

function tendersPage() {
  return `<section class="panel"><div class="panel-head"><h2>Payment methods</h2><div class="related"><span class="badge">${POS_METHODS.filter((m) => m.active).length} active</span><button class="button primary" data-pos-method-new>New payment method</button></div></div><div class="table-scroll"><table><thead><tr><th>Method</th><th>Name</th><th>Type</th><th>Cash &amp; bank account</th><th>Change</th><th>Status</th><th></th></tr></thead><tbody>${POS_METHODS.map((m) => `<tr><td class="mono">${e(m.id)}</td><td>${e(m.name)}</td><td>${e(m.type)}</td><td>${e(m.account)}<small class="secondary">${e(m.accountCode || '')}</small></td><td>${m.changeAllowed ? 'Allowed' : '—'}</td><td>${badge(m.active ? 'Active' : 'Inactive', m.active ? 'good' : '')}</td><td><button class="text-button" data-pos-method-edit="${e(m.id)}">Edit</button> <button class="text-button" data-pos-method-toggle="${e(m.id)}">${m.active ? 'Deactivate' : 'Activate'}</button></td></tr>`).join('')}</tbody></table></div>
    <div class="panel-body"><p class="form-note">Every method references an existing Cash &amp; Bank sub-account. Create or edit a method on its own page. Deactivation preserves historical settlements; it does not delete the account.</p></div></section>`;
}
function discountsPage() {
  return `<section class="panel"><div class="panel-head"><h2>Discount rules</h2><span class="badge">${POS_DISCOUNTS.filter((d) => d.active).length} active</span></div><div class="table-scroll"><table><thead><tr><th>Code</th><th>Rule</th><th class="numeric">Percent</th><th>Scope</th><th>Profiles</th><th>Effective</th><th>Override</th><th>Status</th></tr></thead><tbody>${POS_DISCOUNTS.map((d) => `<tr><td class="mono">${e(d.code)}</td><td>${e(d.name)}</td><td class="numeric">${d.percent}%</td><td>${e(d.scope === 'all' ? 'All items' : d.scope + ': ' + d.scopeValue)}</td><td>${e(d.profiles.join(', '))}</td><td>${e(d.from || '—')} to ${e(d.to || 'open')}</td><td>${d.requiresApproval ? 'Requires approval' : 'Within profile limit'}</td><td>${badge(d.active ? 'Active' : 'Inactive', d.active ? 'good' : '')}</td></tr>`).join('')}</tbody></table></div>
    <form data-pos-discount class="panel-body form-grid"><label>Code<input name="code" required maxlength="20"></label><label>Name<input name="name" required maxlength="40"></label><label>Percent<input name="percent" inputmode="decimal" value="0"></label><label>Maximum %<input name="maxPercent" inputmode="decimal" value="0"></label><label>Scope<select name="scope"><option value="all">All items</option><option value="category">Category</option><option value="item">Item</option></select></label><label>Category / item<input name="scopeValue" list="pos-discount-scope" placeholder="Packaging or ITM-PACK"></label><datalist id="pos-discount-scope">${[...new Set(activeItems().map((i) => i.group).filter(Boolean))].map((g) => `<option value="${e(g)}">`).join('')}${activeItems().map((i) => `<option value="${e(i.code)}">`).join('')}</datalist><label>Profile<select name="profiles">${POS_PROFILES.map((p) => `<option value="${e(p.code)}">${e(p.name)}</option>`).join('')}</select></label><label>From<input name="from" type="date" value="${today}"></label><label>To<input name="to" type="date" value=""></label><label>Approval<select name="requiresApproval"><option value="no">Within authorised limit</option><option value="yes">Requires supervisor approval</option></select></label><div class="related"><button class="button primary">Add rule</button></div></form>
    <div class="table-scroll"><table><thead><tr><th>Reference</th><th>Sale</th><th>Item</th><th class="numeric">Discount</th><th class="numeric">Value</th><th>Rule</th><th>Operator</th><th>Recorded</th></tr></thead><tbody>${POS_DISCOUNT_APPLICATIONS.map((o) => `<tr><td class="mono">${e(o.id)}</td><td class="mono">${e(o.sale)}</td><td>${e(itemOf(o.item).name || o.item)}</td><td class="numeric">${o.percent}%</td><td class="numeric">${money(o.amount)}</td><td>${e(o.rule)}</td><td>${e(o.operator)}</td><td>${e(o.date)}</td></tr>`).join('') || '<tr><td colspan="8">No discounts recorded.</td></tr>'}</tbody></table></div>
    <div class="panel-body"><p class="form-note">A line discount is valid only when an active rule matches the item, profile and date. A discount above the rule needs a profile with price-override permission and is recorded here for review.</p></div></section>`;
}
function returnsPage() {
  const sales = POS_SALES.filter((s) => s.status === 'completed');
  return `<section class="panel"><div class="panel-head"><h2>Returns</h2><span class="badge">${POS_RETURNS.length} returns</span></div>
    <div class="table-scroll"><table><thead><tr><th>Receipt</th><th>Profile</th><th class="numeric">Gross</th><th>Date</th></tr></thead><tbody>${sales.map((s) => `<tr><td class="mono">${e(s.id)}</td><td>${e(profileOf(s.profile).name)}</td><td class="numeric">${money(s.gross)}</td><td>${e(s.date)}</td></tr>`).join('') || '<tr><td colspan="4">Complete a sale before recording a return.</td></tr>'}</tbody></table></div>
    <form data-pos-return class="panel-body form-grid">
      <label>Sale<select name="sale" class="inline-input">${sales.map((s) => `<option value="${e(s.id)}">${e(s.id)} · ${money(s.gross)}</option>`).join('')}</select></label>
      <label>Original line<select name="line">${(sales[0]?.lines || []).map((l, i) => { const returned = POS_RETURNS.filter((r) => r.sale === sales[0].id && r.line === i).reduce((n, r) => n + r.qty, 0); return `<option value="${i + 1}" ${returned >= l.qty ? 'disabled' : ''}>${e(itemOf(l.item).name || l.item)} · sold ${l.qty} · available ${(l.qty - returned).toFixed(2)}</option>`; }).join('')}</select></label>
      <label>Quantity<input name="qty" inputmode="decimal" value="1"></label>
      <label>Refund method<select name="method"><option value="credit">Customer credit (no cash refund)</option>${POS_METHODS.filter((m) => m.active).map((m) => `<option value="${e(m.id)}">${e(m.name)} · ${e(m.account)}</option>`).join('')}</select></label>
      <label>Goods condition<select name="restock"><option value="yes">Sellable — return to stock</option><option value="no">Damaged / scrap — do not restock</option></select></label>
      <label>Reason<input name="reason" value="Customer return"></label>
      <div class="related"><button class="button primary">Refund and record return</button></div>
    </form>
    <div class="table-scroll"><table><thead><tr><th>Return</th><th>Sale</th><th>Date</th><th class="numeric">Qty</th><th class="numeric">Refund</th><th>Method</th><th>Stock</th><th>Till</th><th>Reason</th></tr></thead><tbody>${POS_RETURNS.map((r) => `<tr><td class="mono">${e(r.id)}</td><td class="mono">${e(r.sale)}</td><td>${e(r.date)}</td><td class="numeric">${r.qty}</td><td class="numeric">${money(r.refund)}</td><td>${e(r.methodName)}</td><td>${r.restocked ? 'Restocked' : 'Written off'}</td><td>${e(r.till || '—')}</td><td>${e(r.reason)}</td></tr>`).join('') || '<tr><td colspan="9">No returns recorded.</td></tr>'}</tbody></table></div></section>`;
}

function countsPage() {
  return `<section class="panel"><div class="panel-head"><h2>Cash counts</h2><span class="badge">${CASH_COUNTS.length} counts</span></div><div class="table-scroll"><table><thead><tr><th>Count</th><th>Till</th><th class="numeric">Expected</th><th class="numeric">Counted</th><th class="numeric">Variance</th><th>Reason</th></tr></thead><tbody>${CASH_COUNTS.map((c) => `<tr><td class="mono">${e(c.id)}</td><td class="mono">${e(c.till)}</td><td class="numeric">${money(c.expected)}</td><td class="numeric">${money(c.counted)}</td><td class="numeric">${money(c.counted - c.expected)}</td><td>${e(c.reason || '—')}</td></tr>`).join('') || '<tr><td colspan="6">No cash counts yet.</td></tr>'}</tbody></table></div>
    <form data-pos-count class="panel-body form-grid"><label>Till<select name="till" class="inline-input">${TILLS.map((t) => `<option value="${e(t.id)}">${e(t.id)} · ${e(profileOf(t.profile).name)}</option>`).join('')}</select></label><label>Counted cash<input name="counted" inputmode="decimal" value="0.00"></label><label>Reason / supervisor note<input name="reason" value=""></label><div class="related"><button class="button primary">Record count</button></div></form></section>`;
}

function profilesPage() {
  return `<section class="panel"><div class="panel-head"><h2>POS profiles</h2><div class="related"><span class="badge">${POS_PROFILES.length} profiles</span><button class="button primary" data-pos-profile-new>New profile</button></div></div><div class="table-scroll"><table><thead><tr><th>Code</th><th>Profile</th><th>Warehouse / location</th><th>Operators</th><th>Payment methods</th><th class="numeric">Discount limit</th><th>Returns</th><th>Status</th><th></th></tr></thead><tbody>${POS_PROFILES.map((p) => `<tr><td class="mono">${e(p.code)}</td><td>${e(p.name)}</td><td>${e(p.warehouse)} · ${e(p.location || '—')}</td><td>${e((p.users || []).join(', ') || '—')}</td><td>${e(p.methods.map((id) => methodById(id).name).join(', '))}</td><td class="numeric">${p.discountMax}%</td><td>${p.allowReturns ? 'Allowed' : 'Not allowed'}</td><td>${badge(p.active ? 'Active' : 'Inactive', p.active ? 'good' : '')}</td><td><button class="text-button" data-pos-profile-edit="${e(p.code)}">Edit</button></td></tr>`).join('')}</tbody></table></div>
    <div class="panel-body"><p class="form-note">Profiles bind one warehouse, one location and one permitted payment set. A checkout cannot mix another profile's stock or tender. Use <strong>New profile</strong> to create one on a dedicated page.</p></div></section>`;
}

export function editor(form, code) {
  if (form === 'method') {
    const m = code ? POS_METHODS.find((x) => x.id === code) : null;
    return `<section class="panel"><div class="panel-head"><h2>${m ? e(m.id + ' · ' + m.name) : 'New payment method'}</h2><span class="badge">${m ? 'Payment method' : 'Create'}</span></div><form data-pos-method class="panel-body form-grid"><input type="hidden" name="editing" value="${e(m ? m.id : '')}"><label>Name<input name="name" required maxlength="40" value="${e(m ? m.name : '')}"></label><label>Type<select name="type"><option value="cash" ${m && m.type === 'cash' ? 'selected' : ''}>Cash</option><option value="bank" ${m && m.type === 'bank' ? 'selected' : ''}>Bank / card</option></select></label><label>Cash &amp; bank sub-account<select name="accountCode">${CASH_BANK.map((c) => `<option value="${e(c.code)}" ${m && (m.accountCode === c.code || (!m.accountCode && m.account === c.name)) ? 'selected' : ''}>${e(c.name)} · ${e(c.control)}</option>`).join('')}</select></label><label>Change allowed<select name="change"><option value="yes" ${!m || m.changeAllowed ? 'selected' : ''}>Yes</option><option value="no" ${m && !m.changeAllowed ? 'selected' : ''}>No</option></select></label><div class="related"><button class="button primary">Save payment method</button><button type="button" class="button" data-pos-method-cancel>Cancel</button></div></form><div class="panel-body"><p class="form-note">Saving keeps this saved method open. The code is permanent and historical tenders keep their original cash or bank account.</p></div></section>`;
  }
  if (form === 'profile') {
    const p = code ? POS_PROFILES.find((x) => x.code === code) : null;
    return `<section class="panel"><div class="panel-head"><h2>${p ? e(p.code + ' · ' + p.name) : 'New profile'}</h2><span class="badge">${p ? 'POS profile' : 'Create'}</span></div><form data-pos-profile class="panel-body form-grid"><input type="hidden" name="editing" value="${e(p ? p.code : '')}"><label>Code<input name="code" required maxlength="20" value="${e(p ? p.code : '')}" ${p ? 'readonly' : ''}></label><label>Name<input name="name" required maxlength="40" value="${e(p ? p.name : '')}"></label><label>Warehouse<select name="warehouse">${WAREHOUSES.map((w) => `<option value="${e(w.code)}" ${p && p.warehouse === w.code ? 'selected' : ''}>${e(w.code)} · ${e(w.name)}</option>`).join('')}</select></label><label>Location<select name="location">${LOCATIONS.map((l) => `<option value="${e(l.code)}" ${p && p.location === l.code ? 'selected' : ''}>${e(l.code)} · ${e(l.name)}</option>`).join('')}</select></label><label>Operators<input name="users" value="${e(p ? (p.users || []).join(', ') : 'A. Khan')}" placeholder="Names, comma separated"></label><label>Discount limit %<input name="discountMax" inputmode="decimal" value="${e(p ? p.discountMax : 0)}"></label><label>Returns<select name="allowReturns"><option value="yes" ${!p || p.allowReturns ? 'selected' : ''}>Allowed</option><option value="no" ${p && !p.allowReturns ? 'selected' : ''}>Not allowed</option></select></label><label>Price override<select name="allowPriceOverride"><option value="no" ${!p || !p.allowPriceOverride ? 'selected' : ''}>Not allowed</option><option value="yes" ${p && p.allowPriceOverride ? 'selected' : ''}>Allowed</option></select></label><div class="wide"><div class="section-title">Payment methods</div><div class="form-grid">${POS_METHODS.map((m) => `<label class="check-inline"><input type="checkbox" name="methods" value="${e(m.id)}" ${(!p && m.active) || (p && p.methods.includes(m.id)) ? 'checked' : ''}> ${e(m.name)}</label>`).join('')}</div></div><div class="related"><button class="button primary">Save profile</button><button type="button" class="button" data-pos-profile-cancel>Cancel</button></div></form><div class="panel-body"><p class="form-note">Saving keeps this profile open. A profile without at least one payment method cannot complete a sale.</p></div></section>`;
  }
  return `<section class="panel"><div class="panel-body"><p>Choose a POS form.</p></div></section>`;
}
export function view(tab = 'dashboard', code = '') {
  if (tab === 'checkout') return checkout();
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
  const profile = profileOf(CART.profile);
  if (!(qty > 0)) { notify('Quantity must be greater than zero.'); return false; }
  if ((Number(discount) || 0) < 0 || (Number(discount) || 0) > profile.discountMax) { notify(`Discount must be between 0 and ${profile.discountMax}% for this profile.`); return false; }
  if ((Number(discount) || 0) > 0 && !discountRuleFor(item, CART.profile, Number(discount)) && !profile.allowPriceOverride) { notify('No active discount rule authorises that percentage for this item and profile.'); return false; }
  const existing = CART.lines.find((l) => l.item === itemCode);
  const nextQty = (existing?.qty || 0) + qty;
  if (item.tracked && nextQty > availableAt(item.code, profile.warehouse) + 0.005) { notify(`Only ${availableAt(item.code, profile.warehouse)} of ${item.name} is at this counter.`); return false; }
  if (existing) { existing.qty = nextQty; existing.price = Number(price) || existing.price; existing.discount = Number(discount) || existing.discount; }
  else CART.lines.push({item: item.code, qty, price: Number(price) || item.salePrice || 0, discount: Number(discount) || 0, tax: taxRate(item.code)});
  notify(`${item.name} added to the cart.`); render(); return true;
}

export function bind(render, notify, navigate, posSale, posReturn, posAbort) {
  document.querySelectorAll('[data-pos-tab]').forEach((b) => b.addEventListener('click', () => navigate({module: 'pos', tab: b.dataset.posTab})));
  document.querySelector('[data-pos-search]')?.addEventListener('input', (ev) => { const f = ev.target.form; const v = Object.fromEntries(new FormData(f)); F.q = v.q || ''; F.category = v.category || ''; const caret = ev.target.selectionStart; render(); const again = document.querySelector('[data-pos-search] [name=q]'); if (again) { again.focus(); again.setSelectionRange(caret, caret); } });
  document.querySelector('[data-pos-search]')?.addEventListener('submit', (ev) => { ev.preventDefault(); const v = Object.fromEntries(new FormData(ev.target)); const term = String(v.q || '').trim().toLowerCase(); const exact = activeItems().find((i) => i.barcode && i.barcode.toLowerCase() === term) || activeItems().find((i) => i.code.toLowerCase() === term); if (exact) { addCartItem(exact.code, 1, Number(exact.salePrice) || 0, 0, notify, render); F.q = ''; render(); const again = document.querySelector('[data-pos-search] [name=q]'); if (again) again.focus(); } });
  document.querySelector('[data-pos-search] [name="category"]')?.addEventListener('change', (ev) => { const v = Object.fromEntries(new FormData(ev.target.form)); F.q = v.q || ''; F.category = v.category || ''; render(); });
  document.querySelector('[data-pos-context]')?.addEventListener('change', (ev) => { const v = Object.fromEntries(new FormData(ev.target.form)); if (v.profile !== CART.profile) { CART.profile = v.profile; CART.lines = []; CART.payments = []; const t = TILLS.find((x) => x.status === 'open' && x.profile === CART.profile); CART.till = t?.id || ''; notify('Profile changed; cart and tender cleared to prevent mixing stock or payment methods.'); render(); } else if (v.till) { CART.till = v.till; render(); } });
  document.querySelectorAll('[data-pos-quick]').forEach((b) => b.addEventListener('click', () => {
    const item = itemOf(b.dataset.posQuick); if (!item.code) return;
    addCartItem(item.code, 1, Number(item.salePrice) || 0, 0, notify, render);
  }));
  document.querySelectorAll('[data-pos-qty]').forEach((input) => input.addEventListener('change', () => { const i = Number(input.dataset.posQty); const q = Number(input.value); if (!(q > 0)) { notify('Quantity must be greater than zero.'); render(); return; } CART.lines[i].qty = q; render(); }));
  document.querySelectorAll('[data-pos-price]').forEach((input) => input.addEventListener('change', () => { const i = Number(input.dataset.posPrice); const p = Number(input.value); if (!(p >= 0)) { notify('Price cannot be negative.'); render(); return; } CART.lines[i].price = p; render(); }));
  document.querySelectorAll('[data-pos-discount]').forEach((input) => input.addEventListener('change', () => { const i = Number(input.dataset.posDiscount); const d = Number(input.value) || 0; const profile = profileOf(CART.profile); if (d < 0 || d > profile.discountMax) { notify(`Discount must be between 0 and ${profile.discountMax}% for this profile.`); render(); return; } if (d > 0 && !discountRuleFor(itemOf(CART.lines[i].item), CART.profile, d) && !profile.allowPriceOverride) { notify('No active discount rule authorises that percentage for this item and profile.'); render(); return; } CART.lines[i].discount = d; render(); }));
  document.querySelectorAll('[data-pos-remove]').forEach((b) => b.addEventListener('click', () => { CART.lines.splice(Number(b.dataset.posRemove), 1); render(); }));
  document.querySelector('[data-pos-payment]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f));
    const method = POS_METHODS.find((m) => m.id === v.method && m.active);
    if (!method || !profileOf(CART.profile).methods.includes(method.id)) { notify('Choose a payment method enabled for this profile.'); return; }
    const amount = Number(v.amount) || 0; if (!(amount > 0)) { notify('Payment amount must be greater than zero.'); return; }
    CART.payments.push({methodId: method.id, amount});
    render();
  });
  document.querySelectorAll('[data-pos-pay-remove]').forEach((b) => b.addEventListener('click', () => { CART.payments.splice(Number(b.dataset.posPayRemove), 1); render(); }));
  const complete = document.querySelector('[data-pos-complete]');
  complete?.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!complete.reportValidity()) return;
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
    const lines = CART.lines.map((l) => ({item: l.item, account: itemOf(l.item).income || '402001', qty: String(l.qty), price: String(l.price), discountType: l.discount ? 'customPct' : '', discountValue: l.discount ? String(l.discount) : '', tax: String(l.tax)}));
    const tenders = CART.payments.map((p) => { const m = POS_METHODS.find((x) => x.id === p.methodId); return {method: m.type, methodId: m.id, methodName: m.name, amount: p.amount, account: m.account, accountCode: m.accountCode, changeAllowed: !!m.changeAllowed}; });
    let sale;
    try {
      sale = runTransaction(() => {
        const saleResult = posSale({party: 'Walk-in customer', date: today, lines, tenders, profile: CART.profile, reference: v.reference, location: profileOf(CART.profile).location || 'HQ'});
        for (const l of CART.lines) {
          const item = itemOf(l.item); if (!item.tracked) continue;
          if (batchPolicyOf(l.item) !== 'none') { for (const pick of allocateBatches(l.item, warehouse, l.qty)) STOCK_MOVES.push({id: 'MV-POS-' + String(STOCK_MOVES.length + 1), date: today, type: 'issue', item: l.item, warehouse, qty: -pick.qty, unitCost: pick.unitCost, value: round2(-pick.unitCost * pick.qty), source: 'POS sale', reference: saleResult.id, invoice: saleResult.id, project: '', location: warehouse, reason: '', batch: pick.batch, cogsAccount: itemAccountFor('cogs', item), inventoryAccount: itemAccountFor('inventory', item)}); }
          else { const cost = averageCost(l.item); STOCK_MOVES.push({id: 'MV-POS-' + String(STOCK_MOVES.length + 1), date: today, type: 'issue', item: l.item, warehouse, qty: -l.qty, unitCost: cost, value: round2(-cost * l.qty), source: 'POS sale', reference: saleResult.id, invoice: saleResult.id, project: '', location: warehouse, reason: '', batch: '', cogsAccount: itemAccountFor('cogs', item), inventoryAccount: itemAccountFor('inventory', item)}); }
        }
        const change = round2(Math.max(paid - gross, 0));
        const completed = {id: saleResult.id, date: today, profile: CART.profile, till: CART.till, operator: (profileOf(CART.profile).users || [])[0] || 'A. Khan', customer: 'Walk-in customer', lines: CART.lines.slice(), net: t.net, tax: t.tax, gross, tenders, paid, change, status: 'completed', reference: v.reference || '', paymentId: saleResult.paymentId};
        POS_SALES.push(completed);
        CART.lines.filter((l) => Number(l.discount) > 0).forEach((l, i) => { const rule = discountRuleFor(itemOf(l.item), CART.profile, Number(l.discount)); POS_DISCOUNT_APPLICATIONS.push({id: 'DAP-' + String(POS_DISCOUNT_APPLICATIONS.length + 1).padStart(3, '0'), sale: completed.id, line: i + 1, item: l.item, percent: l.discount, rule: rule ? rule.code : 'Manual override', amount: round2((Number(l.qty) || 0) * (Number(l.price) || 0) * Number(l.discount) / 100), operator: 'A. Khan', date: today}); if (!rule) POS_DISCOUNT_OVERRIDES.push({id: 'DOV-' + String(POS_DISCOUNT_OVERRIDES.length + 1).padStart(3, '0'), sale: completed.id, item: l.item, percent: l.discount, reason: profileOf(CART.profile).allowPriceOverride ? 'Profile price-override permission' : 'Manual override', operator: 'A. Khan', date: today}); });
        const cashPaid = round2(CART.payments.reduce((n, p) => n + (POS_METHODS.find((m) => m.id === p.methodId)?.type === 'cash' ? p.amount : 0), 0));
        till.cash = round2(till.cash + Math.max(cashPaid - change, 0));
        till.card = round2(till.card + (paid - cashPaid));
        return completed;
      }, 'pos-sale');
    } catch (error) { notify(`Sale was not completed: ${error.message}`); return; }
    CART.lines = []; CART.payments = [];
    notify(`Sale ${sale.id} completed. Change ${money(sale.change)}.`);
    navigate({module: 'pos', tab: 'checkout'});
  });
  const till = document.querySelector('[data-pos-till]');
  till?.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!till.reportValidity()) return; const v = Object.fromEntries(new FormData(till));
    if (v.action === 'open') {
      if (!String(v.id || '').trim()) { notify('Enter a session id.'); return; }
      if (TILLS.some((t) => t.id === v.id)) { notify('That session id has already been used; choose a new id.'); return; }
      if (!POS_PROFILES.some((p) => p.code === v.profile && p.active)) { notify('Choose an active POS profile.'); return; }
      TILLS.push({id: v.id, profile: v.profile, opened: `${today} 09:00`, closed: '', openingFloat: Number(v.amount) || 0, cash: 0, card: 0, status: 'open', counted: null, variance: 0}); notify('Till opened.');
    } else {
      const row = TILLS.find((t) => t.id === v.id && t.status === 'open'); if (!row) { notify('Choose an open till.'); return; }
      row.status = 'closed'; row.closed = `${today} 18:00`; row.counted = Number(v.amount) || 0; row.variance = round2(row.counted - (row.openingFloat + row.cash)); notify(`Till closed. Variance ${money(row.variance)}.`);
    }
    render();
  });
  document.querySelectorAll('[data-pos-receipt]').forEach((b) => b.addEventListener('click', () => { navigate({module: 'pos', tab: 'receipt', code: b.dataset.posReceipt}); }));
  document.querySelector('[data-pos-print]')?.addEventListener('click', () => window.print());
  const ret = document.querySelector('[data-pos-return]');
  ret?.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!ret.reportValidity()) return; const v = Object.fromEntries(new FormData(ret));
    const sale = saleById(v.sale); if (!sale) { notify('Choose a completed sale.'); return; }
    if (!profileOf(sale.profile).allowReturns) { notify('Returns are not enabled for this profile.'); return; }
    const index = Number(v.line) - 1, l = sale.lines[index]; if (!l) { notify('Choose a valid sale line.'); return; }
    const already = POS_RETURNS.filter((r) => r.sale === sale.id && r.line === index).reduce((n, r) => n + r.qty, 0); const qty = Number(v.qty) || 0;
    if (qty <= 0 || qty + already > l.qty + 0.005) { notify(`Return quantity must be between 0.01 and ${(l.qty - already).toFixed(2)}.`); return; }
    const restock = v.restock !== 'no';
    const method = v.method === 'credit' ? null : POS_METHODS.find((m) => m.id === v.method && m.active);
    if (v.method !== 'credit' && !method) { notify('Choose the refund method.'); return; }
    const net = round2(saleNet(l) * qty / l.qty), tax = round2(saleTax(l) * qty / l.qty), refund = round2(net + tax);
    const cashTill = method && method.type === 'cash' ? TILLS.find((t) => t.id === sale.till && t.status === 'open') : null;
    if (method && method.type === 'cash' && !cashTill) { notify('The original sale till is closed. Reopen it, refund through the bank, or credit the customer; a different till is not used automatically.'); return; }
    const item = itemOf(l.item);
    let unitCost = averageCost(l.item);
    if (item.tracked) {
      const sold = STOCK_MOVES.filter((m) => m.invoice === sale.id && m.item === l.item && Number(m.qty) < 0);
      const soldQty = sold.reduce((n, m) => n + Math.abs(Number(m.qty) || 0), 0);
      const soldValue = sold.reduce((n, m) => n + Math.abs(Number(m.value) || 0), 0);
      if (soldQty > 0) unitCost = round2(soldValue / soldQty);
    }
    const cost = item.tracked ? round2(unitCost * qty) : 0;
    let result;
    try {
      result = runTransaction(() => {
        const created = posReturn({invoiceId: sale.id, date: today, lines: [{item: l.item, account: l.account, qty: l.qty, returnQty: qty, price: l.price, tax: l.tax, discount: l.discount}], reason: v.reason, refund: method ? {method: method.type, methodId: method.id, methodName: method.name, account: method.account, accountCode: method.accountCode, amount: refund} : null, till: sale.till, warehouse: profileOf(sale.profile).warehouse, restock, cost});
        if (item.tracked && restock) {
          if (batchPolicyOf(l.item) !== 'none') { ensureOpeningBatches(l.item); const batch = addBatch({item: l.item, warehouse: profileOf(sale.profile).warehouse, qty, unitCost, source: 'POS return', reference: created.id, received: today}).id; STOCK_MOVES.push({id: 'MV-POS-' + String(STOCK_MOVES.length + 1), date: today, type: 'receipt', item: l.item, warehouse: profileOf(sale.profile).warehouse, qty, unitCost, value: round2(unitCost * qty), source: 'POS return', reference: created.id, invoice: sale.id, project: '', location: '', reason: v.reason, batch, cogsAccount: itemAccountFor('cogs', item), inventoryAccount: itemAccountFor('inventory', item)}); }
          else STOCK_MOVES.push({id: 'MV-POS-' + String(STOCK_MOVES.length + 1), date: today, type: 'receipt', item: l.item, warehouse: profileOf(sale.profile).warehouse, qty, unitCost, value: round2(unitCost * qty), source: 'POS return', reference: created.id, invoice: sale.id, project: '', location: '', reason: v.reason, batch: '', cogsAccount: itemAccountFor('cogs', item), inventoryAccount: itemAccountFor('inventory', item)});
        }
        if (cashTill) cashTill.cash = round2(cashTill.cash - refund);
        POS_RETURNS.push({id: created.id, sale: sale.id, line: index, date: today, qty, net, tax, refund, reason: v.reason, methodId: method ? method.id : 'credit', methodName: method ? method.name : 'Customer credit', refundId: created.refundId || '', till: cashTill ? cashTill.id : '', restocked: restock, cost, status: method ? 'refunded' : 'credited'});
        return created;
      }, 'pos-return');
    } catch (error) { notify(`Return was not completed: ${error.message}`); return; }
    notify(`Return ${result.id}: ${money(refund)} ${method ? `refunded via ${method.name}` : 'credited to the customer'}; ${restock ? 'stock received' : 'not restocked'}.`);
    render();
  });
  document.querySelector('[data-pos-discount]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f));
    const percent = Number(v.percent) || 0, maxPercent = Number(v.maxPercent) || percent;
    if (!(percent > 0) || percent > 100 || maxPercent < percent) { notify('Enter a discount between 0 and 100%; the maximum cannot be below the rule percentage.'); return; }
    if (POS_DISCOUNTS.some((d) => d.code === v.code)) { notify('That discount code already exists.'); return; }
    POS_DISCOUNTS.push({code: v.code, name: v.name, percent, maxPercent, scope: v.scope || 'all', scopeValue: v.scopeValue || '', profiles: [v.profiles].filter(Boolean), requiresApproval: v.requiresApproval === 'yes', active: true, from: v.from || today, to: v.to || ''});
    notify('Discount rule added.'); render();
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
    const editing = v.editing || ''; const account = CASH_BANK.find((c) => c.code === v.accountCode); if (!account) { notify('Choose a cash or bank sub-account.'); return; } const record = {name: v.name, type: v.type, accountCode: account.code, account: account.name, changeAllowed: v.change === 'yes', active: true};
    if (editing) { const m = POS_METHODS.find((x) => x.id === editing); if (m) Object.assign(m, record); notify('Payment method updated.'); }
    else { if (POS_METHODS.some((m) => m.accountCode === account.code && m.name.toLowerCase() === v.name.toLowerCase())) { notify('That payment method already exists for this account.'); return; } POS_METHODS.push({id: 'PM-' + String(POS_METHODS.length + 1).padStart(3, '0'), ...record}); notify('Payment method added.'); }
    navigate({module: 'pos', tab: 'tenders', mode: 'editor', form: 'method', code: editing || POS_METHODS[POS_METHODS.length - 1].id});
  });
  document.querySelectorAll('[data-pos-profile-new]').forEach((b) => b.addEventListener('click', () => navigate({module: 'pos', tab: 'profiles', mode: 'editor', form: 'profile', code: ''})));
  document.querySelectorAll('[data-pos-profile-edit]').forEach((b) => b.addEventListener('click', () => navigate({module: 'pos', tab: 'profiles', mode: 'editor', form: 'profile', code: b.dataset.posProfileEdit})));
  document.querySelector('[data-pos-profile]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f)); const methods = [...f.querySelectorAll('input[name="methods"]:checked')].map((b) => b.value);
    if (!methods.length) { notify('Choose at least one payment method.'); return; }
    const editing = v.editing || ''; const record = {code: v.code, name: v.name, warehouse: v.warehouse, location: v.location || '', users: String(v.users || '').split(',').map((x) => x.trim()).filter(Boolean), methods, discountMax: Number(v.discountMax) || 0, allowReturns: v.allowReturns === 'yes', allowPriceOverride: v.allowPriceOverride === 'yes', active: true};
    if (editing) { const p = POS_PROFILES.find((x) => x.code === editing); if (p) Object.assign(p, record); notify('POS profile updated.'); }
    else { if (POS_PROFILES.some((p) => p.code === v.code)) { notify('That profile code already exists.'); return; } POS_PROFILES.push(record); notify('POS profile added.'); }
    navigate({module: 'pos', tab: 'profiles', mode: 'editor', form: 'profile', code: editing || v.code});
  });
}
