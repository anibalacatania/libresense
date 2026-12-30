// Historial de desempeño de los panelistas entre estudios (fichero de panelistas).
// Para cada estudio calcula, por número de panelista (V1, V2…), las medidas que tienen sentido según la técnica
// y la mediana del panel en ese estudio, para poder comparar a una persona con el resto:
//   acuerdo:       correlación con el resto del panel (sin la persona):
//                  QDA, RATA, JAR → medias por producto y atributo (ver desempeno.js)
//                  CATA           → proporción de citación por producto y término
//                  Ranking        → rangos por producto (Spearman con el rango medio del resto)
//                  TDS, TCATA     → curvas por producto, atributo e instante (tiempo estandarizado)
//   discriminación (QDA, RATA, JAR con repeticiones): parte de los atributos en que sus puntajes separan los productos
//   repetibilidad  (QDA, RATA, JAR con repeticiones): su error entre repeticiones / la mediana del panel (1 = igual)
//   aciertos       (triangular, dúo-trío, tétrada, igual-diferente): respuestas correctas sobre respondidas
import { desempenoPanel } from './desempeno.js';
import { analizarTriangular } from './triangular.js';
import { analizarDiferencia } from './diferencia.js';
import { bloquesRanking } from './ranking.js';
import { curvas } from './temporal.js';

const media = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
export const mediana = a => { const b = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); if (!b.length) return null; const m = Math.floor(b.length / 2); return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
export function pearson(x, y) {
  const n = x.length; if (n < 3) return null;
  const mx = media(x), my = media(y);
  let sxy = 0, sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; }
  return sx > 0 && sy > 0 ? sxy / Math.sqrt(sx * sy) : null;
}
const rangos = v => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = new Array(v.length);
  for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
export const spearman = (x, y) => pearson(rangos(x), rangos(y));

export const TECNICAS_HISTORIAL = ['descriptiva', 'rata', 'jar', 'cata', 'ranking', 'tds', 'tcata', 'triangular', 'duotrio', 'tetrada', 'igualdif'];
const DIFERENCIA = ['duotrio', 'tetrada', 'igualdif'];

// CATA: correlación entre la proporción de citación de la persona y la del resto, en cada producto × término
function acuerdoCata(filas, terminos) {
  const ok = filas.filter(f => f.NombreProducto && f.NombreProducto !== 'IDEAL');
  const vinos = [...new Set(ok.map(f => f.NombreProducto))];
  const cita = f => t => (Number(f[t]) === 1 ? 1 : 0);
  const suma = {}, n = {};
  ok.forEach(f => { const v = f.NombreProducto; n[v] = (n[v] || 0) + 1; terminos.forEach(t => { suma[v + '|' + t] = (suma[v + '|' + t] || 0) + cita(f)(t); }); });
  const out = {};
  [...new Set(ok.map(f => f.Valuador))].forEach(V => {
    const mias = ok.filter(f => f.Valuador === V), xs = [], ys = [];
    vinos.forEach(v => {
      const mv = mias.filter(f => f.NombreProducto === v); if (!mv.length || n[v] - mv.length <= 0) return;
      terminos.forEach(t => { const s = mv.reduce((q, f) => q + cita(f)(t), 0); xs.push(s / mv.length); ys.push((suma[v + '|' + t] - s) / (n[v] - mv.length)); });
    });
    out[V] = { acuerdo: pearson(xs, ys), evaluaciones: mias.length };
  });
  return out;
}

// Ranking: Spearman entre los rangos de cada ordenamiento de la persona y el rango medio del resto
function acuerdoRanking(priv, resp) {
  const bl = bloquesRanking(priv, resp), out = {};
  [...new Set(bl.map(b => b.Valuador))].forEach(V => {
    const rs = bl.filter(b => b.Valuador === V).map(b => {
      const otros = bl.filter(o => o.Valuador !== V && o.Sesion === b.Sesion);
      const prods = Object.keys(b.rangos).filter(p => otros.some(o => o.rangos[p] != null));
      const resto = prods.map(p => media(otros.map(o => o.rangos[p]).filter(x => x != null)));
      return prods.length >= 3 ? spearman(prods.map(p => b.rangos[p]), resto) : null;
    }).filter(x => x != null);
    out[V] = { acuerdo: rs.length ? media(rs) : null, evaluaciones: bl.filter(b => b.Valuador === V).length };
  });
  return out;
}

// TDS y TCATA: correlación entre las curvas de la persona y las del resto, por producto, atributo e instante
function acuerdoTemporal(regs, atributos, modo) {
  const out = {}, vinos = [...new Set(regs.map(r => r.vino))], opc = { estandarizar: true, puntos: 51 };
  [...new Set(regs.map(r => r.Valuador))].forEach(V => {
    const xs = [], ys = [];
    vinos.forEach(v => {
      const mias = regs.filter(r => r.vino === v && r.Valuador === V), resto = regs.filter(r => r.vino === v && r.Valuador !== V);
      if (!mias.length || !resto.length) return;
      const a = curvas(mias, atributos, modo, opc), b = curvas(resto, atributos, modo, opc);
      if (!a.n || !b.n) return;
      atributos.forEach(k => { xs.push(...a.prop[k]); ys.push(...b.prop[k]); });
    });
    out[V] = { acuerdo: pearson(xs, ys), evaluaciones: regs.filter(r => r.Valuador === V).length };
  });
  return out;
}

// Medidas por panelista en un estudio. filas = filas de resultados (filasResultados), regs = registros temporales.
// Devuelve { tecnica, porV: { V: { acuerdo, discrimina, repetibilidad, aciertos, evaluaciones, alertas, puesto } }, panel: { medianas, n } }
export function desempenoEstudio(est, priv, resp, { filas = [], regs = [] } = {}) {
  const t = est.tecnica || 'descriptiva', porV = {};
  const base = V => (porV[V] = porV[V] || { acuerdo: null, discrimina: null, repetibilidad: null, aciertos: null, evaluaciones: 0, alertas: [] });
  if (t === 'descriptiva' || t === 'rata' || t === 'jar') {
    const D = desempenoPanel(filas, est.atributos || []);
    D.panelistas.forEach(V => { const R = D.res[V], b = base(V);
      Object.assign(b, { acuerdo: R.acuerdo, discrimina: R.discrimina, repetibilidad: R.repetibilidad, evaluaciones: R.evaluaciones, alertas: R.alertas.slice() }); });
  } else if (t === 'cata') {
    Object.entries(acuerdoCata(filas, est.atributos || [])).forEach(([V, x]) => Object.assign(base(V), x));
  } else if (t === 'ranking') {
    Object.entries(acuerdoRanking(priv, resp)).forEach(([V, x]) => Object.assign(base(V), x));
  } else if (t === 'tds' || t === 'tcata') {
    Object.entries(acuerdoTemporal(regs, est.atributos || [], t)).forEach(([V, x]) => Object.assign(base(V), x));
  } else if (t === 'triangular') {
    const ts = analizarTriangular(priv, resp).triadas.filter(x => x.elegida);
    [...new Set(ts.map(x => x.Valuador))].forEach(V => { const m = ts.filter(x => x.Valuador === V);
      Object.assign(base(V), { aciertos: { x: m.filter(x => x.correcta).length, n: m.length }, evaluaciones: m.length }); });
  } else if (DIFERENCIA.includes(t)) {
    const js = analizarDiferencia(t, priv, resp).juegos.filter(x => x.respondida);
    [...new Set(js.map(x => x.Valuador))].forEach(V => { const m = js.filter(x => x.Valuador === V);
      Object.assign(base(V), { aciertos: { x: m.filter(x => x.correcta).length, n: m.length }, evaluaciones: m.length }); });
  }
  // poco acuerdo, también en las técnicas sin repeticiones
  Object.values(porV).forEach(b => { if (b.acuerdo != null && b.acuerdo < 0.5 && !b.alertas.includes('poco acuerdo con el panel')) b.alertas.push('poco acuerdo con el panel'); });
  // comparación con el panel: mediana y puesto (1 = mejor) en cada medida
  const Vs = Object.keys(porV), tasa = b => (b.aciertos && b.aciertos.n ? b.aciertos.x / b.aciertos.n : null);
  const medidas = { acuerdo: b => b.acuerdo, discrimina: b => b.discrimina, repetibilidad: b => b.repetibilidad, aciertos: tasa };
  const mejorAlto = { acuerdo: true, discrimina: true, repetibilidad: false, aciertos: true };
  const medianas = {};
  Object.entries(medidas).forEach(([k, f]) => {
    const vals = Vs.map(V => f(porV[V])).filter(x => x != null && isFinite(x));
    medianas[k] = mediana(vals);
    Vs.forEach(V => { const x = f(porV[V]); if (x == null || !isFinite(x)) return;
      (porV[V].puesto = porV[V].puesto || {})[k] = { de: vals.length, n: 1 + vals.filter(y => (mejorAlto[k] ? y > x : y < x)).length }; });
  });
  return { tecnica: t, porV, panel: { medianas, n: Vs.length } };
}

// Resumen de una persona a partir de su historial [{ est, V, d }] (d = desempenoEstudio del estudio)
export function resumenPersona(hist) {
  const filas = hist.map(h => ({ ...h, m: h.d && h.d.porV[h.V] })).filter(h => h.m);
  const vals = k => filas.map(h => h.m[k]).filter(x => x != null && isFinite(x));
  const ac = filas.filter(h => h.m.aciertos && h.m.aciertos.n);
  const acuerdos = filas.filter(h => h.m.acuerdo != null).map(h => h.m.acuerdo);   // en orden cronológico
  const mitad = Math.floor(acuerdos.length / 2);
  const tendencia = acuerdos.length >= 4 ? media(acuerdos.slice(acuerdos.length - mitad)) - media(acuerdos.slice(0, mitad)) : null;
  return {
    estudios: filas.length,
    // la repetibilidad es un cociente (error / mediana del panel): se promedia en escala logarítmica (media geométrica)
    acuerdo: media(vals('acuerdo')), discrimina: media(vals('discrimina')), repetibilidad: vals('repetibilidad').filter(x => x > 0).length ? Math.exp(media(vals('repetibilidad').filter(x => x > 0).map(Math.log))) : null,
    aciertos: ac.length ? { x: ac.reduce((s, h) => s + h.m.aciertos.x, 0), n: ac.reduce((s, h) => s + h.m.aciertos.n, 0) } : null,
    tendencia,   // diferencia de acuerdo medio entre la segunda y la primera mitad de sus estudios (con 4 o más)
    alertasUltimo: filas.length ? filas[filas.length - 1].m.alertas : [],
  };
}
