// 3-5) 행성 만들기 화면: 고른 값을 planet.js에 넘기고, 결과를 태양계 목록(BODIES)에 끼워 넣습니다.
const makeMaker = app => {
  const { S, $, node, byId } = app, KEY = 'solar-explorer-planets', LIMIT = 6;
  const num = x => x >= 100 ? Math.round(x).toLocaleString('ko-KR') : +x.toPrecision(2) + '', L = Math.log10;
  // [이름, 최소, 최대, 칸, 값→눈금, 눈금→값, 표시, 거대 행성에도 쓰는지]
  const DIALS = {
    mass: ['질량', L(.05), L(4000), .01, L, x => 10 ** x, v => `지구의 ${num(v)}배`, true],
    dist: ['태양까지', L(.04), L(40), .005, L, x => 10 ** x, v => `지구의 ${+v.toPrecision(3)}배`, true],
    water: ['바다', 0, 1, .01, x => x, x => x, v => `표면의 ${Math.round(v * 100)}%`, false],
    air: ['공기', -3, 2, .02, v => v ? L(v) : -3, x => x <= -3 ? 0 : 10 ** x, v => v ? `${num(v)}기압` : '없음', false],
    spin: ['하루 길이', L(3), L(2000), .01, L, x => 10 ** x, v => v < 48 ? `${num(v)}시간` : `${num(v / 24)}일`, true],
    tilt: ['축 기울기', 0, 180, 1, x => x, x => x, v => `${Math.round(v)}°`, true],
  };
  const list = () => BODIES.filter(b => b.made), T100 = () => Motion.days(S.t) / 36525;
  const compute = b => Planet.apply(b, T100(), BODIES, Gravity.MASS);
  const save = () => list().map(b => ({ id: b.id, name: b.name, made: { ...b.made, lon: b.el[3][0] + b.el[3][1] * T100() } }));
  let timer; const keep = () => { clearTimeout(timer); timer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(save())); } catch { /* 저장할 수 없는 환경 */ } }, 300); };
  function insert(q) { const b = compute({ id: q.id, name: String(q.name).slice(0, 12), made: Planet.fresh(q.made) }); BODIES.push(b); return b; }

  // 지난번에 만든 행성 되살리기
  let old = S.made; if (!old) try { old = JSON.parse(localStorage.getItem(KEY)); } catch { /* 없음 */ }
  if (Array.isArray(old)) for (const q of old.slice(0, LIMIT)) if (q?.made && /^my\d+$/.test(q.id) && !BODIES.some(b => b.id === q.id)) { const b = insert(q); if (![b.R, b.m, b.spin, b.look.T, ...b.up, ...b.el.flat()].every(Number.isFinite)) BODIES.pop(); }

  const cur = () => byId[S.focus];
  function refresh(b) {
    compute(b); const n = node[b.id]; if (!n) return;
    Surfaces.paint(n.mesh.material, b); n.air.material.uniforms.tint.value.set(b.air[0]); n.air.material.uniforms.shell.value = b.air[1]; app.aim(n);
    n.tag.textContent = b.name; n.tag.style.setProperty('--c', b.color);
    for (const e of $('nav').children) if (e.dataset.id === b.id) { e.lastChild.data = b.name; e.firstChild.style.setProperty('--c', b.color); e.firstChild.className = b.look.ring ? 'saturn' : b.id; }
    app.panel(); keep();
  }
  const change = q => { const b = cur(); if (!b?.made) return; Object.assign(b.made, q); refresh(b); };

  const dial = {};
  for (const [k, [name, min, max, step, , from]] of Object.entries(DIALS)) {
    const l = document.createElement('label'), o = document.createElement('output'), i = document.createElement('input'), s = document.createElement('span');
    s.textContent = name; Object.assign(i, { type: 'range', min, max, step }); i.setAttribute('aria-label', name); i.oninput = () => { $('preset').value = ''; change({ [k]: from(+i.value) }); };
    l.append(s, o, i); $('dials').append(l); dial[k] = { l, o, i };
  }
  $('preset').append(new Option('예시 고르기', ''), ...Object.entries(Planet.PRESETS).map(([k, p]) => new Option(p.name, k)), new Option('아무렇게나', 'any'));
  $('preset').onchange = e => { const b = cur(), k = e.target.value; if (!k || !b?.made) return; const { inc, node: nd, lon } = b.made, p = Planet.PRESETS[k];
    b.made = { ...Planet.fresh(p || Planet.random()), inc, node: nd, lon }; delete b.made.name; if (p && /^(새 행성|제2의 지구|.* 행성)( \d+)?$/.test(b.name)) b.name = p.name; refresh(b); app.calmDown(b); app.go(b.id); if (k === 'any') e.target.value = ''; };
  $('title').oninput = e => { const b = cur(); if (!b?.made) return; b.name = e.target.value.trim() || '이름 없는 행성'; refresh(b); };
  $('hasring').onclick = () => change({ ring: !cur().made.ring });
  $('haslife').onclick = () => change({ life: !cur().made.life });
  $('shuffle').onclick = () => change({ seed: Math.floor(Math.random() * 1e5), hue: Math.random() });
  $('drop').onclick = () => { const b = cur(); BODIES.splice(BODIES.indexOf(b), 1); app.dropNode(b.id); delete byId[b.id]; S.focus = 'all'; S.k = 1.75; limit(); app.list(); app.panel(); keep(); };
  $('tolab').onclick = () => app.lab();
  const limit = () => { const full = list().length >= LIMIT; $('new').disabled = full; $('new').title = full ? `한 번에 ${LIMIT}개까지 만들 수 있어요` : ''; };
  $('new').onclick = () => {
    let i = 1; while (BODIES.some(b => b.id === 'my' + i)) i++;
    const first = !list().length, b = insert({ id: 'my' + i, name: first ? '제2의 지구' : `새 행성 ${i}`, made: first ? Planet.PRESETS.twin : Planet.random() });
    delete b.made.name; app.addNode(b); limit(); app.list(); app.calmDown(b); app.go(b.id); $('preset').value = first ? 'twin' : ''; keep();
  };
  limit();

  return { save,
    fill(b) { // 정보창의 눈금을 지금 값에 맞춥니다
      const p = b.made, gas = b.look.gas;
      for (const [k, d] of Object.entries(DIALS)) { const x = dial[k]; x.l.hidden = gas && !d[7]; if (document.activeElement !== x.i || +x.i.value !== d[4](p[k])) x.i.value = d[4](p[k]); x.o.textContent = d[6](p[k]); x.i.setAttribute('aria-valuetext', x.o.textContent); }
      if (document.activeElement !== $('title')) $('title').value = b.name;
      $('hasring').setAttribute('aria-pressed', p.ring); $('haslife').setAttribute('aria-pressed', b.look.life); $('haslife').disabled = b.sum.state !== 'liquid' || b.sum.T < 263 || b.sum.T > 323; $('haslife').title = $('haslife').disabled ? '액체 물과 알맞은 기온이 있어야 해요' : '';
    } };
};
