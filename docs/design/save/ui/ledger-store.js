// Session ledger. Modules that are not part of the invoice/payment registers
// (assets, production, payroll) post balanced journals here. The design fixture
// keeps every posting in memory and never writes to storage.
import {registerArray} from './transaction.js';

export const SESSION_JOURNALS = [];
registerArray(SESSION_JOURNALS, 'session-journals');

const money = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function postJournal({id, date, narrative, party = '', source = 'Journal', subtype = 'Journal', lines = [], reference = '', location = '', project = ''}) {
  if (!id || !date || !narrative) throw new Error('A journal needs an id, date and narrative.');
  const clean = (lines || []).map((l) => ({account: l.account, debit: money(l.debit), credit: money(l.credit), party: l.party || '', project: l.project || '', location: l.location || '', costCentre: l.costCentre || '', description: l.description || ''})).filter((l) => l.account && (l.debit || l.credit));
  const debit = money(clean.reduce((n, l) => n + l.debit, 0));
  const credit = money(clean.reduce((n, l) => n + l.credit, 0));
  if (clean.length < 2) throw new Error('A journal needs at least two lines.');
  if (Math.abs(debit - credit) > 0.005) throw new Error(`Journal does not balance: debit ${debit.toFixed(2)}, credit ${credit.toFixed(2)}.`);
  const doc = {id, date, narrative, party, source, subtype, lines: clean.map((l) => ({...l, debit: l.debit.toFixed(2), credit: l.credit.toFixed(2)})), reference, location, project, session: true};
  const i = SESSION_JOURNALS.findIndex((d) => d.id === id);
  if (i >= 0) SESSION_JOURNALS[i] = doc; else SESSION_JOURNALS.push(doc);
  return doc;
}

export function removeJournals(predicate) {
  for (let i = SESSION_JOURNALS.length - 1; i >= 0; i--) if (predicate(SESSION_JOURNALS[i])) SESSION_JOURNALS.splice(i, 1);
}

export function journalsFor(reference) {
  return SESSION_JOURNALS.filter((d) => d.reference === reference);
}

export function nextSessionJournalId(prefix = 'SJV') {
  const n = SESSION_JOURNALS.filter((d) => String(d.id).startsWith(prefix + '-')).length + 1;
  return `${prefix}-${String(n).padStart(4, '0')}`;
}
