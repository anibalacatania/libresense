// Perfil ideal (Ideal Profile Method; Worch y Punter, cap. 4 de Varela y Ares, eds., 2014): para cada muestra y cada
// atributo, el consumidor puntúa la intensidad que percibe (y) y la que querría (z, su ideal), en la misma escala, y su
// agrado (h). Notación del capítulo: y[j][p][a], z[j][p][a], h[j][p].
// Cálculos:
//   · desviación del ideal por producto y atributo (y − z), con prueba t pareada (las "soluciones rápidas", 4.5.1);
//   · espacio sensorial (ACP normado de las medias percibidas) con los ideales proyectados como suplementarios,
//     corregidos por el uso de la escala de cada consumidor (z̃ = z̄j − ȳj + ȳ; 4.2.4 y base del IdMap, 4.4.1);
//   · consistencia hedónica simplificada: correlación, para cada consumidor, entre su agrado y la distancia de cada
//     producto (como lo percibió) a su propio ideal; con ideales consistentes debería ser negativa (ec. 4.1);
//   · penalidades sobre las desviaciones, como en JAR (el capítulo propone aplicarles los métodos de JAR).
// Validado contra R (t.test pareada y FactoMineR::PCA con ind.sup): ver validacion/.
import { jacobi, pF, anova2 } from './analisis.js';
import { welch } from './cata.js';

export const CLAVE_IDEAL = a => `${a}|ideal`;
const media = x => (x.length ? x.reduce((s, y) => s + y, 0) / x.length : null);
const ordenar = a => [...a].sort((x, y) => String(x).localeCompare(String(y), 'es', { numeric: true }));

// filas: [{ Valuador, Producto, h, y: { a }, z: { a } }] (una por evaluación; las repeticiones se promedian por consumidor)
export function porConsumidor(filas, atributos) {
  const acc = {};
  filas.forEach(f => {
    const k = `${f.Valuador}|${f.Producto}`;
    const o = (acc[k] = acc[k] || { Valuador: f.Valuador, Producto: f.Producto, h: [], y: {}, z: {} });
    if (Number.isFinite(f.h)) o.h.push(f.h);
    atributos.forEach(a => { if (Number.isFinite(f.y[a])) (o.y[a] = o.y[a] || []).push(f.y[a]); if (Number.isFinite(f.z[a])) (o.z[a] = o.z[a] || []).push(f.z[a]); });
  });
  return Object.values(acc).map(o => ({ Valuador: o.Valuador, Producto: o.Producto, h: media(o.h),
    y: Object.fromEntries(atributos.map(a => [a, o.y[a] ? media(o.y[a]) : null])), z: Object.fromEntries(atributos.map(a => [a, o.z[a] ? media(o.z[a]) : null])) }));
}

// prueba t de una muestra (de las diferencias pareadas) contra 0, bilateral
export function tPareada(d) {
  const n = d.length; if (n < 2) return { n, media: n ? d[0] : null, t: null, p: null };
  const m = media(d), sd = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1));
  if (!(sd > 1e-12)) return { n, media: m, t: null, p: m === 0 ? 1 : 0 };
  const t = m / (sd / Math.sqrt(n));
  return { n, media: m, t, p: pF(t * t, 1, n - 1) };
}

// por producto y atributo: media percibida, media ideal y desviación (percibido − ideal) con t pareada
export function desviaciones(C, productos, atributos) {
  const out = {};
  productos.forEach(p => {
    out[p] = {};
    const cs = C.filter(c => c.Producto === p);
    atributos.forEach(a => {
      const ok = cs.filter(c => c.y[a] != null && c.z[a] != null);
      const T = tPareada(ok.map(c => c.y[a] - c.z[a]));
      out[p][a] = { y: media(ok.map(c => c.y[a])), z: media(ok.map(c => c.z[a])), d: T.media, t: T.t, p: T.p, n: T.n };
    });
  });
  return out;
}

// ideal medio de cada consumidor, corregido por su uso de la escala: z̃j·a = z̄j·a − (ȳj·a − ȳ··a)
export function idealesCorregidos(C, atributos) {
  const yTot = Object.fromEntries(atributos.map(a => [a, media(C.filter(c => c.y[a] != null).map(c => c.y[a]))]));
  return ordenar([...new Set(C.map(c => c.Valuador))]).map(v => {
    const cs = C.filter(c => c.Valuador === v), z = {};
    for (const a of atributos) {
      const zz = cs.filter(c => c.z[a] != null).map(c => c.z[a]), yy = cs.filter(c => c.y[a] != null).map(c => c.y[a]);
      if (!zz.length || !yy.length) return null;
      z[a] = media(zz) - (media(yy) - yTot[a]);
    }
    return { v, z };
  }).filter(Boolean);
}

// ACP normado de las medias percibidas (productos × atributos), como FactoMineR::PCA(scale.unit = TRUE), con filas
// suplementarias proyectadas: sups = [{ v, x: { a } }]
export function acpConSuplementarios(productos, atributos, medias, sups = []) {
  const n = productos.length; if (n < 3) return null;
  const cols = [];
  for (const a of atributos) {
    const x = productos.map(p => medias[p][a]); const m = x.reduce((s, y) => s + y, 0) / n;
    const sd = Math.sqrt(x.reduce((s, y) => s + (y - m) ** 2, 0) / n);
    if (sd > 1e-9) cols.push({ a, m, sd, z: x.map(y => (y - m) / sd) });
  }
  if (cols.length < 2) return null;
  const R = cols.map(ci => cols.map(cj => ci.z.reduce((s, x, k) => s + x * cj.z[k], 0) / n));   // correlaciones (A × A)
  const { valores, vectores } = jacobi(R);
  if (!(valores[1] > 1e-10)) return null;
  const proy = zs => [0, 1].map(d => zs.reduce((s, x, k) => s + x * vectores[d][k], 0));
  const ind = productos.map((p, i) => { const [x, y] = proy(cols.map(c => c.z[i])); return { v: p, x, y }; });
  const sup = sups.map(s => { const [x, y] = proy(cols.map(c => ((s.x[c.a] ?? c.m) - c.m) / c.sd)); return { v: s.v, x, y }; });
  const vars = cols.map((c, k) => ({ a: c.a, x: vectores[0][k] * Math.sqrt(valores[0]), y: vectores[1][k] * Math.sqrt(valores[1]) }));
  const total = cols.length;
  return { ind, sup, vars, pct: [100 * valores[0] / total, 100 * valores[1] / total] };
}

// correlación de Pearson
export const correlacion = (a, b) => { const n = a.length; if (n < 3) return null; const ma = media(a), mb = media(b);
  let sab = 0, saa = 0, sbb = 0; a.forEach((x, i) => { sab += (x - ma) * (b[i] - mb); saa += (x - ma) ** 2; sbb += (b[i] - mb) ** 2; });
  return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : null; };

// consistencia hedónica simplificada: para cada consumidor, r(agrado, distancia al propio ideal) sobre sus productos
export function consistencia(C, atributos) {
  return ordenar([...new Set(C.map(c => c.Valuador))]).map(v => {
    const cs = C.filter(c => c.Valuador === v && c.h != null && atributos.every(a => c.y[a] != null && c.z[a] != null));
    const dist = cs.map(c => Math.sqrt(atributos.reduce((s, a) => s + (c.y[a] - c.z[a]) ** 2, 0)));
    return { v, n: cs.length, r: correlacion(cs.map(c => c.h), dist) };
  }).filter(x => x.r != null);
}

// penalidades: para cada atributo, consumidores×productos que se pasan del ideal (y − z > u), se quedan cortos (< −u)
// o están cerca (|y − z| ≤ u); caída del agrado respecto de "cerca" (t de Welch), ponderada por el porcentaje
export function penalidades(C, atributos, u = 1) {
  return atributos.map(a => {
    const ok = C.filter(c => c.h != null && c.y[a] != null && c.z[a] != null), N = ok.length;
    const g = { poco: [], justo: [], mucho: [] };
    ok.forEach(c => { const d = c.y[a] - c.z[a]; g[d < -u ? 'poco' : d > u ? 'mucho' : 'justo'].push(c.h); });
    const mj = media(g.justo);
    const grupo = k => { const pct = N ? g[k].length / N : 0, m = media(g[k]), caida = m != null && mj != null ? mj - m : null;
      return { n: g[k].length, pct, media: m, caida, ponderada: caida == null ? null : caida * pct, p: g[k].length >= 2 && g.justo.length >= 2 ? welch(g.justo, g[k]).p : null }; };
    return { a, N, justo: { n: g.justo.length, pct: N ? g.justo.length / N : 0, media: mj }, poco: grupo('poco'), mucho: grupo('mucho') };
  });
}

// agrado por producto con ANOVA (producto + consumidor)
export function agradoIdeal(C, productos) {
  const ok = C.filter(c => c.h != null);
  const r = anova2(ok.map(c => ({ p: c.Producto, v: c.Valuador, y: c.h })));
  return { medias: Object.fromEntries(productos.map(p => { const x = ok.filter(c => c.Producto === p).map(c => c.h); return [p, { n: x.length, media: media(x) }]; })), F: r.F, p: r.p };
}
