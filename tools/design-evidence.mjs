// Captures dated interaction evidence for complex interfaces. Requires the
// design preview and geckodriver. Screenshots are stored under docs/design/evidence.
import {writeFile, mkdir} from 'node:fs/promises';
const WD = process.env.WD_URL || 'http://127.0.0.1:4444';
const BASE = process.env.DESIGN_BASE_URL || 'http://savenuitest.localhost:8795/index.html';
const OUT = process.env.EVIDENCE_DIR || 'docs/design/evidence';
const BINARY = process.env.GECKO_BINARY || '/snap/firefox/9113/usr/lib/firefox/firefox';
let session = '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function request(method, path, body) {
  const response = await fetch(WD + path, {method, headers: {'content-type': 'application/json'}, body: body ? JSON.stringify(body) : undefined});
  const json = await response.json();
  if (json.value && json.value.error) throw new Error(`${json.value.error}: ${json.value.message}`);
  return json.value;
}
const exec = (script, args = []) => request('POST', `/session/${session}/execute/sync`, {script, args});
async function nav(hash) { await request('POST', `/session/${session}/url`, {url: `${BASE}?#${hash}`}); await sleep(450); }
async function shot(name) {
  await exec(`const t=document.querySelector('#toast'); if(t){t.textContent='';t.hidden=true;} return true;`);
  await sleep(120);
  const png = await request('GET', `/session/${session}/screenshot`);
  await writeFile(`${OUT}/${name}.png`, Buffer.from(png, 'base64'));
  console.log(`${OUT}/${name}.png`);
}
try {
  const value = await request('POST', '/session', {capabilities: {alwaysMatch: {browserName: 'firefox', unhandledPromptBehavior: 'ignore', 'moz:firefoxOptions': {binary: BINARY, args: ['-headless']}}}});
  session = value.sessionId;
  await request('POST', `/session/${session}/window/rect`, {width: 1440, height: 1050});
  await mkdir(OUT, {recursive: true});
  await nav('module=pos&tab=checkout');
  await exec(`window.confirm=()=>true; document.querySelector('[data-pos-quick="ITM-PACK"]').click(); return true;`);
  await sleep(300);
  await exec(`window.scrollTo(0,0); return true;`);
  await shot('2026-11-30-pos-workstation');
  await exec(`document.querySelector('[data-pos-pay]').click(); return true;`);
  await sleep(300);
  await exec(`window.scrollTo(0,0); return true;`);
  await shot('2026-11-30-pos-workstation-payment');
  await nav('module=reports&tab=trial');
  await shot('2026-11-30-trial-balance');
  await nav('module=assets&tab=register');
  await shot('2026-11-30-asset-register');
  await nav('module=import&tab=new');
  await shot('2026-11-30-import-workspace');
  await nav('module=integrations&tab=overview');
  await shot('2026-11-30-integrations-overview');
  await nav('module=integrations&tab=fbr');
  await shot('2026-11-30-fbr-setup');
  await nav('module=home');
  await shot('2026-11-30-business-overview');
  await nav('module=sales&tab=invoices');
  await shot('2026-11-30-invoice-register');
  await nav('module=accounting&tab=journals');
  await shot('2026-11-30-journal-register');
  await nav('module=accounting&tab=ledger');
  await shot('2026-11-30-general-ledger');
  await nav('module=purchases&tab=bills');
  await shot('2026-11-30-purchase-register');
  await nav('module=tax&tab=entries');
  await shot('2026-11-30-tax-ledger');
  await nav('module=pos&tab=discounts');
  await shot('2026-11-30-discount-rules');
  await nav('module=inventory&tab=entries');
  await shot('2026-11-30-stock-entries');
  await nav('module=people&tab=payroll');
  await shot('2026-11-30-payroll');
  await nav('module=people&tab=commissions');
  await shot('2026-11-30-commissions');
  await nav('module=people&tab=remittances');
  await shot('2026-11-30-payroll-remittances');
  await nav('module=settings&tab=overview');
  await shot('2026-11-30-settings-overview');
  await nav('module=settings&tab=accounting');
  await shot('2026-11-30-accounting-settings');
  await nav('module=settings&tab=features');
  await shot('2026-11-30-features-and-workflows');
  await nav('module=settings&tab=forms');
  await shot('2026-11-30-forms-and-fields');
  await request('POST', `/session/${session}/url`, {url: 'http://savenuitest.localhost:8795/operator/#module=operator&tab=workspace'});
  await sleep(450);
  await shot('2026-11-30-operator-overview');
  await request('POST', `/session/${session}/url`, {url: 'http://savenuitest.localhost:8795/subscriptions/#module=commerce&tab=applications'});
  await sleep(450);
  await shot('2026-11-30-commercial-applications');
  await request('POST', `/session/${session}/window/rect`, {width: 390, height: 844});
  await request('POST', `/session/${session}/url`, {url: `${BASE}?#module=home`});
  await sleep(400);
  await shot('2026-11-30-mobile-business-overview');
  await nav('module=pos&tab=checkout');
  await exec(`document.querySelector('[data-pos-quick="ITM-PACK"]').click(); return true;`);
  await sleep(300);
  await shot('2026-11-30-mobile-pos-cart');
  await nav('module=settings&tab=roles');
  await shot('2026-11-30-mobile-roles');
  await nav('module=reports&tab=trial');
  await shot('2026-11-30-mobile-trial-balance');
  await nav('module=settings&tab=roles');
  await exec(`document.querySelector('[data-access-role-open="accountant"]')?.click(); return true;`);
  await sleep(400);
  await shot('2026-11-30-role-matrix');
  await nav('module=settings&tab=effective-access');
  await exec(`const f=document.querySelector('[data-access-check]'); f.querySelector('[name=module]').value='approvals'; f.querySelector('[name=module]').dispatchEvent(new Event('change',{bubbles:true})); f.querySelector('[name=user]').value='u-manager'; f.querySelector('[name=page]').value='pending'; f.querySelector('[name=action]').value='approve'; f.querySelector('[name=amount]').value='600000'; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true;`);
  await sleep(400);
  await shot('2026-11-30-effective-access');
  console.log('Evidence captured.');
} finally {
  if (session) await request('DELETE', `/session/${session}`);
}
