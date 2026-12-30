// Elementos propios de cada circuito: ciudad nocturna, farolas, boxes, arcos de piedra, lluvia y nieve.
import * as THREE from 'three';
import { G, MODO, TX, Builder, clamp, sstep, fbm, rng } from './util.js';
import { DEF, en, altura, distPista, LARGO, N, DS, datos, META, dentro, enPuente, GALERIA } from './pista.js';
import { mallar, cono, uni } from './malla.js';
const giro = o => -Math.atan2(o.tz, o.tx);
let edificios = [], conten = [], gruas = [];

/** Decide dónde van edificios y contenedores para no plantar árboles encima. */
export function reservar(enCasa) {
  edificios = []; conten = []; gruas = []; const R = rng(23), O = {}, libre = (x, z, r) => !enCasa.some(c => (c.x - x) ** 2 + (c.z - z) ** 2 < (r + (c.rad || 6)) ** 2);
  if (DEF.boxes) for (let k = -60; k <= 60; k += 8) { en(META + k, DEF.lado * 24, O); enCasa.push({ x: O.x, z: O.z, rad: 9 }); }
  if (!DEF.ciudad) return;
  for (let v = 0; v < 2; v++) for (let s = 0; s < LARGO; s += 17) for (const l of [-1, 1]) {
    const w = 13 + R() * 13, p = 13 + R() * 11, d = l * (17 + p / 2 + v * 32 + R() * 5); en(s + R() * 6, d, O); const [dd] = distPista(O.x, O.z); if (dd < 16.5 + p / 2 || O.z > 318 - p || altura(O.x, O.z) < 4 || (Math.abs(s - META) < 62 && v === 0) || !libre(O.x, O.z, Math.max(w, p) * .62)) continue;
    const muelle = O.z > 200; if (muelle && R() < .8) { for (let i = 0; i < 2; i++) for (let a = -1; a <= 1; a++) { const n = 1 + Math.floor(R() * 4); for (let h = 0; h < n; h++) conten.push({ x: O.x + O.tx * a * 0 - O.tz * a * 2.7, y: altura(O.x, O.z) + 1.3 + h * 2.6, z: O.z + O.tz * a * 0 + O.tx * a * 2.7, r: giro(O), c: new THREE.Color(['#7d2b22', '#254a63', '#a8762b', '#3c5a43', '#8a8a86', '#5a2f4a'][Math.floor(R() * 6)]) }); } enCasa.push({ x: O.x, z: O.z, rad: 8 }); continue; }
    const c = Math.exp(-((O.x - 60) ** 2 + (O.z + 170) ** 2) / 60000), h = 14 + R() * 26 + c * (30 + R() * 75) + v * 10; edificios.push({ x: O.x, z: O.z, y: altura(O.x, O.z) - 1, r: giro(O), w, h, p, t: R() }); enCasa.push({ x: O.x, z: O.z, rad: Math.max(w, p) * .62 });
  }
  for (let i = 0; i < 90; i++) { const a = R() * 6.283, q = 470 + R() * 330, x = Math.cos(a) * q, z = Math.sin(a) * q; if (z > 290) continue; edificios.push({ x, z, y: altura(x, z) - 3, r: Math.floor(R() * 2) * 1.57 + .2, w: 24 + R() * 22, p: 24 + R() * 20, h: 40 + R() * R() * 150, t: R() }); }
  for (const x of [-250, -60, 230]) gruas.push([x, 322]);
}

export function extras(mundo, c) {
  const { scene, poner, repartir, cinta, material, matMetal, matHorm, matStd, lona, canvasTex, O, LADO, B, lluvia, F } = c, V = THREE.Vector3, R = rng(77);
  // ---------- Farolas: el asfalto dibuja su charco de luz y el resto usa las ocho más cercanas ----------
  if (MODO.farolas) {
    const b = new Builder(); b.tube([0, -.6, 0], [0, 7.6, 0], .1, .06, '#3a3d40', { rough: .5, metal: .7, cap: false, seg: 8 }).tube([0, 7.6, 0], [0, 8.3, -3.2], .055, .045, '#3a3d40', { rough: .5, metal: .7, seg: 7 }).add(new THREE.BoxGeometry(.32, .12, .9), '#2b2d30', { pos: [0, 8.33, -3.5], rough: .5 });
    const f = [], lz = []; for (let s = 0, i = 0; s < Math.floor(LARGO / 28) * 28; s += 28, i++) { const l = i % 2 ? -1 : 1; if (dentro(s, GALERIA, 4)) continue; en(s, l * 11.45, O); f.push({ x: O.x, y: O.y, z: O.z, r: giro(O) + (l < 0 ? Math.PI : 0) }); en(s, l * 7.9, O); lz.push(new THREE.Vector4(O.x, O.y + 8.2, O.z, DEF.nocturno ? 9 : 5.5)); }
    repartir(b.build(), matMetal, f); const ml = new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 5.2, 2.6) }); mundo.luces.push(ml); repartir(new THREE.BoxGeometry(.26, .05, .8).translate(0, 8.26, -3.5), ml, f, { cast: false });
    const orden = lz.map((l, i) => [0, i]); mundo.anim.push((t, cam) => { const x = cam.position.x, z = cam.position.z, F = new V(0, 0, -1).applyQuaternion(cam.quaternion); for (const o of orden) { const l = lz[o[1]]; o[0] = (l.x - x - F.x * 16) ** 2 + (l.z - z - F.z * 16) ** 2; } orden.sort((a, b) => a[0] - b[0]); for (let i = 0; i < 8; i++) G.uLam.value[i].copy(lz[orden[i][1]]); });
  }
  // ---------- Ciudad ----------
  if (DEF.ciudad) {
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), im = (l) => { const m = new THREE.InstancedMesh(g, mEd, l.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new V(0, 1, 0); l.forEach((e, i) => { M.compose(new V(e.x, e.y, e.z), Q.setFromAxisAngle(Y, e.r), new V(e.w, e.h, e.p)); m.setMatrixAt(i, M); m.setColorAt(i, new THREE.Color().setHSL(.08 + e.t * .5, .08, .10 + e.t * .14)); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); };
    const mEd = material({ roughness: .5, clave: 'edificio', vpars: 'varying vec3 vL;varying vec3 vOE;varying float vT;', vmain: 'vec3 es=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vL=position*es;vOE=normal;vT=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.091);', pars: 'varying vec3 vL;varying vec3 vOE;varying float vT;',
      cuerpo: `float lado=step(.5,abs(vOE.x)),h=lado>.5?vL.z:vL.x;float cr=step(.5,fract(vT*7.));vec2 cs=mix(vec2(2.7,3.3),vec2(1.7,3.5),cr);vec2 q=vec2(h,vL.y)/cs,id=floor(q),f=fract(q);float te=step(.5,vOE.y);
       vec2 mr=mix(vec2(.20,.24),vec2(.05,.10),cr);float v=step(mr.x,f.x)*step(f.x,1.-mr.x)*step(mr.y,f.y)*step(f.y,1.-mr.y*.7)*(1.-te);float s=vT*91.+lado*13.;float a=h21(id+s),pl=h21(vec2(id.y,s));
       float on=step(.74-.26*step(.8,pl),a)*step(1.,id.y);vec3 lu=mix(vec3(1.,.60,.28),vec3(.62,.80,1.),step(.72,h21(id*1.7+s)));float q4=h21(id+s+4.);float it=.10+.95*q4*q4;
       float cor=.55+.45*smoothstep(0.,.5,f.y);vec3 pared=diffuseColor.rgb*(.7+.5*fb(vec2(h,vL.y)*.35));diffuseColor.rgb=mix(pared,vec3(.02,.025,.03),v);rr=mix(.85,.08,v);em=lu*v*on*it*cor;
       float bj=step(id.y,.5)*(1.-te)*step(.5,fract(vT*3.7))*step(.15,f.y)*step(f.y,.8);em+=mix(vec3(1.3,.8,.45),mix(vec3(.25,1.1,1.3),vec3(1.4,.25,.7),step(.5,fract(vT*17.))),step(.55,fract(vT*11.)))*bj*1.1;` });
    const cel = new Map(); for (const e of edificios) { const k = Math.floor(e.x / 220) + ',' + Math.floor(e.z / 220); if (!cel.has(k)) cel.set(k, []); cel.get(k).push(e); } for (const l of cel.values()) im(l);
    { const l = edificios.filter(e => e.h > 62), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, .4, .25) }); repartir(new THREE.SphereGeometry(.45, 8, 6), m, l.map(e => ({ x: e.x, y: e.y + e.h + 3, z: e.z })), { cast: false }); mundo.anim.push(t => m.color.setRGB(Math.sin(t * 2.4) > 0 ? 7 : .4, .3, .2)); }
    { // rótulos luminosos
      const tx = [['BRISA', '#36e0ff'], ['CALA NORTE', '#ff4f86'], ['HOTEL ANCLA', '#ffc24d'], ['TRAMO 27', '#7dff9a'], ['LEVANTE', '#ff7a3d'], ['FARO RADIO', '#b48cff']].map(([t, col]) => { const q = canvasTex(1024, 192, (k, w, h) => { k.fillStyle = '#05060a'; k.fillRect(0, 0, w, h); k.strokeStyle = col; k.lineWidth = 9; k.strokeRect(10, 10, w - 20, h - 20); k.fillStyle = col; k.font = `italic 800 148px ${F}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(t, w / 2, h * .54, w * .86); }); return new THREE.MeshBasicMaterial({ map: q, color: new THREE.Color(2.7, 2.7, 2.7), side: THREE.DoubleSide }); });
      let i = 0; for (const e of edificios) { if (e.h < 20 || Math.hypot(e.x, e.z) > 450) continue; const [d, k] = distPista(e.x, e.z); if (d > 42 || (i++ % 3)) continue; en(k * DS, 0, O); const dx = O.x - e.x, dz = O.z - e.z, l = Math.hypot(dx, dz), m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(e.w * .85, 15), Math.min(e.w * .85, 15) * .1875), tx[i % 6]), lado = Math.sign(-Math.sin(e.r) * 0 + (dx * Math.sin(e.r) + dz * Math.cos(e.r))) || 1; m.position.set(e.x + Math.sin(e.r) * lado * (e.p / 2 + .25), e.y + 9 + (i % 4) * 2.6, e.z + Math.cos(e.r) * lado * (e.p / 2 + .25)); m.rotation.y = e.r + (lado < 0 ? Math.PI : 0); scene.add(m); } }
    { // contenedores
      const mt = material({ roughness: .55, metalness: .35, vpars: 'varying vec3 vOP;varying vec3 vOE;', vmain: 'vOP=position;vOE=normal;', pars: 'varying vec3 vOP;varying vec3 vOE;', cuerpo: 'float o=abs(vOE.z)>.5?vOP.x:vOP.z;float a=abs(fract(o*3.4)-.5)*2.;diffuseColor.rgb*=(.55+.5*smoothstep(.2,.8,a))*(.6+.7*fb(vWP.xy*.8+vWP.z));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.08,.05),smoothstep(.62,.8,fb(vOP.xy*2.+vWP.xz)));rr=.6;' }); repartir(new THREE.BoxGeometry(6.06, 2.55, 2.44), mt, conten); }
    for (const [x, z] of gruas) { const y = altura(x, z), b = new Builder(), k = { rough: .5, metal: .3, cap: false, seg: 6 }, col = '#a33b26'; for (const a of [-7, 7]) for (const q of [-6, 6]) b.tube([x + a, y - 3, z + q], [x + a * .8, y + 34, z + q * .8], .5, .4, col, k); for (const q of [-5, 5]) { b.tube([x - 6, y + 14, z + q], [x + 6, y + 14, z + q], .35, .35, col, k); b.tube([x + q * .9, y + 34, z - 34], [x + q * .9, y + 34, z + 44], .5, .5, col, k); b.tube([x + q * .9, y + 34, z - 30], [x + q * .5, y + 47, z], .22, .22, col, k); b.tube([x + q * .9, y + 34, z + 40], [x + q * .5, y + 47, z], .22, .22, col, k); b.tube([x + q, y + 34, z], [x + q * .5, y + 48, z], .4, .3, col, k); } b.add(new THREE.BoxGeometry(5, 3.4, 5), '#c9c5ba', { pos: [x, y + 31.5, z + 14] }); poner(b.build(), matMetal);
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6, 4.4) }); mundo.luces.push(m); for (const q of [-30, -10, 24, 42]) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.6, .3, .8), m); s.position.set(x, y + 33.2, z + q); scene.add(s); } }
    { // barcos amarrados con luces reflejadas en el agua
      for (const [x, L] of [[-180, 70], [10, 95], [300, 80]]) { const b = new Builder(), z = 366; b.add(new THREE.BoxGeometry(L, 9, 15), '#1d2530', { pos: [x, 2.4, z], rough: .6 }).add(new THREE.BoxGeometry(L * .16, 12, 12), '#b9bab5', { pos: [x - L * .38, 12, z], rough: .7 }); for (let i = 0; i < 26; i++) b.add(new THREE.BoxGeometry(6, 2.5, 2.4), ['#7d2b22', '#254a63', '#a8762b', '#3c5a43'][i % 4], { pos: [x - L * .22 + (i % 9) * 6.4, 8.2 + Math.floor(i / 9) * 2.6, z - 3 + (i % 3) * 3] }); poner(b.build(), matMetal); const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3.4, 2) }); for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(L * .14, .5, .1), m); s.position.set(x - L * .38, 8.5 + i * 2.2, z - 6.1); scene.add(s); } } }
  }
  // ---------- Boxes del autódromo y paneles ----------
  if (DEF.boxes) {
    en(META, LADO * 24, O); const g = new THREE.Group(), b = new Builder(); g.position.set(O.x, O.y - .3, O.z); g.rotation.y = giro(O) + (LADO > 0 ? 0 : Math.PI); scene.add(g); const L = 118;
    b.add(new THREE.BoxGeometry(L, 4.6, 11), '#dcdcd6', { pos: [0, 2.3, 2], rough: .8 }).add(new THREE.BoxGeometry(L + 2, .5, 15), '#c8cac8', { pos: [0, 4.9, .6], rough: .6 }).add(new THREE.BoxGeometry(L * .7, 3.4, 9), '#e4e4de', { pos: [0, 6.7, 2.6], rough: .8 }).add(new THREE.BoxGeometry(L * .72, .4, 14), '#b9372f', { pos: [0, 8.7, .8], rough: .5 }).add(new THREE.BoxGeometry(L * .68, 2, .1), '#16222a', { pos: [0, 6.9, -1.95], rough: .1, metal: .3 });
    for (let i = 0; i < 16; i++) { const x = -L / 2 + 4 + i * 7.35; b.add(new THREE.BoxGeometry(5.6, 3.5, .12), i % 3 ? '#23272c' : '#3b4046', { pos: [x, 1.85, -3.55], rough: .5, metal: .3 }).add(new THREE.BoxGeometry(5.6, .55, .1), ['#8e2430', '#235a72', '#a9812c'][i % 3], { pos: [x, 4.1, -3.58] }).add(new THREE.BoxGeometry(.4, 4.6, .5), '#f0f0ea', { pos: [x + 3.68, 2.3, -3.6] }); }
    b.add(new THREE.BoxGeometry(8, 17, 8), '#e4e4de', { pos: [L / 2 + 9, 8.5, 3] }).add(new THREE.BoxGeometry(9.4, 3.2, 9.4), '#16222a', { pos: [L / 2 + 9, 18.4, 3], rough: .1, metal: .3 }).add(new THREE.BoxGeometry(10.4, .5, 10.4), '#b9372f', { pos: [L / 2 + 9, 20.2, 3] }); const m = new THREE.Mesh(b.build(), matStd); m.castShadow = m.receiveShadow = true; g.add(m);
  }
  if (B === 'prado' || B === 'ciudad') { // vallas publicitarias pegadas a la barrera
    const marcas = [['BRISA', '#0f6f86', '#fff'], ['CALA NORTE', '#d7263d', '#fff'], ['LEVANTE LUBRICANTES', '#f2b134', '#15171a'], ['TRAMO 27', '#f4efe4', '#15171a'], ['FARO RACING', '#15171a', '#f2b134']].map(([t, a, k]) => lona(9, 1, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = k; c.font = `italic 800 ${h * .84}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, w / 2, h * .55, w * .9); }, DEF.nocturno ? .9 : 0)), g = new THREE.PlaneGeometry(9, 1).rotateY(Math.PI), l = marcas.map(() => []);
    for (let s = 5, i = 0; s < LARGO - 10; s += 9.6, i++) for (const q of [-1, 1]) { if (Math.abs(datos.K[Math.floor(s / DS) % N]) > 1 / 130 || enPuente(s, 6) || Math.floor(s / 60 + q) % 3 === 0) continue; en(s, q * (B === 'ciudad' ? 10.7 : 11.15), O); l[(i >> 2) % 5].push({ x: O.x, y: O.y + (B === 'ciudad' ? 1.0 : .62), z: O.z, r: giro(O) + (q > 0 ? 0 : Math.PI) }); }
    l.forEach((x, i) => x.length && repartir(g, marcas[i], x, { cast: false }));
  }
  // ---------- Arcos de piedra sobre la pista ----------
  for (const [x, z] of DEF.arcos || []) {
    const [, i] = distPista(x, z), s = i * DS; en(s, 0, O); const oy = O.y;
    const g = mallar(p => { const r = Math.hypot(p[0] / 1.12, (p[1] + 3) / 1.0), a = Math.atan2(p[1] + 3, p[0]), gr = 3.4 + 2.6 * Math.abs(Math.cos(a)) + (fbm(p[0] * .22 + 9, p[1] * .22 + p[2] * .3 + 9, 4) - .5) * 4.2; return Math.hypot(r - 18.5, p[2] / 1.35) - gr; }, [-29, -9, -11], [29, 23, 11], .95), m = new THREE.Mesh(g, material({ nm: TX.arenisca_n, ns: .12, nk: 1.5, tri: true, clave: 'arco', uniforms: { uAr: { value: TX.arenisca } }, pars: 'uniform sampler2D uAr;', cuerpo: `vec3 ra=texture2D(uAr,vWP.zy*.085).rgb*tw.x+texture2D(uAr,vWP.xz*.085).rgb*tw.y+texture2D(uAr,vWP.xy*.085).rgb*tw.z;float n1=fb(vWP.xz*.02),ca=vWP.y*.42+n1*3.;float b1=smoothstep(.35,.65,fb(vec2(ca,3.)));diffuseColor.rgb=ra*mix(vec3(.80,.36,.20),vec3(1.05,.70,.46),b1)*(.7+.5*fb(vWP.xy*.3+vWP.z*.2));rr=.9;` }));
    m.position.set(O.x, oy, O.z); m.rotation.y = giro(O) + Math.PI / 2; m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  // ---------- Lluvia o nieve ----------
  if (lluvia || DEF.nevando) {
    const nv = !lluvia, n = nv ? 1500 : 2600, p = new Float32Array(n * 6), k = new Float32Array(n * 2), g = new THREE.BufferGeometry(), r = rng(3); for (let i = 0; i < n; i++) { const a = [r() * 36, r() * 18, r() * 36]; p.set(a, i * 6); p.set(a, i * 6 + 3); k[i * 2 + 1] = 1; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1)); const u = { uTime: G.uTime, uC: { value: new V() }, uVel: { value: new V() }, uCol: { value: new THREE.Vector4(...(nv ? [1, 1, 1, .75] : DEF.nocturno ? [.5, .5, .55, .16] : [.75, .8, .85, .20])) } };
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `attribute float k;uniform float uTime;uniform vec3 uC,uVel;varying float vA;void main(){vec3 v=vec3(${nv ? 'sin(uTime*.7+position.y)*.6,-1.6,cos(uTime*.5+position.x)*.6' : '1.2,-17.,.6'});vec3 q=mod(position+v*uTime-uC,vec3(36.,18.,36.))-vec3(18.,7.,18.)+uC;q-=(v-uVel*.55)*k*${nv ? '.012' : '.022'};if(k>.5)q.y+=${nv ? '.03' : '0.'};vA=1.-k*.6;vec4 e=viewMatrix*vec4(q,1.);vA*=smoothstep(.6,2.5,-e.z)*smoothstep(18.,9.,length(e.xyz));gl_Position=projectionMatrix*e;}`, fragmentShader: 'uniform vec4 uCol;varying float vA;void main(){gl_FragColor=vec4(uCol.rgb,uCol.a*vA);}' }));
    m.frustumCulled = false; m.renderOrder = 9; m.layers.set(c.capa); scene.add(m); mundo.lluviaVel = u.uVel.value; mundo.anim.push((t, cam) => u.uC.value.copy(cam.position));
  }
}
