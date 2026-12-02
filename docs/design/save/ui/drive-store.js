// Shared Drive store. Personal files are user-managed; system files are linked
// to business records and may not be independently removed.
import {registerArray} from './transaction.js';

export const DRIVE_FOLDERS = [
  {id: 'FLD-ROOT', name: 'My Drive', parent: '', owner: 'A. Rehman', system: false, access: 'Private'},
  {id: 'FLD-ACCT', name: 'Accounting evidence', parent: 'FLD-ROOT', owner: 'A. Rehman', system: false, access: 'Finance team'},
  {id: 'FLD-ITEMS', name: 'Item images', parent: 'FLD-ROOT', owner: 'A. Rehman', system: true, access: 'Inventory team'},
  {id: 'FLD-ASSETS', name: 'Asset evidence', parent: 'FLD-ROOT', owner: 'A. Rehman', system: true, access: 'Finance team'},
];
export const DRIVE_FILES = [
  {id: 'FILE-001', name: 'November close checklist.txt', folder: 'FLD-ACCT', owner: 'A. Rehman', type: 'text/plain', size: 1840, added: '2026-11-29', system: false, linkedType: '', linkedId: '', sharedWith: ['Finance team'], dataUrl: 'data:text/plain;base64,U0FWRU4gY2xvc2UgY2hlY2tsaXN0'},
  {id: 'FILE-002', name: 'Bank confirmation.pdf', folder: 'FLD-ACCT', owner: 'A. Rehman', type: 'application/pdf', size: 48210, added: '2026-11-28', system: false, linkedType: '', linkedId: '', sharedWith: [], dataUrl: ''},
];

registerArray(DRIVE_FOLDERS, 'drive-folders');
registerArray(DRIVE_FILES, 'drive-files');

let seq = DRIVE_FILES.length;
export function addDriveFile({name, folder = 'FLD-ROOT', owner = 'A. Rehman', type = 'application/octet-stream', size = 0, system = false, linkedType = '', linkedId = '', dataUrl = '', sharedWith = []}) {
  const file = {id: 'FILE-' + String(++seq).padStart(3, '0'), name, folder, owner, type, size, added: new Date().toISOString().slice(0, 10), system, linkedType, linkedId, sharedWith, dataUrl};
  DRIVE_FILES.push(file);
  return file;
}
export function fileById(id, includeDeleted = false) { const file = DRIVE_FILES.find((f) => f.id === id); return file && (!file.deleted || includeDeleted) ? file : undefined; }
export function filesIn(folder) { return DRIVE_FILES.filter((f) => f.folder === folder && !f.deleted); }
export function removeDriveFile(id) {
  const file = fileById(id);
  if (!file) throw new Error('File not found.');
  if (file.system) throw new Error('System-managed attachments follow their source record and cannot be removed from Drive.');
  file.deleted = true;
  file.deletedAt = new Date().toISOString().slice(0, 10);
  file.deletedBy = 'A. Rehman';
  file.deletionReason = 'Logical deletion; original object and audit retained';
  return true;
}
export function driveUsage() {
  const active = DRIVE_FILES.filter((f) => !f.deleted);
  return {count: active.length, bytes: active.reduce((n, f) => n + f.size, 0), system: active.filter((f) => f.system).length};
}
