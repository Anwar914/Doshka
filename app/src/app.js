// App-only layer: tab bar, link routing, back button, file export. Bundled by scripts/build-www.mjs.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const SITE = 'https://anwar914.github.io/Doshka/';
const page = document.documentElement.dataset.app;
const native = Capacitor.isNativePlatform();
const TABS = [
  ['home', '/index.html', 'الرئيسية', '<path d="M4 11l8-7 8 7M6 10v9h12v-9M10 19v-5h4v5"/>'],
  ['werkstoff', '/werkstoff/index.html', 'علم المواد', '<circle cx="12" cy="12" r="1.8"/><ellipse cx="12" cy="12" rx="9.5" ry="4"/><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(120 12 12)"/>'],
  ['thermo', '/thermo/index.html', 'ثيرمو', '<path d="M10 14V5a2 2 0 014 0v9a4 4 0 11-4 0zM12 9v8"/>'],
  ['miyar', '/miyar/index.html', 'مِعيار', '<path d="M4 20h16M7 20v-7M12 20V5M17 20v-10"/>'],
];

const nav = document.createElement('nav');
nav.className = 'app-tabs';
nav.setAttribute('aria-label', 'أقسام التطبيق');
nav.innerHTML = TABS.map(([id, href, label, icon]) => `<a href="${href}"${id === page ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${label}</a>`).join('');
document.body.append(nav);

let toastTimer;
function toast(text) {
  document.querySelector('.app-toast')?.remove();
  const t = Object.assign(document.createElement('div'), { className: 'app-toast', textContent: text });
  t.setAttribute('role', 'status');
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 3500);
}

// Pages shipped with the app open inside it; everything else opens in the in-app browser.
// The native web server has no directory index, so folders need an explicit index.html.
function localPath(url) {
  const inSite = url.href.startsWith(SITE);
  if (!inSite && url.origin !== location.origin) return null;
  const path = inSite ? '/' + url.pathname.slice(new URL(SITE).pathname.length) : url.pathname;
  return path.replace(/\/$/, '/index.html') + url.search + url.hash;
}
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]');
  if (!a || e.defaultPrevented || a.download) return;
  const url = new URL(a.href, location.href);
  if (!/^(https?|capacitor):$/.test(url.protocol)) return;
  const to = localPath(url);
  const here = location.pathname.replace(/\/$/, '/index.html');
  if (to) {
    if (to.split('#')[0] === here && url.hash) return; // in-page anchor
    e.preventDefault();
    if (to === here) scrollTo({ top: 0, behavior: 'smooth' }); else location.href = to;
    return;
  }
  e.preventDefault();
  if (!navigator.onLine) return toast('هذه المنصة تحتاج اتصالاً بالإنترنت. علم المواد وثيرمو ومِعيار تعمل دون اتصال.');
  Browser.open({ url: url.href, toolbarColor: '#0E1A2B' }).catch(() => toast('تعذّر فتح الرابط.'));
});

// Web views ignore blob downloads, so exports go through the share sheet instead.
if (native) {
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.download || !this.href.startsWith('blob:')) return click.call(this);
    const name = this.download;
    fetch(this.href).then((r) => r.text())
      .then((data) => Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 }))
      .then(({ uri }) => Share.share({ title: name, files: [uri] }).catch(() => {})) // closing the sheet rejects
      .catch(() => toast('تعذّر حفظ الملف.'));
  };
  SystemBars.setStyle({ style: page === 'thermo' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
  App.addListener('backButton', () => {
    const drawer = document.querySelector('dialog[open]');
    if (drawer) drawer.close();
    else if (page === 'home') App.minimizeApp();
    else location.href = '/index.html';
  });
}

// Keep the tab bar away from the on-screen keyboard
const typing = (el) => el?.matches?.('textarea, input:not([type=range], [type=checkbox], [type=radio], [type=button])');
addEventListener('focusin', (e) => document.documentElement.classList.toggle('app-typing', !!typing(e.target)));
addEventListener('focusout', () => document.documentElement.classList.remove('app-typing'));
