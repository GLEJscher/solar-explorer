// 2-4) 은하 충돌 계산: 은하 중심 둘은 서로 끌어당기고, 별은 두 은하의 중력(별+암흑물질)을 받아 움직입니다.
// 단위: kpc(약 3,262광년), 백만 년, 태양 질량의 1조 배(M)
const Galaxy = (() => {
  const G = 4.4985, KMS = 977.8, TAU = Math.PI * 2;        // KMS: kpc/백만 년 → km/s
  const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
  // 질량 m인 은하: 암흑물질 헤일로와 별. 무거울수록 큽니다 (에른퀴스트 분포, 안쪽 질량 = m r²/(r+a)²)
  const model = m => { const s = m ** .4; return { m, halo: .94 * m, ha: 30 * s, star: .06 * m, sa: 1.6 * s, rd: 3.5 * s, max: 21 * s }; };
  const pull = (g, r) => G * (g.halo / (r + g.ha) ** 2 + g.star / (r + g.sa) ** 2), spin = (g, r) => Math.sqrt(pull(g, r) * r);
  const core = (g, r) => G * g.m / (r + g.ha) ** 2;
  const dens = (g, r) => g.halo * g.ha / (TAU * (r + 6) * (r + g.ha) ** 3);
  const erf = x => { const t = 1 / (1 + .47047 * x); return 1 - t * (.3480242 - .0958798 * t + .7478556 * t * t) * Math.exp(-x * x); };
  const DRAG = .8, NEAR = 170;                            // 마찰의 세기(쿨롱 로그), 별이 따로 움직이기 시작하는 거리

  // 원반의 축: tilt 0이면 도는 방향이 궤도와 같고, 180이면 반대입니다
  function axes(tilt, turn) { const i = tilt * Math.PI / 180, w = turn * Math.PI / 180, n = [Math.sin(i) * Math.cos(w), Math.cos(i), Math.sin(i) * Math.sin(w)], u = [-Math.sin(w), 0, Math.cos(w)]; return { u, v: [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], n }; }

  // q: { m: [A, B], d0, rp(가장 가까운 거리), e(빠르기), tilt: [A, B], turn: [A, B], arms, 또는 vr·vt(km/s) }
  function create(q, count, rnd = Math.random) {
    const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(TAU * rnd()), g = q.m.map(m => { const o = model(m), k = q.wide || 1; o.rd *= k; o.max *= k; o.halo *= q.light || 1; o.m = o.halo + o.star; return o; }), M = g[0].m + g[1].m;
    const fall = r => Math.sqrt(2 * G * g.reduce((t, o) => t + o.halo / (r + o.ha) + o.star / (r + o.sa), 0)) * (q.e ?? 1), d0 = q.d0, v0 = fall(d0), vt = q.vt != null ? q.vt / KMS : Math.min(v0, q.rp * fall(q.rp) / d0), vr = q.vr != null ? q.vr / KMS : Math.sqrt(v0 * v0 - vt * vt);
    // 궤도면은 xz. 위(y)에서 볼 때 각운동량이 +y. axis면 원반의 축 방향으로 떨어집니다
    const rel = q.axis ? [vt ? 0 : 0, d0, 0] : [d0, 0, 0], vel = q.axis ? [vt, -vr, 0] : [-vr, 0, -vt];
    g.forEach((o, i) => { const k = i ? g[0].m / M : -g[1].m / M; o.p = rel.map(x => x * k); o.v = vel.map(x => x * k); o.ax = axes(q.tilt[i], q.turn[i]); o.phase = 0; o.free = false; });
    const split = Math.round(count * Math.min(.72, Math.max(.28, (g[0].m / M) ** .8 / ((g[0].m / M) ** .8 + (g[1].m / M) ** .8)))), N = count;
    const P = new Float32Array(N * 3), V = new Float32Array(N * 3), L = new Float32Array(N * 6), kind = new Uint8Array(N), own = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      const w = i < split ? 0 : 1, o = g[w], t = rnd(), ax = o.ax; own[i] = w; let a, b, c, va, vb, vc;
      if (t < .14) { // 가운데 팽대부: 제각각 기운 원궤도
        kind[i] = 0; let r; do r = o.sa * .45 / (1 / Math.sqrt(rnd()) - 1 + 1e-6); while (r > o.rd * (.5 + 1.8 * rnd())); const z = 2 * rnd() - 1, h = TAU * rnd(), s = Math.sqrt(1 - z * z), d = [s * Math.cos(h), s * Math.sin(h), z], x = [gauss(), gauss(), gauss()], k = x[0] * d[0] + x[1] * d[1] + x[2] * d[2], y = x.map((e, j) => e - k * d[j]), l = len(...y), q = spin(o, r) / l;
        [a, b, c] = d.map(e => e * r); [va, vb, vc] = y.map(e => e * q);
      } else { // 원반: 바깥으로 갈수록 성기고, 절반쯤은 나선팔에 모여 있습니다
        let r; do r = -o.rd * Math.log(rnd() * rnd() + 1e-12); while (r > o.max || r < .3); const arm = rnd() < .62 && r > o.rd * .5, n = q.arms?.[w] ?? 2;
        let h = TAU * rnd(); if (arm) h = Math.log(r / o.rd) / Math.tan(.27) * -1 + TAU * Math.floor(rnd() * n) / n + gauss() * (.17 + .25 * o.rd / (r + o.rd));
        const s = spin(o, r), f = .05 * s; kind[i] = arm ? (rnd() < .035 ? 3 : 2) : 1;
        a = r * Math.cos(h); b = r * Math.sin(h); c = gauss() * .16 * (arm ? .6 : 1.3); va = -s * Math.sin(h) + gauss() * f; vb = s * Math.cos(h) + gauss() * f; vc = gauss() * f * .5;
      }
      L.set([a, b, c, va, vb, vc], i * 6);
    }
    const W = { g, P, V, L, kind, own, N, age: 0, min: d0, passes: 0, merged: 0, events: [] };
    const range = w => w ? [split, N] : [0, split];
    function carry(w, release) { // 멀리 있을 때: 나선팔이 풀리지 않도록 원반을 통째로 돌립니다
      const o = g[w], { u, v, n } = o.ax, c = Math.cos(o.phase), s = Math.sin(o.phase), [from, to] = range(w);
      for (let i = from; i < to; i++) { const k = i * 6, a = L[k] * c - L[k + 1] * s, b = L[k] * s + L[k + 1] * c, z = L[k + 2]; for (let j = 0; j < 3; j++) P[i * 3 + j] = o.p[j] + u[j] * a + v[j] * b + n[j] * z;
        if (release) { const va = L[k + 3] * c - L[k + 4] * s, vb = L[k + 3] * s + L[k + 4] * c, vz = L[k + 5]; for (let j = 0; j < 3; j++) V[i * 3 + j] = o.v[j] + u[j] * va + v[j] * vb + n[j] * vz; } }
      if (release) o.free = true;
    }
    // 은하 중심의 가속: 상대 은하의 중력(그 자리의 별과 똑같이 받아야 원반이 한쪽으로 쏠리지 않습니다)과, 암흑물질을 헤치고 가며 받는 마찰
    function accel() {
      const [A, B] = g, d = [0, 1, 2].map(i => B.p[i] - A.p[i]), r = len(...d) + 1e-3, u = [0, 1, 2].map(i => B.v[i] - A.v[i]), s = len(...u) + 1e-6, e = Math.sqrt(r * r + 9), fa = pull(B, e) / e, fb = -pull(A, e) / e;
      const R = Math.max(r, 20), X = s / Math.sqrt(core(A, R) * R + core(B, R) * R), k = 4 * Math.PI * G * G * DRAG / s ** 3 * Math.max(0, erf(X) - 1.1284 * X * Math.exp(-X * X));
      const mu = A.m * B.m / M, drag = Math.min(mu * .0035, k * .5 * (A.m * A.m * dens(B, r) + B.m * B.m * dens(A, r)));
      A.w = u.map(x => x * drag / A.m); B.w = u.map(x => -x * drag / B.m); A.a = d.map((x, i) => x * fa + A.w[i]); B.a = d.map((x, i) => x * fb + B.w[i]);
      W.base = d.map((x, i) => (A.a[i] * A.m + B.a[i] * B.m) / M); for (const o of g) o.a = o.a.map((x, i) => x - W.base[i]); return r; // 전체의 무게중심을 화면 가운데에 둡니다
    }
    function kick(h) { for (const o of g) for (let j = 0; j < 3; j++) o.v[j] += o.a[j] * h; }
    function push(h) { // 별들의 가속
      const [A, B] = g, [ax, ay, az] = A.p, [bx, by, bz] = B.p, k1 = G * A.halo * h, k2 = G * A.star * h, k3 = G * B.halo * h, k4 = G * B.star * h, a1 = A.ha, a2 = A.sa, a3 = B.ha, a4 = B.sa;
      const from = A.free ? 0 : split, to = B.free ? N : split, [wx, wy, wz] = A.w, [zx, zy, zz] = B.w, ca = (A.max * 1.5) ** 4, cb = (B.max * 1.5) ** 4, [mx, my, mz] = W.base.map(x => x * h);
      for (let n = from, i = from * 3; n < to; n++, i += 3) {
        let x = ax - P[i], y = ay - P[i + 1], z = az - P[i + 2], rr = x * x + y * y + z * z, r = Math.sqrt(rr) + 1e-3, p = r + a1, q = r + a2, f = (k1 / (p * p) + k2 / (q * q)) / r;
        const ra = rr; let vx = x * f, vy = y * f, vz = z * f; x = bx - P[i]; y = by - P[i + 1]; z = bz - P[i + 2]; rr = x * x + y * y + z * z; r = Math.sqrt(rr) + 1e-3; p = r + a3; q = r + a4; f = (k3 / (p * p) + k4 / (q * q)) / r;
        vx += x * f; vy += y * f; vz += z * f; // 마찰은 은하에 묶인 별도 함께 받습니다
        if (own[n]) { f = h * cb / (cb + rr * rr); vx += zx * f; vy += zy * f; vz += zz * f; } else { f = h * ca / (ca + ra * ra); vx += wx * f; vy += wy * f; vz += wz * f; }
        V[i] += vx - mx; V[i + 1] += vy - my; V[i + 2] += vz - mz;
      }
    }
    W.mid = () => [0, 1, 2].map(i => (g[0].p[i] * g[0].m + g[1].p[i] * g[1].m) / M);
    W.sep = () => len(...[0, 1, 2].map(i => g[1].p[i] - g[0].p[i])); W.speed = () => len(...[0, 1, 2].map(i => g[1].v[i] - g[0].v[i])) * KMS;
    let prev = d0, going = -1, still = 0; accel();
    W.step = h => { // 도약 적분(KDK)
      const near = W.sep() < NEAR; g.forEach((o, w) => { if (near && !o.free) carry(w, true); });
      push(h / 2); kick(h / 2); for (const o of g) { for (let j = 0; j < 3; j++) o.p[j] += o.v[j] * h; if (!o.free) o.phase += spin(o, o.rd * 2.2) / (o.rd * 2.2) * h; }
      const from = g[0].free ? 0 : split * 3, to = g[1].free ? N * 3 : split * 3; for (let i = from; i < to; i++) P[i] += V[i] * h;
      if (W.merged) { const m = W.mid(), k = Math.exp(-h / 40); for (const o of g) for (let j = 0; j < 3; j++) { o.p[j] = m[j] + (o.p[j] - m[j]) * k; o.v[j] *= k; } } // 합쳐진 중심은 가라앉습니다
      const r = accel(); kick(h / 2); push(h / 2); W.age += h; W.min = Math.min(W.min, r);
      if (going < 0 && r > prev && !W.merged) { going = 1; W.passes++; W.events.push({ t: W.age, r: prev }); } else if (going > 0 && r < prev) going = -1; prev = r;
      still = r < 4 ? still + h : 0; if (!W.merged && still > 120) W.merged = W.age - still;
    };
    W.place = () => g.forEach((o, w) => { if (!o.free) carry(w); }); W.place();
    return W;
  }
  return { create, model, spin, KMS, LY: 3261.56 };
})();
