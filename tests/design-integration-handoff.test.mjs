// Frontend-transition handoff contract. It distinguishes reference surfaces from
// actually connected product routes and preserves the mandatory production regressions.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const inventory = JSON.parse(readFileSync(new URL('../docs/design/integration/frontend-interface-inventory.json', import.meta.url), 'utf8'));
const regressions = JSON.parse(readFileSync(new URL('../docs/design/integration/production-engine-regressions-2026-12-06.json', import.meta.url), 'utf8'));

test('integration inventory counts reference surfaces honestly and defines the smallest real slice', () => {
  assert.equal(inventory.summary.pages, 232);
  assert.equal(inventory.summary.built, 173);
  assert.equal(inventory.summary.connectedPages, 0);
  assert.equal(inventory.summary.endpoints, 16);
  assert.equal(inventory.summary.apiClientReady, true);
  assert.equal(inventory.client.noFixtureFallback, true);
  assert.equal(inventory.client.connected, false);
  assert.equal(inventory.firstSlice.length, 5);
  assert.deepEqual(inventory.firstSlice.map((step) => step.id), ['auth.login', 'auth.session', 'masters.read', 'journal.prepare/post', 'ledger/trial']);
  assert.ok(inventory.contractGaps.length >= 4);
  assert.equal(inventory.endpoints.some((endpoint) => endpoint.status === 'connected'), false);
});

test('eight mandatory production-engine regressions are retained separately from fixture evidence', () => {
  assert.equal(regressions.status, 'MANDATORY_PRODUCTION_ENGINE_REGRESSIONS');
  assert.equal(regressions.findings.length, 8);
  assert.equal(new Set(regressions.findings.map((finding) => finding.id)).size, 8);
  for (const finding of regressions.findings) {
    assert.ok(finding.expected && finding.owner && finding.requiredTests.length, `${finding.id} lacks expected/owner/tests`);
  }
  const pos = regressions.findings.find((finding) => finding.id === 'ENG-POS-01');
  assert.equal(pos.fixtureReproduced, true);
  assert.match(pos.fixtureActual, /zero stock movements\/COGS/i);
  const transfer = regressions.findings.find((finding) => finding.id === 'ENG-INV-01');
  assert.equal(transfer.fixtureReproduced, true);
});
