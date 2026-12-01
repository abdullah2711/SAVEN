// Discovery audit: visits every built business page and reports structural
// accessibility, table containment, duplicate ids and broken internal links.
// Requires the design preview and geckodriver. Writes JSON evidence.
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
  await exec(`window.__auditErrors=[]; window.addEventListener('error',e=>window.__auditErrors.push(e.message)); return true;`);
  await exec(`location.hash='module=settings&tab=features'; return true;`);
  await sleep(350);
  await exec(`const row=[...document.querySelectorAll('tbody tr')].find((r)=>r.innerText.includes('AI assistance')); row?.querySelector('[data-feature-open]')?.click(); return true;`);
  await sleep(250);
  await exec(`const r=document.querySelector('[data-feature-reason]'); if(r) r.value='Discovery audit'; document.querySelector('[data-feature-apply="AI-ASSISTANT"]')?.click(); return true;`);
  await sleep(350);
  const portal = new Set(['operator', 'commerce']);
  const routes = Object.entries(PAGE_MAP).filter(([module]) => !portal.has(module)).flatMap(([module, pages]) => pages.filter(([, , , status]) => status === 'built').map(([tab]) => ({module, tab})));
  for (const {module, tab} of routes) {
    await exec(`location.hash=arguments[0]; return true;`, [`module=${encodeURIComponent(module)}&tab=${encodeURIComponent(tab)}`]);
    await sleep(170);
    const info = await exec(`const controls=[...document.querySelectorAll('input,select,textarea')].filter((el)=>!['hidden','submit','button','reset'].includes(el.type)).filter((el)=>!el.closest('label')&&!el.getAttribute('aria-label')&&!el.getAttribute('aria-labelledby')&&!(el.id&&document.querySelector('label[for=\"'+el.id+'\"]'))).map((el)=>el.name||el.id||el.tagName.toLowerCase());
      const unnamed=[...document.querySelectorAll('button')].filter((b)=>!b.textContent.trim()&&!b.getAttribute('aria-label')&&!b.title&&!b.querySelector('svg title')).map((b)=>b.outerHTML.slice(0,90));
      const looseTables=[...document.querySelectorAll('table')].filter((t)=>!t.closest('.table-scroll')&&!t.closest('.print-template-preview')&&!t.closest('[class*=print-sheet]')&&!t.closest('[class*=receipt]')).length;
      const ids=[...document.querySelectorAll('[id]')].map((x)=>x.id); const dupIds=[...new Set(ids.filter((id,i)=>ids.indexOf(id)!==i))];
      const brokenLinks=[...document.querySelectorAll('button[data-module]')].filter((b)=>{const m=b.dataset.module; return m!=='home'&&!${JSON.stringify(Object.keys(PAGE_MAP))}.includes(m);}).map((b)=>b.dataset.module);
      const modules={}; for(const b of document.querySelectorAll('button[data-module]')){const m=b.dataset.module,t=b.dataset.tab; if(t){modules[m]=modules[m]||[]; modules[m].push(t);}}
      const badTabs=[]; for(const [m,tabs] of Object.entries(modules)){const allowed=(${JSON.stringify(PAGE_MAP)}[m]||[]).map((x)=>x[0]); for(const t of tabs) if(!allowed.includes(t)&&t!=='workspace') badTabs.push(m+':'+t);}
      return {h1:document.querySelector('h1')?.textContent||'',controls,unnamed,looseTables,dupIds,brokenLinks,badTabs,errors:window.__auditErrors.slice()};`);
    const base = {module, tab};
    if (info.controls.length) failures.push({...base, error: 'unlabelled controls', sample: info.controls.slice(0, 5)});
    if (info.unnamed.length) failures.push({...base, error: 'buttons without accessible name', sample: info.unnamed.slice(0, 3)});
    if (info.looseTables) failures.push({...base, error: `${info.looseTables} table(s) outside a scroll container`});
    if (info.dupIds.length) failures.push({...base, error: 'duplicate element ids', sample: info.dupIds.slice(0, 5)});
    if (info.brokenLinks.length) failures.push({...base, error: 'broken data-module links', sample: [...new Set(info.brokenLinks)]});
    if (info.badTabs.length) failures.push({...base, error: 'links to unregistered tabs', sample: [...new Set(info.badTabs)]});
    if (info.errors.length) { failures.push({...base, error: 'javascript error', sample: info.errors.join(' | ')}); await exec(`window.__auditErrors=[]; return true;`); }
  }
  const result = {at: new Date().toISOString(), routes: routes.length, failures, status: failures.length ? 'FAIL' : 'PASS'};
  await mkdir(OUT, {recursive: true});
  await writeFile(`${OUT}/discovery-audit.json`, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
  if (failures.length) process.exitCode = 1;
} finally {
  if (session) await request('DELETE', `/session/${session}`);
}
