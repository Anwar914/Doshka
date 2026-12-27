// Opens the packaged pages like a phone without internet: any request that leaves the app fails the test.
// Needs Playwright with Chromium. SHOTS=<dir> also writes screenshots.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const WWW = new URL('../www/', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp' };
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
  const bad = outside.filter((u) => !u.endsWith('.mp4')); // the two films stream online, with a local poster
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
await browser.close(); server.close();
console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
