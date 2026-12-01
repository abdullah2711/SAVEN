// Production cost treatment: the selected source account is credited, not WIP
// automatically, and the posting remains balanced.
import test from 'node:test';
import assert from 'node:assert/strict';
import {productionPostingLines} from '../docs/design/save/ui/manufacturing.js';

test('newly incurred and previously recorded costs credit their selected source accounts', () => {
  const lines = productionPostingLines({
    outputAccount: '103001', materialAccount: '103003', total: 150, material: 100,
    costs: [
      {account: '205001', amount: 30, treatment: 'incur'},
      {account: '502001', amount: 20, treatment: 'recorded', source: 'EXP-2026-001'},
    ],
  });
  assert.equal(lines.filter((l) => l.account === '103002').length, 0, 'WIP must not be credited automatically');
  assert.ok(lines.some((l) => l.account === '205001' && l.credit === 30));
  assert.ok(lines.some((l) => l.account === '502001' && l.credit === 20));
  const debit = lines.reduce((n, l) => n + Number(l.debit || 0), 0);
  const credit = lines.reduce((n, l) => n + Number(l.credit || 0), 0);
  assert.equal(debit, 150);
  assert.equal(credit, 150);
});

test('already accumulated WIP is credited only when explicitly selected', () => {
  const lines = productionPostingLines({
    outputAccount: '103001', materialAccount: '103003', total: 100, material: 80,
    costs: [{account: '103002', amount: 20, treatment: 'wip'}],
  });
  assert.ok(lines.some((l) => l.account === '103002' && l.credit === 20));
  assert.equal(lines.reduce((n, l) => n + Number(l.debit || 0), 0), lines.reduce((n, l) => n + Number(l.credit || 0), 0));
});

test('material inputs from different inventory accounts retain their own credits', () => {
  const lines = productionPostingLines({
    outputAccount: '103001', total: 170, material: 150,
    materials: [{account: '103003', amount: 100}, {account: '103005', amount: 50}],
    costs: [{account: '205001', amount: 20, treatment: 'incur'}],
  });
  assert.ok(lines.some((l) => l.account === '103003' && l.credit === 100));
  assert.ok(lines.some((l) => l.account === '103005' && l.credit === 50));
  assert.equal(lines.filter((l) => l.account === '103003').length, 1);
  assert.equal(lines.reduce((n, l) => n + Number(l.debit || 0), 0), lines.reduce((n, l) => n + Number(l.credit || 0), 0));
});
