// Superficies continuas a partir de funciones de distancia (surface nets): dan carrocería y ropa sin juntas.
import * as THREE from 'three';
export const uni = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const quita = (a, b, k) => -uni(-a, b, k);
export const cruza = (a, b, k) => -uni(-a, -b, k);
/** Distancia a un cono redondeado entre a (radio r1) y b (radio r2). ez aplasta o ensancha en Z. */
export function cono(p, a, b, r1, r2, ez = 1) {
  const px = p[0] - a[0], py = p[1] - a[1], pz = (p[2] - a[2]) / ez, bx = b[0] - a[0], by = b[1] - a[1], bz = (b[2] - a[2]) / ez;
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t);
}
/** Distancia con signo a un polígono (x,y). */
export function poligono(P) {
  return (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[i], [bx, by] = P[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey))), qx = wx - ex * t, qy = wy - ey * t; d = Math.min(d, qx * qx + qy * qy); const c = y >= ay, e = y < by, f = ex * wy > ey * wx; if ((c && e && f) || (!c && !e && !f)) s = -s; } return s * Math.sqrt(d); };
}
/** Suaviza un perfil con una curva cerrada que pasa por sus puntos. */
export function curva(P, n = 5) { const o = [], N = P.length; for (let i = 0; i < N; i++) { const a = P[(i + N - 1) % N], b = P[i], c = P[(i + 1) % N], d = P[(i + 2) % N]; for (let k = 0; k < n; k++) { const t = k / n; o.push([0, 1].map(q => b[q] + .5 * t * (c[q] - a[q] + t * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + t * (3 * (b[q] - c[q]) + d[q] - a[q]))) * .8 + 0)); } } return o; }
export function mallar(f, lo, hi, h) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [X, Y, Z] = n, F = new Float32Array(X * Y * Z), p = [0, 0, 0], id = (i, j, k) => (k * Y + j) * X + i;
  for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { p[0] = lo[0] + i * h; p[1] = lo[1] + j * h; p[2] = lo[2] + k * h; F[id(i, j, k)] = f(p); }
  const V = new Int32Array(X * Y * Z).fill(-1), P = [], I = [];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0; const v = q => F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))];
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) if (!(q & b)) { const A = v(q), B = v(q | b); if (A < 0 !== B < 0) { const t = A / (A - B); x += (q & 1) + (b === 1 ? t : 0); y += (q >> 1 & 1) + (b === 2 ? t : 0); z += (q >> 2) + (b === 4 ? t : 0); c++; } }
    if (c) { V[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h); }
  }
  const cara = (a, b, c, d, s) => s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c);
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const s = F[id(i, j, k)] < 0;
    if (s !== F[id(i + 1, j, k)] < 0) cara(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], s);
    if (s !== F[id(i, j + 1, k)] < 0) cara(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], s);
    if (s !== F[id(i, j, k + 1)] < 0) cara(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], s);
  }
  const nn = new Float32Array(P.length), e = h * .35;
  for (let i = 0; i < P.length; i += 3) { const q = [P[i], P[i + 1], P[i + 2]], g = [0, 1, 2].map(a => { q[a] += e; const A = f(q); q[a] -= 2 * e; const B = f(q); q[a] += e; return A - B; }), l = 1 / (Math.hypot(...g) || 1); // normal exacta y un paso hacia la superficie real
    const d = f(q); for (let a = 0; a < 3; a++) { nn[i + a] = g[a] * l; P[i + a] -= g[a] * l * Math.max(-h * .5, Math.min(h * .5, d)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setIndex(I); return g;
}
