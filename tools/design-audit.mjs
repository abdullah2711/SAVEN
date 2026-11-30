// Browser route audit for the design preview. Visits every registered page at
// desktop and key pages at mobile/light/dark, checking headings, rendered bad
// values, JavaScript errors and horizontal page overflow. Requires the preview
// server and geckodriver.
import {writeFile, mkdir} from 'node:fs/promises';
import {PAGE_MAP} from '../docs/design/save/ui/pages-map.js';
const WD = process.env.WD_URL || 'http://127.0.0.1:4444';
const BASE = process.env.DESIGN_BASE_URL || 'http://savenuitest.localhost:8795/index.html';
const BINARY = process.env.GECKO_BINARY || '/snap/firefox/9113/usr/lib/firefox/firefox';
const OUT = process.env.AUDIT_OUT || 'docs/design/evidence';
let session = '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function request(method, path, body) {
  const response = await fetch(WD + path, {method, headers: {'content-type': 'application/json'}, body: body ? JSON.stringify(body) : undefined});
  const json = await response.json();
  if (json.value && json.value.error) throw new Error(`${json.value.error}: ${json.value.message}`);
  return json.value;
}
const exec = (script, args = []) => request('POST', `/session/${session}/execute/sync`, {script, args});
const failures = [];
try {
  const value = await request('POST', '/session', {capabilities: {alwaysMatch: {browserName: 'firefox', unhandledPromptBehavior: 'ignore', 'moz:firefoxOptions': {binary: BINARY, args: ['-headless']}}}});
  session = value.sessionId;
  await request('POST', `/session/${session}/window/rect`, {width: 1440, height: 1000});
  await request('POST', `/session/${session}/url`, {url: `${BASE}?#module=home`});
  await sleep(500);
  await exec(`window.__auditErrors=[];window.addEventListener('error',e=>window.__auditErrors.push(e.message));window.addEventListener('unhandledrejection',e=>window.__auditErrors.push(String(e.reason)));return true;`);
  for (const [module, pages] of Object.entries(PAGE_MAP)) {
    for (const [tab] of pages) {
      await exec(`location.hash=arguments[0]; return true;`, [`module=${encodeURIComponent(module)}&tab=${encodeURIComponent(tab)}`]);
      await sleep(170);
      const info = await exec(`return {h1:document.querySelector('h1')?.textContent||'',main:document.querySelector('main')?.innerText||'',errors:window.__auditErrors.slice()}`);
      if (!info.h1) failures.push({module, tab, error: 'no h1'});
      const bad = info.main.match(/.{0,60}(\[object Object\]|undefined|NaN).{0,60}/);
      if (bad) failures.push({module, tab, error: 'bad rendered text', sample: bad[0]});
      if (info.errors.length) { failures.push({module, tab, error: 'javascript error', sample: info.errors.join(' | ')}); await exec(`window.__auditErrors=[]; return true;`); }
    }
  }
  await request('POST', `/session/${session}/window/rect`, {width: 390, height: 844});
  const mobile = ['module=accounting&tab=dashboard', 'module=reports&tab=trial', 'module=reports&tab=ageing', 'module=assets&tab=register', 'module=import&tab=new', 'module=integrations&tab=overview', 'module=integrations&tab=fbr', 'module=pos&tab=checkout', 'module=pos&tab=profiles', 'module=settings&tab=roles', 'module=settings&tab=effective-access'];
  for (const theme of ['dark', 'light']) {
    await exec(`document.documentElement.dataset.theme='${theme}'; return true;`);
    for (const hash of mobile) {
      await exec(`location.hash=arguments[0]; return true;`, [hash]); await sleep(220);
      const info = await exec(`return {h1:document.querySelector('h1')?.textContent||'',scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}`);
      if (!info.h1) failures.push({hash, theme, error: 'no h1 mobile'});
      if (info.scroll > info.client + 2) failures.push({hash, theme, error: `horizontal page overflow ${info.scroll}>${info.client}`});
    }
  }
  await request('POST', `/session/${session}/window/rect`, {width: 768, height: 1024});
  await exec(`document.documentElement.dataset.theme='light'; return true;`);
  for (const hash of mobile) {
    await exec(`location.hash=arguments[0]; return true;`, [hash]); await sleep(220);
    const info = await exec(`return {h1:document.querySelector('h1')?.textContent||'',scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}`);
    if (!info.h1) failures.push({hash, width: 768, error: 'no h1 tablet'});
    if (info.scroll > info.client + 2) failures.push({hash, width: 768, error: `horizontal page overflow ${info.scroll}>${info.client}`});
  }
  const result = {at: new Date().toISOString(), routes: Object.values(PAGE_MAP).reduce((n, p) => n + p.length, 0), widths: [1440, 768, 390], themes: ['light', 'dark'], failures, status: failures.length ? 'FAIL' : 'PASS'};
  await mkdir(OUT, {recursive: true});
  await writeFile(`${OUT}/route-audit.json`, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
  if (failures.length) process.exitCode = 1;
} finally { if (session) await request('DELETE', `/session/${session}`); }
