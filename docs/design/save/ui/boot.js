// Capture errors that occur while modules evaluate or the first render binds.
// This supports design verification without weakening the preview CSP.
window.__bootErrors = [];
window.addEventListener('error', (event) => {
  window.__bootErrors.push(String(event.message || event.error || 'Script error'));
});
window.addEventListener('unhandledrejection', (event) => {
  window.__bootErrors.push(String(event.reason?.message || event.reason || 'Unhandled rejection'));
});
