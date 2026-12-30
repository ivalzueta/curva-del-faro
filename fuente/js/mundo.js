// Escenario: terreno, carretera, vegetación, pueblo, puente, galería, faro, cielo y agua.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TX, G, GLSL_NOISE, material, Builder, loft, canvasTex, rng, clamp, lerp, sstep, noise, fbm } from './util.js';
import { DEF, INV, en, altura, distPista, LARGO, N, DS, datos, ANCHO, LIMITE, META, PUENTES, GALERIA, PUEBLO, dentro, enPuente } from './pista.js';
import { MODO } from './util.js';
import { extras, reservar } from './extras.js';
import { mallar, cono, uni } from './malla.js';

export const REFLEJO = 1;                       // capa de lo que NO sale en el reflejo (hierba, detalles)
export function crearMundo(escena, { lluvia = false } = {}) {
  const scene = new THREE.Group(), B = DEF.bioma, LADO = DEF.lado * (INV ? -1 : 1), BASE = '#ffffff'; escena.add(scene);
  const conRio = DEF.puentes.length > 0 || B !== 'ciudad';
  const R = rng(7), V = THREE.Vector3, mundo = { grupo: scene, luces: [], densos: [], anim: [], densidad(f) { for (const [m, n] of mundo.densos) m.count = Math.max(1, Math.round(n * f)); } };

  // ---------- Terreno ----------
  const SUELO = {'prado': 'past=mix(past,past*vec3(.62,.95,.42),.75);hierba=mix(past,seco,smoothstep(.62,.8,n1*.6+n2*.4)*.6)*(.9+.2*n3);hierba*=mix(1.,.88+.24*step(.5,fract((vWP.x*.6+vWP.z)*.09)),(1.-smoothstep(26.,46.,vRd))*uNoise);', 'desierto': 'vec3 ds=mix(texture2D(uAr,vWP.xz*.075).rgb,tB*1.5,.35)*vec3(.95,.60,.40);hierba=mix(ds,ds*vec3(.78,.80,.72),smoothstep(.45,.7,n2));vec3 ra=(texture2D(uAr,vWP.zy*.085).rgb*tw.x+texture2D(uAr,vWP.xz*.085).rgb*tw.y+texture2D(uAr,vWP.xy*.085).rgb*tw.z);float ca=vWP.y*.42+n1*3.+n2*.7;float b1=smoothstep(.35,.65,fb(vec2(ca,3.))),b2=smoothstep(.55,.62,vn(vec2(ca*2.7,9.)));roca=ra*mix(vec3(.80,.36,.20),vec3(1.05,.70,.46),b1)*(.72+.4*estr)*(1.-.28*b2);', 'nieve': 'hierba*=vec3(.7,.75,.7);roca*=vec3(.72,.74,.80);', 'ciudad': 'vec2 lo=abs(fract(vWP.xz*.2)-.5);float jl=smoothstep(.485,.495,max(lo.x,lo.y));vec3 cem=vec3(.20,.20,.195)*(.62+.7*n2)*(.85+.25*n3)*(1.-.5*jl);hierba=mix(cem,hierba*.5,smoothstep(40.,75.,vRd)*smoothstep(.5,.65,n1)*.6);roca*=.6;', 'costa': ''};
  const PLAYA = { costa: [2.2, 3.7], prado: [-.9, .4], desierto: [-1, .9], nieve: [.2, 1.2], ciudad: [-8, -7] }[B];
  const cuerpoSuelo = `
   float n1=mix(.5,fb(vWP.xz*.021),uNoise),n2=mix(.5,fb(vWP.xz*.19+9.),uNoise),n3=mix(.5,vn(vWP.xz*2.3),uNoise),n4=mix(.5,vn(vWP.xz*9.),uNoise);
   float hh=vWP.y,sl=gN.y;
   vec2 u1=vWP.xz*.125,u2=mat2(.8,.6,-.6,.8)*vWP.xz*.043;float L0=.7*smoothstep(260.,40.,distance(cameraPosition,vWP));
   vec3 gA=texture2D(uGr,u1).rgb,gB=texture2D(uGr,u2).rgb,tA=texture2D(uTi,vWP.xz*.21).rgb,tB=texture2D(uTi,u2*1.7).rgb;
   vec3 past=mix(gB,gA,.55)*vec3(.80,1.02,.95);past=mix(vec3(dot(past,vec3(.3,.6,.1))),past,.78)*1.12;vec3 seco=mix(tB,tA,.55)*vec3(.86,.92,.80);
   float ks=smoothstep(.47,.70,n1*.6+n2*.4);vec3 hierba=mix(past,seco,ks*.85);hierba=mix(hierba,hierba*vec3(.62,.80,.52),smoothstep(.45,.7,fb(vWP.xz*.052+40.))*.75*(1.-ks));
   vec3 rA=texture2D(uRo,vWP.zy*.11).rgb*tw.x+texture2D(uRo,vWP.xz*.11).rgb*tw.y+texture2D(uRo,vWP.xy*.11).rgb*tw.z,rB=texture2D(uRo,vec2(vWP.x+vWP.z,vWP.y)*.031).rgb;
   vec3 roca=mix(rB,rA,.5+L0*.4)*vec3(1.75,1.72,1.68);roca=mix(vec3(dot(roca,vec3(.33))),roca,.62);
   float estr=fb(vec2(vWP.y*.55+n1*5.,n2*2.));roca*=.62+.62*estr;roca=mix(roca,roca*vec3(.8,.86,.7),smoothstep(.5,.8,n2)*.6);
   vec3 arena=mix(texture2D(uAr,vWP.xz*.09).rgb,texture2D(uTi,vWP.xz*.33).rgb*1.5,.55)*vec3(.86,.93,.96);
   hierba=mix(vec3(.17,.17,.075),hierba,uNoise);roca=mix(vec3(.30,.26,.22),roca,uNoise);arena=mix(vec3(.55,.44,.30),arena,uNoise);
   ${SUELO[B]}
   float kr=smoothstep(.90,.76,sl+(n2-.5)*.26+(n3-.5)*.08);
   vec3 col=mix(hierba,roca,kr);rr=mix(.95,.82,kr);
   nkv=mix(.0,1.,kr);float ka=1.-smoothstep(${PLAYA[0].toFixed(1)},${PLAYA[1].toFixed(1)},hh+(n2-.5)*2.2);col=mix(col,arena,ka);nkv*=1.-.88*ka;
   float mojado=1.-smoothstep(.1,1.,hh+(n2-.5)*.7);col*=1.-.42*mojado;rr=mix(rr,.35,mojado*.8);
   float gr=1.-smoothstep(.9,3.2,vRd-9.3+(n2-.5)*3.);col=mix(col,mix(vec3(.37,.315,.245)*(.7+.5*n4),tA*vec3(1.08,1.16,1.16),uNoise),gr*.85*(1.-ka*.6)*${B === 'ciudad' ? '.0' : '1.'}${B === 'desierto' ? ');col*=mix(vec3(1.),vec3(1.12,.86,.68),gr*.7' : ''});
   ${B === 'nieve' ? `vec3 nv=mix(vec3(.74,.79,.86),vec3(.86,.88,.90),texture2D(uNi,vWP.xz*.35).r)*(.88+.14*n2);float kn=smoothstep(.70,.86,sl+(n2-.5)*.30+(n3-.5)*.10+smoothstep(20.,120.,hh)*.10)*smoothstep(.2,1.6,hh)*(1.-.72*gr*smoothstep(.35,.6,n2+.12));col=mix(col,mix(vec3(.8),nv,uNoise),kn);rr=mix(rr,.62,kn);nkv*=1.-.75*kn;` : ''}
   if(hh<0.){float dp=-hh;col=mix(col,vec3(.05,.20,.19),1.-exp(-dp*.30));col*=mix(1.,.5+.8*n1,.6);}
   diffuseColor.rgb=col;`;
  const matSuelo = material({ nm: B === 'desierto' ? TX.arenisca_n : TX.roca_n, ns: B === 'desierto' ? .085 : .11, nk: 1.25, tri: true, clave: 'suelo', uniforms: { uGr: { value: TX.pasto }, uGrN: { value: TX.pasto_n }, uTi: { value: TX.tierra }, uRo: { value: TX.roca }, uAr: { value: TX.arenisca }, uNi: { value: TX.nieve } }, cuerpo: cuerpoSuelo, caus: true, vpars: 'attribute float aRd;varying float vRd;', vmain: 'vRd=aRd;', pars: 'varying float vRd;uniform sampler2D uGr,uGrN,uTi,uRo,uAr,uNi;' });
  { const f = matSuelo.onBeforeCompile; matSuelo.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `{vec3 g=texture2D(uGrN,vWP.xz*.125).xyz*2.-1.;vec3 w=inverseTransformDirection(normal,viewMatrix);w=normalize(w+vec3(g.x,0.,-g.y)*1.3*uNormal*(1.-kr)*(1.-.6*ka)*${B === 'ciudad' ? '.0' : B === 'nieve' ? '.35' : '1.'});normal=normalize((viewMatrix*vec4(w,0.)).xyz);}\n#include <emissivemap_fragment>`); }; }
  function malla(tam, seg, baja) {
    const g = new THREE.PlaneGeometry(tam, tam, seg, seg).rotateX(-Math.PI / 2), P = g.attributes.position, rd = new Float32Array(P.count), inf = {};
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i); let h = altura(x, z, inf); rd[i] = Math.min(inf.d, 99);
      if (baja) h -= Math.max(Math.abs(x), Math.abs(z)) < 495 ? 70 : 2.5; P.setY(i, h);
    }
    g.setAttribute('aRd', new THREE.BufferAttribute(rd, 1)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, matSuelo); m.receiveShadow = true; m.castShadow = !baja; scene.add(m); return m;
  }
  malla(1000, 280); malla(3600, 90, true);
  { // mapa de alturas para que el agua sepa su profundidad
    const n = 256, D = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) D[j * n + i] = altura((i / (n - 1) - .5) * 1000, (j / (n - 1) - .5) * 1000);
    const h = new Uint16Array(n * n); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(D[i]);
    mundo.alturas = new THREE.DataTexture(h, n, n, THREE.RedFormat, THREE.HalfFloatType); mundo.alturas.minFilter = mundo.alturas.magFilter = THREE.LinearFilter; mundo.alturas.needsUpdate = true;
  }

  // ---------- Cintas a lo largo del circuito ----------
  // perfil: [[d, y], ...]; devuelve una tira con uv = (posición en el perfil en m, s)
  function cinta(perfil, s0, s1, paso = 2, doble) {
    const n = Math.max(1, Math.round((s1 - s0) / paso)), p = [], uv = [], id = [], o = {}, m = perfil.length; let ac = [0];
    for (let j = 1; j < m; j++) ac[j] = ac[j - 1] + Math.hypot(perfil[j][0] - perfil[j - 1][0], perfil[j][1] - perfil[j - 1][1]);
    for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n); en(s, 0, o); for (let j = 0; j < m; j++) { const d = perfil[j][0]; p.push(o.x - o.tz * d, o.y + perfil[j][1], o.z + o.tx * d); uv.push(ac[j], s); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; id.push(a, b, c, b, d, c); if (doble) id.push(a, c, b, b, c, d); }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id);
    g = g.toNonIndexed(); g.computeVertexNormals(); return g;
  }
  const poner = (g, mat, cast = true, capa) => { const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; if (capa) m.layers.set(capa); scene.add(m); return m; };

  // asfalto (normales suaves, dividido en trozos para no dibujar lo que no se ve)
  const matAsfalto = material({
    nm: TX.asfalto, ns: .85, nk: .34, clave: 'asfalto', vpars: 'varying vec2 vU;', vmain: 'vU=uv;', pars: 'varying vec2 vU;uniform float uFarol;', uniforms: { uFarol: { value: DEF.nocturno ? 1.7 : 1.5 } },
    cuerpo: `float d=vU.x-${ANCHO.toFixed(1)},s=vU.y;float aa=max(fwidth(d),.004),as=max(fwidth(s),.004);
     float n1=mix(.5,fb(vWP.xz*.11),uNoise),n2=mix(.5,fb(vec2(d*1.6,s*.06)),uNoise),n3=mix(.5,vn(vWP.xz*21.),uNoise);
     float pie=mix(.5,h21(floor(vWP.xz*38.)),uNoise*smoothstep(28.,6.,distance(cameraPosition,vWP)));
     vec3 col=vec3(.118,.117,.114)*(.74+.42*n1)*(.86+.26*n3)*(.62+.62*nt.a)*(.8+.4*pie);
     float parche=step(.80,h21(vec2(floor(s/23.),d>0.?1.:2.)))*step(abs(abs(d)-3.4),2.6)*step(abs(fract(s/23.)-.5),.36)*uNoise;col*=1.-.36*parche;
     float junta=(1.-smoothstep(.012,.03,abs(d+.35+.03*sin(s*.4))))*uNoise;col*=1.-.6*junta;
     float goma=exp(-pow((abs(d)-2.1)*.75,2.))*smoothstep(.2,.7,n2);col*=1.-.42*goma*uNoise;float polvo=smoothstep(4.8,7.,abs(d)+(n1-.5)*2.2);col=mix(col,${{ desierto: 'vec3(.42,.24,.14)', nieve: 'vec3(.55,.58,.62)', ciudad: 'vec3(.10,.10,.10)' }[B] || 'vec3(.24,.21,.17)'},polvo*.42*uNoise);
     float gf=fb(vWP.xz*.31+3.)-.5,gg=length(vec2(dFdx(gf),dFdy(gf)))/max(length(vec2(length(dFdx(vWP.xz)),length(dFdy(vWP.xz)))),1e-5);float grieta=smoothstep(.02,.006,abs(gf)/max(gg,.02))*smoothstep(26.,8.,distance(cameraPosition,vWP))*smoothstep(.55,.7,vn(vWP.xz*.045+4.));col*=1.-.45*grieta*uNoise;
     float gasto=mix(1.,smoothstep(.18,.5,fb(vWP.xz*2.6)+nt.a*.22-.06),uNoise*.85);
     float l=smoothstep(aa,-aa,abs(abs(d)-6.55)-.085);
     float c=smoothstep(aa,-aa,abs(d)-.07)*smoothstep(as,-as,abs(fract(s/9.)*9.-4.5)-1.6);
     float me=step(abs(s-${META.toFixed(1)}),1.2)*step(abs(d),6.45);
     float ch=mod(floor((s-${META.toFixed(1)}+1.2)/.6)+floor((d+10.)/.6),2.);
     float par=0.;for(int i=0;i<8;i++){float q=${META.toFixed(1)}-7.-float(i)*5.5;float dd=mod(float(i),2.)<.5?-2.6:2.6;
      par=max(par,step(abs(s-q),.09)*step(abs(d-dd),1.1));par=max(par,step(abs(abs(d-dd)-1.05),.07)*step(abs(s-q+.7),.75));}
     float pint=max(max(l,c)*gasto,par*.9);col=mix(col,vec3(.62,.61,.57),pint);col=mix(col,mix(vec3(.02),vec3(.7),ch),me);
     float hum=${B === 'desierto' ? '0.*' : ''}smoothstep(.66,.76,fb(vWP.xz*.045+20.))*uNoise;
     rr=mix(.78+.2*nt.a,.55,pint*.6);rr=mix(rr,.24,hum*(1.-nt.a*.75));col*=1.-.38*hum;
     col*=1.-.42*uLluvia;float ch2=smoothstep(.44,.60,fb(vWP.xz*.09+5.)+.10*smoothstep(4.,7.,abs(d)))*uLluvia;rr=mix(rr,.30,uLluvia);rr=mix(rr,.035,ch2);nkv=mix(1.,.12,ch2)*(1.-.45*uLluvia);
     ${GALERIA ? `float tun=smoothstep(${(GALERIA[0] - 2).toFixed(1)},${(GALERIA[0] + 6).toFixed(1)},s)*smoothstep(${(GALERIA[1] + 2).toFixed(1)},${(GALERIA[1] - 6).toFixed(1)},s);
     float la=abs(mod(s-${GALERIA[0].toFixed(1)},12.)-6.);em=col*vec3(1.,.62,.28)*tun*(5.5*exp(-la*la*.07)*exp(-(d+${(4 * LADO).toFixed(1)})*(d+${(4 * LADO).toFixed(1)})*.05)+.5);` : ''}
     ${MODO.farolas ? `{float q=mod(s,56.);float l1=min(q,56.-q),l2=abs(q-28.);em+=col*vec3(1.,.66,.36)*uFarol*(exp(-l1*l1*.0062-(d-4.5)*(d-4.5)*.013)+exp(-l2*l2*.0062-(d+4.5)*(d+4.5)*.013));}` : ''}
     diffuseColor.rgb=col;`
  });
  for (let i = 0; i < 24; i++) {
    const g = cinta([[-ANCHO, 0], [ANCHO, 0]], LARGO * i / 24, LARGO * (i + 1) / 24, 2);
    const n = g.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0); poner(g, matAsfalto, false);
  }
  // arcén de tierra
  const matArcen = material({ nm: TX.asfalto, ns: .3, nk: 1.1, clave: 'arcen', uniforms: { uTi: { value: TX.tierra } }, pars: 'uniform sampler2D uTi;', cuerpo: `float n=mix(.5,fb(vWP.xz*.5),uNoise),q=mix(.5,h21(floor(vWP.xz*24.)),uNoise);diffuseColor.rgb=mix(vec3(.33,.28,.22),texture2D(uTi,vWP.xz*.45).rgb*vec3(1.05,1.16,1.18),uNoise)*(.7+.35*q)*(.75+.5*nt.a);rr=.95;${{ prado: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.15,.045)*(.6+.8*q),smoothstep(.35,.6,n));', desierto: 'diffuseColor.rgb*=vec3(1.25,.80,.56);', nieve: 'diffuseColor.rgb=mix(diffuseColor.rgb*.7,vec3(.78,.81,.86),smoothstep(.36,.5,n));rr=.7;', ciudad: 'diffuseColor.rgb=vec3(.17,.17,.165)*(.7+.6*n);' }[B] || ''}` });
  for (const l of [-1, 1]) for (let i = 0; i < 8; i++) poner(cinta(l < 0 ? [[-12.6, -.75], [-9.6, -.14], [-ANCHO, -.02]] : [[ANCHO, -.02], [9.6, -.14], [12.6, -.75]], LARGO * i / 8, LARGO * (i + 1) / 8, 3), matArcen, false);

  // pianos rojos y blancos en las curvas
  const matPiano = material({ vpars: 'varying vec2 vU;', vmain: 'vU=uv;', pars: 'varying vec2 vU;', cuerpo: `float b=step(.5,fract(vU.y/3.2));diffuseColor.rgb=mix(vec3(.42,.035,.03),vec3(.55,.54,.51),b)*mix(1.,.38+.75*fb(vWP.xz*1.4),uNoise);rr=.42;` });
  const kerbs = [];
  for (const l of [-1, 1]) {
    let ini = null; const cv = i => { let m = 0; for (let j = -9; j <= 9; j += 3) m = Math.max(m, Math.abs(datos.K[(i + j + N) % N])); return m > 1 / 118; };
    for (let i = 0; i <= N; i++) { const c = i < N && cv(i); if (c && ini === null) ini = i; if (!c && ini !== null) { if (i - ini > 6) kerbs.push(cinta(l < 0 ? [[-8.15, -.06], [-7.9, .09], [-6.95, .005]] : [[6.95, .005], [7.9, .09], [8.15, -.06]], ini * DS, i * DS, 2)); ini = null; } }
  }
  poner(mergeGeometries(kerbs), matPiano, false);

  // ---------- Barreras ----------
  const matMetal = material({ vertexColors: true, rm: true, envMapIntensity: 1.2, cuerpo: 'diffuseColor.rgb*=mix(1.,.72+.5*fb(vWP.xz*.9+vWP.y*3.),uNoise);' });
  const matMuro = material({ nm: TX.muro, ns: .34, nk: 1.15, tri: true, cuerpo: `float n=mix(.5,fb(vWP.xz*.6+vWP.y),uNoise);diffuseColor.rgb=mix(vec3(.47,.42,.35),vec3(.33,.295,.25),n)*(.45+.85*nt.a);rr=.9;` });
  const matHorm = material({ nm: TX.asfalto, ns: .22, nk: .4, tri: true, vpars: 'varying vec2 vU;', vmain: 'vU=uv;', pars: 'varying vec2 vU;', cuerpo: `float n=mix(.5,fb(vWP.xz*.35+vWP.y*.8),uNoise);float ch=mix(.5,fb(vec2(vWP.x*2.+vWP.z*2.,vWP.y*.25)),uNoise);diffuseColor.rgb=vec3(.52,.49,.44)*(.6+.5*n)*(.75+.45*ch);rr=.85;` });
  const tipo = (s, l) => dentro(s, GALERIA, 3) ? 0 : enPuente(s, 6) ? 2 : B === 'ciudad' ? 2 : (l === LADO && dentro(s, PUEBLO, 40)) ? 1 : 3;   // 1 pretil, 2 puente, 3 quitamiedos
  const postes = [];
  for (const l of [-1, 1]) for (let i = 0, a = 0; i <= N; i++) {
    const t = tipo(a * DS, l); if (i < N && tipo(i * DS, l) === t && i - a < 90) continue;
    const s0 = a * DS, s1 = i * DS, D = LIMITE + .75, f = q => l > 0 ? q.map(([d, y]) => [d, y]) : q.map(([d, y]) => [-d, y]).reverse();
    if (t === 1 || t === 2) poner(cinta(f([[D, -.8], [D, .4], [D - .06, .42], [D - .06, .54], [D + .5, .54], [D + .5, .42], [D + .44, .4], [D + .44, -1.6]]), s0, s1, 3), t === 1 ? matMuro : matHorm);
    if (t === 2) { // barandilla que deja ver el mar
      const b = new Builder(); for (let s = s0; s < s1; s += 3) { const p = en(s, l * (D + .22), {}), q = en(Math.min(s + 3, s1), l * (D + .22), {}); for (const y of [.82, 1.12]) b.tube([p.x, p.y + y, p.z], [q.x, q.y + y, q.z], .038, .038, '#c9cdd0', { rough: .28, metal: .95, cap: false, seg: 8 }); b.tube([p.x, p.y + .4, p.z], [p.x, p.y + 1.14, p.z], .045, .045, '#c9cdd0', { rough: .28, metal: .95, cap: false, seg: 8 }); }
      poner(b.build(), matMetal);
    }
    if (t === 3) {
      const g = cinta(f([[D + .02, .42], [D - .07, .48], [D - .07, .56], [D + .02, .62], [D - .07, .68], [D - .07, .76], [D + .02, .82]]), s0, s1, 3, true);
      const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(.62), r = new Float32Array(n * 3); for (let k = 0; k < n; k++) { r[k * 3] = .32; r[k * 3 + 1] = .95; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aRM', new THREE.BufferAttribute(r, 3)); poner(g, matMetal);
      for (let s = s0; s < s1 - 1; s += 4) postes.push([s, l * (D + .1)]);
    }
    a = i;
  }

  // ---------- Reparto por celdas (para que la cámara descarte lo que no ve) ----------
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  function repartir(geo, mat, items, o = {}) {
    const c = new Map(); for (const it of items) { const k = Math.floor(it.x / 130) + ',' + Math.floor(it.z / 130); if (!c.has(k)) c.set(k, []); c.get(k).push(it); }
    for (const l of c.values()) {
      const im = new THREE.InstancedMesh(geo, mat, l.length);
      l.forEach((t, i) => { const e = t.e || 1; im.setMatrixAt(i, M.compose(new V(t.x, t.y, t.z), Q.setFromEuler(E.set(t.rx || 0, t.r || 0, t.rz || 0)), new V(e * (t.ex || 1), e * (t.ey || 1), e * (t.ex || 1)))); if (t.c) im.setColorAt(i, t.c); });
      im.castShadow = o.cast !== false; im.receiveShadow = true; if (o.capa) im.layers.set(o.capa); im.computeBoundingSphere(); scene.add(im); if (o.dens) mundo.densos.push([im, l.length]);
    }
  }
  const O = {};
  { const b = new Builder().add(new THREE.BoxGeometry(.1, 1.7, .14), '#9a9a98', { rough: .4, metal: .9 }).add(new THREE.BoxGeometry(.13, .1, .02), '#ff5a1c', { pos: [0, .62, -.08], em: .6 });
    repartir(b.build(), matMetal, postes.map(([s, d]) => { en(s, d, O); return { x: O.x, y: O.y, z: O.z, r: -Math.atan2(O.tz, O.tx) }; }), { capa: REFLEJO }); }

  // ---------- Puentes ----------
  for (let [p0, p1] of PUENTES) { if (p1 < p0) p1 += LARGO;
    poner(cinta([[11.3, -.45], [11.3, -1.5], [7, -2.1], [-7, -2.1], [-11.3, -1.5], [-11.3, -.45]], p0 - 10, p1 + 10, 3), matHorm);
    const b = new Builder(); for (let s = p0 + 14; s < p1 - 6; s += 26) for (const d of [-7, 7]) { en(s, d, O); const al = O.y + 14; b.add(new THREE.CylinderGeometry(1.1, 1.35, al, 18), '#fff', { pos: [O.x, O.y - 2 - al / 2, O.z] }); b.add(new THREE.CylinderGeometry(1.9, 1.1, 1.4, 18), '#fff', { pos: [O.x, O.y - 2.6, O.z] }); }
    poner(conUV(b.build()), matHorm); }
  function conUV(g) { g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }

  // ---------- Galería (semitúnel con columnas abierto al valle) ----------
  if (GALERIA) { const [g0, g1] = GALERIA, L = LADO, esp = q => L > 0 ? q : q.map(([d, y]) => [-d, y]).reverse(), matLuz = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5.2, 2.1) });
  
  poner(cinta(esp([[13, 6.3], [13, 5.5], [-10.8, 5.5], [-10.8, -.8]]), g0, g1, 3), matHorm);
  poner(cinta(esp([[-16, 6.6], [-10.8, 7], [13, 6.3]]), g0, g1, 3), matHorm);
  { const b = new Builder(), lu = new Builder();
    for (let s = g0 + .8; s < g1; s += 7.2) { en(s, 11.6 * L, O); const r = -Math.atan2(O.tz, O.tx); b.add(new THREE.BoxGeometry(.9, 6.4, 1.1), '#fff', { pos: [O.x, O.y + 2.4, O.z], rot: [0, r, 0] });
      en(s, L, O); b.add(new THREE.BoxGeometry(.6, .5, 23), '#fff', { pos: [O.x, O.y + 5.3, O.z], rot: [0, r, 0] }); }
    for (const s of [g0, g1]) { en(s, L, O); b.add(new THREE.BoxGeometry(.8, 1.9, 24.4), '#fff', { pos: [O.x, O.y + 6.35, O.z], rot: [0, -Math.atan2(O.tz, O.tx), 0] }); }
    poner(cinta(esp([[10.75, -.6], [10.75, .8], [11.1, .8], [11.1, -.8]]), g0, g1, 3), matHorm);
    for (let s = g0 + 6; s < g1; s += 12) { en(s, -10.5 * L, O); lu.add(new THREE.BoxGeometry(2.2, .16, .2), '#fff', { pos: [O.x, O.y + 4.4, O.z], rot: [0, -Math.atan2(O.tz, O.tx), 0] }); }
    poner(conUV(b.build()), matHorm); const m = new THREE.Mesh(lu.build(), matLuz); scene.add(m); } }

  // ---------- Vegetación ----------
  const texHierba = canvasTex(512, 256, (c, W, H) => { // matojo dibujado brizna a brizna
    const r = rng(41); c.clearRect(0, 0, W, H); c.lineCap = 'round'; for (let i = 0; i < 330; i++) { const x = W * .5 + (r() + r() - 1) * W * .46, h = H * (.3 + r() * .66) * (1 - Math.abs(x / W - .5) * .7), dx = (x - W / 2) * .35 + (r() - .5) * 60, se = r() < .55, t = se ? 44 + r() * 10 : 68 + r() * 22, g = c.createLinearGradient(0, H, 0, H - h);
      g.addColorStop(0, `hsl(${t},${22 + r() * 14}%,${9 + r() * 5}%)`); g.addColorStop(1, `hsl(${t},${se ? 26 + r() * 18 : 24 + r() * 16}%,${se ? 46 + r() * 20 : 26 + r() * 16}%)`); c.strokeStyle = g; c.lineWidth = 1.1 + r() * 1.7; c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + dx * .2, H - h * .6, x + dx, H - h); c.stroke(); } });
  // rama fotográfica: plano que nace en p y crece hacia dir; oscurece hacia el interior de la copa
  const Y = new V(0, 1, 0), rama = (x, y, z, dir, tam, giro, centro, luz) => {
    const p = new THREE.PlaneGeometry(tam, tam).translate(0, tam * .42, 0).rotateY(giro); p.applyMatrix4(M.compose(new V(x, y, z), Q.setFromUnitVectors(Y, dir.clone().normalize()), new V(1, 1, 1)));
    const P = p.attributes.position, n = p.attributes.normal, c = new Float32Array(12), u = p.attributes.uv; for (let k = 0; k < 4; k++) { const v = new V(P.getX(k) - centro[0], (P.getY(k) - centro[1]) * 1.3 + .3, P.getZ(k) - centro[2]).normalize(); n.setXYZ(k, v.x, v.y, v.z); const l = luz * (.48 + .62 * u.getY(k)); c.set([l, l, l], k * 3); } p.setAttribute('color', new THREE.BufferAttribute(c, 3)); return p; };
  const copa = (cx, cy, cz, n, rad, ex, tam, centro, arriba = .5) => { const g = []; for (let i = 0; i < n; i++) { const u = R() * 1.7 - .7, a = R() * 6.283, q = Math.sqrt(Math.max(0, 1 - u * u)), d = new V(Math.cos(a) * q, u * ex, Math.sin(a) * q), k = .25 + R() * .55; g.push(rama(cx + d.x * rad * k, cy + d.y * rad * k, cz + d.z * rad * k, d.clone().add(new V(0, arriba, 0)), tam * (.75 + R() * .5), R() * 3.14, centro, .55 + .5 * Math.max(0, Math.min(1, u * .6 + .5)))); } return g; };
  const follaje = (map, leaf, viento, { nevado, ...extra } = {}) => material({ map, alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, leaf, viento, cuerpo: `{vec2 tz=vec2(textureSize(map,0)),dx=dFdx(vMapUv)*tz,dy=dFdy(vMapUv)*tz;float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));diffuseColor.a*=1.+lod*.28;}diffuseColor.rgb*=mix(1.,.62+.7*fb(vWP.xz*.17),uNoise);rr=.72;${nevado ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.88),smoothstep(.30,.62,vn(vMapUv*9.+vWP.xz)*.6+vMapUv.y*.35)*.85);' : ''}`, ...extra });
  // las hojas usan la normal «hacia fuera» por las dos caras
  const dosCaras = m => { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); }; return m; };
  const mPino = dosCaras(follaje(TX.pino, 1.1, .008)), mArb = dosCaras(follaje(TX.fresno, 1.2, .015)), mEnc = dosCaras(follaje(TX.encina, 1.1, .012)), mCip = dosCaras(follaje(TX.pino, .5, .004, { color: '#8f9f8c' })), mHier = dosCaras(follaje(texHierba, .55, .1, { vertexColors: false }));
  const corteza = material({ map: TX.corteza, vertexColors: true, rm: true, nm: TX.relieve, ns: .8, nk: .6, tri: true, clave: 'corteza', cuerpo: 'diffuseColor.rgb*=1.15;' });
  const tronco = (t, a, b, r1, r2) => t.tube(a, b, r1, r2, '#ffffff', { seg: r1 > .15 ? 8 : 5, cap: false, rough: .95 });
  // uv cilíndrica aproximada para la corteza
  const uvT = g => { const P = g.attributes.position, N = g.attributes.normal, u = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { u[i * 2] = Math.abs(Math.atan2(N.getZ(i), N.getX(i)) / 3.1416); u[i * 2 + 1] = P.getY(i) * .55; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; };
  function pino(sem) { // pino piñonero: tronco sinuoso, ramas en abanico y copa aparasolada
    const c = [], t = new Builder(), s = (sem - .5) * 1.6, p = [[0, -.8, 0], [s * .25, 1.8, .1], [s * .8, 4, -.15], [s, 5.6, .1]]; for (let i = 0; i < 3; i++) tronco(t, p[i], p[i + 1], .30 - i * .055, .30 - (i + 1) * .055);
    const n = 11; for (let i = 0; i < n; i++) { const a = i * 2.4 + sem * 5, rr = i ? 1.0 + 1.9 * Math.sqrt(i / n) : 0, x = s + Math.cos(a) * rr, z = .1 + Math.sin(a) * rr, y = 7.5 - rr * rr * .115 + (R() - .5) * .35; c.push(...copa(x, y, z, 17, 1.05, .42, 1.25, [s, 5.4, .1], .55)); tronco(t, [s, 5.3 + (i % 3) * .2, .1], [x * .62 + s * .38, y - .75, z * .62], .13, .075); tronco(t, [x * .62 + s * .38, y - .75, z * .62], [x, y - .1, z], .075, .035); }
    return [mergeGeometries(c), uvT(t.build())]; }
  function encina(sem) { const c = [], t = new Builder(); tronco(t, [0, -.6, 0], [.15, 1.7, .1], .3, .22); for (let i = 0; i < 9; i++) { const a = i * 2.4 + sem * 3, rr = i ? .9 + .8 * ((i * 37 % 10) / 10) : 0, x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = 3.1 + (i % 3) * .62; c.push(...copa(x, y, z, 15, 1.05, .8, 1.25, [0, 2.6, 0], .25)); tronco(t, [.15, 1.6, .1], [x * .8, y - .2, z * .8], .13, .05); } return [mergeGeometries(c), uvT(t.build())]; }
  const cipres = () => { const c = []; for (let i = 0; i < 150; i++) { const f = Math.pow(i / 150, .9), rr = (.12 + .62 * Math.sin(Math.PI * Math.min(1, f * .78 + .2))) * (1 - f * .25), a = i * 2.4, y = .2 + f * 7.4, k = .55 + R() * .45; c.push(rama(Math.cos(a) * rr * k, y, Math.sin(a) * rr * k, new V(Math.cos(a) * .32, 1, Math.sin(a) * .32), .95 + R() * .35, a + 1.57 + (R() - .5), [0, y - .3, 0], .5 + .5 * k)); } return mergeGeometries(c); };
  const mata = () => mergeGeometries(copa(0, .18, 0, 20, .55, .75, .82, [0, -.25, 0], .45));
  const brizna = () => { const g = []; for (let i = 0; i < 3; i++) { const p = new THREE.PlaneGeometry(1.15, .6).translate(0, .27, 0).rotateY(i * 1.05 + .3); for (let k = 0; k < 4; k++) p.attributes.normal.setXYZ(k, 0, 1, 0); g.push(p); } return mergeGeometries(g); };
  const tono = () => new THREE.Color().setHSL(.12 + R() * .14, .10, .66 + R() * .26);
  const enCasa = [];                                                             // se rellena antes de plantar
  // ---------- Pueblo ----------
  const matCasa = material({ vertexColors: true, rm: true, nm: TX.asfalto, ns: .3, nk: .2, tri: true, cuerpo: `float ch=fb(vec2((vWP.x+vWP.z)*2.3,vWP.y*.22)),man=fb(vec2(vWP.x+vWP.z,vWP.y)*.5);float mu=step(.75,vRM.x);diffuseColor.rgb*=mix(1.,(.70+.42*man)*(1.-.30*mu*smoothstep(.5,.75,ch)),uNoise);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.80,.70),mu*smoothstep(.45,.7,man)*.5*uNoise);${B === 'nieve' ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.83,.88),smoothstep(.45,.7,gN.y)*smoothstep(.25,.45,man));' : ''}${DEF.farolas ? 'float vt=step(vRM.x,.13)*step(.15,vRM.y)*step(.45,h21(floor(vWP.xz*.45)+floor(vWP.y*.35)));em+=vec3(1.5,.85,.38)*vt;' : ''}` });
  function casa(w, h, d, teja, color, post) {
    const b = new Builder(), box = (x, y, z, sx, sy, sz, c, o) => b.add(new THREE.BoxGeometry(sx, sy, sz), c, { pos: [x, y, z], rough: .9, ...o });
    box(0, h / 2 - 2, 0, w, h + 4, d, color);
    if (teja) { const f = new THREE.Shape([[-d / 2 - .5, 0], [d / 2 + .5, 0], [0, d * .24]].map(q => new THREE.Vector2(...q))); b.add(new THREE.ExtrudeGeometry(f, { depth: w + .8, bevelEnabled: false }).translate(0, 0, -(w + .8) / 2).rotateY(Math.PI / 2), '#a8512f', { pos: [0, h, 0], rough: .85 });
      for (let x = -w / 2; x <= w / 2; x += .55) for (const l of [-1, 1]) b.add(new THREE.CylinderGeometry(.11, .11, Math.hypot(d / 2 + .5, d * .24), 5), l > 0 ? '#b75c37' : '#9e4b2b', { pos: [x, h + d * .12 + .05, l * (d / 4 + .25)], rot: [l * (Math.PI / 2 + Math.atan(d * .24 / (d / 2 + .5))), 0, 0], rough: .85 }); box(w * .3, h + d * .24, d * .1, .8, 1.5, .8, color); }
    else { for (const l of [-1, 1]) { box(0, h + .35, l * (d / 2 - .12), w, .7, .24, color); box(l * (w / 2 - .12), h + .35, 0, .24, .7, d, color); } }
    for (const l of [-1, 1]) for (let y = 1.5; y < h - .8; y += 2.9) for (let x = -w / 2 + 1.5; x < w / 2 - 1; x += 2.5) {
      const z = l * d / 2; if (l > 0 && y < 2 && Math.abs(x) < 1.3) { box(x, 1.05, z, 1.15, 2.2, .1, post, { rough: .5 }); continue; }
      box(x, y, z, 1, 1.35, .06, '#1b2a33', { rough: .12, metal: .2 }); box(x, y - .75, z + l * .06, 1.25, .1, .2, '#cfc6b6');
      for (const q of [-1, 1]) box(x + q * .78, y, z + l * .05, .5, 1.4, .07, post, { rough: .6 });
      if (y > 3 && l > 0) { box(x, y - .85, z + .4, 1.9, .12, .85, '#d9d0c0'); for (let k = -4; k <= 4; k++) box(x + k * .21, y - .45, z + .8, .03, .75, .03, '#20211f'); box(x, y - .06, z + .8, 1.8, .05, .05, '#20211f'); if ((x + y) % 5 < 2) for (let k = 0; k < 9; k++) b.add(new THREE.IcosahedronGeometry(.075, 0), ['#8e2540', '#3f5226', '#46592c'][k % 3], { pos: [x - .7 + k * .17, y - .06 - (k * 7 % 5) * .03, z + .84] }); }
    } return b.build();
  }
  const casas = [[], [], [], []], chalet = B === 'nieve';
  const tipos = !PUEBLO ? [] : chalet ? [casa(9, 5.8, 8, 1, '#7a5233', '#3d4a3a'), casa(8, 5.8, 8, 1, '#8a6240', '#7a2f28'), casa(11, 8.6, 9, 1, '#e6dfd2', '#5a3c26'), casa(7, 3.4, 7, 1, '#6d4a30', '#4a3626')] : [casa(9, 6.2, 7.5, 1, '#f1e9da', '#41606b'), casa(7, 8.6, 7, 1, '#e9d3ae', '#4a5c4a'), casa(11, 5.6, 8, 0, '#f6f1e6', '#3d5f78'), casa(8, 5.8, 7, 1, '#e3b48c', '#5f4032')];
  if (PUEBLO) for (let f = 0; f < 3; f++) for (let s = PUEBLO[0] - (PUEBLO[0] > PUEBLO[1] ? LARGO : 0) + 8; s < PUEBLO[1] - 10; s += chalet ? 19 : 12.5) {
    if (f === 0 && Math.abs(s - META) < 34) continue; const d = -LADO * (23 + f * 15 + R() * 3); en(s + R() * 3, d, O); if (R() < .1 + f * (chalet ? .25 : .1) || distPista(O.x, O.z)[0] < 20) continue;
    const y = altura(O.x, O.z); if (y < 2.2) continue; const q = { x: O.x, y, z: O.z, r: -Math.atan2(O.tz, O.tx) + (LADO < 0 ? Math.PI : 0) + (R() - .5) * .16 }; enCasa.push(q); casas[Math.floor(R() * 4)].push(q);
  }
  casas.forEach((l, i) => l.length && repartir(tipos[i], matCasa, l));

  if (DEF.ciudad || DEF.boxes || DEF.arcos) reservar(enCasa);
  // más especies: abeto, chopo, palmera y cactus
  const mAbe = dosCaras(follaje(TX.pino, .5, .006, { color: '#8fa08f', nevado: B === 'nieve' })), mCho = dosCaras(follaje(TX.fresno, 1.2, .012)), mPal = dosCaras(follaje(texPalma(), .9, .01));
  function abeto(sem) { const c = [], t = new Builder(), H = 10.5; tronco(t, [0, -.8, 0], [0, 5, 0], .24, .15); tronco(t, [0, 5, 0], [0, H - .6, 0], .15, .04); for (let i = 0; i < 118; i++) { const f = (i / 118) ** .85, y = 1.3 + f * (H - 1.4), rr = 2.5 * (1 - f) ** .85 + .12, a = i * 2.4 + sem, k = .12 + R() * .35; c.push(rama(Math.cos(a) * rr * k, y, Math.sin(a) * rr * k, new V(Math.cos(a), .05 + f * .9, Math.sin(a)), Math.max(.8, rr * 1.05), R() < .5 ? 0 : 1.2, [0, y - .9, 0], .62 + .4 * f)); } return [mergeGeometries(c), uvT(t.build())]; }
  function chopo() { const c = [], t = new Builder(); tronco(t, [0, -.6, 0], [.1, 4, 0], .22, .14); tronco(t, [.1, 4, 0], [0, 9, 0], .14, .04); for (let i = 0; i < 9; i++) { const y = 2.6 + i * 1.05, rr = .75 + .55 * Math.sin(Math.PI * (i + 1) / 10); c.push(...copa((R() - .5) * .4, y, (R() - .5) * .4, 13, rr, .9, 1.35, [0, y - .8, 0], .8)); } return [mergeGeometries(c), uvT(t.build())]; }
  function texPalma() { return canvasTex(512, 128, (c, W, H) => { const r = rng(5); c.clearRect(0, 0, W, H); for (let i = 0; i < 210; i++) { const x = 14 + r() * 470, l = r() < .5 ? -1 : 1, L = 58 * Math.sin(Math.PI * Math.min(1, x / W * .82 + .16)) * (.8 + r() * .3); c.strokeStyle = `hsl(${72 + r() * 22},${28 + r() * 18}%,${20 + r() * 20}%)`; c.lineWidth = 3 + r() * 2.5; c.beginPath(); c.moveTo(x, 64); c.quadraticCurveTo(x + 14, 64 + l * L * .6, x + 34, 64 + l * L); c.stroke(); } c.strokeStyle = '#8a8a4a'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 64); c.lineTo(W - 16, 64); c.stroke(); }); }
  function palmera(sem) { const c = [], t = new Builder(), dx = (sem - .5) * 1.8, H = 7.5; for (let i = 0; i < 5; i++) { const f = i / 5, g = (i + 1) / 5; tronco(t, [dx * f * f, -.6 + (H + .6) * f, 0], [dx * g * g, -.6 + (H + .6) * g, 0], .24 - f * .07, .24 - g * .07 + .015); }
    for (let i = 0; i < 22; i++) { const a = i * 2.4 + sem, el = .95 - (i / 22) * 1.35, L = 3.1, g = new THREE.PlaneGeometry(L, 1, 6, 1).translate(L / 2, 0, 0).rotateX(-Math.PI / 2 + (i % 2 ? .5 : -.5)), P = g.attributes.position, n = g.attributes.normal, col = new Float32Array(P.count * 3), l = .6 + .4 * Math.max(0, el);
      for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), q = x / L, r = x * Math.cos(el * .8) * (1 - q * .12), yy = x * Math.sin(el) - q * q * 1.9 + y; P.setXYZ(k, dx + Math.cos(a) * r - Math.sin(a) * z, H + yy, Math.sin(a) * r + Math.cos(a) * z); n.setXYZ(k, Math.cos(a) * .5, .85, Math.sin(a) * .5); col.set([l, l, l], k * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); c.push(g); }
    return [mergeGeometries(c), uvT(t.build())]; }
  function cactus(sem) { const br = [[1, 1.5, 1], [-1, 2.1, .8]]; return mallar(p => { const [x, y, z] = p, a = Math.atan2(z, x); let d = cono(p, [0, 0, 0], [0, 3.9, 0], .25, .22); d += Math.cos(a * 12) * .014; br.forEach(([l, h, e], i) => { if (sem < .3 && i) return; let q = cono(p, [0, h, 0], [l * .62, h + .1, .1 * i], .14, .15); q = uni(q, cono(p, [l * .64, h + .1, .1 * i], [l * .66, h + 1.2 * e, .1 * i], .15, .14), .08); d = uni(d, q + Math.cos(Math.atan2(z - .1 * i, x - l * .65) * 9) * .01, .08); }); return d; }, [-.95, -.3, -.4], [.95, 4.25, .45], .095); }
  const arb = DEF.arboles, sitios = {}, matas = [], mat2 = [], hier = [], rocas = [];
  const libre = (x, z, r) => !enCasa.some(c => (c.x - x) ** 2 + (c.z - z) ** 2 < (c.rad ? r * .5 + c.rad : r) ** 2) && (!DEF.faro || (x - DEF.faro[0]) ** 2 + (z - DEF.faro[1]) ** 2 > 120);
  const pend = (x, z) => Math.hypot(altura(x + 2, z) - altura(x - 2, z), altura(x, z + 2) - altura(x, z - 2)) / 4;
  { // público y casetas ocupan sitio antes de plantar
    const g = (DEF.gradas || [[...DEF.meta, -LADO * DEF.lado]]); for (const [x, z] of g) { const [, i] = distPista(x, z); for (const l of [-1, 1]) for (let k = -26; k <= 26; k += 7) { en(i * DS + k, l * 22, O); enCasa.push({ x: O.x, z: O.z, rad: 6 }); } } }
  const minY = { costa: 3, prado: .8, desierto: 1.2, nieve: 1, ciudad: 3 }[B], esp = Object.entries(arb).filter(([k]) => k !== 'cipres'), tot = esp.reduce((a, [, n]) => a + n, 0), dMin = B === 'ciudad' ? 14 : 15; let hechos = 0;
  for (const [k] of esp) sitios[k] = []; if (arb.cipres) sitios.cipres = [];
  for (let i = 0; i < 22000 && hechos < tot; i++) {
    const cerca_ = B === 'ciudad' || i % 3 === 0; let x, z; if (cerca_) { en(R() * LARGO, (R() < .5 ? -1 : 1) * (dMin + R() * 45), O); x = O.x; z = O.z; } else { x = (R() - .5) * 980; z = (R() - .5) * 980; }
    const [d, q] = distPista(x, z), h = altura(x, z); if (d < dMin || h < minY || (B !== 'ciudad' && fbm(x * .016 + 30, z * .016, 3) < (B === 'nieve' ? .36 : .40) + sstep(60, 260, d) * .08) || !libre(x, z, 11) || pend(x, z) > .95 || (d < 24 && dentro(q * DS, GALERIA, 15)) || (d < 26 && enPuente(q * DS, 6))) continue;
    let u = R() * tot, k = esp[0][0]; for (const [kk, n] of esp) { if (u < n) { k = kk; break; } u -= n; } sitios[k].push({ x, y: h, z, r: R() * 6.28, e: .7 + R() * .7, ey: .9 + R() * .3, c: tono() }); hechos++;
  }
  if (arb.cipres) for (let i = 0; i < 900 && sitios.cipres.length < arb.cipres; i++) { const s = R() * LARGO, l = R() < .5 ? -1 : 1; en(s, l * (13.5 + R() * 9), O); const h = altura(O.x, O.z); if (h < 3 || !libre(O.x, O.z, 7) || dentro(s, GALERIA, 12) || enPuente(s, 12) || noise(s * .02, l * 5) < .5 || distPista(O.x, O.z)[0] < 12.8) continue; sitios.cipres.push({ x: O.x, y: h - .2, z: O.z, r: R() * 6, e: .8 + R() * .6, c: tono() }); }
  for (let i = 0; i < 30000; i++) {
    const s = R() * LARGO, l = R() < .5 ? -1 : 1, d = 11.8 + R() ** 1.7 * 34; en(s, l * d, O); const [dd] = distPista(O.x, O.z); if (dd < 11.6 || dentro(s, GALERIA, 4) && dd < 18 || enPuente(s, 8) && dd < 14) continue; const h = altura(O.x, O.z); if (h < minY - .3 || !libre(O.x, O.z, 6)) continue;
    const it = { x: O.x, y: h, z: O.z, r: R() * 6.28, e: .55 + R() * .75, c: tono() }; if (i % 15 === 0) { if (R() * 3000 < DEF.matas) (R() < .5 ? matas : mat2).push({ ...it, e: .5 + R() * 1.1 }); } else if (i % 53 === 0) { if (B !== 'ciudad') rocas.push({ ...it, e: .25 + R() * R() * (B === 'desierto' ? 2.6 : 1.6), ey: .7, y: h - .1, c: undefined }); } else if (dd < 34 && R() < DEF.hierba) hier.push(it);
  }
  for (let i = 0; i < 9000 && matas.length < DEF.matas; i++) { const x = (R() - .5) * 980, z = (R() - .5) * 980, [d] = distPista(x, z), h = altura(x, z); if (d < 16 || h < minY || !libre(x, z, 7) || fbm(x * .03 + 8, z * .03 + 3, 3) < .46) continue; (R() < .55 ? matas : mat2).push({ x, y: h - .1, z, r: R() * 6.28, e: .7 + R() * 1.7, c: tono() }); }
  if (B !== 'ciudad') for (let i = 0; i < (B === 'prado' ? 200 : 2500) && rocas.length < 900; i++) { const x = (R() - .5) * 900, z = B === 'desierto' || B === 'prado' ? (R() - .5) * 900 : 300 + R() * 100, h = altura(x, z); if (h > (B === 'desierto' ? 60 : 1.6) || h < -3 || distPista(x, z)[0] < 14) continue; rocas.push({ x, y: h, z, r: R() * 6, e: .4 + R() * R() * (B === 'desierto' ? 3.4 : 2.6), ey: .75 }); }
  const sin = l => l.map(p => ({ ...p, c: undefined })), dos = (f, m, l) => { for (const q of [0, 1]) { const [c, t] = f(q ? .85 : .3), p = l.filter((_, i) => i % 2 === q); if (!p.length) continue; repartir(c, m, p); repartir(t, corteza, sin(p)); } };
  if (sitios.pino) dos(pino, mPino, sitios.pino); if (sitios.encina) dos(encina, mEnc, sitios.encina); if (sitios.abeto) dos(abeto, mAbe, sitios.abeto); if (sitios.chopo) dos(chopo, mCho, sitios.chopo); if (sitios.palmera) dos(palmera, mPal, sitios.palmera.map(p => ({ ...p, e: p.e * .95 }))); if (sitios.cipres) repartir(cipres(), mCip, sitios.cipres);
  if (sitios.cactus) for (const q of [.2, .8]) repartir(cactus(q), material({ roughness: .8, vpars: 'varying vec3 vOP;', vmain: 'vOP=position;', pars: 'varying vec3 vOP;', cuerpo: 'float cr=cos(atan(vOP.z,vOP.x)*12.);diffuseColor.rgb=mix(vec3(.10,.17,.07),vec3(.22,.27,.13),smoothstep(-.6,1.,cr))*(.7+.6*fb(vOP.xy*4.));rr=.8;' }), sitios.cactus.filter((_, i) => (i % 2 > 0) === q > .5).map(p => ({ ...p, y: p.y - .1, c: undefined })));
  if (B !== 'ciudad') repartir(mata(), B === 'desierto' ? dosCaras(follaje(TX.fresno, .6, .015, { color: '#b5a184' })) : mArb, matas, { dens: 1, capa: REFLEJO }); repartir(mata(), B === 'desierto' ? dosCaras(follaje(TX.pino, .5, .01, { color: '#b8a07c' })) : B === 'nieve' ? mAbe : mEnc, mat2, { dens: 1, capa: REFLEJO }); repartir(brizna(), mHier, hier, { cast: false, capa: REFLEJO, dens: 1 });
  { const g = new THREE.IcosahedronGeometry(1, 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = new V().fromBufferAttribute(P, i), k = .72 + .55 * fbm(v.x * 1.3 + 5, v.y * 1.3 + v.z * 1.7 + 5, 3); P.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals();
    repartir(g, material({ nm: TX.roca_n, ns: .3, nk: 1.3, tri: true, caus: true, clave: 'rocas', uniforms: { uRo: { value: TX.roca } }, pars: 'uniform sampler2D uRo;', cuerpo: `vec3 rc=(texture2D(uRo,vWP.zy*.3)*tw.x+texture2D(uRo,vWP.xz*.3)*tw.y+texture2D(uRo,vWP.xy*.3)*tw.z).rgb*1.8;diffuseColor.rgb=mix(vec3(.33,.29,.25),mix(vec3(dot(rc,vec3(.33))),rc,.55)*(.7+.6*fb(vWP.xz*.9))${{ desierto: '*vec3(1.35,.72,.45)', nieve: '*vec3(.8,.83,.9)' }[B] || ''},uNoise);rr=.85;float mj=1.-smoothstep(.1,.8,vWP.y);diffuseColor.rgb*=1.-.5*mj;rr=mix(rr,.3,mj);${B === 'nieve' ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.89),smoothstep(.35,.7,gN.y+(fb(vWP.xz*1.5)-.5)*.6)*(1.-mj));' : ''}` }), rocas); }

  // ---------- Meta, grada, banderas y vallas ----------
  const matStd = matCasa, lona = (w, h, fn, em = 0) => { const t = canvasTex(1024, Math.round(1024 * h / w), fn); return material({ map: t, side: THREE.DoubleSide, roughness: .7, leaf: .7, ...(em ? { emissive: '#fff', emissiveMap: t, emissiveIntensity: em } : {}) }); };
  const F = '"Barlow Condensed","Arial Narrow",sans-serif';
  en(META, 0, O); const rM = -Math.atan2(O.tz, O.tx), meta = new THREE.Group(); meta.position.set(O.x, O.y, O.z); meta.rotation.y = rM; scene.add(meta);
  { const b = new Builder(); for (const l of [-1, 1]) for (const [x, z] of [[-.5, 0], [.5, 0], [0, .9]]) b.tube([x, -1, l * (11.6 + z)], [x, 7.6, l * (11.6 + z)], .09, .09, '#c9ccce', { rough: .3, metal: .9 });
    for (const l of [-1, 1]) for (let y = 0; y < 7.4; y += .95) { b.tube([-.5, y, l * 11.6], [.5, y + .95, l * 11.6], .04, .04, '#b9bcbe', { rough: .3, metal: .9 }); b.tube([.5, y, l * 11.6], [0, y + .95, l * 12.5], .04, .04, '#b9bcbe', { rough: .3, metal: .9 }); }
    b.add(new THREE.BoxGeometry(.8, 1.75, 25), '#15171a', { pos: [0, 7, 0] }); const m = new THREE.Mesh(b.build(), matMetal); m.castShadow = m.receiveShadow = true; meta.add(m);
    const pint = (c, w, h) => { c.fillStyle = '#d7263d'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) for (let j = 0; j < 12; j++) if ((i + j) % 2) { c.fillRect(j * h / 8, i * h / 4, h / 8, h / 4); c.fillRect(w - (j + 1) * h / 8, i * h / 4, h / 8, h / 4); } c.font = `italic 800 ${h * .84}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(DEF.n.toUpperCase(), w / 2, h * .55, w * .74); };
    const car = lona(24, 1.75, pint); for (const l of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(24.4, 1.75), car); p.position.set(l * .42, 7, 0); p.rotation.y = l * Math.PI / 2; meta.add(p); }
    mundo.semaforo = []; for (let i = 0; i < 5; i++) { const mt = new THREE.MeshBasicMaterial({ color: '#200' }); const q = new THREE.Mesh(new THREE.CircleGeometry(.27, 20), mt); q.position.set(-.45, 5.75, (i - 2) * .8); q.rotation.y = -Math.PI / 2; meta.add(q); mundo.semaforo.push(mt); }
    const cj = new THREE.Mesh(new THREE.BoxGeometry(.3, .85, 4.3), new THREE.MeshStandardMaterial({ color: '#0c0d0f', roughness: .6 })); cj.position.set(-.28, 5.75, 0); meta.add(cj); }
  let pgG, mGe; for (const [gx, gz, gl] of DEF.gradas || [[...DEF.meta, 1]]) { // gradas con público
    const [, gi] = distPista(gx, gz), lad = -LADO * gl, g = new THREE.Group(), b = new Builder(); en(gi * DS - (DEF.gradas ? 0 : 6), lad * 22, O); g.position.set(O.x, O.y - .3, O.z); g.rotation.y = -Math.atan2(O.tz, O.tx) + (lad > 0 ? Math.PI : 0); scene.add(g); const L = 46;
    for (let i = 0; i < 7; i++) b.add(new THREE.BoxGeometry(L, .9 + i * .62, 1.1), i % 2 ? '#cfc8bb' : '#bdb5a7', { pos: [0, (.9 + i * .62) / 2, 5 - i * 1.1], rough: .9 });
    for (let x = -L / 2; x <= L / 2; x += L / 6) { b.tube([x, 0, -2.6], [x, 9.6, -2.6], .13, .13, '#e4e4e0', { rough: .3, metal: .8 }); b.tube([x, 9.4, -2.6], [x, 8.4, 5.4], .1, .07, '#e4e4e0', { rough: .3, metal: .8 }); }
    const m = new THREE.Mesh(b.build(), matStd); m.castShadow = m.receiveShadow = true; g.add(m);
    const toldo = new THREE.Mesh(new THREE.PlaneGeometry(L + 1, 8.6).rotateX(-Math.PI / 2 + .125), lona(46, 8, (c, w, h) => { for (let i = 0; i < 24; i++) { c.fillStyle = i % 2 ? '#f4efe4' : '#d7263d'; c.fillRect(i * w / 24, 0, w / 24 + 1, h); } })); toldo.position.set(0, 9.05, 1.5); toldo.castShadow = true; g.add(toldo);
    const pg = pgG ??= mallar(p => { const q = [p[0], p[1], p[2]], s = [Math.abs(p[0]), p[1], p[2]]; let d = uni(cono(q, [0, .1, 0], [0, .44, .02], .13, .15), cono(s, [0, .47, .02], [.15, .45, .02], .08, .062), .08); d = uni(d, cono(s, [.17, .44, .02], [.2, .2, .06], .055, .045), .03); d = uni(d, cono(s, [.2, .2, .06], [.1, .13, .26], .043, .036), .02);
      d = uni(d, cono(s, [.08, .06, .02], [.1, .07, .38], .085, .065), .05); d = uni(d, cono(s, [.1, .07, .39], [.1, -.32, .36], .06, .045), .03); d = uni(d, cono(q, [0, .5, .02], [0, .6, .03], .055, .05), .03); return uni(d, cono(q, [0, .68, .035], [0, .73, .02], .085, .095), .03); }, [-.34, -.42, -.22], [.34, .9, .52], .068);
    const matGente = mGe ??= material({ roughness: .9, vpars: 'varying vec3 vOP;varying float vA;', vmain: 'vOP=position;vA=fract(instanceMatrix[3].x*7.31+instanceMatrix[3].z*3.7);', pars: 'varying vec3 vOP;varying float vA;', cuerpo: `vec3 p=vOP;float az=vA;vec3 piel=mix(vec3(.50,.30,.20),vec3(.62,.42,.30),az),pelo=mix(vec3(.025,.018,.014),vec3(.16,.10,.05),step(.6,az)*az);
      vec3 pan=mix(vec3(.05,.07,.12),vec3(.22,.20,.17),step(.5,fract(az*5.)));float cab=step(.53,p.y),pe=step(.69+max(0.,p.z)*.75,p.y);diffuseColor.rgb=mix(diffuseColor.rgb,pan,step(p.y,.15)*step(abs(p.x),.17)*step(p.y,.13+step(p.z,.1)*.0));diffuseColor.rgb=mix(diffuseColor.rgb,piel,cab);diffuseColor.rgb=mix(diffuseColor.rgb,mix(pelo,vec3(.45,.42,.38),step(.8,fract(az*9.))),pe);diffuseColor.rgb=mix(diffuseColor.rgb,piel,step(.2,p.z)*step(.1,p.y)*step(p.y,.5)*step(abs(p.x),.16)*step(.12,p.y));rr=.9;` });
    const gente = new THREE.InstancedMesh(pg, matGente, 260), col = ['#8f2c35', '#c9c5ba', '#2f4f63', '#a98544', '#2a3034', '#5b6b52', '#7d5a4c']; let n = 0; const gentes = [];
    for (let i = 0; i < 7; i++) for (let x = -L / 2 + .8; x < L / 2 - .6 && n < 260; x += .85 + R() * .7) { const y = 1.33 + i * .62 - .33, z = 5 - i * 1.1; gente.setMatrixAt(n, M.makeRotationY((R() - .5)).setPosition(x, y, z)); gente.setColorAt(n, new THREE.Color(col[Math.floor(R() * 7)])); gentes.push([x, y, z, R() * 6.28, R()]); n++; }
    gente.count = n; gente.castShadow = true; gente.receiveShadow = true; gente.frustumCulled = false; g.add(gente); mundo.anim.push((t, cam) => { if (cam.position.distanceToSquared(g.position) > 19000) return; for (let i = 0; i < n; i++) { const q = gentes[i]; gente.setMatrixAt(i, M.makeRotationY(Math.sin(q[3]) * .35 + Math.sin(t * .7 + q[3]) * .15).setPosition(q[0], q[1] + Math.max(0, Math.sin(t * (4 + q[4] * 4) + q[3])) * .05, q[2])); } gente.instanceMatrix.needsUpdate = true; }); }
  { // banderas de tela
    const g = new THREE.PlaneGeometry(1.1, 3.6, 5, 10).translate(.6, 3.4, 0), cs = ['#d7263d', '#f2b134', '#1f7a8c', '#f4efe4'], me = new Builder().tube([0, -1, 0], [0, 5.4, 0], .05, .03, '#dddddd', { rough: .3, metal: .8 }).build(), ms = [];
    const t = canvasTex(64, 256, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(0, i * 52); c.lineTo(w, i * 52 + 26); c.lineTo(w, i * 52 + 46); c.lineTo(0, i * 52 + 20); c.fill(); } });
    const mt = material({ map: t, side: THREE.DoubleSide, roughness: .8, leaf: .9, vmain: 'transformed.z+=sin(uTime*5.+position.x*3.+position.y*1.6)*.16*position.x;' });
    for (let s = META - 150; s < META + 190; s += 17) { if (enPuente(s, 4)) continue; en(s, 12.2 * LADO, O); ms.push({ x: O.x, y: O.y, z: O.z, r: rM + .5 }); } ms.forEach((m, i) => m.c = new THREE.Color(cs[i % 4])); repartir(g, mt, ms); repartir(me, matMetal, ms.map(m => ({ ...m, c: undefined }))); }
  { // paneles de curva
    const t = canvasTex(256, 128, (c) => { c.fillStyle = '#15171a'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#f6c945'; for (let i = 0; i < 3; i++) { const x = 20 + i * 78; c.beginPath(); c.moveTo(x, 12); c.lineTo(x + 34, 12); c.lineTo(x + 70, 64); c.lineTo(x + 34, 116); c.lineTo(x, 116); c.lineTo(x + 36, 64); c.fill(); } });
    const mt = material({ map: t, roughness: .5, emissive: '#fff', emissiveMap: t, emissiveIntensity: .25 }), izq = [], der = []; let ult = -99;
    for (let i = 0; i < N; i++) { const k = datos.K[i], s = i * DS; if (Math.abs(k) < 1 / 100 || s - ult < 9 || dentro(s, GALERIA, 5)) continue; ult = s; const l = -Math.sign(k); en(s, l * 11.5, O); (k > 0 ? der : izq).push({ x: O.x, y: O.y + 1.45, z: O.z, r: -Math.atan2(O.tz, O.tx) - Math.PI / 2 - l * .55 }); }
    const g = new THREE.PlaneGeometry(2, 1), gi = g.clone(); const u = gi.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, 1 - u.getX(i)); repartir(g, mt, der); repartir(gi, mt, izq);
    repartir(new Builder().add(new THREE.BoxGeometry(2.1, 1.1, .05), '#777777', { pos: [0, 0, -.05] }).tube([-.7, -2.4, -.1], [-.7, .4, -.1], .04, .04, '#999999').tube([.7, -2.4, -.1], [.7, .4, -.1], .04, .04, '#999999').build(), matMetal, [...izq, ...der]); }

  // ---------- Faro ----------
  if (DEF.faro) { const [x, z] = DEF.faro, y = altura(x, z) - .5, b = new Builder(); for (let i = 0; i < 6; i++) b.add(new THREE.CylinderGeometry(2.9 - i * .24 - .24, 2.9 - i * .24, 3.6, 28, 1, true), i % 2 ? '#c5283a' : '#f4efe6', { pos: [x, y + 1.8 + i * 3.6, z], rough: .6 });
    b.add(new THREE.CylinderGeometry(2.5, 1.8, .7, 28), '#e9e4d9', { pos: [x, y + 21.8, z] }); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; b.tube([x + Math.cos(a) * 2.3, y + 22, z + Math.sin(a) * 2.3], [x + Math.cos(a) * 2.3, y + 23.1, z + Math.sin(a) * 2.3], .035, .035, '#222222', { cap: false, seg: 5 }); }
    b.add(new THREE.TorusGeometry(2.3, .05, 6, 30).rotateX(1.5708), '#222222', { pos: [x, y + 23.1, z] }).add(new THREE.CylinderGeometry(1.4, 1.4, .5, 20), '#30343a', { pos: [x, y + 22.3, z] }).add(new THREE.SphereGeometry(1.6, 20, 10, 0, 7, 0, 1.57), '#b02435', { pos: [x, y + 25, z], rough: .35, metal: .4 }).add(new THREE.BoxGeometry(9, 4, 6), '#f4efe6', { pos: [x - 6, y + 1.6, z - 3] }).add(new THREE.ConeGeometry(6.4, 2.2, 4).rotateY(.785), '#a8512f', { pos: [x - 6, y + 4.6, z - 3], sc: [1, 1, .7] });
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.tube([x + Math.cos(a) * 1.4, y + 22.3, z + Math.sin(a) * 1.4], [x + Math.cos(a) * 1.4, y + 25, z + Math.sin(a) * 1.4], .05, .05, '#30343a', { cap: false, seg: 5 }); }
    poner(b.build(), matCasa); const ml = new THREE.MeshBasicMaterial({ color: new THREE.Color(10, 7, 3.2) }); mundo.luces.push(ml); const l = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, 1.7, 16), ml); l.position.set(x, y + 23.7, z); scene.add(l); }
  if (DEF.veleros) { // veleros
    const b = new Builder().add(loft([[-3.6, .5, .5, 1, 2.4], [-1, .35, .7, 1.35, 2.4], [2, .4, .65, .95, 2.2], [4.2, .75, .2, .05]], 14), '#f4f1ea', { rough: .3 }).tube([.4, .6, 0], [.4, 9.6, 0], .08, .05, '#c9a77a', { cap: false });
    const vela = (pts, c) => { const g = new THREE.BufferGeometry().setFromPoints([...pts, pts[0], pts[2], pts[1]].map(p => new V(...p))); g.computeVertexNormals(); b.add(g, c, { rough: .9 }); }; vela([[.2, 1.4, .1], [-3.4, 1.6, .5], [.3, 9.3, .1]], '#fbf6ea'); vela([[.7, 9, 0], [.9, 1.3, -.2], [4, .9, 0]], '#e9d9bd');
    const g = b.build(); for (const [x, z, r] of [[-120, 420, .4], [190, 455, 2.4], [10, 520, 1], [-260, 480, 3], [330, 420, .2], [300, 330, 1.2], [-20, 640, 2.2]]) { const m = new THREE.Mesh(g, matCasa); m.position.set(x, 0, z); m.rotation.y = r; m.castShadow = true; scene.add(m); mundo.anim.push(t => { m.position.y = Math.sin(t * .8 + x) * .12; m.rotation.x = Math.sin(t * .6 + z) * .05; }); } }

  // ---------- Cielo ----------
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uSunDir: G.uSunDir, uTime: G.uTime, uCielo: { value: TX[DEF.cielo.tex || 'cielo'] }, uCo: { value: new V(DEF.cielo.u || .6, DEF.cielo.k || 1, DEF.cielo.el ? Math.log(DEF.cielo.el / 90) / Math.log(Math.asin(G.uSunDir.value.y) / 1.5708) : 1) }, uHor: { value: new V(...DEF.niebla.amb).multiplyScalar(2.1) }, uGris: { value: lluvia ? 1 : 0 } },
    vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 vD;uniform vec3 uSunDir,uCo,uHor;uniform float uTime,uGris;uniform sampler2D uCielo;${GLSL_NOISE}
    void main(){vec3 d=normalize(vD);float az=atan(d.z,d.x)-atan(uSunDir.z,uSunDir.x),el=asin(clamp(d.y,0.,1.))/1.5708,mu=max(dot(d,uSunDir),0.);vec3 c;
     ${DEF.cielo.noche ? `c=mix(vec3(.034,.036,.062),vec3(.006,.010,.028),smoothstep(0.,.5,el));c+=vec3(.12,.075,.045)*exp(-el*13.);
      vec2 q=vec2(az*3.,d.y*3.4)*46.;vec2 id=floor(q);float h=h21(id);vec2 o=fract(q)-vec2(h21(id+7.),h21(id+3.))*.8-.1;c+=vec3(.8,.86,1.)*step(.955,h)*smoothstep(.09,.0,length(o))*(.3+h21(id+5.))*smoothstep(.04,.25,el)*(1.-uGris);
      float nb=smoothstep(.5,.78,fb(d.xz/(d.y+.16)*1.3+uTime*.004));c=mix(c,vec3(.05,.05,.066),nb*.7*smoothstep(0.,.2,el));c+=vec3(.72,.78,.95)*smoothstep(.99965,.99978,mu)*(1.-uGris)*(.7+.3*vn(d.xy*160.))+vec3(.05,.06,.09)*pow(mu,60.);` :
     `vec2 u=vec2(az/6.28318+uCo.x,clamp(pow(max(el,1e-4),uCo.z),.002,.999));c=pow(textureLod(uCielo,u,0.).rgb,vec3(2.2))*4.;
      c=mix(c,uHor*(.9+.5*pow(mu,6.)),(1.-smoothstep(.0,.09,el))*.45);c=1.25*(1.-exp(-c/1.05));c=max(mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.3),0.);
      if(uGris>0.){vec2 p=d.xz/(d.y+.2);float n=fb(p*1.1+uTime*.012)*.65+fb(p*3.1-uTime*.02)*.35;vec3 g=mix(vec3(.23,.25,.28),vec3(.56,.58,.61),smoothstep(.3,.75,n));g=mix(vec3(.46,.48,.50),g,smoothstep(0.,.16,el));c=mix(c,g,.94);}
      c+=vec3(1.5,1.35,1.1)*smoothstep(.9996,.99985,mu)*(1.-uGris);`}
     c=mix(${{ nieve: 'vec3(.42,.45,.50)', desierto: 'vec3(.30,.19,.12)', ciudad: 'vec3(.03,.028,.026)', prado: 'vec3(.15,.17,.10)' }[B] || 'vec3(.19,.19,.165)'}${DEF.id === 'ocaso' ? '*vec3(.8,.55,.45)' : ''}*(1.-.45*uGris),c,smoothstep(-.05,.0,d.y));gl_FragColor=vec4(min(c*uCo.y,vec3(1.95)),1.);}` }));
  cielo.frustumCulled = false; cielo.renderOrder = -10; scene.add(cielo); mundo.cielo = cielo;

  // ---------- Agua ----------
  mundo.uAgua = { uTime: G.uTime, uSunDir: G.uSunDir, uNormal: G.uNormal, uN: { value: TX.agua }, uH: { value: mundo.alturas }, uRef: { value: null }, uRefOn: { value: 1 }, uRefM: { value: new THREE.Matrix4() }, uEnvC: { value: new THREE.Color(...(DEF.nocturno ? [.03, .035, .06] : DEF.id === 'ocaso' ? [.62, .42, .42] : [.40, .54, .70])) }, uF1: { value: new V(...({ desierto: [.10, .20, .15], nieve: [.03, .13, .16], ciudad: [.004, .010, .014], prado: [.05, .11, .06] }[B] || [.035, .24, .25])) }, uF2: { value: new V(...({ desierto: [.05, .12, .10], nieve: [.006, .035, .06], ciudad: [.002, .005, .010], prado: [.015, .045, .035] }[B] || [.006, .06, .105])) }, uLuz: { value: new V(...(DEF.nocturno ? [.10, .12, .16] : DEF.id === 'ocaso' ? [1.3, .55, .22] : [1, .8, .52])).multiplyScalar(lluvia ? .1 : 1) }, uLluvia: G.uLluvia, uQ: { value: B === 'ciudad' || B === 'nieve' || B === 'prado' ? .55 : 1 } };
  const agua = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, uniforms: mundo.uAgua,
    vertexShader: `varying vec3 vWP;varying vec4 vR;uniform mat4 uRefM;void main(){vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;vR=uRefM*w;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vWP;varying vec4 vR;uniform sampler2D uN,uH,uRef;uniform float uTime,uRefOn,uNormal;uniform vec3 uSunDir,uEnvC,uF1,uF2,uLuz;uniform float uLluvia,uQ;${GLSL_NOISE}
    void main(){vec2 p=vWP.xz;vec3 V=cameraPosition-vWP;float D=length(V);V/=D;
     vec2 a=texture2D(uN,p*.031+uTime*vec2(.011,.007)).xy-.5,b=texture2D(uN,p*.083-uTime*vec2(.014,-.019)).xy-.5,c=texture2D(uN,p*.009+uTime*.003).xy-.5;
     vec2 n=(a*1.0+b*.8+c*1.1)*.34*uQ*uNormal*(1.+.5*uLluvia);vec3 N=normalize(vec3(n.x,1.,n.y));
     float dep=30.;vec2 hu=p/1000.+.5;if(hu.x>0.&&hu.y>0.&&hu.x<1.&&hu.y<1.)dep=-texture2D(uH,hu).r;dep=max(dep,0.);
     float nv=max(dot(N,V),0.),F=.02+.98*pow(1.-nv,5.);F=min(F,.86);
     vec3 fondo=mix(uF1,uF2,1.-exp(-dep*.16));
     vec3 L=uSunDir;fondo*=.75+.5*max(L.y,0.);
     vec2 ru=vR.xy/vR.w+n*vec2(.32,.55)*(1.-exp(-D*.03));vec3 r=texture2D(uRef,clamp(ru,.002,.998)).rgb;
     r=mix(uEnvC*(.75+.5*vn(p*.02)),r,uRefOn);
     vec3 H=normalize(L+V);float sp=pow(max(dot(N,H),0.),420.)*7.+pow(max(dot(N,H),0.),60.)*.14;
     vec3 col=mix(fondo,r,F)+uLuz*min(sp,1.9);
     float al=clamp(1.-exp(-dep*.42),0.,1.);al=max(al,F);
     float ol=sin(dep*2.6-uTime*1.1+fb(p*.12)*5.)*.5+.5;float es=(1.-smoothstep(.0,1.5,dep))*smoothstep(.52,.86,ol*.55+fb(p*.9+uTime*.12)*.75);es=max(es,(1.-smoothstep(0.,.28,dep))*.75);
     es*=uQ;col=mix(col,vec3(.92,.9,.84)*(.12+.8*clamp(dot(uLuz,vec3(.33)),0.,1.)),es*.85);al=max(al,es*.85);
     gl_FragColor=vec4(min(col,vec3(2.)),al);}` }));
  agua.renderOrder = 5; scene.add(agua); mundo.agua = agua;
  extras(mundo, { scene, poner, repartir, cinta, material, matMetal, matHorm, matStd, lona, canvasTex, R, O, enCasa, LADO, B, lluvia, F, capa: REFLEJO });
  return mundo;
}

/** Libera la memoria gráfica de un circuito al cambiar a otro. */
export function borrarMundo(escena, mundo) { escena.remove(mundo.grupo); const m = new Set(); mundo.grupo.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material) m.add(o.material); }); const fijas = new Set(Object.values(TX)); for (const x of m) { for (const k of ['map', 'emissiveMap']) if (x[k] && !fijas.has(x[k])) x[k].dispose(); x.dispose(); } mundo.alturas.dispose(); }
