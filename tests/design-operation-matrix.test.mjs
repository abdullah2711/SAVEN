// Machine-readable operation/consumer matrix contract. The generated matrix is
// an inventory and gap detector; this test prevents silent schematic drift.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {COMMAND_BY_ID} from '../docs/design/save/ui/business-commands.js';

const matrix = JSON.parse(readFileSync(new URL('../docs/design/operations/core-operation-matrix.json', import.meta.url), 'utf8'));

test('operation matrix accounts for every canonical command, read, direct operation and mapped page', () => {
  const operations = matrix.operations.filter((operation) => operation.kind === 'command' || operation.kind === 'read');
  assert.deepEqual(operations.map((operation) => operation.id).sort(), Object.keys(COMMAND_BY_ID).sort());
  for (const operation of operations) {
    for (const key of ['inputSchema', 'outputSchema', 'authorization', 'effects', 'stateTransitions', 'dependencies', 'snapshots', 'correction', 'printExport', 'backend', 'consumerEvidence', 'testEvidence']) {
      assert.ok(operation[key] !== undefined && operation[key] !== null, `${operation.id} is missing ${key}`);
    }
    assert.equal(operation.status, 'canonical');
  }
  assert.equal(matrix.gaps.length, 0);
  const direct = matrix.operations.filter((operation) => operation.kind === 'ui-mutation');
  assert.ok(direct.length > 0);
  assert.equal(direct.every((operation) => operation.status === 'direct-covered'), true);
  assert.equal(matrix.pages.length, 232);
  assert.equal(matrix.counts.builtPages, 173);
  assert.equal(matrix.counts.pageReadSurfaces, 173);
  assert.equal(matrix.pages.filter((page) => page.kind === 'page-read').length, 173);
});
