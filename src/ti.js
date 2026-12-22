// Tiempo-intensidad (TI): el panelista mueve una barra (0 a 10) según la intensidad de UN atributo mientras prueba la muestra.
// Cada evaluación guarda, por atributo, { dur, t: [...], y: [...] }: t[i] = segundo desde "Empezar", y[i] = intensidad desde ese
// momento (la barra queda donde la dejó hasta que la vuelve a mover: la curva es escalonada). El primer punto es (0, 0).
// Parámetros (Varela y Ares, 2014, cap. 13; Lawless y Heymann, 2010): Imax, Timax, Tini, Ttot, Duración, Área, Plateau y Td.
// Todo el análisis se hace acá, sin R.
import { pF, anova2 } from './analisis.js';

export const ESCALA_TI = 10;

// intensidad en el instante s (curva escalonada)
export function valorEn(reg, s) {
  const t = reg.t || [], y = reg.y || [];
  let v = 0;
  for (let i = 0; i < t.length && t[i] <= s; i++) v = Number(y[i]) || 0;
  return v;
}

// parámetros de una curva. Plateau: tramo alrededor de Timax con intensidad ≥ 90 % de Imax; Td: cuando termina ese tramo.
export function parametros(reg, umbralPlateau = 0.9) {
  const t = (reg.t || []).map(Number), y = (reg.y || []).map(v => Number(v) || 0), dur = Number(reg.dur) || 0;
  const pts = [];   // tramos [ini, fin, valor]
  for (let i = 0; i < t.length; i++) { const fin = i + 1 < t.length ? t[i + 1] : dur; if (fin > t[i]) pts.push([t[i], Math.min(fin, dur), y[i]]); }
  const tramos = pts.filter(([a, b]) => b > a);
  const imax = Math.max(0, ...tramos.map(p => p[2]));
  if (!(imax > 0)) return { Imax: 0, Timax: null, Tini: null, Ttot: null, Duracion: 0, Area: 0, Plateau: 0, Td: null, dur };
  const iMax = tramos.findIndex(p => p[2] === imax);
  const conIntensidad = tramos.filter(p => p[2] > 0);
  const tini = conIntensidad[0][0], ttot = conIntensidad[conIntensidad.length - 1][1];
  const area = tramos.reduce((s, [a, b, v]) => s + (b - a) * v, 0);
  let i0 = iMax, i1 = iMax; const u = umbralPlateau * imax;
  while (i0 > 0 && tramos[i0 - 1][2] >= u && tramos[i0 - 1][1] === tramos[i0][0]) i0--;
  while (i1 < tramos.length - 1 && tramos[i1 + 1][2] >= u && tramos[i1 + 1][0] === tramos[i1][1]) i1++;
  return { Imax: imax, Timax: tramos[iMax][0], Tini: tini, Ttot: ttot, Duracion: ttot - tini, Area: area, Plateau: tramos[i1][1] - tramos[i0][0], Td: tramos[i1][1], dur };
}
export const PARAMETROS_TI = ['Imax', 'Timax', 'Tini', 'Ttot', 'Duracion', 'Area', 'Plateau', 'Td'];

// curva media (y desvío estándar) de varias evaluaciones en `puntos` instantes entre 0 y tMax.
// Después de que termina una evaluación su intensidad cuenta como 0 (ya no sentía nada).
export function curvaMedia(regs, tMax, puntos = 121) {
  const x = Array.from({ length: puntos }, (_, i) => (tMax * i) / (puntos - 1));
  const n = regs.length;
  const media = x.map(s => (n ? regs.reduce((a, r) => a + (s <= r.dur ? valorEn(r, s) : 0), 0) / n : 0));
  const de = x.map((s, i) => { if (n < 2) return 0; const m = media[i]; return Math.sqrt(regs.reduce((a, r) => a + ((s <= r.dur ? valorEn(r, s) : 0) - m) ** 2, 0) / (n - 1)); });
  return { x, media, de, n };
}

// ANOVA con efecto producto y panelista (aditivo, como en QDA) y comparaciones de a pares con LSD de Fisher (protegida por la F).
// filas: [{ producto, panelista, valor }]. Devuelve medias, F, p, cuadrado medio del error y letras por producto.
export function anovaLSD(filas, alfa = 0.05) {
  const ok = filas.filter(f => f.valor != null && isFinite(f.valor));
  const prods = [...new Set(ok.map(f => f.producto))];
  const pans = [...new Set(ok.map(f => f.panelista))];
  const mp = {}, cp = {}; ok.forEach(f => { mp[f.panelista] = (mp[f.panelista] || 0) + f.valor; cp[f.panelista] = (cp[f.panelista] || 0) + 1; });
  const ys = {}, crudos = {};
  ok.forEach(f => { (ys[f.producto] = ys[f.producto] || []).push(f.valor - mp[f.panelista] / cp[f.panelista]); (crudos[f.producto] = crudos[f.producto] || []).push(f.valor); });
  const media = Object.fromEntries(prods.map(p => [p, crudos[p].reduce((a, b) => a + b, 0) / crudos[p].length]));
  const n = Object.fromEntries(prods.map(p => [p, crudos[p].length]));
  const N = ok.length, k = prods.length;
  const todos = Object.values(ys).flat(), gm = todos.length ? todos.reduce((a, b) => a + b, 0) / todos.length : 0;
  let ssB = 0, ssW = 0;
  Object.values(ys).forEach(arr => { const m = arr.reduce((a, b) => a + b, 0) / arr.length; ssB += arr.length * (m - gm) ** 2; arr.forEach(v => { ssW += (v - m) ** 2; }); });
  // F y p exactos (mínimos cuadrados, tipo II), también si faltan curvas
  const av = anova2(ok.map(f => ({ p: f.producto, v: f.panelista, y: f.valor })));
  const d2 = av.gl2;
  if (av.F == null) return { media, n, F: null, p: null, letras: Object.fromEntries(prods.map(p => [p, ''])), mse: null, gl: d2 };
  const mse = av.mse, F = av.F, p = av.p;
  // medias ajustadas por panelista (las que compara la ANOVA) para las letras
  const adj = Object.fromEntries(prods.map(q => [q, ys[q].reduce((a, b) => a + b, 0) / ys[q].length]));
  const distintos = (a, b) => { if (!(p <= alfa) || !(mse > 0)) return false; const tt = (adj[a] - adj[b]) ** 2 / (mse * (1 / n[a] + 1 / n[b])); return pF(tt, 1, d2) <= alfa; };
  return { media, n, F, p, mse, gl: d2, letras: letrasDe(prods, adj, distintos) };
}

// letras de agrupamiento: productos que comparten una letra no difieren
export function letrasDe(prods, valor, distintos) {
  const orden = [...prods].sort((a, b) => valor[b] - valor[a]);
  const grupos = [];
  for (let i = 0; i < orden.length; i++) {
    let j = i; while (j + 1 < orden.length && !orden.slice(i, j + 2).some((a, x, arr) => arr.slice(x + 1).some(b => distintos(a, b)))) j++;
    const g = orden.slice(i, j + 1);
    if (!grupos.some(h => g.every(x => h.includes(x)))) grupos.push(g);
  }
  const out = Object.fromEntries(prods.map(p => [p, '']));
  grupos.forEach((g, i) => g.forEach(p => { out[p] += String.fromCharCode(97 + (i % 26)); }));
  return out;
}

// registros TI de un estudio unidos al diseño: una entrada por evaluación × atributo
export function registrosTI(priv, resp) {
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  const out = [];
  resp.forEach(r => {
    const ti = r.valores && r.valores.ti; if (!ti || typeof ti !== 'object') return;
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {};
    Object.entries(ti).forEach(([atributo, reg]) => { if (reg && Array.isArray(reg.t)) out.push({ ...reg, dur: Number(reg.dur) || 0, atributo, Sesion: r.Sesion, Valuador: r.Valuador, Orden: r.Orden, CodigoProducto: r.CodigoProducto, vino: d.NombreProducto || r.CodigoProducto, Rep: d.Rep || '', ts: r.ts }); });
  });
  return out;
}
