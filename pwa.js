// Runs only when the site was added to the home screen; ordinary visitors get no service worker.
(() => {
  if (!(navigator.standalone || matchMedia('(display-mode: standalone)').matches)) return;
  const root = new URL('./', document.currentScript.src).href;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register(root + 'sw.js').catch(() => {});
  // Our own pages stay inside the app instead of opening a browser sheet
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[target="_blank"]');
    if (a && !e.defaultPrevented && a.href.startsWith(root)) a.target = '_self';
  });
})();
