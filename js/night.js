// 3-9) 지구의 밤하늘 화면: 장소와 날짜를 골라 땅에서 하늘을 올려다봅니다. 위치 계산은 almanac.js, 별 목록은 stars.js가 맡습니다.
const makeNight = ({ S, $, gl, cam, calm, node, byId, size, floor, roof, bar, panel, toast, ball, dpr, fly }) => {
  const A = Almanac, V3 = THREE.Vector3, RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, wrap = a => a - 360 * Math.round(a / 360);
  const along = (t, x) => { let i = 0; while (i < t.length - 2 && x > t[i + 1][0]) i++; const [a, b] = [t[i], t[i + 1]]; return a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0]), 0, 1); };
  const PLACES = { seoul: ['서울', 37.57, 126.98, 'Asia/Seoul'], busan: ['부산', 35.18, 129.08, 'Asia/Seoul'], jeju: ['제주', 33.5, 126.53, 'Asia/Seoul'], goseong: ['고성(강원도 북쪽 끝)', 38.55, 128.4, 'Asia/Seoul'], pyongyang: ['평양', 39.03, 125.75, 'Asia/Pyongyang'], tokyo: ['도쿄', 35.68, 139.69, 'Asia/Tokyo'], cairo: ['카이로', 30.04, 31.24, 'Africa/Cairo'], london: ['런던', 51.51, -.13, 'Europe/London'], newyork: ['뉴욕', 40.71, -74.01, 'America/New_York'], quito: ['키토(적도)', -.18, -78.47, 'America/Guayaquil'], sydney: ['시드니', -33.87, 151.21, 'Australia/Sydney'], svalbard: ['롱이어비엔(북극권)', 78.22, 15.65, 'Arctic/Longyearbyen'] };
  const SCENES = {
    tonight: { name: '오늘 밤', place: 'seoul', hour: 21, look: [145, 36, 78], speed: 0, text: '지금 이 도시에서 고개를 들면 보이는 하늘이에요. 별과 행성, 달이 실제 자리에 있습니다. 날짜 칸에 생일을 넣어 그날 밤하늘을 볼 수도 있어요.' },
    solar: { name: '2035년 개기일식', place: 'goseong', t: Date.UTC(2035, 8, 2, 0, 43), on: 'sun', look: [0, 0, 3.2], speed: 1, text: '2035년 9월 2일 아침, 달이 해를 완전히 가려요. 한반도에서는 평양과 강원도 고성의 북쪽 끝을 지나갑니다.' },
    lunar: { name: '새해 첫날의 개기월식', place: 'seoul', t: Date.UTC(2028, 11, 31, 15, 0), on: 'moon', look: [0, 0, 2.6], speed: 2, text: '2029년 1월 1일 새벽, 보름달이 지구 그림자 속으로 들어가 붉게 물들어요. 지구 대기를 지나며 휘어진 붉은 빛만 달에 닿기 때문입니다.' },
    meet: { name: '목성과 토성의 대근접', place: 'seoul', t: Date.UTC(2020, 11, 21, 9, 10), on: 'jupiter', look: [0, 0, .42], speed: 0, text: '2020년 12월 21일 저녁, 목성과 토성이 보름달 지름의 5분의 1쯤 되는 거리까지 붙었어요. 이렇게 가까이 모인 것은 약 400년 만이었습니다.' },
    spin: { name: '북극성을 도는 별들', place: 'seoul', hour: 20, look: [0, 38, 80], speed: 2, text: '지구가 자전해서 별들이 북극성을 중심으로 도는 것처럼 보여요. 북극성은 자전축이 가리키는 쪽에 있어서 거의 움직이지 않습니다.' },
    south: { name: '남반구의 밤하늘', place: 'sydney', hour: 23, look: [180, 38, 80], speed: 0, text: '시드니에서 남쪽을 본 하늘이에요. 한국에서는 볼 수 없는 남십자자리와 알파 센타우리가 있고, 북쪽으로 돌아보면 오리온자리가 거꾸로 서 있습니다.' },
    white: { name: '해가 지지 않는 밤', place: 'svalbard', t: Date.UTC(2027, 5, 20, 20), on: 'sun', look: [0, 0, 85], speed: 3, text: '북극권의 여름에는 해가 지평선 위를 빙글빙글 돌기만 하고 지지 않아요. 이 도시에서는 넉 달 가까이 이어집니다.' },
  };
  const SPEEDS = [[1, '실시간'], [60, '1초에 1분'], [600, '1초에 10분'], [3600, '1초에 1시간'], [0, '매일 같은 시각']];
  const IDS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'], DIRS = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  let id = 'tonight', place = 'seoul', az = 180, alt = 32, fov = 78, sel = null, lines = true, fresh = true, aim = null, now = null, made = false, clock = 0, hop = 0, last = null, said = '', rowsKey = '';
  const site = () => ({ lat: PLACES[place][1], lon: PLACES[place][2] });

  // ── 그 도시의 시계
  const clocks = {};
  const local = ms => { const z = PLACES[place][3], f = clocks[z] ??= new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }), p = {}; for (const x of f.formatToParts(ms)) p[x.type] = +x.value; return p; };
  const shift = ms => { const p = local(ms); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000; };
  const utc = (y, m, d, min) => { const l = Date.UTC(y, m - 1, d, 0, min); return l - shift(l - shift(l)); };
  const two = x => String(x).padStart(2, '0');

  // ── 그리기 준비
  const eye = new THREE.PerspectiveCamera(60, 1, .1, 1000), stage = new THREE.Scene(), front = new THREE.Scene(), bodies = {};
  let sky, land, stars, spots, web;
  const LIFT = `vec3 lift(vec3 d){float h=degrees(asin(clamp(d.y,-1.,1.)));if(h<-2.)return d;float r=radians(1.02/60./tan(radians(h+10.3/(h+5.11))));return normalize(d+vec3(0.,r*sqrt(max(0.,1.-d.y*d.y)),0.));}`;
  const lift = d => { const h = Math.asin(clamp(d[1], -1, 1)) / RAD; if (h < -2) return d; const r = 1.02 / 60 / Math.tan((h + 10.3 / (h + 5.11)) * RAD) * RAD, e = [d[0], d[1] + r * Math.sqrt(Math.max(0, 1 - d[1] * d[1])), d[2]], l = A.len(e); return e.map(x => x / l); };
  const RAY = 'varying vec3 r;uniform mat4 inv;void main(){vec4 p=inv*vec4(position.xy,.5,1.);r=p.xyz/p.w;gl_Position=vec4(position.xy,0.,1.);}';
  const HILL = `float hill(vec3 d){vec2 h=normalize(d.xz);return .004+.030*pow(fbm(vec3(h*2.6,3.)),1.6)+.006*vn(vec3(h*42.,8.))+.0022*vn(vec3(h*260.,5.));}`;
  function make() {
    made = true;
    const U = { inv: { value: new THREE.Matrix4() }, px: { value: .001 }, day: { value: 0 }, eq: { value: 0 }, ring: { value: 0 }, cover: { value: 0 }, wide: { value: 1 }, rs: { value: .0047 }, rm: { value: .0045 }, moonlit: { value: 0 }, halo: { value: 0 }, mw: { value: 0 }, sunD: { value: new V3() }, moonD: { value: new V3() }, gal: { value: new THREE.Matrix3() } };
    const full = frag => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: RAY, fragmentShader: `varying vec3 r;uniform float px,day,eq,ring,cover,wide,rs,rm,moonlit,halo,mw;uniform vec3 sunD,moonD;uniform mat3 gal;${Surfaces.NOISE}${HILL}
      vec3 air(vec3 d){float y=max(d.y,0.);vec3 blue=mix(vec3(.60,.75,.90),vec3(.12,.30,.63),pow(y,.45));
        float side=.5+.5*dot(normalize(d.xz),normalize(sunD.xz+1e-5)),low=smoothstep(-15.,-3.,eq)*(1.-smoothstep(3.,16.,eq));
        vec3 c=mix(mix(vec3(.040,.047,.075),vec3(.012,.017,.036),smoothstep(0.,.7,y))+vec3(.022,.034,.062)*moonlit,blue,day);
        float g=mix(exp(-y*5.5)*side*side,exp(-y*9.)*.75,ring);c+=low*(vec3(.95,.42,.14)*g+vec3(.10,.07,.16)*exp(-y*3.)*side*(1.-ring))*mix(.75,.5,day);return c;}
      ${frag}`, depthTest: false, depthWrite: false, transparent: true })); m.frustumCulled = false; return m; };
    sky = full(`void main(){vec3 d=normalize(r),c=air(d);float a=length(d-sunD),m=length(d-moonD);
      if(mw>.01){vec3 g=gal*d;float k=.5+.5*g.x,b=g.z+.05*(fbm(g*3.)-.5),n=fbm(g*7.+2.);float v=exp(-abs(b)/(.07+.10*k*k))*(.30+.70*k)*(.45+1.1*n);
        v*=1.-.75*smoothstep(.42,.62,fbm(g*5.+9.))*exp(-abs(b-.01)/.05)*k;c+=vec3(.30,.29,.33)*v*mw*smoothstep(0.,.25,d.y+.05);}
      float up=smoothstep(rm-px,rm+px,m),x=min(a/rs,1.),disc=1.-smoothstep(rs-px,rs+px,a),lit=1.-cover;
      vec3 tone=mix(vec3(1.,.42,.16),vec3(1.,.95,.84),smoothstep(-.02,.22,sunD.y));
      c+=tone*disc*up*(.35+.75*sqrt(1.-x*x*.98));
      float gs=min(.10,wide*.16);c+=tone*pow(lit,.4)*(.75*exp(-max(a-rs,0.)/gs)+.35*exp(-a*3.5)*smoothstep(.05,.4,wide))*step(0.,sunD.y+.06);
      float C=smoothstep(.997,1.,cover);if(C>0.){vec3 s=normalize(cross(sunD,vec3(0.,1.,0.))),t=cross(s,sunD),q=(d-sunD)/rs;float h=atan(dot(q,t),dot(q,s)),w=length(q);
        float ray=.55+.9*fbm(vec3(cos(h)*2.2,sin(h)*2.2,w*.25));c+=C*up*vec3(.92,.95,1.)*(1.1*exp(-(w-1.)*3.2)+.42*ray*ray*pow(max(w,1.),-2.4));
        c+=C*up*vec3(1.,.25,.30)*exp(-max(w-1.,0.)*40.)*.7*smoothstep(.45,.7,vn(vec3(cos(h)*5.,sin(h)*5.,1.)));}
      c+=vec3(.75,.80,.95)*halo*(.30*exp(-max(m-rm,0.)/min(.035,wide*.06))+.06*exp(-m*6.));
      c+=(h31(vec3(gl_FragCoord.xy,1.))-.5)/200.;gl_FragColor=vec4(c,1.);}`); sky.renderOrder = -10; stage.add(sky);
    land = full(`void main(){vec3 d=normalize(r);float h=hill(d),k=1.-smoothstep(h-px,h+px,d.y);if(k<=0.)discard;float n=fbm(vec3(normalize(d.xz)*18.,d.y*60.));
      vec3 c=mix(vec3(.006,.007,.010)+vec3(.010,.013,.019)*moonlit,vec3(.13,.17,.10)*(.6+.8*n),day)+.05*air(vec3(d.x,.02,d.z));c=mix(c,air(vec3(d.x,.0,d.z))*.55,.35*smoothstep(-.03,h,d.y));gl_FragColor=vec4(c,k);}`); front.add(land);
    const tone = bv => { const t = clamp(bv, -.3, 1.9); return t < .3 ? [.72 + .28 * (t + .3) / .6, .82 + .16 * (t + .3) / .6, 1] : t < .8 ? [1, .98 - .06 * (t - .3) / .5, 1 - .18 * (t - .3) / .5] : [1, .92 - .26 * (t - .8) / 1.1, .82 - .42 * (t - .8) / 1.1]; };
    const SV = `attribute float mag;attribute vec3 tone;uniform float lim,dpr,time;varying vec4 vC;${LIFT}
      void main(){vec3 d=lift(normalize(mat3(modelMatrix)*position));float h=max(d.y,.01),m=mag+.16*(1./(h+.03)-1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(d*100.,1.);float tw=1.+.30*sin(time*(5.+fract(mag*77.)*6.)+position.x*900.)*exp(-h*4.);
        gl_PointSize=dpr*clamp(3.1+1.75*(4.4-m),2.4,17.);vC=vec4(tone,clamp((lim-m)*.42+.25,0.,1.)*step(m,lim)*clamp(1.45-.13*m,.55,1.)*tw);if(d.y<-.02)gl_Position=vec4(0.,0.,9.,1.);}`;
    const SF = 'varying vec4 vC;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float k=exp(-r*5.)+.9*smoothstep(.16,.03,r);gl_FragColor=vec4(mix(vC.rgb,vec3(1.),smoothstep(.10,.0,r)*.6)*k*vC.a,1.);}';
    const su = { lim: { value: 6 }, dpr: { value: dpr }, time: { value: 0 } }, dots = n => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('mag', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('tone', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: su, vertexShader: SV, fragmentShader: SF, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false })); p.frustumCulled = false; p.matrixAutoUpdate = false; stage.add(p); return p; };
    const unit = (ra, de) => { const a = ra / 100 * RAD, d = de / 100 * RAD; return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]; };
    const Z = STARS.S, n = Z.length / 4; stars = dots(n); stars.u = su; stars.dir = [];
    for (let i = 0; i < n; i++) { const p = unit(Z[i * 4], Z[i * 4 + 1]); stars.dir.push(p); stars.geometry.attributes.position.setXYZ(i, ...p); stars.geometry.attributes.mag.setX(i, Z[i * 4 + 2] / 10); stars.geometry.attributes.tone.setXYZ(i, ...tone(Z[i * 4 + 3] / 10)); }
    spots = dots(IDS.length);
    IDS.forEach((k, i) => { const c = new THREE.Color(byId[k].color); spots.geometry.attributes.tone.setXYZ(i, .4 + .6 * c.r, .4 + .6 * c.g, .4 + .6 * c.b); });
    // 별자리 선: 휘어 보이지 않도록 긴 선은 나눠 긋습니다
    const seg = []; for (const c of STARS.C) { c.dir = unit(c[1], c[2]); for (const l of c[4]) for (let i = 0; i + 3 < l.length; i += 2) { const a = unit(l[i], l[i + 1]), b = unit(l[i + 2], l[i + 3]), ang = A.angle(a, b), k = Math.max(1, Math.ceil(ang / .08)), e = Math.min(.012, ang * .15) / ang; const at = t => { const q = a.map((x, j) => x + (b[j] - x) * t), s = A.len(q); return q.map(x => x / s); };
      for (let j = 0; j < k; j++) seg.push(...at(e + (1 - 2 * e) * j / k), ...at(e + (1 - 2 * e) * (j + 1) / k)); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(seg), 3));
    web = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { a: { value: .4 } }, vertexShader: `${LIFT}void main(){vec3 d=lift(normalize(mat3(modelMatrix)*position));gl_Position=projectionMatrix*viewMatrix*vec4(d*100.,1.);}`, fragmentShader: 'uniform float a;void main(){gl_FragColor=vec4(.45,.62,.85,1.)*a;}', transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false })); web.frustumCulled = false; web.matrixAutoUpdate = false; stage.add(web);
    for (const k of ['moon', ...IDS]) {
      const b = byId[k], m = Surfaces.body(b), solid = k === 'saturn'; m.transparent = true; m.depthTest = m.depthWrite = solid; if (!solid) m.blending = THREE.AdditiveBlending;
      if (k === 'moon') { m.defines.BUMP = '.06'; Object.assign(m.uniforms, { off: { value: new V3() }, axis: { value: new V3() }, um: { value: 2.6 }, pen: { value: 4.6 }, red: { value: 1 } }); // 월식: 달 표면의 각 점이 지구 그림자에 들었는지 봅니다
        m.fragmentShader = 'uniform vec3 off,axis;uniform float um,pen,red;\n' + m.fragmentShader.replace('gl_FragColor=vec4(pow(', 'vec3 sp=off+p;float sh=dot(sp,axis);if(sh>0.){float sr=length(sp-axis*sh);c*=vec3(.42,.105,.035)*red*(.40+.75*smoothstep(.2,1.,sr/um))*(1.-smoothstep(um*.97,um*1.05,sr))+pow(smoothstep(um*.985,pen,sr),.24);}gl_FragColor=vec4(pow('); }
      const o = bodies[k] = { mesh: new THREE.Mesh(ball, m) }; o.mesh.renderOrder = k === 'moon' ? 5 : 2; o.mesh.frustumCulled = false; stage.add(o.mesh);
      if (solid) { o.ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.3, 180, 1), Surfaces.rings()); o.ring.renderOrder = 3; o.ring.frustumCulled = false; stage.add(o.ring); }
    }
  }

  // ── 이름표
  const box = document.createElement('div'); box.id = 'ntags'; box.hidden = true; $('gtags').after(box);
  const tag = (text, cls) => { const e = document.createElement('span'); e.className = 'tag ' + cls; e.textContent = text; e.style.display = 'none'; box.append(e); return e; };
  const labels = [...DIRS.map((n, i) => ({ el: tag(n, 'way'), way: i, w: n.length * 15 })), ...['sun', 'moon', ...IDS].map(k => ({ el: tag(byId[k].name, ''), id: k, w: byId[k].name.length * 15 })), ...STARS.C.map(c => ({ el: tag(c[0], 'con'), con: c, w: c[0].length * 13 })), ...Object.entries(STARS.N).map(([i, n]) => ({ el: tag(n, 'star'), star: +i, w: n.length * 13 }))];

  // ── 한 순간의 하늘을 계산합니다
  const m4 = m => new THREE.Matrix4().set(...m[0], 0, ...m[1], 0, ...m[2], 0, 0, 0, 0, 1), mm = (a, b) => a.map(r => [0, 1, 2].map(j => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
  const dirOf = (a, h) => { const c = Math.cos(h * RAD); return [Math.sin(a * RAD) * c, Math.sin(h * RAD), -Math.cos(a * RAD) * c]; }, polar = d => [(Math.atan2(d[0], -d[2]) / RAD + 360) % 360, Math.asin(clamp(d[1], -1, 1)) / RAD];
  function sense() {
    const s = A.at(S.t, site()), P = A.precess(s.T), Q = mm(s.hor, P), o = { s, P, Q, at: {} };
    const put = (k, v, more) => { const l = A.len(v), h = A.mul(s.hor, v).map(x => x / l), d = lift(h); o.at[k] = { v, d, dist: l, p: polar(d), ...more }; };
    put('sun', s.sun, { mag: -26.7 }); put('moon', s.moon); for (const k of IDS) { const q = A.planet(byId[k], S.t, s, P); put(k, q.v, { mag: q.mag, helio: q.helio }); }
    o.solar = A.solar(s); o.lunar = A.lunar(s); o.lit = (1 - Math.cos(A.angle(s.sunE, s.moonE))) / 2; o.at.moon.mag = -12.7 + 2.5 * Math.log10(1 / Math.max(.002, o.lit ** 1.6));
    const sa = o.at.sun.p[1], hid = o.solar.cover; o.eq = Math.min(sa, along([[-5.7, -5.5], [-4, -2], [-3, 1], [-2, 6], [-1, 12], [-.4, 60]], Math.log10(Math.max(1 - hid, 2e-6)))); o.eclipse = sa > -.6 ? hid : 0;
    const inU = clamp((o.lunar.umbra + A.RM - o.lunar.off) / (2 * A.RM), 0, 1); o.dark = o.at.moon.p[1] > 0 ? inU : 0;
    o.moonB = o.lit ** 2 * (1 - .97 * inU) * sm(-1, 25, o.at.moon.p[1]);
    o.lim = Math.min(6.3, along([[-18, 6.3], [-12, 4.8], [-8, 2.6], [-5.5, .9], [-3, -1.2], [0, -3.4], [8, -4.3]], o.eq)) - 1.3 * o.moonB * sm(-6, -14, o.eq) + (fov < 40 ? .7 * Math.log2(40 / fov) : 0) * sm(2, -8, o.eq);
    return o;
  }
  const where = k => typeof k === 'number' ? lift(A.mul(now.Q, stars.dir[k])) : now.at[k]?.d;

  function step(dt) {
    clock += dt;
    if (S.playing) { const sign = S.back ? -1 : 1, r = SPEEDS[S.speed][0]; if (r) S.t += sign * r * (slow() ? 10 / r : 1) * dt * 1000; else { hop += dt; while (hop > .2) { hop -= .2; S.t += sign * 864e5; } } S.t = clamp(S.t, Date.UTC(1000, 0, 1), Date.UTC(3000, 0, 1)); }
    now = sense();
    if (sel !== null) { const p = polar(where(sel)); // 고른 천체를 따라갑니다
      if (last) { az += wrap(p[0] - last[0]); alt += p[1] - last[1]; } last = p;
      if (aim) { const k = calm ? 1 : 1 - Math.exp(-dt * 4); az += wrap(p[0] - az) * k; alt += (p[1] - alt) * k; if (aim.fov) fov *= (aim.fov / fov) ** k; aim.t += dt; if (aim.t > 2.5 || calm) aim = null; } }
    else last = null;
    az = (az + 360) % 360; alt = clamp(alt, -8, 89.5); draw();
  }
  const slow = () => SPEEDS[S.speed][0] > 10 && now && now.eclipse > .9985; // 개기일식의 순간은 천천히

  function draw() {
    const [W, H] = size(), o = now, U = sky.material.uniforms; if (cam.view) eye.view = { ...cam.view };
    eye.fov = fov; eye.aspect = W / H; eye.near = .1; eye.far = 1000; eye.updateProjectionMatrix(); eye.position.set(0, 0, 0); eye.up.set(0, 1, 0); eye.lookAt(new V3(...dirOf(az, alt))); eye.updateMatrixWorld();
    const pix = 2 * Math.tan(fov * RAD / 2) / H, sun = o.at.sun, moon = o.at.moon, sep = A.angle(sun.d, moon.d) / RAD, big = 1 + 1.6 * sm(12, 50, fov) * sm(3, 12, sep) * (1 - sm(0, .02, o.dark));
    U.inv.value.multiplyMatrices(eye.matrixWorld, eye.projectionMatrixInverse); U.px.value = pix * .75; U.eq.value = o.eq; U.day.value = sm(-17, 9, o.eq) ** 2.4; U.cover.value = o.solar.cover; U.ring.value = sm(.98, .9999, o.eclipse); U.wide.value = fov * RAD; U.rs.value = o.solar.rs * big; U.rm.value = o.solar.rm * big;
    U.moonlit.value = o.moonB; U.halo.value = o.moonB * (1 - U.day.value) * (moon.p[1] > -1 ? 1 : 0); U.sunD.value.set(...sun.d); U.moonD.value.set(...moon.d); U.mw.value = sm(4.2, 6.2, Math.min(6.3, o.lim)) * sm(2, 25, fov);
    // 은하 좌표: x는 은하 중심, z는 은하 북극
    const G = [[-.0548755604, -.8734370902, -.4838350155], [.4941094279, -.4448296300, .7469822445], [-.8676661490, -.1980763734, .4559837762]], T = [0, 1, 2].map(i => [0, 1, 2].map(j => o.Q[j][i])), g = mm(G, T); U.gal.value.set(...g[0], ...g[1], ...g[2]);
    for (const p of [stars, web]) p.matrix.copy(m4(o.Q)); stars.u.lim.value = o.lim; stars.u.time.value = calm ? 0 : clock; web.visible = lines && fov > 3; web.material.uniforms.a.value = .62 * sm(1.5, 5.5, o.lim) * sm(3, 12, fov);
    spots.matrix.copy(m4(o.s.hor)); const E = o.Q.map(r => [r[0], r[1] * Math.cos(A.E0) + r[2] * Math.sin(A.E0), -r[1] * Math.sin(A.E0) + r[2] * Math.cos(A.E0)]); // J2000 황도 → 지평
    const qB = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(E[0][0], E[1][0], E[2][0]), new V3(E[0][2], E[1][2], E[2][2]), new V3(-E[0][1], -E[1][1], -E[2][1]))), Y = new V3(0, 1, 0), rot = new THREE.Quaternion(), inv = new THREE.Quaternion();
    for (const k of ['moon', ...IDS]) {
      const b = byId[k], q = o.at[k], B = bodies[k], R = b.R / q.dist * (k === 'moon' ? big : 1), pxr = q.px = R / pix, m = B.mesh, i = IDS.indexOf(k);
      if (i >= 0) { const e = q.v, l = q.dist; spots.geometry.attributes.position.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); spots.geometry.attributes.mag.setX(i, pxr > 3 ? 99 : q.mag); }
      m.visible = pxr > 1.2 && q.p[1] > -3; if (B.ring) B.ring.visible = m.visible; if (!m.visible) continue;
      let ang = Motion.spin(b, S.t); if (k === 'moon') { const c = new V3(...A.mul(o.s.hor, o.s.moonE)).applyQuaternion(inv.copy(qB).invert()); ang = Math.atan2(-c.z, c.x) + Math.PI; }
      const base = qB.clone().multiply(node[k].axis); m.quaternion.copy(base).multiply(rot.setFromAxisAngle(Y, ang)); m.position.set(...q.d).multiplyScalar(100); m.scale.setScalar(R * 100); m.scale.y *= b.flat || 1;
      const toSun = new V3(...A.mul(o.s.hor, k === 'moon' ? A.sub(o.s.sunE, o.s.moonE) : q.helio.map(x => -x))).normalize(), back = new V3(...q.d).multiplyScalar(-Math.min(3000, q.dist / b.R));
      const feed = (mesh, r) => { inv.copy(r).invert(); const u = mesh.material.uniforms; u.sunL.value.copy(toSun).applyQuaternion(inv); u.camL.value.copy(back).applyQuaternion(inv); u.time.value = 0; u.dim.value = 1; u.fine.value = clamp(pxr / 40, 0, 1); };
      feed(m, m.quaternion); if (B.ring) { B.ring.position.copy(m.position); B.ring.scale.setScalar(R * 100); B.ring.quaternion.copy(base).multiply(rot.setFromAxisAngle(new V3(1, 0, 0), -Math.PI / 2)); feed(B.ring, base); }
      if (k === 'moon') { const u = m.material.uniforms; inv.copy(m.quaternion).invert(); u.off.value.set(...A.mul(o.s.hor, o.s.moonE).map(x => x / A.RM)).applyQuaternion(inv); u.axis.value.set(...A.mul(o.s.hor, o.lunar.axis)).applyQuaternion(inv); u.um.value = o.lunar.umbra / A.RM; u.pen.value = o.lunar.pen / A.RM; u.red.value = .22 + 1.28 * sm(.7, 1, o.dark); }
    }
    spots.geometry.attributes.position.needsUpdate = spots.geometry.attributes.mag.needsUpdate = true;
    cam.layers.set(0); gl.render(stage, eye); gl.autoClear = false; gl.render(front, eye); gl.autoClear = true; names(W, H, pix);
  }

  const v = new V3();
  function names(W, H, pix) {
    const used = [], o = now;
    for (const l of labels) {
      let d, ok = true, gap = 12, r = 0;
      if (l.way != null) { d = dirOf(l.way * 45, .2); gap = 10; ok = fov > 8 && (l.way % 2 === 0 || fov < 100); }
      else if (l.id) { d = o.at[l.id].d; ok = d[1] > .01 && (l.id === 'sun' || l.id === 'moon' ? true : o.at[l.id].mag < Math.max(o.lim, sel === l.id ? 99 : -9)); r = l.id === 'sun' ? sky.material.uniforms.rs.value / pix : o.at[l.id].px * (l.id === 'saturn' ? 2.2 : 1); if (r > H * .35) ok = false; }
      else if (l.star != null) { d = where(l.star); ok = d[1] > .03 && STARS.S[l.star * 4 + 2] / 10 < o.lim - 1.2; }
      else { ok = lines && o.lim > 3 && fov > 12 && (l.con[3] < 2 || fov < 60); if (ok) { d = A.mul(o.Q, l.con.dir); ok = d[1] > .06; } gap = -10; }
      let x, y; if (ok) { v.set(...d).project(eye); x = (v.x + 1) * W / 2; y = (1 - v.y) * H / 2 + r + gap - 6; ok = v.z < 1 && x > 24 && x < W - 24 && y > roof() && y < floor() - 24 && A.dot(d, dirOf(az, alt)) > 0 && !used.some(u => Math.abs(u[0] - x) < (u[2] + l.w) / 2 + 6 && Math.abs(u[1] - y) < 21); }
      l.el.style.display = ok ? '' : 'none'; if (ok) { used.push([x, y, l.w]); l.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translateX(-50%)`; }
    }
  }

  // ── 글자
  const way = a => DIRS[Math.round(a / 45) % 8] + '쪽', high = p => p[1] < -.3 ? '지평선 아래' : `${way(p[0])}, 높이 ${Math.max(0, Math.round(p[1]))}°`;
  const phase = e => ['초승달 전(삭)', '초승달', '상현달', '차오르는 달', '보름달', '기우는 달', '하현달', '그믐달'][e < 8 || e > 352 ? 0 : e < 80 ? 1 : e < 100 ? 2 : e < 172 ? 3 : e < 188 ? 4 : e < 260 ? 5 : e < 280 ? 6 : 7];
  function story() {
    const o = now, up = o.at.sun.p[1] > -.6;
    if (o.eclipse >= 1) return '개기일식이에요! 해가 완전히 가려져 평소에는 보이지 않던 코로나가 드러나고, 낮인데도 밝은 행성과 별이 보입니다.';
    if (o.eclipse > .002) return `달이 해의 ${Math.min(99.9, o.eclipse * 100).toFixed(o.eclipse > .99 ? 1 : 0)}%를 가렸어요. 실제로 볼 때는 꼭 태양 관측용 안경을 써야 합니다.`;
    if (o.dark >= 1) return '개기월식이에요. 달 전체가 지구 그림자에 들어가 붉게 보입니다.'; if (o.dark > 0) return '달이 지구의 그림자에 가려지고 있어요. 그림자의 가장자리가 둥근 것은 지구가 둥글기 때문이에요.';
    if (fresh && id !== 'tonight') return SCENES[id].text;
    if (typeof sel === 'number') { const bv = STARS.S[sel * 4 + 3] / 10, T = 4600 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62)); return `표면이 약 ${(Math.round(T / 500) * 500).toLocaleString('ko-KR')}도인 별이에요. ${bv < .1 ? '뜨거워서 푸르스름하게' : bv < .6 ? '하얗게' : bv < 1.1 ? '노르스름하게' : '별치고는 차가워서 붉게'} 보입니다.`; }
    if (sel) return sel === 'moon' && o.lit < .01 ? '해와 같은 쪽에 있어 보이지 않는 달이에요. 밝은 면이 모두 반대편을 향합니다.' : o.at[sel].p[1] < -.3 ? '지금은 지평선 아래에 있어요. 시각을 옮기면 떠오르는 모습을 볼 수 있습니다.' : sel === 'moon' ? '햇빛을 반사해서 빛나요. 지구를 도는 동안 밝은 면이 보이는 각도가 달라져, 약 29.5일마다 모양이 되풀이됩니다.' : byId[sel].text;
    if (id === 'tonight' && up) return '해가 떠 있어서 별이 보이지 않아요. 시각을 밤으로 옮겨 보세요.'; return SCENES[id].text;
  }
  function live() {
    if (!now) return; const p = local(S.t), day = `${String(p.year).padStart(4, '0')}-${two(p.month)}-${two(p.day)}`, hm = `${two(p.hour)}:${two(p.minute)}`; if (document.activeElement !== $('date') && $('date').value !== day) $('date').value = day; $('hour').textContent = hm; $('rate').textContent = slow() ? '1초에 10초' : SPEEDS[S.speed][1] + (S.back ? ' 거꾸로' : '');
    if (document.activeElement !== $('when') || S.playing) $('when').value = p.hour * 60 + p.minute; $('clock').textContent = hm; $('when').setAttribute('aria-valuetext', hm);
    const s = story(); if (s !== said) $('text').textContent = said = s; const o = now, q = sel !== null && (typeof sel === 'number' ? { p: polar(where(sel)), mag: STARS.S[sel * 4 + 2] / 10 } : o.at[sel]), dist = q?.dist;
    const seen = IDS.filter(k => o.at[k].p[1] > 1 && o.at[k].mag < Math.min(o.lim, 5)).map(k => byId[k].name);
    const rows = q ? [['위치', high(q.p)], ...(sel === 'sun' || sel === 'moon' && o.dark ? [] : [['밝기', `${q.mag.toFixed(1)}등급`]]), ...(sel === 'moon' ? [['모양', phase(o.s.elong)], o.dark ? ['지구 그림자 속', `${Math.round(o.dark * 100)}%`] : ['밝은 부분', `${Math.round(o.lit * 100)}%`]] : []), ...(dist ? [['지구에서', dist < 1e6 ? `${(Math.round(dist / 100) * 100).toLocaleString('ko-KR')}km` : `${(dist / 1e8).toFixed(2)}억 km`]] : [])]
      : [['해', high(o.at.sun.p)], ['달', `${phase(o.s.elong)}, ${o.at.moon.p[1] < -.3 ? '안 떠 있음' : way(o.at.moon.p[0])}`], ['보이는 행성', seen.join(', ') || '없음']];
    const key = rows.join(); if (key !== rowsKey) { rowsKey = key; $('info').replaceChildren(...rows.flatMap(([k, x]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = x; return [a, b]; })); }
  }
  function render() { now ??= sense(); $('name').textContent = sel === null || fresh ? SCENES[id].name : typeof sel === 'number' ? STARS.N[sel] || '이름 없는 별' : byId[sel].name; $('text').textContent = said = story(); $('seek').hidden = sel === null || typeof sel === 'number'; $('seek').textContent = '우주에서 보기'; $('nweb').setAttribute('aria-pressed', lines); $('nscene').value = id; $('nplace').value = place; rowsKey = ''; live(); }

  // ── 조작
  function choose(k, f) { sel = k; fresh = false; last = null; aim = k === null ? null : { fov: f, t: 0 }; panel(); }
  function scene(k) {
    id = SCENES[k] ? k : 'tonight'; const s = SCENES[id]; place = s.place; S.speed = s.speed; S.back = false; S.playing = !calm || !!s.on; sel = null; fresh = true; last = null; aim = null;
    if (s.t) S.t = s.t; else { const p = local(Date.now()); S.t = utc(p.year, p.month, p.day, s.hour * 60); }
    [az, alt, fov] = s.look; now = sense(); if (size()[0] < size()[1] && !s.on) fov = Math.min(95, fov + 10); if (s.on) { sel = s.on; [az, alt] = now.at[s.on].p; last = [az, alt]; } bar(); panel();
  }
  function hunt(kind) {
    const e = A.next(kind, S.t + 36e5, site()); if (!e) return toast('가까운 천 년 안에는 없어요'); S.t = e.t - (kind === 'sun' ? 18 : 90) * 6e4; S.speed = kind === 'sun' ? 1 : 2; S.playing = true; S.back = false; now = sense(); sel = kind; fresh = false; [az, alt] = now.at[kind].p; last = [az, alt]; aim = null; fov = kind === 'sun' ? 3.2 : 2.6;
    const p = local(e.t); toast(`${p.year}년 ${p.month}월 ${p.day}일 ${kind === 'sun' ? (e.cover >= 1 ? '개기일식' : '일식') : e.off + A.RM < e.umbra ? '개기월식' : '부분월식'}이에요`); bar(); panel();
  }
  $('nscene').replaceChildren(...Object.entries(SCENES).map(([k, s]) => new Option(s.name, k))); $('nplace').replaceChildren(...Object.entries(PLACES).map(([k, p]) => new Option(p[0], k)));
  $('nscene').onchange = e => { scene(e.target.value); e.target.blur(); };
  $('nplace').onchange = e => { const p = local(S.t); place = e.target.value; e.target.blur(); if (S.speed === 0 && sel === null || !S.playing) S.t = utc(p.year, p.month, p.day, p.hour * 60 + p.minute); now = sense(); last = null; if (sel !== null) aim = { t: 0 }; live(); }; // 같은 시계 시각의 하늘
  $('when').oninput = e => { const p = local(S.t); S.t = utc(p.year, p.month, p.day, +e.target.value); if (S.speed > 0 && S.playing) { S.playing = false; bar(); } now = sense(); live(); };
  $('nweb').onclick = () => { lines = !lines; $('nweb').setAttribute('aria-pressed', lines); };
  $('nsun').onclick = () => hunt('sun'); $('nmoon').onclick = () => hunt('moon');
  const N = { on: false, SPEEDS, step, live, render, scene, choose, hunt,
    leaveTo() { const k = sel; fly(k); }, clear() { if (sel !== null) choose(null); },
    turn(dx, dy) { aim = null; const k = fov / size()[1]; az -= dx * k / Math.max(.25, Math.cos(alt * RAD)); alt += dy * k; },
    zoom(f) { if (aim) aim.fov = 0; fov = clamp(fov * f, sel !== null && typeof sel !== 'number' ? .012 : .5, 100); },
    date(y, m, d) { const p = local(S.t); S.t = clamp(utc(y, m, d, p.hour * 60 + p.minute), Date.UTC(1000, 0, 1), Date.UTC(3000, 0, 1)); last = null; now = sense(); if (sel !== null) aim = { t: 0 }; live(); },
    pick(x, y, act) { // 가장 가까운 천체
      const [W, H] = size(); let best = null, bd = 26; const look = dirOf(az, alt), test = (k, d, r, bias) => { if (d[1] < 0 || A.dot(d, look) < 0) return; v.set(...d).project(eye); const e = Math.hypot((v.x + 1) * W / 2 - x, (1 - v.y) * H / 2 - y) - r + bias; if (e < bd) { bd = e; best = k; } };
      if (now) { for (const k of ['sun', 'moon', ...IDS]) if (k === 'sun' || k === 'moon' || now.at[k].mag < now.lim) test(k, now.at[k].d, k === 'sun' ? sky.material.uniforms.rs.value / (2 * Math.tan(fov * RAD / 2) / H) : now.at[k].px, -6); for (let i = 0; i < 900; i++) if (STARS.S[i * 4 + 2] / 10 < now.lim) test(i, where(i), 0, STARS.S[i * 4 + 2] / 10 * 2); }
      if (act) { if (best !== null) choose(best, typeof best === 'number' || fov < 20 ? 0 : best === 'sun' || best === 'moon' ? 4 : 0); else if (sel !== null) choose(null); } return best !== null; },
    enter(saved) { N.on = true; if (!made) make(); box.hidden = false; if (saved?.view) { ({ id, place, sel, lines } = saved); [az, alt, fov] = saved.view; now = sense(); last = null; } else scene('tonight'); },
    leave() { N.on = false; box.hidden = true; said = ''; aim = null; now = null; },
    save: () => ({ id, place, sel, lines, view: [az, alt, fov] }), get now() { return now; }, get view() { return [az, alt, fov, sel]; } };
  return N;
};
