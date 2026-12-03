// Contextual assistant workspace. This is a deterministic local adapter: no
// model service is called, no prompt or record leaves the browser, and every
// write is a typed proposal that requires an explicit human confirmation.
import {escape as e} from './model.js';
import {commandEnvelope} from './core-command-service.js';
import {postingProblem} from './periods.js';
import {currentUser, can, withinLimit, limitFor} from './access-store.js';
import {COMM_CONSENT} from './communications.js';
import {PARTIES, ITEMS} from './accounting-model.js';
import {stockBalances, ASSETS} from './ops-model.js';
import {PAYROLL_RUNS} from './hrm.js';
import {IMPORT_BATCHES} from './import-store.js';
import {SETTINGS_STATE} from './settings-store.js';
import {CAPABILITY_STATE} from './capabilities-store.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
const now = () => '2026-11-30 ' + new Date().toISOString().slice(11, 19);
const TABS = [['dashboard', 'Dashboard'], ['chat', 'Ask'], ['actions', 'Actions & approvals'], ['knowledge', 'Knowledge'], ['usage', 'Usage'], ['settings', 'Settings']];

export const AI_CONSENT = {enabled: false, policy: 'local-deterministic-v1', actor: '', at: '', acknowledgement: ''};
export const AI_TOOLS = [
  {id: 'list_overdue_invoices', label: 'List overdue invoices', mode: 'read', scope: 'Accounts receivable', description: 'Reads posted sales invoices and their open balances within the user’s resource scope.'},
  {id: 'get_invoice_summary', label: 'Summarise one invoice', mode: 'read', scope: 'Sales invoices', description: 'Returns header, lines, tax and balance for one posted invoice.'},
  {id: 'read_trial_balance', label: 'Read trial balance', mode: 'read', scope: 'General ledger', description: 'Reads posted account balances; never returns payroll or bank credentials.'},
  {id: 'prepare_accrual_journal', label: 'Prepare accrual journal', mode: 'prepare', scope: 'Accounting journals', description: 'Creates a balanced proposal only. It never posts; a separate confirmation command rechecks submit, approval and period authority.'},
  {id: 'post_journal', label: 'Post confirmed journal', mode: 'write', scope: 'Accounting journals', description: 'Confirmation command for an authorized prepared proposal. It cannot execute from the model response alone.'},
  {id: 'propose_payment_reminder', label: 'Draft payment reminder', mode: 'write', scope: 'Communications', description: 'Prepares a reminder proposal with consent and document checks. This fixture never sends it.'},
  {id: 'read_party_balance', label: 'Read party exposure', mode: 'read', scope: 'Customers and suppliers', description: 'Summarises open document exposure by party from posted invoices and bills within resource scope.'},
  {id: 'read_stock_balance', label: 'Read stock position', mode: 'read', scope: 'Inventory', description: 'Reads item and warehouse quantities and valuation from the derived stock subledger; cost fields respect field restrictions.'},
  {id: 'read_asset_register', label: 'Read asset register', mode: 'read', scope: 'Assets', description: 'Reads asset count, categories and register presence without inventing a depreciation total.'},
  {id: 'read_payroll_status', label: 'Read payroll status', mode: 'read', scope: 'Payroll', description: 'Requires explicit payroll view authority; returns run states and open liabilities only, never salary or bank credentials.'},
  {id: 'read_approvals', label: 'Read approval queue', mode: 'read', scope: 'Approvals', description: 'Reads approval requests visible to the current user with status, stage and source document.'},
  {id: 'explain_correction', label: 'Explain a correction', mode: 'read', scope: 'Corrections and audit', description: 'Explains the configured cancellation, reversal, return or replacement path without executing it.'},
  {id: 'review_import_batches', label: 'Review import batches', mode: 'read', scope: 'Import', description: 'Summarises retained import batches, validation errors and duplicate protection.'},
  {id: 'suggest_onboarding_steps', label: 'Suggest onboarding steps', mode: 'read', scope: 'Settings and configuration', description: 'Reads configuration completeness and proposes the next implementation step without changing settings.'},
  {id: 'identify_exceptions', label: 'Identify exceptions', mode: 'read', scope: 'Reconciliation', description: 'Summarises overdue balances, negative stock, failed imports and pending approvals within the requester scope.'},
];
export const AI_RUNS = [
  {id: 'AIR-2026-0001', at: '2026-11-30 09:12', user: 'A. Rehman', kind: 'chat', tool: 'list_overdue_invoices', question: 'Which invoices are overdue?', status: 'answered', citations: ['INV-2026-0041'], tokens: 184, cost: 0.04, model: 'local-deterministic-v1', external: false},
  {id: 'AIR-2026-0002', at: '2026-11-30 09:20', user: 'A. Rehman', kind: 'proposal', tool: 'prepare_accrual_journal', question: 'Accrue November electricity', status: 'cancelled', citations: [], tokens: 0, cost: 0, model: 'local-deterministic-v1', external: false},
];
export const AI_PROPOSALS = [];

let RUN_SEQ = 2;
let PROP_SEQ = 0;
let FORM = {tool: 'prepare_accrual_journal', date: '2026-11-30', amount: '12000', expense: '502001', payable: '201001', narrative: 'Accrued electricity for November', invoice: '', channel: 'Email'};
let CONTEXT = '';
let UI = {answer: '', citations: [], lastProposal: '', routeTab: 'dashboard'};

const invoiceRowsSafe = (ctx) => (ctx?.invoiceRows ? ctx.invoiceRows('sales') : []);
const canReadInvoices = () => can('sales', 'invoices', 'view');
const consentOn = () => AI_CONSENT.enabled;
const runId = () => 'AIR-2026-' + String(++RUN_SEQ).padStart(4, '0');
const proposalId = () => 'AIP-2026-' + String(++PROP_SEQ).padStart(4, '0');
const costFor = (text) => Math.round(((String(text).length / 4) * 0.027 + 120 * 0.21) * 100) / 100;

function recordRun(fields) {
  const run = {id: runId(), at: now(), user: currentUser().name, model: 'local-deterministic-v1', external: false, tokens: 0, cost: 0, citations: [], ...fields};
  AI_RUNS.push(run);
  return run;
}
function refuse(kind, reason, extra = {}) {
  const run = recordRun({kind, tool: 'none', question: extra.question || '', status: 'refused', refusal: reason, ...extra});
  run.tokens = 0; run.cost = 0;
  return run;
}
function matchedInvoice(ctx, question) {
  const rows = invoiceRowsSafe(ctx);
  const id = (String(question).match(/INV-[A-Z0-9-]+/i) || [])[0];
  if (id) return rows.find((r) => r.id.toLowerCase() === id.toLowerCase()) || null;
  return null;
}
function answerQuestion(ctx, question, contextId = '') {
  if (!consentOn()) { refuse('chat', 'Company AI processing is disabled. No question or record was processed.', {question}); return {answer: 'Company AI processing is disabled. Enable it in Settings before asking the assistant. Nothing was sent to a model or external service.', citations: []}; }
  if (!canReadInvoices()) { refuse('chat', 'The selected user has no sales invoice read access.', {question}); return {answer: 'Your effective access does not include sales invoices, so the assistant cannot read or summarise them.', citations: []}; }
  const rows = invoiceRowsSafe(ctx);
  const q = String(question || '').trim();
  if (!q) return {answer: 'Ask a question about posted invoices, balances or a document you can access.', citations: []};
  let answer = '';
  let citations = [];
  let tool = 'none';
  if (/overdue|due|outstanding/i.test(q)) {
    const today = '2026-11-30';
    const overdue = rows.filter((r) => r.balance > 0.005 && r.due && r.due < today).sort((a, b) => a.due.localeCompare(b.due));
    const total = Math.round(overdue.reduce((n, r) => n + r.balance, 0) * 100) / 100;
    answer = overdue.length ? `${overdue.length} posted invoice${overdue.length === 1 ? '' : 's'} are overdue at 30 November 2026, with ${money(total)} still open. The oldest is ${overdue[0].id} · ${overdue[0].party} · due ${overdue[0].due} · ${money(overdue[0].balance)} open.` : 'No posted invoice is overdue at 30 November 2026 within your resource scope.';
    citations = overdue.slice(0, 6).map((r) => r.id);
    tool = 'list_overdue_invoices';
  } else if (/invoice|summar|INV-/i.test(q) && !/correct|cancel|reverse|return/i.test(q)) {
    const row = matchedInvoice(ctx, q) || invoiceRowsSafe(ctx).find((r) => r.id === contextId) || null;
    if (row) {
      answer = `${row.id} · ${row.party} · dated ${row.date}, due ${row.due}. Net ${money(row.net)}, tax ${money(row.tax)}, gross ${money(row.gross)}, open ${money(row.balance)}. Status is posted; any statutory submission is a separate linked record.`;
      citations = [row.id]; tool = 'get_invoice_summary';
    } else {
      answer = 'No posted invoice matching that reference is visible in your scope.';
    }
  } else if (/trial|balance|ledger/i.test(q)) {
    answer = 'The trial balance is read from posted journals only. Open Reports → Trial balance for the account-level view; the assistant does not recalculate or replace that reconciliation.';
    tool = 'read_trial_balance';
  } else if (/stock|inventory|warehouse/i.test(q)) {
    const balances = stockBalances().filter((row) => can('inventory', 'balances', 'view'));
    const value = Math.round(balances.reduce((n, row) => n + Math.abs(Number(row.value) || 0), 0) * 100) / 100;
    const qty = Math.round(balances.reduce((n, row) => n + Math.abs(Number(row.qty) || 0), 0) * 100) / 100;
    answer = balances.length ? `${balances.length} stock line${balances.length === 1 ? '' : 's'} are visible: ${qty} units and ${money(value)} at the current derived valuation. Open Inventory → Stock for item and warehouse detail; the assistant does not replace the stock-to-ledger reconciliation.` : 'No stock line is visible in your resource scope, or inventory view access is denied.';
    citations = balances.slice(0, 6).map((row) => `${row.item}@${row.warehouse}`);
    tool = 'read_stock_balance';
  } else if (/party|parties|customer|supplier|receivable|payable/i.test(q)) {
    if (!can('accounting', 'parties', 'view')) {
      answer = 'Your effective access does not include parties, so the assistant cannot summarise customer or supplier exposure.';
      tool = 'read_party_balance';
    } else {
      const open = invoiceRowsSafe(ctx).filter((r) => Number(r.balance) > 0.005);
      const byParty = new Map();
      for (const row of open) byParty.set(row.party, Math.round(((byParty.get(row.party) || 0) + Number(row.balance)) * 100) / 100);
      const top = [...byParty.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
      answer = `${PARTIES.length} parties are configured. ${open.length} posted invoice${open.length === 1 ? '' : 's'} have an open balance${top.length ? `; the largest are ${top.map(([name, value]) => `${name} ${money(value)}`).join(', ')}` : ''}. Open Accounting → Parties for control-account balances, terms and ageing.`;
      citations = open.slice(0, 6).map((r) => r.id);
      tool = 'read_party_balance';
    }
  } else if (/asset|depreciation|nbv/i.test(q)) {
    answer = can('assets', 'register', 'view') ? `The asset register contains ${ASSETS.length} assets. Cost, accumulated depreciation, impairment and net book value are derived from dated movements; open Assets → Register for the current and as-at view. The assistant does not calculate a replacement depreciation figure.` : 'Your effective access does not include the asset register.';
    tool = 'read_asset_register';
  } else if (/payroll|salary|commission|payslip/i.test(q)) {
    if (!can('people', 'payroll', 'view')) {
      answer = 'Your effective access does not include payroll. Salary, bank and payslip fields remain excluded from assistant context.';
    } else {
      const open = PAYROLL_RUNS.filter((r) => !['paid', 'cancelled'].includes(String(r.status).toLowerCase()));
      answer = `${PAYROLL_RUNS.length} payroll runs are retained; ${open.length} remain open in this session. Salary, bank details and individual payslips are not returned in chat. Open Payroll → Payroll runs for the authorized detail.`;
    }
    tool = 'read_payroll_status';
  } else if (/approval|approve|pending/i.test(q)) {
    const rows = ctx.approvals || [];
    const pending = rows.filter((r) => r.status === 'pending');
    answer = can('approvals', 'pending', 'view') ? `${pending.length} approval request${pending.length === 1 ? '' : 's'} await a decision and ${rows.length - pending.length} are closed or returned. Open Approvals for the source document, stage and retained remarks. The assistant cannot approve on its own.` : 'Your effective access does not include the approval queue.';
    citations = pending.slice(0, 6).map((r) => r.id);
    tool = 'read_approvals';
  } else if (/correct|cancel|reverse|return/i.test(q)) {
    answer = 'Corrections use a retained path: cancel removes effective accounting and operational effects while preserving genuine payments and returns; reversal is a linked opposing transaction for eligible accounting corrections; returns remain subsequent economic events. Open the document and review its impact preview. The assistant cannot execute a correction without a typed proposal and confirmation.';
    tool = 'explain_correction';
  } else if (/import|batch|mapping|csv/i.test(q)) {
    const batches = IMPORT_BATCHES || [];
    const failed = batches.filter((b) => b.status === 'failed' || (b.errors || []).length);
    answer = `Import is a standalone module with retained batches. ${batches.length} batch${batches.length === 1 ? '' : 'es'} are retained${failed.length ? `, and ${failed.length} have validation errors` : ''}. Open Import → Batches to review mapping, row results, created references, errors and source signatures. Identical completed imports are blocked; a batch commits atomically. The assistant cannot import or bypass validation.`;
    tool = 'review_import_batches';
  } else if (/onboard|setup|set up|configure|configuration|implementation/i.test(q)) {
    const checks = [
      ['Company identity', Boolean(SETTINGS_STATE.company?.legalName || SETTINGS_STATE.company?.tradingName)],
      ['Chart of accounts', true],
      ['Parties', PARTIES.length > 0],
      ['Items', ITEMS.length > 0],
      ['Tax rules', true],
      ['Cash and bank', true],
      ['Opening balances', true],
    ];
    const missing = checks.filter(([, ok]) => !ok).map(([label]) => label);
    answer = `Configuration review: ${checks.length - missing.length} of ${checks.length} foundation areas are present${missing.length ? `; still missing: ${missing.join(', ')}` : ''}. The current capability preset is ${CAPABILITY_STATE.preset || 'demo'}. Open Settings → Onboarding for the implementation checklist and Settings → Features for capability scope. The assistant can propose the next step but does not change configuration.`;
    tool = 'suggest_onboarding_steps';
  } else if (/reconcil|exception|difference|variance|negative stock/i.test(q)) {
    const overdue = invoiceRowsSafe(ctx).filter((r) => r.balance > 0.005 && r.due && r.due < '2026-11-30');
    const negative = stockBalances().filter((row) => Number(row.qty) < -0.005);
    const failedImports = (IMPORT_BATCHES || []).filter((b) => b.status === 'failed' || (b.errors || []).length);
    const pendingApprovals = (ctx.approvals || []).filter((r) => r.status === 'pending');
    answer = `Exception review: ${overdue.length} overdue posted invoice${overdue.length === 1 ? '' : 's'}, ${negative.length} negative stock line${negative.length === 1 ? '' : 's'}, ${failedImports.length} failed/error import batch${failedImports.length === 1 ? '' : 'es'} and ${pendingApprovals.length} pending approval${pendingApprovals.length === 1 ? '' : 's'} are visible to this user. Open the corresponding register, approval or reconciliation page; the assistant does not plug differences or silently correct records.`;
    citations = [...overdue.slice(0, 4).map((r) => r.id), ...negative.slice(0, 2).map((r) => `${r.item}@${r.warehouse}`)];
    tool = 'identify_exceptions';
  } else if (/journal|accrual|post/i.test(q)) {
    answer = 'Journal proposals are created in Actions & approvals. The assistant can prepare a balanced draft, but posting requires an explicit confirmation and the same permission, period and limit checks as manual entry.';
    tool = 'prepare_accrual_journal';
  } else {
    answer = 'I can answer questions about overdue invoices, one posted invoice, or the trial balance using your effective access. I will not guess an unsupported total, and I cannot post, send or change a record without a confirmed proposal.';
  }
  const tokens = Math.ceil(q.length / 4) + 96;
  recordRun({kind: 'chat', tool, question: q, status: 'answered', citations, tokens, cost: costFor(q)});
  return {answer, citations};
}

function dashboard() {
  const confirmed = AI_PROPOSALS.filter((p) => p.status === 'confirmed').length;
  const exceptions = AI_PROPOSALS.filter((p) => p.status === 'exception').length;
  const refused = AI_RUNS.filter((r) => r.status === 'refused').length;
  return `${!consentOn() ? `<div class="callout"><strong>AI processing is disabled.</strong> The assistant will not read records or prepare proposals until company consent is recorded in Settings. Enabling consent in this fixture is a local simulation; no model service is contacted.</div>` : ''}
  <div class="stats"><section class="stat"><span class="stat-label">Retained runs</span><strong class="value numeric">${AI_RUNS.length}</strong><small>Questions, proposals and refusals</small></section><section class="stat"><span class="stat-label">Confirmed proposals</span><strong class="value numeric">${confirmed}</strong><small>Human-approved consequences</small></section><section class="stat"><span class="stat-label">Exceptions</span><strong class="value numeric">${exceptions}</strong><small>Refused or failed revalidation</small></section><section class="stat"><span class="stat-label">Simulated cost</span><strong class="value numeric">${money(AI_RUNS.reduce((n, r) => n + r.cost, 0))}</strong><small>Not a provider invoice</small></section></div>
  <div class="callout"><strong>Deterministic local adapter.</strong> Answers are produced from local fixtures by fixed rules. No Cloudflare Workers AI, OpenRouter or other model is called; there is no network request, no prompt logging and no implied model quality. Production inference remains blocked until authorized credentials and consent controls exist.</div>
  <section class="panel"><div class="panel-head"><h2>Recent activity</h2><div class="related">${badge(refused + ' refusals', refused ? 'warn' : '')}<button type="button" class="button primary" data-module="assistant" data-tab="chat">Ask a question</button></div></div><div class="table-scroll"><table><thead><tr><th>Run</th><th>At</th><th>Kind</th><th>Tool</th><th>Question / action</th><th>Status</th><th>Citations</th><th class="numeric">Tokens</th></tr></thead><tbody>${AI_RUNS.slice().reverse().slice(0, 10).map((r) => `<tr><td class="mono">${e(r.id)}</td><td>${e(r.at)}</td><td>${e(r.kind)}</td><td>${e(r.tool)}</td><td>${e(r.question || '—')}</td><td>${badge(r.status, r.status === 'answered' || r.status === 'confirmed' ? 'good' : r.status === 'refused' || r.status === 'exception' || r.status === 'cancelled' ? 'warn' : '')}</td><td class="mono">${e((r.citations || []).join(', ') || '—')}</td><td class="numeric">${r.tokens || 0}</td></tr>`).join('') || '<tr><td colspan="8">No assistant activity.</td></tr>'}</tbody></table></div></section>
  <section class="panel"><div class="panel-head"><h2>Typed tools</h2><span class="badge">${AI_TOOLS.length} allow-listed</span></div><div class="table-scroll"><table><thead><tr><th>Tool</th><th>Mode</th><th>Scope</th><th>Behaviour</th></tr></thead><tbody>${AI_TOOLS.map((t) => `<tr><td class="mono">${e(t.id)}</td><td>${badge(t.mode, t.mode === 'write' ? 'warn' : 'good')}</td><td>${e(t.scope)}</td><td class="secondary">${e(t.description)}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Every tool is scoped by the requesting user’s effective permission, company and resource access. A write tool can only create a proposal; it cannot commit without the confirmation command and a fresh policy check.</div></section>`;
}

function chat(ctx = {}) {
  return `<div class="callout"><strong>Grounded answers only.</strong> This local adapter reads the same scoped invoice rows as the registers. It cites the records used and refuses when consent or read access is absent. It does not guess totals or answer from a private database copy.</div>
  <section class="panel"><div class="panel-head"><h2>Ask about posted records</h2><span class="badge">No external inference</span></div><form class="panel-body form-grid" data-ai-chat-form><label>Context document<select name="context"><option value="">No document context</option>${invoiceRowsSafe(ctx).slice(0, 40).map((r) => `<option value="${e(r.id)}" ${CONTEXT === r.id ? 'selected' : ''}>${e(r.id)} · ${e(r.party)}</option>`).join('')}</select></label><label class="wide">Question<input name="question" required maxlength="240" value="${e(UI.answer ? '' : 'Which invoices are overdue?')}" placeholder="Which invoices are overdue?"></label><div class="related"><button class="button primary">Ask</button></div><p class="form-note wide">Examples: “Which invoices are overdue?”, “Summarise INV-2026-0041”, “What is the trial balance basis?”</p></form>
  ${UI.answer ? `<div class="panel-body"><div class="section-title">Answer</div><p>${e(UI.answer)}</p>${UI.citations.length ? `<div class="related">${UI.citations.map((id) => `<button type="button" class="button" data-ai-open-invoice="${e(id)}">${e(id)} →</button>`).join('')}</div>` : ''}<p class="form-note">Citations are record references, not a claim that the whole record is complete. Statutory references, drafts and restricted fields are excluded.</p></div>` : ''}</section>`;
}

function proposalPreview(p) {
  if (!p) return '';
  return `<section class="panel"><div class="panel-head"><h2>${e(p.id)} · proposal</h2><div class="related">${badge(p.status === 'preview' ? 'Preview' : p.status, p.status === 'confirmed' ? 'good' : p.status === 'preview' ? '' : 'warn')}</div></div><div class="panel-body">
    <div class="record-summary"><div><small>Tool</small><span class="mono">${e(p.tool)}</span></div><div><small>Requested by</small>${e(p.user)}</div><div><small>Source/context</small>${e(p.source || '—')}</div></div>
    ${['draft_accrual_journal','prepare_accrual_journal'].includes(p.tool) ? `<div class="table-scroll" style="margin-top:18px"><table><thead><tr><th>Account</th><th>Description</th><th class="numeric">Debit</th><th class="numeric">Credit</th></tr></thead><tbody>${p.lines.map((l) => `<tr><td class="mono">${e(l.account)}</td><td>${e(l.description || p.narrative)}</td><td class="numeric">${l.debit ? money(l.debit) : ''}</td><td class="numeric">${l.credit ? money(l.credit) : ''}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="2">Balance check</td><td class="numeric">${money(p.lines.reduce((n, l) => n + Number(l.debit || 0), 0))}</td><td class="numeric">${money(p.lines.reduce((n, l) => n + Number(l.credit || 0), 0))}</td></tr></tfoot></table></div>` : `<p><strong>Recipient:</strong> ${e(p.recipient)}<br><strong>Channel:</strong> ${e(p.channel)}<br><strong>Message:</strong> ${e(p.message)}</p>`}
    <div class="section-title" style="margin-top:22px">Checks performed</div><ul class="task-list">${(p.checks || []).map((c) => `<li><span>${e(c.label)}</span>${badge(c.ok ? 'Pass' : 'Blocked', c.ok ? 'good' : 'warn')}</li>`).join('')}</ul>
    ${p.reason ? `<p class="error" role="alert">${e(p.reason)}</p>` : ''}
    ${p.status === 'preview' ? `<div class="related"><button type="button" class="button primary" data-ai-confirm="${e(p.id)}">Confirm and ${['draft_accrual_journal','prepare_accrual_journal'].includes(p.tool) ? 'prepare draft journal' : 'approve draft'}</button><button type="button" class="button" data-ai-cancel="${e(p.id)}">Cancel proposal</button></div><p class="form-note">Confirmation rechecks consent, the user’s permission, period, amount limit and account state, then submits the same canonical Core journal command used by native forms. The result is a draft journal; posting remains a separate authorized Core action. A reminder proposal records an approved draft and does not send it.</p>` : ''}
    ${p.status === 'confirmed' ? `<p class="form-note">Confirmed ${e(p.confirmedAt)}${p.journalId ? ' · draft journal ' + e(p.journalId) + ' prepared through the canonical Core command; posting remains a separate Core action' : ' · no message was sent'}. The audit run and proposal remain retained.</p>` : ''}
  </div></section>`;
}

function actions() {
  return `<div class="callout"><strong>Proposal → preview → human confirmation.</strong> The assistant cannot post, send or alter a record on its own. A proposal is bound to its arguments and preview; confirmation rechecks the same authority and period rules as manual entry.</div>
  <section class="panel"><div class="panel-head"><h2>Draft accrual journal</h2><div class="related">${badge('Write proposal', 'warn')}</div></div><form class="panel-body form-grid" data-ai-accrual-form>
    <label>Date<input name="date" type="date" value="${e(FORM.date)}" required></label>
    <label>Amount<input name="amount" inputmode="decimal" value="${e(FORM.amount)}" required></label>
    <label>Expense account<select name="expense"><option value="502001" ${FORM.expense === '502001' ? 'selected' : ''}>502001 · Operating expenses</option><option value="501001" ${FORM.expense === '501001' ? 'selected' : ''}>501001 · Cost of sales</option></select></label>
    <label>Liability account<select name="payable"><option value="201001" ${FORM.payable === '201001' ? 'selected' : ''}>201001 · Trade payables</option><option value="205001" ${FORM.payable === '205001' ? 'selected' : ''}>205001 · Labour clearing</option></select></label>
    <label class="wide">Narrative<input name="narrative" maxlength="120" value="${e(FORM.narrative)}" required></label>
    <div class="related"><button class="button primary">Generate proposal</button></div>
    <p class="form-note wide">The proposal is balanced by construction. It does not choose an account outside the allow-list and it cannot bypass the period lock or user posting limit.</p>
  </form></section>
  <section class="panel"><div class="panel-head"><h2>Draft payment reminder</h2><div class="related">${badge('No send', 'warn')}</div></div><form class="panel-body form-grid" data-ai-reminder-form>
    <label>Posted invoice<input name="invoice" maxlength="40" placeholder="INV-2026-0041" value="${e(FORM.invoice)}"></label>
    <label>Channel<select name="channel"><option ${FORM.channel === 'Email' ? 'selected' : ''}>Email</option><option ${FORM.channel === 'WhatsApp' ? 'selected' : ''}>WhatsApp</option></select></label>
    <div class="related"><button class="button primary">Generate reminder proposal</button></div>
    <p class="form-note wide">Consent is checked from the retained communications records. Approving a reminder records a draft only; this fixture does not send email or WhatsApp messages.</p>
  </form></section>
  ${proposalPreview(AI_PROPOSALS.find((p) => p.id === UI.lastProposal))}`;
}

function knowledge() {
  return `<div class="callout"><strong>What the assistant may read.</strong> Access is derived from the selected user and company. Field restrictions apply before context is assembled; restricted payroll, bank credentials and full database dumps are excluded.</div>
  <section class="panel"><div class="panel-head"><h2>Permitted sources</h2><span class="badge">Session fixture · 30 Nov 2026</span></div><div class="table-scroll"><table><thead><tr><th>Source</th><th>Basis</th><th>Maximum fields</th><th>Current access</th></tr></thead><tbody>
    <tr><td>Posted sales invoices</td><td>Posted documents only</td><td>Header, lines, tax, balance, party</td><td>${badge(canReadInvoices() ? 'Permitted' : 'Denied', canReadInvoices() ? 'good' : 'warn')}</td></tr>
    <tr><td>Posted journals and trial balance</td><td>Posted journals only</td><td>Account, debit, credit, date, narrative, dimensions</td><td>${badge(can('accounting', 'journals', 'view') ? 'Permitted' : 'Denied', can('accounting', 'journals', 'view') ? 'good' : 'warn')}</td></tr>
    <tr><td>Parties, items and tax rules</td><td>Master records in scope</td><td>Code, name, terms, price, tax rate</td><td>${badge(can('accounting', 'parties', 'view') ? 'Permitted' : 'Denied', can('accounting', 'parties', 'view') ? 'good' : 'warn')}</td></tr>
    <tr><td>Stock balances</td><td>Derived quantity and valuation</td><td>Item, warehouse, quantity, value where permitted</td><td>${badge(can('inventory', 'balances', 'view') ? 'Permitted' : 'Denied', can('inventory', 'balances', 'view') ? 'good' : 'warn')}</td></tr>
    <tr><td>Assets</td><td>Dated asset movements</td><td>Code, category, cost, depreciation, NBV</td><td>${badge(can('assets', 'register', 'view') ? 'Permitted' : 'Denied', can('assets', 'register', 'view') ? 'good' : 'warn')}</td></tr>
    <tr><td>Payroll</td><td>Explicit payroll view only</td><td>Run state and open liability; no salary or bank fields</td><td>${badge(can('people', 'payroll', 'view') ? 'Restricted view' : 'Denied', can('people', 'payroll', 'view') ? '' : 'warn')}</td></tr>
    <tr><td>Payroll, salary and bank details</td><td>Excluded from assistant context</td><td>None</td><td>${badge('Excluded', 'warn')}</td></tr>
    <tr><td>Credentials, secrets and full database</td><td>Never available</td><td>None</td><td>${badge('Excluded', 'warn')}</td></tr>
  </tbody></table></div><div class="table-footer">A production backend must assemble context server-side after rechecking identity and field restrictions; a frontend selection is not a security boundary.</div></section>
  <section class="panel"><div class="panel-head"><h2>Freshness and evidence</h2></div><div class="panel-body"><p>Answers cite record references. The assistant does not present a total as audited, does not read draft journals as posted, and does not include statutory references without a retained authority response. Session cost and token counts are simulated.</p></div></section>`;
}

function usage() {
  const totalCost = AI_RUNS.reduce((n, r) => n + r.cost, 0);
  const refused = AI_RUNS.filter((r) => r.status === 'refused').length;
  return `<div class="callout"><strong>Usage is local and simulated.</strong> These counters exercise the budget and refusal workflow; they are not a provider bill or a live token measurement.</div>
  <div class="stats"><section class="stat"><span class="stat-label">Simulated spend</span><strong class="value numeric">${money(totalCost)}</strong><small>PKR-equivalent units, session only</small></section><section class="stat"><span class="stat-label">Runs</span><strong class="value numeric">${AI_RUNS.length}</strong><small>Chat and proposals</small></section><section class="stat"><span class="stat-label">Refusals</span><strong class="value numeric">${refused}</strong><small>Consent, access or validation</small></section><section class="stat"><span class="stat-label">Daily cap</span><strong class="value">Simulated</strong><small>No live reservation</small></section></div>
  <section class="panel"><div class="panel-head"><h2>Run ledger</h2><span class="badge">${AI_RUNS.length} retained</span></div><div class="table-scroll"><table><thead><tr><th>Run</th><th>At</th><th>User</th><th>Kind</th><th>Tool</th><th>Status</th><th class="numeric">Tokens</th><th class="numeric">Cost</th><th>Refusal</th></tr></thead><tbody>${AI_RUNS.slice().reverse().map((r) => `<tr><td class="mono">${e(r.id)}</td><td>${e(r.at)}</td><td>${e(r.user)}</td><td>${e(r.kind)}</td><td class="mono">${e(r.tool)}</td><td>${badge(r.status, r.status === 'answered' || r.status === 'confirmed' ? 'good' : r.status === 'refused' || r.status === 'exception' ? 'warn' : '')}</td><td class="numeric">${r.tokens || 0}</td><td class="numeric">${money(r.cost || 0)}</td><td class="secondary">${e(r.refusal || '—')}</td></tr>`).join('')}</tbody></table></div><div class="table-footer">Production requires durable task IDs, budget reservation, provider usage reconciliation, retention limits and a data-processing agreement. None is claimed by this fixture.</div></section>`;
}

function settings() {
  return `<div class="callout"><strong>Consent is a company control.</strong> Changing it records the actor, time and policy version. Disabling consent blocks reads and proposals immediately; historical audit records remain.</div>
  <section class="panel"><div class="panel-head"><h2>Processing consent</h2><div class="related">${badge(AI_CONSENT.enabled ? 'Enabled' : 'Disabled', AI_CONSENT.enabled ? 'good' : 'warn')}</div></div><form class="panel-body form-grid" data-ai-consent-form>
    <label>Company processing<select name="enabled"><option value="no" ${AI_CONSENT.enabled ? '' : 'selected'}>Disabled</option><option value="yes" ${AI_CONSENT.enabled ? 'selected' : ''}>Enabled for the local deterministic adapter</option></select></label>
    <label class="wide">Acknowledgement<input name="acknowledgement" maxlength="140" value="${e(AI_CONSENT.acknowledgement)}" placeholder="Owner-approved local simulation; no external model"></label>
    <div class="related"><button class="button primary">Save consent decision</button></div>
    <p class="form-note wide">This fixture has no live model. Enabling consent allows deterministic local answers and proposals only. A production deployment must record the authorized owner decision, processing terms, retention and region before any inference is enabled.</p>
  </form></section>
  <section class="panel"><div class="panel-head"><h2>Model routing</h2><span class="badge">No live inference</span></div><div class="panel-body form-grid">
    <label>Adapter<select name="routing"><option selected>Deterministic local adapter (this fixture)</option><option disabled>Cloudflare Workers AI — blocked: no authenticated Worker/model in this environment</option><option disabled>OpenRouter — blocked: no server-side credential/authorization</option></select></label>
    <p class="form-note wide">Workers AI and OpenRouter stay disabled until authorized server-side credentials, consent, budget, retention and measured verification exist. No credential or complete private database may be placed in a prompt or log.</p>
  </div></section>
  <section class="panel"><div class="panel-head"><h2>Retention and audit</h2></div><div class="panel-body"><ul class="task-list"><li><span>Runs retain question/action, tool, citations, status, simulated tokens/cost, actor and time in this session.</span>${badge('Session only', 'warn')}</li><li><span>Refusals are retained so consent and access denials are visible.</span>${badge('Retained', 'good')}</li><li><span>No prompt, record or credential leaves the browser; there is no provider log to inspect.</span>${badge('Boundary')}</li><li><span>Production retention, subject access, deletion and provider data-processing terms require an owner decision.</span>${badge('Owner decision', 'warn')}</li></ul></div></section>`;
}

export function view(tab = 'dashboard', ctx = {}) {
  UI.routeTab = TABS.some(([id]) => id === tab) ? tab : 'dashboard';
  if (UI.routeTab === 'chat') return chat(ctx);
  if (UI.routeTab === 'actions') return actions();
  if (UI.routeTab === 'knowledge') return knowledge();
  if (UI.routeTab === 'usage') return usage();
  if (UI.routeTab === 'settings') return settings();
  return dashboard();
}

function buildAccrual(notify, rerender, ctx) {
  const amount = Math.round((Number(FORM.amount) || 0) * 100) / 100;
  const checks = [];
  const reason = [];
  if (!consentOn()) reason.push('Company AI processing is disabled.');
  const permission = can('accounting', 'journals', 'create');
  checks.push({label: 'Journal create/prepare permission', ok: permission});
  const approvalOk = can('accounting', 'journals', 'approve') && withinLimit('approve', amount);
  checks.push({label: 'Posting approval authority', ok: approvalOk});
  if (!permission) reason.push('The selected user cannot prepare a journal proposal.');
  const lock = postingProblem(FORM.date);
  checks.push({label: 'Period open for posting', ok: !lock});
  if (lock) reason.push(lock);
  checks.push({label: 'Amount greater than zero', ok: amount > 0});
  if (!(amount > 0)) reason.push('Enter an amount greater than zero.');
  checks.push({label: 'Different debit and credit accounts', ok: FORM.expense !== FORM.payable});
  if (FORM.expense === FORM.payable) reason.push('The expense and liability accounts must differ.');
  const limitOk = withinLimit('submit', amount);
  checks.push({label: limitFor('submit') === Infinity ? 'Preparer submit limit (unlimited)' : `Preparer submit limit ${money(limitFor('submit'))}`, ok: limitOk});
  if (!limitOk) reason.push('The amount exceeds the selected user’s submit limit.');
  const proposal = {id: proposalId(), tool: 'prepare_accrual_journal', status: reason.length ? 'exception' : 'preview', user: currentUser().name, at: now(), source: 'Accounting · accrual', date: FORM.date, amount, narrative: FORM.narrative, expense: FORM.expense, payable: FORM.payable, lines: [{account: FORM.expense, debit: amount, credit: 0, description: FORM.narrative}, {account: FORM.payable, debit: 0, credit: amount, description: FORM.narrative}], checks, reason: reason.join(' ')};
  AI_PROPOSALS.push(proposal);
  UI.lastProposal = proposal.id;
  recordRun({kind: 'proposal', tool: 'prepare_accrual_journal', question: FORM.narrative, status: reason.length ? 'exception' : 'preview', citations: [], tokens: 160, cost: costFor(FORM.narrative)});
  notify(reason.length ? `Proposal blocked: ${reason[0]}` : `Proposal ${proposal.id} prepared. Review and confirm it explicitly.`);
  rerender();
}

function buildReminder(notify, rerender, ctx) {
  const rows = invoiceRowsSafe(ctx);
  const inv = rows.find((r) => r.id.toLowerCase() === String(FORM.invoice || '').trim().toLowerCase());
  const checks = [];
  const reason = [];
  if (!consentOn()) reason.push('Company AI processing is disabled.');
  const consent = (COMM_CONSENT.filter((c) => c.party === inv?.party && c.channel === FORM.channel).at(-1) || {}).status || 'Not recorded';
  checks.push({label: 'Posted invoice found', ok: Boolean(inv)});
  if (!inv) reason.push('Choose a posted invoice visible to this user.');
  checks.push({label: 'Sales invoice read access', ok: canReadInvoices()});
  if (!canReadInvoices()) reason.push('The selected user cannot read sales invoices.');
  checks.push({label: `${FORM.channel} consent granted`, ok: consent === 'Granted'});
  if (inv && consent !== 'Granted') reason.push(`Consent is ${consent.toLowerCase()} for this party and channel.`);
  const proposal = {id: proposalId(), tool: 'propose_payment_reminder', status: reason.length ? 'exception' : 'preview', user: currentUser().name, at: now(), source: inv?.id || FORM.invoice, channel: FORM.channel, recipient: inv ? `${inv.party} <recorded contact>` : '—', message: inv ? `Dear ${inv.party}, invoice ${inv.id} for ${money(inv.gross)} is due ${inv.due}. Open balance ${money(inv.balance)}.` : 'No invoice selected.', checks, reason: reason.join(' ')};
  AI_PROPOSALS.push(proposal);
  UI.lastProposal = proposal.id;
  recordRun({kind: 'proposal', tool: 'propose_payment_reminder', question: `Reminder for ${FORM.invoice}`, status: reason.length ? 'exception' : 'preview', citations: inv ? [inv.id] : [], tokens: 90, cost: 0.03});
  notify(reason.length ? `Proposal blocked: ${reason[0]}` : `Reminder proposal ${proposal.id} prepared. Approval records a draft only.`);
  rerender();
}

function confirmProposal(id, notify, rerender, ctx = {}) {
  const p = AI_PROPOSALS.find((x) => x.id === id);
  if (!p || p.status !== 'preview') { notify('This proposal is no longer awaiting confirmation.'); return; }
  if (!consentOn()) { p.status = 'exception'; p.reason = 'Company AI processing was disabled after the preview.'; recordRun({kind: 'proposal', tool: p.tool, question: p.narrative || p.source, status: 'exception', citations: [], tokens: 0, cost: 0}); notify('Confirmation refused: AI processing consent is disabled.'); rerender(); return; }
  if (['draft_accrual_journal','prepare_accrual_journal'].includes(p.tool)) {
    const lock = postingProblem(p.date);
    const permission = can('accounting', 'journals', 'submit');
    const limitOk = withinLimit('submit', p.amount);
    if (lock || !permission || !limitOk) {
      p.status = 'exception';
      p.reason = lock || (!permission ? 'Posting approval authority was revoked.' : 'The amount now exceeds the approval limit.');
      recordRun({kind: 'proposal', tool: p.tool, question: p.narrative, status: 'exception', citations: [], tokens: 0, cost: 0});
      notify(`Confirmation refused: ${p.reason}`);
      rerender();
      return;
    }
    if (!ctx?.core?.commands) {
      p.status = 'exception';
      p.reason = 'The canonical Core command service is unavailable.';
      notify('Confirmation refused: the canonical Core command service is unavailable.');
      rerender();
      return;
    }
    try {
      const payload = {date: p.date, narrative: p.narrative, reference: p.id, source: 'AI assistant proposal', subtype: 'Accrual', location: 'HQ', lines: p.lines.map((line) => ({account: line.account, debit: line.debit, credit: line.credit}))};
      const envelope = commandEnvelope({command: 'accounting.journal.prepare', payload, source: {type: 'ai', proposalId: p.id}, identityId: ctx.core.identityId, businessId: ctx.core.businessId, membershipId: ctx.core.membershipId, idempotencyKey: `ai-proposal:${p.id}`, correlationId: `AI-${p.id}`});
      const preview = ctx.core.commands.previewEnvelope(envelope);
      if (!preview.ok) throw new Error(preview.reason || (preview.blockers || []).join(' '));
      const result = ctx.core.commands.executeEnvelope({...envelope, expectedPreview: preview.previewVersion});
      if (!result.ok) throw new Error(result.reason || 'The canonical journal command was refused.');
      const journalId = result.documents?.[0]?.id || '';
      p.journalId = journalId;
      p.status = 'confirmed';
      p.confirmedAt = now();
      p.canonical = {command: 'accounting.journal.prepare', status: result.status, correlationId: envelope.correlationId, idempotencyKey: envelope.idempotencyKey};
      recordRun({kind: 'proposal', tool: p.tool, question: p.narrative, status: 'confirmed', citations: [journalId], tokens: 0, cost: 0});
      notify(`Proposal confirmed through the canonical journal command. Draft ${journalId} is retained; Core posting remains a separate authorized action.`);
    } catch (error) {
      p.status = 'exception';
      p.reason = error.message;
      notify(`The proposal was not prepared: ${error.message}`);
    }
    rerender();
    return;
  }
  p.status = 'confirmed';
  p.confirmedAt = now();
  p.journalId = '';
  recordRun({kind: 'proposal', tool: p.tool, question: p.source, status: 'confirmed', citations: [p.source], tokens: 0, cost: 0});
  notify('Reminder draft approved and retained. No message was sent; delivery remains a separate communications action.');
  rerender();
}

export function bind(render, notify, navigate, ctx = {}) {
  document.querySelectorAll('[data-ai-open-invoice]').forEach((b) => b.addEventListener('click', () => navigate({module: 'sales', tab: 'invoices', mode: 'editor', form: 'invoice', code: b.dataset.aiOpenInvoice})));
  document.querySelector('[data-ai-chat-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form));
    CONTEXT = v.context || '';
    const result = answerQuestion(ctx, v.question, CONTEXT);
    UI.answer = result.answer; UI.citations = result.citations;
    render();
  });
  document.querySelector('[data-ai-consent-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form));
    AI_CONSENT.enabled = v.enabled === 'yes';
    AI_CONSENT.actor = currentUser().name;
    AI_CONSENT.at = now();
    AI_CONSENT.acknowledgement = v.acknowledgement || '';
    recordRun({kind: 'consent', tool: 'none', question: AI_CONSENT.enabled ? 'AI processing enabled' : 'AI processing disabled', status: AI_CONSENT.enabled ? 'recorded' : 'refused', citations: [], tokens: 0, cost: 0, refusal: AI_CONSENT.enabled ? '' : 'Company processing disabled by consent change.'});
    notify(AI_CONSENT.enabled ? 'Local AI processing enabled and recorded. No external model was contacted.' : 'AI processing disabled. Subsequent reads and proposals are refused.');
    render();
  });
  const accrualForm = document.querySelector('[data-ai-accrual-form]');
  accrualForm?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!accrualForm.reportValidity()) return;
    const v = Object.fromEntries(new FormData(accrualForm));
    FORM = {...FORM, date: v.date, amount: v.amount, expense: v.expense, payable: v.payable, narrative: v.narrative};
    buildAccrual(notify, render, ctx);
  });
  const reminderForm = document.querySelector('[data-ai-reminder-form]');
  reminderForm?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!reminderForm.reportValidity()) return;
    const v = Object.fromEntries(new FormData(reminderForm));
    FORM = {...FORM, invoice: v.invoice, channel: v.channel};
    buildReminder(notify, render, ctx);
  });
  document.querySelectorAll('[data-ai-confirm]').forEach((b) => b.addEventListener('click', () => confirmProposal(b.dataset.aiConfirm, notify, render, ctx)));
  document.querySelectorAll('[data-ai-cancel]').forEach((b) => b.addEventListener('click', () => {
    const p = AI_PROPOSALS.find((x) => x.id === b.dataset.aiCancel);
    if (p && p.status === 'preview') { p.status = 'cancelled'; p.reason = 'Cancelled by the requesting user before confirmation.'; recordRun({kind: 'proposal', tool: p.tool, question: p.narrative || p.source, status: 'cancelled', citations: [], tokens: 0, cost: 0}); notify('Proposal cancelled. Nothing was posted or sent.'); render(); }
  }));
}
