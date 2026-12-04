// Authoritative commission stores shared by the ledger, payroll, screens and
// the commission lifecycle. Keeping the arrays here avoids circular imports
// between HRM, the entitlement engine and the lifecycle commands.
import {registerArray} from './transaction.js';

export const COMMISSION_PLANS = [
  {code: 'CP-COLLECT', name: 'Collections commission', metric: 'collections', basis: 'percent', rate: 2, source: 'Receipts', active: true},
  {code: 'CP-SALES', name: 'Sales commission', metric: 'sales', basis: 'percent', rate: 1.5, source: 'Invoices', active: true},
  {code: 'CP-RETURNS', name: 'Returns clawback', metric: 'returns', basis: 'percent', rate: -2, source: 'Credit notes', active: true},
  {code: 'CP-NEW', name: 'New customer commission', metric: 'customers acquired', basis: 'fixed', rate: 500, source: 'First invoice', active: true},
  {code: 'CP-LEADS', name: 'Qualified lead commission', metric: 'leads', basis: 'fixed', rate: 250, source: 'Lead register', active: true},
];
export const COMMISSIONS = [
  {id: 'COM-2026-001', employee: 'EMP-003', plan: 'CP-COLLECT', period: '2026-11', metric: 'collections', base: 500000, amount: 10000, source: 'COL-2026-11', date: '2026-11-30', status: 'approved', approvedBy: 'A. Rehman', notes: 'Approved November collections commission'},
  {id: 'COM-2026-002', employee: 'EMP-003', plan: 'CP-NEW', period: '2026-11', metric: 'customers acquired', base: 3, amount: 1500, source: 'CUS-2026-11', date: '2026-11-30', status: 'draft', approvedBy: '', notes: 'Three new customers; awaiting review'},
  {id: 'COM-2026-003', employee: 'EMP-003', plan: 'CP-SALES', period: '2026-10', metric: 'sales', base: 400000, amount: 6000, source: 'INV-2026-10', date: '2026-10-31', status: 'paid', paidAmount: 6000, approvedBy: 'A. Rehman', notes: 'October sales commission'},
];
registerArray(COMMISSION_PLANS, 'commission-plans');
registerArray(COMMISSIONS, 'commissions');
