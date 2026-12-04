// usage: node audit.js <html> <tag>
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');
const file = 'file://' + path.resolve(process.argv[2]);
const tag = process.argv[3];
const out = path.join(__dirname, 'shots'); fs.mkdirSync(out, { recursive: true });
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const R = { tag, mobile: {}, desktop: {} };
const shot = (p, n, opts = {}) => p.screenshot({ path: `${out}/${tag}-${n}.png`, ...opts });

async function overflow(p) {
  return p.evaluate(() => ({ docW: document.documentElement.scrollWidth, vw: innerWidth,
    wide: [...document.querySelectorAll('main *')].filter(e => { if (e.closest('pre')) return false; const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).slice(0, 5).map(e => e.tagName + '.' + e.className) }));
}
async function focusInfo(p) {
  return p.evaluate(() => {
    const e = document.activeElement; if (!e || e === document.body) return 'BODY';
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    const inView = r.bottom > 0 && r.top < innerHeight && r.width > 0;
    const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none';
    return `${e.tagName}${e.id ? '#' + e.id : ''}${e.className ? '.' + String(e.className).split(' ')[0] : ''} "${(e.textContent || e.value || '').trim().slice(0, 28)}" ring=${ring} inView=${inView}`;
  });
}
async function indicatorMatch(p) {
  return p.evaluate(() => { const t = document.querySelector('[role=tab][aria-selected=true]').getBoundingClientRect(), i = document.querySelector('.indicator').getBoundingClientRect(); return Math.round(Math.abs(t.left - i.left)) + 'px off'; });
}

(async () => {
  const b = await chromium.launch();
  // ---------- MOBILE ----------
  {
    const ctx = await b.newContext({ ...devices['Pixel 7'] });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(file); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    const m = R.mobile; m.plexLoaded = await p.evaluate(() => document.fonts.check('16px "IBM Plex Sans Arabic"') && [...document.fonts].some(f => f.family.includes('Plex') && f.status === 'loaded'));
    await shot(p, 'm01-first-screen');
    m.firstScreen = await p.evaluate(() => {
      const vis = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), visible: r.top < innerHeight && r.bottom > 0 }; };
      return { vh: innerHeight, h1: vis('h1'), tabs: vis('.tabs'), chart: vis('.chart'), concept: vis('.labtext h2'), slider: vis('#range'), cta: vis('#p0 [data-go]') };
    });
    m.overflow = {};
    for (let i = 0; i < 10; i++) {
      await p.evaluate(i => { lesson(i) }, i);
      for (let t = 0; t < 3; t++) { await p.evaluate(t => switchTab(t), t); const o = await overflow(p); if (o.docW > o.vw || o.wide.length) m.overflow[`L${i + 1}T${t}`] = o; }
    }
    await p.evaluate(() => { lesson(0); scrollTo(0, 0) });
    // journey: explanation -> example via bottom button -> exercise -> back to explanation
    await p.click('#p0 [data-go="1"]'); await p.waitForTimeout(250);
    m.afterGoExample = { tabTopInViewport: await p.evaluate(() => Math.round(document.querySelector('.tabs').getBoundingClientRect().top)), indicator: await indicatorMatch(p) };
    await shot(p, 'm02-example');
    await p.click('#p1 [data-go="2"]'); await p.waitForTimeout(250);
    await shot(p, 'm03-exercise');
    // wrong answer
    await p.check('#p2 [data-q="0"] input[value="0"]'); await p.click('#p2 [data-q="0"] button[type=submit]'); await p.waitForTimeout(150);
    m.wrong = await p.evaluate(() => ({ cls: feedback && document.querySelector('#p2 [data-q="0"] .fb').className, text: document.querySelector('#p2 [data-q="0"] .fb').innerText, radiosEnabled: [...document.querySelectorAll('#p2 input')].every(r => !r.disabled) }));
    await p.locator('#p2 [data-q="0"] .fb').scrollIntoViewIfNeeded(); await shot(p, 'm04-wrong');
    await p.check('#p2 [data-q="0"] input[value="1"]'); await p.click('#p2 [data-q="0"] button[type=submit]'); await p.waitForTimeout(150);
    m.right = await p.evaluate(() => ({ text: document.querySelector('#p2 [data-q="0"] .fb').innerText, next: !!document.querySelector('[data-next]'), count: document.querySelector('#count').textContent }));
    m.nextAfterOnlyQ1 = m.right.next;
    for (const k of [1, 2]) { const ans = await p.evaluate(k => lessons[0].quizzes[k].answer, k); await p.check(`#p2 [data-q="${k}"] input[value="${ans}"]`); await p.click(`#p2 [data-q="${k}"] button[type=submit]`); }
    await p.waitForTimeout(150);
    m.allRight = await p.evaluate(() => ({ prog: document.querySelector('#qprog').textContent, next: !!document.querySelector('[data-next]'), count: document.querySelector('#count').textContent }));
    await p.locator('#next').scrollIntoViewIfNeeded(); await shot(p, 'm05-right');
    // back to explanation from bottom of the long explanation panel: how far to scroll?
    await p.evaluate(() => { switchTab(0); scrollTo(0, document.body.scrollHeight) }); await p.waitForTimeout(400);
    m.fromBottomOfExplanation = await p.evaluate(() => ({ tabsTop: Math.round(document.querySelector('.tabs').getBoundingClientRect().top), stickyTabs: getComputedStyle(document.querySelector('.tabs')).position }));
    await shot(p, 'm06-bottom-of-explanation');
    await p.click('#p0 [data-go="1"]'); await p.waitForTimeout(200);
    m.goFromBottom = await p.evaluate(() => ({ panelTopMinusTabsBottom: Math.round(document.querySelector('#p1').getBoundingClientRect().top - document.querySelector('.tabs').getBoundingClientRect().bottom), tabsTop: Math.round(document.querySelector('.tabs').getBoundingClientRect().top) }));
    await shot(p, 'm06b-after-go-from-bottom');
    // drawer
    await p.evaluate(() => scrollTo(0, 0)); await p.click('#index-open'); await p.waitForTimeout(200);
    await shot(p, 'm07-drawer');
    m.drawerFocus = await focusInfo(p);
    await p.keyboard.press('Escape'); m.afterEscFocus = await focusInfo(p);
    // bidi samples
    for (const [i, t, n] of [[3, 2, 'm08-bidi-L3-quiz'], [5, 0, 'm09-bidi-L6-panel'], [3, 0, 'm10-bidi-L4-text'], [6, 1, 'm11-bidi-L7-sql'], [4, 1, 'm12-bidi-L5-flow']]) {
      await p.evaluate(([i, t]) => { lesson(i); switchTab(t); scrollTo(0, 0); document.querySelectorAll('details').forEach(d => d.open = true) }, [i, t]);
      const sel = t === 0 ? '.lab' : t === 1 ? '#p1 .block' : '#p2 .block';
      await p.locator(sel).screenshot({ path: `${out}/${tag}-${n}.png` });
    }
    await p.evaluate(() => { lesson(2); switchTab(1) }); await p.addScriptTag({ content: axeSrc });
    m.axeL3example = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map(v => v.id));
    m.errors = errs; await ctx.close();
  }
  // ---------- DESKTOP ----------
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(file); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    const d = R.desktop;
    await shot(p, 'd01-first-screen');
    d.indicatorInitial = await indicatorMatch(p);
    // fold index then check indicator
    await p.click('#index-close'); await p.waitForTimeout(300);
    d.indicatorAfterFold = await indicatorMatch(p); d.openBtnVisible = await p.isVisible('#index-open');
    await shot(p, 'd02-folded-index');
    await p.click('#index-open'); await p.waitForTimeout(300);
    d.indicatorAfterUnfold = await indicatorMatch(p);
    // keyboard-only journey from fresh load
    await p.goto(file); await p.waitForTimeout(200);
    d.tabSeq = [];
    for (let k = 0; k < 22; k++) { await p.keyboard.press('Tab'); d.tabSeq.push(await focusInfo(p)); }
    // keyboard: reach tabs, arrow to exercise, answer with keyboard
    await p.focus('#t0'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft');
    d.arrowTo = await focusInfo(p); d.arrowPanelVisible = await p.isVisible('#p2');
    await p.keyboard.press('Tab'); d.afterTabFromTablist = await focusInfo(p);
    // focus first radio
    await p.focus('#p2 [data-q="0"] input[value="0"]'); await p.keyboard.press('Space'); d.radioFocus = await focusInfo(p);
    await p.locator('#p2 .choice').first().screenshot({ path: `${out}/${tag}-d03-radio-focus.png` });
    await p.keyboard.press('Enter'); await p.waitForTimeout(100);
    d.kbWrong = await p.evaluate(() => document.querySelector('#p2 [data-q="0"] .fb').innerText);
    d.focusAfterSubmit = await focusInfo(p);
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
    d.kbRight = await p.evaluate(() => document.querySelector('#p2 [data-q="0"] .fb').innerText);
    for (const k of [1, 2]) { const ans = await p.evaluate(k => lessons[0].quizzes[k].answer, k); await p.focus(`#p2 [data-q="${k}"] input[value="0"]`); for (let j = 0; j < ans; j++) await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); }
    await p.waitForTimeout(100); d.kbAll = await p.evaluate(() => document.querySelector('#qprog').textContent);
    await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); d.toNext = await focusInfo(p);
    await p.keyboard.press('Shift+Tab'); d.shiftBack = await focusInfo(p);
    await shot(p, 'd04-kb-correct');
    // focus ring screenshots on key controls
    await p.evaluate(() => { switchTab(0) }); await p.focus('#t0'); await p.keyboard.press('Tab');
    await p.keyboard.press('Shift+Tab'); await p.locator('.tabs').screenshot({ path: `${out}/${tag}-d05-tab-focus.png` });
    await p.focus('#range'); await p.keyboard.press('ArrowRight');
    d.rangeFocus = await focusInfo(p); d.rangeValue = await p.evaluate(() => [document.querySelector('#last-output').textContent, document.querySelector('#mean').textContent]);
    await p.locator('.labtext').screenshot({ path: `${out}/${tag}-d06-range-focus.png` });
    // refs dialog
    await p.click('#sources'); d.refs = await p.evaluate(() => [...document.querySelectorAll('#ref-content a')].map(a => a.href.slice(0, 60)));
    await p.keyboard.press('Escape'); d.afterRefsFocus = await focusInfo(p);
    // axe
    await p.addScriptTag({ content: axeSrc });
    d.axe = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map(v => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`));
    d.errors = errs; await ctx.close();
  }
  R.widths = {};
  for (const w of [320, 900, 1024]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 } }); const p = await ctx.newPage(); await p.goto(file);
    const bad = [];
    for (let i = 0; i < 10; i++) for (let t = 0; t < 3; t++) { await p.evaluate(([i, t]) => { lesson(i); switchTab(t) }, [i, t]); const o = await overflow(p); if (o.docW > o.vw || o.wide.length) bad.push(`L${i + 1}T${t}:${o.wide.join(',')}`); }
    R.widths[w] = bad.length ? bad : 'no overflow'; await ctx.close();
  }
  await b.close();
  fs.writeFileSync(`${out}/${tag}-report.json`, JSON.stringify(R, null, 1));
  console.log(JSON.stringify(R, null, 1));
})();
