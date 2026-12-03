// Document communications: channel configuration, consent, templates and a
// retained delivery log. Nothing here calls an external provider. Every send is
// a local simulation that records what a real adapter would have to do.
import {escape as e} from './model.js';
import {PARTIES} from './accounting-model.js';
import {registerArray, registerValue} from './transaction.js';

const money = (n) => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});

export const COMM_CHANNELS = {
  email: {enabled: true, senderName: 'Northstar Trading', sender: 'accounts@northstar.pk', replyTo: 'accounts@northstar.pk', host: 'smtp.example.invalid', port: 587, security: 'STARTTLS', adapter: 'Not connected — server adapter required'},
  whatsapp: {enabled: false, business: 'Northstar Trading', sender: '+92 300 0000000', provider: 'Not configured', adapter: 'Not connected — provider adapter required'},
};

export const COMM_TEMPLATES = [
  {id: 'CT-INV-EMAIL', name: 'Invoice delivery', channel: 'Email', document: 'Sales invoice', subject: 'Invoice {{number}} from {{company}}', body: 'Dear {{party}},\n\nPlease find invoice {{number}} for {{total}}, due {{due}}.\n\nThank you,\n{{company}}', consent: 'Required', status: 'Active', version: 1},
  {id: 'CT-INV-WA', name: 'Invoice sent — WhatsApp', channel: 'WhatsApp', document: 'Sales invoice', subject: '', body: 'Hello {{party}}, invoice {{number}} for {{total}} has been issued. Due {{due}}. Reply here with any question.', consent: 'Required', status: 'Active', version: 1},
  {id: 'CT-REMINDER', name: 'Payment reminder', channel: 'Email', document: 'Sales invoice', subject: 'Reminder: invoice {{number}}', body: 'Dear {{party}},\n\nThis is a reminder that invoice {{number}} for {{total}} is due on {{due}}.\n\n{{company}}', consent: 'Required', status: 'Active', version: 1},
  {id: 'CT-RECEIPT', name: 'Receipt confirmation', channel: 'Email', document: 'Sales receipt', subject: 'Receipt for {{number}}', body: 'Dear {{party}},\n\nWe have received your payment against {{number}}. Thank you.\n\n{{company}}', consent: 'Required', status: 'Active', version: 1},
];

export const COMM_LOG = [
  {id: 'MSG-2026-0001', at: '2026-11-30 09:14', channel: 'Email', template: 'Invoice delivery', recipient: 'Atlas Studio <billing@atlas.example>', party: 'Atlas Studio', document: 'INV-2026-0041', consent: 'Granted', status: 'delivered', attempts: 1, detail: 'Simulated adapter acceptance. No external message was sent.', correlation: 'CORR-COMM-0001'},
  {id: 'MSG-2026-0002', at: '2026-11-30 10:02', channel: 'Email', template: 'Payment reminder', recipient: 'Orbit Retail <ap@orbit.example>', party: 'Orbit Retail', document: 'INV-2026-0038', consent: 'Granted', status: 'failed', attempts: 2, detail: 'Simulated temporary adapter failure. Retry is a new linked attempt.', correlation: 'CORR-COMM-0002'},
  {id: 'MSG-2026-0003', at: '2026-11-30 11:26', channel: 'WhatsApp', template: 'Invoice sent — WhatsApp', recipient: 'Harbour Textiles <+92 300 1111111>', party: 'Harbour Textiles', document: 'INV-2026-0036', consent: 'Withdrawn', status: 'blocked', attempts: 0, detail: 'Consent withdrawn for this channel; nothing was queued.', correlation: 'CORR-COMM-0003'},
];

export const COMM_CONSENT = [
  {party: 'Atlas Studio', channel: 'Email', status: 'Granted', basis: 'Existing customer — invoice delivery', source: 'Sales order SO-2026-0031', at: '2026-10-04'},
  {party: 'Orbit Retail', channel: 'Email', status: 'Granted', basis: 'Existing customer — invoice delivery', source: 'Signed quotation QT-2026-0028', at: '2026-09-18'},
  {party: 'Harbour Textiles', channel: 'WhatsApp', status: 'Withdrawn', basis: 'Customer request', source: 'Support request SR-2026-014', at: '2026-11-22'},
  {party: 'Meridian Clinic', channel: 'WhatsApp', status: 'Granted', basis: 'Existing customer — collection reminder', source: 'Counter confirmation', at: '2026-11-02'},
];
registerArray(COMM_LOG, 'communication-log');
registerArray(COMM_CONSENT, 'communication-consent');

let seq = 4;
registerValue(() => seq, (value) => { seq = Number(value) || 4; }, 'communication-sequence');
const nextId = () => 'MSG-2026-' + String(seq++).padStart(4, '0');
const consentOf = (party, channel) => (COMM_CONSENT.filter((c) => c.party === party && c.channel === channel).at(-1) || {}).status || 'Not recorded';
const badge = (status) => {
  const cls = /delivered|granted|active|ready/i.test(status) ? 'good' : /failed|withdrawn|blocked|disabled/i.test(status) ? 'warn' : '';
  return `<span class="badge ${cls}">${e(status)}</span>`;
};
const activeTemplates = (channel) => COMM_TEMPLATES.filter((t) => t.status === 'Active' && (!channel || t.channel === channel));

export function communicationsView(invoiceRows, section = 'overview') {
  const documents = invoiceRows('sales').slice(0, 60);
  const delivered = COMM_LOG.filter((m) => m.status === 'delivered').length;
  const failed = COMM_LOG.filter((m) => m.status === 'failed').length;
  const blocked = COMM_LOG.filter((m) => m.status === 'blocked').length;
  const emailReady = COMM_CHANNELS.email.enabled && COMM_CHANNELS.email.host;
  const waReady = COMM_CHANNELS.whatsapp.enabled && COMM_CHANNELS.whatsapp.provider !== 'Not configured';
  const documentOptions = documents.map((d) => `<option value="${e(d.id)}">${e(d.id)} · ${e(d.party)} · ${money(d.gross)}</option>`).join('');
  const templateOptions = activeTemplates('Email').map((t) => `<option value="${e(t.id)}">${e(t.name)} · ${e(t.channel)}</option>`).join('');
  const partyOptions = [...new Set(PARTIES.filter((p) => p.type === 'customer').map((p) => p.name))].map((name) => `<option value="${e(name)}">${e(name)}</option>`).join('');
  const full = `<div class="stats">
    <section class="stat"><span class="stat-label">Delivered (simulated)</span><strong class="value numeric">${delivered}</strong><small>Local delivery log</small></section>
    <section class="stat"><span class="stat-label">Failed attempts</span><strong class="value numeric">${failed}</strong><small>Retry creates a linked attempt</small></section>
    <section class="stat"><span class="stat-label">Blocked by consent</span><strong class="value numeric">${blocked}</strong><small>Nothing was queued</small></section>
    <section class="stat"><span class="stat-label">Channel readiness</span><strong class="value">${emailReady ? 'Email' : ''}${emailReady && waReady ? ' + ' : ''}${waReady ? 'WhatsApp' : ''}${!emailReady && !waReady ? 'None' : ''}</strong><small>Configuration only — no live provider</small></section>
  </div>
  <section class="panel"><div class="panel-head"><h2>Channels</h2><div class="related">${badge(emailReady ? 'Email configured' : 'Email incomplete')}${badge(waReady ? 'WhatsApp configured' : 'WhatsApp disabled')}</div></div>
    <form class="panel-body form-grid" data-comm-channels>
      <label>Email sending<select name="emailEnabled" class="inline-input"><option value="yes" ${COMM_CHANNELS.email.enabled ? 'selected' : ''}>Enabled</option><option value="no" ${COMM_CHANNELS.email.enabled ? '' : 'selected'}>Disabled</option></select></label>
      <label>Sender name<input name="senderName" maxlength="80" value="${e(COMM_CHANNELS.email.senderName)}"></label>
      <label>Sender address<input name="sender" type="email" maxlength="120" value="${e(COMM_CHANNELS.email.sender)}"></label>
      <label>Reply-to<input name="replyTo" type="email" maxlength="120" value="${e(COMM_CHANNELS.email.replyTo)}"></label>
      <label>SMTP host<input name="host" maxlength="120" value="${e(COMM_CHANNELS.email.host)}"></label>
      <label>Port<input name="port" type="number" min="1" max="65535" value="${e(COMM_CHANNELS.email.port)}"></label>
      <label>Security<select name="security" class="inline-input"><option ${COMM_CHANNELS.email.security === 'STARTTLS' ? 'selected' : ''}>STARTTLS</option><option ${COMM_CHANNELS.email.security === 'TLS' ? 'selected' : ''}>TLS</option><option ${COMM_CHANNELS.email.security === 'None' ? 'selected' : ''}>None</option></select></label>
      <label>WhatsApp sending<select name="waEnabled" class="inline-input"><option value="no" ${COMM_CHANNELS.whatsapp.enabled ? '' : 'selected'}>Disabled</option><option value="yes" ${COMM_CHANNELS.whatsapp.enabled ? 'selected' : ''}>Enabled</option></select></label>
      <label>WhatsApp business<input name="waBusiness" maxlength="80" value="${e(COMM_CHANNELS.whatsapp.business)}"></label>
      <label>WhatsApp sender<input name="waSender" maxlength="30" value="${e(COMM_CHANNELS.whatsapp.sender)}"></label>
      <label>WhatsApp provider<input name="waProvider" maxlength="80" value="${e(COMM_CHANNELS.whatsapp.provider)}"></label>
      <div class="related"><button class="button primary">Save channel configuration</button></div>
      <p class="form-note wide">These controls record configuration only. Credentials must live in the server-side secret store, never in the browser. No SMTP or WhatsApp network call is made by this fixture; delivery status is simulated and labelled as such. The backend adapter must recheck entitlement, permission, consent, suppression and rate limits before sending.</p>
    </form>
  </section>
  <section class="panel"><div class="panel-head"><h2>Templates</h2><div class="related"><span class="badge">${COMM_TEMPLATES.length} templates</span><button type="button" class="button primary" data-module="settings" data-tab="communications" data-mode="editor" data-form="comm-template">New template</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Template</th><th>Channel</th><th>Document</th><th>Subject</th><th>Consent</th><th>Status</th><th class="numeric">Version</th></tr></thead><tbody>${COMM_TEMPLATES.map((t) => `<tr class="row-link" data-comm-template="${e(t.id)}"><td>${e(t.name)}</td><td>${e(t.channel)}</td><td>${e(t.document)}</td><td>${e(t.subject || '—')}</td><td>${e(t.consent)}</td><td>${badge(t.status)}</td><td class="numeric">${t.version}</td></tr>`).join('')}</tbody></table></div>
  </section>
  <section class="panel"><div class="panel-head"><h2>Consent records</h2><div class="related"><span class="badge">${COMM_CONSENT.length} records</span><button type="button" class="button primary" data-module="settings" data-tab="communications" data-mode="editor" data-form="comm-consent">Record consent</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Party</th><th>Channel</th><th>Status</th><th>Basis</th><th>Source</th><th>Recorded</th></tr></thead><tbody>${COMM_CONSENT.slice().reverse().map((c) => `<tr><td>${e(c.party)}</td><td>${e(c.channel)}</td><td>${badge(c.status)}</td><td>${e(c.basis)}</td><td>${e(c.source)}</td><td>${e(c.at)}</td></tr>`).join('')}</tbody></table></div>
  </section>
  <section class="panel"><div class="panel-head"><h2>Compose and queue</h2><div class="related"><span class="badge">Simulation only</span></div></div>
    <form class="panel-body form-grid" data-comm-send-form>
      <label>Document<select name="document">${documentOptions || '<option value="">No posted documents</option>'}</select></label>
      <label>Template<select name="template">${templateOptions}</select></label>
      <label>Channel<select name="channel" class="inline-input"><option>Email</option><option>WhatsApp</option></select></label>
      <label>Recipient<input name="recipient" maxlength="140" placeholder="Billing contact email or number (required)"></label>
      <label class="wide">Consent check<select name="consent" class="inline-input"><option value="check">Use recorded consent for this party and channel</option><option value="granted">Record consent granted now (state source above)</option><option value="none">Do not send — test the blocked path</option></select></label>
      <div class="related"><button class="button primary">Queue simulated message</button></div>
      <p class="form-note wide">Queueing rechecks the selected document, template/channel match, recipient, consent and channel configuration. Blocked or invalid attempts are retained in the log with a reason. This action never contacts an external provider.</p>
    </form>
  </section>
  <section class="panel"><div class="panel-head"><h2>Delivery log</h2><div class="related"><span class="badge">${COMM_LOG.length} attempts</span><button type="button" class="button" data-export-table>Export CSV</button></div></div>
    <div class="table-scroll" data-hscroll><table><thead><tr><th>Message</th><th>At</th><th>Channel</th><th>Template</th><th>Recipient</th><th>Document</th><th>Consent</th><th>Status</th><th class="numeric">Attempts</th><th>Detail</th><th></th></tr></thead><tbody>${COMM_LOG.slice().reverse().map((m) => `<tr><td class="mono">${e(m.id)}</td><td>${e(m.at)}</td><td>${e(m.channel)}</td><td>${e(m.template)}</td><td>${e(m.recipient)}</td><td class="mono">${e(m.document)}</td><td>${badge(m.consent)}</td><td>${badge(m.status)}</td><td class="numeric">${m.attempts}</td><td class="secondary">${e(m.detail)}</td><td>${m.status === 'failed' ? `<button type="button" class="text-button" data-comm-retry="${e(m.id)}">Retry</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
    <div class="panel-body"><p class="form-note">Delivery outcomes are simulated. A real adapter must retain provider message IDs, delivery/read callbacks, bounce/complaint suppression, retry limits and correlation IDs. A retry creates a new attempt linked to the original; it never rewrites the failed record. WhatsApp Business template approval and opt-in are provider prerequisites, not frontend claims.</p></div>
  </section>`;
  const markers = [
    ['templates', full.indexOf('<section class="panel"><div class="panel-head"><h2>Templates</h2>')],
    ['consent', full.indexOf('<section class="panel"><div class="panel-head"><h2>Consent records</h2>')],
    ['compose', full.indexOf('<section class="panel"><div class="panel-head"><h2>Compose and queue</h2>')],
    ['delivery', full.indexOf('<section class="panel"><div class="panel-head"><h2>Delivery log</h2>')],
  ];
  if (section === 'overview') return full.slice(0, markers[0][1]);
  const index = markers.findIndex(([id]) => id === section);
  if (index < 0) return full;
  const from = markers[index][1];
  const to = index + 1 < markers.length ? markers[index + 1][1] : full.lastIndexOf('</section>') + '</section>'.length;
  return from >= 0 ? full.slice(from, to) : full;

}

export function bindCommunications(rerender, notify, navigate, invoiceRows) {
  const channels = document.querySelector('[data-comm-channels]');
  channels?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!channels.reportValidity()) return;
    const v = Object.fromEntries(new FormData(channels));
    Object.assign(COMM_CHANNELS.email, {enabled: v.emailEnabled === 'yes', senderName: v.senderName, sender: v.sender, replyTo: v.replyTo, host: v.host, port: Number(v.port) || 587, security: v.security});
    Object.assign(COMM_CHANNELS.whatsapp, {enabled: v.waEnabled === 'yes', business: v.waBusiness, sender: v.waSender, provider: v.waProvider});
    notify('Channel configuration saved for this session. No external connection was tested or opened.');
    rerender();
  });
  const templateForm = document.querySelector('[data-comm-template-form]');
  document.querySelectorAll('[data-comm-template]').forEach((row) => row.addEventListener('click', () => navigate({module: 'settings', tab: 'communications', mode: 'editor', form: 'comm-template', code: row.dataset.commTemplate})));
  document.querySelector('[data-comm-template-reset]')?.addEventListener('click', () => {
    templateForm?.reset();
    if (templateForm) templateForm.elements.templateId.value = '';
    notify('New template form ready.');
  });
  templateForm?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!templateForm.reportValidity()) return;
    const v = Object.fromEntries(new FormData(templateForm));
    const editing = v.templateId || '';
    const existing = COMM_TEMPLATES.find((t) => t.id === editing);
    if (!existing && COMM_TEMPLATES.some((t) => t.name.toLowerCase() === v.name.toLowerCase())) { notify('That template name already exists.'); return; }
    if ((v.body.match(/{{\s*(\w+)\s*}}/g) || []).some((m) => !['number', 'party', 'total', 'due', 'company'].includes(m.replace(/[{}]/g, '').trim()))) { notify('Use only the supported placeholders: number, party, total, due, company.'); return; }
    if (existing) {
      Object.assign(existing, {name: v.name, channel: v.channel, document: v.document, subject: v.subject, body: v.body, consent: v.consent, version: existing.version + 1});
      globalThis.__SAVEN_AUDIT__?.({module: 'settings', record: existing.id, action: 'Communication template revised', category: 'Configuration', reason: 'Version ' + existing.version});
      notify(`${existing.name} saved as version ${existing.version}.`);
    } else {
      COMM_TEMPLATES.push({id: 'CT-' + String(COMM_TEMPLATES.length + 1).padStart(3, '0'), name: v.name, channel: v.channel, document: v.document, subject: v.subject, body: v.body, consent: v.consent, status: 'Active', version: 1});
      notify('Communication template created.');
    }
    rerender();
  });
  const consentForm = document.querySelector('[data-comm-consent-form]');
  consentForm?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!consentForm.reportValidity()) return;
    const v = Object.fromEntries(new FormData(consentForm));
    COMM_CONSENT.push({party: v.party, channel: v.channel, status: v.status, basis: v.basis, source: v.source, at: '2026-11-30'});
    globalThis.__SAVEN_AUDIT__?.({module: 'settings', record: `${v.party}|${v.channel}`, action: 'Consent decision recorded', category: 'Privacy', reason: v.status});
    notify(`Consent decision recorded for ${v.party} · ${v.channel}.`);
    rerender();
  });
  const sendForm = document.querySelector('[data-comm-send-form]');
  const fillRecipient = () => {
    if (!sendForm) return;
    const doc = invoiceRows('sales').find((d) => d.id === sendForm.elements.document.value);
    const party = doc ? PARTIES.find((p) => p.name === doc.party) : null;
    if (sendForm.elements.recipient && !sendForm.elements.recipient.value && party) sendForm.elements.recipient.value = party.email || '';
  };
  sendForm?.elements.document?.addEventListener('change', fillRecipient);
  sendForm?.elements.channel?.addEventListener('change', () => {
    const select = sendForm.elements.template;
    if (!select) return;
    const list = COMM_TEMPLATES.filter((t) => t.status === 'Active' && t.channel === sendForm.elements.channel.value);
    select.innerHTML = list.map((t) => `<option value="${e(t.id)}">${e(t.name)} · ${e(t.channel)}</option>`).join('');
    fillRecipient();
  });
  fillRecipient();

  sendForm?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!sendForm.reportValidity()) return;
    const v = Object.fromEntries(new FormData(sendForm));
    const template = COMM_TEMPLATES.find((t) => t.id === v.template);
    const doc = invoiceRows('sales').find((d) => d.id === v.document);
    const channel = v.channel === 'WhatsApp' ? COMM_CHANNELS.whatsapp : COMM_CHANNELS.email;
    if (!doc || !template) { notify('Choose a posted sales document and an active template.'); return; }
    if (template.channel !== v.channel) { notify(`The ${template.name} template is for ${template.channel}, not ${v.channel}.`); return; }
    if (template.document !== 'Sales invoice') { notify('This fixture composes only sales invoice messages against posted sales invoices.'); return; }
    const consent = v.consent === 'granted' ? 'Granted' : v.consent === 'none' ? 'Withdrawn' : consentOf(doc.party, v.channel);
    if (v.consent === 'granted') COMM_CONSENT.push({party: doc.party, channel: v.channel, status: 'Granted', basis: 'Recorded at message composition', source: 'Compose form', at: '2026-11-30'});
    const recipient = v.recipient.trim();
    const base = {id: nextId(), at: '2026-11-30 12:00', channel: v.channel, template: template.name, recipient: recipient || '—', party: doc.party, document: v.document, consent: consent === 'Not recorded' ? 'Not recorded' : consent, attempts: 0, correlation: 'CORR-' + Math.random().toString(36).slice(2, 8).toUpperCase()};
    if (!recipient) {
      COMM_LOG.push({...base, status: 'failed', detail: 'No recipient address; nothing was queued.'});
      notify('A recipient is required. The failed attempt was retained in the delivery log.');
      rerender();
      return;
    }
    if (!channel.enabled) {
      COMM_LOG.push({...base, status: 'blocked', detail: `${v.channel} is disabled in channel configuration; nothing was queued.`});
      notify(`${v.channel} is disabled. The blocked attempt was retained.`);
      rerender();
      return;
    }
    if (template.consent === 'Required' && consent !== 'Granted') {
      COMM_LOG.push({...base, status: 'blocked', detail: `Consent is ${consent.toLowerCase()}; the message was not queued.`});
      notify('Consent is not granted for this party and channel. Nothing was sent.');
      rerender();
      return;
    }
    COMM_LOG.push({...base, status: 'delivered', attempts: 1, detail: 'Simulated adapter acceptance. No external message was sent.'});
    notify('Simulated message accepted into the local delivery log. No external provider was contacted.');
    rerender();
  });
  document.querySelectorAll('[data-comm-retry]').forEach((button) => button.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const original = COMM_LOG.find((m) => m.id === button.dataset.commRetry);
    if (!original) return;
    COMM_LOG.push({...original, id: nextId(), at: '2026-11-30 12:05', status: 'delivered', attempts: original.attempts + 1, detail: `Retry of ${original.id}. Simulated adapter acceptance; no external message was sent.`, correlation: 'CORR-' + Math.random().toString(36).slice(2, 8).toUpperCase()});
    notify(`Retry attempt recorded for ${original.id}. The failed attempt is retained.`);
    rerender();
  }));
}


export function templateEditor(code) {
  const t = code ? COMM_TEMPLATES.find((x) => x.id === code) : null;
  const d = t || {document: 'Sales invoice', channel: 'Email', consent: 'Required', subject: '', body: '', name: ''};
  return `<section class="panel"><div class="panel-head"><h2>${t ? e(t.name) : 'New communication template'}</h2><div class="related">${t ? badge('Version ' + t.version) : badge('Draft')}<button type="button" class="button" data-module="settings" data-tab="communications">Back to communications</button></div></div><form class="panel-body form-grid" data-comm-template-form><input type="hidden" name="templateId" value="${e(t ? t.id : '')}">
    <label>Template name<input name="name" required maxlength="60" value="${e(d.name)}"></label><label>Channel<select name="channel" class="inline-input"><option ${d.channel === 'Email' ? 'selected' : ''}>Email</option><option ${d.channel === 'WhatsApp' ? 'selected' : ''}>WhatsApp</option></select></label>
    <label>Document<select name="document" class="inline-input"><option>Sales invoice</option><option>Sales order</option><option>Quotation</option><option>Sales receipt</option><option>Statement</option></select></label><label>Consent<select name="consent" class="inline-input"><option ${d.consent === 'Required' ? 'selected' : ''}>Required</option><option ${d.consent === 'Transactional exemption' ? 'selected' : ''}>Transactional exemption</option></select></label>
    <label class="wide">Subject<input name="subject" maxlength="140" value="${e(d.subject || '')}"></label><label class="wide">Body<textarea name="body" required maxlength="1200">${e(d.body || '')}</textarea></label>
    <div class="related"><button class="button primary">Save template version</button><button type="button" class="button" data-module="settings" data-tab="communications">Cancel</button></div><p class="form-note wide">Supported placeholders: {{number}}, {{party}}, {{total}}, {{due}}, {{company}}. Saving retains the previous version; historical messages keep the version used.</p></form></section>`;
}
export function consentEditor() {
  const parties = [...new Set(PARTIES.filter((p) => p.type === 'customer').map((p) => p.name))];
  return `<section class="panel"><div class="panel-head"><h2>Record consent decision</h2><div class="related"><button type="button" class="button" data-module="settings" data-tab="communications">Back to communications</button></div></div><form class="panel-body form-grid" data-comm-consent-form><label>Party<select name="party">${parties.map((name) => `<option value="${e(name)}">${e(name)}</option>`).join('')}</select></label><label>Channel<select name="channel" class="inline-input"><option>Email</option><option>WhatsApp</option></select></label><label>Status<select name="status" class="inline-input"><option>Granted</option><option>Withdrawn</option><option>Not recorded</option></select></label><label>Basis<input name="basis" required maxlength="80" value="Customer request"></label><label class="wide">Source/evidence<input name="source" required maxlength="80"></label><div class="related"><button class="button primary">Record decision</button><button type="button" class="button" data-module="settings" data-tab="communications">Cancel</button></div><p class="form-note wide">Withdrawal affects subsequent messages and never erases the prior record.</p></form></section>`;
}

/* Canonical command adapter. Delivery remains simulated; consent, channel
   configuration, template and recipient are checked before logging. */
export function commandCommunication(payload) {
  const channelName = payload.channel === 'whatsapp' ? 'WhatsApp' : payload.channel === 'sms' ? 'SMS' : 'Email';
  const channel = channelName === 'WhatsApp' ? COMM_CHANNELS.whatsapp : COMM_CHANNELS.email;
  const template = payload.template ? COMM_TEMPLATES.find((t) => t.id === payload.template || t.name === payload.template) : null;
  if (template && template.channel !== channelName) throw new Error(`Template ${template.name} is for ${template.channel}, not ${channelName}.`);
  const party = payload.party ? PARTIES.find((p) => p.code === payload.party || p.name === payload.party) : null;
  const consent = party ? consentOf(party.name, channelName) : 'Not recorded';
  const recipient = String(payload.to || '').trim();
  const base = {id: nextId(), at: '2026-12-03 12:00', channel: channelName, template: template?.name || 'Ad hoc message', recipient: recipient || '—', party: party?.name || payload.party || '—', document: payload.document || '', consent, attempts: 0, correlation: 'CORR-' + Math.random().toString(36).slice(2, 8).toUpperCase()};
  if (!recipient) { COMM_LOG.push({...base, status: 'failed', detail: 'No recipient address; nothing was queued.'}); return {ok: false, status: 'failed', reason: 'A recipient is required.', documents: [{type: 'message', id: base.id, state: 'failed'}]}; }
  if (!channel.enabled) { COMM_LOG.push({...base, status: 'blocked', detail: `${channelName} is disabled; nothing was queued.`}); return {ok: true, status: 'blocked', documents: [{type: 'message', id: base.id, state: 'blocked'}], totals: null, message: `${channelName} is disabled; the blocked attempt was retained.`}; }
  if (template?.consent === 'Required' && consent !== 'Granted' && payload.consent !== 'granted') { COMM_LOG.push({...base, status: 'blocked', detail: `Consent is ${consent.toLowerCase()}; the message was not queued.`}); return {ok: true, status: 'blocked', documents: [{type: 'message', id: base.id, state: 'blocked'}], totals: null, message: `Consent is not granted; the blocked attempt was retained.`}; }
  if (payload.consent === 'granted' && party) COMM_CONSENT.push({party: party.name, channel: channelName, status: 'Granted', basis: 'Recorded by canonical command', source: payload.document || 'Command', at: '2026-12-03'});
  COMM_LOG.push({...base, status: 'delivered', attempts: 1, detail: 'Simulated adapter acceptance. No external message was sent.'});
  return {ok: true, status: 'delivered', documents: [{type: 'message', id: base.id, state: 'delivered', channel: channelName}], totals: null, message: `Simulated ${channelName} message ${base.id} accepted into the local delivery log; no external provider was contacted.`};
}
