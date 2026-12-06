// Renders the statutory and POS print sheets on screen for visual acceptance.
// Uses CSSOM insertion because the preview enforces style-src 'self'. This is a
// review tool only: it does not change the print implementation or call an authority.
import {writeFile, mkdir} from 'node:fs/promises';
const WD='http://127.0.0.1:4444',BASE='http://savenuitest.localhost:8795/index.html',OUT=process.env.EVIDENCE_DIR || 'docs/design/evidence';let s='';
async function req(m,p,b){const r=await fetch(WD+p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined});const j=await r.json();if(j.value&&j.value.error)throw Error(j.value.error+': '+j.value.message);return j.value;}
const exec=(script,args=[])=>req('POST',`/session/${s}/execute/sync`,{script,args});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const RULES=[
'body{background:#fff!important}',
'.shell,.design-notice,#toast{display:none!important}',
'.statutory-print-root{display:block!important;background:#fff;color:#111;padding:24px}',
'.statutory-print-sheet{width:794px;max-width:794px;margin:0 auto;font:12px/1.5 system-ui;color:#111;background:#fff}',
'.statutory-print-sheet header{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #222;padding-bottom:10px}',
'.statutory-print-sheet h1{font-size:22px;margin:2px 0}',
'.print-meta{text-align:right;display:flex;flex-direction:column;gap:2px}',
'.print-banner{margin:10px 0;padding:6px 8px;border:1px solid #333;font-size:10px;text-transform:uppercase;letter-spacing:.4px}',
'.print-parties{display:flex;justify-content:space-between;margin:12px 0}',
'.print-parties small,.print-authority small,.print-registration small{display:block;color:#555}',
'.print-parties strong,.print-parties span{display:block}',
'.print-seller-meta{font-size:10px;color:#555;margin-top:1px}',
'.print-lines{width:100%;border-collapse:collapse;margin:12px 0}',
'.print-lines th,.print-lines td{border-bottom:1px solid #bbb;padding:6px 4px;text-align:left}',
'.print-lines .numeric{text-align:right}',
'.print-lines tfoot td{font-weight:700;border-top:2px solid #222}',
'.print-authority{border:1px solid #999;padding:8px;margin-top:12px;display:grid;gap:6px}',
'.print-qr-placeholder{border:1px dashed #666;padding:10px;font-size:10px;max-width:220px}',
'.statutory-print-sheet footer{display:flex;justify-content:space-between;border-top:1px solid #999;margin-top:16px;padding-top:6px;font-size:10px;color:#444}',
'.print-registration{display:flex;gap:18px;flex-wrap:wrap;margin:8px 0;padding:6px 0;border-top:1px solid #ddd;border-bottom:1px solid #ddd;font-size:9px}',
'.receipt-sheet{width:302px!important}',
'.receipt-sheet header{display:block;border-bottom:1px dashed #444}',
'.receipt-sheet h1{font-size:15px}',
'.receipt-sheet .print-meta{text-align:left;margin-top:6px;font-size:10px}',
'.receipt-lines th,.receipt-lines td{font-size:9.5px;padding:4px 2px;border-bottom:1px dotted #999}',
'.receipt-lines small{display:block;font-size:8px;color:#555}',
'.receipt-totals{display:grid;gap:3px;margin-top:8px}',
'.receipt-totals>div{display:flex;justify-content:space-between}',
'.receipt-total{border-top:1px solid #222;padding-top:4px;font-size:12px}',
'.receipt-foot{display:block;border-top:1px dashed #444;margin-top:10px;padding-top:6px;font-size:8.5px}',
'.print-contact{display:block;color:#666;margin-top:2px}',
'.statutory-print-sheet footer>div{display:flex;flex-direction:column}'
];
async function preview(){await exec(`const sh=[...document.styleSheets].find(x=>x.href&&x.href.includes('theme.css'));arguments[0].forEach(r=>{try{sh.insertRule(r,sh.cssRules.length)}catch(e){}});document.body.classList.add('print-preview');return true;`,[RULES]);await sleep(200);}
async function shot(name){const png=await req('GET',`/session/${s}/screenshot`);await writeFile(`${OUT}/${name}.png`,Buffer.from(png,'base64'));}
async function invoice(){await req('POST',`/session/${s}/url`,{url:`${BASE}?v=${Date.now()}#module=sales&tab=invoices&mode=editor&form=invoice&code=DEMO-SI-210`});await sleep(650);await exec(`window.print=()=>{};const rt=window.setTimeout;window.setTimeout=(fn,ms,...a)=>ms===800?rt(fn,600000,...a):rt(fn,ms,...a);return true;`);}
try{const v=await req('POST','/session',{capabilities:{alwaysMatch:{browserName:'firefox',unhandledPromptBehavior:'ignore','moz:firefoxOptions':{binary:'/snap/firefox/9113/usr/lib/firefox/firefox',args:['-headless']}}}});s=v.sessionId;
await req('POST',`/session/${s}/window/rect`,{width:1200,height:1100});await mkdir(OUT,{recursive:true});await exec(`document.documentElement.dataset.printCapture='true';return true;`);
await invoice();await req('POST',`/session/${s}/window/rect`,{width:842,height:1191});await exec(`document.documentElement.dataset.printCapture='true';document.querySelector('[data-stat-print="FBR"]').click();const html=globalThis.__SAVEN_LAST_PRINT_HTML__||'';if(!html)throw new Error('statutory print capture missing');document.body.innerHTML='<div class="statutory-print-root">'+html+'</div>';return true;`);await sleep(250);await preview();await shot('2026-11-30-print-fbr-invoice');
await invoice();await req('POST',`/session/${s}/window/rect`,{width:842,height:1191});await exec(`document.querySelector('[data-stat-print="standard"]').click();return true;`);await sleep(350);await exec(`const frame=document.querySelector('[data-print-preview]');const html=frame?.srcdoc||'';if(!html)throw new Error('standard print preview missing');document.open();document.write(html);document.close();return true;`);await sleep(300);await shot('2026-11-30-print-standard-invoice');
await req('POST',`/session/${s}/url`,{url:`${BASE}?v=${Date.now()}#module=pos&tab=checkout`});await sleep(550);await exec(`document.querySelectorAll('.statutory-print-root').forEach(x=>x.remove());document.body.classList.remove('printing-statutory','print-preview');return true;`);
await exec(`document.querySelector('[data-pos-quick="ITM-PACK"]').click();document.querySelector('[data-pos-pay]').click();document.querySelector('[data-pos-tender="PM-CASH-01"]').click();document.querySelector('[data-pos-complete] button').click();return true;`);await sleep(700);
await exec(`document.querySelector('[data-pos-receipt]').click();return true;`);await sleep(450);
await exec(`window.print=()=>{};const rt=window.setTimeout;window.setTimeout=(fn,ms,...a)=>ms===800?rt(fn,600000,...a):rt(fn,ms,...a);return true;`);
await req('POST',`/session/${s}/window/rect`,{width:302,height:1200});await exec(`document.querySelector('[data-pos-stat-print^="pos:"]').click();return true;`);await sleep(350);await exec(`const frame=document.querySelector('[data-print-preview]');const html=frame?.srcdoc||'';if(!html)throw new Error('POS print preview missing');document.open();document.write(html);document.close();return true;`);await sleep(300);await shot('2026-11-30-print-pos-receipt');
console.log('print previews captured');
}finally{if(s)await req('DELETE',`/session/${s}`)}
