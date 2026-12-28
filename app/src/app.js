// App layer for the top window: tab bar on the hub pages, frame for the platforms (run.html), links, back button, files, speech.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { PLATFORMS, route, runUrl } from './routes.js';
import { patchDownloads } from './files.js';

const root = document.documentElement, page = root.dataset.app;
const native = Capacitor.isNativePlatform();
const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

let toastTimer;
function toast(text) {
  document.querySelector('.app-toast')?.remove();
  const t = el('div', { className: 'app-toast', textContent: text });
  t.setAttribute('role', 'status');
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 3500);
}

// Services for this window and for the platform inside the frame
const api = window.Muhandis = {
  toast,
  external(url) {
    if (!navigator.onLine) return toast('هذا رابط لموقع خارجي ويحتاج اتصالاً بالإنترنت.');
    Browser.open({ url, toolbarColor: '#0E1A2B' }).catch(() => toast('تعذّر فتح الرابط.'));
  },
  save: (name, base64) => Filesystem.writeFile({ path: name, data: base64, directory: Directory.Cache })
    .then(({ uri }) => Share.share({ title: name, files: [uri] }).catch(() => {})) // closing the sheet rejects
    .catch(() => toast('تعذّر حفظ الملف.')),
  speak: native ? (o) => TextToSpeech.speak(o) : null,
  hush: () => TextToSpeech.stop().catch(() => {}),
  /** Opens an address inside the app if it is shipped with it. */
  go(href) {
    const r = route(href);
    if (!r) return api.external(href);
    location.href = r.top || runUrl(r);
  },
};
if (native) patchDownloads(api);

document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]');
  if (!a || e.defaultPrevented || a.download) return;
  const url = new URL(a.href, location.href);
  if (!/^(https?|capacitor):$/.test(url.protocol)) return;
  const here = location.pathname.replace(/\/$/, '/index.html');
  if (url.origin === location.origin && url.hash && url.pathname.replace(/\/$/, '/index.html') === here) return; // in-page anchor
  e.preventDefault();
  if (route(url.href)?.top === here) scrollTo({ top: 0, behavior: 'smooth' }); else api.go(url.href);
});

let back = () => { location.href = '/index.html'; };

if (page === 'run') {
  const q = new URLSearchParams(location.search), id = q.get('p') in PLATFORMS ? q.get('p') : 'mizan', p = PLATFORMS[id];
  const base = `/p/${id}/`, start = new URL(base + (q.get('f') || p.start), location.href);
  const frame = el('iframe', { className: 'run__frame', title: p.name, allow: 'fullscreen; autoplay' });
  const home = el('a', { className: 'run__home', href: '/index.html' });
  home.setAttribute('aria-label', 'العودة إلى مهندس+');
  home.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const bar = el('header', { className: 'run__bar' }, home, el('h1', { textContent: p.name }));
  for (const [file, label] of p.tabs || []) {
    const b = el('button', { type: 'button', textContent: label, onclick: () => { frame.contentWindow.location.replace(base + file); mark(file); } });
    b.dataset.file = file; bar.append(b);
  }
  const mark = (file) => bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.file === file));
  if (p.tabs) mark(start.pathname.slice(base.length));
  const wait = el('p', { className: 'run__wait', textContent: 'جارٍ الفتح…' });
  frame.addEventListener('load', () => wait.remove());
  // Only pages of the app itself may run in the frame
  if (start.origin === location.origin && start.pathname.startsWith(base)) frame.src = start.href;
  document.title = p.name;
  document.body.append(bar, wait, frame);
  back = () => {
    const f = frame.contentWindow.location;
    if (f.pathname !== start.pathname || (f.hash && f.hash !== start.hash && f.hash !== '#/')) history.back(); else location.href = '/index.html';
  };
} else {
  const TABS = [
    ['home', '/index.html', 'الرئيسية', '<path d="M4 11l8-7 8 7M6 10v9h12v-9M10 19v-5h4v5"/>'],
    ['werkstoff', '/werkstoff/index.html', 'علم المواد', '<circle cx="12" cy="12" r="1.8"/><ellipse cx="12" cy="12" rx="9.5" ry="4"/><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(120 12 12)"/>'],
    ['thermo', '/thermo/index.html', 'ثيرمو', '<path d="M10 14V5a2 2 0 014 0v9a4 4 0 11-4 0zM12 9v8"/>'],
    ['miyar', '/miyar/index.html', 'مِعيار', '<path d="M4 20h16M7 20v-7M12 20V5M17 20v-10"/>'],
  ];
  const nav = el('nav', { className: 'app-tabs' });
  nav.setAttribute('aria-label', 'أقسام التطبيق');
  nav.innerHTML = TABS.map(([id, href, label, icon]) => `<a href="${href}"${id === page ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${label}</a>`).join('');
  document.body.append(nav);
}

if (native) {
  // On the iPhone the page itself is behind the status bar; Android has its own dark strip there (styles.xml)
  if (Capacitor.getPlatform() === 'ios') SystemBars.setStyle({ style: page === 'thermo' || page === 'run' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
  App.addListener('backButton', () => {
    const drawer = document.querySelector('dialog[open]');
    if (drawer) drawer.close();
    else if (page === 'home') App.minimizeApp();
    else back();
  });
}

// Keep the tab bar away from the on-screen keyboard
const typing = (n) => n?.matches?.('textarea, input:not([type=range], [type=checkbox], [type=radio], [type=button])');
addEventListener('focusin', (e) => root.classList.toggle('app-typing', !!typing(e.target)));
addEventListener('focusout', () => root.classList.remove('app-typing'));
