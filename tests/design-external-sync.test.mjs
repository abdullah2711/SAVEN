// Synthetic external integration journeys: allow-listed mapping, append-only runs,
// exceptions, retry/resolution and bank matching. No network call is made.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXTERNAL_MAPPINGS, EXTERNAL_SOURCE_FIELDS, EXTERNAL_TARGETS, EXTERNAL_RUNS,
  EXTERNAL_EXCEPTIONS, EXTERNAL_CUSTOMERS, externalPreview, externalSummary,
  runExternalSync, saveExternalMapping, resolveExternalException, retryExternalException,
} from '../docs/design/save/ui/integrations-store.js';

test('external sync mapping is allow-listed and every run is retained', async (t) => {
  await t.test('a non-allow-listed target is rejected', () => {
    const rows = EXTERNAL_MAPPINGS.SHOPIFY.map((m) => ({...m}));
    rows[1].target = 'account.103001';
    assert.throws(() => saveExternalMapping('SHOPIFY', rows, 'Tester'), /allow-listed/);
  });

  await t.test('a valid mapping is retained without an external call', () => {
    const rows = EXTERNAL_MAPPINGS.SHOPIFY.map((m) => ({...m, transform: m.transform || 'trim'}));
    const saved = saveExternalMapping('SHOPIFY', rows, 'Tester');
    assert.equal(saved.length, EXTERNAL_SOURCE_FIELDS.SHOPIFY.length);
    assert.ok(saved.every((row) => EXTERNAL_TARGETS.SHOPIFY.includes(row.target) || row.target.startsWith('party.')));
  });

  await t.test('customer sync creates valid staging records and retains invalid ones as exceptions', () => {
    const beforeRuns = EXTERNAL_RUNS.length;
    const beforeCustomers = EXTERNAL_CUSTOMERS.length;
    const run = runExternalSync('SHOPIFY', 'Tester');
    assert.equal(run.received, 4);
    assert.equal(run.succeeded, 2);
    assert.equal(run.exceptions, 2);
    assert.match(run.detail, /No external network call/i);
    assert.equal(EXTERNAL_RUNS.length, beforeRuns + 1);
    assert.ok(EXTERNAL_CUSTOMERS.length > beforeCustomers);
    const sameRun = EXTERNAL_EXCEPTIONS.filter((x) => x.runId === run.id);
    assert.equal(sameRun.length, 2);
    assert.ok(sameRun.every((x) => ['Customer name is required.', 'Customer email is required for this mapping.'].includes(x.reason)));
  });

  await t.test('resolution requires a note and retry keeps the original exception', () => {
    const open = EXTERNAL_EXCEPTIONS.find((x) => x.status === 'open' && x.source === 'SHOPIFY');
    assert.ok(open);
    assert.throws(() => resolveExternalException(open.id, '   ', 'Tester'), /resolution note/i);
    const resolved = resolveExternalException(open.id, 'Source corrected by the customer team', 'Tester');
    assert.equal(resolved.status, 'resolved');
    assert.match(resolved.resolution, /Source corrected/);
    const seeded = EXTERNAL_EXCEPTIONS.find((x) => x.sourceId === 'STMT-OLD-09');
    const before = {reason: seeded.reason, status: seeded.status};
    const outcome = retryExternalException(seeded.id, 'Tester');
    assert.equal(outcome.result, 'exception');
    assert.equal(seeded.reason, before.reason);
    assert.equal(seeded.status, before.status);
  });

  await t.test('bank sync matches exact references and leaves unmatched value visible', () => {
    const preview = externalPreview('BANK');
    assert.equal(preview.records.length, 3);
    const run = runExternalSync('BANK', 'Tester');
    assert.equal(run.received, 3);
    assert.equal(run.succeeded, 2);
    assert.equal(run.exceptions, 1);
    const summary = externalSummary();
    assert.ok(summary.matched >= 2);
    assert.ok(summary.open >= 1);
    assert.ok(EXTERNAL_EXCEPTIONS.some((x) => x.sourceId === 'STMT-003' && /No SAVEN receipt or payment/i.test(x.reason)));
  });
});
