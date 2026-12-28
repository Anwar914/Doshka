// CI: reads the page that is open in the app through the web view's debugging port (only the CI build has it switched on).
import { execFileSync } from 'node:child_process';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', timeout: 15000 }).trim();
const pid = adb('shell', 'pidof', 'com.anwar914.muhandisplus');
adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
setTimeout(() => { console.log('inspect: no answer after 25 s, the page is blocked'); process.exit(0); }, 25000);
const targets = await (await fetch('http://localhost:9333/json')).json();
console.log('targets', JSON.stringify(targets.map((t) => [t.type, t.url, t.title, t.description])));
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let id = 0; const wait = new Map();
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) return wait.get(m.id)?.(m.result ?? m.error);
  if (/exceptionThrown|entryAdded|consoleAPICalled/.test(m.method)) console.log(m.method, JSON.stringify(m.params).slice(0, 500));
};
const send = (method, params) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Log.enable'); await send('Runtime.enable'); // both replay earlier messages
const page = () => {
  const doc = (d, w) => ({ url: d.URL.slice(0, 80), ready: d.readyState, vis: d.visibilityState, size: [w.innerWidth, w.innerHeight], text: (d.body?.innerText || '').replace(/\s+/g, ' ').slice(0, 300),
    frames: [...d.querySelectorAll('iframe')].map((f) => { const r = f.getBoundingClientRect(); try { return { box: [r.width, r.height], ...doc(f.contentDocument, f.contentWindow) }; } catch (e) { return String(e); } }) });
  return JSON.stringify(doc(document, window));
};
console.log('page', (await send('Runtime.evaluate', { expression: `(${page})()`, returnByValue: true })).result?.value);
process.exit(0);
