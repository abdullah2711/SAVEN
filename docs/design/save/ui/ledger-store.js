// Session ledger. Modules that are not part of the invoice/payment registers
// (assets, production, payroll) post balanced journals here. The design fixture
// keeps every posting in memory and never writes to storage.
import {registerArray} from './transaction.js';

export const SESSION_JOURNALS = [];
registerArray(SESSION_JOURNALS, 'session-journals');

// The screens own the complete posted-journal view (fixture + session documents
// + module journals). Other modules use this provider for the same authoritative
// reconciliation instead of rebuilding a partial subset.
let journalProvider = null;
export function setJournalProvider(fn) { journalProvider = typeof fn === 'function' ? fn : null; }
export function sessionLedgerDocs() { return journalProvider ? journalProvider() : []; }

const money = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function postJournal({id, date, narrative, party = '', source = 'Journal', subtype = 'Journal', docType = 'journal', due = '', allocations = [], documentId = '', links = {}, lines = [], reference = '', location = '', project = '', metadata = {}}) {
  if (!id || !date || !narrative) throw new Error('A journal needs an id, date and narrative.');
  const clean = (lines || []).map((l) => ({account: l.account, debit: money(l.debit), credit: money(l.credit), party: l.party || '', project: l.project || '', location: l.location || '', costCentre: l.costCentre || '', description: l.description || '', sourceDocument: l.sourceDocument || '', sourceLine: l.sourceLine || '', stockMove: l.stockMove || '', movementId: l.movementId || '', dimensions: l.dimensions ? {...l.dimensions} : undefined})).filter((l) => l.account && (l.debit || l.credit));
  const debit = money(clean.reduce((n, l) => n + l.debit, 0));
  const credit = money(clean.reduce((n, l) => n + l.credit, 0));
  if (clean.length < 2) throw new Error('A journal needs at least two lines.');
  if (clean.some((l) => l.debit < 0 || l.credit < 0 || (l.debit > 0 && l.credit > 0) || (!l.debit && !l.credit))) throw new Error('Every journal line needs one non-negative debit or one non-negative credit, never both and never a negative value.');
  if (Math.abs(debit - credit) > 0.005) throw new Error(`Journal does not balance: debit ${debit.toFixed(2)}, credit ${credit.toFixed(2)}.`);
  const doc = {id, date, narrative, party, source, subtype, docType, due, allocations, documentId, links, metadata, lines: clean.map((l) => ({...l, debit: l.debit.toFixed(2), credit: l.credit.toFixed(2)})), reference, location, project, session: true};
  const existing = SESSION_JOURNALS.find((d) => d.id === id);
  if (existing) {
    const same = existing.date === doc.date && existing.narrative === doc.narrative && existing.party === doc.party &&
      existing.source === doc.source && existing.subtype === doc.subtype && existing.reference === doc.reference &&
      existing.location === doc.location && existing.project === doc.project &&
      JSON.stringify(existing.lines) === JSON.stringify(doc.lines) && existing.docType === doc.docType;
    if (same) return existing;
    throw new Error(`Journal ${id} already exists with different content. Use a linked reversal or correction; posted history cannot be overwritten.`);
  }
  SESSION_JOURNALS.push(doc);
  return doc;
}

export function reverseJournalsFor(reference, {idPrefix = 'REV', date = '', narrative = '', actor = 'A. Rehman'} = {}) {
  if (!reference || !date) throw new Error('A reversal needs a reference and date.');
  const originals = SESSION_JOURNALS.filter((journal) => journal.reference === reference && !journal.metadata?.reversalOf);
  const created = [];
  for (const original of originals) {
    const id = idPrefix + '-' + original.id;
    if (SESSION_JOURNALS.some((journal) => journal.id === id)) continue;
    const lines = original.lines.map((line) => ({
      account: line.account,
      debit: Number(line.credit || 0),
      credit: Number(line.debit || 0),
      party: line.party,
      project: line.project,
      location: line.location,
      costCentre: line.costCentre,
      description: 'Linked reversal',
      sourceDocument: line.sourceDocument,
      sourceLine: line.sourceLine,
      stockMove: line.stockMove,
      movementId: line.movementId,
      dimensions: line.dimensions,
    }));
    postJournal({id, date, narrative: narrative || `Reversal of ${original.id}`, party: original.party, source: original.source, subtype: 'Reversal', reference, documentId: original.documentId, links: {...original.links, reversalOf: original.id}, lines, actor, metadata: {reversalOf: original.id}});
    created.push(id);
  }
  return created;
}

export function journalsFor(reference) {
  return SESSION_JOURNALS.filter((d) => d.reference === reference);
}

export function nextSessionJournalId(prefix = 'SJV') {
  const n = SESSION_JOURNALS.filter((d) => String(d.id).startsWith(prefix + '-')).length + 1;
  return `${prefix}-${String(n).padStart(4, '0')}`;
}
