// Session settings shared by the design modules. These are not persisted and
// do not represent authoritative configuration.
import {registerArray} from './transaction.js';
export const SETTINGS_STATE = {
  company: {legalName: 'Northstar Trading (Pvt) Ltd', tradingName: 'Northstar Trading', taxId: 'NTN-4100000', registration: 'SECP-0188221', currency: 'PKR', fiscalYear: 'Jul 2026 – Jun 2027', currentPeriod: 'Nov 2026', weekStart: 'Monday', timezone: 'Asia/Karachi', dateFormat: 'DD MMM YYYY', address: 'Office 4, Clifton Block 5', city: 'Karachi', country: 'Pakistan', phone: '+92 21 000 0000', email: 'accounts@northstar.pk', website: 'northstar.pk'},
  inventory: {
    costing: 'Weighted average',
    negative: 'Not allowed',
    warehouse: 'WH-KHI · Central warehouse',
    receiptWarehouse: 'WH-KHI',
    inventoryAccount: '103001 · Inventory — finished goods',
    grniAccount: '204001 · Goods received clearing',
    issueAccount: '502001 · Operating expenses',
    adjustAccount: '502001 · Operating expenses',
    landed: 'Yes, into stock value',
    tolerance: '2',
  },
  sales: {
    defaultTerms: 30,
    defaultPriceBasis: 'Tax exclusive',
    receivableControl: '102001 · Trade receivables',
  },
  purchases: {
    payableControl: '201001 · Trade payables',
  },
  wip: {
    controlAccount: '103004 · Project work in progress',
  },
  payroll: {
    commissionExpenseAccount: '502001 · Operating expenses',
    commissionPayableAccount: '205003 · Commission payable',
  },
  assets: {
    defaultView: 'basic',
    defaultLife: 7,
    defaultMethod: 'straight line',
    capitaliseAbove: 0,
  },
  manufacturing: {
    issue: 'Manual from the work order',
    bomRequired: 'No, allow ad-hoc',
    centre: 'WC-PRINT · Printing',
    scrapAccount: '502001 · Operating expenses',
    labourAccount: '205001 · Labour clearing',
    overheadAccount: '504002 · Overhead applied',
    wipAccount: '103002 · Work in progress',
    autoClose: 'No, close manually',
  },
};

export function setting(section, key, fallback = '') {
  const value = SETTINGS_STATE[section] && SETTINGS_STATE[section][key];
  return value === undefined || value === null || value === '' ? fallback : value;
}

export function accountSetting(section, key, fallback) {
  const match = String(setting(section, key, fallback)).match(/\d{6}/);
  return match ? match[0] : fallback;
}


export const SETTINGS_CHANGES = [];
registerArray(SETTINGS_CHANGES, 'settings-changes');

// Bounded settings update used by the canonical command family. Only known
// sections and existing keys are accepted; a value remains a primitive so a
// caller cannot replace a settings object with executable or structural data.
export function updateSettingsSection(section, patch, {reason = '', actor = ''} = {}) {
  const target = SETTINGS_STATE[section];
  if (!target || typeof target !== 'object' || Array.isArray(target)) throw new Error(`Unknown settings section ${section}.`);
  const allowed = new Set(Object.keys(target));
  const entries = Object.entries(patch || {});
  if (!entries.length) throw new Error('A settings update needs at least one changed value.');
  for (const [key, value] of entries) {
    if (!allowed.has(key)) throw new Error(`Setting ${section}.${key} is not configurable through this command.`);
    if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) throw new Error(`Setting ${section}.${key} must be a primitive value.`);
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error(`Setting ${section}.${key} must be finite.`);
  }
  const before = Object.fromEntries(entries.map(([key]) => [key, target[key]]));
  for (const [key, value] of entries) target[key] = value;
  const after = Object.fromEntries(entries.map(([key]) => [key, target[key]]));
  SETTINGS_CHANGES.push({at: '2026-11-30', section, before, after, reason, actor});
  return {section, before, after};
}
