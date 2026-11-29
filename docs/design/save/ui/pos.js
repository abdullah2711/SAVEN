// Point of sale: profiles, tills, checkout, tenders, discounts, returns and
// cash counts. Session fixture; every completed sale creates a session invoice
// and posts stock through the shared movement ledger.
import {escape as e} from './model.js';
import {ITEMS, TAX_RULES, PARTIES} from './accounting-model.js';
import {WAREHOUSES, STOCK_MOVES, stockBalances, stockOf, averageCost, addBatch, allocateBatches, batchPolicyOf, ensureOpeningBatches, openBatches} from './ops-model.js';
import {postingProblem} from './periods.js';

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

export const POS_PROFILES = [
  {code: 'POS-01', name: 'Counter 01', warehouse: 'WH-OUT', cashAccount: 'Cash — counter 01', cardAccount: 'Card settlement', active: true},
  {code: 'POS-02', name: 'Counter 02', warehouse: 'WH-OUT', cashAccount: 'Cash — counter 02', cardAccount: 'Card settlement', active: true},
];
export const TILLS = [
  {id: 'TILL-2026-001', profile: 'POS-01', opened: '2026-11-30 09:00', closed: '', openingFloat: 5000, cash: 0, card: 0, status: 'open', counted: null, variance: 0},
];
export const POS_SALES = [];
export const POS_RETURNS = [];
export const CASH_COUNTS = [];
export const POS_DISCOUNTS = [
  {code: 'DISC-STAFF', name: 'Staff discount', percent: 10, scope: 'All items', active: true},
  {code: 'DISC-PROMO', name: 'Counter promotion', percent: 5, scope: 'Packaging', active: true},
];

const CART = {profile: 'POS-01', till: 'TILL-2026-001', lines: [], tender: 'cash', tendered: ''};
const F = {q: '', sale: '', line: '0', qty: '1', reason: 'Customer return'};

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

function checkout() {
  const profile = profileOf(CART.profile);
  const till = activeTill();
  const totals = saleTotals(CART.lines);
  const gross = round2(totals.net + totals.tax);
  const tendered = Number(CART.tendered) || 0;
  const change = round2(Math.max(tendered - gross, 0));
  const rows = CART.lines.map((l, i) => `<tr><td class="mono">${e(l.item)} · ${e(itemOf(l.item).name || '')}</td><td class="numeric">${l.qty}</td><td class="numeric">${money(l.price)}</td><td class="numeric">${l.discount}%</td><td class="numeric">${money(saleNet(l))}</td><td class="numeric">${money(saleTax(l))}</td><td class="numeric">${money(saleNet(l) + saleTax(l))}</td><td><button type="button" class="text-button" data-pos-remove="${i}">Remove</button></td></tr>`).join('');
  return `<div class="two-column">
      <section class="panel"><div class="panel-head"><h2>Checkout</h2><div class="related"><span class="badge ${till ? 'good' : 'warn'}">${till ? 'Till open' : 'Open a till first'}</span><button class="text-button" data-pos-tab="tills">Tills ↗</button></div></div>
        <form data-pos-add class="panel-body form-grid">
          <label>Profile<select name="profile" class="inline-input">${POS_PROFILES.filter((p) => p.active).map((p) => `<option value="${e(p.code)}" ${p.code === CART.profile ? 'selected' : ''}>${e(p.name)} · ${e(p.warehouse)}</option>`).join('')}</select></label>
          <label>Till<select name="till" class="inline-input">${TILLS.filter((t) => t.status === 'open').map((t) => `<option value="${e(t.id)}" ${t.id === CART.till ? 'selected' : ''}>${e(t.id)} · ${e(profileOf(t.profile).name)}</option>`).join('') || '<option value="">No open till</option>'}</select></label>
          <label>Item<select name="item" class="inline-input" required>${activeItems().map((i) => `<option value="${e(i.code)}">${e(i.code)} · ${e(i.name)} · ${money(i.salePrice || 0)}</option>`).join('')}</select></label>
          <label>Quantity<input name="qty" inputmode="decimal" value="1" required></label>
          <label>Discount %<input name="discount" inputmode="decimal" value="0"></label>
          <label>Unit price<input name="price" inputmode="decimal" value="${e(itemOf(activeItems()[0]?.code || '').salePrice || 0)}"></label>
          <div class="related"><button class="button primary">Add to cart</button></div>
        </form>
        <div class="table-scroll"><table class="invoice-lines"><thead><tr><th>Item</th><th class="numeric">Qty</th><th class="numeric">Price</th><th class="numeric">Disc</th><th class="numeric">Net</th><th class="numeric">Tax</th><th class="numeric">Gross</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="8">Cart is empty. Add an item to start.</td></tr>'}</tbody></table></div>
        <div class="panel-body"><div class="record-summary"><div><small>Net</small>${money(totals.net)}</div><div><small>Tax</small>${money(totals.tax)}</div><div><small>Total</small>${money(gross)}</div><div><small>Change</small>${money(change)}</div></div></div>
      </section>
      <section class="panel"><div class="panel-head"><h2>Tender</h2><span class="badge">${e(profile.cashAccount)}</span></div>
        <form data-pos-complete class="panel-body form-grid">
          <label>Tender<select name="tender" class="inline-input"><option value="cash" ${CART.tender === 'cash' ? 'selected' : ''}>Cash</option><option value="card" ${CART.tender === 'card' ? 'selected' : ''}>Card</option></select></label>
          <label>Amount tendered<input name="tendered" inputmode="decimal" value="${e(CART.tendered)}" required></label>
          <label>Receipt reference<input name="reference" value="POS-${POS_SALES.length + 1}"></label>
          <div class="related"><button class="button primary" ${CART.lines.length && till ? '' : 'disabled'}>Complete sale</button></div>
        </form>
        <div class="panel-body"><p class="form-note">The sale creates a posted session invoice and a receipt. Stock is issued from the profile warehouse; batch items use FIFO. A sale cannot complete without full tender or without stock.</p></div>
      </section>
    </div>`;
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
  const methods = [['Cash', 'cash', CASH()], ['Card', 'card', 0]];
  return `<section class="panel"><div class="panel-head"><h2>Tender methods</h2><span class="badge">${POS_SALES.length} sales</span></div><div class="table-scroll"><table><thead><tr><th>Method</th><th>Account</th><th class="numeric">Sales</th><th class="numeric">Amount</th><th>Status</th></tr></thead><tbody>${methods.map(([name, key, account]) => { const total = round2(POS_SALES.reduce((n, s) => n + s.tenders.filter((t) => t.method === key).reduce((m, t) => m + t.amount, 0), 0)); return `<tr><td>${name}</td><td class="mono">${e(account || 'Card settlement')}</td><td class="numeric">${POS_SALES.filter((s) => s.tenders.some((t) => t.method === key)).length}</td><td class="numeric">${money(total)}</td><td>${badge('Active', 'good')}</td></tr>`; }).join('')}</tbody></table></div></section>`;
}
function CASH() { return 'Cash — counter 01'; }

function discountsPage() {
  return `<section class="panel"><div class="panel-head"><h2>Discount rules</h2><span class="badge">${POS_DISCOUNTS.length} rules</span></div><div class="table-scroll"><table><thead><tr><th>Code</th><th>Name</th><th class="numeric">Percent</th><th>Scope</th><th>Status</th></tr></thead><tbody>${POS_DISCOUNTS.map((d) => `<tr><td class="mono">${e(d.code)}</td><td>${e(d.name)}</td><td class="numeric">${d.percent}%</td><td>${e(d.scope)}</td><td>${badge(d.active ? 'Active' : 'Inactive', d.active ? 'good' : '')}</td></tr>`).join('')}</tbody></table></div>
    <form data-pos-discount class="panel-body form-grid"><label>Code<input name="code" required></label><label>Name<input name="name" required></label><label>Percent<input name="percent" inputmode="decimal" value="0"></label><label>Scope<input name="scope" value="All items"></label><div class="related"><button class="button primary">Add rule</button></div></form></section>`;
}

function returnsPage() {
  const sales = POS_SALES.filter((s) => s.status === 'completed');
  return `<section class="panel"><div class="panel-head"><h2>Returns</h2><span class="badge">${POS_RETURNS.length} returns</span></div>
    <div class="table-scroll"><table><thead><tr><th>Receipt</th><th>Profile</th><th class="numeric">Gross</th><th>Date</th></tr></thead><tbody>${sales.map((s) => `<tr><td class="mono">${e(s.id)}</td><td>${e(profileOf(s.profile).name)}</td><td class="numeric">${money(s.gross)}</td><td>${e(s.date)}</td></tr>`).join('') || '<tr><td colspan="4">Complete a sale before recording a return.</td></tr>'}</tbody></table></div>
    <form data-pos-return class="panel-body form-grid">
      <label>Sale<select name="sale" class="inline-input">${sales.map((s) => `<option value="${e(s.id)}">${e(s.id)} · ${money(s.gross)}</option>`).join('')}</select></label>
      <label>Line number<input name="line" inputmode="numeric" value="1"></label>
      <label>Quantity<input name="qty" inputmode="decimal" value="1"></label>
      <label>Reason<input name="reason" value="Customer return"></label>
      <div class="related"><button class="button primary">Refund and receive stock</button></div>
    </form>
    <div class="table-scroll"><table><thead><tr><th>Return</th><th>Sale</th><th>Date</th><th class="numeric">Qty</th><th class="numeric">Refund</th><th>Reason</th></tr></thead><tbody>${POS_RETURNS.map((r) => `<tr><td class="mono">${e(r.id)}</td><td class="mono">${e(r.sale)}</td><td>${e(r.date)}</td><td class="numeric">${r.qty}</td><td class="numeric">${money(r.refund)}</td><td>${e(r.reason)}</td></tr>`).join('') || '<tr><td colspan="6">No returns recorded.</td></tr>'}</tbody></table></div></section>`;
}

function countsPage() {
  return `<section class="panel"><div class="panel-head"><h2>Cash counts</h2><span class="badge">${CASH_COUNTS.length} counts</span></div><div class="table-scroll"><table><thead><tr><th>Count</th><th>Till</th><th class="numeric">Expected</th><th class="numeric">Counted</th><th class="numeric">Variance</th><th>Reason</th></tr></thead><tbody>${CASH_COUNTS.map((c) => `<tr><td class="mono">${e(c.id)}</td><td class="mono">${e(c.till)}</td><td class="numeric">${money(c.expected)}</td><td class="numeric">${money(c.counted)}</td><td class="numeric">${money(c.counted - c.expected)}</td><td>${e(c.reason || '—')}</td></tr>`).join('') || '<tr><td colspan="6">No cash counts yet.</td></tr>'}</tbody></table></div>
    <form data-pos-count class="panel-body form-grid"><label>Till<select name="till" class="inline-input">${TILLS.map((t) => `<option value="${e(t.id)}">${e(t.id)} · ${e(profileOf(t.profile).name)}</option>`).join('')}</select></label><label>Counted cash<input name="counted" inputmode="decimal" value="0.00"></label><label>Reason / supervisor note<input name="reason" value=""></label><div class="related"><button class="button primary">Record count</button></div></form></section>`;
}

function profilesPage() {
  return `<section class="panel"><div class="panel-head"><h2>Till profiles</h2><span class="badge">${POS_PROFILES.length} profiles</span></div><div class="table-scroll"><table><thead><tr><th>Code</th><th>Profile</th><th>Warehouse</th><th>Cash account</th><th>Card account</th><th>Status</th></tr></thead><tbody>${POS_PROFILES.map((p) => `<tr><td class="mono">${e(p.code)}</td><td>${e(p.name)}</td><td>${e(p.warehouse)}</td><td>${e(p.cashAccount)}</td><td>${e(p.cardAccount)}</td><td>${badge(p.active ? 'Active' : 'Inactive', p.active ? 'good' : '')}</td></tr>`).join('')}</tbody></table></div>
    <form data-pos-profile class="panel-body form-grid"><label>Code<input name="code" required></label><label>Name<input name="name" required></label><label>Warehouse<select name="warehouse" class="inline-input">${WAREHOUSES.map((w) => `<option value="${e(w.code)}">${e(w.code)} · ${e(w.name)}</option>`).join('')}</select></label><label>Cash account<input name="cashAccount" value="Cash — counter"></label><div class="related"><button class="button primary">Add profile</button></div></form></section>`;
}

export function view(tab = 'dashboard') {
  if (tab === 'checkout') return checkout();
  if (tab === 'tills') return tillsPage();
  if (tab === 'tenders') return tendersPage();
  if (tab === 'discounts') return discountsPage();
  if (tab === 'returns') return returnsPage();
  if (tab === 'counts') return countsPage();
  if (tab === 'profiles') return profilesPage();
  return dashboard();
}

export function bind(render, notify, navigate, posSale) {
  document.querySelectorAll('[data-pos-tab]').forEach((b) => b.addEventListener('click', () => navigate({module: 'pos', tab: b.dataset.posTab})));
  const add = document.querySelector('[data-pos-add]');
  add?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!add.reportValidity()) return;
    const v = Object.fromEntries(new FormData(add));
    const item = itemOf(v.item);
    const qty = Number(v.qty) || 0;
    if (!item.code || qty <= 0) { notify('Choose a valid item and a quantity greater than zero.'); return; }
    if (item.tracked && qty > availableAt(item.code, profileOf(v.profile).warehouse) + 0.005) { notify(`Only ${availableAt(item.code, profileOf(v.profile).warehouse)} of ${item.name} is at this counter.`); return; }
    CART.profile = v.profile;
    CART.till = v.till || CART.till;
    CART.lines.push({item: item.code, qty, price: Number(v.price) || item.salePrice || 0, discount: Number(v.discount) || 0, tax: taxRate(item.code)});
    CART.tendered = '';
    notify(`${item.name} added to the cart.`);
    render();
  });
  document.querySelectorAll('[data-pos-remove]').forEach((b) => b.addEventListener('click', () => { CART.lines.splice(Number(b.dataset.posRemove), 1); render(); }));
  add?.querySelector('[name="item"]')?.addEventListener('change', (ev) => { const price = add.querySelector('[name="price"]'); if (price) price.value = String(itemOf(ev.target.value).salePrice || 0); });
  const complete = document.querySelector('[data-pos-complete]');
  complete?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!complete.reportValidity()) return;
    if (!CART.lines.length) { notify('The cart is empty.'); return; }
    const till = activeTill();
    if (!till) { notify('Open a till before completing a sale.'); return; }
    const v = Object.fromEntries(new FormData(complete));
    CART.tender = v.tender;
    CART.tendered = v.tendered;
    const t = saleTotals(CART.lines), gross = round2(t.net + t.tax), paid = Number(v.tendered) || 0;
    if (paid + 0.005 < gross) { notify(`Tendered ${money(paid)} is less than the ${money(gross)} total.`); return; }
    const date = today;
    const problem = postingProblem(date);
    if (problem) { notify(problem); return; }
    const warehouse = profileOf(CART.profile).warehouse;
    const short = CART.lines.find((l) => {
      const item = itemOf(l.item);
      return item.tracked && CART.lines.filter((x) => x.item === l.item).reduce((n, x) => n + x.qty, 0) > availableAt(l.item, warehouse) + 0.005;
    });
    if (short) { notify(`Not enough ${short.item} at ${warehouse}.`); return; }
    const batchShort = CART.lines.filter((l) => itemOf(l.item).tracked && batchPolicyOf(l.item) !== 'none').find((l) => { ensureOpeningBatches(l.item); return openBatches(l.item, warehouse).reduce((n, b) => n + b.remaining, 0) < CART.lines.filter((x) => x.item === l.item).reduce((n, x) => n + x.qty, 0) + 0.005; });
    if (batchShort) { notify(`Not enough available batch quantity for ${batchShort.item}.`); return; }
    const lines = CART.lines.map((l) => ({item: l.item, account: itemOf(l.item).income || '402001', qty: String(l.qty), price: String(l.price), discountType: l.discount ? 'customPct' : '', discountValue: l.discount ? String(l.discount) : '', tax: String(l.tax)}));
    let saleResult;
    try { saleResult = posSale({party: 'Walk-in customer', date, lines, tenders: [{method: v.tender, amount: gross, account: v.tender === 'cash' ? profileOf(CART.profile).cashAccount : profileOf(CART.profile).cardAccount}], profile: CART.profile, reference: v.reference}); }
    catch (error) { notify(error.message); return; }
    try {
      for (const l of CART.lines) {
        const item = itemOf(l.item);
        if (!item.tracked) continue;
        if (batchPolicyOf(l.item) !== 'none') {
          const picks = allocateBatches(l.item, warehouse, l.qty);
          for (const pick of picks) STOCK_MOVES.push({id: 'MV-POS-' + String(STOCK_MOVES.length + 1), date, type: 'issue', item: l.item, warehouse, qty: -pick.qty, unitCost: pick.unitCost, value: round2(-pick.unitCost * pick.qty), source: 'POS sale', reference: saleResult.id, project: '', location: warehouse, reason: '', batch: pick.batch});
        } else {
          const cost = averageCost(l.item);
          STOCK_MOVES.push({id: 'MV-POS-' + String(STOCK_MOVES.length + 1), date, type: 'issue', item: l.item, warehouse, qty: -l.qty, unitCost: cost, value: round2(-cost * l.qty), source: 'POS sale', reference: saleResult.id, project: '', location: warehouse, reason: '', batch: ''});
        }
      }
    } catch (error) { notify(`Sale was not completed: ${error.message}`); return; }
    const sale = {id: saleResult.id, date, profile: CART.profile, till: CART.till, lines: CART.lines.slice(), net: t.net, tax: t.tax, gross, tenders: [{method: v.tender, amount: gross}], paid, change: saleResult.change, status: 'completed', reference: v.reference || ''};
    POS_SALES.push(sale);
    till.cash = round2(till.cash + (v.tender === 'cash' ? gross : 0));
    till.card = round2(till.card + (v.tender === 'card' ? gross : 0));
    CART.lines = [];
    CART.tendered = '';
    notify(`Sale ${sale.id} completed. Change ${money(sale.change)}.`);
    navigate({module: 'pos', tab: 'checkout'});
  });
  const till = document.querySelector('[data-pos-till]');
  till?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!till.reportValidity()) return;
    const v = Object.fromEntries(new FormData(till));
    if (v.action === 'open') {
      if (TILLS.some((t) => t.id === v.id && t.status === 'open')) { notify('That till is already open.'); return; }
      TILLS.push({id: v.id, profile: v.profile, opened: `${today} 09:00`, closed: '', openingFloat: Number(v.amount) || 0, cash: 0, card: 0, status: 'open', counted: null, variance: 0});
      notify('Till opened.');
    } else {
      const row = TILLS.find((t) => t.id === v.id && t.status === 'open');
      if (!row) { notify('Choose an open till.'); return; }
      row.status = 'closed'; row.closed = `${today} 18:00`; row.counted = Number(v.amount) || 0;
      row.variance = round2(row.counted - (row.openingFloat + row.cash));
      notify(`Till closed. Variance ${money(row.variance)}.`);
    }
    render();
  });
  const ret = document.querySelector('[data-pos-return]');
  ret?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!ret.reportValidity()) return;
    const v = Object.fromEntries(new FormData(ret));
    const sale = saleById(v.sale);
    if (!sale) { notify('Choose a completed sale.'); return; }
    const index = Number(v.line) - 1, l = sale.lines[index];
    if (!l) { notify('Choose a valid sale line.'); return; }
    const already = POS_RETURNS.filter((r) => r.sale === sale.id && r.line === index).reduce((n, r) => n + r.qty, 0);
    const qty = Number(v.qty) || 0;
    if (qty <= 0 || qty + already > l.qty + 0.005) { notify(`Return quantity must be between 0.01 and ${l.qty - already}.`); return; }
    const net = round2(saleNet(l) * qty / l.qty), tax = round2(saleTax(l) * qty / l.qty), refund = round2(net + tax);
    try {
      if (itemOf(l.item).tracked) {
        if (batchPolicyOf(l.item) !== 'none') { ensureOpeningBatches(l.item); const batch = addBatch({item: l.item, warehouse: profileOf(sale.profile).warehouse, qty, unitCost: averageCost(l.item), source: 'POS return', reference: sale.id, received: today}).id; STOCK_MOVES.push({id: 'MV-POS-' + String(STOCK_MOVES.length + 1), date: today, type: 'receipt', item: l.item, warehouse: profileOf(sale.profile).warehouse, qty, unitCost: averageCost(l.item), value: round2(averageCost(l.item) * qty), source: 'POS return', reference: sale.id, project: '', location: '', reason: v.reason, batch}); }
        else STOCK_MOVES.push({id: 'MV-POS-' + String(STOCK_MOVES.length + 1), date: today, type: 'receipt', item: l.item, warehouse: profileOf(sale.profile).warehouse, qty, unitCost: averageCost(l.item), value: round2(averageCost(l.item) * qty), source: 'POS return', reference: sale.id, project: '', location: '', reason: v.reason, batch: ''});
      }
    } catch (error) { notify(error.message); return; }
    POS_RETURNS.push({id: 'PRET-2026-' + String(POS_RETURNS.length + 1).padStart(3, '0'), sale: sale.id, line: index, date: today, qty, refund, reason: v.reason, status: 'refunded'});
    const openTill = TILLS.find((t) => t.status === 'open');
    if (openTill) openTill.cash = round2(openTill.cash - refund);
    notify(`Return ${money(refund)} recorded; stock received.`);
    render();
  });
  document.querySelector('[data-pos-discount]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f));
    POS_DISCOUNTS.push({code: v.code, name: v.name, percent: Number(v.percent) || 0, scope: v.scope || 'All items', active: true}); notify('Discount rule added.'); render();
  });
  document.querySelector('[data-pos-count]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f)), t = TILLS.find((x) => x.id === v.till);
    if (!t) { notify('Choose a till.'); return; }
    const expected = round2(t.openingFloat + t.cash), counted = Number(v.counted) || 0;
    t.counted = counted; t.variance = round2(counted - expected);
    CASH_COUNTS.push({id: 'CNT-2026-' + String(CASH_COUNTS.length + 1).padStart(3, '0'), till: t.id, expected, counted, reason: v.reason || ''});
    notify(`Cash count recorded. Variance ${money(t.variance)}.`); render();
  });
  document.querySelector('[data-pos-profile]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f));
    if (POS_PROFILES.some((p) => p.code === v.code)) { notify('That profile code already exists.'); return; }
    POS_PROFILES.push({code: v.code, name: v.name, warehouse: v.warehouse, cashAccount: v.cashAccount || 'Cash — counter', cardAccount: 'Card settlement', active: true});
    notify('Profile added.'); render();
  });
}
