// Which web addresses are shipped inside the app, and where.
const GH = 'https://anwar914.github.io/';
export const PLATFORMS = {
  mizan: { name: 'ميزان · هندسة التحكم', web: [GH + 'mizan-control-streamlit/'], start: 'index.html' },
  marsa: { name: 'مرسى · إنجليزية السيارات', web: ['https://marsa-english.streamlit.app/'], start: 'AutoAnatomy3D.html', tabs: [['AutoAnatomy3D.html', 'التطبيق'], ['films.html', 'الأفلام']] },
  mastara: { name: 'مسطرة · الرسم الهندسي', web: [GH + 'mastara-engineering-drawing/'], start: 'index.html' },
  fluid: { name: 'ميكانيك الموائع', web: [GH + 'fluid-mechanics-ar-en/'], start: 'index.html' },
  schraub: { name: 'التروس الحلزونية', web: [GH + 'schraubrad-app/visual/'], start: 'index.html' },
  english: { name: 'الإنجليزية الهندسية', web: [GH + 'engineering-english/'], start: 'index.html' },
};
const SITE = GH + 'Doshka/';
const index = (path) => path.replace(/(^|\/)$/, '$1index.html');

/** Full address -> { top } for a page of the hub, { id, path } for a page of a platform, null when it needs the internet. */
export function route(href) {
  const url = new URL(href), bare = url.origin + url.pathname, tail = url.search + url.hash;
  if (bare.startsWith(SITE)) return { top: '/' + index(bare.slice(SITE.length)) + tail };
  for (const [id, p] of Object.entries(PLATFORMS)) for (const w of p.web) {
    if (bare.startsWith(w) || bare + '/' === w) return { id, path: (bare.slice(w.length) ? index(bare.slice(w.length)) : p.start) + tail };
  }
  if (url.origin === location.origin) return { top: index(url.pathname) + tail };
  return null;
}
export const runUrl = ({ id, path }) => `/run.html?p=${id}&f=${encodeURIComponent(path)}`;
