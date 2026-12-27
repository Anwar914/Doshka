/* =========================================================
   3D labs for the Werkstoffkunde course (three.js, loaded on demand).
   Uses the helpers of index.html at call time: $, ml, tri, fmt, numL,
   segBtns, segWire, labShell, reduceMotion, TS (tensile data).
   ========================================================= */
let threeReady = null;
function loadThree() {
  return threeReady || (threeReady = new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'vendor/three.bundle.js'; s.onload = () => ok(window.THREE); s.onerror = no;
    document.head.appendChild(s);
  }));
}
const curL = () => { const l = document.documentElement.dataset.lang; return l === 'all' ? 'ar' : l; };
const GOLD = 0xE2A13B, STEEL = 0xC9D1D9, DARK = 0x33414F, BLUE = 0x6FA8D6, RED = 0xD9604F;

/* ---------- Stage: canvas, light, orbit, labels, render on demand ---------- */
function stage3D(host, o) {
  host.classList.add('stage');
  host.innerHTML = `<canvas tabindex="0" role="img" aria-label="${o.label}"></canvas><div class="stage__tags"></div>
    <div class="stage__zoom"><button type="button" data-z="in" aria-label="+">+</button><button type="button" data-z="out" aria-label="−">−</button><button type="button" data-z="home" aria-label="⟲">⟲</button></div>
    <p class="stage__load">${ml({ ar: 'يُحمَّل المشهد…', de: '3D-Szene lädt …', en: 'Loading 3D scene…' }, 'ml-i')}</p>`;
  const cv = $('canvas', host), tagBox = $('.stage__tags', host);
  let ctx = null, started = false, visible = false, dirty = true, raf = 0, last = 0, busy = false;
  const fail = (e) => { console.warn('3D unavailable', e); host.classList.add('stage--off'); $('.stage__load', host).innerHTML = ml({ ar: 'المتصفح لا يدعم WebGL، لذلك لا يظهر المشهد ثلاثي الأبعاد. القيم والشرح تعمل كالمعتاد.', de: 'Ohne WebGL gibt es keine 3D-Szene. Werte und Erklärungen funktionieren weiter.', en: 'No 3D scene without WebGL. Values and explanations still work.' }, 'ml-i'); o.onFail && o.onFail(); };
  const loop = (t) => {
    raf = 0; if (!ctx || !visible) return;
    busy = true; // a kick() from inside this frame must not queue a second frame
    const dt = Math.min((t - last) / 1000, .05); last = t;
    let more = false;
    if (ctx.cam) more = ctx.cam(dt) || more;
    if (o.frame) more = o.frame(ctx, dt, t / 1000) || more;
    if (dirty || more) {
      dirty = false;
      ctx.controls.update(); ctx.renderer.render(ctx.scene, ctx.camera); place();
    }
    busy = false; raf = requestAnimationFrame(loop);
  };
  const kick = () => { dirty = true; if (!raf && !busy && visible) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  const place = () => {
    const w = host.clientWidth, h = host.clientHeight, v = new THREE.Vector3();
    ctx.tags.forEach(t => {
      const show = t.on !== false; t.el.hidden = !show; if (!show) return;
      v.copy(typeof t.at === 'function' ? t.at() : t.at).project(ctx.camera);
      const tw = t.el.offsetWidth / 2 + 6;
      t.el.style.transform = `translate(${Math.min(Math.max((v.x + 1) / 2 * w, tw), w - tw).toFixed(1)}px,${Math.min(Math.max((1 - v.y) / 2 * h, 14), h - 14).toFixed(1)}px) translate(-50%,-50%)`;
      if (v.z > 1) t.el.hidden = true;
    });
  };
  const start = async () => {
    started = true;
    let T; try { T = await loadThree(); } catch (e) { return fail(e); }
    let renderer; try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return fail(e); }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = o.exposure || 1.05;
    renderer.localClippingEnabled = true;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(o.fov || 32, 1, .1, 200);
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .55; pm.dispose();
    const sun = new T.DirectionalLight(0xffffff, 2.1); sun.position.set(5, 11, 8); scene.add(sun, new T.HemisphereLight(0xdfe9f5, 0x26323f, .7));
    const controls = new T.OrbitControls(camera, cv);
    controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = false; controls.minPolarAngle = .25; controls.maxPolarAngle = o.maxPolar || 2.6;
    cv.style.touchAction = 'pan-y'; // vertical swipes keep scrolling the page
    controls.addEventListener('change', kick);
    const fitK = () => Math.max(1, (o.fitAspect || 1.2) / camera.aspect);
    ctx = { T, scene, camera, controls, renderer, sun, tags: [], kick, host,
      tag(at, html, cls = '') { const el = document.createElement('span'); el.className = 'tag3d ' + cls; el.innerHTML = html; tagBox.appendChild(el); const t = { el, at, on: true }; ctx.tags.push(t); return t; },
      clearTags() { ctx.tags.forEach(t => t.el.remove()); ctx.tags = []; },
      view(pos, target, fast) {
        // distance grows on narrow screens so that the same width stays in view
        const tg = new T.Vector3(...target), k = ctx.fit = fitK(), p = new T.Vector3(...pos).sub(tg).multiplyScalar(k).add(tg);
        if (fast || reduceMotion) { camera.position.copy(p); controls.target.copy(tg); ctx.cam = null; kick(); return; }
        const p0 = camera.position.clone(), t0 = controls.target.clone(); let u = 0;
        ctx.cam = (dt) => { u = Math.min(u + dt / .8, 1); const e = 1 - Math.pow(1 - u, 3); camera.position.lerpVectors(p0, p, e); controls.target.lerpVectors(t0, tg, e); if (u >= 1) ctx.cam = null; return true; };
        kick();
      },
      zoom(f) { camera.position.sub(controls.target).multiplyScalar(f).add(controls.target); kick(); } };
    controls.addEventListener('start', () => { ctx.cam = null; });
    const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (ctx.fit) { const k = fitK(); camera.position.sub(controls.target).multiplyScalar(k / ctx.fit).add(controls.target); ctx.fit = k; } kick(); };
    size(); new ResizeObserver(size).observe(host);
    o.build(ctx); ctx.view(o.cam, o.target || [0, 0, 0], true);
    host.classList.add('stage--on');
    $('.stage__zoom', host).addEventListener('click', e => { const z = e.target.closest('button')?.dataset.z; if (z === 'home') { o.home ? o.home(ctx) : ctx.view(o.cam, o.target || [0, 0, 0]); } else if (z) ctx.zoom(z === 'in' ? .85 : 1.18); });
    cv.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] }[e.key]; if (!d) return; e.preventDefault(); ctx.cam = null;
      const s = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); s.theta += d[0]; s.phi = Math.min(Math.max(s.phi + d[1], .25), o.maxPolar || 2.6);
      camera.position.setFromSpherical(s).add(controls.target); kick();
    });
    // click (not drag) picks a part
    let dn = null; cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; });
    cv.addEventListener('pointerup', e => {
      if (!dn || !o.pick || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 5) return;
      const r = cv.getBoundingClientRect(), rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
      for (const h of rc.intersectObjects(scene.children, true)) { let n = h.object; while (n && !n.userData.part) n = n.parent; if (n && n.visible) { o.pick(n.userData.part); break; } }
    });
    kick();
  };
  new IntersectionObserver(es => { if (es[0].isIntersecting && !started) start(); }, { rootMargin: '700px' }).observe(host);
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }).observe(host);
  return { kick, get ctx() { return ctx; } };
}

/* Instanced balls; list items: {p:[x,y,z], r, c} */
function balls(T, list, mat) {
  const m = new T.InstancedMesh(new T.SphereGeometry(1, 32, 22), mat || new T.MeshStandardMaterial({ roughness: .32, metalness: .15 }), list.length);
  m.frustumCulled = false; setBalls(T, m, list); return m;
}
function setBalls(T, m, list) {
  const M = new T.Matrix4(), c = new T.Color();
  list.forEach((a, i) => { M.makeScale(a.r, a.r, a.r).setPosition(a.p[0], a.p[1], a.p[2]); m.setMatrixAt(i, M); m.setColorAt(i, c.setHex(a.c)); });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
}
function rod(T, a, b, r, mat) {
  const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), m = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 14), mat);
  m.position.copy(A).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return m;
}
function dropGroup(g) { g.traverse(n => { n.geometry && n.geometry.dispose(); n.material && [].concat(n.material).forEach(m => m.dispose()); }); g.removeFromParent(); }
const row = (k, v, hot) => `<div><span>${ml(k, 'ml-i')}</span><b${hot ? ' style="color:#E2A13B"' : ''}>${v}</b></div>`;
const L3 = (ar, de, en) => ({ ar, de, en });
const chk = (id, t, on) => `<label class="chk"><input type="checkbox" id="${id}"${on ? ' checked' : ''}/>${ml(t, 'ml-i')}</label>`;
const rng = (id, t, a) => `<div class="rng"><label for="${id}"><span>${ml(t, 'ml-i')}</span><output id="${id}o"></output></label><input id="${id}" type="range" ${a} /></div>`;

/* =========================================================
   02 Atom and bonding
   ========================================================= */
function lab3dAtom(el) {
  const EL = [
    { s: 'C', Z: 6, N: 6, sh: [2, 4], n: L3('كربون', 'Kohlenstoff', 'carbon'), ion: L3('يشارك 4 إلكترونات', 'teilt 4 Elektronen', 'shares 4 electrons') },
    { s: 'Na', Z: 11, N: 12, sh: [2, 8, 1], n: L3('صوديوم', 'Natrium', 'sodium'), ion: L3('يعطي 1 ← Na⁺', 'gibt 1 ab → Na⁺', 'gives 1 → Na⁺') },
    { s: 'Al', Z: 13, N: 14, sh: [2, 8, 3], n: L3('ألمنيوم', 'Aluminium', 'aluminium'), ion: L3('يعطي 3 ← Al³⁺', 'gibt 3 ab → Al³⁺', 'gives 3 → Al³⁺') },
    { s: 'Si', Z: 14, N: 14, sh: [2, 8, 4], n: L3('سيليكون', 'Silizium', 'silicon'), ion: L3('يشارك 4 إلكترونات', 'teilt 4 Elektronen', 'shares 4 electrons') },
    { s: 'Cl', Z: 17, N: 18, sh: [2, 8, 7], n: L3('كلور', 'Chlor', 'chlorine'), ion: L3('يأخذ 1 ← Cl⁻', 'nimmt 1 auf → Cl⁻', 'takes 1 → Cl⁻') },
    { s: 'Fe', Z: 26, N: 30, sh: [2, 8, 14, 2], n: L3('حديد', 'Eisen', 'iron'), ion: L3('Fe²⁺ أو Fe³⁺', 'Fe²⁺ oder Fe³⁺', 'Fe²⁺ or Fe³⁺') },
    { s: 'Cu', Z: 29, N: 34, sh: [2, 8, 18, 1], n: L3('نحاس', 'Kupfer', 'copper'), ion: L3('Cu⁺ أو Cu²⁺', 'Cu⁺ oder Cu²⁺', 'Cu⁺ or Cu²⁺') }
  ];
  const MODES = [
    { t: L3('ذرة مفردة', 'Einzelatom', 'Single atom') },
    { t: L3('فلزية', 'metallisch', 'metallic'), a: L3('الطبقة تنزلق والسحابة الإلكترونية تبقي الأنوية متماسكة: لذلك المعادن مطيلية.', 'Die Ebene gleitet ab, das Elektronengas hält die Rümpfe weiter zusammen: Metalle sind duktil.', 'The layer glides and the electron sea keeps the cores together: metals are ductile.') },
    { t: L3('أيونية', 'ionisch', 'ionic'), a: L3('بعد إزاحة نصف خطوة تتقابل الشحنات المتشابهة فتتنافر وتنفلق البلورة: لذلك الأملاح والسيراميك هشة.', 'Nach der Verschiebung stehen gleiche Ladungen gegenüber, sie stoßen sich ab, der Kristall spaltet: spröde.', 'After the shift, like charges face each other and repel, so the crystal cleaves: brittle.') },
    { t: L3('تساهمية', 'kovalent', 'covalent'), a: L3('الروابط موجَّهة ولا تنزلق. حين تنكسر تنفصل البلورة: صلابة عالية جداً لكن هشاشة.', 'Gerichtete Bindungen können nicht gleiten. Reißen sie, trennt sich der Kristall: sehr hart, aber spröde.', 'Directed bonds cannot glide. Once they break, the crystal separates: very hard but brittle.') },
    { t: L3('فان دير فالس', 'Van der Waals', 'van der Waals'), a: L3('داخل السلسلة روابط تساهمية قوية، وبين السلاسل قوى ضعيفة: السلاسل تنزلق بسهولة كما في PE.', 'In der Kette starke kovalente Bindungen, zwischen den Ketten nur schwache Kräfte: Ketten gleiten leicht (PE).', 'Strong covalent bonds within a chain, weak forces between chains: they slide easily (PE).') }
  ];
  const { fig, side } = labShell(el, 'atom',
    L3('اسحب لتدوير المشهد. ابدأ بالذرة المفردة، ثم اختر نوع الرابطة وأزِح الطبقة العليا لترى لماذا تكون المادة مطيلية أو هشة.', 'Zum Drehen ziehen. Erst das Einzelatom, dann eine Bindungsart wählen und die obere Ebene verschieben: So zeigt sich, warum ein Stoff duktil oder spröde ist.', 'Drag to rotate. Start with the single atom, then pick a bond type and shift the top layer to see why a material is ductile or brittle.'),
    `<div id="atMode">${segBtns(MODES.map(m => ml(m.t, 'ml-i')))}</div><div id="atEl">${segBtns(EL.map(e => e.s), 'mono')}</div>
     <div id="atSh" hidden>${rng('atS', L3('إزاحة الطبقة العليا', 'Verschiebung der oberen Ebene', 'shift of the top layer'), 'min="0" max="100" value="0"')}<div id="atFieldBox">${chk('atField', L3('جهد كهربائي (تيار)', 'elektrische Spannung (Strom)', 'electric field (current)'))}</div></div>
     <div class="result" id="atTxt" aria-live="polite"></div><div class="read" id="atRead"></div>`);
  let mode = 0, ei = 5, g = null, upd = null, anim = null;
  const sl = $('#atS', side), field = $('#atField', side);
  const buildAtom = (c) => {
    const T = c.T, e = EL[ei], grp = new T.Group(), n = e.Z + e.N, R = .17 * Math.cbrt(n), list = [];
    // nucleus: golden-spiral packing, protons and neutrons mixed
    const order = Array.from({ length: n }, (_, i) => i * e.Z % n < e.Z);
    for (let i = 0; i < n; i++) { const r = R * Math.cbrt((i + .5) / n), ph = Math.acos(1 - 2 * ((i * .7548777) % 1)), th = 2 * Math.PI * ((i * .5698403) % 1); list.push({ p: [r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)], r: .17, c: order[i] ? GOLD : 0x8C98A5 }); }
    grp.add(balls(T, list));
    const el3 = [], rings = [];
    e.sh.forEach((k, s) => {
      const r = 1.35 + s * .72, ring = new T.Mesh(new T.TorusGeometry(r, .008, 8, 120), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .32 }));
      const q = new T.Group(); q.rotation.set(1.25 - s * .22, 0, s * .45); q.add(ring); grp.add(q); rings.push(q);
      const last = s === e.sh.length - 1;
      for (let i = 0; i < k; i++) { const b = new T.Mesh(new T.SphereGeometry(last ? .1 : .075, 18, 14), new T.MeshStandardMaterial({ color: last ? 0xFFFFFF : BLUE, emissive: last ? 0x88bbff : 0x1b4a72, emissiveIntensity: .6, roughness: .3 })); q.add(b); el3.push({ b, r, a: i / k * Math.PI * 2, w: 1.3 / (s + 1) }); }
    });
    const pos = (t) => el3.forEach(o => { const a = o.a + t * o.w; o.b.position.set(o.r * Math.cos(a), o.r * Math.sin(a), 0); }); pos(0);
    anim = (dt, t) => { if (reduceMotion) return false; pos(t); return true; };
    c.clearTags(); 'KLMN'.split('').slice(0, e.sh.length).forEach((k, s) => { const r = 1.35 + s * .72, v = new T.Vector3(); c.tag(() => { rings[s].updateWorldMatrix(true, false); return v.set(r * .7071, r * .7071, 0).applyMatrix4(rings[s].matrixWorld); }, `${k} · ${e.sh[s]}`, 'tag3d--mono'); });
    $('#atTxt', side).innerHTML = `<strong>${ml(e.n, 'ml-i')} (${e.s})</strong> — ${ml(L3('الإلكترونات البيضاء في المدار الخارجي هي إلكترونات التكافؤ، وهي التي تصنع الرابطة. نموذج بور مبسّط وليس بمقياس حقيقي.', 'Die weißen Elektronen der äußersten Schale sind die Valenzelektronen; sie bilden die Bindung. Vereinfachtes Bohr-Modell, nicht maßstäblich.', 'The white electrons in the outer shell are the valence electrons; they form the bond. Simplified Bohr model, not to scale.'), 'ml-i')}`;
    $('#atRead', side).innerHTML = row(L3('بروتونات = إلكترونات (Z)', 'Protonen = Elektronen (Z)', 'protons = electrons (Z)'), e.Z) + row(L3('نيوترونات (النظير الأشيع)', 'Neutronen (häufigstes Isotop)', 'neutrons (most common isotope)'), e.N) + row(L3('المدارات', 'Schalen', 'shells'), e.sh.join(' · ')) + row(L3('في الرابطة', 'in der Bindung', 'in a bond'), `<span class="txt">${ml(e.ion, 'ml-i')}</span>`, 1);
    return grp;
  };
  const buildBond = (c) => {
    const T = c.T, grp = new T.Group(), top = new T.Group(), bot = new T.Group(); grp.add(top, bot); c.clearTags();
    const white = new T.MeshStandardMaterial({ color: 0xDDE3E8, roughness: .4 }), F = [[-3.6, -1], [3.6, 1]];
    let read = ''; anim = null;
    if (mode === 1) {
      const a = 1.25, A = [], B = [];
      for (let y = 0; y < 4; y++) for (let x = -2; x <= 2; x++) for (let z = -1; z <= 1; z++) (y > 1 ? A : B).push({ p: [(x + (y % 2) * .5 - .25) * a, (y - 1.5) * a * .86, (z + (y % 2) * .5 - .25) * a], r: .4, c: y > 1 ? GOLD : STEEL });
      top.add(balls(T, A)); bot.add(balls(T, B));
      const E = Array.from({ length: 70 }, (_, i) => ({ p: [Math.sin(i * 12.9) * 3.1, Math.sin(i * 78.2) * 2.1, Math.sin(i * 37.7) * 1.8], v: [Math.sin(i * 3.1), Math.sin(i * 5.7), Math.sin(i * 9.3)], r: .065, c: 0x7FC4FF }));
      const em = balls(T, E, new T.MeshBasicMaterial()); grp.add(em);
      anim = (dt) => { if (reduceMotion) return false; E.forEach(e => { for (let k = 0; k < 3; k++) { e.p[k] += (e.v[k] * 1.3 + (k === 0 && field.checked ? 2.6 : 0)) * dt; const L = [3.2, 2.2, 1.9][k]; if (k === 0 && field.checked) { if (e.p[0] > L) e.p[0] = -L; if (e.p[0] < -L) e.p[0] = -L; } else if (Math.abs(e.p[k]) > L) { e.p[k] = Math.sign(e.p[k]) * L; e.v[k] *= -1; } } }); setBalls(T, em, E); return true; };
      upd = (s) => { top.position.x = s * a; grp.position.x = -s * a / 2; };
      read = row(L3('أمثلة', 'Beispiele', 'examples'), 'Fe · Cu · Al') + row(L3('التوصيل الكهربائي', 'el. Leitfähigkeit', 'electrical conductivity'), 'Cu: 58·10⁶ S/m') + row(L3('السلوك', 'Verhalten', 'behaviour'), `<span class="txt">${ml(L3('مطيلي', 'duktil', 'ductile'), 'ml-i')}</span>`, 1);
    } else if (mode === 2) {
      const a = 1.05, A = [], B = [];
      for (let y = 0; y < 4; y++) for (let x = -2; x <= 2; x++) for (let z = -1; z <= 1; z++) { const na = (x + y + z) & 1; (y > 1 ? A : B).push({ p: [x * a, (y - 1.5) * a, z * a], r: na ? .33 : .58, c: na ? GOLD : 0x7FB98C }); }
      top.add(balls(T, A)); bot.add(balls(T, B));
      upd = (s) => { top.position.x = Math.min(s, .5) * 2 * a; grp.position.set(-top.position.x / 2, s > .5 ? -(s - .5) * 1.1 : 0, 0); top.position.y = s > .5 ? (s - .5) * 2.4 : 0; top.rotation.z = s > .5 ? (s - .5) * .12 : 0; };
      c.tag(new T.Vector3(-2 * a, -1.5 * a - .75, a), 'Na⁺ / Cl⁻', 'tag3d--mono');
      read = row(L3('أمثلة', 'Beispiele', 'examples'), 'NaCl · MgO') + row(L3('الانصهار', 'Schmelzpunkt', 'melting point'), 'NaCl 801 °C · MgO 2852 °C') + row(L3('السلوك', 'Verhalten', 'behaviour'), `<span class="txt">${ml(L3('هش، عازل', 'spröde, Isolator', 'brittle, insulator'), 'ml-i')}</span>`, 1);
    } else if (mode === 3) {
      // diamond lattice, cut between two (001) layers
      const a = 1.9, base = [[0, 0, 0], [0, .5, .5], [.5, 0, .5], [.5, .5, 0]], P = [];
      for (let i = -1; i < 1; i++) for (let j = -1; j < 1; j++) for (let k = -1; k < 1; k++) base.forEach(b => [0, .25].forEach(d => P.push([(i + b[0] + d + .1) * a, (j + b[1] + d + .1) * a, (k + b[2] + d + .1) * a])));
      const up = p => p[1] > .1, cross = [];
      top.add(balls(T, P.filter(up).map(p => ({ p, r: .23, c: GOLD })))); bot.add(balls(T, P.filter(p => !up(p)).map(p => ({ p, r: .23, c: STEEL }))));
      const dd = a * Math.sqrt(3) / 4;
      P.forEach((p, i) => P.forEach((q, j) => { if (j <= i) return; if (Math.abs(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - dd) > .05) return; if (up(p) === up(q)) (up(p) ? top : bot).add(rod(T, p, q, .06, white)); else cross.push([up(p) ? p : q, up(p) ? q : p]); }));
      let cg = new T.Group(); grp.add(cg); const cm = new T.MeshStandardMaterial({ color: RED, roughness: .4 });
      upd = (s) => { const x = s < .35 ? s * .9 : .1, y = s < .35 ? 0 : (s - .35) * 1.7; top.position.set(x, y, 0); grp.position.y = -y / 2; cg.children.slice().forEach(m => { m.geometry.dispose(); m.removeFromParent(); }); cross.forEach(([p, q]) => { if (s < .35) cg.add(rod(T, [p[0] + x, p[1], p[2]], q, .06, s > .12 ? cm : white)); }); };
      read = row(L3('أمثلة', 'Beispiele', 'examples'), 'C · SiC · Si₃N₄') + row(L3('زاوية الرابطة', 'Bindungswinkel', 'bond angle'), '109.5°') + row(L3('السلوك', 'Verhalten', 'behaviour'), `<span class="txt">${ml(L3('صلب جداً، هش', 'sehr hart, spröde', 'very hard, brittle'), 'ml-i')}</span>`, 1);
    } else {
      // three PE chains, zig-zag backbone with H atoms
      [0, 1, 2].forEach(k => {
        const y = (k - 1) * 1.75, q = k === 2 ? top : bot, L = [], C = [];
        for (let i = -5; i <= 5; i++) { const p = [i * .62, y + (i & 1 ? .22 : -.22), 0]; C.push(p); L.push({ p, r: .27, c: k === 2 ? GOLD : 0x5B6875 }); const s = i & 1 ? 1 : -1;[-.42, .42].forEach(z => { L.push({ p: [p[0], p[1] + s * .3, z], r: .16, c: 0xF1F4F6 }); q.add(rod(T, p, [p[0], p[1] + s * .3, z], .045, white)); }); }
        q.add(balls(T, L)); C.slice(1).forEach((p, i) => q.add(rod(T, C[i], p, .08, white)));
      });
      const dm = new T.LineDashedMaterial({ color: 0x7FC4FF, dashSize: .1, gapSize: .08, transparent: true, opacity: .8 });
      for (let i = -4; i <= 4; i += 2) [-.87, .87].forEach(y => { const l = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(i * .62, y - .28, .3), new T.Vector3(i * .62, y + .28, .3)]), dm); l.computeLineDistances(); grp.add(l); });
      upd = (s) => { top.position.x = s * 2.4; grp.position.x = -s * 1.2; };
      read = row(L3('أمثلة', 'Beispiele', 'examples'), 'PE · PP · PTFE') + row(L3('انصهار PE-HD', 'Schmelzpunkt PE-HD', 'melting point PE-HD'), '≈ 130 °C') + row(L3('السلوك', 'Verhalten', 'behaviour'), `<span class="txt">${ml(L3('ليّن، يتلدّن بالحرارة', 'weich, thermoplastisch', 'soft, thermoplastic'), 'ml-i')}</span>`, 1);
    }
    $('#atRead', side).innerHTML = read; upd(sl.value / 100); return grp;
  };
  const txt = () => { if (mode) $('#atTxt', side).innerHTML = +sl.value < 40 ? ml(L3('حرّك المنزلق لإزاحة الطبقة العليا.', 'Regler bewegen, um die obere Ebene zu verschieben.', 'Move the slider to shift the top layer.'), 'ml-i') : ml(MODES[mode].a, 'ml-i'); $('#atSo', side).textContent = sl.value + ' %'; };
  const rebuild = () => { const c = st.ctx; if (!c) return; if (g) dropGroup(g); g = mode ? buildBond(c) : buildAtom(c); c.scene.add(g); c.kick(); txt(); };
  fig.innerHTML = '<div></div>';
  const st = stage3D(fig.firstChild, { label: 'Atom · Bindung (3D)', cam: [3.2, 3.2, 10.6], fitAspect: 1.15, build: () => setTimeout(rebuild), frame: (c, dt, t) => anim ? anim(dt, t) : false });
  segWire($('#atMode', side), i => { mode = i; sl.value = 0; $('#atEl', side).hidden = !!i; $('#atSh', side).hidden = !i; $('#atFieldBox', side).hidden = i !== 1; rebuild(); });
  const setEl = segWire($('#atEl', side), i => { ei = i; rebuild(); }); setEl(ei);
  sl.addEventListener('input', () => { if (upd) upd(sl.value / 100); txt(); st.kick(); });
  field.addEventListener('change', st.kick);
}

/* =========================================================
   03 Unit cells in 3D
   ========================================================= */
function lab3dCells(el) {
  const C = [
    { k: 'krz', n: 2, kz: 8, pd: .68, slip: '{110}⟨111⟩ · 12', t: L3('مكعب مركزي الجسم', 'kubisch-raumzentriert', 'body-centred cubic'), m: [['α-Fe', 2.866, 55.845], ['Cr', 2.885, 51.996], ['Mo', 3.147, 95.95], ['W', 3.165, 183.84], ['V', 3.024, 50.942]] },
    { k: 'kfz', n: 4, kz: 12, pd: .74, slip: '{111}⟨110⟩ · 12', t: L3('مكعب مركزي الأوجه', 'kubisch-flächenzentriert', 'face-centred cubic'), m: [['Al', 4.049, 26.982], ['Cu', 3.615, 63.546], ['Ni', 3.524, 58.693], ['Au', 4.078, 196.967]] },
    { k: 'hdp', n: 6, kz: 12, pd: .74, slip: '{0001}⟨11−20⟩ · 3', t: L3('سداسي متراص', 'hexagonal dichteste Packung', 'hexagonal close-packed'), m: [['Mg', 3.209, 24.305, 5.211], ['α-Ti', 2.951, 47.867, 4.684], ['Zn', 2.665, 65.38, 4.947], ['Co', 2.507, 58.933, 4.069]] },
    { k: 'trz', n: 2, kz: 8, t: L3('مارتنسيت: رباعي مركزي الجسم', 'Martensit: tetragonal-raumzentriert', 'martensite: body-centred tetragonal') }
  ];
  const VIEW = [L3('كرات وعصي', 'Kugel-Stab', 'ball and stick'), L3('كرات متلامسة', 'dichte Kugeln', 'touching spheres'), L3('ذرات مقصوصة', 'angeschnitten', 'cut to the cell')];
  const { fig, side } = labShell(el, 'cells',
    L3('اسحب لتدوير الخلية. «ذرات مقصوصة» تُظهر ما يخص الخلية فعلاً: ثُمن ذرة في كل ركن ونصف ذرة على كل وجه.', 'Zelle durch Ziehen drehen. „Angeschnitten“ zeigt, was wirklich zur Zelle gehört: 1/8 Atom je Ecke, 1/2 Atom je Fläche.', 'Drag to rotate the cell. “Cut to the cell” shows what really belongs to it: 1/8 atom per corner, 1/2 atom per face.'),
    `<div id="ceK">${segBtns(C.map(c => c.k), 'mono')}</div><div id="ceV">${segBtns(VIEW.map(v => ml(v, 'ml-i')))}</div><div id="ceM"></div>
     <div class="chks">${chk('ceS', L3('مستوى الانزلاق', 'Gleitebene', 'slip plane'))}${chk('ceB', L3('بلورة 2×2×2', 'Kristall 2×2×2', 'crystal 2×2×2'))}</div>
     <div id="ceC" hidden>${rng('ceCx', L3('محتوى الكربون', 'Kohlenstoffgehalt', 'carbon content'), 'min="0" max="1.4" step="0.1" value="0.8"')}</div>
     <div class="read" id="cellRead"></div>`);
  let k = 0, v = 0, mi = 0, g = null;
  const sS = $('#ceS', side), sB = $('#ceB', side), sC = $('#ceCx', side);
  const read = () => {
    const c = C[k]; let h = `<div><span class="txt">${ml(c.t, 'ml-i')}</span></div>` + row(L3('ذرات في الخلية n', 'Atome je Zelle n', 'atoms per cell n'), c.n) + row(L3('عدد التنسيق KZ', 'Koordinationszahl KZ', 'coordination number'), c.kz);
    if (c.k === 'trz') {
      const x = +sC.value, a = 2.866 - .013 * x, z = 2.866 + .116 * x;
      h += row(L3('الثابت a', 'Gitterkonstante a', 'lattice parameter a'), tri(l => fmt(a / 10, 4, l)) + ' nm') + row(L3('الثابت c', 'Gitterkonstante c', 'lattice parameter c'), tri(l => fmt(z / 10, 4, l)) + ' nm') + row(L3('التشوه c/a', 'Verzerrung c/a', 'distortion c/a'), tri(l => fmt(z / a, 3, l)), 1) + `<p class="lab__hint">${ml(L3('ذرة الكربون المحبوسة (سوداء) تمطّ الشبكة على المحور c. الرسم يبالغ في المط 4 مرات.', 'Das eingeschlossene C-Atom (schwarz) streckt das Gitter entlang c. Streckung in der Zeichnung 4-fach überhöht.', 'The trapped carbon atom (black) stretches the lattice along c. Stretch exaggerated 4× in the drawing.'), 'ml-i')}</p>`;
      $('#ceCxo', side).innerHTML = tri(l => fmt(x, 1, l)) + ' % C';
    } else {
      const m = c.m[mi], a = m[1], V = m[3] ? 1.5 * Math.sqrt(3) * a * a * m[3] : a ** 3, rho = c.n * m[2] / (.60221 * V), r = c.k === 'krz' ? a * Math.sqrt(3) / 4 : c.k === 'kfz' ? a * Math.SQRT2 / 4 : a / 2;
      h += row(L3('كثافة التعبئة PD', 'Packungsdichte PD', 'packing factor'), tri(l => fmt(c.pd, 2, l))) + row(L3('أنظمة الانزلاق', 'Gleitsysteme', 'slip systems'), c.slip) + row(L3('ثابت الشبكة', 'Gitterkonstante', 'lattice parameter'), (m[3] ? 'a ' : '') + tri(l => fmt(a / 10, 4, l)) + (m[3] ? ' · c ' + tri(l => fmt(m[3] / 10, 4, l)) : '') + ' nm') + row(L3('نصف قطر الذرة', 'Atomradius', 'atomic radius'), tri(l => fmt(r / 10, 3, l)) + ' nm') + row(L3('الكثافة ρ = n·M/(N<sub>A</sub>·V)', 'Dichte ρ = n·M/(N<sub>A</sub>·V)', 'density ρ = n·M/(N<sub>A</sub>·V)'), tri(l => fmt(rho, 2, l)) + ' g/cm³', 1);
    }
    $('#cellRead', side).innerHTML = h;
  };
  const rebuild = () => {
    read(); const c3 = st.ctx; if (!c3) return; const T = c3.T, c = C[k]; if (g) dropGroup(g); g = new T.Group(); c3.scene.add(g); c3.clearTags();
    const S = v ? 2.1 : 2.5, big = sB.checked, N = big ? 2 : 1, list = new Map(), edges = [], hex = c.k === 'hdp', cy = c.k === 'trz' ? 1 + (((2.866 + .116 * sC.value) / (2.866 - .013 * sC.value)) - 1) * 4 : hex ? 1.633 : 1, s = big ? S * .62 : S;
    const add = (x, y, z, hot, col) => { const key = [x, y, z].map(q => q.toFixed(2)).join(); if (!list.has(key)) list.set(key, { x, y, z, hot, col }); };
    if (!hex) {
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let l = 0; l < N; l++) {
        for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) { add(i + x, j + y, l + z); if (x) edges.push([i, j + y, l + z, i + 1, j + y, l + z]); if (y) edges.push([i + x, j, l + z, i + x, j + 1, l + z]); if (z) edges.push([i + x, j + y, l, i + x, j + y, l + 1]); }
        if (c.k === 'kfz') [[.5, .5, 0], [.5, .5, 1], [0, .5, .5], [1, .5, .5], [.5, 0, .5], [.5, 1, .5]].forEach(p => add(i + p[0], j + p[1], l + p[2], 1)); else add(i + .5, j + .5, l + .5, 1);
        if (c.k === 'trz' && +sC.value > 0 && !i && !l && j === N - 1) add(.5, j + 1, .5, 0, 0x11161C);
      }
    } else {
      const cs = big ? [[0, 0], [1, 0]] : [[0, 0]]; // two prisms side by side
      cs.forEach(([q]) => { const ox = q * 1.5, oz = q * Math.sqrt(3) / 2; for (let j = 0; j < N; j++) { for (const y of [0, 1]) { add(ox, j + y, oz, 0); for (let t = 0; t < 6; t++) { const a = t * Math.PI / 3, b = a + Math.PI / 3; add(ox + Math.cos(a), j + y, oz + Math.sin(a)); edges.push([ox + Math.cos(a), j + y, oz + Math.sin(a), ox + Math.cos(b), j + y, oz + Math.sin(b)]); if (y) edges.push([ox + Math.cos(a), j, oz + Math.sin(a), ox + Math.cos(a), j + 1, oz + Math.sin(a)]); } } for (let t = 0; t < 3; t++) { const a = Math.PI / 6 + t * 2 * Math.PI / 3; add(ox + Math.cos(a) / Math.sqrt(3), j + .5, oz + Math.sin(a) / Math.sqrt(3), 1); } } });
    }
    const hs = hex ? s * .72 : s, off = hex ? [big ? .75 : 0, N / 2, big ? Math.sqrt(3) / 4 : 0] : [N / 2, N / 2, N / 2];
    const P = (x, y, z) => [(x - off[0]) * hs, (y - off[1]) * hs * cy, (z - off[2]) * hs];
    const rT = (c.k === 'kfz' ? Math.SQRT2 / 4 : hex ? .5 : Math.sqrt(3) / 4) * hs, r = v === 0 ? rT * .42 : rT;
    const L = [...list.values()].map(a => ({ p: P(a.x, a.y, a.z), r: a.col ? rT * .32 : r, c: a.col || (a.hot ? GOLD : STEEL) }));
    const mat = new T.MeshStandardMaterial({ roughness: .3, metalness: .2 });
    if (v === 2) {
      const h = P(0, N, 0)[1], pl = [new T.Plane(new T.Vector3(0, -1, 0), h), new T.Plane(new T.Vector3(0, 1, 0), h)], n = new T.Vector3();
      if (!hex) { const w = N / 2 * hs;[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, z]) => pl.push(new T.Plane(new T.Vector3(-x, 0, -z), w))); }
      else if (!big) for (let t = 0; t < 6; t++) { const a = Math.PI / 6 + t * Math.PI / 3; pl.push(new T.Plane(n.set(-Math.cos(a), 0, -Math.sin(a)).clone(), hs * Math.sqrt(3) / 2)); }
      mat.clippingPlanes = pl; mat.side = T.FrontSide;
      g.add(balls(T, L, new T.MeshBasicMaterial({ side: T.BackSide, clippingPlanes: pl })).translateY(0)); // back faces close the cut
      g.children[0].material.color.setScalar(.72);
    }
    g.add(balls(T, L, mat));
    const lm = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .5, transparent: true, opacity: .75 }); edges.forEach(e => g.add(rod(T, P(e[0], e[1], e[2]), P(e[3], e[4], e[5]), .018, lm)));
    if (v === 0 && !big) { // nearest neighbours
      const near = new T.MeshStandardMaterial({ color: GOLD, roughness: .4, transparent: true, opacity: .55 }), hot = L.filter(a => a.c === GOLD);
      hot.forEach(a => L.forEach(b => { if (b === a || b.c === 0x11161C) return; const d = Math.hypot(...a.p.map((q, i) => q - b.p[i])); if (d < rT * 2.12) g.add(rod(T, a.p, b.p, .03, near)); }));
    }
    if (sS.checked) {
      const poly = c.k === 'kfz' ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(q => q.map(e => e * N)) : hex ? Array.from({ length: 6 }, (_, t) => [Math.cos(t * Math.PI / 3), .5, Math.sin(t * Math.PI / 3)]) : [[1, 0, 0], [0, 0, 1], [0, 1, 1], [1, 1, 0]].map(q => q.map(e => e * N));
      const geo = new T.BufferGeometry(), pt = poly.map(q => P(...q)), idx = []; for (let i = 1; i < pt.length - 1; i++) idx.push(0, i, i + 1);
      geo.setAttribute('position', new T.Float32BufferAttribute(pt.flat(), 3)); geo.setIndex(idx); geo.computeVertexNormals();
      g.add(new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0x5FB4F0, transparent: true, opacity: .42, side: T.DoubleSide, depthWrite: false })));
      const m = pt.reduce((a, q) => a.map((e, i) => e + q[i] / pt.length), [0, 0, 0]); c3.tag(new T.Vector3(...m), c.k === 'kfz' ? '(111)' : hex ? '(0001)' : '(110)', 'tag3d--mono');
    }
    c3.kick();
  };
  const mats = () => { const c = C[k], b = $('#ceM', side); mi = 0; b.innerHTML = c.m ? segBtns(c.m.map(m => m[0]), 'mono') : ''; if (c.m) segWire(b, i => { mi = i; read(); }); $('#ceC', side).hidden = c.k !== 'trz'; };
  fig.innerHTML = '<div></div>';
  const st = stage3D(fig.firstChild, { label: 'Elementarzellen (3D)', cam: [4.4, 3.2, 8.2], fitAspect: 1.05, build: () => setTimeout(rebuild), onFail: () => labCells(el) });
  segWire($('#ceK', side), i => { k = i; mats(); rebuild(); }); segWire($('#ceV', side), i => { v = i; rebuild(); });
  [sS, sB].forEach(x => x.addEventListener('change', rebuild)); sC.addEventListener('input', rebuild); mats(); rebuild();
}

/* =========================================================
   03 Lattice defects, gliding dislocation
   ========================================================= */
function lab3dDefects(el) {
  const D = [
    { t: L3('انخلاع حافّي', 'Stufenversetzung', 'edge dislocation'), x: L3('مستوى ذري إضافي ينتهي داخل البلورة. ينتقل صفّاً بعد صف، فيكفي إجهاد صغير بدلاً من كسر كل الروابط معاً.', 'Eine zusätzliche Halbebene endet im Kristall. Sie wandert Reihe um Reihe, deshalb reicht eine kleine Spannung statt alle Bindungen gleichzeitig zu lösen.', 'An extra half-plane ends inside the crystal. It moves row by row, so a small stress is enough instead of breaking all bonds at once.') },
    { t: L3('فراغ', 'Leerstelle', 'vacancy'), x: L3('موقع ذري فارغ. عدده يزداد أسّياً مع الحرارة، وهو الطريق الذي تنتشر عبره الذرات الكبيرة.', 'Ein unbesetzter Gitterplatz. Ihre Zahl steigt exponentiell mit T; über Leerstellen diffundieren Substitutionsatome.', 'An empty lattice site. Their number rises exponentially with T; substitutional atoms diffuse through them.') },
    { t: L3('ذرة إحلالية', 'Substitutionsatom', 'substitutional atom'), x: L3('ذرة غريبة مكان ذرة أصلية (مثل Cr أو Ni في الحديد). تشوّه الشبكة حولها فتعيق الانخلاعات: تقوية بالمحلول الصلب.', 'Fremdatom auf einem Gitterplatz (z. B. Cr, Ni in Fe). Die Verzerrung behindert Versetzungen: Mischkristallverfestigung.', 'A foreign atom on a lattice site (e.g. Cr, Ni in Fe). The distortion hinders dislocations: solid-solution strengthening.') },
    { t: L3('ذرة بينية', 'Zwischengitteratom', 'interstitial atom'), x: L3('ذرة صغيرة مثل C أو N بين ذرات الحديد. تشويه قوي وتقوية كبيرة: أساس صلادة المارتنسيت.', 'Kleines Atom wie C oder N zwischen den Fe-Atomen. Starke Verzerrung, starke Verfestigung: Grundlage der Martensithärte.', 'A small atom such as C or N between Fe atoms. Strong distortion and strengthening: the basis of martensite hardness.') },
    { t: L3('حد حبيبي', 'Korngrenze', 'grain boundary'), x: L3('سطح يلتقي عنده بلوران باتجاهين مختلفين. الانخلاع يتوقف عنده، لذلك الحبيبات الأدق تعطي مقاومة أعلى (هول-بيتش).', 'Grenzfläche zweier Kristalle mit verschiedener Orientierung. Versetzungen stauen sich auf: feineres Korn, höhere Streckgrenze (Hall-Petch).', 'Interface between two crystals of different orientation. Dislocations pile up there: finer grain, higher yield strength (Hall-Petch).') }
  ];
  const { fig, side } = labShell(el, 'defects',
    L3('اختر العيب. في وضع الانخلاع اضغط «طبّق إجهاد القص» وراقب الانخلاع يعبر البلورة ويترك درجة على السطح.', 'Fehler wählen. Bei der Versetzung „Schubspannung anlegen“ drücken: Sie läuft durch den Kristall und hinterlässt eine Stufe an der Oberfläche.', 'Pick a defect. For the dislocation press “Apply shear stress” and watch it cross the crystal and leave a step on the surface.'),
    `<div id="deK">${segBtns(D.map(d => ml(d.t, 'ml-i')))}</div><div id="deG">${rng('deX', L3('موضع الانخلاع', 'Position der Versetzung', 'dislocation position'), 'min="0" max="100" value="45"')}<button class="btn" type="button" id="deRun">${ml(L3('طبّق إجهاد القص τ', 'Schubspannung τ anlegen', 'Apply shear stress τ'), 'ml-i')}</button></div>
     <div class="result" id="deTxt" aria-live="polite"></div><div class="read" id="deRead"></div>`);
  let k = 0, g = null, mesh = null, base = [], run = false; const sx = $('#deX', side), NX = 11, NY = 8, NZ = 4, a = .78;
  const glide = () => { // slip of the upper half: b·(1/2 + atan((xd−x)/w)/π)
    const u = sx.value / 100, xd = (-3 + u * (NX + 5)) * a - (NX - 1) / 2 * a, w = .7 * a, done = u >= .995;
    const L = base.map(b => { const f = u <= .005 ? 0 : done ? 1 : .5 + Math.atan((xd - b.p[0]) / w) / Math.PI, up = b.j >= NY / 2, s = up ? f * a : 0, dy = up ? 0 : 0; const core = !done && u > .005 && Math.abs(b.p[0] + s / 2 - xd) < a * .95 && Math.abs(b.j - NY / 2 + .5) < 1.1; return { p: [b.p[0] + s, b.p[1] + dy, b.p[2]], r: b.r, c: core ? RED : up ? GOLD : STEEL }; });
    setBalls(st.ctx.T, mesh, L); $('#deXo', side).textContent = u <= .005 ? '0' : done ? 'b' : Math.round(u * 100) + ' %'; st.kick();
  };
  const info = () => {
    $('#deTxt', side).innerHTML = `<strong>${ml(D[k].t, 'ml-i')}</strong> — ${ml(D[k].x, 'ml-i')}`;
    $('#deRead', side).innerHTML = [
      row(L3('مقاومة القص النظرية لـα-Fe ≈ G/2π', 'theoretische Schubfestigkeit α-Fe ≈ G/2π', 'theoretical shear strength α-Fe ≈ G/2π'), '≈ 13 GPa') + row(L3('الإجهاد الحرج الفعلي (بلورة مفردة نقية)', 'real kritische Schubspannung (Einkristall, rein)', 'actual critical stress (pure single crystal)'), '≈ 30 MPa', 1) + row(L3('كثافة الانخلاعات: ملدّن ← مشكّل بارداً', 'Versetzungsdichte: geglüht → kaltverformt', 'dislocation density: annealed → cold-worked'), '10¹⁰ → 10¹⁶ m⁻²'),
      row(L3('نسبة الفراغات', 'Leerstellenanteil', 'vacancy fraction'), 'n/N = e<sup>−Q/kT</sup>') + row(L3('قرب درجة الانصهار', 'nahe Schmelzpunkt', 'near melting point'), '≈ 10⁻⁴', 1),
      row(L3('شرط الذوبان الكامل (هيوم-روثري)', 'volle Löslichkeit (Hume-Rothery)', 'full solubility (Hume-Rothery)'), 'Δr < 15 %', 1),
      row(L3('أقصى ذوبان C في γ-Fe / α-Fe', 'max. Löslichkeit C in γ-Fe / α-Fe', 'max. solubility of C in γ-Fe / α-Fe'), numL('2.06 % / 0.02 %'), 1),
      row(L3('هول-بيتش', 'Hall-Petch', 'Hall-Petch'), 'R<sub>e</sub> = σ₀ + k/√d', 1)][k];
  };
  const rebuild = () => {
    info(); const c = st.ctx; if (!c) return; const T = c.T; if (g) dropGroup(g); g = new T.Group(); c.scene.add(g); c.clearTags(); base = []; run = false;
    const cx = (NX - 1) / 2, cyy = (NY - 1) / 2, cz = (NZ - 1) / 2; let L = [];
    if (k < 4) for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) for (let z = 0; z < NZ; z++) base.push({ i, j, z, p: [(i - cx) * a, (j - cyy) * a, (z - cz) * a], r: a * .43, c: STEEL });
    if (k === 0) {
      mesh = balls(T, base); g.add(mesh);
      const pl = new T.Mesh(new T.PlaneGeometry(NX * a * 1.12, NZ * a * 1.25), new T.MeshBasicMaterial({ color: 0x5FB4F0, transparent: true, opacity: .3, side: T.DoubleSide, depthWrite: false })); pl.rotation.x = Math.PI / 2; g.add(pl);
      const am = new T.MeshStandardMaterial({ color: GOLD, roughness: .4 });[[1, 1], [-1, -1]].forEach(([s, y]) => { const A = new T.Group(), sh = new T.Mesh(new T.CylinderGeometry(.05, .05, 1.6, 12), am), h = new T.Mesh(new T.ConeGeometry(.15, .36, 20), am); h.position.y = .95; A.add(sh, h); A.rotation.z = -s * Math.PI / 2; A.position.set(0, y * (cyy * a + .75), 0); g.add(A); c.tag(new T.Vector3(-1.35 * s, y * (cyy * a + .75), 0), 'τ', 'tag3d--mono'); });
      glide();
    } else if (k < 4) {
      const O = k === 3 ? [.5 * a, .5 * a, .5 * a + (NZ % 2 ? .5 * a : 0) + 0] : null, z0 = NZ - 1, hit = base.find(b => b.i === 5 && b.j === 4 && b.z === z0), ctr = k === 3 ? [hit.p[0] + a / 2, hit.p[1] - a / 2, hit.p[2]] : hit.p, amp = k === 1 ? -.13 : k === 2 ? .17 : .24;
      base.forEach(b => { const d = b.p.map((q, i) => q - ctr[i]), r = Math.hypot(...d); if (r < .01) { if (k === 2) L.push({ p: b.p, r: a * .58, c: GOLD }); return; } const f = amp * a * Math.exp(-((r / a - .7) ** 2) / 1.6) / r; L.push({ p: b.p.map((q, i) => q + d[i] * f), r: b.r, c: r < a * 1.05 ? 0x9FC4E3 : STEEL }); });
      if (k === 3) L.push({ p: ctr, r: a * .24, c: 0x11161C });
      g.add(balls(T, L));
      if (k === 1) { const s = new T.Mesh(new T.SphereGeometry(a * .4, 24, 16), new T.MeshBasicMaterial({ color: GOLD, wireframe: true, transparent: true, opacity: .55 })); s.position.set(...ctr); g.add(s); }
      c.tag(new T.Vector3(ctr[0], cyy * a + .7, ctr[2]), ml(D[k].t, 'ml-i')); { const ln = rod(T, [ctr[0], cyy * a + .45, ctr[2] + a * .5], [ctr[0], ctr[1] + a * .62, ctr[2] + a * .5], .022, new T.MeshBasicMaterial({ color: GOLD })); g.add(ln); }
    } else {
      const W = cx * a * 1.02, H = cyy * a * 1.02, pts = [];
      [-1, 1].forEach(s => { const th = s * .2, co = Math.cos(th), si = Math.sin(th); for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) { const x = (i * co - j * si) * a, y = (i * si + j * co) * a; if (Math.abs(x) > W + .1 || Math.abs(y) > H + .1 || (s < 0 ? x > -.02 : x < .02)) continue; if (pts.some(q => Math.hypot(q[0] - x, q[1] - y) < a * .64)) continue; pts.push([x, y, s]); } });
      pts.forEach(q => { for (let z = 0; z < NZ; z++) L.push({ p: [q[0], q[1], (z - cz) * a], r: a * .43, c: Math.abs(q[0]) < a * .62 ? RED : q[2] < 0 ? STEEL : GOLD }); });
      g.add(balls(T, L)); c.tag(new T.Vector3(0, H + .7, 0), ml(D[4].t, 'ml-i'));
    }
    c.kick();
  };
  fig.innerHTML = '<div></div>';
  const st = stage3D(fig.firstChild, { label: 'Gitterfehler (3D)', cam: [3.2, 3, 13.5], fitAspect: 1.35, build: () => setTimeout(rebuild), frame: (c, dt) => { if (!run) return false; const u = Math.min(+sx.value + dt * 26, 100); acc = u; sx.value = u; glide(); if (u >= 100) run = false; return true; } });
  let acc = 0; sx.step = 'any';
  segWire($('#deK', side), i => { k = i; $('#deG', side).hidden = !!i; rebuild(); });
  sx.addEventListener('input', () => { run = false; if (st.ctx) glide(); });
  $('#deRun', side).addEventListener('click', () => { if (!st.ctx) return; sx.value = reduceMotion ? 100 : 0; run = !reduceMotion; glide(); });
  info();
}

/* =========================================================
   11 Graphite shapes in cast iron
   ========================================================= */
function lab3dGraphite(el) {
  const G = [
    { k: 'GJL', t: L3('رقائقي', 'lamellar', 'flake'), rm: '250', A: '0.3–0.8', E: '103–118', la: '≈ 48', kt: L3('عالٍ جداً: حواف الرقائق حادة', 'sehr hoch: scharfe Lamellenkanten', 'very high: sharp flake edges'), x: L3('الرقائق شقوق داخلية: كسر هش، لكن تخميد ممتاز وتوصيل حراري عالٍ. قواعد الآلات وأقراص الفرامل.', 'Lamellen sind innere Kerben: spröder Bruch, dafür sehr gute Dämpfung und Wärmeleitung. Maschinenbetten, Bremsscheiben.', 'Flakes are internal notches: brittle fracture, but excellent damping and heat conduction. Machine beds, brake discs.') },
    { k: 'GJV', t: L3('ديداني', 'vermicular', 'vermicular'), rm: '400', A: '≥ 1', E: '≈ 145', la: '≈ 38', kt: L3('متوسط: أطراف مستديرة', 'mittel: abgerundete Enden', 'medium: rounded ends'), x: L3('أقصر وأسمك وأطرافها مستديرة: مقاومة أعلى من GJL مع توصيل حراري جيد. كتل المحركات.', 'Kürzer, dicker, runde Enden: fester als GJL bei guter Wärmeleitung. Motorblöcke.', 'Shorter, thicker, rounded ends: stronger than GJL with good heat conduction. Engine blocks.') },
    { k: 'GJS', t: L3('كروي', 'kugelig', 'nodular'), rm: '400', A: '≥ 15', E: '169', la: '≈ 36', kt: L3('منخفض: لا حواف', 'niedrig: keine Kanten', 'low: no edges'), x: L3('الكرات لا تقطع الأرضية المعدنية: مطيلي مثل الفولاذ تقريباً. يُنتج بإضافة Mg. أعمدة المرفق.', 'Kugeln unterbrechen die Matrix kaum: fast stahlähnlich duktil. Durch Mg-Behandlung. Kurbelwellen.', 'Nodules hardly interrupt the matrix: almost as ductile as steel. Made by Mg treatment. Crankshafts.') }
  ];
  const { fig, side } = labShell(el, 'graphite',
    L3('مكعّب من حديد الزهر بأرضية شفافة. التركيب نفسه تقريباً، والفرق كله في شكل الغرافيت (الأسود).', 'Ein Würfel Gusseisen mit durchsichtiger Matrix. Fast gleiche Zusammensetzung, der Unterschied liegt in der Graphitform (schwarz).', 'A cube of cast iron with a see-through matrix. Almost the same composition; the difference is the shape of the graphite (black).'),
    `${segBtns(G.map(g => `${g.k} · ${ml(g.t, 'ml-i')}`))}<div class="chks">${chk('grK', L3('أظهر تركيز الإجهاد عند الشد', 'Spannungsspitzen unter Zug zeigen', 'show stress peaks under tension'), 1)}</div><div class="result" id="grTxt" aria-live="polite"></div><div class="read" id="grRead"></div>`);
  let k = 0, g = null; const ck = $('#grK', side);
  const rebuild = () => {
    const G0 = G[k]; $('#grTxt', side).innerHTML = `<strong>EN-${G0.k}</strong> — ${ml(G0.x, 'ml-i')}`;
    $('#grRead', side).innerHTML = row(L3('مقاومة الشد R<sub>m</sub>', 'Zugfestigkeit R<sub>m</sub>', 'tensile strength R<sub>m</sub>'), `≥ ${G0.rm} MPa`) + row(L3('الاستطالة A', 'Bruchdehnung A', 'elongation A'), numL(G0.A) + ' %', 1) + row(L3('معامل المرونة E', 'E-Modul', 'Young\'s modulus'), G0.E + ' GPa') + row(L3('التوصيل الحراري λ', 'Wärmeleitfähigkeit λ', 'thermal conductivity λ'), G0.la + ' W/(m·K)') + row(L3('تركيز الإجهاد', 'Kerbwirkung', 'notch effect'), `<span class="txt">${ml(G0.kt, 'ml-i')}</span>`) + `<p class="lab__hint">${['EN-GJL-250', 'EN-GJV-400', 'EN-GJS-400-15'][k]}</p>`;
    const c = st.ctx; if (!c) return; const T = c.T; if (g) dropGroup(g); g = new T.Group(); c.scene.add(g); c.clearTags();
    const S = 4, gm = new T.MeshStandardMaterial({ color: 0x15191E, roughness: .75, metalness: .1, side: T.DoubleSide }), hm = new T.MeshBasicMaterial({ color: 0xFF7A4D, transparent: true, opacity: .85 });
    const box = new T.Mesh(new T.BoxGeometry(S, S, S), new T.MeshPhysicalMaterial({ color: 0xAFC0CF, transparent: true, opacity: .17, roughness: .15, metalness: .1, depthWrite: false })); g.add(box);
    g.add(new T.LineSegments(new T.EdgesGeometry(box.geometry), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 })));
    let seed = 11; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, R = (q) => (rnd() - .5) * 2 * q;
    if (k === 0) for (let n = 0; n < 30; n++) {
      const r = .42 + rnd() * .38, geo = new T.CircleGeometry(r, 40, 0, Math.PI * 2), p = geo.attributes.position, cu = .5 + rnd() * .6, ph = rnd() * 6; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), w = 1 + .16 * Math.sin(Math.atan2(y, x) * 3 + ph); p.setXYZ(i, x * w * 1.25, y * w * .75, cu * x * x * .6 + .1 * Math.sin(y * 6 + ph)); } geo.computeVertexNormals();
      const f = new T.Group(), m = new T.Mesh(geo, gm); f.add(m); f.position.set(R(1.4), R(1.4), R(1.4)); f.rotation.set(R(1.6), R(1.6), R(1.6)); g.add(f);
      if (ck.checked) { const q = []; for (let i = 1; i < p.count; i++) q.push(new T.Vector3().fromBufferAttribute(p, i)); f.updateMatrixWorld(true); // edges facing the load (horizontal tips) glow
        const tips = q.map(v => ({ v, w: Math.abs(v.clone().applyMatrix4(f.matrixWorld).sub(f.position).x) })).sort((A, B) => B.w - A.w).slice(0, 5); tips.forEach(t => { const s = new T.Mesh(new T.SphereGeometry(.05, 10, 8), hm); s.position.copy(t.v); f.add(s); }); }
    } else if (k === 1) for (let n = 0; n < 26; n++) {
      const o = [R(1.45), R(1.45), R(1.45)], d = new T.Vector3(R(1), R(1), R(1)).normalize(), e = new T.Vector3(R(1), R(1), R(1)).cross(d).normalize(), pts = [-1, -.35, .35, 1].map((t, i) => new T.Vector3(...o).addScaledVector(d, t * .36).addScaledVector(e, (i % 2 ? 1 : -1) * .13)), cu = new T.CatmullRomCurve3(pts);
      g.add(new T.Mesh(new T.TubeGeometry(cu, 24, .11, 12), gm));[pts[0], pts[3]].forEach(q => { const s = new T.Mesh(new T.SphereGeometry(.112, 16, 12), gm); s.position.copy(q); g.add(s); });
      if (ck.checked && n % 2 === 0) { const s = new T.Mesh(new T.SphereGeometry(.05, 10, 8), hm); s.position.copy(pts[3]).addScaledVector(d, .1); g.add(s); }
    } else { const P = []; let tries = 0; while (P.length < 24 && tries++ < 900) { const r = .19 + rnd() * .15, q = [R(1.62), R(1.62), R(1.62)]; if (P.every(o => Math.hypot(o.p[0] - q[0], o.p[1] - q[1], o.p[2] - q[2]) > o.r + r + .14)) P.push({ p: q, r, c: 0x15191E }); } g.add(balls(T, P, new T.MeshStandardMaterial({ roughness: .75 }))); }
    if (ck.checked) { const am = new T.MeshStandardMaterial({ color: GOLD, roughness: .4 });[1, -1].forEach(s => { const A = new T.Group(), sh = new T.Mesh(new T.CylinderGeometry(.07, .07, .7, 12), am), h = new T.Mesh(new T.ConeGeometry(.2, .42, 22), am); h.position.y = .55; A.add(sh, h); A.rotation.x = s > 0 ? 0 : Math.PI; A.position.set(0, s * 2.5, 0); g.add(A); }); c.tag(new T.Vector3(.55, 2.75, 0), 'σ', 'tag3d--mono'); }
    c.kick();
  };
  fig.innerHTML = '<div></div>';
  const st = stage3D(fig.firstChild, { label: 'Graphitformen (3D)', cam: [5.4, 3.6, 11], fitAspect: 1.05, build: () => setTimeout(rebuild) });
  segWire($('.seg', side), i => { k = i; rebuild(); }); ck.addEventListener('change', rebuild); rebuild();
}
