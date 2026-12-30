// Análisis Procrustes Generalizado (GPA; Gower, 1975; escalado de Ten Berge, 1977), el análisis clásico del
// Perfil de libre elección (Tárrega y Tarancón, cap. 6 de Varela y Ares, eds., 2014).
// Cada panelista es una matriz (productos × sus propios descriptores). Pasos: centrar (traslación), escalar cada
// configuración (isotrópico) y rotar/reflejar para acercarla al consenso; el consenso es el promedio.
// Validado contra FactoMineR::GPA (ver pruebas/datos/gpa_r.json).
import { jacobi } from './analisis.js';

const ceros = (n, m) => Array.from({ length: n }, () => Array(m).fill(0));
const mult = (A, B) => A.map(f => B[0].map((_, j) => f.reduce((s, x, k) => s + x * B[k][j], 0)));
const tras = A => A[0].map((_, j) => A.map(f => f[j]));
const norma2 = A => A.reduce((s, f) => s + f.reduce((t, x) => t + x * x, 0), 0);
const traza = A => A.reduce((s, f, i) => s + f[i], 0);

// SVD de una matriz cuadrada chica a partir de A'A (Jacobi): A = U S V'. Completa U con Gram-Schmidt si hay ceros.
function svd(A) {
  const q = A.length;
  const { valores, vectores } = jacobi(mult(tras(A), A));   // vectores[k] = k-ésimo autovector (fila)
  const V = vectores.map(v => v.slice()), U = [], S = [];
  for (let k = 0; k < q; k++) {
    const s = Math.sqrt(Math.max(0, valores[k])); S.push(s);
    U.push(s > 1e-10 ? A.map(f => f.reduce((t, x, j) => t + x * V[k][j], 0) / s) : null);
  }
  for (let k = 0; k < q; k++) if (!U[k]) {         // completar una base ortonormal
    for (let e = 0; e < q; e++) {
      const u = Array(q).fill(0); u[e] = 1;
      U.forEach(w => { if (w) { const d = w.reduce((t, x, i) => t + x * u[i], 0); w.forEach((x, i) => { u[i] -= d * x; }); } });
      const nn = Math.hypot(...u); if (nn > 1e-6) { U[k] = u.map(x => x / nn); break; }
    }
  }
  return { U, S, V };   // U[k], V[k]: vectores (como filas)
}
// rotación ortogonal R que minimiza ‖X R − Y‖ (X, Y: n × q): X'Y = U S V' → R = U V'
function rotacion(X, Y) {
  const { U, V } = svd(mult(tras(X), Y));
  const q = U.length;
  return Array.from({ length: q }, (_, i) => Array.from({ length: q }, (_, j) => U.reduce((s, u, k) => s + u[i] * V[k][j], 0)));
}

// bloques: [{ nombre, cols: [{ a, x: [valor por producto] }] }]; productos: nombres de las filas
export function gpa(productos, bloques, { iter = 1000, tol = 1e-15 } = {}) {
  const n = productos.length;
  if (n < 3) return null;
  // 1) traslación: centrar cada descriptor; se descartan los que no varían
  const B = bloques.map(b => {
    const cols = b.cols.map(c => { const m = c.x.reduce((s, y) => s + y, 0) / n; return { a: c.a, x: c.x, v: c.x.map(y => y - m) }; })
      .filter(c => c.v.some(y => Math.abs(y) > 1e-9));
    return { nombre: b.nombre, cols };
  }).filter(b => b.cols.length);
  const K = B.length;
  if (K < 2) return null;
  // cada configuración, en coordenadas de su propio espacio (n × n): misma geometría, misma cantidad de columnas para todos
  const X0 = B.map(b => {
    const M = b.cols.map(c => c.v);                       // m × n
    const G = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => M.reduce((s, c) => s + c[i] * c[j], 0)));
    const { valores, vectores } = jacobi(G);
    return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, k) => (valores[k] > 1e-12 ? Math.sqrt(valores[k]) * vectores[k][i] : 0)));
  });
  const tam = X0.map(norma2);                            // tamaño inicial de cada configuración
  const S = tam.reduce((s, t) => s + t, 0);
  // 2) se normaliza cada una a la misma suma de cuadrados (S/K); ρk multiplica a esa versión normalizada
  const Xn = X0.map((X, k) => X.map(f => f.map(y => y * Math.sqrt(S / K / tam[k]))));
  let rho = Array(K).fill(1), A = Xn.map(X => X.map(f => f.slice()));
  const consenso = () => { const Y = ceros(n, n); A.forEach((X, k) => X.forEach((f, i) => f.forEach((y, j) => { Y[i][j] += rho[k] * y / K; }))); return Y; };
  const residuo = Y => A.reduce((s, X, k) => s + X.reduce((t, f, i) => t + f.reduce((u, y, j) => u + (rho[k] * y - Y[i][j]) ** 2, 0), 0), 0);
  let Y = consenso(), r0 = residuo(Y), it = 0;
  for (; it < iter; it++) {
    // 3) rotación de cada configuración hacia el consenso de las demás
    for (let k = 0; k < K; k++) {
      const Yk = Y.map((f, i) => f.map((y, j) => (K * y - rho[k] * A[k][i][j]) / (K - 1)));
      A[k] = mult(A[k], rotacion(A[k], Yk));
      Y = consenso();
    }
    // 4) escalado (Ten Berge, 1977): ρ ∝ primer autovector de C[k][l] = tr(Ak' Al), con Σ ρk² = K
    const C = A.map(Xk => A.map(Xl => traza(mult(tras(Xk), Xl))));
    const { vectores } = jacobi(C);
    let v = vectores[0]; if (v.reduce((s, x) => s + x, 0) < 0) v = v.map(x => -x);
    const nv = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
    rho = v.map(x => Math.sqrt(K) * x / nv);
    Y = consenso();
    const r1 = residuo(Y);
    if (Math.abs(r0 - r1) < tol * S) { r0 = r1; break; }
    r0 = r1;
  }
  // consenso a sus ejes principales (ACP del consenso)
  const GY = mult(Y, tras(Y));
  const { valores, vectores } = jacobi(GY);
  const total = valores.reduce((s, x) => s + Math.max(0, x), 0);
  const dims = valores.map(l => Math.max(0, l));
  const coord = (i, d) => Math.sqrt(dims[d]) * vectores[d][i];
  const ind = productos.map((p, i) => ({ v: p, x: coord(i, 0), y: coord(i, 1) }));
  // factores de escala respecto de la configuración original (> 1: se estiró, usó un rango más chico de la escala)
  const escala = rho.map((r, k) => r * Math.sqrt(S / K / tam[k]));
  // descomposición de la suma de cuadrados (PANOVA): consenso vs. residuo, por panelista y por producto
  const sumaTotal = A.reduce((s, X, k) => s + rho[k] ** 2 * norma2(X), 0);
  const sumaCons = K * norma2(Y);
  const resPan = A.map((X, k) => X.reduce((t, f, i) => t + f.reduce((u, y, j) => u + (rho[k] * y - Y[i][j]) ** 2, 0), 0));
  const resProd = productos.map((_, i) => A.reduce((s, X, k) => s + X[i].reduce((u, y, j) => u + (rho[k] * y - Y[i][j]) ** 2, 0), 0));
  const resTot = resPan.reduce((s, x) => s + x, 0);
  // correlación de cada descriptor (original) con las dimensiones del consenso
  const cor = (a, b) => { const ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
    let sab = 0, saa = 0, sbb = 0; a.forEach((x, i) => { sab += (x - ma) * (b[i] - mb); saa += (x - ma) ** 2; sbb += (b[i] - mb) ** 2; });
    return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0; };
  const d1 = ind.map(p => p.x), d2 = ind.map(p => p.y);
  const vars = B.flatMap(b => b.cols.map(c => ({ a: c.a, grupo: b.nombre, x: cor(c.x, d1), y: cor(c.x, d2) })));
  return {
    ind, vars, pct: dims.slice(0, Math.min(n - 1, 5)).map(l => (100 * l) / total),
    consensoPct: (100 * sumaCons) / sumaTotal,
    panelistas: B.map((b, k) => ({ nombre: b.nombre, n: b.cols.length, escala: escala[k], residuo: resPan[k], residuoPct: (100 * resPan[k]) / resTot })),
    productos: productos.map((p, i) => ({ v: p, residuo: resProd[i], residuoPct: (100 * resProd[i]) / resTot })),
    iteraciones: it + 1, consensoMat: Y,
  };
}

// prueba de permutaciones (Wakeling, Raats y MacFie, 1992): se mezclan las filas de cada panelista al azar;
// p = proporción de mezclas con un consenso igual o mayor que el observado
export function permutacionGPA(productos, bloques, obs, { veces = 200, azar = Math.random } = {}) {
  let mayores = 0, hechas = 0;
  const n = productos.length;
  for (let t = 0; t < veces; t++) {
    const mez = bloques.map(b => {
      const p = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
      return { nombre: b.nombre, cols: b.cols.map(c => ({ a: c.a, x: p.map(i => c.x[i]) })) };
    });
    const r = gpa(productos, mez, { iter: 60, tol: 1e-7 });
    if (!r) continue;
    hechas++; if (r.consensoPct >= obs - 1e-9) mayores++;
  }
  return hechas ? { p: (mayores + 1) / (hechas + 1), veces: hechas } : null;
}
