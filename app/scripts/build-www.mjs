// Builds app/www: the website plus the other platforms, with every CDN file replaced by a local copy, so all of it works offline.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import esbuild from 'esbuild';
import { fetchPlatforms } from './platforms.mjs';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(APP, '..'), WWW = join(APP, 'www'), NM = join(APP, 'node_modules');
rmSync(WWW, { recursive: true, force: true });
mkdirSync(join(WWW, 'vendor/fonts'), { recursive: true });

for (const p of ['index.html', 'assets', 'werkstoff', 'thermo']) cpSync(join(SITE, p), join(WWW, p), { recursive: true });
// miyar/ lives only on the gh-pages branch
mkdirSync(join(WWW, 'miyar'));
if (existsSync(join(SITE, 'miyar/index.html'))) cpSync(join(SITE, 'miyar/index.html'), join(WWW, 'miyar/index.html'));
else writeFileSync(join(WWW, 'miyar/index.html'), execFileSync('git', ['-C', SITE, 'show', 'origin/gh-pages:miyar/index.html'], { maxBuffer: 1e8 }));

cpSync(join(NM, 'gsap/dist/gsap.min.js'), join(WWW, 'vendor/gsap.min.js'));
cpSync(join(NM, 'gsap/dist/ScrollTrigger.min.js'), join(WWW, 'vendor/ScrollTrigger.min.js'));
cpSync(join(NM, 'three/build/three.min.js'), join(WWW, 'vendor/three-r128.min.js'));

const FONTS = {
  'reem-kufi': [500, 600, 700], 'ibm-plex-sans-arabic': [400, 500, 600, 700], 'ibm-plex-mono': [400, 500, 600], cairo: [400, 600, 700, 800], 'jetbrains-mono': [400, 500, 700],
  inter: [400, 500, 600], 'instrument-serif': [400, '400-italic'], 'ibm-plex-sans': [400, 500, 600], 'ibm-plex-sans-condensed': [400, 500, 700], barlow: [400, 500, 600, 700], 'barlow-semi-condensed': [600, 700],
};
let css = '';
for (const [font, weights] of Object.entries(FONTS)) for (const w of weights) {
  const dir = join(NM, '@fontsource', font);
  css += readFileSync(join(dir, `${w}.css`), 'utf8').replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, f) => {
    cpSync(join(dir, 'files', f), join(WWW, 'vendor/fonts', f));
    return `url(/vendor/fonts/${f})`;
  }).replace(/,\s*url\([^)]+\.woff\)\s*format\(['"]woff['"]\)/g, '');
}
writeFileSync(join(WWW, 'vendor/fonts.css'), css);

for (const f of ['app', 'frame']) esbuild.buildSync({ entryPoints: [join(APP, `src/${f}.js`)], bundle: true, minify: true, format: 'iife', target: ['chrome107', 'safari16'], outfile: join(WWW, `vendor/${f}.js`) });
cpSync(join(APP, 'src/app.css'), join(WWW, 'vendor/app.css'));

const once = (s, re, to) => { if (!re.test(s)) throw new Error(`pattern not found: ${re}`); return s.replace(re, to); };
for (const [id, file] of [['home', 'index.html'], ['werkstoff', 'werkstoff/index.html'], ['thermo', 'thermo/index.html'], ['miyar', 'miyar/index.html']]) {
  let s = readFileSync(join(WWW, file), 'utf8');
  s = s.replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"'\\]+/g, '/vendor/fonts.css')
    .replaceAll('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', '/vendor/three-r128.min.js')
    .replace(/https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/gsap\/3\.12\.5\//g, '/vendor/')
    .replace(/<link\b[^>]*rel=\\?["']?preconnect[^>]*>/g, '')
    .replace(/<link rel="manifest"[^>]*>|<link rel="apple-touch-icon"[^>]*>|<script src="[./]*pwa\.js"><\/script>/g, ''); // home-screen install is for the website only
  if (id === 'thermo') s = once(s, /<head>/, '<head><link rel="stylesheet" href="/vendor/fonts.css">');
  s = once(s, /<html /, `<html data-app="${id}" `);
  s = once(s, /(<meta name="viewport" content="width=device-width, ?initial-scale=1)/, '$1, viewport-fit=cover');
  s = once(s, /<\/head>/, '<link rel="stylesheet" href="/vendor/app.css"></head>');
  const end = s.lastIndexOf('</body>');
  s = s.slice(0, end) + '<script src="/vendor/app.js"></script>' + s.slice(end);
  const cdn = s.match(/https:\/\/(cdnjs|fonts\.|unpkg|cdn\.)[^"'\\ ]+/);
  if (cdn) throw new Error(`${file} still loads ${cdn[0]}`);
  writeFileSync(join(WWW, file), s);
}

// The hub's two films ship with the gears platform
const hub = join(WWW, 'index.html');
writeFileSync(hub, readFileSync(hub, 'utf8').replaceAll('src="https://anwar914.github.io/schraubrad-app/visual/film/', 'src="/p/schraub/film/'));

/* ---------- The other platforms, each in www/p/<id>/ and shown by run.html ---------- */
writeFileSync(join(WWW, 'run.html'), '<!DOCTYPE html><html lang="ar" dir="rtl" data-app="run"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>مهندس+</title><link rel="stylesheet" href="/vendor/fonts.css"><link rel="stylesheet" href="/vendor/app.css"></head><body><script src="/vendor/app.js"></script></body></html>');

const SRC = fetchPlatforms();
const P = (...a) => join(WWW, 'p', ...a);
const sh = (cwd, cmd, ...a) => execFileSync(cmd, a, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
const skip = (re) => (f) => !re.test(f);

// ميزان: React app, built from source
const web = join(SRC, 'mizan/web');
if (!existsSync(join(web, 'node_modules'))) sh(web, 'npm', 'ci', '--no-audit', '--no-fund');
sh(web, 'npx', 'vite', 'build');
cpSync(join(web, 'dist'), P('mizan'), { recursive: true });

// مرسى: the page that the Streamlit app wraps, plus the films below it
mkdirSync(P('marsa'), { recursive: true });
cpSync(join(SRC, 'marsa/AutoAnatomy3D.html'), P('marsa/AutoAnatomy3D.html'));
cpSync(join(SRC, 'marsa/media'), P('marsa/media'), { recursive: true });
writeFileSync(P('marsa/films.html'), `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>أفلام مرسى</title><link rel="stylesheet" href="/vendor/fonts.css"><style>body{margin:0;padding:20px;background:#0E1A2B;color:#fff;font:500 16px/1.6 'IBM Plex Sans Arabic',sans-serif}figure{max-width:900px;margin:0 auto 28px}video{width:100%;border-radius:12px;background:#000}figcaption{margin-top:8px}</style></head><body>${
  [['marsa-teardown', 'تفكيك السيارة · Car teardown · Auto zerlegen'], ['marsa-physics', 'فيزياء القيادة: 0–100 km/h وفرملة كاملة · Driving physics']].map(([f, t]) => `<figure><video controls playsinline preload="metadata" src="media/${f}.mp4"></video><figcaption>${t}</figcaption></figure>`).join('')}</body></html>`);

cpSync(join(SRC, 'mastara/dist'), P('mastara'), { recursive: true });
writeFileSync(P('mastara/streamlit-frame.js'), '// Only for the Streamlit frame, not used in the app\n');
cpSync(join(SRC, 'schraub/visual'), P('schraub'), { recursive: true, filter: skip(/-src$|README|\.gitignore/) });
mkdirSync(P('english'), { recursive: true });
for (const f of ['index.html', 'exam.html', 'assets']) cpSync(join(SRC, 'english', f), P('english', f), { recursive: true });
mkdirSync(P('fluid'), { recursive: true });
cpSync(join(SRC, 'fluid/index.html'), P('fluid/index.html'));

// Libraries they load from CDNs
const T = join(NM, 'three-r170');
for (const f of ['build/three.module.js', 'examples/jsm/controls', 'examples/jsm/geometries', 'examples/jsm/loaders/RGBELoader.js', 'examples/jsm/postprocessing', 'examples/jsm/shaders', 'examples/jsm/math', 'examples/jsm/utils/BufferGeometryUtils.js'])
  cpSync(join(T, f), join(WWW, 'vendor/three-r170', f), { recursive: true });
cpSync(join(NM, 'mathjax/es5/tex-svg.js'), join(WWW, 'vendor/mathjax/tex-svg.js'));
cpSync(join(NM, 'mathjax/es5/input/tex/extensions'), join(WWW, 'vendor/mathjax/input/tex/extensions'), { recursive: true });

const localise = (t) => t
  .replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"'\\)\s]+/g, '/vendor/fonts.css')
  .replace(/<link\b[^>]*rel=\\?["']?preconnect[^>]*>/g, '')
  .replaceAll('https://cdn.jsdelivr.net/npm/three@0.170.0/', '/vendor/three-r170/')
  .replaceAll('https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/', '/vendor/mathjax/');

// ميكانيك الموائع: its machines are gzipped pages inside the page, and its styles come from the Tailwind CDN script
{
  let s = readFileSync(P('fluid/index.html'), 'utf8');
  s = s.replace(/(<script type="application\/octet-stream" id="machine-[^"]+">)([^<]+)/g, (_, tag, b64) => tag + gzipSync(localise(gunzipSync(Buffer.from(b64.trim(), 'base64')).toString('utf8')), { level: 9 }).toString('base64'));
  const cfg = s.match(/<script>\s*tailwind\.config = (\{[\s\S]*?\});?\s*<\/script>/);
  if (!cfg) throw new Error('fluid: tailwind config not found');
  const tmp = join(APP, '.platforms/tw'); mkdirSync(tmp, { recursive: true });
  writeFileSync(join(tmp, 'page.html'), s.replace(/<script type="application\/octet-stream"[\s\S]*?<\/script>/g, ''));
  writeFileSync(join(tmp, 'tailwind.config.cjs'), `module.exports = Object.assign(${cfg[1]}, { content: [${JSON.stringify(join(tmp, 'page.html'))}] });`);
  writeFileSync(join(tmp, 'in.css'), '@tailwind base;@tailwind components;@tailwind utilities;');
  sh(APP, 'npx', 'tailwindcss', '-c', join(tmp, 'tailwind.config.cjs'), '-i', join(tmp, 'in.css'), '-o', P('fluid/tailwind.css'), '--minify');
  s = once(s.replace(cfg[0], ''), /<script src="https:\/\/cdn\.tailwindcss\.com[^"]*"><\/script>/, '');
  // The source is a fragment without doctype, charset or viewport. The CDN script would add its styles last, so do we.
  s = once(s, /<\/style>/, '</style><link rel="stylesheet" href="tailwind.css">');
  s = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' + s;
  writeFileSync(P('fluid/index.html'), s);
}

for (const f of readdirSync(P(), { recursive: true })) {
  if (!/\.(html|js|css)$/.test(f)) continue;
  let s = localise(readFileSync(P(f), 'utf8'));
  if (f.endsWith('.html')) {
    // first script of the page, but never before the doctype
    const at = [/<head(\s[^>]*)?>/i, /<meta charset[^>]*>/i, /<html[^>]*>/i, /<!doctype[^>]*>/i].find((re) => re.test(s));
    if (!at) throw new Error(`p/${f}: no head`);
    if (!/<!doctype/i.test(s.slice(0, 300))) s = '<!DOCTYPE html>' + s;
    s = s.replace(at, '$&<script src="/vendor/frame.js"></script>');
  }
  const cdn = s.match(/https:\/\/(cdnjs|cdn\.|fonts\.|unpkg)[^"'\\ )]+/);
  if (cdn) throw new Error(`p/${f} still loads ${cdn[0]}`);
  writeFileSync(P(f), s);
}
console.log('www ready');
