// Typed frontend API boundary for the authoritative Core service.
// This client deliberately has no fixture fallback and performs no financial
// arithmetic. Decimal values remain strings until an explicitly authorized
// display formatter consumes them. The path shapes mirror the interim native
// REST reference; Rust/PostgreSQL contract agreement may adjust versioned paths.
export class ApiNotConfiguredError extends Error {
  constructor(message = 'The Core API base URL is not configured for this build.') {
    super(message);
    this.name = 'ApiNotConfiguredError';
    this.code = 'API_NOT_CONFIGURED';
  }
}

export class ApiError extends Error {
  constructor({status, code = 'API_ERROR', message, body = null, correlationId = ''} = {}) {
    super(message || `Core API request failed (${status || 'unknown'}).`);
    this.name = 'ApiError';
    this.status = status || 0;
    this.code = code;
    this.body = body;
    this.correlationId = correlationId;
  }

  get retryable() {
    return this.status === 429 || this.status >= 500;
  }

  get stale() {
    return this.status === 409 && /stale|revision|preview/i.test(`${this.code} ${this.message}`);
  }
}

const trimBase = (value) => String(value || '').replace(/\/+$/, '');

export function createApiClient({baseUrl = '', fetchImpl = globalThis.fetch, credentials = 'include'} = {}) {
  const base = trimBase(baseUrl);
  if (!base) throw new ApiNotConfiguredError();
  if (typeof fetchImpl !== 'function') throw new Error('A fetch implementation is required.');
  let csrf = '';

  const request = async (method, path, {query = null, body = null, idempotencyKey = '', correlationId = '', expectedRevision = null} = {}) => {
    const url = new URL(`${base}${path}`);
    for (const [key, value] of Object.entries(query || {})) {
      if (value === undefined || value === null || value === '') continue;
      url.searchParams.set(key, String(value));
    }
    const headers = {Accept: 'application/json'};
    if (body !== null && body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET' && method !== 'HEAD' && csrf) headers['X-CSRF-Token'] = csrf;
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    if (correlationId) headers['X-Correlation-Id'] = correlationId;
    if (expectedRevision !== null && expectedRevision !== '') headers['If-Match'] = String(expectedRevision);
    let response;
    try {
      response = await fetchImpl(url.toString(), {
        method,
        credentials,
        headers,
        ...(body !== null && body !== undefined ? {body: JSON.stringify(body)} : {}),
      });
    } catch (cause) {
      throw new ApiError({status: 0, code: 'NETWORK_ERROR', message: cause?.message || 'The Core API could not be reached.', body: null, correlationId});
    }
    const contentType = response.headers?.get?.('content-type') || '';
    const payload = contentType.includes('application/json') ? await response.json().catch(() => null) : await response.text().catch(() => '');
    if (!response.ok) {
      const error = payload && typeof payload === 'object' ? payload.error || payload : null;
      throw new ApiError({
        status: response.status,
        code: error?.code || payload?.code || `HTTP_${response.status}`,
        message: error?.message || payload?.message || `Core API request failed (${response.status}).`,
        body: payload,
        correlationId: response.headers?.get?.('x-correlation-id') || correlationId,
      });
    }
    if (payload && typeof payload === 'object' && typeof payload.csrf === 'string') csrf = payload.csrf;
    return payload;
  };

  return {
    baseUrl: base,
    configured: () => Boolean(base),
    csrfToken: () => csrf,
    clearSession: () => { csrf = ''; },
    request,
    async login({email, password} = {}) {
      const data = await request('POST', '/api/login', {body: {email, password}});
      return {data, csrf};
    },
    session: () => request('GET', '/api/session'),
    logout: async () => { const data = await request('POST', '/api/logout'); csrf = ''; return data; },
    masters: ({tenant, company, branch}) => request('GET', '/api/masters', {query: {tenant, company, branch}}),
    createAccount: ({company, branch, code, title, kind}) => request('POST', '/api/accounts', {body: {company, branch, code, title, kind}}),
    prepareJournal: ({tenant, company, branch, date, narrative, lines, project = '', evidence = null}, {idempotencyKey, correlationId = ''} = {}) => request('POST', '/api/journals/prepare', {
      query: {tenant},
      body: {company, branch, date, narrative, ...(project ? {project} : {}), lines, ...(evidence ? {evidence} : {})},
      idempotencyKey,
      correlationId,
    }),
    postJournal: ({tenant, company, branch, date, narrative, lines, project = '', evidence = null}, {idempotencyKey, correlationId = ''} = {}) => request('POST', '/api/journals', {
      query: {tenant},
      body: {company, branch, date, narrative, ...(project ? {project} : {}), lines, ...(evidence ? {evidence} : {})},
      idempotencyKey,
      correlationId,
    }),
    execute: ({tenant, commandId}) => request('POST', '/api/execute', {query: {tenant}, body: {commandId}}),
    approve: ({tenant, commandId}) => request('POST', '/api/approve', {query: {tenant}, body: {commandId}}),
    ledger: ({tenant, company, branch, from = '', to = '', account = '', project = '', postedBy = '', search = '', export: exporting = false}) => request('GET', '/api/ledger', {query: {tenant, company, branch, from, to, account, project, postedBy, search, export: exporting ? '1' : ''}}),
    trial: ({tenant, company, branch, from = '', to = '', account = '', project = '', postedBy = '', search = ''}) => request('GET', '/api/trial', {query: {tenant, company, branch, from, to, account, project, postedBy, search}}),
    statements: ({tenant, company, branch, from = '', to = ''}) => request('GET', '/api/statements', {query: {tenant, company, branch, from, to}}),
  };
}
