// One operation-level guard for browser-fixture business mutations.
//
// Every mutating form submission and every classified action button passes
// through this module before its handler runs. A refusal stops the event,
// writes an authorization-denial record through access-store and leaves the
// transaction stores untouched. The browser is still not the security
// boundary: the PostgreSQL backend must recompute the same decision.
import {authorize, can, pageActions} from './access-store.js';

const WRITE_ACTIONS = new Set(['create', 'edit', 'submit', 'approve', 'cancel', 'delete', 'configure', 'transmit', 'reconcile', 'lock', 'reopen', 'post', 'import', 'reverse']);

const FORM_ACTIONS = {save: 'create', submit: 'submit', approval: 'submit', cancel: 'cancel', delete: 'delete', reversal: 'cancel', duplicate: 'create'};
const TAX_ACTIONS = {save: 'create', submit: 'submit', approval: 'submit', approve: 'approve', cancel: 'cancel', delete: 'delete', reverse: 'cancel'};
const INV_MENU_ACTIONS = {submit: 'submit', approve: 'approve', cancel: 'cancel', delete: 'delete', duplicate: 'create', stock: 'create', payment: 'create', return: 'create', 'return-draft': 'cancel'};
const ORDER_ACTIONS = {confirm: 'submit', cancel: 'cancel', delete: 'delete', invoice: 'create', fulfil: 'create', 'create-delivery': 'create', 'create-receipt': 'create', 'record-response': 'edit', 'to-order': 'create', close: 'submit', reopen: 'edit'};
const MANUFACTURING_ACTIONS = {release: 'submit', produce: 'submit', issue: 'submit', close: 'submit', cancel: 'cancel', scrap: 'submit'};
const RECON_ACTIONS = {'data-recon-cancel-rec': 'cancel', 'data-recon-delete-rec': 'delete'};
const PAYMENT_ACTIONS = {'data-pay-cancel-rec': 'cancel', 'data-pay-delete-rec': 'delete'};
const JOB_ACTIONS = {'data-jr-cancel': 'cancel', 'data-jr-delete': 'delete', 'data-jr-reverse': 'cancel'};

const action = (value) => String(value || '').split(':')[0].toLowerCase();

export function hrmAction(name) {
  const key = action(name);
  if (key === 'calculate') return 'edit';
  if (key.startsWith('approve') || key.startsWith('reject')) return 'approve';
  if (key === 'pay') return 'submit';
  if (key.startsWith('cancel') || key.startsWith('clawback')) return 'cancel';
  if (key.startsWith('delete')) return 'delete';
  return '';
}

export function writeActionsFor(module, page) {
  return (pageActions(module, page) || []).filter((entry) => WRITE_ACTIONS.has(entry));
}

// A refusal must never be reported as success. The decision is computed from
// the same access-store policy used by navigation and forms.
export function guardWrite(module, page, preferred = '') {
  if (!module || !page) return {allowed: false, reason: 'The operation has no business page context.', module, page, action: preferred};
  const supported = writeActionsFor(module, page);
  if (!supported.length) return {allowed: false, reason: `The ${module}/${page} page does not support business writes.`, module, page, action: preferred};
  const permitted = supported.filter((entry) => can(module, page, entry));
  if (!permitted.length) {
    const decision = authorize({module, page, action: preferred || supported[0]});
    return {...decision, allowed: false, reason: decision.reason || `The current role has no write authority on ${module}/${page}.`};
  }
  const chosen = preferred && permitted.includes(preferred) ? preferred : permitted[0];
  return authorize({module, page, action: chosen});
}

export function classifyClick(element) {
  if (!element) return null;
  const data = element.dataset || {};
  if (data.formAction) return {preferred: FORM_ACTIONS[data.formAction] || '', label: data.formAction};
  if (data.taxEntryAction) return {preferred: TAX_ACTIONS[data.taxEntryAction] || '', label: data.taxEntryAction};
  if (data.hrmAction) return {preferred: hrmAction(data.hrmAction), label: data.hrmAction};
  if (data.ordAction) return {preferred: ORDER_ACTIONS[action(data.ordAction)] || '', label: data.ordAction};
  if (data.mfAction) return {preferred: MANUFACTURING_ACTIONS[action(data.mfAction)] || '', label: data.mfAction};
  for (const key of Object.keys(INV_MENU_ACTIONS)) {
    if (data[`invMenu${key.replace(/(^|-)([a-z])/g, (_, __, letter) => letter.toUpperCase())}`] !== undefined) return {preferred: INV_MENU_ACTIONS[key], label: key};
  }
  if (data.reconCancelRec !== undefined) return {preferred: 'cancel', label: 'reconcile cancel'};
  if (data.reconDeleteRec !== undefined) return {preferred: 'delete', label: 'reconcile delete'};
  if (data.payCancelRec !== undefined) return {preferred: 'cancel', label: 'payment cancel'};
  if (data.payDeleteRec !== undefined) return {preferred: 'delete', label: 'payment delete'};
  if (data.jrCancel !== undefined) return {preferred: 'cancel', label: 'journal cancel'};
  if (data.jrDelete !== undefined) return {preferred: 'delete', label: 'journal delete'};
  if (data.jrReverse !== undefined) return {preferred: 'cancel', label: 'journal reverse'};
  if (data.wipReverse !== undefined) return {preferred: 'cancel', label: 'WIP reverse'};
  if (data.taxDetailDelete !== undefined) return {preferred: 'delete', label: 'tax delete'};
  if (data.importConfirm !== undefined) return {preferred: 'create', label: 'import confirm'};
  if (data.periodToggle !== undefined) return {preferred: 'edit', label: 'period lock'};
  if (data.printArchive !== undefined) return {preferred: 'edit', label: 'print format archive'};
  return null;
}

function isReadOnlyForm(form) {
  return form.matches('.filterbar,[data-access-check],[data-ai-chat-form]') || form.hasAttribute('data-read-only-form');
}

export function installWriteGuard({getRoute, isBusinessPortal, notify}) {
  const deny = (decision, message) => {
    if (notify) notify(`${decision.reason || 'The operation is not authorized.'} ${message || 'No business data was changed.'}`);
  };

  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (!isBusinessPortal() || isReadOnlyForm(form)) return;
    const route = getRoute();
    const editing = form.querySelector('[name="editingCode"],[name="editingId"],[name="editingRun"]');
    const preferred = form.dataset.authAction || (editing && editing.value ? 'edit' : (route.code ? 'edit' : 'create'));
    const decision = guardWrite(route.module, route.tab, preferred);
    if (decision.allowed) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    deny(decision, 'The form was not submitted and no record was saved.');
  }, true);

  document.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || !isBusinessPortal()) return;
    const classified = classifyClick(button);
    if (!classified || !classified.preferred) return;
    const route = getRoute();
    const decision = guardWrite(route.module, route.tab, classified.preferred);
    if (decision.allowed) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    deny(decision, 'No record, journal, stock movement or settlement was changed.');
  }, true);
}
