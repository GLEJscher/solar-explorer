// 3-2) 화면과 조작: Motion이 준 위치를 화면 크기로 바꿔 그립니다.
{
const $ = id => document.getElementById(id), byId = Object.fromEntries(BODIES.map(b => [b.id, b]));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
const V3 = THREE.Vector3, TAU = Math.PI * 2;
const wrap = a => a - TAU * Math.round(a / TAU);

// ── 크기 규칙: 지구 반지름 = 1. blend 0은 보기 좋은 크기, 1은 실제 비율
const AU = 149597870.7 / 6371;
let blend = 0;
const mixLog = (a, b) => Math.exp(lerp(Math.log(a), Math.log(b), blend));
const radius = b => mixLog(b.id === 'sun' ? 6 : Math.sqrt(b.R / 6371), b.R / 6371);
const reach = r => mixLog(r < .3 ? 9.6 + 12.06 * r : 23 * r ** 0.46, AU * r);           // 태양까지 거리(AU) → 화면 거리
const moonReach = r => mixLog(2.7 * r / 0.00257, AU * r);
const toView = (p, k) => new V3(p[0] * k, p[2] * k, -p[1] * k); // 황도 좌표 → three.js 좌표
const size = id => id === 'all' ? reach(30) : radius(byId[id]);

// ── 상태
const LAB_SPEEDS = [[.1, '10배 느리게'], [1, '실시간'], [3600, '1초에 1시간'], [86400, '1초에 하루'], [604800, '1초에 1주'], [2592000, '1초에 한 달'], [7889400, '1초에 석 달'], [31557600, '1초에 1년'], [315576000, '1초에 10년']];
const DEEP_SPEEDS = [[1, '실시간'], [60, '1초에 1분'], [3600, '1초에 1시간'], [86400, '1초에 하루'], [604800, '1초에 1주'], [2592000, '1초에 한 달'], [31557600, '1초에 1년'], [315576000, '1초에 10년']];
const speeds = () => night.on ? night.SPEEDS : cosmos.on ? cosmos.SPEEDS : lab.on ? LAB_SPEEDS : trip.on && trip.deep ? DEEP_SPEEDS : SPEEDS;
const SPEEDS = [[1, '실시간'], [3600, '1초에 1시간'], [86400, '1초에 하루'], [604800, '1초에 1주'], [2592000, '1초에 한 달'], [31557600, '1초에 1년']];
const MIN = Date.UTC(1000, 0, 1), MAX = Date.UTC(3000, 0, 1);
const S = Object.assign({ t: Date.now(), playing: !calm, back: false, speed: 3, real: false, focus: 'all', k: 1.75, yaw: -1.2, pitch: 0.62, open: false, lab: null, trip: null, gal: null, sky: null, made: null, found: false, visited: false }, window.claude?.hot?.data);
window.claude?.hot?.snapshot?.(() => ({ ...S, made: maker.save(), sky: night.on ? { ...night.save(), stay } : null, gal: cosmos.on ? { ...cosmos.save(), stay } : null, trip: trip.on ? { ...trip.save(), stay } : null, lab: lab.save(keep) }));
blend = S.real ? 1 : 0;
let moonT = S.t;

let gl;
try { gl = new THREE.WebGLRenderer({ canvas: $('sky'), antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' }); }
catch (e) { $('wait').textContent = '이 브라우저에서는 3D(WebGL)를 켤 수 없어요. 그래픽 가속을 켜거나 다른 브라우저로 열어 주세요.'; throw e; }
gl.setClearColor('#060507');
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .1, 1e7);

// ── 별: 장식용으로 뿌리되 은하수의 기울기는 실제 방향을 따릅니다
const rnd = (s => () => (s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0, ((s ^ s >>> 14) >>> 0) / 4294967296))(7);
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(TAU * rnd());
function stars(n, band, px, lo, hi) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), v = new V3(), c = new THREE.Color();
  const pole = toView([-0.868, 0, 0.497], 1), core = toView([-0.056, -0.994, -0.096], 1), side = new V3().crossVectors(pole, core).normalize();
  core.crossVectors(side, pole).normalize();
  for (let i = 0; i < n; i++) {
    if (band) { const a = rnd() < .45 ? gauss() * .6 : rnd() * TAU, h = gauss() * (.09 + .07 * Math.exp(-(wrap(a) ** 2) * 3));
      v.copy(core).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)).addScaledVector(pole, h).normalize(); }
    else v.set(gauss(), gauss(), gauss()).normalize();
    v.toArray(pos, i * 3);
    const m = lerp(lo, hi, rnd() ** 4), w = rnd();
    c.set(w < .25 ? '#ffd2ae' : w < .5 ? '#c4d6ff' : '#fff6ec').multiplyScalar(m).toArray(col, i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: px, sizeAttenuation: false, vertexColors: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  p.frustumCulled = false; p.renderOrder = -9; scene.add(p); return p;
}
const dpr = Math.min(devicePixelRatio || 1, 2);
const sky = [stars(16000, true, 1.3 * dpr, .10, .42), stars(4200, false, 1.4 * dpr, .16, .8), stars(170, false, 2.6 * dpr, .5, 1)];

// ── 천체
const ball = new THREE.SphereGeometry(1, 96, 64), EPS = 23.43928 * Math.PI / 180, N = 320;
const nodes = [], node = {};
function makeLine(n) {
    const b = n.b;
    const g = new THREE.BufferGeometry(), col = new Float32Array((N + 1) * 3), c = new THREE.Color(b.color);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i <= N; i++) { const u = i / N, s = ease(u), f = .16 + .84 * (1 - s) ** 2.2; col.set([c.r * f, c.g * f, c.b * f], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    n.line = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    n.line.frustumCulled = false; n.line.layers.set(1); scene.add(n.line);
}
function aim(n) { // 자전축 방향
  const b = n.b; let up = b.up && toView(b.up, 1);
  if (b.pole) { const [ra, de] = b.pole.map(d => d * Math.PI / 180), x = Math.cos(de) * Math.cos(ra), y = Math.cos(de) * Math.sin(ra), z = Math.sin(de);
    up = toView([x, y * Math.cos(EPS) + z * Math.sin(EPS), -y * Math.sin(EPS) + z * Math.cos(EPS)], 1); }
  if (!up) return;
  const X = new V3(1, 0, 0).addScaledVector(up, -up.x); if (X.lengthSq() < 1e-6) X.set(0, 0, 1).addScaledVector(up, -up.z); X.normalize();
  n.axis.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, up, new V3().crossVectors(X, up)));
}
function addNode(b) {
  const n = { b, pos: new V3(), au: [0, 0, 0], ang: 0, axis: new THREE.Quaternion(), parts: [] };
  aim(n);
  n.mesh = new THREE.Mesh(ball, Surfaces.body(b)); scene.add(n.mesh); if (b.kind === 'ship') n.mesh.layers.set(1); // 위치 표시일 뿐이라 블랙홀이 휘지 않습니다
  if (b.air) { n.air = new THREE.Mesh(ball, Surfaces.air(b)); scene.add(n.air); }
  if (b.rings || b.look) { n.ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.3, 180, 1), Surfaces.rings()); scene.add(n.ring); }
  if (b.id === 'sun' || b.kind === 'star' || b.kind === 'neutron') { n.glow = new THREE.Sprite(b.kind ? Surfaces.soft(b.color) : Surfaces.glow()); scene.add(n.glow); }
  if (b.el) makeLine(n);
  n.tag = document.createElement('button'); n.tag.className = 'tag'; n.tag.textContent = b.name; n.tag.tabIndex = -1; n.tag.style.setProperty('--c', b.color);
  n.tag.onclick = () => go(b.id); $('tags').append(n.tag);
  byId[b.id] = b; node[b.id] = n; nodes.push(n); return n;
}
function dropNode(id) {
  const n = node[id]; if (!n) return;
  for (const o of [n.mesh, n.air, n.ring, n.glow, n.line]) if (o) { scene.remove(o); o.material.dispose(); if (o === n.line || o === n.ring) o.geometry.dispose(); }
  n.tag.remove(); nodes.splice(nodes.indexOf(n), 1); delete node[id];
}
const place = id => id === 'all' ? (lab.on ? lab.anchor() : node.sun.pos) : node[id].pos;

const maker = makeMaker({ S, $, node, byId, addNode, dropNode, aim, go: id => go(id), list: () => list(), panel: () => panel(), more: () => more(), lab: () => mode(true),
  calmDown(b) { while (S.speed > 1 && b.el && 36525 * 360 / b.el[3][1] * 86400 / SPEEDS[S.speed][0] < 12) S.speed--; bar(); } }); // 한 바퀴가 너무 빨리 지나가지 않게
BODIES.forEach(addNode); addNode(DARK);
if (S.focus !== 'all' && !byId[S.focus] && !S.lab && !S.trip) S.focus = 'all';

// ── 이동
let flight = null, morph = null;
let deep = false; // 해왕성 너머까지 보이게 축소했는지
function go(id, k) {
  if (cosmos.on || night.on) return;
  if (id === 'dark' && !S.found) { secret.find(); lab.toast('숨은 블랙홀을 찾았어요!'); list(); bar(); }
  if (lab.on || trip.on) k ??= clamp(S.k * size(S.focus) / size(id), 1e-8, 1e16); // 실험 중에는 보던 배율을 유지합니다
  if (trip.on && id === 'all' && k * size(id) < 400) k = trip.wide();
  k ??= id === 'dark' ? (S.visited ? 9 : 160) : id === 'all' ? (W < H ? 2.5 : 1.75) : id === 'sun' ? 5 : id === 'saturn' || byId[id].look?.ring ? 7.5 : 4.6;
  const changed = id !== S.focus;
  const from = { pos: center.clone(), dist: S.k * size(S.focus), yaw: S.yaw, pitch: S.pitch };
  S.focus = id; S.k = k;
  let yaw = S.yaw, pitch = lab.on || trip.on ? S.pitch : id === 'all' ? .62 : id === 'saturn' || byId[id].look?.ring ? .3 : .16;
  if (!lab.on && !trip.on && id !== 'all' && id !== 'sun') yaw = lonOf(id) + Math.PI + .7; // 햇빛 받는 쪽에서 보기
  yaw = from.yaw + wrap(yaw - from.yaw);
  if (calm) { S.yaw = yaw; S.pitch = pitch; flight = null; }
  else flight = { from, yaw, pitch, t: 0 };
  if (changed) { panel(); bar(); }
  nav();
}
const lonOf = id => { const p = node[id === 'moon' ? 'earth' : id].au; return Math.atan2(p[1], p[0]); };
const center = new V3(); let lastLon = null, lastId = null;

// ── 매 프레임
function step(dt) {
  if (cosmos.on) return cosmos.step(dt); if (night.on) return night.step(dt);
  const rate = S.playing && !lab.aiming ? speeds()[S.speed][0] * (S.back && !lab.on && !trip.on ? -1 : 1) : 0;
  if (lab.on) lab.tick(rate * dt / 86400, dt); else if (trip.on) trip.advance(rate * dt * 1000, dt); else S.t += rate * dt * 1000;
  if (!lab.on) if (S.t <= MIN || S.t >= MAX) { S.t = clamp(S.t, MIN, MAX); if (S.playing) { S.playing = false; bar(); } }
  if (morph) { morph.t = Math.min(1, morph.t + dt / 2.6); blend = lerp(morph.a, morph.b, ease(morph.t)); if (morph.t === 1) morph = null; }
  // 너무 빠르면 깜빡이므로 달의 공전과 자전은 보이는 속도를 제한합니다
  moonT = Math.abs(rate) <= 2592000 / 4 ? S.t : moonT + Math.sign(rate) * 648000e3 * dt;

  if (lab.on) for (const n of nodes) {
    const w = lab.world.get(n.b.id); n.w = w; n.au = w.p; n.pos.copy(toView(w.p, AU));
    if (n.b.parent) { const e = lab.world.get('earth'); if (e) n.ang = Math.atan2(w.p[1] - e.p[1], w.p[0] - e.p[0]) + Math.PI; }
    else n.ang += Math.sign(n.b.spin || 1) * Math.min(.5, TAU / (Math.abs(n.b.spin || 1) * 86400) * rate) * dt;
  }
  else for (const n of nodes) {
    const b = n.b;
    if (b.kind === 'ship') { n.au = trip.at(); n.r = Math.hypot(...n.au); n.pos.copy(toView(n.au, AU)); continue; }
    if (b.el) { n.au = Motion.position(b, S.t); n.r = Math.hypot(...n.au); n.pos.copy(toView(n.au, reach(n.r) / n.r)); }
    if (b.parent) { const m = Motion.moon(moonT), r = Math.hypot(...m), d = moonReach(r); n.au = node.earth.au.map((v, i) => v + m[i]); n.r = Math.hypot(...n.au); n.off = Math.atan2(m[1], m[0]);
      n.pos.copy(node.earth.pos).add(toView(m, d / r)); n.ang = n.off + Math.PI; }
    else { const w = TAU / (b.spin * 86400) * rate; n.ang = Math.abs(w) < .5 ? Motion.spin(b, S.t) : n.ang + Math.sign(w) * .5 * dt; }
  }

  // 카메라: 초점을 원점에 두어 실제 비율에서도 떨림이 없습니다
  if (!lab.on && !trip.on && lastId === S.focus && S.focus !== 'all' && S.focus !== 'sun') { const d = wrap(lonOf(S.focus) - lastLon), c = clamp(d, -.6 * dt, .6 * dt); S.yaw += c; if (flight) { flight.yaw += c; } }
  lastId = S.focus; lastLon = lab.on || trip.on || S.focus === 'all' || S.focus === 'sun' ? 0 : lonOf(S.focus);
  const target = place(S.focus); let dist = S.k * size(S.focus);
  center.copy(target);
  if (flight) {
    const f = flight, t = f.t = Math.min(1, f.t + dt / 2.8), gap = f.from.pos.distanceTo(target);
    const a = Math.log(f.from.dist), z = Math.log(dist), top = Math.max(a, z, Math.log(gap * .7 + 1e-9));
    dist = Math.exp(t < .5 ? lerp(a, top, ease(t * 2)) : lerp(top, z, ease(t * 2 - 1)));
    center.lerpVectors(f.from.pos, target, ease(clamp((t - .15) / .6, 0, 1)));
    S.yaw = lerp(f.from.yaw, f.yaw, ease(t)); // 태양을 뚫고 지나가지 않게 멀리 갈 때는 위로 넘어갑니다
    S.pitch = Math.min(1.5, lerp(f.from.pitch, f.pitch, ease(t)) + .75 * Math.sin(Math.PI * t) ** 2 * clamp(gap / dist, 0, 1));
    if (t === 1) flight = null;
  }
  const was = deep; deep = !lab.on && (S.focus === 'dark' || (!trip.on || S.found) && dist > reach(30) * 4); if (was !== deep) bar();
  const cp = Math.cos(S.pitch);
  cam.position.set(dist * cp * Math.cos(S.yaw), dist * Math.sin(S.pitch), -dist * cp * Math.sin(S.yaw));
  cam.near = dist * .002; cam.far = reach(30) * lerp(24, 160, blend); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  for (const p of sky) { p.position.copy(cam.position); p.scale.setScalar(dist); }

  const q = new THREE.Quaternion(), Y = new V3(0, 1, 0), inv = new THREE.Quaternion(), sun = new V3(), eye = new V3();
  const pxf = H / 2 / Math.tan(cam.fov * Math.PI / 360);
  for (const n of nodes) {
    let R = radius(n.b), dim = 1; const m = n.mesh; n.at = n.pos.clone().sub(center); const far = cam.position.distanceTo(n.at);
    if (lab.on) R = Math.max(n.w.r * AU, lab.icon(n.w) * far / pxf); // 멀리서도 보이게 최소 크기를 줍니다
    if (trip.on && !n.b.dark) R = Math.max(R, (n.b.id === 'ship' ? 3 : lab.icon(n.b)) * far / pxf);
    if (n.b.dark) n.w = { r: R / 2.598 / AU, m: n.b.m, gas: 0 };
    if (n.b.kind === 'hole') { R = Math.max(2.598 * n.w.r * AU, (n.b.dark ? (S.found ? 6 : 9) : lab.icon(n.w)) * far / pxf); m.visible = false; } // 그림자 크기. 실제 그리기는 blackhole.js
    n.R = R;
    if (n.b.id === 'moon') m.visible = !lab.on && !trip.on || !node.earth || S.focus === 'moon' || n.pos.distanceTo(node.earth.pos) / far * pxf > 9;
    m.position.copy(n.at); m.quaternion.copy(n.axis).multiply(q.setFromAxisAngle(Y, n.ang)); m.scale.set(R, R * (n.b.flat || 1), R);
    sun.copy(n.pos).negate(); if (lab.on) { const s = lab.light(n.w); if (s) sun.copy(toView(Gravity.sub(s.p, n.w.p), 1)); else { sun.copy(cam.position); dim = .3; } }
    if (sun.lengthSq() < 1e-24) sun.set(1, 0, 0); sun.normalize(); eye.copy(cam.position).sub(n.at).divideScalar(R);
    const feed = (mesh, rot) => { inv.copy(rot).invert(); const u = mesh.material.uniforms; u.sunL.value.copy(sun).applyQuaternion(inv); u.camL.value.copy(eye).applyQuaternion(inv); u.time.value = calm ? 0 : clock; u.dim.value = dim; u.fine.value = clamp(R / far * pxf / 40, 0, 1); };
    feed(m, m.quaternion);
    if (n.air) { n.air.position.copy(n.at); n.air.scale.setScalar(R * n.b.air[1]); feed(n.air, n.air.quaternion); if (n.b.look) n.air.visible = n.b.look.air > .02; }
    if (n.ring) { n.ring.position.copy(n.at); n.ring.scale.setScalar(R); n.ring.quaternion.copy(n.axis).multiply(q.setFromAxisAngle(new V3(1, 0, 0), -Math.PI / 2)); feed(n.ring, n.axis); if (n.b.look) n.ring.visible = n.b.look.ring; }
    if (n.glow) { n.glow.position.copy(n.at); n.glow.material.opacity = clamp(cam.position.distanceTo(n.at) / R / 3 - .5, 0, 1); n.glow.scale.setScalar(Math.max(R * 8.6, far * .045)); }
    if (lab.on) { lab.trail(n, center); n.line.visible = n.b.id !== 'moon'; n.line.material.opacity = S.focus === n.b.id ? clamp((dist / (n.w.r * AU) - 6) / 40, .1, .9) : .9; }
    else if (n.line) {
      n.line.visible = !n.b.dark || S.found; if (!n.line.visible) continue;
      const arr = n.line.geometry.attributes.position, o = arr.array, p = n.pos;
      Motion.orbit(n.b, S.t, N, (i, a) => { const r = Math.hypot(a[0], a[1], a[2]), k = reach(r) / r; o[i * 3] = a[0] * k - p.x; o[i * 3 + 1] = a[2] * k - p.y; o[i * 3 + 2] = -a[1] * k - p.z; });
      arr.needsUpdate = true; n.line.position.copy(n.at);
      const close = S.focus === n.b.id || (S.focus === 'moon' && n.b.id === 'earth');
      n.line.material.opacity = close ? clamp((dist / R - 6) / 40, n.b.dark ? 0 : .12, .8) : .8;
    }
  }
  if (lab.on) lab.draw(center); if (trip.on) trip.draw(center);
  cam.layers.set(0); gl.render(scene, cam);
  secret.draw(deep && !trip.on && S.focus !== 'dark', node.sun ? node.sun.at : center);
  if (lab.on || deep) lens.draw(nodes, clock);
  // 궤도선은 실제 빛이 아니므로 휘지 않게 마지막에 덧그립니다
  gl.autoClear = false; cam.layers.set(1); gl.render(scene, cam); gl.autoClear = true;
  tags();
}

// ── 이름표: 겹치면 중요한 것만 남깁니다
const v = new V3(), ORDER = ['sun', 'earth', 'jupiter', 'saturn', 'mars', 'venus', 'neptune', 'uranus', 'mercury', 'moon', 'dark'];
let W = innerWidth, H = innerHeight, floor = H, roof = 50;
function tags() {
  const used = [], f = H / 2 / Math.tan(cam.fov * Math.PI / 360);
  const rank = n => n.b.id === S.focus ? -1e9 : lab.on ? -n.w.m : ORDER.indexOf(n.b.id);
  const list = [...nodes].sort((a, b) => rank(a) - rank(b));
  for (const n of list) {
    const d = cam.position.distanceTo(n.at); v.copy(n.at).project(cam);
    const x = n.sx = (v.x + 1) * W / 2, y = n.sy = (1 - v.y) * H / 2; n.px = n.R / d * f;
    let ok = v.z < 1 && x > -20 && x < W + 20 && y > roof && y < floor - 24 && n.px < 60 && (!n.b.dark || S.found || deep);
    if (n.b.id === 'moon' && node.earth && Math.hypot(x - node.earth.sx, y - node.earth.sy) < 26 && S.focus !== 'moon') ok = false;
    if (ok) for (const o of nodes) if (o !== n && cam.position.distanceTo(o.at) < d) { // 다른 천체 뒤에 가렸는지
      const dir = n.at.clone().sub(cam.position).normalize(), to = o.at.clone().sub(cam.position), t = to.dot(dir);
      if (t > 0 && to.addScaledVector(dir, -t).length() < o.R) { ok = false; break; } }
    n.seen = ok; if (n.b.dark && !S.found) ok = false;
    const w = n.b.name.length * 15 + 12, top = y + Math.max(n.px, 3) + 3;
    if (ok && used.some(u => Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - top) < 22)) ok = false;
    if (ok) used.push([x, top, w]);
    n.tag.style.display = ok ? '' : 'none';
    if (ok) { n.tag.style.transform = `translate(${x.toFixed(1)}px,${top.toFixed(1)}px) translateX(-50%)`; n.tag.classList.toggle('dot', n.px < 1.6); n.tag.style.setProperty('--up', (top - y).toFixed(1) + 'px'); }
  }
}

// ── 화면 글자
const km = n => Math.round(n).toLocaleString('ko-KR');
function panel() {
  $('obs').hidden = !night.on; if (night.on) { $('card').hidden = $('text').hidden = false; $('act').hidden = $('form').hidden = $('fly').hidden = $('gal').hidden = true; night.render(); layout(); return; }
  $('gal').hidden = !cosmos.on; if (cosmos.on) { $('card').hidden = $('text').hidden = false; $('act').hidden = $('form').hidden = $('fly').hidden = $('seek').hidden = true; cosmos.render(); layout(); return; }
  $('fly').hidden = !trip.on; $('seek').hidden = lab.on || !(trip.on ? trip.here() : S.focus === 'dark' && !S.visited); $('seek').textContent = trip.on ? '블랙홀 코앞에서 보기' : '우주선 보내기';
  if (trip.on) { $('card').hidden = $('text').hidden = false; $('act').hidden = $('form').hidden = true; trip.render(); layout(); return; }
  const b = byId[S.focus], box = $('info'); $('card').hidden = !b; layout();
  $('act').hidden = !lab.on; $('text').hidden = lab.on; $('form').hidden = lab.on || !b?.made;
  if (!b) return;
  $('name').textContent = b.name;
  if (lab.on) { lab.panel(b); layout(); return; }
  $('text').textContent = b.text; if (b.made) maker.fill(b);
  const rows = [...(b.dark ? (S.visited ? [['지금 보는 곳의 시계', '', 'slow']] : []) : [['지름', km(b.R * 2) + 'km']]), ...(b.id === 'sun' ? [] : [['태양까지', '', 'far'], ['빛이 오는 시간', '', 'light']]), ...Object.entries(b.facts)];
  if (b.g) rows.push(['60kg인 사람은', b.id === 'earth' ? '60kg' : `${Math.round(60 * b.g)}kg처럼 느껴요`]);
  box.replaceChildren(...rows.flatMap(([k, val, id]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = k; d.textContent = val; if (id) d.id = id; return [t, d]; }));
  live();
}
function live() {
  if (cosmos.on) return cosmos.live(); if (night.on) return night.live();
  if (lab.on) return lab.live(); if (trip.on && trip.playable()) trip.render();
  const n = node[S.focus];
  if (n?.r && $('far')) { const m = n.r * 8.316746; $('far').textContent = `${Math.round(n.r * 14959.78707).toLocaleString('ko-KR')}만 km`;
    if (n.b.dark) $('far').textContent = `${Math.round(n.r * 1.4959787).toLocaleString('ko-KR')}억 km`; if ($('slow')) $('slow').textContent = secret.minute(cam.position.length() / radius(DARK) * 2.598);
    $('light').textContent = m < 60 ? `${Math.floor(m)}분 ${Math.floor(m % 1 * 60)}초` : `${Math.floor(m / 60)}시간 ${Math.floor(m % 60)}분`; }
  const d = new Date(S.t), p = (x, l = 2) => String(x).padStart(l, '0'), day = `${p(d.getFullYear(), 4)}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  if (document.activeElement !== $('date') && $('date').value !== day) $('date').value = day;
  $('hour').textContent = S.speed < 2 || !S.playing ? `${p(d.getHours())}:${p(d.getMinutes())}` : '';
}
function bar() {
  $('play').textContent = S.playing ? '멈춤' : '재생'; $('back').setAttribute('aria-pressed', S.back);
  S.speed = clamp(S.speed, 0, speeds().length - 1); $('speed').max = speeds().length - 1; $('speed').value = S.speed; $('rate').textContent = speeds()[S.speed][1] + (S.back && !lab.on ? ' 거꾸로' : ''); $('speed').setAttribute('aria-valuetext', $('rate').textContent);
  $('nice').setAttribute('aria-pressed', !S.real); $('real').setAttribute('aria-pressed', S.real); 
  $('hint').hidden = !S.real && !lab.on && !trip.on && !deep; $('clue').hidden = !deep || S.found || trip.on; if (trip.on) $('hint').textContent = '흰 선은 앞으로 갈 길이에요. 비행 중에 눈금을 움직이면 시간이 멈추고, 분사하면 다시 날아갑니다.'; else if (deep) $('hint').textContent = S.focus === 'dark' ? (S.visited ? '가까이 확대할수록 별빛이 크게 휘고, 그곳의 시간은 느리게 흘러요.' : '너무 멀어서 자세히 볼 수 없어요. 우주선을 보내면 가까이에서 볼 수 있습니다.') : S.found ? '파란 선은 실제로 발견된 먼 얼음 천체들의 궤도예요. 숨은 블랙홀은 상상으로 넣은 천체이고, 잘 보이게 크게 키워 그렸습니다.' : '파란 선은 실제로 발견된 먼 얼음 천체들의 궤도예요. 모두 한쪽으로 길게 쏠려 있죠? 반대편 어둠 속에서 별빛이 둥글게 휘는 곳을 찾아 눌러 보세요.'; else if (!lab.on) $('hint').textContent = '크기와 거리 모두 실제 비율이에요. 행성이 점보다 작아 이름표로 위치를 표시합니다.';
  $('voyage').setAttribute('aria-pressed', trip.on); $('play').disabled = trip.on && !trip.playable(); $('date').disabled = trip.on; $('tour').setAttribute('aria-pressed', !lab.on && !trip.on); $('test').setAttribute('aria-pressed', lab.on);
  $('new').hidden = $('size').hidden = $('back').hidden = $('now').hidden = lab.on || trip.on; $('date').hidden = $('hour').hidden = lab.on; $('lab').hidden = $('age').hidden = !lab.on;
  $('cosmos').setAttribute('aria-pressed', cosmos.on); $('nav').hidden = $('tags').hidden = cosmos.on; if (cosmos.on) { $('tour').setAttribute('aria-pressed', false); $('new').hidden = $('size').hidden = $('back').hidden = $('now').hidden = $('date').hidden = $('hour').hidden = $('lab').hidden = $('clue').hidden = true; $('age').hidden = $('hint').hidden = false; $('hint').textContent = '빛점은 별 하나가 아니라 수많은 별의 무리예요. 끌어서 돌리고 확대해 보세요.'; }
  $('night').setAttribute('aria-pressed', night.on); if (night.on) { $('nav').hidden = $('tags').hidden = $('new').hidden = $('size').hidden = $('lab').hidden = $('clue').hidden = $('age').hidden = true; $('back').hidden = $('now').hidden = $('date').hidden = $('hour').hidden = $('hint').hidden = false; $('play').disabled = $('date').disabled = false; $('tour').setAttribute('aria-pressed', false); $('hint').textContent = '끌어서 둘러보고 별이나 행성을 눌러 보세요. 행성을 고르고 계속 확대하면 망원경처럼 모습이 보여요.'; }
}
let IDS;
function list() { IDS = ['all', ...nodes.filter(n => !n.b.dark || S.found).map(n => n.b.id)]; $('nav').replaceChildren(...IDS.map(id => { const e = document.createElement('button'), i = document.createElement('i'), b = byId[id]; e.dataset.id = id; i.className = b?.look?.ring ? 'saturn' : id; if (b) i.style.setProperty('--c', b.color); e.append(i, b ? b.name : '전체'); e.onclick = () => go(id); return e; })); nav(); }
function nav() { for (const e of $('nav').children) { const on = e.dataset.id === S.focus; e.setAttribute('aria-pressed', on); if (on) $('nav').scrollTo({ left: e.offsetLeft - $('nav').clientWidth / 2 + e.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' }); } }

// ── 조작
$('play').onclick = () => { if (trip.on && !trip.playable()) return; S.playing = !S.playing; bar(); };
$('back').onclick = () => { S.back = !S.back; S.playing = true; bar(); };
$('speed').oninput = e => { S.speed = +e.target.value; S.playing = !trip.on || trip.playable(); bar(); };
$('now').onclick = () => { S.t = moonT = Date.now(); live(); };
$('date').onchange = e => { const [, y, m, d] = (e.target.value.match(/^\s*(\d{3,4})\D+(\d{1,2})\D+(\d{1,2})\D*$/) || []).map(Number); e.target.blur();
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return live(); if (night.on) return night.date(y, m, d); const x = new Date(S.t); x.setFullYear(y, m - 1, d); S.t = moonT = clamp(+x, MIN, MAX); live(); };
const scale = real => { if (S.real === real) return; S.real = real; if (calm) blend = +real; else morph = { a: blend, b: +real, t: 0 }; bar(); };
$('nice').onclick = () => scale(false); $('real').onclick = () => scale(true);
$('more').onclick = () => { S.open = !S.open; more(); };
function more() { $('card').classList.toggle('open', S.open); $('more').textContent = S.open ? '접기' : '자세히'; $('more').setAttribute('aria-expanded', S.open); layout(); }

const zoom = f => { if (night.on) return night.zoom(f); if (cosmos.on) return cosmos.zoom(f); if (flight) return; S.k = clamp(S.k * f, lab.on && lab.closest() ? lab.closest() / size(S.focus) : S.focus === 'all' ? (lab.on || trip.on ? 1e-8 : .12) : S.focus === 'dark' && !S.visited && !trip.on ? 60 : 1.35, reach(30) * lerp(11, 60, blend) / size(S.focus)); };
const turn = (dx, dy) => { if (night.on) return night.turn(dx, dy); const c = flight || S; c.yaw -= dx * .0055; c.pitch = clamp(c.pitch + dy * .0055, -1.5, 1.5); };
const el = $('sky'), ptr = new Map(); let moved = 0, pinch = 0;
el.oncontextmenu = e => e.preventDefault();
el.onpointerdown = e => { if (lab.tool && e.button === 0 && !ptr.size) lab.down(e.clientX, e.clientY); else lab.cancel(); el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; else moved = 99; pinch = 0; };
el.onpointermove = e => {
  const p = ptr.get(e.pointerId); if (lab.aiming) return lab.move(e.clientX, e.clientY); if (!p) { el.style.cursor = lab.tool ? 'crosshair' : pick(e.clientX, e.clientY) ? 'pointer' : 'grab'; return; }
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 5) turn(dx, dy); }
  else { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; }
};
el.onpointerup = e => { ptr.delete(e.pointerId); pinch = 0; if (lab.aiming) return lab.up(); if (night.on) { if (moved <= 5) night.pick(e.clientX, e.clientY, true); return; } if (moved <= 5 && !lab.tool) { const n = pick(e.clientX, e.clientY); if (n) go(n.b.id); } };
el.onpointercancel = e => { lab.cancel(); ptr.delete(e.pointerId); pinch = 0; };
el.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * .0012)); }, { passive: false });
function pick(x, y) { if (cosmos.on) return null; if (night.on) return night.pick(x, y); let best = null, bd = 1e9; for (const n of nodes) if (n.seen || n.px >= 60) { const d = Math.hypot(x - n.sx, y - n.sy) - Math.max(n.px, n.b.dark && !S.found ? 44 : 14); if (d < 0 && d < bd) { bd = d; best = n; } } return best; }
$('music').onclick = () => { const on = Music.set(!Music.on); $('music').setAttribute('aria-pressed', on); $('volume').hidden = !on; };
$('volume').value = Music.vol * 100; $('volume').oninput = e => { Music.volume(e.target.value / 100); e.target.setAttribute('aria-valuetext', `${e.target.value}%`); };
$('in').onclick = () => zoom(.7); $('out').onclick = () => zoom(1.43);
addEventListener('keydown', e => {
  if (e.target.matches('input,select') || e.ctrlKey || e.metaKey || e.altKey) return;
  const i = IDS.indexOf(S.focus), k = e.key;
  if (k === ' ' && e.target.tagName !== 'BUTTON') $('play').click(); else if (k === 'ArrowRight') go(IDS[(i + 1) % IDS.length]); else if (k === 'ArrowLeft') go(IDS[(i + IDS.length - 1) % IDS.length]);
  else if (k === '+' || k === '=') zoom(.8); else if (k === '-') zoom(1.25); else if (e.code === 'KeyM') $('music').click(); else if (k === 'Escape') { if (night.on) night.clear(); else if (lab.tool) lab.pick(null); else go('all'); } else return;
  e.preventDefault();
});

// 정보창과 조작부가 가리지 않는 빈 곳의 가운데에 천체를 둡니다
let sharp = 1, heavy = 0; // 느린 기기에서는 해상도를 단계적으로 낮춥니다
function layout() {
  W = innerWidth; H = innerHeight; gl.setPixelRatio(dpr * sharp); gl.setSize(W, H, false); cam.aspect = W / H;
  const foot = $('foot').getBoundingClientRect(); document.documentElement.style.setProperty('--foot', H - foot.top + 'px');
  const c = $('card').getBoundingClientRect(), wide = W > 860, on = !$('card').hidden;
  const right = on && wide ? W - c.left : 0, bottom = on && !wide ? H - c.top : H - foot.top, top = $('head').getBoundingClientRect().bottom;
  floor = H - bottom; roof = top - 14;
  cam.fov = clamp(42 * Math.max(1, .95 * H / (W - right)), 42, 74);
  cam.setViewOffset(W, H, right / 2, (bottom - top) / 2, W, H);
}
const ro = new ResizeObserver(layout); ro.observe(document.body); ro.observe($('foot')); ro.observe($('card'));

// ── 탐험과 중력 실험을 오갑니다
let keep = null;
const lens = makeLens({ gl, cam, sky, S, calm });
const lab = makeLab({ S, $, node, nodes, byId, scene, cam, toView, AU, N, V3, clamp, ease, addNode, dropNode, makeLine, go, bar, panel, list, center, size: () => [W, H], sizeOf: size, calm,
  tilt(p) { if (S.pitch >= p) return; if (calm) S.pitch = p; else flight = { from: { pos: place(S.focus).clone(), dist: S.k * size(S.focus), yaw: S.yaw, pitch: S.pitch }, yaw: S.yaw, pitch: p, t: 0 }; },
  view(k, pitch) { flight = null; S.focus = 'all'; S.k = k * (W < H ? 1.5 : 1); if (pitch) S.pitch = pitch; } });
let stay = null;
function voyage(on, saved) {
  if (on) { space(false); starry(false); } if (on === trip.on) return; if (on) mode(false);
  flight = morph = null;
  if (on) { stay = saved?.stay || { t: S.t, k: S.k, focus: S.focus, speed: S.speed, pitch: S.pitch, playing: S.playing, back: S.back }; S.back = false; blend = 1; trip.enter(saved); }
  else { trip.leave(); Object.assign(S, stay); stay = null; blend = S.real ? 1 : 0; moonT = S.t; $('text').textContent = ''; }
  bar(); list(); panel(); live();
}
function space(on, saved) { // 은하 충돌
  if (on === cosmos.on) return; if (on) { starry(false); voyage(false); mode(false); }
  flight = morph = null;
  if (on) { stay = saved?.stay || { k: S.k, focus: S.focus, speed: S.speed, yaw: S.yaw, pitch: S.pitch, playing: S.playing, back: S.back }; S.back = false; cosmos.enter(saved); }
  else { cosmos.leave(); Object.assign(S, stay); stay = null; blend = S.real ? 1 : 0; $('text').textContent = ''; }
  bar(); list(); panel(); live();
}
function starry(on, saved) { // 지구의 밤하늘. 여기서 고른 날짜는 돌아가도 그대로입니다
  if (on === night.on) return; if (on) { space(false); voyage(false); mode(false); }
  flight = morph = null;
  if (on) { stay = saved?.stay || { k: S.k, focus: S.focus, speed: S.speed, yaw: S.yaw, pitch: S.pitch, playing: S.playing, back: S.back }; night.enter(saved); }
  else { night.leave(); Object.assign(S, stay); stay = null; blend = S.real ? 1 : 0; moonT = S.t; $('text').textContent = ''; }
  bar(); list(); panel(); live();
}
function mode(on, saved) {
  if (on) { space(false); starry(false); voyage(false); }
  if (on === lab.on) return;
  flight = morph = null;
  if (on) { keep ??= { t: S.t, k: S.k, focus: S.focus, speed: S.speed, pitch: S.pitch }; blend = 1; lab.enter(saved); }
  else { lab.leave(); addNode(DARK); Object.assign(S, keep, { playing: S.playing }); keep = null; blend = S.real ? 1 : 0; moonT = S.t; }
  bar(); list(); panel(); live();
}
const secret = makeSecret({ S, $, scene, cam, toView, reach, size: () => [W, H], floor: () => floor, roof: () => roof });
const cosmos = makeCosmos({ S, $, gl, cam, calm, size: () => [W, H], floor: () => floor, roof: () => roof, bar, panel });
const night = makeNight({ S, $, gl, cam, calm, node, byId, ball, dpr, size: () => [W, H], floor: () => floor, roof: () => roof, bar, panel, toast: t => lab.toast(t), fly: id => { starry(false); go(id); } });
const trip = makeTrip({ S, secret, near: () => S.focus === 'dark' ? cam.position.length() / radius(DARK) * 2.598 : Infinity, rate: x => { S.speed = Math.max(0, speeds().findIndex(s => s[0] === x)); }, $, scene, cam, toView, AU, node, byId, addNode, dropNode, bar, panel, go: (id, k) => go(id, k), size: () => [W, H], floor: () => floor, toast: t => lab.toast(t),
  view(k, pitch) { flight = null; S.focus = 'all'; S.k = k * (W < H ? 1.7 : 1); S.pitch = pitch; nav(); } });
$('clue').onclick = () => go('dark'); $('seek').onclick = () => { if (night.on) return night.leaveTo(); if (trip.on) go('dark', 9); else { voyage(true); trip.choose('dark'); } };
$('voyage').onclick = () => voyage(true); $('cosmos').onclick = () => space(true); $('night').onclick = () => starry(true); $('tour').onclick = () => { starry(false); space(false); voyage(false); mode(false); }; $('test').onclick = () => mode(true);

let last = performance.now(), clock = 0, tick = 0;
function loop(now) {
  const dt = Math.min(.5, (now - last) / 1000); last = now; clock += dt; step(dt);
  heavy = document.hidden || dt > .25 || dt < .04 ? Math.max(0, heavy - dt) : heavy + dt;
  if (heavy > 1.5 && sharp > .4) { sharp *= .75; heavy = 0; layout(); }
  if (now - tick > 120) { tick = now; live(); }
  requestAnimationFrame(loop);
}
if (!window.claude?.hot?.data && W < H) S.k = 2.5;
bar(); list(); more(); panel(); if (S.lab) { const saved = S.lab; S.lab = null; keep = saved.keep; mode(true, saved); } else if (S.gal) { const saved = S.gal; S.gal = null; space(true, saved); } else if (S.sky) { const saved = S.sky; S.sky = null; starry(true, saved); } else if (S.trip) { const saved = S.trip; S.trip = null; voyage(true, saved); } step(0); $('wait').remove(); requestAnimationFrame(loop);
window.solar = { S, go, node, lab, trip, voyage, mode, space, cosmos, night, starry: starry, step, gl };
}
