// Moto y piloto. Miran hacia +X, arriba +Y, derecha +Z.
import * as THREE from 'three';
import { Builder, loft, material, canvasTex, TX, fbm, noise, sstep } from './util.js';
import { mallar, cono, poligono, curva, uni, quita, cruza } from './malla.js';

const RT = [-.72, .315], RD = [.74, .305], NEG = '#101215', MET = '#9da3a8';
let matMec, comun; const LODS = [];
/** Distancia a la que se pasa al modelo ligero. */
export const detalle = d => { for (const l of LODS) l.levels[1].distance = d; };
const cil = (r, h, n = 24) => new THREE.CylinderGeometry(r, r, h, n).rotateX(Math.PI / 2);

// ---------- Rueda ----------
function rueda(r, ancho, disco) {
  const b = new Builder(), p = []; for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + i / 14 * Math.PI; p.push(new THREE.Vector2(r - ancho * .42 + Math.cos(a) * ancho * .42, Math.sin(a) * ancho * .5)); }
  p.unshift(new THREE.Vector2(r * .71, -ancho * .44)); p.push(new THREE.Vector2(r * .71, ancho * .44));
  b.add(new THREE.LatheGeometry(p, 48).rotateX(Math.PI / 2), '#1b1b1c', { rough: .88 });
  for (const l of [-1, 1]) b.add(new THREE.TorusGeometry(r * .705, .0065, 6, 48), '#c9ccce', { rough: .25, metal: .9, pos: [0, 0, l * ancho * .42] });
  b.add(new THREE.CylinderGeometry(r * .71, r * .71, ancho * .84, 48, 1, true).rotateX(Math.PI / 2), '#17181b', { rough: .35, metal: .7 }); b.add(new THREE.CylinderGeometry(r * .69, r * .69, ancho * .84, 48, 1, true).rotateX(Math.PI / 2), '#17181b', { rough: .35, metal: .7, sc: [-1, 1, 1] });
  for (let i = 0; i < 5; i++) for (const q of [-.17, .17]) { const a = i / 5 * 6.283; b.tube([Math.cos(a) * .04, Math.sin(a) * .04, 0], [Math.cos(a + q) * r * .7, Math.sin(a + q) * r * .7, 0], .017, .009, '#1c1d20', { rough: .32, metal: .75, seg: 7, flat: 1.5 }); }
  b.add(cil(.042, ancho * .95, 18), '#3a3d41', { rough: .35, metal: .9 });
  for (const l of disco) { const z = l * ancho * .58, R = r * (disco.length > 1 ? .52 : .36); b.add(new THREE.RingGeometry(R * .78, R, 48, 1), '#8f9396', { rough: .28, metal: 1, pos: [0, 0, z + l * .003], rot: [0, l < 0 ? Math.PI : 0, 0] }); b.add(new THREE.RingGeometry(R * .78, R, 48, 1), '#8f9396', { rough: .28, metal: 1, pos: [0, 0, z - l * .003], rot: [0, l > 0 ? Math.PI : 0, 0] });
    for (let i = 0; i < 24; i++) { const a = i * .2618, k = R * (.84 + (i % 2) * .09); b.add(cil(.0045, .0075, 7), '#0d0d0e', { pos: [Math.cos(a) * k, Math.sin(a) * k, z] }); }
    for (let i = 0; i < 8; i++) { const a = i * .785; b.tube([Math.cos(a) * .035, Math.sin(a) * .035, z], [Math.cos(a + .1) * R * .79, Math.sin(a + .1) * R * .79, z], .006, .006, '#2a2a2b', { rough: .4, metal: .8, seg: 5 }); } }
  return b.build();
}

// ---------- Mecánica ----------
function mecanica() {
  const b = new Builder(), met = { rough: .34, metal: 1 }, neg = { rough: .6, metal: .1 }, col = { rough: .45, metal: .85 };
  // motor
  b.add(new THREE.BoxGeometry(.4, .2, .23), '#2c2e31', { ...col, pos: [.06, .38, 0] }).add(new THREE.BoxGeometry(.2, .26, .27), '#35383b', { ...col, pos: [.2, .55, 0], rot: [0, 0, -.35] });
  for (const l of [-1, 1]) { b.add(cil(.092, .03, 28), '#3b3e42', { ...col, pos: [-.04, .39, l * .125] }).add(cil(.07, .03, 28), '#45494d', { ...col, pos: [.13, .375, l * .125] }).add(cil(.045, .02, 20), '#8d7a4c', { ...met, pos: [-.04, .39, l * .145] });
    for (let i = 0; i < 9; i++) { const a = i * .698; b.add(cil(.006, .012, 6), '#a7aaad', { ...met, pos: [-.04 + Math.cos(a) * .08, .39 + Math.sin(a) * .08, l * .144] }); } }
  for (let i = 0; i < 9; i++) b.add(new THREE.BoxGeometry(.012, .3, .3), '#1a1b1d', { rough: .5, metal: .6, pos: [.4 + i * .001, .5, 0], rot: [0, 0, -.12], sc: [1, .02, 1], ...{ pos: [.405 - i * .004, .39 + i * .032, 0] } }); b.add(new THREE.BoxGeometry(.03, .29, .29), '#0e0f10', { ...neg, pos: [.385, .52, 0], rot: [0, 0, .12] });
  // bastidor de doble viga y basculante mecanizados
  for (const l of [-1, 1]) {
    b.tube([.47, .85, l * .07], [.2, .77, l * .155], .045, .05, '#24262a', { rough: .38, metal: .9, flat: .55 }).tube([.2, .77, l * .155], [-.14, .58, l * .15], .05, .045, '#24262a', { rough: .38, metal: .9, flat: .55 }).tube([-.14, .6, l * .14], [-.19, .4, l * .135], .05, .042, '#24262a', { rough: .38, metal: .9, flat: .6 });
    b.tube([-.15, .43, l * .13], [-.45, .41, l * .135], .052, .046, '#54585c', { ...met, rough: .4, flat: .5 }).tube([-.45, .41, l * .135], [RT[0] - .02, RT[1], l * .135], .044, .03, '#54585c', { ...met, rough: .4, flat: .5 });
    b.add(cil(.028, .03, 8), '#b9bcbe', { ...met, pos: [RT[0], RT[1], l * .16] }); b.add(new THREE.BoxGeometry(.09, .05, .012), '#2f3235', { ...met, pos: [RT[0] - .02, RT[1], l * .152] });
    // horquilla, pinzas y estriberas
    b.tube([.45, .92, l * .105], [.6, .58, l * .105], .029, .029, '#b98b2e', { ...met, rough: .3, cap: false, seg: 16 }).tube([.59, .6, l * .105], [RD[0] - .01, RD[1], l * .105], .022, .02, '#1c1d1f', { ...met, rough: .22, seg: 14 }).add(cil(.03, .045, 14), '#33363a', { ...met, pos: [RD[0], RD[1], l * .105] });
    b.add(new THREE.BoxGeometry(.055, .12, .045), '#2a2c2f', { ...met, rough: .4, pos: [RD[0] - .125, RD[1] + .055, l * .092], rot: [0, 0, .42] }).add(new THREE.BoxGeometry(.03, .09, .047), '#a51d1d', { ...met, rough: .4, pos: [RD[0] - .14, RD[1] + .062, l * .093], rot: [0, 0, .42] });
    b.tube([.47, .9, l * .09], [RD[0] - .13, RD[1] + .12, l * .085], .006, .006, '#151515', { ...neg, seg: 6 });
    b.add(new THREE.BoxGeometry(.05, .15, .012), '#3b3e42', { ...met, pos: [-.245, .42, l * .165], rot: [0, 0, .5] }); b.tube([-.27, .38, l * .165], [-.27, .38, l * .245], .012, .011, '#777b7f', met);
    // semimanillares, maneta y retrovisor
    b.tube([.44, .905, l * .1], [.36, .885, l * .345], .013, .013, '#1d1e20', met).tube([.385, .89, l * .245], [.355, .882, l * .35], .0195, .0195, '#0f0f10', { rough: .95 }).tube([.43, .905, l * .235], [.415, .885, l * .345], .007, .005, '#8b8f93', met); b.add(cil(.014, .02, 12), '#b0b3b6', { ...met, pos: [.352, .881, l * .362] });
  }
  b.add(new THREE.BoxGeometry(.05, .03, .24), '#2b2d30', { ...met, pos: [.45, .925, 0], rot: [0, 0, -.42] }).add(new THREE.BoxGeometry(.02, .07, .13), '#0b0c0d', { rough: .15, pos: [.56, .975, 0], rot: [0, 0, .5] }).add(new THREE.PlaneGeometry(.11, .05).rotateY(-Math.PI / 2), '#9fc4d8', { rough: .3, em: .5, pos: [.548, .978, 0], rot: [0, 0, .5] });
  b.tube([-.2, .6, 0], [-.3, .41, 0], .036, .036, '#17181a', { ...neg, seg: 12 }); for (let i = 0; i < 7; i++) b.add(new THREE.TorusGeometry(.036, .007, 6, 18).rotateX(1.5708), '#b98b2e', { rough: .4, metal: .4, pos: [-.207 - i * .013, .583 - i * .0245, 0], rot: [0, 0, -.48] });
  // cadena, plato y corona
  for (const [x, y, r] of [[RT[0], RT[1], .108], [-.12, .4, .042]]) for (let i = 0; i < 30; i++) { const a = i * .2094; b.add(new THREE.BoxGeometry(.012, .012, .006), '#7a6a3a', { ...met, pos: [x + Math.cos(a) * r, y + Math.sin(a) * r, -.118], rot: [0, 0, a] }); }
  b.add(new THREE.RingGeometry(.07, .106, 40, 1).rotateY(Math.PI), '#6d5f35', { ...met, pos: [RT[0], RT[1], -.119] });
  for (const q of [-1, 1]) { const A = [-.12, .4 + q * .043], B = [RT[0], RT[1] + q * .108]; for (let i = 0; i < 34; i++) { const t = (i + .5) / 34; b.add(new THREE.BoxGeometry(.0135, .011, .012), i % 2 ? '#8c7c4a' : '#4b4432', { ...met, pos: [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, -.118], rot: [0, 0, Math.atan2(B[1] - A[1], B[0] - A[0])] }); } }
  // escape
  for (let i = 0; i < 4; i++) { const z = (i - 1.5) * .06; b.tube([.33, .5, z], [.36, .36, z], .019, .019, '#7d6d5d', { ...met, seg: 10 }).tube([.36, .36, z], [.24, .265, z * .7], .019, .019, '#85735f', { ...met, seg: 10 }).tube([.24, .265, z * .7], [0, .245, .04 + z * .25], .019, .021, '#8b7a69', { ...met, seg: 10 }); }
  b.tube([0, .245, .04], [-.24, .27, .13], .036, .036, '#8b8076', { ...met, seg: 16 }).tube([-.24, .27, .13], [-.4, .36, .185], .032, .034, '#7f7a78', { ...met, seg: 16 });
  b.add(loft([[-.37, .335, .038, .036, 2.6], [-.42, .355, .06, .052, 3.2], [-.76, .475, .066, .056, 3.2], [-.8, .488, .054, .046, 2.8]], 28), '#34363a', { ...met, rough: .42, pos: [0, .01, .2] }).add(new THREE.CylinderGeometry(.036, .036, .05, 24, 1, true).rotateZ(1.57 - .33), '#1a1a1b', { ...met, pos: [-.81, .5, .2] }).add(new THREE.CylinderGeometry(.032, .032, .05, 24, 1, true).rotateZ(1.57 - .33), '#070707', { rough: .9, pos: [-.812, .5, .2], sc: [1, 1, -1] });
  b.add(new THREE.BoxGeometry(.03, .1, .09), '#5a5d61', { ...met, pos: [-.5, .4, .165] });
  // asiento, portamatrícula y guardabarros
  b.add(loft([[-.14, .83, .02, .085], [-.24, .815, .032, .115, 2.8], [-.42, .835, .034, .12, 2.8], [-.54, .87, .02, .085]], 24), '#141416', { rough: .92 });
  b.tube([-.84, .95, 0], [-1.0, .74, 0], .014, .01, NEG, neg).add(new THREE.BoxGeometry(.006, .13, .17), '#d9d9d4', { rough: .45, pos: [-1.015, .7, 0], rot: [0, 0, -.32] }); for (const l of [-1, 1]) b.add(new THREE.SphereGeometry(.018, 10, 8), '#d9741c', { rough: .25, pos: [-.95, .8, l * .1], sc: [1.6, 1, 1] }).tube([-.93, .82, 0], [-.945, .8, l * .09], .006, .006, NEG, { ...neg, seg: 6 });
  b.add(loft([[-.50, .585, .006, .05], [-.58, .645, .012, .1], [-.72, .665, .01, .1], [-.86, .64, .006, .08]], 14), '#121315', { rough: .5 });
  return b.build();
}

// ---------- Carrocería: perfil lateral cortado por un mapa de anchuras ----------
function carroceria(h) {
  const tab = (P, lo, hi) => { const s = .0075, d = poligono(P), W = Math.ceil((hi[0] - lo[0]) / s) + 2, H = Math.ceil((hi[1] - lo[1]) / s) + 2, T = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) T[j * W + i] = d(lo[0] + i * s, lo[1] + j * s);
    return (x, y) => { const u = Math.min(W - 1.01, Math.max(0, (x - lo[0]) / s)), v = Math.min(H - 1.01, Math.max(0, (y - lo[1]) / s)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i; return (T[k] * (1 - a) + T[k + 1] * a) * (1 - b) + (T[k + W] * (1 - a) + T[k + W + 1] * a) * b; }; };
  const S = sstep, lF = [-.32, .18], hF = [1.08, 1.08];
  const pF = tab(curva([[1.0, .795], [.93, .885], [.8, .965], [.64, 1.005], [.53, .985], [.45, .915], [.34, .87], [.24, .75], [.06, .61], [-.13, .455], [-.235, .345], [-.17, .265], [.02, .225], [.28, .21], [.43, .27], [.49, .4], [.575, .52], [.70, .62], [.84, .70], [.95, .745]], 4), lF, hF);
  const aire = tab(curva([[.52, .625], [.44, .735], [.33, .72], [.16, .575], [.2, .5], [.36, .53]], 4), lF, hF);
  const gF = mallar(p => { const [x, y] = p, z = Math.abs(p[2]);
    let w = .222 * Math.sqrt(Math.max(.012, 1 - (Math.max(0, x - .42) / .605) ** 2.1)); w *= 1 - .42 * S(.52, .2, y) - .55 * S(.88, 1.02, y) * S(.35, .6, x); w += .014 * S(.055, 0, Math.abs(y - .80 + (x - .5) * .12)) * S(.2, .5, x); w -= .02 * S(.12, 0, Math.abs(y - .56 - x * .1));
    let d = cruza(pF(x, y), z - w, .035); d = quita(d, Math.max(aire(x, y), w - .045 - z), .012); 
    d = quita(d, Math.max(Math.hypot(x - .74, y - .305) - .385, z - .125), .02); d = quita(d, Math.max(Math.max(-.62 + x, .5 - y, y - .92, .3 - x), z - .13), .01);          // hueco de la rueda e interior
    d = quita(d, Math.max(x - .5, -x - .4, y - .8 - x * .5, .29 - y, z - .15), .01);
    d = quita(d, cono([x, y, z], [.93, .775, 0], [1.1, .79, 0], .032, .04, 1.9), .012);                                                                              // toma de aire frontal
    return d; }, [-.29, .17, -.27], [1.05, 1.05, .27], h);
  const lD = [-.4, .6], hD = [.55, 1.15], pD = tab(curva([[.40, .9], [.36, .985], [.22, 1.045], [.05, 1.04], [-.08, .985], [-.19, .87], [-.21, .79], [-.1, .755], [.12, .74], [.3, .78]], 5), lD, hD);
  const gD = mallar(p => { const [x, y] = p, z = Math.abs(p[2]); let w = .10 + .085 * S(.82, .95, y); w *= 1 - .45 * S(.02, -.22, x); w *= 1 - .3 * S(.96, 1.06, y); w -= .02 * S(.25, .4, x);
    let d = cruza(pD(x, y), z - w, .07); return quita(d, Math.max(Math.hypot(x - .16, z) - .047, 1.036 - y), .006); }, [-.28, .7, -.24], [.47, 1.1, .24], h);
  const lC = [-1.15, .7], hC = [-.1, 1.2], pC = tab(curva([[-.36, .79], [-.52, .885], [-.62, .965], [-.8, 1.03], [-1.0, 1.055], [-1.01, 1.03], [-.86, .955], [-.7, .87], [-.5, .795]], 5), lC, hC);
  const gC = mallar(p => { const [x, y] = p, z = Math.abs(p[2]); let w = .135 * S(-1.13, -.5, x) + .008; w *= 1 - .35 * S(.97, 1.06, y); w -= .02 * S(.03, 0, Math.abs(y - .93 + (x + .7) * .35)); let d = cruza(pC(x, y), z - w, .035); return quita(d, Math.max(Math.hypot(y - .94 + (x + .9) * .25, (z - .05) * .8) - .02, x + .84), .008); }, [-1.06, .74, -.18], [-.3, 1.1, .18], h);
  const gG = mallar(p => { const [x, y, z] = p, X = x - .74, Y = y - .305, r = Math.hypot(X, Y), a = Math.atan2(Y, X), an = .078 * (1 - .5 * S(.9, .35, a) - .25 * S(2.1, 2.7, a)); let d = Math.max(Math.abs(r - .342 + z * z * 3.2) - .0105, Math.abs(z) - an); d = Math.max(d, (.42 - a) * .3, (a - 2.62) * .3); const pl = Math.max(Math.abs(Math.abs(z) - .083) - .0095, poligono([[.60, .62], [.66, .60], [.7, .40], [.63, .42], [.55, .55]])(x, y)); return uni(d, pl, .015); }, [.38, .3, -.11], [1.12, .7, .11], h * .8);
  return juntar([gF, gD, gC, gG]);
}
function juntar(l) { const p = [], n = [], i = []; for (const g of l) { const b = p.length / 3; for (const v of g.attributes.position.array) p.push(v); for (const v of g.attributes.normal.array) n.push(v); for (const v of g.index.array) i.push(v + b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(i); return g; }

// ---------- Piloto ----------
/* Huesos en cada postura: c = 0 centrado, 1 = colgado a la derecha */
function pose(c) {
  const dz = c * .19, a = Math.abs(c), H = [-.33, .955 - a * .055, dz], P = [-.02, 1.17 - a * .075, dz * 1.12], K = [.12, 1.265 - a * .085, dz * 1.25], o = { H, P, K, cab: [.245, 1.355 - a * .1, dz * 1.75] };
  for (const l of [-1, 1]) { const n = l < 0 ? 'i' : 'd', in_ = l === Math.sign(c) && c ? a : 0, ex = c && !in_ ? a : 0;
    o['h' + n] = [.05, 1.2 - a * .08 - in_ * .02, l * .19 + dz * 1.15]; o['c' + n] = [.19 + ex * .04, 1.0 - in_ * .11 + ex * .02, l * (.335 + in_ * .06 - ex * .05) + dz * .45]; o['m' + n] = [.36, .895, l * .29];
    o['f' + n] = [-.31, .935 - a * .05, l * .095 + dz]; o['r' + n] = [.05 + in_ * .02, .745 - in_ * .11, l * (.235 + in_ * .27) + dz * .3]; o['t' + n] = [-.30 + in_ * .02, .45, l * (.205 + in_ * .035)]; o['p' + n] = [-.155, .39, l * (.215 + in_ * .06)]; }
  return o;
}
const HUESOS = [['H', 'P', .145, .17], ['P', 'K', .16, .075]]; for (const n of 'id') HUESOS.push(['h' + n, 'c' + n, .068, .052], ['c' + n, 'm' + n, .056, .036], ['f' + n, 'r' + n, .105, .066], ['r' + n, 't' + n, .064, .043], ['t' + n, 'p' + n, .045, .036]);
function cuerpo(h) {
  const q = pose(0), f = p => {
    const x = p[0], y = p[1], z = p[2], s = [x, y, Math.abs(z)];
    let d = uni(cono(p, q.H, q.P, .138, .162, 1.12), cono(p, q.P, q.K, .15, .07, 1.05), .06); d = uni(d, cono(p, [-.36, .93, 0], [-.27, .96, 0], .125, .13, 1.18), .05);
    d = uni(d, cono(s, [.02, 1.205, .06], q.hd, .085, .083), .05); d = uni(d, cono(p, [-.25, 1.17, 0], [.0, 1.335, 0], .035, .072, 1.15), .05);                      // hombros y joroba
    let b = uni(cono(s, q.hd, q.cd, .069, .051), cono(s, [.1, 1.15, .235], [.14, 1.09, .275], .06, .055), .03); b = uni(b, cono(s, q.cd, [.29, .94, .305], .055, .049), .025); b = uni(b, cono(s, [.27, .95, .3], q.md, .047, .034), .02); d = uni(d, b, .035);
    b = uni(cono(s, [.33, .915, .285], [.375, .9, .3], .036, .036), cono(s, [.362, .872, .262], [.35, .868, .33], .03, .027), .02); d = uni(d, b, .012);                     // guante cerrado
    b = uni(cono(s, q.fd, q.rd, .108, .068), cono(s, [-.22, .87, .15], [-.08, .81, .2], .1, .088), .04); b = uni(b, cono(s, q.rd, [-.12, .605, .225], .067, .062), .03); b = uni(b, cono(s, [-.1, .62, .225], q.td, .062, .044), .03); d = uni(d, b, .045);
    b = uni(cono(s, [-.27, .5, .208], [-.31, .42, .205], .052, .046), cono(s, [-.31, .405, .205], q.pd, .04, .035), .025); b = uni(b, cono(s, [-.35, .385, .205], [-.32, .4, .205], .032, .034), .02); d = uni(d, b, .01);
    // arrugas del cuero junto a las articulaciones
    const ar = (c, r) => Math.max(0, 1 - Math.hypot(s[0] - c[0], s[1] - c[1], s[2] - c[2]) / r); const w = Math.min(1, ar(q.cd, .15) + ar([.0, .74, .2], .2) * .8 + ar([-.26, .95, .1], .24) * .9 + ar([.06, 1.17, .18], .15) * .7 + ar([-.2, .58, .21], .14) * .6);
    if (w > .01 && d < .03) d += (Math.abs(noise(x * 34 + z * 9 + 50, y * 34 - x * 12 + 50) * 2 - 1) - .4) * .0085 * w; return d + (fbm(x * 9 + z * 4 + 20, y * 9 + 20, 2) - .5) * .008;
  };
  const g = mallar(f, [-.53, .33, -.43], [.45, 1.46, .43], h), P = g.attributes.position, N = g.attributes.normal, V = THREE.Vector3;
  for (const lado of [-1, 1]) { const r = pose(lado), B = HUESOS.map(([a, b, r1, r2]) => { const A = new V(...q[a]), Z = new V(...q[b]), A2 = new V(...r[a]), Z2 = new V(...r[b]), Q = new THREE.Quaternion().setFromUnitVectors(Z.clone().sub(A).normalize(), Z2.clone().sub(A2).normalize()); return { a: q[a], b: q[b], r1, r2, A, A2, Q, k: Z2.distanceTo(A2) / Z.distanceTo(A) }; });
    const op = new Float32Array(P.count * 3), on = new Float32Array(P.count * 3), v = new V(), n = new V(), s = new V(), sn = new V(), t = new V();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); s.set(0, 0, 0); sn.set(0, 0, 0); let W = 0; const p = [v.x, v.y, v.z];
      for (const b of B) { const w = Math.exp(-Math.max(-.02, cono(p, b.a, b.b, b.r1, b.r2)) / .016); if (w < 1e-5) continue; W += w; s.addScaledVector(t.copy(v).sub(b.A).applyQuaternion(b.Q).add(b.A2), w); sn.addScaledVector(t.copy(n).applyQuaternion(b.Q), w); }
      if (W < 1e-6) { s.copy(v); sn.copy(n); W = 1; } s.divideScalar(W); sn.normalize(); op.set([s.x, s.y, s.z], i * 3); on.set([sn.x, sn.y, sn.z], i * 3); }
    (g.morphAttributes.position ??= []).push(new THREE.BufferAttribute(op, 3)); (g.morphAttributes.normal ??= []).push(new THREE.BufferAttribute(on, 3)); }
  return g;
}
function casco(h) { // centrado en el origen
  return mallar(p => { const [x, y] = p, z = Math.abs(p[2]); let d = Math.hypot(x / 1.13, y / 1.02, z / .92) - .137; d = uni(d, cono([x, y, z], [.05, -.085, 0], [.115, -.085, 0], .068, .05, 1.35), .05); d = uni(d, cono([x, y, z], [-.06, -.06, 0], [.03, -.09, 0], .1, .085, 1.02), .05);
    d = uni(d, cono([x, y, z], [-.10, .055, 0], [-.21, .035, 0], .05, .012, 2.1), .03); d = quita(d, Math.max(-y - .128 - 1, y + .128), .012); const v = Math.max(Math.abs(y - .012 + (z * z) * .7) - .047, .015 - x); d += v < .004 ? .0035 * sstep(.004, -.002, v) : 0;
    return quita(d, cono([x, y, z], [.15, -.085, .03], [.2, -.085, .03], .013, .013, 1.4), .006); }, [-.25, -.16, -.17], [.2, .17, .17], h);
}

// ---------- Rotulación y materiales por equipo ----------
const F = 'italic 800 {}px "Barlow Condensed","Arial Narrow",sans-serif';
function rotulos(num) { // canal rojo: texto; mitad izquierda = costado, derecha = espalda y casco
  return canvasTex(1024, 512, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 512); c.fillStyle = '#fff'; c.textBaseline = 'middle'; const T = (t, x, y, s, max = 470) => { c.font = F.replace('{}', s); c.textAlign = 'center'; c.fillText(t, x, y, max); };
    T('CALA NORTE', 250, 60, 84); T('FARO RACING', 250, 160, 74); T('LEVANTE  LUBRICANTES', 250, 240, 40); T('BRISA', 120, 330, 92, 220); T('TRAMO 27', 370, 330, 62); T(num, 640, 130, 230, 180); T('FARO', 890, 80, 120, 200); T('CALA', 890, 200, 96); T('BRISA', 890, 300, 76); T('NORTE', 640, 330, 100); }, false);
}
const PARS = 'varying vec3 vOP;varying vec3 vON;uniform vec3 uA,uB,uC;uniform sampler2D uTxt,uCu;float rot(vec2 c,vec4 q,vec4 r){vec2 u=(c-r.xy)/(r.zw-r.xy);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 0.;return texture2D(uTxt,vec2(mix(q.x,q.z,u.x),1.-mix(q.y,q.w,1.-u.y))).r;}float ln(float d,float w){float a=fwidth(d);return 1.-smoothstep(w,w+a*1.2,abs(d));}float pa(float d){float a=fwidth(d)*.7+1e-5;return smoothstep(-a,a,d);}';
const VM = 'vOP=position;vON=normal;';
const PINTURA = `vec3 p=vOP;float z=abs(p.z),s=p.z>0.?1.:-1.,lat=smoothstep(.45,.75,abs(vON.z));vec3 col=uA;rr=.3;float met=0.,brillo=1.;
  float cola=step(p.x,-.28),dep=step(-.28,p.x)*step(.735,p.y)*step(p.x,.41)*step(z,.2)*step(p.x*.55+.79,p.y),car=(1.-cola)*(1.-dep);
  // carenado: banda diagonal, filete y zona baja en carbono
  float dg=p.y-.235-p.x*.62;
  col=mix(col,uB,car*pa(.125-dg));col=mix(col,uA,car*pa(dg-.082)*pa(.104-dg));col=mix(col,vec3(.012),car*ln(dg-.133,.003));
  float carb=car*pa(.268+.05*p.x-p.y);vec2 cf=vec2(p.x+p.y,p.x-p.y)*130.;float tr=step(.5,fract(cf.x*.5))==step(.5,fract(cf.y*.5))?1.:0.;col=mix(col,vec3(.018,.018,.02)*(1.+tr*.9),carb);
  col=mix(col,uB,cola*pa(p.y-1.0-(p.x+.8)*.08)*.0+cola*pa(-(p.y-.905+(p.x+.7)*.45)));col=mix(col,vec3(.012),cola*ln(p.y-.905+(p.x+.7)*.45,.003));
  col=mix(col,uB,dep*pa(.045-z)*step(.95,p.y));col=mix(col,vec3(.012),dep*ln(z-.045,.0025)*step(.95,p.y));
  if(dep>.5&&length(vec2(p.x-.16,p.z))<.05){col=vec3(.06);rr=.35;met=.9;}
  // textos
  float u=s>0.?p.x:-p.x;float t=0.;
  t+=car*lat*rot(vec2(s>0.?p.x:.34-p.x,p.y-(p.x-.17)*.16),vec4(.01,.24,.49,.385),vec4(-.09,.355,.43,.437));
  col=mix(col,dot(uB,vec3(.3,.6,.1))>.3?vec3(.02):vec3(.85),clamp(t,0.,1.)*.95);
  float n=cola*lat*rot(vec2(s>0.?p.x:-1.5-p.x,p.y),vec4(.53,.0,.72,.5),vec4(-.83,.925,-.67,1.01));vec2 pl=vec2(p.x+.75,p.y-.967);float placa=cola*lat*pa(.058-length(pl*vec2(.8,1.15)));col=mix(col,vec3(.8),placa);col=mix(col,vec3(.015),n);
  // juntas de panel, tornillos y suciedad de carretera
  float j=car*max(ln(p.x-.30-(p.y-.6)*.35,.0016)*step(.33,p.y),ln(p.y-.70-(p.x-.5)*.28,.0016)*step(.5,p.x));col*=1.-.85*j;
  vec2 to=abs(vec2(p.x-.275-(p.y-.6)*.35,mod(p.y,.13)-.065));col=mix(col,vec3(.12),car*lat*pa(.0055-length(to))*step(.33,p.y));
  // faros y rejillas
  vec2 fa=vec2(z-.082-(p.x-.9)*-.3,(p.y-.832)-(z-.07)*.38);float fr=step(.74,p.x)*step(.0,vON.x)*pa(.0165-abs(fa.y))*pa(.052-abs(fa.x));col=mix(col,vec3(.03,.035,.04),fr);rr=mix(rr,.06,fr);em+=vec3(1.,.93,.8)*fr*pa(.009-abs(fa.y-.002))*pa(.034-abs(fa.x))*3.2;
  float dentro=smoothstep(.30,-.1,dot(vON,vec3(0.,0.,s)))*step(z,.135)*car*step(p.y,.92);float toma=step(.925,p.x)*pa(.034-length(vec2(p.y-.782,p.z*.52)));col=mix(col,vec3(.008),max(toma,dentro));rr=mix(rr,.8,max(toma,dentro));brillo*=1.-max(toma,dentro);
  float suc=mix(0.,fb(p.xy*9.+p.z*4.)*smoothstep(.75,.25,p.y)*.35,uNoise);col=mix(col,vec3(.11,.09,.07),suc*.45);rr+=suc*.4;brillo*=1.-suc;
  diffuseColor.rgb=col;`;
const CUERO = `vec3 p=vOP,n=vON;float z=abs(p.z),s=p.z>0.?1.:-1.,ext=n.z*s;vec3 neg=vec3(.022,.022,.024);vec3 col=uA;rr=.52;
  float bra=step(.215+max(0.,1.16-p.y)*.1,z)*step(.86,p.y)*step(-.03,p.x),pie=step(p.y,.9)*step(.09,z)*step(p.y,.93-(p.x+.33)*.42+.12);
  float tor=(1.-bra)*(1.-pie);
  // paneles elásticos por dentro de brazos y piernas, y banda exterior
  float zx=p.y>.72?.095+(p.x+.31)*.39:.218;float dentroL=mix(pa(-ext-.2),pa(zx-.035-z),pie);col=mix(col,neg,(bra+pie)*dentroL);
  float bd=pie*pa(z-zx-.042);col=mix(col,uB,bd);col=mix(col,uB,bra*pa(ext-.35)*pa(.035-abs(p.y-1.0-(p.x-.19)*-.9-.06)));
  // torso: costados en contraste, columna y joroba
  float cl=z-.112-.10*max(0.,p.x+.2);float cost=tor*pa(cl);col=mix(col,uB,cost);col=mix(col,neg,tor*ln(cl,.004));
  float ej=1.17+(p.x+.02)*.69;col=mix(col,neg,tor*pa(ej-.075-p.y)*step(-.3,p.x));col=mix(col,uA*.5,tor*ln(ej-.075-p.y,.003)*0.);
  // rodillera, codera, guantes y botas
  float ro=pa(.062-length(vec3(p.x-.03,p.y-.725,z-.285)*vec3(.9,.8,1.)));col=mix(col,vec3(.03),ro);rr=mix(rr,.35,ro);float co=pa(.043-length(vec3(p.x-.2,p.y-.985,z-.375)));col=mix(col,vec3(.05),co);
  float gu=pa(p.x-.275)*step(.8,p.y)*step(p.y,1.0)*step(.2,z);col=mix(col,neg*1.2,gu);col=mix(col,uB*.9,gu*pa(n.y-.55)*pa(.03-abs(p.x-.345)));
  float bo=pa(.575-.12*(p.x+.2)-p.y);col=mix(col,neg,bo);col=mix(col,uA,bo*pa(ext-.6)*pa(p.y-.43)*pa(.54-p.y));float su=bo*pa(.372-p.y);col=mix(col,vec3(.012),su);rr=mix(rr,.42,bo);rr=mix(rr,.85,su);
  // costuras y textos
  float cs=max(bra*ln(p.x-.105-(p.y-1.1)*.5,.0022),max(pie*ln(p.x+.13+(p.y-.8)*.3,.0022),tor*ln(p.x+.17,.0022)));col*=1.-.6*cs;
  float d2=p.x*.83+p.y*.56;float t=tor*pa(n.y-.15)*rot(vec2(p.z,p.x),vec4(.76,.05,.98,.265),vec4(-.068,-.235,.068,-.165));
  col=mix(col,dot(uA,vec3(.3,.6,.1))>.35?vec3(.02):vec3(.86),clamp(t,0.,1.)*.92);
  // grano, roces y polvo
  vec3 cu=texture2D(uCu,p.xy*3.1+p.z*2.).rgb;float g=mix(.5,cu.g*1.6,uNoise);col*=.78+.34*g;float po=mix(.4,fb(p.xy*7.+p.z*5.),uNoise);col=mix(col,vec3(.25,.22,.18),po*.10);rr=clamp(rr+(po-.5)*.3,.2,1.);
  diffuseColor.rgb=col;float met=0.,brillo=0.;`;
const CASCO = `vec3 p=vOP;float z=abs(p.z),s=p.z>0.?1.:-1.;vec3 col=uC;rr=.25;float met=0.,brillo=1.;
  float a=p.y-.03-p.x*.25;col=mix(col,uA,pa(a-.055)*pa(z-.022));col=mix(col,vec3(.015),ln(a-.055,.0025)*step(.022,z));col=mix(col,uB,pa(.018-abs(p.y+.055+p.x*.35))*pa(z-.03)*step(p.x,.06));col=mix(col,vec3(.015),pa(-p.y-.112));
  col=mix(col,vec3(.9),pa(vON.y-.2)*rot(vec2(p.z,-p.x),vec4(.75,.08,.99,.24),vec4(-.05,-.02,.05,.02))*0.);
  float v=max(abs(p.y-.012+z*z*.7)-.0465,.018-p.x);float vi=pa(-v);col=mix(col,vec3(.012,.014,.018),vi);rr=mix(rr,.04,vi);met=vi*.4;col=mix(col,vec3(.02),ln(v-.002,.003)*step(.0,p.x+.01));col=mix(col,vec3(.03),pa(.015-length(vec2(p.x-.012,p.y-.012)))*step(.1,z));
  float en=step(.12,p.x)*pa(.006-abs(p.y+.092))*pa(.04-z);col=mix(col,vec3(.01),en);diffuseColor.rgb=col;`;
function capa(cuerpoG, o, extra = {}) {
  const m = material({ clearcoat: 1, clearcoatRoughness: .06, roughness: .4, rim: true, vpars: 'varying vec3 vOP;varying vec3 vON;', vmain: VM, pars: PARS, cuerpo: cuerpoG, uniforms: { uA: { value: o.A }, uB: { value: o.B }, uC: { value: o.C }, uTxt: { value: o.t }, uCu: { value: TX.arenisca } }, met: true, ...extra }); return m;
}

export function crearMoto({ A, B, C, num }) {
  comun ??= { mec: mecanica(), rt: rueda(.315, .19, [1]), rd: rueda(.305, .125, [-1, 1]), c1: carroceria(.0135), c2: carroceria(.028), p1: cuerpo(.0125), p2: cuerpo(.026), k1: casco(.0085), k2: casco(.02), hm: new THREE.MeshPhysicalMaterial({ color: '#10161b', roughness: .05, metalness: 0, transparent: true, opacity: .58, side: THREE.DoubleSide, clearcoat: 1, depthWrite: false }) };
  matMec ??= material({ vertexColors: true, rm: true, envMapIntensity: 1.1, cuerpo: 'diffuseColor.rgb*=mix(1.,.65+.6*fb(vRM.xy+vWP.xz*0.+gl_FragCoord.xy*0.),0.);' });
  const co = { A: new THREE.Color(A), B: new THREE.Color(B), C: new THREE.Color(C), t: rotulos(num) }, pint = capa(PINTURA, co), cue = capa(CUERO, co, { clearcoat: 0, nm: TX.arenisca_n, ns: 2.6, nk: .35, tri: true, obj: true }), cas = capa(CASCO, co); for (const x of [pint, cue, cas]) x.userData.p = 1;
  const raiz = new THREE.Group(), inc = new THREE.Group(); raiz.rotation.order = 'YZX'; raiz.add(inc);
  const me = (g, m, p = inc) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; p.add(x); return x; };
  const lod = (a, b, m, p = inc) => { const l = new THREE.LOD(), x = me(a, m, l), y = me(b, m, l); l.addLevel(x, 0); l.addLevel(y, 24); p.add(l); LODS.push(l); return [l, x, y]; };
  me(comun.mec, matMec); lod(comun.c1, comun.c2, pint);
  const rt = me(comun.rt, matMec), rd = me(comun.rd, matMec); rt.position.set(...RT, 0); rd.position.set(...RD, 0);
  const cu = me(loft([[.83, .945, .004, .05], [.74, 1.0, .035, .115], [.62, 1.052, .045, .135], [.5, 1.085, .02, .125]], 28, false), comun.hm); cu.castShadow = false; cu.renderOrder = 6;
  const [, p1, p2] = lod(comun.p1, comun.p2, cue); p1.frustumCulled = p2.frustumCulled = false; const [cabeza] = lod(comun.k1, comun.k2, cas);
  const ret = new Builder(); for (const l of [-1, 1]) ret.add(loft([[.1, 0, .004, .006], [.03, 0, .026, .013], [-.05, .008, .028, .008]], 14), A, { rough: .25, pos: [.63, 1.0, l * .3], rot: [0, l * -.25, 0] }).tube([.66, .93, l * .15], [.64, .995, l * .285], .008, .007, NEG, { rough: .5 }); me(ret.build(), matMec);
  const freno = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .05, .04) }); const fl = new THREE.Mesh(loft([[-.955, 1.03, .009, .032], [-1.005, 1.042, .008, .026], [-1.012, 1.043, .002, .01]], 14), freno); inc.add(fl);
  const llama = new THREE.Mesh(new THREE.ConeGeometry(.04, .62, 14, 1, true).rotateZ(Math.PI / 2 + .33).translate(-.29, -.1, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 3.2, 8), transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  llama.position.set(-.83, .505, .2); llama.rotation.z = -.66; llama.visible = false; inc.add(llama);
  return { raiz, inc, rt, rd, pi: [p1, p2], cabeza, freno, llama, giro: 0 };
}
const Q0 = pose(0).cab, Q1 = pose(1).cab;
/** Coloca la moto. lean en radianes (positivo = derecha). */
export function posar(m, { x, y, z, th, pe, lean, v, frena, turbo, brinco = 0 }, dt) {
  m.raiz.position.set(x, y + brinco, z); m.raiz.rotation.set(lean, -th, pe);
  m.giro -= v * dt / .31; m.rt.rotation.z = m.rd.rotation.z = m.giro % 6.283;
  const q = Math.max(-1, Math.min(1, lean / .74)), a = Math.abs(q); for (const p of m.pi) { p.morphTargetInfluences[0] = Math.max(0, -q); p.morphTargetInfluences[1] = Math.max(0, q); }
  m.cabeza.position.set(Q0[0] + (Q1[0] - Q0[0]) * a, Q0[1] + (Q1[1] - Q0[1]) * a, Q1[2] * q); m.cabeza.rotation.set(-lean * .38, -q * .32, -.1);   // el piloto mira a la salida de la curva
  m.freno.color.setRGB(frena ? 7 : 1.1, frena ? .3 : .035, frena ? .18 : .03);
  m.llama.visible = !!turbo; if (turbo) m.llama.scale.set(.7 + Math.random() * .5, .85 + Math.random() * .3, .85 + Math.random() * .3);
}
