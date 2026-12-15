// Aceptabilidad con escalas JAR ("justo como me gusta") y análisis de penalidades.
// Referencias: Rothman y Parker (eds.) (2009), Just-About-Right (JAR) Scales: Design, Usage, Benefits, and Risks, ASTM MNL63;
// Popper (2014) en Varela y Ares (eds.). Escala de 5 (o 3) puntos: el centro es "justo como me gusta".
import { GUSTO, welch } from './cata.js';
import { pF } from './analisis.js';

export const ETIQUETAS_JAR = {
  5: ['Mucho menos de lo que me gusta', 'Algo menos de lo que me gusta', 'Justo como me gusta', 'Algo más de lo que me gusta', 'Mucho más de lo que me gusta'],
  3: ['Menos de lo que me gusta', 'Justo como me gusta', 'Más de lo que me gusta'],
};
export const CORTAS_JAR = { 5: ['Mucho menos', 'Algo menos', 'Justo', 'Algo más', 'Mucho más'], 3: ['Menos', 'Justo', 'Más'] };
const media = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const varianza = a => { if (a.length < 2) return null; const m = media(a); return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1); };

// grupo de cada respuesta JAR: 'poco', 'justo' o 'mucho'
export const grupoJar = (v, escala) => { const c = (escala + 1) / 2; v = Number(v); return !(v >= 1) ? null : v < c ? 'poco' : v > c ? 'mucho' : 'justo'; };

// filas: una por evaluación, con NombreProducto, Valuador, Aceptabilidad (1–9) y cada atributo JAR (1..escala)
export function analizarJar(filas, atributos, escala = 5) {
  const vinos = [...new Set(filas.map(f => f.NombreProducto).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'es', { numeric: true }));
  const ok = filas.filter(f => Number(f[GUSTO]) >= 1 && vinos.includes(f.NombreProducto));
  // agrado: medias y ANOVA de dos factores (vino + consumidor), como en CATA
  const por = {}; vinos.forEach(v => { por[v] = ok.filter(f => f.NombreProducto === v).map(f => Number(f[GUSTO])); });
  const mc = {}, cc = {}; ok.forEach(f => { mc[f.Valuador] = (mc[f.Valuador] || 0) + Number(f[GUSTO]); cc[f.Valuador] = (cc[f.Valuador] || 0) + 1; });
  const ys = {}; ok.forEach(f => { (ys[f.NombreProducto] = ys[f.NombreProducto] || []).push(Number(f[GUSTO]) - mc[f.Valuador] / cc[f.Valuador]); });
  const todos = Object.values(ys).flat(), gm = media(todos) || 0;
  let ssB = 0, ssW = 0; Object.values(ys).forEach(a => { const m = media(a); ssB += a.length * (m - gm) ** 2; a.forEach(x => { ssW += (x - m) ** 2; }); });
  const k = Object.keys(ys).length, d1 = k - 1, d2 = ok.length - k - (Object.keys(mc).length - 1);
  const F = d1 > 0 && d2 > 0 && ssW > 0 ? (ssB / d1) / (ssW / d2) : null;
  const agrado = {
    vinos: vinos.map(v => ({ v, n: por[v].length, media: media(por[v]), sd: varianza(por[v]) == null ? null : Math.sqrt(varianza(por[v])), gustan: por[v].filter(x => x >= 6).length })),
    F, p: F == null ? null : pF(F, d1, d2),
  };
  // distribución JAR y penalidades, por vino y con todos los vinos juntos
  const calcular = sub => Object.fromEntries(atributos.map(a => {
    const g = { poco: [], justo: [], mucho: [] }, dist = Array(escala).fill(0);
    sub.forEach(f => { const v = Number(f[a]), gr = grupoJar(v, escala); if (!gr) return; dist[v - 1]++; g[gr].push(Number(f[GUSTO])); });
    const n = g.poco.length + g.justo.length + g.mucho.length, mj = media(g.justo);
    const pen = gr => {
      const pct = n ? g[gr].length / n : 0, m = media(g[gr]), caida = m != null && mj != null ? mj - m : null;
      return { n: g[gr].length, pct, media: m, caida, ponderada: caida == null ? null : caida * pct, p: welch(g.justo, g[gr]).p };
    };
    return [a, { n, dist, pJusto: n ? g.justo.length / n : 0, mediaJusto: mj, poco: pen('poco'), mucho: pen('mucho') }];
  }));
  const porVino = Object.fromEntries(vinos.map(v => [v, calcular(ok.filter(f => f.NombreProducto === v))]));
  return { vinos, agrado, porVino, todos: calcular(ok), n: ok.length };
}
