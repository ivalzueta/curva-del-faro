// Sonido generado con WebAudio: motor, viento, goma, golpes y señales.
let c, m, n = {}; export let mudo = false;
export function arrancar() {
  if (c) { c.resume?.(); return; }
  try {
    c = new (window.AudioContext || window.webkitAudioContext)(); m = c.createGain(); m.gain.value = mudo ? 0 : .5; m.connect(c.destination);
    const g = v => { const x = c.createGain(); x.gain.value = v; return x; }, f = (t, q) => { const x = c.createBiquadFilter(); x.type = t; x.frequency.value = q; return x; };
    const motor = () => { const s = g(0), lp = f('lowpass', 900), o = [['sawtooth', 1, .5], ['square', .5, .35], ['sawtooth', 1.505, .22], ['triangle', 2.01, .3]].map(([t, k, v]) => { const q = c.createOscillator(), a = g(v); q.type = t; q.connect(a).connect(lp); q.start(); return [q, k]; }); lp.connect(s).connect(m); return { s, lp, o }; };
    n.yo = motor(); n.riv = motor();
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ruido = (t, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const x = f(t, q), a = g(0); s.connect(x).connect(a).connect(m); s.start(); return { x, a }; };
    n.viento = ruido('bandpass', 700); n.goma = ruido('bandpass', 2100); n.tierra = ruido('lowpass', 380); n.fuego = ruido('lowpass', 1100); n.golpe = ruido('lowpass', 900);
  } catch { c = null; }
}
export function silenciar(v) { mudo = v; if (m) m.gain.setTargetAtTime(v ? 0 : .5, c.currentTime, .03); }
export function pausar(v) { if (c) v ? c.suspend() : c.resume(); }
const a = (p, v, k = .05) => p.setTargetAtTime(v, c.currentTime, k);
function motor(x, rpm, vol, gas) { const f = 48 + rpm * 205; x.o.forEach(([o, k]) => a(o.frequency, f * k, .025)); a(x.lp.frequency, 380 + rpm * 1900 + gas * 1300); a(x.s.gain, vol); }
export function actualizar({ rpm, gas, v, goma, tierra, turbo, riv }) {
  if (!c) return; motor(n.yo, rpm, .10 + gas * .07, gas); a(n.viento.a.gain, Math.min(.24, (v / 80) ** 2 * .24)); a(n.viento.x.frequency, 400 + v * 14);
  a(n.goma.a.gain, goma * .1); a(n.tierra.a.gain, tierra * .6); a(n.fuego.a.gain, turbo ? .28 : 0);
  if (riv) motor(n.riv, riv.rpm, .13 / (1 + riv.d * riv.d * .012), .7); else a(n.riv.s.gain, 0);
}
export function callar() { if (c) for (const k of ['viento', 'goma', 'tierra', 'fuego']) a(n[k].a.gain, 0); if (c) { a(n.yo.s.gain, 0); a(n.riv.s.gain, 0); } }
export function golpe(f) { if (!c) return; const g = n.golpe.a.gain; g.cancelScheduledValues(c.currentTime); g.setValueAtTime(Math.min(.9, f), c.currentTime); g.setTargetAtTime(0, c.currentTime, .09); }
export function pip(f, d = .16, v = .16) { if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.value = v; g.gain.setTargetAtTime(0, c.currentTime + d * .6, d * .25); o.connect(g).connect(m); o.start(); o.stop(c.currentTime + d * 2); }
