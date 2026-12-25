// 4) 배경 음악: 녹음 파일 없이 브라우저가 직접 지은 곡을 실시간으로 연주합니다. 약 3분마다 처음으로 돌아갑니다.
const Music = (() => {
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  // 직접 지은 곡 (라단조, 느린 6/8박). 화음 하나가 12칸(6초)이고, 화음 8개가 한 단락입니다.
  // [베이스, 화음(MIDI 번호), 멜로디 [시작 칸, 음, 길이]]
  const STEP = .5, BLOCK = 12 * STEP;
  const VERSE = [
    [38, [53, 57, 62, 64], [[0, 69, 8], [8, 72, 4]]], [34, [53, 58, 62, 65], [[0, 74, 9], [9, 72, 3]]],
    [33, [53, 57, 60, 65], [[0, 69, 8], [8, 65, 4]]], [36, [52, 55, 60, 62], [[0, 67, 12]]],
    [43, [53, 58, 62, 67], [[0, 70, 8], [8, 74, 4]]], [41, [53, 57, 62, 69], [[0, 77, 9], [9, 76, 3]]],
    [34, [53, 58, 62, 65], [[0, 74, 8], [8, 70, 4]]], [33, [52, 57, 62, 64], [[0, 74, 6], [6, 73, 6]], [52, 57, 61, 64]]];
  const RISE = [
    [34, [58, 62, 65, 70], [[0, 77, 8], [8, 74, 4]]], [36, [55, 60, 64, 67], [[0, 79, 9], [9, 76, 3]]],
    [38, [57, 62, 65, 69], [[0, 81, 12]]], [33, [57, 60, 65, 72], [[0, 84, 6], [6, 81, 6]]],
    [43, [58, 62, 67, 70], [[0, 82, 8], [8, 79, 4]]], [34, [58, 62, 65, 70], [[0, 77, 8], [8, 74, 4]]],
    [36, [55, 60, 64, 67], [[0, 76, 8], [8, 79, 4]]], [38, [57, 62, 64, 69], [[0, 74, 12]]]];
  // 조용한 시작 → 물결 → 절정 → 가라앉음. 숫자는 단락의 처음과 끝에서의 세기
  const FORM = [[VERSE, .15, .35], [VERSE, .4, .7], [RISE, .75, 1], [VERSE, .5, .12]], TURN = [0, 2, 1, 3, 2, 4, 3, 5, 4, 3, 2, 1];

  // ctx는 실제 재생용이거나 점검용(OfflineAudioContext)
  function build(ctx) {
    const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; }, rate = ctx.sampleRate;
    const out = gain(1), limit = ctx.createDynamicsCompressor(), loud = gain(1.35 / 2), soft = ctx.createWaveShaper(), curve = new Float32Array(4097);
    limit.threshold.value = -14; limit.ratio.value = 3; limit.attack.value = .03; limit.release.value = .6;
    // 볼륨을 끝까지 올려도 찢어지지 않도록 큰 소리만 둥글게 눌러 줍니다
    for (let i = 0; i < 4097; i++) { const u = (i / 2048 - 1) * 2, a = Math.abs(u); curve[i] = Math.sign(u) * (a < .6 ? a : .6 + .35 * Math.tanh((a - .6) / .35)); }
    soft.curve = curve; out.connect(limit); limit.connect(loud); loud.connect(soft); soft.connect(ctx.destination);
    // 성당처럼 넓은 울림: 서서히 잦아들며 어두워지는 잡음
    const room = ctx.createConvolver(), n = rate * 5, ir = ctx.createBuffer(2, n, rate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const u = i / n; y += (Math.random() * 2 - 1 - y) * (.55 - .47 * u); d[i] = y * (1 - u) ** 3 * Math.min(1, i / (rate * .02)); } }
    room.buffer = ir; const wet = gain(.8), dry = gain(.6), bus = gain(1); bus.connect(room); room.connect(wet); wet.connect(out); bus.connect(dry); dry.connect(out);

    const wave = a => ctx.createPeriodicWave(new Float32Array(a.length + 1), new Float32Array([0, ...a]));
    const PIPE = wave([1, .55, .22, .3, .06, .1, .02, .09]), FLUTE = wave([1, .22, .1, .04]), PEDAL = wave([1, .7, .4, .25, .12, .08]);
    // 길게 이어지는 소리: 오르간, 현, 멜로디
    function hold(w, m, t, len, level, { pan = 0, rise = .15, fall = .5, cut = 2500, spread = 4, wob = 0 } = {}) {
      const g = gain(0), p = ctx.createStereoPanner(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; p.pan.value = pan;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + Math.min(rise, len)); g.gain.setValueAtTime(level, t + len); g.gain.setTargetAtTime(0, t + len, fall / 4);
      const end = t + len + fall * 2;
      for (const c of spread ? [-spread, spread] : [0]) { const o = ctx.createOscillator(); if (typeof w === 'string') o.type = w; else o.setPeriodicWave(w); o.frequency.value = hz(m); o.detune.value = c;
        if (wob) { const l = ctx.createOscillator(), d = gain(0); l.frequency.value = 4.6; d.gain.setValueAtTime(0, t + .8); d.gain.linearRampToValueAtTime(wob, t + 2); l.connect(d); d.connect(o.detune); l.start(t); l.stop(end); }
        o.connect(f); o.start(t); o.stop(end); }
      f.connect(g); g.connect(p); p.connect(bus);
    }
    // 피아노처럼 치고 사라지는 소리
    function strike(m, t, level, pan = 0) {
      const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(bus);
      for (const [k, a, s] of [[1, 1, 4.5], [2.003, .42, 3], [3.01, .16, 1.8], [4.03, .08, 1.1]]) { const o = ctx.createOscillator(), g = gain(0); o.frequency.value = hz(m) * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level * a, t + .012); g.gain.exponentialRampToValueAtTime(1e-4, t + s); o.connect(g); g.connect(p); o.start(t); o.stop(t + s + .05); }
    }
    function block(chord, t, x, first) { // x: 세기 0~1
      const [root, notes, tune, next] = chord, late = () => Math.random() * .012;
      const pads = next ? [[notes, 0, 6], [next, 6, 6]] : [[notes, 0, 12]];
      for (const [ns, at, len] of pads) ns.forEach((m, i) => { const pan = (i - 1.5) * .3;
        hold(PIPE, m, t + at * STEP, len * STEP, .028 + .03 * x, { pan, rise: first ? .5 : .9, fall: 1.4, cut: 700 + 2600 * x * x });
        if (x > .45) hold('sawtooth', m + 12, t + at * STEP, len * STEP, .02 * (x - .45) / .55, { pan: -pan, rise: 2, fall: 2, cut: 900 + 1500 * x, spread: 9 }); });
      hold(PEDAL, root, t, BLOCK, .05 + .075 * x, { rise: .5, fall: 1, cut: 500 + 500 * x });
      if (x > .7) hold(PEDAL, root - 12 < 26 ? root + 12 : root - 12, t, BLOCK, .06 * x, { rise: .5, fall: 1, cut: 500 });
      for (const [at, m, len] of tune) { const s = t + at * STEP;
        if (x < .72) strike(m, s + late(), .13 + .06 * x, .1);
        if (x > .36) hold(FLUTE, m, s, len * STEP * .97, .1 * Math.min(1, (x - .2) / .5), { rise: .12, fall: .7, cut: 3500, wob: 5 });
        if (x > .85) hold(PIPE, m + 12, s, len * STEP * .97, .028, { rise: .2, fall: .8, cut: 4000 }); }
      if (x > .33) { const k = Math.min(1, (x - .25) / .5); // 물결처럼 오르내리는 반주
        for (let i = 0; i < 12; i++) { const ns = next && i > 5 ? next : notes, j = TURN[i], m = ns[j % 4] + 12 * (j >> 2) + 12; hold(PIPE, m, t + i * STEP + late(), STEP * .7, (i % 6 ? .034 : .046) * k, { pan: i % 2 ? .35 : -.35, rise: .03, fall: .5, cut: 1200 + 2200 * x, spread: 0 }); } }
      else for (const [i, j] of [[3, 1], [6, 2], [9, 3]]) strike((next && i > 5 ? next : notes)[j], t + i * STEP + late(), .05, -.25);
    }
    let at = ctx.currentTime + .1, count = 0;
    return { out, until(end) { // end초까지의 소리를 미리 예약
      while (at < end) { const [part, a, b] = FORM[(count >> 3) % FORM.length], i = count % 8; block(part[i], at, a + (b - a) * i / 7, !count); at += BLOCK; count++; } } };
  }

  const KEY = 'solar-explorer-volume';
  let vol = .8; try { const v = parseFloat(localStorage.getItem(KEY)); if (v >= 0 && v <= 1) vol = v; } catch { /* 저장할 수 없는 환경 */ }
  const level = () => 1.3 * vol * vol;                    // 귀에 고르게 느껴지도록 제곱
  let ctx = null, song = null, on = false, timer = 0, rest = 0;
  const feed = () => song.until(ctx.currentTime + 4);
  function wake() { clearTimeout(rest); ctx.resume(); clearInterval(timer); timer = setInterval(feed, 1000); feed(); }
  function sleep() { clearInterval(timer); ctx.suspend(); }
  function set(next) {
    on = next;
    if (!ctx) { if (!on) return on; const A = window.AudioContext || window.webkitAudioContext; if (!A) return on = false; ctx = new A(); song = build(ctx); song.out.gain.value = 0; }
    if (on) wake(); const g = song.out.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(on ? level() : 0, t, .25); // 부드럽게 켜고 끕니다
    if (!on) rest = setTimeout(sleep, 1500);
    return on;
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (ctx && on) document.hidden ? sleep() : wake(); }); // 다른 탭을 보는 동안은 쉽니다
  function volume(v) { vol = Math.min(1, Math.max(0, v)); try { localStorage.setItem(KEY, vol); } catch { /* 저장할 수 없는 환경 */ } if (on) { const g = song.out.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(level(), t, .05); } }
  return { set, build, volume, get vol() { return vol; }, get on() { return on; }, get state() { return ctx?.state; } };
})();
