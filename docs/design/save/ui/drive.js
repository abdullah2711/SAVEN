// Company Drive: personal folders/files and protected system attachments linked
// to business records. Session fixture; bytes stay in the browser.
import {escape as e} from './model.js';
import {DRIVE_FOLDERS, DRIVE_FILES, addDriveFile, fileById, filesIn, removeDriveFile, driveUsage} from './drive-store.js';

const badge = (t, k = '') => `<span class="badge ${k}">${e(t)}</span>`;
const bytes = (n) => n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
const state = {folder: 'FLD-ROOT', q: '', preview: ''};

function folder(id) { return DRIVE_FOLDERS.find((f) => f.id === id) || DRIVE_FOLDERS[0]; }
function children(id) { return DRIVE_FOLDERS.filter((f) => f.parent === id); }
function folderPath(id) {
  const out = []; let f = folder(id);
  while (f) { out.unshift(f); f = f.parent ? folder(f.parent) : null; }
  return out;
}
function download(file) {
  const url = file.dataUrl || `data:${file.type || 'text/plain'},${encodeURIComponent(file.name)}`;
  const a = document.createElement('a'); a.href = url; a.download = file.name; a.click();
}

function dashboard() {
  const usage = driveUsage();
  return `<div class="stats">
      <section class="stat"><span class="stat-label">Files</span><strong class="value numeric">${usage.count}</strong><small>${DRIVE_FOLDERS.length} folders</small></section>
      <section class="stat"><span class="stat-label">Storage used</span><strong class="value numeric">${bytes(usage.bytes)}</strong><small>of 10 GB</small></section>
      <section class="stat"><span class="stat-label">System attachments</span><strong class="value numeric">${usage.system}</strong><small>Protected by source record</small></section>
      <section class="stat"><span class="stat-label">Personal files</span><strong class="value numeric">${usage.count - usage.system}</strong><small>User-managed</small></section>
    </div>
    <div class="two-column">
      <section class="panel"><div class="panel-head"><h2>Folders</h2><span class="badge">${children('FLD-ROOT').length}</span></div><div class="table-scroll"><table><thead><tr><th>Folder</th><th>Files</th><th>Type</th></tr></thead><tbody>${children('FLD-ROOT').map((f) => `<tr class="row-link" data-drive-folder="${e(f.id)}"><td>${e(f.name)}</td><td class="numeric">${filesIn(f.id).length}</td><td>${f.system ? badge('System managed', 'warn') : badge('Personal')}</td></tr>`).join('')}</tbody></table></div></section>
      <section class="panel"><div class="panel-head"><h2>Recent files</h2><button class="text-button" data-drive-tab="files">All files ↗</button></div><div class="table-scroll"><table><thead><tr><th>File</th><th>Size</th><th>Owner</th><th></th></tr></thead><tbody>${DRIVE_FILES.slice(-6).reverse().map((f) => `<tr><td>${e(f.name)}</td><td>${bytes(f.size)}</td><td>${e(f.owner)}</td><td>${f.dataUrl ? `<button class="text-button" data-drive-preview="${e(f.id)}">Preview</button> ` : ''}<button class="text-button" data-drive-download="${e(f.id)}">Download</button></td></tr>`).join('')}</tbody></table></div></section>
    </div>`;
}
function foldersPage() {
  return `<section class="panel"><div class="panel-head"><h2>Folders</h2><span class="badge">${DRIVE_FOLDERS.length}</span></div><div class="table-scroll"><table><thead><tr><th>Folder</th><th>Parent</th><th>Owner</th><th>Access</th><th>Files</th><th>Type</th></tr></thead><tbody>${DRIVE_FOLDERS.map((f) => `<tr class="row-link" data-drive-folder="${e(f.id)}"><td>${e(f.name)}</td><td>${e(f.parent ? folder(f.parent).name : '—')}</td><td>${e(f.owner)}</td><td>${e(f.access || 'Private')}</td><td class="numeric">${filesIn(f.id).length}</td><td>${f.system ? badge('System', 'warn') : badge('Personal')}</td></tr>`).join('')}</tbody></table></div>
    <form data-drive-folder-form class="panel-body form-grid"><label>Folder name<input name="name" required maxlength="60"></label><label>Access<select name="access" class="inline-input"><option>Private</option><option>Finance team</option><option>Inventory team</option><option>All staff</option></select></label><label>Parent<select name="parent" class="inline-input">${DRIVE_FOLDERS.filter((f) => !f.system).map((f) => `<option value="${e(f.id)}">${e(f.name)}</option>`).join('')}</select></label><div class="related"><button class="button primary">Create folder</button></div></form></section>`;
}
function filesPage() {
  const current = folder(state.folder);
  const files = filesIn(state.folder).filter((f) => !state.q || f.name.toLowerCase().includes(state.q.toLowerCase()));
  return `<div class="filterbar"><label>Search<input type="search" value="${e(state.q)}" data-drive-search placeholder="File name"></label><span class="badge">Folder: ${e(folderPath(state.folder).map((f) => f.name).join(' / '))}</span>${state.folder !== 'FLD-ROOT' ? '<button type="button" class="button" data-drive-up>Up</button>' : ''}</div>
    <section class="panel"><div class="panel-head"><h2>${e(current.name)}</h2><div class="related"><span class="badge">${files.length} files</span>${children(state.folder).length ? badge(`${children(state.folder).length} folders`) : ''}</div></div>
    <div class="table-scroll"><table><thead><tr><th>Name</th><th>Type</th><th class="numeric">Size</th><th>Added</th><th>Managed by</th><th>Access</th><th>Source</th><th></th></tr></thead><tbody>${files.map((f) => `<tr><td>${f.system ? '🔒 ' : ''}${e(f.name)}</td><td>${e(f.type)}</td><td class="numeric">${bytes(f.size)}</td><td>${e(f.added)}</td><td>${f.system ? badge('System', 'warn') : badge('Personal')}</td><td>${(f.sharedWith || []).length ? e(f.sharedWith.join(', ')) : 'Private'}</td><td>${f.linkedType ? `${e(f.linkedType)} · ${e(f.linkedId)}` : '—'}</td><td>${f.dataUrl ? `<button class="text-button" data-drive-preview="${e(f.id)}">Preview</button> ` : ''}<button class="text-button" data-drive-download="${e(f.id)}">Download</button>${f.system ? '' : ` <button class="text-button" data-drive-share="${e(f.id)}">${(f.sharedWith || []).length ? 'Unshare' : 'Share'}</button>`}${f.system ? '' : ` <button class="text-button" data-drive-remove="${e(f.id)}">Remove</button>`}</td></tr>`).join('') || '<tr><td colspan="8">No files in this folder.</td></tr>'}</tbody></table></div>
    ${(() => { const f = state.preview ? fileById(state.preview) : null; if (!f) return ''; return `<div class="panel-body"><div class="section-title">Preview · ${e(f.name)}</div>${String(f.type).startsWith('image/') && f.dataUrl ? `<img class="drive-preview-image" src="${e(f.dataUrl)}" alt="${e(f.name)}">` : f.dataUrl && String(f.type).startsWith('text/') ? `<pre class="code-block">${e(atob(String(f.dataUrl).split(',')[1] || ''))}</pre>` : '<p class="form-note">This file type has no inline preview; download it instead.</p>'}<div class="related"><button type="button" class="button" data-drive-preview-close>Close preview</button></div></div>`; })()}
    <form data-drive-upload class="panel-body form-grid"><label>Upload to ${e(current.name)}<input type="file" name="file" required></label><label>Share with<select name="share"><option value="">Private</option><option value="Finance team">Finance team</option><option value="Inventory team">Inventory team</option><option value="All staff">All staff</option></select></label><div class="related"><button class="button primary">Upload file</button></div></form></section>`;
}
function evidencePage() {
  const rows = DRIVE_FILES.filter((f) => f.system || f.linkedType);
  return `<section class="panel"><div class="panel-head"><h2>System evidence</h2><span class="badge">${rows.length} attachments</span></div><div class="table-scroll"><table><thead><tr><th>File</th><th>Linked record</th><th>Type</th><th class="numeric">Size</th><th>Added</th><th></th></tr></thead><tbody>${rows.map((f) => `<tr><td>${e(f.name)}</td><td class="mono">${e(f.linkedType)} · ${e(f.linkedId)}</td><td>${e(f.type)}</td><td class="numeric">${bytes(f.size)}</td><td>${e(f.added)}</td><td>${f.dataUrl ? `<button class="text-button" data-drive-preview="${e(f.id)}">Preview</button> ` : ''}<button class="text-button" data-drive-download="${e(f.id)}">Download</button></td></tr>`).join('') || '<tr><td colspan="6">No system attachments.</td></tr>'}</tbody></table></div><div class="panel-body"><p class="form-note">System attachments belong to their source record. They cannot be removed independently from Drive; removal follows the source document and its retention policy.</p></div></section>`;
}
function quotasPage() {
  const usage = driveUsage(), limit = 10 * 1024 * 1024 * 1024;
  return `<section class="panel"><div class="panel-head"><h2>Storage quotas</h2><span class="badge">${bytes(usage.bytes)} of 10 GB</span></div><div class="panel-body"><div class="statement-line"><span>Files</span><strong>${usage.count}</strong></div><div class="statement-line"><span>System-managed</span><strong>${usage.system}</strong></div><div class="statement-line total"><span>Available</span><strong>${bytes(limit - usage.bytes)}</strong></div><p class="form-note">Quota is per business in the target backend. Large files and rejected uploads must not consume quota until retained.</p></div></section>`;
}
function retentionPage() {
  return `<section class="panel"><div class="panel-head"><h2>Retention policy</h2><span class="badge">Configurable</span></div><div class="table-scroll"><table><thead><tr><th>Category</th><th>Retention</th><th>Deletion</th><th>Owner</th></tr></thead><tbody>${[['Accounting evidence','7 years','Source-record controlled','Finance'],['Tax evidence','7 years','Source-record controlled','Tax'],['Item images','Life of item + 1 year','Replace only','Inventory'],['Asset evidence','Life of asset + 7 years','Source-record controlled','Assets'],['Personal files','Business policy','Owner may remove','File owner']].map(([a,b,c,d]) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td><td>${d}</td></tr>`).join('')}</tbody></table></div><div class="panel-body"><p class="form-note">Retention is illustrative pending owner policy. The backend must enforce legal holds, source dependencies and immutable object references.</p></div></section>`;
}

export function view(tab = 'dashboard') {
  if (tab === 'folders') return foldersPage();
  if (tab === 'files') return filesPage();
  if (tab === 'evidence') return evidencePage();
  if (tab === 'quotas') return quotasPage();
  if (tab === 'retention') return retentionPage();
  return dashboard();
}

export function bind(render, notify, navigate) {
  document.querySelectorAll('[data-drive-tab]').forEach((b) => b.addEventListener('click', () => navigate({module: 'drive', tab: b.dataset.driveTab})));
  document.querySelectorAll('[data-drive-folder]').forEach((tr) => tr.addEventListener('click', () => { state.folder = tr.dataset.driveFolder; navigate({module: 'drive', tab: 'files'}); }));
  document.querySelector('[data-drive-up]')?.addEventListener('click', () => { state.folder = folder(state.folder).parent || 'FLD-ROOT'; render(); });
  const search = document.querySelector('[data-drive-search]');
  search?.addEventListener('input', () => { state.q = search.value; render(); const again = document.querySelector('[data-drive-search]'); if (again) { again.focus(); again.setSelectionRange(state.q.length, state.q.length); } });
  document.querySelectorAll('[data-drive-download]').forEach((b) => b.addEventListener('click', () => { const f = fileById(b.dataset.driveDownload); if (f) download(f); }));
  document.querySelectorAll('[data-drive-preview]').forEach((b) => b.addEventListener('click', () => { state.preview = b.dataset.drivePreview; render(); }));
  document.querySelector('[data-drive-preview-close]')?.addEventListener('click', () => { state.preview = ''; render(); });
  document.querySelectorAll('[data-drive-share]').forEach((b) => b.addEventListener('click', () => { const f = fileById(b.dataset.driveShare); if (!f || f.system) return; f.sharedWith = (f.sharedWith || []).length ? [] : ['Finance team']; notify((f.sharedWith || []).length ? 'File shared with the finance team.' : 'File is private again.'); render(); }));
  document.querySelectorAll('[data-drive-remove]').forEach((b) => b.addEventListener('click', () => { try { removeDriveFile(b.dataset.driveRemove); notify('File removed.'); render(); } catch (error) { notify(error.message); } }));
  document.querySelector('[data-drive-folder-form]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const f = ev.target; if (!f.reportValidity()) return; const v = Object.fromEntries(new FormData(f));
    const id = 'FLD-' + String(DRIVE_FOLDERS.length + 1).padStart(3, '0');
    DRIVE_FOLDERS.push({id, name: v.name, parent: v.parent || 'FLD-ROOT', owner: 'A. Rehman', system: false, access: v.access || 'Private'});
    notify('Folder created.'); render();
  });
  document.querySelector('[data-drive-upload]')?.addEventListener('submit', (ev) => {
    ev.preventDefault(); const f = ev.target; const input = f.querySelector('input[type=file]'); const file = input?.files?.[0]; if (!file) { notify('Choose a file.'); return; }
    if (file.size > 25 * 1024 * 1024) { notify('Files up to 25 MB are supported.'); return; }
    const reader = new FileReader();
    reader.onload = () => { addDriveFile({name: file.name, folder: state.folder, type: file.type || 'application/octet-stream', size: file.size, sharedWith: f.querySelector('[name=share]')?.value ? [f.querySelector('[name=share]').value] : [], dataUrl: String(reader.result || '')}); notify('File uploaded to the session.'); render(); };
    reader.onerror = () => notify('The file could not be read.');
    reader.readAsDataURL(file);
  });
  document.querySelector('[data-drive-tab="files"]')?.addEventListener('click', () => { state.folder = 'FLD-ROOT'; });
}
