// Utilidades: ruido, texturas generadas por fórmula, materiales con interruptores y constructor de piezas.
import * as THREE from 'three';

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- Ruido ----------
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function noise(x, y, per = 0) {
  let xi = Math.floor(x), yi = Math.floor(y); const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  let x1 = xi + 1, y1 = yi + 1;
  if (per) { const m = n => ((n % per) + per) % per; xi = m(xi); yi = m(yi); x1 = m(x1); y1 = m(y1); }
  return lerp(lerp(h2(xi, yi), h2(x1, yi), u), lerp(h2(xi, y1), h2(x1, y1), u), v);
}
export function fbm(x, y, oct = 4, per = 0) { let a = .5, s = 0, t = 0; for (let i = 0; i < oct; i++) { s += a * noise(x, y, per); t += a; a *= .5; x *= 2; y *= 2; per *= 2; } return s / t; }
function worley(x, y, per) {
  const xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9; const m = n => ((n % per) + per) % per;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const cx = xi + i, cy = yi + j, px = cx + h2(m(cx), m(cy)), py = cy + h2(m(cx) + 71, m(cy) + 13);
    const d = Math.hypot(px - x, py - y); if (d < a) { b = a; a = d; } else if (d < b) b = d;
  } return [a, b];
}

// ---------- Mapas de normales (la altura va en el canal alfa y sirve de mapa de rugosidad) ----------
function normalTex(size, strength, hf) {
  const H = new Float32Array(size * size), D = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = hf(x / size, y / size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, l = H[y * size + (x + size - 1) % size], r = H[y * size + (x + 1) % size];
    const d = H[((y + size - 1) % size) * size + x], u = H[((y + 1) % size) * size + x];
    let nx = (l - r) * strength, ny = (d - u) * strength; const k = 1 / Math.hypot(nx, ny, 1);
    D[i * 4] = 127.5 + 127.5 * nx * k; D[i * 4 + 1] = 127.5 + 127.5 * ny * k; D[i * 4 + 2] = 127.5 + 127.5 * k; D[i * 4 + 3] = clamp(H[i], 0, 1) * 255;
  }
  const t = new THREE.DataTexture(D, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export const TX = {};
// Texturas fotográficas (Poly Haven, CC0; ramas y corteza de ez-tree, MIT). Ver creditos.txt
export async function cargarFotos(avisa) {
  const L = new THREE.TextureLoader(), l = { pasto: 1, pasto_n: 0, tierra: 1, roca: 1, roca_n: 0, arenisca: 1, arenisca_n: 0, corteza: 1, nieve: 1, nieve_n: 0, cielo: 2, cielo_c: 2, cielo_n: 2, cielo_o: 2, pino: 3, encina: 3, fresno: 3 }; let n = 0; const t = Object.keys(l).length;
  await Promise.all(Object.entries(l).map(async ([k, c]) => { const u = new URL(`../tex/${k}.${c === 3 ? 'webp' : 'jpg'}`, import.meta.url).href; let x;
    try { x = await L.loadAsync(u); } catch { try { x = await L.loadAsync(URL.createObjectURL(await (await fetch(u)).blob())); } catch { x = new THREE.DataTexture(new Uint8Array(k.endsWith('_n') ? [128, 128, 255, 255] : [150, 140, 120, 255]), 1, 1); x.needsUpdate = true; } }
    if (c === 1 || c === 3) x.colorSpace = THREE.SRGBColorSpace;
    if (c < 2) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; } if (c === 2) { x.wrapS = THREE.RepeatWrapping; x.generateMipmaps = false; x.minFilter = THREE.LinearFilter; } if (c === 3) x.anisotropy = 4; TX[k] = x; avisa(++n / t); }));
}
export function makeTextures() {
  TX.asfalto = normalTex(512, 3.4, (x, y) => { const w = worley(x * 62, y * 62, 62), v = worley(x * 118 + 3, y * 118, 118); return Math.max(clamp(1.05 - w[0] * 1.5, 0, 1), clamp(.85 - v[0] * 1.3, 0, 1)) * .8 + noise(x * 256, y * 256, 256) * .2; });
  TX.relieve = normalTex(256, 9, (x, y) => { const q = fbm(x * 4, y * 4, 5, 4) * 1.5, q2 = fbm(x * 4 + 9, y * 4, 5, 4) * 1.5, w = worley(x * 4 + q, y * 7 + q2, 28); return sstep(0, .22, w[1] - w[0]) * .16 + (1 - Math.abs(fbm(x * 5, y * 5, 6, 5) * 2 - 1)) * .45 + fbm(x * 12, y * 12, 4, 12) * .39; });
  TX.muro = normalTex(256, 7, (x, y) => {
    const f = 8, r = Math.floor(y * f), xx = x * 4 + (r % 2) * .5, bx = xx - Math.floor(xx), by = y * f - r;
    const e = Math.min(sstep(0, .06, bx) * sstep(0, .06, 1 - bx), sstep(0, .12, by) * sstep(0, .12, 1 - by));
    return e * (.55 + .2 * h2(((Math.floor(xx) % 4) + 4) % 4, r)) + fbm(x * 16, y * 16, 4, 16) * .25;
  });
  TX.agua = normalTex(256, 5, (x, y) => { let s = 0; for (let i = 0; i < 3; i++) { const p = 5 << i; s += (1 - Math.abs(noise(x * p, y * p, p) * 2 - 1)) / (i + 1.4); } return s * .5; });
}

// ---------- Interruptores compartidos por todos los materiales ----------
export const G = {
  uTime: { value: 0 }, uNoise: { value: 1 }, uNormal: { value: 1 }, uRough: { value: 1 }, uSSS: { value: 1 },
  uCaus: { value: 1 }, uRim: { value: 1 }, uSunDir: { value: new THREE.Vector3(.62, .3585, .67).normalize() },
  uLluvia: { value: 0 }, uLam: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -999, 0, 0)) }, uFoco: { value: new THREE.Vector4(0, -999, 0, 0) }, uFocoD: { value: new THREE.Vector3(1, 0, 0) }
};
/** Ajustes que cambian el código de los materiales: se fijan antes de crear cada circuito. */
export const MODO = { farolas: false, noche: false
};
export const GLSL_NOISE = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s/.9375;}
float caustic(vec2 p,float t){vec2 q=p;float c=0.;for(int i=0;i<3;i++){float k=float(i)+1.;q+=vec2(sin(t*.9+q.y*1.3+k),cos(t*.7+q.x*1.5-k))*.55;c+=1./(.12+length(vec2(sin(q.x+t*.3),cos(q.y-t*.2))));}return pow(clamp(c/9.,0.,2.),2.6);}`;

/* material(opciones): MeshStandardMaterial ampliado.
   nm: mapa de normales, ns: escala, nk: fuerza, tri: proyección triplanar
   cuerpo: GLSL que retoca diffuseColor, wetness (r) y emisión (em)
   rm: lee rugosidad/metal/emisión de los vértices   leaf: translucidez (SSS)   rim: filo de luz */
export function material(o = {}) {
  const { nm, ns = .25, nk = 1, tri, cuerpo = '', pars = '', rm, leaf, rim, caus, viento, uniforms = {}, vpars, vmain, obj, met, clave, ...p } = o; const co = obj ? 'vOP' : 'vWP';
  const m = p.clearcoat !== undefined ? new THREE.MeshPhysicalMaterial(p) : new THREE.MeshStandardMaterial(p);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, uniforms); if (nm) s.uniforms.uNM = { value: nm };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vWP;varying vec3 vWN;uniform float uTime;${MODO.farolas ? 'uniform vec4 uLam[8];varying vec3 vLam;' : ''}${rm ? 'attribute vec3 aRM;varying vec3 vRM;' : ''}${vpars || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      {vec3 q=objectNormal;
      #ifdef USE_INSTANCING
       q=mat3(instanceMatrix)*q;
      #endif
      vWN=mat3(modelMatrix)*q;}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${rm ? 'vRM=aRM;' : ''}${vmain || ''}
      {vec4 q=vec4(transformed,1.);
      #ifdef USE_INSTANCING
       q=instanceMatrix*q;
      #endif
      q=modelMatrix*q;vWP=q.xyz;}
      ${MODO.farolas ? `{vLam=vec3(0.);vec3 nn=normalize(vWN);for(int i=0;i<8;i++){vec3 l=uLam[i].xyz-vWP;float d2=dot(l,l);vLam+=vec3(1.,.66,.36)*uLam[i].w*(.35+.65*max(0.,dot(nn,l/sqrt(d2))))/(1.+d2*.045)*smoothstep(1100.,300.,d2);}}` : ''}
      ${viento ? `{float f=sin(uTime*1.7+vWP.x*.35+vWP.z*.3+position.y*1.5)*${viento.toFixed(3)};transformed.xz+=f*vec2(1.,.6)*max(0.,position.y);}` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP;varying vec3 vWN;uniform float uTime,uNoise,uNormal,uRough,uSSS,uCaus,uRim;uniform vec3 uSunDir;uniform float uLluvia;${MODO.farolas ? 'varying vec3 vLam;' : ''}${MODO.noche ? 'uniform vec4 uFoco;uniform vec3 uFocoD;' : ''}
      ${nm ? 'uniform sampler2D uNM;' : ''}${rm ? 'varying vec3 vRM;' : ''}${GLSL_NOISE}${pars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float rr=-1.,nkv=1.;vec3 em=vec3(0.);vec4 nt=vec4(.5,.5,1.,.5);vec3 gN=normalize(vWN);
      ${nm ? (tri ? `vec3 tw=pow(abs(${obj ? 'vON' : 'gN'}),vec3(4.));tw/=tw.x+tw.y+tw.z;vec4 tX=texture2D(uNM,${co}.zy*${ns.toFixed(4)}),tY=texture2D(uNM,${co}.xz*${ns.toFixed(4)}),tZ=texture2D(uNM,${co}.xy*${ns.toFixed(4)});nt=tX*tw.x+tY*tw.y+tZ*tw.z;`
        : `nt=texture2D(uNM,vWP.xz*${ns.toFixed(4)});`) : ''}
      ${cuerpo}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      if(rr>=0.)roughnessFactor=rr;${rm ? 'roughnessFactor=vRM.x;' : ''}roughnessFactor=mix(.55,roughnessFactor,uRough);roughnessFactor*=1.-uLluvia*${leaf ? '.25' : '.5'}*smoothstep(-.2,.7,gN.y);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      ${rm ? 'metalnessFactor=vRM.y;' : ''}${met ? 'metalnessFactor=met;' : ''}metalnessFactor*=uRough;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${nm ? `{float nk=${nk.toFixed(2)}*uNormal*nkv;vec3 wn=inverseTransformDirection(normal,viewMatrix);
      ${tri ? `vec3 a=(tX.xyz*2.-1.),b=(tY.xyz*2.-1.),c=(tZ.xyz*2.-1.);
      vec3 d=vec3(0.,a.yx)*tw.x+vec3(b.x,0.,b.y)*tw.y+vec3(c.xy,0.)*tw.z;` : `vec3 b=nt.xyz*2.-1.;vec3 d=vec3(b.x,0.,b.y);`}
      wn=normalize(wn+d*nk);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance+=em;${rm ? 'totalEmissiveRadiance+=diffuseColor.rgb*vRM.z;' : ''}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      ${met ? `#ifdef USE_CLEARCOAT
 material.clearcoat*=brillo*uRough;
#endif` : ''}`)
      .replace('#include <opaque_fragment>', `outgoingLight=min(outgoingLight,vec3(2.)+totalEmissiveRadiance);
#include <opaque_fragment>`)   // solo lo emisivo puede llegar al resplandor
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
      ${leaf ? `{vec3 V=normalize(cameraPosition-vWP);float t=pow(clamp(dot(V,-normalize(uSunDir+gN*.25)),0.,1.),3.)*1.5+.12;
      reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.25,1.2,.55)*t*${leaf.toFixed(2)}*uSSS*.42;}` : ''}
      ${MODO.farolas ? 'reflectedLight.directDiffuse+=diffuseColor.rgb*vLam;' : ''}
      ${MODO.noche ? '{vec3 l=vWP-uFoco.xyz;float D=length(l);float c=dot(l/D,uFocoD);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.95,.85)*uFoco.w*smoothstep(.86,.985,c)*(.3+.7*abs(dot(gN,l/D)))/(1.+D*D*.0022)*smoothstep(1.5,5.,D);}' : ''}
      ${caus ? `if(vWP.y<0.&&uCaus>0.){float dp=-vWP.y;float c=caustic(vWP.xz*1.05,uTime*1.3);
      reflectedLight.directDiffuse*=1.+uCaus*(c*3.4-.25)*smoothstep(0.,.5,dp)*exp(-dp*.22);}` : ''}
      ${rim ? `{vec3 V=normalize(cameraPosition-vWP);vec3 wn=inverseTransformDirection(normal,viewMatrix);
      float f=pow(1.-clamp(dot(V,wn),0.,1.),4.);totalEmissiveRadiance+=f*uRim*vec3(1.,.94,.85)*.13*smoothstep(-.35,.5,wn.y);}` : ''}`);
  };
  m.customProgramCacheKey = () => JSON.stringify([ns, nk, !!tri, cuerpo, pars, !!rm, leaf, !!rim, !!caus, viento, !!nm, vmain, obj, met, o.clave, MODO.farolas, MODO.noche]);
  return m;
}

// ---------- Constructor de piezas: junta formas con color, rugosidad, metal y emisión por vértice ----------
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.r = []; this.i = []; this.m = new THREE.Matrix4(); }
  add(geo, color, o = {}) {
    const { rough = .6, metal = 0, em = 0, pos = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1] } = o;
    const m = o.m || new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...sc));
    const g = geo.clone().applyMatrix4(m), P = g.attributes.position, N = g.attributes.normal, b = this.p.length / 3, c = new THREE.Color(color);
    const vc = g.attributes.color;
    for (let k = 0; k < P.count; k++) {
      this.p.push(P.getX(k), P.getY(k), P.getZ(k)); this.n.push(N.getX(k), N.getY(k), N.getZ(k));
      if (vc) this.c.push(vc.getX(k), vc.getY(k), vc.getZ(k)); else this.c.push(c.r, c.g, c.b);
      this.r.push(rough, metal, em);
    }
    const flip = m.determinant() < 0, I = g.index ? g.index.array : [...Array(P.count).keys()];
    for (let k = 0; k < I.length; k += 3) flip ? this.i.push(b + I[k], b + I[k + 2], b + I[k + 1]) : this.i.push(b + I[k], b + I[k + 1], b + I[k + 2]);
    return this;
  }
  // tubo entre dos puntos, con grosor distinto en cada extremo
  tube(a, b, r1, r2, color, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const g = o.cap === false ? new THREE.CylinderGeometry(r2, r1, L, o.seg || 10, 1, true) : capsule(r1, r2, L, o.seg || 12);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return this.add(g, color, { ...o, m: new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new THREE.Vector3(1, 1, o.flat || 1)) });
  }
  build() {
    const g = new THREE.BufferGeometry(), f = a => new THREE.Float32BufferAttribute(a, 3);
    g.setAttribute('position', f(this.p)); g.setAttribute('normal', f(this.n)); g.setAttribute('color', f(this.c)); g.setAttribute('aRM', f(this.r));
    g.setIndex(this.i); return g;
  }
}
function capsule(r1, r2, L, seg) {
  const p = []; for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + i / 4 * Math.PI / 2; p.push(new THREE.Vector2(Math.max(1e-4, Math.cos(a) * r1), -L / 2 + Math.sin(a) * r1)); }
  for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; p.push(new THREE.Vector2(Math.max(1e-4, Math.cos(a) * r2), L / 2 + Math.sin(a) * r2)); }
  return new THREE.LatheGeometry(p, seg);
}
/* Superficie que une secciones a lo largo del eje X: [x, yCentro, alto/2, ancho/2, exponente] */
export function loft(secs, seg = 20, cap = true) {
  if (secs.length > 3) { // suaviza las secciones con una curva de Catmull-Rom
    const o = [], q = (i, k) => { const s = secs[clamp(i, 0, secs.length - 1)]; return s[k] ?? 2; };
    for (let i = 0; i < secs.length - 1; i++) for (let t = 0; t < 1; t += .25) { const r = []; for (let k = 0; k < 5; k++) { const a = q(i - 1, k), b = q(i, k), c = q(i + 1, k), d = q(i + 2, k); r.push(b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))); } r[2] = Math.max(r[2], .002); r[3] = Math.max(r[3], .002); o.push(r); }
    o.push(secs[secs.length - 1]); secs = o;
  }
  const p = [], idx = [], n = secs.length;
  for (const [x, y, h, w, e = 2] of secs) for (let j = 0; j < seg; j++) {
    const a = j / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 2 / e;
    p.push(x, y + Math.sign(s) * Math.abs(s) ** k * h, Math.sign(c) * Math.abs(c) ** k * w);
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  if (cap) for (const i of [0, n - 1]) { const b = p.length / 3; p.push(secs[i][0], secs[i][1], 0); for (let j = 0; j < seg; j++) { const a = i * seg + j, c = i * seg + (j + 1) % seg; i ? idx.push(a, c, b) : idx.push(c, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
