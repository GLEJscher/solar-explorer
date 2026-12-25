// 2-2) 행성 생성: 질량, 거리, 물, 공기를 넣으면 크기, 기온, 물의 상태, 색을 계산합니다. 화면과는 무관합니다.
const Planet = (() => {
  const YEAR = 365.25636, EARTH = 3.0035e-6, GMe = 3.986e14, Re = 6.371e6;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const GAS = 6; // 지구 질량의 약 6배부터 수소·헬륨을 두껍게 붙잡는다고 봅니다
  // 거대 행성의 질량-반지름: 해왕성·천왕성·토성·목성의 실제 값을 잇는 곡선 (지구 = 1)
  const MR = [[6, 2.35], [15.8, 3.92], [95.16, 9.14], [317.8, 10.97], [1500, 11.6], [4200, 11.1]];
  function radius(M) {
    if (M < GAS) return M ** (1 / 3.7);             // 암석 행성 (Zeng 외 2016)
    let i = 1; while (i < MR.length - 1 && M > MR[i][0]) i++;
    const [[m0, r0], [m1, r1]] = [MR[i - 1], MR[i]];
    return Math.exp(lerp(Math.log(r0), Math.log(r1), (Math.log(M) - Math.log(m0)) / (Math.log(m1) - Math.log(m0))));
  }
  // 물이 끓는 온도(K): 클라우지우스-클라페롱 식. 0.006기압보다 낮으면 액체로 있을 수 없습니다
  const boil = P => P < .0061 ? 0 : Math.min(647, 1 / (1 / 373.15 - 8.314 * Math.log(P) / 40700));
  // 평균 기온: 받는 햇빛 = 내보내는 열. 온실 효과는 지구와 금성에 맞춘 회색 대기 근사
  function climate(p) {
    if (p.mass >= GAS) return { T: 278.5 * .66 ** .25 / Math.sqrt(p.dist), albedo: .34, bare: 0 };
    const tau = .84 * p.air ** 1.13; let T = 288, A = .3;
    for (let i = 0; i < 60; i++) {
      const wet = Math.min(1, p.water * 3), ice = 1 - sm(245, 290, T), dry = lerp(.13, .25, Math.min(1, p.air / .005));
      A = lerp(lerp(dry, .3, wet), .62, ice * wet); A = lerp(A, .76, sm(1, 1.9, Math.log10(p.air + 1e-9)));
      T = lerp(T, 278.5 * (1 - A) ** .25 / Math.sqrt(p.dist) * (1 + .75 * tau) ** .25, .4);
    }
    return { T, albedo: A };
  }

  // 셰이더와 같은 잡음. 바다가 정확히 고른 넓이만큼 덮이도록 땅 높이의 분포를 미리 잽니다
  const fr = x => x - Math.floor(x);
  const h31 = (x, y, z) => { x = fr(x * .1031); y = fr(y * .1031); z = fr(z * .1031); const d = x * (z + 31.32) + y * (y + 31.32) + z * (x + 31.32); x += d; y += d; z += d; return fr((x + y) * z); };
  function vn(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j), c = s(z - k), e = (w) => lerp(lerp(h31(i, j, w), h31(i + 1, j, w), a), lerp(h31(i, j + 1, w), h31(i + 1, j + 1, w), a), b); return lerp(e(k), e(k + 1), c); }
  function fbm(x, y, z) { let a = .5, s = 0; for (let i = 0; i < 6; i++) { s += a * vn(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 7.1; z = z * 2.03 + 7.1; a *= .5; } return s; }
  const offset = seed => [11, 29, 53].map(k => 3 + 40 * fr(Math.sin(seed * k + k) * 4375.85));
  const height = (p, o) => { const w = .7 * fbm(...p.map((x, i) => x * 2.6 + o[i])); return fbm(...p.map((x, i) => x * 1.35 + o[i] + w)); };
  let memo = {};
  function spread(seed) {
    if (memo.seed === seed) return memo.q;
    const o = offset(seed), n = 1600, q = [];
    for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; q.push(height([r * Math.cos(a), y, r * Math.sin(a)], o)); }
    q.sort((a, b) => a - b); memo = { seed, q }; return q;
  }
  const level = (seed, f) => { const q = spread(seed); return f <= 0 ? -1 : f >= 1 ? 2 : q[Math.min(q.length - 1, Math.floor(f * q.length))]; };

  // 거대 행성의 색: 온도에 따라 어떤 구름이 생기는지로 정합니다 (Sudarsky 분류를 단순화)
  function giant(T, M) {
    if (T < 95 && M < 60) return { name: '메탄이 붉은빛을 흡수해 파랗게 보여요', c: ['#3f6bcb', '#5a8be2', '#a6dbe2'], warp: .03 };
    if (T < 150) return M < 180 ? { name: '암모니아 얼음 구름이 덮여 있어요', c: ['#c4a878', '#e6d3a4', '#f3e6c2'], warp: .04 } : { name: '암모니아 구름이 줄무늬를 이뤄요', c: ['#94593a', '#d2b48e', '#f3ead8'], warp: .09 };
    if (T < 260) return { name: '물 구름이 덮여 하얗게 보여요', c: ['#b9c3cc', '#e4e8ea', '#ffffff'], warp: .08 };
    if (T < 800) return { name: '구름이 거의 없어 짙푸르게 보여요', c: ['#1d3f7a', '#2f62a8', '#5c93cf'], warp: .06 };
    if (T < 1300) return { name: '나트륨과 칼륨이 빛을 흡수해 어두워요', c: ['#2a2430', '#4a3a3c', '#6b5148'], warp: .10 };
    return { name: '암석 성분의 구름이 떠 있고 스스로 붉게 빛나요', c: ['#5a2d22', '#8d4c34', '#c98a62'], warp: .12 };
  }

  const near = (p, bodies, mass) => { let worst = null; // 서로의 궤도를 흔드는 거리: 상호 힐 반지름의 2√3배 (Gladman 1993)
    for (const b of bodies) { if (!b.el || b.id === p.id) continue; const m = b.made ? b.m : mass[b.id] || 0, a = b.el[0][0], e = b.el[1][0], hill = (a + p.dist) / 2 * Math.cbrt((m + p.mass * EARTH) / 3);
      const gap = Math.max(0, p.dist < a ? a * (1 - e) - p.dist : p.dist - a * (1 + e)) / hill; if (gap < 3.47 && (!worst || gap < worst.gap)) worst = { b, gap }; }
    return worst; };

  const num = x => x >= 100 ? Math.round(x).toLocaleString('ko-KR') : +x.toPrecision(2) + '';
  const span = d => d < 2 ? `${num(d * 24)}시간` : d < 730 ? `${num(d)}일` : `${num(d / YEAR)}년`;

  // p(고른 값) → b(다른 행성과 같은 모양의 데이터). T100은 2000년부터 지난 세기
  function apply(b, T100, bodies = [], mass = {}) {
    const p = b.made, M = p.mass, gas = M >= GAS, r = radius(M), g = M / r ** 2, { T, albedo } = climate(p);
    const was = b.el ? b.el[3][0] + b.el[3][1] * T100 : p.lon, days = YEAR * Math.sqrt(p.dist ** 3 / (1 + M * EARTH)), rate = 360 * 36525 / days;
    b.el = [[p.dist, 0], [0, 0], [p.inc, 0], [was - rate * T100, rate], [0, 0], [p.node, 0]];
    b.m = M * EARTH; b.R = 6371 * r; b.g = g;
    // 자전: 너무 빠르면 원심력으로 부서지므로 한계에서 멈춥니다
    const q = h => (2 * Math.PI / (h * 3600)) ** 2 * (r * Re) ** 3 / (M * GMe), least = p.spin * Math.sqrt(q(p.spin) / .35), hours = Math.max(p.spin, least);
    b.spin = hours / 24; b.flat = 1 - Math.min(.3, q(hours) * (gas ? .7 : .97));
    const t = p.tilt * Math.PI / 180, z = p.node * Math.PI / 180; b.up = [Math.sin(t) * Math.cos(z), Math.sin(t) * Math.sin(z), Math.cos(t)];
    // 물의 상태
    const Tb = boil(p.air), state = gas || p.water <= 0 ? 'none' : T >= Math.min(Tb || 273, 340) && T > 273 ? 'steam' : T < 250 || !Tb ? 'ice' : 'liquid';
    // 대기 유지: 탈출 속도가 기체 분자 속도의 6배를 넘어야 오래 남습니다 (질소 기준)
    const vesc = 11.186 * Math.sqrt(M / r), keeps = vesc > 6 * Math.sqrt(3 * 8.314 * T / .028) / 1000;
    const look = giant(T, M), life = p.life && state === 'liquid' && T > 263 && T < 323, c2 = Math.cos(t) ** 2;
    const haze = gas ? 0 : sm(.7, 1.7, Math.log10(p.air + 1e-9)), wetAir = state === 'steam' ? 1 : state === 'liquid' ? .75 : 0;
    b.look = { gas, seed: offset(p.seed), T, sea: state === 'none' || state === 'steam' ? -1 : level(p.seed, p.water), wet: state === 'none' || state === 'steam' ? 0 : Math.min(1, p.water * 6),
      swing: gas ? 0 : 60 / (1 + p.air / 3) * clamp((3 * c2 - 1) / 1.526, -.7, 1.3), cloud: gas ? 0 : wetAir * sm(.02, .6, p.air) * Math.min(1, .35 + p.water), haze, life, rough: 1 - sm(.003, .3, p.air), ring: p.ring,
      c: gas ? look.c : [p.hue < .5 ? '#6b4a3a' : '#57504c', p.hue < .5 ? '#c98f62' : '#a99f92', '#8a6f5c'], warp: look.warp, bands: clamp(30 / Math.sqrt(hours), 2, 11), air: gas ? 1 : sm(.0005, .3, p.air) };
    b.air = [gas ? look.c[2] : haze > .5 ? '#ffe3ae' : p.air < .05 ? '#e0b896' : '#7db8ff', gas ? 1.03 : 1.045];
    b.color = gas ? look.c[1] : T > 1200 ? '#ff8a5c' : state === 'ice' ? '#dbe8ef' : state === 'liquid' && p.water > .3 ? '#6fa8dc' : haze > .5 ? '#e8cf9a' : b.look.c[1];
    // 설명
    const C = T - 273.15, deg = `${Math.round(C).toLocaleString('ko-KR')}°C`, clash = near({ ...p, id: b.id }, bodies, mass);
    b.text = gas ? `수소와 헬륨이 두껍게 쌓인 거대 행성이에요. ${look.name}.`
      : T > 1200 ? '암석이 녹을 만큼 뜨거워 표면에 용암이 흘러요.'
      : state === 'steam' ? '너무 뜨거워 바다가 모두 증발했어요. 조금 더 멀리 옮기거나 공기를 줄여 보세요.'
      : state === 'liquid' ? (T < 273 ? '적도 근처에만 얼지 않은 바다가 남아 있어요.' : p.water > .97 ? '땅이 거의 없는 바다 행성이에요.' : '물이 액체로 흐를 수 있는 행성이에요.')
      : state === 'ice' ? (!Tb && T > 273 ? '공기가 너무 희박해 물이 얼거나 증발해 버려요.' : '물이 모두 얼어붙었어요. 조금 더 가까이 옮기거나 공기를 늘려 보세요.')
      : p.air < .003 ? '공기가 거의 없어 운석 구덩이가 그대로 남아 있어요.' : '물이 없는 메마른 행성이에요.';
    b.facts = { '1년': span(days), '하루': span(hours / 24) + (hours > p.spin * 1.001 ? ' (한계)' : ''), [gas ? '구름 위 기온' : '평균 기온']: deg, '중력': `지구의 ${num(g)}배`, '밀도': `물의 ${num(5.51 * M / r ** 3)}배`,
      ...(gas ? {} : { '대기': p.air < 1e-4 ? '없음' : keeps ? `${num(p.air)}기압` : `${num(p.air)}기압, 점점 날아감` }), '궤도': clash ? `${clash.b.name} 때문에 흔들림` : '안정적' };
    b.sum = { T, state, albedo, r, g, hours, clash: clash?.b.id, keeps, gas };
    return b;
  }

  const BASE = { mass: 1, dist: 1.25, water: .6, air: 2, spin: 24, tilt: 20, inc: 1.5, node: 40, lon: 60, hue: .2, ring: false, life: false };
  const PRESETS = {
    twin: { name: '제2의 지구', dist: 1.12, water: .68, air: 1.7, life: true },
    ocean: { name: '바다 행성', mass: 2.4, dist: 1.2, water: 1, air: 3 },
    ice: { name: '얼음 행성', mass: .6, dist: 3.2, water: .85, air: .4, hue: .8 },
    desert: { name: '사막 행성', mass: .7, dist: .8, water: 0, air: .3, hue: .1 },
    lava: { name: '용암 행성', mass: 2, dist: .04, water: 0, air: .5, hue: .9 },
    hot: { name: '뜨거운 거대 행성', mass: 300, dist: .05, spin: 60, tilt: 3 },
    ring: { name: '고리 행성', mass: 80, dist: 14, spin: 11, tilt: 27, ring: true },
  };
  function random(R = Math.random) {
    const e = (a, b) => Math.exp(lerp(Math.log(a), Math.log(b), R())), big = R() < .35;
    return { mass: big ? e(8, 1500) : e(.05, 5), dist: big ? e(.05, 35) : e(.05, 6), water: R() < .25 ? 0 : R(), air: R() < .2 ? 0 : e(.01, 40), spin: e(8, 90), tilt: R() < .8 ? R() * 40 : R() * 180, hue: R(), ring: big && R() < .5, life: R() < .4 };
  }
  const fresh = (q, R = Math.random) => ({ ...BASE, inc: R() * 3, node: R() * 360, lon: R() * 360, seed: Math.floor(R() * 1e5), ...q });
  return { apply, radius, climate, boil, level, height, offset, fresh, random, PRESETS, GAS };
})();
