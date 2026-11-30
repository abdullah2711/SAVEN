// Captures the statutory invoice panel, FBR register, exceptions, reconciliation
// and mobile register. Records are simulated acknowledgements only and never leave
// the browser; no official reference or QR is produced.
import {writeFile, mkdir} from 'node:fs/promises';
const WD='http://127.0.0.1:4444',BASE='http://savenuitest.localhost:8795/index.html',OUT=process.env.EVIDENCE_DIR || 'docs/design/evidence';let s='';
async function req(m,p,b){const r=await fetch(WD+p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined});const j=await r.json();if(j.value&&j.value.error)throw Error(j.value.error+': '+j.value.message);return j.value;}
const exec=(sc,a=[])=>req('POST',`/session/${s}/execute/sync`,{script:sc,args:a});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function shot(name){await exec(`const t=document.querySelector('#toast');if(t){t.hidden=true;t.textContent='';}return true;`);await sleep(100);const png=await req('GET',`/session/${s}/screenshot`);await writeFile(`${OUT}/${name}.png`,Buffer.from(png,'base64'));}
try{const v=await req('POST','/session',{capabilities:{alwaysMatch:{browserName:'firefox',unhandledPromptBehavior:'ignore','moz:firefoxOptions':{binary:'/snap/firefox/9113/usr/lib/firefox/firefox',args:['-headless']}}}});s=v.sessionId;await req('POST',`/session/${s}/window/rect`,{width:1440,height:1000});await mkdir(OUT,{recursive:true});
await req('POST',`/session/${s}/url`,{url:`${BASE}?#module=sales&tab=invoices`});await sleep(600);
await exec(`[...document.querySelectorAll('button')].find((b)=>b.textContent.trim()==='New sales invoice').click();return true;`);await sleep(300);
await exec(`const f=document.querySelector('[data-invoice-form=sales]');const set=(n,v)=>{const e=f.querySelector('[name="'+n+'"]');if(e){e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}};set('party','Atlas Studio');const tr=document.querySelector('[data-inv-line]');const sl=(k,v)=>{const e=tr.querySelector('[data-inv-field="'+k+'"]');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};sl('item','ITM-PACK');sl('qty','1');sl('price','42');sl('tax','10');document.querySelector('[data-inv-save]').click();return true;`);await sleep(650);
await exec(`document.querySelector('[data-stat-submit="FBR"]').click();return true;`);await sleep(500);
await shot('2026-11-30-statutory-invoice-panel');
await exec(`location.hash='module=integrations&tab=fbr-register';return true;`);await sleep(450);await shot('2026-11-30-statutory-fbr-register');
await exec(`location.hash='module=integrations&tab=reconciliation';return true;`);await sleep(450);await shot('2026-11-30-statutory-reconciliation');
// create an exception from the unclassified fixture invoice
await exec(`location.hash='module=sales&tab=invoices&mode=editor&form=invoice&code=DEMO-SI-210';return true;`);await sleep(500);
await exec(`document.querySelector('[data-stat-submit="FBR"]').click();return true;`);await sleep(500);
await exec(`location.hash='module=integrations&tab=exceptions';return true;`);await sleep(450);await shot('2026-11-30-statutory-exceptions');
// mobile register
await req('POST',`/session/${s}/window/rect`,{width:390,height:844});await sleep(350);
await exec(`location.hash='module=integrations&tab=fbr-register';return true;`);await sleep(450);await shot('2026-11-30-mobile-statutory-fbr-register');
console.log('statutory captures done');}finally{if(s)await req('DELETE',`/session/${s}`)}
