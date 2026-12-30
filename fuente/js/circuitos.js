// Los seis circuitos: trazado [x, z, altura], tramos especiales, paisaje, luz y clima.
import { sstep, lerp, noise, fbm } from './util.js';
const ge = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2));
const sierra = (x, z) => 1 - Math.abs(fbm(x * .0042 + 9, z * .0042 + 4, 5) * 2 - 1);
const lejos = (x, z) => sstep(430, 1100, Math.max(Math.abs(x) * .95, Math.abs(z)));
const orilla = (dc, playa = .13) => dc < 0 ? Math.max(-26, dc * playa - .6) : 3.2 * sstep(0, 30, dc) - .6 * (1 - sstep(0, 12, dc));

export const CIRCUITOS = [
  { id: 'faro', n: 'Curva del Faro', d: 'Costa mediterránea al sol de la tarde. Rápido, con un puente y una galería.', bioma: 'costa', lado: 1,
    P: [[-190, 292, 5], [-90, 299, 5], [20, 301, 5], [130, 296, 5.5], [235, 280, 7], [325, 235, 9.5], [385, 160, 13], [392, 70, 19], [330, 0, 26], [318, -80, 32], [335, -165, 38], [275, -245, 43], [165, -255, 45], [85, -205, 42], [40, -120, 37], [-20, -75, 33.5], [-90, -110, 34.5], [-140, -195, 38], [-230, -245, 40], [-330, -215, 35], [-378, -125, 29], [-350, -35, 23.5], [-275, 0, 19.5], [-255, 70, 15], [-310, 130, 11], [-352, 205, 7.5], [-295, 275, 5.4]],
    meta: [-40, 300], puentes: [[[215, 285], [350, 212]]], galeria: [[322, -20], [334, -165]], pueblo: [[-215, 288], [150, 294]],
    natural(x, z) {
      const dc = 329 + 16 * Math.sin(x * .013 + 1) + 14 * (noise(x * .03 + 50, 3) - .5) - z; let h = orilla(dc) + 38 * sstep(30, 520, dc);
      const m = sstep(60, 420, dc), r = sierra(x, z); h += m * (r * r * 70 - 26) + (fbm(x * .02, z * .02, 4) - .5) * 14 * sstep(10, 160, dc);
      h += sstep(430, 1100, Math.max(Math.abs(x) * .95, -z)) * 210 * (.45 + r * .7) * sstep(-40, 200, dc) + 23 * Math.exp(-((x - 95) ** 2 + (z - 405) ** 2) / 1100);
      h = lerp(h, 13, sstep(.12, .75, ge(x, z, 440, -85, 85, 105))); return lerp(h, -4.2, sstep(.28, .72, Math.exp(1.25 * Math.log(ge(x, z, 292, 275, 58, 78))))); },
    sol: [.62, .3585, .67], cielo: { tex: 'cielo', u: .5996, k: .92, el: 21.4 }, luz: ['#ffe6c4', 4.6, .8], niebla: { base: [.0006, .00013], v1: [405, -85, 125, 135, 22, .075, .0105], v2: [-290, 70, 90, 120, 13, .12, .0055], sol: [.8, .7, .56], amb: [.223, .291, .384] }, faro: [95, 405], veleros: 1,
    arboles: { pino: 500, encina: 260, cipres: 130 }, matas: 3000, hierba: 1 },

  { id: 'valdeoro', n: 'Autódromo de Valdeoro', d: 'Circuito permanente entre prados. Curvas enlazadas, gradas y mucha escapatoria.', bioma: 'prado', lado: 1,
    P: [[-260, 250, 7], [-120, 262, 7], [40, 262, 7], [200, 255, 7.5], [300, 225, 9], [335, 150, 11], [275, 92, 12], [185, 100, 11], [112, 55, 9], [130, -25, 9], [225, -65, 11], [325, -95, 14], [350, -180, 17], [270, -250, 19], [150, -240, 18], [60, -180, 15], [-10, -110, 12], [-100, -130, 12], [-190, -210, 14], [-300, -210, 15], [-355, -120, 14], [-290, -40, 12], [-180, -15, 10], [-125, 55, 9], [-190, 122, 8.5], [-310, 125, 8], [-385, 180, 7.5], [-345, 243, 7]],
    meta: [-20, 262], puentes: [], galeria: null, pueblo: null, gradas: [[-20, 262, 1], [320, 190, 1], [120, 10, -1], [310, -225, 1], [-340, -160, 1]], boxes: 1,
    natural(x, z) { const r = sierra(x, z); let h = 9 + (fbm(x * .008 + 3, z * .008, 4) - .5) * 26 + lejos(x, z) * 95 * (.3 + r); return lerp(h, -4, sstep(.3, .75, ge(x, z, 0, 60, 95, 62))) ; },
    sol: [-.45, .82, .5], cielo: { tex: 'cielo', u: .5996, k: .95, el: 21.4 }, luz: ['#fff4e2', 4.7, .85], niebla: { base: [.0004, .00012], v1: [0, 60, 150, 100, 7, .15, .0016], v2: [0, 0, 1, 1, 0, 1, 0], sol: [.6, .58, .52], amb: [.25, .32, .42] },
    arboles: { encina: 420, chopo: 260 }, matas: 1500, hierba: 1.3 },

  { id: 'canon', n: 'Cañón Rojo', d: 'Desierto de roca al mediodía. Dos puentes sobre el río y un arco de piedra.', bioma: 'desierto', lado: 1,
    P: [[-330, 200, 14], [-342, 80, 16], [-320, -40, 20], [-250, -120, 25], [-258, -215, 30], [-170, -300, 34], [-55, -280, 35], [0, -195, 33], [75, -140, 31], [170, -170, 30], [260, -258, 32], [360, -230, 34], [382, -120, 32], [310, -40, 28], [328, 60, 24], [390, 160, 21], [330, 260, 19], [210, 270, 18], [145, 185, 18], [60, 125, 18], [-40, 160, 17], [-72, 255, 16], [-160, 320, 15], [-272, 295, 14]],
    meta: [-338, 120], puentes: [[[35, -165], [130, -150]], [[130, 172], [48, 125]]], galeria: null, pueblo: null, arcos: [[-300, -70], [385, 200]],
    natural(x, z) { const f = fbm(x * .0062 + 2, z * .0062 + 7, 5), g = fbm(x * .013 + 30, z * .013, 4); let h = 20 + (g - .5) * 12; h += 30 * sstep(.52, .56, f + (g - .5) * .06) + 26 * sstep(.62, .655, f + (g - .5) * .08) + lejos(x, z) * 60 * sstep(.4, .5, f);
      const cx = 88 + 26 * Math.sin(z * .011) + 10 * (g - .5), d = Math.abs(x - cx); return lerp(h, -3.4, 1 - sstep(24, 46 + 8 * g, d)); },
    sol: [.5, .62, -.6], cielo: { tex: 'cielo_c', u: .5996, k: .95, el: 9.7 }, luz: ['#fff0d8', 5, .8], niebla: { base: [.0004, .0001], v1: [0, 0, 1, 1, 0, 1, 0], v2: [0, 0, 1, 1, 0, 1, 0], sol: [.8, .62, .45], amb: [.34, .31, .30] },
    arboles: { cactus: 330 }, matas: 1900, hierba: .55 },

  { id: 'nieve', n: 'Puerto de la Nieve', d: 'Alta montaña con horquillas, abetos y nieve en las cunetas.', bioma: 'nieve', lado: -1,
    P: [[-300, 330, 7], [-150, 343, 7], [0, 335, 8], [150, 343, 9.5], [275, 325, 12.5], [335, 268, 15.5], [272, 212, 18.5], [140, 222, 22], [0, 214, 26], [-125, 222, 30], [-185, 165, 33], [-115, 108, 36], [20, 110, 39], [160, 104, 42], [290, 108, 45], [352, 38, 47.5], [300, -42, 49], [180, -50, 50], [80, -110, 50], [-40, -160, 48], [-160, -135, 44.5], [-255, -60, 38.5], [-335, 20, 31.5], [-378, 120, 23], [-368, 215, 15], [-365, 290, 9]],
    meta: [-30, 336], puentes: [[[330, 270], [270, 212]]].slice(1), galeria: [[180, 104], [292, 108]], pueblo: [[-300, 330], [140, 342]],
    natural(x, z) { const dc = 392 + 14 * Math.sin(x * .012) - z, r = sierra(x + 300, z); let h = orilla(dc, .3) + 46 * sstep(40, 470, dc) + (fbm(x * .02, z * .02, 4) - .5) * 12 * sstep(20, 160, dc); h += sstep(330, 620, dc) * r * r * 90; h += lejos(x, z) * 330 * (.35 + r * .9) * sstep(-60, 160, dc); if (dc < -420) h += sstep(420, 900, -dc) * 260 * (.4 + r); return h; },
    sol: [.7, .3, .45], cielo: { tex: 'cielo_n', u: .6016, k: 1, el: 11.4 }, luz: ['#ffe9d0', 3.6, 1], niebla: { base: [.0007, .0002], v1: [0, 380, 420, 70, 6, .08, .004], v2: [-250, 0, 120, 120, 40, .06, .004], sol: [.72, .66, .6], amb: [.36, .42, .5] }, nevando: 1,
    arboles: { abeto: 900 }, matas: 500, hierba: .25 },

  { id: 'ocaso', n: 'Bahía del Ocaso', d: 'Cornisa entre palmeras con el sol cayendo al mar y las farolas encendidas.', bioma: 'costa', lado: -1,
    P: [[300, 312, 8], [180, 328, 7], [60, 302, 7], [-40, 318, 7.5], [-150, 340, 7], [-258, 318, 7.5], [-302, 225, 9], [-235, 150, 11], [-262, 60, 13], [-350, 0, 17], [-362, -110, 22], [-270, -172, 27], [-170, -122, 30], [-98, -190, 33], [-130, -288, 36], [-20, -338, 37], [90, -298, 34], [82, -200, 31], [150, -130, 28], [260, -160, 26], [350, -110, 23], [342, 10, 19], [262, 62, 16], [280, 150, 13], [368, 212, 11], [370, 285, 9]],
    meta: [100, 310], puentes: [[[-240, 135], [-262, 52]]], galeria: null, pueblo: [[260, 318], [-120, 335]], farolas: 1,
    natural(x, z) { const dc = 362 + 14 * Math.sin(x * .015 + 2) + 12 * (noise(x * .03, 8) - .5) - z, r = sierra(x + 700, z + 300); let h = orilla(dc, .2) + 30 * sstep(30, 500, dc) + sstep(80, 400, dc) * (r * r * 62 - 18) + (fbm(x * .02 + 5, z * .02, 4) - .5) * 14 * sstep(10, 160, dc);
      h += sstep(430, 1100, Math.max(Math.abs(x) * .95, -z)) * 190 * (.45 + r * .7) * sstep(-40, 200, dc); return lerp(h, -5, sstep(.3, .72, ge(x, z, -345, 95, 150, 42))); },
    sol: [-.72, .125, .66], cielo: { tex: 'cielo_o', u: .6528, k: 1.15, el: 6.5 }, luz: ['#ff9a55', 2.7, .95], niebla: { base: [.0007, .00016], v1: [-330, 100, 150, 60, 6, .1, .004], v2: [180, -230, 110, 90, 34, .08, .005], sol: [1, .5, .27], amb: [.26, .2, .27] }, veleros: 1, exp: 1.12,
    arboles: { palmera: 230, pino: 330, encina: 130 }, matas: 2300, hierba: 1 },

  { id: 'noche', n: 'Puerto Norte', d: 'Carrera nocturna entre rascacielos, grúas y contenedores.', bioma: 'ciudad', lado: 1,
    P: [[-200, 260, 6], [0, 262, 6], [190, 258, 6.5], [290, 238, 7], [315, 160, 7], [290, 82, 7], [195, 60, 7], [122, 15, 7], [132, -70, 7], [220, -112, 7.5], [330, -135, 8], [352, -230, 9], [270, -300, 9.5], [110, -302, 9.5], [-50, -300, 9], [-132, -268, 8.5], [-152, -180, 8], [-112, -98, 7.5], [-132, -12, 7], [-212, 18, 7], [-312, 2, 7], [-372, 62, 6.5], [-362, 160, 6], [-300, 238, 6]],
    meta: [-130, 261], puentes: [[[40, 262], [172, 259]]], galeria: null, pueblo: null, farolas: 1, ciudad: 1,
    natural(x, z) { const dc = 332 - z + 3 * Math.sin(x * .02), r = sierra(x, z); let h = dc < 0 ? -9 : lerp(-9, 5.4, sstep(0, 5, dc)); h += sstep(480, 1000, Math.max(Math.abs(x), -z)) * 120 * (.3 + r) * sstep(0, 200, dc); return lerp(h, -8, sstep(.42, .5, Math.min(1, ge(x, z, 104, 300, 62, 95) * 1.2)) * sstep(195, 205, z)); },
    sol: [.45, .55, -.5], cielo: { noche: 1 }, luz: ['#9db8ff', .55, .55], niebla: { base: [.0009, .00025], v1: [100, 330, 260, 60, 5, .1, .004], v2: [0, 0, 1, 1, 0, 1, 0], sol: [.05, .06, .09], amb: [.05, .045, .06] }, exp: 1.3, nocturno: 1,
    arboles: { chopo: 130 }, matas: 250, hierba: .3 }
];
export const circuito = id => CIRCUITOS.find(c => c.id === id) || CIRCUITOS[0];
