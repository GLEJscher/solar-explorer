// 2-2) 중력 계산: 모든 천체가 서로를 끌어당깁니다. 화면과 무관한 순수 계산입니다.
// 단위: 질량 = 태양 질량, 거리 = AU, 시간 = 일
const Gravity = (() => {
  const G = 2.959122083e-4, KMS = 1731.4568; // 1 AU/일 = 1731km/s
  const C = 173.1446, C2 = C * C, C5 = C ** 5;   // 빛의 속도 (AU/일)
  const MASS = { sun: 1, mercury: 1.6601e-7, venus: 2.4478e-6, earth: 3.0035e-6, moon: 3.694e-8, mars: 3.2272e-7, jupiter: 9.5479e-4, saturn: 2.8589e-4, uranus: 4.3662e-5, neptune: 5.1514e-5 };
  const AUKM = 149597870.7;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]);

  // 지금 시각의 실제 위치와 속도로 태양계를 만듭니다
  function solar(ms) {
    const h = 0.01, D = 864e5, find = id => BODIES.find(b => b.id === id);
    const state = f => { const p = f(ms), a = f(ms - h * D), b = f(ms + h * D); return { p, v: b.map((x, i) => (x - a[i]) / (2 * h)) }; };
    const list = BODIES.filter(b => b.el).map(b => ({ id: b.id, m: MASS[b.id] ?? b.m, r: b.R / AUKM, ...state(t => Motion.position(b, t)) }));
    const earth = list.find(b => b.id === 'earth'), mo = state(Motion.moon), f = MASS.moon / (MASS.moon + MASS.earth);
    const moon = { id: 'moon', m: MASS.moon, r: find('moon').R / AUKM, p: earth.p.map((x, i) => x + mo.p[i] * (1 - f)), v: earth.v.map((x, i) => x + mo.v[i] * (1 - f)) };
    earth.p = earth.p.map((x, i) => x - mo.p[i] * f); earth.v = earth.v.map((x, i) => x - mo.v[i] * f);
    list.splice(3, 0, moon);
    // 전체 운동량이 0이 되도록: 태양도 행성에 끌려 조금 움직이고, 행성 속도에도 그만큼 더합니다
    const M = 1 + list.reduce((s, b) => s + b.m, 0), vs = [0, 1, 2].map(i => -list.reduce((s, b) => s + b.m * b.v[i], 0) / M);
    for (const b of list) b.v = b.v.map((x, i) => x + vs[i]);
    const sun = { id: 'sun', m: 1, r: find('sun').R / AUKM, p: [0, 0, 0], v: vs };
    return [sun, ...list];
  }

  // 질량이 바뀌면 크기도 바뀝니다: 블랙홀은 질량에 비례, 별은 대략 질량의 0.8제곱
  const RS = 2 * G / C2, RSUN = 695700 / AUKM;
  const isStar = b => b.kind === 'star' || (b.id === 'sun' && !b.kind), compact = b => b.kind === 'hole' || b.kind === 'neutron';
  function resize(b) {
    if (b.kind === 'neutron' && b.m > 2.2) Object.assign(b, { kind: 'hole', like: 'hole', color: '#ff9c66' }); // 중성자별이 버틸 수 있는 한계
    if (b.kind === 'hole') b.r = RS * b.m; else if (b.kind === 'neutron') b.r = 12 / AUKM; else if (isStar(b)) b.r = RSUN * b.m ** .8;
  }

  class World {
    constructor(bodies) { this.b = bodies.map(b => ({ ...b, p: [...b.p], v: [...b.v] })); this.acc = null; this.dust = []; }
    get(id) { return this.b.find(b => b.id === id); }
    touch() { this.acc = null; }              // 천체를 바꾼 뒤에는 가속도를 다시 계산
    prep() {                                  // 이보다 멀면 충돌을 자세히 따질 필요가 없는 거리
      const M = Math.max(...this.b.map(b => b.m)), R = Math.max(...this.b.map(b => b.r));
      for (const b of this.b) b.near = 3 * (R + b.r) + b.r * Math.cbrt(M / b.m);
    }
    // 닿거나 찢어지는 거리. 조석 파괴 거리 = 반지름 × (상대 질량 / 자기 질량)^(1/3)
    contact(A, B, d) {
      const hA = compact(A), hB = compact(B);
      if (hA && hB) return d < Math.max(A.r + B.r, 3 * RS * (A.m + B.m)) ? 'plunge' : null;   // 최내 안정 궤도: 이 안에서는 돌지 못하고 떨어집니다
      const [w, l] = hA || (!hB && A.m >= B.m) ? [A, B] : [B, A];
      return d < A.r + B.r ? 'touch' : d < l.r * Math.cbrt(w.m / l.m) ? 'torn' : null;
    }
    forces() {
      if (!this.acc) this.prep();
      const b = this.b, n = b.length, a = this.acc = b.map(() => [0, 0, 0]); let tight = Infinity; this.hit = null;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const A = b[i], B = b[j], x = B.p[0] - A.p[0], y = B.p[1] - A.p[1], z = B.p[2] - A.p[2], d2 = x * x + y * y + z * z, d = Math.sqrt(d2);
        if (d < A.near || d < B.near) { const how = this.contact(A, B, d); if (how) this.hit = [A, B, how]; }
        const vx = B.v[0] - A.v[0], vy = B.v[1] - A.v[1], vz = B.v[2] - A.v[2], v2 = vx * vx + vy * vy + vz * vz;
        const m = A.m + B.m, k = G / Math.max(d2 * d, 1e-40), q = Math.min(1 / (k * m + 1e-300), 2.8 * d2 / (v2 + 1e-300));
        if (q < tight) tight = q;
        let fx = k * x, fy = k * y, fz = k * z;               // 뉴턴 중력 (상대 질량 1당)
        const u = G * m / d;
        if (u > 5e-9 * C2) {                                  // 강한 중력: 일반상대성 보정
          const e = A.m * B.m / (m * m), nx = x / d, ny = y / d, nz = z / d, rd = vx * nx + vy * ny + vz * nz;
          // 1차 보정(근일점 이동)과 2.5차 보정(중력파로 에너지를 잃음)
          const s1 = -u / (d * C2), g = 1.6 * e * u * u / (d * C5);
          const cn = s1 * ((1 + 3 * e) * v2 - 2 * (2 + e) * u - 1.5 * e * rd * rd) + g * rd * (3 * v2 + 17 / 3 * u);
          const cv = -s1 * 2 * (2 - e) * rd - g * (v2 + 3 * u);
          fx -= (cn * nx + cv * vx) / m; fy -= (cn * ny + cv * vy) / m; fz -= (cn * nz + cv * vz) / m;
        }
        a[i][0] += B.m * fx; a[i][1] += B.m * fy; a[i][2] += B.m * fz;
        a[j][0] -= A.m * fx; a[j][1] -= A.m * fy; a[j][2] -= A.m * fz;
      }
      this.safe = 0.022 * Math.sqrt(tight);    // 가장 가까운 쌍의 움직임에 맞춘 안전한 시간 간격
    }
    merge() {                                 // 합치기: 운동량을 지킵니다. 블랙홀은 언제나 삼키는 쪽
      const [A, B, how] = this.hit, rank = b => b.kind === 'hole' ? 2 : b.kind === 'neutron' ? 1 : 0, aWins = rank(A) !== rank(B) ? rank(A) > rank(B) : A.m >= B.m, [w, l] = aWins ? [A, B] : [B, A];
      const wasted = how === 'torn' && compact(w);   // 찢어진 천체는 절반쯤만 붙잡히고 나머지는 흩어집니다
      if (wasted) { this.rt = l.r * Math.cbrt(w.m / l.m); this.shred(l); }
      const eat = wasted ? l.m / 2 : l.m, m = w.m + eat, all = w.m + l.m;
      w.p = w.p.map((x, i) => (x * w.m + l.p[i] * eat) / m); w.v = w.v.map((x, i) => (x * w.m + l.v[i] * eat) / m);
      const lost = how === 'plunge' ? .8 * (w.m * l.m) ** 2 / all ** 3 : 0; // 중력파로 사라지는 질량: 질량이 같으면 약 5%
      if (compact(w) && !compact(l)) w.gas = 1;              // 삼킨 물질은 뜨거운 원반이 됩니다
      if (!compact(w) && !isStar(w)) w.r = Math.cbrt(w.r ** 3 + l.r ** 3);
      w.m = m - lost; resize(w); this.b.splice(this.b.indexOf(l), 1); this.acc = null; return [w, l, how, lost];
    }
    // 초신성: 태양의 8배가 넘는 별은 핵이 무너지며 폭발합니다. 껍질은 빛의 1~3% 속도로 날아가 버립니다
    explode(b) {
      if (!isStar(b) || b.m < 8) return null;
      const M = b.m, r = b.r, hole = M >= 20;
      for (let i = 0; i < 480; i++) { let u; do u = [0, 1, 2].map(() => Math.random() * 2 - 1); while (len(u) > 1 || len(u) < .1); const l = len(u), s = (3000 + 7000 * Math.random() ** .5) / KMS;
        this.dust.push({ p: b.p.map((x, k) => x + u[k] / l * r * 1.1), v: b.v.map((x, k) => x + u[k] / l * s), n: 0, rt: r }); }
      this.dust.splice(0, this.dust.length - 480);
      Object.assign(b, hole ? { kind: 'hole', like: 'hole', color: '#ff9c66', m: .3 * M } : { kind: 'neutron', like: 'sun', color: '#a9c8ff', m: 1.4 });
      delete b.fuse; delete b.m0; resize(b); this.acc = null; return { lost: M - b.m, hole };
    }
    // 파편: 찢어지는 순간 각 조각은 원래 속도를 유지한 채 저마다의 궤도로 흩어집니다
    shred(l, n = 240) {
      for (let i = 0; i < n; i++) { let p; do p = [0, 1, 2].map(() => Math.random() * 2 - 1); while (len(p) > 1);
        this.dust.push({ p: l.p.map((x, k) => x + p[k] * l.r), v: [...l.v], n: 0, rt: this.rt }); }
      if (this.dust.length > 480) this.dust.splice(0, this.dust.length - 480);
    }
    drift(h) {                                // 파편은 가벼워서 끌려다니기만 합니다
      const big = this.b.filter(b => b.m > 1e-7);
      this.dust = this.dust.filter(q => {
        for (let t = 0; t < h;) {
          const s = Math.min(h - t, .04 * (q.dyn ?? 0) + 1e-9), back = h - t - s / 2;
          q.p[0] += q.v[0] * s / 2; q.p[1] += q.v[1] * s / 2; q.p[2] += q.v[2] * s / 2;
          let near = Infinity, x = 0, y = 0, z = 0;                     // 큰 천체는 이미 h만큼 나아갔으므로 그때 위치로 되돌려 씁니다
          for (const b of big) {
            const dx = b.p[0] - b.v[0] * back - q.p[0], dy = b.p[1] - b.v[1] * back - q.p[1], dz = b.p[2] - b.v[2] * back - q.p[2], d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2);
            if (compact(b)) { if (d > 2 * q.rt) q.out = true; else if (q.out && d < 1.5 * q.rt) return false; } // 되돌아온 조각은 서로 부딪혀 삼켜진 것으로 봅니다
            if (d < b.r * (b.kind === 'hole' ? 3 : 1)) return false;
            const k = G * b.m / (d2 * d); near = Math.min(near, 1 / k); x += k * dx; y += k * dy; z += k * dz;
          }
          q.dyn = Math.sqrt(near); if (++q.n > 6000) return false;
          q.v[0] += x * s; q.v[1] += y * s; q.v[2] += z * s; q.p[0] += q.v[0] * s / 2; q.p[1] += q.v[1] * s / 2; q.p[2] += q.v[2] * s / 2; t += s;
          if (h - t < 1e-14) break;
        }
        return len(q.p) < 200;
      });
    }
    // 4차 룽게-쿠타. 2차 방식은 수성의 궤도를 수치 오차만으로 100년에 16도나 돌려놓습니다
    rk4(h) {
      const b = this.b, n = b.length, p0 = b.map(x => x.p), v0 = b.map(x => x.v), dp = b.map(() => [0, 0, 0]), dv = b.map(() => [0, 0, 0]);
      let a = this.acc, v = v0;
      for (let s = 0; s < 4; s++) {
        const w = s === 0 || s === 3 ? 1 / 6 : 1 / 3, c = s < 2 ? h / 2 : h;
        for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { dp[i][k] += w * v[i][k]; dv[i][k] += w * a[i][k]; }
        if (s === 3) break;
        for (let i = 0; i < n; i++) { const vi = v[i], ai = a[i]; b[i].p = [p0[i][0] + c * vi[0], p0[i][1] + c * vi[1], p0[i][2] + c * vi[2]]; b[i].v = [v0[i][0] + c * ai[0], v0[i][1] + c * ai[1], v0[i][2] + c * ai[2]]; }
        this.forces(); a = this.acc; v = b.map(x => x.v);
      }
      for (let i = 0; i < n; i++) { b[i].p = p0[i].map((x, k) => x + h * dp[i][k]); b[i].v = v0[i].map((x, k) => x + h * dv[i][k]); }
      this.took = h; this.forces();
    }
    // days만큼 진행하고 실제로 진행한 날수를 돌려줍니다 (시간이 모자라면 덜 나갈 수 있음)
    advance(days, { onStep, onMerge, steps = 20000, budget = Infinity } = {}) {
      let done = 0; const t0 = performance.now();
      if (this.b.length < 1) return days;
      for (let s = 0; s < steps && done < days; s++) {
        if (!this.acc) this.forces();
        while (this.hit) { const e = this.merge(); onMerge?.(...e); this.forces(); }
        this.rk4(Math.min(days - done, Math.max(this.safe, 1e-13)));
        const h = this.took;
        if (this.dust.length) this.drift(h);
        done += h; if (onStep?.(done) === false) break;
        if ((s & 31) === 31 && performance.now() - t0 > budget) break;
      }
      return done;
    }
    energy() {
      let e = 0; const b = this.b;
      b.forEach((A, i) => { e += A.m * len(A.v) ** 2 / 2; for (let j = i + 1; j < b.length; j++) e -= G * A.m * b[j].m / len(sub(A.p, b[j].p)); });
      return e;
    }
    // 그 위치를 지배하는 천체: 영향권 안에 있으면 가장 작은 영향권의 주인, 아니면 가장 세게 당기는 천체
    host(p, skip, m = 0) {
      const c = this.b.filter(b => b.id !== skip && b.m > m); if (!c.length) return null;
      const big = c.reduce((a, b) => b.m > a.m ? b : a), pull = b => b.m / len(sub(b.p, p)) ** 2;
      let best = c.reduce((a, b) => pull(b) > pull(a) ? b : a), size = Infinity;
      for (const b of c) if (b !== big) { const hill = len(sub(b.p, big.p)) * Math.cbrt(b.m / (3 * big.m)); if (len(sub(b.p, p)) < hill * .6 && hill < size) { size = hill; best = b; } }
      return best;
    }
    // 주인과 그 가까이 묶인 천체들(쌍둥이 별 등)을 한 덩어리로 본 질량, 위치, 속도
    core(p, h, skip) {
      const d = len(sub(h.p, p)), c = this.b.filter(b => b === h || (b.id !== skip && len(sub(b.p, h.p)) < d * .5)), m = c.reduce((s, b) => s + b.m, 0);
      const avg = k => [0, 1, 2].map(i => c.reduce((s, b) => s + b.m * b[k][i], 0) / m);
      return { m, p: avg('p'), v: avg('v'), n: c.filter(b => b.m > m * .1).length };
    }
    // 주인을 기준으로 한 궤도
    orbit(b) {
      const h = this.host(b.p, b.id, b.m); if (!h) return null;
      const c = this.core(b.p, h, b.id), r = sub(b.p, c.p), v = sub(b.v, c.v), d = len(r), mu = G * (c.m + b.m), e = len(v) ** 2 / 2 - mu / d;
      return { host: h, pair: c.n > 1, d, speed: len(v) * KMS, bound: e < 0, a: -mu / 2 / e, period: e < 0 ? 2 * Math.PI * Math.sqrt((-mu / 2 / e) ** 3 / mu) : Infinity };
    }
    save() { return this.b.map(b => ({ ...b, p: [...b.p], v: [...b.v] })); }
  }
  return { G, C, KMS, AUKM, MASS, RS, resize, isStar, World, solar, sub, len };
})();
