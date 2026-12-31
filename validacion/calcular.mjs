// Validación de LibreSense contra R — paso 1 (Node): genera datos de ejemplo reproducibles para cada técnica,
// los analiza con los MISMOS módulos que usa la app (src/*.js) y guarda:
//   validacion/datos/*.csv     los datos, para que R los lea
//   validacion/libresense.json lo que calculó LibreSense
// Paso 2: Rscript validacion/comparar.R (calcula lo mismo en R y compara).
// Uso: node validacion/calcular.mjs && Rscript validacion/comparar.R
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rng } from '../src/diseno.js';
import { analizar, afm, pF } from '../src/analisis.js';
import { analizarCata, pChi2, welch } from '../src/cata.js';
import { analizarJar } from '../src/jar.js';
import { colaSup, minimoCorrectas } from '../src/triangular.js';
import { minimoCorrectasP, fisherMayor } from '../src/diferencia.js';
import { z2prop, fisher } from '../src/temporal.js';
import { coocurrencias, mdsSorting } from '../src/sorting.js';
import { parametros, anovaLSD } from '../src/ti.js';
import { analizarRanking } from '../src/ranking.js';
import { desempenoPanel } from '../src/desempeno.js';
import { gpa } from '../src/gpa.js';
import { chi2Celdas } from '../src/abiertas.js';
import { desviaciones, idealesCorregidos, acpConSuplementarios, consistencia } from '../src/ideal.js';

const AQUI = dirname(fileURLToPath(import.meta.url));
const DATOS = join(AQUI, 'datos');
mkdirSync(DATOS, { recursive: true });
const r = rng(20261222);
const normal = () => Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
const r1 = x => Math.round(x * 10) / 10;
const entre = (x, a, b) => Math.max(a, Math.min(b, x));
const csv = (nombre, filas, cols) => writeFileSync(join(DATOS, nombre), [cols.join(','), ...filas.map(f => cols.map(c => f[c] ?? '').join(','))].join('\n') + '\n');
const L = {};   // resultados de LibreSense

// ---------------------------------------------------------------- 1. QDA balanceado y desbalanceado; RATA
function datosDescriptivos({ nP = 4, nPan = 8, reps = 2, attrs = 6, rata = false }) {
  const prods = Array.from({ length: nP }, (_, i) => 'P' + (i + 1)), A = Array.from({ length: attrs }, (_, i) => 'A' + (i + 1));
  const perfil = Object.fromEntries(prods.map(p => [p, A.map(() => 2 + r() * 6)])), sesgo = {};
  const filas = [];
  for (let v = 1; v <= nPan; v++) { const V = 'V' + v; sesgo[V] = normal() * 0.8;
    for (let k = 1; k <= reps; k++) prods.forEach(p => {
      const f = { NombreProducto: p, Valuador: V, Rep: k };
      A.forEach((a, i) => { const y = perfil[p][i] + sesgo[V] + normal() * 1.2;
        f[a] = rata ? (r() < 0.25 ? 0 : Math.round(entre(y / 3.3, 1, 3))) : r1(entre(y, 0, 10)); });
      filas.push(f);
    }); }
  return { filas, A };
}
function guardarDescriptivo(clave, { filas, A }, rata = false) {
  const R = analizar(filas, A, { rata });
  csv(clave + '.csv', filas, ['NombreProducto', 'Valuador', 'Rep', ...A]);
  L[clave] = { atributos: A, anova: Object.fromEntries(A.map(a => [a, R.anova[a]])), medias: R.medias,
    pca: R.pca && { pct: R.pca.pct, ind: R.pca.ind, vars: R.pca.vars } };
  return R;
}
const qda = datosDescriptivos({});
guardarDescriptivo('qda', qda);
const qdaDes = { filas: qda.filas.filter(() => r() > 0.12), A: qda.A };   // ~12 % de filas faltantes
guardarDescriptivo('qda_desbalanceado', qdaDes);
guardarDescriptivo('rata', datosDescriptivos({ rata: true, nPan: 10 }), true);

// desempeño de los panelistas (sobre el QDA balanceado; V7 responde al azar)
const qdaPanel = { filas: qda.filas.map(f => (f.Valuador === 'V7' ? { ...f, ...Object.fromEntries(qda.A.map(a => [a, r1(r() * 10)])) } : f)), A: qda.A };
csv('desempeno.csv', qdaPanel.filas, ['NombreProducto', 'Valuador', 'Rep', ...qda.A]);
const D = desempenoPanel(qdaPanel.filas, qda.A);
L.desempeno = Object.fromEntries(D.panelistas.map(p => [p, Object.fromEntries(qda.A.map(a => [a, { r: D.res[p].porAtr[a].r, p: D.res[p].porAtr[a].p, mse: D.res[p].porAtr[a].mse }]))]));

// ---------------------------------------------------------------- 2. CATA con aceptabilidad
{
  const prods = ['J1', 'J2', 'J3'], T = Array.from({ length: 10 }, (_, i) => 'T' + (i + 1));
  const prob = Object.fromEntries(prods.map(p => [p, T.map(() => 0.1 + r() * 0.8)]));
  const filas = [];
  for (let v = 1; v <= 40; v++) prods.forEach(p => {
    const f = { NombreProducto: p, Valuador: 'C' + v, Rep: 1 }; let g = 5 + normal();
    T.forEach((t, i) => { f[t] = r() < prob[p][i] ? 1 : 0; g += f[t] * (i % 3 === 0 ? 0.9 : i % 3 === 1 ? -0.7 : 0.1); });
    f.Aceptabilidad = Math.round(entre(g, 1, 9)); filas.push(f);
  });
  const R = analizarCata(filas, T, { gusto: true });
  csv('cata.csv', filas, ['NombreProducto', 'Valuador', 'Rep', 'Aceptabilidad', ...T]);
  L.cata = { terminos: T, q: R.q.porTermino, ca: { pct: R.ca.pct, chi2: R.ca.chi2, gl: R.ca.gl, p: R.ca.p, filas: R.ca.filas, cols: R.ca.cols },
    agrado: { F: R.agrado.F, p: R.agrado.p, medias: Object.fromEntries(R.agrado.vinos.map(x => [x.v, x.media])), sd: Object.fromEntries(R.agrado.vinos.map(x => [x.v, x.sd])) },
    impacto: Object.fromEntries(R.impacto.map(x => [x.t, { efecto: x.efecto, p: x.p }])) };
}

// ---------------------------------------------------------------- 3. JAR con aceptabilidad (penalidades)
{
  const prods = ['M1', 'M2', 'M3'], A = ['Dulzor', 'Acidez', 'Consistencia'];
  const centro = { M1: [3, 3, 3], M2: [2.2, 3.4, 2.6], M3: [3.9, 2.7, 3.3] };
  const filas = [];
  for (let v = 1; v <= 60; v++) prods.forEach(p => {
    const f = { NombreProducto: p, Valuador: 'C' + v, Rep: 1 }; let g = 7.3 + normal() * 0.8;
    A.forEach((a, i) => { const x = Math.round(entre(centro[p][i] + normal() * 0.9, 1, 5)); f[a] = x; g -= Math.abs(x - 3) * (i === 0 ? 1.1 : 0.6); });
    f.Aceptabilidad = Math.round(entre(g, 1, 9)); filas.push(f);
  });
  const R = analizarJar(filas, A, 5);
  csv('jar.csv', filas, ['NombreProducto', 'Valuador', 'Rep', 'Aceptabilidad', ...A]);
  L.jar = { atributos: A, agrado: { F: R.agrado.F, p: R.agrado.p },
    penal: Object.fromEntries(A.map(a => [a, ['poco', 'mucho'].map(gr => ({ grupo: gr, n: R.todos[a][gr].n, caida: R.todos[a][gr].caida, p: R.todos[a][gr].p }))])) };
}

// ---------------------------------------------------------------- 4. pruebas de diferencia (binomial y Fisher)
L.binomial = [];
for (const [prueba, p0] of [['triangular', 1 / 3], ['duotrio', 1 / 2], ['tetrada', 1 / 3]])
  for (const n of [12, 18, 24, 30, 36, 48, 60, 100]) for (const x of [Math.round(n * p0), Math.round(n * 0.5), Math.round(n * 0.62)]) {
    L.binomial.push({ prueba, n, x, p0, p: colaSup(x, n, p0), minimo: prueba === 'triangular' ? minimoCorrectas(n, 0.05) : minimoCorrectasP(n, 0.05, p0) });
  }
L.fisher = [];
for (const [a, b, c, d] of [[18, 6, 9, 15], [12, 12, 10, 14], [20, 4, 5, 19], [7, 3, 2, 8], [30, 10, 22, 18], [3, 9, 1, 11]])
  L.fisher.push({ a, b, c, d, mayor: fisherMayor(a, b, c, d), bilateral: fisher(a, b, c, d) });
L.z2prop = [];
for (const [x1, n1, x2, n2] of [[12, 30, 5, 30], [20, 40, 18, 40], [9, 15, 2, 15], [40, 100, 25, 100], [3, 12, 9, 12]])
  L.z2prop.push({ x1, n1, x2, n2, p: z2prop(x1, n1, x2, n2) });

// ---------------------------------------------------------------- 5. Sorting (MDS de las co-ocurrencias)
{
  const prods = Array.from({ length: 8 }, (_, i) => 'S' + (i + 1));
  const hojas = [], filas = [];
  for (let v = 1; v <= 20; v++) {
    const crit = r(), g = {};
    prods.forEach((p, i) => { g[p] = crit < 0.6 ? (i < 4 ? 1 : 2) + (r() < 0.15 ? 2 : 0) : crit < 0.85 ? (i % 2) + 1 : 1 + Math.floor(r() * 3); });
    if (new Set(Object.values(g)).size === 1) g[prods[0]] = 9;
    hojas.push({ id: 'V' + v, grupos: g });
    prods.forEach(p => filas.push({ Valuador: 'V' + v, NombreProducto: p, Grupo: g[p] }));
  }
  const co = coocurrencias(prods, hojas), M = mdsSorting(prods, co);
  csv('sorting.csv', filas, ['Valuador', 'NombreProducto', 'Grupo']);
  L.sorting = { productos: prods, pct: M.pct, filas: M.filas };
}

// ---------------------------------------------------------------- 6. AFM (Napping: coordenadas centradas; Perfil Flash: estandarizadas)
for (const [clave, escalar] of [['napping', false], ['flash', true]]) {
  const prods = Array.from({ length: 8 }, (_, i) => 'N' + (i + 1));
  const base = prods.map(() => [r() * 40, r() * 30]);
  const bloques = [], cols = {};
  for (let v = 1; v <= 10; v++) {
    const nCol = escalar ? 2 + Math.floor(r() * 3) : 2;
    const cs = Array.from({ length: nCol }, (_, j) => ({ a: `V${v}_${j + 1}`, x: prods.map((_, i) => r1(base[i][j % 2] * (escalar ? 0.2 + r() * 0.1 : 1) + normal() * (escalar ? 1.5 : 6))) }));
    bloques.push({ nombre: 'V' + v, cols: cs });
    cs.forEach(c => { cols[c.a] = c.x; });
  }
  const R = afm(prods, bloques, { escalar });
  csv(clave + '.csv', prods.map((p, i) => ({ Producto: p, ...Object.fromEntries(Object.entries(cols).map(([a, x]) => [a, x[i]])) })), ['Producto', ...Object.keys(cols)]);
  L[clave] = { grupos: bloques.map(b => b.cols.length), pct: R.pct, ind: R.ind, rv: Object.fromEntries(R.grupos.map(g => [g.nombre, g.rv])) };
}

// ---------------------------------------------------------------- 7. Tiempo-intensidad (parámetros y ANOVA)
{
  const prods = ['K1', 'K2', 'K3'], puntos = [], par = [];
  const perfil = { K1: [5, 6, 26], K2: [7.4, 5, 36], K3: [8.6, 7, 50] };
  for (let v = 1; v <= 10; v++) prods.forEach(p => {
    const [im, tm, tf] = perfil[p], imax = Math.min(10, im * (0.85 + r() * 0.3)), tini = 0.8 + r() * 1.5, tmax = Math.max(tini + 1.5, tm * (0.8 + r() * 0.4)), tfin = Math.max(tmax + 6, tf * (0.8 + r() * 0.4));
    const dur = r1(tfin + 2 + r() * 4), t = [0], y = [0];
    for (let s = r1(tini); s < dur; s = r1(s + 0.5)) {
      let x = s < tmax ? imax * Math.pow(Math.max(0, s - tini) / (tmax - tini), 0.8) : s < tmax + 2 ? imax : s < tfin ? imax * Math.pow(1 - (s - tmax - 2) / (tfin - tmax - 2), 1.6) : 0;
      x = Math.max(0, Math.min(10, r1(x + (x > 0 ? (r() - 0.5) * 0.4 : 0))));
      if (x !== y[y.length - 1]) { t.push(s); y.push(x); }
    }
    t.forEach((s, i) => puntos.push({ Valuador: 'V' + v, NombreProducto: p, dur, Segundo: s, Intensidad: y[i] }));
    par.push({ Valuador: 'V' + v, NombreProducto: p, ...parametros({ dur, t, y }) });
  });
  csv('ti_puntos.csv', puntos, ['Valuador', 'NombreProducto', 'dur', 'Segundo', 'Intensidad']);
  L.ti = { parametros: par, anova: Object.fromEntries(['Imax', 'Timax', 'Ttot', 'Area'].map(k => { const A = anovaLSD(par.map(x => ({ producto: x.NombreProducto, panelista: x.Valuador, valor: x[k] }))); return [k, { F: A.F, p: A.p }]; })) };
}

// ---------------------------------------------------------------- 8. Ranking (Friedman)
{
  const prods = ['R1', 'R2', 'R3', 'R4'], u = { R1: 1, R2: 0.6, R3: 0.25, R4: -0.4 }, bloques = [], filas = [];
  for (let v = 1; v <= 40; v++) {
    const s = Object.fromEntries(prods.map(p => [p, u[p] + normal()]));
    const orden = [...prods].sort((a, b) => s[b] - s[a]), rangos = Object.fromEntries(orden.map((p, i) => [p, i + 1]));
    bloques.push({ id: 'C' + v, rangos }); filas.push({ Valuador: 'C' + v, ...rangos });
  }
  const A = analizarRanking(bloques, prods);
  csv('ranking.csv', filas, ['Valuador', ...prods]);
  L.ranking = { chi2: A.chi2, gl: A.gl, p: A.p, suma: A.suma };
}

// ---------------------------------------------------------------- 9. funciones de distribución (pF, pChi2) y t de Welch
L.distribuciones = [];
for (const [x, d1, d2] of [[0.5, 1, 10], [2.5, 3, 20], [4.1, 2, 57], [10, 5, 100], [1.2, 7, 7], [25, 1, 300], [0.01, 4, 40]]) L.distribuciones.push({ tipo: 'F', x, d1, d2, p: pF(x, d1, d2) });
for (const [x, gl] of [[0.3, 1], [3.84, 1], [7, 2], [12.5, 5], [30, 18], [112, 18], [2, 9]]) L.distribuciones.push({ tipo: 'chi2', x, d1: gl, d2: '', p: pChi2(x, gl) });
L.welch = [];
for (let k = 0; k < 6; k++) {
  const a = Array.from({ length: 8 + k * 3 }, () => r1(5 + normal() * (1 + k * 0.2))), b = Array.from({ length: 10 + k }, () => r1(5.6 + normal() * (1.5 - k * 0.1)));
  L.welch.push({ a, b, p: welch(a, b).p });
}

// ---------------------------------------------------------------- 10. GPA (Perfil de libre elección), con su propia semilla
{
  const r2 = rng(20261230);
  const prods = Array.from({ length: 6 }, (_, i) => 'L' + (i + 1));
  const lat = prods.map(() => [r2() * 4 - 2, r2() * 4 - 2]);
  const bloques = [], cols = {};
  for (let v = 1; v <= 9; v++) {
    const m = 3 + Math.floor(r2() * 6), rango = 0.5 + r2() * 2;   // cada panelista: sus descriptores y su uso de la escala
    const cs = Array.from({ length: m }, (_, j) => { const a = r2() * 2 - 1, b = r2() * 2 - 1;
      return { a: `V${v}_${j + 1}`, x: lat.map(([u, w]) => r1(entre(5 + rango * (a * u + b * w) + (r2() - 0.5) * 1.5, 0, 10))) }; });
    bloques.push({ nombre: 'V' + v, cols: cs }); cs.forEach(c => { cols[c.a] = c.x; });
  }
  const G = gpa(prods, bloques);
  csv('libre.csv', prods.map((p, i) => ({ Producto: p, ...Object.fromEntries(Object.entries(cols).map(([a, x]) => [a, x[i]])) })), ['Producto', ...Object.keys(cols)]);
  L.libre = { grupos: bloques.map(b => b.cols.length), consensoPct: G.consensoPct, pct: G.pct, escala: G.panelistas.map(x => x.escala),
    resPan: G.panelistas.map(x => x.residuoPct), resProd: G.productos.map(x => x.residuoPct), ind: G.ind };
}

// ---------------------------------------------------------------- 11. Preguntas abiertas: χ² global y χ² por celda
{
  const r3 = rng(20261231);
  const prods = ['A1', 'A2', 'A3', 'A4'], terms = ['Frutado', 'Acido', 'Madera', 'Dulce', 'Amargo', 'Floral'];
  const tabla = Object.fromEntries(prods.map((p, i) => [p, Object.fromEntries(terms.map((t, j) => [t, Math.floor(r3() * 12) + (i === j ? 10 : 0)]))]));
  const C = chi2Celdas(prods, terms, tabla);
  csv('abiertas.csv', terms.map(t => ({ Termino: t, ...Object.fromEntries(prods.map(p => [p, tabla[p][t]])) })), ['Termino', ...prods]);
  L.abiertas = { chi2: C.chi2, p: C.p, celdas: terms.flatMap(t => prods.map(p => ({ t, p, chi2: C.celdas[t][p].chi2, pv: C.celdas[t][p].p }))) };
}

// ---------------------------------------------------------------- 12. Perfil ideal: t pareada, ACP con ideales suplementarios, consistencia
{
  const r4 = rng(20270101), nor = () => Math.sqrt(-2 * Math.log(r4() || 1e-12)) * Math.cos(2 * Math.PI * r4());
  const prods = ['I1', 'I2', 'I3', 'I4', 'I5'], atr = ['Dulzor', 'Acidez', 'Frutado', 'Amargor'];
  const base = prods.map(() => atr.map(() => 2 + r4() * 6)), ideal = atr.map(() => 3 + r4() * 4);
  const C = [];
  for (let v = 1; v <= 30; v++) {
    const sesgo = nor() * 0.8, ideV = ideal.map(x => x + nor());
    prods.forEach((p, i) => {
      const y = {}, z = {}; atr.forEach((a, k) => { y[a] = r1(entre(base[i][k] + sesgo + nor(), 0, 10)); z[a] = r1(entre(ideV[k] + sesgo + nor() * 0.4, 0, 10)); });
      const dist = Math.sqrt(atr.reduce((s, a) => s + (y[a] - z[a]) ** 2, 0));
      C.push({ Valuador: 'V' + v, Producto: p, h: Math.round(entre(9 - dist * 0.8 + nor(), 1, 9)), y, z });
    });
  }
  const D = desviaciones(C, prods, atr);
  const med = Object.fromEntries(prods.map(p => [p, Object.fromEntries(atr.map(a => [a, D[p][a].y]))]));
  const Z = idealesCorregidos(C, atr);
  const A = acpConSuplementarios(prods, atr, med, Z.map(x => ({ v: x.v, x: x.z })));
  const K = consistencia(C, atr);
  csv('ideal.csv', C.map(c => ({ Valuador: c.Valuador, Producto: c.Producto, h: c.h, ...Object.fromEntries(atr.flatMap(a => [[a, c.y[a]], [a + '_ideal', c.z[a]]])) })), ['Valuador', 'Producto', 'h', ...atr.flatMap(a => [a, a + '_ideal'])]);
  L.ideal = { atributos: atr, productos: prods, t: prods.flatMap(p => atr.map(a => ({ p, a, t: D[p][a].t, pv: D[p][a].p }))),
    pct: A.pct, ind: A.ind, sup: A.sup, r: K.map(k => ({ v: k.v, r: k.r })) };
}

writeFileSync(join(AQUI, 'libresense.json'), JSON.stringify(L, null, 1));
console.log('Listo: datos en validacion/datos/ y resultados de LibreSense en validacion/libresense.json');
