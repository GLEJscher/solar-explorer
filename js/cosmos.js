// 3-8) 은하 충돌 화면: 장면, 조절, 그리기. 계산은 galaxy.js가 맡습니다.
const makeCosmos = ({ S, $, gl, cam, calm, size, floor, roof, bar, panel, toast }) => {
  const COUNT = Math.min(innerWidth, innerHeight) < 600 ? 32000 : 64000;
  const SCENES = {
    milky: { name: '우리은하와 안드로메다', names: ['우리은하', '안드로메다'], q: { m: [1, 1.4], d0: 780, vr: 110, vt: 35, tilt: [60, 125], turn: [20, 70], arms: [4, 2] }, speed: 4, view: [.5, .5],
      text: '지금 약 250만 광년 떨어진 안드로메다 은하는 초속 110km로 우리에게 다가오고 있어요. 이 장면에서는 약 43억 년 뒤 스치고 하나로 합쳐집니다. 다만 옆으로 움직이는 속도가 정확하지 않아서, 최근 연구는 100억 년 안에 합쳐질 가능성을 절반쯤으로 봐요.' },
    feelers: { name: '긴 꼬리를 만드는 충돌', q: { m: [1, 1], d0: 110, rp: 20, e: 1, wide: 1.4, light: .4, tilt: [10, 25], turn: [-30, 150] }, speed: 1, view: [.9, .4],
      text: '크기가 비슷한 두 은하가 도는 방향대로 스쳐 지나가요. 바깥쪽 별들이 끌려 나와 더듬이 은하처럼 긴 꼬리가 생깁니다.' },
    back: { name: '거꾸로 도는 은하끼리', q: { m: [1, 1], d0: 110, rp: 20, e: 1, wide: 1.4, light: .4, tilt: [170, 155], turn: [-30, 150] }, speed: 1, view: [.9, .4],
      text: '앞 장면과 똑같이 스치지만 은하가 도는 방향만 반대예요. 상대가 별들을 끌어당기는 방향이 계속 바뀌어서 꼬리가 거의 생기지 않습니다.' },
    ring: { name: '한가운데를 뚫고 지나가면', q: { m: [1, .4], d0: 60, rp: 1, e: 1.25, axis: true, tilt: [0, 80], turn: [0, 0] }, speed: 1, view: [.75, .8],
      text: '작은 은하가 큰 은하의 가운데를 뚫고 지나가요. 별들이 안으로 쏠렸다가 튕겨 나오며, 물결처럼 퍼지는 고리가 생깁니다. 수레바퀴 은하가 이렇게 만들어졌어요.' },
    whirl: { name: '작은 은하가 스쳐 가면', q: { m: [1, .25], d0: 90, rp: 24, e: 1.1, tilt: [15, 60], turn: [0, 40] }, speed: 1, view: [1.1, .3],
      text: '작은 은하가 큰 은하 옆을 스쳐 지나가요. 소용돌이 은하 M51처럼, 끌어당긴 쪽과 반대쪽 양편에 나선팔이 또렷하게 생깁니다.' },
  };
  const SPEEDS = [[10, '1초에 천만 년'], [50, '1초에 5천만 년'], [100, '1초에 1억 년'], [200, '1초에 2억 년'], [500, '1초에 5억 년']];
  const DIALS = [['둘째 은하의 무게', .05, 2, .05, q => q.m[1] / q.m[0], (q, x) => { q.m[1] = x * q.m[0]; }, x => `첫째의 ${x.toFixed(2)}배`],
    ['가장 가까운 거리', 0, 60, 1, q => q.rp, (q, x) => { q.rp = Math.max(.5, x); }, x => ly(Math.max(.5, x))],
    ['다가오는 빠르기', .7, 1.6, .05, q => q.e ?? 1, (q, x) => { q.e = x; }, x => x < .98 ? `${x.toFixed(2)}배 (묶여 있음)` : x > 1.02 ? `${x.toFixed(2)}배 (탈출 속도 이상)` : '1.00배'],
    ...[0, 1].map(i => [`${i ? '둘째' : '첫째'} 은하의 기울기`, 0, 180, 5, q => q.tilt[i], (q, x) => { q.tilt[i] = x; }, x => `${x}° ${x < 60 ? '같은 방향' : x > 120 ? '반대 방향' : '누움'}`])];
  let id = 'milky', q = null, W = null, stage = null, pts = null, dist = 100, zoomK = 1, tint = false, debt = 0, said = '', changed = false, shot = null, glow = null, wait = 0;
  const copy = o => JSON.parse(JSON.stringify(o)), ly = kpc => { const v = kpc * .326156; return v >= 100 ? `${Math.round(v)}만 광년` : v >= 1 ? `${v.toFixed(1)}만 광년` : `${(Math.round(v * 100) * 100).toLocaleString('ko-KR')}광년`; }, when = t => t < 100 ? `${Math.round(t / 10) * 1000}만 년`.replace(/^0만 년$/, '0년') : `${(t / 100).toFixed(t < 1000 ? 1 : 0)}억 년`;
  const tags = [0, 1].map(() => { const e = document.createElement('span'); e.className = 'tag'; e.hidden = true; $('gtags').append(e); return e; });

  // ── 그리기: 별빛을 넓은 밝기 범위로 더한 뒤 화면 밝기로 줄입니다
  const HALF = gl.capabilities.isWebGL2 && (gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float'));
  const POINT = { vertexShader: `attribute vec3 tone;attribute vec3 look;uniform float pxf,low,mixer;varying vec3 vC;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float want=look.x*pxf/max(.5,-p.z),s=clamp(want,low,90.);gl_PointSize=s;
        vec3 side=look.z<.5?vec3(1.,.50,.30):vec3(.32,.62,1.);vC=mix(tone,side*dot(tone,vec3(.36,.4,.24)),mixer)*look.y*min(1.,want*want/(s*s))*smoothstep(1.,4.,-p.z);}`,
    fragmentShader: `varying vec3 vC;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;gl_FragColor=vec4(vC*(exp(-3.5*d)-.03),1.);}` };
  const u = { pxf: { value: 1 }, low: { value: 1.4 }, mixer: { value: 0 } };
  function set() {
    if (stage) return; stage = new THREE.Scene();
    // 먼 배경의 은하들
    const n = 900, g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), c = new Float32Array(n * 3), l = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const z = 2 * Math.random() - 1, h = Math.random() * 6.283, s = Math.sqrt(1 - z * z), b = .10 + .75 * Math.random() ** 9, w = Math.random(); a.set([s * Math.cos(h) * 1e5, z * 1e5, s * Math.sin(h) * 1e5], i * 3); c.set(w < .5 ? [b, b * .84, b * .66] : [b * .74, b * .84, b], i * 3); l.set([200 + 500 * Math.random() ** 5, 1, 0], i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('tone', new THREE.BufferAttribute(c, 3)); g.setAttribute('look', new THREE.BufferAttribute(l, 3));
    const far = new THREE.Points(g, new THREE.ShaderMaterial({ ...POINT, uniforms: { pxf: u.pxf, low: u.low, mixer: { value: 0 } }, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true })); far.frustumCulled = false; stage.add(far);
    if (HALF) { shot = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
      const m = new THREE.ShaderMaterial({ uniforms: { t: { value: shot.texture } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `uniform sampler2D t;varying vec2 v;void main(){vec3 c=texture2D(t,v).rgb;float l=max(c.r,max(c.g,c.b)),k=l>0.?(1.-exp(-1.5*l))/l:0.;c=mix(c*k,1.-exp(-1.5*c),.55);gl_FragColor=vec4(pow(c,vec3(.86))+vec3(.0157,.0137,.0196),1.);}` });
      glow = new THREE.Scene(); const f = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); f.frustumCulled = false; glow.add(f); }
  }
  const TONES = [[1, .74, .45], [.95, .80, .66], [.52, .70, 1], [1, .36, .48]];
  function dress() {
    if (pts) { stage.remove(pts); pts.geometry.dispose(); pts.material.dispose(); }
    const N = W.N, g = new THREE.BufferGeometry(), c = new Float32Array(N * 3), l = new Float32Array(N * 3), k = 64000 / N;
    for (let i = 0; i < N; i++) { const t = W.kind[i], f = .75 + .5 * Math.random(), haze = i % 9 === 0, T = TONES[t]; c.set([T[0] * f, T[1] * f, T[2] * f], i * 3);
      l.set(t === 3 ? [.55, .30, W.own[i]] : haze ? [2.6, .026 * k, W.own[i]] : [.13 + .16 * Math.random() ** 3, (t === 2 ? .34 : .22) * k, W.own[i]], i * 3); }
    const p = new THREE.BufferAttribute(W.P, 3); p.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', p); g.setAttribute('tone', new THREE.BufferAttribute(c, 3)); g.setAttribute('look', new THREE.BufferAttribute(l, 3));
    pts = new THREE.Points(g, new THREE.ShaderMaterial({ ...POINT, uniforms: u, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true })); pts.frustumCulled = false; stage.add(pts);
  }
  const fit = () => { const d = W.sep(); return Math.max(120, Math.min(d, 2000) * 1.3 + 60); };
  function restart(first) { W = Galaxy.create(q, COUNT); debt = 0; said = ''; dress(); if (first) { dist = fit(); zoomK = 1; } }
  function pick(k, dials) {
    id = SCENES[k] ? k : 'milky'; q = copy(dials || SCENES[id].q); changed = !!dials; $('gscene').value = id; S.speed = SCENES[id].speed; [S.yaw, S.pitch] = SCENES[id].view; restart(true); knobs(); bar(); panel();
  }
  function knobs() {
    $('gdials').replaceChildren(...(id === 'milky' ? [] : DIALS.filter(d => !(q.axis && (d[0] === '가장 가까운 거리')))).map(([title, min, max, step, get, put, show]) => { const l = document.createElement('label'), s = document.createElement('span'), o = document.createElement('output'), i = document.createElement('input');
      s.textContent = title; Object.assign(i, { type: 'range', min, max, step, value: get(q) }); i.setAttribute('aria-label', title); const say = () => { o.textContent = show(+i.value); i.setAttribute('aria-valuetext', o.textContent); }; say();
      i.oninput = () => { put(q, +i.value); say(); changed = true; clearTimeout(wait); wait = setTimeout(() => { if (C.on) { restart(); S.playing = true; bar(); } }, 180); }; l.append(s, o, i); return l; }));
  }

  // ── 글자
  function story() {
    const d = W.sep(), s = SCENES[id], first = W.events[0];
    if (W.merged) return '두 은하의 중심이 하나로 합쳐졌어요. 나선팔은 사라지고 별들이 둥글게 퍼진 큰 은하가 됩니다. 꼬리로 나온 별들은 아주 천천히 다시 떨어지거나 멀리 흩어져요.';
    if (!first) return changed ? '바꾼 값으로 다시 시작했어요. 두 은하가 서로 다가가는 중입니다.' : s.text;
    if (W.age - first.t < 400) return `${ly(first.r)} 거리로 스쳐 지나갔어요. 별과 별 사이는 아주 넓어서 별끼리는 거의 부딪히지 않지만, 상대의 중력이 별들을 길게 끌어냅니다.`;
    if (d > 260 && W.speed() > 120) return '너무 빨라서 서로를 붙잡지 못했어요. 두 은하는 이대로 멀어집니다.';
    return W.passes > 1 ? '중심끼리 다시 스쳤어요. 암흑물질을 헤치고 가며 속도를 잃어서 점점 가까워집니다.' : '한 번 스친 두 은하가 속도를 잃었어요. 충분히 느려지면 서로의 중력에 끌려 다시 돌아옵니다.';
  }
  function live() {
    $('rate').textContent = SPEEDS[pace()][1];
    $('age').textContent = when(W.age) + ' 뒤'; const s = story(); if (s !== said) { $('text').textContent = said = s; }
    const v = W.speed(), rows = [['두 중심 사이', W.merged ? '합쳐짐' : ly(W.sep())], ['서로의 속도', W.merged ? '-' : `초속 ${Math.round(v)}km`], ...(W.events[0] ? [['처음 스친 때', when(W.events[0].t) + ' 뒤']] : []), ...(W.merged ? [['합쳐진 때', when(W.merged) + ' 뒤']] : []), ['그린 별', `${COUNT.toLocaleString('ko-KR')}개`]];
    const key = rows.join(); if (key !== live.key) { live.key = key; $('info').replaceChildren(...rows.flatMap(([k, v]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; return [a, b]; })); }
  }
  function render() { $('name').textContent = SCENES[id].name; $('text').textContent = said = story(); live.key = ''; live(); $('gtint').setAttribute('aria-pressed', tint); }

  // ── 매 프레임
  const pace = () => id === 'milky' && W.sep() < 190 && !W.merged ? Math.min(S.speed, 2) : S.speed; // 먼 길은 빨리, 만나는 순간은 천천히
  const HOP = 1.5; let cost = 0;
  function step(dt) {
    if (S.playing) {
      const rate = SPEEDS[pace()][0];
      debt = Math.min(debt + rate * dt, HOP * Math.max(4, Math.min(12, 16 / Math.max(.5, cost)))); const t = performance.now(); let n = 0;
      while (debt >= HOP) { W.step(HOP); debt -= HOP; n++; } if (n) cost += ((performance.now() - t) / n - cost) * .1;
      W.place(); pts.geometry.attributes.position.needsUpdate = true;
    }
    if (!calm || !S.playing) dist += (fit() - dist) * (1 - Math.exp(-dt * 1.4)); else dist = fit();
    draw();
  }
  function draw() {
    const [w, h] = size(), D = dist * zoomK * (w < h ? 1.25 : 1), c = Math.cos(S.pitch); mid = W.mid(); cam.position.set(D * c * Math.cos(S.yaw), D * Math.sin(S.pitch), -D * c * Math.sin(S.yaw)); if (pts) pts.position.set(-mid[0], -mid[1], -mid[2]);
    cam.near = .5; cam.far = 1e6; cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.layers.set(0);
    const pr = gl.getPixelRatio(); u.pxf.value = h * pr / 2 / Math.tan(cam.fov * Math.PI / 360); u.low.value = 1.25 * Math.max(1, pr); u.mixer.value = tint ? 1 : 0;
    if (shot) { const x = Math.round(w * pr), y = Math.round(h * pr); if (shot.width !== x || shot.height !== y) shot.setSize(x, y); gl.setRenderTarget(shot); gl.setClearColor(0, 0); gl.clear(); gl.render(stage, cam); gl.setRenderTarget(null); gl.setClearColor('#060507'); gl.render(glow, cam); }
    else gl.render(stage, cam);
    const names = SCENES[id].names, v = new THREE.Vector3(), at = W.g.map(o => { v.set(o.p[0] - mid[0], o.p[1] - mid[1], o.p[2] - mid[2]).project(cam); return [(v.x + 1) * w / 2, (1 - v.y) * h / 2, v.z]; }), wide = Math.hypot(at[0][0] - at[1][0], at[0][1] - at[1][1]);
    tags.forEach((e, i) => { const [x, y, z] = at[i], ok = !!names && !W.merged && wide > 90 && z < 1 && y > roof() && y < floor() - 50; e.hidden = !ok; if (ok) { e.textContent = names[i]; const r = W.g[i].rd * 3 * h / 2 / Math.tan(cam.fov * Math.PI / 360) / D; e.style.transform = `translate(${x.toFixed(1)}px,${(y + r + 6).toFixed(1)}px) translateX(-50%)`; } });
  }

  $('gscene').replaceChildren(...Object.entries(SCENES).map(([k, s]) => new Option(s.name, k)));
  $('gscene').onchange = e => { S.playing = true; pick(e.target.value); e.target.blur(); };
  $('gagain').onclick = () => { S.playing = true; restart(true); bar(); panel(); };
  $('gtint').onclick = () => { tint = !tint; $('gtint').setAttribute('aria-pressed', tint); };
  const C = { on: false, SPEEDS, step, live, render, pick,
    zoom(f) { zoomK = Math.min(8, Math.max(.12, zoomK * f)); },
    enter(saved) { C.on = true; set(); tint = !!saved?.tint; S.playing = true; pick(saved?.id || 'milky', saved?.q); if (saved?.speed != null) S.speed = saved.speed; },
    leave() { C.on = false; clearTimeout(wait); said = ''; tags.forEach(e => { e.hidden = true; }); if (pts) { stage.remove(pts); pts.geometry.dispose(); pts.material.dispose(); pts = null; } W = null; },
    save: () => C.on ? { id, q: changed ? q : null, tint, speed: S.speed } : null, get world() { return W; } };
  return C;
};
