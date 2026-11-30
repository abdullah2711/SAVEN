// Shared item-account defaults. Movements and posted documents snapshot the
// selected account so later item/settings changes cannot rewrite history.
export const ITEM_ACCOUNT_RULES = [
  {event: 'inventory', group: '', account: '103001'},
  {event: 'cogs', group: '', account: '501001'},
  {event: 'income', group: '', account: '402001'},
  {event: 'expense', group: '', account: '502001'},
  {event: 'clearing', group: '', account: '204001'},
];

export function itemAccountFor(event, item) {
  const rules = ITEM_ACCOUNT_RULES.filter((r) => r.event === event && (!r.group || r.group === (item ? item.group : '')));
  const specific = rules.find((r) => r.group);
  return (specific || rules[0] || {}).account || '';
}
