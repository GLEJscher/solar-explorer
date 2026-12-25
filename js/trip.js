// 3-6) 우주선 임무: 발사 계획, 궤도 수정, 도착. 계산은 flight.js가 맡습니다.
const makeTrip = app => {
  const { S, $, scene, cam, toView, AU, node, byId } = app, F = Flight, { KMS, AUKM, sub, len } = Gravity, DAY = F.DAY, RANGE = 800;
  const BASE = { mars: { k: .15 }, venus: { k: .1 }, jupiter: { k: .5, flyby: true }, dark: { k: .6 } }, WIDE = 34;
  const num = x => x >= 100 ? Math.round(x).toLocaleString('ko-KR') : +x.toPrecision(2) + '', two = x => x.toFixed(2), date = t => { const d = new Date(t), p = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const far = au => { const km = au * AUKM; return km > 1e8 ? `${num(km / 1e8)}억 km` : km > 1e4 ? `${num(km / 1e4)}만 km` : `${num(km)}km`; };
  const tail = s => { const c = s.charCodeAt(s.length - 1); return c >= 0xAC00 ? (c - 0xAC00) % 28 : 1; }, josa = (s, a, b) => s + (tail(s) ? a : b), to = s => s + (tail(s) && tail(s) !== 8 ? '으로' : '로');
  // phase: plan(계획) → fly(비행) → arrive(도착 순간) → won, lost
  let id = 'mars', t0 = 0, phase = 'plan', par = null, push = [0, 0, 0], fuel = 0, budget = 0, start = null, begun = 0, now = null, next = null, past = [], best = null, met = false, said = '', speedup = null, zoomed = false, helped = false, swung = false;
  const dark = () => id === 'dark', span = d => d > 1500 ? `${Math.round(d / 365.25)}년` : `${Math.round(d)}일`, range = () => dark() ? 4500 : RANGE;
  const orbit = s => dark() ? F.fly(s, .3, 'dark') : F.fly(s, 12, null);  // 붙잡힌 뒤의 길
  const goal = () => BASE[id] || { k: Math.max(.1, byId[id].el[0][0] * .1) }, name = () => byId[id].name;
  const horizon = () => dark() ? (best ? (best.d + best.T) * 1.2 : 36500) : F.hohmann(id) * (goal().flyby ? 1.7 : 2.2);
  const plain = a => a.every(x => Math.abs(x) < 1e-7);

  const mapped = { from: x => 1.5 * x ** 3, to: v => Math.cbrt(v / 1.5) };
  const DIALS = {
    plan: [['출발 날짜', 0, RANGE, 1, () => (par.t - t0) / DAY, x => { par.t = t0 + x * DAY; }, () => date(par.t)],
      ['출발 속도', 1, 14, .01, () => par.speed, x => { par.speed = x; }, () => `초속 ${two(par.speed)}km`],
      ['방향', -180, 180, .5, () => par.side, x => { par.side = x; }, () => Math.abs(par.side) < .3 ? '지구가 가는 쪽' : `${par.side > 0 ? '바깥' : '안'}쪽 ${Math.abs(par.side).toFixed(1)}°`],
      ['위아래', -40, 40, .1, () => par.up, x => { par.up = x; }, () => `${par.up < 0 ? '아래' : '위'} ${Math.abs(par.up).toFixed(1)}°`]],
    fly: [['앞뒤', '앞', '뒤'], ['안팎', '바깥', '안'], ['위아래', '위', '아래']].map(([n, a, b], i) => [n, -1, 1, .002, () => mapped.to(push[i]), x => { push[i] = mapped.from(x); }, () => Math.abs(push[i]) < 5e-5 ? '0' : `${push[i] > 0 ? a : b} ${Math.abs(push[i]) < .1 ? (push[i] * 1000).toFixed(1).replace('-', '') + 'm/s' : two(Math.abs(push[i])) + 'km/s'}`]),
  };
  let rows = [], shown = '';
  function dials() {
    const list = DIALS[phase] || []; $('steer').replaceChildren(); rows = [];
    for (let [title, min, max, step, , set] of list) { if (max === RANGE) max = range(); const l = document.createElement('label'), s = document.createElement('span'), o = document.createElement('output'), i = document.createElement('input');
      s.textContent = title; Object.assign(i, { type: 'range', min, max, step }); i.setAttribute('aria-label', title); i.oninput = () => { hold(); set(+i.value); update(); }; l.append(s, o, i); $('steer').append(l); rows.push({ o, i }); }
    shown = phase + id;
  }

  // 고른 값으로 앞으로의 길을 다시 계산
  const cost = () => phase === 'plan' ? F.leave(par.speed) : len(push);
  function update() {
    if (phase === 'plan') { S.t = par.t; start = F.launch(par); now = F.fly(start, horizon(), id); next = null; }
    else if (phase === 'fly') next = plain(push) ? null : F.fly(F.burn(F.at(now.path, S.t), push), left(), id);
    app.panel();
  }
  const left = () => Math.max(30, horizon() - (S.t - begun) / DAY);
  const plan = () => next || now;
  const gone = () => phase === 'fly' && !next && (met || (now.ca && S.t > now.ca.t)); // 이미 지나쳤는지
  const meets = r => r.ca && r.ca.d < F.soi(id);

  function reset(next = id) {
    id = byId[next]?.el ? next : 'mars'; phase = 'plan'; push = [0, 0, 0]; past = []; met = zoomed = helped = swung = false; speedup = null; T.deep = dark(); S.speed = Math.min(S.speed, 5);
    try { best = dark() ? F.sling(id, t0, range()) : F.window(id, t0, RANGE, goal().flyby); } catch { best = null; }
    budget = fuel = best ? Math.ceil((best.c + (dark() ? 3.6 : 0)) * 12) / 10 : 14;              // 최적 경로보다 20% 넉넉하게
    par = { t: t0 + 60 * DAY, speed: 3, side: byId[id].el[0][0] < 1 ? 180 : 0, up: 0 };
    S.playing = false; $('goal').value = id; app.view(goal().k, 1.05); update(); app.bar();
  }
  const hold = () => { if (phase === 'fly' && S.playing) { S.playing = false; app.bar(); } }; // 분사를 고르는 동안은 시간을 멈춥니다
  function auto() {
    hold();
    let ok = null; const R = dark() ? 500 / AUKM : F.rad(id) * (goal().flyby ? 8 : 1.15);
    try {
      if (phase === 'plan' && best) { const t = t0 + best.a * DAY; const make = u => F.launch(F.aimOf(t, u)); ok = dark() ? F.aimVia(make, best.v, id, t + best.d * DAY) : F.aim(make, best.v, id, t + best.d * DAY, R, goal().flyby); if (ok) par = F.aimOf(t, ok.u); }
      if (phase === 'fly') { const s = F.at(now.path, S.t), end = dark() ? now.ca.t : now.ca && now.ca.t > S.t + DAY && now.ca.d < .15 ? now.ca.t : Math.max(begun + (best?.d || F.hohmann(id)) * DAY, S.t + 40 * DAY);
        const make = u => ({ ...s, v: F.add(s.v, u) }), J = dark() && !swung && jove();
        ok = J && J.t > S.t + 20 * DAY && J.d < 1.5 ? F.aimVia(make, [0, 0, 0], id, J.t) : F.aim(make, [0, 0, 0], id, end, R, goal().flyby); if (ok) push = F.frame(s.p, s.v).map(x => F.dot(x, ok.u) * KMS); }
    } catch { ok = null; }
    if (!ok) app.toast('여기서는 알맞은 길을 찾지 못했어요'); else helped = true; update();
  }
  // 앞길에서 목성에 가장 가까운 순간
  const jove = () => now.path.reduce((a, x) => { const d = x.t < S.t || len(x.p) > 7 ? 9 : len(sub(x.p, F.pos('jupiter', x.t))); return d < a.d ? { d, t: x.t } : a; }, { d: 9, t: 0 });
  function fire() {
    if (phase === 'plan') { fuel -= cost(); begun = S.t; phase = 'fly'; app.rate(dark() || now.ca && now.ca.t - S.t > 600 * DAY ? 2592000 : 604800); S.playing = true; app.toast(`${to(name())} 출발했어요`); }
    else if (phase === 'fly') { fuel -= cost(); past.push(...now.path.filter(x => x.t < S.t), F.at(now.path, S.t)); now = next; next = null; push = [0, 0, 0]; met = zoomed = false; S.playing = true; if (swung && meets(now)) app.rate(315576000); }
    else if (phase === 'arrive') { // 가장 가까운 곳에서 속도를 줄여 붙잡힙니다
      const c = now.ca, q = F.near(id, c.t), need = F.enter(id, c.d, c.dv), r = sub(c.v, q.v), k = 1 - need / KMS / c.dv;
      fuel -= need; past.push(...now.path.filter(x => x.t < c.t)); now = orbit({ t: c.t, p: c.p, v: q.v.map((x, i) => x + r[i] * k) }); phase = 'won'; app.rate(dark() ? 60 : 3600); if (dark()) app.secret.visit(); S.playing = true; }
    update(); app.bar();
  }
  function pass() { phase = 'fly'; met = true; S.playing = true; update(); app.bar(); }

  // 시간 진행: 도착이 가까우면 저절로 느려지고, 가장 가까운 순간에 멈춥니다
  function advance(ms, dt) {
    if (phase === 'plan') { S.t = par.t; return; }
    if (ms <= 0 || phase === 'arrive' || phase === 'lost') return;
    const c = phase === 'fly' && meets(now) ? now.ca : null;
    if (c) { ms = Math.min(ms, Math.max(Math.abs(c.t - S.t) * (dark() ? Math.min(.3, dt * 2) : dt), (dark() ? 2e3 : 1.5e6) * dt)); if (!zoomed && !met && c.t - S.t < 2.5 * DAY) { zoomed = true; app.go(id, dark() ? 3500 / DARK.R : goal().flyby ? 60 : 34); } }
    let t = S.t + ms;
    if (dark() && phase === 'fly' && !swung) { const s = F.at(now.path, S.t), J = len(sub(s.p, F.pos('jupiter', S.t))); if (len(s.p) > 5.6 && J > F.soi('jupiter') * 1.2 && J < 3) swing(); if (swung) return; }
    if (c && !met && t >= c.t) { met = true; t = c.t;
      if (goal().flyby && !now.crash) gain(); else if (!now.crash) { S.t = t; phase = 'arrive'; push = [0, 0, 0]; next = null; S.playing = false; app.panel(); app.bar(); return; } }
    if (now.crash && t >= now.crash.t) { S.t = now.crash.t; phase = 'lost'; S.playing = false; next = null; app.panel(); app.bar(); return; }
    const end = now.path.at(-1);
    if (t >= end.t) { S.t = end.t; past.push(...(phase === 'won' && !goal().flyby ? [] : now.path)); now = phase === 'won' && !goal().flyby ? orbit(end) : F.fly(end, dark() ? 8000 : 400, phase === 'fly' ? id : null); return; }
    S.t = t; if (next) { push = [0, 0, 0]; next = null; app.panel(); }     // 시간이 흐르면 미리 보던 분사는 취소
  }
  function swing() { // 목성을 스친 뒤: 잠시 멈추고 마지막 조준을 합니다
    const P = [...past, ...now.path].filter(x => x.t <= S.t && len(sub(x.p, F.pos('jupiter', x.t))) < F.soi('jupiter')); swung = true; if (P.length < 2) return;
    speedup = [P[0], P.at(-1)].map(x => len(x.v) * KMS); push = [0, 0, 0]; next = null; S.playing = false; app.view(WIDE, 1.05); app.toast(`목성 덕분에 초속 ${speedup[0].toFixed(1)}km에서 ${speedup[1].toFixed(1)}km로 빨라졌어요`); app.panel(); app.bar();
  }
  function gain() { // 스윙바이 전후의 태양 기준 속도
    const P = now.path.filter(x => len(sub(x.p, F.pos(id, x.t))) < F.soi(id)); speedup = [P[0], P.at(-1)].map(x => len(x.v) * KMS); phase = 'won'; app.toast(`${josa(name(), '을', '를')} 스쳐 지나갔어요`); app.panel();
  }

  // ── 글자
  function story() {
    const r = plan(), n = name(), c = r.ca, days = c && span((c.t - (phase === 'plan' ? par.t : begun)) / DAY);
    if (phase === 'won' && dark()) return `성공! ${span((past.at(-1)?.t - begun) / DAY)} 만에 도착해 블랙홀 궤도에 들어갔어요. 자몽만 한 블랙홀을 약 1시간 17분에 한 바퀴씩 돕니다.` + (helped ? '' : ' 자동 계산 없이 해냈어요!');
    if (phase === 'lost' && dark() && now.crash.id === id) return '블랙홀에 60km 안으로 다가가 우주선이 찢어졌어요. 앞쪽과 뒤쪽에 걸리는 중력이 너무 달라졌기 때문이에요.';
    if (phase === 'won') return (goal().flyby ? `성공! ${n}의 중력 덕분에 태양 기준 속도가 초속 ${speedup[0].toFixed(1)}km에서 ${speedup[1].toFixed(1)}km로 ${speedup[1] > speedup[0] ? '빨라졌어요' : '느려졌어요'}. 스치는 동안 연료는 쓰지 않았습니다.` : `성공! ${n} 궤도에 들어갔어요. ${Math.round((past.at(-1)?.t - begun) / DAY)}일 걸렸고 연료가 초속 ${two(fuel)}km만큼 남았습니다.`) + (helped ? '' : ' 자동 계산 없이 해냈어요!');
    if (phase === 'lost') return now.crash.id === id ? `${n}에 부딪혔어요. 도착하기 전에 조금 더 비켜 가도록 고쳐야 해요.` : `${byId[now.crash.id].name}에 부딪혔어요.`;
    if (phase === 'arrive') { const need = F.enter(id, c.d, c.dv); return need > fuel ? `가장 가까운 순간이에요. 멈추려면 초속 ${two(need)}km가 필요한데 연료가 모자라요. 더 가까이 지나면 적게 듭니다.` : `가장 가까운 순간이에요. 지금 속도를 초속 ${two(need)}km 줄이면 ${n}에 붙잡힙니다.`; }
    if (r.crash && r.crash.id !== id) return `이대로면 ${byId[r.crash.id].name}에 부딪혀요.`;
    if (r.crash) return `정확히 ${to(n)} 가지만 이대로면 부딪혀요. 아주 조금만 비켜 가게 해보세요.`;
    if (gone()) return `${josa(n, '을', '를')} 지나쳤어요. 다시 만날 길을 찾거나 처음부터 해보세요.`;
    if (!c) return `아직 ${n} 근처에 가지 못해요.`;
    if (dark() && !swung && phase !== 'arrive' && c && jove().d > 1 && !meets(r)) return '이 먼 곳까지 가려면 목성을 스쳐 지나가며 속도를 얻어야 해요. 자동 계산을 눌러 보세요.';
    if (dark() && meets(r) && c.d * AUKM > 3e4) return `출발 ${days} 뒤 블랙홀에서 ${far(c.d)} 떨어진 곳을 지나요. ${swung ? '자동 계산이나 분사로 더 가까이 조준하세요.' : '목성을 스친 뒤에 마지막 조준을 하면 됩니다.'}`;
    if (meets(r)) return `출발 ${days} 뒤 ${n} 중력에 들어가요. 중심에서 ${far(c.d)} 떨어져 지나갑니다.`;
    return `출발 ${days} 뒤 ${n}에 ${far(c.d)}까지 다가가요. ${far(F.soi(id))} 안으로 들어가야 합니다.`;
  }
  function render() {
    if (shown !== phase + id) dials();
    const list = DIALS[phase] || []; rows.forEach(({ o, i }, k) => { const v = list[k][4](); if (Math.abs(+i.value - v) > list[k][3] * .51) i.value = v; o.textContent = list[k][6](); i.setAttribute('aria-valuetext', o.textContent); });
    $('name').textContent = goal().flyby ? `${name()} 스윙바이` : `${name()} 궤도 진입`; const s = story(); if (s !== said) $('text').textContent = said = s;
    const r = plan(), c = r.ca, use = phase === 'arrive' ? F.enter(id, c.d, c.dv) : phase === 'plan' || phase === 'fly' ? cost() : 0, short = use > fuel + 1e-9;
    $('tank').style.setProperty('--left', Math.max(0, fuel - use) / budget * 100 + '%'); $('tank').style.setProperty('--use', Math.min(fuel, use) / budget * 100 + '%');
    $('tanktext').textContent = `초속 ${two(fuel)}km` + (use > 5e-5 ? ` 중 ${two(use)}km 사용` : '') + (short ? ' (부족)' : '');
    $('auto').hidden = phase !== 'plan' && phase !== 'fly'; $('fire').hidden = phase === 'won' || phase === 'lost';
    $('fire').textContent = phase === 'plan' ? '발사' : phase === 'fly' ? (next ? '분사' : '방향을 고르세요') : '궤도 진입'; $('fire').disabled = short || (phase === 'fly' && !next) || (phase === 'plan' && !!r.crash && r.crash.t - par.t < 5 * DAY);
    $('pass').hidden = phase !== 'arrive';
    const info = [phase === 'plan' ? ['연료가 덜 드는 때', best ? date(t0 + best.a * DAY).slice(0, 7) + ' 무렵' : '찾지 못함'] : ['걸린 시간', span(Math.floor((S.t - begun) / DAY))]];
    if (phase !== 'plan') { const s = F.at(now.path, S.t); info.push(['태양 기준 속도', `초속 ${(len(s.v) * KMS).toFixed(1)}km`], [`${name()}까지`, far(len(sub(s.p, F.pos(id, S.t))))], ['지구까지', far(len(sub(s.p, F.pos('earth', S.t))))]); }
    if (dark() && phase !== 'plan') { const s = F.at(now.path, S.t), q = F.near(id, S.t), r = len(sub(s.p, q.p)), slow = (F.mu(id) / r + len(sub(s.v, q.v)) ** 2 / 2) / (299792.458 / KMS) ** 2 * 864e5; if (r < .1) { info.push(['블랙홀 기준 속도', `초속 ${(len(sub(s.v, q.v)) * KMS).toFixed(1)}km`], ['우주선 시계', `하루에 ${slow < .1 ? slow.toFixed(2) : slow.toFixed(1)}밀리초 느림`]); } if (phase === 'won' && app.near() < 1e4) info.push(['지금 보는 곳의 시계', app.secret.minute(app.near())]); }
    if ((phase === 'plan' || phase === 'fly') && c && !gone()) { info.push(['도착', date(c.t)], ['도착 거리', far(c.d)]); if (!goal().flyby && meets(r) && !r.crash) info.push(['멈추는 데', `초속 ${two(F.enter(id, c.d, c.dv))}km 필요`]); }
    $('info').replaceChildren(...info.flatMap(([k, v]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; return [a, b]; }));
  }

  // ── 그리기
  const MAXP = 4000, line = (color, opacity) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity })); l.frustumCulled = false; l.visible = false; l.layers.set(1); scene.add(l); return l; };
  const done = line('#ff8d6b', 1), ahead = line('#ffffff', .75), ghost = document.createElement('span'); ghost.className = 'tag dot'; ghost.style.setProperty('--up', '9px'); ghost.hidden = true; $('tags').append(ghost);
  function put(l, pts, c) {
    const f = S.focus, rel = f !== 'all' && f !== 'sun' && f !== 'ship' && f !== 'moon' ? f : null, o = l.geometry.attributes.position; let n = 0;
    const base = rel && F.pos(rel, S.t), lim = rel && F.soi(rel) * 4;          // 행성을 보고 있으면 그 행성에서 본 길을 그립니다
    for (const q of pts.length > MAXP ? pts.slice(-MAXP) : pts) { let p = q.p; if (rel) { const d = sub(p, F.pos(rel, q.t)); if (len(d) > lim) { if (n) break; continue; } p = d.map((x, i) => x + base[i]); }
      o.setXYZ(n++, p[0] * AU - c.x, p[2] * AU - c.y, -p[1] * AU - c.z); }
    l.geometry.setDrawRange(0, n); o.needsUpdate = true; l.visible = n > 1;
  }
  function draw(c) {
    const s = F.at(now.path, S.t); put(done, phase === 'plan' ? [] : [...(phase === 'won' && !goal().flyby && S.focus === id ? [] : past), ...now.path.filter(x => x.t < S.t), s], c);
    put(ahead, next ? next.path : phase === 'lost' ? [] : [s, ...now.path.filter(x => x.t > S.t)], c);
    const a = plan().ca; let on = a && !gone() && phase !== 'won' && phase !== 'lost' && (S.focus === 'all' || S.focus === 'sun' || S.focus === 'ship');
    if (on) { const [W, H] = app.size(), v = toView(F.pos(id, a.t), AU).sub(c), n = node[id]; v.project(cam); const x = (v.x + 1) * W / 2, y = (1 - v.y) * H / 2; on = v.z < 1 && Math.hypot(x - n.sx, y - n.sy) > 40 && y > 60 && y < app.floor() - 30; if (on) { ghost.textContent = `도착할 때 ${name()}`; ghost.style.setProperty('--c', byId[id].color); ghost.style.transform = `translate(${x.toFixed(1)}px,${(y + 9).toFixed(1)}px) translateX(-50%)`; } }
    ghost.hidden = !on;
  }

  $('auto').onclick = auto; $('fire').onclick = fire; $('pass').onclick = pass; $('again').onclick = () => reset(); $('goal').onchange = e => { reset(e.target.value); e.target.blur(); };
  const T = {
    on: false, deep: false, choose: reset, here: () => dark() && phase === 'won', wide: () => dark() && (swung || phase === 'won') ? WIDE : goal().k,
    enter(saved) {
      T.on = true; $('goal').replaceChildren(...['mars', 'venus', 'jupiter'].map(k => new Option(BASE[k].flyby ? `${byId[k].name} 스윙바이` : `${byId[k].name} 궤도 진입`, k)), ...BODIES.filter(b => b.made).map(b => new Option(`${b.name} 궤도 진입`, b.id)), ...(S.found ? [new Option('숨은 블랙홀 궤도 진입', 'dark')] : []));
      t0 = saved?.t0 ?? S.t; const f = S.focus, k = S.k, p = S.playing, pitch = S.pitch, speed = S.speed; begun = t0; phase = 'plan'; app.addNode({ id: 'ship', name: '우주선', kind: 'ship', R: 1, color: '#ffffff' });
      reset(saved?.id); if (!saved) return;
      par = saved.par; if (saved.phase !== 'plan') { ({ begun, fuel, met, speedup, past, zoomed, helped, swung } = saved); phase = saved.phase; S.t = saved.state.t; now = phase === 'won' && !goal().flyby ? orbit(saved.state) : F.fly(saved.state, left(), phase === 'won' ? null : id); if (phase === 'arrive') phase = 'fly', met = false; if (phase === 'lost') { reset(id); return; } }
      update(); if (node[f]) Object.assign(S, { focus: f }); Object.assign(S, { k, speed, playing: phase === 'plan' ? false : p, pitch });
    },
    leave() { T.on = T.deep = false; app.dropNode('ship'); delete byId.ship; done.visible = ahead.visible = false; ghost.hidden = true; said = ''; if (S.focus === 'ship') S.focus = 'all'; },
    save: () => T.on ? { id, t0, par, phase, begun, fuel, met, zoomed, helped, swung, speedup, past: past.slice(-600), state: phase === 'plan' ? null : F.at(now.path, S.t) } : null,
    at: () => F.at(now.path, S.t).p, playable: () => phase === 'fly' || phase === 'won', advance, render, draw,
  };
  return T;
};
