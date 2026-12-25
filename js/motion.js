// 2) 움직임 계산: 시각을 넣으면 태양 기준 위치(AU, 황도 좌표)를 돌려줍니다.
// 다음 단계(중력 샌드박스)에서는 같은 함수 이름으로 이 파일만 바꾸면 됩니다.
const Motion = (() => {
  const RAD = Math.PI / 180, J2000 = Date.UTC(2000, 0, 1, 12), DAY = 864e5;
  const days = ms => (ms - J2000) / DAY;

  function frame(b, ms) {
    const T = days(ms) / 36525, [a, e, i, L, w, n] = b.el.map(([v, r]) => v + r * T);
    const I = i * RAD, N = n * RAD, W = (w - n) * RAD;
    const M = (((L - w) % 360) + 360) % 360 * RAD;
    let E = M + e * Math.sin(M);
    for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const cN = Math.cos(N), sN = Math.sin(N), cW = Math.cos(W), sW = Math.sin(W), cI = Math.cos(I), sI = Math.sin(I);
    return { a, e, E, c: a * Math.sqrt(1 - e * e),
      P: [cW * cN - sW * sN * cI, cW * sN + sW * cN * cI, sW * sI],
      Q: [-sW * cN - cW * sN * cI, -sW * sN + cW * cN * cI, cW * sI] };
  }
  function at(f, E, out) {
    const x = f.a * (Math.cos(E) - f.e), y = f.c * Math.sin(E);
    out[0] = x * f.P[0] + y * f.Q[0]; out[1] = x * f.P[1] + y * f.Q[1]; out[2] = x * f.P[2] + y * f.Q[2];
    return out;
  }
  return {
    days,
    position(b, ms) { const f = frame(b, ms); return at(f, f.E, [0, 0, 0]); },
    // 현재 위치에서 시작해 지나온 길을 거꾸로 한 바퀴. 양 끝을 촘촘히 찍습니다.
    orbit(b, ms, n, visit) {
      const f = frame(b, ms), p = [0, 0, 0];
      for (let k = 0; k <= n; k++) {
        const u = k / n, s = u * u * (3 - 2 * u);
        visit(k, at(f, f.E - s * 2 * Math.PI, p), s);
      }
    },
    // 지구 중심에서 본 달의 위치(AU)
    moon(ms) {
      const d = days(ms), M = (134.963 + 13.064993 * d) * RAD;
      const lon = (218.316 + 13.176396 * d) * RAD + 6.289 * RAD * Math.sin(M);
      const lat = 5.128 * RAD * Math.sin((93.272 + 13.22935 * d) * RAD);
      const r = (385001 - 20905 * Math.cos(M)) / 149597870.7;
      return [r * Math.cos(lat) * Math.cos(lon), r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat)];
    },
    // 자전 각도(라디안). 지구는 그리니치 항성시라서 실제 낮과 밤이 맞습니다.
    spin(b, ms) {
      const d = days(ms);
      return (b.id === 'earth' ? (280.46061837 + 360.98564736629 * d) % 360 : (d / b.spin % 1) * 360) * RAD;
    },
  };
})();
