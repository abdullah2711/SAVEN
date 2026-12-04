// Reusable business-intelligence visualization primitives.
//
// This module is deliberately independent of any accounting, Studio or Ops
// model. Core dashboards, Studio application dashboards and future backend
// datasets compose the same panels, tiles, charts and tables. All styling is
// class-based because the design preview enforces a strict style-src policy;
// no generated markup may contain inline style attributes.
import {escape as e} from './model.js';

export const money = (value) => Number(value || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
export const integer = (value) => Number(value || 0).toLocaleString('en-US');
export const pct = (value, digits = 1) => `${Number(value || 0).toFixed(digits)}%`;
export const round2 = (value) => { const n = Math.round((Number(value) || 0) * 100) / 100; return Object.is(n, -0) ? 0 : n; };

export function compactMoney(value) {
  const n = Number(value || 0);
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (abs >= 1000000000) return `${sign}PKR ${(abs / 1000000000).toFixed(2)}B`;
  if (abs >= 1000000) return `${sign}PKR ${(abs / 1000000).toFixed(2)}M`;
  if (abs >= 100000) return `${sign}PKR ${(abs / 1000).toFixed(0)}K`;
  return `${sign}PKR ${money(abs)}`;
}

export function shortMoney(value) {
  const n = Number(value || 0);
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (abs >= 1000000000) return `${sign}${(abs / 1000000000).toFixed(1)}B`;
  if (abs >= 1000000) return `${sign}${(abs / 1000000).toFixed(1)}M`;
  if (abs >= 1000) return `${sign}${(abs / 1000).toFixed(abs >= 100000 ? 0 : 1)}K`;
  return `${sign}${abs.toFixed(0)}`;
}

export const seriesClass = (index) => `dash-series-${(Number(index) % 7) + 1}`;
export const seriesVar = (index) => `var(--dash-series-${(Number(index) % 7) + 1})`;

export function widthClass(value) {
  const n = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  return `dash-w-${n}`;
}

export function chartHeight(span) {
  const n = Number(span) || 6;
  if (n <= 5) return 560;
  if (n === 6) return 420;
  if (n === 7) return 360;
  if (n === 8) return 320;
  if (n === 9 || n === 10) return 280;
  return 230;
}

export function spanClass(span) {
  const n = [3, 4, 5, 6, 7, 8, 9, 10, 12].includes(Number(span)) ? Number(span) : 6;
  return `dash-span-${n}`;
}

export function panel(title, content, {span = 6, hint = '', action = '', className = ''} = {}) {
  return `<section class="dash-panel ${spanClass(span)} ${className}"><div class="dash-panel-head"><div><h3>${e(title)}</h3>${hint ? `<p>${e(hint)}</p>` : ''}</div>${action}</div><div class="dash-panel-body">${content}</div></section>`;
}

export function emptyState(text, {title = '', action = ''} = {}) {
  return `<div class="dash-empty">${title ? `<strong>${e(title)}</strong>` : ''}<span>${e(text)}</span>${action}</div>`;
}

export function metricTile({label, display, detail = '', movement = '', tone = '', compare = '', route = '', routeAttr = 'data-dash-route', title = '', spark = ''}) {
  const body = `<span class="dash-metric-label">${e(label)}</span><span class="dash-metric-value numeric">${e(display)}</span>${spark}<span class="dash-metric-foot">${movement ? `<span class="dash-movement ${tone}">${e(movement)}</span>` : ''}${compare ? `<small class="dash-compare">${e(compare)}</small>` : ''}<span class="dash-metric-detail">${e(detail)}</span></span>`;
  if (!route) return `<article class="dash-metric">${body}</article>`;
  return `<button type="button" class="dash-metric" ${routeAttr}="${e(route)}" title="${e(title || label)}">${body}</button>`;
}

export function metricStrip(items) {
  const list = items.filter(Boolean);
  if (!list.length) return '';
  return `<div class="dash-metric-strip dash-metrics-${Math.min(list.length, 6)}">${list.join('')}</div>`;
}

export function sparkline(values, {tone = 'positive'} = {}) {
  const list = (values || []).map(Number).filter((v) => Number.isFinite(v));
  if (list.length < 2) return '';
  const width = 92, height = 24, pad = 2;
  const max = Math.max(...list), min = Math.min(...list), span = max - min || 1;
  const points = list.map((value, index) => `${pad + (index / (list.length - 1)) * (width - pad * 2)},${height - pad - ((value - min) / span) * (height - pad * 2)}`).join(' ');
  return `<svg class="dash-spark ${e(tone)}" viewBox="0 0 ${width} ${height}" aria-hidden="true"><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

export function kpiStack(items, {columns = 2} = {}) {
  const count = [1, 2, 3, 4].includes(Number(columns)) ? Number(columns) : 2;
  return `<div class="dash-kpi-stack dash-kpi-cols-${count}">${items.map((item) => `<div class="${item.className || ''}"><span>${e(item.label)}</span><strong class="numeric ${item.tone || ''}">${e(item.display)}</strong>${item.detail ? `<small>${e(item.detail)}</small>` : ''}</div>`).join('')}</div>`;
}

export function dataTable(headers, rows, {routeKey = 'route', routeAttr = 'data-dash-route', empty = 'No records in this period.', footer = null, className = ''} = {}) {
  if (!rows.length) return emptyState(empty);
  const head = headers.map((h) => `<th scope="col" class="${h.numeric ? 'numeric' : ''} ${h.className || ''}">${e(h.label)}</th>`).join('');
  const body = rows.map((row) => `<tr ${row[routeKey] ? `class="row-link" ${routeAttr}="${e(row[routeKey])}" tabindex="0"` : ''}>${headers.map((h) => `<td class="${h.numeric ? 'numeric' : ''} ${h.className || ''}">${h.render ? h.render(row) : e(row[h.key] ?? '')}</td>`).join('')}</tr>`).join('');
  const foot = footer ? `<tfoot><tr>${footer.map((cell, index) => `<td class="${headers[index]?.numeric ? 'numeric' : ''}">${cell}</td>`).join('')}</tr></tfoot>` : '';
  return `<div class="table-scroll dash-table-wrap"><table class="dash-table ${className}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table></div>`;
}

function niceStep(span, count) {
  const raw = Math.max(Number(span) || 0, 1) / Math.max(count, 1);
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
  const normalized = raw / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function axisScale(values, count = 4) {
  const list = values.map(Number).filter((v) => Number.isFinite(v));
  let lo = Math.min(0, ...list);
  let hi = Math.max(0, ...list);
  if (lo === hi) hi = lo + 1;
  if (lo < 0 && Math.abs(lo) < (hi - lo) * 0.06) lo = 0;
  const step = niceStep(hi - lo, count);
  const start = Math.floor(lo / step) * step;
  const end = Math.ceil(hi / step) * step;
  const ticks = [];
  for (let value = start; value <= end + step / 2; value += step) ticks.push(round2(value));
  return {start, end: end === start ? start + step : end, ticks};
}

let chartSequence = 0;
export function lineChart(series, labels, {format = shortMoney, tipFormat = format, height: requestedHeight = 250, ariaLabel = ''} = {}) {
  const list = (series || []).filter((s) => s && (s.values || []).length);
  if (!list.length || !labels.length) return emptyState('No trend data is available for this period.');
  const narrow = typeof window !== 'undefined' && window.matchMedia('(max-width: 1000px)').matches;
  const height = narrow ? Math.round(requestedHeight * 1.3) : requestedHeight;
  const chartId = `dash-area-${++chartSequence}`;
  const width = 900;
  const pad = {top: 18, right: 18, bottom: 30, left: 54};
  const {start, end, ticks} = axisScale(list.flatMap((s) => s.values), 4);
  const span = end - start || 1;
  const x = (index) => pad.left + (index / Math.max(1, labels.length - 1)) * (width - pad.left - pad.right);
  const y = (value) => pad.top + (1 - (value - start) / span) * (height - pad.top - pad.bottom);
  const zeroY = y(0);
  const grid = ticks.map((value) => `<line x1="${pad.left}" y1="${y(value)}" x2="${width - pad.right}" y2="${y(value)}" class="dash-gridline"/><text x="${pad.left - 10}" y="${y(value) + 3}" text-anchor="end" class="dash-axis">${e(format(value))}</text>`).join('');
  const paths = list.map((line, lineIndex) => {
    const color = seriesVar(lineIndex);
    const points = line.values.map((value, index) => `${x(index)},${y(value)}`).join(' ');
    const area = lineIndex === 0 ? `<path d="M ${x(0)} ${zeroY} L ${line.values.map((value, index) => `${x(index)} ${y(value)}`).join(' L ')} L ${x(line.values.length - 1)} ${zeroY} Z" fill="url(#${chartId}-${lineIndex})"/>` : '';
    const dots = line.values.map((value, index) => `<circle cx="${x(index)}" cy="${y(value)}" r="2.8" fill="${color}" class="dash-point" data-dash-tip="${e(`${labels[index]} · ${line.label}: ${tipFormat(value)}`)}"><title>${e(`${labels[index]} · ${line.label}: ${tipFormat(value)}`)}</title></circle>`).join('');
    return `${area}<polyline points="${points}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}`;
  }).join('');
  const xs = labels.map((label, index) => `<text x="${x(index)}" y="${height - 8}" text-anchor="middle" class="dash-axis">${e(String(label).split(' ')[0])}</text>`).join('');
  const defs = list.map((line, index) => `<linearGradient id="${chartId}-${index}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${seriesVar(index)}" stop-opacity=".14"/><stop offset="1" stop-color="${seriesVar(index)}" stop-opacity="0"/></linearGradient>`).join('');
  const legend = list.map((line, index) => `<span><i class="dash-key ${seriesClass(index)}"></i>${e(line.label)}</span>`).join('');
  return `<div class="dash-chart-wrap"><div class="dash-legend">${legend}</div><svg class="dash-chart ${narrow ? 'dash-chart-mobile' : ''}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${e(ariaLabel || list.map((line) => line.label).join(' and ') + ' trend')}"><defs>${defs}</defs>${grid}<line x1="${pad.left}" y1="${zeroY}" x2="${width - pad.right}" y2="${zeroY}" class="dash-zero"/>${paths}${xs}</svg><div class="dash-tooltip" data-dash-tooltip></div></div>`;
}

export function waterfallChart(items, {format = shortMoney, tipFormat = format, height: requestedHeight = 270, ariaLabel = 'Financial movement waterfall'} = {}) {
  if (!items.length) return emptyState('No movement data is available for this period.');
  const narrow = typeof window !== 'undefined' && window.matchMedia('(max-width: 1000px)').matches;
  const height = narrow ? Math.round(requestedHeight * 1.3) : requestedHeight;
  let running = 0;
  const bars = items.map((item) => {
    const start = item.type === 'total' ? 0 : running;
    const end = item.type === 'total' ? Number(item.value || 0) : running + Number(item.value || 0);
    running = end;
    return {...item, start, end, low: Math.min(start, end), high: Math.max(start, end)};
  });
  const width = 900;
  const pad = {top: 24, right: 16, bottom: 46, left: 54};
  const {start, end, ticks} = axisScale(bars.flatMap((bar) => [bar.low, bar.high]), 4);
  const span = end - start || 1;
  const x = (index) => pad.left + (index / bars.length) * (width - pad.left - pad.right);
  const barWidth = Math.min(78, (width - pad.left - pad.right) / bars.length * .54);
  const y = (value) => pad.top + (1 - (value - start) / span) * (height - pad.top - pad.bottom);
  const grid = ticks.map((value) => `<line x1="${pad.left}" y1="${y(value)}" x2="${width - pad.right}" y2="${y(value)}" class="dash-gridline"/><text x="${pad.left - 10}" y="${y(value) + 3}" text-anchor="end" class="dash-axis">${e(format(value))}</text>`).join('');
  const content = bars.map((bar, index) => {
    const top = y(bar.high), heightPx = Math.max(2, y(bar.low) - top), centerX = x(index) + (width - pad.left - pad.right) / bars.length / 2;
    const color = bar.type === 'total' ? 'var(--dash-waterfall-total)' : bar.value >= 0 ? 'var(--dash-positive)' : 'var(--dash-negative)';
    const valueY = bar.value >= 0 ? Math.max(12, top - 7) : Math.min(height - 14, y(bar.low) + 13);
    return `<rect x="${centerX - barWidth / 2}" y="${top}" width="${barWidth}" height="${heightPx}" rx="3" fill="${color}" data-dash-tip="${e(`${bar.label}: ${tipFormat(bar.value)}`)}"><title>${e(`${bar.label}: ${tipFormat(bar.value)}`)}</title></rect><text x="${centerX}" y="${height - 24}" text-anchor="middle" class="dash-axis">${e(bar.label)}</text><text x="${centerX}" y="${valueY}" text-anchor="middle" class="dash-axis dash-waterfall-value">${e(format(bar.value))}</text>`;
  }).join('');
  return `<div class="dash-chart-wrap"><svg class="dash-chart ${narrow ? 'dash-chart-mobile' : ''}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${e(ariaLabel)}">${grid}<line x1="${pad.left}" y1="${y(0)}" x2="${width - pad.right}" y2="${y(0)}" class="dash-zero"/>${content}</svg><div class="dash-tooltip" data-dash-tooltip></div></div>`;
}

export function donutChart(items, {centerFormat = compactMoney, legendFormat = (value) => `PKR ${money(value)}`, tipFormat = legendFormat, totalLabel = 'Total', maxSegments = 6} = {}) {
  let list = (items || []).filter((item) => Number(item.value) > 0);
  if (!list.length) return emptyState('No composition data is available for this period.');
  if (list.length > maxSegments) {
    const head = list.slice(0, maxSegments - 1);
    const other = list.slice(maxSegments - 1).reduce((sum, item) => sum + Number(item.value), 0);
    list = [...head, {label: 'Other', value: other}];
  }
  const total = list.reduce((sum, item) => sum + Number(item.value), 0);
  const radius = 62, circumference = 2 * Math.PI * radius, center = 90;
  let offset = 0;
  const segments = list.map((item, index) => {
    const length = total ? (Number(item.value) / total) * circumference : 0;
    const segment = `<circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="${seriesVar(index)}" stroke-width="14" stroke-dasharray="${length} ${circumference - length}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${center} ${center})" data-dash-tip="${e(`${item.label}: ${tipFormat(item.value)} · ${pct(total ? (item.value / total) * 100 : 0)}`)}"><title>${e(`${item.label}: ${tipFormat(item.value)} · ${pct(total ? (item.value / total) * 100 : 0)}`)}</title></circle>`;
    offset += length;
    return segment;
  }).join('');
  return `<div class="dash-donut"><svg viewBox="0 0 180 180" role="img" aria-label="${e(totalLabel)} composition"><circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="var(--dash-track)" stroke-width="14"/>${segments}<text x="${center}" y="${center - 4}" text-anchor="middle" class="dash-donut-total">${e(centerFormat(total))}</text><text x="${center}" y="${center + 13}" text-anchor="middle" class="dash-axis">${e(totalLabel)}</text></svg><div class="dash-legend dash-legend-column">${list.map((item, index) => `<div><i class="dash-key ${seriesClass(index)}"></i><span>${e(item.label)}</span><strong>${e(legendFormat(item.value))}</strong><small>${pct(total ? (item.value / total) * 100 : 0)}</small></div>`).join('')}</div></div>`;
}

export function barList(items, {format = (value) => `PKR ${money(value)}`, empty = 'No ranked data is available for this period.'} = {}) {
  const list = (items || []).filter((item) => Number(item.value) >= 0);
  if (!list.length) return emptyState(empty);
  const max = Math.max(...list.map((item) => Number(item.value) || 0), 1);
  return `<div class="dash-bar-list">${list.map((item, index) => `<div class="dash-bar-row"><span class="dash-bar-label">${e(item.label)}${item.detail ? `<small>${e(item.detail)}</small>` : ''}</span><span class="dash-bar-track"><i class="dash-bar-fill ${seriesClass(item.series ?? index)} ${widthClass((Number(item.value) / max) * 100)}"></i></span><strong class="numeric">${e(item.display || format(item.value))}</strong></div>`).join('')}</div>`;
}
