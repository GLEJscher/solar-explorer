// 3-4) 블랙홀: 화소마다 빛의 경로를 거꾸로 따라가며 그립니다 (슈바르츠실트 시공간의 광선 추적).
// 블랙홀이 하나면 빛의 운동은 x'' = -1.5 Rs h² x / r⁵ 로 정확합니다.
// 가까이 모인 블랙홀은 각각의 휘어짐을 더해 근사합니다. 길이 단위는 무리에서 첫 블랙홀의 Rs.
const makeLens = ({ gl, cam, sky, S, calm }) => {
  const MAX = 4, u = { camL: { value: new THREE.Vector3() }, hole: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) }, gas: { value: new Float32Array(MAX) }, mark: { value: new Float32Array(MAX) }, num: { value: 1 }, RO: { value: 30 }, bend: { value: 1 }, axis: { value: new THREE.Vector3(.19, .98, .05).normalize() }, time: { value: 0 }, soft: { value: 0 }, full: { value: 0 },
    vp: { value: new THREE.Matrix4() }, back: { value: null }, around: { value: null } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `#include <common>
    #include <logdepthbuf_pars_vertex>
    uniform float full;varying vec3 vDir;
    void main(){
      vec4 w=modelMatrix*vec4(position,1.);vDir=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;
      if(full>.5){vec2 q=position.xy*2.;vec3 d=vec3((q+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.);
        vDir=(vec4(d,0.)*viewMatrix).xyz;gl_Position=vec4(q,0.,1.);}
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader: `#include <common>
    #include <logdepthbuf_pars_fragment>
    uniform vec3 camL,axis;uniform vec4 hole[4];uniform float gas[4],mark[4],time,RO,bend,soft;uniform int num;uniform mat4 vp;uniform sampler2D back;uniform samplerCube around;varying vec3 vDir;
    ${Surfaces.NOISE}
    vec3 sky(vec3 d){vec4 c=vp*vec4(d,0.);vec2 q=c.w>0.?c.xy/c.w:vec2(9.);
      vec3 a=textureCube(around,d).rgb,b=texture2D(back,q*.5+.5).rgb;return max(abs(q.x),abs(q.y))<1.?b:a;}
    vec3 heat(float t){return mix(mix(vec3(1.,.22,.04),vec3(1.,.62,.28),smoothstep(.25,.65,t)),mix(vec3(1.,.90,.76),vec3(.74,.86,1.),smoothstep(1.,1.5,t)),smoothstep(.6,1.05,t));}
    float swirl(vec3 q,vec3 e1,vec3 e2,float r){float s=0.; // 안쪽일수록 빨리 도는 가스 결
      for(int k=0;k<2;k++){float f=fract(time/24.+.5*float(k)),a=-f*24.*2.6*pow(r,-1.5),c=cos(a),n=sin(a);vec2 p=vec2(dot(q,e1),dot(q,e2));p=vec2(c*p.x-n*p.y,n*p.x+c*p.y)/r;
        s+=(1.-abs(2.*f-1.))*fbm(vec3(p*2.4,r*2.2+float(k)*9.));}return s;}
    void main(){
      #include <logdepthbuf_fragment>
      vec3 d=normalize(vDir),x=camL;float B=dot(x,d),c=dot(x,x)-RO*RO,D=B*B-c;
      if(c>0.){if(D<0.||B>0.)discard;x+=d*(-B-sqrt(D));}
      vec3 v=d,col=vec3(0.),e1=normalize(cross(axis,vec3(0.,0.,1.))),e2=cross(axis,e1);float tr=1.;bool gone=false;
      for(int k=0;k<4;k++){if(k>=num)break;vec3 q=camL-hole[k].xyz;float b=length(cross(q,d))/hole[k].w;col+=mark[k]*vec3(1.,.72,.5)*smoothstep(.55,.0,abs(b-2.9));} // 멀리서 볼 때만: 위치를 알리는 테두리
      for(int i=0;i<230;i++){
        if(length(x)>RO+.05&&dot(x,v)>0.)break;
        float s=RO*.07;vec3 a=vec3(0.);
        for(int k=0;k<4;k++){if(k>=num)break;vec3 q=x-hole[k].xyz;float w=hole[k].w,r=length(q);if(r<w)gone=true;s=min(s,max(.09*r,.05*w));vec3 H=cross(q,v);a-=1.5*w*dot(H,H)*q/pow(r,5.);}
        if(gone)break;
        v+=a*s*.5;vec3 y=x+v*s;a=vec3(0.);
        for(int k=0;k<4;k++){if(k>=num)break;vec3 q=y-hole[k].xyz;float r=max(length(q),.5*hole[k].w);vec3 H=cross(q,v);a-=1.5*hole[k].w*dot(H,H)*q/pow(r,5.);}
        v+=a*s*.5;
        for(int k=0;k<4;k++){if(k>=num)break;if(gas[k]<=0.)continue;
          vec3 p0=(x-hole[k].xyz)/hole[k].w,p1=(y-hole[k].xyz)/hole[k].w;float f=dot(p0,axis),b=dot(p1,axis);
          if(f*b<0.){vec3 q=mix(p0,p1,f/(f-b));float R=length(q);
            if(R>3.&&R<13.){ // 안쪽 끝은 최내 안정 궤도(3Rs)
              float T=2.05*pow(3./R,.75)*pow(max(1.-.97*sqrt(3./R),0.),.25);
              float g=sqrt(1.-1.5/R)/(1.+sqrt(.5/R)*dot(normalize(v),normalize(cross(axis,q)))); // 도플러와 중력 적색이동
              float n=swirl(q,e1,e2,R),t=T*g,m=smoothstep(3.,3.25,R)*(1.-smoothstep(8.,13.,R))*clamp(.25+1.35*n,0.,1.)*min(1.,gas[k]*1.6);
              col+=tr*m*heat(t)*pow(t,4.)*2.6*(.5+n);tr*=1.-.88*m;}}}
        x=y;if(i==229)gone=true;
      }
      col=1.-exp(-col);
      if(!gone)col+=tr*sky(normalize(mix(d,normalize(v),bend*(1.-soft*smoothstep(.45,1.,length(cross(camL,d))/RO)))));
      gl_FragColor=vec4(col,1.);
    }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); quad.frustumCulled = false;
  const stage = new THREE.Scene(); stage.add(quad);
  let copy = null, cube = null; const px = new THREE.Vector2(), ctx = gl.getContext();
  function prepare() {
    gl.getDrawingBufferSize(px);
    if (!copy || copy.image.width !== px.x || copy.image.height !== px.y) { copy?.dispose(); copy = new THREE.FramebufferTexture(px.x, px.y, THREE.RGBAFormat); copy.minFilter = copy.magFilter = THREE.LinearFilter; u.back.value = copy; gl.initTexture(copy); }
    if (!cube) { // 화면 밖에서 휘어 들어오는 별빛용: 사방의 별을 한 번 찍어 둡니다
      const rt = new THREE.WebGLCubeRenderTarget(1024), s = new THREE.Scene(), pos = sky.map(p => [p.position.clone(), p.scale.x, p.parent]);
      for (const p of sky) { p.position.set(0, 0, 0); p.scale.setScalar(1); s.add(p); }
      cube = new THREE.CubeCamera(.1, 10, rt); s.add(cube); cube.update(gl, s); u.around.value = rt.texture;
      sky.forEach((p, i) => { p.position.copy(pos[i][0]); p.scale.setScalar(pos[i][1]); pos[i][2].add(p); });
    }
  }
  // 서로 가까운 블랙홀은 한 무리로 묶어 함께 계산하고, 먼 무리부터 차례로 덧그립니다
  function draw(nodes, clock) {
    const holes = nodes.filter(n => n.b.kind === 'hole').map(n => ({ n, rs: n.R / 2.598, at: n.at })).sort((a, b) => cam.position.distanceTo(b.at) - cam.position.distanceTo(a.at));
    if (!holes.length) return;
    const groups = [];
    for (const h of holes) { const g = groups.find(g => g.length < MAX && g.some(o => o.at.distanceTo(h.at) < 30 * (o.rs + h.rs))); g ? g.push(h) : groups.push([h]); }
    prepare(); gl.autoClear = false; u.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); u.time.value = calm ? 5 : clock;
    for (const g of groups) {
      const rs = g[0].rs, mid = new THREE.Vector3(); for (const h of g) mid.addScaledVector(h.at, 1 / g.length);
      if (mid.clone().project(cam).z > 1) continue;
      const RO = Math.max(...g.map(h => h.at.distanceTo(mid) + 30 * h.rs)) / rs, D = cam.position.distanceTo(mid) / rs, full = D < RO * 1.15;
      gl.state.activeTexture(ctx.TEXTURE0); ctx.bindTexture(ctx.TEXTURE_2D, gl.properties.get(copy).__webglTexture);
      ctx.copyTexSubImage2D(ctx.TEXTURE_2D, 0, 0, 0, 0, 0, px.x, px.y); gl.state.unbindTexture();
      u.camL.value.copy(cam.position).sub(mid).divideScalar(rs); u.RO.value = RO; u.num.value = g.length; u.full.value = +full; mat.depthTest = !full;
      // 천체를 키워 그린 배율에서는 배경 빛을 휘지 않습니다 (실제로는 보이지 않을 만큼 작은 효과)
      u.bend.value = THREE.MathUtils.smoothstep(Math.min(...g.map(h => h.n.w.r * Gravity.AUKM / 6371 / h.rs)), .5, .98);
      const wide = g[0].n.b.dark ? THREE.MathUtils.smoothstep(D, 60, 160) : 0; u.soft.value = wide; if (wide && S.focus !== 'dark') u.bend.value = 1; // 숨은 블랙홀의 단서: 키워 그린 크기 그대로 별빛을 휩니다
      g.forEach((h, i) => { const p = h.at.clone().sub(mid).divideScalar(rs); u.hole.value[i].set(p.x, p.y, p.z, h.rs / rs); u.gas.value[i] = h.n.w.gas || 0;
        u.mark.value[i] = h.n.w.gas > .1 || (h.n.b.dark && !S.found) ? 0 : THREE.MathUtils.clamp(1 - (h.n.px - 14) / 30, 0, 1) * .9; });
      quad.position.copy(mid); quad.scale.setScalar(full ? 1 : 2.1 * RO * rs * D / Math.sqrt(D * D - RO * RO)); quad.lookAt(cam.position); quad.updateMatrixWorld();
      gl.render(stage, cam);
    }
    gl.autoClear = true;
  }
  return { draw };
};
