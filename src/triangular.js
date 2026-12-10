// Análisis de la prueba triangular según ISO 4120:2021 (binomial con p0 = 1/3).
const P0 = 1 / 3;
// log-combinatorio para la binomial exacta sin desbordes
const lgam = (() => { const c = [0]; return n => { for (let i = c.length; i <= n; i++) c[i] = c[i - 1] + Math.log(i); return c[n]; }; })();
const dbinom = (k, n, p) => Math.exp(lgam(n) - lgam(k) - lgam(n - k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
// P(X >= x) con X ~ Bin(n, p)
export const colaSup = (x, n, p = P0) => { let s = 0; for (let k = Math.max(0, x); k <= n; k++) s += dbinom(k, n, p); return Math.min(1, s); };
// mínimo de respuestas correctas para concluir que hay diferencia con nivel alfa (tabla A.1 de la norma)
export const minimoCorrectas = (n, alfa) => { for (let x = 0; x <= n; x++) if (colaSup(x, n) <= alfa) return x; return null; };
// proporción de discriminadores: pd = (pc - 1/3) / (2/3), con su límite superior de confianza (unilateral, aproximación normal de la norma)
export function discriminadores(x, n, beta = 0.05) {
  const pc = n ? x / n : 0;
  const z = { 0.2: 0.8416, 0.1: 1.2816, 0.05: 1.6449, 0.01: 2.3263, 0.001: 3.0902 }[beta] || 1.6449;
  const pd = Math.max(0, 1.5 * pc - 0.5);
  const sd = n ? 1.5 * Math.sqrt(pc * (1 - pc) / n) : 0;
  return { pc, pd, limSup: Math.min(1, pd + z * sd), limInf: Math.max(0, pd - z * sd) };
}
// cantidad de panelistas necesaria para detectar una proporción de discriminadores pd con riesgos alfa y beta (tabla A.3)
export function panelistasNecesarios(alfa, beta, pd, max = 400) {
  const p1 = pd + (1 - pd) * P0;
  for (let n = 6; n <= max; n++) {
    const x = minimoCorrectas(n, alfa); if (x == null) continue;
    if (1 - colaSup(x, n, p1) <= beta) return n;
  }
  return null;
}
export function analizarTriangular(priv, respuestas) {
  const pares = (priv.parametros && priv.parametros.pares) || [];
  // cada tríada (panelista, número de tríada): copas, par y cuál es la distinta
  const triadas = {};
  priv.filas.forEach(f => {
    const t = Math.ceil(f.Orden / 3), k = `${f.Valuador}|${f.Sesion}|${t}`;
    const x = triadas[k] = triadas[k] || { Valuador: f.Valuador, Sesion: f.Sesion, t, par: f.Rep, copas: [] };
    x.copas.push({ codigo: f.CodigoProducto, producto: f.NombreProducto, orden: f.Orden });
  });
  Object.values(triadas).forEach(x => {
    x.copas.sort((a, b) => a.orden - b.orden);
    const cuenta = {}; x.copas.forEach(c => { cuenta[c.producto] = (cuenta[c.producto] || 0) + 1; });
    x.distinta = x.copas.find(c => cuenta[c.producto] === 1);
    const p = pares[x.par - 1] || {};
    x.patron = x.copas.map(c => (c.producto === p.a ? 'A' : 'B')).join('');
  });
  respuestas.forEach(r => {
    const x = triadas[`${r.Valuador}|${r.Sesion}|${r.Orden}`]; if (!x) return;
    x.elegida = (r.valores && r.valores.elegida) || r.CodigoProducto;
    x.correcta = !!(x.distinta && x.elegida === x.distinta.codigo);
    x.comentario = (r.valores && r.valores.comentario) || '';
    x.ts = r.ts;
  });
  const porPar = pares.map((p, i) => {
    const ts = Object.values(triadas).filter(x => x.par === i + 1 && x.elegida);
    const n = ts.length, x = ts.filter(t => t.correcta).length;
    return { i: i + 1, ...p, n, x, p: n ? colaSup(x, n) : null, min05: n ? minimoCorrectas(n, 0.05) : null, min01: n ? minimoCorrectas(n, 0.01) : null,
      min001: n ? minimoCorrectas(n, 0.001) : null, ...discriminadores(x, n), triadas: ts };
  });
  return { porPar, triadas: Object.values(triadas) };
}
