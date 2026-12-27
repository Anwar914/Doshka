// Loaded first in every platform page inside run.html: keeps links in the app and adds what the phone's web view lacks.
import { route } from './routes.js';
import { patchDownloads } from './files.js';

let api = null;
try { api = window.top !== window ? window.top.Muhandis : null; } catch { /* foreign parent */ }
if (api) {
  const native = !!api.speak;
  const open = (href) => {
    const u = new URL(href, document.baseURI);
    if (u.origin === location.origin) location.href = u.pathname.replace(/\/$/, '/index.html') + u.search + u.hash;
    else api.go(u.href);
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || e.defaultPrevented || a.hasAttribute('download')) return;
    const u = new URL(a.href, document.baseURI);
    if (!/^(https?|capacitor):$/.test(u.protocol)) return;
    if (u.origin === location.origin && u.pathname === location.pathname && u.hash) return;
    e.preventDefault(); open(u.href);
  });
  window.open = (u) => { if (u) open(u); return null; };
  if (native) patchDownloads(api);

  // Android's web view has no speech synthesis; use the phone's own voices.
  if (native && !('speechSynthesis' in window)) {
    let turn = 0;
    window.SpeechSynthesisUtterance = class { constructor(text = '') { Object.assign(this, { text, lang: '', rate: 1, pitch: 1, volume: 1, voice: null }); } };
    window.speechSynthesis = {
      speaking: false, pending: false, paused: false, onvoiceschanged: null,
      getVoices: () => ['en-GB', 'en-US', 'de-DE'].map((lang) => ({ lang, name: lang, voiceURI: lang, default: lang === 'en-GB', localService: true })),
      speak(u) {
        const mine = ++turn, end = (ok) => { if (mine === turn) this.speaking = false; (ok ? u.onend : u.onerror)?.({ utterance: u, error: 'synthesis-failed' }); };
        this.speaking = true; u.onstart?.({ utterance: u });
        api.speak({ text: u.text, lang: u.lang || u.voice?.lang || 'en-GB', rate: u.rate, pitch: u.pitch, volume: u.volume })
          .then(() => end(true), () => { if (mine === turn) api.toast('لا يوجد صوت لهذه اللغة على الهاتف. ثبّته من إعدادات تحويل النص إلى كلام.'); end(false); });
      },
      cancel() { turn++; this.speaking = false; api.hush(); }, pause() {}, resume() {},
      addEventListener() {}, removeEventListener() {},
    };
  }
}
