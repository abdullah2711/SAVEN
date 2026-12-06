// Retained browser interaction regression checks for the SAVEN design fixture.
//
// Prerequisites:
//   1. The design preview is served at DESIGN_BASE_URL
//      (default http://savenuitest.localhost:8795/index.html).
//   2. geckodriver is listening at WD_URL (default http://127.0.0.1:4444).
//   3. A Firefox binary is available (GECKO_BINARY or the local snap path).
//
// Run: npm run design:browser
// This is an integration check, not a substitute for the Node domain tests.
const WD = process.env.WD_URL || 'http://127.0.0.1:4444';
const BASE = process.env.DESIGN_BASE_URL || 'http://savenuitest.localhost:8795/index.html';
const STUDIO_BASE = process.env.STUDIO_BASE_URL || 'http://savenuitest.localhost:8795/studio/';
const OPS_BASE = process.env.OPS_BASE_URL || 'http://savenuitest.localhost:8795/operator/';
const BINARY = process.env.GECKO_BINARY || '/snap/firefox/9113/usr/lib/firefox/firefox';
let session = '';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(method, path, body) {
  const response = await fetch(WD + path, {method, headers: {'content-type': 'application/json'}, body: body ? JSON.stringify(body) : undefined});
  const json = await response.json();
  if (json.value && json.value.error) throw new Error(`${json.value.error}: ${json.value.message}`);
  return json.value;
}
async function start() {
  const value = await request('POST', '/session', {capabilities: {alwaysMatch: {browserName: 'firefox', 'moz:firefoxOptions': {binary: BINARY, args: ['-headless']}}}});
  session = value.sessionId;
  await request('POST', `/session/${session}/window/rect`, {width: 1440, height: 1000});
  await request('POST', `/session/${session}/url`, {url: BASE});
  await sleep(250);
  await request('POST', `/session/${session}/execute/sync`, {script: `try { sessionStorage.clear(); } catch {} return true;`, args: []});
}
async function stop() { if (session) await request('DELETE', `/session/${session}`); session = ''; }
async function nav(hash) {
  await request('POST', `/session/${session}/url`, {url: `${BASE}?#${hash}`});
  await sleep(450);
}
async function navStudio(hash) {
  await request('POST', `/session/${session}/url`, {url: `${STUDIO_BASE}#${hash}`});
  await sleep(550);
}
async function navOps(hash) {
  await request('POST', `/session/${session}/url`, {url: `${OPS_BASE}#${hash}`});
  await sleep(550);
}
async function exec(script, args = []) { return request('POST', `/session/${session}/execute/sync`, {script, args}); }
const assert = (condition, message) => { if (!condition) throw new Error(message); };

async function posScenario() {
  await nav('module=pos&tab=checkout');
  await exec(`document.querySelector('[data-pos-quick="ITM-PACK"]').click(); return true;`);
  await sleep(250);
  await exec(`document.querySelector('[data-pos-pay]').click(); return true;`);
  await sleep(250);
  await exec(`document.querySelector('[data-pos-tender="PM-CASH-01"]').click(); return true;`);
  await sleep(250);
  assert(await exec(`return document.querySelector('[data-pos-complete] button')?.disabled === false`), 'POS payment did not settle the sale');
  await exec(`document.querySelector('[data-pos-complete]').querySelector('button').click(); return true;`);
  await sleep(600);
  const sale = await exec(`return document.querySelector('#toast')?.textContent || ''`);
  assert(sale.includes('Sale SI-2026-301 completed'), `POS sale did not complete: ${sale}`);
  await exec(`document.querySelector('[data-pos-receipt]').click(); return true;`);
  await sleep(350);
  assert(await exec(`return document.body.innerText.includes('Statutory e-invoicing')`), 'POS receipt has no statutory panel');
  await exec(`document.querySelector('[data-pos-stat-submit^="FBR:"]').click(); return true;`);
  await sleep(400);
  const posStat = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(posStat.toast.includes('SIM-FBR') && posStat.body.includes('Simulated acknowledgement'), `POS statutory submission failed: ${posStat.toast}`);
  await nav('module=pos&tab=returns');
  await exec(`const f=document.querySelector('[data-pos-return]'); const box=f.querySelector('[data-pos-return-check]'); box.checked=true; box.dispatchEvent(new Event('change',{bubbles:true})); const qty=f.querySelector('[data-pos-return-qty]'); qty.value='0.5'; f.querySelector('[name=method]').value='PM-CARD-01'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  const ret = await exec(`return document.querySelector('#toast')?.textContent || ''`);
  assert(ret.includes('SR-2026-301') && ret.includes('23.10'), `POS return result wrong: ${ret}`);
  await nav('module=inventory&tab=balances');
  await sleep(350);
  const posInventory = await exec(`return document.querySelector('.silent-chips')?.innerText || ''`);
  assert(posInventory.includes('difference 0.00'), `POS sale/return broke inventory reconciliation: ${posInventory}`);
  await nav('module=reports&tab=trial');
  await sleep(350);
  assert(await exec(`return document.body.innerText.includes('Full ledger reconciles')`), 'POS sale/return left the trial balance unreconciled');
  await nav('module=pos&tab=transactions');
  await sleep(350);
  const posPager = await exec(`return [...document.querySelectorAll('.table-footer')].map((x)=>x.innerText).find((t)=>/Showing/.test(t))||''`);
  assert(/Showing \d+–\d+ of \d+ transactions · page \d+ of \d+/.test(posPager), `POS transaction paging is missing: ${posPager}`);
  await nav('module=pos&tab=checkout');
  await sleep(350);
  await exec(`document.querySelector('[data-pos-quick="ITM-PACK"]').click(); return true;`);
  await sleep(200);
  await exec(`document.querySelector('[data-pos-hold]').click(); return true;`);
  await sleep(300);
  assert(await exec(`return Boolean(document.querySelector('[data-pos-resume="HOLD-001"]'))`), 'POS hold was not retained');
  await exec(`document.querySelector('[data-pos-resume="HOLD-001"]').click(); return true;`);
  await sleep(300);
  assert(await exec(`return document.querySelectorAll('.pos-cart-line[data-pos-cart]').length === 1`), 'Held POS transaction did not resume');
  await exec(`document.querySelector('[data-pos-clear]').click(); return true;`);
  await sleep(250);
  await nav('module=pos&tab=discounts');
  await sleep(350);
  await exec(`[...document.querySelectorAll('.page-heading button')].find((b)=>b.textContent.trim()==='New discount rule').click(); return true;`);
  await sleep(300);
  await exec(`const f=document.querySelector('[data-pos-discount]'); f.querySelector('[name=code]').value='DISC-TEST'; f.querySelector('[name=name]').value='Regression rule'; f.querySelector('[name=value]').value='3'; f.querySelector('[name=maxValue]').value='3'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(400);
  await nav('module=pos&tab=discounts');
  await sleep(300);
  assert((await exec(`return document.body.innerText`)).includes('DISC-TEST'), 'Discount rule editor did not retain the new rule');
  await nav('module=pos&tab=transactions');
  await sleep(300);
  const txHeads = await exec(`return [...document.querySelectorAll('table thead th')].map((h)=>h.textContent.trim())`);
  for (const label of ['Number', 'Date / time', 'Type', 'Profile', 'Operator', 'Customer', 'Net', 'Discount', 'Tax', 'Total', 'Settlement', 'Status']) assert(txHeads.includes(label), `POS register missing ${label}`);
}

async function invoiceScenario() {
  await nav('module=sales&tab=invoices');
  await exec(`[...document.querySelectorAll('button')].find((b)=>b.textContent.trim()==='New sales invoice').click(); return true;`);
  await sleep(300);
  await exec(`const f=document.querySelector('[data-invoice-form=sales]'); const set=(n,v)=>{const e=f.querySelector('[name="'+n+'"]'); if(e){e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}}; set('party','Atlas Studio'); const tr=document.querySelector('[data-inv-line]'); const sl=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}; sl('item','ITM-PACK'); sl('qty','1'); sl('price','42'); sl('tax','10'); document.querySelector('[data-inv-save]').click(); return true;`);
  await sleep(600);
  const id = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  assert(id === 'SI-2026-301', `Invoice id wrong: ${id}`);
  await exec(`document.querySelector('[data-inv-menu-stock]').click(); return true;`);
  await sleep(350);
  await exec(`const f=document.querySelector('[data-invoice-stock-form=sales]'); f.querySelector('[data-invoice-stock-qty]').value='1'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await nav('module=sales&tab=invoices');
  const register = await exec(`const t=document.querySelector('table.inv-register'); const ts=t.closest('.table-scroll'); return {cols:[...t.querySelectorAll('thead th .sortable')].map((x)=>x.textContent.replace(/[▲▼↕]/g,'').trim()), fit:ts.scrollWidth<=ts.clientWidth+2};`);
  assert(register.cols.includes('Status') && register.cols.includes('Payment'), `Invoice register status columns missing: ${register.cols.join(' | ')}`);
  assert(register.fit, 'Invoice register requires horizontal scrolling at desktop width');
  const invoicePager = await exec(`return [...document.querySelectorAll('.table-footer')].map((x)=>x.innerText).find((t)=>/Showing/.test(t))||''`);
  assert(/Showing \d+–\d+ of \d+ documents · page \d+ of \d+/.test(invoicePager), `Invoice register paging is missing: ${invoicePager}`);
  await exec(`const box=document.querySelector('[data-inv-col="project"]'); box.checked=true; box.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(350);
  const withProject = await exec(`return [...document.querySelectorAll('table.inv-register thead th .sortable')].map((x)=>x.textContent.replace(/[▲▼↕]/g,'').trim())`);
  assert(withProject.includes('Project'), 'Column selection did not add the optional project column');
  await exec(`const box=document.querySelector('[data-inv-col="project"]'); box.checked=false; box.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(300);
  await exec(`const tr=[...document.querySelectorAll('tbody tr')].find((r)=>r.textContent.includes(arguments[0])); const b=tr?.querySelector('[data-inv-return]'); if(!b) throw new Error('return action missing'); b.click(); return true;`, [id]);
  await sleep(350);
  await exec(`const f=document.querySelector('[data-return-form=sales]'); f.querySelector('[data-ret-field=returnQty]').value='1'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  await nav('module=reports&tab=trial');
  const balanced = await exec(`return document.body.innerText.includes('Full ledger reconciles')`);
  assert(balanced, 'Trial balance is not balanced after invoice stock and return');
}


async function trialScenario() {
  await nav('module=reports&tab=trial');
  await sleep(350);
  const headers = await exec(`return [...document.querySelectorAll('table.trial-register thead th')].map((h)=>h.textContent.trim())`);
  const expected = ['Head', 'Group', 'Account code', 'Account name', 'Opening Dr', 'Opening Cr', 'Period Dr', 'Period Cr', 'Closing Dr', 'Closing Cr'];
  assert(JSON.stringify(headers) === JSON.stringify(expected), `Trial columns wrong: ${headers.join(' | ')}`);
  const footer = await exec(`return document.querySelector('table.trial-register tfoot')?.innerText || ''`);
  assert(footer.includes('Grand total'), 'Trial balance has no grand total');
  assert(footer.includes('Closing Dr') || footer.split(/\s+/).length > 5, 'Trial balance totals missing');
  const full = await exec(`return document.body.innerText.includes('Full ledger reconciles')`);
  assert(full, 'Trial balance full ledger does not reconcile');
  const layout = await exec(`const h1=document.querySelector('.page-heading h1')?.textContent.trim(); const headingButtons=[...document.querySelectorAll('.page-heading button')].map((b)=>b.textContent.trim()).filter(Boolean); return {duplicateHeading:[...document.querySelectorAll('.panel-head h2')].some((h)=>h.textContent.trim()===h1),duplicateButton:[...document.querySelectorAll('.panel-head button')].some((b)=>headingButtons.includes(b.textContent.trim()))};`);
  assert(!layout.duplicateHeading, 'A panel repeats the page title');
  assert(!layout.duplicateButton, 'A primary action is duplicated in the page heading and the register');
  await exec(`const f=document.querySelector('#tb-filter'); f.querySelector('[name=type]').value='asset'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(350);
  const filtered = await exec(`return document.body.innerText`);
  assert(filtered.includes('Filtered view') && filtered.includes('Full ledger reconciles'), 'Filtered trial view was not labelled separately from full reconciliation');
  assert(!filtered.includes('Closing difference'), 'Filtered trial view was described as an imbalance');
}

async function ledgerColumnsScenario() {
  await nav('module=accounting&tab=ledger');
  await sleep(450);
  await exec(`document.querySelector('[data-ms="columns"] .ms-trigger')?.click(); return true;`);
  await sleep(200);
  await exec(`document.querySelector('[data-ms="columns"] [data-ms-all]')?.click(); return true;`);
  await sleep(400);
  const table = await exec(`const t=document.querySelector('.gl-table'); return {hide:t?.dataset.hide||'',widths:[...t.querySelectorAll('thead th')].map((h)=>Math.round(h.getBoundingClientRect().width)),scroll:t?.parentElement.scrollWidth,client:t?.parentElement.clientWidth,headings:[...t.querySelectorAll('thead th')].map((h)=>h.innerText.trim())}`);
  assert(table.widths.length >= 13 && table.widths.every((w)=>w >= 60), `Selected ledger columns collapsed: ${JSON.stringify(table)}`);
  assert(table.scroll > table.client, 'All selected ledger columns did not increase horizontal table width');
  await nav('module=accounting&tab=journals');
  await sleep(350);
  const journalPager = await exec(`return [...document.querySelectorAll('.table-footer')].map((x)=>x.innerText).find((t)=>/Showing/.test(t))||''`);
  assert(/Showing \d+–\d+ of \d+ entries · page \d+ of \d+/.test(journalPager), `Journal register paging is missing: ${journalPager}`);
}

async function ageingScenario() {
  await nav('module=reports&tab=ageing');
  await sleep(350);
  const tabs = await exec(`return [...document.querySelectorAll('[data-ageing-tab]')].map((b)=>b.textContent.trim())`);
  assert(tabs.includes('Receivables') && tabs.includes('Payables'), `Ageing tabs missing: ${tabs.join(', ')}`);
  const headers = await exec(`return [...document.querySelectorAll('.panel table thead th')].map((h)=>h.textContent.trim())`);
  for (const label of ['Party code', 'Party name', 'Not due', '1–30 days', '31–60', '61–90', '91+', 'Total outstanding']) assert(headers.includes(label), `Ageing column missing: ${label}`);
  assert(!(await exec(`return document.body.innerText.toLowerCase().includes('depreciation schedule')`)), 'Depreciation schedule still appears under Ageing');
  await exec(`document.querySelector('[data-ageing-party]')?.click(); return true;`);
  await sleep(350);
  const detail = await exec(`return document.body.innerText`);
  for (const label of ['Reference', 'Document date', 'Due date', 'Original amount', 'Allocations', 'Adjustments', 'Outstanding', 'Days overdue']) assert(detail.includes(label), `Ageing detail missing ${label}`);
  const beforeTotal = await exec(`return document.querySelector('.panel tfoot')?.innerText || ''`);
  await exec(`const i=document.querySelector('[data-ageing-filter] input[name=asof]'); i.value='2026-09-30'; i.dispatchEvent(new Event('change',{bubbles:true})); document.querySelector('[data-ageing-refresh]').click(); return true;`);
  await sleep(400);
  const asAt = await exec(`return document.querySelector('[data-ageing-filter] input[name=asof]')?.value || ''`);
  assert(asAt === '2026-09-30', `Ageing as-at date did not apply: ${asAt}`);
  const afterTotal = await exec(`return document.querySelector('.panel tfoot')?.innerText || ''`);
  assert(beforeTotal !== afterTotal, 'Ageing total did not change when the as-at date moved backwards');
  await exec(`const i=document.querySelector('[data-ageing-filter] input[name=asof]'); i.value='2026-11-10'; i.dispatchEvent(new Event('change',{bubbles:true})); document.querySelector('[data-ageing-refresh]').click(); return true;`);
  await sleep(400);
  const historical = await exec(`return document.querySelector('.table-footer')?.innerText || ''`);
  assert(/difference 0\.00/.test(historical), `Historical ageing does not reconcile to the control account at the as-at date: ${historical}`);
  const body = await exec(`return document.body.innerText`);
  assert(body.includes('Open documents only'), 'Ageing did not state its open-document basis');
  assert(!body.includes('Party spread is illustrative'), 'Fabricated spread wording remains');
}

async function assetScenario() {
  await nav('module=assets&tab=register');
  await sleep(350);
  const basicHeaders = await exec(`return [...document.querySelectorAll('table.asset-register thead th')].map((h)=>h.textContent.replace(/[ ↑↓]+$/,'').trim())`);
  const basicExpected = ['Asset code', 'Asset name', 'Asset group', 'Acquisition date', 'In-service date', 'Location', 'Useful life', 'Depreciation method', 'Depreciation rate', 'Original cost', 'Capitalised additions', 'Gross carrying amount', 'Total accumulated depreciation', 'Accumulated impairment', 'Net book value', 'Status'];
  assert(JSON.stringify(basicHeaders) === JSON.stringify(basicExpected), `Basic asset register columns wrong: ${basicHeaders.join(' | ')}`);
  assert(!basicHeaders.includes('Revaluation') && !basicHeaders.includes('Accumulated depreciation — additions'), 'Basic asset view still exposes component columns');
  assert(await exec(`return Boolean(document.querySelector('[data-as-view="basic"]')) && Boolean(document.querySelector('[data-as-view="comprehensive"]'))`), 'Asset basic/comprehensive view switch missing');
  await exec(`document.querySelector('[data-as-view="comprehensive"]').click(); return true;`);
  await sleep(400);
  const headers = await exec(`return [...document.querySelectorAll('table.asset-register thead th')].map((h)=>h.textContent.replace(/[ ↑↓]+$/,'').trim())`);
  const expected = ['Asset code', 'Asset name', 'Asset group', 'Acquisition date', 'In-service date', 'Location', 'Useful life', 'Depreciation method', 'Depreciation rate', 'Original cost', 'Capitalised additions', 'Revaluation', 'Gross carrying amount', 'Accumulated depreciation — original cost', 'Accumulated depreciation — additions', 'Accumulated depreciation — revaluation', 'Total accumulated depreciation', 'Accumulated impairment', 'Net book value', 'Status'];
  assert(JSON.stringify(headers) === JSON.stringify(expected), `Comprehensive asset register columns wrong: ${headers.join(' | ')}`);
  assert(await exec(`return Boolean(document.querySelector('[data-as-col]'))`), 'Asset column chooser missing');
  assert(await exec(`return Boolean(document.querySelector('[data-as-at]'))`), 'Asset as-at control missing');
  const assetRecon = await exec(`return document.querySelector('.silent-chips')?.innerText || ''`);
  assert((assetRecon.match(/difference 0\.00/g) || []).length >= 2, `Asset register does not reconcile to the ledger: ${assetRecon}`);
  const firstByCode = await exec(`return document.querySelector('table.asset-register tbody tr td')?.textContent.trim() || ''`);
  await exec(`document.querySelector('[data-as-sort=name]').click(); return true;`);
  await sleep(300);
  const firstByName = await exec(`return document.querySelector('table.asset-register tbody tr td')?.textContent.trim() || ''`);
  assert(firstByCode !== firstByName, 'Asset register header did not sort the rows');
  const beforeAsAt = await exec(`return document.querySelector('table.asset-register tfoot')?.innerText || ''`);
  await exec(`const i=document.querySelector('[data-as-at]'); i.value='2026-07-31'; i.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(350);
  const afterAsAt = await exec(`return document.querySelector('table.asset-register tfoot')?.innerText || ''`);
  assert(beforeAsAt !== afterAsAt, 'Asset register totals did not change with the as-at date');
  const asAtRecon = await exec(`return document.querySelector('.silent-chips')?.innerText || ''`);
  assert((asAtRecon.match(/difference 0\.00/g) || []).length >= 2, `Asset register does not reconcile at the historical as-at date: ${asAtRecon}`);
  await exec(`[...document.querySelectorAll('table.asset-register tbody tr[data-as-edit]')].find((r)=>r.textContent.includes('Office furniture'))?.click(); return true;`);
  await sleep(400);
  const tabs = await exec(`return [...document.querySelectorAll('[data-as-detail-tab]')].map((b)=>b.textContent.trim())`);
  for (const label of ['Overview', 'Acquisition and capitalization', 'Depreciation', 'Revaluation and impairment', 'Transfers and custody', 'Accounting entries', 'Evidence and history']) assert(tabs.includes(label), `Asset detail tab missing: ${label}`);
  const life = await exec(`return [...document.querySelectorAll('.form-grid label')].find((l)=>l.textContent.includes('Useful life'))?.querySelector('input')?.value || ''`);
  assert(life.includes('7 years') && life.includes('84 months'), `Asset useful life still mixes years and months: ${life}`);
  await exec(`document.querySelector('[data-as-detail-tab="depreciation"]')?.click(); return true;`);
  await sleep(300);
  const body = await exec(`return document.body.innerText`);
  assert(body.includes('Total accumulated depreciation') && body.includes('Original cost') && body.includes('Revaluation'), 'Asset depreciation components are not shown separately');
}

async function importScenario() {
  await nav('module=import&tab=new');
  await sleep(400);
  assert(await exec(`return [...document.querySelectorAll('.nav-child')].map((x)=>x.textContent.trim()).join('|').includes('Import history')`), 'Import pages are missing from the sidebar hierarchy');
  const csv = 'Code,Name,Head,Group,Control,Currency\n501099,Import regression,expense,Operating expenses,,PKR\n';
  await exec(`const t=document.querySelector('[data-import-csv]'); t.value=arguments[0]; t.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-import-validate]').click(); return true;`, [csv]);
  await sleep(450);
  let body = await exec(`return document.body.innerText`);
  assert(body.includes('Ready to import'), `Import validation did not pass: ${body.slice(0, 500)}`);
  await exec(`document.querySelector('[data-import-confirm]').click(); return true;`);
  await sleep(500);
  body = await exec(`return document.body.innerText`);
  const historyHeading = await exec(`return document.querySelector('.panel .panel-head h2')?.textContent || ''`);
  assert(body.includes('IMP-2026-') && body.includes('Import history') && historyHeading.includes('IMP-2026-'), `Import batch was not retained: ${historyHeading} / ${body.slice(0, 500)}`);
  const toast = await exec(`return document.querySelector('#toast')?.textContent || ''`);
  assert(toast.includes('rows'), `Import confirmation was not announced: ${toast}`);
  await nav('module=import&tab=new');
  await sleep(300);
  await exec(`const t=document.querySelector('[data-import-csv]'); t.value=arguments[0]; t.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-import-validate]').click(); return true;`, [csv]);
  await sleep(400);
  body = await exec(`return document.body.innerText`);
  assert(body.includes('already imported'), 'Duplicate import was not blocked');
  await exec(`document.querySelector('[data-import-type]').value='opening-receivables'; document.querySelector('[data-import-type]').dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(300);
  const arCsv = 'Party code,Reference,Document date,Due date,Original amount,Notes\nCUS-101,IMP-OR-2026-900,2026-09-01,2026-09-30,1234.56,Imported opening receivable\n';
  await exec(`const t=document.querySelector('[data-import-csv]'); t.value=arguments[0]; t.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-import-validate]').click(); return true;`, [arCsv]);
  await sleep(400);
  await exec(`document.querySelector('[data-import-confirm]').click(); return true;`);
  await sleep(500);
  await nav('module=reports&tab=ageing');
  await sleep(400);
  await exec(`[...document.querySelectorAll('[data-ageing-party]')].find((r)=>r.textContent.includes('Atlas Studio'))?.click(); return true;`);
  await sleep(350);
  body = await exec(`return document.body.innerText`);
  assert(body.includes('IMP-OR-2026-900'), 'Imported opening receivable did not appear in ageing');
}

async function posSpeedScenario() {
  await nav('module=pos&tab=checkout');
  await sleep(400);
  const typing = await exec(`const i=document.querySelector('[data-pos-search] [name=q]'); i.dataset.keep='yes'; i.focus(); for (const value of ['I','IT','ITM','ITM-P']) { i.value=value; i.dispatchEvent(new Event('input',{bubbles:true})); } const same=document.querySelector('[data-pos-search] [name=q]'); return {same:same?.dataset.keep==='yes',focus:document.activeElement===same,value:same?.value,visible:[...document.querySelectorAll('[data-pos-quick]')].filter((b)=>!b.hidden).length};`);
  assert(typing.same && typing.focus && typing.value === 'ITM-P' && typing.visible > 0, `POS search replaced the input or lost focus: ${JSON.stringify(typing)}`);
  await exec(`const i=document.querySelector('[data-pos-search] [name=q]'); i.value='ITM-PACK'; i.dispatchEvent(new Event('input',{bubbles:true})); i.form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  const cart = await exec(`return {lines:document.querySelectorAll('[data-pos-qty]').length,body:document.body.innerText}`);
  assert(cart.lines >= 1 && cart.body.includes('Packaging carton'), 'Exact barcode/code search did not add the cart line');
}

async function posProfileScenario() {
  await nav('module=pos&tab=profiles');
  await sleep(350);
  const newProfile = await exec(`return [...document.querySelectorAll('button')].some((b)=>b.textContent.trim()==='New profile')`);
  assert(newProfile, 'Profiles page has no New profile action');
  const headingNew = await exec(`return [...document.querySelectorAll('.page-heading button')].some((b)=>b.textContent.trim()==='New profile')`);
  assert(headingNew, 'Profiles primary page action is not New profile');
  await exec(`[...document.querySelectorAll('.page-heading button')].find((b)=>b.textContent.trim()==='New profile').click(); return true;`);
  await sleep(350);
  assert(await exec(`return Boolean(document.querySelector('[data-pos-profile]'))`), 'New profile did not open an independent form');
  const body = await exec(`return document.body.innerText`);
  assert(body.includes('Saving keeps this profile open'), 'Profile form still says saving returns to the register');
  await exec(`const f=document.querySelector('[data-pos-profile]'); f.querySelector('[name=code]').value='POS-03'; f.querySelector('[name=name]').value='Regression counter'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(450);
  const savedProfile = await exec(`return {heading:document.querySelector('h1')?.textContent||'',body:document.body.innerText,toast:document.querySelector('#toast')?.textContent||''}`);
  assert(savedProfile.heading.includes('POS-03') || savedProfile.toast.includes('POS profile added'), `Profile save did not retain the saved record: ${JSON.stringify(savedProfile)}`);
  await nav('module=pos&tab=tenders');
  await sleep(300);
  assert(await exec(`return [...document.querySelectorAll('button')].some((b)=>b.textContent.trim()==='New payment method')`), 'Payment methods have no independent create action');
  await exec(`[...document.querySelectorAll('.page-heading button')].find((b)=>b.textContent.trim()==='New payment method').click(); return true;`);
  await sleep(300);
  await exec(`const f=document.querySelector('[data-pos-method]'); f.querySelector('[name=name]').value='Regression cash'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(400);
  const methodSaved = await exec(`return document.body.innerText`);
  assert(methodSaved.includes('Regression cash'), 'Payment method save did not retain the new method');
}

async function draftScenario() {
  await nav('module=reports&tab=trial');
  await sleep(350);
  const before = await exec(`return document.querySelector('table.trial-register tfoot')?.innerText || ''`);

  await nav('module=sales&tab=invoices&mode=editor&form=invoice');
  await sleep(350);
  await exec(`const f=document.querySelector('[data-invoice-form=sales]'); f.querySelector('[name=party]').value='Atlas Studio'; const plan=f.querySelector('[name=commissionPlan]'); if(plan){plan.value='CP-SALES'; plan.dispatchEvent(new Event('change',{bubbles:true}));} const tr=document.querySelector('[data-inv-line]'); const set=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));}; set('item','ITM-PACK'); set('qty','1'); set('price','42'); set('tax','10'); document.querySelector('[data-inv-draft]').click(); return true;`);
  await sleep(500);
  const salesId = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  assert(salesId, 'Commission-bearing sales draft was not created');
  await nav('module=sales&tab=invoices&mode=editor&form=invoice&code=' + salesId);
  await sleep(350);
  await exec(`const f=document.querySelector('[data-invoice-form=sales]'); const tr=document.querySelector('[data-inv-line]'); tr.querySelector('[data-inv-field="price"]').value='45'; tr.querySelector('[data-inv-field="price"]').dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-inv-draft]').click(); return true;`);
  await sleep(450);
  await exec(`document.querySelector('[data-inv-menu-submit]')?.click(); return true;`);
  await sleep(500);
  const submitted = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText,hash:location.hash}`);
  assert(/submitted|pending/i.test(submitted.toast + submitted.body), `Sales draft submission failed: ${JSON.stringify(submitted)}`);
  await nav('module=reports&tab=trial');
  await sleep(350);
  const afterSales = await exec(`return document.querySelector('table.trial-register tfoot')?.innerText || ''`);
  assert(before === afterSales, 'Draft or submitted sales invoice changed the trial balance');

  await nav('module=purchases&tab=bills&mode=editor&form=invoice');
  await sleep(350);
  await exec(`const f=document.querySelector('[data-invoice-form=purchase]'); f.querySelector('[name=party]').value='Willow Supplies'; const tr=document.querySelector('[data-inv-line]'); const set=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));}; set('item','ITM-PACK'); set('qty','1'); set('price','25'); set('tax','10'); document.querySelector('[data-inv-draft]').click(); return true;`);
  await sleep(500);
  const purchaseId = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  assert(purchaseId, 'Purchase draft was not created');
  await nav('module=purchases&tab=bills&mode=editor&form=invoice&code=' + purchaseId);
  await sleep(350);
  await exec(`const f=document.querySelector('[data-invoice-form=purchase]'); const tr=document.querySelector('[data-inv-line]'); tr.querySelector('[data-inv-field="qty"]').value='2'; tr.querySelector('[data-inv-field="qty"]').dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-inv-draft]').click(); return true;`);
  await sleep(450);
  await nav('module=reports&tab=trial');
  await sleep(350);
  const afterPurchase = await exec(`return document.querySelector('table.trial-register tfoot')?.innerText || ''`);
  assert(before === afterPurchase, 'Purchase draft changed the trial balance');
  const balance = await exec(`return document.body.innerText.includes('Full ledger reconciles')`);
  assert(balance, 'Draft lifecycle left the ledger unbalanced');
}

async function eventDateScenario() {
  await nav('module=sales&tab=invoices');
  await exec(`[...document.querySelectorAll('button')].find((b)=>b.textContent.trim()==='New sales invoice').click(); return true;`);
  await sleep(300);
  await exec(`const f=document.querySelector('[data-invoice-form=sales]'); const set=(n,v)=>{const e=f.querySelector('[name="'+n+'"]'); if(e){e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}}; set('party','Atlas Studio'); set('date','2026-11-10'); set('due','2026-12-10'); const tr=document.querySelector('[data-inv-line]'); const sl=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}; sl('item','ITM-PACK'); sl('qty','1'); sl('price','42'); sl('tax','10'); document.querySelector('[data-inv-save]').click(); return true;`);
  await sleep(550);
  const id = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  await exec(`document.querySelector('[data-inv-menu-stock]').click(); return true;`);
  await sleep(350);
  await exec(`const f=document.querySelector('[data-invoice-stock-form=sales]'); f.querySelector('[name=date]').value='2026-11-20'; f.querySelector('[data-invoice-stock-qty]').value='1'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await nav('module=inventory&tab=movements');
  await sleep(350);
  const movement = await exec(`const row=[...document.querySelectorAll('tbody tr')].find((r)=>r.textContent.includes(arguments[0])); return row ? [...row.querySelectorAll('td')].map((c)=>c.innerText.trim()) : null;`, [id]);
  assert(movement, `No inventory movement found for ${id}`);
  assert(movement[0] === '2026-11-20', `Stock movement kept the invoice date instead of its own event date: ${movement[0]}`);
  await nav('module=accounting&tab=journals');
  await sleep(300);
  await exec(`const q=document.querySelector('#jr-filter [name=q]'); q.value='Delivery note'; q.dispatchEvent(new Event('input',{bubbles:true})); return true;`);
  await sleep(450);
  const issueRow = await exec(`return [...document.querySelectorAll('tbody tr')].map((r)=>r.innerText).find((x)=>x.includes('Delivery note')&&x.includes('2026-11-20'))||''`, [id]);
  assert(issueRow.includes('2026-11-20'), `Cost of sales journal kept the invoice date instead of the issue date: ${issueRow}`);
}


async function importLinesScenario() {
  await nav('module=import&tab=new');
  await sleep(400);
  await exec(`const t=document.querySelector('[data-import-type]'); t.value='documents-lines'; t.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(300);
  const csv = 'Type,Party code,Reference,Date,Due date,Line,Item code,Description,Quantity,Unit price,Discount %,Tax %,Account code,Notes\nSales invoice,CUS-101,IMP-ML-001,2026-11-30,2026-12-30,1,ITM-PACK,Boxes,2,100,0,10,402001,Multi-line import\nSales invoice,CUS-101,IMP-ML-001,2026-11-30,2026-12-30,2,,Labels,1,50,0,10,402001,Multi-line import\n';
  await exec(`const t=document.querySelector('[data-import-csv]'); t.value=arguments[0]; t.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('[data-import-validate]').click(); return true;`, [csv]);
  await sleep(500);
  const ready = await exec(`return document.body.innerText`);
  assert(ready.includes('Ready to import'), `Multi-line import did not validate: ${ready.slice(0, 600)}`);
  await exec(`document.querySelector('[data-import-confirm]').click(); return true;`);
  await sleep(650);
  const done = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(done.toast.includes('rows') && done.body.includes('IMP-2026-'), `Multi-line import did not commit: ${done.toast}`);
  await nav('module=sales&tab=invoices');
  await sleep(400);
  const invoice = await exec(`const t=document.body.innerText; return {found:t.includes('IMP-ML-001'),amount:t.includes('275.00')}`);
  assert(invoice.found && invoice.amount, `Imported multi-line invoice is missing or its totals are wrong: ${JSON.stringify(invoice)}`);
}

async function manufacturingScenario() {
  await nav('module=manufacturing&tab=production');
  await sleep(300);
  await exec(`[...document.querySelectorAll('button')].find((b)=>b.textContent.trim()==='New production').click(); return true;`);
  await sleep(300);
  await exec(`const f=document.querySelector('[data-mf-form=production]'); f.querySelector('[name=qty]').value='1'; const input=document.querySelector('[data-prod-input="0"]'); input.querySelector('[data-prod-input-field=item]').value='ITM-INK'; input.querySelector('[data-prod-input-field=qty]').value='0.5'; const cost=document.querySelector('[data-prod-cost="0"]'); cost.querySelector('[data-prod-cost-field=treatment]').value='recorded'; cost.querySelector('[data-prod-cost-field=account]').value='502001'; cost.querySelector('[data-prod-cost-field=amount]').value='100'; cost.querySelector('[data-prod-cost-field=source]').value='EXP-REC-900'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  const toast = await exec(`return document.querySelector('#toast')?.textContent || ''`);
  assert(toast.includes('Production completed'), `Production did not complete: ${toast}`);
  await nav('module=accounting&tab=journals');
  await sleep(350);
  await exec(`const q=document.querySelector('#jr-filter [name=q]'); q.value='GL-PROD-2026-001'; q.dispatchEvent(new Event('input',{bubbles:true})); return true;`);
  await sleep(450);
  await exec(`document.querySelector('[data-jr-open="GL-PROD-2026-001"]')?.click(); return true;`);
  await sleep(350);
  const lines = await exec(`return [...document.querySelectorAll('[data-journal-line]')].map((tr)=>({account:tr.querySelector('[data-journal-field=account]')?.value||'',debit:tr.querySelector('[data-journal-field=debit]')?.value||'',credit:tr.querySelector('[data-journal-field=credit]')?.value||''}))`);
  const source = lines.find((l) => l.account === '502001');
  const wip = lines.find((l) => l.account === '103002');
  assert(source && Number(source.credit) === 100, `Previously recorded cost did not credit the selected source account: ${JSON.stringify(lines)}`);
  assert(!wip || Number(wip.credit) !== 100, `WIP was credited automatically: ${JSON.stringify(lines)}`);
}


async function accessScenario() {
  await nav('module=home&tab=workspace');
  const switchUser = async (userId) => {
    await exec(`window.confirm=()=>true; const s=document.querySelector('#demo-user'); s.value=arguments[0]; s.dispatchEvent(new Event('change',{bubbles:true})); return true;`, [userId]);
    await sleep(450);
  };
  await switchUser('u-salesperson');
  let navs = await exec(`return [...document.querySelectorAll('.nav-item .nav-text')].map((x)=>x.textContent.trim())`);
  assert(navs.includes('Sales') && !navs.includes('Accounting') && !navs.includes('Workspace settings'), `Salesperson navigation leaked modules: ${navs.join(', ')}`);
  await nav('module=sales&tab=quotations');
  await sleep(350);
  assert(await exec(`return [...document.querySelectorAll('.page-heading button')].some((b)=>b.textContent.trim()==='New quotation')`), 'Salesperson cannot create a quotation');
  await nav('module=sales&tab=invoices');
  await sleep(350);
  assert(!(await exec(`return [...document.querySelectorAll('.page-heading button')].some((b)=>b.textContent.trim()==='New sales invoice')`)), 'Salesperson was offered invoice creation');
  await switchUser('u-storekeeper');
  await nav('module=inventory&tab=movements');
  await sleep(400);
  const movements = await exec(`return {heads:[...document.querySelectorAll('table thead th')].map((x)=>x.textContent.trim()),rows:[...document.querySelectorAll('tbody tr')].map((r)=>r.innerText).join(' ')}`);
  assert(!movements.heads.some((h)=>/unit cost|value/i.test(h)), `Storekeeper sees inventory cost columns: ${movements.heads.join(', ')}`);
  assert(movements.rows.includes('Central warehouse') && !movements.rows.includes('Outlet store'), 'Storekeeper saw movements outside the assigned warehouse');
  await switchUser('u-cashier');
  await nav('module=pos&tab=checkout');
  await sleep(450);
  const cashier = await exec(`return {profiles:[...document.querySelectorAll('[data-pos-context] select[name=profile] option')].map((o)=>o.textContent),body:document.body.innerText}`);
  assert(cashier.profiles.length === 1 && cashier.profiles[0].includes('Counter 01'), `Cashier profile scope wrong: ${cashier.profiles.join(', ')}`);
  await nav('module=pos&tab=returns');
  await sleep(350);
  assert((await exec(`return document.body.innerText`)).includes('Refund limit 5,000.00'), 'Cashier refund limit is not visible');
  await switchUser('u-attendance');
  await nav('module=people&tab=employees');
  await sleep(400);
  const salary = await exec(`return [...document.querySelectorAll('table thead th')].map((x)=>x.textContent.trim())`);
  assert(!salary.includes('Salary'), 'Attendance officer can see salary column');
  await switchUser('u-auditor');
  await nav('module=accounting&tab=journals');
  await sleep(400);
  assert(!(await exec(`return [...document.querySelectorAll('.page-heading button')].some((b)=>b.textContent.trim()==='New journal')`)), 'Auditor was offered journal creation');
  await nav('module=reports&tab=trial');
  await sleep(400);
  assert(await exec(`return [...document.querySelectorAll('button')].some((b)=>b.textContent.trim()==='Export CSV')`), 'Auditor export permission is not reflected');
  await switchUser('u-manager');
  await nav('module=approvals&tab=pending');
  await sleep(400);
  const manager = await exec(`return {newInvoice:[...document.querySelectorAll('.page-heading button')].some((b)=>b.textContent.includes('New')),rows:document.querySelectorAll('[data-apr-open]').length}`);
  assert(manager.rows >= 1, 'Manager has no assigned approval work');
}

async function accessUiScenario() {
  await nav('module=access&tab=users');
  await sleep(400);
  assert((await exec(`return document.body.innerText`)).includes('Users') && await exec(`return [...document.querySelectorAll('.page-heading button')].some((b)=>b.textContent.trim()==='New user')`), 'Users destination is missing or has no New user action');
  await nav('module=access&tab=roles');
  await sleep(350);
  await exec(`document.querySelector('[data-access-role-open="accountant"]').click(); return true;`);
  await sleep(450);
  const matrix = await exec(`return {details:document.querySelectorAll('.role-module').length,checks:document.querySelectorAll('input[name=grant]').length,fields:document.querySelectorAll('input[name=fieldDenies]').length}`);
  assert(matrix.details > 3 && matrix.checks > 50 && matrix.fields > 3, `Role matrix incomplete: ${JSON.stringify(matrix)}`);
  await nav('module=access&tab=resource-access');
  await sleep(350);
  await exec(`const s=document.querySelector('[data-access-resource-user] select[name=user]'); s.value='u-storekeeper'; s.form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(400);
  const scope = await exec(`return {cards:document.querySelectorAll('[data-resource-card]').length,whKhi:document.querySelector('[data-resource-value=warehouses][value="WH-KHI"]')?.checked,whOut:document.querySelector('[data-resource-value=warehouses][value="WH-OUT"]')?.checked}`);
  assert(scope.cards >= 10 && scope.whKhi === true && scope.whOut === false, `Resource scope UI wrong: ${JSON.stringify(scope)}`);
  await nav('module=access&tab=effective-access');
  await sleep(350);
  await exec(`const f=document.querySelector('[data-access-check]'); f.querySelector('[name=module]').value='approvals'; f.querySelector('[name=module]').dispatchEvent(new Event('change',{bubbles:true})); f.querySelector('[name=user]').value='u-manager'; f.querySelector('[name=page]').value='pending'; f.querySelector('[name=action]').value='approve'; f.querySelector('[name=amount]').value='600000'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(400);
  const decision = await exec(`return document.body.innerText`);
  assert(decision.includes('Denied') && decision.includes('exceeds'), 'Above-limit approval decision was not denied with a reason');
  await nav('module=access&tab=access-history');
  await sleep(350);
  assert((await exec(`return document.body.innerText`)).includes('Access history'), 'Access history destination is missing');
}


async function searchScenario() {
  await nav('module=home&tab=workspace');
  await exec(`document.querySelector('[data-action=search]').click(); return true;`);
  await sleep(250);
  await exec(`const i=document.querySelector('#global-search'); i.value='DEMO-SI-210'; i.dispatchEvent(new Event('input',{bubbles:true})); return true;`);
  await sleep(350);
  const result = await exec(`return [...document.querySelectorAll('[data-search-match]')].map((b)=>b.innerText)`);
  assert(result.some((x)=>x.includes('DEMO-SI-210') && x.includes('Sales invoice')), `Search did not return the actual invoice: ${result.join(' | ')}`);
  await exec(`document.querySelector('[data-search-match]').click(); return true;`);
  await sleep(450);
  const opened = await exec(`return {hash:location.hash,h1:document.querySelector('h1')?.textContent||''}`);
  assert(opened.hash.includes('code=DEMO-SI-210') && opened.h1.includes('Sales invoice'), `Search result did not open the complete record: ${JSON.stringify(opened)}`);
}


async function cashierScenario() {
  await nav('module=home&tab=workspace');
  await exec(`window.confirm=()=>true; const s=document.querySelector('#demo-user'); s.value='u-cashier'; s.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(450);
  await nav('module=pos&tab=checkout');
  await sleep(400);
  const pages = await exec(`return [...document.querySelectorAll('.nav-child')].map((b)=>b.textContent.trim())`);
  assert(pages.includes('Checkout') && pages.includes('Returns') && !pages.includes('Profiles'), `Cashier POS pages wrong: ${pages.join(', ')}`);
  await exec(`document.querySelector('[data-pos-quick="ITM-PACK"]').click(); return true;`);
  await sleep(250);
  await exec(`const d=document.querySelector('[data-pos-discount="0"]'); d.value='11'; d.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(350);
  const limited = await exec(`return document.querySelector('#toast')?.textContent || ''`);
  assert(limited.includes('between 0 and 10'), `Cashier discount limit not enforced: ${limited}`);
  await exec(`const d=document.querySelector('[data-pos-discount="0"]'); d.value='5'; d.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(300);
  await exec(`document.querySelector('[data-pos-pay]').click(); return true;`);
  await sleep(250);
  await exec(`document.querySelector('[data-pos-tender="PM-CASH-01"]').click(); return true;`);
  await sleep(250);
  await exec(`document.querySelector('[data-pos-complete]').querySelector('button').click(); return true;`);
  await sleep(600);
  const sale = await exec(`return document.querySelector('#toast')?.textContent || ''`);
  assert(sale.includes('completed'), `Cashier sale did not complete: ${sale}`);
  await nav('module=pos&tab=transactions');
  await sleep(350);
  const tx = await exec(`return document.querySelector('tbody tr')?.innerText || ''`);
  assert(tx.includes('A. Khan') && tx.includes('Walk-in customer') && tx.includes('Counter 01'), `Cashier transaction register wrong: ${tx}`);
}


async function integrationsScenario() {
  await nav('module=integrations&tab=overview');
  await sleep(400);
  const overview = await exec(`return document.body.innerText`);
  assert(overview.includes('FBR Digital Invoicing') && overview.includes('PRA Electronic Invoicing') && overview.includes('Simulation boundary'), 'Integrations overview missing connectors or simulation boundary');
  await nav('module=integrations&tab=fbr');
  await sleep(350);
  await exec(`document.querySelector('[data-int-test="FBR"]').click(); return true;`);
  await sleep(350);
  const tested = await exec(`return document.body.innerText`);
  assert(tested.includes('Validated (simulated)') || tested.includes('no network call'), 'FBR configuration test did not produce a simulated result');
  await nav('module=sales&tab=invoices');
  await exec(`[...document.querySelectorAll('.page-heading button')].find((b)=>b.textContent.trim()==='New sales invoice').click(); return true;`);
  await sleep(300);
  await exec(`const f=document.querySelector('[data-invoice-form=sales]'); const set=(n,v)=>{const e=f.querySelector('[name="'+n+'"]'); if(e){e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}}; set('party','Atlas Studio'); const tr=document.querySelector('[data-inv-line]'); const sl=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}; sl('item','ITM-PACK'); sl('qty','1'); sl('price','42'); sl('tax','10'); document.querySelector('[data-inv-save]').click(); return true;`);
  await sleep(550);
  const id = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  const panel = await exec(`return document.body.innerText`);
  assert(panel.includes('Statutory e-invoicing') && panel.includes('Submit to FBR'), 'Invoice statutory panel missing');
  await exec(`document.querySelector('[data-stat-submit="FBR"]').click(); return true;`);
  await sleep(450);
  const submitted = await exec(`return document.body.innerText`);
  assert(submitted.includes('SIM-FBR-') && submitted.includes('Simulated acknowledgement'), 'FBR simulation acknowledgement was not linked to the invoice');
  await exec(`document.documentElement.dataset.printCapture='true'; document.querySelector('[data-stat-print="FBR"]').click(); return true;`);
  await sleep(250);
  const print = await exec(`const html=globalThis.__SAVEN_LAST_PRINT_HTML__||''; const r=document.createElement('div'); r.innerHTML=html; return {text:r.textContent||'',images:r.querySelectorAll('img').length||0,html};`);
  assert(print.text.includes('SIM-FBR-') && print.text.includes('verification QR is not available') && print.images === 0, 'FBR print format claims unsupported official verification');
  assert(print.html.includes('NOT SUBMITTED TO FBR') || print.html.includes('SIMULATED'), 'FBR print does not label its simulated status');
  await exec(`delete document.documentElement.dataset.printCapture; return true;`);
  await nav('module=integrations&tab=fbr-register');
  await sleep(350);
  const register = await exec(`return document.body.innerText`);
  assert(register.includes(id) && register.includes('SIM-FBR-'), 'FBR register did not show the linked submission');
  await nav('module=integrations&tab=pra');
  await sleep(350);
  const pra = await exec(`return document.body.innerText`);
  assert(pra.includes('POS ID') && pra.includes('Software fiscal-device reference'), 'PRA configuration is not independent from FBR');
  await exec(`const f=document.querySelector('[data-int-config="PRA"]'); f.querySelector('[name=registrationNo]').value='PRA-REG-900'; f.querySelector('[name=posId]').value='POS-PRA-01'; f.querySelector('[name=serviceCategory]').value='Restaurant services'; f.querySelector('[name=fiscalDeviceRef]').value='SFD-900'; f.querySelector('[name=credentialRef]').value='vault://northstar/pra'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(400);
  await exec(`document.querySelector('[data-int-test="PRA"]').click(); return true;`);
  await sleep(350);
  await exec(`document.querySelector('[data-int-toggle="PRA"]').click(); return true;`);
  await sleep(350);
  const praEnabled = await exec(`return document.body.innerText`);
  assert(praEnabled.includes('Sandbox ready (simulated)') || praEnabled.includes('Active (simulated)'), 'PRA could not be configured and enabled independently');
  await nav('module=integrations&tab=reconciliation');
  await sleep(350);
  const recon = await exec(`return document.body.innerText`);
  assert(recon.includes('Statutory reconciliation') && (recon.includes('matches FBR') || recon.includes('consistent')), 'Statutory reconciliation did not include the submitted invoice');
  await nav('module=sales&tab=invoices&mode=editor&form=invoice&code=DEMO-SI-210');
  await sleep(450);
  await exec(`document.querySelector('[data-stat-submit="FBR"]').click(); return true;`);
  await sleep(450);
  const rejected = await exec(`return document.body.innerText`);
  assert(rejected.includes('Rejected (simulated)'), 'A rejected statutory submission is not labelled as rejected');
  assert(!rejected.includes('Simulated acknowledgement'), 'A rejected submission is incorrectly labelled as acknowledged');
  await exec(`document.documentElement.dataset.printCapture='true';document.querySelector('[data-stat-print="FBR"]').click();return true;`);
  await sleep(250);
  const rejectedPrint = await exec(`const html=globalThis.__SAVEN_LAST_PRINT_HTML__||'';const r=document.createElement('div');r.innerHTML=html;return r.textContent||'';`);
  assert(rejectedPrint.includes('NOT SUBMITTED TO FBR') && rejectedPrint.includes('HS-code classification'), 'Rejected FBR print does not state the true status and reason');
  await exec(`delete document.documentElement.dataset.printCapture;return true;`);
}

async function printScenario() {
  await nav('module=settings&tab=print');
  await sleep(450);
  const register = await exec(`return {rows:document.querySelectorAll('[data-print-edit]').length,body:document.body.innerText,newButton:!!document.querySelector('[data-action=new]')}`);
  assert(register.rows >= 17 && register.body.includes('Template register') && register.newButton, 'Print template register is incomplete');
  await exec(`document.querySelector('[data-print-edit="Sales invoice template"]')?.click(); return true;`);
  await sleep(600);
  const editor = await exec(`return {h1:document.querySelector('h1')?.textContent||'',form:!!document.querySelector('[data-print-template-form]'),preview:!!document.querySelector('.print-template-preview'),version:document.querySelector('[name=version]')?.value,paper:document.querySelector('[name=paper]')?.value}`);
  assert(editor.form && editor.preview && editor.h1.includes('print template') && editor.version === '1' && editor.paper === 'A4', `Print template editor is incomplete: ${JSON.stringify(editor)}`);
  await exec(`const f=document.querySelector('[data-print-template-form]'); const set=(n,v)=>{const el=f.querySelector('[name="'+n+'"]'); el.value=v; el.dispatchEvent(new Event('change',{bubbles:true}));}; set('paper','80 mm'); const cb=f.querySelector('input[name=fields][value="Bank details"]'); cb.checked=true; cb.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(350);
  const live = await exec(`return {receipt:!!document.querySelector('.print-template-preview.receipt'),bank:document.querySelector('.print-template-preview')?.innerText.includes('Bank:'),status:document.querySelector('.preview-status')?.innerText||''}`);
  assert(live.receipt && live.bank, `Live print preview did not reflect edits: ${JSON.stringify(live)}`);
  assert(live.status.includes('no official QR'), 'Preview must not fabricate an authority QR');
  await exec(`const f=document.querySelector('[data-print-template-form]'); f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('new version'), 'Template save did not record a new version');
  await exec(`document.querySelector('[data-print-edit="Sales invoice template"]')?.click(); return true;`);
  await sleep(500);
  const saved = await exec(`return {version:document.querySelector('[name=version]')?.value,paper:document.querySelector('[name=paper]')?.value,badge:document.querySelector('.panel-head')?.innerText||''}`);
  assert(saved.version === '2' && saved.paper === '80 mm' && saved.badge.includes('Version 2'), `Saved template version was not retained: ${JSON.stringify(saved)}`);
  await nav('module=settings&tab=print');
  await sleep(400);
  await exec(`document.querySelector('[data-print-edit="Receipt template"]')?.click(); return true;`);
  await sleep(500);
  const receiptTemplate = await exec(`return {paper:document.querySelector('[name=paper]')?.value,receipt:!!document.querySelector('.print-template-preview.receipt'),status:document.querySelector('.preview-status')?.innerText||'',audience:document.querySelector('[name=audience]')?.value}`);
  assert(receiptTemplate.paper === '80 mm' && receiptTemplate.receipt && receiptTemplate.audience === 'Party' && /no official QR/i.test(receiptTemplate.status), `Receipt print format is incomplete: ${JSON.stringify(receiptTemplate)}`);
  await nav('module=settings&tab=print');
  await sleep(400);
  await exec(`document.querySelector('[data-print-edit="Journal entry template"]')?.click(); return true;`);
  await sleep(500);
  const journalTemplate = await exec(`return {audience:document.querySelector('[name=audience]')?.value,preview:document.querySelector('.print-template-preview')?.innerText.includes('Internal voucher'),status:document.querySelector('.preview-status')?.innerText||''}`);
  assert(journalTemplate.audience === 'Internal' && journalTemplate.preview && /no authority QR/i.test(journalTemplate.status), `Internal journal print format is incomplete: ${JSON.stringify(journalTemplate)}`);
  await nav('module=settings&tab=print');
  await sleep(400);
  await exec(`document.querySelector('[data-action=new]')?.click(); return true;`);
  await sleep(500);
  await exec(`const f=document.querySelector('[data-print-template-form]'); const set=(n,v)=>{const el=f.querySelector('[name="'+n+'"]'); el.value=v; el.dispatchEvent(new Event('change',{bubbles:true}));}; set('name','Purchase bill A5'); set('document','Purchase bill'); set('paper','A5'); set('orientation','Landscape'); set('header','Northstar Trading — purchasing'); set('footer','Purchase copy'); const cb=f.querySelector('input[name=fields][value="Bank details"]'); if(cb){cb.checked=true;cb.dispatchEvent(new Event('change',{bubbles:true}));} f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  const createdTemplate = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',row:document.body.innerText.includes('Purchase bill A5')}`);
  assert(createdTemplate.toast.includes('Template created') && createdTemplate.row, `Purchase print template was not created: ${JSON.stringify(createdTemplate)}`);
  await exec(`document.querySelector('[data-print-edit="Sales invoice template"]')?.click(); return true;`);
  await sleep(500);
  await exec(`document.querySelector('[data-print-duplicate]')?.click(); return true;`);
  await sleep(600);
  const copy = await exec(`return {name:document.querySelector('[name=name]')?.value||'',version:document.querySelector('[name=version]')?.value,toast:document.querySelector('#toast')?.textContent||''}`);
  assert(copy.name === 'Sales invoice template copy' && copy.version === '1' && copy.toast.includes('Custom template'), `Template duplication failed: ${JSON.stringify(copy)}`);
  await exec(`document.querySelector('[data-print-archive]')?.click(); return true;`);
  await sleep(600);
  assert((await exec(`return document.body.innerText.includes('Archived')`)), 'Archived template status was not retained in the register');
}

async function assistantScenario() {
  await nav('module=settings&tab=features');
  await sleep(450);
  await exec(`const row=[...document.querySelectorAll('tbody tr')].find((r)=>r.innerText.includes('AI assistance')); row?.querySelector('[data-feature-open]')?.click(); return true;`);
  await sleep(400);
  assert(await exec(`return Boolean(document.querySelector('[data-feature-apply="AI-ASSISTANT"]'))`), 'AI capability could not be opened for review');
  await exec(`const r=document.querySelector('[data-feature-reason]'); if(r) r.value='Assistant regression coverage'; document.querySelector('[data-feature-apply="AI-ASSISTANT"]').click(); return true;`);
  await sleep(500);
  const go = async (hash) => { await exec(`location.hash=arguments[0]; return true;`, [hash]); await sleep(450); };
  await go('module=assistant&tab=dashboard');
  assert((await exec(`return document.querySelector('h1')?.textContent||''`)).includes('Dashboard') && (await exec(`return document.body.innerText.includes('Typed tools')`)), 'Assistant dashboard did not open after enabling the capability');
  assert((await exec(`return document.body.innerText.includes('AI processing is disabled')`)), 'Assistant did not start with consent disabled');
  await go('module=assistant&tab=chat');
  await exec(`const f=document.querySelector('[data-ai-chat-form]'); f.elements.question.value='Which invoices are overdue?'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(450);
  assert((await exec(`return document.body.innerText.includes('Company AI processing is disabled')`)), 'Assistant answered while consent was disabled');
  await go('module=assistant&tab=settings');
  await exec(`const f=document.querySelector('[data-ai-consent-form]'); f.elements.enabled.value='yes'; f.elements.acknowledgement.value='Regression consent'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  assert((await exec(`return document.body.innerText.includes('Enabled')`)), 'AI consent was not recorded');
  await go('module=assistant&tab=chat');
  await exec(`const f=document.querySelector('[data-ai-chat-form]'); f.elements.question.value='Which invoices are overdue?'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  const answer = await exec(`return {body:document.body.innerText,answer:!!document.querySelector('[data-ai-chat-form]')}`);
  assert(answer.body.includes('Answer') && (answer.body.includes('overdue') || answer.body.includes('No posted invoice')), 'Assistant chat did not return a grounded answer');
  await go('module=assistant&tab=chat');
  const contextId = await exec(`const s=document.querySelector('[data-ai-chat-form] [name=context]'); return s && s.options.length>1 ? s.options[1].value : '';`);
  assert(contextId, 'Assistant context document selector is empty');
  await exec(`const f=document.querySelector('[data-ai-chat-form]'); f.elements.context.value=arguments[0]; f.elements.question.value='Summarise this invoice'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`, [contextId]);
  await sleep(500);
  const contextual = await exec(`return {body:document.body.innerText,citation:[...document.querySelectorAll('[data-ai-open-invoice]')].map((b)=>b.getAttribute('data-ai-open-invoice'))}`);
  assert(contextual.body.includes(contextId) && contextual.citation.includes(contextId), 'Assistant did not use the selected invoice context');
  await go('module=assistant&tab=chat');
  await exec(`const f=document.querySelector('[data-ai-chat-form]'); f.elements.question.value='What stock is on hand?'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  assert((await exec(`return document.body.innerText`)).includes('stock line'), 'Assistant did not read the stock position');
  await go('module=assistant&tab=chat');
  await exec(`const f=document.querySelector('[data-ai-chat-form]'); f.elements.question.value='Show party exposure'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  assert((await exec(`return document.body.innerText`)).includes('parties are configured'), 'Assistant did not read party exposure');
  await go('module=assistant&tab=chat');
  await exec(`const f=document.querySelector('[data-ai-chat-form]'); f.elements.question.value='How do I correct an invoice?'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  assert((await exec(`return document.body.innerText`)).includes('retained path'), 'Assistant did not explain the correction path');
  for (const [question, expected] of [
    ['Review import batches', 'Import is a standalone module'],
    ['What onboarding steps remain?', 'Configuration review'],
    ['Identify reconciliation exceptions', 'Exception review'],
  ]) {
    await go('module=assistant&tab=chat');
    await exec(`const f=document.querySelector('[data-ai-chat-form]'); f.elements.question.value=arguments[0]; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`, [question]);
    await sleep(500);
    assert((await exec(`return document.body.innerText`)).includes(expected), `Assistant did not answer: ${question}`);
  }
  await go('module=assistant&tab=actions');
  await exec(`const f=document.querySelector('[data-ai-accrual-form]'); f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  const proposal = await exec(`return {confirm:!!document.querySelector('[data-ai-confirm]'),body:document.body.innerText}`);
  assert(proposal.confirm && proposal.body.includes('Journal create/prepare permission') && proposal.body.includes('Balance check'), 'Accrual proposal preview is incomplete');
  await exec(`document.querySelector('[data-ai-confirm]').click(); return true;`);
  await sleep(650);
  const confirmed = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(confirmed.toast.includes('canonical journal command') && confirmed.body.includes('posting remains a separate') && confirmed.body.includes('draft journal'), `Proposal was not confirmed through the canonical journal command: ${confirmed.toast}`);
  await go('module=accounting&tab=journals');
  assert((await exec(`return document.body.innerText.includes('Accrued electricity for November')`)), 'Confirmed assistant draft journal is missing from the journal register');
  await go('module=reports&tab=trial');
  assert((await exec(`return document.body.innerText.includes('Full ledger reconciles')`)), 'Assistant journal left the trial balance unreconciled');
  await go('module=assistant&tab=actions');
  await exec(`const f=document.querySelector('[data-ai-accrual-form]'); f.elements.date.value='2026-10-31'; f.elements.amount.value='500'; f.elements.narrative.value='Late accrual attempt'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  const blocked = await exec(`return {confirm:!!document.querySelector('[data-ai-confirm]'),body:document.body.innerText}`);
  assert(!blocked.confirm && blocked.body.includes('blocked'), 'Locked-period proposal was not refused');
}

async function roundTripScenario() {
  await nav('module=import&tab=templates');
  await sleep(450);
  const page = await exec(`return {h1:document.querySelector('h1')?.textContent||'',verify:!!document.querySelector('[data-import-roundtrip]'),exports:document.querySelectorAll('[data-import-export]').length}`);
  assert(page.h1.includes('Data templates') && page.verify && page.exports >= 4, 'Template round-trip page is incomplete');
  await exec(`document.querySelector('[data-import-roundtrip]').click(); return true;`);
  await sleep(700);
  const result = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(result.toast.includes('4 of 4') && result.body.includes('4/4 identical'), `Canonical round-trips are not identical: ${result.toast}`);
  assert(result.body.includes('Chart of accounts') && result.body.includes('Fixed assets and historical balances'), 'Round-trip datasets are incomplete');
  await nav('module=import&tab=opening');
  await sleep(400);
  assert((await exec(`return document.body.innerText.includes('GL balance')`)), 'Opening migration has no ledger balance control');
}

async function onboardingScenario() {
  await nav('module=settings&tab=onboarding');
  await sleep(450);
  const page = await exec(`return {h1:document.querySelector('h1')?.textContent||'',body:document.body.innerText,rows:document.querySelectorAll('.quiet-row').length,stats:document.querySelector('.stats')?.innerText||''}`);
  assert(page.h1.includes('Implementation guide') && page.body.includes('Guided implementation') && page.rows >= 13, 'Implementation guide is incomplete');
  assert(page.stats.includes('Required readiness') && page.stats.includes('demo preset') && page.stats.includes('Opening not yet imported'), `Readiness evidence is wrong: ${page.stats}`);
  assert(page.body.includes('Northstar Trading (Pvt) Ltd') && page.body.includes('NTN'), 'Identity evidence is missing');
  const opened = await exec(`const row=[...document.querySelectorAll('.quiet-row')].find(r=>r.innerText.includes('Opening balances imported')); const b=row?.querySelector('button'); if(!b) return null; b.click(); return b.textContent.trim();`);
  await sleep(450);
  const route = await exec(`return location.hash`);
  assert(opened && route.includes('module=import') && route.includes('tab=opening'), `Opening step did not navigate: ${opened} -> ${route}`);
  await nav('module=settings&tab=onboarding');
  await sleep(350);
  assert((await exec(`return document.body.innerText.includes('Implementation checks')`)), 'Go-live checks are missing');
}

async function externalSyncScenario() {
  await nav('module=integrations&tab=external');
  await sleep(500);
  const page = await exec(`return {h1:document.querySelector('h1')?.textContent||'',sources:document.querySelectorAll('[data-ext-select]').length,run:!!document.querySelector('[data-ext-run="SHOPIFY"]'),staged:document.body.innerText.includes('SHP-C-1003'),recon:document.body.innerText.includes('Bank statement reconciliation')}`);
  assert(page.h1.includes('External sources') && page.sources >= 2 && page.run && page.staged && page.recon, 'External sources page is incomplete');
  await exec(`document.querySelector('[data-ext-run="SHOPIFY"]').click(); return true;`);
  await sleep(600);
  const shopify = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(shopify.toast.includes('2 succeeded, 2 exceptions') && shopify.body.includes('RUN-2026-0002'), `Shopify sync did not retain a run: ${shopify.toast}`);
  await nav('module=integrations&tab=mapping');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[data-ext-mapping-form]'))`), 'Field mapping editor is missing');
  await exec(`const f=document.querySelector('[data-ext-mapping-form]'); f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('Field mapping saved'), 'Mapping save was not confirmed');
  await nav('module=integrations&tab=sync-log');
  await sleep(450);
  const log = await exec(`return {body:document.body.innerText,retry:document.querySelectorAll('[data-ext-retry]').length,resolve:!!document.querySelector('[data-ext-resolve-form]')}`);
  assert(log.body.includes('RUN-2026-0002') && log.retry >= 2 && log.resolve, 'Sync log or exception queue is incomplete');
  await exec(`const f=document.querySelector('[data-ext-resolve-form]'); f.elements.resolution.value='Reviewed source evidence'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  assert((await exec(`return document.body.innerText.includes('Reviewed source evidence')`)), 'Exception resolution note was not retained');
  await exec(`document.querySelector('[data-ext-retry]').click(); return true;`);
  await sleep(500);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).length > 0, 'Exception retry produced no result');
  await nav('module=integrations&tab=external');
  await sleep(400);
  await exec(`document.querySelector('[data-ext-select="BANK"]').click(); return true;`);
  await sleep(450);
  assert((await exec(`return document.body.innerText.includes('UNKNOWN-778')`)), 'Bank source preview did not load');
  await exec(`document.querySelector('[data-ext-run="BANK"]').click(); return true;`);
  await sleep(600);
  const bank = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(bank.toast.includes('2 succeeded, 1 exceptions') && bank.body.includes('2 matched'), `Bank sync outcome or reconciliation is wrong: ${bank.toast}`);
  assert(bank.body.includes('Unmatched (retained)'), 'Bank reconciliation did not show unmatched value');
}

async function communicationsScenario() {
  await nav('module=settings&tab=communications');
  await sleep(450);
  const channelsPage = await exec(`return {h1:document.querySelector('h1')?.textContent||'',channels:!!document.querySelector('[data-comm-channels]')}`);
  assert(channelsPage.h1.includes('Communication channels') && channelsPage.channels, 'Channel workspace is incomplete');
  await nav('module=settings&tab=communication-compose');
  await sleep(400);
  await exec(`const f=document.querySelector('[data-comm-send-form]'); const doc=f.elements.document; doc.selectedIndex=0; doc.dispatchEvent(new Event('change',{bubbles:true})); const ch=f.elements.channel; ch.value='WhatsApp'; ch.dispatchEvent(new Event('change',{bubbles:true})); f.elements.template.value='CT-INV-WA'; f.elements.recipient.value='+92 300 1111111'; f.elements.consent.value='granted'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('WhatsApp is disabled'), 'Disabled WhatsApp channel did not block a message');
  await nav('module=settings&tab=communications');
  await sleep(350);
  await exec(`const f=document.querySelector('[data-comm-channels]'); f.querySelector('[name=waEnabled]').value='yes'; f.querySelector('[name=waProvider]').value='Synthetic provider (not connected)'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  assert((await exec(`return document.body.innerText.includes('WhatsApp configured')`)), 'WhatsApp channel configuration did not save');
  await nav('module=settings&tab=communication-templates');
  await sleep(400);
  assert((await exec(`return document.querySelectorAll('[data-comm-template]').length >= 4`)), 'Template workspace has no template register');
  await exec(`document.querySelector('[data-comm-template="CT-INV-EMAIL"]')?.click(); return true;`);
  await sleep(400);
  const editing = await exec(`const f=document.querySelector('[data-comm-template-form]'); return {id:f?.elements.templateId.value,name:f?.elements.name.value,open:!!f}`);
  assert(editing.open && editing.id === 'CT-INV-EMAIL' && editing.name === 'Invoice delivery', `Template row did not open the dedicated editor: ${JSON.stringify(editing)}`);
  await exec(`const f=document.querySelector('[data-comm-template-form]'); f.elements.subject.value='Invoice {{number}} — {{company}}'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('version 2'), 'Template save did not record a version');
  await nav('module=settings&tab=communication-consent&mode=editor&form=comm-consent');
  await sleep(400);
  await exec(`const f=document.querySelector('[data-comm-consent-form]'); f.elements.party.value='Harbour Textiles'; f.elements.channel.value='Email'; f.elements.status.value='Withdrawn'; f.elements.basis.value='Customer request'; f.elements.source.value='SR-REG-001'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  await nav('module=settings&tab=communication-consent');
  await sleep(350);
  assert((await exec(`return document.body.innerText.includes('SR-REG-001')`)), 'Consent record was not retained');
  await nav('module=settings&tab=communication-compose');
  await sleep(450);
  const compose = async (consent) => {
    await exec(`const f=document.querySelector('[data-comm-send-form]'); const doc=f.elements.document; doc.selectedIndex=0; doc.dispatchEvent(new Event('change',{bubbles:true})); const ch=f.elements.channel; ch.value='Email'; ch.dispatchEvent(new Event('change',{bubbles:true})); const t=f.elements.template; t.value='CT-INV-EMAIL'; f.elements.recipient.value='billing@atlas.example'; f.elements.consent.value='${consent}'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
    await sleep(600);
    return exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  };
  const blocked = await compose('none');
  assert(blocked.toast.includes('Consent is not granted'), `No-consent send was not blocked: ${blocked.toast}`);
  const delivered = await compose('granted');
  assert(delivered.toast.includes('Simulated message accepted'), `Simulated delivery was not recorded: ${delivered.toast}`);
  await nav('module=settings&tab=communication-delivery');
  await sleep(400);
  assert((await exec(`return document.body.innerText.includes('Simulated adapter acceptance')`)), 'Delivery log detail is missing the simulation label');
  await exec(`document.querySelector('[data-comm-retry="MSG-2026-0002"]')?.click(); return true;`);
  await sleep(500);
  assert((await exec(`return document.body.innerText.includes('Retry of MSG-2026-0002')`)), 'Failed message retry did not retain the linked original');
}

async function logsSupportScenario() {
  await nav('module=logs&tab=new');
  await sleep(400);
  await exec(`const f=document.querySelector('[data-log-request-form]'); f.elements.from.value='2026-11-01'; f.elements.to.value='2026-11-30'; f.elements.modules.value='Accounting, access'; f.elements.reason.value='Regression audit request'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  const requested = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(requested.toast.includes('submitted') && requested.body.includes('LOG-2026-0004'), `Log export request was not retained: ${requested.toast}`);
  await nav('module=logs&tab=help');
  await sleep(350);
  assert((await exec(`return document.body.innerText.includes('Retained events')`)), 'Audit event model is not visible');
  await nav('module=support&tab=new');
  await sleep(400);
  await exec(`const f=document.querySelector('[data-support-form]'); f.elements.subject.value='Regression support ticket'; f.elements.category.value='Accounting'; f.elements.priority.value='Normal'; f.elements.description.value='Please review the retained reconciliation evidence.'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  const ticket = await exec(`return {hash:location.hash,body:document.body.innerText}`);
  assert(ticket.hash.includes('SUP-2026-0003') && ticket.body.includes('Regression support ticket'), 'Support ticket was not retained and opened');
  await exec(`const f=document.querySelector('[data-support-reply]'); f.elements.text.value='Additional context retained.'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(450);
  assert((await exec(`return document.body.innerText.includes('Additional context retained')`)), 'Support reply was not retained');
}

async function wipReleaseScenario() {
  await nav('module=wip&tab=costs&mode=editor&form=cost');
  await sleep(350);
  await exec(`const f=document.querySelector('[data-wip-cost-form]'); f.elements.project.value='PRJ-FALCON'; const s=f.querySelector('[data-wip-source-select]'); s.value=[...s.options].find((o)=>o.value && Number(o.dataset.available)>=1000)?.value||''; s.dispatchEvent(new Event('change',{bubbles:true})); f.elements.description.value='Release regression cost'; f.elements.classification.value='capitalise'; f.elements.amount.value='1000'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await nav('module=wip&tab=release&mode=editor&form=release');
  await sleep(350);
  await exec(`const f=document.querySelector('[data-wip-release-form]'); f.elements.project.value='PRJ-FALCON'; f.elements.amount.value='600'; f.elements.destination.value='103001'; f.elements.outputItem.value='ITM-PACK'; f.elements.outputQty.value='10'; f.elements.outputWarehouse.value='WH-KHI'; f.elements.reference.value='REL-INV-REG'; f.elements.reason.value='Finished goods release'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('released'), 'Inventory WIP release did not complete');
  await nav('module=wip&tab=release&mode=editor&form=release');
  await sleep(350);
  await exec(`const f=document.querySelector('[data-wip-release-form]'); f.elements.project.value='PRJ-FALCON'; f.elements.amount.value='400'; f.elements.destination.value='asset:category'; f.elements.assetCode.value='AST-WIP-REG'; f.elements.assetName.value='WIP constructed asset'; f.elements.assetCategory.value='CAT-FF'; f.elements.reference.value='REL-AST-REG'; f.elements.reason.value='Own-use asset release'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  await nav('module=assets&tab=register');
  await sleep(400);
  assert((await exec(`return document.body.innerText.includes('AST-WIP-REG')`)), 'Asset WIP release did not create the asset register record');
  await nav('module=wip&tab=release');
  await sleep(350);
  const opened = await exec(`document.querySelector('[data-wip-correct="WIP-R-001"]')?.click(); return {hash:location.hash, form:!!document.querySelector('[data-wip-correction-form]'), buttons:[...document.querySelectorAll('[data-wip-correct]')].map((b)=>b.dataset.wipCorrect)};`);
  await sleep(450);
  const correctionPage = await exec(`return {hash:location.hash, form:!!document.querySelector('[data-wip-correction-form]'), heading:document.querySelector('.panel-head h2')?.textContent||''};`);
  assert(correctionPage.form, `WIP correction editor did not open: ${JSON.stringify({opened, correctionPage})}`);
  const firstCorrectionId = await exec(`return document.querySelector('[data-wip-correction-form] [name=correctionId]')?.value||''`);
  await exec(`const f=document.querySelector('[data-wip-correction-form]'); f.elements.amount.value='500'; f.elements.reason.value='Release value corrected after supporting evidence review'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('corrected'), 'WIP release correction did not complete');
  await nav('module=wip&tab=release');
  await sleep(350);
  await exec(`document.querySelector('[data-wip-correct="WIP-R-001"]')?.click(); return true;`);
  await sleep(350);
  const secondCorrectionId = await exec(`return document.querySelector('[data-wip-correction-form] [name=correctionId]')?.value||''`);
  assert(firstCorrectionId && secondCorrectionId && firstCorrectionId !== secondCorrectionId, `WIP correction identity was reused: ${firstCorrectionId} / ${secondCorrectionId}`);
  await nav('module=wip&tab=costs&mode=editor&form=cost');
  await sleep(350);
  await exec(`const f=document.querySelector('[data-wip-cost-form]'); f.elements.project.value='WIP-GENERAL'; const s=f.querySelector('[data-wip-source-select]'); s.value=[...s.options].find((o)=>o.value && Number(o.dataset.available)>=200)?.value||''; s.dispatchEvent(new Event('change',{bubbles:true})); f.elements.description.value='General WIP cost'; f.elements.classification.value='capitalise'; f.elements.amount.value='200'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await nav('module=wip&tab=release&mode=editor&form=release');
  await sleep(350);
  await exec(`const f=document.querySelector('[data-wip-release-form]'); f.elements.project.value='WIP-GENERAL'; f.elements.amount.value='100'; f.elements.destination.value='501001'; f.elements.reference.value='REL-GEN-REG'; f.elements.reason.value='General WIP release'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await nav('module=wip&tab=reconciliation');
  await sleep(400);
  const recon = await exec(`return document.body.innerText`);
  assert(recon.includes('WIP-GENERAL') && recon.includes('Difference') && recon.includes('0.00') && recon.includes('Control agrees'), 'General WIP cost object did not reconcile');
}

async function payrollScenario() {
  await nav('module=people&tab=payroll');
  await sleep(400);
  await exec(`document.querySelector('[data-hrm-new="run"]').click(); return true;`);
  await sleep(350);
  await exec(`const f=document.querySelector('[data-hrm-form=run]'); f.querySelector('[name=period]').value='2026-11'; f.querySelector('[name=date]').value='2026-11-30'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  const runId = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  assert(runId && runId.startsWith('PYR-2026-'), `Payroll run was not created: ${runId}`);
  await exec(`document.querySelector('[data-hrm-action="calculate"]').click(); return true;`);
  await sleep(600);
  const calculated = await exec(`return {body:document.body.innerText,rows:document.querySelectorAll('[data-hrm-open^="payslip:"]').length}`);
  assert(calculated.rows >= 5, `Payroll calculation produced too few payslips: ${calculated.rows}`);
  await exec(`document.querySelector('[data-hrm-open="payslip:'+arguments[0]+':EMP-003"]')?.click(); return true;`, [runId]);
  await sleep(400);
  const payslip = await exec(`return document.body.innerText`);
  assert(payslip.includes('Commission · Collections commission') && payslip.includes('Employer EOBI contribution') && payslip.includes('Total employer cost'), 'Payslip does not show commissions and employer contributions');
  await nav('module=people&tab=payroll');
  await sleep(300);
  await exec(`document.querySelector('[data-hrm-open="run:'+arguments[0]+'"]')?.click(); return true;`, [runId]);
  await sleep(350);
  await exec(`document.querySelector('[data-hrm-action="approve"]').click(); return true;`);
  await sleep(650);
  const approved = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(approved.toast.includes('approved') && approved.body.includes('approved'), `Payroll approval failed: ${approved.toast}`);
  await nav('module=people&tab=remittances');
  await sleep(400);
  const liabilities = await exec(`return document.body.innerText`);
  assert(liabilities.includes('205002') && liabilities.includes('Outstanding'), 'Payroll liabilities are not shown after approval');
  await exec(`const f=document.querySelector('[data-hrm-form=remittance]'); f.querySelector('[name=account]').value='205002'; f.querySelector('[name=amount]').value='1000'; f.querySelector('[name=reference]').value='EOBI-REG-001'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  const remitted = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(remitted.toast.includes('remitted') && remitted.body.includes('REM-2026-001') && remitted.body.includes('EOBI-REG-001'), `Payroll remittance was not retained: ${JSON.stringify(remitted)}`);
  await exec(`const f=document.querySelector('[data-hrm-form=remittance]'); f.querySelector('[name=account]').value='205002'; f.querySelector('[name=amount]').value='9999999'; f.querySelector('[name=reference]').value='OVER-REMITTANCE'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(450);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('more than'), 'Over-remittance was not refused');
  await nav('module=people&tab=commissions');
  await sleep(350);
  await exec(`document.querySelector('[data-hrm-open="commission:COM-2026-001"]').click(); return true;`);
  await sleep(350);
  await exec(`document.querySelector('[data-hrm-action="clawback-commission"]').click(); return true;`);
  await sleep(500);
  const clawed = await exec(`return {body:document.body.innerText,toast:document.querySelector('#toast')?.textContent||''}`);
  assert(clawed.toast.includes('Clawback') && clawed.body.includes('clawed'), `Commission clawback failed: ${JSON.stringify(clawed)}`);
  await nav('module=reports&tab=trial');
  await sleep(350);
  assert(await exec(`return document.body.innerText.includes('Full ledger reconciles')`), 'Payroll/remittance activity left the trial balance unreconciled');
}

async function settingsScenario() {
  await nav('module=settings&tab=assets-settings');
  await sleep(400);
  assert(await exec(`return Boolean(document.querySelector('[data-settings-save="assets-settings"]'))`), 'Asset settings page is missing');
  await exec(`const f=document.querySelector('[data-settings-save="assets-settings"]'); f.querySelector('[name=defaultView]').value='comprehensive'; f.querySelector('[name=defaultLife]').value='9'; f.querySelector('[name=defaultMethod]').value='reducing balance'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  await nav('module=assets&tab=register');
  await sleep(450);
  const assetView = await exec(`return [...document.querySelectorAll('table.asset-register thead th')].map((h)=>h.textContent.replace(/[ ↑↓]+$/,'').trim())`);
  assert(assetView.includes('Revaluation') && assetView.includes('Accumulated depreciation — additions'), `Asset default view did not apply: ${assetView.join(' | ')}`);
  await nav('module=assets&tab=register&mode=editor&form=asset');
  await sleep(400);
  const assetDefaults = await exec(`const f=document.querySelector('[data-as-form=asset]'); return {life:f?.querySelector('[name=life]')?.value||'',method:f?.querySelector('[name=method]')?.value||''}`);
  assert(assetDefaults.life === '9' && assetDefaults.method === 'reducing balance', `Asset defaults did not fill a new asset: ${JSON.stringify(assetDefaults)}`);
  await nav('module=settings&tab=sales-purchases');
  await sleep(400);
  await exec(`const f=document.querySelector('[data-settings-save="sales"]'); f.querySelector('[name=defaultTerms]').value='45'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  await nav('module=sales&tab=invoices&mode=editor&form=invoice');
  await sleep(450);
  const invoiceDefaults = await exec(`const f=document.querySelector('[data-invoice-form=sales]'); return {terms:f?.querySelector('[name=terms]')?.value||'',due:f?.querySelector('[name=due]')?.value||''}`);
  assert(invoiceDefaults.terms === '45' && invoiceDefaults.due === '2027-01-14', `Sales default terms did not apply: ${JSON.stringify(invoiceDefaults)}`);
}

async function projectsScenario() {
  await nav('module=projects&tab=costs');
  await sleep(450);
  const initial = await exec(`return {h1:document.querySelector('h1')?.textContent||'',forms:document.querySelectorAll('[data-project-cost-form],[data-project-wip-form],[data-project-boq-form]').length,body:document.body.innerText}`);
  assert(initial.h1.includes('Project costs') && initial.forms === 0 && initial.body.includes('Project BOQ and WIP'), 'Project costs is still a register with embedded transaction forms');
  const chosenSources = new Map();
  const addCost = async (sourceId, classification, amount, description) => {
    await nav('module=wip&tab=costs&mode=editor&form=cost'); await sleep(350);
    const selected = await exec(`const f=document.querySelector('[data-wip-cost-form]'); const s=f.querySelector('[data-wip-source-select]'); const preferred=arguments[0]; s.value=preferred||[...s.options].find((o)=>o.value && Number(o.dataset.available)>=arguments[2])?.value||''; if(!s.value) throw new Error('no eligible WIP source'); s.dispatchEvent(new Event('change',{bubbles:true})); f.elements.project.value='PRJ-FALCON'; f.elements.date.value='2026-11-30'; f.elements.description.value=arguments[1]; f.elements.classification.value=arguments[3]; f.elements.amount.value=arguments[2]; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return {key:s.value, doc:s.selectedOptions[0]?.dataset.doc||''};`, [chosenSources.get(sourceId) || '', description, amount, classification]);
    if (!chosenSources.has(sourceId)) chosenSources.set(sourceId, selected.key);
    await sleep(600);
    return selected;
  };
  const firstCost = await addCost('BILL-WIP-001', 'capitalise', '1000', 'Demolition subcontract');
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('saved'), 'Capitalised WIP cost was not saved');
  const secondCost = await addCost('BILL-WIP-002', 'expense', '200', 'Site consumables');
  await addCost('BILL-WIP-001', 'capitalise', '1000', 'Duplicate source attempt');
  assert(/exceeds|remaining eligible/.test(await exec(`return document.querySelector('#toast')?.textContent||''`)), 'Duplicate WIP source was not blocked');
  await nav('module=wip&tab=costs');
  await sleep(400);
  const costs = await exec(`return document.body.innerText`);
  assert(costs.includes('WIP-C-') && costs.includes(firstCost.doc) && costs.includes(secondCost.doc), `Dedicated WIP cost entries were not retained in the register: ${firstCost.doc} / ${secondCost.doc}`);
  await nav('module=wip&tab=release&mode=editor&form=release');
  await sleep(350);
  await exec(`const f=document.querySelector('[data-wip-release-form]'); f.elements.project.value='PRJ-FALCON'; f.elements.amount.value='400'; f.elements.destination.value='502001'; f.elements.reference.value='MILESTONE-1'; f.elements.reason.value='Milestone completed'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  const released = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(released.toast.includes('released') && released.body.includes('WIP-R-'), `Dedicated WIP release failed: ${released.toast}`);
  await nav('module=wip&tab=release&mode=editor&form=release');
  await sleep(350);
  await exec(`const f=document.querySelector('[data-wip-release-form]'); f.elements.project.value='PRJ-FALCON'; f.elements.amount.value='99999'; f.elements.destination.value='502001'; f.elements.reference.value='OVER'; f.elements.reason.value='Over release'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(450);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('exceeds'), 'Over-release was not refused');
  await nav('module=projects&tab=costs');
  await sleep(400);
  const project = await exec(`return document.querySelector('.stats')?.innerText||''`);
  assert(/Project WIP/.test(project) && /difference\s+0\.00/i.test(project), `Project WIP did not reconcile after dedicated release: ${project}`);
  await nav('module=reports&tab=trial');
  await sleep(350);
  assert(await exec(`return document.body.innerText.includes('Full ledger reconciles')`), 'Project WIP activity left the trial balance unreconciled');
}

async function stockScenario() {
  await nav('module=inventory&tab=items');
  await sleep(400);
  const children = await exec(`return [...document.querySelectorAll('#nav-children-inventory .nav-child')].map((x)=>x.textContent.trim())`);
  assert(JSON.stringify(children) === JSON.stringify(['Items', 'Stock entries', 'Stock', 'Stock ledger', 'Batches']), `Inventory primary navigation is not simplified: ${children.join(', ')}`);
  await nav('module=inventory&tab=entries');
  await sleep(400);
  assert(await exec(`return Boolean(document.querySelector('[data-quick-issue]'))`), 'Stock entries page has no quick issue form');
  await exec(`const f=document.querySelector('[data-quick-issue]'); const item=f.querySelector('[name=item]'); item.value='ITM-PACK'; item.dispatchEvent(new Event('change',{bubbles:true})); f.querySelector('[name=qty]').value='1'; f.querySelector('[name=reference]').value='REG-QUICK'; return true;`);
  await sleep(250);
  const onhand = await exec(`return document.querySelector('[data-quick-onhand]')?.textContent||''`);
  assert(/Available .*on hand/i.test(onhand), `Quick issue does not show available stock: ${onhand}`);
  await exec(`document.querySelector('[data-quick-issue]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  const issued = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',recent:document.body.innerText.includes('REG-QUICK')}`);
  assert(issued.toast.includes('issued') && issued.recent, `Quick issue did not post and appear in recent entries: ${JSON.stringify(issued)}`);
  await nav('module=inventory&tab=movements');
  await sleep(400);
  const ledger = await exec(`return document.body.innerText`);
  assert(ledger.includes('Quick issue') && ledger.includes('REG-QUICK'), 'Quick issue is missing from the stock ledger');
  const pager = await exec(`return document.querySelector('.table-footer')?.innerText||''`);
  assert(/Showing \d+–\d+ of \d+ movements · page \d+ of \d+/.test(pager), `Stock ledger paging is missing: ${pager}`);
  assert(await exec(`return Boolean(document.querySelector('[data-inv-col="batch"]'))`), 'Stock ledger has no column chooser');
  await exec(`const c=document.querySelector('[data-inv-col="batch"]'); c.checked=false; c.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(300);
  assert(!(await exec(`return [...document.querySelectorAll('table thead th')].some((th)=>th.textContent.trim()==='Batch')`)), 'Batch column did not hide');
  await nav('module=inventory&tab=balances');
  await sleep(350);
  const recon = await exec(`return document.querySelector('.silent-chips')?.innerText||''`);
  assert(recon.includes('difference 0.00'), `Quick issue broke the stock-to-ledger reconciliation: ${recon}`);
  await nav('module=inventory&tab=entries');
  await sleep(350);
  await exec(`const f=document.querySelector('[data-quick-issue]'); const item=f.querySelector('[name=item]'); item.value='ITM-PACK'; item.dispatchEvent(new Event('change',{bubbles:true})); f.querySelector('[name=qty]').value='999999'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  const refused = await exec(`return document.querySelector('#toast')?.textContent||''`);
  assert(/Only .* available|Cannot issue/i.test(refused), `Over-issue was not refused: ${refused}`);
}

async function featuresScenario() {
  await nav('module=home&tab=workspace');
  await sleep(350);
  const navLabels = await exec(`return [...document.querySelectorAll('.nav-item .nav-text')].map((x)=>x.textContent.trim())`);
  assert(navLabels.includes('Payroll') && !navLabels.includes('CRM') && !navLabels.includes('Finance'), `Launch/subsequent navigation is wrong: ${navLabels.join(', ')}`);
  await nav('module=crm&tab=dashboard');
  await sleep(350);
  assert((await exec(`return document.body.innerText`)).includes('Not enabled for this business'), 'Direct route to a disabled capability is not explained truthfully');
  await nav('module=settings&tab=features');
  await sleep(450);
  const features = await exec(`return {body:document.body.innerText,catalogue:document.querySelectorAll('[data-feature-open]').length,presets:document.querySelectorAll('[data-feature-preset]').length}`);
  assert(features.body.includes('Commercial entitlement') && features.body.includes('Starter presets') && features.catalogue > 20 && features.presets === 5, `Features workspace is incomplete: ${JSON.stringify({catalogue:features.catalogue,presets:features.presets})}`);
  await exec(`document.querySelector('[data-feature-open="HRM-SPECIALIST"]').click(); return true;`);
  await sleep(350);
  await exec(`document.querySelector('[data-feature-reason]').value='Regression review activation'; const r=document.querySelector('[data-feature-review]'); if(r) r.checked=true; document.querySelector('[data-feature-apply="HRM-SPECIALIST"]').click(); return true;`);
  await sleep(550);
  const enabled = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',state:[...document.querySelectorAll('tr')].find((r)=>r.innerText.includes('HRM-SPECIALIST'))?.innerText||'',history:document.body.innerText.includes('Regression review activation')}`);
  assert(enabled.toast.includes('enabled') && enabled.state.includes('Enabled') && enabled.history, `Subsequent capability activation did not retain its effects: ${JSON.stringify(enabled)}`);
  await exec(`document.querySelector('[data-feature-open="ASSET-CORE"]').click(); return true;`);
  await sleep(350);
  const detail = await exec(`return document.body.innerText`);
  assert(detail.includes('Assets in register') && detail.includes('must resolve'), 'Capability impact does not show the open asset dependency');
  await exec(`document.querySelector('[data-feature-reason]').value='Attempt immediate disable'; document.querySelector('[data-feature-apply="ASSET-CORE"]').click(); return true;`);
  await sleep(450);
  const refused = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',state:[...document.querySelectorAll('tr')].find((r)=>r.innerText.includes('ASSET-CORE'))?.innerText||''}`);
  assert(/open work|must resolve/i.test(refused.toast) && refused.state.includes('Enabled'), `Open-work disable was not refused: ${JSON.stringify(refused)}`);
  await exec(`document.querySelector('[data-feature-date]').value='2026-12-15'; document.querySelector('[data-feature-reason]').value='Future effective disable'; document.querySelector('[data-feature-apply="ASSET-CORE"]').click(); return true;`);
  await sleep(500);
  const future = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',state:[...document.querySelectorAll('tr')].find((r)=>r.innerText.includes('ASSET-CORE'))?.innerText||'',history:document.body.innerText.includes('Future effective disable')}`);
  assert(future.toast.includes('disabled') && future.state.includes('Enabled') && future.history, `Future-effective disable did not preserve today's state: ${JSON.stringify(future)}`);
  await nav('module=settings&tab=print');
  await sleep(400);
  const templatesBefore = await exec(`return document.querySelectorAll('[data-print-edit]').length`);
  await nav('module=settings&tab=features');
  await sleep(400);
  await exec(`document.querySelector('[data-feature-open="DOC-PRINT"]').click(); return true;`);
  await sleep(350);
  await exec(`document.querySelector('[data-feature-reason]').value='Print capability transition off'; document.querySelector('[data-feature-apply="DOC-PRINT"]').click(); return true;`);
  await sleep(500);
  const printOff = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',state:[...document.querySelectorAll('tr')].find((r)=>r.innerText.includes('DOC-PRINT'))?.innerText||''}`);
  assert(printOff.toast.includes('disabled') && !printOff.state.includes('Enabled'), `Print capability did not disable: ${JSON.stringify(printOff)}`);
  await nav('module=settings&tab=print');
  await sleep(400);
  const disabledRoute = await exec(`return document.body.innerText`);
  assert(disabledRoute.includes('Not enabled for this business'), 'Disabled print capability did not explain the direct route');
  await nav('module=settings&tab=features');
  await sleep(400);
  await exec(`document.querySelector('[data-feature-open="DOC-PRINT"]').click(); return true;`);
  await sleep(350);
  await exec(`document.querySelector('[data-feature-reason]').value='Print capability restored'; document.querySelector('[data-feature-apply="DOC-PRINT"]').click(); return true;`);
  await sleep(500);
  const printOn = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',history:document.body.innerText.includes('Print capability restored')}`);
  assert(printOn.toast.includes('enabled') && printOn.history, `Print capability did not restore: ${JSON.stringify(printOn)}`);
  await nav('module=settings&tab=print');
  await sleep(400);
  const templatesAfter = await exec(`return {count:document.querySelectorAll('[data-print-edit]').length,body:document.body.innerText}`);
  assert(templatesAfter.count === templatesBefore && templatesAfter.body.includes('Template register'), `Capability transition lost print templates: ${templatesBefore} -> ${templatesAfter.count}`);
  await nav('module=sales&tab=deliveries');
  await sleep(400);
  const deliveriesBefore = await exec(`return {body:document.body.innerText,rows:document.querySelectorAll('tbody tr').length}`);
  assert(deliveriesBefore.body.includes('Delivery') && deliveriesBefore.rows > 0, 'Delivery register is not available before the transition');
  await nav('module=settings&tab=features');
  await sleep(400);
  await exec(`document.querySelector('[data-feature-open="SELL-FULFIL"]').click(); return true;`);
  await sleep(350);
  await exec(`document.querySelector('[data-feature-reason]').value='Fulfilment transition review'; document.querySelector('[data-feature-apply="SELL-FULFIL"]').click(); return true;`);
  await sleep(500);
  const fulfilmentOff = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(fulfilmentOff.toast.includes('disabled'), `Fulfilment capability did not disable: ${fulfilmentOff.toast}`);
  await nav('module=sales&tab=deliveries');
  await sleep(400);
  assert((await exec(`return document.body.innerText`)).includes('Not enabled for this business'), 'Disabled fulfilment route was not explained');
  await nav('module=sales&tab=invoices');
  await sleep(400);
  assert((await exec(`return document.body.innerText`)).includes('Sales invoices'), 'Disabling fulfilment broke the sales invoice register');
  await nav('module=settings&tab=features');
  await sleep(400);
  await exec(`document.querySelector('[data-feature-open="SELL-FULFIL"]').click(); return true;`);
  await sleep(350);
  await exec(`document.querySelector('[data-feature-reason]').value='Fulfilment transition restored'; document.querySelector('[data-feature-apply="SELL-FULFIL"]').click(); return true;`);
  await sleep(500);
  await nav('module=sales&tab=deliveries');
  await sleep(400);
  const deliveriesAfter = await exec(`return {body:document.body.innerText,rows:document.querySelectorAll('tbody tr').length}`);
  assert(deliveriesAfter.rows === deliveriesBefore.rows && deliveriesAfter.body.includes('Delivery'), `Fulfilment transition lost retained deliveries: ${deliveriesBefore.rows} -> ${deliveriesAfter.rows}`);
  await nav('module=settings&tab=overview');
  await sleep(400);
  const hub = await exec(`return {cards:document.querySelectorAll('.module-card').length,body:document.body.innerText}`);
  assert(hub.cards === 11 && hub.body.includes('Business setup') && hub.body.includes('Administration'), `Settings category hub is incomplete: ${hub.cards}`);
  await exec(`document.querySelector('.module-card [data-module="settings"][data-tab="company"]').click(); return true;`);
  await sleep(400);
  const scoped = await exec(`return {tabs:[...document.querySelectorAll('.tabs [data-module="settings"]')].map((b)=>b.textContent.trim()),body:document.body.innerText}`);
  assert(scoped.tabs.includes('Company') && scoped.tabs.includes('Periods') && !scoped.tabs.includes('Roles') && scoped.body.includes('All settings'), `Settings category navigation is not scoped: ${scoped.tabs.join(', ')}`);
}

async function taxIntegrityScenario() {
  await nav('module=tax&tab=adjustments');
  await exec(`document.querySelector('[data-tax-adj-new]').click(); return true;`);
  await sleep(350);
  await exec(`const f=document.querySelector('[data-tax-entry-form]'); const set=(n,v)=>{const el=f.querySelector('[name="'+n+'"]'); if(!el) throw new Error('missing '+n); el.value=v; el.dispatchEvent(new Event('change',{bubbles:true})); el.dispatchEvent(new Event('input',{bubbles:true}));}; set('date','2026-11-30'); set('reason','Regression input adjustment'); set('adjKind','input'); set('adjParty','Cedar Services'); set('adjDirection','decrease'); set('adjAmount','50'); set('adjOffset','503002'); document.querySelector('[data-tax-entry-action="submit"]').click(); return true;`);
  await sleep(650);
  const created = await exec(`return [...document.querySelectorAll('[data-tax-adj-toggle]')].map((r)=>r.dataset.taxAdjToggle).find((id)=>id && id !== 'ADJ-2026-0001' && id !== 'ADJ-2026-0002' && id !== 'ADJ-2026-0003' && id !== 'ADJ-2026-0004' && id !== 'ADJ-2026-0005' && id !== 'ADJ-2026-0006') || ''`);
  assert(created, 'Posted tax adjustment was not created');
  await exec(`document.querySelector('[data-tax-adj-toggle="'+arguments[0]+'"]').click(); return true;`, [created]);
  await sleep(350);
  const postedMenu = await exec(`return document.querySelector('.form-menu .menu')?.textContent || ''`);
  assert(!/Cancel entry/i.test(postedMenu), `Posted tax voucher still offers destructive cancellation: ${postedMenu}`);
  assert(/Create reversing draft/i.test(postedMenu), `Posted tax voucher has no linked reversal action: ${postedMenu}`);
  assert((await exec(`return document.body.innerText`)).includes('Posted voucher.'), 'Posted voucher is not labelled read-only');
  await exec(`document.querySelector('[data-tax-entry-action="reverse"]').click(); return true;`);
  await sleep(400);
  const reversal = await exec(`const p=new URLSearchParams(location.hash.slice(1)); const f=document.querySelector('[data-tax-entry-form]'); return {id:p.get('code'),reason:f?.querySelector('[name=reason]')?.value||'',direction:f?.querySelector('[name=adjDirection]')?.value||'',callout:document.body.innerText.includes('Linked correction of ${created}')};`);
  assert(reversal.id && reversal.id !== created, `Reversing draft did not open a new document: ${JSON.stringify(reversal)}`);
  assert(reversal.reason.includes('Reversal of ' + created), `Reversing draft lost the original link: ${reversal.reason}`);
  assert(reversal.direction === 'increase', `Reversing draft did not reverse the direction: ${reversal.direction}`);
  assert(reversal.callout, 'Reversing draft does not show its original voucher');
  await exec(`document.querySelector('[data-tax-entry-action="submit"]').click(); return true;`);
  await sleep(650);
  await nav('module=tax&tab=adjustments');
  const rows = await exec(`return [...document.querySelectorAll('[data-tax-adj-toggle]')].map((r)=>r.innerText.replace(/\\s+/g,' '))`);
  assert(rows.some((r) => r.includes(created) && r.includes('Posted')), `Original posted adjustment disappeared: ${rows.join(' | ')}`);
  assert(rows.some((r) => r.includes('Reversal of ' + created) && r.includes('Posted')), `Linked reversal was not retained: ${rows.join(' | ')}`);
  await nav('module=reports&tab=trial');
  await sleep(350);
  assert(await exec(`return document.body.innerText.includes('Full ledger reconciles')`), 'Tax correction left the trial balance unreconciled');
}

async function custodyScenario() {
  const showInvoices = async () => {
    await nav('module=sales&tab=invoices');
    if (await exec(`return Boolean(document.querySelector('[data-inv-tab="sales:invoices"]'))`)) {
      await exec(`document.querySelector('[data-inv-tab="sales:invoices"]').click(); return true;`);
      await sleep(300);
    }
  };
  const newInvoice = async () => {
    await showInvoices();
    await exec(`[...document.querySelectorAll('button')].find((b)=>b.textContent.trim()==='New sales invoice').click(); return true;`);
    await sleep(300);
    await exec(`const f=document.querySelector('[data-invoice-form=sales]'); const set=(n,v)=>{const e=f.querySelector('[name="'+n+'"]'); if(e){e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}}; set('party','Atlas Studio'); const tr=document.querySelector('[data-inv-line]'); const sl=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}; sl('item','ITM-PACK'); sl('qty','1'); sl('price','42'); sl('tax','10'); document.querySelector('[data-inv-save]').click(); return true;`);
    await sleep(550);
    const id = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
    await exec(`document.querySelector('[data-inv-menu-stock]').click(); return true;`);
    await sleep(350);
    await exec(`const f=document.querySelector('[data-invoice-stock-form=sales]'); f.querySelector('[data-invoice-stock-qty]').value='1'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
    await sleep(550);
    return id;
  };
  const seenReturns = new Set();
  const makeReturn = async (invoiceId, condition) => {
    await showInvoices();
    await sleep(250);
    await exec(`const tr=[...document.querySelectorAll('tbody tr')].find((r)=>r.textContent.includes(arguments[0]) && r.querySelector('[data-inv-return]')); const b=tr?.querySelector('[data-inv-return]'); if(!b) throw new Error('return action missing'); b.click(); return true;`, [invoiceId]);
    await sleep(350);
    await exec(`const f=document.querySelector('[data-return-form=sales]'); const c=f.querySelector('[data-ret-field=condition]'); if(!c) throw new Error('custody control missing'); c.value=arguments[0]; c.dispatchEvent(new Event('change',{bubbles:true})); f.querySelector('[data-ret-field=returnQty]').value='1'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`, [condition]);
    await sleep(600);
    await nav('module=sales&tab=invoices');
    await exec(`document.querySelector('[data-inv-tab="sales:returns"]').click(); return true;`);
    await sleep(350);
    const ids = await exec(`return [...document.querySelectorAll('[data-inv-open-return]')].map((b)=>b.dataset.invOpenReturn)`);
    const created = ids.find((entry) => !seenReturns.has(entry));
    assert(created, `New return was not listed: ${ids.join(' | ')}`);
    ids.forEach((entry) => seenReturns.add(entry));
    await exec(`document.querySelector('[data-inv-open-return="'+arguments[0]+'"]').click(); return true;`, [created]);
    await sleep(350);
    return exec(`return {title:document.querySelector('.panel-head h2')?.textContent||'',body:document.body.innerText}`);
  };

  const damagedInvoice = await newInvoice();
  assert(damagedInvoice, 'Damaged-return invoice was not created');
  const damaged = await makeReturn(damagedInvoice, 'damaged');
  assert(damaged.title.includes('Sales return') && damaged.body.includes('Damaged — written off'), `Damaged custody was not retained: ${damaged.title}`);
  assert(damaged.body.includes('404001') && damaged.body.includes('102001'), 'Damaged return did not reverse revenue and the receivable');
  assert(!damaged.body.includes('103001') && !damaged.body.includes('501001'), 'Damaged return wrongly reversed inventory and cost of sales');
  assert(damaged.body.includes('Balanced effects'), 'Damaged return effects are not retained and balanced');

  const sellableInvoice = await newInvoice();
  assert(sellableInvoice && sellableInvoice !== damagedInvoice, 'Second invoice was not created');
  const sellable = await makeReturn(sellableInvoice, 'sellable');
  assert(sellable.body.includes('Sellable — restocked'), `Sellable custody was not retained: ${sellable.title}`);
  assert(sellable.body.includes('103001') && sellable.body.includes('501001'), 'Sellable return did not reverse inventory and cost of sales');
  assert(sellable.body.includes('Balanced effects'), 'Sellable return effects are not retained and balanced');
}

async function dimensionsScenario() {
  await nav('module=accounting&tab=ledger');
  await sleep(400);
  await exec(`const col=document.querySelector('[data-gl-col=\"project\"]'); col.checked=true; col.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(400);
  await exec(`document.querySelector('[data-glpf=\"project\"]').click(); return true;`);
  await sleep(200);
  await exec(`const box=document.querySelector('[data-glpp=\"project\"] input[value=\"PRJ-FALCON\"]'); box.checked=true; document.querySelector('[data-glpapply=\"project\"]').click(); return true;`);
  await sleep(500);
  const rows = await exec(`return [...document.querySelectorAll('table.gl-table tbody tr[data-gl-row]')].map((r)=>({project:r.querySelector('.col-project')?.textContent.trim()||'',debit:r.querySelector('.col-debit')?.textContent.trim()||''}))`);
  assert(rows.length > 0, 'Project filter returned no ledger lines');
  assert(rows.every((r) => r.project === 'PRJ-FALCON'), `Project filter is not applied at line level: ${rows.map((r) => r.project).slice(0, 8).join(' | ')}`);
  const totals = await exec(`return [...document.querySelectorAll('table.gl-table tfoot td.numeric')].map((x)=>x.textContent.trim())`);
  const sum = rows.reduce((n, r) => n + Number(String(r.debit).replace(/[^0-9.-]/g, '') || 0), 0);
  assert(totals[0] && Math.abs(Number(String(totals[0]).replace(/[^0-9.-]/g, '')) - sum) < 0.02, `Line-level debit total does not equal visible rows: ${totals.join(' | ')}`);
  await nav('module=inventory&tab=balances');
  await sleep(350);
  const inventoryRecon = await exec(`return document.querySelector('.silent-chips')?.innerText || ''`);
  assert(inventoryRecon.includes('difference 0.00'), `Inventory subledger does not reconcile to the ledger: ${inventoryRecon}`);
  await nav('module=accounting&tab=ledger');
}

async function approvalScenario() {
  await nav('module=settings&tab=accounting');
  await sleep(300);
  await exec(`document.querySelector('[data-setup-tab="approval"]').click(); return true;`);
  await sleep(200);
  await exec(`const f=document.querySelector('[data-settings-save="approvals"]'); f.querySelector('[name=reviewAbove]').value='1'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(300);
  await nav('module=sales&tab=invoices');
  await sleep(250);
  await exec(`[...document.querySelectorAll('button')].find((b)=>b.textContent.trim()==='New sales invoice').click(); return true;`);
  await sleep(250);
  await exec(`const f=document.querySelector('[data-invoice-form=sales]'); const set=(n,v)=>{const e=f.querySelector('[name="'+n+'"]'); if(e){e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}}; set('party','Atlas Studio'); const tr=document.querySelector('[data-inv-line]'); const sl=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}; sl('item','ITM-PACK'); sl('qty','1'); sl('price','42'); sl('tax','10'); document.querySelector('[data-inv-save]').click(); return true;`);
  await sleep(500);
  const id = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  const switchUser = async (userId) => {
    await exec(`window.confirm=()=>true; const s=document.querySelector('#demo-user'); s.value=arguments[0]; s.dispatchEvent(new Event('change',{bubbles:true})); return true;`, [userId]);
    await sleep(400);
  };
  await switchUser('u-manager');
  await nav('module=approvals&tab=pending');
  await sleep(350);
  await exec(`const tr=[...document.querySelectorAll('[data-apr-open]')].find((r)=>r.textContent.includes(arguments[0])); if(!tr) throw new Error('approval row missing'); tr.click(); return true;`, [id]);
  await sleep(300);
  await exec(`const f=document.querySelector('[data-apr-form]'); f.querySelector('[name=remark]').value='Regression correction'; document.querySelector('[data-apr-action="return"]').click(); return true;`);
  await sleep(350);
  await switchUser('u-owner');
  await nav('module=approvals&tab=returned');
  await sleep(350);
  await exec(`const tr=[...document.querySelectorAll('[data-apr-open]')].find((r)=>r.textContent.includes(arguments[0])); if(!tr) throw new Error('returned row missing'); tr.click(); return true;`, [id]);
  await sleep(300);
  await exec(`document.querySelector('[data-apr-action="resubmit"]')?.click(); return true;`);
  await sleep(350);
  await switchUser('u-manager');
  await nav('module=approvals&tab=pending');
  await sleep(350);
  await exec(`const tr=[...document.querySelectorAll('[data-apr-open]')].find((r)=>r.textContent.includes(arguments[0])); if(!tr) throw new Error('resubmitted row missing'); tr.click(); return true;`, [id]);
  await sleep(300);
  await exec(`document.querySelector('[data-apr-action="approve"]')?.click(); return true;`);
  await sleep(400);
  const approved = await exec(`return document.body.innerText.includes('approved')`);
  assert(approved, 'Approval did not complete after return/resubmit');
}


async function twoStageApprovalScenario() {
  await nav('module=settings&tab=accounting');
  await sleep(350);
  await exec(`document.querySelector('[data-setup-tab="approval"]').click(); return true;`);
  await sleep(300);
  await exec(`const f=document.querySelector('[data-settings-save="approvals"]'); f.querySelector('[name=reviewAbove]').value='1'; f.querySelector('[name=stages]').value='2'; f.querySelector('[name=secondAbove]').value='0'; f.querySelector('[name=secondApprover]').value='F. Manager'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(350);
  await nav('module=sales&tab=invoices');
  await exec(`[...document.querySelectorAll('.page-heading button')].find((b)=>b.textContent.trim()==='New sales invoice').click(); return true;`);
  await sleep(300);
  await exec(`const f=document.querySelector('[data-invoice-form=sales]'); const set=(n,v)=>{const e=f.querySelector('[name="'+n+'"]'); if(e){e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}}; set('party','Atlas Studio'); const tr=document.querySelector('[data-inv-line]'); const sl=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}; sl('item','ITM-PACK'); sl('qty','1'); sl('price','42'); sl('tax','10'); document.querySelector('[data-inv-save]').click(); return true;`);
  await sleep(600);
  const id = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  await exec(`window.confirm=()=>true; const s=document.querySelector('#demo-user'); s.value='u-manager'; s.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(450);
  await nav('module=approvals&tab=pending');
  await sleep(350);
  await exec(`const tr=[...document.querySelectorAll('[data-apr-open]')].find((r)=>r.textContent.includes(arguments[0])); if(!tr) throw new Error('two-stage approval row missing'); tr.click(); return true;`, [id]);
  await sleep(300);
  await exec(`document.querySelector('[data-apr-action="approve"]').click(); return true;`);
  await sleep(400);
  const stage = await exec(`return document.body.innerText`);
  assert(stage.includes('stage 2 of 2') && stage.includes('pending'), 'First approval did not advance to stage two');
  await exec(`document.querySelector('[data-apr-action="approve"]').click(); return true;`);
  await sleep(450);
  const done = await exec(`return document.body.innerText`);
  assert(done.includes('approved'), 'Second-stage approval did not complete');
}

async function failureScenario() {
  await nav('module=inventory&tab=movements');
  await exec(`[...document.querySelectorAll('button')].find((b)=>b.textContent.trim()==='New inventory entry').click(); return true;`);
  await sleep(250);
  await exec(`const f=document.querySelector('[data-ops-form=ledger]'); f.querySelector('[name=direction]').value='issue'; const tr=document.querySelector('[data-ops-line]'); tr.querySelector('[data-ops-field=item]').value='ITM-INK'; tr.querySelector('[data-ops-field=qty]').value='999999'; tr.querySelector('[data-ops-field=cost]').value='1'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(400);
  const result = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',hash:location.hash}`);
  assert(result.toast.includes('Cannot issue'), `Failure was not explained: ${result.toast}`);
  assert(result.hash.includes('form=inventory-entry'), 'Failed stock issue did not remain on the form');
}


async function lifecycleScenario() {
  await nav('module=sales&tab=invoices&mode=editor&form=invoice');
  await sleep(400);
  await exec(`window.confirm=()=>true; const f=document.querySelector('[data-invoice-form=sales]'); f.querySelector('[name=party]').value='Atlas Studio'; const tr=document.querySelector('[data-inv-line]'); const set=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));}; set('item','ITM-PACK'); set('qty','1'); set('price','25'); set('tax','10'); document.querySelector('[data-inv-save]').click(); return true;`);
  await sleep(650);
  const id = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  assert(id, 'Lifecycle invoice was not created');
  await exec(`document.querySelector('[data-inv-menu-cancel]')?.click(); return true;`);
  await sleep(550);
  const cancelled = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(cancelled.toast.includes('cancelled') && /Cancelled/i.test(cancelled.body), `Invoice cancellation did not retain a cancelled state: ${cancelled.toast}`);
  await exec(`document.querySelector('[data-inv-row-delete="'+arguments[0]+'"]')?.click(); return true;`, [id]);
  await sleep(500);
  const deleted = await exec(`return document.querySelector('#toast')?.textContent||''`);
  assert(deleted.includes('removed from ordinary registers'), `Logical deletion did not complete: ${deleted}`);
  await nav('module=sales&tab=invoices');
  await sleep(400);
  assert(!(await exec(`return [...document.querySelectorAll('[data-inv-row]')].some((r)=>r.innerText.includes(arguments[0]))`, [id])), 'Deleted invoice remained visible in the ordinary register');
  await exec(`document.querySelector('[data-action=search]').click(); return true;`);
  await sleep(200);
  await exec(`const i=document.querySelector('#global-search'); i.value=arguments[0]; i.dispatchEvent(new Event('input',{bubbles:true})); return true;`, [id]);
  await sleep(350);
  assert(!(await exec(`return [...document.querySelectorAll('.search-result')].some((r)=>r.innerText.includes(arguments[0]))`, [id])), 'Deleted invoice remained discoverable in global search');
}

async function paymentLifecycleScenario() {
  await nav('module=sales&tab=invoices&mode=editor&form=invoice');
  await sleep(400);
  await exec(`window.confirm=()=>true; const f=document.querySelector('[data-invoice-form=sales]'); f.querySelector('[name=party]').value='Atlas Studio'; const plan=f.querySelector('[name=commissionPlan]'); if(plan){plan.value='CP-SALES'; plan.dispatchEvent(new Event('change',{bubbles:true}));} const tr=document.querySelector('[data-inv-line]'); const set=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));}; set('item','ITM-PACK'); set('qty','1'); set('price','100'); set('tax','0'); document.querySelector('[data-inv-save]').click(); return true;`);
  await sleep(650);
  const invoiceId = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  assert(invoiceId, 'Commission invoice was not created');
  await exec(`document.querySelector('[data-inv-menu-payment]').click(); return true;`);
  await sleep(400);
  await exec(`const sel=document.querySelector('[data-line-field="account"]'); const options=[...sel.options].filter((o)=>o.value); if(!options.length) throw new Error('no cash account'); sel.value=options[0].value; sel.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await exec(`document.querySelector('[data-pay-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  const saved = await exec(`return {toast:document.querySelector('#toast')?.textContent||'', ids:[...document.querySelectorAll('[data-pay-open]')].map((r)=>r.dataset.payOpen)}`);
  assert(/Saved/.test(saved.toast), `Receipt was not saved: ${JSON.stringify(saved)}`);
  const paymentId = saved.ids.find((id) => /RCPT|PAY/.test(id)) || saved.ids[0];
  assert(paymentId, 'Saved receipt is missing from the payment register');
  await exec(`document.querySelector('[data-pay-open="'+arguments[0]+'"]')?.click(); return true;`, [paymentId]);
  await sleep(350);
  await exec(`document.querySelector('[data-pay-cancel-rec]')?.click(); return true;`);
  await sleep(500);
  const cancelled = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',hash:location.hash}`);
  assert(cancelled.toast.includes('cancelled'), `Receipt cancellation did not complete: ${JSON.stringify(cancelled)}`);
  await nav('module=people&tab=commissions');
  await sleep(400);
  const commissionState = await exec(`return document.body.innerText`);
  assert(/recover|partly-earned|earned/i.test(commissionState), 'Commission workspace did not retain collection/recovery state after receipt cancellation');
  await nav('module=accounting&tab=payments');
  await sleep(350);
  await exec(`document.querySelector('[data-pay-open="'+arguments[0]+'"]')?.click(); return true;`, [paymentId]);
  await sleep(350);
  await exec(`document.querySelector('[data-pay-delete-rec]')?.click(); return true;`);
  await sleep(500);
  const deleted = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',visible:[...document.querySelectorAll('[data-pay-open]')].some((r)=>r.dataset.payOpen===arguments[0])}`, [paymentId]);
  assert(deleted.toast.includes('removed from ordinary registers') && !deleted.visible, `Receipt logical deletion failed: ${JSON.stringify(deleted)}`);
  await nav('module=reports&tab=trial');
  await sleep(350);
  assert(await exec(`return document.body.innerText.includes('Full ledger reconciles')`), 'Payment cancellation/recovery left the trial balance unreconciled');
}

async function historicalScenario() {
  await nav('module=sales&tab=invoices');
  await exec(`[...document.querySelectorAll('button')].find((b)=>b.textContent.trim()==='New sales invoice').click(); return true;`);
  await sleep(300);
  await exec(`const f=document.querySelector('[data-invoice-form=sales]'); const set=(n,v)=>{const e=f.querySelector('[name="'+n+'"]'); if(e){e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}}; set('party','Atlas Studio'); const tr=document.querySelector('[data-inv-line]'); const sl=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}; sl('item','ITM-PACK'); sl('qty','1'); sl('price','42'); sl('tax','10'); document.querySelector('[data-inv-save]').click(); return true;`);
  await sleep(500);
  await nav('module=reports&tab=profit');
  const before = await exec(`return [...document.querySelectorAll('.statement-line')].map((x)=>x.textContent.replace(/\\s+/g,' ').trim()).find((t)=>t.startsWith('402001'))||''`);
  await nav('module=inventory&tab=items&mode=editor&code=ITM-PACK');
  await sleep(300);
  await exec(`const f=document.querySelector('[data-item-form]'); const s=f?.querySelector('[name=income]'); if(!s) throw new Error('item account select missing'); s.value='403001'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(400);
  await nav('module=reports&tab=profit');
  const after = await exec(`return [...document.querySelectorAll('.statement-line')].map((x)=>x.textContent.replace(/\\s+/g,' ').trim()).find((t)=>t.startsWith('402001'))||''`);
  assert(before && before === after, `Posted invoice history changed after item default edit: ${before} -> ${after}`);
}


async function formsScenario() {
  await nav('module=settings&tab=forms');
  await sleep(450);
  const initial = await exec(`return {forms:document.querySelectorAll('.forms-register tbody tr').length,register:!!document.querySelector('.custom-fields-register'),fieldForm:!!document.querySelector('[data-field-form]')}`);
  assert(initial.forms === 34 && initial.register && initial.fieldForm, `Forms workspace is incomplete: ${JSON.stringify(initial)}`);
  await exec(`const row=[...document.querySelectorAll('[data-layout-row]')].find((r)=>r.dataset.layoutRow==='notes'); row.querySelector('[data-layout-visible]').checked=false; row.querySelector('[data-layout-order]').value='1'; document.querySelector('[data-form-layout-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('version 2'), 'Standard form layout did not save one versioned change');
  await nav('module=accounting&tab=parties&mode=editor&code=CUS-101');
  await sleep(450);
  assert(await exec(`const label=[...document.querySelectorAll('[data-party-form] label')].find((l)=>l.querySelector('[name=notes]')); return Boolean(label?.hidden);`), 'Standard field visibility did not apply to the Party form');
  await nav('module=settings&tab=forms');
  await sleep(400);
  await exec(`document.querySelector('[data-form-layout-reset]').click(); return true;`);
  await sleep(400);
  const addField = async (form, name, type, required, options, help) => {
    await exec(`const f=document.querySelector('[data-field-form]'); const set=(n,v)=>{const el=f.querySelector('[name="'+n+'"]'); if(!el)throw new Error('missing '+n); el.value=v; el.dispatchEvent(new Event('change',{bubbles:true}));}; set('form',arguments[0]); set('name',arguments[1]); set('type',arguments[2]); set('required',arguments[3]); set('options',arguments[4]); set('help',arguments[5]); f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`, [form, name, type, required, options, help]);
    await sleep(450);
  };
  await addField('Party', 'Relationship tier', 'Choice', 'yes', 'Gold, Silver, Standard', 'Commercial relationship band');
  await addField('Item', 'Shelf note', 'Text', 'no', '', 'Where the item is stored');
  await addField('Cash / bank sub-account', 'Signatory note', 'Text', 'no', '', 'Who may authorise payments');
  const added = await exec(`return [...document.querySelectorAll('.custom-fields-register tbody tr')].map((r)=>r.innerText)`);
  assert(added.some((r) => r.includes('Relationship tier') && r.includes('Choice') && r.includes('Version') === false && r.includes('1')), `Choice field was not registered: ${added.join(' | ')}`);
  assert(added.some((r) => r.includes('Shelf note')) && added.some((r) => r.includes('Signatory note')), 'Item or cash custom field was not registered');
  await exec(`const row=[...document.querySelectorAll('.custom-fields-register tbody tr')].find((r)=>r.innerText.includes('Relationship tier')); row.querySelector('[data-cf-edit]').click(); return true;`);
  await sleep(350);
  await exec(`const f=document.querySelector('[data-field-form]'); f.querySelector('[name=help]').value='Commercial relationship band, reviewed annually'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(450);
  const edited = await exec(`const row=[...document.querySelectorAll('.custom-fields-register tbody tr')].find((r)=>r.innerText.includes('Relationship tier')); return row?.innerText||''`);
  assert(edited.includes('2'), `Field edit did not create version 2: ${edited}`);
  await nav('module=accounting&tab=parties&mode=editor&code=CUS-101');
  await sleep(450);
  const partyField = await exec(`const el=document.querySelector('[name="custom_relationship_tier"]'); return {present:!!el, required:el?.required, options:[...(el?.querySelectorAll('option')||[])].map((o)=>o.value)}`);
  assert(partyField.present && partyField.required && partyField.options.includes('Gold'), `Party custom field is missing or not required: ${JSON.stringify(partyField)}`);
  await exec(`const f=document.querySelector('[data-party-form]'); f.querySelector('[name="custom_relationship_tier"]').value='Gold'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await nav('module=accounting&tab=parties&mode=editor&code=CUS-101');
  await sleep(400);
  assert((await exec(`return document.querySelector('[name="custom_relationship_tier"]')?.value||''`)) === 'Gold', 'Party custom field value was not retained');
  await nav('module=inventory&tab=items&mode=editor&code=ITM-PACK');
  await sleep(450);
  await exec(`const f=document.querySelector('[data-item-form]'); const el=f.querySelector('[name="custom_shelf_note"]'); if(!el)throw new Error('item custom field missing'); el.value='Aisle 4'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await nav('module=inventory&tab=items&mode=editor&code=ITM-PACK');
  await sleep(400);
  assert((await exec(`return document.querySelector('[name="custom_shelf_note"]')?.value||''`)) === 'Aisle 4', 'Item custom field value was not retained');
  await nav('module=accounting&tab=cash&mode=editor&code=CB-0001');
  await sleep(450);
  await exec(`const f=document.querySelector('[data-cash-form]'); const el=f.querySelector('[name="custom_signatory_note"]'); if(!el)throw new Error('cash custom field missing'); el.value='Finance manager'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await nav('module=accounting&tab=cash&mode=editor&code=CB-0001');
  await sleep(400);
  assert((await exec(`return document.querySelector('[name="custom_signatory_note"]')?.value||''`)) === 'Finance manager', 'Cash custom field value was not retained');
  await nav('module=settings&tab=forms');
  await sleep(400);
  await addField('Tax rule', 'Filing note', 'Text', 'no', '', 'Internal filing note');
  await addField('POS profile', 'Franchise code', 'Text', 'no', '', 'External franchise identifier');
  await nav('module=tax&tab=rules&mode=editor&code=TAX-0001');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[name="custom_filing_note"]'))`), 'Tax rule custom field was not rendered');
  await exec(`const f=document.querySelector('[data-tax-form]'); f.querySelector('[name="custom_filing_note"]').value='Filed with November return'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await nav('module=tax&tab=rules&mode=editor&code=TAX-0001');
  await sleep(400);
  assert((await exec(`return document.querySelector('[name="custom_filing_note"]')?.value||''`)) === 'Filed with November return', 'Tax rule custom field value was not retained');
  await nav('module=pos&tab=profiles&mode=editor&form=profile&code=POS-01');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[name="custom_franchise_code"]'))`), 'POS profile custom field was not rendered');
  await exec(`const f=document.querySelector('[data-pos-profile]'); f.querySelector('[name="custom_franchise_code"]').value='FR-01'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  await nav('module=pos&tab=profiles&mode=editor&form=profile&code=POS-01');
  await sleep(450);
  assert((await exec(`return document.querySelector('[name="custom_franchise_code"]')?.value||''`)) === 'FR-01', 'POS profile custom field value was not retained');
  await nav('module=accounting&tab=parties');
  await sleep(400);
  const partyRegister = await exec(`return document.body.innerText`);
  assert(partyRegister.includes('Relationship tier') && partyRegister.includes('Gold'), 'Party custom field was not exposed in the party register');
  await nav('module=inventory&tab=items');
  await sleep(400);
  const itemRegister = await exec(`return document.body.innerText`);
  assert(itemRegister.includes('Shelf note') && itemRegister.includes('Aisle 4'), 'Item custom field was not exposed in the item register');
  await nav('module=accounting&tab=cash');
  await sleep(400);
  const cashRegister = await exec(`return document.body.innerText`);
  assert(cashRegister.includes('Signatory note') && cashRegister.includes('Finance manager'), 'Cash custom field was not exposed in the cash register');
  await nav('module=tax&tab=rules');
  await sleep(400);
  const taxRegister = await exec(`return document.body.innerText`);
  assert(taxRegister.includes('Filing note') && taxRegister.includes('Filed with November return'), 'Tax custom field was not exposed in the tax register');
  await nav('module=pos&tab=profiles');
  await sleep(400);
  const posRegister = await exec(`return document.body.innerText`);
  assert(posRegister.includes('Franchise code') && posRegister.includes('FR-01'), 'POS profile custom field was not exposed in the POS register');
  await nav('module=reports&tab=custom');
  await sleep(450);
  await exec(`const sel=document.querySelector('[data-custom-report-form] select[name=form]'); sel.value='Party'; sel.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(450);
  const customReport = await exec(`return {body:document.body.innerText,headers:[...document.querySelectorAll('thead th')].map((x)=>x.innerText)}`);
  assert(customReport.body.includes('Custom field report') && customReport.headers.includes('Relationship tier') && customReport.body.includes('Gold'), `Custom field report did not show the configured value: ${JSON.stringify(customReport)}`);
  await nav('module=settings&tab=forms');
  await sleep(400);
  await addField('Warehouse', 'Dock note', 'Text', 'no', '', 'Receiving dock instruction');
  await addField('Tax entry', 'Filing batch', 'Text', 'no', '', 'Internal filing batch');
  await addField('WIP release', 'Release note', 'Text', 'no', '', 'Reason for the selected destination');
  await addField('Employment contract', 'Contract note', 'Text', 'no', '', 'Internal contract note');
  await addField('Account group', 'Group note', 'Text', 'no', '', 'Internal group note');
  await addField('Tax authority', 'Authority note', 'Text', 'no', '', 'Internal authority note');
  await addField('Payroll run', 'Run note', 'Text', 'no', '', 'Internal payroll note');
  await addField('Attendance', 'Attendance note', 'Text', 'no', '', 'Internal attendance note');
  await addField('Commission', 'Commission note', 'Text', 'no', '', 'Internal commission note');
  await nav('module=inventory&tab=warehouses&mode=editor&form=warehouse&code=WH-KHI');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[name="custom_dock_note"]'))`), 'Warehouse custom field was not rendered');
  await exec(`const f=document.querySelector('[data-ops-form=warehouse]'); f.querySelector('[name="custom_dock_note"]').value='Use dock 3'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await nav('module=inventory&tab=warehouses&mode=editor&form=warehouse&code=WH-KHI');
  await sleep(400);
  assert((await exec(`return document.querySelector('[name="custom_dock_note"]')?.value||''`)) === 'Use dock 3', 'Warehouse custom field value was not retained');
  await nav('module=tax&tab=adjustments&mode=editor&form=entry');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[name="custom_filing_batch"]'))`), 'Tax entry custom field was not rendered');
  await nav('module=wip&tab=release&mode=editor&form=release');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[name="custom_release_note"]'))`), 'WIP release custom field was not rendered');
  await nav('module=people&tab=contracts&mode=editor&form=contract');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[name="custom_contract_note"]'))`), 'Employment contract custom field was not rendered');
  await nav('module=accounting&tab=coa&mode=editor&form=group');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[name="custom_group_note"]'))`), 'Account group custom field was not rendered');
  await nav('module=tax&tab=authorities&mode=editor&form=authority');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[name="custom_authority_note"]'))`), 'Tax authority custom field was not rendered');
  await nav('module=people&tab=payroll&mode=editor&form=run');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[name="custom_run_note"]'))`), 'Payroll run custom field was not rendered');
  await nav('module=people&tab=attendance&mode=editor&form=attendance');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[name="custom_attendance_note"]'))`), 'Attendance custom field was not rendered');
  await nav('module=people&tab=commissions&mode=editor&form=commission');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[name="custom_commission_note"]'))`), 'Commission custom field was not rendered');
  await nav('module=settings&tab=forms');
  await sleep(400);
  await addField('Sales invoice', 'Customer PO', 'Text', 'no', '', 'Customer purchase order');
  await nav('module=sales&tab=invoices');
  await sleep(400);
  await exec(`[...document.querySelectorAll('button')].find((b)=>b.textContent.trim()==='New sales invoice').click(); return true;`);
  await sleep(400);
  await exec(`const f=document.querySelector('[data-invoice-form=sales]'); const set=(n,v)=>{const el=f.querySelector('[name="'+n+'"]'); if(el){el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));}}; set('party','Atlas Studio'); const tr=document.querySelector('[data-inv-line]'); const sl=(k,v)=>{const el=tr.querySelector('[data-inv-field="'+k+'"]'); el.value=v; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true}));}; sl('item','ITM-PACK'); sl('qty','1'); sl('price','42'); sl('tax','10'); return true;`);
  await sleep(250);
  await exec(`const f=document.querySelector('[data-invoice-form=sales]'); f.querySelector('[name="custom_customer_po"]').value='PO-7788'; document.querySelector('[data-inv-draft]').click(); return true;`);
  await sleep(750);
  const customInvoice = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')||''`);
  assert(/^SI-/.test(customInvoice), `Invoice with custom field was not saved: ${customInvoice}`);
  await nav(`module=sales&tab=invoices&mode=editor&form=invoice&code=${customInvoice}`);
  await sleep(550);
  assert((await exec(`return document.querySelector('[data-invoice-form=sales] [name="custom_customer_po"]')?.value||''`)) === 'PO-7788', 'Invoice custom field value was not retained after reopening the draft');
  await nav('module=sales&tab=invoices');
  await sleep(450);
  const invoiceRegisterCustom = await exec(`return {body:document.body.innerText,headers:[...document.querySelectorAll('table.inv-register thead th .sortable')].map((x)=>x.textContent.replace(/[▲▼↕]/g,'').trim())}`);
  assert(invoiceRegisterCustom.headers.includes('Customer PO') && invoiceRegisterCustom.body.includes('PO-7788'), `Invoice custom field was not exposed in the invoice register: ${JSON.stringify(invoiceRegisterCustom)}`);
  await nav('module=settings&tab=forms');
  await sleep(400);
  await exec(`const f=document.querySelector('[data-field-form]'); const set=(n,v)=>{const el=f.querySelector('[name="'+n+'"]'); el.value=v; el.dispatchEvent(new Event('change',{bubbles:true}));}; set('form','Journal entry'); set('name','Line memo'); set('type','Text'); set('scope','line'); f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(450);
  await nav('module=accounting&tab=journals&mode=editor');
  await sleep(500);
  assert(await exec(`return Boolean(document.querySelector('[data-journal-custom]'))`), 'Journal line-level custom field was not rendered');
  await nav('module=accounting&tab=journals');
  await sleep(450);
  assert(!(await exec(`return [...document.querySelectorAll('thead th')].some((x)=>x.innerText.trim()==='Line memo')`)), 'Line-level custom field leaked into the journal header register');
  await nav('module=settings&tab=forms');
  await sleep(400);
  await exec(`const row=[...document.querySelectorAll('.custom-fields-register tbody tr')].find((r)=>r.innerText.includes('Relationship tier')); row.querySelector('[data-cf-archive]').click(); return true;`);
  await sleep(450);
  assert((await exec(`return [...document.querySelectorAll('.custom-fields-register tbody tr')].find((r)=>r.innerText.includes('Relationship tier'))?.innerText.includes('Archived')`)), 'Archived custom field state was not retained');
  await nav('module=accounting&tab=parties&mode=editor&code=CUS-101');
  await sleep(400);
  assert(!(await exec(`return Boolean(document.querySelector('[name="custom_relationship_tier"]'))`)), 'Archived custom field still appears on the form');
  await nav('module=settings&tab=forms');
  await sleep(400);
  await exec(`const row=[...document.querySelectorAll('.custom-fields-register tbody tr')].find((r)=>r.innerText.includes('Relationship tier')); row.querySelector('[data-cf-restore]').click(); return true;`);
  await sleep(450);
  await nav('module=accounting&tab=parties&mode=editor&code=CUS-101');
  await sleep(400);
  assert((await exec(`return document.querySelector('[name="custom_relationship_tier"]')?.value||''`)) === 'Gold', 'Restored custom field lost its retained value');
}

async function registersScenario() {
  await nav('module=accounting&tab=parties');
  await sleep(450);
  assert(await exec(`return [...document.querySelectorAll('table thead th')].some((th)=>th.textContent.includes('Group'))`), 'Party register has no Group column');
  await exec(`const c=document.querySelector('[data-party-col="group"]'); c.checked=false; c.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(350);
  assert(!(await exec(`return [...document.querySelectorAll('table thead th')].some((th)=>th.textContent.includes('Group'))`)), 'Party column chooser did not hide Group');
  await exec(`const c=document.querySelector('[data-party-col="group"]'); c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(300);
  assert(/parties · page \d+ of \d+/.test(await exec(`return [...document.querySelectorAll('.table-footer')].map((x)=>x.innerText).find((t)=>/parties · page/.test(t))||''`)), 'Party paging footer is missing');
  await nav('module=sales&tab=invoices');
  await sleep(400);
  await exec(`document.querySelector('[data-inv-tab="sales:returns"]').click(); return true;`);
  await sleep(400);
  assert(await exec(`return [...document.querySelectorAll('table thead th')].some((th)=>th.textContent.includes('Reason'))`), 'Return register has no Reason column');
  await exec(`const c=document.querySelector('[data-return-col="reason"]'); c.checked=false; c.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(350);
  assert(!(await exec(`return [...document.querySelectorAll('table thead th')].some((th)=>th.textContent.includes('Reason'))`)), 'Return column chooser did not hide Reason');
  assert(/returns · page \d+ of \d+/.test(await exec(`return [...document.querySelectorAll('.table-footer')].map((x)=>x.innerText).find((t)=>/returns · page/.test(t))||''`)), 'Return paging footer is missing');
  await nav('module=inventory&tab=batches');
  await sleep(450);
  assert(await exec(`return [...document.querySelectorAll('table thead th')].some((th)=>th.textContent.includes('Expiry'))`), 'Batch register has no Expiry column');
  await exec(`const c=document.querySelector('[data-batch-col="expiry"]'); c.checked=false; c.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(350);
  assert(!(await exec(`return [...document.querySelectorAll('table thead th')].some((th)=>th.textContent.includes('Expiry'))`)), 'Batch column chooser did not hide Expiry');
  assert(/batches · page \d+ of \d+/.test(await exec(`return [...document.querySelectorAll('.table-footer')].map((x)=>x.innerText).find((t)=>/batches · page/.test(t))||''`)), 'Batch paging footer is missing');
  await nav('module=inventory&tab=items');
  await sleep(400);
  assert(/items · page \d+ of \d+/.test(await exec(`return [...document.querySelectorAll('.table-footer')].map((x)=>x.innerText).find((t)=>/items · page/.test(t))||''`)), 'Item paging footer is missing');
  await nav('module=accounting&tab=cash');
  await sleep(400);
  assert(/accounts · page \d+ of \d+/.test(await exec(`return [...document.querySelectorAll('.table-footer')].map((x)=>x.innerText).find((t)=>/accounts · page/.test(t))||''`)), 'Cash/bank paging footer is missing');
  await nav('module=people&tab=commissions');
  await sleep(400);
  assert(/commissions · page \d+ of \d+/.test(await exec(`return [...document.querySelectorAll('.table-footer')].map((x)=>x.innerText).find((t)=>/commissions · page/.test(t))||''`)), 'Commission paging footer is missing');
  assert(await exec(`return Boolean(document.querySelector('table.commission-register'))`), 'Commission allocation register is missing');
}

async function orderToCashScenario() {
  await nav('module=sales&tab=invoices&mode=editor&form=invoice');
  await sleep(450);
  await exec(`window.confirm=()=>true; const f=document.querySelector('[data-invoice-form=sales]'); f.querySelector('[name=party]').value='Atlas Studio'; const plan=f.querySelector('[name=commissionPlan]'); if(plan){plan.value='CP-SALES'; plan.dispatchEvent(new Event('change',{bubbles:true}));} const tr=document.querySelector('[data-inv-line]'); const set=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));}; set('item','ITM-PACK'); set('qty','2'); set('price','100'); set('tax','0'); document.querySelector('[data-inv-save]').click(); return true;`);
  await sleep(650);
  const invoiceA = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  assert(invoiceA, 'Order-to-cash invoice was not created');
  await exec(`document.querySelector('[data-inv-menu-stock]').click(); return true;`);
  await sleep(350);
  await exec(`const f=document.querySelector('[data-invoice-stock-form=sales]'); f.querySelector('[data-invoice-stock-qty]').value='2'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  await nav('module=sales&tab=invoices&mode=editor&form=invoice&code=' + invoiceA);
  await sleep(450);
  await exec(`document.querySelector('[data-inv-menu-payment]').click(); return true;`);
  await sleep(400);
  await exec(`const amount=document.querySelector('[data-pay-line] [data-line-field="amount"]'); amount.value='100'; amount.dispatchEvent(new Event('change',{bubbles:true})); const sel=document.querySelector('[data-line-field="account"]'); const option=[...sel.options].find((o)=>o.value); sel.value=option.value; sel.dispatchEvent(new Event('change',{bubbles:true})); document.querySelector('[data-pay-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  const receiptA = await exec(`return [...document.querySelectorAll('[data-pay-open]')].map((r)=>r.dataset.payOpen).find((id)=>/RCPT|PAY/.test(id))||''`);
  assert(receiptA, 'Partial customer receipt was not retained');
  await nav('module=sales&tab=invoices');
  await sleep(400);
  await exec(`const tr=[...document.querySelectorAll('tbody tr')].find((r)=>r.textContent.includes(arguments[0])); const b=tr?.querySelector('[data-inv-return]'); if(!b)throw new Error('return action missing'); b.click(); return true;`, [invoiceA]);
  await sleep(400);
  await exec(`const f=document.querySelector('[data-return-form=sales]'); f.querySelector('[data-ret-field=returnQty]').value='1'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  await nav('module=reports&tab=trial');
  await sleep(400);
  assert(await exec(`return document.body.innerText.includes('Full ledger reconciles')`), 'Order-to-cash path left the trial balance unreconciled');
  await nav('module=inventory&tab=balances');
  await sleep(400);
  assert((await exec(`return document.querySelector('.silent-chips')?.innerText||''`)).includes('difference 0.00'), 'Order-to-cash path broke stock-to-ledger reconciliation');
  await nav('module=people&tab=commissions');
  await sleep(400);
  const commissionA = await exec(`return [...document.querySelectorAll('.commission-register tbody tr')].map((r)=>r.innerText).find((t)=>t.includes(arguments[0]))||''`, [invoiceA]);
  assert((commissionA.match(/1\.50/g) || []).length >= 2, `Commission did not retain the partial return recovery: ${commissionA}`);

  await nav('module=sales&tab=invoices&mode=editor&form=invoice');
  await sleep(450);
  await exec(`window.confirm=()=>true; const f=document.querySelector('[data-invoice-form=sales]'); f.querySelector('[name=party]').value='Linden Design'; const plan=f.querySelector('[name=commissionPlan]'); if(plan){plan.value='CP-SALES'; plan.dispatchEvent(new Event('change',{bubbles:true}));} const tr=document.querySelector('[data-inv-line]'); const set=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));}; set('item','SRV-CONSULT'); set('qty','1'); set('price','100'); set('tax','0'); document.querySelector('[data-inv-save]').click(); return true;`);
  await sleep(650);
  const invoiceB = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  assert(invoiceB && invoiceB !== invoiceA, 'Second order-to-cash invoice was not created');
  await exec(`document.querySelector('[data-inv-menu-payment]').click(); return true;`);
  await sleep(400);
  await exec(`const sel=document.querySelector('[data-line-field="account"]'); const option=[...sel.options].find((o)=>o.value); sel.value=option.value; sel.dispatchEvent(new Event('change',{bubbles:true})); document.querySelector('[data-pay-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  const receiptB = await exec(`return [...document.querySelectorAll('[data-pay-open]')].map((r)=>r.dataset.payOpen).find((id)=>/RCPT|PAY/.test(id)&&id!==arguments[0])||''`, [receiptA]);
  assert(receiptB, 'Full customer receipt for the cancelled invoice was not retained');
  await nav('module=sales&tab=invoices&mode=editor&form=invoice&code=' + invoiceB);
  await sleep(450);
  await exec(`window.confirm=()=>true; document.querySelector('[data-inv-menu-cancel]')?.click(); return true;`);
  await sleep(650);
  const cancelled = await exec(`return {toast:document.querySelector('#toast')?.textContent||''}`);
  assert(/cancelled/i.test(cancelled.toast), `Invoice cancellation did not complete: ${JSON.stringify(cancelled)}`);
  await exec(`document.querySelector('[data-inv-tab="sales:invoices"]')?.click(); return true;`);
  await sleep(400);
  const cancelledRow = await exec(`return [...document.querySelectorAll('tbody tr')].map((r)=>r.innerText).find((t)=>t.includes(arguments[0]))||''`, [invoiceB]);
  assert(/Cancelled/.test(cancelledRow), `Cancelled invoice did not remain in the register: ${cancelledRow}`);
  await nav('module=accounting&tab=payments');
  await sleep(400);
  assert(await exec(`return [...document.querySelectorAll('[data-pay-open]')].some((r)=>r.dataset.payOpen===arguments[0])`, [receiptB]), 'Cancelled invoice removed its genuine customer receipt');
  await nav('module=people&tab=commissions');
  await sleep(400);
  const commissionB = await exec(`return [...document.querySelectorAll('.commission-register tbody tr')].map((r)=>r.innerText).find((t)=>t.includes(arguments[0]))||''`, [invoiceB]);
  assert(/1\.50/.test(commissionB) && /0\.00/.test(commissionB), `Cancelled invoice commission was not fully recovered: ${commissionB}`);
  await nav('module=reports&tab=trial');
  await sleep(400);
  assert(await exec(`return document.body.innerText.includes('Full ledger reconciles')`), 'Invoice cancellation left the trial balance unreconciled');
  await nav('module=inventory&tab=balances');
  await sleep(400);
  assert((await exec(`return document.querySelector('.silent-chips')?.innerText||''`)).includes('difference 0.00'), 'Invoice cancellation broke stock-to-ledger reconciliation');
}

async function procureToPayScenario() {
  await nav('module=purchases&tab=bills&mode=editor&form=invoice');
  await sleep(450);
  await exec(`window.confirm=()=>true; const f=document.querySelector('[data-invoice-form=purchase]'); f.querySelector('[name=party]').value='Willow Supplies'; const tr=document.querySelector('[data-inv-line]'); const set=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));}; set('item','ITM-PACK'); set('qty','5'); set('price','20'); set('tax','0'); document.querySelector('[data-inv-save]').click(); return true;`);
  await sleep(650);
  const billId = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  assert(billId, 'Purchase bill was not created');
  await exec(`document.querySelector('[data-inv-menu-stock]').click(); return true;`);
  await sleep(350);
  await exec(`const f=document.querySelector('[data-invoice-stock-form=purchase]'); f.querySelector('[data-invoice-stock-qty]').value='5'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  await nav('module=purchases&tab=bills&mode=editor&form=invoice&code=' + billId);
  await sleep(450);
  await exec(`document.querySelector('[data-inv-menu-payment]').click(); return true;`);
  await sleep(400);
  await exec(`const amount=document.querySelector('[data-pay-line] [data-line-field="amount"]'); amount.value='60'; amount.dispatchEvent(new Event('change',{bubbles:true})); const sel=document.querySelector('[data-line-field="account"]'); const option=[...sel.options].find((o)=>o.value); sel.value=option.value; sel.dispatchEvent(new Event('change',{bubbles:true})); document.querySelector('[data-pay-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('Saved'), 'Supplier payment was not saved');
  await nav('module=reports&tab=trial');
  await sleep(400);
  assert(await exec(`return document.body.innerText.includes('Full ledger reconciles')`), 'Procure-to-pay path left the trial balance unreconciled');
  await nav('module=inventory&tab=balances');
  await sleep(400);
  assert((await exec(`return document.querySelector('.silent-chips')?.innerText||''`)).includes('difference 0.00'), 'Procure-to-pay path broke stock-to-ledger reconciliation');
  await nav('module=purchases&tab=bills');
  await sleep(400);
  await exec(`const tr=[...document.querySelectorAll('tbody tr')].find((r)=>r.textContent.includes(arguments[0])); const b=tr?.querySelector('[data-inv-return]'); if(!b)throw new Error('purchase return action missing'); b.click(); return true;`, [billId]);
  await sleep(400);
  await exec(`const f=document.querySelector('[data-return-form=purchase]'); f.querySelector('[data-ret-field=returnQty]').value='1'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  await nav('module=reports&tab=trial');
  await sleep(400);
  assert(await exec(`return document.body.innerText.includes('Full ledger reconciles')`), 'Purchase return left the trial balance unreconciled');
  await nav('module=inventory&tab=balances');
  await sleep(400);
  assert((await exec(`return document.querySelector('.silent-chips')?.innerText||''`)).includes('difference 0.00'), 'Purchase return broke stock-to-ledger reconciliation');
}


async function studioScenario() {
  await navStudio('module=studio&tab=dashboard');
  const dashboard = await exec(`return {h1:document.querySelector('h1')?.innerText||'',body:document.body.innerText,nav:[...document.querySelectorAll('.nav-item .nav-text')].map((x)=>x.textContent.trim())}`);
  assert(dashboard.h1 === 'Studio home' && dashboard.body.includes('5') && dashboard.body.includes('Named seat available'), `Studio dashboard is incomplete: ${dashboard.h1}`);
  assert(!dashboard.nav.includes('Accounting') && !dashboard.nav.includes('Sales') && !dashboard.nav.includes('Inventory'), `Studio portal leaked Core navigation: ${dashboard.nav.join(', ')}`);

  await navStudio('module=studio&tab=applications&code=INST-101&screen=ENT-RECRUIT-APPLICANT&form=register');
  assert(await exec(`return document.querySelectorAll('tbody tr').length === 3`), 'Recruitment applicant register did not load');
  await navStudio('module=studio&tab=applications&code=INST-101&screen=ENT-RECRUIT-APPLICANT&mode=APP-001');
  await sleep(350);
  const transitions = await exec(`return [...document.querySelectorAll('[data-studio-transition]')].map((b)=>b.innerText)`);
  assert(transitions.includes('Make offer'), `Recruitment workflow is missing its transition: ${transitions.join(', ')}`);
  await exec(`document.querySelector('[data-studio-transition]').click(); return true;`);
  await sleep(550);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('Offer'), 'Studio workflow transition did not complete');
  assert((await exec(`return document.body.innerText`)).includes('Offer'), 'Studio record did not retain its workflow state');
  await navStudio('module=studio&tab=applications&code=INST-101&screen=ENT-RECRUIT-APPLICANT&mode=APP-001');
  await sleep(450);
  const childBefore = await exec(`return {body:document.body.innerText,add:[...document.querySelectorAll('[data-studio-nav*="form=new-child"]')].map((b)=>b.innerText)}`);
  assert(childBefore.body.includes('Interviews') && childBefore.add.length > 0, 'Parent record has no related child table');
  await exec(`document.querySelector('[data-studio-nav*="form=new-child"]').click(); return true;`);
  await sleep(550);
  await exec(`const f=document.querySelector('[data-studio-record-form]'); const s=f.querySelector('[name="field_scheduledAt"]'); const i=f.querySelector('[name="field_interviewer"]'); if(!s||!i) throw new Error('child form missing'); s.value='2026-12-11T09:00'; i.value='Sana Ali'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  assert(!(await exec(`return location.hash.includes('mode=APP-001')`)), 'Child record did not save and leave the parent-preselected form');
  await navStudio('module=studio&tab=applications&code=INST-101&screen=ENT-RECRUIT-APPLICANT&mode=APP-001');
  await sleep(450);
  assert((await exec(`return document.body.innerText`)).includes('2026-12-11T09:00'), 'New child record did not appear in the parent record line table');

  await navStudio('module=studio&tab=applications&code=INST-101');
  await exec(`document.querySelector('[data-studio-install-status="Disabled"]').click(); return true;`);
  await sleep(500);
  assert((await exec(`return document.body.innerText`)).includes('Application disabled'), 'Studio application did not disable');
  assert((await exec(`return document.body.innerText`)).includes('retained'), 'Disabled application did not explain retained history');
  await exec(`document.querySelector('[data-studio-install-status="Active"]').click(); return true;`);
  await sleep(500);
  assert((await exec(`return document.body.innerText`)).includes('Recruitment and hiring'), 'Studio application did not re-enable');

  await navStudio('module=studio&tab=builder');
  await exec(`const f=document.querySelector('[data-studio-app-form]'); f.querySelector('[name=name]').value='Plant register'; f.querySelector('[name=key]').value='plant_browser'; f.querySelector('[name=description]').value='Site plant and vehicle plates'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  const appId = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  assert(appId, 'Studio builder did not create an application draft');
  await exec(`const f=document.querySelector('[data-studio-entity-form]'); f.querySelector('[name=name]').value='Vehicle'; f.querySelector('[name=plural]').value='Vehicles'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await exec(`const f=document.querySelector('[data-studio-field-form]'); f.querySelector('[name=label]').value='Plate number'; f.querySelector('[name=key]').value='plate'; f.querySelector('[name=type]').value='text'; f.querySelector('[name=required]').value='yes'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  const built = await exec(`return {body:document.body.innerText,toast:document.querySelector('#toast')?.textContent||''}`);
  assert(built.body.includes('Vehicle') && built.body.includes('Plate number'), `Studio data model builder did not retain entity and field: ${built.toast}`);
  const vehicleEntity = await exec(`return new URLSearchParams(location.hash.slice(1)).get('screen')`);
  await exec(`const f=document.querySelector('[data-studio-entity-form]'); f.querySelector('[name=name]').value='Service job'; f.querySelector('[name=plural]').value='Service jobs'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  const serviceEntity = await exec(`return new URLSearchParams(location.hash.slice(1)).get('screen')`);
  await exec(`const f=document.querySelector('[data-studio-field-form]'); f.querySelector('[name=label]').value='Vehicle'; f.querySelector('[name=key]').value='vehicle'; f.querySelector('[name=type]').value='reference'; f.querySelector('[name=reference]').value=arguments[0]; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`, [vehicleEntity]);
  await sleep(550);
  await exec(`const f=document.querySelector('[data-studio-relationship-form]'); f.querySelector('[name=from]').value=arguments[0]; f.querySelector('[name=to]').value=arguments[1]; f.querySelector('[name=field]').value='vehicle'; f.querySelector('[name=label]').value='Service jobs'; f.querySelector('[name=type]').value='one-to-many'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`, [vehicleEntity, serviceEntity]);
  await sleep(600);
  assert((await exec(`return document.body.innerText`)).includes('Service jobs'), 'Studio relationship designer did not retain the parent/child link');
  await exec(`const f=document.querySelector('[data-studio-relationship-form]'); f.querySelector('[name=from]').value=arguments[0]; f.querySelector('[name=to]').value=arguments[1]; f.querySelector('[name=field]').value='vehicle'; f.querySelector('[name=label]').value='Service jobs'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`, [vehicleEntity, serviceEntity]);
  await sleep(500);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('already exists'), 'Studio accepted a duplicate parent/child relationship');
  await navStudio(`module=studio&tab=builder&code=${appId}&form=forms&screen=${vehicleEntity}`);
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-section-form]'); f.querySelector('[name=label]').value='Workshop'; f.querySelector('[name=fields]').value='name, plate'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  assert((await exec(`return document.body.innerText`)).includes('Workshop'), 'Studio form section designer did not retain the section');
  await navStudio(`module=studio&tab=builder&code=${appId}&form=documents`);
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-document-form]'); f.querySelector('[name=entity]').value=arguments[0]; f.querySelector('[name=name]').value='Vehicle card'; f.querySelector('[name=format]').value='A4'; f.querySelector('[name=fields]').value='plate'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`, [vehicleEntity]);
  await sleep(550);
  assert((await exec(`return document.body.innerText`)).includes('Vehicle card'), 'Studio document designer did not retain the format');
  await navStudio(`module=studio&tab=builder&code=${appId}&form=core`);
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-command-form]'); f.querySelector('[name=label]').value='Create invoice'; f.querySelector('[name=command]').value='sales.invoice.create'; f.querySelector('[name=entity]').value=arguments[0]; f.querySelector('[name=mapping]').value='{"party":{"literal":"Atlas Studio"},"date":{"today":true},"due":{"today":true},"lines":[{"item":{"literal":"SRV-CONSULT"},"qty":{"literal":1},"price":{"literal":100},"tax":{"literal":0}}]}'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`, [vehicleEntity]);
  await sleep(550);
  assert((await exec(`return document.body.innerText`)).includes('sales.invoice.create'), 'Studio Core command designer did not retain the mapping');
  await navStudio(`module=studio&tab=builder&code=${appId}&form=publish`);
  await sleep(400);
  await exec(`const f=document.querySelector('[data-studio-publish-form]'); f.querySelector('[name=visibility]').value='private'; f.querySelector('[name=notes]').value='Browser release'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('published'), 'Studio application did not publish a version');
  await navStudio('module=studio&tab=publisher');
  await sleep(500);
  const publisher = await exec(`return document.body.innerText`);
  assert(publisher.includes('Plant register') && publisher.includes('Distribution history') && publisher.includes('Data isolation'), 'Publisher workspace did not retain the new release and isolation contract');

  await navStudio('module=studio&tab=ai');
  await exec(`const f=document.querySelector('[data-studio-ai-form]'); f.querySelector('[name=prompt]').value='recruitment jobs applicants interview hiring'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  const ai = await exec(`return {body:document.body.innerText,apply:document.querySelector('[data-studio-ai-apply]')?.disabled}`);
  assert(ai.body.includes('Reuse before regeneration') && ai.apply === false, 'Studio AI did not reuse the existing recruitment catalogue definition');
  await exec(`document.querySelector('[data-studio-ai-apply]').click(); return true;`);
  await sleep(700);
  assert((await exec(`return document.querySelector('h1')?.innerText||''`)).includes('Recruitment and hiring'), 'Studio AI reuse did not open the existing builder');

  await navStudio('module=studio&tab=ai');
  await exec(`const f=document.querySelector('[data-studio-ai-form]'); f.querySelector('[name=prompt]').value='Review recruitment for missing capabilities and inconsistencies'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  const review = await exec(`return document.body.innerText`);
  assert(review.includes('Review findings') && review.includes('scheduled or event-driven'), 'Studio AI review did not return concrete application findings');
  await exec(`document.querySelector('[data-studio-ai-apply]').click(); return true;`);
  await sleep(650);
  assert((await exec(`return document.querySelector('h1')?.innerText||''`)).includes('Recruitment and hiring'), 'Studio AI review did not open the application for correction');

  await navStudio('module=studio&tab=settings');
  await sleep(500);
  await exec(`const f=document.querySelector('[data-studio-business-form]'); f.querySelector('[name=business]').value='BIZ-CEDAR'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  const cedar = await exec(`return {body:document.body.innerText,h1:document.querySelector('h1')?.innerText||''}`);
  assert(cedar.h1 === 'Studio home' && /cedar workshop/i.test(cedar.body), `Studio-only business context did not switch: ${cedar.h1}`);
  await navStudio('module=studio&tab=settings');
  await sleep(500);
  const cedarSettings = await exec(`return document.body.innerText`);
  assert(cedarSettings.includes('Core') && cedarSettings.includes('Not entitled') && /without a chart of accounts/i.test(cedarSettings), 'Studio-only settings did not preserve the no-Core boundary');
  await exec(`const f=document.querySelector('[data-studio-business-form]'); f.querySelector('[name=identity]').value='u-cedar'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await navStudio('module=studio&tab=applications&code=INST-106');
  await sleep(450);
  assert(await exec(`return Boolean(document.querySelector('[data-studio-role-form]'))`), 'Application access administration was not available to the administrator');
  await exec(`const f=document.querySelector('[data-studio-role-form]'); f.querySelector('[name=identity]').value='u-applicant'; f.querySelector('[name=role]').value='Applicant'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('role assigned'), 'Application role assignment did not complete');
  await navStudio('module=studio&tab=settings');
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-business-form]'); f.querySelector('[name=identity]').value='u-applicant'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  await navStudio('module=studio&tab=applications&code=INST-106&screen=ENT-RECRUIT-APPLICANT&form=register');
  await sleep(450);
  const ownScope = await exec(`return {body:document.querySelector('main')?.innerText||'', create:!!document.querySelector('[data-studio-nav*="form=new"]')}`);
  assert(ownScope.body.includes('No applicants match') && ownScope.create, 'Own-record scope did not hide other owners while retaining create authority');
  await navStudio('module=studio&tab=applications&code=INST-106&screen=ENT-RECRUIT-APPLICANT&form=new');
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-record-form]'); const set=(n,v)=>{const el=f.querySelector('[name="'+n+'"]'); if(!el) throw new Error('missing '+n); el.value=v; el.dispatchEvent(new Event('change',{bubbles:true}));}; set('field_name','Applicant Own Record'); set('field_email','own.record@example.test'); set('field_phone','0300-9998887'); set('field_job','JOB-101'); set('field_appliedOn','2026-12-03'); f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  await navStudio('module=studio&tab=applications&code=INST-106&screen=ENT-RECRUIT-APPLICANT&form=register');
  await sleep(450);
  const ownRecord = await exec(`return document.querySelector('main')?.innerText||''`);
  assert(ownRecord.includes('Applicant Own Record'), 'Own-record scope hid the record the applicant just created');
  await navStudio('module=studio&tab=settings');
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-business-form]'); f.querySelector('[name=identity]').value='u-owner'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
}

async function opsScenario() {
  await navOps('module=operator&tab=workspace');
  const overview = await exec(`const bar=document.querySelector('.ops-product-row i');return {h1:document.querySelector('h1')?.innerText||'',h1s:document.querySelectorAll('h1').length,body:document.body.innerText,ai:[...document.querySelectorAll('.nav-item .nav-text')].map((x)=>x.textContent.trim()).filter((x)=>/assistant|chat/i.test(x)),bar:bar?{width:getComputedStyle(bar).width,bg:getComputedStyle(bar).backgroundColor}:null,styles:document.querySelectorAll('.dash-header [style],.dash-panel[style],.dash-metric[style]').length};`);
  assert(overview.h1 === 'Platform operations' && overview.h1s === 1 && overview.body.includes('Core') && overview.body.includes('Studio') && overview.ai.length === 0, `Ops overview is incomplete or exposes AI: ${JSON.stringify(overview)}`);
  assert(overview.bar && overview.bar.bg !== 'rgba(0, 0, 0, 0)' && overview.styles === 0, `Ops overview lost its visual dashboard treatment: ${JSON.stringify(overview)}`);
  await navOps('module=operator&tab=businesses');
  await sleep(400);
  const businesses = await exec(`return document.body.innerText`);
  assert(businesses.includes('Northstar Trading') && businesses.includes('Cedar Workshop') && businesses.includes('Economic Systems') && businesses.includes('Studio only') === false, 'Ops business register is incomplete');
  await navOps('module=operator&tab=core');
  await sleep(400);
  assert((await exec(`return document.body.innerText`)).includes('No Core'), 'Ops Core entitlement did not distinguish Studio-only businesses');
  await navOps('module=operator&tab=studio');
  await sleep(400);
  const studio = await exec(`return document.body.innerText`);
  assert(studio.includes('Application register') && studio.includes('Installations') && studio.includes('Published releases'), 'Ops Studio administration is incomplete');
  await navOps('module=operator&tab=ai-seats');
  await sleep(400);
  const aiSeats = await exec(`return {body:document.body.innerText,chat:!!document.querySelector('[data-ai-chat-form]')}`);
  assert(aiSeats.body.includes('AI seat allowances') && aiSeats.body.includes('No AI processing') && !aiSeats.chat, 'Ops AI seat administration exposed an assistant');
  await exec(`const f=document.querySelector('[data-portal-ai-form]'); f.querySelector('[name=business]').value='BIZ-CEDAR'; f.querySelector('[name=seats]').value='2'; f.querySelector('[name=appSeats]').value='4'; f.querySelector('[name=reason]').value='Owner review test'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  const seats = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(seats.toast.includes('seat allowances updated'), `Ops AI seat update failed: ${seats.toast}`);
  await navOps('module=operator&tab=businesses');
  await sleep(400);
  await exec(`const f=document.querySelector('[data-portal-entitlement-form]'); f.querySelector('[name=business]').value='BIZ-CEDAR'; f.querySelector('[name=product]').value='support'; f.querySelector('[name=enabled]').value='yes'; f.querySelector('[name=reason]').value='Support review test'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  const entitlement = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(entitlement.toast.includes('enabled') && entitlement.body.includes('Cedar Workshop'), `Ops product entitlement update failed: ${entitlement.toast}`);
  await exec(`const f=document.querySelector('[data-portal-entitlement-form]'); f.querySelector('[name=business]').value='BIZ-CEDAR'; f.querySelector('[name=product]').value='publisher'; f.querySelector('[name=enabled]').value='yes'; f.querySelector('[name=reason]').value='Publication review test'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await exec(`const f=document.querySelector('[data-portal-entitlement-form]'); f.querySelector('[name=business]').value='BIZ-CEDAR'; f.querySelector('[name=product]').value='studio'; f.querySelector('[name=enabled]').value='no'; f.querySelector('[name=reason]').value='Dependency refusal test'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('Disable Publisher before disabling Studio'), 'Ops allowed Studio to be disabled while Publisher remained active');
  await exec(`const f=document.querySelector('[data-portal-entitlement-form]'); f.querySelector('[name=business]').value='BIZ-CEDAR'; f.querySelector('[name=product]').value='publisher'; f.querySelector('[name=enabled]').value='no'; f.querySelector('[name=reason]').value='Publication review complete'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(500);
  await navOps('module=operator&tab=ai-seats');
  await sleep(400);
  await exec(`const f=document.querySelector('[data-portal-ai-form]'); f.querySelector('[name=business]').value='BIZ-CEDAR'; f.querySelector('[name=seats]').value='101'; f.querySelector('[name=reason]').value='Out of range test'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(450);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('whole number from 0 to 100'), 'Ops accepted an out-of-range AI seat allowance');
  await exec(`const f=document.querySelector('[data-portal-ai-form]'); f.querySelector('[name=business]').value='BIZ-CEDAR'; f.querySelector('[name=seats]').value='2'; f.querySelector('[name=reason]').value=''; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(450);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('Record the reason'), 'Ops accepted a seat change without a reason');
}


async function studioAiAppScenario() {
  await navStudio('module=studio&tab=ai');
  await sleep(400);
  await exec(`const f=document.querySelector('[data-studio-ai-form]'); f.querySelector('[name=prompt]').value='Build a fleet maintenance system for trucks, workshop jobs and inspections'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  const proposal = await exec(`return {body:document.body.innerText,apply:!!document.querySelector('[data-studio-ai-apply]')}`);
  assert(proposal.apply, 'Studio AI did not produce an apply action');
  assert(proposal.body.includes('Vehicle') && proposal.body.includes('Maintenance job') && proposal.body.includes('Inspection'), 'Studio AI did not propose the fleet-specific entities');
  assert(!proposal.body.includes('Request tracking'), 'Studio AI returned the generic request application');
  await exec(`document.querySelector('[data-studio-ai-apply]').click(); return true;`);
  await sleep(700);
  const appId = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')||''`);
  assert(appId, 'Applied Studio AI draft did not open in the builder');
  await exec(`const f=document.querySelector('[data-studio-field-form]'); if(!f) throw new Error('field form missing'); f.querySelector('[name=label]').value='Insurance expiry'; f.querySelector('[name=key]').value='insuranceExpiry'; f.querySelector('[name=type]').value='date'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await navStudio(`module=studio&tab=builder&code=${appId}&form=automation`);
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-automation-form]'); f.querySelector('[name=name]').value='Job due reminder'; f.querySelector('[name=entity]').value='ENT-FLEET_MAINTENANCE-JOB'; f.querySelector('[name=trigger]').value='schedule'; f.querySelector('[name=field]').value='scheduled'; f.querySelector('[name=offsetDays]').value='0'; f.querySelector('[name=message]').value='Maintenance job is due'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  assert((await exec(`return document.body.innerText`)).includes('Job due reminder'), 'Studio automation designer did not retain the scheduled action');
  await navStudio(`module=studio&tab=builder&code=${appId}&form=integrations`);
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-integration-form]'); f.querySelector('[name=name]').value='Workshop export'; f.querySelector('[name=entity]').value='ENT-FLEET_MAINTENANCE-VEHICLE'; f.querySelector('[name=target]').value='Authorized workshop connector'; f.querySelector('[name=fields]').value='registration: registration, make: make'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  const integrationBuilder = await exec(`return {toast:document.querySelector('#toast')?.textContent||'', count:document.querySelector('[data-studio-integration-form]')?.dataset.studioAppIntegrations||'', body:document.body.innerText.slice(0,500)}`);
  assert((await exec(`return document.body.innerText`)).includes('Workshop export') && integrationBuilder.count !== '0', `Studio integration designer did not retain the field mapping: ${JSON.stringify(integrationBuilder)}`);
  await navStudio(`module=studio&tab=builder&code=${appId}&form=publish`);
  await sleep(500);
  await exec(`const f=document.querySelector('[data-studio-publish-form]'); f.querySelector('[name=visibility]').value='official'; f.querySelector('[name=notes]').value='Fleet AI acceptance release'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  assert((await exec(`return document.body.innerText`)).includes('Fleet AI acceptance release'), 'AI-built application was not published as an immutable release');
  await navStudio(`module=studio&tab=builder&code=${appId}&form=publish`);
  await sleep(450);
  const releaseIntegrations = await exec(`const f=document.querySelector('[data-studio-publish-form]'); return {release:f?.dataset.studioReleaseIntegrations||'', app:f?.dataset.studioAppIntegrations||'', id:f?.dataset.studioPublishForm||''}`);
  assert(releaseIntegrations.release !== '0' && releaseIntegrations.app !== '0', `Published release did not retain the integration mapping: ${JSON.stringify(releaseIntegrations)} route ${appId}`);
  await navStudio(`module=studio&tab=catalogue&code=${appId}`);
  await sleep(500);
  assert(await exec(`return Boolean(document.querySelector('[data-studio-install-form]'))`), 'Published AI-built application is not installable from the catalogue');
  await exec(`document.querySelector('[data-studio-install-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(750);
  const installationId = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')||''`);
  assert(installationId, 'AI-built application did not install');
  const runtime = await exec(`return {h1:document.querySelector('h1')?.innerText||'',body:document.querySelector('main')?.innerText||''}`);
  assert(runtime.h1.includes('Fleet maintenance'), `Installed AI application did not open its operational home: ${runtime.h1}`);
  assert(!/Canonical command|definition version|sales\.invoice\.create/.test(runtime.body), 'Operational application exposed developer terminology');
  await navStudio(`module=studio&tab=applications&code=${installationId}&screen=ENT-FLEET_MAINTENANCE-VEHICLE&form=new`);
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-record-form]'); const set=(n,v)=>{const el=f.querySelector('[name="'+n+'"]'); if(!el) throw new Error('missing '+n); el.value=v; el.dispatchEvent(new Event('change',{bubbles:true}));}; set('field_registration','FLT-001'); set('field_make','Volvo'); set('field_model','FH16'); set('field_odometer','120000'); set('field_status','Active'); set('field_insuranceexpiry','2027-06-30'); f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  const vehicleId = await exec(`const tr=document.querySelector('tbody tr'); const nav=tr?.dataset.studioNav||''; return new URLSearchParams(nav).get('mode')||''`);
  const vehicleState = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.querySelector('main')?.innerText.slice(0,500)||'',hash:location.hash}`);
  assert(/^REC-/.test(vehicleId), `Vehicle record was not created: ${vehicleId} ${JSON.stringify(vehicleState)}`);
  await navStudio(`module=studio&tab=applications&code=${installationId}&screen=ENT-FLEET_MAINTENANCE-VEHICLE&mode=${vehicleId}`);
  await sleep(450);
  const recordView = await exec(`return document.querySelector('main')?.innerText||''`);
  assert(recordView.includes('FLT-001') && !recordView.includes('Calculated from the definition'), 'Operational record still reads like a developer definition');
  await navStudio(`module=studio&tab=applications&code=${installationId}&screen=ENT-FLEET_MAINTENANCE-VEHICLE&form=register`);
  await sleep(450);
  const registerNav = await exec(`return document.querySelector('main')?.innerText||''`);
  assert(registerNav.includes('Vehicles') && registerNav.includes('Maintenance jobs') && registerNav.includes('Reports & documents'), 'Installed application did not expose direct application-specific navigation');
  await exec(`const f=document.querySelector('[data-studio-filter]'); const s=f.querySelector('[name=status]'); if(!s) throw new Error('status filter missing'); s.value='Workshop'; s.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(450);
  assert((await exec(`return document.querySelector('main')?.innerText||''`)).includes('No vehicles match'), 'Configured register filter did not filter the application register');
  await exec(`document.querySelector('[data-studio-reset]').click(); return true;`);
  await sleep(400);
  await exec(`const f=document.querySelector('[data-studio-filter]'); const q=f.querySelector('[name=q]'); q.value='Volvo'; q.dispatchEvent(new Event('input',{bubbles:true})); return true;`);
  await sleep(450);
  assert((await exec(`return document.querySelector('main')?.innerText||''`)).includes('FLT-001'), 'Configured register search did not find the record');
  await exec(`document.querySelector('[data-studio-reset]').click(); return true;`);
  await sleep(350);
  await navStudio(`module=studio&tab=applications&code=${installationId}&screen=ENT-FLEET_MAINTENANCE-VEHICLE&mode=${vehicleId}`);
  await sleep(450);
  await exec(`document.querySelector('[data-studio-integration]')?.click(); return true;`);
  await sleep(500);
  const integration = await exec(`return {body:document.querySelector('main')?.innerText||'', count:document.querySelector('[data-studio-record-form]')?.dataset.studioIntegrations||'', buttons:[...document.querySelectorAll('[data-studio-integration]')].length, toast:document.querySelector('#toast')?.textContent||''}`);
  assert(integration.body.includes('FLT-001') && integration.body.includes('Volvo') && integration.body.includes('Workshop export'), `Application integration payload did not retain mapped values: ${JSON.stringify(integration).slice(0,1200)}`);
  await exec(`document.querySelector('[data-studio-transition]')?.click(); return true;`);
  await sleep(550);
  assert((await exec(`return document.querySelector('main')?.innerText||''`)).includes('Scheduled'), 'AI-built application workflow did not advance');
  await navStudio(`module=studio&tab=applications&code=${installationId}&screen=ENT-FLEET_MAINTENANCE-JOB&form=new`);
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-record-form]'); const set=(n,v)=>{const el=f.querySelector('[name="'+n+'"]'); if(!el) throw new Error('missing '+n); el.value=v; el.dispatchEvent(new Event('change',{bubbles:true}));}; set('field_vehicle',arguments[0]); set('field_scheduled','2026-12-02'); set('field_serviceType','Preventive'); set('field_technician','Workshop team'); set('field_cost','15000'); set('field_status','Draft'); f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`, [vehicleId]);
  await sleep(700);
  await navStudio(`module=studio&tab=applications&code=${installationId}&screen=ENT-FLEET_MAINTENANCE-JOB&form=register`);
  await sleep(400);
  const jobRegister = await exec(`return document.querySelector('main')?.innerText||''`);
  assert(jobRegister.includes('FLT-001') || jobRegister.includes('Preventive'), 'Maintenance job did not appear in its application register');
  assert(jobRegister.includes('Export CSV'), 'Application register has no human-facing export action');
  await navStudio(`module=studio&tab=applications&code=${installationId}&form=reports`);
  await sleep(500);
  await exec(`document.querySelector('[data-studio-run-automations]')?.click(); return true;`);
  await sleep(500);
  const automation = await exec(`return document.querySelector('main')?.innerText||''`);
  assert(automation.includes('Job due reminder') && automation.includes('Maintenance job is due'), 'Scheduled application action did not record its event');
  assert(automation.includes('Application notifications') && automation.includes('queued in the application inbox'), 'Scheduled automation did not create the supported notification action');
}

async function studioUpgradeScenario() {
  await navStudio('module=studio&tab=settings');
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-business-form]'); f.querySelector('[name=business]').value='BIZ-NORTH'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  await navStudio('module=studio&tab=builder');
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-app-form]'); f.querySelector('[name=name]').value='Upgrade browser probe'; f.querySelector('[name=key]').value='upgrade_browser'; f.querySelector('[name=description]').value='Release migration acceptance'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  const appId = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')||''`);
  assert(appId, 'Upgrade scenario did not create an application');
  await exec(`const f=document.querySelector('[data-studio-entity-form]'); f.querySelector('[name=name]').value='Record'; f.querySelector('[name=plural]').value='Records'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await navStudio(`module=studio&tab=builder&code=${appId}&form=publish`);
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-publish-form]'); f.querySelector('[name=visibility]').value='official'; f.querySelector('[name=notes]').value='Upgrade base release'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  await navStudio(`module=studio&tab=catalogue&code=${appId}`);
  await sleep(450);
  await exec(`document.querySelector('[data-studio-install-form]')?.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  const installationId = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')||''`);
  assert(installationId, 'Upgrade scenario did not install the base release');
  await navStudio(`module=studio&tab=applications&code=${installationId}&screen=ENT-UPGRADE_BROWSER-RECORD&form=new`);
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-record-form]'); f.querySelector('[name=field_name]').value='Existing record'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  await navStudio(`module=studio&tab=builder&code=${appId}&form=data`);
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-field-form]'); f.querySelector('[name=label]').value='Required code'; f.querySelector('[name=key]').value='requiredCode'; f.querySelector('[name=type]').value='text'; f.querySelector('[name=required]').value='yes'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(550);
  await navStudio(`module=studio&tab=builder&code=${appId}&form=publish`);
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-publish-form]'); f.querySelector('[name=visibility]').value='official'; f.querySelector('[name=notes]').value='Upgrade migration release'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  await navStudio('module=studio&tab=settings');
  await sleep(500);
  const row = await exec(`const button=[...document.querySelectorAll('[data-studio-upgrade]')].find((b)=>b.closest('tr')?.innerText.includes('Upgrade browser probe')); button?.click(); return true;`);
  await sleep(550);
  const migration = await exec(`return {body:document.querySelector('main')?.innerText||'', form:!!document.querySelector('[data-studio-migration]'), apply:!!document.querySelector('[data-studio-upgrade-apply]')}`);
  assert(migration.form && migration.apply && migration.body.includes('Release migration preview'), `Upgrade preview did not expose the migration workflow: ${JSON.stringify(migration).slice(0,1500)}`);
  assert(migration.body.includes('Required code'), 'Upgrade preview did not identify the missing mandatory field');
  await exec(`const t=document.querySelector('[data-studio-migration]'); t.value='{"defaults":{"ENT-UPGRADE_BROWSER-RECORD.requiredcode":"AUTO-1"}}'; return true;`);
  await exec(`document.querySelector('[data-studio-upgrade-apply]').click(); return true;`);
  await sleep(800);
  const upgraded = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.querySelector('main')?.innerText||''}`);
  assert(upgraded.toast.includes('upgraded to v2'), `Validated upgrade did not complete: ${upgraded.toast}`);
  await navStudio(`module=studio&tab=applications&code=${installationId}&screen=ENT-UPGRADE_BROWSER-RECORD&form=register`);
  await sleep(400);
  assert((await exec(`return document.querySelector('main')?.innerText||''`)).includes('Records'), 'Upgraded installation did not retain its record register');
}

async function studioCoreScenario() {
  await navStudio('module=studio&tab=applications&code=INST-102&screen=ENT-SCHOOL-FEEBILL&mode=FEE-002');
  await sleep(400);
  await exec(`document.querySelector('[data-studio-transition]').click(); return true;`);
  await sleep(500);
  assert((await exec(`return Boolean(document.querySelector('[data-studio-core]'))`)), 'Issued school fee bill has no Core command');
  await exec(`document.querySelector('[data-studio-core-preview]').click(); return true;`);
  await sleep(450);
  assert((await exec(`return document.querySelector('main')?.innerText||''`)).includes('17500'), 'Core command preview did not show the invoice total');
  await exec(`document.querySelector('[data-studio-core]').click(); return true;`);
  await sleep(800);

  const invoice = await exec(`return {path:location.pathname,hash:location.hash,h1:document.querySelector('h1')?.innerText||'',description:document.querySelector('[name=description]')?.value||''}`);
  assert(invoice.path === '/' && invoice.h1 === 'Sales invoice' && invoice.description.includes('School fees and students') && invoice.hash.includes('code=SI-'), `Studio school invoice did not enter canonical Core: ${JSON.stringify(invoice)}`);
  await navStudio('module=studio&tab=applications&code=INST-102&screen=ENT-SCHOOL-FEEBILL&mode=FEE-002');
  await sleep(600);
  const linkedInvoice = await exec(`return document.querySelector('[name=field_coreInvoice]')?.value||''`);
  assert(/^SI-/.test(linkedInvoice), `Studio fee bill did not retain its linked Core invoice: ${linkedInvoice}`);

  await navStudio('module=studio&tab=applications&code=INST-104&screen=ENT-LEASE-PROPOSAL&mode=LPR-001');
  await sleep(400);
  await exec(`[...document.querySelectorAll('[data-studio-transition]')].find((b)=>b.innerText==='Approve proposal')?.click(); return true;`);
  await sleep(450);
  await exec(`document.querySelector('[data-studio-core-preview]')?.click(); return true;`);
  await sleep(450);
  await exec(`document.querySelector('[data-studio-core]')?.click(); return true;`);
  await sleep(1100);
  const journal = await exec(`return {path:location.pathname,hash:location.hash,narrative:document.querySelector('#accounting-journal [name=narrative]')?.value||''}`);
  assert(journal.path === '/' && journal.hash.includes('accounting') && journal.narrative.includes('Lease accounting support'), `Studio lease proposal did not prepare a canonical Core journal: ${JSON.stringify(journal)}`);
  await navStudio('module=studio&tab=applications&code=INST-104&screen=ENT-LEASE-PROPOSAL&mode=LPR-001');
  await sleep(600);
  const journalRef = await exec(`return document.querySelector('[name=field_journalRef]')?.value||''`);
  assert(/^GL-STU-/.test(journalRef), `Studio lease proposal did not retain its Core journal link: ${journalRef}`);

  await navStudio('module=studio&tab=applications&code=INST-103&screen=ENT-BUILD-CLAIM&mode=CLM-001');
  await sleep(400);
  await exec(`document.querySelector('[data-studio-core-preview]')?.click(); return true;`);
  await sleep(450);
  await exec(`document.querySelector('[data-studio-core]')?.click(); return true;`);
  await sleep(1100);
  const claim = await exec(`return {path:location.pathname,h1:document.querySelector('h1')?.innerText||'',description:document.querySelector('[name=description]')?.value||''}`);
  assert(claim.path === '/' && claim.h1 === 'Sales invoice' && claim.description.includes('Construction progress'), `Certified construction claim did not use the Core invoice command: ${JSON.stringify(claim)}`);

  await navStudio('module=studio&tab=applications&code=INST-105&screen=ENT-SHARE-DIVIDEND&mode=DIV-001');
  await sleep(450);
  await exec(`document.querySelector('[data-studio-core-preview]')?.click(); return true;`);
  await sleep(450);
  await exec(`document.querySelector('[data-studio-core]')?.click(); return true;`);
  await sleep(1100);
  const dividend = await exec(`return {path:location.pathname,hash:location.hash,narrative:document.querySelector('#accounting-journal [name=narrative]')?.value||''}`);
  assert(dividend.path === '/' && dividend.hash.includes('accounting') && dividend.narrative.includes('Shareholder and dividend'), `Dividend proposal did not prepare a Core journal: ${JSON.stringify(dividend)}`);
  await navStudio('module=studio&tab=applications&code=INST-105&screen=ENT-SHARE-DIVIDEND&mode=DIV-001');
  await sleep(600);
  assert(/^GL-STU-/.test(await exec(`return document.querySelector('[name=field_journalRef]')?.value||''`)), 'Dividend proposal did not retain its Core journal link');

  await navStudio('module=studio&tab=applications&code=INST-102&form=reports');
  await sleep(500);
  const feeReport = await exec(`return document.querySelector('main')?.innerText||''`);
  assert(feeReport.includes('Fee billing and collection') && feeReport.includes('Charged') && feeReport.includes('Collected') && feeReport.includes('Outstanding') && feeReport.includes('Zara Yousuf'), `School application did not provide fee collection and outstanding reporting: ${feeReport.slice(0,1500)}`);

  await navStudio('module=studio&tab=settings');
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-business-form]'); f.querySelector('[name=business]').value='BIZ-CEDAR'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(650);
  await navStudio('module=studio&tab=settings');
  await sleep(450);
  await exec(`const f=document.querySelector('[data-studio-business-form]'); f.querySelector('[name=identity]').value='u-applicant'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(700);
  await navStudio('module=studio&tab=ai');
  await sleep(450);
  const noAI = await exec(`return document.body.innerText`);
  assert(noAI.includes('AI seat not enabled') && noAI.includes('manual builder') === false, 'AI-disabled participant did not receive the AI seat boundary');
  await navStudio('module=studio&tab=applications&code=INST-106&screen=ENT-RECRUIT-APPLICANT&form=register');
  await sleep(450);
  assert(await exec(`return document.querySelectorAll('tbody tr').length === 1`), 'AI-disabled participant could not use the manual application register');
  await navStudio('module=studio&tab=builder');
  await sleep(450);
  assert((await exec(`return document.body.innerText`)).includes('Builder authority required'), 'Application participant was not denied builder authority');
}

async function dashboardScenario() {
  await nav('module=overview&tab=overview');
  await sleep(350);
  const overview = await exec(`return {h1:document.querySelector('.page-heading h1')?.textContent||'',h1s:document.querySelectorAll('h1').length,body:document.body.innerText}`);
  assert(overview.h1 === 'Executive overview' && overview.h1s === 1, `Dashboard overview heading is wrong: ${JSON.stringify(overview)}`);
  const ids = ['executive', 'performance', 'position', 'cash', 'receivables', 'payables', 'sales', 'purchasing', 'inventory', 'assets', 'manufacturing', 'projects', 'payroll', 'pos', 'tax', 'controls'];
  for (const id of ids) {
    await nav(`module=overview&tab=standard&screen=${id}`);
    await sleep(260);
    const check = await exec(`const bad=(document.querySelector('main')?.innerText||'').match(/.{0,50}(undefined|NaN|\\[object Object\\]).{0,50}/);return {h1:document.querySelector('.page-heading h1')?.textContent||'',scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,bad:bad?bad[0]:'',styles:document.querySelectorAll('.dash-header [style],.dash-metric[style],.dash-panel[style],.dash-table [style]').length,panels:document.querySelectorAll('.dash-panel').length};`);
    assert(check.h1 && check.panels > 0, `${id} dashboard did not render a heading and panels`);
    assert(!check.bad, `${id} dashboard rendered an invalid value: ${check.bad}`);
    assert(check.styles === 0, `${id} dashboard used an inline style blocked by the preview CSP`);
    assert(check.scroll <= check.client + 2, `${id} dashboard overflowed horizontally: ${check.scroll}>${check.client}`);
  }
  await nav('module=overview&tab=standard&screen=executive');
  await sleep(300);
  assert(await exec(`return Boolean(document.querySelector('.dash-span-8') && document.querySelector('.dash-span-4'))`), 'Executive dashboard lost its eight/four-column composition');
  await exec(`document.documentElement.dataset.theme='dark'; return true;`);
  await sleep(180);
  const dark = await exec(`return getComputedStyle(document.querySelector('.dash-panel')).backgroundColor`);
  assert(dark !== 'rgb(255, 254, 253)', 'Dashboard dark theme did not change the panel surface');
  await exec(`document.documentElement.dataset.theme='light'; return true;`);

  await nav('module=overview&tab=designer');
  await sleep(300);
  await exec(`document.querySelector('[data-dash-name]').value='Regression dashboard'; document.querySelector('[data-dash-template]').value='cash'; document.querySelector('[data-dash-create]').click(); return true;`);
  await sleep(500);
  const created = await exec(`return new URLSearchParams(location.hash.slice(1)).get('screen')||''`);
  assert(created.startsWith('MY-'), `Dashboard create did not open the personal layout: ${created}`);
  assert(await exec(`return document.body.innerText.includes('Live preview')`), 'Designer did not render its live preview');
  await exec(`document.querySelector('[data-dash-add-chart="position"]').click(); return true;`);
  await sleep(300);
  assert(await exec(`return document.body.innerText.includes('Financial position')`), 'Designer did not add the selected chart');
  await exec(`document.querySelector('[data-dash-save]').click(); return true;`);
  await sleep(450);
  assert((await exec(`return document.querySelector('#toast')?.textContent||''`)).includes('saved'), 'Designer did not confirm the saved layout');
  await nav('module=overview&tab=mine');
  await sleep(320);
  assert(await exec(`return document.body.innerText.includes('Regression dashboard')`), 'Saved personal dashboard did not appear in My dashboards');
  await nav('module=overview&tab=designer');
  await sleep(300);
  await exec(`document.querySelector('[data-dash-new]').click(); return true;`);
  await sleep(350);
  assert(await exec(`return Boolean(document.querySelector('[data-dash-create]'))`), 'New dashboard did not return to the create form');
  await nav('module=overview&tab=standard&screen=cash');
  await sleep(320);
  await exec(`document.querySelector('[data-dash-duplicate-standard]').click(); return true;`);
  await sleep(450);
  const duplicate = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText}`);
  assert(duplicate.toast.includes('duplicated') && duplicate.body.includes('Cash and liquidity copy'), `Default dashboard duplication failed: ${duplicate.toast}`);
  await nav('module=overview&tab=standard&screen=executive');
  await sleep(320);
  await exec(`const s=document.querySelector('[data-dash-period]'); s.value='2026-10'; s.dispatchEvent(new Event('change',{bubbles:true})); return true;`);
  await sleep(450);
  const period = await exec(`return document.querySelector('main')?.innerText||''`);
  assert(period.includes('Oct 2026'), 'Dashboard period change did not update the reporting period');
}

async function studioDashboardScenario() {
  await navStudio('module=studio&tab=applications&code=INST-102&form=dashboard');
  await sleep(500);
  const school = await exec(`return {h1:document.querySelector('.page-heading h1')?.textContent||'',body:document.body.innerText,scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,bad:/undefined|NaN|\\[object Object\\]/.test(document.body.innerText),styles:document.querySelectorAll('.dash-panel[style],.dash-metric[style]').length};`);
  assert(school.h1 === 'School fees and students' && school.body.includes('Fee billing and collection') && school.body.includes('Outstanding'), `School application dashboard is incomplete: ${JSON.stringify(school)}`);
  assert(!school.bad && school.styles === 0 && school.scroll <= school.client + 2, `School application dashboard failed the visual gate: ${JSON.stringify(school)}`);
  await navStudio('module=studio&tab=applications&code=INST-103&form=dashboard');
  await sleep(450);
  const construction = await exec(`return {h1:document.querySelector('.page-heading h1')?.textContent||'',body:document.body.innerText};`);
  assert(construction.h1 === 'Construction progress' && construction.body.includes('Progress claims and certification') && construction.body.includes('Uncertified'), `Construction application dashboard is incomplete: ${JSON.stringify(construction)}`);
}

async function sidebarScenario() {
  await nav('module=accounting&tab=journals');
  await sleep(450);
  const before = await exec(`const sb=document.querySelector('.sidebar');sb.scrollTop=120;return {hash:location.hash,scroll:sb.scrollTop,expanded:document.querySelector('[data-nav-toggle="accounting"]')?.getAttribute('aria-expanded')};`);
  assert(before.expanded === 'true' && before.scroll > 0, `Sidebar initial state wrong: ${JSON.stringify(before)}`);
  await exec(`document.querySelector('[data-action=collapse]').click(); return true;`);
  await sleep(200);
  const collapsed = await exec(`const sb=document.querySelector('.sidebar');return {hash:location.hash,width:Math.round(sb.getBoundingClientRect().width),labels:[...document.querySelectorAll('.nav-text')].filter((x)=>x.offsetParent).length,arrow:Boolean(document.querySelector('.sidebar-arrow')?.offsetParent),mark:Boolean(document.querySelector('.brand-mark')?.offsetParent),collapsed:document.querySelector('.shell').classList.contains('sidebar-collapsed')};`);
  assert(collapsed.collapsed && collapsed.width <= 90 && collapsed.labels === 0 && !collapsed.arrow && collapsed.mark, `Collapsed rail wrong: ${JSON.stringify(collapsed)}`);
  assert(collapsed.hash === before.hash, 'Collapsing the sidebar navigated the workspace');
  await exec(`document.querySelector('[data-nav-toggle="accounting"]').click(); return true;`);
  await sleep(220);
  const reopened = await exec(`return {hash:location.hash,width:Math.round(document.querySelector('.sidebar').getBoundingClientRect().width),collapsed:document.querySelector('.shell').classList.contains('sidebar-collapsed'),expanded:document.querySelector('[data-nav-toggle="accounting"]')?.getAttribute('aria-expanded')};`);
  assert(!reopened.collapsed && reopened.width > 200 && reopened.expanded === 'true' && reopened.hash === before.hash, `Module icon did not expand the rail without navigation: ${JSON.stringify(reopened)}`);
  await exec(`const sb=document.querySelector('.sidebar');sb.scrollTop=120;document.querySelector('[data-nav-toggle="sales"]').click(); return true;`);
  await sleep(220);
  const switched = await exec(`const sb=document.querySelector('.sidebar');return {hash:location.hash,scroll:sb.scrollTop,sales:document.querySelector('[data-nav-toggle="sales"]')?.getAttribute('aria-expanded'),accounting:document.querySelector('[data-nav-toggle="accounting"]')?.getAttribute('aria-expanded')};`);
  assert(switched.sales === 'true' && switched.hash === before.hash, `Module expansion changed navigation or state: ${JSON.stringify(switched)}`);
  assert(switched.scroll >= 100, `Sidebar scroll was reset by module expansion: ${switched.scroll}`);
  await exec(`document.querySelector('.nav-child[data-module="sales"][data-tab="invoices"]').click(); return true;`);
  await sleep(450);
  const page = await exec(`return {hash:location.hash,active:document.querySelector('.nav-child[aria-current="page"]')?.textContent.trim()||'',h1:document.querySelector('.page-heading h1')?.textContent||''};`);
  assert(page.hash.includes('module=sales') && page.hash.includes('tab=invoices') && /invoices/i.test(page.active), `Page navigation from sidebar failed: ${JSON.stringify(page)}`);

  await request('POST', `/session/${session}/window/rect`, {width: 390, height: 844});
  await nav('module=accounting&tab=journals');
  await sleep(350);
  await exec(`document.querySelector('[data-action=menu]').click(); return true;`);
  await sleep(180);
  const mobileOpen = await exec(`return {labels:[...document.querySelectorAll('.nav-text')].filter((x)=>x.offsetParent).length,menu:document.querySelector('.shell').classList.contains('menu-open')};`);
  assert(mobileOpen.menu && mobileOpen.labels > 0, `Mobile drawer lost its labels: ${JSON.stringify(mobileOpen)}`);
  await exec(`document.querySelector('[data-nav-toggle="accounting"]').click(); return true;`);
  await sleep(180);
  const mobileToggle = await exec(`return {hash:location.hash,menu:document.querySelector('.shell').classList.contains('menu-open'),expanded:document.querySelector('[data-nav-toggle="accounting"]')?.getAttribute('aria-expanded')};`);
  assert(mobileToggle.menu && mobileToggle.hash === '#module=accounting&tab=journals', `Mobile module expansion navigated or closed the drawer: ${JSON.stringify(mobileToggle)}`);
}

async function authorizationScenario() {
  const switchUser = async (userId) => {
    await exec(`window.confirm=()=>true; const s=document.querySelector('#demo-user'); s.value=arguments[0]; s.dispatchEvent(new Event('change',{bubbles:true})); return true;`, [userId]);
    await sleep(400);
  };
  const snapshot = () => exec(`return sessionStorage.getItem('saven:design:session:v3') || ''`);
  // Create one pending invoice as the owner so the auditor has a real target.
  await nav('module=settings&tab=accounting');
  await sleep(300);
  await exec(`document.querySelector('[data-setup-tab="approval"]')?.click(); return true;`);
  await sleep(200);
  await exec(`const f=document.querySelector('[data-settings-save="approvals"]'); if(!f)return false; f.querySelector('[name=reviewAbove]').value='1'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(300);
  await nav('module=sales&tab=invoices');
  await sleep(300);
  await exec(`[...document.querySelectorAll('button')].find((b)=>b.textContent.trim()==='New sales invoice').click(); return true;`);
  await sleep(300);
  await exec(`const f=document.querySelector('[data-invoice-form=sales]'); const set=(n,v)=>{const e=f.querySelector('[name="'+n+'"]'); if(e){e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}}; set('party','Atlas Studio'); const tr=document.querySelector('[data-inv-line]'); const sl=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]'); e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}; sl('item','ITM-PACK'); sl('qty','1'); sl('price','42'); sl('tax','10'); document.querySelector('[data-inv-save]').click(); return true;`);
  await sleep(700);
  const invoiceId = await exec(`return new URLSearchParams(location.hash.slice(1)).get('code')`);
  assert(invoiceId, 'Authorization setup did not create an invoice');
  assert((await snapshot()).includes(invoiceId), 'Authorization setup invoice is not in the retained session state');

  await switchUser('u-auditor');
  await exec(`document.querySelector('#toast').textContent=''; return true;`);
  await exec(`document.querySelector('[data-inv-menu-approve]').click(); return true;`);
  await sleep(450);
  const afterApprove = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',body:document.body.innerText};`);
  assert(/authority|authorized|not saved|No record/i.test(afterApprove.toast), `A denied approval did not explain the refusal: ${afterApprove.toast}`);
  assert(!afterApprove.body.includes('approved and posted'), 'The auditor posted an invoice');
  const retained = await snapshot();
  assert(retained.includes('"state":"pending"'), 'The auditor changed the pending invoice state');

  // Journal cancellation through the editor menu.
  await nav('module=accounting&tab=journals');
  await sleep(450);
  const journal = await exec(`const row=document.querySelector('[data-jr-open]'); if(!row)return {none:true}; row.click(); return {id:row.dataset.jrOpen};`);
  await sleep(450);
  if (!journal.none) {
    await exec(`document.querySelector('#toast').textContent=''; return true;`);
    const cancel = await exec(`return Boolean(document.querySelector('[data-jr-cancel],[data-form-action="cancel"]'))`);
    if (cancel) await exec(`document.querySelector('[data-jr-cancel],[data-form-action="cancel"]').click(); return true;`);
    await sleep(400);
    const after = await exec(`return {toast:document.querySelector('#toast')?.textContent||''};`);
    assert(/authority|authorized|not saved|No record/i.test(after.toast), `A denied journal cancellation was silent: ${after.toast}`);
    await nav('module=accounting&tab=journals');
    await sleep(400);
    const row = await exec(`const r=[...document.querySelectorAll('tbody tr')].find((x)=>x.textContent.includes(arguments[0])); return r?.textContent||'';`, [journal.id]);
    assert(/posted/i.test(row) && !/cancelled/i.test(row), `The auditor cancelled journal ${journal.id}: ${row.slice(0,120)}`);
  }

  // Create bypass through a non-existent record code.
  await nav('module=inventory&tab=items&mode=editor&code=NOPE-AUTH-1');
  await sleep(500);
  await exec(`const f=document.querySelector('form'); const code=f?.querySelector('[name=code]'); if(code)code.value='AUD-INJECT-1'; const name=f?.querySelector('[name=name]'); if(name)name.value='Auditor injected item'; f?.requestSubmit(); return true;`);
  await sleep(450);
  const injected = await exec(`return {toast:document.querySelector('#toast')?.textContent||'',state:sessionStorage.getItem('saven:design:session:v3')||''}`);
  assert(/authority|authorized|not saved|No record/i.test(injected.toast), `A denied item save was silent: ${injected.toast}`);
  assert(!injected.state.includes('AUD-INJECT-1'), 'The auditor created an item through a non-existent record code');

  await switchUser('u-owner');
}



async function documentActionsScenario() {
  const printCheck = async (label) => {
    await sleep(650);
    const state = await exec(`const d=document.querySelector('#detail-dialog');const f=document.querySelector('[data-print-preview]');const src=f?.srcdoc||'';return {open:Boolean(d?.open),iframe:Boolean(f),len:src.length,shell:/class="shell|class="sidebar|design-notice/.test(src),contract:/workflow contract/i.test(d?.innerText||'')};`);
    assert(state.open && state.iframe && state.len > 500, `${label} did not open a governed print preview: ${JSON.stringify(state)}`);
    assert(!state.shell, `${label} print output contains the application shell`);
    assert(!state.contract, `${label} print icon opened the workflow-contract dialog`);
    await exec(`document.querySelector('#detail-dialog')?.close(); return true;`);
    await sleep(220);
  };
  // Journal editor: contextual print + functional more-actions menu.
  await nav('module=accounting&tab=journals');
  await sleep(500);
  await exec(`document.querySelector('[data-jr-open]').click(); return true;`);
  await sleep(550);
  await exec(`document.querySelector('[data-ac=print]')?.click(); return true;`);
  await printCheck('Journal voucher');
  await exec(`document.querySelector('.form-menu summary')?.click(); return true;`);
  await sleep(200);
  const menu = await exec(`return [...document.querySelectorAll('.form-menu .menu button')].map((b)=>b.textContent.trim())`);
  assert(menu.length >= 2 && menu.some((item) => /Cancel entry|Reverse entry|Duplicate/.test(item)), `Journal document menu is not functional: ${menu.join(', ')}`);

  // Advance record: opens the original voucher and prints it.
  await nav('module=accounting&tab=advances');
  await sleep(550);
  await exec(`document.querySelector('[data-adv-tab=transactions]')?.click(); return true;`);
  await sleep(300);
  const advance = await exec(`const row=document.querySelector('[data-adv-open]');if(!row)return false;row.click();return true;`);
  if (advance) {
    await sleep(500);
    await exec(`document.querySelector('[data-adv-record-print]')?.click(); return true;`);
    await printCheck('Advance voucher');
  }

  // Asset record print.
  await nav('module=assets&tab=register');
  await sleep(550);
  const asset = await exec(`const row=[...document.querySelectorAll('[data-as-edit]')].find((x)=>x.dataset.asEdit.startsWith('asset:')&&!x.dataset.asEdit.startsWith('asset-edit:'));if(!row)return false;row.click();return true;`);
  if (asset) {
    await sleep(500);
    await exec(`document.querySelector('[data-as-print-doc]')?.click(); return true;`);
    await printCheck('Asset document');
  }

  // Payslip print.
  await nav('module=people&tab=payslips');
  await sleep(550);
  const payslip = await exec(`const row=[...document.querySelectorAll('[data-hrm-open]')].find((x)=>x.dataset.hrmOpen.startsWith('payslip:'));if(!row)return false;row.click();return true;`);
  if (payslip) {
    await sleep(500);
    await exec(`document.querySelector('[data-hrm-print]')?.click(); return true;`);
    await printCheck('Payslip');
  }

  // Sales order print.
  await nav('module=sales&tab=orders');
  await sleep(550);
  const order = await exec(`const row=[...document.querySelectorAll('[data-ord-open]')].find((x)=>x.dataset.ordOpen.startsWith('sales:order:'));if(!row)return false;row.click();return true;`);
  if (order) {
    await sleep(500);
    await exec(`document.querySelector('[data-ord-print]')?.click(); return true;`);
    await printCheck('Sales order');
  }
}

const SCENARIO_FILTER = (process.env.DESIGN_SCENARIOS || '').split(',').map((x) => x.trim()).filter(Boolean);
const scenarios = [['pos', posScenario], ['invoice', invoiceScenario],  ['trial', trialScenario], ['ageing', ageingScenario], ['ledger-columns', ledgerColumnsScenario], ['assets', assetScenario], ['import', importScenario], ['import-lines', importLinesScenario], ['manufacturing', manufacturingScenario], ['pos-profile', posProfileScenario], ['pos-speed', posSpeedScenario], ['access', accessScenario], ['access-ui', accessUiScenario], ['cashier', cashierScenario], ['search', searchScenario], ['integrations', integrationsScenario], ['dimensions', dimensionsScenario], ['custody', custodyScenario], ['tax-integrity', taxIntegrityScenario], ['features', featuresScenario], ['stock', stockScenario], ['projects', projectsScenario], ['settings', settingsScenario], ['print', printScenario], ['comms', communicationsScenario], ['external-sync', externalSyncScenario], ['logs-support', logsSupportScenario], ['wip-release', wipReleaseScenario], ['onboarding', onboardingScenario], ['roundtrip', roundTripScenario], ['assistant', assistantScenario], ['payroll', payrollScenario], ['draft', draftScenario], ['event-date', eventDateScenario], ['approval', approvalScenario], ['approval-two-stage', twoStageApprovalScenario], ['failure', failureScenario], ['historical', historicalScenario], ['payment-lifecycle', paymentLifecycleScenario], ['lifecycle', lifecycleScenario], ['forms', formsScenario], ['registers', registersScenario], ['order-to-cash', orderToCashScenario], ['procure-to-pay', procureToPayScenario], ['studio', studioScenario], ['studio-ai-app', studioAiAppScenario], ['ops', opsScenario], ['studio-core', studioCoreScenario], ['studio-upgrade', studioUpgradeScenario], ['dashboards', dashboardScenario], ['studio-dashboards', studioDashboardScenario], ['sidebar', sidebarScenario], ['authorization', authorizationScenario], ['document-actions', documentActionsScenario]].filter(([name]) => !SCENARIO_FILTER.length || SCENARIO_FILTER.includes(name));
const results = [];
try {
  for (const [name, run] of scenarios) {
    await start();
    try { await run(); results.push({name, ok: true}); }
    catch (error) { results.push({name, ok: false, error: error.message}); }
    finally { await stop(); }
  }
} finally {
  if (session) await stop();
}
console.log(JSON.stringify(results, null, 2));
if (results.some((r) => !r.ok)) process.exitCode = 1;
