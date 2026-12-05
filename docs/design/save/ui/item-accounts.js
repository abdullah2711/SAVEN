// Shared item/account relationships. Every stock movement snapshots the
// accounts that were effective when it was created; later configuration
// changes therefore cannot rewrite posted history.
import {accountSetting} from './settings-store.js';

export const ITEM_ACCOUNT_RULES = [
  {event: 'inventory', group: '', account: '103001'},
  {event: 'cogs', group: '', account: '501001'},
  {event: 'income', group: '', account: '402001'},
  {event: 'expense', group: '', account: '502001'},
  {event: 'clearing', group: '', account: '204001'},
  {event: 'wip', group: '', account: '103002'},
  {event: 'asset', group: '', account: '105001'},
];

export function itemAccountFor(event, item) {
  const rules = ITEM_ACCOUNT_RULES.filter((r) => r.event === event && (!r.group || r.group === (item ? item.group : '')));
  const specific = rules.find((r) => r.group);
  return (specific || rules[0] || {}).account || '';
}

// Exact historical source relationships. These are stable keys recorded on the
// movement, not free-text guesses. A movement without a recognised relationship
// is refused rather than silently posted to a convenient account.
export const MOVEMENT_RELATIONSHIPS = {
  'goods-receipt': {flow: 'receipt', destination: 'item:clearing'},
  'purchase-receipt': {flow: 'receipt', destination: 'item:clearing'},
  'opening-import': {flow: 'receipt', destination: 'item:clearing'},
  'delivery-note': {flow: 'issue', destination: 'item:cogs'},
  'sales-invoice': {flow: 'issue', destination: 'item:cogs'},
  'pos-sale': {flow: 'issue', destination: 'item:cogs'},
  'pos-return': {flow: 'receipt', destination: 'item:cogs'},
  'sales-return': {flow: 'receipt', destination: 'item:cogs'},
  'purchase-return': {flow: 'issue', destination: 'item:clearing'},
  'work-order-issue': {flow: 'issue', destination: 'setting:manufacturing.wipAccount'},
  'wip-cost-issue': {flow: 'issue', destination: 'setting:wip.controlAccount'},
  'wip-cost-reversal': {flow: 'receipt', destination: 'setting:wip.controlAccount'},
  'simple-production-input': {flow: 'issue', destination: 'production:linked-output'},
  'production-receipt': {flow: 'receipt', destination: 'item:inventory'},
  'production-output': {flow: 'receipt', destination: 'item:inventory'},
  'simple-production-output': {flow: 'receipt', destination: 'item:inventory'},
  'wip-release-output': {flow: 'receipt', destination: 'item:inventory'},
  'transfer-out': {flow: 'issue', destination: 'inventory:self'},
  'transfer-in': {flow: 'receipt', destination: 'inventory:self'},
  'stock-adjustment-in': {flow: 'receipt', destination: 'item:expense'},
  'stock-adjustment-out': {flow: 'issue', destination: 'item:expense'},
  'stock-count-in': {flow: 'receipt', destination: 'item:expense'},
  'stock-count-out': {flow: 'issue', destination: 'item:expense'},
  'stock-revaluation': {flow: 'valuation', destination: 'item:revaluation'},
  'asset-capitalisation': {flow: 'issue', destination: 'asset:category'},
  'expense-issue': {flow: 'issue', destination: 'item:expense'},
  'scrap': {flow: 'issue', destination: 'item:expense'},
  'subcontract-send': {flow: 'issue', destination: 'setting:manufacturing.wipAccount'},
  'subcontract-receipt': {flow: 'receipt', destination: 'item:inventory'},
};

// Historical fixture sources predate explicit sourceType. This mapping is an
// exact legacy migration table, applied once and retained on the movement.
export const LEGACY_SOURCE_TYPES = {
  'Goods receipt': 'goods-receipt',
  'Delivery note': 'delivery-note',
  'Sales invoice': 'sales-invoice',
  'POS sale': 'pos-sale',
  'POS return': 'pos-return',
  'Return': 'sales-return',
  'Work order issue': 'work-order-issue',
  'Simple production input': 'simple-production-input',
  'Production receipt': 'production-receipt',
  'Simple production': 'simple-production-output',
  'WIP release': 'wip-release-output',
  'Transfer': 'transfer-out',
  'Adjustment': 'stock-adjustment-in',
  'Revaluation': 'stock-revaluation',
  'Opening import': 'opening-import',
  'Subcontract receipt': 'subcontract-receipt',
};

export function movementSourceType(movement) {
  if (!movement) return '';
  if (movement.sourceType) return movement.sourceType;
  return LEGACY_SOURCE_TYPES[movement.source] || '';
}

export function movementRelationship(movement) {
  return MOVEMENT_RELATIONSHIPS[movementSourceType(movement)] || null;
}

export function inventoryAccountFor(movement, item) {
  return movement?.posting?.inventoryAccount || movement?.inventoryAccount || itemAccountFor('inventory', item) || '103001';
}

export function destinationAccountFor(movement, item) {
  if (movement?.receiptCreditAccount) return movement.receiptCreditAccount;
  if (movement?.posting?.destinationAccount) return movement.posting.destinationAccount;
  if (movement?.destinationAccount) return movement.destinationAccount;
  const relationship = movementRelationship(movement);
  if (!relationship) return '';
  const destination = relationship.destination;
  if (destination === 'item:cogs') return movement.cogsAccount || itemAccountFor('cogs', item) || '501001';
  if (destination === 'item:clearing') return movement.clearingAccount || itemAccountFor('clearing', item) || '204001';
  if (destination === 'item:expense') return movement.expenseAccount || itemAccountFor('expense', item) || '502001';
  if (destination === 'item:inventory') return inventoryAccountFor(movement, item);
  if (destination === 'item:revaluation') return movement.revaluationAccount || '503002';
  if (destination === 'setting:manufacturing.wipAccount') return movement.wipAccount || accountSetting('manufacturing', 'wipAccount', '103002');
  if (destination === 'setting:wip.controlAccount') return movement.wipAccount || accountSetting('wip', 'controlAccount', '103004');
  if (destination === 'asset:category') return movement.assetAccount || movement.destinationAccount || '';
  if (destination === 'inventory:self') return inventoryAccountFor(movement, item);
  return '';
}

export function assetAccountFor(movement, category) {
  if (movement?.posting?.assetAccount) return movement.posting.assetAccount;
  if (movement?.assetAccount) return movement.assetAccount;
  return category?.assetAccount || '';
}
