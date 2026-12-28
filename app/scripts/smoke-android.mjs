// CI: drives the app on the emulator with real taps and reads each page through the web view's debugging port
// (switched on in the CI build only). Screenshots go to shot-*.png and, small, into the log.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const PKG = 'com.anwar914.muhandisplus';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', timeout: 30000 }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${adb('shell', 'pidof', PKG)}`);

/** Runs a function in the open page. */
async function run(fn, ...args) {
  const t = (await (await fetch('http://localhost:9333/json', { signal: AbortSignal.timeout(8000) })).json()).find((x) => x.type === 'page');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  try {
    return await Promise.race([new Promise((ok, no) => {
      ws.onerror = () => no(new Error('debugging port closed'));
      ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { returnByValue: true, awaitPromise: true, expression: `(${fn})(...${JSON.stringify(args)})` } }));
      ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id === 1) m.result?.exceptionDetails ? no(new Error(JSON.stringify(m.result.exceptionDetails).slice(0, 300))) : ok(m.result?.result?.value); };
    }), sleep(8000).then(() => { throw new Error('page does not answer'); })]);
  } finally { ws.close(); }
}
/** Text that is really laid out on screen, frames included. */
const visible = () => {
  const out = [], walk = (d, w) => {
    if (!d?.body) return;
    for (const e of d.querySelectorAll('h1,h2,h3,p,button,a,span,strong,figcaption,label')) {
      const r = e.getBoundingClientRect();
      if (r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < w.innerHeight && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) out.push(e.textContent.trim());
    }
    for (const f of d.querySelectorAll('iframe')) if (f.getBoundingClientRect().height > 100) try { walk(f.contentDocument, f.contentWindow); } catch {}
  };
  walk(document, window);
  return { url: location.pathname + location.search, text: out.join(' | ').replace(/\s+/g, ' ') };
};
/** Closes "… isn't responding" pop-ups of the emulator's own launcher. The same pop-up for our app is a failure. */
async function clearPopups() {
  for (let i = 0; i < 6; i++) {
    const focus = adb('shell', 'dumpsys window | grep mCurrentFocus || true');
    if (!/Application Not Responding/.test(focus)) return;
    if (focus.includes(PKG)) throw new Error('our app froze');
    let at = [325, 1332]; // "Wait" on this 1080 x 2400 screen
    try {
      adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
      const b = adb('shell', 'cat', '/sdcard/ui.xml').match(/text="Wait"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
      if (b) at = [(+b[1] + +b[3]) >> 1, (+b[2] + +b[4]) >> 1];
    } catch {}
    console.log('closing a system pop-up:', focus.replace(/\s+/g, ' ').slice(0, 120));
    adb('shell', 'input', 'tap', ...at.map(String)); await sleep(1500);
  }
}
const failed = [];
function shot(name) {
  const png = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7, timeout: 30000 });
  writeFileSync(`shot-${name}.png`, png);
  console.log('SHOT', name, execFileSync('convert', ['png:-', '-resize', '360x', '-quality', '60', 'jpg:-'], { input: png, maxBuffer: 5e7 }).toString('base64'));
}
async function see(name, url, text) {
  const t0 = Date.now(); let last;
  while (Date.now() - t0 < 45000) {
    try { last = await run(visible); if (last.url.startsWith(url) && last.text.includes(text)) { const ms = Date.now() - t0; await sleep(2500); shot(name); console.log(`ok   ${name} after ${ms} ms`); return true; } } catch (e) { last = { error: e.message }; }
    await sleep(700);
  }
  failed.push(name); shot(`${name}-fail`); console.log('focus', adb('shell', 'dumpsys window | grep mCurrentFocus || true'));
  console.log(`::error::${name}: "${text}" not on screen, got ${JSON.stringify(last).slice(0, 700)}`);
  if (failed.length >= 4) { console.log('::error::stopped after four failures'); process.exit(1); }
  return false;
}
/** Taps an element the way a finger does: its place on screen is computed from the page. */
async function tap(selector) {
  await clearPopups();
  const p = await run(async (s) => {
    const a = [...document.querySelectorAll(s)].find((e) => e.getBoundingClientRect().width);
    if (!a) return null;
    if (!a.closest('.app-tabs')) { a.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise((r) => setTimeout(r, 1200)); }
    const r = a.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + Math.min(r.height / 2, 200);
    return { x: x * devicePixelRatio, y: y * devicePixelRatio, hit: a.contains(document.elementFromPoint(x, y)) };
  }, selector).catch((e) => ({ error: e.message }));
  if (!p?.hit) { console.log('cannot tap', selector, JSON.stringify(p)); return; }
  const top = Number(adb('shell', 'dumpsys', 'window', 'displays').match(/type=statusBars frame=\[0,0\]\[\d+,(\d+)\]/)?.[1] ?? 128);
  adb('shell', 'input', 'tap', String(Math.round(p.x)), String(Math.round(p.y + top)));
}
const back = async () => { await clearPopups(); adb('shell', 'input', 'keyevent', 'BACK'); };
const HOME = 'كل دوراتك';
const tabTo = (id) => `.app-tabs a[href="/${id}"]`;

await see('home', '/', HOME);
for (const [id, text] of [['werkstoff', 'من الذرة إلى القطعة'], ['thermo', 'الغاز المثالي'], ['miyar', 'المتوسط أم الوسيط']]) { await tap(tabTo(`${id}/index.html`)); await see(id, `/${id}/`, text); }
for (let i = 2; i <= 5; i++) { await tap(tabTo('index.html')); await see(`home-${i}`, '/index.html', HOME); await tap(tabTo('thermo/index.html')); await see(`thermo-${i}`, '/thermo/', 'الغاز المثالي'); }
await back(); await see('back', '/index.html', HOME);
for (const [id, part, text] of [['mizan', 'mizan-control-streamlit', 'كل نظام يبحث عن ميزانه'], ['marsa', 'marsa-english.streamlit.app', 'Exterior car parts'], ['mastara', 'mastara-engineering-drawing', 'Form- und Lagetoleranzen'], ['fluid', 'fluid-mechanics-ar-en', 'الوحدات والأبعاد'], ['schraub', 'schraubrad-app/visual', 'Schraubräder aus Stahl'], ['english', 'engineering-english', 'Present Simple']]) {
  await tap(`main a[href^="https://${part.includes('.') ? part : `anwar914.github.io/${part}`}/"]`);
  await see(id, `/run.html?p=${id}`, text);
  await back(); await see(`${id}-back`, '/index.html', HOME);
}
if (failed.length) { console.log('::error::failed:', failed.join(', ')); process.exit(1); }
