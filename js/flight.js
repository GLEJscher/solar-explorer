// 2-3) 우주선 비행 계산: 행성은 motion.js의 실제 위치를 따르고, 우주선은 태양과 행성의 중력을 모두 받습니다.
// 단위: AU, 일, km/s(표시할 때만). 시각은 밀리초(ms)
const Flight = (() => {
  const { G, KMS, AUKM, sub, len } = Gravity, DAY = 864e5;
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = len(a) || 1; return a.map(x => x / l); };
  const body = id => BODIES.find(b => b.id === id), mu = id => G * (id === 'sun' ? 1 : Gravity.MASS[id] ?? body(id).m), rad = id => body(id).R / AUKM;
  const pos = (id, t) => Motion.position(body(id), t), vel = (id, t) => sub(pos(id, t + DAY / 50), pos(id, t - DAY / 50)).map(x => x * 25);
  const soi = id => body(id).el[0][0] * (mu(id) / G) ** .4;             // 행성의 중력이 태양보다 앞서는 범위
  const near = (id, t) => ({ p: pos(id, t), v: vel(id, t) });
  // 진행 방향, 바깥쪽, 북쪽
  const frame = (p, v) => { const P = unit(v), N = unit(cross(p, v)); return [P, cross(P, N), N]; };

  // 앞으로의 길. target에 가장 가까운 순간(ca)을 함께 찾습니다. skip: 중력을 빼고 계산할 행성(조준용)
  function fly(s, days, target, { skip, end } = {}) {
    const ids = ['venus', 'earth', 'mars', 'jupiter', 'saturn', ...BODIES.filter(b => b.made).map(b => b.id)]; if (target && !ids.includes(target)) ids.push(target);
    const B = ids.filter(i => i !== skip).map(id => ({ id, b: body(id), m: mu(id), R: rad(id) })), S = { m: G, R: rad('sun') };
    let t = s.t, p = [...s.p], v = [...s.v], step = 0, hit = null; const T = s.t + days * DAY, path = [{ t, p, v }], lows = [];
    const acc = (p, t) => { let r = len(p), k = -S.m / r ** 3; const a = [p[0] * k, p[1] * k, p[2] * k]; step = Math.sqrt(r ** 3 / S.m); if (r < S.R) hit = 'sun';
      for (const q of B) { const o = Motion.position(q.b, t), x = o[0] - p[0], y = o[1] - p[1], z = o[2] - p[2], d2 = x * x + y * y + z * z, d = Math.sqrt(d2), f = q.m / (d2 * d); a[0] += x * f; a[1] += y * f; a[2] += z * f; step = Math.min(step, Math.sqrt(d2 * d / q.m)); if (d < q.R) hit = q.id; }
      return a; };
    const rk = (p, v, t, h) => { const m = t + h * DAY / 2, a1 = acc(p, t), p2 = add(p, v, h / 2), v2 = add(v, a1, h / 2), a2 = acc(p2, m), p3 = add(p, v2, h / 2), v3 = add(v, a2, h / 2), a3 = acc(p3, m), p4 = add(p, v3, h), v4 = add(v, a3, h), a4 = acc(p4, t + h * DAY);
      return [p.map((x, i) => x + h / 6 * (v[i] + 2 * v2[i] + 2 * v3[i] + v4[i])), v.map((x, i) => x + h / 6 * (a1[i] + 2 * a2[i] + 2 * a3[i] + a4[i]))]; };
    const rate = (p, v, t) => { const q = near(target, t); return dot(sub(p, q.p), sub(v, q.v)); };
    let was = target ? rate(p, v, t) : 0; acc(p, t); hit = null;
    for (let n = 0; n < 12000 && t < T - 1; n++) {
      const h = Math.min(.04 * step, (T - t) / DAY, 12), [p1, v1] = rk(p, v, t, h), dead = hit; let t1 = t + h * DAY;
      if (target && !skip) { const now = rate(p1, v1, t1);
        if (was < 0 && now >= 0 || dead === target) { let a = 0, b = h; for (let i = 0; i < 26; i++) { const m = (a + b) / 2, [x, y] = rk(p, v, t, m); rate(x, y, t + m * DAY) < 0 ? a = m : b = m; }
          const [x, y] = rk(p, v, t, b), tc = t + b * DAY, q = near(target, tc); lows.push({ t: tc, p: x, v: y, d: len(sub(x, q.p)), dv: len(sub(y, q.v)) }); }
        was = now; }
      hit = null; p = p1; v = v1; t = t1; acc(p, t); hit = null; path.push({ t, p, v });
      if (dead) { return { path, lows, crash: { id: dead, t }, ca: pick(lows, target) }; }
    }
    return { path, lows, crash: null, ca: pick(lows, target) };
  }
  const pick = (lows, target) => target ? lows.find(x => x.d < soi(target)) || lows.reduce((a, b) => !a || b.d < a.d ? b : a, null) : null;
  // 저장한 길에서 시각 t의 상태 (에르미트 보간)
  function at(path, t) {
    let a = 0, b = path.length - 1; if (t <= path[0].t) return path[0]; if (t >= path[b].t) return path[b];
    while (b - a > 1) { const m = a + b >> 1; path[m].t <= t ? a = m : b = m; }
    const A = path[a], B = path[b], h = (B.t - A.t) / DAY, u = (t - A.t) / (B.t - A.t), u2 = u * u, u3 = u2 * u;
    return { t, p: A.p.map((x, i) => (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * A.v[i] + (3 * u2 - 2 * u3) * B.p[i] + (u3 - u2) * h * B.v[i]),
      v: A.p.map((x, i) => (6 * u2 - 6 * u) / h * (x - B.p[i]) + (3 * u2 - 4 * u + 1) * A.v[i] + (3 * u2 - 2 * u) * B.v[i]) };
  }

  // 연료(km/s): 지구 300km 궤도에서 떠날 때, 행성에서 타원 궤도로 들어갈 때
  const leave = w => { const r = rad('earth') + 300 / AUKM, m = mu('earth'); return (Math.sqrt((w / KMS) ** 2 + 2 * m / r) - Math.sqrt(m / r)) * KMS; };
  const top = (id, rp) => Math.max(rp, .08 * soi(id));
  const enter = (id, rp, v) => { const m = mu(id), ra = top(id, rp); return Math.max(0, v - Math.sqrt(2 * m / rp - 2 * m / (rp + ra))) * KMS; }; // v: 가장 가까운 순간의 속도(AU/일)
  const enterFrom = (id, w) => { const rp = rad(id) * 1.15; return enter(id, rp, Math.sqrt((w / KMS) ** 2 + 2 * mu(id) / rp)); };

  // 출발: 지구 중력권 끝에서 고른 방향으로. 고른 속도는 지구를 완전히 벗어난 뒤 남는 속도(km/s)
  const DEG = Math.PI / 180;
  function launch({ t, speed, side, up }) {
    const e = near('earth', t), [P, R, N] = frame(e.p, e.v), c = Math.cos(up * DEG), r = soi('earth');
    const d = [0, 1, 2].map(i => c * (Math.cos(side * DEG) * P[i] + Math.sin(side * DEG) * R[i]) + Math.sin(up * DEG) * N[i]);
    return { t, p: add(e.p, d, r), v: add(e.v, d, Math.sqrt((speed / KMS) ** 2 + 2 * mu('earth') / r)) };
  }
  const aimOf = (t, w) => { const e = near('earth', t), [P, R, N] = frame(e.p, e.v), l = len(w); return { t, speed: l * KMS, side: Math.atan2(dot(w, R), dot(w, P)) / DEG, up: Math.asin(dot(w, N) / l) / DEG }; };
  const burn = (s, [f, r, n]) => { const [P, R, N] = frame(s.p, s.v); return { t: s.t, p: s.p, v: s.v.map((x, i) => x + (P[i] * f + R[i] * r + N[i] * n) / KMS) }; };

  // 람베르트 문제: 두 점을 정해진 시간에 잇는 궤도 (보편 변수, 이분법)
  function lambert(r1, r2, dt) {
    const a = len(r1), b = len(r2), c = dot(r1, r2) / a / b; let th = Math.acos(Math.max(-1, Math.min(1, c))); if (cross(r1, r2)[2] < 0) th = 2 * Math.PI - th;
    const A = Math.sin(th) * Math.sqrt(a * b / (1 - Math.cos(th))), k = Math.sqrt(G);
    const C = z => Math.abs(z) < 1e-6 ? .5 : z > 0 ? (1 - Math.cos(Math.sqrt(z))) / z : (Math.cosh(Math.sqrt(-z)) - 1) / -z, S = z => { if (Math.abs(z) < 1e-6) return 1 / 6; const q = Math.sqrt(Math.abs(z)); return z > 0 ? (q - Math.sin(q)) / q ** 3 : (Math.sinh(q) - q) / q ** 3; };
    const y = z => a + b + A * (z * S(z) - 1) / Math.sqrt(C(z)); let lo = -60, hi = 4 * Math.PI ** 2 - 1e-6;
    for (let i = 0; i < 48; i++) { const z = (lo + hi) / 2, q = y(z); if (q < 0 || (q / C(z)) ** 1.5 * S(z) + A * Math.sqrt(q) < k * dt) lo = z; else hi = z; }
    const q = y(hi), f = 1 - q / a, g = A * Math.sqrt(q / G), h = 1 - q / b; return { v1: r2.map((x, i) => (x - f * r1[i]) / g), v2: r2.map((x, i) => (h * x - r1[i]) / g) };
  }
  const hohmann = id => 365.25 * .5 * ((1 + body(id).el[0][0]) / 2) ** 1.5;
  // 연료가 가장 적게 드는 출발일과 도착일 찾기
  function window(id, from, range, flyby) {
    const H = hohmann(id), cost = (a, d) => { const t = from + a * DAY, q = t + d * DAY, l = lambert(pos('earth', t), pos(id, q), d), w = len(sub(l.v1, vel('earth', t))) * KMS, x = len(sub(l.v2, vel(id, q))) * KMS; return { c: leave(w) + (flyby ? 0 : enterFrom(id, x)), w, x, a, d, v: sub(l.v1, vel('earth', t)) }; };
    let best = null; const look = (a, d) => { if (a < 0 || a > range || d < H * .35) return; const r = cost(a, d); if (r.c === r.c && (!best || r.c < best.c)) best = r; };
    for (let a = 0; a <= range; a += 10) for (let u = .5; u <= 1.7; u += .06) look(a, H * u);
    for (const s of [4, 1.5, .5]) { const { a, d } = best; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) look(a + i * s, d + j * s * 1.5); }
    return best;
  }
  // 행성 곁을 지나는 쌍곡선: 가장 가까운 거리(rp)와 빗나감 벡터(B)
  function hyper(id, c) { const q = near(id, c.t), r = sub(c.p, q.p), v = sub(c.v, q.v), m = mu(id), H = cross(r, v), h = len(H), ev = cross(v, H).map((x, i) => x / m - r[i] / len(r)), e = len(ev);
    const P = unit(ev), Q = cross(unit(H), P), w = Math.sqrt(Math.max(1e-12, dot(v, v) - 2 * m / len(r))), k = Math.sqrt(Math.max(0, e * e - 1)); return { rp: h * h / m / (1 + e), B: P.map((x, i) => h / w * (k * x - Q[i]) / e) }; }
  // 조준: make(u)가 만든 출발 상태가 도착 순간 행성 옆 알맞은 거리를 지나도록 u를 고칩니다
  function aim(make, u, id, tEnd, rp, gain) {
    const days = s => (tEnd - s.t) / DAY, target = near(id, tEnd); let B = [0, 0, 0], arrive = null;
    const run = u => { const s = make(u), r = fly(s, days(s), id, { skip: id }); return r.crash ? null : r.path.at(-1); };
    const solve = (u, B) => { for (let n = 0; n < 9; n++) { const o = run(u); if (!o) return null; arrive = o; const e = sub(sub(o.p, target.p), B); if (len(e) < 2e-9) return u; const h = 2e-6, J = [0, 1, 2].map(i => { const w = [...u]; w[i] += h; const q = run(w); return q && sub(q.p, o.p).map(x => x / h); }); if (J.some(x => !x)) return null;
      const D = dot(J[0], cross(J[1], J[2])); if (Math.abs(D) < 1e-12) return null; const s = [dot(e, cross(J[1], J[2])), dot(e, cross(J[2], J[0])), dot(e, cross(J[0], J[1]))].map(x => x / D), l = len(s), c = l > .004 ? .004 / l : 1; u = u.map((x, i) => x - s[i] * c); } return len(sub(sub(arrive.p, target.p), B)) < 1e-6 ? u : null; };
    u = solve(u, B); if (!u) return null; const w = sub(arrive.v, target.v), W = len(w), side = unit(cross(w, cross(target.p, target.v))); let best = null;
    for (const q of gain ? [1, -1] : [1]) { const goal = side.map(x => x * q * rp * Math.sqrt(1 + 2 * mu(id) / (rp * W * W))); let off = goal, z = u;
      for (let i = 0; i < 8; i++) { z = solve(z, off); if (!z) break; const s = make(z), r = fly(s, days(s) + (gain ? 90 : 12), id); if (!r.ca || r.ca.d > soi(id) * 1.5) break;
        const h = hyper(id, r.ca), miss = Math.abs(h.rp - rp), e = r.path.at(-1), E = dot(e.v, e.v) / 2 - G / len(e.p);
        if (!r.crash && (!best || (gain && best.q !== q ? E > best.E : miss < best.miss))) best = { u: z, E, miss, d: h.rp, q }; if (miss < rp * .02) break; off = add(off, sub(goal, h.B)); } }
    return best;
  }
  return { fly, at, launch, aimOf, burn, lambert, window, aim, leave, enter, top, soi, near, pos, vel, frame, hohmann, mu, rad, DAY, add, dot };
})();
