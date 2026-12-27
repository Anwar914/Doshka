/* =========================================================
   04 Universal testing machine (250 kN): tensile test and double-shear test.
   Specimen shape, force, travel and the on-screen curve all come from one model:
   TS.sigma (engineering stress-strain) and shearTau (shear stress-displacement).
   ========================================================= */
// tB = shear strength: steel ≈ 0.8·Rm, EN AW-6082 T6 ≈ 210 MPa, EN-GJL-250 ≈ 290 MPa (DIN EN 1561). sm, sf: travel / d at max. force and at fracture. Z in %
const SHEAR = { 'S235JR': { ty: 160, tB: 345, sm: .24, sf: .38, Z: 65 }, 'C45+QT': { ty: 285, tB: 560, sm: .15, sf: .24, Z: 50 }, 'EN AW-6082 T6': { ty: 150, tB: 210, sm: .13, sf: .2, Z: 40 }, 'EN-GJL-250': { ty: 290, tB: 290, sm: .06, sf: .06, Z: 0 } };
function shearTau(q, x) { // x = travel / d
  if (q.Z === 0) return q.tB * (1 - Math.pow(1 - Math.min(x / q.sf, 1), 1.5));
  const xy = .02 * q.ty / 160; if (x <= xy) return q.ty * x / xy;
  if (x <= q.sm) { const t = (x - xy) / (q.sm - xy); return q.ty + (q.tB - q.ty) * (1 - Math.pow(1 - t, 2.2)); }
  const t = Math.min((x - q.sm) / (q.sf - q.sm), 1); return q.tB * (1 - .3 * t * t);
}
function lab3dUTM(el) {
  el.classList.add('lab--wide');
  const MAT = TS.MAT, COL = ['#E2A13B', '#6FC3F7', '#8FD694', '#F08A7A', '#C9A6F2', '#F2D06B'];
  const PARTS = {
    specimen: L3('العيّنة: قضيب مستدير بطول قياس L₀ = 5·d₀ (عينة تناسبية قصيرة). في اختبار القص: مسمار أسطواني.', 'Probe: Rundstab mit Messlänge L₀ = 5·d₀ (kurzer Proportionalstab). Im Scherversuch: zylindrischer Stift.', 'Specimen: round bar with gauge length L₀ = 5·d₀ (short proportional bar). In the shear test: a cylindrical pin.'),
    grips: L3('القوابض: فكوك إسفينية مسنّنة، تزداد قوة إمساكها كلما زادت قوة الشد.', 'Spannköpfe: Keilspannbacken, die bei steigender Zugkraft fester klemmen.', 'Grips: wedge jaws that clamp harder as the tensile force rises.'),
    load: L3('خلية الحمل: مقاييس انفعال تقيس القوة F. منها نحسب الإجهاد σ = F/S₀.', 'Kraftmessdose: Dehnungsmessstreifen messen F. Daraus folgt σ = F/S₀.', 'Load cell: strain gauges measure F, which gives σ = F/S₀.'),
    ext: L3('مقياس الاستطالة: يقيس ΔL على طول القياس نفسه، لأن حركة العارضة تشمل أيضاً تشوه الآلة.', 'Extensometer: misst ΔL direkt an der Messlänge, denn der Traversenweg enthält auch die Maschinennachgiebigkeit.', 'Extensometer: measures ΔL on the gauge length itself, because crosshead travel also contains machine compliance.'),
    cross: L3('العارضة المتحركة: يرفعها لولبان كرويّان بسرعة ثابتة. الاختبار محكوم بالإزاحة وليس بالقوة، لذلك نرى هبوط المنحنى بعد Rₘ.', 'Traverse: von zwei Kugelgewindetrieben mit konstanter Geschwindigkeit bewegt. Weggeregelt, deshalb ist der Abfall nach Rₘ sichtbar.', 'Crosshead: driven by two ball screws at constant speed. Displacement-controlled, which is why the drop after Rₘ is visible.'),
    fixture: L3('تجهيزة القص المزدوج (مقطوعة للعرض): الشوكة ثابتة واللسان يُسحب إلى أعلى، فيُقطع المسمار في مقطعين: τ = F/(2·S₀).', 'Zweischnittige Schervorrichtung (aufgeschnitten): Gabel fest, Lasche wird gezogen, der Stift schert in zwei Flächen: τ = F/(2·S₀).', 'Double-shear fixture (cut open): the fork is fixed, the tongue is pulled up and the pin shears on two planes: τ = F/(2·S₀).'),
    screen: L3('الشاشة: ترسم المنحنى لحظة بلحظة من خلية الحمل ومقياس الاستطالة.', 'Bildschirm: zeichnet die Kurve live aus Kraftmessdose und Extensometer.', 'Screen: plots the curve live from load cell and extensometer.'),
    stop: L3('زر الإيقاف الطارئ: يوقف العارضة فوراً. جرّبه أثناء الاختبار.', 'Not-Halt: stoppt die Traverse sofort. Während des Versuchs ausprobieren.', 'Emergency stop: halts the crosshead at once. Try it during a test.')
  };
  const PN = { specimen: L3('العيّنة', 'Probe', 'Specimen'), grips: L3('القوابض', 'Spannköpfe', 'Grips'), load: L3('خلية الحمل', 'Kraftmessdose', 'Load cell'), ext: L3('مقياس الاستطالة', 'Extensometer', 'Extensometer'), cross: L3('العارضة', 'Traverse', 'Crosshead'), fixture: L3('تجهيزة القص', 'Schervorrichtung', 'Shear fixture'), screen: L3('الشاشة', 'Bildschirm', 'Screen'), stop: L3('إيقاف طارئ', 'Not-Halt', 'Emergency stop') };
  const TX = {
    title: [L3('اختبار الشد', 'Zugversuch', 'Tensile test'), L3('اختبار القص المزدوج', 'Scherversuch (zweischnittig)', 'Double-shear test')],
    idle: L3('جاهز: ركّب العيّنة', 'Bereit: Probe einspannen', 'Ready: mount specimen'), ready: L3('العيّنة مركّبة، القوة مصفّرة', 'Probe eingespannt, Kraft genullt', 'Specimen mounted, force zeroed'), run: L3('الاختبار يعمل', 'Versuch läuft', 'Test running'), pause: L3('متوقف مؤقتاً', 'angehalten', 'paused'), done: L3('كُسرت العيّنة: النتائج جاهزة', 'Probe gebrochen: Ergebnis liegt vor', 'Specimen broken: results ready')
  };
  el.innerHTML = `<div class="utm__head"><div><div class="lab__kicker">LAB · MP-250</div><div class="lab__title">${ml(LABNAMES.tensile)}</div></div>
      <p class="lab__hint">${ml(L3('آلة اختبار بقدرة 250 kN. اختر الاختبار والمادة والقطر، ركّب العيّنة ثم ابدأ. اسحب لتدوير المشهد، واضغط على أي جزء لتعرف دوره. قيم نموذجية للتعلّم.', 'Prüfmaschine 250 kN. Versuch, Werkstoff und Durchmesser wählen, Probe einspannen, starten. Szene durch Ziehen drehen, Bauteile anklicken. Typische Lernwerte.', '250 kN testing machine. Pick test, material and diameter, mount the specimen, start. Drag to rotate, click a part to learn its role. Typical learning values.'), 'ml-i')}</p></div>
    <div class="utm__main"><div class="utm__left"><div id="utStage"></div><div id="utView" class="utm__bar">${segBtns([L3('المختبر', 'Labor', 'Lab'), L3('العيّنة عن قرب', 'Probe nah', 'Specimen close-up'), L3('الشاشة', 'Bildschirm', 'Screen')].map(t => ml(t, 'ml-i')))}</div><div class="result utm__bar"><div class="seg" id="utParts"></div><p id="utPart"></p></div></div>
      <div class="utm__right"><div class="mon"><div class="mon__bar"><span class="mon__led" id="utLed"></span><span id="utStat" aria-live="polite"></span><span class="mon__id" dir="ltr">MP-250</span></div><canvas id="utCv" role="img" aria-label="σ-ε"></canvas>
        <div class="mon__nums" id="utNums"></div></div>
        <div class="utm__bar"><span class="chks">${chk('utZoom', L3('كبّر بداية المنحنى', 'Kurvenanfang vergrößern', 'zoom into the start'))}</span></div><div class="result utm__bar"><div id="tsStage" aria-live="polite"></div></div></div></div>
    <div class="utm__ctl">
      <div><h4>1 · ${ml(L3('الاختبار', 'Versuch', 'Test'), 'ml-i')}</h4><div id="utKind">${segBtns([L3('شد', 'Zug', 'Tension'), L3('قص', 'Scherung', 'Shear')].map(t => ml(t, 'ml-i')))}</div></div>
      <div><h4>2 · ${ml(L3('المادة', 'Werkstoff', 'Material'), 'ml-i')}</h4><div id="utMat">${segBtns(MAT.map(m => m.k), 'mono')}</div></div>
      <div><h4>3 · ${ml(L3('القطر', 'Durchmesser', 'Diameter'), 'ml-i')} d₀</h4><div id="utDia">${segBtns(['6 mm', '8 mm', '10 mm', '12 mm'], 'mono')}</div></div>
      <div><h4>4 · ${ml(L3('التشغيل', 'Ablauf', 'Run'), 'ml-i')}</h4><div class="utm__run"><button class="btn" type="button" id="tsRun"></button><button class="btn btn--stop" type="button" id="utStop">${ml(L3('إيقاف', 'Stopp', 'Stop'), 'ml-i')}</button><span id="utSpd">${segBtns(['1×', '2×', '4×'], 'mono')}</span></div></div>
      <div class="utm__full">${rng('tsE', L3('أو حرّك الاختبار يدوياً', 'oder von Hand durchfahren', 'or step through by hand'), 'min="0" max="1000" value="0"')}<div id="utSt" class="seg" role="group"></div></div>
    </div>
    <div class="utm__prot"><div class="utm__ph"><h4>${ml(L3('بروتوكول الاختبار', 'Prüfprotokoll', 'Test report'), 'ml-i')}</h4><button type="button" class="btn btn--ghost" id="utCsv">CSV</button><button type="button" class="btn btn--ghost" id="utClr">${ml(L3('مسح', 'Leeren', 'Clear'), 'ml-i')}</button></div><div class="utm__scroll"><table><thead id="utTh"></thead><tbody id="utTb"></tbody></table></div></div>`;
  const q = s => $(s, el), cv = q('#utCv'), sl = q('#tsE'), D = [6, 8, 10, 12];
  let kind = 0, mi = 0, d = 10, state = 'idle', p = 0, x = 0, spd = 1, grip = 0, gripTo = 0, focus = 'specimen', lit = false, runs = [], logged = false, S = null, tick = 0;

  /* ---------- model ---------- */
  const mk = () => {
    const m = MAT[mi], sh = SHEAR[m.k], S0 = Math.PI * d * d / 4, br = m.type === 'brittle';
    if (!kind) { const ey = br ? m.A : (m.type === 'luders' ? m.ReH : .75 * m.Rp) / m.E * 100, knee = br ? m.A : .7;
      return { kind, m, sh, S0, br, d, end: m.A, knee, ey, f: e => TS.sigma(m, e), F: e => TS.sigma(m, e) * S0 / 1000, dL: e => e / 100 * 5 * d, max: m.Rm, v: .05 * 5 * d }; } // v: mm/min
    return { kind, m, sh, S0, br, d, end: sh.sf * d, knee: Math.min(.04 * d, sh.sf * d), ey: .02 * sh.ty / 160 * d, f: s => shearTau(sh, s / d), F: s => shearTau(sh, s / d) * 2 * S0 / 1000, dL: s => s, max: sh.tB, v: .5 };
  };
  const p2x = u => S.br ? S.end * u : u < .3 ? S.knee * u / .3 : S.knee + (S.end - S.knee) * Math.pow((u - .3) / .7, 1.25);
  const x2p = v => S.br ? v / S.end : v <= S.knee ? .3 * v / S.knee : .3 + .7 * Math.pow((v - S.knee) / (S.end - S.knee), .8);
  const broken = () => p >= 1;
  const areaMin = () => { // smallest cross-section, mm²
    if (kind || S.br) return S.S0; const m = S.m, u = Math.min(x, m.Ag), Au = S.S0 / (1 + u / 100); if (x <= m.Ag) return Au;
    const t = (x - m.Ag) / (m.A - m.Ag); return Au + (S.S0 * (1 - S.sh.Z / 100) - Au) * Math.pow(t, 1.15);
  };
  const STG = () => {
    const m = S.m, sh = S.sh;
    if (kind) return S.br ? [[0, L3('مرن', 'elastisch', 'elastic'), L3('المسمار ينحني وينقص مرناً، ثم ينكسر فجأة دون إنذار.', 'Der Stift verformt sich elastisch und bricht dann ohne Vorwarnung.', 'The pin deforms elastically, then breaks without warning.')], [1, L3('كسر هش', 'Sprödbruch', 'brittle fracture'), L3('سطح كسر خشن. مقاومة القص لحديد الزهر الرقائقي أعلى من مقاومة الشد لأن الرقائق لا تنفتح كشقوق.', 'Körnige Bruchfläche. Bei GJL ist τ<sub>aB</sub> größer als R<sub>m</sub>, weil die Lamellen nicht als Risse aufgezogen werden.', 'Grainy fracture. For GJL the shear strength exceeds R<sub>m</sub> because the flakes are not pulled open as cracks.')]]
      : [[S.ey * .6, L3('مرن', 'elastisch', 'elastic'), L3('τ يتناسب مع الإزاحة. المسمار يعود إلى شكله إذا أُزيل الحمل.', 'τ ist proportional zum Weg. Nach Entlasten geht der Stift zurück.', 'τ is proportional to travel. The pin springs back when unloaded.')], [sh.sm * d * .5, L3('خضوع القص', 'Schubfließen', 'shear yielding'), L3('اللدونة تتركّز في مقطعي القص. حد خضوع القص ≈ 0.58·R<sub>e</sub> (فون ميزس).', 'Plastische Verformung in den zwei Scherflächen. Schubfließgrenze ≈ 0,58·R<sub>e</sub> (von Mises).', 'Plastic flow concentrates in the two shear planes. Shear yield ≈ 0.58·R<sub>e</sub> (von Mises).')], [sh.sm * d, L3('أقصى قوة', 'Höchstkraft', 'max. force'), L3('τ<sub>aB</sub> = F<sub>max</sub>/(2·S₀): مقاومة القص. للفولاذ نحو 0.8·R<sub>m</sub>.', 'τ<sub>aB</sub> = F<sub>max</sub>/(2·S₀): Scherfestigkeit. Bei Stahl etwa 0,8·R<sub>m</sub>.', 'τ<sub>aB</sub> = F<sub>max</sub>/(2·S₀): shear strength. About 0.8·R<sub>m</sub> for steel.')], [S.end, L3('انفصال', 'Abscheren', 'separation'), L3('المسمار انقطع إلى ثلاث قطع: مقطعان انكسرا في الوقت نفسه.', 'Der Stift ist in drei Teile getrennt: zwei Scherflächen versagen gleichzeitig.', 'The pin is cut into three pieces: two planes fail together.')]];
    if (S.br) return [[m.A * .4, L3('شبه مرن', 'fast elastisch', 'nearly elastic'), L3('لا حد خضوع. المنحنى ينحني قليلاً لأن رقائق الغرافيت تنفتح.', 'Keine Streckgrenze. Leichte Krümmung, weil sich die Graphitlamellen öffnen.', 'No yield point. Slight curvature because the graphite flakes open.')], [m.A, L3('كسر هش', 'Sprödbruch', 'brittle fracture'), L3('كسر مستوٍ عمودي على الحمل، بلا انقباض.', 'Ebener Trennbruch senkrecht zur Last, ohne Einschnürung.', 'Flat fracture normal to the load, no necking.')]];
    const a = [[S.ey * .7, L3('مرن', 'elastisch', 'elastic'), L3('قانون هوك σ = E·ε. ميل الخط هو معامل المرونة.', 'Hooke: σ = E·ε. Die Steigung ist der E-Modul.', 'Hooke\'s law σ = E·ε. The slope is Young\'s modulus.')]];
    a.push(m.type === 'luders' ? [m.eL * .6, L3('خضوع لودرز', 'Lüdersdehnung', 'Lüders yielding'), L3('الانخلاعات تتحرر من ذرات C وN، فتهبط القوة من R<sub>eH</sub> إلى R<sub>eL</sub> وتزحف أشرطة لودرز على العيّنة.', 'Versetzungen reißen sich von C- und N-Atomen los: Abfall von R<sub>eH</sub> auf R<sub>eL</sub>, Lüdersbänder laufen über die Probe.', 'Dislocations break away from C and N atoms: the force drops from R<sub>eH</sub> to R<sub>eL</sub> and Lüders bands cross the bar.')] : [m.Rp / m.E * 100 + .2, L3('حد 0.2 %', '0,2-%-Dehngrenze', '0.2 % proof'), L3('لا خضوع واضح، فنأخذ الإجهاد عند تشوه لدن باقٍ 0.2 %: R<sub>p0.2</sub>. فعّل «كبّر بداية المنحنى» لرؤية الخط الموازي.', 'Keine ausgeprägte Streckgrenze, daher R<sub>p0,2</sub> bei 0,2 % bleibender Dehnung. „Kurvenanfang vergrößern“ zeigt die Parallele.', 'No distinct yield point, so R<sub>p0.2</sub> is taken at 0.2 % plastic strain. “Zoom into the start” shows the parallel line.')]);
    a.push([(m.Ag + (m.eL || 1)) / 2, L3('تصلّد انفعالي', 'Verfestigung', 'strain hardening'), L3('الانخلاعات تتكاثر وتعيق بعضها. العيّنة تستطيل بانتظام على كل طولها.', 'Versetzungen vermehren und behindern sich. Die Probe dehnt sich gleichmäßig.', 'Dislocations multiply and block each other. The bar elongates uniformly.')], [m.Ag, L3('أقصى قوة R<sub>m</sub>', 'Höchstkraft R<sub>m</sub>', 'max. force R<sub>m</sub>'), L3('هنا تنتهي الاستطالة المنتظمة A<sub>g</sub> ويبدأ الانقباض.', 'Ende der Gleichmaßdehnung A<sub>g</sub>, die Einschnürung beginnt.', 'End of uniform elongation A<sub>g</sub>; necking starts.')], [(m.Ag + m.A * 2) / 3, L3('انقباض', 'Einschnürung', 'necking'), L3('الإجهاد الاسمي يهبط لأنه محسوب على S₀. الإجهاد الحقيقي F/S في العنق يستمر بالارتفاع.', 'Die Nennspannung fällt nur, weil sie auf S₀ bezogen ist. Die wahre Spannung F/S im Hals steigt weiter.', 'Engineering stress falls only because it refers to S₀. True stress F/S in the neck keeps rising.')], [m.A, L3('كسر', 'Bruch', 'fracture'), L3('كسر مطيلي: كأس ومخروط بشفاه قص 45°.', 'Duktiler Bruch: Napf und Kegel mit 45°-Scherlippen.', 'Ductile cup-and-cone fracture with 45° shear lips.')]);
    return a;
  };

  /* ---------- screen (same drawing for page canvas and 3D monitor) ---------- */
  const paint = (c, W, H, fs, full) => {
    const l = curL(), n = (v, k) => fmt(v, k, l), T = o => o[l]; c.save(); c.fillStyle = '#081420'; c.fillRect(0, 0, W, H); c.direction = l === 'ar' ? 'rtl' : 'ltr';
    const mono = `"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace`, body = `"IBM Plex Sans Arabic", system-ui, sans-serif`; let top = fs * 1.2;
    if (full) {
      c.fillStyle = '#0F2233'; c.fillRect(0, 0, W, fs * 3); c.fillStyle = '#fff'; c.font = `600 ${fs * 1.35}px ${body}`; c.textAlign = 'center'; c.fillText(`${T(TX.title[kind])} · ${S.m.k}`, W / 2, fs * 2); top = fs * 4.2;
      const box = [['F', n(S.F(x), 1), 'kN'], [kind ? 's' : 'ΔL', n(S.dL(x), 2), 'mm'], [kind ? 'τ' : 'σ', n(S.f(x), 0), 'MPa']]; c.direction = 'ltr';
      box.forEach((b, i) => { const bw = (W - fs * 2) / 3, bx = fs + i * bw; c.fillStyle = '#0F2233'; c.fillRect(bx + 4, H - fs * 5, bw - 8, fs * 4.4); c.fillStyle = '#8FA9BF'; c.font = `500 ${fs}px ${mono}`; c.textAlign = 'left'; c.fillText(b[0], bx + fs * .8, H - fs * 3.6); c.fillStyle = COL[0]; c.font = `600 ${fs * 2.1}px ${mono}`; c.fillText(b[1], bx + fs * .8, H - fs * 1.4); c.fillStyle = '#8FA9BF'; c.font = `500 ${fs}px ${mono}`; c.textAlign = 'right'; c.fillText(b[2], bx + bw - fs, H - fs * 1.4); }); H -= fs * 5;
    }
    c.direction = 'ltr';
    const z = q('#utZoom').checked, same = runs.filter(r => r.S.kind === kind), xm = z ? (kind ? .12 * d : S.br ? .6 : 1) : Math.max(S.end * 1.12, ...same.map(r => r.S.end * 1.06)), ym = Math.max(S.max, ...same.map(r => r.S.max)) * 1.16;
    const L = fs * 4.1, R = fs * 1.2, B = fs * 3.4, X = v => L + v / xm * (W - L - R), Y = v => H - B - v / ym * (H - B - top);
    const step = (m, k) => { const r = m / k, e = 10 ** Math.floor(Math.log10(r)), f = r / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; }, sx = step(xm, 5), sy = step(ym, 5);
    c.strokeStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 1; c.fillStyle = '#8FA9BF'; c.font = `500 ${fs}px ${mono}`;
    c.textAlign = 'center'; for (let i = 0; i * sx <= xm + 1e-9; i++) { const v = i * sx; c.beginPath(); c.moveTo(X(v), top); c.lineTo(X(v), H - B); c.stroke(); c.fillText(n(v, sx < .1 ? 2 : sx < 1 ? 1 : 0), X(v), H - B + fs * 1.35); }
    c.textAlign = 'right'; for (let v = 0; v <= ym; v += sy) { c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(W - R, Y(v)); c.stroke(); c.fillText(v.toFixed(0), L - fs * .5, Y(v) + fs * .35); }
    c.textAlign = 'center'; c.fillStyle = '#D5E2EE'; c.fillText(kind ? 's [mm]' : 'ε [%]', (L + W - R) / 2, H - fs * .6); c.save(); c.translate(fs * 1.05, (top + H - B) / 2); c.rotate(-Math.PI / 2); c.fillText(kind ? 'τ [MPa]' : 'σ [MPa]', 0, 0); c.restore();
    c.save(); c.beginPath(); c.rect(L, top - fs, W - L - R + 2, H - B - top + fs + 2); c.clip(); c.lineJoin = 'round';
    const plot = (M, to, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); const e = Math.min(to, xm * 1.02), N = 420; for (let i = 0; i <= N; i++) { const v = e * (i / N) ** 2; c[i ? 'lineTo' : 'moveTo'](X(v), Y(M.f(v))); } c.stroke(); };
    same.forEach(r => { c.globalAlpha = .5; plot(r.S, r.S.end, r.col, fs * .13); c.globalAlpha = 1; });
    if (z && !kind && S.m.type === 'cont') { const e0 = .2, e1 = S.m.Rp / S.m.E * 100 + .2; c.setLineDash([fs * .5, fs * .4]); c.strokeStyle = '#fff'; c.lineWidth = fs * .1; c.beginPath(); c.moveTo(X(e0), Y(0)); c.lineTo(X(e1 + .08), Y(S.m.Rp + .08 * S.m.E / 100)); c.stroke(); c.setLineDash([]); if (x >= e1) { c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText('Rp0.2 = ' + S.m.Rp, X(e1) + fs, Y(S.m.Rp) + fs * 1.6); } }
    if (x > 0) plot(S, x, COL[0], fs * .24);
    const mark = (v, txt, dy) => { c.setLineDash([fs * .35, fs * .35]); c.strokeStyle = 'rgba(226,161,59,.7)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(W - R, Y(v)); c.stroke(); c.setLineDash([]); c.fillStyle = COL[0]; c.textAlign = 'right'; c.fillText(txt, W - R - fs * .4, Y(v) + dy); };
    const xM = kind ? S.sh.sm * d : S.br ? S.end : S.m.Ag; if (x >= xM * .999) mark(S.max, (kind ? 'τaB = ' : 'Rm = ') + S.max, -fs * .5);
    if (!z && !kind && !S.br && x > (S.m.eL || .6)) mark(S.m.ReL || S.m.Rp, S.m.ReL ? `ReL = ${S.m.ReL} · ReH = ${S.m.ReH}` : 'Rp0.2 = ' + S.m.Rp, fs * 1.25);
    if (state !== 'idle') { c.fillStyle = '#fff'; c.strokeStyle = COL[0]; c.lineWidth = fs * .2; c.beginPath(); c.arc(X(x), Y(S.f(x)), fs * .42, 0, 7); c.fill(); c.stroke(); if (broken()) { c.strokeStyle = '#F08A7A'; c.lineWidth = fs * .22; const a = fs * .75, u = X(x), w = Y(S.f(x)); c.beginPath(); c.moveTo(u - a, w - a); c.lineTo(u + a, w + a); c.moveTo(u + a, w - a); c.lineTo(u - a, w + a); c.stroke(); } }
    c.restore(); c.restore();
  };
  const drawPage = () => { const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(devicePixelRatio || 1, 2); if (!w) return; if (cv.width !== Math.round(w * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); } const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); paint(c, w, h, w < 420 ? 11 : 12.5, false); };
  const tex = document.createElement('canvas'); tex.width = 1024; tex.height = 640;

  /* ---------- 3D ---------- */
  const K = .046, G = {}; // scene units per mm of specimen
  const NR = 90, NS = 44;
  const lathe = (T, mat) => { const g = new T.BufferGeometry(), idx = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array((NR + 1) * (NS + 1) * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array((NR + 1) * (NS + 1) * 3), 3)); for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const a = i * (NS + 1) + j, b = a + NS + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } g.setIndex(idx); const m = new T.Mesh(g, mat); m.frustumCulled = false; m.castShadow = true; return m; };
  // pts: [axis position, radius, sideways offset]; axis 'y' (tensile bar) or 'x' (pin, offset = lift in y)
  const form = (m, pts, ax) => { const P = m.geometry.attributes.position, N = m.geometry.attributes.normal, n = pts.length - 1; let o = 0; for (let i = 0; i <= NR; i++) { const a = pts[Math.min(i, n)], b = pts[Math.min(i + 1, n)], z = pts[Math.max(Math.min(i, n) - 1, 0)], dy = b[0] - z[0], dr = b[1] - z[1], L = Math.hypot(dy, dr) || 1; for (let j = 0; j <= NS; j++, o++) { const t = j / NS * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); if (ax === 'y') { P.setXYZ(o, a[1] * c, a[0], a[1] * s); N.setXYZ(o, dy / L * c, -dr / L, dy / L * s); } else { P.setXYZ(o, a[0], a[1] * c + a[2], -a[1] * s); N.setXYZ(o, -dr / L, dy / L * c, -dy / L * s); } } } P.needsUpdate = N.needsUpdate = true; m.geometry.computeBoundingSphere(); };
  const Y0 = 2.75; // top of the lower grip
  const shape = () => {
    const c = st.ctx; if (!c || !G.bar) return; const r0 = d / 2 * K, gap = broken() ? .16 : 0;
    G.tens.visible = !kind; G.shear.visible = !!kind; G.ext.visible = !kind && state !== 'idle';
    let up; // lower face of the upper grip
    if (!kind) {
      const m = S.m, Lc = 6 * d * K, L0 = 5 * d * K, u = Math.min(x, m.Ag || x), Au = 1 / (1 + (S.br ? x : u) / 100), Am = areaMin() / S.S0, need = S.br ? 0 : Math.max(x - m.Ag, 0) / 100 * L0;
      // neck width from constant volume: ∫A dy = S₀·Lc  →  need = (Au − Am)·w·√π / Au
      const w = need > 0 ? need * Au / (Math.max(Au - Am, 1e-6) * Math.sqrt(Math.PI)) : r0;
      const Lu = Lc / Au + need, fl = r0 * .9, head = r0 * 1.55, rf = Math.sqrt(Am) * r0, h = .62;
      const rad = y => { const e = Math.min(y, Lu - y), R = Math.sqrt(Au - (Au - Am) * Math.exp(-(((y - Lu / 2) / w) ** 2))) * r0; if (e < fl) { const t = 1 - e / fl; return R + (head - r0) * (1 - Math.sqrt(1 - t * t)); } return R; };
      const lo = [], hi = [], g2 = Lu / 2; lo.push([-h, 0], [-h, head], [0, head]); for (let i = 0; i <= 70; i++) lo.push([g2 * i / 70, rad(g2 * i / 70)]);
      const br = broken(), duct = br && !S.br;
      if (duct) lo.push([g2 + rf * .34, rf * .98], [g2 + rf * .05, rf * .62], [g2 - rf * .06, rf * .3], [g2 - rf * .08, 0]); else lo.push([g2, rf * .5], [g2, 0]);
      for (let i = 0; i <= 70; i++) hi.push([g2 + g2 * i / 70, rad(g2 + g2 * i / 70)]); hi.push([Lu, head], [Lu + h, head], [Lu + h, 0]);
      if (duct) hi.unshift([g2 - rf * .08, 0], [g2 - rf * .06, rf * .3], [g2 + rf * .05, rf * .62], [g2 + rf * .3, rf * .9]); else hi.unshift([g2, 0], [g2, rf * .5]);
      form(G.bar[0], lo.map(a => [Y0 + a[0], a[1], 0]), 'y'); form(G.bar[1], hi.map(a => [Y0 + gap + a[0], a[1], 0]), 'y');
      up = Y0 + gap + Lu;
      const mid = Y0 + g2, e = Math.min((L0 / 2) * (1 + x / 100), g2 - fl * .4); G.mk[0].position.y = mid - e; G.mk[1].position.y = mid + gap + e; G.mk.forEach(o => o.scale.setScalar(Math.sqrt(Au) * r0 * 1.02));
      G.arm[0].position.y = mid - e; G.arm[1].position.y = mid + gap + e; G.ext.position.x = 0; G.arm.forEach(o => { o.position.x = Math.sqrt(Au) * r0; }); G.extBody.position.y = mid + gap / 2; G.extBody.scale.y = (2 * e + gap + .3) / 1.5; G.mid = mid;
    } else {
      const s = x * K + gap * .9, w = .5, half = 1.12, bw = Math.max(.03, d * K * .16), cy = Y0 + 1.15; // shear planes at ±w
      const lift = X => { const t = Math.min(Math.max((w + bw - Math.abs(X)) / (2 * bw), 0), 1); return t * t * (3 - 2 * t); }, sx = x * K;
      const thin = X => 1 - (S.br ? 0 : .1) * Math.min(x / S.end, 1) * Math.exp(-(((Math.abs(X) - w) / bw) ** 2));
      const seg = (a, b, dir) => { const o = []; o.push([a, 0, 0]); for (let i = 0; i <= 60; i++) { const X = a + (b - a) * i / 60, inMid = dir === 0; const y = broken() ? (inMid ? s - (1 - lift(X)) * sx * .35 : lift(X) * sx * .35) : lift(X) * sx; o.push([X, r0 * thin(X), y]); } o.push([b, 0, 0]); o[0][2] = o[1][2]; o[o.length - 1][2] = o[o.length - 2][2]; return o; };
      [[-half, -w, -1], [-w, w, 0], [w, half, 1]].forEach((a, i) => form(G.pin[i], seg(...a), 'x')); G.pin.forEach(o => { o.position.y = cy; });
      G.tongue.position.y = cy + s; G.fork.position.y = cy; if (G.fork.userData.d !== d) plates(c.T);
      up = cy + s + 1.75; G.mid = cy;
    }
    const open = (1 - grip) * .26; G.jawL.forEach((j, i) => { j.position.x = (i ? 1 : -1) * ((kind ? .16 : r0 * 1.55) + .17 + open); }); G.jawU.forEach((j, i) => { j.position.x = (i ? 1 : -1) * ((kind ? .16 : r0 * 1.55) + .17 + open); });
    if (!kind && state === 'idle') G.bar.forEach(b => { b.position.z = (1 - grip) * .0; });
    G.upper.position.y = up; c.kick();
  };
  const plates = (T) => { // rear half of fork and tongue, so the pin stays visible
    const r = d / 2 * K, mk2 = (h, dn, up, mat) => { const s = new T.Shape(); s.moveTo(0, -dn); s.lineTo(.62, -dn); s.lineTo(.62, up); s.lineTo(0, up); s.lineTo(0, r); s.absarc(0, 0, r, Math.PI / 2, -Math.PI / 2, true); s.lineTo(0, -dn); const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 20 }); g.rotateY(Math.PI / 2); g.translate(-h / 2, 0, 0); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };
    [G.fork, G.tongue].forEach(g => g.children.slice().forEach(m => { m.geometry.dispose(); m.removeFromParent(); }));
    [-1, 1].forEach(s => { const m = mk2(.5, .95, .75, G.fixMat); m.position.x = s * .78; G.fork.add(m); }); const b = new T.Mesh(new T.BoxGeometry(2.06, .3, 1.2), G.fixMat); b.position.set(0, -1.05, 0); b.castShadow = true; const st1 = new T.Mesh(new T.BoxGeometry(.32, .75, .5), G.fixMat); st1.position.y = -1.5; G.fork.add(b, st1);
    G.tongue.add(mk2(.96, .55, 1.2, G.fixMat2)); const n = new T.Mesh(new T.BoxGeometry(.96, .22, 1.0), G.fixMat2); n.position.set(0, 1.28, 0); const st2 = new T.Mesh(new T.BoxGeometry(.32, 1, .5), G.fixMat2); st2.position.y = 1.85; G.tongue.add(n, st2); G.fork.userData.d = d;
  };
  const build = (c) => {
    const T = c.T, sc = c.scene, std = (color, metalness, roughness) => new T.MeshStandardMaterial({ color, metalness, roughness });
    const M = { paint: std(0xE9EDF0, .1, .45), dark: std(0x27333F, .3, .5), chrome: std(0xDCE3E9, .95, .18), steel: std(0x9AA7B3, .85, .34), gold: std(GOLD, .2, .4), red: std(0xC93A2E, .1, .4), rub: std(0x14191F, 0, .8), desk: std(0xB98B5A, .05, .6) };
    c.renderer.shadowMap.enabled = true; c.renderer.shadowMap.type = T.PCFSoftShadowMap; c.sun.position.set(-5, 14, 11); c.sun.castShadow = true; c.sun.shadow.mapSize.set(1024, 1024); Object.assign(c.sun.shadow.camera, { left: -10, right: 10, top: 12, bottom: -3 }); c.sun.shadow.bias = -.0008; c.sun.shadow.normalBias = .03;
    const box = (p, w, h, dd, x1, y1, z1, mat) => { const m = new T.Mesh(new T.BoxGeometry(w, h, dd), mat); m.position.set(x1, y1, z1); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
    const cyl = (p, r, h, x1, y1, z1, mat, r2) => { const m = new T.Mesh(new T.CylinderGeometry(r2 ?? r, r, h, 36), mat); m.position.set(x1, y1, z1); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
    const grp = (part, p = sc) => { const g = new T.Group(); if (part) g.userData.part = part; p.add(g); return g; };
    const floor = new T.Mesh(new T.CircleGeometry(15, 64), new T.MeshStandardMaterial({ color: 0x1B2B3D, roughness: .9, metalness: 0 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor); const gr = new T.GridHelper(30, 30, 0x3A5068, 0x26384B); gr.position.y = .005; sc.add(gr);
    // frame
    const fr = grp(); box(fr, 6, 1.05, 2.7, 0, .72, 0, M.paint); box(fr, 6.1, .12, 2.8, 0, 1.3, 0, M.dark); [-2.6, 2.6].forEach(a => [-1, 1].forEach(b => cyl(fr, .17, .2, a, .1, b, M.rub)));
    box(fr, 1.7, .5, .02, -1.7, .75, 1.36, M.dark); box(fr, .16, .16, .04, 1.1, .78, 1.37, M.gold);
    [-2.35, 2.35].forEach(a => { cyl(fr, .2, 8.3, a, 5.5, -.35, M.chrome); const s = cyl(fr, .13, 8.3, a, 5.5, .45, M.steel); s.userData.screw = 1; for (let i = 0; i < 62; i++) { const t = new T.Mesh(new T.TorusGeometry(.135, .022, 6, 20), M.steel); t.rotation.x = Math.PI / 2 + .12; t.position.set(a, 1.55 + i * .13, .45); fr.add(t); } }); box(fr, 6, .8, 2, 0, 9.9, 0, M.paint); box(fr, 6.05, .1, 2.05, 0, 9.45, 0, M.dark);
    // emergency stop
    const es = grp('stop'); cyl(es, .3, .12, 2.35, 1.42, 1.05, M.gold); cyl(es, .22, .16, 2.35, 1.55, 1.05, M.red); 
    // lower grip
    const grip3 = (g, dir) => { cyl(g, .34, .55, 0, dir * 1.12, 0, M.steel); box(g, 1.55, .92, 1.15, 0, dir * .5, -.2, M.dark).material = M.dark; [-1, 1].forEach(a => { box(g, .32, .92, .5, a * .92, dir * .5, .3, M.dark); }); const j = [-1, 1].map(() => { const h = new T.Group(); box(h, .34, .8, .75, 0, dir * .42, .14, M.steel); for (let i = 0; i < 5; i++) box(h, .345, .02, .76, 0, dir * (.12 + i * .15), .14, M.dark); g.add(h); return h; }); return j; };
    const low = grp('grips'); low.position.y = Y0; G.jawL = grip3(low, -1);
    G.upper = new T.Group(); sc.add(G.upper); const ug = grp('grips', G.upper); G.jawU = grip3(ug, 1);
    const lc = grp('load', G.upper); cyl(lc, .52, .5, 0, 1.6, 0, M.gold); cyl(lc, .3, .72, 0, 1.6, 0, M.steel); const cb = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(.5, 1.6, 0), new T.Vector3(1.2, 1.35, .3), new T.Vector3(1.8, 1.8, .5), new T.Vector3(2.1, 2.2, .4)]), 24, .035, 8), M.rub); lc.add(cb);
    const cr = grp('cross', G.upper); box(cr, 5.9, .85, 1.7, 0, 2.35, 0, M.paint); box(cr, 5.95, .1, 1.75, 0, 2.35, 0, M.gold); [-2.35, 2.35].forEach(a => cyl(cr, .36, 1, a, 2.35, .05, M.dark));
    // specimen
    G.mat = std(0xC9D1D9, .75, .32); G.tens = grp('specimen'); G.bar = [lathe(T, G.mat), lathe(T, G.mat)]; G.tens.add(...G.bar); G.mk = [0, 1].map(() => { const t = new T.Mesh(new T.TorusGeometry(1, .06, 10, 40), M.red); t.rotation.x = Math.PI / 2; G.tens.add(t); return t; });
    G.ext = grp('ext'); G.arm = [-1, 1].map(() => { const g = new T.Group(); box(g, 1.32, .06, .06, .66, 0, .05, M.gold); box(g, .06, .12, .3, 0, 0, 0, M.dark); G.ext.add(g); return g; }); G.extBody = box(G.ext, .34, 1.5, .34, 1.32, 0, .05, M.dark); box(G.ext, .02, .02, .02, 0, 0, 0, M.gold).visible = false;
    G.shear = grp(); const ps = grp('specimen', G.shear); G.pin = [0, 1, 2].map(() => lathe(T, G.mat)); ps.add(...G.pin); G.fixMat = std(0x54687B, .7, .4); G.fixMat2 = std(0x7D93A8, .7, .38); G.fork = grp('fixture', G.shear); G.tongue = grp('fixture', G.shear); plates(T);
    // control desk with monitor
    const dk = grp(); box(dk, 4.2, .14, 2.2, 6.3, 2.9, .2, M.desk); [[-1.9, -.8], [1.9, -.8], [-1.9, .9], [1.9, .9]].forEach(a => box(dk, .14, 2.85, .14, 6.3 + a[0], 1.42, .3 + a[1], M.dark)); const mo = grp('screen'); mo.position.set(6.3, 4.75, -.2); mo.rotation.y = -.22; box(mo, 4, 2.6, .14, 0, 0, 0, M.rub); G.tex = new T.CanvasTexture(tex); G.tex.colorSpace = T.SRGBColorSpace; G.tex.anisotropy = 8; const sp = new T.Mesh(new T.PlaneGeometry(3.8, 2.375), new T.MeshBasicMaterial({ map: G.tex, toneMapped: false })); sp.position.z = .075; mo.add(sp); box(mo, .3, .9, .12, 0, -1.4, -.1, M.dark); box(mo, 1.3, .07, .8, 0, -1.78, 0, M.dark);
    box(dk, 1.7, .06, .6, 6.1, 3, .75, M.rub); box(dk, .28, .07, .42, 7.35, 3, .75, M.rub); const tr = box(dk, 1.1, .05, .5, 4.95, 2.99, .75, M.dark); tr.rotation.y = .2; [0, 1, 2].forEach(i => { const b = cyl(dk, .05, .7, 4.75 + i * .18, 3.07, .75, M.steel); b.rotation.x = Math.PI / 2; });
    refresh(); hi();
  };
  const hi = () => { // highlight of the selected part
    const c = st.ctx; if (!c || !G.bar) return; c.scene.traverse(n => { if (!n.userData.part) return; const on = lit && n.userData.part === focus; n.traverse(m => { if (!m.isMesh || !m.material.emissive) return; if (on && !m.userData.o) { m.userData.o = m.material; m.material = m.material.clone(); m.material.emissive.setHex(0x8A5A10); m.material.emissiveIntensity = .55; } else if (!on && m.userData.o) { m.material.dispose(); m.material = m.userData.o; m.userData.o = null; } }); }); c.kick();
  };
  const VIEWS = [[[1.6, 6.8, 21.5], [2.1, 5, 0], 1.32], [null], [[5.1, 5.2, 8.6], [6.3, 4.75, -.2]]];
  const goView = (i) => { const c = st.ctx; if (!c) return; view = i; if (i === 1) { const y = G.mid || 4.2; c.view([1.5, y + 1.1, 7.4], [0, y, 0]); } else if (i === 0 && c.camera.aspect < .95) c.view([-1.2, 6.6, 18.5], [0, 5, 0]); else c.view(...VIEWS[i]); };
  let view = 0;
  const st = stage3D(q('#utStage'), { label: 'Prüfmaschine (3D)', cam: VIEWS[0][0], target: VIEWS[0][1], fitAspect: 1.3, maxPolar: 1.56, exposure: 1, onFail: () => { }, home: () => goView(view), pick: k => { lit = true; setPart(k); },
    build: c => { build(c); setTimeout(() => { view = 0; c.camera.aspect < .95 && c.view([-1.2, 6.6, 18.5], [0, 5, 0], true); c.kick(); }); },
    frame: (c, dt) => { if (grip === gripTo) return false; grip += Math.sign(gripTo - grip) * Math.min(Math.abs(gripTo - grip), dt / .55); shape(); return true; } });
  q('#utStage').classList.add('stage--utm');

  /* ---------- UI ---------- */
  const setPart = (k) => { focus = k; q('#utPart').innerHTML = ml(PARTS[k], 'ml-i'); q('#utParts').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k))); hi(); if (k === 'stop' && state === 'run') pause(); };
  const parts = () => { const ks = Object.keys(PARTS).filter(k => kind ? k !== 'ext' : k !== 'fixture'); if (!ks.includes(focus)) focus = 'specimen'; q('#utParts').innerHTML = ks.map(k => `<button type="button" data-k="${k}">${ml(PN[k], 'ml-i')}</button>`).join(''); setPart(focus); };
  q('#utParts').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { lit = true; setPart(b.dataset.k); } });
  const nums = () => {
    const F = S.F(x), a = areaMin(), t = S.dL(x) / S.v * 60, N = [['F', tri(l => fmt(F, 1, l)), 'kN'], [kind ? 's' : 'ΔL', tri(l => fmt(S.dL(x), x < 1 ? 3 : 2, l)), 'mm'], [kind ? 'τ = F/2S₀' : 'σ = F/S₀', tri(l => fmt(S.f(x), 0, l)), 'MPa'], kind ? ['S₀', tri(l => fmt(S.S0, 1, l)), 'mm²'] : ['ε', tri(l => fmt(x, x < 1 ? 3 : 1, l)), '%'], kind ? ['τ/τaB', tri(l => fmt(S.f(x) / S.max * 100, 0, l)), '%'] : ['F/S', tri(l => fmt(F * 1000 / a, 0, l)), 'MPa'], ['t', `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, 'min']];
    q('#utNums').innerHTML = N.map(n => `<div><small>${n[0]}</small><b>${n[1]}</b><i>${n[2]}</i></div>`).join('');
  };
  const refresh = (light) => {
    const now = performance.now(); x = p2x(p); sl.value = p * 1000;
    if (!light || now - tick > 33) { tick = now; drawPage(); nums(); if (G.tex) { paint(tex.getContext('2d'), 1024, 640, 26, true); G.tex.needsUpdate = true; } }
    q('#tsEo').innerHTML = kind ? tri(l => `s ${fmt(x, 2, l)} mm · τ ${fmt(S.f(x), 0, l)} MPa`) : tri(l => `ε ${fmt(x, x < 1 ? 3 : 1, l)} % · σ ${fmt(S.f(x), 0, l)} MPa`);
    const sg = STG(); let i = sg.findIndex(a => x <= a[0] * 1.0005); if (kind && !S.br) i = x < S.ey ? 0 : x < S.sh.sm * d * .97 ? 1 : p < 1 ? 2 : 3; else if (!kind && !S.br) { const m = S.m; i = x <= S.ey ? 0 : x <= (m.eL || m.Rp / m.E * 100 + .25) ? 1 : x < m.Ag * .985 ? 2 : x <= m.Ag * 1.03 ? 3 : p < 1 ? 4 : 5; } else i = p < 1 ? 0 : 1;
    if (refresh.i !== i || refresh.k !== S) { refresh.i = i; refresh.k = S; q('#tsStage').innerHTML = `<strong>${ml(sg[i][1], 'ml-i')}</strong> — ${ml(sg[i][2], 'ml-i')}`; q('#utSt').querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i))); }
    shape();
  };
  const status = () => { q('#utStat').innerHTML = ml(TX[state], 'ml-i'); q('#utLed').dataset.s = state; q('#tsRun').innerHTML = ml({ idle: L3('ركّب العيّنة', 'Probe einspannen', 'Mount specimen'), ready: L3('ابدأ الاختبار', 'Versuch starten', 'Start test'), run: L3('الاختبار يعمل…', 'Versuch läuft…', 'Running…'), pause: L3('تابع', 'Weiter', 'Resume'), done: L3('عيّنة جديدة', 'Neue Probe', 'New specimen') }[state], 'ml-i'); q('#tsRun').disabled = state === 'run'; q('#utStop').disabled = state !== 'run'; };
  const fresh = () => { cancelAnimationFrame(raf); S = mk(); p = 0; logged = false; state = 'idle'; gripTo = 0; if (!st.ctx || reduceMotion) grip = 0; q('#utSt').innerHTML = STG().map((s, i) => `<button type="button" data-i="${i}">${ml(s[1], 'ml-i')}</button>`).join(''); if (G.mat) G.mat.color.setHex([0xC9D1D9, 0xAEB8C2, 0xE6EAEE, 0x7C848C][mi]); refresh.k = null; refresh(); status(); };
  const mount = () => { state = 'ready'; gripTo = 1; if (!st.ctx || reduceMotion) grip = 1; status(); refresh(); st.kick(); };
  const log = () => { if (logged) return; logged = true; const m = S.m; runs.push({ S, col: COL[(runs.length + 1) % COL.length], d, k: m.k, Re: kind ? null : m.ReL || m.Rp || null, Fm: S.max * S.S0 * (kind ? 2 : 1) / 1000 }); if (runs.length > 8) runs.shift(); table(); };
  const finish = () => { p = 1; state = 'done'; log(); refresh(); status(); };
  let raf = 0; const pause = () => { cancelAnimationFrame(raf); state = 'pause'; status(); refresh(); };
  const go = () => { if (reduceMotion) return finish(); state = 'run'; status(); let t0 = performance.now(); const T = S.br ? 5 : 13, f = (t) => { p = Math.min(p + Math.min((t - t0) / 1000, .1) * spd / T, 1); t0 = t; if (p >= 1) return finish(); refresh(true); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); };
  q('#tsRun').addEventListener('click', () => { if (state === 'idle') mount(); else if (state === 'ready' || state === 'pause') go(); else if (state === 'done') fresh(); });
  q('#utStop').addEventListener('click', pause);
  const scrub = (v) => { cancelAnimationFrame(raf); grip = gripTo = 1; p = v; if (p >= 1) return finish(); logged = false; state = 'pause'; status(); refresh(); };
  sl.addEventListener('input', () => scrub(sl.value / 1000));
  q('#utSt').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const v = STG()[b.dataset.i][0]; scrub(v >= S.end ? 1 : Math.min(x2p(v), .9995)); } });
  segWire(q('#utKind'), i => { kind = i; fresh(); parts(); if (view === 1) goView(1); }); segWire(q('#utMat'), i => { mi = i; fresh(); }); segWire(q('#utDia'), i => { d = D[i]; fresh(); })(2); segWire(q('#utSpd'), i => { spd = [1, 2, 4][i]; }); segWire(q('#utView'), goView);
  q('#utZoom').addEventListener('change', () => refresh());
  /* ---------- report ---------- */
  q('#utTh').innerHTML = `<tr><th>#</th><th>${ml(L3('الاختبار', 'Versuch', 'Test'), 'ml-i')}</th><th>${ml(L3('المادة', 'Werkstoff', 'Material'), 'ml-i')}</th><th>d₀ [mm]</th><th>F<sub>max</sub> [kN]</th><th>R<sub>m</sub> · τ<sub>aB</sub> [MPa]</th><th>R<sub>e</sub> · R<sub>p0.2</sub> [MPa]</th><th>A [%]</th><th>Z [%]</th></tr>`;
  const table = () => { q('#utTb').innerHTML = runs.length ? runs.map((r, i) => `<tr><td><i style="background:${r.col}"></i>${i + 1}</td><td>${ml([L3('شد', 'Zug', 'Tension'), L3('قص', 'Scherung', 'Shear')][r.S.kind], 'ml-i')}</td><td dir="ltr">${r.k}</td><td>${r.d}</td><td>${tri(l => fmt(r.Fm, 1, l))}</td><td>${r.S.max}</td><td>${r.Re || '—'}</td><td>${r.S.kind ? '—' : numL(String(r.S.m.A))}</td><td>${r.S.kind ? '—' : r.S.sh.Z}</td></tr>`).join('') : `<tr><td colspan="9">${ml(L3('لا نتائج بعد. أكمل اختباراً حتى الكسر لتظهر هنا وتُقارن المنحنيات على الشاشة.', 'Noch keine Ergebnisse. Versuche bis zum Bruch erscheinen hier, die Kurven bleiben zum Vergleich auf dem Bildschirm.', 'No results yet. Tests run to fracture appear here and their curves stay on the screen for comparison.'), 'ml-i')}</td></tr>`; };
  q('#utClr').addEventListener('click', () => { runs = []; table(); refresh(); });
  q('#utCsv').addEventListener('click', () => { const s = ['nr;test;material;d0_mm;Fmax_kN;Rm_or_tauB_MPa;Re_MPa;A_pct;Z_pct', ...runs.map((r, i) => [i + 1, r.S.kind ? 'shear' : 'tension', r.k, r.d, r.Fm.toFixed(2), r.S.max, r.Re || '', r.S.kind ? '' : r.S.m.A, r.S.kind ? '' : r.S.sh.Z].join(';'))].join('\n'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/csv' })); a.download = 'pruefprotokoll.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
  fresh(); parts(); table();
  new ResizeObserver(() => drawPage()).observe(cv); document.addEventListener('langchange', () => refresh()); document.fonts && document.fonts.ready.then(() => refresh());
}
