// Cadena de imagen: reflejo plano → escena → oclusión → niebla volumétrica → resplandor → color final.
import * as THREE from 'three';
import { G } from './util.js';

const VS = `out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const paso = (fs, uniforms, extra) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: 'precision highp float;precision highp sampler2DShadow;in vec2 u;out vec4 o;\n' + fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const POS = `uniform sampler2D tD;uniform mat4 uPI;vec3 vpos(vec2 q){float d=texture(tD,q).r;vec4 p=uPI*vec4(vec3(q,d)*2.-1.,1.);return p.xyz/p.w;}`;
const IGN = `float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;

export const FX = { noise: 1, normal: 1, rough: 1, ao: 1, shadows: 1, sss: 1, reflect: 1, caustics: 1, rim: 1, fog: 1, bloom: 1, tone: 1 };
export const TONOS = { ACES: 1, AgX: 2, Neutral: 3 };
export const CALIDAD = {
  alto: { px: 1.6, sombra: 2048, area: 62, refl: .6, ao: .6, aoN: 14, niebla: .5, pasos: 20, bloom: 6, msaa: 4 },
  medio: { px: 1.15, sombra: 1536, area: 52, refl: .4, ao: .5, aoN: 9, niebla: .35, pasos: 12, bloom: 5, msaa: 4 },
  movil: { px: 1, sombra: 1024, area: 38, refl: .25, ao: .5, aoN: 7, niebla: .3, pasos: 8, bloom: 4, msaa: 2 }
};
// Lo que cada nivel enciende de serie (el jugador puede cambiarlo después)
export const DE_SERIE = { alto: { ...FX }, medio: { ...FX }, movil: { ...FX, ao: 0, reflect: 0, fog: 0 } };

export class Imagen {
  constructor(renderer, scene, camera, sol) {
    Object.assign(this, { r: renderer, scene, camera, sol, mundo: null, escala: 1, tono: 1, q: CALIDAD.medio, fase: 0 });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    this.rc = new THREE.PerspectiveCamera(); this.rc.layers.set(0);
    const gl = renderer.getContext(); this.tipo = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType; const h = { type: this.tipo, depthBuffer: false }; this.h = h;
    this.rtRef = new THREE.WebGLRenderTarget(4, 4, { type: this.tipo });
    this.rtAO = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.rtAO2 = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.rtF = new THREE.WebGLRenderTarget(4, 4, h); this.mips = []; for (let i = 0; i < 6; i++) this.mips.push([new THREE.WebGLRenderTarget(4, 4, h), new THREE.WebGLRenderTarget(4, 4, h)]);
    const v = (n, ...a) => ({ value: new THREE['Vector' + n](...a) }); this.N_ = { uNb: v(2), uV1a: v(4, 0, 0, 1, 1), uV2a: v(4, 0, 0, 1, 1), uV1b: v(3), uV2b: v(3), uFogS: v(3), uFogA: v(3) };
    const PI = this.PI = { value: new THREE.Matrix4() }, D = this.D = { value: null }, C = this.C = { value: null };
    this.mAO = paso(POS + IGN + `uniform vec2 uT;uniform float uPr,uN;
      void main(){float d0=texture(tD,u).r;if(d0>=.99999){o=vec4(1.);return;}vec3 p=vpos(u);
       vec3 l=vpos(u-vec2(uT.x,0)),r=vpos(u+vec2(uT.x,0)),b=vpos(u-vec2(0,uT.y)),t=vpos(u+vec2(0,uT.y));
       vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,dy=abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p;vec3 n=normalize(cross(dx,dy));
       float R=clamp(-p.z*.05,.55,2.4),a0=ign(gl_FragCoord.xy)*6.283,s=0.;float rad=min(R*uPr/-p.z,.16);
       for(float i=0.;i<uN;i++){float k=(i+.5)/uN,a=a0+i*2.39996;vec2 q=u+vec2(cos(a)*uT.x/uT.y,sin(a))*rad*k;vec3 v=vpos(q)-p;float vv=dot(v,v),vn=dot(v,n)-.02-.0016*-p.z;
        s+=max(vn,0.)/(vv+.02)*pow(max(1.-vv/(R*R),0.),2.)*sqrt(vv+.02);}
       float ao=clamp(1.-s*2.1/uN*1.35,0.,1.);o=vec4(mix(ao,1.,smoothstep(70.,150.,-p.z)));}`, { tD: D, uPI: PI, uT: { value: new THREE.Vector2() }, uPr: { value: 1 }, uN: { value: 9 } });
    this.mBl = paso(POS + `uniform sampler2D tA;uniform vec2 uT;void main(){float z=vpos(u).z,s=0.,w=0.;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 q=u+(vec2(i,j)+.5)*uT;float k=exp(-abs(vpos(q).z-z)*4./max(1.,-z*.12));s+=texture(tA,q).r*k;w+=k;}o=vec4(s/max(w,1e-4));}`, { tD: D, uPI: PI, tA: { value: this.rtAO.texture }, uT: { value: new THREE.Vector2() } });
    this.uSM = { value: null }; this.uMat = { value: new THREE.Matrix4() }; this.uCW = { value: new THREE.Matrix4() };
    const NIE = `uniform mat4 uCW;uniform vec3 uCam,uSunDir;uniform float uTime;
      uniform vec2 uNb;uniform vec4 uV1a,uV2a;uniform vec3 uV1b,uV2b,uFogS,uFogA;
      float den(vec3 p){float b=exp(-max(p.y-1.,0.)*.055)*uNb.x+uNb.y;vec2 q=(p.xz-uV1a.xy)/uV1a.zw;float v=exp(-dot(q,q)*1.3)*exp(-max(p.y-uV1b.x,0.)*uV1b.y)*uV1b.z;
       vec2 g=(p.xz-uV2a.xy)/uV2a.zw;v+=exp(-dot(g,g)*1.5)*exp(-max(p.y-uV2b.x,0.)*uV2b.y)*uV2b.z;return b+v;}`;
    this.NIE = NIE;
    this.mF = paso(POS + IGN + NIE + `uniform sampler2DShadow tS;uniform mat4 uSh;uniform float uP,uFase,uSom;
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 k=i.xy+i.z*vec2(37.,17.);vec4 a=fract(sin(vec4(dot(k,vec2(127.1,311.7)),dot(k+vec2(1,0),vec2(127.1,311.7)),dot(k+vec2(0,1),vec2(127.1,311.7)),dot(k+1.,vec2(127.1,311.7))))*437.5);
       k+=vec2(37.,17.);vec4 b=fract(sin(vec4(dot(k,vec2(127.1,311.7)),dot(k+vec2(1,0),vec2(127.1,311.7)),dot(k+vec2(0,1),vec2(127.1,311.7)),dot(k+1.,vec2(127.1,311.7))))*437.5);
       vec4 c=mix(a,b,f.z);return mix(mix(c.x,c.y,f.x),mix(c.z,c.w,f.x),f.y);}
      void main(){vec3 w=(uCW*vec4(vpos(u),1.)).xyz,d=w-uCam;float L=min(length(d),850.);d=normalize(d);
       float mu=dot(d,uSunDir),g=.62,ph=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.24+.22;float j=ign(gl_FragCoord.xy+uFase*5.588);
       vec3 c=vec3(0.);float T=1.,ant=0.;for(float i=0.;i<uP;i++){float k=(i+1.)/uP,t1=L*k*k*k*.7+L*k*.3,dt=t1-ant,t=ant+dt*j;ant=t1;vec3 p=uCam+d*t;
        float de=den(p);if(p.y<60.&&de>.0015)de*=.45+1.1*n3(p*vec3(.045,.09,.045)+vec3(uTime*.18,0.,uTime*.09));
        float s=1.;vec4 q=uSh*vec4(p,1.);if(uSom>0.&&all(greaterThan(q.xyz,vec3(0.)))&&all(lessThan(q.xyz,vec3(1.))))s=texture(tS,vec3(q.xy,q.z-.002));
        float e=exp(-de*dt);c+=T*(1.-e)*(uFogS*ph*s+uFogA);T*=e;}
       o=vec4(c,T);}`, { tD: D, uPI: PI, uCW: this.uCW, uCam: { value: camera.position }, uSunDir: G.uSunDir, uTime: G.uTime, tS: this.uSM, uSh: this.uMat, uP: { value: 12 }, uFase: { value: 0 }, uSom: { value: 1 }, ...this.N_ });
    this.mBr = paso(`uniform sampler2D t;uniform vec2 uT;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec3 x=min(texture(t,u+uT*(vec2(i&1,i>>1)*2.-1.)).rgb,vec3(14.));float m=max(x.r,max(x.g,x.b));c+=x*smoothstep(2.1,3.2,m);}o=vec4(c*.25,1.);}`, { t: C, uT: { value: new THREE.Vector2() } });
    this.mDn = paso(`uniform sampler2D t;uniform vec2 uT;void main(){vec3 c=texture(t,u).rgb*4.;for(int i=0;i<4;i++)c+=texture(t,u+uT*(vec2(i&1,i>>1)*2.-1.)).rgb;o=vec4(c/8.,1.);}`, { t: { value: null }, uT: { value: new THREE.Vector2() } });
    this.mUp = paso(`uniform sampler2D t,t2;uniform vec2 uT;void main(){vec3 c=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)c+=texture(t,u+uT*vec2(i,j)*1.2).rgb*float((2-abs(i))*(2-abs(j)));o=vec4(texture(t2,u).rgb+c/16.*.85,1.);}`, { t: { value: null }, t2: { value: null }, uT: { value: new THREE.Vector2() } });
    this.mC = paso(POS + NIE + `uniform sampler2D tC,tA,tF,tB;uniform float uAO,uFogV,uBl,uTone,uVel,uExp;uniform vec2 uR;
      vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*(c/.6);vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      vec3 agx(vec3 c){c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c*1.05,1e-6);c=clamp((log2(c)+12.47393)/16.5,0.,1.);
       vec3 x2=c*c,x4=x2*x2;c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;c=pow(max(c,0.),vec3(1.12));float l=dot(c,vec3(.2126,.7152,.0722));c=l+1.22*(c-l);
       c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;return clamp(pow(max(c,0.),vec3(2.2)),0.,1.);}
      vec3 neutral(vec3 c){float s=.76,x=min(c.r,min(c.g,c.b)),f=x<.08?x-6.25*x*x:.04;c-=f;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float d=1.-s,n=1.-d*d/(p+d-s);c*=n/p;float g=1.-1./(.15*(p-n)+1.);return mix(c,vec3(n),g);}
      void main(){vec2 q=u-.5;vec3 c=texture(tC,u).rgb;
       if(uVel>.01){float m=smoothstep(.16,.62,length(q*vec2(.8,1.)))*uVel*.05;if(m>.0005){for(float i=1.;i<6.;i++)c+=texture(tC,u-q*m*i/5.).rgb;c/=6.;}}
       vec3 vp=vpos(u);float cie=step(.99999,texture(tD,u).r);
       if(uAO>0.)c*=mix(vec3(1.),mix(vec3(.10,.085,.09),vec3(1.),texture(tA,u).r),uAO*(1.-cie));
       if(uFogV>0.){vec4 f=texture(tF,u);c=c*f.a+f.rgb;}else{vec3 d=(uCW*vec4(vp,1.)).xyz-uCam;float L=min(length(d),1500.);float f=1.-exp(-L*(uNb.x*.55+uNb.y*1.9));c=mix(c,uFogA*1.55+uFogS*.12,f*(cie>.5?.35:1.));}
       if(uBl>0.)c+=texture(tB,u).rgb*.36*uBl;
       if(uTone<.5)c=clamp(c,0.,1.);else if(uTone<1.5)c=aces(c*1.09*uExp);else if(uTone<2.5)c=agx(c*1.1*uExp);else c=neutral(c*.95*uExp);
       if(uTone>.5)c=max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.04),0.);
       c*=1.-.32*smoothstep(.35,.95,length(q)*1.25);
       c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
       c+=(fract(sin(dot(gl_FragCoord.xy+mod(uTime*60.,97.),vec2(12.9898,78.233)))*43758.5)-.5)*(uTone>.5?.020*(1.-dot(c,vec3(.3))):.004);o=vec4(c,1.);}`,
      { tD: D, uPI: PI, uCW: this.uCW, uCam: { value: camera.position }, uSunDir: G.uSunDir, uTime: G.uTime, tC: C, tA: { value: this.rtAO2.texture }, tF: { value: this.rtF.texture }, tB: { value: this.mips[0][1].texture }, uAO: { value: 1 }, uFogV: { value: 1 }, uBl: { value: 1 }, uTone: { value: 1 }, uVel: { value: 0 }, uExp: { value: 1 }, ...this.N_, uR: { value: new THREE.Vector2() } });
    this.pl = new THREE.Plane(); this.v4 = new THREE.Vector4(); this.qv = new THREE.Vector4();
    this.negro = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.negro.needsUpdate = true;
  }
  /** Engancha otro circuito: agua, niebla y exposición. */
  usaMundo(mundo, def, lluvia) {
    this.mundo = mundo; mundo.uAgua.uRef.value = this.rtRef.texture; const n = def.niebla, N = this.N_, k = lluvia ? 2.6 : 1, S = lluvia ? .35 : 1;
    N.uNb.value.set(n.base[0] * k, n.base[1] * k); for (const q of [1, 2]) { const a = n['v' + q]; N[`uV${q}a`].value.set(a[0], a[1], a[2], a[3]); N[`uV${q}b`].value.set(a[4], a[5], a[6]); }
    N.uFogS.value.set(...n.sol).multiplyScalar(S); N.uFogA.value.set(...n.amb); if (lluvia && !def.nocturno) { const m = (n.amb[0] + n.amb[1] + n.amb[2]) / 3; N.uFogA.value.lerp(new THREE.Vector3(m, m * 1.03, m * 1.08), .75); }
    this.mC.uniforms.uExp.value = (def.exp || 1) * (lluvia ? 1.12 : 1);
  }
  calidad(n) {
    this.q = CALIDAD[n]; const s = this.sol.shadow; s.mapSize.set(this.q.sombra, this.q.sombra); if (s.map) { s.map.depthTexture?.dispose(); s.map.dispose(); s.map = null; }
    const a = this.q.area, c = s.camera; c.left = c.bottom = -a; c.right = c.top = a; c.near = 1; c.far = 420; c.updateProjectionMatrix(); this.tam(true);
  }
  tam(forzar) {
    const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio || 1, this.q.px) * this.escala, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));
    if (!forzar && W === this.W && H === this.H) return; this.W = W; this.H = H;
    this.r.setPixelRatio(k); this.r.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.rt?.depthTexture?.dispose(); this.rt?.dispose();
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: this.tipo, samples: this.q.msaa }); this.rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    this.C.value = this.rt.texture; this.D.value = this.rt.depthTexture;
    const z = (t, f) => t.setSize(Math.max(2, Math.round(W * f)), Math.max(2, Math.round(H * f)));
    z(this.rtRef, this.q.refl); z(this.rtAO, this.q.ao); z(this.rtAO2, this.q.ao); z(this.rtF, this.q.niebla); this.mips.forEach((m, i) => { z(m[0], .5 ** (i + 1)); z(m[1], .5 ** (i + 1)); });
  }
  pase(m, rt) { this.quad.material = m; this.r.setRenderTarget(rt); this.r.render(this.qs, this.qc); }
  reflejo() {
    const c = this.camera, r = this.rc; c.updateMatrixWorld();
    r.matrixAutoUpdate = false; r.matrixWorldAutoUpdate = false;
    // cámara espejada respecto a y = 0
    const p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), f = new THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld), u = new THREE.Vector3(0, 1, 0).transformDirection(c.matrixWorld);
    r.position.set(p.x, -p.y, p.z); r.up.set(u.x, -u.y, u.z); r.matrixWorld.setPosition(r.position); r.lookAt(p.x + f.x, -(p.y + f.y), p.z + f.z); r.updateMatrix(); r.matrixWorld.copy(r.matrix); r.matrixWorldInverse.copy(r.matrixWorld).invert();
    r.projectionMatrix.copy(c.projectionMatrix);
    this.mundo.uAgua.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(r.projectionMatrix).multiply(r.matrixWorldInverse);
    // plano cercano oblicuo: no dibuja lo que está bajo el agua
    this.pl.set(new THREE.Vector3(0, 1, 0), .15).applyMatrix4(r.matrixWorldInverse); const k = this.v4.set(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant), e = r.projectionMatrix.elements;
    const q = this.qv.set((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); k.multiplyScalar(2 / k.dot(q));
    e[2] = k.x; e[6] = k.y; e[10] = k.z + 1; e[14] = k.w; r.projectionMatrixInverse.copy(r.projectionMatrix).invert();
    this.mundo.agua.visible = false; this.r.setRenderTarget(this.rtRef); this.r.clear(); this.r.render(this.scene, r); this.mundo.agua.visible = true;
  }
  dibujar(vel = 0) {
    const r = this.r, q = this.q; r.toneMapping = THREE.NoToneMapping;
    G.uNoise.value = FX.noise; G.uNormal.value = FX.normal; G.uRough.value = FX.rough; G.uSSS.value = FX.sss; G.uCaus.value = FX.caustics; G.uRim.value = FX.rim;
    this.mundo.uAgua.uRefOn.value = FX.reflect; this.sol.shadow.intensity = FX.shadows;
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = !this.sol.shadow.map;
    if (FX.reflect) this.reflejo();
    r.shadowMap.needsUpdate = !!FX.shadows || !this.sol.shadow.map;
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.camera); this.info = { ...r.info.render };
    this.PI.value.copy(this.camera.projectionMatrixInverse); this.uCW.value.copy(this.camera.matrixWorld);
    if (FX.ao) { const w = this.rtAO.width, h = this.rtAO.height; this.mAO.uniforms.uT.value.set(1 / w, 1 / h); this.mAO.uniforms.uN.value = q.aoN; this.mAO.uniforms.uPr.value = this.camera.projectionMatrix.elements[5] * .5; this.pase(this.mAO, this.rtAO); this.mBl.uniforms.uT.value.set(1 / w, 1 / h); this.pase(this.mBl, this.rtAO2); }
    if (FX.fog) { this.uSM.value = this.sol.shadow.map?.depthTexture; this.uMat.value.copy(this.sol.shadow.matrix); const f = this.mF.uniforms; f.uP.value = q.pasos; f.uSom.value = FX.shadows; f.uFase.value = 0; this.pase(this.mF, this.rtF); }
    if (FX.bloom) {
      const n = q.bloom, M = this.mips; this.mBr.uniforms.uT.value.set(.5 / M[0][0].width, .5 / M[0][0].height); this.pase(this.mBr, M[0][0]);
      for (let i = 1; i < n; i++) { this.mDn.uniforms.t.value = M[i - 1][0].texture; this.mDn.uniforms.uT.value.set(1 / M[i - 1][0].width, 1 / M[i - 1][0].height); this.pase(this.mDn, M[i][0]); }
      for (let i = n - 2; i >= 0; i--) { const s = i === n - 2 ? M[n - 1][0] : M[i + 1][1]; this.mUp.uniforms.t.value = s.texture; this.mUp.uniforms.t2.value = M[i][0].texture; this.mUp.uniforms.uT.value.set(1 / s.width, 1 / s.height); this.pase(this.mUp, M[i][1]); }
    }
    const c = this.mC.uniforms; c.uAO.value = FX.ao; c.uFogV.value = FX.fog; c.uBl.value = FX.bloom; c.uTone.value = FX.tone ? this.tono : 0; c.uVel.value = vel; this.pase(this.mC, null);
  }
  /** Tiempo real de GPU de n imágenes (sin el límite de refresco de la pantalla). */
  medir(n = 6) { const gl = this.r.getContext(), b = new Uint8Array(4); this.dibujar(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); const t = performance.now(); for (let i = 0; i < n; i++) this.dibujar(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return (performance.now() - t) / n; }
}
