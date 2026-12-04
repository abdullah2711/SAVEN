// Generates standalone document HTML from the shared print engine and captures
// the rendered document in a browser. These are governed document renderings,
// not application-page screenshots. PDF creation remains a browser/print-dialog
// or production-backend step; the manifest states that explicitly.
import {writeFile, mkdir, readFile, copyFile} from 'node:fs/promises';
import {
  buildInvoiceSnapshot, buildPosSnapshot, buildSimpleSnapshot,
  resolvePrintFormat, renderPrintHtml,
} from '../docs/design/save/ui/print-engine.js';
import {setCurrentUser} from '../docs/design/save/ui/access-store.js';

const WD = 'http://127.0.0.1:4444';
const BASE = 'http://savenuitest.localhost:8795/print-output';
const BINARY = '/snap/firefox/9113/usr/lib/firefox/firefox';
const SERVE = 'docs/design/save/print-output';
const OUT = 'docs/design/evidence/print-output';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let session = '';
async function request(method, path, body) {
  const response = await fetch(WD + path, {method, headers: {'content-type': 'application/json'}, body: body ? JSON.stringify(body) : undefined});
  const payload = await response.json();
  if (payload.value?.error) throw new Error(`${payload.value.error}: ${payload.value.message}`);
  return payload.value;
}
const exec = (script) => request('POST', `/session/${session}/execute/sync`, {script});

const css = await readFile('docs/design/save/ui/print.css', 'utf8');
const standalone = (html) => html.replace('<link rel="stylesheet" href="/ui/print.css">', `<style>${css}</style>`);

function invoice(lines, state = 'posted') {
  return {
    id: 'SI-2026-0601', party: 'Atlas Studio', date: '2026-11-24', due: '2026-12-24', state,
    net: lines.reduce((sum, line) => sum + line.qty * line.price, 0), tax: 0, withheld: 0,
    lines,
  };
}

setCurrentUser('u-owner');
const longLines = Array.from({length: 60}, (_, index) => ({item: `ITM-${String(index + 1).padStart(3, '0')}`, description: `Document line ${index + 1} with a representative description`, qty: 1 + (index % 3), price: 125.5, tax: 10}));
const documents = {
  'standard-invoice': {documentType: 'sales-invoice', snapshot: buildInvoiceSnapshot(invoice([{item: 'ITM-PACK', description: 'Packaging box', qty: 2, price: 60, tax: 10}]), {kind: 'sales'})},
  'standard-invoice-60-lines': {documentType: 'sales-invoice', snapshot: buildInvoiceSnapshot(invoice([...longLines].slice(0, 60)), {kind: 'sales'})},
  'cancelled-invoice': {documentType: 'sales-invoice', snapshot: buildInvoiceSnapshot(invoice([{item: 'ITM-PACK', description: 'Packaging box', qty: 2, price: 60, tax: 10}], 'cancelled'), {kind: 'sales'})},
  'purchase-bill': {documentType: 'purchase-bill', snapshot: buildInvoiceSnapshot(invoice([{item: 'ITM-INK', description: 'Printing ink', qty: 4, price: 80, tax: 10}]), {kind: 'purchase'})},
  'thermal-receipt': {documentType: 'pos-receipt', snapshot: buildPosSnapshot({id: 'POS-2026-1180', date: '2026-11-24', customer: 'Walk-in customer', net: 420, tax: 42, gross: 462, paid: 500, change: 38, lines: [{item: 'ITM-PACK', description: 'Packaging box', qty: 2, price: 60}, {item: 'ITM-INK', description: 'Printing ink', qty: 3, price: 100}]})},
  'journal-voucher': {documentType: 'journal', snapshot: buildSimpleSnapshot({documentType: 'journal', documentId: 'JV-2026-014', documentNumber: 'JV-2026-014', state: 'posted', date: '2026-11-24', party: 'Owner', reference: 'Accrual', lines: [{description: 'Office expenses', qty: 1, price: 12500}, {description: 'Accrued liability', qty: 1, price: 12500}], totals: {subtotal: 12500, net: 12500, gross: 12500}, notes: 'Internal voucher. Posted journal remains immutable; corrections use a linked reversal.'})},
};

await mkdir(SERVE, {recursive: true});
await mkdir(OUT, {recursive: true});
const manifest = {at: new Date().toISOString(), engine: 'docs/design/save/ui/print-engine.js', note: 'Standalone governed document renderings. PNG files are browser renderings of these documents, not screenshots of the application. PDF generation requires the browser print dialog or the production backend and is not claimed here.', documents: []};
for (const [name, definition] of Object.entries(documents)) {
  const format = resolvePrintFormat(definition.documentType);
  const html = standalone(renderPrintHtml(definition.snapshot, format));
  const file = `${SERVE}/${name}.html`;
  await writeFile(file, html);
  await copyFile(file, `${OUT}/${name}.html`);
  const shellFree = !/class="shell|class="sidebar|<button|<input|<select|design-notice/.test(html);
  manifest.documents.push({name, file: `${OUT}/${name}.html`, documentType: definition.documentType, formatId: format.id, formatVersion: format.version, paper: format.paper, lines: (definition.snapshot.lines || []).length, shellFree, pageRule: (html.match(/@page\{[^}]+\}/) || [])[0] || '', pdf: 'not generated in this environment'});
  if (!shellFree) throw new Error(`${name} contains application shell markup`);
}

try {
  const launched = await request('POST', '/session', {capabilities: {alwaysMatch: {browserName: 'firefox', unhandledPromptBehavior: 'ignore', 'moz:firefoxOptions': {binary: BINARY, args: ['-headless']}}}});
  session = launched.sessionId;
  for (const document of manifest.documents) {
    const width = document.paper === '80mm' ? 360 : 900;
    const height = document.name.includes('60-lines') ? 1500 : 1200;
    await request('POST', `/session/${session}/window/rect`, {width, height});
    await request('POST', `/session/${session}/url`, {url: `${BASE}/${document.name}.html`});
    await sleep(450);
    const png = await request('GET', `/session/${session}/screenshot`);
    const image = `${OUT}/${document.name}.png`;
    await writeFile(image, Buffer.from(png, 'base64'));
    document.image = image;
  }
} finally {
  if (session) await request('DELETE', `/session/${session}`);
}
// Refresh the three legacy preview filenames with the governed engine output so
// the retained evidence no longer shows an application-page print.
const legacy = {'standard-invoice': '2026-11-30-print-standard-invoice.png', 'thermal-receipt': '2026-11-30-print-pos-receipt.png'};
for (const [name, target] of Object.entries(legacy)) {
  const document = manifest.documents.find((entry) => entry.name === name);
  if (document?.image) await copyFile(document.image, `${OUT}/${target}`);
}
await writeFile(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({documents: manifest.documents.length, output: OUT, note: manifest.note}, null, 2));
