// Builds app/www from the website: copies the pages and replaces every CDN file with a local copy, so the app works offline.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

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

const FONTS = { 'reem-kufi': [500, 600, 700], 'ibm-plex-sans-arabic': [400, 500, 600, 700], 'ibm-plex-mono': [400, 500, 600], cairo: [400, 600, 700, 800], 'jetbrains-mono': [500, 700] };
let css = '';
for (const [font, weights] of Object.entries(FONTS)) for (const w of weights) {
  const dir = join(NM, '@fontsource', font);
  css += readFileSync(join(dir, `${w}.css`), 'utf8').replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, f) => {
    cpSync(join(dir, 'files', f), join(WWW, 'vendor/fonts', f));
    return `url(/vendor/fonts/${f})`;
  }).replace(/,\s*url\([^)]+\.woff\)\s*format\(['"]woff['"]\)/g, '');
}
writeFileSync(join(WWW, 'vendor/fonts.css'), css);

esbuild.buildSync({ entryPoints: [join(APP, 'src/app.js')], bundle: true, minify: true, format: 'iife', target: ['chrome107', 'safari16'], outfile: join(WWW, 'vendor/app.js') });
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
console.log('www ready');
