// One authoritative document line calculation used by editors, posting,
// registers and printing. No consumer may reimplement discount or tax maths.
export const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

export function lineBase(line = {}) {
  return round2((Number(line.qty) || 0) * (Number(line.price) || 0));
}

export function lineDiscount(line = {}) {
  const base = lineBase(line);
  if (line.discountType === 'customPct') return round2(base * (Number(line.discountValue) || 0) / 100);
  if (line.discountType === 'customAmt') return round2(Math.min(Number(line.discountValue) || 0, base));
  if (line.discountType) return round2(base * (Number(line.discountType) || 0) / 100);
  return 0;
}

export function lineNet(line = {}) {
  return round2(lineBase(line) - lineDiscount(line));
}

export function lineTax(line = {}, {taxAfterDiscount = true} = {}) {
  const base = taxAfterDiscount ? lineNet(line) : lineBase(line);
  return round2(base * (Number(line.tax) || 0) / 100);
}

export function lineGross(line = {}, options = {}) {
  return round2(lineNet(line) + lineTax(line, options));
}

export function invoiceTotals(lines = [], {taxAfterDiscount = true} = {}) {
  const base = round2((lines || []).reduce((sum, line) => sum + lineBase(line), 0));
  const discount = round2((lines || []).reduce((sum, line) => sum + lineDiscount(line), 0));
  const net = round2(base - discount);
  const tax = round2((lines || []).reduce((sum, line) => sum + lineTax(line, {taxAfterDiscount}), 0));
  return {base, discount, net, tax, gross: round2(net + tax), rate: 0};
}
