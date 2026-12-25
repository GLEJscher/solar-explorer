// 2-2) 중력 계산: 모든 천체가 서로를 끌어당깁니다. 화면과 무관한 순수 계산입니다.
// 단위: 질량 = 태양 질량, 거리 = AU, 시간 = 일
const Gravity = (() => {
  const G = 2.959122083e-4, KMS = 1731.4568; // 1 AU/일 = 1731km/s
  const MASS = { sun: 1, mercury: 1.6601e-7, venus: 2.4478e-6, earth: 3.0035e-6, moon: 3.694e-8, mars: 3.2272e-7, jupiter: 9.5479e-4, saturn: 2.8589e-4, uranus: 4.3662e-5, neptune: 5.1514e-5 };
  const AUKM = 149597870.7;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]);

  // 지금 시각의 실제 위치와 속도로 태양계를 만듭니다
  function solar(ms) {
    const h = 0.25, D = 864e5, find = id => BODIES.find(b => b.id === id);
    const state = f => { const p = f(ms), a = f(ms - h * D), b = f(ms + h * D); return { p, v: b.map((x, i) => (x - a[i]) / (2 * h)) }; };
    const list = BODIES.filter(b => b.el).map(b => ({ id: b.id, m: MASS[b.id], r: b.R / AUKM, ...state(t => Motion.position(b, t)) }));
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

  class World {
    constructor(bodies) { this.b = bodies.map(b => ({ ...b, p: [...b.p], v: [...b.v] })); this.acc = null; }
    get(id) { return this.b.find(b => b.id === id); }
    touch() { this.acc = null; }              // 천체를 바꾼 뒤에는 가속도를 다시 계산
    forces() {
      const b = this.b, n = b.length, a = this.acc = b.map(() => [0, 0, 0]); let tight = Infinity; this.hit = null;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const A = b[i], B = b[j], x = B.p[0] - A.p[0], y = B.p[1] - A.p[1], z = B.p[2] - A.p[2], d2 = x * x + y * y + z * z, d = Math.sqrt(d2);
        if (d < A.r + B.r) { this.hit = [A, B]; }
        const k = G / Math.max(d2 * d, 1e-24), q = 1 / (k * (A.m + B.m) + 1e-300);
        if (q < tight) tight = q;
        a[i][0] += k * B.m * x; a[i][1] += k * B.m * y; a[i][2] += k * B.m * z;
        a[j][0] -= k * A.m * x; a[j][1] -= k * A.m * y; a[j][2] -= k * A.m * z;
      }
      this.safe = 0.03 * Math.sqrt(tight);    // 가장 가까이 묶인 쌍의 주기에 맞춘 안전한 시간 간격
    }
    merge() {                                 // 충돌: 운동량을 지키며 무거운 쪽으로 합침
      const [A, B] = this.hit, [w, l] = A.m >= B.m ? [A, B] : [B, A], m = w.m + l.m;
      w.p = w.p.map((x, i) => (x * w.m + l.p[i] * l.m) / m); w.v = w.v.map((x, i) => (x * w.m + l.v[i] * l.m) / m);
      if (w.kind !== 'hole') w.r = Math.cbrt(w.r ** 3 + (l.kind === 'hole' ? 0 : l.r ** 3)); else w.r *= m / w.m;
      w.m = m; this.b.splice(this.b.indexOf(l), 1); this.acc = null; return [w, l];
    }
    // days만큼 진행하고 실제로 진행한 날수를 돌려줍니다 (시간이 모자라면 덜 나갈 수 있음)
    advance(days, { onStep, onMerge, steps = 20000, budget = Infinity } = {}) {
      let done = 0; const t0 = performance.now();
      if (this.b.length < 1) return days;
      for (let s = 0; s < steps && done < days; s++) {
        if (!this.acc) this.forces();
        while (this.hit) { const e = this.merge(); onMerge?.(...e); this.forces(); }
        const h = Math.min(days - done, Math.max(this.safe, 1e-6)), b = this.b;
        for (let i = 0; i < b.length; i++) for (let k = 0; k < 3; k++) { b[i].v[k] += this.acc[i][k] * h / 2; b[i].p[k] += b[i].v[k] * h; }
        this.forces();
        for (let i = 0; i < b.length; i++) for (let k = 0; k < 3; k++) b[i].v[k] += this.acc[i][k] * h / 2;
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
  return { G, KMS, AUKM, MASS, World, solar, sub, len };
})();
