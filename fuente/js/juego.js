// Curva del Faro: bucle del juego, física, rivales, cámara, controles y menús.
import * as THREE from 'three';
import { G, MODO, makeTextures, cargarFotos, clamp, lerp, sstep } from './util.js';
import { en, proyecta, wrap, LARGO, N, DS, datos, LINEA, VMAX, META, LIMITE, IDEAL, cargarPista } from './pista.js';
import { circuito } from './circuitos.js';
import { ajustes, guardaAjustes, partida, guardaPartida, fantasma, guardaFantasma, conecta } from './guardado.js';
import * as menus from './menus.js';
import { crearMundo, borrarMundo, REFLEJO } from './mundo.js';
import { crearMoto, posar, detalle } from './moto.js';
import { Imagen, FX, TONOS, DE_SERIE } from './render.js';
import * as son from './sonido.js';

const $ = i => document.getElementById(i), tactil = matchMedia('(pointer:coarse)').matches;
const aj = { nivel: tactil ? 'movil' : 'alto', auto: true, tono: 'ACES', ayuda: true, dif: 1, moto: 0, vueltas: 3, camara: 0, mudo: false, fx: null, pista: 'faro', inv: false, lluvia: false, ...ajustes };
const guardar = () => guardaAjustes(aj);
export const tiempo = t => t == null || !isFinite(t) ? '–' : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

export const MOTOS = [
  { n: 'Gaviota', d: 'Equilibrada', A: '#d7263d', B: '#f4efe4', C: '#f4efe4', vel: 1, ace: 1, agarre: 1 },
  { n: 'Levante', d: 'La más rápida en recta', A: '#0f6f86', B: '#f2b134', C: '#0f6f86', vel: 1.05, ace: .92, agarre: .96 },
  { n: 'Tramontana', d: 'Sale disparada de las curvas', A: '#f2b134', B: '#15171a', C: '#f2b134', vel: .97, ace: 1.18, agarre: 1 },
  { n: 'Siroco', d: 'Pegada al suelo', A: '#23262b', B: '#ef6a2f', C: '#ef6a2f', vel: .98, ace: .98, agarre: 1.1 }];
const RIVALES = [['Aroa', '#1e4fa3', '#f4efe4', '#f4efe4'], ['Dani', '#f4efe4', '#1f8a5b', '#1f8a5b'], ['Lucía', '#6a2c91', '#f2b134', '#6a2c91'], ['Unai', '#1f8a5b', '#15171a', '#f4efe4'], ['Irene', '#ef6a2f', '#1e4fa3', '#1e4fa3'], ['Leo', '#c9ced2', '#d7263d', '#d7263d'], ['Marta', '#e0567f', '#15171a', '#e0567f']];
const DENS = { alto: 1, medio: .7, movil: .4 };
const DET = { alto: 26, medio: 14, movil: 7 };
const DIF = [.80, .885, .965];

let renderer, scene, camera, sol, mundo, img, yo, motos = [], estado = 'menu', pausa = false, tJuego = 0, tCarrera = 0, cuenta = 0, contra = false, ult = 0, chispas, cfg = { modo: 'rapida', vueltas: 3 }, clave = '', espectro = null, graba = null, golpes = 0;
const ent = { giro: 0, gas: 0, freno: 0, turbo: 0 }, tecla = {}, dedo = { id: null, x0: 0, v: 0, freno: 0, turbo: 0, gas: 0 };
const O = {}, V = THREE.Vector3;

// ---------- Arranque ----------
const respira = t => new Promise(r => { $('carga-t').textContent = t[0]; $('carga-b').style.width = t[1] + '%'; setTimeout(r, 30); });
async function iniciar() {
  window.__arrancado = true; $('carga-ayuda').style.display = 'none'; if (!document.documentElement.requestFullscreen) $('b-pan').hidden = true;
  $('lienzo').addEventListener('webglcontextlost', e => { e.preventDefault(); $('carga').classList.remove('fuera'); $('carga-t').textContent = 'El móvil se ha quedado sin memoria gráfica. Recarga la página y elige la calidad Móvil en Gráficos.'; });
  await respira(['Arrancando el motor 3D', 3]);
  try { renderer = new THREE.WebGLRenderer({ canvas: $('lienzo'), antialias: false, powerPreference: 'high-performance', stencil: false }); }
  catch { $('carga-t').textContent = 'Este navegador no tiene WebGL 2 activado, así que el juego no puede arrancar. Prueba con otro navegador.'; return; }
  renderer.info.autoReset = true; renderer.autoClear = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(62, 1, .25, 5200); camera.layers.enable(REFLEJO);
  try { await Promise.race([Promise.all([document.fonts.load('italic 800 40px "Barlow Condensed"'), document.fonts.load('600 20px "Barlow Condensed"')]), new Promise(r => setTimeout(r, 2500))]); } catch { /* fuente de reserva */ }
  await respira(['Descargando texturas', 6]); await cargarFotos(f => { $('carga-b').style.width = 6 + f * 14 + '%'; }); await respira(['Preparando materiales', 22]); makeTextures();
  sol = new THREE.DirectionalLight('#ffffff', 4); sol.castShadow = true; sol.shadow.bias = -.00025; sol.shadow.normalBias = .035; sol.shadow.radius = 2.2; scene.add(sol, sol.target); sol.layers.enableAll();
  hemi = new THREE.HemisphereLight('#a9c4e6', '#6f6048', .18); scene.add(hemi); img = new Imagen(renderer, scene, camera, sol); img.tono = TONOS[aj.tono] || 1; Object.assign(FX, aj.fx || DE_SERIE[aj.nivel]);
  await respira(['Montando las motos', 30]); chispas = particulas();
  yo = nuevo('Tú', MOTOS[aj.moto], 1); motos = [yo, ...RIVALES.map(([n, A, B, C], i) => nuevo(n, { A, B, C }, [7, 12, 21, 33, 46, 58, 93][i]))];
  await cargarCircuito(aj.pista, aj.inv, aj.lluvia); detalle(DET[aj.nivel]); son.silenciar(aj.mudo);
  menus.iniciar({ aj, guardar, partida, guardaPartida, tiempo, MOTOS, empezar, cargarCircuito, verGraf, alternarMudo, ver, cambiaMoto, pantallaCompleta: () => clic['b-pan']() });
  pintarGraficos(); ver('menu'); conecta(() => menus.refresca());
  addEventListener('resize', () => img.tam()); ult = performance.now(); requestAnimationFrame(bucle);
  window.__juego = { cargarCircuito, partida, menus, get cfg() { return cfg; }, get largo() { return LARGO; }, get mundo() { return mundo; }, get yo() { return yo; }, get motos() { return motos; }, img, FX, aj, ent, camera, renderer, empezar, paso, camaraMenu, sol, scene, get estado() { return estado; }, set auto(v) { piloto = v; }, colocar(s, d = 0) { yo.s = s; en(s, d, O); yo.x = O.x; yo.z = O.z; yo.th = Math.atan2(O.tz, O.tx); yo.d = d; } };
}
let hemi;
/** Carga un circuito (y libera el anterior). Muestra la pantalla de carga con su nombre. */
async function cargarCircuito(id, inv = false, lluvia = false) {
  const k = id + (inv ? '-inv' : '') + (lluvia ? '-ll' : ''); if (k === clave) return; const def = circuito(id); $('carga').classList.remove('fuera'); $('carga-n').textContent = def.n; cargando = true;
  await respira(['Trazando la pista', 40]); if (mundo) { borrarMundo(scene, mundo); renderer.renderLists.dispose(); }
  cargarPista(def, inv); clave = k; mapa.l = null; MODO.farolas = !!def.farolas; MODO.noche = !!def.nocturno; G.uSunDir.value.set(...def.sol).normalize(); G.uLluvia.value = lluvia ? 1 : 0; for (const l of G.uLam.value) l.set(0, -999, 0, 0); G.uFoco.value.w = 0;
  await respira(['Levantando el terreno', 52]); mundo = crearMundo(scene, { lluvia }); await respira(['Encendiendo la luz', 80]);
  const [c, i, env] = def.luz; sol.color.set(lluvia && !def.nocturno ? '#dfe6ee' : c); sol.intensity = i * (lluvia ? .22 : 1); hemi.intensity = def.nocturno ? .10 : lluvia ? .35 : .18; hemi.color.set(def.nocturno ? '#5a6a9a' : '#a9c4e6');
  { const pm = new THREE.PMREMGenerator(renderer), e = new THREE.Scene(); e.add(mundo.cielo.clone()); scene.environment?.dispose(); scene.environment = pm.fromScene(e, 0, .1, 10).texture; scene.environmentIntensity = env * (lluvia ? .85 : 1); pm.dispose(); }
  img.usaMundo(mundo, def, lluvia); img.calidad(aj.nivel); mundo.densidad(DENS[aj.nivel]);
  for (const o of [...motos, espectro]) o?.m.raiz.traverse(x => { if (x.material) x.material.needsUpdate = true; });
  parrilla(); await respira(['Últimos ajustes', 90]); camaraMenu(0); luzSigue(); for (const f of mundo.anim) f(tJuego, camera); renderer.setRenderTarget(img.rt); renderer.compile(scene, camera); img.dibujar(); await respira(['Listo', 100]); $('carga').classList.add('fuera'); cargando = false; ult = performance.now();
}
let cargando = false;
const nuevo = (nombre, c, num) => { const m = crearMoto({ ...c, num }); scene.add(m.raiz); return { nombre, m, st: { vel: 1, ace: 1, agarre: 1, freno: 1, turbo: 1, ...c }, s: 0, d: 0, v: 0, lean: 0, th: 0, x: 0, z: 0, prog: 0, turbo: .35, vueltaT: 0, vueltas: [], fin: null, hab: 1, carril: 0, dv: 0 }; };

const cambiaMoto = c => { const v = yo; if (v.st.A === c.A) { v.st = { vel: 1, ace: 1, agarre: 1, freno: 1, turbo: 1, ...c }; return; } scene.remove(v.m.raiz); yo = nuevo('Tú', c, 1); motos[motos.indexOf(v)] = yo; };
function parrilla() {
  const p0 = clamp(cfg.parrilla ?? 5, 0, 7), pos = contra ? [0] : [p0, ...[0, 1, 2, 3, 4, 5, 6, 7].filter(x => x !== p0)];
  motos.forEach((o, i) => {
    o.m.raiz.visible = !contra || i === 0; const p = pos[i] ?? 0, d = p % 2 ? 2.6 : -2.6;
    Object.assign(o, { s: wrap(META - 8.2 - p * 5.5), d, v: 0, lean: 0, prog: -8.2 - p * 5.5, turbo: .35, vueltaT: 0, vueltas: [], fin: null, quema: false, dv: 0, choque: 0, gl: 0 });
    en(o.s, d, O); o.x = O.x; o.z = O.z; o.th = Math.atan2(O.tz, O.tx); o.hab = i ? cfg.hab?.[i - 1] ?? DIF[aj.dif] * (1.035 - i * .0135) : 1; o.carril = ((i * 37) % 7 - 3) * .42;
    posar(o.m, { x: o.x, y: O.y, z: o.z, th: o.th, pe: O.pe, lean: 0, v: 0, t: 0 }, 0);
  });
}
/** c: { modo: rapida | contra | clasif | carrera, pista, inv, lluvia, vueltas, moto, hab, parrilla } */
async function empezar(c) {
  cfg = c; contra = c.modo === 'contra' || c.modo === 'clasif'; son.arrancar(); son.pausar(false); cambiaMoto(c.moto); ver('nada'); await cargarCircuito(c.pista, c.inv, c.lluvia);
  parrilla(); tCarrera = 0; cuenta = 4.2; estado = 'salida'; pausa = false; piloto = false; camI = null; golpes = 0; graba = [];
  if (espectro) { scene.remove(espectro.m.raiz); espectro = null; } const f = c.modo === 'contra' && fantasma(clave); if (f) { espectro = nuevo('Récord', { A: '#9fd8e8', B: '#e8f6fa', C: '#9fd8e8' }, 0); espectro.f = f; const gris = new THREE.MeshStandardMaterial({ color: '#9fd8e8', transparent: true, opacity: .22, depthWrite: false }); espectro.m.raiz.traverse(x => { if (!x.isMesh) return; x.castShadow = false; if (!x.material.clearcoat && !x.material.userData.p) x.material = gris; else { x.material.transparent = true; x.material.opacity = .30; } }); }
  ver('hud'); aviso(''); $('pista').textContent = tactil ? 'Arrastra el pulgar izquierdo para tumbar. La moto acelera sola.' : 'Flechas o WASD para conducir. Espacio para el turbo.'; $('pista').classList.add('on'); setTimeout(() => $('pista').classList.remove('on'), 5200); guardar();
}
function moverEspectro() { const f = espectro.f, t = estado === 'salida' ? 0 : yo.vueltaT * 10, i = Math.floor(t), vis = i + 1 < f.length && !yo.fin; espectro.m.raiz.visible = vis; if (!vis) return; const a = f[i], b = f[i + 1], q = t - i; let ds = b[0] - a[0]; if (ds < -LARGO / 2) ds += LARGO; en(a[0] + ds * q, lerp(a[1], b[1], q), O); posar(espectro.m, { x: O.x, y: O.y, z: O.z, th: Math.atan2(O.tz, O.tx), pe: O.pe, lean: lerp(a[2], b[2], q), v: a[3] }, .016); }

// ---------- Controles ----------
addEventListener('keydown', e => { if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && $('hud').classList.contains('ver')) e.preventDefault(); if (e.repeat) return; tecla[e.code] = 1;
  if (estado === 'menu') return; if (e.code === 'Escape' || e.code === 'KeyP') $('graf').classList.contains('ver') ? verGraf(false) : alternarPausa(); if (e.code === 'KeyC') cambiarCam(); if (e.code === 'KeyM') alternarMudo(); if (e.code === 'KeyG') verGraf(!$('graf').classList.contains('ver')); });
addEventListener('keyup', e => { tecla[e.code] = 0; }); addEventListener('blur', () => { for (const k in tecla) tecla[k] = 0; if (estado === 'carrera' && !pausa && !window.__prueba) alternarPausa(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && estado === 'carrera' && !pausa) alternarPausa(true); });
{ const z = $('tactil'), p = $('pomo'), suelta = e => { if (e.pointerId === dedo.id) { dedo.id = null; dedo.v = 0; p.style.opacity = 0; } };
  z.addEventListener('pointerdown', e => { if (dedo.id !== null) return; dedo.id = e.pointerId; dedo.x0 = e.clientX; p.style.opacity = 1; p.style.left = e.clientX + 'px'; p.style.top = e.clientY + 'px'; p.firstElementChild.style.transform = ''; z.setPointerCapture(e.pointerId); });
  z.addEventListener('pointermove', e => { if (e.pointerId !== dedo.id) return; const d = clamp((e.clientX - dedo.x0) / 62, -1, 1); dedo.v = Math.sign(d) * Math.abs(d) ** 1.25; p.firstElementChild.style.transform = `translateX(${d * 46}px)`; });
  z.addEventListener('pointerup', suelta); z.addEventListener('pointercancel', suelta);
  for (const k of ['freno', 'turbo']) { const b = $('b-' + k); const on = v => e => { e.preventDefault(); dedo[k] = v; b.classList.toggle('on', !!v); }; b.addEventListener('pointerdown', on(1)); for (const q of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(q, on(0)); b.addEventListener('contextmenu', e => e.preventDefault()); } }
let piloto = false;
function leer(dt) {
  let g = ((tecla.ArrowRight || tecla.KeyD) ? 1 : 0) - ((tecla.ArrowLeft || tecla.KeyA) ? 1 : 0), a = (tecla.ArrowUp || tecla.KeyW) ? 1 : 0, f = (tecla.ArrowDown || tecla.KeyS) ? 1 : 0, t = (tecla.Space || tecla.ShiftLeft || tecla.ShiftRight) ? 1 : 0, an = false;
  if (tactil) { g = g || dedo.v; an = !!dedo.v; f = f || dedo.freno; t = t || dedo.turbo; a = a || (f ? 0 : 1); }
  const pad = navigator.getGamepads?.().find?.(p => p && p.connected); if (pad) { const x = pad.axes[0] || 0; if (Math.abs(x) > .12) { g = x; an = true; } a = Math.max(a, pad.buttons[7]?.value || 0); f = Math.max(f, pad.buttons[6]?.value || 0); t = t || pad.buttons[0]?.pressed ? 1 : 0; }
  ent.giro = an ? g : lerp(ent.giro, g, 1 - Math.exp(-dt * (g ? 5 : 9))); ent.gas = a; ent.freno = f; ent.turbo = t;
}

// ---------- Física del jugador ----------
function moverYo(o, dt) {
  const st = o.st, fuera = Math.abs(o.d) > 7.7; en(o.s, 0, O); const thP = Math.atan2(O.tz, O.tx), k = O.k;
  let g = ent.giro, gas = ent.gas, fr = ent.freno; const q = estado === 'salida'; if (q) { gas = fr = 0; g = 0; }
  // turbo: se carga a rebufo y tumbando en las curvas
  o.quema = !q && ent.turbo && o.turbo > .02 && gas; let rebufo = false;
  for (const r of motos) if (r !== o && r.m.raiz.visible) { const ds = r.prog - o.prog; if (ds > 2 && ds < 24 && Math.abs(r.d - o.d) < 1.5 && o.v > 35) rebufo = true; }
  o.rebufo = rebufo; o.turbo = clamp(o.turbo + dt * (o.quema ? -.27 / Math.sqrt(st.turbo) : (.018 + (rebufo ? .2 : 0) + (Math.abs(o.lean) > .55 && o.v > 25 && !fuera ? .085 : 0)) * st.turbo), 0, 1);
  const vm = 79 * st.vel * (o.quema ? 1.17 : 1) * (rebufo ? 1.04 : 1);
  let a = gas ? (13.5 * st.ace * (o.quema ? 1.7 : 1)) * gas * (1 - (o.v / vm) ** 2) : -2.2 - o.v * o.v * .0011; if (o.v > vm) a = Math.max(-9, a); a -= fr * 23 * st.freno * (G.uLluvia.value ? .84 : 1); if (fuera) a -= Math.max(0, o.v - 17) * .62; a -= O.pe * 6;
  o.v = Math.max(0, o.v + a * dt); if (o.v < .4 && !gas) o.v = 0; o.frena = fr > .1;
  const mx = 1.0 * sstep(0, 14, o.v), ayu = aj.ayuda && Math.abs(o.d) < 9.4 ? .58 : 0, C = 9.8 * 1.5 * st.agarre * (fuera ? .72 : 1) * (G.uLluvia.value ? .83 : 1);
  o.gl = lerp(o.gl || 0, g * mx, 1 - Math.exp(-dt * 7)); let lat = Math.tan(o.gl) * C;
  let rel = Math.atan2(Math.sin(o.th - thP), Math.cos(o.th - thP));
  o.th += (lat / Math.max(o.v, 10) + k * o.v * ayu - (ayu ? rel * (1 - Math.min(1, Math.abs(g) * 1.6)) * 1.5 * sstep(4, 20, o.v) : 0)) * dt;
  const vis = Math.atan((lat + k * o.v * o.v * ayu) / (9.8 * 1.62)); o.lean = lerp(o.lean, clamp(vis, -1.02, 1.02), 1 - Math.exp(-dt * 9));
  o.x += Math.cos(o.th) * o.v * dt; o.z += Math.sin(o.th) * o.v * dt;
  const s0 = o.s; proyecta(o.x, o.z, o.s, o); let ds = o.s - s0; if (ds > LARGO / 2) ds -= LARGO; if (ds < -LARGO / 2) ds += LARGO; o.prog += ds;
  en(o.s, 0, O); const th2 = Math.atan2(O.tz, O.tx); rel = Math.atan2(Math.sin(o.th - th2), Math.cos(o.th - th2)); if (Math.abs(rel) > 1.05) { rel = Math.sign(rel) * 1.05; o.th = th2 + rel; }
  if (Math.abs(o.d) > LIMITE) { // roce con la barrera
    const l = Math.sign(o.d), im = Math.max(0, Math.sin(rel) * l) * o.v; o.d = l * LIMITE; en(o.s, o.d, O); o.x = O.x; o.z = O.z;
    if (rel * l > 0) o.th = th2 - l * Math.min(.05, Math.abs(rel) * .3); o.v *= Math.max(.45, 1 - im * .028) * (1 - dt * .55);
    if (im > 1.2) { if (im > 3 && tJuego - (o.tg || -9) > 1.2) { golpes++; o.tg = tJuego; } son.golpe(im * .07); o.choque = Math.min(1, im * .07); } if (o.v > 12) for (let i = 0; i < 4; i++) chispas.lanza(O.x + O.tx * (Math.random() - .5), O.y + .5 + Math.random() * .3, O.z + O.tz * (Math.random() - .5) - 0, O.tx * o.v * .6 + (Math.random() - .5) * 5, Math.random() * 4, O.tz * o.v * .6 + (Math.random() - .5) * 5, 0);
  }
  if (fuera && o.v > 9 && Math.random() < dt * 60) { en(o.s, o.d, O); chispas.lanza(O.x - O.tx * .8, O.y + .1, O.z - O.tz * .8, O.tx * o.v * .3 + (Math.random() - .5) * 2, 1.2 + Math.random() * 1.6, O.tz * o.v * .3 + (Math.random() - .5) * 2, 1); }
  o.fuera = fuera; o.choque = Math.max(0, (o.choque || 0) - dt * 2.4);
}
// ---------- Rivales ----------
function moverIA(o, dt) {
  const i = Math.floor(wrap(o.s + o.v * .12) / DS) % N, obj = VMAX[i]; let h = (o === yo ? .93 : o.hab) * (G.uLluvia.value ? .915 : 1);
  if (o !== yo && !yo.fin) h *= 1 + clamp((yo.prog - o.prog) / 900, -.045, .05);
  const vt = estado === 'salida' ? 0 : o.fin ? Math.min(38, obj * .8) : obj * h * (obj > 74 ? .98 : 1);
  o.v += clamp((vt - o.v) * 3, -20, 12.6 * (1 - (o.v / 88) ** 2)) * dt; o.v = Math.max(0, o.v); o.frena = vt < o.v - 2.2;
  let td = LINEA[i] + o.carril; const arr = sstep(-10, 160, o.prog); td = lerp(o.d, td, arr);
  for (const r of motos) if (r !== o && r.m.raiz.visible) { const ds = r.prog - o.prog; if (ds > -1.2 && ds < 13 && Math.abs(r.d - o.d) < 1.7 && r.v < o.v + 3) { const l = o.d - r.d >= 0 ? 1 : -1; td = r.d + (Math.abs(r.d + l * 2.1) > 6.2 ? -l : l) * 2.1; if (ds > 0 && ds < 3.2 && Math.abs(r.d - o.d) < .9) o.v = Math.min(o.v, r.v + .5); break; } }
  o.dv = lerp(o.dv, clamp((clamp(td, -6.2, 6.2) - o.d) * 1.6, -5.5, 5.5) * sstep(0, 25, o.v), 1 - Math.exp(-dt * 4)); o.d += o.dv * dt;
  en(o.s, 0, O); const fac = 1 / (1 - clamp(o.d * O.k, -.5, .5)), ds = o.v * dt * fac; o.s = wrap(o.s + ds); o.prog += ds;
  en(o.s, o.d, O); o.x = O.x; o.z = O.z; o.th = Math.atan2(O.tz, O.tx) + Math.atan2(o.dv, Math.max(o.v, 8)); o.lean = lerp(o.lean, clamp(Math.atan(O.k * o.v * o.v / 15) + o.dv * .035, -.98, .98), 1 - Math.exp(-dt * 7)); o.quema = !o.fin && o.hab > .9 && VMAX[i] > 72 && o.v > 60 && (tCarrera + o.hab * 90) % 14 < 2;
}
function choques() {
  for (let i = 0; i < motos.length; i++) for (let j = i + 1; j < motos.length; j++) { const a = motos[i], b = motos[j]; if (!a.m.raiz.visible || !b.m.raiz.visible) continue; const ds = a.prog - b.prog, dd = a.d - b.d; if (Math.abs(ds) > 1.9 || Math.abs(dd) > .78) continue;
    const e = (.78 - Math.abs(dd)) * .5 * (dd >= 0 ? 1 : -1); for (const [o, q] of [[a, e], [b, -e]]) { o.d = clamp(o.d + q, -LIMITE, LIMITE); if (o === yo) { en(o.s, o.d, O); o.x = O.x; o.z = O.z; } }
    const tras = ds < 0 ? a : b, del = ds < 0 ? b : a; if (tras.v > del.v) { const m = (tras.v - del.v) * .5; if ((a === yo || b === yo) && m > 1) son.golpe(m * .12); tras.v -= m * 1.05; del.v += m * .8; } }
}
// ---------- Partículas ----------
function particulas() {
  const n = 260, p = new Float32Array(n * 3), q = new Float32Array(n * 2), v = new Float32Array(n * 3), g = new THREE.BufferGeometry(); let k = 0;
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('q', new THREE.BufferAttribute(q, 2)); const u = { uH: { value: 800 } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute vec2 q;varying vec2 w;uniform float uH;void main(){w=q;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=q.x<=0.?0.:uH*(q.y<.5?.035:.35+(1.-q.x)*1.3)/-p.z;}', fragmentShader: 'varying vec2 w;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=w.y<.5?vec4(vec3(9.,4.6,1.4)*(.4+w.x),1.-d*d):vec4(.52,.43,.32,(1.-d)*.42*w.x);}' })); m.frustumCulled = false; m.renderOrder = 8; m.layers.set(REFLEJO); scene.add(m);
  return { lanza(x, y, z, a, b, c, t) { p.set([x, y, z], k * 3); v.set([a, b, c], k * 3); q[k * 2] = 1; q[k * 2 + 1] = t; k = (k + 1) % n; },
    paso(dt) { u.uH.value = img.H; for (let i = 0; i < n; i++) if (q[i * 2] > 0) { const t = q[i * 2 + 1]; q[i * 2] -= dt * (t ? 1.3 : 2.2); v[i * 3 + 1] -= dt * (t ? .6 : 13); for (let j = 0; j < 3; j++) { p[i * 3 + j] += v[i * 3 + j] * dt; if (t) v[i * 3 + j] *= 1 - dt * 2; } } g.attributes.position.needsUpdate = g.attributes.q.needsUpdate = true; } };
}
// ---------- Cámara ----------
let camI = null; const cambiarCam = () => { aj.camara = (aj.camara + 1) % 3; camI = null; aviso(['Cámara trasera', 'Cámara cercana', 'Cámara en el carenado'][aj.camara], 1.2); };
function camara(dt) {
  const o = yo, c = aj.camara; en(o.s, o.d, O); const vf = sstep(20, 90, o.v), y = O.y;
  if (!camI) camI = { th: o.th, roll: 0, y, fov: 60, dist: 0 };
  camI.th += Math.atan2(Math.sin(o.th - camI.th), Math.cos(o.th - camI.th)) * (1 - Math.exp(-dt * (c === 2 ? 30 : 7.5))); camI.y = lerp(camI.y, y, 1 - Math.exp(-dt * 14)); camI.roll = lerp(camI.roll, o.lean * (c === 2 ? .62 : .2), 1 - Math.exp(-dt * 6)); camI.fov = lerp(camI.fov, [58, 62, 74][c] + vf * 17 + (o.quema ? 7 : 0), 1 - Math.exp(-dt * 4));
  const F = new V(Math.cos(camI.th), 0, Math.sin(camI.th)), t = tJuego, tem = (o.choque || 0) * .16 + (o.fuera ? .035 * sstep(8, 30, o.v) : 0) + vf * .006, ty = Math.sin(t * 61) * tem, tx = Math.sin(t * 47 + 1) * tem;
  if (c === 2) { const R = new V(-F.z, 0, F.x), i = Math.sin(o.lean); camera.position.set(o.x, camI.y + 1.42 - Math.abs(i) * .35, o.z).addScaledVector(F, .22).addScaledVector(R, i * .85); camera.position.y += ty; camera.lookAt(camera.position.x + F.x * 20, camera.position.y - .9 + O.pe * 20, camera.position.z + F.z * 20); }
  else { const d = [5.1, 3.5][c] + vf * .7, h = [2.2, 1.5][c]; camera.position.set(o.x - F.x * d + tx, camI.y + h + ty - O.pe * d * .7, o.z - F.z * d); camera.position.y = Math.max(camera.position.y, y + .8 - Math.abs(O.pe) * d); camera.lookAt(o.x + F.x * 7, camI.y + [.9, .95][c] + O.pe * 7, o.z + F.z * 7); }
  camera.rotateZ(-camI.roll); camera.fov = camera.aspect < 1 ? camI.fov * 1.18 : camI.fov; camera.updateProjectionMatrix();
}
function camaraMenu(t) { // plano de presentación
  const o = yo; en(o.s, o.d, O); const a = Math.atan2(O.tz, O.tx) + 2.62 + Math.sin(t * .16) * .3, r = camera.aspect < 1 ? 5.4 : 3.9, l = camera.aspect < 1 ? 0 : 1; camera.fov = 40; camera.updateProjectionMatrix();
  camera.position.set(o.x + Math.cos(a) * r, O.y + 1.05 + Math.sin(t * .21) * .18, o.z + Math.sin(a) * r); camera.lookAt(o.x, O.y + .72, o.z); camera.updateMatrixWorld(); camera.translateX(-1.15 * l); if (!l) camera.translateY(-.95);
}
function luzSigue() {
  const a = img.q.area, f = new V(); if (estado === 'menu') f.set(yo.x, O.y, yo.z); else { f.set(0, 0, -1).applyQuaternion(camera.quaternion); f.y = 0; f.normalize().multiplyScalar(a * .72).add(camera.position); f.y = camI?.y ?? 5; }
  const L = G.uSunDir.value, r = new V(0, 1, 0).cross(L).normalize(), u = L.clone().cross(r), p = 2 * a / img.q.sombra, A = f.dot(r), B = f.dot(u); f.addScaledVector(r, Math.round(A / p) * p - A).addScaledVector(u, Math.round(B / p) * p - B);
  sol.target.position.copy(f); sol.position.copy(f).addScaledVector(L, 200); sol.updateMatrixWorld(); sol.target.updateMatrixWorld();
}
// ---------- Paso de simulación ----------
function paso(dt) {
  tJuego += dt; G.uTime.value = tJuego;
  if (estado === 'menu') { camaraMenu(tJuego); for (const f of mundo.anim) f(tJuego, camera); luzSigue(); return; }
  leer(dt); if (estado === 'salida') { const a = Math.ceil(cuenta); cuenta -= dt; const n = clamp(Math.floor((4.2 - cuenta) / .66), 0, 5); mundo.semaforo.forEach((m, i) => m.color.setRGB(i < n ? 9 : .12, i < n ? .5 : .01, i < n ? .3 : .01)); if (n !== mundo.nS && n) son.pip(440); mundo.nS = n; if (cuenta <= 0) { estado = 'carrera'; mundo.semaforo.forEach(m => m.color.setRGB(.3, 7, 1.4)); son.pip(880, .4); aviso('¡Ya!', 1); } }
  else if (estado === 'carrera') tCarrera += dt;
  const sub = Math.max(1, Math.ceil(dt / .017)); for (let q = 0; q < sub; q++) { const h = dt / sub; for (const o of motos) { if (!o.m.raiz.visible) continue; o === yo && !yo.fin && !piloto ? moverYo(o, h) : moverIA(o, h); } choques(); }
  for (const o of motos) { if (!o.m.raiz.visible) continue; vuelta(o, dt); en(o.s, 0, O); const al = Math.max(0, Math.abs(o.d) - 7) * -.045; posar(o.m, { x: o.x, y: O.y + al, z: o.z, th: o.th, pe: O.pe + (o === yo ? clamp((ent.gas ? .02 : 0) - (o.frena ? .035 : 0), -.05, .05) : 0), lean: o.lean, v: o.v, frena: o.frena, turbo: o.quema, brinco: o.fuera ? Math.random() * .03 * sstep(5, 30, o.v) : 0 }, dt); }
  if (espectro) moverEspectro(); chispas.paso(dt); camara(dt); if (MODO.noche) { G.uFoco.value.set(yo.x + Math.cos(yo.th) * .9, O.y, yo.z + Math.sin(yo.th) * .9, 11); en(yo.s, yo.d, O); G.uFoco.value.y = O.y + .8; G.uFocoD.value.set(Math.cos(yo.th), -.10 + O.pe, Math.sin(yo.th)).normalize(); } mundo.lluviaVel?.set(Math.cos(yo.th) * yo.v, 0, Math.sin(yo.th) * yo.v); for (const f of mundo.anim) f(tJuego, camera); luzSigue(); hud(dt);
  const mar = marcha(yo.v); let rv = null; for (const r of motos) if (r !== yo && r.m.raiz.visible) { const d = Math.hypot(r.x - yo.x, r.z - yo.z); if (!rv || d < rv.d) rv = { d, rpm: marcha(r.v)[1] }; }
  son.actualizar({ rpm: estado === 'salida' ? .12 + ent.gas * .55 : mar[1], gas: ent.gas, v: yo.v, goma: sstep(.72, 1, Math.abs(yo.lean)) * sstep(15, 30, yo.v) + (yo.frena && yo.v > 20 ? .7 : 0), tierra: yo.fuera ? sstep(4, 30, yo.v) : 0, turbo: yo.quema, riv: rv });
}
const MAR = [0, 17, 30, 43, 56, 69, 99]; const marcha = v => { let g = 1; while (g < 6 && v > MAR[g]) g++; return [g, clamp((v - MAR[g - 1] * .62) / (MAR[g] - MAR[g - 1] * .62), .08, 1)]; };
function vuelta(o, dt) {
  if (estado !== 'carrera' || o.fin) return; o.vueltaT += dt; const n = Math.floor(o.prog / LARGO);
  if (n > o.vueltas.length) { o.vueltas.push(o.vueltaT); if (o === yo) { const t = o.vueltaT, m = partida.records[clave], r = m == null || t < m; if (r && !piloto) { partida.records[clave] = t; guardaPartida(); if (graba) guardaFantasma(clave, graba); } graba = []; son.pip(r ? 990 : 660, .25); aviso(r ? `Récord: ${tiempo(t)}` : `Vuelta: ${tiempo(t)}`, 2.4); } o.vueltaT = 0; }
  if (o === yo && graba && o.vueltaT * 10 >= graba.length) graba.push([+o.s.toFixed(1), +o.d.toFixed(2), +o.lean.toFixed(2), Math.round(o.v)]);
  if (o.vueltas.length >= cfg.vueltas) { o.fin = tCarrera; if (o === yo) terminar(); }
}
const orden = () => motos.filter(o => o.m.raiz.visible).sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.prog - a.prog);
function terminar() { setTimeout(() => { if (estado !== 'carrera' || !yo.fin) return; estado = 'fin'; son.callar(); const l = orden();
  menus.resultado(cfg, { orden: l.map(o => o.nombre), pos: l.indexOf(yo) + 1, mejor: Math.min(...yo.vueltas), golpes, total: yo.fin, vueltas: yo.vueltas, filas: l.map(o => [o.nombre, o.fin ? tiempo(o.fin) : `a ${Math.round(Math.max(0, LARGO * cfg.vueltas - o.prog))} m`]), record: partida.records[clave], ideal: IDEAL }); }, 2600); }

// ---------- Marcador ----------
let avT = 0; function aviso(t, d = 2) { $('aviso').textContent = t; $('aviso').classList.toggle('on', !!t); avT = d; }
const mapa = { l: null }; let hudT = 0;
function hud(dt) {
  if (avT > 0 && (avT -= dt) <= 0) aviso(''); hudT += dt; if (hudT < .05) return; hudT = 0;
  $('vel').textContent = Math.round(yo.v * 3.6); $('mar').textContent = estado === 'salida' ? 'N' : marcha(yo.v)[0]; $('rpm').style.transform = `scaleX(${marcha(yo.v)[1]})`; $('tur').style.transform = `scaleX(${yo.turbo})`; $('b-turbo').style.setProperty('--t', yo.turbo); $('reb').classList.toggle('on', !!yo.rebufo);
  $('pos').textContent = contra ? '' : orden().indexOf(yo) + 1; $('pos-c').style.display = contra ? 'none' : ''; $('vta').textContent = `Vuelta ${clamp(Math.floor(yo.prog / LARGO) + 1, 1, cfg.vueltas)} de ${cfg.vueltas}`; $('tie').textContent = tiempo(tCarrera); $('mej').textContent = `Récord ${tiempo(partida.records[clave])}`;
  const c = $('mapa'), x = c.getContext('2d'); if (!mapa.l) { const b = [1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < N; i++) { b[0] = Math.min(b[0], datos.X[i]); b[1] = Math.max(b[1], datos.X[i]); b[2] = Math.min(b[2], datos.Z[i]); b[3] = Math.max(b[3], datos.Z[i]); } mapa.k = Math.min((c.width - 30) / (b[1] - b[0]), (c.height - 30) / (b[3] - b[2])); mapa.o = [15 - b[0] * mapa.k, c.height - 15 - b[3] * mapa.k]; mapa.l = new Path2D(); for (let i = 0; i < N; i += 4) mapa.l.lineTo(datos.X[i] * mapa.k + mapa.o[0], datos.Z[i] * mapa.k + mapa.o[1]); mapa.l.closePath(); }
  const P = (a, b) => [a * mapa.k + mapa.o[0], b * mapa.k + mapa.o[1]]; x.clearRect(0, 0, c.width, c.height); x.lineJoin = 'round';
  x.strokeStyle = 'rgba(9,32,38,.75)'; x.lineWidth = 11; x.stroke(mapa.l); x.strokeStyle = '#f4efe4'; x.lineWidth = 5; x.stroke(mapa.l);
  for (const o of [...motos].reverse()) if (o.m.raiz.visible) { x.fillStyle = o === yo ? '#d7263d' : o.st.A; x.strokeStyle = o === yo ? '#fff' : '#0a2026'; x.lineWidth = o === yo ? 3 : 2; x.beginPath(); x.arc(...P(o.x, o.z), o === yo ? 9 : 6, 0, 7); x.fill(); x.stroke(); }
}
// ---------- Bucle, FPS y ajuste automático ----------
let fps = 60, malos = 0, buenos = 0, fT = 0;
function bucle(t) {
  requestAnimationFrame(bucle); const bru = t - ult; ult = t; const dt = clamp(bru / 1000, 0, .05); if (window.__prueba || midiendo || cargando) return;
  fps = lerp(fps, 1000 / Math.max(1, bru), .06); if ((fT += dt) > .4) { fT = 0; $('fps').textContent = `${Math.round(fps)} FPS`; }
  if (!pausa) paso(dt); else if (estado !== 'menu') { tJuego += dt * .0001; }
  img.dibujar(estado === 'menu' || pausa ? 0 : sstep(45, 92, yo.v) * (yo.quema ? 1.5 : .8));
  if (aj.auto && !document.hidden && bru < 1200) { malos = fps < 46 ? malos + dt : 0; buenos = fps > 57 ? buenos + dt : 0;
    if (malos > 1.6) { malos = 0; if (img.escala > .62) { img.escala *= .84; img.tam(); } else if (aj.nivel !== 'movil') { nivel(aj.nivel === 'alto' ? 'medio' : 'movil', true); } fps = 55; }
    if (buenos > 12 && img.escala < 1) { buenos = 0; img.escala = Math.min(1, img.escala * 1.1); img.tam(); } }
}
// ---------- Menús ----------
function ver(q) { for (const i of ['menu', 'sel', 'carr', 'hud', 'fin', 'camp', 'pausa']) $(i).classList.toggle('ver', i === q || (q === 'pausa' && i === 'hud')); if (['menu', 'sel', 'carr', 'camp'].includes(q)) { if (estado !== 'menu') { estado = 'menu'; contra = false; if (espectro) { scene.remove(espectro.m.raiz); espectro = null; } cfg = { ...cfg, parrilla: 5 }; parrilla(); motos.forEach((o, i) => { if (i) o.m.raiz.visible = i < 6; }); son.callar(); } if (q === 'menu') menus.refresca(); } }
function alternarPausa(v = !pausa) { if (estado !== 'carrera' && estado !== 'salida') return; pausa = v; son.pausar(v); ver(v ? 'pausa' : 'hud'); if (v) $('b-men').textContent = cfg.modo === 'carrera' ? 'Abandonar' : 'Salir'; }
function alternarMudo() { aj.mudo = !aj.mudo; son.silenciar(aj.mudo); guardar(); for (const i of ['b-son', 'b-son2']) $(i).textContent = aj.mudo ? 'Activar sonido' : 'Silenciar'; }
let antesP = false; function verGraf(v) { $('graf').classList.toggle('ver', v); if (v) for (const i of ['b-son', 'b-son2']) $(i).textContent = aj.mudo ? 'Activar sonido' : 'Silenciar'; if (estado === 'carrera' || estado === 'salida') { if (v) { antesP = pausa; pausa = true; son.pausar(true); $('pausa').classList.remove('ver'); } else { pausa = antesP; son.pausar(pausa); if (pausa) $('pausa').classList.add('ver'); } } }
export function grupo(id, ops, sel, fn) { $(id).replaceChildren(...ops.map(([v, t]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', v === sel); b.onclick = () => { fn(v); for (const x of $(id).children) x.setAttribute('aria-pressed', x === b); guardar(); }; return b; })); }
const DESC = { noise: ['Procedural noise', 'Variación de color y grano en suelo, asfalto y muros'], normal: ['Normal mapping', 'Relieve en roca, piedra, asfalto y agua'], rough: ['Roughness map', 'Separa metal, goma, pintura y charcos'], shadows: ['Soft directional shadows', 'Sombras del sol con borde suave'], sss: ['Subsurface scattering', 'Hojas y banderas a contraluz'], ao: ['Ambient occlusion', 'Contacto y rincones más oscuros'], reflect: ['Planar reflection', 'El mar refleja costa y puente'], caustics: ['Water caustics', 'Redes de luz en el fondo de la cala'], rim: ['Fresnel rim light', 'Filo de luz en motos y pilotos'], fog: ['Volumetric fog', 'Niebla en el valle; apagada, bruma simple'], bloom: ['Emissive bloom', 'Lámparas, pilotos, turbo y chispas'], tone: ['Tone mapping', 'Exposición y contraste finales'] };
function nivel(n, solo) { aj.nivel = n; aj.fx = null; Object.assign(FX, DE_SERIE[n]); img.escala = 1; img.calidad(n); mundo.densidad(DENS[n]); detalle(DET[n]); guardar(); pintarGraficos(); }
function pintarGraficos() {
  grupo('g-niv', [['alto', 'Alto'], ['medio', 'Medio'], ['movil', 'Móvil']], aj.nivel, v => nivel(v)); grupo('g-ton', Object.keys(TONOS).map(k => [k, k]), aj.tono, v => { aj.tono = v; img.tono = TONOS[v]; }); grupo('g-aut', [[true, 'Sí'], [false, 'No']], aj.auto, v => { aj.auto = v; if (!v) { img.escala = 1; img.tam(); } });
  $('fx').replaceChildren(...Object.entries(DESC).map(([k, [n, d]]) => { const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span'), b = document.createElement('b'), e = document.createElement('small'), c = document.createElement('i'); i.type = 'checkbox'; i.id = 'fx-' + k; i.checked = !!FX[k]; i.onchange = () => { FX[k] = +i.checked; aj.fx = { ...FX }; guardar(); }; b.textContent = n; e.textContent = d; c.id = 'c-' + k; s.append(b, e); l.append(i, s, c); return l; }));
}
let midiendo = false;
async function medirTodo() {
  if (midiendo) return; midiendo = true; const g = { ...FX }, b = $('b-med'), sp = () => new Promise(r => setTimeout(r, 20)); b.disabled = true;
  try { for (const k in FX) FX[k] = 1; img.medir(3); await sp(); const med = async () => { const l = []; for (let i = 0; i < 3; i++) { l.push(img.medir(5)); await sp(); } return l.sort((x, y) => x - y)[1]; }; const T = await med(); $('med-r').textContent = `Todo encendido: ${T.toFixed(1)} ms por imagen (hasta ${Math.round(1000 / T)} FPS).`; let i = 0; for (const k of Object.keys(DESC)) { b.textContent = `Midiendo ${++i} de 12`; FX[k] = 0; const t = await med(); FX[k] = 1; const d = T - t; $('c-' + k).textContent = d > .05 ? `${d.toFixed(1)} ms` : 'casi 0'; } }
  finally { Object.assign(FX, g); midiendo = false; b.disabled = false; b.textContent = 'Medir coste otra vez'; ult = performance.now(); }
}
const clic = { 'b-gra2': () => verGraf(true), 'b-cer': () => verGraf(false), 'b-pau': () => alternarPausa(), 'b-cam': cambiarCam, 'b-seg': () => alternarPausa(false), 'b-rei': () => empezar(cfg), 'b-men': () => { pausa = false; son.pausar(false); if (cfg.modo === 'carrera') { const l = orden().filter(o => o !== yo); estado = 'fin'; son.callar(); menus.resultado(cfg, { abandono: true, orden: [...l.map(o => o.nombre), 'Tú'], pos: 8, mejor: Infinity, golpes: 99, filas: [...l.map(o => [o.nombre, '']), ['Tú', 'Abandono']], vueltas: [], ideal: IDEAL }); } else if (cfg.modo === 'clasif') menus.abre('carr'); else ver('menu'); }, 'b-son': alternarMudo, 'b-son2': alternarMudo, 'b-med': medirTodo, 'b-pan': () => { const d = document; (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen())?.catch?.(() => {}); } };
for (const k in clic) $(k).addEventListener('click', e => { e.currentTarget.blur(); clic[k](); });
iniciar().catch(e => { console.error(e); $('carga-t').textContent = 'No se ha podido cargar el juego. Recarga la página para intentarlo otra vez.'; });
