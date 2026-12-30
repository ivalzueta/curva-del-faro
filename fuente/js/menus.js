// Pantallas: menú, elección de circuito, sede del modo carrera, taller y resultados.
import { CIRCUITOS, circuito } from './circuitos.js';
import * as C from './carrera.js';
const $ = i => document.getElementById(i), el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; }, eur = n => n.toLocaleString('es-ES') + ' €', ord = n => n + '.º';
let J, modo = 'rapida', pest = 'cita', tras = null;
const clave = (p, inv, ll) => p + (inv ? '-inv' : '') + (ll ? '-ll' : '');
const nombre = q => circuito(q.p).n + (q.inv ? ' (inverso)' : '');
function dibujaMapa(P, inv, w = 150) { const c = el('canvas'), x = c.getContext('2d'); c.width = c.height = w; const X = P.map(p => p[0]), Z = P.map(p => p[1]), a = Math.min(...X), b = Math.min(...Z), k = (w - 24) / Math.max(Math.max(...X) - a, Math.max(...Z) - b), f = i => { const p = P[(i + P.length) % P.length]; return [(p[0] - a) * k + 12, (p[1] - b) * k + 12]; };
  x.beginPath(); for (let i = 0; i <= P.length; i++) { const p = f(i), q = f(i + 1), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; i ? x.quadraticCurveTo(...p, ...m) : x.moveTo(...m); } x.lineJoin = 'round'; x.strokeStyle = 'rgba(5,24,30,.7)'; x.lineWidth = 11; x.stroke(); x.strokeStyle = '#f4efe4'; x.lineWidth = 5; x.stroke(); return c; }
function tarjeta(d, sub, e = el('button')) { e.className = 'pista'; const i = el('img'); i.src = new URL(`../tex/m-${d.id}.webp`, import.meta.url).href; i.alt = ''; const s = el('span', d.n); s.append(el('small', sub)); e.replaceChildren(i, dibujaMapa(d.P), s); return e; }
function grupo(id, ops, sel, fn) { $(id).replaceChildren(...ops.map(([v, t]) => { const b = el('button', t); b.type = 'button'; b.setAttribute('aria-pressed', v === sel); b.onclick = () => { for (const x of $(id).children) x.setAttribute('aria-pressed', x === b); fn(v); J.guardar(); }; return b; })); }
const fondoMoto = m => `linear-gradient(115deg,${m.A} 58%,${m.B} 58%)`;

export function iniciar(j) {
  J = j; $('m-rap').onclick = () => eligePista('rapida'); $('m-con').onclick = () => eligePista('contra'); $('m-gra').onclick = () => J.verGraf(true); $('m-carr').onclick = () => { if (!J.partida.carrera) nuevaCarrera(); else abre('carr'); };
  $('sel-v').onclick = () => J.ver('menu'); $('sel-ok').onclick = corre; $('carr-v').onclick = () => J.ver('menu'); for (const b of $('tabs').children) b.onclick = () => { pest = b.dataset.t; pintaCarrera(); };
  $('c-ok').onclick = () => correCarrera('carrera'); $('c-clas').onclick = () => correCarrera('clasif'); $('c-borra').onclick = () => nuevaCarrera(); $('fin-ok').onclick = () => tras?.ok(); $('fin-v').onclick = () => tras?.v ? tras.v() : J.ver('menu'); refresca();
}
export function refresca() { const c = J.partida.carrera; $('m-carr-t').textContent = !c ? 'Empieza en la Copa Promesa y llega al Mundial' : c.fin ? 'Temporada terminada' : `${C.categoria(c).n}, carrera ${c.ronda + 1} de ${C.categoria(c).cal.length}`; if ($('carr').classList.contains('ver')) pintaCarrera(); }
export function abre(q) { if (q === 'carr' && J.partida.carrera?.fin) return finTemporada(); J.ver(q); if (q === 'carr') pintaCarrera(); }

// ---------- Carrera rápida y contrarreloj ----------
function eligePista(m) {
  modo = m; const a = J.aj; J.ver('sel'); $('sel-t').textContent = m === 'contra' ? 'Contrarreloj' : 'Carrera rápida'; $('f-dif').hidden = m === 'contra';
  const sub = d => { const r = J.partida.records[clave(d.id, a.inv, a.lluvia)]; return r ? `Récord ${J.tiempo(r)}` : 'Sin récord todavía'; };
  const pinta = () => { $('pistas').replaceChildren(...CIRCUITOS.map(d => { const b = tarjeta(d, sub(d)); b.type = 'button'; b.setAttribute('aria-pressed', d.id === a.pista); b.onclick = () => { a.pista = d.id; J.guardar(); [...$('pistas').children].forEach((x, i) => x.setAttribute('aria-pressed', CIRCUITOS[i].id === d.id)); $('sel-d').textContent = d.d; }; return b; })); $('sel-d').textContent = circuito(a.pista).d; };
  pinta(); grupo('s-inv', [[false, 'Normal'], [true, 'Inverso']], a.inv, v => { a.inv = v; pinta(); }); grupo('s-ll', [[false, 'Seco'], [true, 'Lluvia']], a.lluvia, v => { a.lluvia = v; pinta(); }); grupo('s-dif', [[0, 'Paseo'], [1, 'Normal'], [2, 'Experto']], a.dif, v => { a.dif = v; }); grupo('s-vue', [[1, '1'], [3, '3'], [5, '5']], a.vueltas, v => { a.vueltas = v; }); grupo('s-ayu', [[true, 'Sí'], [false, 'No']], a.ayuda, v => { a.ayuda = v; });
  $('s-moto').replaceChildren(...J.MOTOS.map((m, i) => { const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', `${m.n}: ${m.d}`); b.title = `${m.n}: ${m.d}`; b.style.background = fondoMoto(m); b.setAttribute('aria-pressed', i === a.moto); b.onclick = () => { a.moto = i; J.guardar(); [...$('s-moto').children].forEach((x, k) => x.setAttribute('aria-pressed', k === i)); }; return b; }));
}
function corre() { const a = J.aj; J.empezar({ modo, pista: a.pista, inv: a.inv, lluvia: a.lluvia, vueltas: a.vueltas, moto: C.prestaciones(J.MOTOS[a.moto]) }); }

// ---------- Sede del modo carrera ----------
function nuevaCarrera() {
  const hay = J.partida.carrera; $('camp-t').textContent = hay ? 'Empezar de nuevo' : 'Tu carrera empieza aquí'; $('camp-s').textContent = (hay ? 'Se borrará tu carrera actual, con su dinero y sus motos. Los récords se quedan. ' : 'Empiezas con una Gaviota y 2.500 €. Gana dinero, mejora la moto y acaba entre los tres primeros para subir de categoría. ') + 'Elige el nivel de los rivales:';
  $('camp-l').replaceChildren(...['Paseo', 'Normal', 'Experto'].map((t, i) => { const l = el('li'), b = el('button', t); l.style.display = 'block'; l.style.padding = '3px 0'; b.style.width = '100%'; b.onclick = () => { J.partida.carrera = C.nueva(i); J.guardaPartida(); pest = 'cita'; abre('carr'); }; l.append(b); return l; })); $('camp-ok').textContent = 'Volver'; $('camp-ok').onclick = () => hay ? abre('carr') : J.ver('menu'); J.ver('camp');
}
function pintaCarrera() {
  const c = J.partida.carrera; if (!c || c.fin) return; const cat = C.categoria(c), q = C.cita(c), d = circuito(q.p); $('carr-t').textContent = cat.n; $('carr-din').textContent = eur(c.dinero);
  for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.t === pest); for (const k of ['cita', 'general', 'taller']) $('t-' + k).hidden = k !== pest;
  tarjeta({ ...d, n: nombre(q) }, d.d, $('c-foto')); const o = C.objetivo(c, ideal(q)), dl = [['Carrera', `${c.ronda + 1} de ${cat.cal.length}`], ['Vueltas', cat.vueltas], ['Pista', q.ll ? 'Mojada: menos agarre' : 'Seca'], ['Sales', c.parrilla == null ? '6.º si no clasificas' : ord(c.parrilla + 1)], ['Patrocinador', `${o.txt}: ${eur(o.premio)}`], ['Primer premio', eur(Math.round(C.PREMIOS[0] * cat.factor))]];
  $('c-dat').replaceChildren(...dl.flatMap(([a, b]) => [el('dt', a), el('dd', b)])); $('c-cal').replaceChildren(...cat.cal.map((r, i) => { const l = el('li', null, i < c.ronda ? 'ya' : i === c.ronda ? 'hoy' : ''); l.append(el('span', i + 1), el('span', nombre(r) + (r.ll ? ', lluvia' : '')), el('span', i < c.ronda ? ord(c.resultados[i]) : '')); return l; }));
  $('c-tab').replaceChildren(...filas(C.tabla(c))); const p = c.palmares; $('c-pal').textContent = `${p.carreras} carreras, ${p.victorias} victorias y ${p.podios} podios.` + (p.titulos.length ? ` Títulos: ${p.titulos.join(', ')}.` : '') + ' Suben de categoría los tres primeros.';
  $('c-motos').replaceChildren(...J.MOTOS.map((m, i) => { const t = c.garaje[i], b = el('button', null, 'mt'), f = el('i'), s = el('span', m.n), pr = C.PRECIO_MOTO[i]; b.type = 'button'; f.style.background = fondoMoto(m); s.append(el('small', m.d)); b.append(f, s, el('span', t ? (i === c.moto ? 'En uso' : 'Usar') : eur(pr))); b.setAttribute('aria-pressed', i === c.moto); b.disabled = !t && c.dinero < pr; b.onclick = () => { if (C.comprarMoto(c, i)) { J.guardaPartida(); pintaCarrera(); } }; return b; }));
  const g = c.garaje[c.moto]; $('c-mej').replaceChildren(...Object.entries(C.MEJORAS).map(([k, [n, t]]) => { const r = el('div', null, 'mj'), s = el('div'), nv = el('div', null, 'nv'), b = el('button', g[k] >= C.NIVEL_MAX ? 'Al máximo' : eur(C.coste(g[k]))); s.append(el('b', n), el('small', t)); for (let i = 0; i < C.NIVEL_MAX; i++) nv.append(el('i', null, i < g[k] ? 'si' : '')); s.append(nv); b.type = 'button'; b.setAttribute('aria-label', `Mejorar ${n}`); b.disabled = g[k] >= C.NIVEL_MAX || c.dinero < C.coste(g[k]); b.onclick = () => { if (C.comprarMejora(c, k)) { J.guardaPartida(); pintaCarrera(); } }; r.append(s, b); return r; }));
  $('c-clas').hidden = c.parrilla != null;
}
const filas = T => T.map((r, i) => { const l = el('li', null, r.n === 'Tú' ? 'yo' : ''); l.append(el('span', i + 1), el('span', r.n), el('span', r.p)); return l; });
// tiempo ideal de cada circuito, calculado una vez con su trazado (ver pista.js)
const IDEALES = { faro: 48.8, valdeoro: 59.9, canon: 54.3, nieve: 52.1, ocaso: 61.2, noche: 50.1 }; const ideal = q => IDEALES[q.p];
function correCarrera(m) { const c = J.partida.carrera, q = C.cita(c); J.empezar({ modo: m, pista: q.p, inv: q.inv, lluvia: q.ll, vueltas: m === 'clasif' ? 1 : C.categoria(c).vueltas, moto: C.prestaciones(J.MOTOS[c.moto], c.garaje[c.moto]), hab: C.habilidades(c), parrilla: m === 'clasif' ? 0 : c.parrilla ?? 5 }); }

// ---------- Resultados ----------
export function resultado(cfg, x) {
  const c = J.partida.carrera, T = J.tiempo; $('fin-d').replaceChildren(); let l = x.filas, ok = 'Otra vez'; tras = { ok: () => J.empezar(cfg), v: null }; $('fin-v').hidden = false; $('fin-v').textContent = 'Menú';
  if (cfg.modo === 'contra') { $('fin-t').textContent = T(Math.min(...x.vueltas)); $('fin-s').textContent = `Tu mejor vuelta de esta tanda. Récord del circuito: ${T(x.record)}.`; l = x.vueltas.map((t, i) => [`Vuelta ${i + 1}`, T(t)]); }
  else if (cfg.modo === 'clasif') {
    const h = C.habilidades(c), q = C.cita(c), t = C.RIVALES.map((n, i) => [n, C.vueltaRival(ideal(q), h[i], q.ll, true) + ((i * 37 + c.ronda * 13) % 7 - 3) * .09]); t.push(['Tú', x.mejor]); t.sort((a, b) => a[1] - b[1]); const p = t.findIndex(r => r[0] === 'Tú'); c.parrilla = p; J.guardaPartida();
    $('fin-t').textContent = p ? `Sales ${ord(p + 1)}` : '¡Pole!'; $('fin-s').textContent = 'Así queda la parrilla.'; l = t.map(([n, s]) => [n, T(s)]); ok = 'A la carrera'; tras = { ok: () => correCarrera('carrera'), v: () => abre('carr') }; $('fin-v').textContent = 'Taller';
  } else {
    $('fin-t').textContent = x.abandono ? 'Carrera abandonada' : x.pos === 1 ? '¡Has ganado!' : `Has llegado ${ord(x.pos)}`; $('fin-s').textContent = x.abandono ? 'Cuenta como último puesto.' : `Tu mejor vuelta: ${T(x.mejor)}. Récord del circuito: ${T(x.record)}.`;
    if (cfg.modo === 'carrera') { const r = C.anotar(c, x, ideal(C.cita(c))); J.guardaPartida(); $('fin-d').replaceChildren(...[['Puntos', `+${r.puntos}`], ['Premio', eur(r.premio)], ['Patrocinador', r.logrado ? `${r.objetivo}: +${eur(r.extra)}` : `${r.objetivo}: no conseguido`]].flatMap(([a, b]) => [el('dt', a), el('dd', b)])); ok = r.ultima ? 'Final de temporada' : 'Continuar'; tras = { ok: () => abre('carr') }; $('fin-v').hidden = true; }
  }
  $('fin-ok').textContent = ok; $('fin-l').replaceChildren(...l.map(([a, b], i) => { const d = el('li', null, a === 'Tú' ? 'yo' : ''); d.append(el('span', i + 1), el('span', a), el('span', b)); return d; })); J.ver('fin');
}
function finTemporada() {
  const c = J.partida.carrera, f = c.fin; $('camp-t').textContent = f.campeon ? '¡Campeón del mundo!' : f.pos === 1 ? `¡Ganas la ${f.cat}!`.replace('la Campeonato', 'el Campeonato') : `Acabas ${ord(f.pos)}`;
  $('camp-s').textContent = (f.bono ? `Bono de temporada: ${eur(f.bono)}. ` : '') + (f.sube ? `Subes al ${C.CATEGORIAS[c.cat + 1].n}.` : f.campeon ? 'No queda nadie por batir. Puedes volver a defender el título.' : f.pos <= 3 ? 'Buen año. Vuelve a por el título.' : 'Necesitas acabar entre los tres primeros para subir. Repites categoría, con tu moto y tu dinero.');
  $('camp-l').replaceChildren(...filas(f.tabla)); $('camp-ok').textContent = 'Siguiente temporada'; $('camp-ok').onclick = () => { C.siguienteTemporada(c); J.guardaPartida(); pest = 'cita'; abre('carr'); }; J.ver('camp');
}
