import test from 'node:test';
import assert from 'node:assert/strict';
import {createApiClient, ApiError, ApiNotConfiguredError} from '../docs/design/save/ui/api-client.js';

const response = (body, {status = 200, headers = {}} = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: {get: (name) => headers[String(name).toLowerCase()] || (String(name).toLowerCase() === 'content-type' ? 'application/json' : '')},
  json: async () => body,
  text: async () => JSON.stringify(body),
});

test('API client refuses an unconfigured build instead of falling back to fixtures', () => {
  assert.throws(() => createApiClient({baseUrl: ''}), ApiNotConfiguredError);
});

test('API client keeps decimal strings exact and sends CSRF/idempotency/query contracts', async () => {
  const calls = [];
  let phase = 0;
  const client = createApiClient({
    baseUrl: 'https://app.example.test/',
    fetchImpl: async (url, options) => {
      calls.push({url, options});
      phase += 1;
      if (phase === 1) return response({csrf: 'csrf-token', realm: 'app'});
      if (phase === 2) return response({accounts: [{code: '1000', title: 'Cash'}]});
      return response({id: 'cmd-1', state: 'POSTED'});
    },
  });
  await client.login({email: 'owner@example.test', password: 'secret'});
  assert.equal(client.csrfToken(), 'csrf-token');
  const masters = await client.masters({tenant: 't1', company: 'co', branch: 'main'});
  assert.equal(masters.accounts[0].code, '1000');
  const posted = await client.postJournal({tenant: 't1', company: 'co', branch: 'main', date: '2026-11-20', narrative: 'Capital', lines: [{account: '1000', debit: '0.10', credit: '0'}, {account: '3000', debit: '0', credit: '0.10'}]}, {idempotencyKey: 'idem-1', correlationId: 'cor-1'});
  assert.equal(posted.state, 'POSTED');
  assert.match(calls[2].url, /tenant=t1/);
  assert.equal(calls[2].options.headers['X-CSRF-Token'], 'csrf-token');
  assert.equal(calls[2].options.headers['Idempotency-Key'], 'idem-1');
  assert.equal(calls[2].options.headers['X-Correlation-Id'], 'cor-1');
  assert.equal(JSON.parse(calls[2].options.body).lines[0].debit, '0.10');
  assert.equal(calls[0].options.credentials, 'include');
});

test('API client maps stale, denied and network failures to typed errors with no mutation fallback', async () => {
  const stale = createApiClient({baseUrl: 'https://app.example.test', fetchImpl: async () => response({error: {code: 'STALE_PREVIEW', message: 'Preview is stale'}}, {status: 409})});
  await assert.rejects(() => stale.postJournal({tenant: 't1', company: 'co', branch: 'main', date: '2026-11-20', narrative: 'Test', lines: []}), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 409);
    assert.equal(error.code, 'STALE_PREVIEW');
    assert.equal(error.stale, true);
    assert.equal(error.retryable, false);
    return true;
  });
  const denied = createApiClient({baseUrl: 'https://app.example.test', fetchImpl: async () => response({error: {code: 'RESOURCE_DENIED', message: 'Denied'}}, {status: 403})});
  await assert.rejects(() => denied.ledger({tenant: 't1', company: 'co', branch: 'main'}), (error) => error.status === 403 && error.code === 'RESOURCE_DENIED');
  const offline = createApiClient({baseUrl: 'https://app.example.test', fetchImpl: async () => { throw new Error('offline'); }});
  await assert.rejects(() => offline.session(), (error) => error instanceof ApiError && error.code === 'NETWORK_ERROR' && error.status === 0);
});
