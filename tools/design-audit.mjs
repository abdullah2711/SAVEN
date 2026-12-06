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
async function request(method, path, body, attempt = 0) {
  try {
    const response = await fetch(WD + path, {method, headers: {'content-type': 'application/json'}, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000)});
    const json = await response.json();
    if (json.value && json.value.error) throw new Error(`${json.value.error}: ${json.value.message}`);
    return json.value;
  } catch (error) {
    if (attempt < 2) { await sleep(400); return request(method, path, body, attempt + 1); }
    throw error;
  }
}
const exec = (script, args = []) => request('POST', `/session/${session}/execute/sync`, {script, args});
async function startSession() {
  if (session) { try { await request('DELETE', `/session/${session}`); } catch {} }
  const value = await request('POST', '/session', {capabilities: {alwaysMatch: {browserName: 'firefox', unhandledPromptBehavior: 'ignore', 'moz:firefoxOptions': {binary: BINARY, args: ['-headless']}}}});
  session = value.sessionId;
  await request('POST', `/session/${session}/window/rect`, {width: 1440, height: 1000});
}
const failures = [];
try {
  await startSession();
  const PORTAL_MODULES = new Set(['operator', 'commerce']);
  const ROUTES = Object.entries(PAGE_MAP).filter(([module]) => !PORTAL_MODULES.has(module)).flatMap(([module, pages]) => pages.map(([tab]) => ({module, tab})));
  let businessChecks = 0;
  for (const width of [1440, 768, 390]) {
    await request('POST', `/session/${session}/window/rect`, {width, height: width === 390 ? 844 : width === 768 ? 1024 : 1000});
    for (const theme of ['light', 'dark']) {
      await startSession();
      await request('POST', `/session/${session}/window/rect`, {width, height: width === 390 ? 844 : width === 768 ? 1024 : 1000});
      await request('POST', `/session/${session}/url`, {url: `${BASE}?#module=home`});
      await sleep(350);
      await exec(`document.documentElement.dataset.theme=arguments[0];window.__auditErrors=[];window.addEventListener('error',e=>window.__auditErrors.push(e.message));window.addEventListener('unhandledrejection',e=>window.__auditErrors.push(String(e.reason)));return true;`, [theme]);
      await exec(`location.hash='module=settings&tab=features'; return true;`);
      await sleep(220);
      await exec(`const row=[...document.querySelectorAll('tbody tr')].find((r)=>r.innerText.includes('AI assistance')); row?.querySelector('[data-feature-open]')?.click(); return true;`);
      await sleep(180);
      await exec(`const r=document.querySelector('[data-feature-reason]'); if(r) r.value='Audit coverage'; document.querySelector('[data-feature-apply="AI-ASSISTANT"]')?.click(); return true;`);
      await sleep(220);
      for (const {module, tab} of ROUTES) {
        businessChecks++;
        await exec(`location.hash=arguments[0]; return true;`, [`module=${encodeURIComponent(module)}&tab=${encodeURIComponent(tab)}`]);
        await sleep(120);
        const info = await exec(`const h1=document.querySelector('.page-heading h1')?.textContent.trim()||''; const headingButtons=[...document.querySelectorAll('.page-heading button')].map((b)=>b.textContent.trim()).filter(Boolean); const formsRows=[...document.querySelectorAll('.forms-register tbody tr')].map((r)=>Math.round(r.getBoundingClientRect().height)); return {h1,main:document.querySelector('main')?.innerText||'',errors:window.__auditErrors.slice(),boot:(window.__bootErrors||[]).slice(),duplicateHeading:[...document.querySelectorAll('.panel-head h2')].some((h)=>h1&&h.textContent.trim()===h1),duplicateButton:[...document.querySelectorAll('.panel-head button')].some((b)=>headingButtons.includes(b.textContent.trim())),scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,formsRowHeight:formsRows.length?Math.max(...formsRows):0};`);
        if (!info.h1) failures.push({module, tab, width, theme, error: 'no h1'});
        if (info.formsRowHeight > 90) failures.push({module, tab, width, theme, error: `forms register row too tall: ${info.formsRowHeight}px`});
        if (info.duplicateHeading) failures.push({module, tab, width, theme, error: 'panel repeats page title'});
        if (info.duplicateButton) failures.push({module, tab, width, theme, error: 'primary action duplicated in panel'});
        if (info.main.includes('Access denied')) failures.push({module, tab, width, theme, error: 'authorized owner sees access denied'});
        if (info.scroll > info.client + 2) failures.push({module, tab, width, theme, error: `horizontal page overflow ${info.scroll}>${info.client}`});
        const bad = info.main.match(/.{0,60}(\[object Object\]|undefined|NaN).{0,60}/);
        if (bad) failures.push({module, tab, width, theme, error: 'bad rendered text', sample: bad[0]});
        if (info.errors.length) { failures.push({module, tab, width, theme, error: 'javascript error', sample: info.errors.join(' | ')}); await exec(`window.__auditErrors=[]; return true;`); }
        if (info.boot.length) failures.push({module, tab, width, theme, error: 'boot javascript error', sample: info.boot.join(' | ')});
      }
      console.log(`audit ${width}px ${theme}: ${businessChecks} checks, ${failures.length} failures`);
    }
  }
  const origin = new URL(BASE).origin;
  const PORTALS = [
    {base: '/operator/', module: 'operator', tabs: ['workspace', 'businesses', 'core', 'studio', 'ai-seats', 'billing', 'support', 'backups', 'staff', 'logs']},
    {base: '/studio/', module: 'studio', tabs: ['dashboard', 'applications', 'builder', 'catalogue', 'publisher', 'ai', 'settings']},
  ];
  let portalRoutes = 0;
  for (const width of [1440, 768, 390]) {
    await request('POST', `/session/${session}/window/rect`, {width, height: width === 390 ? 844 : width === 768 ? 1024 : 1000});
    for (const theme of ['light', 'dark']) {
      await startSession();
      await request('POST', `/session/${session}/window/rect`, {width, height: width === 390 ? 844 : width === 768 ? 1024 : 1000});
      for (const {base, module, tabs} of PORTALS) {
        for (const tab of tabs) {
          portalRoutes++;
          const url = `${origin}${base}#module=${module}&tab=${tab}`;
          await request('POST', `/session/${session}/url`, {url});
          await sleep(160);
          await exec(`try { sessionStorage.clear(); } catch {} document.documentElement.dataset.theme=arguments[0]; window.__auditErrors=[];return true;`, [theme]);
          const info = await exec(`const h1=document.querySelector('.page-heading h1')?.textContent.trim()||''; const headingButtons=[...document.querySelectorAll('.page-heading button')].map((b)=>b.textContent.trim()).filter(Boolean); return {h1,main:document.querySelector('main')?.innerText||'',errors:window.__auditErrors.slice(),boot:(window.__bootErrors||[]).slice(),duplicateHeading:[...document.querySelectorAll('.panel-head h2')].some((h)=>h1&&h.textContent.trim()===h1),duplicateButton:[...document.querySelectorAll('.panel-head button')].some((b)=>headingButtons.includes(b.textContent.trim())),scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth};`);
          if (!info.h1) failures.push({portal: module, tab, width, theme, error: 'no h1'});
          if (info.duplicateHeading) failures.push({portal: module, tab, width, theme, error: 'panel repeats page title'});
          if (info.duplicateButton) failures.push({portal: module, tab, width, theme, error: 'primary action duplicated in panel'});
          if (info.main.includes('Access denied')) failures.push({portal: module, tab, width, theme, error: 'portal destination reports access denied'});
          if (info.scroll > info.client + 2) failures.push({portal: module, tab, width, theme, error: `horizontal page overflow ${info.scroll}>${info.client}`});
          const bad = info.main.match(/.{0,60}(\[object Object\]|undefined|NaN).{0,60}/);
          if (bad) failures.push({portal: module, tab, width, theme, error: 'bad rendered text', sample: bad[0]});
          if (info.errors.length) failures.push({portal: module, tab, width, theme, error: 'javascript error', sample: info.errors.join(' | ')});
          if (info.boot.length) failures.push({portal: module, tab, width, theme, error: 'boot javascript error', sample: info.boot.join(' | ')});
        }
      }
    }
  }
  const result = {at: new Date().toISOString(), businessRoutes: ROUTES.length, businessChecks, portalRoutes, widths: [1440, 768, 390], themes: ['light', 'dark'], failures, status: failures.length ? 'FAIL' : 'PASS'};
  await mkdir(OUT, {recursive: true});
  await writeFile(`${OUT}/route-audit.json`, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
  if (failures.length) process.exitCode = 1;
} finally { if (session) { try { await request('DELETE', `/session/${session}`); } catch {} } }
