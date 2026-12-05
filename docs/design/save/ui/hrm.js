// HR and payroll: employees, contracts, pay structures, leave, payroll runs,
// payslips and benefits. Session fixtures; no statutory or tax filing claims.
import {escape as e} from './model.js';
import {NUMBERING, CASH_BANK} from './accounting-model.js';
import {postJournal, reverseJournalsFor} from './ledger-store.js';
import {registerArray, runTransaction} from './transaction.js';
import {openPrintDialog, buildPayrollSnapshot} from './print-engine.js';
import {postingProblem} from './periods.js';
import {accountSetting} from './settings-store.js';
import {currentUser, can} from './access-store.js';
import {customFieldColumns, customFieldCell} from './custom-fields.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const fieldAllowed = (key) => (globalThis.__SAVEN_CAN_FIELD__ || (() => true))(key);
const actionAllowed = (module, page, action) => (globalThis.__SAVEN_CAN__ || (() => true))(module, page, action);
const today = '2026-11-30';
const AUDIT = [];
registerArray(AUDIT, 'hrm-audit');
const audit = (action, id, detail = '') => AUDIT.push({at: new Date().toISOString(), action, id, detail, actor: 'A. Rehman'});
const F = {q: '', status: '', tab: 'employees'};
let COMMISSION_PAGE = 1;
const COMMISSION_PAGE_SIZE = 50;

export const DEPARTMENTS = ['Finance', 'Operations', 'Sales', 'Warehouse', 'Production', 'Administration'];
export const EMPLOYEES = [
  {code: 'EMP-001', name: 'Ayesha Rehman', department: 'Finance', position: 'Finance manager', manager: '', join: '2026-07-01', separation: '', status: 'Active', email: 'ayesha@example.test', phone: '0300-0000001', address: 'Karachi', bank: 'Standard Bank — 0123456789', taxId: 'NTN-1000001', calendar: 'CAL-MON-FRI', salary: 180000, structure: 'STR-PERM', notes: 'Owner-authorized finance lead.'},
  {code: 'EMP-002', name: 'Bilal Khan', department: 'Warehouse', position: 'Storekeeper', manager: 'EMP-001', join: '2026-07-15', separation: '', status: 'Active', email: 'bilal@example.test', phone: '0300-0000002', address: 'Karachi', bank: 'Standard Bank — 0123456790', taxId: 'NTN-1000002', calendar: 'CAL-MON-FRI', salary: 72000, structure: 'STR-PERM', notes: ''},
  {code: 'EMP-003', name: 'Sana Ali', department: 'Sales', position: 'Account manager', manager: 'EMP-001', join: '2026-08-01', separation: '', status: 'Active', email: 'sana@example.test', phone: '0300-0000003', address: 'Karachi', bank: 'Standard Bank — 0123456791', taxId: 'NTN-1000003', calendar: 'CAL-MON-FRI', salary: 110000, structure: 'STR-PERM', notes: ''},
  {code: 'EMP-004', name: 'Usman Farooq', department: 'Production', position: 'Press operator', manager: 'EMP-001', join: '2026-09-01', separation: '', status: 'Active', email: 'usman@example.test', phone: '0300-0000004', address: 'Karachi', bank: 'Standard Bank — 0123456792', taxId: 'NTN-1000004', calendar: 'CAL-MON-FRI', salary: 65000, structure: 'STR-HOURLY', notes: 'Attendance-based component applies.'},
  {code: 'EMP-005', name: 'Hina Qureshi', department: 'Administration', position: 'Office assistant', manager: 'EMP-001', join: '2026-10-01', separation: '', status: 'Active', email: 'hina@example.test', phone: '0300-0000005', address: 'Karachi', bank: 'Standard Bank — 0123456793', taxId: 'NTN-1000005', calendar: 'CAL-MON-FRI', salary: 52000, structure: 'STR-PERM', notes: ''},
  {code: 'EMP-006', name: 'Faisal Iqbal', department: 'Sales', position: 'Sales representative', manager: 'EMP-003', join: '2026-07-20', separation: '2026-11-15', status: 'Separated', email: 'faisal@example.test', phone: '0300-0000006', address: 'Karachi', bank: 'Standard Bank — 0123456794', taxId: 'NTN-1000006', calendar: 'CAL-MON-FRI', salary: 68000, structure: 'STR-PERM', notes: 'Final settlement completed.'},
];

export const CONTRACTS = [
  {id: 'CON-2026-001', employee: 'EMP-001', version: 1, salary: 180000, start: '2026-07-01', end: '2027-06-30', structure: 'STR-PERM', frequency: 'Monthly', probation: '3 months', notice: '30 days', leaveEntitlement: 20, benefits: ['Health cover', 'Provident fund'], description: 'Permanent finance contract.', status: 'Active'},
  {id: 'CON-2026-002', employee: 'EMP-002', version: 1, salary: 72000, start: '2026-07-15', end: '2027-07-14', structure: 'STR-PERM', frequency: 'Monthly', probation: '3 months', notice: '30 days', leaveEntitlement: 20, benefits: ['Health cover'], description: 'Permanent warehouse contract.', status: 'Active'},
  {id: 'CON-2026-003', employee: 'EMP-003', version: 1, salary: 110000, start: '2026-08-01', end: '2027-07-31', structure: 'STR-PERM', frequency: 'Monthly', probation: '3 months', notice: '30 days', leaveEntitlement: 20, benefits: ['Health cover', 'Commission plan'], description: 'Permanent sales contract.', status: 'Active'},
  {id: 'CON-2026-004', employee: 'EMP-004', version: 1, salary: 65000, start: '2026-09-01', end: '2027-08-31', structure: 'STR-HOURLY', frequency: 'Monthly', probation: '1 month', notice: '15 days', leaveEntitlement: 18, benefits: ['Transport'], description: 'Production contract with attendance component.', status: 'Active'},
  {id: 'CON-2026-005', employee: 'EMP-005', version: 1, salary: 52000, start: '2026-10-01', end: '2027-09-30', structure: 'STR-PERM', frequency: 'Monthly', probation: '3 months', notice: '30 days', leaveEntitlement: 20, benefits: ['Health cover'], description: 'Permanent administration contract.', status: 'Active'},
  {id: 'CON-2026-006', employee: 'EMP-006', version: 1, salary: 68000, start: '2026-07-20', end: '2026-11-15', structure: 'STR-PERM', frequency: 'Monthly', probation: '3 months', notice: '30 days', leaveEntitlement: 20, benefits: [], description: 'Ended on separation.', status: 'Ended'},
];

export const PAY_COMPONENTS = [
  {code: 'BASIC', name: 'Basic salary', type: 'earning', calc: 'percent', rate: 60, base: 'salary', amount: 0, units: 0, formula: '', taxable: true, account: '502001', sequence: 10},
  {code: 'HRA', name: 'House rent allowance', type: 'earning', calc: 'percent', rate: 30, base: 'salary', amount: 0, units: 0, formula: '', taxable: true, account: '502001', sequence: 20},
  {code: 'TRANSPORT', name: 'Transport allowance', type: 'earning', calc: 'percent', rate: 10, base: 'salary', amount: 0, units: 0, formula: '', taxable: true, account: '502001', sequence: 30},
  {code: 'ATTEND', name: 'Attendance allowance', type: 'earning', calc: 'fixed', rate: 0, base: 'salary', amount: 0, units: 0, formula: '', taxable: true, account: '502001', sequence: 40},
  {code: 'EOBI', name: 'EOBI employee contribution', type: 'deduction', calc: 'fixed', rate: 0, base: 'gross', amount: 370, units: 0, formula: '', taxable: false, account: '205002', sequence: 100},
  {code: 'TAX', name: 'Income tax withholding', type: 'deduction', calc: 'percent', rate: 5, base: 'gross', amount: 0, units: 0, formula: '', taxable: false, account: '202007', sequence: 110},
  {code: 'LOAN', name: 'Staff loan recovery', type: 'deduction', calc: 'fixed', rate: 0, base: 'gross', amount: 0, units: 0, formula: '', taxable: false, account: '102001', sequence: 120},
  {code: 'EOBI-ER', name: 'Employer EOBI contribution', type: 'employer', calc: 'percent', rate: 5, base: 'gross', amount: 0, units: 0, formula: '', taxable: false, account: '205002', sequence: 200},
];

export const STRUCTURES = [
  {code: 'STR-PERM', name: 'Permanent monthly', description: 'Basic, house rent, transport and standard deductions.', components: ['BASIC', 'HRA', 'TRANSPORT', 'EOBI', 'TAX', 'EOBI-ER'], active: true},
  {code: 'STR-HOURLY', name: 'Production monthly', description: 'Basic, house rent, transport, attendance allowance and deductions.', components: ['BASIC', 'HRA', 'TRANSPORT', 'ATTEND', 'EOBI', 'TAX', 'EOBI-ER'], active: true},
];

export const LEAVE_TYPES = [
  {code: 'ANNUAL', name: 'Annual leave', days: 20, carryForward: 5, paid: true},
  {code: 'SICK', name: 'Sick leave', days: 10, carryForward: 0, paid: true},
  {code: 'CASUAL', name: 'Casual leave', days: 5, carryForward: 0, paid: true},
  {code: 'UNPAID', name: 'Unpaid leave', days: 0, carryForward: 0, paid: false},
];

export const WORK_CALENDARS = [
  {code: 'CAL-MON-FRI', name: 'Monday to Friday', workdays: [1, 2, 3, 4, 5], hours: 8},
  {code: 'CAL-MON-SAT', name: 'Monday to Saturday', workdays: [1, 2, 3, 4, 5, 6], hours: 8},
];
export const ATTENDANCE = (() => {
  const rows = [];
  const start = '2026-11-02';
  for (let d = 1; d <= 30; d++) {
    const date = `2026-11-${String(d).padStart(2, '0')}`;
    const day = new Date(date + 'T00:00:00Z').getUTCDay();
    if (day === 0 || day === 6) continue;
    for (const emp of EMPLOYEES.filter((e) => e.join <= date && (!e.separation || e.separation >= date))) {
      rows.push({id: 'ATT-' + emp.code + '-' + date, employee: emp.code, date, status: 'present', hours: 8, overtime: emp.code === 'EMP-004' && d % 5 === 0 ? 2 : 0, source: 'Biometric import', notes: ''});
    }
  }
  return rows;
})();
export const LEAVE_REQUESTS = [
  {id: 'LV-2026-001', employee: 'EMP-002', type: 'ANNUAL', from: '2026-11-10', to: '2026-11-12', days: 3, reason: 'Family event', status: 'approved', approver: 'A. Rehman', notes: ''},
  {id: 'LV-2026-002', employee: 'EMP-003', type: 'SICK', from: '2026-11-19', to: '2026-11-20', days: 2, reason: 'Flu', status: 'submitted', approver: '', notes: ''},
];

export const PAYROLL_RUNS = [
  {id: 'PYR-2026-001', period: '2026-10', date: '2026-10-31', status: 'paid', payslips: [], approvedBy: 'A. Rehman', paidOn: '2026-10-31', journalPosted: false, notes: 'October payroll (historical fixture; no linked journal in this browser session).'},
];

export const BENEFITS = [
  {id: 'BEN-001', employee: 'EMP-001', contract: 'CON-2026-001', type: 'Health cover', amount: 12000, taxable: false, from: '2026-07-01', to: '', status: 'Active'},
  {id: 'BEN-002', employee: 'EMP-001', contract: 'CON-2026-001', type: 'Provident fund', amount: 9000, taxable: false, from: '2026-07-01', to: '', status: 'Active'},
  {id: 'BEN-003', employee: 'EMP-004', contract: 'CON-2026-004', type: 'Transport', amount: 5000, taxable: true, from: '2026-09-01', to: '', status: 'Active'},
];
import {COMMISSION_PLANS, COMMISSIONS} from './commission-store.js';
import {payCommissionToRecipient, clawbackCommission} from './commission-recalc.js';
import {commissionSummary} from './commission-entitlement.js';
import {customFieldInputs, readCustomFields} from './custom-fields.js';
export {COMMISSION_PLANS, COMMISSIONS} from './commission-store.js';
export const PAYROLL_REMITTANCES = [];
registerArray(EMPLOYEES, 'employees');
registerArray(CONTRACTS, 'contracts');
registerArray(PAY_COMPONENTS, 'pay-components');
registerArray(STRUCTURES, 'pay-structures');
registerArray(WORK_CALENDARS, 'work-calendars');
registerArray(ATTENDANCE, 'attendance');
registerArray(LEAVE_REQUESTS, 'leave-requests');
registerArray(PAYROLL_RUNS, 'payroll-runs');
registerArray(BENEFITS, 'benefits');
registerArray(PAYROLL_REMITTANCES, 'payroll-remittances');


const employeeOf = (code) => EMPLOYEES.find((x) => x.code === code) || {};
const componentOf = (code) => PAY_COMPONENTS.find((x) => x.code === code) || null;
const structureOf = (code) => STRUCTURES.find((x) => x.code === code) || {};
const contractOf = (code) => CONTRACTS.find((x) => x.id === code) || {};

function daysBetween(from, to) {
  if (!from || !to || to < from) return 0;
  const a = Date.parse(from + 'T00:00:00Z'), b = Date.parse(to + 'T00:00:00Z');
  return Math.floor((b - a) / 86400000) + 1;
}
function periodRange(period) {
  const [y, m] = period.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {from: `${period}-01`, to: `${period}-${String(last).padStart(2, '0')}`};
}
function calendarOf(employee) { return WORK_CALENDARS.find((c) => c.code === employee.calendar) || WORK_CALENDARS[0]; }
function workingDays(calendar, from, to) {
  let n = 0; const start = Date.parse(from + 'T00:00:00Z'), end = Date.parse(to + 'T00:00:00Z');
  for (let t = start; t <= end; t += 86400000) { const d = new Date(t).getUTCDay(); if (calendar.workdays.includes(d)) n++; }
  return n;
}
function activeContract(employeeCode, period = '2026-11') {
  const {from, to} = periodRange(period);
  return CONTRACTS.filter((c) => c.employee === employeeCode && ['Active', 'Ended'].includes(c.status) && c.start <= to && (!c.end || c.end >= from)).sort((a, b) => b.start.localeCompare(a.start))[0] || null;
}
function entitlementFor(employeeCode, type) {
  if (type.code === 'ANNUAL') {
    const contract = CONTRACTS.find((c) => c.employee === employeeCode && c.status === 'Active') || CONTRACTS.filter((c) => c.employee === employeeCode).sort((a, b) => b.version - a.version)[0];
    if (contract && Number.isFinite(Number(contract.leaveEntitlement))) return Number(contract.leaveEntitlement);
  }
  return Number(type.days) || 0;
}
function leaveConflicts(employeeCode, from, to, excludeId = '') {
  return LEAVE_REQUESTS.filter((r) => !r.deleted && r.employee === employeeCode && r.id !== excludeId && ['submitted', 'approved'].includes(r.status) && r.from <= to && r.to >= from);
}
function leaveUsed(employeeCode, type, year = '2026', excludeId = '') {
  return LEAVE_REQUESTS.filter((r) => !r.deleted && r.employee === employeeCode && r.type === type && ['submitted', 'approved'].includes(r.status) && r.id !== excludeId && r.from.startsWith(year)).reduce((n, r) => n + r.days, 0);
}

function evalFormula(formula, vars) {
  const clean = String(formula || '').replace(/\s+/g, '');
  if (!/^[0-9+\-*/().a-z]+$/i.test(clean)) return 0;
  const names = [...new Set(clean.match(/[a-z]+/gi) || [])];
  if (names.some((n) => !Object.prototype.hasOwnProperty.call(vars, n))) return 0;
  try {
    const expression = names.reduce((out, n) => out.replace(new RegExp('\\b' + n + '\\b', 'g'), String(Number(vars[n]) || 0)), clean);
    if (!/^[0-9+\-*/().]+$/.test(expression)) return 0;
    const value = Function('"use strict";return (' + expression + ')')();
    return Number.isFinite(value) ? round2(value) : 0;
  } catch { return 0; }
}
function formulaProblem(formula) {
  const clean = String(formula || '').trim();
  if (!clean) return 'Enter the formula.';
  if (!/^[0-9+\-*/(). a-z]+$/i.test(clean)) return 'The formula may contain only numbers, arithmetic and the allowed variable names.';
  const names = [...new Set(clean.match(/[a-z]+/gi) || [])];
  const allowed = new Set(['salary', 'basic', 'gross', 'days', 'units', 'rate']);
  const unknown = names.find((n) => !allowed.has(n.toLowerCase()));
  if (unknown) return `Unknown formula variable: ${unknown}.`;
  return '';
}
function componentAmount(comp, ctx) {
  const base = comp.base === 'basic' ? ctx.basic : comp.base === 'gross' ? ctx.gross : comp.base === 'days' ? ctx.days : ctx.salary;
  if (comp.calc === 'fixed') return round2(comp.amount || 0);
  if (comp.calc === 'percent') return round2(base * (Number(comp.rate) || 0) / 100);
  if (comp.calc === 'attendance') return round2((ctx.salary / Math.max(1, ctx.days || 30)) * (Number(ctx.presentDays ?? comp.units) || 0));
  if (comp.calc === 'units') return round2((Number(comp.rate) || 0) * (Number(comp.units) || 0));
  if (comp.calc === 'formula') return evalFormula(comp.formula, {salary: ctx.salary, basic: ctx.basic, gross: ctx.gross, days: ctx.days, units: comp.units || 0, rate: comp.rate || 0});
  return 0;
}
function computePayslip(employee, contract, period) {
  const bounds = periodRange(period), calendar = calendarOf(employee);
  const fullWorkingDays = workingDays(calendar, bounds.from, bounds.to);
  const employmentFrom = employee.join > bounds.from ? employee.join : bounds.from;
  const employmentTo = employee.separation && employee.separation < bounds.to ? employee.separation : bounds.to;
  if (employmentFrom > employmentTo) return null;
  const payableWorkingDays = workingDays(calendar, employmentFrom, employmentTo);
  const employmentStart = employmentFrom < bounds.from ? bounds.from : employmentFrom;
  const employmentEnd = employmentTo > bounds.to ? bounds.to : employmentTo;
  const periodContracts = CONTRACTS.filter((c) => c.employee === employee.code && ['Active', 'Ended'].includes(c.status) && c.start <= bounds.to && (!c.end || c.end >= bounds.from)).sort((a, b) => a.start.localeCompare(b.start));
  const periodContract = periodContracts.slice().sort((a, b) => b.start.localeCompare(a.start))[0] || contract;
  let proratedSalary = 0, missingContractDays = 0;
  const attendance = ATTENDANCE.filter((a) => a.employee === employee.code && a.date >= bounds.from && a.date <= bounds.to);
  const approvedLeave = LEAVE_REQUESTS.filter((r) => !r.deleted && r.employee === employee.code && r.status === 'approved' && r.from <= bounds.to && r.to >= bounds.from);
  let presentDays = 0, paidLeaveDays = 0, unpaidLeaveDays = 0, absentDays = 0, conflicts = 0;
  for (let t = Date.parse(employmentStart + 'T00:00:00Z'); t <= Date.parse(employmentEnd + 'T00:00:00Z'); t += 86400000) {
    const date = new Date(t).toISOString().slice(0, 10);
    if (!calendar.workdays.includes(new Date(t).getUTCDay())) continue;
    const dayContract = periodContracts.filter((c) => c.start <= date && (!c.end || c.end >= date)).sort((a, b) => b.start.localeCompare(a.start))[0];
    if (dayContract) proratedSalary += Number(dayContract.salary || 0) / Math.max(1, fullWorkingDays);
    else missingContractDays += 1;
    const leave = approvedLeave.find((r) => r.from <= date && r.to >= date);
    const record = attendance.find((a) => a.date === date);
    const paid = leave && (LEAVE_TYPES.find((x) => x.code === leave.type) || {}).paid;
    if (leave) {
      if (paid) paidLeaveDays += 1; else unpaidLeaveDays += 1;
      if (record && ['present', 'half day'].includes(record.status)) conflicts += 1;
      continue;
    }
    if (!record) { absentDays += 1; continue; }
    if (record.status === 'present') presentDays += 1;
    else if (record.status === 'half day') presentDays += 0.5;
    else if (record.status === 'paid leave') paidLeaveDays += 1;
    else if (record.status === 'unpaid leave') unpaidLeaveDays += 1;
    else absentDays += 1;
  }
  const overtimeHours = round2(attendance.reduce((n, a) => n + (Number(a.overtime) || 0), 0));
  const unpaidDays = unpaidLeaveDays + absentDays;
  const monthlySalary = round2(periodContract.salary ?? employee.salary ?? 0);
  const salary = round2(proratedSalary || monthlySalary * (fullWorkingDays ? payableWorkingDays / fullWorkingDays : 0));
  const structure = structureOf(periodContract.structure || employee.structure) || STRUCTURES[0] || {};
  const components = (structure.components || []).map(componentOf).filter(Boolean).sort((a, b) => a.sequence - b.sequence);
  const earnings = [], deductions = [];
  let gross = 0;
  const basicComp = components.find((c) => c.code === 'BASIC' && c.type === 'earning');
  const basic = basicComp ? componentAmount(basicComp, {salary, basic: 0, gross: 0, days: fullWorkingDays, presentDays}) : round2(salary * 0.6);
  for (const comp of components.filter((c) => c.type === 'earning')) {
    const amount = componentAmount(comp, {salary, basic, gross, days: fullWorkingDays, presentDays});
    if (amount) earnings.push({code: comp.code, name: comp.name, amount, account: comp.account, taxable: comp.taxable});
    gross = round2(gross + amount);
  }
  const benefits = BENEFITS.filter((b) => b.employee === employee.code && b.status === 'Active' && b.from <= bounds.to && (!b.to || b.to >= bounds.from));
  for (const b of benefits) if (b.taxable) { earnings.push({code: b.id, name: b.type, amount: round2(b.amount), account: '502001', taxable: true, benefit: true}); gross = round2(gross + b.amount); }
  const dailyRate = fullWorkingDays ? monthlySalary / fullWorkingDays : 0;
  const overtimeAmount = round2(dailyRate / 8 * overtimeHours * 1.5);
  if (overtimeAmount) { earnings.push({code: 'OVERTIME', name: 'Overtime', amount: overtimeAmount, account: '502001', taxable: true, units: overtimeHours}); gross = round2(gross + overtimeAmount); }
  const commissions = COMMISSIONS.filter((c) => c.employee === employee.code && c.period === period && c.status === 'approved');
  for (const commission of commissions) {
    const amount = round2(Number(commission.amount) || 0);
    if (!amount) continue;
    const plan = COMMISSION_PLANS.find((p) => p.code === commission.plan) || {};
    earnings.push({code: commission.id, name: `Commission · ${plan.name || commission.plan}`, amount, account: '502001', taxable: true, commission: true, source: commission.source});
    gross = round2(gross + amount);
  }
  const unpaidAmount = round2(dailyRate * unpaidDays);
  const taxableGross = round2(Math.max(0, gross - unpaidAmount));
  for (const comp of components.filter((c) => c.type === 'deduction')) {
    const amount = componentAmount(comp, {salary, basic, gross: taxableGross, days: fullWorkingDays, presentDays});
    if (amount) deductions.push({code: comp.code, name: comp.name, amount, account: comp.account, taxable: comp.taxable});
  }
  if (unpaidAmount) deductions.push({code: 'UNPAID', name: 'Unpaid leave / absence', amount: unpaidAmount, account: '502001', taxable: false, days: unpaidDays});
  const deductionTotal = round2(deductions.reduce((n, d) => n + d.amount, 0));
  const employerContributions = components.filter((c) => c.type === 'employer').map((comp) => {
    const amount = componentAmount(comp, {salary, basic, gross, taxableGross, days: fullWorkingDays, presentDays});
    return amount ? {code: comp.code, name: comp.name, amount, account: comp.account} : null;
  }).filter(Boolean);
  const employerTotal = round2(employerContributions.reduce((n, c) => n + c.amount, 0));
  const snapshot = {contractId: periodContract.id, contractVersion: periodContract.version, contractSegments: periodContracts.map((c) => ({id: c.id, version: c.version, start: c.start, end: c.end, salary: round2(c.salary)})), monthlySalary, salary, structure: structure.code, components: JSON.parse(JSON.stringify(components)), benefits: JSON.parse(JSON.stringify(benefits)), commissions: JSON.parse(JSON.stringify(commissions)), employerContributions: JSON.parse(JSON.stringify(employerContributions)), fullWorkingDays, payableWorkingDays, presentDays, paidLeaveDays, unpaidLeaveDays, absentDays, unpaidDays, overtimeHours, conflicts, missingContractDays, attendance: attendance.map((a) => ({date: a.date, status: a.status, hours: a.hours, overtime: a.overtime, source: a.source})), leave: approvedLeave.map((r) => ({id: r.id, type: r.type, from: r.from, to: r.to, days: r.days}))};
  return {employee: employee.code, name: employee.name, department: employee.department, contract: periodContract.id, contractVersion: periodContract.version, structure: structure.code, period, salary, basic, earnings, benefits: benefits.map((b) => ({id: b.id, type: b.type, amount: round2(b.amount), taxable: !!b.taxable})), commissions: commissions.map((c) => ({id: c.id, plan: c.plan, amount: round2(c.amount), source: c.source})), deductions, employerContributions, employerTotal, gross, deductionsTotal: deductionTotal, net: round2(gross - deductionTotal), status: 'calculated', snapshot};
}

function calculateRun(run) {
  const bounds = periodRange(run.period);
  run.exceptions = [];
  run.payslips = EMPLOYEES.filter((emp) => (emp.status === 'Active' || (emp.separation && emp.separation >= bounds.from)) && emp.join <= bounds.to && (!emp.separation || emp.separation >= bounds.from))
    .map((emp) => {
      const contract = activeContract(emp.code, run.period);
      if (!contract) { run.exceptions.push(`${emp.code} ${emp.name}: no active contract covering ${run.period}`); return null; }
      const slip = computePayslip(emp, contract, run.period);
      if (!slip) { run.exceptions.push(`${emp.code} ${emp.name}: not employed during ${run.period}`); return null; }
      if (slip.gross <= 0) run.exceptions.push(`${emp.code} ${emp.name}: calculated gross is zero; review contract, salary and attendance`);
      if (slip.net < 0) run.exceptions.push(`${emp.code} ${emp.name}: calculated net pay is negative (${slip.net.toFixed(2)}); review deductions, unpaid days and contract terms`);
      if (slip.snapshot && slip.snapshot.missingContractDays) run.exceptions.push(`${emp.code} ${emp.name}: no contract covers ${slip.snapshot.missingContractDays} working day(s) in ${run.period}; salary was prorated only for covered days`);
      return slip;
    }).filter(Boolean);
  run.status = 'calculated';
  run.calculatedOn = today;
  audit('calculate', run.id, `${run.payslips.length} payslips; ${run.exceptions.length} exceptions`);
}

/* October is already paid, so it carries a reproducible payslip set. */
(function seedPaidOctober() {
  const run = PAYROLL_RUNS.find((r) => r.period === '2026-10' && r.status === 'paid');
  if (!run || run.payslips.length) return;
  const {from, to} = periodRange(run.period);
  run.payslips = EMPLOYEES.filter((emp) => emp.join <= to && (!emp.separation || emp.separation >= from)).map((emp) => {
    const contract = CONTRACTS.find((c) => c.employee === emp.code && c.start <= to && (!c.end || c.end >= from) && (c.status === 'Active' || c.status === 'Ended'));
    return contract ? computePayslip(emp, contract, run.period) : null;
  }).filter(Boolean);
  run.payslips.forEach((p) => { p.status = 'paid'; });
})();

/* ------------------------------------------------------------------ pages */
function filterBar(placeholder) {
  return `<form class="filterbar" data-hrm-filter><label>Search<input type="search" name="q" value="${e(F.q)}" placeholder="${e(placeholder)}"></label><label>Status<select name="status"><option value="">All states</option>${['Active', 'Separated', 'Draft', 'Submitted', 'Approved', 'Rejected', 'Calculated', 'Paid', 'Cancelled'].map((s) => `<option ${F.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label><button class="button" type="button" data-hrm-reset>Reset</button></form>`;
}
function dashboard() {
  const active = EMPLOYEES.filter((x) => x.status === 'Active');
  const payroll = PAYROLL_RUNS.filter((r) => !r.deleted && r.status !== 'cancelled');
  const last = payroll[payroll.length - 1];
  const leave = LEAVE_REQUESTS.filter((r) => !r.deleted && r.status === 'submitted');
  return `<div class="stats">
      <section class="stat"><span class="stat-label">Active employees</span><strong class="value numeric">${active.length}</strong><small>${EMPLOYEES.length} total records</small></section>
      <section class="stat"><span class="stat-label">Monthly salary cost</span><strong class="value numeric">${money(active.reduce((n, x) => n + (x.salary || 0), 0))}</strong><small>Contract package before deductions</small></section>
      <section class="stat"><span class="stat-label">Pending leave</span><strong class="value numeric">${leave.length}</strong><small>Awaiting a decision</small></section>
      <section class="stat"><span class="stat-label">Last payroll</span><strong class="value numeric">${last ? money(last.payslips.reduce((n, p) => n + p.net, 0)) : '—'}</strong><small>${last ? last.period + ' · ' + last.status : 'No run yet'}</small></section>
    </div>
    <div class="two-column">
      <section class="panel"><div class="panel-head"><h2>People</h2><button class="text-button" data-hrm-tab="employees">Open register ↗</button></div><div class="table-scroll"><table><thead><tr><th>Code</th><th>Name</th><th>Department</th><th>Status</th></tr></thead><tbody>${EMPLOYEES.slice(0, 6).map((x) => `<tr class="row-link" data-hrm-open="employee:${e(x.code)}"><td class="mono">${e(x.code)}</td><td>${e(x.name)}</td><td>${e(x.department)}</td><td>${badge(x.status, x.status === 'Active' ? 'good' : 'warn')}</td></tr>`).join('')}</tbody></table></div></section>
      <section class="panel"><div class="panel-head"><h2>Leave awaiting approval</h2><button class="text-button" data-hrm-tab="leave">Open register ↗</button></div><div class="panel-body">${leave.map((r) => `<div class="quiet-row"><div><strong>${e(employeeOf(r.employee).name || r.employee)}</strong><small>${e(r.type)} · ${r.from} to ${r.to} · ${r.days} day(s)</small></div><button class="text-button" data-hrm-open="leave:${e(r.id)}">Open</button></div>`).join('') || '<p class="form-note">Nothing awaiting approval.</p>'}</div></section>
    </div>
    <section class="panel"><div class="panel-head"><h2>Contracts ending soon</h2></div><div class="table-scroll"><table><thead><tr><th>Contract</th><th>Employee</th><th>Ends</th><th>Status</th></tr></thead><tbody>${CONTRACTS.filter((c) => c.status === 'Active').sort((a, b) => a.end.localeCompare(b.end)).slice(0, 5).map((c) => `<tr class="row-link" data-hrm-open="contract:${e(c.id)}"><td class="mono">${e(c.id)}</td><td>${e(c.externalAgent || employeeOf(c.employee).name || c.employee || 'External agent')}</td><td>${e(c.end)}</td><td>${badge(c.status, 'good')}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function employeesPage() {
  const employeeCustom = customFieldColumns('Employee');
  const rows = EMPLOYEES.filter((x) => (!F.q || [x.code, x.name, x.department, x.position].join(' ').toLowerCase().includes(F.q.toLowerCase())) && (!F.status || x.status === F.status));
  return filterBar('Code, name, department or position') + `<section class="panel"><div class="panel-head"><h2>Employees</h2><div class="related"><span class="badge">${rows.length} of ${EMPLOYEES.length}</span>${actionAllowed('people', 'employees', 'create') ? '<button class="button primary" data-hrm-new="employee">New employee</button>' : ''}${actionAllowed('people', 'employees', 'export') ? '<button class="button" data-export-table>Export CSV</button>' : ''}</div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Code</th><th>Name</th><th>Department</th><th>Position</th><th>Joined</th><th>Manager</th>${fieldAllowed('people.salary') ? '<th class="numeric">Salary</th>' : ''}<th>Status</th>${employeeCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}</tr></thead><tbody>${rows.map((x) => `<tr class="row-link" data-hrm-open="employee:${e(x.code)}"><td class="mono">${e(x.code)}</td><td>${e(x.name)}</td><td>${e(x.department)}</td><td>${e(x.position)}</td><td>${e(x.join)}</td><td>${e(employeeOf(x.manager).name || '—')}</td>${fieldAllowed('people.salary') ? `<td class="numeric">${money(x.salary)}</td>` : ''}<td>${badge(x.status, x.status === 'Active' ? 'good' : 'warn')}</td>${employeeCustom.map(({field}) => `<td>${customFieldCell(x, field)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${7 + (fieldAllowed('people.salary') ? 1 : 0) + employeeCustom.length}">No employees match these filters.</td></tr>`}</tbody></table></div>
    <div class="table-footer">Every employee has a contract and a pay structure. Salary and bank details follow configured field restrictions; the design preview masks them but the server must enforce the same rule on exports, search and APIs.</div></section>`;
}
function contractsPage() {
  const rows = CONTRACTS.filter((c) => (!F.q || [c.id, employeeOf(c.employee).name, c.description].join(' ').toLowerCase().includes(F.q.toLowerCase())) && (!F.status || c.status === F.status));
  const contractCustom = customFieldColumns('Employment contract');
  return filterBar('Contract, employee or description') + `<section class="panel"><div class="panel-head"><h2>Employment contracts</h2><div class="related"><span class="badge">${rows.length}</span><button class="button primary" data-hrm-new="contract">New contract</button><button class="button" data-export-table>Export CSV</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Contract</th><th>Employee</th><th>Version</th><th>Start</th><th>End</th><th>Structure</th><th class="numeric">Leave days</th><th>Status</th>${contractCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}</tr></thead><tbody>${rows.map((c) => `<tr class="row-link" data-hrm-open="contract:${e(c.id)}"><td class="mono">${e(c.id)}</td><td>${e(employeeOf(c.employee).name || c.employee)}</td><td class="numeric">${c.version}</td><td>${e(c.start)}</td><td>${e(c.end)}</td><td>${e((structureOf(c.structure) || {}).name || c.structure)}</td><td class="numeric">${c.leaveEntitlement}</td><td>${badge(c.status, c.status === 'Active' ? 'good' : 'warn')}</td>${contractCustom.map(({field}) => `<td>${customFieldCell(c, field)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${8 + contractCustom.length}">No contracts match these filters.</td></tr>`}</tbody></table></div>
    <div class="table-footer">Contracts are versioned. Ending or replacing a contract does not erase the employee or payroll history.</div></section>`;
}
function structuresPage() {
  return `<section class="panel"><div class="panel-head"><h2>Pay structures</h2><div class="related"><button class="button primary" data-hrm-new="structure">New structure</button><button class="button" data-hrm-new="component">New component</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Structure</th><th>Description</th><th>Components</th><th>Active</th></tr></thead><tbody>${STRUCTURES.map((s) => `<tr class="row-link" data-hrm-open="structure:${e(s.code)}"><td class="mono">${e(s.code)} · ${e(s.name)}</td><td>${e(s.description)}</td><td>${s.components.map((c) => e((componentOf(c) || {}).name || c)).join(' · ')}</td><td>${badge(s.active ? 'Active' : 'Archived', s.active ? 'good' : 'warn')}</td></tr>`).join('')}</tbody></table></div>
    <div class="table-footer">A structure is a versioned list of components. A custom formula may use salary, basic, gross, days, units and rate only; it is evaluated as arithmetic.</div></section>
    <section class="panel"><div class="panel-head"><h2>Pay components</h2></div><div class="table-scroll" data-hscroll><table><thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Calculation</th><th>Rate / amount</th><th>Base</th><th>Taxable</th><th>Account</th></tr></thead><tbody>${PAY_COMPONENTS.slice().sort((a, b) => a.sequence - b.sequence).map((c) => `<tr class="row-link" data-hrm-open="component:${e(c.code)}"><td class="mono">${e(c.code)}</td><td>${e(c.name)}</td><td>${e(c.type)}</td><td>${e(c.calc)}${c.calc === 'formula' ? ' · ' + e(c.formula) : ''}</td><td class="numeric">${c.calc === 'fixed' ? money(c.amount) : c.calc === 'percent' ? e(c.rate) + '%' : c.calc === 'attendance' ? e(c.units) + ' days' : e(c.rate)}</td><td>${e(c.base)}</td><td>${c.taxable ? 'Yes' : 'No'}</td><td class="mono">${e(c.account)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function leavePage() {
  const rows = LEAVE_REQUESTS.filter((r) => !r.deleted && (!F.q || [r.id, employeeOf(r.employee).name, r.type, r.reason].join(' ').toLowerCase().includes(F.q.toLowerCase())) && (!F.status || r.status === F.status));
  const leaveCustom = customFieldColumns('Leave request');
  return filterBar('Employee, type or reason') + `<section class="panel"><div class="panel-head"><h2>Leave requests</h2><div class="related"><span class="badge">${rows.length}</span><button class="button primary" data-hrm-new="leave">New request</button><button class="button" data-export-table>Export CSV</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Request</th><th>Employee</th><th>Type</th><th>From</th><th>To</th><th class="numeric">Days</th><th>Reason</th><th>Status</th><th>Approver</th>${leaveCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr class="row-link" data-hrm-open="leave:${e(r.id)}"><td class="mono">${e(r.id)}</td><td>${e(employeeOf(r.employee).name || r.employee)}</td><td>${e(r.type)}</td><td>${e(r.from)}</td><td>${e(r.to)}</td><td class="numeric">${r.days}</td><td>${e(r.reason || '—')}</td><td>${badge(r.status, r.status === 'approved' ? 'good' : r.status === 'rejected' ? 'warn' : '')}</td><td>${e(r.approver || '—')}</td>${leaveCustom.map(({field}) => `<td>${customFieldCell(r, field)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${9 + leaveCustom.length}">No leave requests match these filters.</td></tr>`}</tbody></table></div>
    <div class="table-footer">Approval checks the remaining entitlement for the leave type and prevents overlapping active requests. Rejected and cancelled requests remain in the register.</div>
    <div class="panel-body"><div class="section-title">Leave balances · 2026</div><div class="table-scroll"><table><thead><tr><th>Employee</th><th>Type</th><th class="numeric">Entitlement</th><th class="numeric">Approved</th><th class="numeric">Pending</th><th class="numeric">Remaining</th></tr></thead><tbody>${EMPLOYEES.filter((x) => x.status === 'Active').flatMap((emp) => LEAVE_TYPES.map((type) => { const entitlement = entitlementFor(emp.code, type); if (!entitlement) return ''; const approved = LEAVE_REQUESTS.filter((r) => !r.deleted && r.employee === emp.code && r.type === type.code && r.status === 'approved' && r.from.startsWith('2026')).reduce((n, r) => n + r.days, 0); const pending = LEAVE_REQUESTS.filter((r) => !r.deleted && r.employee === emp.code && r.type === type.code && r.status === 'submitted' && r.from.startsWith('2026')).reduce((n, r) => n + r.days, 0); return `<tr><td>${e(emp.name)}</td><td>${e(type.name)}</td><td class="numeric">${entitlement}</td><td class="numeric">${approved}</td><td class="numeric">${pending}</td><td class="numeric">${round2(Math.max(0, entitlement - approved - pending))}</td></tr>`; })).join('')}</tbody></table></div></div></section>`;
}
function attendancePage() {
  const attendanceCustom = customFieldColumns('Attendance');
  const rows = ATTENDANCE.filter((a) => (!F.q || [employeeOf(a.employee).name, a.employee, a.date, a.status].join(' ').toLowerCase().includes(F.q.toLowerCase())) && (!F.status || a.status === F.status));
  const total = (status) => rows.filter((a) => a.status === status).length;
  return filterBar('Employee, date or status') + `<div class="stats">
      <section class="stat"><span class="stat-label">Records</span><strong class="value numeric">${rows.length}</strong><small>November 2026</small></section>
      <section class="stat"><span class="stat-label">Present</span><strong class="value numeric">${total('present')}</strong><small>Attendance days</small></section>
      <section class="stat"><span class="stat-label">Paid leave</span><strong class="value numeric">${total('paid leave')}</strong><small>Approved, salaried</small></section>
      <section class="stat"><span class="stat-label">Absent / unpaid</span><strong class="value numeric">${total('absent') + total('unpaid leave')}</strong><small>Deducted from pay</small></section>
    </div><section class="panel"><div class="panel-head"><h2>Attendance register</h2><div class="related"><span class="badge">${rows.length} rows</span><button class="button primary" data-hrm-new="attendance">Record attendance</button><button class="button" data-export-table>Export CSV</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Date</th><th>Employee</th><th>Department</th><th>Status</th><th class="numeric">Hours</th><th class="numeric">Overtime</th><th>Source</th><th>Notes</th>${attendanceCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}</tr></thead><tbody>${rows.slice().sort((a,b)=>b.date.localeCompare(a.date)||a.employee.localeCompare(b.employee)).slice(0,80).map((a) => `<tr class="row-link" data-hrm-open="attendance:${e(a.id)}"><td>${e(a.date)}</td><td>${e(employeeOf(a.employee).name || a.employee)}</td><td>${e(employeeOf(a.employee).department || '—')}</td><td>${badge(a.status, a.status === 'present' ? 'good' : a.status === 'absent' ? 'warn' : '')}</td><td class="numeric">${a.hours}</td><td class="numeric">${a.overtime || 0}</td><td>${e(a.source || '—')}</td><td>${e(a.notes || '—')}</td>${attendanceCustom.map(({field}) => `<td>${customFieldCell(a, field)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${8 + attendanceCustom.length}">No attendance matches.</td></tr>`}</tbody></table></div>
    <div class="table-footer">Attendance drives payroll: present and paid-leave days are paid; absence and unpaid leave are deducted; overtime hours feed the calculation. Records are dated inputs and payroll snapshots preserve them.</div></section>`;
}
function calendarsPage() {
  return `<section class="panel"><div class="panel-head"><h2>Working calendars</h2><div class="related"><span class="badge">${WORK_CALENDARS.length}</span><button class="button primary" data-hrm-new="calendar">New calendar</button></div></div>
    <div class="table-scroll"><table><thead><tr><th>Code</th><th>Calendar</th><th>Working days</th><th class="numeric">Hours / day</th><th>Employees</th></tr></thead><tbody>${WORK_CALENDARS.map((c) => `<tr class="row-link" data-hrm-open="calendar:${e(c.code)}"><td class="mono">${e(c.code)}</td><td>${e(c.name)}</td><td>${c.workdays.map((d) => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]).join(' · ')}</td><td class="numeric">${c.hours}</td><td class="numeric">${EMPLOYEES.filter((x) => (x.calendar || 'CAL-MON-FRI') === c.code && x.status === 'Active').length}</td></tr>`).join('')}</tbody></table></div>
    <div class="table-footer">The calendar determines the paid working days of a payroll period. Changing it does not rewrite already-approved payroll snapshots.</div></section>`;
}
function attendanceForm(rec) {
  return `<form data-hrm-form="attendance" data-form-def="Attendance" class="panel-body form-grid"><input type="hidden" name="editingCode" value="${e(rec.id || '')}">
    <label>Employee<select name="employee" required>${EMPLOYEES.filter((x) => x.status === 'Active' || x.code === rec.employee).map((x) => `<option value="${e(x.code)}" ${x.code === rec.employee ? 'selected' : ''}>${e(x.code)} · ${e(x.name)}</option>`).join('')}</select></label>
    <label>Date<input type="date" name="date" value="${e(rec.date || '2026-11-30')}" required></label>
    <label>Status<select name="status"><option value="present" ${rec.status === 'present' || !rec.status ? 'selected' : ''}>Present</option><option value="paid leave" ${rec.status === 'paid leave' ? 'selected' : ''}>Paid leave</option><option value="unpaid leave" ${rec.status === 'unpaid leave' ? 'selected' : ''}>Unpaid leave</option><option value="absent" ${rec.status === 'absent' ? 'selected' : ''}>Absent</option><option value="half day" ${rec.status === 'half day' ? 'selected' : ''}>Half day</option></select></label>
    <label>Hours<input name="hours" inputmode="decimal" value="${e(rec.hours || 8)}"></label>
    <label>Overtime hours<input name="overtime" inputmode="decimal" value="${e(rec.overtime || 0)}"></label>
    <label>Source<input name="source" value="${e(rec.source || 'Manual entry')}" maxlength="40"></label>
    <label class="wide">Notes<input name="notes" value="${e(rec.notes || '')}" maxlength="120"></label>
    ${customFieldInputs('Attendance', rec)}
    <div class="related"><button class="button primary">Save attendance</button><button type="button" class="button" data-hrm-cancel>Cancel</button></div></form>`;
}
function calendarForm(rec) {
  const days = [['1','Mon'],['2','Tue'],['3','Wed'],['4','Thu'],['5','Fri'],['6','Sat'],['0','Sun']];
  const chosen = rec.workdays || [1,2,3,4,5];
  return `<form data-hrm-form="calendar" class="panel-body form-grid"><input type="hidden" name="editingCode" value="${e(rec.code || '')}">
    <label>Code<input name="code" required value="${e(rec.code || '')}" ${rec.code ? 'readonly' : ''}></label>
    <label>Name<input name="name" required value="${e(rec.name || '')}"></label>
    <label>Hours per day<input name="hours" inputmode="decimal" value="${e(rec.hours || 8)}"></label>
    <div class="wide"><div class="section-title">Working days</div><div class="related">${days.map(([v,label]) => `<label class="check-inline"><input type="checkbox" name="days" value="${v}" ${chosen.map(String).includes(v) ? 'checked' : ''}> ${label}</label>`).join('')}</div></div>
    <div class="related"><button class="button primary">Save calendar</button><button type="button" class="button" data-hrm-cancel>Cancel</button></div></form>`;
}

function payrollPage() {
  const payrollCustom = customFieldColumns('Payroll run');
  const rows = PAYROLL_RUNS.filter((r) => !r.deleted && (!F.status || r.status === F.status));
  return `<section class="panel"><div class="panel-head"><h2>Run register</h2><div class="related"><span class="badge">${rows.length} run${rows.length === 1 ? '' : 's'}</span><button class="button primary" data-hrm-new="run">New payroll run</button><button class="button" data-export-table>Export CSV</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Run</th><th>Period</th><th>Pay date</th><th class="numeric">Employees</th><th class="numeric">Gross</th><th class="numeric">Deductions</th><th class="numeric">Net</th><th>Status</th><th>Approved by</th>${payrollCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr class="row-link" data-hrm-open="run:${e(r.id)}"><td class="mono">${e(r.id)}</td><td>${e(r.period)}</td><td>${e(r.date)}</td><td class="numeric">${r.payslips.length}</td><td class="numeric">${money(r.payslips.reduce((n, p) => n + p.gross, 0))}</td><td class="numeric">${money(r.payslips.reduce((n, p) => n + p.deductionsTotal, 0))}</td><td class="numeric">${money(r.payslips.reduce((n, p) => n + p.net, 0))}</td><td>${badge(r.status, r.status === 'paid' ? 'good' : r.status === 'cancelled' ? 'warn' : '')}</td><td>${e(r.approvedBy || '—')}</td>${payrollCustom.map(({field}) => `<td>${customFieldCell(r, field)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${9 + payrollCustom.length}">No payroll runs match these filters.</td></tr>`}</tbody></table></div>
    <div class="table-footer">A run moves draft → calculated → approved → paid. Calculation uses the employee's active contract, structure and components. No statutory correctness is claimed for this sample run.</div></section>`;
}
function payslipsPage() {
  const rows = PAYROLL_RUNS.filter((r) => !r.deleted).flatMap((r) => r.payslips.map((p) => ({...p, run: r.id, runStatus: r.status})));
  return `<section class="panel"><div class="panel-head"><h2>Payslips</h2><span class="badge">${rows.length}</span></div><div class="table-scroll" data-hscroll><table><thead><tr><th>Run</th><th>Employee</th><th>Period</th><th class="numeric">Gross</th><th class="numeric">Deductions</th><th class="numeric">Net</th><th>Status</th></tr></thead><tbody>${rows.map((p) => `<tr class="row-link" data-hrm-open="payslip:${e(p.run)}:${e(p.employee)}"><td class="mono">${e(p.run)}</td><td>${e(p.name)}</td><td>${e(p.period)}</td><td class="numeric">${money(p.gross)}</td><td class="numeric">${money(p.deductionsTotal)}</td><td class="numeric">${money(p.net)}</td><td>${badge(p.runStatus)}</td></tr>`).join('') || '<tr><td colspan="7">No payslips yet. Calculate a payroll run.</td></tr>'}</tbody></table></div></section>`;
}
function benefitsPage() {
  const rows = BENEFITS.filter((b) => !F.status || b.status === F.status);
  return `<section class="panel"><div class="panel-head"><h2>Benefits</h2><div class="related"><span class="badge">${rows.length}</span><button class="button primary" data-hrm-new="benefit">New benefit</button><button class="button" data-export-table>Export CSV</button></div></div><div class="table-scroll" data-hscroll><table><thead><tr><th>Benefit</th><th>Employee</th><th>Contract</th><th>Type</th><th class="numeric">Amount</th><th>Taxable</th><th>From</th><th>Status</th></tr></thead><tbody>${rows.map((b) => `<tr class="row-link" data-hrm-open="benefit:${e(b.id)}"><td class="mono">${e(b.id)}</td><td>${e(employeeOf(b.employee).name || b.employee)}</td><td class="mono">${e(b.contract)}</td><td>${e(b.type)}</td><td class="numeric">${money(b.amount)}</td><td>${b.taxable ? 'Yes' : 'No'}</td><td>${e(b.from)}</td><td>${badge(b.status, b.status === 'Active' ? 'good' : 'warn')}</td></tr>`).join('') || '<tr><td colspan="8">No benefits match this filter.</td></tr>'}</tbody></table></div><div class="table-footer">Benefits are contract-linked and dated. They are shown separately from payroll earnings in this build; the server contract must define their payroll treatment.</div></section>`;
}

function planOf(code) { return COMMISSION_PLANS.find((p) => p.code === code) || {}; }
function commissionRows() {
  return COMMISSIONS.filter((c) => (!F.q || [c.id, employeeOf(c.employee).name, c.plan, c.metric, c.source].join(' ').toLowerCase().includes(F.q.toLowerCase())) && (!F.status || c.status === F.status));
}
function commissionsPage() {
  const commissionCustom = customFieldColumns('Commission');
  const rows = commissionRows();
  const pages = Math.max(1, Math.ceil(rows.length / COMMISSION_PAGE_SIZE));
  const page = Math.min(Math.max(1, COMMISSION_PAGE), pages);
  const start = (page - 1) * COMMISSION_PAGE_SIZE;
  const pageRows = rows.slice(start, start + COMMISSION_PAGE_SIZE);
  const pager = `<div class="table-footer"><span>Showing ${rows.length ? start + 1 : 0}–${Math.min(start + COMMISSION_PAGE_SIZE, rows.length)} of ${rows.length} commissions · page ${page} of ${pages}</span><div class="related">${page > 1 ? '<button type="button" class="button" data-commission-page="prev">Previous</button>' : ''}${page < pages ? '<button type="button" class="button" data-commission-page="next">Next</button>' : ''}</div></div>`;
  return filterBar('Employee, plan, metric or source') + `<section class="panel"><div class="panel-head"><h2>Commissions</h2><div class="related"><span class="badge">${rows.length} of ${COMMISSIONS.length}</span><button class="button primary" data-hrm-new="commission">New commission</button><button class="button" data-export-table>Export CSV</button></div></div>
    <div class="table-scroll" data-hscroll><table class="commission-register"><thead><tr><th>Commission</th><th>Recipient</th><th>Plan</th><th>Period</th><th>Allocations</th><th>Recognition</th><th>Collection</th><th>Recipient payment</th><th class="numeric">Base</th><th class="numeric">Entitled</th><th class="numeric">Recovered</th><th class="numeric">Remaining</th><th>Payroll</th><th>Source</th>${commissionCustom.map(({label}) => `<th>${e(label)}</th>`).join('')}</tr></thead><tbody>${pageRows.map((c) => { const summary = commissionSummary(c); const isRecovery = Boolean(c.recoveryOf || c.clawbackOf); const allocationCount = isRecovery ? (c.recoveryAllocations || []).length : summary.allocations.length; return `<tr class="row-link" data-hrm-open="commission:${e(c.id)}"><td class="mono">${e(c.id)}</td><td>${e(c.externalAgent || employeeOf(c.employee).name || c.employee || 'External agent')}</td><td>${e(c.planSnapshot?.name || planOf(c.plan).name || c.plan)} v${e(c.planVersion || c.planSnapshot?.version || 1)}</td><td>${e(c.period)}</td><td>${allocationCount ? `${allocationCount} invoice${allocationCount === 1 ? '' : 's'}` : '—'}</td><td>${badge(c.recognition || c.status, c.recognition === 'recoverable' ? 'warn' : 'good')}</td><td>${e(c.settlementStatus || '—')}${c.collectedAmount ? `<small class="secondary">${money(c.collectedAmount)} collected</small>` : ''}</td><td>${e(c.paymentStatus || 'unpaid')}${c.paidAmount ? `<small class="secondary">${money(c.paidAmount)} paid</small>` : ''}</td><td class="numeric">${money(c.base)}</td><td class="numeric">${isRecovery ? money(c.amount) : money(summary.entitlement)}</td><td class="numeric">${isRecovery ? money(Math.abs(c.amount)) : money(summary.recovered)}</td><td class="numeric">${isRecovery ? money(0) : money(summary.remaining)}</td><td>${e(c.payrollTreatment || 'earning')}</td><td class="mono">${e(c.source || '—')}</td>${commissionCustom.map(({field}) => `<td>${customFieldCell(c, field)}</td>`).join('')}</tr>`; }).join('') || `<tr><td colspan="${14 + commissionCustom.length}">No commissions match these filters.</td></tr>`}</tbody></table></div>
    ${pager}<div class="table-footer">Every row reconciles to invoice-level allocations: entitled minus recovered equals remaining. Approved commissions for the payroll period are included as earnings. Recoveries create linked negative commissions; payroll history is never rewritten.</div></section>`;
}
function liabilities() {
  const accrued = {'202007': 0, '205002': 0, '205001': 0};
  PAYROLL_RUNS.filter((r) => !r.deleted && r.journalPosted && ['approved', 'paid'].includes(r.status)).forEach((r) => {
    r.payslips.forEach((p) => {
      (p.deductions || []).forEach((d) => { if (accrued[d.account] !== undefined) accrued[d.account] = round2(accrued[d.account] + d.amount); });
      if (r.status === 'approved') accrued['205001'] = round2(accrued['205001'] + p.net);
      accrued['205002'] = round2(accrued['205002'] + (p.employerTotal || 0));
    });
  });
  const remitted = {'202007': 0, '205002': 0, '205001': 0};
  PAYROLL_REMITTANCES.forEach((r) => { remitted[r.account] = round2((remitted[r.account] || 0) + r.amount); });
  const commissionPaid = round2(COMMISSIONS.reduce((n, c) => n + Number(c.paidAmount || 0), 0));
  const commissionAccrued = round2(COMMISSIONS.filter((c) => !c.recoveryOf && !c.clawbackOf && Number(c.amount) > 0 && (['approved', 'paid', 'clawed'].includes(c.status) || c.paymentStatus === 'partly-paid')).reduce((n, c) => n + commissionSummary(c).remaining, 0));
  return [
    {account: '202007', name: 'Income tax withholding', accrued: accrued['202007'], remitted: remitted['202007'], outstanding: round2(accrued['202007'] - remitted['202007'])},
    {account: '205002', name: 'Employer/employee contributions', accrued: accrued['205002'], remitted: remitted['205002'], outstanding: round2(accrued['205002'] - remitted['205002'])},
    {account: '205001', name: 'Net pay clearing', accrued: accrued['205001'], remitted: remitted['205001'], outstanding: round2(accrued['205001'] - remitted['205001'])},
    {account: '205003', name: 'Commission payable', accrued: commissionAccrued, remitted: commissionPaid, outstanding: round2(commissionAccrued - commissionPaid)},
  ];
}
function remittancesPage() {
  const rows = liabilities();
  return `<section class="panel"><div class="panel-head"><h2>Payroll liabilities</h2><div class="related"><span class="badge">${rows.filter((r) => r.outstanding > 0.004).length} open</span></div></div>
    <div class="table-scroll"><table><thead><tr><th>Account</th><th>Liability</th><th class="numeric">Accrued</th><th class="numeric">Remitted</th><th class="numeric">Outstanding</th></tr></thead><tbody>${rows.map((r) => `<tr><td class="mono">${r.account}</td><td>${e(r.name)}</td><td class="numeric">${money(r.accrued)}</td><td class="numeric">${money(r.remitted)}</td><td class="numeric">${money(r.outstanding)}</td></tr>`).join('')}</tbody></table></div>
    <div class="table-footer">Accruals come from approved/paid payroll journals. Remittances settle a liability from the selected bank/cash account; the net-pay clearing is settled when the run is marked paid.</div>
    <div class="panel-body"><div class="section-title">Record a remittance</div>
      <form data-hrm-form="remittance" class="form-grid">
        <label>Liability<select name="account" class="inline-input">${rows.map((r) => `<option value="${r.account}" ${r.outstanding > 0.004 ? '' : 'disabled'}>${r.account} · ${e(r.name)} (${money(r.outstanding)})</option>`).join('')}</select></label>
        <label>Amount<input name="amount" inputmode="decimal" required placeholder="0.00"></label>
        <label>Date<input name="date" type="date" value="2026-11-30" required></label>
        <label>Pay from<select name="bank" class="inline-input">${CASH_BANK.map((c) => `<option value="${c.code}">${e(c.name)} · ${c.control}</option>`).join('')}</select></label>
        <label class="wide">Reference<input name="reference" maxlength="60" placeholder="Tax challan, EOBI receipt or bank reference"></label>
        <label class="wide">Notes<input name="notes" maxlength="120"></label>
        <div class="related"><button class="button primary">Record remittance</button></div>
      </form>
    </div>
    <div class="panel-body"><div class="section-title">Remittance history</div><div class="table-scroll"><table><thead><tr><th>Remittance</th><th>Date</th><th>Account</th><th class="numeric">Amount</th><th>Reference</th><th>Bank</th></tr></thead><tbody>${PAYROLL_REMITTANCES.slice().reverse().map((r) => `<tr><td class="mono">${e(r.id)}</td><td>${e(r.date)}</td><td class="mono">${e(r.account)}</td><td class="numeric">${money(r.amount)}</td><td class="mono">${e(r.reference || '—')}</td><td>${e(r.bankName || '—')}</td></tr>`).join('') || '<tr><td colspan="6">No payroll remittance recorded.</td></tr>'}</tbody></table></div></div></section>`;
}
function commissionForm(rec) {
  return `<form data-hrm-form="commission" data-form-def="Commission" class="panel-body form-grid">
    <input type="hidden" name="editingCode" value="${e(rec.id || '')}">
    <label>Employee<select name="employee" class="inline-input"><option value="">External agent / no employee</option>${EMPLOYEES.filter((x) => x.status === 'Active' || x.code === rec.employee).map((x) => `<option value="${e(x.code)}" ${x.code === rec.employee ? 'selected' : ''}>${e(x.code)} · ${e(x.name)}</option>`).join('')}</select></label>
    <label>External agent<input name="externalAgent" maxlength="80" value="${e(rec.externalAgent || '')}" placeholder="Agency or agent name"></label>
    <label>Plan<select name="plan" class="inline-input">${COMMISSION_PLANS.filter((p) => p.active !== false).map((p) => `<option value="${e(p.code)}" ${p.code === rec.plan ? 'selected' : ''}>${e(p.name)} · ${e(p.metric)} · ${p.basis === 'percent' ? p.rate + '%' : money(p.rate)}</option>`).join('')}</select></label>
    <label>Period<input name="period" type="month" value="${e(rec.period || '2026-11')}" required></label>
    <label>Date<input name="date" type="date" value="${e(rec.date || '2026-11-30')}" required></label>
    <label>Metric base<input name="base" inputmode="decimal" value="${e(rec.base ?? '')}" required></label>
    <label>Amount<input name="amount" inputmode="decimal" value="${e(rec.amount ?? '')}" placeholder="Blank = calculate from plan"></label>
    <label class="wide">Source reference<input name="source" maxlength="60" value="${e(rec.source || '')}" placeholder="Collection, invoice, customer or lead source"></label>
    <label class="wide">Notes<input name="notes" maxlength="160" value="${e(rec.notes || '')}"></label>
    ${customFieldInputs('Commission', rec)}
    <div class="related"><button class="button primary">${rec.id ? 'Save commission' : 'Create commission draft'}</button><button type="button" class="button" data-hrm-cancel>Cancel</button></div>
    <p class="form-note wide">The plan supplies the metric, percentage or fixed rate. A percentage amount is base × rate; a fixed plan is base × fixed amount. Approval is required before payroll includes it.</p>
  </form>`;
}
function payCommissionRecipient(c, amount, cashAccount) {
  const value = round2(amount);
  if (!CASH_BANK.some((x) => x.control === cashAccount)) return {error: 'Choose a valid cash or bank account.'};
  const result = payCommissionToRecipient({commissionId: c.id, amount: value, date: today, cashAccount, sourceId: 'HRM-' + c.id + '-' + String((c.journalIds || []).length + 1).padStart(2, '0'), reason: 'Commission paid to recipient'});
  if (!result.ok) return {error: result.reason};
  c.paidBy = 'A. Rehman';
  return {ok: true};
}

function recordCommission(id) {
  const c = COMMISSIONS.find((x) => x.id === id);
  if (!c) return '<section class="panel"><div class="panel-body"><p>Commission not found.</p></div></section>';
  const isRecovery = Boolean(c.recoveryOf || c.clawbackOf);
  const summary = commissionSummary(c);
  const allocationRows = isRecovery
    ? (c.recoveryAllocations || []).map((row) => `<tr><td class="mono">${e(row.allocationId)}</td><td>${e(row.invoiceId || '—')}</td><td>${e(row.paymentId || '—')}</td><td class="numeric">${money(row.amount)}</td></tr>`).join('')
    : summary.allocations.map((row) => `<tr><td class="mono">${e(row.id)}</td><td>${e(row.invoiceId || '—')}</td><td>${e(row.paymentId || '—')}</td><td class="numeric">${money(row.entitlement)}</td><td class="numeric">${money(row.recovered)}</td><td class="numeric">${money(row.remaining)}</td></tr>`).join('');
  return `<section class="panel"><div class="panel-head"><h2>${e(c.id)}</h2><div class="related">${badge(isRecovery ? 'Linked recovery' : c.status, isRecovery ? 'warn' : c.status === 'approved' || c.status === 'paid' ? 'good' : c.status === 'clawed' || c.status === 'cancelled' ? 'warn' : '')}${isRecovery ? '' : `<details class="form-menu"><summary class="icon-button">⋯</summary><div class="menu">${c.status === 'draft' ? '<button type="button" data-hrm-action="approve-commission">Approve commission</button><button type="button" data-hrm-action="cancel-commission">Cancel commission</button>' : ''}${['approved', 'paid'].includes(c.status) ? '<button type="button" data-hrm-action="clawback-commission">Record clawback</button>' : ''}</div></details>`}</div></div>
    <div class="panel-body"><div class="record-summary"><div><small>Recipient</small>${e(c.externalAgent || employeeOf(c.employee).name || c.employee || 'External agent')}</div><div><small>Recipient type</small>${e(c.recipientType || (c.externalAgent ? 'external-agent' : 'employee'))}</div><div><small>Payable account</small>${e(c.recipientAccount || '205003')}</div><div><small>Plan</small>${e(c.planSnapshot?.name || planOf(c.plan).name || c.plan)} · v${e(c.planVersion || c.planSnapshot?.version || 1)}</div><div><small>Period</small>${e(c.period)}</div><div><small>Recognition</small>${e(c.recognition || c.status)}</div><div><small>Collection</small>${e(c.settlementStatus || '—')}${c.collectedAmount ? ` · ${money(c.collectedAmount)}` : ''}</div><div><small>Recipient payment</small>${e(c.paymentStatus || 'unpaid')}${c.paidAmount ? ` · ${money(c.paidAmount)}` : ''}</div><div><small>Base</small>${money(c.base)}</div><div><small>Entitled</small>${money(commissionSummary(c).entitlement)}</div><div><small>Recovered</small>${money(commissionSummary(c).recovered)}</div><div><small>Remaining</small>${money(commissionSummary(c).remaining)}</div><div><small>Payroll treatment</small>${e(c.payrollTreatment || 'earning')}</div><div><small>Source</small>${e(c.source || '—')}</div><div><small>Status</small>${e(c.status)}</div><div><small>Approved by</small>${e(c.approvedBy || '—')}</div></div><p class="form-note">${e(c.notes || '')}</p></div>
    ${['approved', 'partly-paid', 'unpaid'].includes(c.paymentStatus || 'unpaid') && summary.outstanding > 0.005 && !isRecovery ? `<form data-hrm-pay-commission="${e(c.id)}" class="panel-body form-grid"><label>Pay recipient from<select name="cashAccount">${CASH_BANK.filter((x) => x.control).map((x) => `<option value="${e(x.control)}">${e(x.name)} · ${e(x.control)}</option>`).join('')}</select></label><label>Amount<input name="amount" inputmode="decimal" value="${summary.outstanding.toFixed(2)}"></label><div class="related"><button class="button primary">Pay commission recipient</button></div><p class="form-note wide">This pays the recipient's commission payable. It is separate from customer collection and employee payroll.</p></form>` : ''}
    <div class="panel-body"><div class="section-title">${isRecovery ? 'Allocations recovered by this event' : 'Invoice allocations'}</div><div class="table-scroll"><table class="commission-allocations"><thead><tr><th>Allocation</th><th>Invoice</th><th>Payment</th><th class="numeric">${isRecovery ? 'Recovered' : 'Entitled'}</th>${isRecovery ? '' : '<th class="numeric">Recovered</th><th class="numeric">Remaining</th>'}</tr></thead><tbody>${allocationRows || `<tr><td colspan="${isRecovery ? 4 : 6}">No allocation rows.</td></tr>`}</tbody></table></div><p class="form-note">Recovery events name the exact allocation they consumed; no event can consume another invoice's entitlement.</p></div>
    <div class="panel-body"><div class="related"><button class="button" data-hrm-edit="commission-edit:${e(c.id)}">Edit draft</button><button class="button" data-hrm-tab="commissions">Back to commissions</button></div></div></section>`;
}

export function view(tab = 'dashboard') {
  F.tab = tab;
  if (tab === 'employees') return employeesPage();
  if (tab === 'contracts') return contractsPage();
  if (tab === 'structures') return structuresPage();
  if (tab === 'leave') return leavePage();
  if (tab === 'attendance') return attendancePage();
  if (tab === 'calendars') return calendarsPage();
  if (tab === 'payroll') return payrollPage();
  if (tab === 'payslips') return payslipsPage();
  if (tab === 'benefits') return benefitsPage();
  if (tab === 'commissions') return commissionsPage();
  if (tab === 'remittances') return remittancesPage();
  return dashboard();
}

/* ------------------------------------------------------------------ forms */
function employeeForm(rec) {
  return `<form data-hrm-form="employee" data-form-def="Employee" class="panel-body form-grid">
    <input type="hidden" name="editingCode" value="${e(rec.code || '')}">
    <label>Employee code<input name="code" required pattern="[A-Z0-9-]{3,20}" value="${e(rec.code || '')}" ${rec.code ? 'readonly' : ''} placeholder="EMP-007"></label>
    <label>Name<input name="name" required maxlength="70" value="${e(rec.name || '')}"></label>
    <label>Department<select name="department" class="inline-input">${DEPARTMENTS.map((d) => `<option ${d === (rec.department || 'Administration') ? 'selected' : ''}>${e(d)}</option>`).join('')}</select></label>
    <label>Position<input name="position" required maxlength="50" value="${e(rec.position || '')}"></label>
    <label>Manager<select name="manager" class="inline-input"><option value="">No manager</option>${EMPLOYEES.filter((x) => x.code !== rec.code).map((x) => `<option value="${e(x.code)}" ${x.code === rec.manager ? 'selected' : ''}>${e(x.name)}</option>`).join('')}</select></label>
    <label>Join date<input name="join" type="date" required value="${e(rec.join || today)}"></label>
    <label>Separation date<input name="separation" type="date" value="${e(rec.separation || '')}"></label>
    <label>Status<select name="status" class="inline-input"><option ${rec.status !== 'Separated' ? 'selected' : ''}>Active</option><option ${rec.status === 'Separated' ? 'selected' : ''}>Separated</option></select></label>
    <label>Email<input name="email" type="email" value="${e(rec.email || '')}"></label>
    <label>Phone<input name="phone" maxlength="30" value="${e(rec.phone || '')}"></label>
    <label>Tax / ID number<input name="taxId" maxlength="30" value="${e(rec.taxId || '')}"></label>
    ${fieldAllowed('people.salary') ? `<label>Salary reference<input name="salary" inputmode="decimal" required value="${e(rec.salary || '0')}"><small class="secondary">Payroll uses the salary on the active contract.</small></label>` : `<input type="hidden" name="salary" value="${e(rec.salary || 0)}">`}
    <label>Pay structure<select name="structure" class="inline-input">${STRUCTURES.map((s) => `<option value="${e(s.code)}" ${s.code === (rec.structure || 'STR-PERM') ? 'selected' : ''}>${e(s.name)}</option>`).join('')}</select></label>
    <label>Working calendar<select name="calendar" class="inline-input">${WORK_CALENDARS.map((c) => `<option value="${e(c.code)}" ${c.code === (rec.calendar || 'CAL-MON-FRI') ? 'selected' : ''}>${e(c.name)}</option>`).join('')}</select></label>
    ${fieldAllowed('people.bank') ? `<label class="wide">Bank details<input name="bank" maxlength="80" value="${e(rec.bank || '')}"></label>` : `<input type="hidden" name="bank" value="${e(rec.bank || '')}">`}
    <label class="wide">Address<input name="address" maxlength="120" value="${e(rec.address || '')}"></label>
    <label class="wide">Notes<textarea name="notes" maxlength="300">${e(rec.notes || '')}</textarea></label>
    ${customFieldInputs('Employee', rec)}
    <div class="related"><button class="button primary">${rec.code ? 'Save employee' : 'Add employee'}</button><button type="button" class="button" data-hrm-cancel>Cancel</button></div>
  </form>`;
}
function contractForm(rec) {
  return `<form data-hrm-form="contract" data-form-def="Employment contract" class="panel-body form-grid">
    <input type="hidden" name="editingCode" value="${e(rec.id || '')}">
    <label>Contract number<input name="id" required value="${e(rec.id || nextContractId())}" ${rec.id ? 'readonly' : ''}></label>
    <label>Employee<select name="employee" class="inline-input required">${EMPLOYEES.map((x) => `<option value="${e(x.code)}" ${x.code === rec.employee ? 'selected' : ''}>${e(x.name)} · ${e(x.code)}</option>`).join('')}</select></label>
    <label>Version<input name="version" inputmode="numeric" value="${e(rec.version || 1)}"></label>
    <label>Start date<input name="start" type="date" required value="${e(rec.start || today)}"></label>
    <label>End date<input name="end" type="date" required value="${e(rec.end || '2027-11-30')}"></label>
    <label>Pay structure<select name="structure" class="inline-input">${STRUCTURES.map((s) => `<option value="${e(s.code)}" ${s.code === rec.structure ? 'selected' : ''}>${e(s.name)}</option>`).join('')}</select></label>
    <label>Salary package<input name="salary" inputmode="decimal" required value="${e(rec.salary || 0)}"></label>
    <label>Frequency<select name="frequency" class="inline-input"><option ${rec.frequency !== 'Weekly' ? 'selected' : ''}>Monthly</option><option ${rec.frequency === 'Weekly' ? 'selected' : ''}>Weekly</option></select></label>
    <label>Probation<input name="probation" maxlength="30" value="${e(rec.probation || '3 months')}"></label>
    <label>Notice period<input name="notice" maxlength="30" value="${e(rec.notice || '30 days')}"></label>
    <label>Annual leave days<input name="leaveEntitlement" inputmode="numeric" value="${e(rec.leaveEntitlement || 20)}"></label>
    <label>Status<select name="status" class="inline-input"><option ${rec.status === 'Active' ? 'selected' : ''}>Active</option><option ${rec.status === 'Ended' ? 'selected' : ''}>Ended</option><option ${rec.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option></select></label>
    <label class="wide">Benefits<input readonly value="${e((rec.benefits || []).join(', '))}" placeholder="Manage benefits on the Benefits page"></label>
    <label class="wide">Description<textarea name="description" maxlength="400">${e(rec.description || '')}</textarea></label>
    ${customFieldInputs('Employment contract', rec)}
    <div class="related"><button class="button primary">${rec.id ? 'Save contract' : 'Add contract'}</button><button type="button" class="button" data-hrm-cancel>Cancel</button></div>
  </form>`;
}
function structureForm(rec) {
  return `<form data-hrm-form="structure" class="panel-body form-grid">
    <input type="hidden" name="editingCode" value="${e(rec.code || '')}">
    <label>Code<input name="code" required pattern="[A-Z0-9-]{3,20}" value="${e(rec.code || '')}" ${rec.code ? 'readonly' : ''}></label>
    <label>Name<input name="name" required maxlength="60" value="${e(rec.name || '')}"></label>
    <label class="wide">Description<input name="description" maxlength="160" value="${e(rec.description || '')}"></label>
    <label class="wide">Components<select name="components" multiple size="8">${PAY_COMPONENTS.map((c) => `<option value="${e(c.code)}" ${(rec.components || []).includes(c.code) ? 'selected' : ''}>${e(c.code)} · ${e(c.name)} (${e(c.type)})</option>`).join('')}</select></label>
    <label>Active<select name="active" class="inline-input"><option value="yes" ${rec.active !== false ? 'selected' : ''}>Active</option><option value="no" ${rec.active === false ? 'selected' : ''}>Archived</option></select></label>
    <div class="related"><button class="button primary">Save structure</button><button type="button" class="button" data-hrm-cancel>Cancel</button></div>
  </form>`;
}
function componentForm(rec) {
  return `<form data-hrm-form="component" class="panel-body form-grid">
    <input type="hidden" name="editingCode" value="${e(rec.code || '')}">
    <label>Code<input name="code" required pattern="[A-Z0-9-]{2,20}" value="${e(rec.code || '')}" ${rec.code ? 'readonly' : ''}></label>
    <label>Name<input name="name" required maxlength="60" value="${e(rec.name || '')}"></label>
    <label>Type<select name="type" class="inline-input"><option value="earning" ${rec.type === 'earning' ? 'selected' : ''}>Earning</option><option value="deduction" ${rec.type === 'deduction' ? 'selected' : ''}>Deduction</option></select></label>
    <label>Calculation<select name="calc" class="inline-input"><option value="fixed" ${rec.calc === 'fixed' ? 'selected' : ''}>Fixed amount</option><option value="percent" ${rec.calc === 'percent' ? 'selected' : ''}>Percent of base</option><option value="attendance" ${rec.calc === 'attendance' ? 'selected' : ''}>Attendance days</option><option value="units" ${rec.calc === 'units' ? 'selected' : ''}>Units × rate</option><option value="formula" ${rec.calc === 'formula' ? 'selected' : ''}>Custom formula</option></select></label>
    <label>Rate<input name="rate" inputmode="decimal" value="${e(rec.rate || 0)}"></label>
    <label>Fixed amount<input name="amount" inputmode="decimal" value="${e(rec.amount || 0)}"></label>
    <label>Units / days<input name="units" inputmode="decimal" value="${e(rec.units || 0)}"></label>
    <label>Base<select name="base" class="inline-input"><option value="salary" ${rec.base === 'salary' ? 'selected' : ''}>Salary package</option><option value="basic" ${rec.base === 'basic' ? 'selected' : ''}>Basic</option><option value="gross" ${rec.base === 'gross' ? 'selected' : ''}>Gross earnings</option></select></label>
    <label>Formula<input name="formula" maxlength="80" value="${e(rec.formula || '')}" placeholder="basic * 0.1"></label>
    <label>Account<input name="account" maxlength="6" value="${e(rec.account || '502001')}"></label>
    <label>Sequence<input name="sequence" inputmode="numeric" value="${e(rec.sequence || 50)}"></label>
    <label>Taxable<select name="taxable" class="inline-input"><option value="yes" ${rec.taxable !== false ? 'selected' : ''}>Yes</option><option value="no" ${rec.taxable === false ? 'selected' : ''}>No</option></select></label>
    <div class="related"><button class="button primary">Save component</button><button type="button" class="button" data-hrm-cancel>Cancel</button></div>
    <p class="form-note wide">Formula variables: salary, basic, gross, days, units, rate. Only arithmetic is accepted.</p>
  </form>`;
}
function leaveForm(rec) {
  return `<form data-hrm-form="leave" data-form-def="Leave request" class="panel-body form-grid">
    <input type="hidden" name="editingCode" value="${e(rec.id || '')}">
    <label>Request number<input name="id" value="${e(rec.id || nextLeaveId())}" readonly></label>
    <label>Employee<select name="employee" class="inline-input">${EMPLOYEES.filter((x) => x.status === 'Active').map((x) => `<option value="${e(x.code)}" ${x.code === rec.employee ? 'selected' : ''}>${e(x.name)} · ${e(x.code)}</option>`).join('')}</select></label>
    <label>Leave type<select name="type" class="inline-input">${LEAVE_TYPES.map((t) => `<option value="${e(t.code)}" ${t.code === rec.type ? 'selected' : ''}>${e(t.name)}</option>`).join('')}</select></label>
    <label>From<input name="from" type="date" required value="${e(rec.from || today)}"></label>
    <label>To<input name="to" type="date" required value="${e(rec.to || today)}"></label>
    <label>Reason<input name="reason" maxlength="120" value="${e(rec.reason || '')}"></label>
    <label class="wide">Notes<textarea name="notes" maxlength="300">${e(rec.notes || '')}</textarea></label>
    ${customFieldInputs('Leave request', rec)}
    <div class="related"><button class="button primary">${rec.id ? 'Save request' : 'Submit request'}</button><button type="button" class="button" data-hrm-cancel>Cancel</button></div>
  </form>`;
}
function runForm(rec) {
  return `<form data-hrm-form="run" data-form-def="Payroll run" class="panel-body form-grid">
    <input type="hidden" name="editingCode" value="${e(rec.id || '')}">
    <label>Run number<input name="id" value="${e(rec.id || nextRunId())}" readonly></label>
    <label>Period<input name="period" type="month" required value="${e(rec.period || '2026-11')}"></label>
    <label>Pay date<input name="date" type="date" required value="${e(rec.date || today)}"></label>
    <label>Pay from<select name="bankAccount">${CASH_BANK.map((c) => `<option value="${e(c.code)}" ${c.code === (rec.bankAccount || 'CB-0001') ? 'selected' : ''}>${e(c.name)}</option>`).join('')}</select></label>
    <label class="wide">Notes<textarea name="notes" maxlength="300">${e(rec.notes || '')}</textarea></label>
    ${customFieldInputs('Payroll run', rec)}
    <div class="related"><button class="button primary">Save draft</button><button type="button" class="button" data-hrm-cancel>Cancel</button></div>
  </form>`;
}
function benefitForm(rec) {
  return `<form data-hrm-form="benefit" class="panel-body form-grid">
    <input type="hidden" name="editingCode" value="${e(rec.id || '')}">
    <label>Benefit number<input name="id" value="${e(rec.id || nextBenefitId())}" readonly></label>
    <label>Employee<select name="employee" class="inline-input">${EMPLOYEES.map((x) => `<option value="${e(x.code)}" ${x.code === rec.employee ? 'selected' : ''}>${e(x.name)}</option>`).join('')}</select></label>
    <label>Contract<select name="contract" class="inline-input">${CONTRACTS.map((c) => `<option value="${e(c.id)}" ${c.id === rec.contract ? 'selected' : ''}>${e(c.id)} · ${e(employeeOf(c.employee).name || c.employee)}</option>`).join('')}</select></label>
    <label>Type<input name="type" required maxlength="40" value="${e(rec.type || '')}"></label>
    <label>Amount<input name="amount" inputmode="decimal" value="${e(rec.amount || 0)}"></label>
    <label>Taxable<select name="taxable" class="inline-input"><option value="no" ${rec.taxable !== true ? 'selected' : ''}>No</option><option value="yes" ${rec.taxable === true ? 'selected' : ''}>Yes</option></select></label>
    <label>From<input name="from" type="date" value="${e(rec.from || today)}"></label>
    <label>To<input name="to" type="date" value="${e(rec.to || '')}"></label>
    <label>Status<select name="status" class="inline-input"><option ${rec.status !== 'Ended' ? 'selected' : ''}>Active</option><option ${rec.status === 'Ended' ? 'selected' : ''}>Ended</option></select></label>
    <div class="related"><button class="button primary">Save benefit</button><button type="button" class="button" data-hrm-cancel>Cancel</button></div>
  </form>`;
}

const nextNumber = (prefix, rows) => prefix + String(rows.reduce((n, r) => Math.max(n, Number(String(r.id || '').split('-').pop()) || 0), 0) + 1).padStart(3, '0');
function nextContractId() { return nextNumber('CON-2026-', CONTRACTS); }
function nextLeaveId() { return nextNumber('LV-2026-', LEAVE_REQUESTS); }
function nextRunId() { return nextNumber('PYR-2026-', PAYROLL_RUNS); }
function nextBenefitId() { return nextNumber('BEN-', BENEFITS); }
function nextCommissionId() { return nextNumber('COM-2026-', COMMISSIONS); }
function nextRemittanceId() { return nextNumber('REM-2026-', PAYROLL_REMITTANCES); }

export function editor(form, code) {
  if (form === 'payslip') return recordView('payslip', code);
  if (form === 'run' && code) return recordView('run', code);
  if (form === 'leave' && code) return recordView('leave', code);
  if (form === 'attendance') return `<section class="panel"><div class="panel-head"><h2>${code ? e(code) : 'Record attendance'}</h2><span class="badge">Attendance input</span></div>${attendanceForm(code ? ATTENDANCE.find((a) => a.id === code) || {} : {})}</section>`;
  if (form === 'calendar') return `<section class="panel"><div class="panel-head"><h2>${code ? e(code) : 'New working calendar'}</h2><span class="badge">Working calendar</span></div>${calendarForm(code ? WORK_CALENDARS.find((c) => c.code === code) || {} : {})}</section>`;
  if (form === 'employee') return `<section class="panel"><div class="panel-head"><h2>${code ? e(employeeOf(code).name || code) : 'New employee'}</h2><span class="badge">${code ? 'Editing employee' : 'Employee record'}</span></div>${employeeForm(code ? employeeOf(code) : {})}</section>`;
  if (form === 'contract') return `<section class="panel"><div class="panel-head"><h2>${code ? e(code) : 'New contract'}</h2><span class="badge">${code ? 'Employment contract' : 'Draft contract'}</span></div>${contractForm(code ? contractOf(code) : {})}</section>`;
  if (form === 'structure') return `<section class="panel"><div class="panel-head"><h2>${code ? e(code) : 'New pay structure'}</h2></div>${structureForm(code ? structureOf(code) : {})}</section>`;
  if (form === 'component') return `<section class="panel"><div class="panel-head"><h2>${code ? e(code) : 'New pay component'}</h2></div>${componentForm(code ? componentOf(code) || {} : {})}</section>`;
  if (form === 'leave') return `<section class="panel"><div class="panel-head"><h2>${code ? e(code) : 'New leave request'}</h2><span class="badge">${code ? 'Leave request' : 'Draft'}</span></div>${leaveForm(code ? LEAVE_REQUESTS.find((r) => r.id === code) || {} : {})}</section>`;
  if (form === 'run') return `<section class="panel"><div class="panel-head"><h2>${code ? e(code) : 'New payroll run'}</h2><span class="badge">${code ? 'Payroll' : 'Draft run'}</span></div>${runForm(code ? PAYROLL_RUNS.find((r) => r.id === code) || {} : {})}</section>`;
  if (form === 'benefit') return `<section class="panel"><div class="panel-head"><h2>${code ? e(code) : 'New benefit'}</h2></div>${benefitForm(code ? BENEFITS.find((b) => b.id === code) || {} : {})}</section>`;
  if (form === 'commission' && code) return recordView('commission', code);
  if (form === 'commission') return `<section class="panel"><div class="panel-head"><h2>New commission</h2><span class="badge">Draft</span></div>${commissionForm({})}</section>`;
  if (form === 'commission-edit') return `<section class="panel"><div class="panel-head"><h2>${e(code)}</h2><span class="badge">Commission draft</span></div>${commissionForm(COMMISSIONS.find((c) => c.id === code) || {})}</section>`;
  return `<section class="panel"><div class="panel-body"><p>Unknown HR form.</p></div></section>`;
}

function recordView(form, code) {
  if (form === 'employee') {
    const x = employeeOf(code);
    return `<section class="panel"><div class="panel-head"><h2>${e(x.name)}</h2><span class="badge ${x.status === 'Active' ? 'good' : 'warn'}">${e(x.status)}</span></div><div class="panel-body"><div class="record-summary"><div><small>Code</small>${e(x.code)}</div><div><small>Department</small>${e(x.department)}</div><div><small>Position</small>${e(x.position)}</div><div><small>Joined</small>${e(x.join)}</div><div><small>Manager</small>${e(employeeOf(x.manager).name || '—')}</div><div><small>Salary</small>${money(x.salary)}</div></div><p class="form-note">${e(x.notes || '')}</p><div class="related"><button class="button" data-hrm-edit="employee:${e(x.code)}">Edit employee</button><button class="button" data-hrm-new="contract">New contract</button></div></div></section>`;
  }
  if (form === 'contract') {
    const c = contractOf(code);
    return `<section class="panel"><div class="panel-head"><h2>${e(c.id)}</h2><span class="badge ${c.status === 'Active' ? 'good' : 'warn'}">${e(c.status)}</span></div><div class="panel-body"><div class="record-summary"><div><small>Employee</small>${e(employeeOf(c.employee).name || c.employee)}</div><div><small>Start</small>${e(c.start)}</div><div><small>End</small>${e(c.end)}</div><div><small>Structure</small>${e((structureOf(c.structure) || {}).name || c.structure)}</div><div><small>Salary package</small>${money(c.salary)}</div><div><small>Version</small>${c.version}</div><div><small>Leave</small>${c.leaveEntitlement} days</div></div><p class="form-note">${e(c.description || '')}</p><div class="related"><button class="button" data-hrm-edit="contract:${e(c.id)}">${c.status === 'Active' ? 'Revise contract' : 'Edit contract'}</button></div></div>
      <div class="table-scroll"><table><thead><tr><th>Revision</th><th>Version</th><th>Start</th><th>End</th><th>Salary</th><th>Structure</th><th>Status</th></tr></thead><tbody>${CONTRACTS.filter((x) => x.employee === c.employee).sort((a,b)=>a.version-b.version).map((x) => `<tr class="${x.id === c.id ? 'selected-row' : ''}"><td class="mono">${e(x.id)}</td><td class="numeric">${x.version}</td><td>${e(x.start)}</td><td>${e(x.end)}</td><td class="numeric">${money(x.salary)}</td><td>${e(x.structure)}</td><td>${badge(x.status, x.status === 'Active' ? 'good' : 'warn')}</td></tr>`).join('')}</tbody></table></div>
      <div class="table-footer">Saving a revision ends the previous version the day before the new start and keeps every prior version for payroll history.</div></section>`;
  }
  if (form === 'run') {
    const r = PAYROLL_RUNS.find((x) => x.id === code);
    if (!r) return '<section class="panel"><div class="panel-body"><p>Payroll run not found.</p></div></section>';
    const total = (key) => money(r.payslips.reduce((n, p) => n + p[key], 0));
    return `<section class="panel"><div class="panel-head"><h2>${e(r.id)}</h2><div class="related"><span class="badge ${r.status === 'paid' ? 'good' : r.status === 'cancelled' ? 'warn' : ''}">${e(r.status)}</span><button type="button" class="button" data-hrm-print="run:${e(r.id)}">Print register</button><details class="form-menu"><summary class="icon-button">⋯</summary><div class="menu">
      ${r.status === 'draft' ? `<button type="button" data-hrm-action="calculate">Calculate payroll</button>` : ''}
      ${r.status === 'calculated' ? `<button type="button" data-hrm-action="approve">Approve payroll</button>` : ''}
      ${r.status === 'approved' ? `<button type="button" data-hrm-action="pay">Mark paid</button>` : ''}
      ${r.status !== 'paid' && r.status !== 'cancelled' ? `<button type="button" data-hrm-action="cancel">Cancel run</button>` : ''}
      ${r.status === 'cancelled' ? `<button type="button" data-hrm-action="delete">Delete run</button>` : ''}
    </div></details></div></div><div class="panel-body"><div class="record-summary"><div><small>Period</small>${e(r.period)}</div><div><small>Pay date</small>${e(r.date)}</div><div><small>Gross</small>${total('gross')}</div><div><small>Deductions</small>${total('deductionsTotal')}</div><div><small>Net</small>${total('net')}</div><div><small>Employer contributions</small>${money(r.payslips.reduce((n, p) => n + (p.employerTotal || 0), 0))}</div><div><small>Approved by</small>${e(r.approvedBy || '—')}</div></div></div>
      ${r.exceptions && r.exceptions.length ? `<div class="panel-body"><div class="section-title">Calculation exceptions</div><ul class="plain-list">${r.exceptions.map((x) => `<li>${e(x)}</li>`).join('')}</ul><p class="form-note">Exceptions are shown, not silently excluded. Correct the employee contract, calendar or attendance, then recalculate before approval.</p></div>` : ''}
      <div class="table-scroll"><table><thead><tr><th>Employee</th><th>Department</th><th>Contract</th><th class="numeric">Basic</th><th class="numeric">Gross</th><th class="numeric">Deductions</th><th class="numeric">Net</th><th></th></tr></thead><tbody>${r.payslips.map((p) => `<tr class="row-link" data-hrm-open="payslip:${e(r.id)}:${e(p.employee)}"><td>${e(p.name)}</td><td>${e(p.department)}</td><td class="mono">${e(p.contract)}</td><td class="numeric">${money(p.basic)}</td><td class="numeric">${money(p.gross)}</td><td class="numeric">${money(p.deductionsTotal)}</td><td class="numeric">${money(p.net)}</td><td>›</td></tr>`).join('') || '<tr><td colspan="8">No payslips. Calculate the run.</td></tr>'}</tbody></table></div></section>`;
  }
  if (form === 'payslip') {
    const [runId, emp] = code.split(':');
    const r = PAYROLL_RUNS.find((x) => x.id === runId);
    const p = r?.payslips.find((x) => x.employee === emp);
    if (!p) return '<section class="panel"><div class="panel-body"><p>Payslip not found.</p></div></section>';
    return `<section class="panel"><div class="panel-head"><h2>${e(p.name)} · ${e(p.period)}</h2><div class="related"><span class="badge">${e(r.status)}</span><button type="button" class="button" data-hrm-print="payslip:${e(r.id)}:${e(p.employee)}">Print payslip</button></div></div><div class="panel-body"><div class="record-summary"><div><small>Run</small>${e(r.id)}</div><div><small>Contract</small>${e(p.contract)} v${p.contractVersion}</div><div><small>Structure</small>${e(p.structure)}</div><div><small>Basic</small>${money(p.basic)}</div><div><small>Working days</small>${p.snapshot?.payableWorkingDays ?? '—'} of ${p.snapshot?.fullWorkingDays ?? '—'}</div><div><small>Present</small>${p.snapshot?.presentDays ?? '—'}</div><div><small>Paid leave</small>${p.snapshot?.paidLeaveDays ?? '—'}</div><div><small>Unpaid</small>${p.snapshot?.unpaidDays ?? '—'}</div><div><small>Overtime</small>${p.snapshot?.overtimeHours ?? 0} h</div></div></div>
      <div class="panel-body">${p.snapshot?.conflicts ? `<p class="form-note">${p.snapshot.conflicts} attendance day(s) conflicted with approved leave. Leave took precedence; correct the attendance register to remove the conflict.</p>` : ''}<p class="form-note">Contract salary ${money(p.salary)} pro-rated over paid working days. The snapshot below is immutable after approval and preserves the inputs used.</p><details><summary class="text-button">Calculation snapshot</summary><pre class="code-block">${e(JSON.stringify(p.snapshot, null, 2))}</pre></details></div>
      <div class="two-column"><section class="panel"><div class="panel-head"><h2>Earnings</h2></div><div class="table-scroll"><table><thead><tr><th>Component</th><th class="numeric">Amount</th></tr></thead><tbody>${p.earnings.map((x) => `<tr><td>${e(x.name)}</td><td class="numeric">${money(x.amount)}</td></tr>`).join('')}<tr><td><strong>Gross</strong></td><td class="numeric"><strong>${money(p.gross)}</strong></td></tr></tbody></table></div></section>
      <section class="panel"><div class="panel-head"><h2>Deductions</h2></div><div class="table-scroll"><table><thead><tr><th>Component</th><th class="numeric">Amount</th></tr></thead><tbody>${p.deductions.map((x) => `<tr><td>${e(x.name)}</td><td class="numeric">${money(x.amount)}</td></tr>`).join('') || '<tr><td colspan="2">None</td></tr>'}<tr><td><strong>Net pay</strong></td><td class="numeric"><strong>${money(p.net)}</strong></td></tr></tbody></table></div></section></div>
      <section class="panel"><div class="panel-head"><h2>Employer contributions</h2></div><div class="table-scroll"><table><thead><tr><th>Component</th><th class="numeric">Amount</th></tr></thead><tbody>${(p.employerContributions || []).map((x) => `<tr><td>${e(x.name)}</td><td class="numeric">${money(x.amount)}</td></tr>`).join('') || '<tr><td colspan="2">None</td></tr>'}<tr><td><strong>Total employer cost</strong></td><td class="numeric"><strong>${money(p.employerTotal || 0)}</strong></td></tr></tbody></table></div><div class="panel-body"><p class="form-note">Employer contributions are an additional expense and liability, not a deduction from net pay.</p></div></section></section>`;
  }
  if (form === 'commission') return recordCommission(code);
  if (form === 'leave') {
    const r = LEAVE_REQUESTS.find((x) => x.id === code);
    if (!r) return '<section class="panel"><div class="panel-body"><p>Leave request not found.</p></div></section>';
    const type = LEAVE_TYPES.find((t) => t.code === r.type) || {};
    const used = leaveUsed(r.employee, r.type, '2026', r.id);
    const entitlement = entitlementFor(r.employee, type);
    return `<section class="panel"><div class="panel-head"><h2>${e(r.id)}</h2><div class="related"><span class="badge ${r.status === 'approved' ? 'good' : r.status === 'rejected' ? 'warn' : ''}">${e(r.status)}</span><details class="form-menu"><summary class="icon-button">⋯</summary><div class="menu">${r.status === 'submitted' ? `<button type="button" data-hrm-action="approve-leave">Approve</button><button type="button" data-hrm-action="reject-leave">Reject</button>` : ''}${r.status === 'submitted' ? `<button type="button" data-hrm-action="cancel-leave">Cancel request</button>` : ''}${r.status === 'cancelled' ? `<button type="button" data-hrm-action="delete-leave">Delete</button>` : ''}</div></details></div></div><div class="panel-body"><div class="record-summary"><div><small>Employee</small>${e(employeeOf(r.employee).name || r.employee)}</div><div><small>Type</small>${e(type.name || r.type)}</div><div><small>From</small>${e(r.from)}</div><div><small>To</small>${e(r.to)}</div><div><small>Days</small>${r.days}</div><div><small>Entitlement used</small>${used} of ${entitlement || 0}</div></div><p class="form-note">${e(r.reason || '')}</p></div></section>`;
  }
  return editor(form, code);
}

export function bind(render, notify, navigate, dirty) {
  document.querySelectorAll('[data-hrm-print]').forEach((button) => button.addEventListener('click', () => {
    const [form, runId, employee] = button.dataset.hrmPrint.split(':');
    const run = PAYROLL_RUNS.find((entry) => entry.id === runId);
    if (!run) { notify('Open a saved payroll run before printing.'); return; }
    const payslip = employee ? (run.payslips || []).find((entry) => entry.employee === employee) : null;
    openPrintDialog({snapshot: buildPayrollSnapshot(run, payslip), defaultAudience: 'internal', onNotify: notify});
  }));
  document.querySelectorAll('[data-hrm-filter]').forEach((form) => {
    form.addEventListener('input', () => { const v = Object.fromEntries(new FormData(form)); F.q = v.q || ''; COMMISSION_PAGE = 1; clearTimeout(form._t); form._t = setTimeout(() => render(), 160); });
    form.addEventListener('change', () => { const v = Object.fromEntries(new FormData(form)); F.q = v.q || ''; F.status = v.status || ''; COMMISSION_PAGE = 1; render(); });
  });
  document.querySelector('[data-hrm-reset]')?.addEventListener('click', () => { F.q = ''; F.status = ''; COMMISSION_PAGE = 1; render(); });
  document.querySelectorAll('[data-commission-page]').forEach((b) => b.addEventListener('click', () => { COMMISSION_PAGE = Math.max(1, COMMISSION_PAGE + (b.dataset.commissionPage === 'next' ? 1 : -1)); render(); }));
  document.querySelectorAll('[data-hrm-tab]').forEach((b) => b.addEventListener('click', () => navigate({module: 'people', tab: b.dataset.hrmTab})));
  document.querySelectorAll('[data-hrm-new]').forEach((b) => b.addEventListener('click', () => navigate({module: 'people', tab: F.tab, mode: 'editor', form: b.dataset.hrmNew, code: ''})));
  document.querySelectorAll('[data-hrm-open]').forEach((tr) => tr.addEventListener('click', () => { const parts = tr.dataset.hrmOpen.split(':'); const form = parts[0]; const code = parts.slice(1).join(':'); navigate({module: 'people', tab: F.tab, mode: 'editor', form, code}); }));
  document.querySelectorAll('[data-hrm-edit]').forEach((b) => b.addEventListener('click', () => { const [form, code] = b.dataset.hrmEdit.split(':'); navigate({module: 'people', tab: F.tab, mode: 'editor', form, code}); }));
  document.querySelector('[data-hrm-cancel]')?.addEventListener('click', () => navigate({module: 'people', tab: F.tab}));
  const form = document.querySelector('[data-hrm-form]');
  if (form) { form.addEventListener('input', () => dirty && dirty(true)); form.addEventListener('submit', (ev) => { ev.preventDefault(); save(form, notify, navigate, render, dirty); }); }
  document.querySelector('[data-hrm-cancel]')?.addEventListener('click', () => dirty && dirty(false));
  document.querySelectorAll('[data-hrm-action]').forEach((b) => b.addEventListener('click', () => action(b.dataset.hrmAction, notify, navigate, render)));
  document.querySelectorAll('[data-hrm-pay-commission]').forEach((form) => form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const c = COMMISSIONS.find((x) => x.id === form.dataset.hrmPayCommission);
    if (!c) { notify('Commission not found.'); return; }
    const v = Object.fromEntries(new FormData(form));
    const result = payCommissionRecipient(c, v.amount, v.cashAccount);
    if (result.error) { notify(result.error); return; }
    audit('pay-commission', c.id, `Recipient payment ${money(v.amount)}`);
    notify('Commission recipient paid; customer collections and payroll remain separate.');
    render();
  }));
}

function save(form, notify, navigate, render, dirty) {
  if (!form.reportValidity()) return;
  const kind = form.dataset.hrmForm;
  const pageByKind = {employee: 'employees', contract: 'contracts', leave: 'leave', attendance: 'attendance', commission: 'commissions', run: 'payroll', benefit: 'benefits', structure: 'structures', calendar: 'calendars'};
  const page = pageByKind[kind] || 'employees';
  const editing = form.querySelector('[name="editingCode"],[name="editingId"]')?.value || '';
  if (!can('people', page, editing ? 'edit' : 'create')) { notify(`The current user is not permitted to ${editing ? 'edit' : 'create'} ${page}. No record was saved.`); return; }
  const v = Object.fromEntries(new FormData(form));
  if (kind === 'attendance') {
    const employee = EMPLOYEES.find((x) => x.code === v.employee);
    if (!employee) { notify('Choose an employee.'); return; }
    if (!v.date) { notify('Choose the attendance date.'); return; }
    if (v.date < employee.join || (employee.separation && v.date > employee.separation)) { notify(`Attendance must fall within employment (${employee.join} to ${employee.separation || 'open'}).`); return; }
    const hours = Number(v.hours) || 0, overtime = Number(v.overtime) || 0;
    if (hours < 0 || hours > 24 || overtime < 0 || overtime > 12) { notify('Hours must be between 0 and 24, overtime between 0 and 12.'); return; }
    const editing = v.editingCode || '';
    const dup = ATTENDANCE.find((a) => a.employee === v.employee && a.date === v.date && a.id !== editing);
    if (dup) { notify('Attendance is already recorded for that employee and date. Open the existing row to correct it.'); return; }
    const rec = {id: editing || 'ATT-' + v.employee + '-' + v.date, employee: v.employee, date: v.date, status: v.status, hours: round2(hours), overtime: round2(overtime), source: v.source || 'Manual entry', notes: v.notes || '', custom: readCustomFields(form, 'Attendance', editing ? (ATTENDANCE.find((a) => a.id === editing)?.custom || {}) : {})};
    if (editing) { const row = ATTENDANCE.find((a) => a.id === editing); if (row) Object.assign(row, rec); notify('Attendance updated.'); }
    else { ATTENDANCE.push(rec); notify('Attendance recorded.'); }
    if (dirty) dirty(false);
    navigate({module: 'people', tab: 'attendance'}); return;
  }
  if (kind === 'calendar') {
    const days = [...form.querySelectorAll('input[name="days"]:checked')].map((b) => Number(b.value));
    if (!v.code || !v.name) { notify('Calendar code and name are required.'); return; }
    if (!days.length) { notify('Choose at least one working day.'); return; }
    const hours = Number(v.hours) || 0; if (!(hours > 0 && hours <= 24)) { notify('Hours per day must be between 0 and 24.'); return; }
    const rec = {code: v.code, name: v.name, workdays: days.sort(), hours};
    if (v.editingCode) { Object.assign(WORK_CALENDARS.find((c) => c.code === v.editingCode) || {}, rec); notify('Calendar updated.'); }
    else { if (WORK_CALENDARS.some((c) => c.code === v.code)) { notify('That calendar code already exists.'); return; } WORK_CALENDARS.push(rec); notify('Calendar created.'); }
    if (dirty) dirty(false);
    navigate({module: 'people', tab: 'calendars'}); return;
  }
  if (kind === 'employee') {
    if (!v.code || !v.name) { notify('Employee code and name are required.'); return; }
    if (!v.join) { notify('Choose the join date.'); return; }
    if (v.separation && v.separation < v.join) { notify('Separation cannot be before the join date.'); return; }
    if (v.status === 'Separated' && !v.separation) { notify('Choose the separation date for a separated employee.'); return; }
    if (!Number.isFinite(Number(v.salary)) || Number(v.salary) < 0) { notify('Salary must be zero or more.'); return; }
    if (!v.editingCode && EMPLOYEES.some((x) => x.code === v.code)) { notify('That employee code already exists.'); return; }
    const rec = {code: v.code, name: v.name, department: v.department, position: v.position, manager: v.manager || '', join: v.join, separation: v.separation || '', status: v.status, email: v.email || '', phone: v.phone || '', address: v.address || '', bank: v.bank || '', taxId: v.taxId || '', salary: round2(Number(v.salary) || 0), structure: v.structure, calendar: v.calendar || 'CAL-MON-FRI', notes: v.notes || '', custom: readCustomFields(form, 'Employee', v.editingCode ? (EMPLOYEES.find((x) => x.code === v.editingCode)?.custom || {}) : {})};
    const employeeRecord = v.editingCode ? EMPLOYEES.find((x) => x.code === v.editingCode) : null;
    if (employeeRecord) { Object.assign(employeeRecord, rec); notify('Employee updated.'); }
    else { EMPLOYEES.push(rec); notify('Employee added.'); }
    if (dirty) dirty(false);
    navigate({module: 'people', tab: 'employees', mode: 'editor', form: 'employee', code: v.code}); return;
  }
  if (kind === 'contract') {
    if (!v.employee || !v.start || !v.end) { notify('Employee and contract dates are required.'); return; }
    if (v.end < v.start) { notify('Contract end cannot be before its start.'); return; }
    if (!Number.isFinite(Number(v.leaveEntitlement)) || Number(v.leaveEntitlement) < 0) { notify('Leave entitlement must be zero or more.'); return; }
    if (!Number.isFinite(Number(v.salary)) || Number(v.salary) < 0) { notify('Salary package must be zero or more.'); return; }
    const contractRecord = v.editingCode ? CONTRACTS.find((x) => x.id === v.editingCode) : null;
    const rec = {id: v.id, employee: v.employee, version: Number(v.version) || 1, salary: round2(Number(v.salary) || 0), start: v.start, end: v.end, structure: v.structure, frequency: v.frequency, probation: v.probation || '', notice: v.notice || '', leaveEntitlement: Number(v.leaveEntitlement) || 0, benefits: (contractRecord && contractRecord.benefits) || [], description: v.description || '', status: v.status, custom: readCustomFields(form, 'Employment contract', contractRecord?.custom || {})};
    if (contractRecord && contractRecord.status === 'Active' && v.status === 'Active') {
      if (v.start <= contractRecord.start) { notify('A contract revision must start after the current version starts.'); return; }
      const before = new Date(Date.parse(v.start + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
      contractRecord.status = 'Ended';
      contractRecord.end = before < contractRecord.start ? contractRecord.start : before;
      const next = {...rec, id: nextContractId(), version: contractRecord.version + 1, parentContract: contractRecord.id, status: 'Active'};
      CONTRACTS.push(next);
      notify(`Contract ${contractRecord.id} ended; new version ${next.id} created.`);
    } else if (contractRecord) { Object.assign(contractRecord, rec); notify('Contract updated.'); }
    else { if (CONTRACTS.some((c) => c.id === v.id)) { notify('That contract number already exists.'); return; } CONTRACTS.push(rec); notify('Contract added.'); }
    if (dirty) dirty(false);
    navigate({module: 'people', tab: 'contracts'}); return;
  }
  if (kind === 'structure') {
    const components = [...form.querySelectorAll('[name=components] option:checked')].map((o) => o.value);
    if (!v.code || !v.name || !components.length) { notify('Code, name and at least one component are required.'); return; }
    const rec = {code: v.code, name: v.name, description: v.description || '', components, active: v.active !== 'no'};
    if (v.editingCode) { Object.assign(structureOf(v.editingCode), rec); notify('Structure updated.'); }
    else { if (STRUCTURES.some((s) => s.code === v.code)) { notify('That structure code already exists.'); return; } STRUCTURES.push(rec); notify('Structure added.'); }
    if (dirty) dirty(false);
    navigate({module: 'people', tab: 'structures'}); return;
  }
  if (kind === 'component') {
    if (!v.code || !v.name) { notify('Component code and name are required.'); return; }
    if (v.calc === 'formula') { const problem = formulaProblem(v.formula); if (problem) { notify(problem); return; } }
    if (v.calc === 'percent' && (!Number.isFinite(Number(v.rate)) || Number(v.rate) < 0 || Number(v.rate) > 100)) { notify('Percent rate must be from 0 to 100.'); return; }
    const rec = {code: v.code, name: v.name, type: v.type, calc: v.calc, rate: Number(v.rate) || 0, base: v.base, amount: Number(v.amount) || 0, units: Number(v.units) || 0, formula: v.formula || '', taxable: v.taxable === 'yes', account: v.account || '502001', sequence: Number(v.sequence) || 50};
    const existing = componentOf(v.editingCode);
    if (existing) Object.assign(existing, rec);
    else { if (componentOf(v.code)) { notify('That component code already exists.'); return; } PAY_COMPONENTS.push(rec); }
    notify('Pay component saved.'); navigate({module: 'people', tab: 'structures'}); return;
  }
  if (kind === 'leave') {
    if (!v.employee || !v.from || !v.to) { notify('Employee and leave dates are required.'); return; }
    if (v.to < v.from) { notify('Leave end cannot be before its start.'); return; }
    const employeeRecord = EMPLOYEES.find((x) => x.code === v.employee);
    if (!employeeRecord) { notify('Choose an employee.'); return; }
    const days = workingDays(calendarOf(employeeRecord), v.from, v.to);
    if (!(days > 0)) { notify('The selected dates contain no working days for this employee calendar.'); return; }
    const type = LEAVE_TYPES.find((t) => t.code === v.type) || {};
    if (LEAVE_REQUESTS.some((r) => r.id !== v.editingCode && r.employee === v.employee && ['submitted', 'approved'].includes(r.status) && r.from <= v.to && r.to >= v.from)) { notify('This employee already has an active leave request in that period.'); return; }
    const entitlement = entitlementFor(v.employee, type);
    if (entitlement && leaveUsed(v.employee, v.type, v.from.slice(0, 4), v.editingCode) + days > entitlement) { notify(`The request exceeds the ${entitlement}-day ${type.name} entitlement.`); return; }
    const rec = {id: v.id, employee: v.employee, type: v.type, from: v.from, to: v.to, days, reason: v.reason || '', status: 'submitted', approver: '', notes: v.notes || '', custom: readCustomFields(form, 'Leave request', v.editingCode ? (LEAVE_REQUESTS.find((r) => r.id === v.editingCode)?.custom || {}) : {})};
    if (v.editingCode) { Object.assign(LEAVE_REQUESTS.find((r) => r.id === v.editingCode), rec); notify('Leave request updated.'); }
    else { LEAVE_REQUESTS.push(rec); notify('Leave request submitted.'); }
    if (dirty) dirty(false);
    navigate({module: 'people', tab: 'leave', mode: 'editor', form: 'leave', code: v.id}); return;
  }
  if (kind === 'commission') {
    if ((!v.employee && !String(v.externalAgent || '').trim()) || !v.plan || !v.period || !v.date) { notify('Choose an employee or name an external agent, plus the plan, period and date.'); return; }
    const employeeRecord = v.employee ? EMPLOYEES.find((x) => x.code === v.employee) : null;
    const plan = COMMISSION_PLANS.find((p) => p.code === v.plan);
    if ((v.employee && !employeeRecord) || !plan) { notify('Choose a valid employee or external agent and commission plan.'); return; }
    const base = round2(Number(v.base) || 0);
    const amount = v.amount === '' || v.amount === undefined ? (plan.basis === 'percent' ? round2(base * plan.rate / 100) : round2(base * plan.rate)) : round2(Number(v.amount) || 0);
    if (!amount) { notify('The commission amount is zero; review the base and plan.'); return; }
    if (!v.source) { notify('A source reference is required for commission attribution.'); return; }
    const editing = v.editingCode || '';
    const existing = COMMISSIONS.find((c) => c.id === editing);
    if (existing && existing.status !== 'draft') { notify('Only a draft commission can be edited; use a clawback or new correction.'); return; }
    const rec = {id: editing || nextCommissionId(), employee: v.employee || '', externalAgent: v.externalAgent || '', payrollTreatment: v.externalAgent ? 'external-payable' : 'earning', plan: v.plan, period: v.period, metric: plan.metric, base, amount, source: v.source, date: v.date, status: 'draft', approvedBy: '', notes: v.notes || '', custom: readCustomFields(form, 'Commission', existing?.custom || {})};
    if (existing) Object.assign(existing, rec); else COMMISSIONS.push(rec);
    if (dirty) dirty(false);
    globalThis.__SAVEN_AUDIT__?.({module: 'people', record: rec.id, action: existing ? 'Commission draft updated' : 'Commission draft created', category: 'Payroll', reason: plan.code});
    notify(existing ? 'Commission draft updated.' : 'Commission draft created; approve it before payroll includes it.');
    navigate({module: 'people', tab: 'commissions', mode: 'editor', form: 'commission', code: rec.id}); return;
  }
  if (kind === 'commission-plan') {
    const code = String(v.code || '').trim().toUpperCase();
    if (!code || !v.name || !(Number(v.rate) >= 0 || Number(v.rate) < 0)) { notify('Policy code, name and rate are required.'); return; }
    if (!v.from) { notify('An effective date is required.'); return; }
    if (v.to && v.to < v.from) { notify('The effective-to date cannot precede the effective-from date.'); return; }
    const existing = COMMISSION_PLANS.find((p) => p.code === code);
    if (!existing && COMMISSION_PLANS.some((p) => p.code === code)) { notify('That policy code already exists.'); return; }
    const employees = String(v.employees || '').split(',').map((x) => x.trim()).filter(Boolean);
    const record = {code, name: v.name, metric: v.metric, basis: v.basis, rate: Number(v.rate), source: v.source || '', from: v.from, to: v.to || '', active: v.active === 'yes', employees, version: existing ? (existing.version || 1) + 1 : 1, history: existing ? [...(existing.history || []), {version: existing.version || 1, at: '2026-11-30', by: 'A. Rehman'}] : []};
    if (existing) Object.assign(existing, record); else COMMISSION_PLANS.push(record);
    if (dirty) dirty(false);
    globalThis.__SAVEN_AUDIT__?.({module: 'people', record: code, action: existing ? 'Commission policy revised' : 'Commission policy created', category: 'Payroll', reason: 'Version ' + record.version});
    notify(existing ? `Commission policy saved as version ${record.version}.` : 'Commission policy created.');
    navigate({module: 'people', tab: 'commission-plans', mode: 'editor', form: 'commission-plan', code}); return;
  }
  if (kind === 'remittance') {
    const liability = liabilities().find((r) => r.account === v.account);
    const amount = round2(Number(v.amount) || 0);
    if (!liability) { notify('Choose a payroll liability.'); return; }
    if (!(amount > 0)) { notify('Enter a remittance amount greater than zero.'); return; }
    if (amount > liability.outstanding + 0.005) { notify(`The remittance is more than the ${money(liability.outstanding)} outstanding.`); return; }
    const bank = CASH_BANK.find((c) => c.code === v.bank);
    if (!bank) { notify('Choose a valid bank or cash account.'); return; }
    const lockProblem = postingProblem(v.date); if (lockProblem) { notify(lockProblem); return; }
    const id = nextRemittanceId();
    try {
      runTransaction(() => {
        postJournal({id: 'GL-' + id, date: v.date, narrative: `Payroll remittance ${v.account}`, party: bank.name, source: 'Payroll', subtype: 'Remittance', lines: [{account: v.account, party: '', debit: amount, credit: 0}, {account: bank.control, party: bank.name, debit: 0, credit: amount}], reference: id});
        PAYROLL_REMITTANCES.push({id, date: v.date, account: v.account, amount, bank: bank.code, bankName: bank.name, reference: v.reference || '', notes: v.notes || ''});
        audit('remit', id, `${money(amount)} from ${bank.name} against ${v.account}`);
      }, 'payroll-remittance');
    } catch (error) { notify(`Remittance failed: ${error.message}`); return; }
    notify(`${money(amount)} remitted against ${v.account}.`);
    navigate({module: 'people', tab: 'remittances'}); return;
  }
  if (kind === 'run') {
    if (!v.period || !v.date) { notify('Period and pay date are required.'); return; }
    if (PAYROLL_RUNS.some((r) => r.id !== v.editingCode && r.period === v.period && r.status !== 'cancelled' && !r.deleted)) { notify('A payroll run already exists for that period.'); return; }
    const rec = {id: v.id, period: v.period, date: v.date, bankAccount: v.bankAccount || 'CB-0001', status: 'draft', payslips: [], approvedBy: '', paidOn: '', notes: v.notes || '', custom: readCustomFields(form, 'Payroll run', v.editingCode ? (PAYROLL_RUNS.find((r) => r.id === v.editingCode)?.custom || {}) : {})};
    if (v.editingCode) { Object.assign(PAYROLL_RUNS.find((r) => r.id === v.editingCode), rec); notify('Payroll draft updated.'); }
    else { PAYROLL_RUNS.push(rec); notify('Payroll run created as a draft.'); }
    if (dirty) dirty(false);
    navigate({module: 'people', tab: 'payroll', mode: 'editor', form: 'run', code: v.id}); return;
  }
  if (kind === 'benefit') {
    if (!v.employee || !v.type) { notify('Employee and benefit type are required.'); return; }
    if (v.to && v.to < v.from) { notify('Benefit end cannot be before its start.'); return; }
    const rec = {id: v.id, employee: v.employee, contract: v.contract, type: v.type, amount: round2(Number(v.amount) || 0), taxable: v.taxable === 'yes', from: v.from, to: v.to || '', status: v.status};
    if (v.editingCode) { Object.assign(BENEFITS.find((b) => b.id === v.editingCode), rec); notify('Benefit updated.'); }
    else { BENEFITS.push(rec); notify('Benefit added.'); }
    if (dirty) dirty(false);
    navigate({module: 'people', tab: 'benefits', mode: 'editor', form: 'benefit', code: v.id}); return;
  }
}

function action(name, notify, navigate, render) {
  const page = name.includes('commission') ? 'commissions' : name.includes('leave') ? 'leave' : 'payroll';
  const required = /^(approve|reject)/.test(name) ? 'approve' : name === 'pay' ? 'submit' : /^(cancel|clawback)/.test(name) ? 'cancel' : /^delete/.test(name) ? 'delete' : 'edit';
  if (!can('people', page, required)) { notify(`The current user is not permitted to ${required} ${page}. No payroll, commission or leave record was changed.`); return; }
  const code = document.querySelector('.panel-head h2')?.textContent.trim() || '';
  if (['approve-commission', 'cancel-commission', 'clawback-commission'].includes(name)) {
    const c = COMMISSIONS.find((x) => x.id === code);
    if (!c) { notify('Commission not found.'); return; }
    if (name === 'approve-commission') {
      if (c.status !== 'draft') { notify('Only a draft commission can be approved.'); return; }
      c.status = 'approved'; c.approvedBy = 'A. Rehman'; c.approvedOn = today; audit('approve-commission', c.id, 'Approved for payroll');
      notify('Commission approved; the next payroll calculation includes it.'); render(); return;
    }
    if (name === 'cancel-commission') {
      if (c.status !== 'draft') { notify('Only a draft commission can be cancelled.'); return; }
      c.status = 'cancelled'; audit('cancel-commission', c.id, 'Cancelled before approval'); notify('Commission cancelled.'); render(); return;
    }
    if (name === 'clawback-commission') {
      if (c.recoveryOf || c.clawbackOf) { notify('A linked recovery cannot itself be clawed back.'); return; }
      if (!['approved', 'paid'].includes(c.status)) { notify('Only an approved or paid commission can be clawed back.'); return; }
      const remaining = commissionSummary(c).remaining;
      if (!(remaining > 0.005)) { notify('Nothing remains to claw back on this commission.'); return; }
      const result = clawbackCommission({commissionId: c.id, date: today, sourceId: 'CLW-' + c.id + '-' + String((c.journalIds || []).length + 1), reason: 'Manual commission clawback'});
      if (!result.ok) { notify(result.reason); return; }
      c.clawedBy = result.recovery?.id || '';
      if (commissionSummary(c).remaining <= 0.005) c.status = 'clawed';
      audit('clawback-commission', c.id, `Linked recovery ${c.clawedBy} for ${money(result.recovered)}`);
      notify(`Clawback ${c.clawedBy} recovered ${money(result.recovered)} from the remaining allocation entitlement.`); render(); return;
    }
  }
  if (name === 'calculate' || name === 'approve' || name === 'pay' || name === 'cancel' || name === 'delete') {
    const run = PAYROLL_RUNS.find((r) => r.id === code);
    if (!run) { notify('Payroll run not found.'); return; }
    if (name === 'calculate') { if (run.status !== 'draft') { notify('Only a draft run can be calculated. Create a new run to recalculate.'); return; } calculateRun(run); notify(`${run.id} calculated: ${run.payslips.length} payslips.`); render(); return; }
    if (name === 'approve') {
      if (run.status !== 'calculated') { notify('Calculate the run before approving it.'); return; }
      if (run.exceptions && run.exceptions.length) { notify(`Resolve ${run.exceptions.length} calculation exception(s) before approving this run.`); return; }
      const lockProblem = postingProblem(run.date); if (lockProblem) { notify(lockProblem); return; }
      const gross = round2(run.payslips.reduce((n, p) => n + p.gross, 0));
      const net = round2(run.payslips.reduce((n, p) => n + p.net, 0));
      const employerTotal = round2(run.payslips.reduce((n, p) => n + (p.employerTotal || 0), 0));
      const deductions = {};
      run.payslips.forEach((p) => (p.deductions || []).forEach((d) => { deductions[d.account || '205002'] = round2((deductions[d.account || '205002'] || 0) + d.amount); }));
      const lines = [{account: '502001', party: '', debit: gross, credit: 0}];
      if (employerTotal > 0.005) lines.push({account: '502003', party: '', debit: employerTotal, credit: 0});
      Object.entries(deductions).forEach(([account, amount]) => lines.push({account, party: '', debit: 0, credit: amount}));
      lines.push({account: '205001', party: '', debit: 0, credit: net});
      if (employerTotal > 0.005) lines.push({account: '205002', party: '', debit: 0, credit: employerTotal});
      try {
        runTransaction(() => {
          postJournal({id: 'GL-' + run.id + '-SAL', date: run.date, narrative: `Payroll ${run.period}`, party: '', source: 'Payroll', subtype: 'Payroll', lines, reference: run.id});
          run.status = 'approved'; run.journalPosted = true; run.approvedBy = 'A. Rehman'; run.approvedOn = today; audit('approve', run.id, 'Payroll approved and posted');
        }, 'payroll-approve');
      } catch (error) { notify(`Payroll was not approved: ${error.message}`); return; }
      notify('Payroll approved and posted to salaries payable.'); render(); return;
    }
    if (name === 'pay') {
      if (run.status !== 'approved') { notify('Approve the run before marking it paid.'); return; }
      const net = round2(run.payslips.reduce((n, p) => n + p.net, 0));
      const bank = CASH_BANK.find((c) => c.code === (run.bankAccount || 'CB-0001')) || CASH_BANK[0];
      try {
        runTransaction(() => {
          const commissionIds = new Set(run.payslips.flatMap((p) => (p.commissions || []).map((c) => c.id)));
          const employeeCommissions = COMMISSIONS.filter((c) => commissionIds.has(c.id) && c.status === 'approved' && c.payrollTreatment !== 'external-payable');
          const commissionTotal = round2(employeeCommissions.reduce((n, c) => n + Number(c.amount || 0), 0));
          if (Math.abs(commissionTotal) > 0.005) {
            const lines = commissionTotal > 0
              ? [{account: '205003', party: '', debit: commissionTotal, credit: 0}, {account: '205001', party: '', debit: 0, credit: commissionTotal}]
              : [{account: '205001', party: '', debit: round2(-commissionTotal), credit: 0}, {account: '205003', party: '', debit: 0, credit: round2(-commissionTotal)}];
            postJournal({id: 'GL-' + run.id + '-COMM-RECLASS', date: run.paidOn || today, narrative: `Payroll commission reclassification ${run.period}`, source: 'Payroll', subtype: 'Payroll commission', lines, reference: run.id});
          }
          postJournal({id: 'GL-' + run.id + '-PAY', date: run.paidOn || today, narrative: `Payroll payment ${run.period}`, party: bank.name, source: 'Payroll', subtype: 'Payroll payment', lines: [{account: '205001', party: '', debit: net, credit: 0}, {account: bank.control, party: bank.name, debit: 0, credit: net}], reference: run.id});
          run.status = 'paid'; run.paidOn = today;
          employeeCommissions.forEach((c) => { c.status = 'paid'; c.paymentStatus = 'paid'; c.paidAmount = round2(Math.abs(Number(c.amount) || 0)); c.paidOn = today; c.paidAt = today; c.paidBy = 'A. Rehman'; c.paidFrom = 'payroll'; c.payrollRunId = run.id; c.history = [...(c.history || []), {at: today, action: 'payroll paid', by: run.id, detail: `Included in ${run.id}`}]; });
          audit('pay', run.id, 'Marked paid and settled from ' + bank.name);
        }, 'payroll-pay');
      } catch (error) { notify(`Payroll payment failed: ${error.message}`); return; }
      notify(`Payroll paid from ${bank.name}.`); render(); return;
    }
    if (name === 'cancel') { if (run.status === 'paid') { notify('A paid run cannot be cancelled; use a correcting run.'); return; } runTransaction(() => { reverseJournalsFor(run.id, {idPrefix: 'PYR-REV', date: today, narrative: `Payroll cancellation · ${run.id}`}); run.status = 'cancelled'; run.cancelledAt = today; run.cancelledBy = 'A. Rehman'; audit('cancel', run.id, 'Run cancelled; linked reversal journals posted'); }, 'payroll-cancel'); notify('Payroll run cancelled; linked reversal journals were posted and the original journals remain.'); render(); return; }
    if (name === 'delete') { if (run.status !== 'cancelled') { notify('Cancel the payroll run before deleting it.'); return; } run.deleted = true; run.deletedAt = today; run.deletedBy = 'A. Rehman'; run.deletionReason = 'Logical deletion after cancellation'; audit('delete', run.id, 'Removed from ordinary registers; original journals and audit retained'); notify('Payroll run removed from ordinary registers; its identity, journals and audit remain retained.'); navigate({module: 'people', tab: 'payroll'}); return; }
  }
  if (name === 'approve-leave' || name === 'reject-leave' || name === 'cancel-leave' || name === 'delete-leave') {
    const req = LEAVE_REQUESTS.find((r) => r.id === code);
    if (!req) { notify('Leave request not found.'); return; }
    if (name === 'approve-leave') {
      if (req.status !== 'submitted') { notify('Only a submitted leave request can be approved.'); return; }
      const type = LEAVE_TYPES.find((t) => t.code === req.type) || {};
      const entitlement = entitlementFor(req.employee, type);
      const emp = EMPLOYEES.find((x) => x.code === req.employee);
      if (!emp || emp.status === 'Separated') { notify('A separated employee cannot take new leave.'); return; }
      const clash = leaveConflicts(req.employee, req.from, req.to, req.id);
      if (clash.length) { notify(`This request overlaps ${clash.map((r) => r.id).join(', ')}.`); return; }
      if (entitlement && leaveUsed(req.employee, req.type, req.from.slice(0, 4), req.id) + req.days > entitlement) { notify('The remaining entitlement is insufficient.'); return; }
      req.status = 'approved'; req.approver = 'A. Rehman'; audit('approve-leave', req.id, 'Approved'); notify('Leave approved.'); render(); return;
    }
    if (name === 'reject-leave') { if (req.status !== 'submitted') { notify('Only a submitted leave request can be rejected.'); return; } req.status = 'rejected'; req.approver = 'A. Rehman'; audit('reject-leave', req.id, 'Rejected'); notify('Leave rejected.'); render(); return; }
    if (name === 'cancel-leave') { if (req.status === 'cancelled') { notify('The request is already cancelled.'); return; } req.status = 'cancelled'; audit('cancel-leave', req.id, 'Cancelled'); notify('Leave request cancelled.'); render(); return; }
    if (name === 'delete-leave') { if (req.status !== 'cancelled' && req.status !== 'rejected') { notify('Cancel or reject the leave request before deleting it.'); return; } req.deleted = true; req.deletedAt = today; req.deletedBy = 'A. Rehman'; req.deletionReason = 'Logical deletion'; audit('delete-leave', req.id, 'Removed from ordinary registers; original and audit retained'); notify('Leave request removed from ordinary registers; its identity and audit remain retained.'); navigate({module: 'people', tab: 'leave'}); return; }
  }
}

/* Canonical command adapter: create a draft payroll run; calculation,
   approval, posting and payment remain separate controlled actions. */
export function commandPayrollRun(payload, source = {}) {
  const period = String(payload.period || '');
  if (!/^\d{4}-\d{2}$/.test(period)) throw new Error('Payroll period must be YYYY-MM.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(payload.date || ''))) throw new Error('Pay date must be an ISO date.');
  if (!CASH_BANK.some((c) => c.code === payload.bankAccount || c.name === payload.bankAccount)) throw new Error('Choose a valid bank account.');
  const bank = CASH_BANK.find((c) => c.code === payload.bankAccount || c.name === payload.bankAccount);
  if (PAYROLL_RUNS.some((r) => r.period === period && r.status !== 'cancelled' && !r.deleted)) throw new Error(`A payroll run already exists for ${period}; cancel it before creating a replacement.`);
  const id = 'PR-2026-' + String(PAYROLL_RUNS.length + 1).padStart(3, '0');
  if (PAYROLL_RUNS.some((r) => r.id === id)) throw new Error('That payroll run number already exists.');
  PAYROLL_RUNS.push({id, period, date: payload.date, bankAccount: bank.code, notes: payload.notes || '', status: 'draft', payslips: [], history: [{at: '2026-12-03', action: 'Draft created by canonical command', by: currentUser().name}], sourceAttribution: {...source, command: 'payroll.run.create'}});
  return {ok: true, status: 'draft', documents: [{type: 'payroll-run', id, state: 'draft'}], totals: {period}, message: `Payroll run ${id} created as a draft for ${period}.`};
}
