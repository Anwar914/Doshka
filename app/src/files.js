/** Web views ignore downloads, so files a page creates (CSV, notes, recordings) go to the share sheet instead. */
export function patchDownloads(api) {
  const save = async (a) => {
    const blob = await (await fetch(a.href)).blob();
    const r = new FileReader();
    r.onload = () => api.save(a.download || 'muhandis.txt', r.result.split(',')[1] || '');
    r.readAsDataURL(blob);
  };
  const mine = (a) => a.hasAttribute('download') && /^(blob|data):/.test(a.href);
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (mine(this)) save(this); else click.call(this); };
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[download]');
    if (a && mine(a)) { e.preventDefault(); save(a); }
  }, true);
}
