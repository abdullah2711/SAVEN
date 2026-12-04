// Independent synthetic UI fixtures. No business storage or posting endpoint.
import {cents,decimal} from './model.js';
import {registerArray, registerObject} from './transaction.js';
// Configured statement classification. Consumers read these flags instead of
// guessing from account-code prefixes or English group names. A future chart
// editor can change the classification without rewriting dashboards/reports.
const STATEMENT_META = {
  'Cash and bank': {current: true, cash: true},
  'Receivables and advances': {current: true},
  'Inventory': {current: true},
  'Tax assets': {current: true},
  'Fixed assets': {nonCurrent: true},
  'Accumulated depreciation': {nonCurrent: true, contra: true},
  'Payables': {current: true},
  'Tax liabilities': {current: true},
  'Advances': {current: true},
  'Clearing': {current: true},
  'Loans and other': {current: true},
  'Capital and reserves': {equity: true},
  'Sales — services': {revenue: true},
  'Other income': {otherIncome: true},
  'Sales returns': {revenue: true, contra: true},
  'Cost of sales': {cogs: true},
  'Operating expenses': {operatingExpense: true},
  'Impairment and tax': {taxExpense: true},
  'Depreciation and overhead': {operatingExpense: true},
  'Purchase returns': {purchaseContra: true},
};
const WIP_ACCOUNTS = new Set(['103002', '103004']);
export const chart = [
  ['101001', 'Cash', 'asset', 'Cash and bank', 'cash', 'cash'],
  ['101002', 'Operating bank', 'asset', 'Cash and bank', 'bank', 'bank'],
  ['101003', 'Petty cash', 'asset', 'Cash and bank', 'cash', 'cash'],
  ['102001', 'Trade receivables', 'asset', 'Receivables and advances', 'receivable', 'control'],
  ['102002', 'Advance income tax receivable', 'asset', 'Receivables and advances', '', 'tax'],
  ['102004', 'Advance sales tax receivable', 'asset', 'Receivables and advances', '', 'tax'],
  ['102005', 'Supplier advances paid', 'asset', 'Receivables and advances', '', 'advance'],
  ['102006', 'Final sales tax receivable', 'asset', 'Receivables and advances', 'tax', 'tax'],
  ['103001', 'Inventory — finished goods', 'asset', 'Inventory', '', ''],
  ['103002', 'Work in progress', 'asset', 'Inventory', '', ''],
  ['103003', 'Raw materials', 'asset', 'Inventory', '', ''],
  ['103004', 'Project work in progress', 'asset', 'Inventory', '', ''],
  ['104001', 'Recoverable input tax', 'asset', 'Tax assets', '', 'tax'],
  ['105001', 'Furniture & fixtures — cost', 'asset', 'Fixed assets', '', ''],
  ['105002', 'Motor vehicles — cost', 'asset', 'Fixed assets', '', ''],
  ['105003', 'Computer equipment — cost', 'asset', 'Fixed assets', '', ''],
  ['106001', 'Accumulated depreciation — furniture & fixtures', 'asset', 'Accumulated depreciation', '', ''],
  ['106002', 'Accumulated depreciation — motor vehicles', 'asset', 'Accumulated depreciation', '', ''],
  ['106003', 'Accumulated depreciation — computer equipment', 'asset', 'Accumulated depreciation', '', ''],
  ['107001', 'Accumulated impairment — furniture & fixtures', 'asset', 'Accumulated depreciation', '', ''],
  ['107002', 'Accumulated impairment — motor vehicles', 'asset', 'Accumulated depreciation', '', ''],
  ['107003', 'Accumulated impairment — computer equipment', 'asset', 'Accumulated depreciation', '', ''],
  ['201001', 'Trade payables', 'liability', 'Payables', 'payable', 'control'],
  ['202001', 'Output tax payable', 'liability', 'Tax liabilities', '', 'tax'],
  ['202002', 'Sales tax withheld', 'liability', 'Tax liabilities', '', 'tax'],
  ['202005', 'Withholding tax payable', 'liability', 'Tax liabilities', '', 'tax'],
  ['202006', 'Final sales tax payable', 'liability', 'Tax liabilities', 'tax', 'tax'],
  ['202007', 'Income tax payable', 'liability', 'Tax liabilities', '', ''],
  ['203001', 'Customer advances received', 'liability', 'Advances', '', 'advance'],
  ['204001', 'Goods received clearing', 'liability', 'Clearing', '', 'clearing'],
  ['205001', 'Labour clearing', 'liability', 'Loans and other', '', ''],
  ['205002', 'Employer contributions payable', 'liability', 'Loans and other', '', ''],
  ['205003', 'Commission payable', 'liability', 'Loans and other', '', ''],
  ['301001', 'Owner capital', 'equity', 'Capital and reserves', '', ''],
  ['301002', 'Opening balance equity', 'equity', 'Capital and reserves', '', ''],
  ['302001', 'Revaluation surplus', 'equity', 'Capital and reserves', '', ''],
  ['402001', 'Service revenue', 'income', 'Sales — services', '', ''],
  ['403001', 'Tax adjustment income', 'income', 'Other income', '', ''],
  ['404001', 'Sales returns', 'income', 'Sales returns', '', ''],
  ['501001', 'Cost of sales', 'expense', 'Cost of sales', '', ''],
  ['502001', 'Operating expenses', 'expense', 'Operating expenses', '', ''],
  ['502002', 'Bank charges', 'expense', 'Operating expenses', '', ''],
  ['502003', 'Employer contributions', 'expense', 'Operating expenses', '', ''],
  ['503001', 'Income tax expense', 'expense', 'Impairment and tax', '', ''],
  ['503002', 'Tax adjustment expense', 'expense', 'Impairment and tax', '', ''],
  ['503003', 'Impairment loss', 'expense', 'Impairment and tax', '', ''],
  ['504001', 'Depreciation expense', 'expense', 'Depreciation and overhead', '', ''],
  ['504002', 'Overhead applied', 'expense', 'Depreciation and overhead', '', ''],
  ['505001', 'Purchase returns', 'expense', 'Purchase returns', '', ''],

].map(([code, name, type, group, control, subtype]) => ({code, name, type, group, control: control || '', subtype: subtype || '', currency: 'PKR', active: true, ...(STATEMENT_META[group] || {}), wip: WIP_ACCOUNTS.has(code)}));
const line=(account,debit,credit,meta={})=>({account,debit,credit,project:'',location:'',costCentre:'',againstVoucher:'',supplierRef:'',...meta});
export const journals=[{id:'DEMO-JV-001',docType:'journal',date:'2026-11-01',narrative:'Capital introduced',party:'Owner',source:'Journal',lines:[line('101002','5000.00','0.00'),line('301001','0.00','5000.00')]},{id:'DEMO-SI-001',docType:'sales-invoice',date:'2026-11-03',due:'2026-12-03',narrative:'Service invoice',party:'Atlas Studio',source:'Sales invoice',lines:[line('102001','110.00','0.00'),line('402001','0.00','100.00'),line('202001','0.00','10.00')]},{id:'DEMO-PY-001',docType:'receipt',date:'2026-11-05',allocations:[{documentId:'DEMO-SI-001',amount:110,docType:'sales-invoice'}],againstVoucher:'DEMO-SI-001',narrative:'Invoice settlement',party:'Atlas Studio',source:'Payment',lines:[line('101002','110.00','0.00'),line('102001','0.00','110.00')]},{id:'DEMO-PI-001',docType:'purchase-bill',date:'2026-11-07',due:'2026-12-07',narrative:'Purchased services',party:'Willow Supplies',source:'Supplier bill',lines:[line('502001','50.00','0.00'),line('104001','5.00','0.00'),line('201001','0.00','55.00')]}];

// ---------------------------------------------------------------------------
// Operating sample. ~195 balanced documents for November 2026, generated
// deterministically from the same nine-account chart, so the register, ledger,
// trial balance, statements and the newer screens cannot disagree.
// Dimensions carried by every posting line, so the ledger can be sliced by them.
export const PROJECTS = [
  {code: 'PRJ-FALCON', name: 'Falcon warehouse fit-out', status: 'active', manager: 'S. Iqbal', accounts: ['101002', '402001', '502001']},
  {code: 'PRJ-MERIDIAN', name: 'Meridian clinic rollout', status: 'active', manager: 'N. Farooq', accounts: ['402001', '502001']},
  {code: 'PRJ-INDUS', name: 'Indus retail refit', status: 'on hold', manager: 'A. Rehman', accounts: ['402001', '502001']},
];
// Locations are a dimension on every posting, like project. Books stay company-wide.
export const LOCATIONS = [
  {code: 'HQ', name: 'Head office — Karachi', kind: 'office'},
  {code: 'OUT-KHI-01', name: 'Clifton outlet', kind: 'outlet'},
  {code: 'OUT-LHE-02', name: 'Gulberg outlet', kind: 'outlet'},
  {code: 'WH-KHI', name: 'Central warehouse', kind: 'warehouse'},
];
// Which projects and locations a party or sub-account may be used on. An empty
// list means every project or every location. Configuration, not a balance: it
// is set on the party or sub-account form and only narrows the journal picker.
// Access is read from PARTIES and CASH_BANK, so a form that sets membership
// takes effect everywhere immediately.

// Cash and bank sub-accounts. A sub-account is a party inside the control
// account (101002 bank, 101001/101003 cash). Membership of projects and locations
// is a data field on the sub-account: blank means all.
export const BANK_NAMES = ['Standard Bank — current 0123456789', 'Meezan Bank — current 0987654321'];
export const CASH_NAMES = ['Front desk — A. Khan', 'Store counter — S. Ali'];
export const CASH_BANK = [
  {code: 'CB-0001', name: BANK_NAMES[0], kind: 'bank', control: '101002', reference: 'PK36STAN0000123456789012', projects: [], locations: []},
  {code: 'CB-0002', name: BANK_NAMES[1], kind: 'bank', control: '101002', reference: 'PK36MEZN0000987654321098', projects: [], locations: []},
  {code: 'CB-0003', name: CASH_NAMES[0], kind: 'cash', control: '101001', reference: 'Front desk till', projects: [], locations: ['HQ']},
  {code: 'CB-0004', name: CASH_NAMES[1], kind: 'cash', control: '101003', reference: 'Warehouse counter', projects: [], locations: ['WH-KHI']},
];

// Tax rules. A rule is a default; a document line may override it.
// One source for every document series. The journal composes
// prefix-MONTH-YEAR-sequence; the others are prefix + sequence.
export const NUMBERING = {
  journal: {prefix: 'JV', month: true, year: true, next: 1, padding: 4},
  sales: {prefix: 'SI-2026-', next: 301, padding: 3},
  purchase: {prefix: 'PI-2026-', next: 301, padding: 3},
  payment: {prefix: 'PAY', month: true, year: true, next: 1, padding: 4},
  receipt: {prefix: 'RCPT', month: true, year: true, next: 1, padding: 4},
};

export const TAX_RULES = [
  {code: 'TAX-0001', name: 'Output sales tax 10%', kind: 'output', rate: 10, basis: 'exclusive', scope: 'all', from: '2026-07-01', to: '', projects: [], locations: []},
  {code: 'TAX-0002', name: 'Input tax 10%', kind: 'input', rate: 10, basis: 'exclusive', scope: 'all', from: '2026-07-01', to: '', projects: [], locations: []},
  {code: 'TAX-0003', name: 'Withholding on services 4.5%', kind: 'withholding_income', rate: 4.5, basis: 'exclusive', scope: 'all', from: '2026-07-01', to: '', projects: [], locations: []},
  {code: 'TAX-0004', name: 'Advance tax deducted by customer 0.5%', kind: 'advance_income', rate: 0.5, basis: 'exclusive', scope: 'all', from: '2026-07-01', to: '', projects: [], locations: []},
  {code: 'TAX-0005', name: 'Output sales tax 15% — services', kind: 'output', rate: 15, basis: 'exclusive', scope: 'groups', groups: ['Services'], from: '2026-07-01', to: '', projects: [], locations: [], description: 'Specific services rate; all-items 10% remains the fallback.'},
  {code: 'TAX-0006', name: 'Input tax 15% — packaging', kind: 'input', rate: 15, basis: 'exclusive', scope: 'groups', groups: ['Packaging'], from: '2026-07-01', to: '', projects: [], locations: [], description: 'Specific packaging purchase rate.'},
  {code: 'TAX-0007', name: 'Advance sales tax deducted 1%', kind: 'advance_sales', rate: 1, basis: 'exclusive', scope: 'all', from: '2026-07-01', to: '', projects: [], locations: []},
  {code: 'TAX-0008', name: 'Sales tax withheld 1%', kind: 'withholding_sales', rate: 1, basis: 'exclusive', scope: 'all', from: '2026-07-01', to: '', projects: [], locations: []},
];

// Light item master for accounting. Tracked items are the only ones Inventory
// would value; quantities never live here.
// Custom fields added in Settings → Forms & fields. Stored on the document.
export const CUSTOM_FIELDS = [];

// Currencies offered by the business. Every document stores its own currency and
// the rate used, while the ledger keeps the primary currency.
export const CURRENCIES = {primary: 'PKR', allowed: ['PKR', 'USD', 'GBP', 'AED']};

// Groups used by parties and items. They are data for reporting and defaults.
export const PARTY_GROUPS = [
  {code: 'RET', name: 'Retail', kind: 'customer', description: 'Walk-in and small accounts'},
  {code: 'WHO', name: 'Wholesale', kind: 'customer', description: 'Trade customers with terms'},
  {code: 'SVC', name: 'Services', kind: 'supplier', description: 'Service providers'},
  {code: 'MAT', name: 'Materials', kind: 'supplier', description: 'Goods and packaging suppliers'},
];
export const ITEM_GROUPS = [
  {code: 'SRV', name: 'Services', description: 'Never valued or counted'},
  {code: 'PKG', name: 'Packaging', description: 'Tracked packaging materials'},
  {code: 'PRT', name: 'Printing', description: 'Printing consumables'},
  {code: 'GEN', name: 'General', description: 'Everything else'},
];

export const ITEMS = [
  {code: 'SRV-CONSULT', name: 'Consulting hour', group: 'Services', unit: 'hour', description: 'Professional consulting time', income: '402001', expense: '502001', tax: 'TAX-0001', salesTax: 'TAX-0001', purchaseTax: '', tracked: false, salePrice: 8500, purchasePrice: 0, reorder: 0, leadTime: 0, status: 'Active', batchPolicy: 'none', batchMethod: 'fifo'},
  {code: 'SRV-SUPPORT', name: 'Support retainer', group: 'Services', unit: 'month', description: 'Monthly support retainer', income: '402001', expense: '502001', tax: 'TAX-0001', salesTax: 'TAX-0001', purchaseTax: '', tracked: false, salePrice: 45000, purchasePrice: 0, reorder: 0, leadTime: 0, status: 'Active', batchPolicy: 'none', batchMethod: 'fifo'},
  {code: 'ITM-PACK', name: 'Packaging carton', group: 'Packaging', unit: 'piece', description: 'Printed shipping carton', income: '402001', expense: '502001', tax: 'TAX-0002', salesTax: 'TAX-0001', purchaseTax: 'TAX-0002', tracked: true, salePrice: 42, purchasePrice: 24, reorder: 200, leadTime: 7, status: 'Active', batchPolicy: 'optional', batchMethod: 'fifo', qtyDecimals: 2},
  {code: 'ITM-INK', name: 'Printing ink', group: 'Printing', unit: 'litre', description: 'Offset printing ink', income: '402001', expense: '502001', tax: 'TAX-0002', salesTax: 'TAX-0001', purchaseTax: 'TAX-0002', tracked: true, salePrice: 620, purchasePrice: 460, reorder: 20, leadTime: 10, status: 'Active', batchPolicy: 'optional', batchMethod: 'fifo', qtyDecimals: 3},
];

export const CUSTOMER_NAMES = ['Atlas Studio','Linden Design','Harbor Workshop','Crescent Textiles','Meridian Pharma','Orion Logistics','Sapphire Retail','Indus Packaging','Kestrel Engineering','Marina Hospitality','Zenith Electrical','Falcon Chemicals','Imran Yousuf','Farah Siddiqui'];
export const SUPPLIER_NAMES = ['Willow Supplies','Maple Packaging','Cedar Services','Pak Print House','Al-Noor Freight','Metro Office Supply','Secure Line','Digital Systems'];
const TERMS = [30, 15, 45, 0];
const LIMITS = [500000, 250000, 1000000, 0];
export const PARTIES = [
  ...CUSTOMER_NAMES.map((name, i) => ({
    code: 'CUS-' + String(101 + i), name, type: 'customer',
    group: i % 3 === 0 ? 'Retail' : 'Wholesale',
    terms: TERMS[i % 4], limit: name === 'Atlas Studio' ? 5000000 : LIMITS[i % 4],
    status: name === 'Marina Hospitality' ? 'Hold' : 'Active',
    taxId: 'NTN-' + String(4100000 + i * 37),
    projects: name === 'Atlas Studio' ? ['PRJ-MERIDIAN'] : name === 'Meridian Pharma' ? ['PRJ-MERIDIAN'] : [],
    locations: name === 'Atlas Studio' ? ['HQ', 'OUT-KHI-01'] : name === 'Meridian Pharma' ? ['OUT-LHE-02'] : [],
  })),
  ...SUPPLIER_NAMES.map((name, i) => ({
    code: 'SUP-' + String(201 + i), name, type: 'supplier',
    group: i % 2 === 0 ? 'Services' : 'Materials',
    terms: TERMS[(i + 1) % 4], limit: LIMITS[(i + 2) % 4],
    status: 'Active',
    taxId: 'NTN-' + String(5200000 + i * 53),
    projects: name === 'Willow Supplies' ? ['PRJ-FALCON'] : [],
    locations: [],
  })),
];

const locationFor = (i) => LOCATIONS[i % LOCATIONS.length].code;
export const COST_CENTRES = [
  {code: 'CC-ADM', name: 'Administration', description: 'Head office and management'},
  {code: 'CC-OPS', name: 'Operations', description: 'Delivery and production'},
  {code: 'CC-SAL', name: 'Sales', description: 'Selling and marketing'},
  {code: 'CC-WHS', name: 'Warehouse', description: 'Storage and handling'},
];
const projectFor = (i) => (i % 5 === 0 ? '' : PROJECTS[i % PROJECTS.length].code);
const centreFor = (i) => COST_CENTRES[i % COST_CENTRES.length].name;

const SAMPLE_CUSTOMERS=['Atlas Studio','Linden Design','Harbor Workshop','Crescent Textiles','Meridian Pharma','Orion Logistics','Sapphire Retail','Indus Packaging','Kestrel Engineering','Marina Hospitality','Zenith Electrical','Falcon Chemicals'];
const SAMPLE_SUPPLIERS=['Willow Supplies','Maple Packaging','Cedar Services','Pak Print House','Al-Noor Freight','Metro Office Supply','Secure Line','Digital Systems'];
const seeded=(()=>{let x=0x2f6e2b1;return()=>{x=(x*1103515245+12345)>>>0;return x/4294967296;};})();
const r2=n=>Math.round(n*100)/100;
const amt=(n)=>n.toFixed(2);
const dayOf=i=>String(1+Math.floor(i*29/195)).padStart(2,'0');

export const ADVANCES_SEED = [
  {id: 'ADV-2026-0001', party: 'Atlas Studio', direction: 'receive', date: '2026-11-10', amount: 25000, applied: 5000, method: 'Bank transfer', account: 'Standard Bank — current 0123456789', accountControl: '101002', notes: 'Advance against the November programme'},
  {id: 'ADV-2026-0002', party: 'Willow Supplies', direction: 'pay', date: '2026-11-11', amount: 10000, applied: 0, method: 'Bank transfer', account: 'Meezan Bank — current 0987654321', accountControl: '101002', notes: 'Advance for packaging materials'},
  {id: 'ADV-2026-0003', party: 'Sapphire Retail', direction: 'receive', date: '2026-11-14', amount: 4000, applied: 0, method: 'Cash', account: 'Front desk — A. Khan', accountControl: '101001', notes: 'Counter advance'},
];
export const ADVANCE_APPLIED_SEED = [
  {id: 'ADVA-2026-0001', advanceId: 'ADV-2026-0001', docId: 'DEMO-SI-291', party: 'Atlas Studio', amount: 5000, date: '2026-11-12'},
];
export const EXTRA_JOURNALS = [
  {id: 'DEMO-ADV-0001', docType: 'advance', documentId: 'ADV-2026-0001', date: '2026-11-10', narrative: 'Customer advance · Atlas Studio', party: 'Atlas Studio', source: 'Advance', subtype: 'Customer advance', lines: [line('101002', '25000.00', '0.00', {party: 'Standard Bank — current 0123456789'}), line('203001', '0.00', '25000.00', {party: 'Atlas Studio'})]},
  {id: 'DEMO-ADVA-0001', docType: 'advance-application', documentId: 'ADVA-2026-0001', date: '2026-11-12', narrative: 'Apply advance · Atlas Studio', party: 'Atlas Studio', source: 'Advance', subtype: 'Advance application', lines: [line('203001', '5000.00', '0.00', {party: 'Atlas Studio'}), line('102001', '0.00', '5000.00', {party: 'Atlas Studio'})]},
  {id: 'DEMO-ADV-0002', docType: 'advance', documentId: 'ADV-2026-0002', date: '2026-11-11', narrative: 'Supplier advance · Willow Supplies', party: 'Willow Supplies', source: 'Advance', subtype: 'Supplier advance', lines: [line('102005', '10000.00', '0.00', {party: 'Willow Supplies'}), line('101002', '0.00', '10000.00', {party: 'Meezan Bank — current 0987654321'})]},
  {id: 'DEMO-ADV-0003', docType: 'advance', documentId: 'ADV-2026-0003', date: '2026-11-14', narrative: 'Counter advance · Sapphire Retail', party: 'Sapphire Retail', source: 'Advance', subtype: 'Customer advance', lines: [line('101001', '4000.00', '0.00', {party: 'Front desk — A. Khan'}), line('203001', '0.00', '4000.00', {party: 'Sapphire Retail'})]},
  {id: 'GL-ADJ-2026-0001', docType: 'tax-adjustment', documentId: 'ADJ-2026-0001', date: '2026-08-10', narrative: 'Unclaimable input — PRA August', party: 'Cedar Services', source: 'Tax', subtype: 'Tax adjustment', lines: [line('503002', '300.00', '0.00', {party: 'Cedar Services'}), line('104001', '0.00', '300.00', {party: 'Cedar Services'})]},
  {id: 'GL-ADJ-2026-0002', docType: 'tax-adjustment', documentId: 'ADJ-2026-0002', date: '2026-08-15', narrative: 'Credit note output difference', party: 'Falcon Chemicals', source: 'Tax', subtype: 'Tax adjustment', lines: [line('202001', '500.00', '0.00', {party: 'Falcon Chemicals'}), line('403001', '0.00', '500.00', {party: 'Falcon Chemicals'})]},
  {id: 'GL-ADJ-2026-0003', docType: 'tax-adjustment', documentId: 'ADJ-2026-0003', date: '2026-09-05', narrative: 'Advance certificate difference', party: 'Orion Logistics', source: 'Tax', subtype: 'Tax adjustment', lines: [line('503002', '200.00', '0.00', {party: 'Orion Logistics'}), line('102002', '0.00', '200.00', {party: 'Orion Logistics'})]},
  {id: 'GL-ADJ-2026-0004', docType: 'tax-adjustment', documentId: 'ADJ-2026-0004', date: '2026-09-12', narrative: 'Advance sales not claimable', party: 'Atlas Studio', source: 'Tax', subtype: 'Tax adjustment', lines: [line('503002', '150.00', '0.00', {party: 'Atlas Studio'}), line('102004', '0.00', '150.00', {party: 'Atlas Studio'})]},
  {id: 'GL-ADJ-2026-0005', docType: 'tax-adjustment', documentId: 'ADJ-2026-0005', date: '2026-10-08', narrative: 'Withholding certificate correction', party: 'Willow Supplies', source: 'Tax', subtype: 'Tax adjustment', lines: [line('202005', '100.00', '0.00', {party: 'Willow Supplies'}), line('403001', '0.00', '100.00', {party: 'Willow Supplies'})]},
  {id: 'GL-ADJ-2026-0006', docType: 'tax-adjustment', documentId: 'ADJ-2026-0006', date: '2026-10-18', narrative: 'Withholding sales difference', party: 'Maple Packaging', source: 'Tax', subtype: 'Tax adjustment', lines: [line('202002', '80.00', '0.00', {party: 'Maple Packaging'}), line('403001', '0.00', '80.00', {party: 'Maple Packaging'})]},
];

export const operatingJournals=(()=>{
  const customers=SAMPLE_CUSTOMERS, suppliers=SAMPLE_SUPPLIERS;
  // Type tokens, then a deterministic shuffle so the month interleaves instead
  // of posting all sales before all receipts.
  const kinds=[...Array(70).fill('sale'),...Array(55).fill('receipt'),...Array(40).fill('bill'),...Array(24).fill('payment'),...Array(6).fill('expense')];
  for(let i=kinds.length-1;i>0;i--){const j=Math.floor(seeded()*(i+1));[kinds[i],kinds[j]]=[kinds[j],kinds[i]];}
  const docs=kinds.map((kind,i)=>{
    const day=String(1+Math.floor(i*29/kinds.length)).padStart(2,'0');
    const date='2026-11-'+day;
    const project=projectFor(i), location=locationFor(i), centre=centreFor(i), against='';
    if(kind==='sale'){
      const gross=r2(25000+seeded()*50000), net=r2(gross/1.1), tax=r2(gross-net);
      const party=customers[i%customers.length];
      const terms=TERMS[i%TERMS.length]||30;
      const due=new Date(new Date(date+'T00:00:00Z').getTime()+terms*86400000).toISOString().slice(0,10);
      return {id:'DEMO-SI-'+String(100+i),docType:'sales-invoice',date,due,subtype:'Invoice',project,location,party,partyType:'Customer',source:'Sales invoice',supplierRef:'',againstVoucher:'',lines:[line('102001',amt(gross),'0.00',{project,costCentre:centre,location,party}),line('402001','0.00',amt(net),{project,costCentre:centre,location}),line('202001','0.00',amt(tax),{project,costCentre:centre,location})]};
    }
    if(kind==='receipt'){
      return {id:'DEMO-PY-'+String(100+i),docType:'receipt',date,subtype:'Receipt',project,location,party:customers[i%customers.length],partyType:'Customer',source:'Payment',supplierRef:'',againstVoucher:'',allocations:[],lines:[]};
    }
    if(kind==='bill'){
      const value=r2(20000+seeded()*50000);
      const party=suppliers[i%suppliers.length];
      const terms=TERMS[(i+1)%TERMS.length]||30;
      const due=new Date(new Date(date+'T00:00:00Z').getTime()+terms*86400000).toISOString().slice(0,10);
      return {id:'DEMO-PI-'+String(100+i),docType:'purchase-bill',date,due,subtype:'Bill',project,location,party,partyType:'Supplier',source:'Supplier bill',supplierRef:'SUP-'+String(4100+i),againstVoucher:'',lines:[line('502001',amt(value),'0.00',{project,costCentre:centre,location}),line('201001','0.00',amt(value),{project,costCentre:centre,location,party})]};
    }
    if(kind==='payment'){
      return {id:'DEMO-JV-'+String(100+i),docType:'payment',date,subtype:'Payment',project,location,party:suppliers[i%suppliers.length],partyType:'Supplier',source:'Payment',supplierRef:'',againstVoucher:'',allocations:[],lines:[]};
    }
    const value=r2(60000+seeded()*80000);
    return {id:'DEMO-JV-'+String(500+i),docType:'journal',date,subtype:'Expense',project:'',location,party:'Internal',partyType:'',source:'Journal',supplierRef:'',againstVoucher:'',lines:[line('502001',amt(value),'0.00',{project,costCentre:centre,location}),line('101002','0.00',amt(value),{project,costCentre:centre,location,party:BANK_NAMES[i%BANK_NAMES.length]})]};
  });
  const open=new Map(docs.filter((d)=>d.docType==='sales-invoice'||d.docType==='purchase-bill').map((d)=>{
    const control=d.docType==='sales-invoice'?'102001':'201001';
    const total=d.lines.filter((l)=>l.account===control).reduce((n,l)=>n+(d.docType==='sales-invoice'?Number(l.debit):Number(l.credit)),0);
    return [d.id,{doc:d,due:total,open:total}];
  }));
  const take=(kind,date,preferredParty)=>{
    const eligible=[...open.values()].filter((x)=>x.doc.docType===kind&&x.open>0.005&&x.doc.date<=date)
      .sort((a,b)=>a.doc.date.localeCompare(b.doc.date)||a.doc.id.localeCompare(b.doc.id));
    const preferred=eligible.filter((x)=>x.doc.party===preferredParty);
    return preferred.length?preferred:eligible;
  };
  for(const d of docs){
    if(d.docType!=='receipt'&&d.docType!=='payment') continue;
    const sale=d.docType==='receipt';
    let amount=r2(30000+seeded()*55000);
    const candidates=take(sale?'sales-invoice':'purchase-bill',d.date,d.party);
    if(!candidates.length){ d.party= sale?customers[0]:suppliers[0]; }
    const allocations=[];
    let left=amount;
    for(const row of candidates){
      if(left<=0.005) break;
      const applied=r2(Math.min(left,row.open));
      if(applied<=0.005) continue;
      row.open=r2(row.open-applied);
      allocations.push({documentId:row.doc.id,amount:applied,docType:row.doc.docType});
      left=r2(left-applied);
    }
    const allocated=r2(allocations.reduce((n,a)=>n+a.amount,0));
    const advance=r2(Math.max(0,left));
    d.allocations=allocations;
    d.againstVoucher=allocations.map((a)=>a.documentId).join(', ');
    d.party=allocations.length?open.get(allocations[0].documentId).doc.party:d.party;
    d.partyType=sale?'Customer':'Supplier';
    const cash={account:'101002',party:BANK_NAMES[0],project:d.project,location:d.location,costCentre:centreFor(0)};
    if(sale){
      d.lines=[line('101002',amt(amount),'0.00',cash),line('102001','0.00',amt(allocated),{party:d.party,project:d.project,location:d.location}),...(advance?[line('203001','0.00',amt(advance),{party:d.party,project:d.project,location:d.location})]:[])];
    }else{
      d.lines=[line('201001',amt(allocated),'0.00',{party:d.party,project:d.project,location:d.location}),...(advance?[line('102005',amt(advance),'0.00',{party:d.party,project:d.project,location:d.location})]:[]),line('101002','0.00',amt(amount),cash)];
    }
  }
  return docs.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
})();

export function fixture(company){return company==='Northstar Trading'?journals.concat(operatingJournals).concat(EXTRA_JOURNALS):[];}
export function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
export function ledger(data,{account='',from='2026-11-01',to='2026-11-30',query=''}={}){if(!validDate(from)||!validDate(to)||from>to)throw Error('Choose a valid date range.');const running=new Map(),opening=new Map();for(const j of data.filter(j=>j.date<from))for(const l of j.lines)opening.set(l.account,(opening.get(l.account)||0n)+cents(l.debit)-cents(l.credit));for(const [a,n] of opening)running.set(a,n);const rows=[];for(const j of data.filter(j=>j.date>=from&&j.date<=to).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)))for(const [i,l] of j.lines.entries()){running.set(l.account,(running.get(l.account)||0n)+cents(l.debit)-cents(l.credit));if((!account||l.account===account)&&(j.id+' '+j.narrative+' '+j.party+' '+l.account).toLowerCase().includes(query.toLowerCase()))rows.push({...l,id:j.id,date:j.date,narrative:j.narrative,party:j.party,source:j.source,line:i+1,balance:decimal(running.get(l.account))});}return {rows,opening:account?decimal(opening.get(account)||0n):null,closing:account?decimal(running.get(account)||0n):null,debit:decimal(rows.reduce((n,l)=>n+cents(l.debit),0n)),credit:decimal(rows.reduce((n,l)=>n+cents(l.credit),0n))};}
export function trial(data,{from='2026-11-01',to='2026-11-30'}={},books=chart){ledger(data,{from,to});return books.map(a=>{let opening=0n,debit=0n,credit=0n;for(const j of data.filter(j=>j.date<=to))for(const l of j.lines.filter(l=>l.account===a.code)){if(j.date<from)opening+=cents(l.debit)-cents(l.credit);else{debit+=cents(l.debit);credit+=cents(l.credit);}}const closing=opening+debit-credit;return {...a,opening:decimal(opening),debit:decimal(debit),credit:decimal(credit),closingDebit:decimal(closing>0n?closing:0n),closingCredit:decimal(closing<0n?-closing:0n)};});}
export function statements(data,range={},books=chart){const period=trial(data,range,books),all=trial(data,{from:'1900-01-01',to:range.to||'2026-11-30'},books),value=a=>cents(a.closingDebit)-cents(a.closingCredit),sum=(rows,type)=>rows.filter(a=>a.type===type).reduce((n,a)=>n+value(a),0n),income=period.filter(a=>a.type==='income').reduce((n,a)=>n+cents(a.credit)-cents(a.debit),0n),expenses=period.filter(a=>a.type==='expense').reduce((n,a)=>n+cents(a.debit)-cents(a.credit),0n),profit=income-expenses,accumulatedProfit=-sum(all,'income')-sum(all,'expense'),assets=sum(all,'asset'),liabilities=-sum(all,'liability'),capital=-sum(all,'equity');return {income:decimal(income),expenses:decimal(expenses),profit:decimal(profit),assets:decimal(assets),liabilities:decimal(liabilities),capital:decimal(capital),accumulatedProfit:decimal(accumulatedProfit),equity:decimal(capital+accumulatedProfit),balanced:assets===liabilities+capital+accumulatedProfit,accounts:all};}
export function reviewJournal(draft,accounts=chart){if(!validDate(draft.date))throw Error('Choose a valid posting date.');if(!draft.reference?.trim()||draft.reference.length>60||!draft.narrative?.trim())throw Error('Reference and narrative are required.');if(!Array.isArray(draft.lines)||draft.lines.length<2||draft.lines.length>40)throw Error('Use 2 to 40 lines.');let debit=0n,credit=0n;const lines=draft.lines.map(l=>{if(!accounts.some(a=>a.code===l.account&&a.active))throw Error('Choose an active account.');const ctl=accounts.find(a=>a.code===l.account&&a.control);if(ctl&&!(l.party||'').trim())throw Error(ctl.code+' '+ctl.name+' is a control account: every line needs a party or sub-account, with no exception.');const dr=cents(l.debit||'0'),cr=cents(l.credit||'0');if(!((dr>0n&&cr===0n)||(cr>0n&&dr===0n)))throw Error('Each line needs one positive debit or credit.');debit+=dr;credit+=cr;return {...l,debit:decimal(dr),credit:decimal(cr)};});if(debit!==credit||debit===0n)throw Error('Debits and credits must balance before review.');return {lines,debit:decimal(debit),credit:decimal(credit),decision:draft.decision==='review'?'Independent review':'Authorized direct post',posted:false};}
export function csv(rows){return rows.map(row=>row.map(value=>{let s=String(value??'');if(!/^-?\d+(?:\.\d+)?$/.test(s)&&/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}).join(',')).join('\r\n');}

// Master data participates in the same transaction boundary as documents.
registerArray(chart, 'chart-of-accounts');
registerArray(PROJECTS, 'projects');
registerArray(LOCATIONS, 'locations');
registerArray(CASH_BANK, 'cash-bank');
registerArray(TAX_RULES, 'tax-rules');
registerArray(CUSTOM_FIELDS, 'custom-fields');
registerArray(PARTIES, 'parties');
registerArray(COST_CENTRES, 'cost-centres');
registerArray(ADVANCES_SEED, 'advance-seed');
registerArray(EXTRA_JOURNALS, 'extra-journals');
registerObject(CURRENCIES, 'currencies');
