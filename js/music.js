// 4) 배경 음악: 녹음 파일 없이 브라우저가 실시간으로 만듭니다. 화음과 종소리의 순서는 들을 때마다 다릅니다.
const Music = (() => {
  const hz = n => 440 * 2 ** ((n - 69) / 12), pick = a => a[Math.floor(Math.random() * a.length)];
  // 낮은 음부터 넓게 벌린 화음 (MIDI 번호). 어느 순서로 이어져도 어울리는 네 가지
  const CHORDS = [[38, 45, 54, 61, 64], [35, 42, 54, 57, 61], [31, 43, 50, 59, 66], [33, 45, 52, 59, 64]], BELLS = [74, 76, 78, 81, 83, 86, 88, 90], SPAN = 15;

  // ctx는 실제 재생용이거나 점검용(OfflineAudioContext)
  function build(ctx) {
    const out = ctx.createGain(), limit = ctx.createDynamicsCompressor(), room = ctx.createConvolver(), wet = ctx.createGain(), dry = ctx.createGain(), rate = ctx.sampleRate;
    out.connect(limit); const loud = ctx.createGain(); loud.gain.value = 1.35 / 2; limit.connect(loud);
    // 볼륨을 끝까지 올려도 찢어지지 않도록 큰 소리만 둥글게 눌러 줍니다
    const soft = ctx.createWaveShaper(), curve = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const u = (i / 2048 - 1) * 2, a = Math.abs(u); curve[i] = Math.sign(u) * (a < .6 ? a : .6 + .35 * Math.tanh((a - .6) / .35)); }
    soft.curve = curve; loud.connect(soft); soft.connect(ctx.destination); limit.threshold.value = -16; limit.ratio.value = 5;
    // 넓은 공간의 울림: 서서히 잦아드는 잡음
    const n = rate * 6, ir = ctx.createBuffer(2, n, rate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const u = i / n; y += (Math.random() * 2 - 1 - y) * (.5 - .42 * u); d[i] = y * (1 - u) ** 2.6 * Math.min(1, i / (rate * .03)); } }
    room.buffer = ir; wet.gain.value = .9; dry.gain.value = .5; room.connect(wet); wet.connect(out); dry.connect(out);
    const bus = ctx.createGain(); bus.connect(room); bus.connect(dry);
    // 우주 바람: 낮게 거른 잡음이 천천히 오르내립니다
    const len = rate * 8, noise = ctx.createBuffer(1, len, rate), d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), air = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    src.buffer = noise; src.loop = true; low.type = 'lowpass'; low.frequency.value = 320; low.Q.value = 1.5; air.gain.value = .02; lfo.frequency.value = .045; depth.gain.value = 170;
    lfo.connect(depth); depth.connect(low.frequency); src.connect(low); low.connect(air); air.connect(bus); src.start(); lfo.start();

    function voice(f, t, hold, level, type, pan, rise = 4) {
      const g = ctx.createGain(), p = ctx.createStereoPanner(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(3200, t + hold * .6); lp.frequency.linearRampToValueAtTime(700, t + hold + 7);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + rise); g.gain.setValueAtTime(level, t + hold); g.gain.linearRampToValueAtTime(0, t + hold + 7); p.pan.value = pan;
      for (const cents of [-5, 5]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = cents + Math.random() * 2; o.connect(lp); o.start(t); o.stop(t + hold + 7.1); }
      lp.connect(g); g.connect(p); p.connect(bus);
    }
    function bell(t) { const f = hz(pick(BELLS)), p = ctx.createStereoPanner(); p.pan.value = Math.random() * 1.4 - .7; p.connect(bus);
      for (const [k, a, s] of [[1, .16, 5], [2.01, .045, 2.6], [3.98, .015, 1.2]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .02); g.gain.exponentialRampToValueAtTime(1e-4, t + s); o.connect(g); g.connect(p); o.start(t); o.stop(t + s + .1); } }

    let chordAt = ctx.currentTime + .1, bellAt = chordAt + .6, last = null;
    return { out, until(end) { // end초까지의 소리를 미리 예약
      while (chordAt < end) { const c = last ? pick(CHORDS.filter(x => x !== last)) : CHORDS[0]; const rise = last ? 4 : 1; last = c; // 작은 스피커에서도 들리도록 위쪽 음은 한 옥타브 높여 겹칩니다
        c.forEach((m, i) => { const pan = i ? (i % 2 ? -.45 : .45) : 0; voice(hz(m), chordAt, SPAN - 2, i ? .07 : .08, i ? 'triangle' : 'sine', pan, rise); if (i > 1) voice(hz(m + 12), chordAt, SPAN - 2, .075, 'triangle', -pan, rise * 1.3); }); chordAt += SPAN; }
      while (bellAt < end) { bell(bellAt); if (Math.random() < .35) bell(bellAt + .45); bellAt += 3.5 + Math.random() * 6; } } };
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
