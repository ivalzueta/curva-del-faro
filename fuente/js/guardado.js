// Guardado: al momento en este navegador y, si la página lo permite, también en tu cuenta para seguir en otro dispositivo.
const K = 'curva-del-faro', lee = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, pon = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
export const ajustes = lee(K) || {}; let doc = null, cola = null, enviando = false;
export const partida = { carrera: lee(K + '-carrera'), records: lee(K + '-records') || (ajustes.mejor ? { faro: ajustes.mejor } : {}), t: lee(K + '-t') || 0 };
export const guardaAjustes = a => pon(K, a);
export const fantasma = k => lee(K + '-f-' + k), guardaFantasma = (k, v) => pon(K + '-f-' + k, v);
export function guardaPartida() { partida.t = Date.now(); pon(K + '-carrera', partida.carrera); pon(K + '-records', partida.records); pon(K + '-t', partida.t); cola = JSON.stringify(partida); envia(); }
async function envia() { if (!doc || enviando) return; enviando = true; while (cola) { const c = cola; cola = null; try { await doc.set({ datos: c, t: partida.t }); } catch { doc = null; break; } } enviando = false; }
/** Conecta con el guardado de la cuenta. avisa() se llama si había una partida más reciente. */
export async function conecta(avisa) {
  try {
    const c = self.claude; if (!c?.use) return; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
    const d = db.doc(`data/users/${id}/partidas/moto`), s = await d.get(); if (s.metadata?.fromCache && !s.exists) return; doc = d;
    if (s.exists) { const r = s.data(), p = JSON.parse(r.datos); for (const k in p.records) if (!partida.records[k] || p.records[k] < partida.records[k]) partida.records[k] = p.records[k]; if (p.t > partida.t) { partida.carrera = p.carrera; partida.t = p.t; pon(K + '-carrera', partida.carrera); pon(K + '-records', partida.records); pon(K + '-t', partida.t); avisa(); return; } }
    if (partida.t && (!s.exists || s.data().t < partida.t)) { cola = JSON.stringify(partida); envia(); }
  } catch { doc = null; }
}
