// 3-7) 숨은 블랙홀의 단서: 멀리 축소하면 먼 얼음 천체들의 궤도가 나타납니다.
const makeSecret = ({ S, $, scene, cam, toView, reach, size, floor, roof }) => {
  const KEY = 'solar-explorer-secret', N = 400;
  try { const v = localStorage.getItem(KEY); if (v) { S.found = true; S.visited ||= v === 'visited'; } } catch { /* 저장할 수 없는 환경 */ }
  const keep = v => { try { localStorage.setItem(KEY, v); } catch { /* 저장할 수 없는 환경 */ } };
  const items = ICY.map(b => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 3), 3));
    const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#a9d3e8', transparent: true, opacity: .5, depthWrite: false })); line.frustumCulled = false; line.visible = false; line.layers.set(1); scene.add(line);
    const tag = document.createElement('span'); tag.className = 'tag dot'; tag.textContent = b.name; tag.style.setProperty('--c', '#a9d3e8'); tag.style.setProperty('--up', '6px'); tag.hidden = true; $('tags').append(tag); return { b, line, tag };
  });
  let drawn = '';
  const spot = p => { const r = Math.hypot(...p); return toView(p, reach(r) / r); };
  function draw(on, sun) { // sun: 화면 좌표계에서 태양의 위치
    const key = on && reach(100).toFixed(1) + Math.round(S.t / 1e11), used = [];
    for (const { b, line, tag } of items) {
      line.visible = on; if (!on) { tag.hidden = true; continue; }
      if (key !== drawn) { const o = line.geometry.attributes.position; Motion.orbit(b, S.t, N, (i, p) => { const v = spot(p); o.setXYZ(i, v.x, v.y, v.z); }); o.needsUpdate = true; }
      line.position.copy(sun);
      const [W, H] = size(), v = spot(Motion.position(b, S.t)).add(sun).project(cam), x = (v.x + 1) * W / 2, y = (1 - v.y) * H / 2, w = b.name.length * 11 + 14;
      const ok = v.z < 1 && x > 20 && x < W - 20 && y > roof() && y < floor() - 28 && !used.some(u => Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < 22); if (ok) used.push([x, y, w]);
      tag.hidden = !ok; if (ok) tag.style.transform = `translate(${x.toFixed(1)}px,${(y + 6).toFixed(1)}px) translateX(-50%)`;
    }
    if (on) drawn = key;
  }
  // 블랙홀에서 r(지평선 반지름의 배수)만큼 떨어져 멈춰 있을 때, 그곳의 1분이 지구에서는 몇 초인지
  const minute = r => { const s = 60 / Math.sqrt(1 - 1 / Math.max(1.001, r)); return s < 60.05 ? '지구와 거의 같아요' : `1분이 지구의 ${Math.floor(s / 60)}분 ${(s % 60).toFixed(1)}초`; };
  return { draw, minute, find() { S.found = true; keep('found'); }, visit() { S.found = S.visited = true; keep('visited'); } };
};
