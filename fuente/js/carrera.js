// Modo carrera: categorías, calendario, puntos, dinero, taller y objetivos de patrocinador.
import { rng } from './util.js';
export const PUNTOS = [25, 20, 16, 13, 11, 10, 9, 8];
export const RIVALES = ['Aroa', 'Dani', 'Lucía', 'Unai', 'Irene', 'Leo', 'Marta'];
const e = (p, inv = 0, ll = 0) => ({ p, inv: !!inv, ll: !!ll });
export const CATEGORIAS = [
  { n: 'Copa Promesa', d: 'Cuatro carreras cortas para hacerte un nombre.', vueltas: 2, hab: .80, factor: 1, cal: [e('faro'), e('valdeoro'), e('canon'), e('ocaso')] },
  { n: 'Campeonato Nacional', d: 'Seis citas, la primera lluvia y la primera noche.', vueltas: 3, hab: .872, factor: 1.8, cal: [e('valdeoro', 1), e('faro'), e('nieve'), e('canon', 0), e('valdeoro', 0, 1), e('noche')] },
  { n: 'Campeonato del Mundo', d: 'Ocho grandes premios contra pilotos que no fallan.', vueltas: 4, hab: .945, factor: 3, cal: [e('noche', 1), e('canon', 1), e('faro', 0, 1), e('nieve'), e('valdeoro'), e('ocaso', 1), e('nieve', 1), e('noche', 0, 1)] }];
export const PREMIOS = [5000, 3600, 2700, 2100, 1600, 1300, 1000, 800];
export const MEJORAS = { motor: ['Motor', 'Más punta y aceleración'], frenos: ['Frenos', 'Frenas más tarde'], gomas: ['Neumáticos', 'Más agarre en curva'], turbo: ['Turbo', 'Carga antes y dura más'] };
export const PRECIO_MOTO = [0, 9000, 14000, 24000], NIVEL_MAX = 5;
export const coste = n => Math.round(1100 * (n + 1) ** 1.35 / 50) * 50;
const AJUSTE = [-.045, 0, .035];

export const nueva = (dif = 1) => ({ v: 1, dif, cat: 0, ronda: 0, temporada: 1, puntos: Object.fromEntries(['Tú', ...RIVALES].map(n => [n, 0])), dinero: 2500, moto: 0, garaje: { 0: { motor: 0, frenos: 0, gomas: 0, turbo: 0 } }, parrilla: null, palmares: { victorias: 0, podios: 0, carreras: 0, titulos: [] }, resultados: [], fin: null });
export const categoria = c => CATEGORIAS[c.cat];
export const cita = c => categoria(c).cal[c.ronda];
/** Prestaciones de la moto con sus mejoras. */
export function prestaciones(base, m = {}) { const k = q => m[q] || 0; return { ...base, vel: base.vel * (1 + .011 * k('motor')), ace: base.ace * (1 + .045 * k('motor')), agarre: base.agarre * (1 + .016 * k('gomas')), freno: 1 + .06 * k('frenos'), turbo: 1 + .12 * k('turbo') }; }
/** Habilidad de cada rival en la próxima carrera: su nivel fijo y el día que tenga. */
export function habilidades(c) { const r = rng(c.temporada * 971 + c.cat * 131 + c.ronda * 17 + 5), b = categoria(c).hab + AJUSTE[c.dif]; return RIVALES.map((n, i) => b * (1.03 - i * .0115 + (r() - .5) * .022)); }
/** Tiempo estimado de vuelta (parado o lanzado) de un rival. */
export const vueltaRival = (ideal, h, lluvia, parado) => ideal / (h * (lluvia ? .915 : 1)) * 1.012 + (parado ? 3.4 : 0);
export function objetivo(c, ideal) {
  const r = rng(c.temporada * 31 + c.cat * 7 + c.ronda * 3 + 11), t = Math.floor(r() * 4), f = categoria(c).factor, H = habilidades(c), q = cita(c);
  if (t === 0) { const n = [5, 4, 3][c.cat]; return { txt: `Acaba entre los ${n} primeros`, premio: Math.round(1500 * f), ok: x => x.pos <= n }; }
  if (t === 1) { const T = vueltaRival(ideal, H[2] * 1.004, q.ll); return { txt: `Haz una vuelta en menos de ${Math.floor(T / 60)}:${(T % 60).toFixed(1).padStart(4, '0')}`, premio: Math.round(1800 * f), ok: x => x.mejor < T }; }
  if (t === 2) return { txt: 'No golpees las barreras más de una vez', premio: Math.round(1200 * f), ok: x => x.golpes <= 1 };
  const i = 1 + Math.floor(r() * 3); return { txt: `Termina por delante de ${RIVALES[i]}`, premio: Math.round(1600 * f), ok: x => x.orden.indexOf('Tú') < x.orden.indexOf(RIVALES[i]) };
}
export const tabla = c => Object.entries(c.puntos).map(([n, p]) => ({ n, p })).sort((a, b) => b.p - a.p || (a.n === 'Tú' ? -1 : 1));
/** Apunta el resultado de una carrera. x: { orden, pos, mejor, golpes } */
export function anotar(c, x, ideal) {
  const cat = categoria(c), o = objetivo(c, ideal), premio = Math.round(PREMIOS[x.pos - 1] * cat.factor), logrado = !x.abandono && o.ok(x), extra = logrado ? o.premio : 0;
  x.orden.forEach((n, i) => { c.puntos[n] += PUNTOS[i]; }); const gana = x.abandono ? 0 : premio; c.dinero += gana + extra; c.palmares.carreras++; if (x.pos === 1) c.palmares.victorias++; if (x.pos <= 3) c.palmares.podios++; c.resultados.push(x.pos); c.parrilla = null;
  const r = { premio: gana, extra, objetivo: o.txt, logrado, puntos: PUNTOS[x.pos - 1], ultima: ++c.ronda >= cat.cal.length };
  if (r.ultima) { const T = tabla(c), pos = T.findIndex(q => q.n === 'Tú') + 1, bono = pos <= 3 ? Math.round([12000, 7000, 4000][pos - 1] * cat.factor) : 0; c.dinero += bono; const sube = pos <= 3 && c.cat < 2; if (pos === 1) c.palmares.titulos.push(cat.n); c.fin = { pos, bono, sube, campeon: pos === 1 && c.cat === 2, cat: cat.n, tabla: T }; }
  return r;
}
export function siguienteTemporada(c) { if (c.fin?.sube) c.cat++; c.temporada++; c.ronda = 0; c.fin = null; c.resultados = []; for (const n in c.puntos) c.puntos[n] = 0; }
export function comprarMejora(c, k) { const g = c.garaje[c.moto], p = coste(g[k]); if (g[k] >= NIVEL_MAX || c.dinero < p) return false; c.dinero -= p; g[k]++; return true; }
export function comprarMoto(c, i) { if (c.garaje[i]) { c.moto = i; return true; } if (c.dinero < PRECIO_MOTO[i]) return false; c.dinero -= PRECIO_MOTO[i]; c.garaje[i] = { motor: 0, frenos: 0, gomas: 0, turbo: 0 }; c.moto = i; return true; }
