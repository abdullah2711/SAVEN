// Captures dated visual evidence for the SAVEN dashboard increment.
//
// Requires the design preview at DESIGN_BASE_URL and geckodriver at WD_URL.
// Desktop and tablet screenshots use WebDriver full-page capture. Exact 390px
// mobile captures use the Firefox CLI because headless WebDriver enforces a
// larger minimum window width on this host. The manifest records the actual
// capture widths so no evidence claim overstates the viewport used.
import {writeFile, mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const WD = process.env.WD_URL || 'http://127.0.0.1:4444';
const BASE = process.env.DESIGN_BASE_URL || 'http://savenuitest.localhost:8795/index.html';
const STUDIO = process.env.STUDIO_BASE_URL || 'http://savenuitest.localhost:8795/studio/';
const OPS = process.env.OPS_BASE_URL || 'http://savenuitest.localhost:8795/operator/';
const OUT = process.env.EVIDENCE_DIR || 'docs/design/evidence';
const BINARY = process.env.GECKO_BINARY || '/snap/firefox/9113/usr/lib/firefox/firefox';
const FIREFOX = process.env.FIREFOX_BINARY || BINARY;
const DATE = '2026-12-04';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let session = '';
async function request(method, path, body) {
  const response = await fetch(WD + path, {method, headers: {'content-type': 'application/json'}, body: body ? JSON.stringify(body) : undefined});
  const json = await response.json();
  if (json.value && json.value.error) throw new Error(`${json.value.error}: ${json.value.message}`);
  return json.value;
}
const exec = (script, args = []) => request('POST', `/session/${session}/execute/sync`, {script, args});
async function nav(url) { await request('POST', `/session/${session}/url`, {url}); await sleep(600); }
async function setTheme(theme) { await exec(`document.documentElement.dataset.theme=arguments[0]; return true;`, [theme]); await sleep(500); }
async function shotFull(name, width) {
  await request('POST', `/session/${session}/window/rect`, {width, height: 1000});
  await sleep(200);
  const height = await exec(`return Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)`);
  await request('POST', `/session/${session}/window/rect`, {width, height: Math.min(5200, Math.max(900, Number(height) + 80))});
  await sleep(450);
  await exec(`const t=document.querySelector('#toast'); if(t){t.textContent='';t.hidden=true;} window.scrollTo(0,0); return true;`);
  await sleep(150);
  const png = await request('GET', `/session/${session}/screenshot`);
  await writeFile(`${OUT}/${name}.png`, Buffer.from(png, 'base64'));
  console.log(`${OUT}/${name}.png`);
  return {file: `${name}.png`, width, height: Math.min(5200, Math.max(900, Number(height) + 80))};
}
async function shotViewport(name, width, height, url) {
  if (!FIREFOX) return null;
  const file = resolve(`${OUT}/${name}.png`);
  const result = spawnSync(FIREFOX, ['--headless', `--window-size=${width},${height}`, '--screenshot', file, url], {encoding: 'utf8', timeout: 90000});
  if (result.status !== 0 || !existsSync(file)) {
    console.warn(`mobile capture skipped: ${result.stderr?.trim() || result.error?.message || result.status}`);
    return null;
  }
  console.log(file);
  return {file: `${name}.png`, width, height};
}
async function close() { if (session) { await request('DELETE', `/session/${session}`); session = ''; } }

const DASHBOARDS = [
  ['executive', 'Executive overview'],
  ['performance', 'Financial performance'],
  ['position', 'Financial position'],
  ['cash', 'Cash and liquidity'],
  ['receivables', 'Receivables'],
  ['payables', 'Payables'],
  ['sales', 'Sales performance'],
  ['purchasing', 'Purchasing performance'],
  ['inventory', 'Inventory'],
  ['assets', 'Fixed assets'],
  ['manufacturing', 'Manufacturing and WIP'],
  ['projects', 'Projects'],
  ['payroll', 'Payroll and commissions'],
  ['pos', 'POS and retail'],
  ['tax', 'Tax'],
  ['controls', 'Controls and exceptions'],
];
const RESPONSIVE = ['executive', 'receivables', 'inventory', 'projects', 'payroll', 'controls'];
const entries = [];
try {
  await mkdir(OUT, {recursive: true});
  const created = await request('POST', '/session', {capabilities: {alwaysMatch: {browserName: 'firefox', unhandledPromptBehavior: 'ignore', 'moz:firefoxOptions': {binary: BINARY, args: ['-headless']}}}});
  session = created.sessionId;
  await request('POST', `/session/${session}/window/rect`, {width: 1440, height: 1000});

  for (const [id] of DASHBOARDS) {
    for (const theme of ['light', 'dark']) {
      await nav(`${BASE}?#module=overview&tab=standard&screen=${id}`);
      await setTheme(theme);
      entries.push({name: `${DATE}-dashboard-${id}-1440-${theme}`, route: `overview/standard/${id}`, viewport: 'desktop', width: 1440, theme, ...(await shotFull(`${DATE}-dashboard-${id}-1440-${theme}`, 1440))});
    }
  }
  for (const id of RESPONSIVE) {
    for (const width of [1280, 768]) {
      await nav(`${BASE}?#module=overview&tab=standard&screen=${id}`);
      await setTheme('light');
      entries.push({name: `${DATE}-dashboard-${id}-${width}-light`, route: `overview/standard/${id}`, viewport: width === 768 ? 'tablet' : 'small desktop', width, theme: 'light', ...(await shotFull(`${DATE}-dashboard-${id}-${width}-light`, width))});
    }
  }
  for (const width of [1280, 768]) {
    await nav(`${BASE}?#module=overview&tab=standard&screen=executive`);
    await setTheme('dark');
    entries.push({name: `${DATE}-dashboard-executive-${width}-dark`, route: 'overview/standard/executive', viewport: width === 768 ? 'tablet' : 'small desktop', width, theme: 'dark', ...(await shotFull(`${DATE}-dashboard-executive-${width}-dark`, width))});
  }
  for (const id of RESPONSIVE) {
    for (const theme of ['light', 'dark']) {
      const result = await shotViewport(`${DATE}-dashboard-${id}-390-${theme}`, 390, 1500, `${BASE}?theme=${theme}#module=overview&tab=standard&screen=${id}`);
      if (result) entries.push({name: `${DATE}-dashboard-${id}-390-${theme}`, route: `overview/standard/${id}`, viewport: 'mobile', width: 390, theme, ...result});
    }
  }

  for (const theme of ['light', 'dark']) {
    await nav(`${OPS}#module=operator&tab=workspace`);
    await setTheme(theme);
    entries.push({name: `${DATE}-ops-overview-1440-${theme}`, route: 'operator/workspace', viewport: 'desktop', width: 1440, theme, ...(await shotFull(`${DATE}-ops-overview-1440-${theme}`, 1440))});
    for (const [code, label] of [['INST-102', 'school'], ['INST-103', 'construction']]) {
      await nav(`${STUDIO}#module=studio&tab=applications&code=${code}&form=dashboard`);
      await setTheme(theme);
      entries.push({name: `${DATE}-studio-${label}-dashboard-1440-${theme}`, route: `studio/applications/${code}/dashboard`, viewport: 'desktop', width: 1440, theme, ...(await shotFull(`${DATE}-studio-${label}-dashboard-1440-${theme}`, 1440))});
    }
  }

  for (const theme of ['light', 'dark']) {
    await nav(`${BASE}?#module=overview&tab=designer`);
    await setTheme(theme);
    await exec(`document.querySelector('[data-dash-new]')?.click(); return true;`);
    await sleep(350);
    await exec(`document.querySelector('[data-dash-name]').value='Evidence cash dashboard'; document.querySelector('[data-dash-template]').value='cash'; document.querySelector('[data-dash-create]').click(); return true;`);
    await sleep(550);
    entries.push({name: `${DATE}-dashboard-designer-personal-1440-${theme}`, route: 'overview/designer', viewport: 'desktop', width: 1440, theme, ...(await shotFull(`${DATE}-dashboard-designer-personal-1440-${theme}`, 1440))});
    await nav(`${BASE}?#module=overview&tab=mine`);
    await setTheme(theme);
    entries.push({name: `${DATE}-dashboard-my-dashboards-1440-${theme}`, route: 'overview/mine', viewport: 'desktop', width: 1440, theme, ...(await shotFull(`${DATE}-dashboard-my-dashboards-1440-${theme}`, 1440))});
  }

  await writeFile(`${OUT}/dashboard-evidence.json`, JSON.stringify({
    generatedAt: new Date().toISOString(),
    evidenceDate: DATE,
    note: 'Desktop and tablet captures are full-page WebDriver screenshots at the recorded CSS width. Mobile captures are exact 390px Firefox CLI viewport screenshots. The design fixture is synthetic; no production data or acceptance is claimed. Designer and My dashboards captures use a temporary session layout created by the tool.',
    screenshots: entries,
    status: entries.length ? 'captured' : 'none',
  }, null, 2) + '\n');
  console.log(`captured ${entries.length} dashboard evidence screenshots`);
} finally {
  await close();
}
