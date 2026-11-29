// Shared posting-period state. One source of truth for documents, journals,
// payments and stock so a period locked in Settings cannot still receive work.
export const OPEN_PERIODS = [['2026-11-01', '2026-11-30']];
// The fixture's current business date. Real deployments must use the server's
// authoritative posting date, never a browser clock.
export const BUSINESS_TODAY = '2026-11-30';
const LOCKED_PERIODS = new Set();

export function periodLocked(date = '') {
  if (!date) return LOCKED_PERIODS.size > 0;
  for (const key of LOCKED_PERIODS) {
    const [from, to] = key.split('|');
    if (date >= from && date <= to) return true;
  }
  return false;
}

export function lockPeriod(from, to) {
  LOCKED_PERIODS.add(`${from}|${to}`);
}

export function unlockPeriod(from, to) {
  LOCKED_PERIODS.delete(`${from}|${to}`);
}

export function isOpenPeriod(date) {
  return OPEN_PERIODS.some(([from, to]) => date >= from && date <= to);
}

export function postingProblem(date) {
  if (!date) return 'Choose a posting date.';
  if (date > BUSINESS_TODAY) return 'Do not post a future-dated document.';
  if (!isOpenPeriod(date)) return 'The posting date is outside the open period.';
  if (periodLocked(date)) return 'The posting period is locked. Reopen it before posting.';
  return '';
}
