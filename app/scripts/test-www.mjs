// Opens the packaged pages like a phone without internet: any request that leaves the app fails the test.
// Needs Playwright with Chromium. SHOTS=<dir> also writes screenshots.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const WWW = new URL('../www/', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };
const server = createServer((q, r) => {
  try { const p = q.url.split(/[?#]/)[0]; const b = readFileSync(join(WWW, p)); r.writeHead(200, { 'content-type': MIME[extname(p)] || 'text/plain' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(0);
const base = `http://localhost:${server.address().port}`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const ok = (c, name, info = '') => { if (!c) failed++; console.log(c ? 'ok  ' : 'FAIL', name, info); };

await Promise.all([['home', 'index'], ['werkstoff', 'werkstoff/index'], ['thermo', 'thermo/index'], ['miyar', 'miyar/index']].map(async ([id, path]) => {
  const p = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await (await p.context().newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34 } });
  const errors = [], outside = [], missing = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => r.status() === 404 && !r.url().includes('favicon') && missing.push(r.url()));
  await p.route((u) => !u.href.startsWith(base) && !/^(blob|data):/.test(u.protocol), (r) => { outside.push(r.request().url()); r.abort(); });
  await p.goto(`${base}/${path}.html`); await p.waitForTimeout(2500);
  ok(!errors.length, `${id} no script errors`, errors.join(' | '));
  ok(!missing.length, `${id} no missing files`, missing.join(' '));
  const bad = outside;
  ok(!bad.length, `${id} needs no internet`, bad.join(' '));
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${id} no sideways scroll`);
  ok(await p.evaluate(() => [...document.fonts].some((f) => f.status === 'loaded')), `${id} local fonts loaded`);
  ok(await p.$eval('.app-tabs [aria-current]', (a) => a.getBoundingClientRect().bottom <= innerHeight), `${id} tab bar`);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${id}.png` });
  if (id === 'home') {
    await p.evaluate(() => document.querySelector('.lk a[href*="Doshka/werkstoff"]').click());
    await p.waitForURL('**/werkstoff/index.html'); ok(true, 'home link opens the local page');
    await p.evaluate(() => document.querySelector('a[href="../"]').click());
    await p.waitForURL(`${base}/index.html`); ok(true, 'back link returns home');
  }
  if (id === 'thermo') { await p.click('nav [data-u="7"]'); await p.waitForTimeout(1500); ok(await p.frames().at(-1).evaluate(() => !!window.THREE), 'thermo unit 7 has 3D'); }
  if (id === 'werkstoff') {
    await p.$eval('#lab-tensile', (e) => e.scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(2500);
    await p.evaluate(() => { const e = document.querySelector('#tsE'); e.value = 900; e.dispatchEvent(new Event('input')); }); await p.waitForTimeout(500);
    ok(await p.$('#lab-tensile canvas'), 'testing machine renders');
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/lab.png` });
  }
  if (id === 'miyar' && process.env.SHOTS) { await p.click('#index-open'); await p.waitForTimeout(500); await p.screenshot({ path: `${process.env.SHOTS}/miyar-index.png` }); }
}));

/* ---------- The other platforms: every page, inside the app's frame, without internet ---------- */
const pages = readdirSync(join(WWW, 'p'), { recursive: true }).filter((f) => f.endsWith('.html'));
const START = { mizan: 'mizan-control-streamlit/', mastara: 'mastara-engineering-drawing/', fluid: 'fluid-mechanics-ar-en/', schraub: 'schraubrad-app/visual/', english: 'engineering-english/' };
const phone = async (url) => {
  const p = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  p.log = { errors: [], outside: [], missing: [] };
  p.on('pageerror', (e) => p.log.errors.push(e.message));
  p.on('response', (r) => r.status() === 404 && !r.url().includes('favicon') && p.log.missing.push(r.url()));
  await p.route((u) => !u.href.startsWith(base) && !/^(blob|data):/.test(u.protocol), (r) => { p.log.outside.push(r.request().url()); r.abort(); });
  await p.goto(base + url, { waitUntil: 'commit' });
  return p;
};
const clean = (p, name) => ok(!p.log.errors.length && !p.log.missing.length && !p.log.outside.length, `${name} clean and offline`, JSON.stringify(p.log).slice(0, 400));
const only = process.argv.slice(2); // e.g. `npm test -- fluid mizan`
const queue = pages.filter((f) => !only.length || only.includes(f.split('/')[0]));
await Promise.all([0, 1, 2].map(async () => {
  for (let f; (f = queue.shift());) {
    const t0 = Date.now();
    const [id, ...rest] = f.split('/'), file = rest.join('/');
    const p = await phone(`/run.html?p=${id}&f=${encodeURIComponent(file)}`);
    // 3D pages are slow without a GPU, so wait for the page itself rather than a fixed time
    for (let i = 0; i < 40 && (!p.frames()[1] || p.frames()[1].url() === 'about:blank'); i++) await p.waitForTimeout(100);
    const inner = p.frames()[1];
    await inner?.waitForLoadState('load', { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(2000);
    const info = await inner?.evaluate(() => ({ seen: [...document.querySelectorAll('h1,h2,h3,p,button,a,canvas,svg,img,video,li')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 8 && r.height > 8 && r.top > 110 && r.top < innerHeight && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }).length, text: document.body.innerText.trim().length, over: document.documentElement.scrollWidth - innerWidth, wide: innerWidth, mode: document.compatMode, enc: document.characterSet, media: document.querySelectorAll('canvas,svg,img,video').length }));
    clean(p, f);
    ok(info && info.seen > 0 && info.over <= 0 && info.wide < 500 && info.mode === 'CSS1Compat' && info.enc === 'UTF-8' && (info.text > 40 || info.media), `${f} shows content`, `${JSON.stringify(info)} ${Date.now() - t0} ms`);
    if (process.env.SHOTS) await p.screenshot({ timeout: 60000, path: `${process.env.SHOTS}/${f.replace(/\W+/g, '_')}.png` });
    await p.close();
  }
}));
{ // every platform button on the hub opens the packaged copy
  const p = await phone('/index.html');
  for (const [id, path] of [...Object.entries(START).map(([k, v]) => [k, `https://anwar914.github.io/${v}`]), ['marsa', 'https://marsa-english.streamlit.app/']]) {
    await p.goto(base + '/index.html');
    const found = await p.evaluate((u) => { const a = [...document.querySelectorAll('a[href]')].find((x) => x.href === u); a?.click(); return !!a; }, path);
    if (found) await p.waitForURL(`**/run.html?p=${id}*`, { timeout: 5000 }).catch(() => {});
    ok(p.url().includes(`run.html?p=${id}`), `hub opens ${id}`, p.url());
  }
  await p.close();
}
await browser.close(); server.close();
console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
