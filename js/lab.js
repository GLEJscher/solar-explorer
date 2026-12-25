// 3-3) 중력 실험: 예시 장면, 던지기, 고치기. 계산은 gravity.js가, 그리기는 app.js가 맡습니다.
const makeLab = app => {
  const { S, $, node, nodes, byId, scene, cam, toView, AU, N, V3, clamp } = app, { World, G, KMS, AUKM, sub, len } = Gravity;
  const KINDS = {
    rock: { name: '소행성', m: 1e-10, R: 400, likes: ['moon', 'mercury'] },
    planet: { name: '행성', m: 3.0035e-6, R: 6371, likes: ['mars', 'venus'] },
    giant: { name: '거대 행성', m: 9.5479e-4, R: 69911, likes: ['neptune', 'jupiter', 'uranus', 'saturn'] },
    star: { name: '별', m: 1, R: 695700, colors: ['#bcd2ff', '#ffb088', '#fff0d8'] },
    neutron: { name: '중성자별', m: 1.4, R: 12 },
    hole: { name: '블랙홀', m: 10, R: Gravity.RS * 10 * AUKM },
  };
  let count = 0;
  const make = (kind, p, v, more = {}) => { const b = raw(kind, p, v, more); Gravity.resize(b); return b; };
  const raw = (kind, p, v, more) => { const k = KINDS[kind], i = count++, n = world ? world.b.filter(b => b.kind === kind).length : 0;
    return { id: 'x' + i, kind, like: kind === 'star' || kind === 'neutron' ? 'sun' : kind === 'hole' ? 'hole' : k.likes[i % k.likes.length], color: kind === 'star' ? k.colors[i % 3] : kind === 'hole' ? '#ff9c66' : kind === 'neutron' ? '#a9c8ff' : undefined,
      name: `${k.name} ${n + 1}`, m: k.m, r: k.R / AUKM, p: [...p], v: [...v], ...more }; };
  const ring = (d, M, a = 0) => { const v = Math.sqrt(G * M / d); return [[d * Math.cos(a), d * Math.sin(a), 0], [-v * Math.sin(a), v * Math.cos(a), 0]]; };
  const sun = () => Gravity.solar(L.t0);
  const SCENES = {
    solar: { name: '지금의 태양계', k: .22, speed: 5, note: '행성들의 실제 위치와 속도에서 출발해요. 거리는 실제 비율이고, 천체는 잘 보이게 키워 그렸습니다.', make: sun },
    nosun: { name: '태양이 사라지면', k: .2, speed: 5, note: '붙잡아 주던 중력이 사라져, 행성들이 가던 방향 그대로 날아갑니다.', make: () => sun().filter(b => b.id !== 'sun') },
    nojup: { name: '목성이 사라지면', k: .22, speed: 6, note: '의외로 다른 행성들은 거의 그대로 돌아요. 수십 년으로는 차이가 잘 보이지 않습니다.', make: () => sun().filter(b => b.id !== 'jupiter') },
    heavy: { name: '목성이 태양만큼 무거워지면', k: .3, speed: 5, note: '태양과 목성이 서로를 돌기 시작하면서 다른 행성들의 궤도가 흐트러집니다.', make: () => { const b = sun(); b.find(x => x.id === 'jupiter').m = 1; return b; } },
    pass: { name: '떠돌이 별이 지나가면', k: .5, speed: 6, note: '태양만 한 별이 행성들 사이를 뚫고 지나갑니다. 누가 남고 누가 튕겨 나가는지 보세요.', make: () => [...sun(), make('star', [-19, 5, 2], [.0095, -.0003, -.0006], { name: '떠돌이 별' })] },
    twin: { name: '쌍둥이 별과 행성', k: .2, speed: 5, note: '두 별이 서로를 돌고, 행성들은 두 별을 한꺼번에 돕니다.', make: () => { const s = .7, w = Math.sqrt(G * 1.8 / s);
      return [make('star', [s * .8 / 1.8, 0, 0], [0, w * .8 / 1.8, 0], { name: '큰 별' }), make('star', [-s / 1.8, 0, 0], [0, -w / 1.8, 0], { name: '작은 별', m: .8 }), make('planet', ...ring(2.4, 1.8, 1), { name: '안쪽 행성' }), make('giant', ...ring(4.6, 1.8, 3.6), { name: '바깥 행성' })]; } },
    eight: { name: '세 별의 8자 춤', k: .1, speed: 5, pitch: 1.1, note: '똑같은 별 셋이 8자 하나를 따라 서로 쫓아가요. 행성 하나만 던져도 이 균형이 어떻게 되는지 보세요.', make: () => { const x = [.97000436, -.24308753], u = [-.93240737, -.86473146], k = Math.sqrt(G);
      return [[x, [-u[0] / 2, -u[1] / 2]], [[-x[0], -x[1]], [-u[0] / 2, -u[1] / 2]], [[0, 0], u]].map(([p, v], i) => make('star', [...p, 0], [v[0] * k, v[1] * k, 0], { name: `별 ${i + 1}` })); } },
    nova: { name: '무거운 별이 폭발하면', k: .75, speed: 5, note: '태양보다 12배 무거운 별이 곧 초신성으로 폭발합니다. 별이 질량 대부분을 잃으면 행성들은 어떻게 될까요?', anchor: true, make: () => [make('star', [0, 0, 0], [0, 0, 0], { name: '무거운 별', m: 12, fuse: 120, color: '#bcd2ff' }), make('planet', ...ring(4, 12, .5), { name: '안쪽 행성' }), make('giant', ...ring(7.5, 12, 2.6), { name: '가운데 행성' }), make('giant', ...ring(12, 12, 4.4), { name: '바깥 행성' })] },
    close: { name: '블랙홀 가까이 보기', k: 3.4e-7, speed: 1, pitch: .16, note: '빛의 경로를 하나하나 계산한 모습이에요. 원반 뒤쪽이 위아래로 휘어 보이고, 다가오는 쪽이 더 밝습니다. 색은 눈에 보이게 바꾼 것이고, 실제로는 대부분 X선입니다.', anchor: true, make: () => [make('hole', [0, 0, 0], [0, 0, 0], { name: '블랙홀', gas: 1, feed: true })] },
    torn: { name: '별이 블랙홀에 찢기면', k: .016, speed: 3, pitch: 1, note: '약 150만 km 안에 들어온 별은 앞뒤에서 당기는 힘의 차이로 찢어져요. 절반쯤은 블랙홀에 붙잡히고 나머지는 흩어집니다.', anchor: true, make: () => { const M = 11, d = .5, v = Math.sqrt(2 * G * M / d), t = Math.sqrt(2 * G * M * .008) / d;
      return [make('hole', [0, 0, 0], [0, 0, 0], { name: '블랙홀' }), make('star', [d, 0, 0], [-Math.sqrt(v * v - t * t), t, 0], { name: '다가오는 별' })]; } },
    merge: { name: '블랙홀 병합 1초 전', k: 6e-7, speed: 0, pitch: 1, note: '600km 떨어진 두 블랙홀이 중력파로 에너지를 잃으며 다가갑니다. 1초 남짓한 일을 10배 느리게 보여 줘요.', make: () => { const a = 600 / AUKM, u = G * 20 / a, v = Math.sqrt(u * (1 - 2.75 * u / Gravity.C ** 2));
      return [1, -1].map((q, i) => make('hole', [q * a / 2, 0, 0], [0, q * v / 2, 0], { name: `블랙홀 ${i + 1}` })); } },
    empty: { name: '빈 우주', k: .12, speed: 5, pitch: .9, note: '아무것도 없어요. 아래에서 별을 하나 골라 놓고, 그 주위에 행성을 던져 보세요.', make: () => [] },
  };
  let world = null, id = 'solar', age = 0, anchorId = null, anchorAt = [0, 0, 0], past = [], gone = new Set(), flashes = [], slow = false, check = 0, com = [0, 0, 0];

  // ── 천체 목록을 화면과 맞춤
  function sync() {
    for (const n of [...nodes]) if (!world.get(n.b.id)) app.dropNode(n.b.id);
    for (const w of world.b) if (!node[w.id] || node[w.id].b.kind !== w.kind) {
      const was = node[w.id]?.trail; app.dropNode(w.id); let b = !w.kind && BODIES.find(x => x.id === w.id);
      if (!b) { const t = BODIES.find(x => x.id === w.like) || {}; b = { ...t, id: w.id, name: w.name, kind: w.kind, like: w.like, R: w.r * AUKM, color: w.color || t.color, el: null, rings: false, parent: null }; }
      app.addNode(b).trail = was;
    }
    for (const n of nodes) if (!n.line) app.makeLine(n);
    if (S.focus !== 'all' && !node[S.focus]) S.focus = 'all';
    $('undo').disabled = !past.length; app.list(); app.panel();
  }
  const snap = () => ({ b: world.save(), age, anchorId, anchorAt: [...anchorAt] });
  const mark = () => { past.push(snap()); if (past.length > 40) past.shift(); $('undo').disabled = false; };
  function restore(s) { world = L.world = new World(s.b); age = s.age; anchorId = s.anchorId; anchorAt = [...s.anchorAt]; gone.clear(); for (const n of nodes) n.trail = null; sync(); }
  function load(next, saved) {
    id = SCENES[next] ? next : 'solar'; const s = SCENES[id];
    for (const n of [...nodes]) if (n.b.kind) app.dropNode(n.b.id);
    world = null; past = []; pick(null);
    clean(); const b = saved?.b || s.make(); count = Math.max(count, saved?.count || 0);
    const heavy = b.find(x => x.id === 'sun');
    if (!saved) { app.view(s.k, s.pitch); S.speed = s.speed; S.playing = true; }
    restore({ b, age: saved?.age || 0, anchorId: saved ? saved.anchorId : heavy ? 'sun' : s.anchor ? b[0].id : null, anchorAt: saved?.anchorAt || [0, 0, 0] });
    $('scene').value = id; note(); app.bar(); live();
  }
  const note = () => $('hint').textContent = tool ? '누른 채 끌면 그 방향으로 던지고, 짧게 누르면 저절로 도는 속도로 놓습니다. ' + (matchMedia('(pointer:coarse)').matches ? '화면을 돌리려면 던지기를 끄세요.' : '화면은 마우스 오른쪽 버튼으로 끌어 돌립니다.') : SCENES[id].note;

  // ── 이름 뒤 조사와 알림
  const tail = s => { const c = s.charCodeAt(s.length - 1); return c >= 0xAC00 ? (c - 0xAC00) % 28 : '013678'.includes(s.at(-1)) ? 1 : 0; };
  const josa = (s, a, b) => s + (tail(s) ? a : b);
  function toast(text) { const p = document.createElement('p'); p.textContent = text; $('toast').append(p); if ($('toast').children.length > 3) $('toast').firstChild.remove(); setTimeout(() => p.remove(), 4500); }
  const nameOf = w => byId[w.id]?.name || w.name;
  function merged(w, l, how, lost) {
    toast(how === 'plunge' ? `${w.kind === l.kind && l.kind === 'hole' ? '두 블랙홀이' : josa(nameOf(l), '과', '와') + ' ' + josa(nameOf(w), '이', '가')} 합쳐지며 태양 ${num(lost)}개만큼의 질량이 중력파로 사라졌어요` : how === 'torn' ? `${josa(nameOf(l), '이', '가')} ${nameOf(w)}의 중력에 찢어졌어요`
      : w.kind === 'hole' ? `${josa(nameOf(l), '이', '가')} ${nameOf(w)}에 빨려 들어갔어요` : `${josa(nameOf(l), '이', '가')} ${nameOf(w)}에 부딪혀 합쳐졌어요`);
    if (w.kind !== 'hole') { const s = new THREE.Sprite(Surfaces.soft('#ffd9b0')); scene.add(s); flashes.push({ s, id: w.id, t: 0, big: 26 }); } // 블랙홀이 삼킬 때는 번쩍이지 않습니다
    if (S.focus === l.id) { S.k *= l.r / w.r; S.focus = w.id; } if (anchorId === l.id) anchorId = w.id;
    dirty = true;
  }

  // ── 초신성
  let shells = [], ease = null;
  function explode(w) {
    const name = nameOf(w), at = { p: [...w.p], v: [...w.v] }, e = world.explode(w); if (!e) return;
    w.name = e.hole ? '블랙홀' : '중성자별'; toast(`${josa(name, '이', '가')} 폭발하고 ${josa(w.name, '이', '가')} 남았어요`); toast(`태양 ${num(e.lost)}개만큼의 질량이 날아갔습니다`);
    const f = new THREE.Sprite(Surfaces.soft('#eaf1ff')); scene.add(f); if (!e.hole) flashes.push({ s: f, id: w.id, t: 0, big: 110 }); else scene.remove(f);
    const s = new THREE.Sprite(Surfaces.shell()); scene.add(s); shells.push({ s, ...at, t0: age });
    if (S.speed > 3) { ease = { from: S.speed, t: 6 }; S.speed = 3; app.bar(); }   // 퍼지는 껍질이 보이도록 잠시 느리게
    dirty = true;
  }
  function clean() { for (const f of [...flashes, ...shells]) { scene.remove(f.s); f.s.material.dispose(); } flashes = []; shells = []; ease = null; }

  // ── 시간 진행
  let dirty = false;
  function tick(days, dt) {
    if (days > 0 && world.b.length) {
      com = center();
      const did = world.advance(days, { budget: 9, onMerge: merged, onStep: record }); age += did; slow = did < days * .9;
      for (const w of [...world.b]) { if (w.fuse && (w.fuse -= did) <= 0) explode(w); if (w.gas && !w.feed) w.gas = w.gas < .02 ? 0 : w.gas * Math.exp(-did / 40); }
    }
    if (ease) { if (S.speed !== 3) ease = null; else if ((ease.t -= dt) < 0) { S.speed = ease.from; ease = null; app.bar(); } }
    if (dirty) { dirty = false; sync(); }
    if ((check += dt) > .5) { check = 0; for (const b of world.b) if (!gone.has(b.id)) { const d = len(sub(b.p, com)); if (d < 60 || world.b.length < 2) continue;
      const M = world.b.reduce((s, x) => s + x.m, 0) - b.m, vc = [0, 1, 2].map(i => world.b.reduce((s, x) => s + (x === b ? 0 : x.m * x.v[i]), 0) / M);
      if (len(sub(b.v, vc)) ** 2 / 2 > G * (M + b.m) / d) { gone.add(b.id); toast(`${josa(nameOf(b), '이', '가')} 영영 튕겨 나갔어요`); } } }
    if (aiming && aiming.dirty) predict();
    for (const f of [...flashes]) { f.t += dt / 1.2; if (f.t >= 1) { scene.remove(f.s); f.s.material.dispose(); flashes.splice(flashes.indexOf(f), 1); } }
  }
  const center = () => { const M = world.b.reduce((s, b) => s + b.m, 0) || 1; return [0, 1, 2].map(i => world.b.reduce((s, b) => s + b.m * b.p[i], 0) / M); };
  // 궤적은 화면 중심(기준 천체)에서 본 모양으로 남깁니다
  const base = () => anchorId && world.get(anchorId)?.p || anchorAt;
  function record() {
    const o = base();
    for (const w of world.b) { const n = node[w.id]; if (!n) continue; const p = sub(w.p, o), t = n.trail ??= [p], a = t[t.length - 1];
      if (len(sub(p, a)) > Math.max(S.k * app.sizeOf(S.focus) / AU * .0015, .022 * len(p))) { t.push(p); if (t.length > N) t.shift(); } }
  }
  function trail(n, c) {
    const t = n.trail || [], g = n.line.geometry.attributes.position, o = g.array, p = sub(n.w.p, base()); let q = p;
    for (let i = 0; i <= N; i++) { if (i) q = t[t.length - i] || q; o[i * 3] = (q[0] - p[0]) * AU; o[i * 3 + 1] = (q[2] - p[2]) * AU; o[i * 3 + 2] = -(q[1] - p[1]) * AU; }
    g.needsUpdate = true; n.line.position.copy(n.at);
  }

  // ── 던지기
  let tool = null, aiming = null;
  const thin = color => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(1200), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, depthTest: false })); l.frustumCulled = false; l.visible = false; l.layers.set(1); scene.add(l); return l; };
  const path = thin('#ffffff'), arrow = thin('#ff8d6b');
  function pick(kind) { tool = tool === kind ? null : kind; cancel(); for (const b of $('kinds').children) b.setAttribute('aria-pressed', b.dataset.k === tool); document.body.classList.toggle('aim', !!tool); if (tool) app.tilt(.95); note(); }
  function plane(x, y) { // 화면의 점을 황도면 위의 위치로
    const [W, H] = app.size(), d = new V3(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam).sub(cam.position).normalize();
    if (Math.abs(d.y) < .02) return null; const t = -cam.position.y / d.y; if (t < 0) return null;
    const h = cam.position.clone().addScaledVector(d, t).add(app.center); return [h.x / AU, -h.z / AU, h.y / AU];
  }
  function down(x, y) { const p = plane(x, y); if (p) { aiming = { p, q: p, x0: x, y0: y, x, y, dirty: true }; } }
  function move(x, y) { if (!aiming) return; const q = plane(x, y); aiming.x = x; aiming.y = y; if (q) { aiming.q = q; aiming.dirty = true; } }
  function speedOf(a) {
    const h = world.host(a.p), drag = sub(a.q, a.p), still = Math.hypot(a.x - a.x0, a.y - a.y0) < 8;
    if (!h) return { v: still ? [0, 0, 0] : drag.map(x => x * 30 / KMS), rel: still ? 0 : len(drag) * 30 };
    const o = world.core(a.p, h), r = sub(a.p, o.p), d = Math.max(len(r), 1e-6), c = Math.sqrt(G * (o.m + KINDS[tool].m) / d), l = Math.hypot(r[0], r[1]) || 1;
    const u = still ? [-r[1] / l * c, r[0] / l * c, 0] : drag.map(x => x / (d * .5) * c); // 거리의 절반만큼 끌면 원궤도 속도
    return { h, d, v: u.map((x, i) => x + o.v[i]), rel: len(u) * KMS };
  }
  function predict() {
    const a = aiming, s = speedOf(a); a.dirty = false; a.v = s.v;
    const g = { id: 'ghost', m: KINDS[tool].m, r: KINDS[tool].R / AUKM, p: a.p, v: s.v }, w = new World([...world.b.filter(b => b.m > 1e-7 || b === s.h), g]); let hit = null, how = '';
    const pts = [a.p]; const T = s.h ? 2 * Math.PI * Math.sqrt(s.d ** 3 / (G * s.h.m)) * 1.5 : 400, gap = s.h ? s.d * .02 : .02;
    const me = w.get('ghost');
    w.advance(T, { steps: 4000, budget: 10, onMerge: (x, y, z) => { if (x === me || y === me) { hit = x === me ? y : x; how = z; } }, onStep: () => { if (hit) return false; if (len(sub(me.p, pts[pts.length - 1])) > gap) pts.push([...me.p]); return pts.length < 400; } });
    a.pts = pts; const o = hit ? null : new World([...world.b, g]).orbit(g);
    $('aim').textContent = `초속 ${s.rel < 10 ? s.rel.toFixed(1) : Math.round(s.rel)}km` + (hit ? ` · ${nameOf(hit)}${how === 'torn' ? ' 때문에 찢어짐' : how === 'plunge' ? '과 병합' : '에 충돌'}` : !s.h ? '' : o && o.bound ? ` · ${o.pair ? '여러 별을 함께' : josa(nameOf(o.host), '을', '를')} 공전` : ' · 붙잡히지 않음');
    $('aim').hidden = false; $('aim').style.transform = `translate(${clamp(a.x + 18, 8, app.size()[0] - 260)}px,${Math.max(8, a.y - 44)}px)`;
  }
  function cancel() { aiming = null; path.visible = arrow.visible = false; $('aim').hidden = true; }
  function up() {
    const a = aiming; if (!a) return; a.v = speedOf(a).v; mark();
    const b = make(tool, a.p, a.v); world.b.push(b); world.touch(); cancel(); sync(); S.playing = true; app.bar();
  }
  // 파편
  const DUST = 480, dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#ffb27a', size: 2.4 * Math.min(devicePixelRatio || 1, 2), sizeAttenuation: false, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending }));
  dust.frustumCulled = dust.visible = false; scene.add(dust);
  function draw(c) {
    const a = dg.attributes.position, D = world.dust; D.forEach((q, i) => a.setXYZ(i, q.p[0] * AU - c.x, q.p[2] * AU - c.y, -q.p[1] * AU - c.z)); dg.setDrawRange(0, D.length); a.needsUpdate = true; dust.visible = D.length > 0;
    const put = (l, pts) => { const g = l.geometry.attributes.position; pts.slice(0, 400).forEach((p, i) => { const v = toView(p, AU).sub(c); g.setXYZ(i, v.x, v.y, v.z); }); l.geometry.setDrawRange(0, Math.min(400, pts.length)); g.needsUpdate = true; l.visible = true; };
    if (aiming?.pts) { put(path, aiming.pts); put(arrow, [aiming.p, aiming.q]); }
    for (const f of flashes) { const n = node[f.id]; if (!n) { f.s.visible = false; continue; } f.s.position.copy(n.at); f.s.scale.setScalar(n.R * (6 + f.big * f.t)); f.s.material.opacity = 1 - f.t; }
    for (const h of [...shells]) { const d = age - h.t0; if (d > 60 || d < 0) { scene.remove(h.s); h.s.material.dispose(); shells.splice(shells.indexOf(h), 1); continue; }
      h.s.position.copy(toView(h.p.map((x, i) => x + h.v[i] * d), AU).sub(c)); h.s.scale.setScalar(2 * 8500 / KMS * Math.max(d, .01) * AU); h.s.visible = d > .05; h.s.material.opacity = .8 * (1 - d / 60) ** 3; }
  }

  // ── 정보창
  const num = x => x >= 100 ? Math.round(x).toLocaleString('ko-KR') : +x.toPrecision(2) + '';
  const weigh = m => m > .05 ? `태양의 ${num(m)}배` : m > 3e-8 ? `지구의 ${num(m / 3.0035e-6)}배` : '지구의 1만분의 1 이하';
  const span = d => d < 1 / 1440 ? `${num(d * 86400)}초` : d < 1 ? `${num(d * 24)}시간` : d < 60 ? `${num(d)}일` : d < 730 ? `${Math.round(d)}일` : `${num(d / 365.25)}년`;
  function panel(b) {
    const w = world.get(b.id); if (!w) return; const m0 = w.m0 ??= w.m;
    $('mass').min = -2; $('mass').max = Math.max(0, Math.min(6, Math.floor(Math.log10(100 / m0) * 10) / 10)); $('mass').value = Math.log10(w.m / m0); times(w); extra(w);
    $('info').replaceChildren(...['질량', '속도', '거리', '궤도'].flatMap((k, i) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = k; t.id = 'lt' + i; d.id = 'ld' + i; return [t, d]; })); live();
  }
  function extra(w) { // 별에는 폭발, 블랙홀에는 가스 원반 버튼
    const star = Gravity.isStar(w), b = $('extra'); b.hidden = !star && w.kind !== 'hole';
    b.disabled = star && w.m < 8; b.textContent = star ? (w.m < 8 ? '태양의 8배부터 폭발해요' : '초신성으로 폭발시키기') : w.gas ? '가스 원반 없애기' : '가스 원반 만들기';
  }
  const times = w => { const x = w.m / w.m0; $('times').textContent = `${x >= 1e4 ? num(x / 1e4) + '만' : num(x)}배`; };
  function live() {
    $('age').textContent = (age < 1 / 1440 ? `${(age * 86400).toFixed(2)}초` : age < 1 ? `${Math.floor(age * 24)}시간 ${Math.floor(age * 1440 % 60)}분` : age < 730 ? `${Math.floor(age)}일` : `${(age / 365.25).toFixed(1)}년`) + ' 지남' + (slow ? ' (느림)' : '');
    const w = S.focus !== 'all' && world.get(S.focus); if (!w || !$('ld0')) return;
    const o = world.orbit(w), v = o ? o.speed : len(w.v) * KMS; $('ld0').textContent = weigh(w.m); $('ld1').textContent = `초속 ${v < .01 ? 0 : num(v)}km`;
    $('lt2').textContent = o ? `${nameOf(o.host)}까지` : '거리'; $('ld2').textContent = o ? (o.d > .02 ? `${num(o.d * 14959.787)}만 km` : `${num(o.d * AUKM)}km`) : '기준이 될 천체 없음';
    $('ld3').textContent = !o ? '가장 무거운 천체' : o.bound ? `한 바퀴 ${span(o.period)}` : '붙잡히지 않음';
  }

  // ── 버튼
  $('scene').append(...Object.entries(SCENES).map(([k, s]) => new Option(s.name, k)));
  $('kinds').append(...Object.entries(KINDS).map(([k, x]) => { const b = document.createElement('button'); b.textContent = x.name; b.dataset.k = k; b.onclick = () => pick(k); return b; }));
  $('scene').onchange = e => { load(e.target.value); e.target.blur(); };
  $('reset').onclick = () => load(id);
  $('undo').onclick = () => { const s = past.pop(); if (s) restore(s); };
  $('kill').onclick = () => { mark(); const w = world.get(S.focus), k = S.k * w.r * AU; world.b.splice(world.b.indexOf(w), 1); world.touch(); S.focus = 'all'; S.k = k / (AU * 30); sync(); };
  $('halt').onclick = () => { const w = world.get(S.focus), h = world.host(w.p, w.id, w.m); mark(); w.v = h ? [...h.v] : [0, 0, 0]; live(); };
  let sliding = false;
  $('mass').oninput = e => { const w = world.get(S.focus); if (!sliding) { mark(); sliding = true; } w.m = w.m0 * 10 ** e.target.value; Gravity.resize(w); world.touch(); times(w); extra(w); live(); if (node[w.id].b.kind !== w.kind) { toast(`${josa(nameOf(w), '이', '가')} 무게를 못 이기고 블랙홀이 됐어요`); w.name = '블랙홀'; sync(); } };
  $('extra').onclick = () => { const w = world.get(S.focus); mark(); if (w.kind === 'hole') { w.feed = !w.gas; w.gas = w.gas ? 0 : 1; extra(w); } else explode(w); };
  $('mass').onchange = () => { sliding = false; };

  const ICON = { star: 13, neutron: 5, hole: 9, giant: 8, planet: 5.5, rock: 3 }, SELF = { sun: 14, jupiter: 9, saturn: 8, uranus: 7, neptune: 7, earth: 5.5, venus: 5.5, mars: 4.5, mercury: 4, moon: 2.5 };
  const L = {
    on: false, t0: S.t, get world() { return world; }, set world(w) { world = w; }, get tool() { return tool; }, get aiming() { return !!aiming; },
    enter(saved) { L.t0 = saved?.t0 || S.t; L.on = true; load(saved?.id || 'solar', saved); },
    leave() { pick(null); L.on = false; dust.visible = false; clean(); for (const n of [...nodes]) app.dropNode(n.b.id); BODIES.forEach(b => app.addNode(b)); $('toast').replaceChildren(); },
    save: keep => L.on ? { ...snap(), id, t0: L.t0, count, keep } : null,
    // 화면 중심: 기준 천체, 없으면 마지막 자리(태양이 사라진 경우)나 무게중심
    anchor() { const w = anchorId && world.get(anchorId); if (w) anchorAt = [...w.p]; else if (!anchorId && world.b.length && ['twin', 'eight', 'merge'].includes(id)) anchorAt = center(); return toView(anchorAt, AU); },
    icon: w => ICON[w.kind] || SELF[w.id] || (w.m > 2e-5 ? 7.5 : 5.5),
    light(w) { let best = null, f = 0; for (const s of world.b) if (s !== w && Gravity.isStar(s)) { const x = s.m / len(sub(s.p, w.p)) ** 2; if (x > f) { f = x; best = s; } } return best; },
    closest() { const w = world.get(S.focus === 'all' ? anchorId : S.focus); return w?.kind === 'hole' ? 7 * w.r * AU : 0; },
    toast, tick, trail, draw, down, move, up, cancel, pick, panel, live, load,
  };
  return L;
};
