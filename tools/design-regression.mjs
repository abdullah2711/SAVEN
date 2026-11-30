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
}
async function stop() { if (session) await request('DELETE', `/session/${session}`); session = ''; }
async function nav(hash) {
  await request('POST', `/session/${session}/url`, {url: `${BASE}?#${hash}`});
  await sleep(450);
}
async function exec(script, args = []) { return request('POST', `/session/${session}/execute/sync`, {script, args}); }
const assert = (condition, message) => { if (!condition) throw new Error(message); };

async function posScenario() {
  await nav('module=pos&tab=checkout');
  await exec(`document.querySelector('[data-pos-quick="ITM-PACK"]').click(); return true;`);
  await sleep(250);
  await exec(`const f=document.querySelector('[data-pos-payment]'); f.querySelector('[name=method]').value='PM-CASH-01'; f.querySelector('[name=amount]').value='50'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(250);
  await exec(`document.querySelector('[data-pos-complete]').querySelector('button').click(); return true;`);
  await sleep(600);
  const sale = await exec(`return document.querySelector('#toast')?.textContent || ''`);
  assert(sale.includes('Sale SI-2026-301 completed'), `POS sale did not complete: ${sale}`);
  await nav('module=pos&tab=returns');
  await exec(`const f=document.querySelector('[data-pos-return]'); f.querySelector('[name=qty]').value='0.5'; f.querySelector('[name=method]').value='PM-BANK-01'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  const ret = await exec(`return document.querySelector('#toast')?.textContent || ''`);
  assert(ret.includes('SR-2026-301') && ret.includes('23.10'), `POS return result wrong: ${ret}`);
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
  await exec(`const tr=[...document.querySelectorAll('tbody tr')].find((r)=>r.textContent.includes(arguments[0])); const b=tr?.querySelector('[data-inv-return]'); if(!b) throw new Error('return action missing'); b.click(); return true;`, [id]);
  await sleep(350);
  await exec(`const f=document.querySelector('[data-return-form=sales]'); f.querySelector('[data-ret-field=returnQty]').value='1'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(600);
  await nav('module=reports&tab=trial');
  const balanced = await exec(`return document.body.innerText.includes('inBalance') || document.body.innerText.includes('in balance')`);
  assert(balanced, 'Trial balance is not balanced after invoice stock and return');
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
  await nav('module=approvals&tab=pending');
  await sleep(350);
  await exec(`const tr=[...document.querySelectorAll('[data-apr-open]')].find((r)=>r.textContent.includes(arguments[0])); if(!tr) throw new Error('approval row missing'); tr.click(); return true;`, [id]);
  await sleep(300);
  await exec(`const f=document.querySelector('[data-apr-form]'); f.querySelector('[name=remark]').value='Regression correction'; document.querySelector('[data-apr-action="return"]').click(); return true;`);
  await sleep(350);
  await exec(`document.querySelector('[data-apr-action="resubmit"]')?.click(); return true;`);
  await sleep(350);
  await exec(`document.querySelector('[data-apr-action="approve"]')?.click(); return true;`);
  await sleep(400);
  const approved = await exec(`return document.body.innerText.includes('approved')`);
  assert(approved, 'Approval did not complete after return/resubmit');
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

const scenarios = [['pos', posScenario], ['invoice', invoiceScenario], ['approval', approvalScenario], ['failure', failureScenario], ['historical', historicalScenario]];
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
