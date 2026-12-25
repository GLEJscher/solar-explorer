// 3-1) 천체 표면: 이미지 파일 없이 전부 셰이더로 그립니다.
const Surfaces = (() => {
  const NOISE = `
  float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
  float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
  float craters(vec3 p,float seed){vec3 i=floor(p),f=fract(p);float s=0.;
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),c=i+g+seed;
      vec3 o=vec3(h31(c),h31(c+17.),h31(c+43.));float r=.12+.38*pow(h31(c+71.),3.);float d=length(g+o-f)/r;
      if(d<1.5)s+=r*(smoothstep(.55,1.,d)*(1.-smoothstep(1.,1.5,d))*.9-(1.-smoothstep(.3,.95,d))*.8);}
    return s;}
  float ringA(float r){
    float a=smoothstep(1.24,1.27,r)*.22*step(r,1.53);
    a+=step(1.53,r)*step(r,1.95)*(.74+.32*(vn(vec3(r*38.,1.,1.))-.5)+.22*(vn(vec3(r*95.,4.,1.))-.5));
    a+=smoothstep(2.02,2.03,r)*(1.-smoothstep(2.265,2.275,r))*(.6+.14*(vn(vec3(r*60.,9.,1.))-.5));
    a*=1.-.8*(1.-smoothstep(.0,.006,abs(r-2.214)));
    return clamp(a+.04*step(1.95,r)*step(r,2.03),0.,1.);}
  `;
  const V = `#include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vP;varying vec2 vUv;
  void main(){vP=position;vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  #include <logdepthbuf_vertex>
  }`;
  const F = body => `#include <common>
  #include <logdepthbuf_pars_fragment>
  uniform vec3 sunL,camL,tint;uniform float time,shell,dim,fine;uniform sampler2D map;varying vec3 vP;varying vec2 vUv;
  ${NOISE}
  ${body}`;
  const LD = '\n#include <logdepthbuf_fragment>\n';

  // kind별로 surf()가 색을 돌려주고 relief()가 높이를 돌려줍니다.
  const KIND = {
    rock: `float relief(vec3 p){return fbm(p*3.)*.35+craters(p*3.,1.)*.55+craters(p*8.,5.)*.24+craters(p*21.,9.)*.09;}
      vec3 surf(vec3 p,inout float spec){float m=fbm(p*1.6+3.);return tint*mix(.72,1.08,smoothstep(.35,.62,m))*(.82+.4*fbm(p*9.));}`,
    moon: `float relief(vec3 p){return fbm(p*3.)*.3+craters(p*4.,1.)*.45+craters(p*10.,5.)*.22+craters(p*26.,9.)*.08;}
      vec3 surf(vec3 p,inout float spec){float m=smoothstep(.42,.56,fbm(p*1.5+8.)+.12*p.x);return tint*mix(1.03,.58,m)*(.84+.35*fbm(p*11.));}`,
    mars: `float relief(vec3 p){return fbm(p*4.)*.7+craters(p*5.,2.)*.05+craters(p*15.,3.)*.02;}
      vec3 surf(vec3 p,inout float spec){float m=fbm(p*1.9+fbm(p*3.)*1.1+2.);vec3 c=mix(vec3(.86,.50,.31),vec3(.40,.21,.15),smoothstep(.54,.74,m+.10*(1.-abs(p.y))));
      c*=.78+.45*fbm(p*8.);float ice=smoothstep(.915,.945,abs(p.y)+.05*(fbm(p*7.)-.5)+.015*sign(p.y));return mix(c,vec3(.95,.93,.91),ice);}`,
    earth: `float land(vec3 p){vec2 u=vec2(atan(-p.z,p.x)/6.2831853+.5,asin(clamp(p.y,-1.,1.))/3.1415927+.5);
      return textureLod(map,u,0.).r+(fbm(p*14.)-.49)*.55;}
      float relief(vec3 p){return smoothstep(.45,.6,land(p))*fbm(p*11.)*.55;}
      vec3 surf(vec3 p,inout float spec){float l=smoothstep(.47,.53,land(p)),y=abs(p.y),n=fbm(p*5.);
      vec3 sea=mix(vec3(.025,.10,.23),vec3(.05,.27,.38),smoothstep(.12,.5,land(p)));
      float dry=smoothstep(.17,.33,y+.18*(n-.5))*(1.-smoothstep(.50,.62,y+.25*(n-.5)));
      vec3 g=mix(vec3(.10,.24,.09),vec3(.64,.52,.33),dry*smoothstep(.33,.6,n+.14*step(0.,p.x)));
      g=mix(g,vec3(.23,.29,.17),smoothstep(.72,.86,y));g*=.7+.6*fbm(p*19.);
      float ice=smoothstep(.90,.95,y+.07*(n-.5)+.05*step(p.y,0.)*l);
      spec=(1.-l)*(1.-ice);return mix(mix(sea,g,l),vec3(.90,.94,.97),ice);}`,
    gas: `float relief(vec3 p){return 0.;}
      vec3 surf(vec3 p,inout float spec){float w=fbm(p*vec3(4.,9.,4.)+fbm(p*vec3(6.,22.,6.))*1.3)-.5;
      float la=p.y+w*WARP;vec3 c=texture2D(map,vec2(la*.5+.5,.5)).rgb;
      #ifdef SPOT
      float lon=atan(-p.z,p.x);vec2 q=vec2((lon-1.)*.93,(p.y+.375)*1.07)/vec2(.21,.105);float d=length(q);
      float sw=fbm(vec3(q*1.6+vec2(d*3.,-d*2.),2.));c=mix(c,vec3(.93,.85,.74),(1.-smoothstep(1.,1.45,d))*.75);
      c=mix(c,mix(vec3(.72,.31,.19),vec3(.86,.52,.36),sw),1.-smoothstep(.82,1.05,d));
      #endif
      return c*(.94+.24*w*DETAIL);}`,
  };
  // 직접 만든 행성: planet.js가 계산한 기온, 바다 높이, 공기를 받아 그립니다
  const MADE = `uniform vec3 seed,cA,cB,cC;uniform float gas,T,sea,wet,swing,cloud,haze,life,rough,ring,warp,bands;
      float ht(vec3 p){float w=.7*fbm(p*2.6+seed);return fbm(p*1.35+seed+w);}
      float relief(vec3 p){if(gas>.5)return 0.;float h=ht(p);
        return (smoothstep(sea,sea+.03,h)*(h*.5+fbm(p*11.+seed)*.34)+rough*(craters(p*4.,seed.x)*.4+craters(p*11.,seed.y)*.2))*(1.-haze);}
      float warmth(vec3 p,float h){return T+swing*(.333-p.y*p.y)-45.*max(h-max(sea,.35),0.);} // 위도와 높이에 따른 기온
      vec3 surf(vec3 p,inout float spec){
        if(gas>.5){float w=fbm(p*vec3(4.,9.,4.)+seed+fbm(p*vec3(6.,22.,6.)+seed)*1.3)-.5;float la=p.y+w*warp;
          float a=vn(vec3(la*bands,seed.xy)),b=vn(vec3(la*bands*2.7,seed.yz));
          return mix(mix(cA,cB,smoothstep(.2,.65,a)),cC,smoothstep(.5,.85,b)*.8)*(.94+3.*w*warp);}
        float h=ht(p),n=fbm(p*6.+seed),t=warmth(p,h)+14.*(n-.5),l=smoothstep(sea-.004,sea+.004,h);
        vec3 g=mix(cA,cB,smoothstep(.3,.68,h+.5*(n-.5)));g=mix(g,cC,smoothstep(.55,.75,fbm(p*3.+seed.zxy)));
        float moist=smoothstep(.40,.56,fbm(p*2.6+seed.yzx))*smoothstep(262.,276.,t)*(1.-smoothstep(306.,318.,t));
        g=mix(g,mix(vec3(.10,.23,.09),vec3(.27,.36,.15),n),life*moist);g*=.5+.6*fbm(p*17.+seed);
        vec3 s=mix(vec3(.05,.25,.36),vec3(.02,.09,.22),smoothstep(0.,.09,sea-h));
        float ice=(1.-smoothstep(262.,270.,t))*wet;spec=(1.-l)*(1.-ice);
        return mix(mix(s,g,l),vec3(.90,.94,.97)*(.88+.2*n),ice*mix(.96,.85,l));}`;
  const SHADE = `uniform float hasAir;
  #ifndef EXPO
  #define EXPO 1.12
  #endif
  void main(){ ${LD}
    vec3 p=normalize(vP),v=normalize(camL-vP);float spec=0.;vec3 c=surf(p,spec);float nl=dot(p,sunL);
    float day=smoothstep(-.10,.16,nl)*(.25+.75*max(nl,0.));day=mix(max(nl,0.),day,hasAir);
    #ifdef BUMP
    vec3 t=normalize(sunL-p*nl+1e-4);float e=.006;float sl=(relief(p)-relief(normalize(p+t*e)))/e;
    day*=mix(1.,clamp(1.+sl*-BUMP,.25,1.9),fine);
    #endif
    #ifdef EARTH
    float cl=smoothstep(.50,.74,fbm(p*vec3(3.2,5.4,3.2)+fbm(p*4.+time*.004)*1.5+vec3(time*.006,0.,0.)-.25));
    vec3 hv=normalize(sunL+v);c+=spec*pow(max(dot(p,hv),0.),90.)*vec3(.75,.68,.55);
    c=mix(c,vec3(.97),cl*.88);
    float town=smoothstep(.60,.76,fbm(p*26.))*smoothstep(.50,.56,land(p))*(1.-smoothstep(.78,.86,abs(p.y)));
    vec3 lights=vec3(1.,.72,.38)*town*(1.-smoothstep(-.16,.02,nl))*(1.-cl*.8)*.85;
    #elif defined(MADE)
    vec3 lights=vec3(0.);
    if(gas<.5){vec3 hv=normalize(sunL+v);c+=spec*pow(max(dot(p,hv),0.),90.)*vec3(.75,.68,.55);
      float k=smoothstep(1100.,1500.,T),m=ht(p)+.35*(fbm(p*9.+seed+time*.004)-.5),e=1.-smoothstep(.0,.010+.022*k,abs(m-.50));
      lights=vec3(1.,.36,.08)*k*max(e,1.-smoothstep(.27+.12*k,.33+.12*k,m))*1.1;c*=1.-.6*k;
      float cl=smoothstep(.76-.42*cloud,.98-.36*cloud,fbm(p*vec3(3.2,5.4,3.2)+seed+fbm(p*4.+time*.004)*1.5+vec3(time*.006,0.,0.)-.25)*1.15)*step(.01,cloud);c=mix(c,vec3(.96),cl*.88);lights*=1.-cl;
      c=mix(c,mix(vec3(.80,.66,.42),vec3(.95,.87,.68),fbm(p*vec3(3.,8.,3.)+seed)),haze*.96);lights*=1.-haze;}
    else lights=vec3(.85,.20,.05)*smoothstep(1000.,1900.,T)*(.35+fbm(p*vec3(3.,9.,3.)+seed));
    #else
    vec3 lights=vec3(0.);
    #endif
    #ifdef RINGSHADOW
    if(p.y*sunL.y<0.){vec3 q=p-sunL*(p.y/sunL.y);day*=1.-.78*ringA(length(q));}
    #endif
    #ifdef MADE
    if(ring>.5&&p.y*sunL.y<0.){vec3 q=p-sunL*(p.y/sunL.y);day*=1.-.78*ringA(length(q));}
    #endif
    day*=dim;
    float rim=pow(1.-max(dot(p,v),0.),3.);
    c=c*(day*EXPO+.012)+lights+hasAir*tint*rim*day*.55;
    gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.92)),1.);}`;

  const uni = (tint, map, air) => ({ sunL: { value: new THREE.Vector3(1, 0, 0) }, camL: { value: new THREE.Vector3(0, 0, 9) }, tint: { value: new THREE.Color(tint) },
    map: { value: map || null }, time: { value: 0 }, shell: { value: 1 }, dim: { value: 1 }, fine: { value: 1 }, hasAir: { value: air ? 1 : 0 } });
  const mat = (u, frag, extra) => new THREE.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: V, fragmentShader: F(frag) }, extra));

  function ramp(stops) { // 남극에서 북극까지의 색띠
    const c = document.createElement('canvas'); c.width = 512; c.height = 2;
    const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 512, 0);
    stops.forEach((s, i) => l.addColorStop(i / (stops.length - 1), s));
    g.fillStyle = l; g.fillRect(0, 0, 512, 2);
    return new THREE.CanvasTexture(c);
  }
  function landMap() {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 1024); g.filter = 'blur(5px)';
    const draw = (list, col) => { g.fillStyle = col; for (const poly of list) for (const off of [-360, 0, 360]) {
      g.beginPath(); for (let i = 0; i < poly.length; i += 2) g.lineTo((poly[i] + off + 180) / 360 * 2048, (90 - poly[i + 1]) / 180 * 1024); g.fill(); } };
    draw(LAND, '#fff'); draw(WATER, '#000');
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
  }

  const RAMPS = {
    venus: ['#cdb07a', '#e6cf9c', '#d9b981', '#f0dfb4', '#dcc08b', '#eedcae', '#d3b47c', '#e2c892'],
    jupiter: ['#7f7468', '#93836f', '#a8957d', '#c9b499', '#b08a68', '#dccbb0', '#e4d6bd', '#a5714c', '#94593a', '#b98560', '#efe4cf', '#f3ead8', '#ecdcc0', '#a3623d', '#8b4f33', '#bd8a63', '#e6d8bf', '#c7a986', '#d5c2a4', '#a99680', '#8c7f71', '#7b7168'],
    saturn: ['#a99a74', '#c4b083', '#d9c493', '#cdb583', '#e6d3a4', '#dcc590', '#efdfb6', '#f3e6c2', '#e9d5a5', '#d6bd88', '#e3cf9f', '#cbb686', '#b7a67d', '#9d9576'],
    uranus: ['#8cc9d1', '#9ad5da', '#a5dde0', '#a9e0e2', '#b0e4e5', '#bfeceb'],
    neptune: ['#2f55b0', '#3c66c4', '#4a77d6', '#3f6bcb', '#5583df', '#4672d2', '#3a60bb'],
  };
  function made() {
    const u = uni('#fff', null, 1); u.seed = { value: new THREE.Vector3() }; for (const k of ['cA', 'cB', 'cC']) u[k] = { value: new THREE.Color() };
    for (const k of ['gas', 'T', 'sea', 'wet', 'swing', 'cloud', 'haze', 'life', 'rough', 'ring', 'warp', 'bands']) u[k] = { value: 0 };
    return mat(u, MADE + SHADE, { defines: { MADE: 1, BUMP: '.07', EXPO: '1.0' } });
  }
  function paint(m, b) { const u = m.uniforms, k = b.look; u.tint.value.set(b.air[0]); u.hasAir.value = k.air; u.seed.value.fromArray(k.seed);
    [u.cA, u.cB, u.cC].forEach((c, i) => c.value.set(k.c[i])); for (const x of ['T', 'sea', 'wet', 'swing', 'cloud', 'haze', 'rough', 'bands']) u[x].value = k[x]; u.gas.value = +k.gas; u.life.value = +k.life; u.ring.value = +k.ring; u.warp.value = k.warp || 0; }
  function body(b) {
    if (b.look) { const m = made(); paint(m, b); return m; }
    const gas = (warp, detail, more = {}) => mat(uni(b.air ? b.air[0] : b.color, ramp(RAMPS[b.like || b.id]), b.air), KIND.gas + SHADE,
      { defines: Object.assign({ WARP: warp, DETAIL: detail, EXPO: '.96' }, more) });
    switch (b.like || b.id) {
      case 'hole': return mat(uni('#000'), `void main(){ ${LD} gl_FragColor=vec4(0.,0.,0.,1.);}`);
      case 'ship': return mat(uni('#fff'), `void main(){ ${LD} gl_FragColor=vec4(1.);}`);
      case 'sun': return mat(uni(b.color), `void main(){ ${LD}
        vec3 p=normalize(vP),v=normalize(camL-vP);float n=fbm(p*7.+vec3(0.,time*.05,time*.03)),g=fbm(p*34.+n*2.-time*.06);
        float mu=max(dot(p,v),0.);float spots=smoothstep(.70,.78,fbm(p*3.4+11.))*smoothstep(.75,.45,abs(p.y));
        vec3 c=mix(vec3(1.,.47,.13),vec3(1.,.93,.74),clamp(n*.75+g*.7-.1,0.,1.));c*=1.-.62*spots;
        c=c*(.55+.62*pow(mu,.55))+vec3(.12,.05,.0);
        gl_FragColor=vec4(mix(c,(c.r*.45+c.g*.35+c.b*.2)*tint*1.25,TINT),1.);}`, { defines: { TINT: b.kind ? '.85' : '0.' } });
      case 'mercury': return mat(uni('#a89c92'), KIND.rock + SHADE, { defines: { BUMP: '.16' } });
      case 'moon': return mat(uni('#b9b5ae'), KIND.moon + SHADE, { defines: { BUMP: '.16' } });
      case 'mars': return mat(uni(b.air[0], null, 1), KIND.mars + SHADE, { defines: { BUMP: '.13' } });
      case 'earth': return mat(uni(b.air[0], landMap(), 1), KIND.earth + SHADE, { defines: { EARTH: 1, BUMP: '.10' } });
      case 'venus': return gas('.42', '1.3');
      case 'jupiter': return gas('.095', '1.6', { SPOT: 1 });
      case 'saturn': return gas('.03', '.5', { RINGSHADOW: 1 });
      case 'uranus': return gas('.03', '.15');
      default: return gas('.12', '.8');
    }
  }
  const air = b => { const u = uni(b.air[0]); u.shell.value = b.air[1];
    return mat(u, `void main(){ ${LD}
      vec3 q=vP*shell,rd=normalize(q-camL);vec3 near=camL-rd*dot(camL,rd);float d=length(near);
      float a=clamp((shell-d)/(shell-1.),0.,1.);a=a*a;a*=smoothstep(-.25,.45,dot(near/d,sunL));
      gl_FragColor=vec4(tint*a*.85*dim,1.);}`, { side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); };
  const rings = () => mat(uni('#dcc9a0'), `void main(){ ${LD}
      float r=length(vP.xy),a=ringA(r);if(a<.01)discard;
      vec3 p=vec3(vP.x,0.,-vP.y);float b=dot(p,sunL);float d=length(p-sunL*b);
      float sh=b<0.?smoothstep(.95,1.02,d):1.;float back=sunL.y*camL.y<0.?.42:1.;
      vec3 c=mix(vec3(.55,.47,.38),vec3(.93,.85,.70),smoothstep(.2,.9,a))*(.86+.24*vn(vec3(r*30.,2.,5.)));
      gl_FragColor=vec4(c*(sh*back*.97+.03),a);}`, { side: THREE.DoubleSide, transparent: true, depthWrite: false });
  const sprite = (stops, color = '#fff') => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), l = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(s => l.addColorStop(...s)); g.fillStyle = l; g.fillRect(0, 0, 256, 256);
    return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }); };
  const soft = color => sprite([[0, 'rgba(255,255,255,1)'], [.16, 'rgba(255,255,255,.8)'], [.24, 'rgba(255,255,255,.34)'], [.45, 'rgba(255,255,255,.09)'], [1, 'rgba(255,255,255,0)']], color);
  const shell = () => sprite([[0, 'rgba(255,190,150,.05)'], [.5, 'rgba(255,150,110,.10)'], [.8, 'rgba(255,170,130,.32)'], [.92, 'rgba(190,215,255,.6)'], [1, 'rgba(160,190,255,0)']]);
  function glow() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), l = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    [[0, 'rgba(255,240,215,1)'], [.16, 'rgba(255,214,150,.85)'], [.24, 'rgba(255,170,90,.38)'], [.45, 'rgba(255,125,60,.10)'], [1, 'rgba(255,100,40,0)']].forEach(s => l.addColorStop(...s));
    g.fillStyle = l; g.fillRect(0, 0, 256, 256);
    return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  }
  return { NOISE, body, paint, air, rings, glow, soft, shell };
})();
