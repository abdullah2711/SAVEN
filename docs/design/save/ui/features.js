// Settings → Features/workflows. Capability activation is business
// configuration, separate from entitlement, permissions and personal views.
// The fixture records every change and never rewrites historical records.
import {
  CAPABILITY_STATE, capabilities, capability, capabilityHistory, entitlement,
  impactFor, isEffectivelyEnabled, preset, presetPreview, setCapability, applyPreset,
  resetCapabilities, registerImpactProvider,
} from './capabilities-store.js';
import {stockBalances, BATCHES, WORK_ORDERS, BOMS, ASSETS} from './ops-model.js';
import {ORDERS, QUOTES, RFQS} from './orders.js';
import {POS_SALES, POS_RETURNS, TILLS} from './pos.js';
import {EMPLOYEES, PAYROLL_RUNS} from './hrm.js';
import {PROJECTS} from './accounting-model.js';
import {BUSINESS_TODAY} from './periods.js';


const openOrder = (row) => !['cancelled', 'fulfilled', 'closed', 'completed', 'rejected', 'converted'].includes(String(row.status || '').toLowerCase());

registerImpactProvider(({capability: cap}) => {
  if (cap.id === 'INV-CORE') {
    const rows = stockBalances();
    const value = Math.round(rows.reduce((n, row) => n + Math.abs(Number(row.value) || 0), 0) * 100) / 100;
    const quantity = Math.round(rows.reduce((n, row) => n + Math.abs(Number(row.qty) || 0), 0) * 100) / 100;
    return [
      {label: 'Stock lines on hand', count: rows.length, blocker: rows.length > 0, hint: 'Reconcile quantity and value before changing stock accounting.'},
      {label: 'Stock quantity', count: quantity, blocker: quantity > 0},
      {label: 'Stock value', amount: value, blocker: Math.abs(value) > 0.004},
    ];
  }
  if (cap.id === 'INV-BATCHES') {
    const open = BATCHES.filter((b) => b.status !== 'blocked' && Number(b.remaining) > 0.004);
    return [{label: 'Open batches', count: open.length, blocker: open.length > 0}];
  }
  if (cap.id === 'INV-MFG' || cap.id === 'MFG-ADV') {
    const open = WORK_ORDERS.filter((w) => !['closed', 'completed', 'cancelled'].includes(String(w.status || '').toLowerCase()));
    return [
      {label: 'Open work orders', count: open.length, blocker: open.length > 0},
      {label: 'Saved BOMs', count: BOMS.length},
    ];
  }
  if (cap.id === 'ASSET-CORE' || cap.id === 'ASSET-ADV') {
    return [{label: 'Assets in register', count: ASSETS.length, blocker: ASSETS.length > 0, hint: 'Asset cost and depreciation must remain reconcilable.'}];
  }
  if (cap.id === 'SELL-QUOTES') {
    const quotes = QUOTES.filter(openOrder);
    const orders = ORDERS.filter((o) => o.module === 'sales' && openOrder(o));
    return [{label: 'Open quotations', count: quotes.length, blocker: quotes.length > 0}, {label: 'Open sales orders', count: orders.length, blocker: orders.length > 0}];
  }
  if (cap.id === 'BUY-ORDERS') {
    const rfqs = RFQS.filter(openOrder);
    const orders = ORDERS.filter((o) => o.module === 'purchases' && openOrder(o));
    return [{label: 'Open RFQs', count: rfqs.length, blocker: rfqs.length > 0}, {label: 'Open purchase orders', count: orders.length, blocker: orders.length > 0}];
  }
  if (cap.id === 'POS-CORE' || cap.id === 'POS-SESSIONS') {
    const tills = TILLS.filter((t) => t.status === 'open');
    return [{label: 'Completed POS sales', count: POS_SALES.length, blocker: POS_SALES.length > 0}, {label: 'POS returns', count: POS_RETURNS.length, blocker: POS_RETURNS.length > 0}, {label: 'Open till sessions', count: tills.length, blocker: tills.length > 0}];
  }
  if (cap.id === 'PROJ-BASIC' || cap.id === 'PROJ-ADV') {
    const open = PROJECTS.filter((p) => String(p.status || 'active').toLowerCase() !== 'closed');
    return [{label: 'Open projects', count: open.length, blocker: open.length > 0}];
  }
  if (cap.id === 'PEOPLE-PAYROLL') {
    const runs = PAYROLL_RUNS.filter((r) => !['paid', 'cancelled'].includes(String(r.status || '').toLowerCase()));
    return [{label: 'Employees', count: EMPLOYEES.length, blocker: EMPLOYEES.length > 0}, {label: 'Open payroll runs', count: runs.length, blocker: runs.length > 0}];
  }
  return [];
});

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const badge = (text, kind = '') => `<span class="badge ${kind}">${esc(text)}</span>`;
const scopeLabel = (cap) => cap.launch === 'subsequent' ? 'Subsequent release' : 'Launch';
const transitionLabel = (cap) => cap.transition.replaceAll('-', ' ');
const stateText = (cap) => isEffectivelyEnabled(cap.id) ? 'Enabled' : 'Not enabled';

const UI = {
  open: '',
  preset: '',
  presetPreview: '',
  reason: '',
  date: BUSINESS_TODAY,
  review: false,
};
if (!UI.date) UI.date = BUSINESS_TODAY;

function entitlementRows() {
  const e = entitlement();
  const price = (value) => Number(value || 0).toLocaleString('en-US');
  const range = (item) => item ? `PKR ${price(item.min)}–${price(item.max)} / ${item.period}${item.unit ? ' · ' + item.unit : ''}` : 'Owner decision pending';
  return [
    ['Business subscription', range(e.model.baseSubscription), 'Includes one named user; indicative range'],
    ['Extra named user', range(e.model.extraUser), 'Per additional named user; indicative range'],
    ['General integrations', e.model.integrationsAddon ? `PKR ${price(e.model.integrationsAddon.amount)}+ / ${e.model.integrationsAddon.period} · ${e.model.integrationsAddon.unit}` : 'Owner decision pending', 'Charged once per business, not per user'],
    ['AI named seat', range(e.model.aiSeat), 'Budget is separate from the seat'],
    ['AI budget units', String(e.model.aiBudgetUnits), 'Illustrative usage allowance; no paid fallback'],
    ['Base users / extra seats', `${e.model.baseUsers} / ${e.model.extraSeats}`, 'Design allocation, not a price'],
    ['Statutory connectors', e.model.statutoryConnectorAllocation === 'owner-commercial-decision-pending' ? 'Owner decision pending' : String(e.model.statutoryConnectorAllocation), 'FBR/PRA packaging is commercial policy'],
  ];
}

function presetTable() {
  const rows = (CAPABILITY_STATE.preset ? [preset(CAPABILITY_STATE.preset)] : []).filter(Boolean);
  const presets = ['services', 'trading', 'retail', 'production', 'projects'].map((id) => preset(id));
  return `<section class="panel">
    <div class="panel-head"><h2>Starter presets</h2><span class="badge">Same engine, different capabilities</span></div>
    <div class="table-scroll"><table><thead><tr><th>Preset</th><th>Best for</th><th class="numeric">Capabilities</th><th>Current</th><th></th></tr></thead><tbody>
      ${presets.map((p) => `<tr><td><strong>${esc(p.name)}</strong></td><td>${esc(p.description)}</td><td class="numeric">${p.capabilities.length}</td><td>${CAPABILITY_STATE.preset === p.id ? badge('Current', 'good') : '—'}</td><td><button type="button" class="text-button" data-feature-preset="${esc(p.id)}">Preview preset</button></td></tr>`).join('')}
    </tbody></table></div>
    ${UI.presetPreview ? (() => {
      const p = preset(UI.presetPreview);
      const preview = presetPreview(UI.presetPreview);
      return `<div class="panel-body"><div class="section-title">${esc(p.name)} preset preview</div>
        <p class="form-note">Applying the preset changes only the capabilities below. Open work is checked before any accounting-sensitive change; a blocked change needs resolution or a future effective date.</p>
        <div class="table-scroll"><table><thead><tr><th>Capability</th><th>Scope</th><th>Now</th><th>After</th><th>Transition</th><th>Open work</th></tr></thead><tbody>${preview.changes.map((c) => `<tr><td>${esc(c.name)}</td><td>${esc(c.launch === 'subsequent' ? 'Subsequent release' : 'Launch')}</td><td>${c.from ? 'Enabled' : 'Not enabled'}</td><td>${c.to ? 'Enabled' : 'Not enabled'}</td><td>${esc(c.transition.replaceAll('-', ' '))}</td><td>${(c.impacts || []).length ? `<span class="badge warn">${esc(c.impacts.map((row) => `${row.label} ${row.count || money(row.amount)}`).join('; '))}</span>` : '—'}</td></tr>`).join('') || '<tr><td colspan="6">This preset already matches the current capabilities.</td></tr>'}</tbody></table></div>
        <div class="form-grid">
          <label>Effective date<input type="date" data-feature-preset-date value="${esc(UI.date)}" min="${esc(BUSINESS_TODAY)}"></label>
          <label class="wide">Reason<input data-feature-preset-reason maxlength="160" value="${esc(UI.reason)}" placeholder="Why this business is adopting the preset"></label>
        </div>
        <div class="related"><button type="button" class="button primary" data-feature-preset-apply="${esc(UI.presetPreview)}">Apply ${esc(p.name)} preset</button><button type="button" class="button" data-feature-preset-cancel>Cancel</button></div>
      </div>`;
    })() : ''}
  </section>`;
}

function capabilityTable() {
  const rows = capabilities();
  const suites = [...new Set(rows.map((c) => c.suite))];
  return `<section class="panel">
    <div class="panel-head"><h2>Capability catalogue</h2><div class="related"><span class="badge">${rows.filter((c) => isEffectivelyEnabled(c.id)).length} enabled</span>${CAPABILITY_STATE.preset ? badge('Preset · ' + CAPABILITY_STATE.preset) : ''}</div></div>
    <div class="table-scroll"><table><thead><tr><th>Capability</th><th>Suite</th><th>Scope</th><th>Transition</th><th>State</th><th></th></tr></thead><tbody>
      ${suites.map((suite) => rows.filter((c) => c.suite === suite).map((c) => {
        const enabled = isEffectivelyEnabled(c.id);
        return `<tr><td><strong>${esc(c.name)}</strong><small class="secondary">${esc(c.id)}</small></td><td>${esc(c.suite)}</td><td>${badge(scopeLabel(c), c.launch === 'subsequent' ? 'warn' : '')}</td><td>${esc(transitionLabel(c))}</td><td>${badge(stateText(c), enabled ? 'good' : '')}${c.locked ? '<small class="secondary">Required</small>' : ''}</td><td><button type="button" class="text-button" data-feature-open="${esc(c.id)}">Review</button></td></tr>`;
      }).join('')).join('')}
    </tbody></table></div>
  </section>`;
}

function impactPanel(cap) {
  if (!cap) return '';
  const impact = impactFor(cap.id);
  return `<div class="panel-body"><div class="section-title">Impact and dependencies</div>
    ${impact.length ? `<div class="silent-chips">${impact.map((row) => `<span class="badge ${row.blocker && (row.count > 0 || Math.abs(row.amount) > 0.004) ? 'warn' : ''}">${esc(row.label)} · ${row.count ? esc(String(row.count)) : money(row.amount)}${row.blocker ? ' · must resolve' : ''}</span>`).join('')}</div>` : '<p class="form-note">No open-work provider is registered for this capability. The backend must still perform the same impact check against authoritative records.</p>'}
    <p class="form-note">${cap.dependencies.length ? `Depends on ${cap.dependencies.map((id) => esc(capability(id)?.name || id)).join(', ')}.` : 'No capability dependencies.'} ${cap.launch === 'subsequent' ? 'This is retained subsequent-release scope, not a launch gate.' : ''}</p>
  </div>`;
}

function detailPanel() {
  const cap = capability(UI.open);
  if (!cap) return '';
  const enabled = isEffectivelyEnabled(cap.id);
  return `<section class="panel">
    <div class="panel-head"><h2>${esc(cap.name)}</h2><div class="related">${badge(cap.id)}${badge(scopeLabel(cap), cap.launch === 'subsequent' ? 'warn' : '')}${badge(enabled ? 'Enabled' : 'Not enabled', enabled ? 'good' : '')}</div></div>
    <div class="panel-body"><p>${esc(cap.description)}</p>
      <div class="record-summary">
        <div><small>Transition</small>${esc(transitionLabel(cap))}</div>
        <div><small>Entitlement</small>${esc(cap.entitlement)}</div>
        <div><small>Required</small>${cap.locked ? 'Foundational — cannot be disabled' : 'Configurable'}</div>
        <div><small>Pages</small>${cap.pages.length ? esc(cap.pages.slice(0, 4).join(', ')) + (cap.pages.length > 4 ? '…' : '') : 'Contextual only'}</div>
        <div><small>Preservation</small>${esc(cap.preserve)}</div>
      </div>
    </div>
    ${impactPanel(cap)}
    <div class="panel-body"><div class="form-grid">
      <label>Effective date<input type="date" data-feature-date value="${esc(UI.date)}" min="${esc(BUSINESS_TODAY)}"></label>
      <label class="wide">Reason<input data-feature-reason maxlength="160" value="${esc(UI.reason)}" placeholder="Why this capability is changing"></label>
      ${cap.launch === 'subsequent' && !enabled ? `<label class="check-inline wide"><input type="checkbox" data-feature-review ${UI.review ? 'checked' : ''}> I understand this enables retained subsequent-release scope for review.</label>` : ''}
    </div>
    <div class="related">${cap.locked ? '<span class="badge good">Foundational · always enabled</span>' : `<button type="button" class="button primary" data-feature-apply="${esc(cap.id)}" data-feature-target="${enabled ? 'disable' : 'enable'}">${enabled ? 'Disable capability' : 'Enable capability'}</button>`}<button type="button" class="button" data-feature-close>Close</button></div>
    <p class="form-note">Changes are session-only in this fixture, recorded with actor, reason, preceding state, effective date and policy version. Historical records are never rewritten.</p></div>
  </section>`;
}

function historyPanel() {
  const rows = capabilityHistory().slice(-15).reverse();
  return `<section class="panel">
    <div class="panel-head"><h2>Configuration history</h2><span class="badge">${capabilityHistory().length} recorded changes</span></div>
    ${rows.length ? `<div class="table-scroll"><table><thead><tr><th>When</th><th>Actor</th><th>Capability</th><th>Change</th><th>Effective</th><th>Reason</th><th class="numeric">Version</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.at.replace('T', ' ').slice(0, 16))}</td><td>${esc(r.actor)}</td><td>${esc(r.capabilityName || r.capability)}</td><td>${r.from ? 'Enabled' : 'Not enabled'} → ${r.to ? 'Enabled' : 'Not enabled'}</td><td>${esc(r.effectiveDate)}</td><td>${esc(r.reason)}</td><td class="numeric">${esc(String(r.policyVersion))}</td></tr>`).join('')}</tbody></table></div>` : '<div class="panel-body"><p class="form-note">No capability change has been recorded in this session.</p></div>'}
  </section>`;
}

export function featureView() {
  return `<div class="silent-chips"><span class="badge">Four independent layers</span><span class="badge">Entitlement</span><span class="badge">Capability</span><span class="badge">Permission</span><span class="badge">Preference</span></div>
    <section class="panel"><div class="panel-head"><h2>Commercial entitlement</h2><span class="badge">Read-only in this fixture</span></div>
      <div class="table-scroll"><table><thead><tr><th>Item</th><th>Allocation</th><th>Basis</th></tr></thead><tbody>${entitlementRows().map(([label, value, basis]) => `<tr><td>${esc(label)}</td><td>${esc(value)}</td><td>${esc(basis)}</td></tr>`).join('')}</tbody></table></div>
      <div class="panel-body"><p class="form-note">Entitlement never grants permissions. A role cannot open a capability the business is not entitled to. Prices, statutory connector packaging and AI budget remain owner/commercial decisions.</p></div>
    </section>
    ${presetTable()}
    ${capabilityTable()}
    ${detailPanel()}
    ${historyPanel()}`;
}

export function bindFeatures({rerender, notify}) {
  document.querySelectorAll('[data-feature-open]').forEach((b) => b.addEventListener('click', () => {
    UI.open = b.dataset.featureOpen; UI.reason = ''; UI.date = BUSINESS_TODAY; UI.review = false; rerender();
  }));
  document.querySelector('[data-feature-close]')?.addEventListener('click', () => { UI.open = ''; rerender(); });
  document.querySelectorAll('[data-feature-preset]').forEach((b) => b.addEventListener('click', () => {
    UI.presetPreview = b.dataset.featurePreset; UI.reason = ''; UI.date = BUSINESS_TODAY; rerender();
  }));
  document.querySelector('[data-feature-preset-cancel]')?.addEventListener('click', () => { UI.presetPreview = ''; rerender(); });
  document.querySelector('[data-feature-preset-apply]')?.addEventListener('click', () => {
    const date = document.querySelector('[data-feature-preset-date]')?.value || BUSINESS_TODAY;
    const reason = document.querySelector('[data-feature-preset-reason]')?.value || '';
    try {
      applyPreset(UI.presetPreview, {reason, effectiveDate: date});
      UI.presetPreview = ''; UI.reason = ''; UI.date = BUSINESS_TODAY;
      notify('Feature preset applied and recorded. Historical records were not changed.');
      rerender();
    } catch (error) { notify(error.message); }
  });
  document.querySelector('[data-feature-apply]')?.addEventListener('click', (b) => {
    const id = b.currentTarget.dataset.featureApply;
    const target = b.currentTarget.dataset.featureTarget === 'enable';
    const date = document.querySelector('[data-feature-date]')?.value || BUSINESS_TODAY;
    const reason = document.querySelector('[data-feature-reason]')?.value || '';
    const review = Boolean(document.querySelector('[data-feature-review]')?.checked);
    try {
      setCapability(id, target, {reason, effectiveDate: date, review});
      UI.reason = ''; UI.date = BUSINESS_TODAY; UI.review = false;
      notify(`${capability(id)?.name || id} ${target ? 'enabled' : 'disabled'} and recorded.`);
      rerender();
    } catch (error) { notify(error.message); }
  });
  document.querySelector('[data-feature-reset]')?.addEventListener('click', () => {
    resetCapabilities();
    UI.open = ''; UI.presetPreview = ''; UI.reason = ''; UI.date = BUSINESS_TODAY;
    notify('Demo capabilities reset to the launch demonstration set.');
    rerender();
  });
}
