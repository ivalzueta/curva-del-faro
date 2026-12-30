// Trazado del circuito: curva cerrada, curvatura, altura del terreno y trazada de los rivales.
import * as THREE from 'three';
import { clamp, lerp, sstep, noise, fbm } from './util.js';

export const ANCHO = 7, LIMITE = 10;            // mitad del asfalto y distancia a las barreras (m)
// Estos valores cambian al cargar otro circuito; quien los importa ve siempre los actuales.
export let DEF, INV = false, LARGO = 1, N = 1, DS = 1, datos, META = 0, PUENTES = [], GALERIA = null, PUEBLO = null, LINEA, VMAX, IDEAL = 50, natural;
let X, Y, Z, TX_, TZ, K, PE, reja;
const cel = 40;
export function cargarPista(def, inv = false) {
  DEF = def; INV = inv; natural = def.natural; const P = inv ? [...def.P].reverse() : def.P;
  const curve = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], p[2], p[1])), true, 'centripetal'); curve.arcLengthDivisions = 3000;
  LARGO = curve.getLength(); N = Math.round(LARGO / 2); DS = LARGO / N;
  [X, Y, Z, TX_, TZ, K, PE] = Array.from({ length: 7 }, () => new Float32Array(N));
  const v = new THREE.Vector3(); for (let i = 0; i < N; i++) { curve.getPointAt(i / N, v); X[i] = v.x; Y[i] = v.y; Z[i] = v.z; }
  const suave = (A, r, it) => { for (let t = 0; t < it; t++) { const B = A.slice(); for (let i = 0; i < N; i++) { let s = 0; for (let j = -r; j <= r; j++) s += B[(i + j + N) % N]; A[i] = s / (2 * r + 1); } } };
  suave(X, 5, 3); suave(Z, 5, 3); suave(Y, 14, 3);
  const th = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N, dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz); TX_[i] = dx / l; TZ[i] = dz / l; th[i] = Math.atan2(dz, dx); PE[i] = (Y[b] - Y[a]) / l; }
  for (let i = 0; i < N; i++) { let d = th[(i + 1) % N] - th[(i + N - 1) % N]; d = Math.atan2(Math.sin(d), Math.cos(d)); K[i] = d / (2 * DS); }
  suave(K, 4, 2);
  datos = { X, Y, Z, TX: TX_, TZ, K, PE };
  const cerca = ([x, z]) => { let b = 0, bd = 1e9; for (let i = 0; i < N; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } return b * DS; };
  const tramo = t => { if (!t) return null; const q = t.map(cerca); return inv ? [q[1], q[0]] : q; };
  META = cerca(def.meta); PUENTES = (def.puentes || []).map(tramo); GALERIA = tramo(def.galeria); PUEBLO = tramo(def.pueblo);
  reja = new Map(); for (let i = 0; i < N; i++) { const k = Math.floor(X[i] / cel) + ',' + Math.floor(Z[i] / cel); if (!reja.has(k)) reja.set(k, []); reja.get(k).push(i); }
  // trazada y velocidad de los rivales
  LINEA = new Float32Array(N); VMAX = new Float32Array(N);
  for (let i = 0; i < N; i++) LINEA[i] = clamp(K[i] * 620, -4.6, 4.6);
  for (let t = 0; t < 3; t++) { const B = LINEA.slice(); for (let i = 0; i < N; i++) { let s = 0; for (let j = -9; j <= 9; j++) s += B[(i + j + N) % N]; LINEA[i] = s / 19; } }
  for (let i = 0; i < N; i++) VMAX[i] = Math.min(80, Math.sqrt(21 / Math.max(1e-4, Math.abs(K[i]))));
  for (let v = 0; v < 2; v++) for (let i = N - 1; i >= 0; i--) VMAX[i] = Math.min(VMAX[i], Math.sqrt(VMAX[(i + 1) % N] ** 2 + 2 * 13 * DS));
  IDEAL = 0; for (let i = 0; i < N; i++) IDEAL += DS / VMAX[i];
}
export const wrap = s => ((s % LARGO) + LARGO) % LARGO;
/** Punto del circuito a la distancia s y desplazamiento lateral d (positivo = derecha). */
export function en(s, d = 0, out = {}) {
  const f = wrap(s) / DS, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
  out.tx = lerp(TX_[i], TX_[j], t); out.tz = lerp(TZ[i], TZ[j], t); const l = 1 / Math.hypot(out.tx, out.tz); out.tx *= l; out.tz *= l;
  out.x = lerp(X[i], X[j], t) - out.tz * d; out.z = lerp(Z[i], Z[j], t) + out.tx * d; out.y = lerp(Y[i], Y[j], t);
  out.k = lerp(K[i], K[j], t); out.pe = lerp(PE[i], PE[j], t); return out;
}
/** Proyecta (x,z) sobre el circuito buscando cerca de la última posición conocida. */
export function proyecta(x, z, s0, out = {}) {
  let bi = 0, bd = 1e9; const c = Math.round(wrap(s0) / DS);
  for (let j = -14; j <= 14; j++) { const i = (c + j + N * 2) % N, d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  const dx = x - X[bi], dz = z - Z[bi], a = dx * TX_[bi] + dz * TZ[bi];
  out.s = wrap(bi * DS + a); out.d = -dx * TZ[bi] + dz * TX_[bi]; return out;
}
export const dentro = (s, t, m = 0) => { if (!t) return false; const [a, b] = t; s = wrap(s); if (a <= b) return s > a - m && s < b + m || s - LARGO > a - m || s + LARGO < b + m; return s > a - m || s < b + m; };
export const enPuente = (s, m = 0) => PUENTES.some(p => dentro(s, p, m));
// ---------- Terreno ----------
export function distPista(x, z) {
  let bd = 1e9, bi = -1; const cx = Math.floor(x / cel), cz = Math.floor(z / cel);
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const l = reja.get((cx + a) + ',' + (cz + b)); if (l) for (const i of l) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } }
  return [Math.sqrt(bd), bi];
}
export function altura(x, z, info) {
  const [d, i] = distPista(x, z); let h = natural(x, z);
  if (info) info.d = d;
  if (i < 0 || d > 62) return h;
  const s = i * DS; let pt = 0; for (const p of PUENTES) if (dentro(s, p, 4)) { let q = s; if (p[0] > p[1] && q < p[0]) q += LARGO; const f = p[0] > p[1] ? p[1] + LARGO : p[1]; pt = Math.max(pt, sstep(0, DEF.bioma === 'costa' ? 22 : 12, Math.min(q - p[0], f - q) + 4)); }
  const w = (1 - sstep(12.5, lerp(27, 60, sstep(1.5, 7, h)), d)) * (1 - pt);
  return lerp(h, Y[i] - .4, w);
}
