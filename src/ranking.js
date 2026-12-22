// Ranking (ISO 8587; Lawless y Heymann, 2010, cap. 7 y 13): cada panelista ordena todas las muestras de una sesión,
// por preferencia (1 = la que más le gusta) o por intensidad de un atributo (1 = la de menos intensidad).
// Análisis: suma y media de rangos, test de Friedman (chi², k − 1 gl; con corrección si hubiera empates) y
// comparación de a pares de las sumas de rangos (diferencia mínima significativa de la ISO 8587:
// 1,96 · √(b·k·(k+1)/6), es decir, z con α = 0,05 a dos colas).
import { pChi2 } from './cata.js';
import { letrasDe } from './ti.js';

// bloques: [{ id, rangos: { producto: rango } }]; solo cuentan los completos (todos los productos con rango)
export function analizarRanking(bloques, productos, alfa = 0.05) {
  const k = productos.length;
  const completos = bloques.filter(b => productos.every(p => Number.isFinite(b.rangos[p])));
  const b = completos.length;
  const suma = Object.fromEntries(productos.map(p => [p, completos.reduce((s, x) => s + x.rangos[p], 0)]));
  const media = Object.fromEntries(productos.map(p => [p, b ? suma[p] / b : null]));
  const dist = Object.fromEntries(productos.map(p => [p, Array.from({ length: k }, (_, i) => completos.filter(x => x.rangos[p] === i + 1).length)]));
  if (b < 2 || k < 2) return { b, k, suma, media, dist, chi2: null, gl: k - 1, p: null, dms: null, letras: Object.fromEntries(productos.map(p => [p, ''])), pares: [] };
  // Friedman con corrección por empates (si no hay empates, el divisor es 1)
  const s2 = productos.reduce((s, p) => s + suma[p] ** 2, 0);
  let empates = 0;
  completos.forEach(x => { const c = {}; productos.forEach(p => { c[x.rangos[p]] = (c[x.rangos[p]] || 0) + 1; }); Object.values(c).forEach(t => { empates += t ** 3 - t; }); });
  const corr = 1 - empates / (b * (k ** 3 - k));
  const chi2 = corr > 0 ? (12 / (b * k * (k + 1)) * s2 - 3 * b * (k + 1)) / corr : 0;
  const p = pChi2(Math.max(0, chi2), k - 1);
  const de = Math.sqrt(b * k * (k + 1) / 6);
  const pares = [];
  for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
    const z = Math.abs(suma[productos[i]] - suma[productos[j]]) / de;
    pares.push({ a: productos[i], b: productos[j], dif: Math.abs(suma[productos[i]] - suma[productos[j]]), p: pChi2(z * z, 1) });
  }
  const distintos = (x, y) => p <= alfa && pares.some(q => ((q.a === x && q.b === y) || (q.a === y && q.b === x)) && q.p <= alfa);
  // letras: ordenadas de menor a mayor suma de rangos (la "a" es la de rango más bajo)
  const neg = Object.fromEntries(productos.map(q => [q, -suma[q]]));
  return { b, k, suma, media, dist, chi2, gl: k - 1, p, dms: 1.96 * de, letras: letrasDe(productos, neg, distintos), pares };
}

// bloques a partir de las respuestas: uno por panelista y sesión
export function bloquesRanking(priv, resp) {
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  const por = {};
  resp.forEach(r => {
    const rg = Number(r.valores && r.valores.Rango); if (!Number.isFinite(rg)) return;
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`]; if (!d) return;
    const id = `${r.Valuador}_${r.Sesion}`;
    (por[id] = por[id] || { id, Valuador: r.Valuador, Sesion: r.Sesion, rangos: {}, codigos: {} }).rangos[d.NombreProducto] = rg;
    por[id].codigos[d.NombreProducto] = r.CodigoProducto;
  });
  return Object.values(por);
}
