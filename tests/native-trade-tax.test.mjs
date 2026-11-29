import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {NativeRuntime} from '../src/local/runtime.mjs';

const scope={company:'co',branch:'main'},password='Synthetic-tax-password-94';

async function fixture(t){
  const root=await mkdtemp(join(tmpdir(),'saven-tax-')),r=new NativeRuntime(root),owner=await r.bootstrap('owner-tax@example.test',password);
  r.provision(owner,{tenantId:'tax',ownerId:owner,...scope,name:'Synthetic tax books',currency:'PKR',writesUntil:Date.now()+86400000,entitlementSource:'TEST_ONLY'});
  t.after(async()=>{r.close();await rm(root,{recursive:true,force:true});});
  r.tradeParty('tax',owner,{...scope,id:'customer',kind:'customer',name:'Customer'});
  r.tradeParty('tax',owner,{...scope,id:'supplier',kind:'supplier',name:'Supplier'});
  return {r,owner,db:r.engine.tenant('tax')};
}
function post(r,owner,id,input){r.prepareTrade('tax',owner,id,input);return r.execute('tax',owner,id);}

test('native line invoices calculate net, tax and gross with exact integer cents and post the tax control',async t=>{
  const {r,owner}=await fixture(t);
  post(r,owner,'invoice-tax',{...scope,kind:'invoice',party:'customer',date:'2026-11-14',dueDate:'2026-11-30',reference:'INV-TAX-1',lines:[{description:'Consulting',account:'4000',quantity:'2',unitPrice:'100.00',discount:'0',taxRate:'10',taxAccount:'2100'}]});
  const report=r.trade('tax',owner,{...scope,asOf:'2026-11-16'}),invoice=report.documents.find(d=>d.kind==='invoice');
  assert.equal(invoice.total,'220.00');
  assert.equal(invoice.lines[0].net,'200.00');
  assert.equal(invoice.lines[0].tax,'20.00');
  assert.equal(invoice.lines[0].amount,'220.00');
  const trial=r.trial('tax',owner,scope),balances=Object.fromEntries(trial.rows.map(a=>[a.account,a.balance]));
  assert.equal(balances['1100'],'220.00');
  assert.equal(balances['4000'],'-200.00');
  assert.equal(balances['2100'],'-20.00');
  assert.equal(report.reconciliation.find(x=>x.account==='1100').difference,'0.00');
});

test('native supplier bills post recoverable tax and reconcile payables; tax credit notes reverse net and tax',async t=>{
  const {r,owner}=await fixture(t);
  post(r,owner,'bill-tax',{...scope,kind:'bill',party:'supplier',date:'2026-11-14',dueDate:'2026-11-30',reference:'BILL-TAX-1',lines:[{description:'Materials',account:'5000',quantity:'3',unitPrice:'10.00',discount:'0',taxRate:'5',taxAccount:'2100'}]});
  const bill=r.trade('tax',owner,{...scope,asOf:'2026-11-16'}).documents.find(d=>d.kind==='bill');
  assert.equal(bill.total,'31.50');
  assert.equal(bill.lines[0].net,'30.00');
  assert.equal(bill.lines[0].tax,'1.50');
  post(r,owner,'invoice-tax-2',{...scope,kind:'invoice',party:'customer',date:'2026-11-14',dueDate:'2026-11-30',reference:'INV-TAX-2',lines:[{description:'Service',account:'4000',quantity:'1',unitPrice:'100.00',discount:'0',taxRate:'10',taxAccount:'2100'}]});
  r.prepareTradeCredit('tax',owner,'credit-tax',{original:'invoice-tax-2',date:'2026-11-15',reference:'CN-TAX-1',reason:'Partial reversal',lines:[{lineNo:1,amount:'55.00'}]});
  r.execute('tax',owner,'credit-tax');
  const report=r.trade('tax',owner,{...scope,asOf:'2026-11-16'}),invoice=report.documents.find(d=>d.command_id==='invoice-tax-2');
  assert.equal(invoice.credited,'55.00');
  assert.equal(invoice.outstanding,'55.00');
  const trial=r.trial('tax',owner,scope),balances=Object.fromEntries(trial.rows.map(a=>[a.account,a.balance]));
  assert.equal(balances['1100'],'55.00');
  assert.equal(balances['4000'],'-50.00');
  assert.equal(balances['2100'],'-3.50');
  assert.equal(report.reconciliation.every(x=>x.difference==='0.00'),true);
});

test('taxed lines require an active tax account and reject a control account',async t=>{
  const {r,owner}=await fixture(t);
  assert.throws(()=>r.prepareTrade('tax',owner,'bad-tax-account',{...scope,kind:'invoice',party:'customer',date:'2026-11-14',dueDate:'2026-11-30',reference:'BAD-1',lines:[{description:'Service',account:'4000',quantity:'1',unitPrice:'10.00',discount:'0',taxRate:'10',taxAccount:'1100'}]}),/liability account|trade or inventory control/i);
  assert.throws(()=>r.prepareTrade('tax',owner,'bad-rate',{...scope,kind:'invoice',party:'customer',date:'2026-11-14',dueDate:'2026-11-30',reference:'BAD-2',lines:[{description:'Service',account:'4000',quantity:'1',unitPrice:'10.00',discount:'0',taxRate:'101',taxAccount:'2100'}]}),/percentage|cannot exceed/i);
});
