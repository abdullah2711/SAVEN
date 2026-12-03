// Common Core form-definition and layout registry. Standard fields keep stable
// identities, optional visibility, ordering, defaults, read-only/required rules
// and conditional visibility. Mandatory accounting and authorization fields
// cannot be hidden.
import {registerObject, registerArray} from './transaction.js';

export const FORM_DEFINITIONS = {
  'Party': {
    version: 1,
    sections: [
      {id: 'identity', label: 'Identity', fields: ['code', 'name', 'type', 'group', 'status']},
      {id: 'contact', label: 'Contact', fields: ['contact', 'phone', 'email', 'address']},
      {id: 'credit', label: 'Credit and terms', fields: ['control', 'terms', 'limit', 'opening', 'taxId']},
      {id: 'bank', label: 'Banking', fields: ['bankName', 'bankAccount']},
      {id: 'scope', label: 'Access and notes', fields: ['notes']},
    ],
    fields: {
      code: {label: 'Party no.', required: true, mandatory: true},
      name: {label: 'Name', required: true, mandatory: true},
      type: {label: 'Type', required: true, mandatory: true},
      group: {label: 'Group'},
      contact: {label: 'Contact person'},
      phone: {label: 'Phone'},
      email: {label: 'Email'},
      control: {label: 'Control account', required: true, mandatory: true},
      terms: {label: 'Payment terms'},
      limit: {label: 'Credit limit'},
      opening: {label: 'Opening balance'},
      taxId: {label: 'Tax identity'},
      status: {label: 'Status'},
      address: {label: 'Billing address'},
      bankName: {label: 'Bank name'},
      bankAccount: {label: 'Bank account / IBAN'},
      notes: {label: 'Notes'},
    },
  },
  'Item': {
    version: 1,
    sections: [
      {id: 'identity', label: 'Identity', fields: ['code', 'barcode', 'name', 'group', 'unit', 'description', 'status']},
      {id: 'accounting', label: 'Accounts and tax', fields: ['income', 'expense', 'salesTax', 'purchaseTax']},
      {id: 'stock', label: 'Stock and valuation', fields: ['tracked', 'batchPolicy', 'batchMethod', 'costingPolicy', 'reorder', 'leadTime']},
      {id: 'pricing', label: 'Pricing', fields: ['salePrice', 'purchasePrice']},
    ],
    fields: {
      code: {label: 'Code', required: true, mandatory: true},
      barcode: {label: 'Barcode'},
      name: {label: 'Name', required: true, mandatory: true},
      group: {label: 'Group'},
      unit: {label: 'Unit', required: true, mandatory: true},
      description: {label: 'Description'},
      income: {label: 'Income head'},
      expense: {label: 'Expense head'},
      salesTax: {label: 'Sales tax default'},
      purchaseTax: {label: 'Purchase tax default'},
      tracked: {label: 'Stock'},
      batchPolicy: {label: 'Batch tracking'},
      batchMethod: {label: 'Batch issue method'},
      costingPolicy: {label: 'Costing policy'},
      reorder: {label: 'Reorder point'},
      leadTime: {label: 'Lead time'},
      salePrice: {label: 'Sale price'},
      purchasePrice: {label: 'Purchase price'},
      status: {label: 'Status'},
    },
  },
  'Cash / bank sub-account': {
    version: 1,
    sections: [
      {id: 'identity', label: 'Identity', fields: ['code', 'name', 'control', 'kind', 'status']},
      {id: 'bank', label: 'Banking', fields: ['bank', 'branch', 'reference']},
      {id: 'balance', label: 'Balance and notes', fields: ['opening', 'notes']},
    ],
    fields: {
      code: {label: 'Sub-account no.', required: true, mandatory: true},
      name: {label: 'Name', required: true, mandatory: true},
      control: {label: 'Control head', required: true, mandatory: true},
      kind: {label: 'Kind', required: true, mandatory: true},
      bank: {label: 'Bank name'},
      branch: {label: 'Branch'},
      reference: {label: 'Account / IBAN / till'},
      opening: {label: 'Opening balance'},
      status: {label: 'Status'},
      notes: {label: 'Notes'},
    },
  },
  'Asset': {
    version: 1,
    sections: [
      {id: 'identity', label: 'Identity', fields: ['code', 'name', 'serial', 'category', 'location', 'custodian', 'condition']},
      {id: 'acquisition', label: 'Acquisition', fields: ['supplier', 'invoiceRef', 'date', 'inService', 'cost', 'openingAccum', 'settleAccount', 'settleParty']},
      {id: 'depreciation', label: 'Depreciation', fields: ['life', 'method', 'rate', 'residual']},
      {id: 'notes', label: 'Notes', fields: ['notes']},
    ],
    fields: {
      code: {label: 'Code', required: true, mandatory: true},
      name: {label: 'Name', required: true, mandatory: true},
      serial: {label: 'Serial/tag'},
      supplier: {label: 'Supplier'},
      invoiceRef: {label: 'Purchase document'},
      category: {label: 'Category', required: true, mandatory: true},
      location: {label: 'Location', required: true, mandatory: true},
      custodian: {label: 'Custodian'},
      date: {label: 'Acquisition date', required: true, mandatory: true},
      inService: {label: 'In service', required: true, mandatory: true},
      life: {label: 'Useful life'},
      method: {label: 'Method'},
      rate: {label: 'Rate'},
      residual: {label: 'Residual'},
      cost: {label: 'Cost'},
      openingAccum: {label: 'Opening accumulated depreciation'},
      condition: {label: 'Condition'},
      settleAccount: {label: 'Settlement account'},
      settleParty: {label: 'Settlement party'},
      notes: {label: 'Notes'},
    },
  },
  'Project': {
    version: 1,
    sections: [
      {id: 'identity', label: 'Project', fields: ['code', 'name', 'manager', 'status']},
      {id: 'dates', label: 'Dates and budget', fields: ['start', 'end', 'budget']},
      {id: 'notes', label: 'Description', fields: ['description']},
    ],
    fields: {
      code: {label: 'Code', required: true, mandatory: true},
      name: {label: 'Name', required: true, mandatory: true},
      manager: {label: 'Manager'},
      status: {label: 'State', required: true, mandatory: true},
      start: {label: 'Start date'},
      end: {label: 'End date'},
      budget: {label: 'Budget'},
      description: {label: 'Description'},
    },
  },
  'Employee': {
    version: 1,
    sections: [
      {id: 'identity', label: 'Identity', fields: ['code', 'name', 'department', 'position', 'manager', 'status']},
      {id: 'employment', label: 'Employment', fields: ['join', 'separation', 'structure', 'salary']},
      {id: 'contact', label: 'Contact and banking', fields: ['email', 'phone', 'address', 'bank', 'taxId']},
      {id: 'notes', label: 'Notes', fields: ['notes']},
    ],
    fields: {
      code: {label: 'Employee code', required: true, mandatory: true},
      name: {label: 'Name', required: true, mandatory: true},
      department: {label: 'Department', required: true, mandatory: true},
      position: {label: 'Position', required: true, mandatory: true},
      manager: {label: 'Manager'},
      join: {label: 'Join date', required: true, mandatory: true},
      separation: {label: 'Separation date'},
      status: {label: 'Status'},
      email: {label: 'Email'},
      phone: {label: 'Phone'},
      address: {label: 'Address'},
      bank: {label: 'Bank'},
      taxId: {label: 'Tax identity'},
      structure: {label: 'Pay structure'},
      salary: {label: 'Salary'},
      notes: {label: 'Notes'},
    },
  },
  'Tax rule': {
    version: 1,
    sections: [
      {id: 'identity', label: 'Rule', fields: ['code', 'name', 'kind', 'rate', 'status']},
      {id: 'scope', label: 'Scope and dates', fields: ['scopeType', 'from', 'to', 'override']},
      {id: 'notes', label: 'Description', fields: ['description']},
    ],
    fields: {
      code: {label: 'Rule no.', required: true, mandatory: true},
      name: {label: 'Name', required: true, mandatory: true},
      kind: {label: 'Nature', required: true, mandatory: true},
      rate: {label: 'Rate', required: true, mandatory: true},
      scopeType: {label: 'Applies to'},
      from: {label: 'Effective from', required: true, mandatory: true},
      to: {label: 'Effective to'},
      status: {label: 'Status'},
      override: {label: 'Override on a line'},
      description: {label: 'Description'},
    },
  },
  'POS profile': {
    version: 1,
    sections: [
      {id: 'identity', label: 'Profile', fields: ['code', 'name', 'warehouse', 'location', 'defaultCustomer']},
      {id: 'limits', label: 'Limits and sessions', fields: ['discountMax', 'returnMax', 'allowReturns', 'allowPriceOverride', 'requireReturnApproval', 'requireTill', 'allowHold']},
      {id: 'receipt', label: 'Receipt', fields: ['receiptHeader', 'receiptFooter']},
    ],
    fields: {
      code: {label: 'Code', required: true, mandatory: true},
      name: {label: 'Name', required: true, mandatory: true},
      warehouse: {label: 'Warehouse', required: true, mandatory: true},
      location: {label: 'Location'},
      users: {label: 'Authorized operators'},
      defaultCustomer: {label: 'Default customer'},
      discountMax: {label: 'Discount limit'},
      returnMax: {label: 'Refund limit'},
      allowReturns: {label: 'Returns'},
      allowPriceOverride: {label: 'Price override'},
      requireReturnApproval: {label: 'Return approval'},
      requireTill: {label: 'Cash session'},
      allowHold: {label: 'Hold / resume'},
      receiptHeader: {label: 'Receipt header'},
      receiptFooter: {label: 'Receipt footer'},
    },
  },
  'Payment method': {
    version: 1,
    sections: [{id: 'method', label: 'Payment method', fields: ['name', 'type', 'accountCode', 'change']}],
    fields: {
      name: {label: 'Name', required: true, mandatory: true},
      type: {label: 'Type', required: true, mandatory: true},
      accountCode: {label: 'Cash & bank sub-account', required: true, mandatory: true},
      change: {label: 'Change allowed'},
    },
  },
  'Discount rule': {
    version: 1,
    sections: [
      {id: 'rule', label: 'Discount', fields: ['code', 'name', 'type', 'value', 'maxValue', 'scope', 'scopeValue']},
      {id: 'dates', label: 'Dates and authority', fields: ['from', 'to', 'requiresApproval', 'active']},
    ],
    fields: {
      code: {label: 'Code', required: true, mandatory: true},
      name: {label: 'Name', required: true, mandatory: true},
      type: {label: 'Type', required: true, mandatory: true},
      value: {label: 'Value', required: true, mandatory: true},
      maxValue: {label: 'Maximum per line'},
      scope: {label: 'Scope'},
      scopeValue: {label: 'Group / item'},
      from: {label: 'From'},
      to: {label: 'To'},
      requiresApproval: {label: 'Authorization'},
      active: {label: 'Status'},
    },
  },
  'Employment contract': {
    version: 1,
    sections: [
      {id: 'contract', label: 'Contract', fields: ['id', 'employee', 'version', 'start', 'end', 'status']},
      {id: 'terms', label: 'Terms', fields: ['structure', 'salary', 'frequency', 'probation', 'notice', 'leaveEntitlement', 'description']},
    ],
    fields: {
      id: {label: 'Contract number', required: true, mandatory: true},
      employee: {label: 'Employee', required: true, mandatory: true},
      version: {label: 'Version'},
      start: {label: 'Start date', required: true, mandatory: true},
      end: {label: 'End date', required: true, mandatory: true},
      structure: {label: 'Pay structure'},
      salary: {label: 'Salary package', required: true, mandatory: true},
      frequency: {label: 'Frequency'},
      probation: {label: 'Probation'},
      notice: {label: 'Notice period'},
      leaveEntitlement: {label: 'Annual leave days'},
      description: {label: 'Description'},
      status: {label: 'Status'},
    },
  },
  'Leave request': {
    version: 1,
    sections: [{id: 'leave', label: 'Leave request', fields: ['id', 'employee', 'type', 'from', 'to', 'reason', 'notes']}],
    fields: {
      id: {label: 'Request number', required: true, mandatory: true},
      employee: {label: 'Employee', required: true, mandatory: true},
      type: {label: 'Leave type', required: true, mandatory: true},
      from: {label: 'From', required: true, mandatory: true},
      to: {label: 'To', required: true, mandatory: true},
      reason: {label: 'Reason'},
      notes: {label: 'Notes'},
      status: {label: 'Status'},
    },
  },
  'WIP cost': {
    version: 1,
    sections: [{id: 'cost', label: 'Cost entry', fields: ['project', 'date', 'description', 'classification', 'amount']}],
    fields: {
      project: {label: 'Cost object', required: true, mandatory: true},
      date: {label: 'Date', required: true, mandatory: true},
      description: {label: 'Description', required: true},
      classification: {label: 'Classification'},
      amount: {label: 'Eligible amount', required: true, mandatory: true},
    },
  },
  'WIP release': {
    version: 1,
    sections: [{id: 'release', label: 'Release', fields: ['project', 'date', 'amount', 'destination', 'reference', 'reason']}],
    fields: {
      project: {label: 'Cost object', required: true, mandatory: true},
      date: {label: 'Date', required: true, mandatory: true},
      amount: {label: 'Amount', required: true, mandatory: true},
      destination: {label: 'Destination'},
      reference: {label: 'Reference', required: true},
      reason: {label: 'Reason', required: true},
    },
  },
  'Tax authority': {
    version: 1,
    sections: [{id: 'authority', label: 'Tax authority', fields: ['name', 'registration', 'frequency', 'status']}],
    fields: {
      name: {label: 'Authority', required: true, mandatory: true},
      registration: {label: 'Registration'},
      frequency: {label: 'Frequency'},
      status: {label: 'State'},
    },
  },
  'Account group': {
    version: 1,
    sections: [{id: 'group', label: 'Account group', fields: ['code', 'name', 'class', 'description']}],
    fields: {
      code: {label: 'Code', required: true, mandatory: true},
      name: {label: 'Name', required: true, mandatory: true},
      class: {label: 'Class', required: true, mandatory: true},
      description: {label: 'Description'},
    },
  },
  'Payroll run': {
    version: 1,
    sections: [{id: 'run', label: 'Payroll run', fields: ['id', 'period', 'date', 'bankAccount', 'notes']}],
    fields: {
      id: {label: 'Run number', required: true, mandatory: true},
      period: {label: 'Period', required: true, mandatory: true},
      date: {label: 'Pay date', required: true, mandatory: true},
      bankAccount: {label: 'Pay from'},
      notes: {label: 'Notes'},
    },
  },
  'Attendance': {
    version: 1,
    sections: [{id: 'attendance', label: 'Attendance', fields: ['employee', 'date', 'status', 'hours', 'overtime', 'source', 'notes']}],
    fields: {
      employee: {label: 'Employee', required: true, mandatory: true},
      date: {label: 'Date', required: true, mandatory: true},
      status: {label: 'Status'},
      hours: {label: 'Hours'},
      overtime: {label: 'Overtime'},
      source: {label: 'Source'},
      notes: {label: 'Notes'},
    },
  },
  'Commission': {
    version: 1,
    sections: [{id: 'commission', label: 'Commission', fields: ['employee', 'plan', 'period', 'date', 'base', 'amount', 'source', 'notes']}],
    fields: {
      employee: {label: 'Employee'},
      plan: {label: 'Plan', required: true, mandatory: true},
      period: {label: 'Period', required: true, mandatory: true},
      date: {label: 'Date', required: true, mandatory: true},
      base: {label: 'Base'},
      amount: {label: 'Amount', required: true, mandatory: true},
      source: {label: 'Source'},
      notes: {label: 'Notes'},
    },
  },
  'Bill of material': {
    version: 1,
    sections: [{id: 'bom', label: 'Bill of material', fields: ['code', 'item', 'outputQty']}],
    fields: {
      code: {label: 'Code', required: true, mandatory: true},
      item: {label: 'Finished item', required: true, mandatory: true},
      outputQty: {label: 'Output quantity', required: true, mandatory: true},
    },
  },
  'Work order': {
    version: 1,
    sections: [{id: 'order', label: 'Work order', fields: ['item', 'bom', 'qty', 'due', 'warehouse']}],
    fields: {
      item: {label: 'Item', required: true, mandatory: true},
      bom: {label: 'Bill of material', required: true, mandatory: true},
      qty: {label: 'Quantity', required: true, mandatory: true},
      due: {label: 'Due date', required: true, mandatory: true},
      warehouse: {label: 'Warehouse'},
    },
  },
  'Tax entry': {
    version: 1,
    sections: [{id: 'entry', label: 'Tax entry', fields: ['entryType', 'date', 'reason']}],
    fields: {
      entryType: {label: 'Entry type', required: true, mandatory: true},
      date: {label: 'Entry date', required: true, mandatory: true},
      reason: {label: 'Reason', required: true, mandatory: true},
    },
  },
  'Advance': {
    version: 1,
    sections: [{id: 'advance', label: 'Advance', fields: ['party', 'direction', 'date', 'amount', 'method', 'account', 'notes']}],
    fields: {
      party: {label: 'Party', required: true, mandatory: true},
      direction: {label: 'Direction'},
      date: {label: 'Date', required: true, mandatory: true},
      amount: {label: 'Amount', required: true, mandatory: true},
      method: {label: 'Method'},
      account: {label: 'Cash / bank sub-account'},
      notes: {label: 'Notes'},
    },
  },
  'Chart account': {
    version: 1,
    sections: [{id: 'account', label: 'Chart account', fields: ['code', 'name', 'type', 'group', 'control', 'subtype', 'description', 'status']}],
    fields: {
      code: {label: 'Code', required: true, mandatory: true},
      name: {label: 'Name', required: true, mandatory: true},
      type: {label: 'Accounting head', required: true, mandatory: true},
      group: {label: 'Accounting group'},
      control: {label: 'Control'},
      subtype: {label: 'Subtype'},
      description: {label: 'Description'},
      status: {label: 'State'},
    },
  },
  'Warehouse': {
    version: 1,
    sections: [{id: 'warehouse', label: 'Warehouse', fields: ['code', 'name', 'location', 'address', 'custodian', 'bins', 'active']}],
    fields: {
      code: {label: 'Code', required: true, mandatory: true},
      name: {label: 'Name', required: true, mandatory: true},
      location: {label: 'Location'},
      address: {label: 'Address'},
      custodian: {label: 'Custodian'},
      bins: {label: 'Bins'},
      active: {label: 'State'},
    },
  },
  'Batch': {
    version: 1,
    sections: [{id: 'batch', label: 'Batch controls', fields: ['expiry', 'status', 'notes']}],
    fields: {
      expiry: {label: 'Expiry date'},
      status: {label: 'Status'},
      notes: {label: 'Notes'},
    },
  },
  'Sales order': {
    version: 1,
    sections: [
      {id: 'document', label: 'Document', fields: ['party', 'date', 'due', 'warehouse', 'reference']},
      {id: 'notes', label: 'Description', fields: ['description']},
    ],
    fields: {
      party: {label: 'Customer', required: true, mandatory: true},
      date: {label: 'Date', required: true, mandatory: true},
      due: {label: 'Due date'},
      validUntil: {label: 'Valid until'},
      warehouse: {label: 'Warehouse'},
      reference: {label: 'Reference'},
      description: {label: 'Description'},
    },
  },
  'Purchase order': {
    version: 1,
    sections: [
      {id: 'document', label: 'Document', fields: ['party', 'date', 'due', 'warehouse', 'reference']},
      {id: 'notes', label: 'Description', fields: ['description']},
    ],
    fields: {
      party: {label: 'Supplier', required: true, mandatory: true},
      date: {label: 'Date', required: true, mandatory: true},
      due: {label: 'Due date'},
      validUntil: {label: 'Valid until'},
      warehouse: {label: 'Warehouse'},
      reference: {label: 'Reference'},
      description: {label: 'Description'},
    },
  },
  'Sales invoice': {
    version: 1,
    sections: [
      {id: 'header', label: 'Document', fields: ['party', 'date', 'due', 'terms', 'reference', 'location']},
      {id: 'commission', label: 'Commission', fields: ['commissionPlan', 'commissionEmployee']},
      {id: 'lines', label: 'Lines', fields: []},
      {id: 'notes', label: 'Notes', fields: ['description']},
    ],
    fields: {
      party: {label: 'Customer', required: true, mandatory: true},
      date: {label: 'Date', required: true, mandatory: true},
      due: {label: 'Due date'},
      terms: {label: 'Terms'},
      reference: {label: 'Customer reference'},
      location: {label: 'Location'},
      commissionPlan: {label: 'Sales commission plan'},
      commissionEmployee: {label: 'Commission owner'},
      description: {label: 'Description'},
    },
  },
  'Purchase bill': {
    version: 1,
    sections: [
      {id: 'header', label: 'Document', fields: ['party', 'date', 'due', 'terms', 'reference', 'location']},
      {id: 'lines', label: 'Lines', fields: []},
      {id: 'notes', label: 'Notes', fields: ['description']},
    ],
    fields: {
      party: {label: 'Supplier', required: true, mandatory: true},
      date: {label: 'Date', required: true, mandatory: true},
      due: {label: 'Due date'},
      terms: {label: 'Terms'},
      reference: {label: 'Supplier invoice no'},
      location: {label: 'Location'},
      description: {label: 'Description'},
    },
  },
  'Receipt / payment': {
    version: 1,
    sections: [
      {id: 'header', label: 'Payment', fields: ['direction', 'party', 'date', 'notes']},
      {id: 'lines', label: 'Settlements', fields: []},
    ],
    fields: {
      direction: {label: 'Type', required: true, mandatory: true},
      party: {label: 'Party', required: true, mandatory: true},
      date: {label: 'Date', required: true, mandatory: true},
      notes: {label: 'Notes'},
    },
  },
  'Sales return': {
    version: 1,
    sections: [
      {id: 'return', label: 'Return', fields: ['invoice', 'date', 'reason', 'notes']},
    ],
    fields: {
      invoice: {label: 'Original invoice', required: true, mandatory: true},
      date: {label: 'Return date', required: true, mandatory: true},
      reason: {label: 'Reason', required: true, mandatory: true},
      notes: {label: 'Notes'},
    },
  },
  'Purchase return': {
    version: 1,
    sections: [
      {id: 'return', label: 'Return', fields: ['invoice', 'date', 'reason', 'notes']},
    ],
    fields: {
      invoice: {label: 'Original bill', required: true, mandatory: true},
      date: {label: 'Return date', required: true, mandatory: true},
      reason: {label: 'Reason', required: true, mandatory: true},
      notes: {label: 'Notes'},
    },
  },
  'Journal entry': {
    version: 1,
    sections: [
      {id: 'entry', label: 'Entry', fields: ['date', 'time', 'reference', 'entrySubtype', 'location', 'narrative']},
      {id: 'more', label: 'More info', fields: ['externalRef']},
      {id: 'lines', label: 'Lines', fields: []},
    ],
    fields: {
      date: {label: 'Posting date', required: true, mandatory: true},
      time: {label: 'Posting time', required: true, mandatory: true},
      reference: {label: 'Voucher number', mandatory: true},
      entrySubtype: {label: 'Entry subtype', mandatory: true},
      location: {label: 'Location', mandatory: true},
      narrative: {label: 'Narration', required: true, mandatory: true},
      externalRef: {label: 'External reference'},
    },
  },
};

const defaults = () => Object.fromEntries(Object.entries(FORM_DEFINITIONS).map(([form, def]) => [form, {
  version: 1,
  fields: Object.fromEntries(Object.entries(def.fields).map(([key, field]) => [key, {
    visible: true, order: 0, required: Boolean(field.required), readOnly: false,
    defaultValue: '', conditionField: '', conditionValue: '', permission: '',
  }])),
  history: [{at: '2026-11-30', action: 'Defaults', version: 1, by: 'A. Rehman'}],
}]));

export const FORM_LAYOUTS = defaults();
registerObject(FORM_LAYOUTS, 'form-layouts');
export const FORM_LAYOUT_HISTORY = [];
registerArray(FORM_LAYOUT_HISTORY, 'form-layout-history');

export function layoutFor(form) {
  if (!FORM_LAYOUTS[form]) FORM_LAYOUTS[form] = defaults()[form] || {version: 1, fields: {}, history: []};
  return FORM_LAYOUTS[form];
}

export function fieldDefinition(form, key) {
  return FORM_DEFINITIONS[form]?.fields[key] || null;
}

export function setFormField(form, key, patch = {}, {actor = 'A. Rehman', at = '2026-12-03', bumpVersion = true} = {}) {
  const layout = layoutFor(form);
  const definition = fieldDefinition(form, key);
  if (!definition) return {ok: false, reason: 'Standard field not found.'};
  const current = layout.fields[key] || {visible: true, order: 0, required: false, readOnly: false, defaultValue: ''};
  if (definition.mandatory && patch.visible === false) return {ok: false, reason: `${definition.label} is mandatory and cannot be hidden.`};
  if (definition.mandatory && patch.required === false) return {ok: false, reason: `${definition.label} is mandatory and cannot be made optional.`};
  const next = {...current, ...patch};
  if (definition.mandatory) { next.visible = true; next.required = true; }
  layout.fields[key] = next;
  if (bumpVersion) {
    layout.version = Number(layout.version || 1) + 1;
    layout.history = [...(layout.history || []), {at, action: 'Field layout changed', by: actor, version: layout.version, field: key}];
    FORM_LAYOUT_HISTORY.push({at, form, key, patch, version: layout.version, actor});
  }
  return {ok: true, layout, definition};
}

export function resetFormLayout(form, {actor = 'A. Rehman', at = '2026-12-03'} = {}) {
  if (!FORM_DEFINITIONS[form]) return {ok: false, reason: 'Form not found.'};
  FORM_LAYOUTS[form] = defaults()[form];
  FORM_LAYOUTS[form].version = 1;
  FORM_LAYOUTS[form].history = [{at, action: 'Restored defaults', by: actor, version: 1}];
  FORM_LAYOUT_HISTORY.push({at, form, key: '*', patch: {reset: true}, version: 1, actor});
  return {ok: true, layout: FORM_LAYOUTS[form]};
}

export function orderedStandardFields(form, sectionId = '') {
  const def = FORM_DEFINITIONS[form];
  const layout = layoutFor(form);
  if (!def) return [];
  const sections = sectionId ? def.sections.filter((s) => s.id === sectionId) : def.sections;
  return sections.flatMap((section) => section.fields
    .filter((key) => layout.fields[key]?.visible !== false)
    .map((key) => ({key, section, definition: def.fields[key], layout: layout.fields[key]}))
    .sort((a, b) => Number(a.layout.order || 0) - Number(b.layout.order || 0)));
}

export function applyFormLayout(root, form) {
  const layout = layoutFor(form);
  const scope = root.querySelector(`[data-form-def="${form}"]`) || root;
  if (!scope) return;
  for (const label of scope.querySelectorAll('label')) {
    const control = label.querySelector('[name]');
    if (!control || control.name.startsWith('custom_')) continue;
    const state = layout.fields[control.name];
    if (!state) continue;
    const definition = fieldDefinition(form, control.name);
    if (definition?.mandatory) {
      label.hidden = false;
      control.required = true;
      continue;
    }
    if (state.visible === false) { label.hidden = true; continue; }
    label.hidden = false;
    if (state.order) label.style.order = String(state.order);
    if (state.readOnly) {
      control.readOnly = true;
      if (control.tagName === 'SELECT') control.disabled = true;
      label.classList.add('is-readonly');
    }
    if (state.required) control.required = true;
    if (state.defaultValue !== '' && (control.value === '' || control.value === undefined)) control.value = state.defaultValue;
    if (state.permission && typeof globalThis.__SAVEN_CAN_FIELD__ === 'function' && !globalThis.__SAVEN_CAN_FIELD__(state.permission)) label.hidden = true;
  }
  const conditionals = [];
  for (const [key, state] of Object.entries(layout.fields)) {
    if (!state.conditionField) continue;
    const target = scope.querySelector(`[name="${CSS.escape(key)}"]`)?.closest('label');
    const source = scope.querySelector(`[name="${CSS.escape(state.conditionField)}"]`);
    if (!target || !source) continue;
    const apply = () => {
      const current = String(source.value || '');
      const wanted = String(state.conditionValue || '').split(',').map((x) => x.trim()).filter(Boolean);
      target.hidden = wanted.length ? !wanted.includes(current) : !current;
    };
    source.addEventListener('change', apply);
    source.addEventListener('input', apply);
    apply();
    conditionals.push(apply);
  }
  return conditionals;
}

export function formDefinitionSummary(form) {
  const layout = layoutFor(form);
  const definition = FORM_DEFINITIONS[form];
  return {
    form, version: layout.version,
    total: Object.keys(definition?.fields || {}).length,
    visible: Object.entries(layout.fields).filter(([, state]) => state.visible !== false).length,
    hidden: Object.entries(layout.fields).filter(([, state]) => state.visible === false).length,
    conditional: Object.values(layout.fields).filter((state) => state.conditionField).length,
    lastChange: layout.history?.at(-1)?.at || '—',
  };
}
