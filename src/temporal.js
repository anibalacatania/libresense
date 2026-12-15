// Técnicas temporales: TDS (Temporal Dominance of Sensations) y TCATA (Temporal Check-All-That-Apply).
// Cada evaluación se guarda como un registro { dur, t: [...], a: [...], on: [...] }:
//   dur = segundos desde "Empezar" hasta el final; t[i] = segundo del i-ésimo toque; a[i] = atributo tocado;
//   on[i] (solo TCATA) = true si lo marcó, false si lo desmarcó. En TDS cada toque cambia la sensación dominante.
// Todo el análisis se hace acá, sin R.

// intervalos [{ a, ini, fin }] de un registro
export function intervalos(reg, modo) {
  const t = reg.t || [], a = reg.a || [], on = reg.on || [], dur = Number(reg.dur) || 0;
  const out = [];
  if (modo === 'tds') {
    let act = null, desde = 0;
    for (let i = 0; i < t.length; i++) {
      if (a[i] === act) continue;
      if (act != null && t[i] > desde) out.push({ a: act, ini: desde, fin: t[i] });
      act = a[i]; desde = t[i];
    }
    if (act != null && dur > desde) out.push({ a: act, ini: desde, fin: dur });
  } else {
    const abiertos = {};
    for (let i = 0; i < t.length; i++) {
      if (on[i]) { if (abiertos[a[i]] == null) abiertos[a[i]] = t[i]; }
      else if (abiertos[a[i]] != null) { if (t[i] > abiertos[a[i]]) out.push({ a: a[i], ini: abiertos[a[i]], fin: t[i] }); delete abiertos[a[i]]; }
    }
    Object.entries(abiertos).forEach(([x, ini]) => { if (dur > ini) out.push({ a: x, ini, fin: dur }); });
  }
  return out.sort((x, y) => x.ini - y.ini);
}

// ventana de tiempo de un registro: absoluta [0, dur] o estandarizada desde el primer toque hasta el final
// (como se acostumbra en TDS: Pineau et al. 2009; Lenfant et al. 2009)
export function ventana(reg, estandarizar) {
  const dur = Number(reg.dur) || 0;
  const t0 = estandarizar && reg.t && reg.t.length ? Math.min(...reg.t) : 0;
  return [t0, dur];
}

// curvas: proporción de evaluaciones en las que cada atributo es dominante (TDS) o está marcado (TCATA) en cada instante
export function curvas(regs, atributos, modo, { estandarizar = false, puntos = 101, tMax = null } = {}) {
  const validos = regs.filter(r => { const [w0, w1] = ventana(r, estandarizar); return w1 > w0; });
  const fin = estandarizar ? 1 : (tMax || Math.max(1, ...validos.map(r => Number(r.dur) || 0)));
  const x = Array.from({ length: puntos }, (_, i) => (fin * i) / (puntos - 1));
  const cuenta = Object.fromEntries(atributos.map(k => [k, new Array(puntos).fill(0)]));
  validos.forEach(r => {
    const [w0, w1] = ventana(r, estandarizar);
    intervalos(r, modo).forEach(iv => {
      if (!cuenta[iv.a]) return;
      for (let i = 0; i < puntos; i++) {
        const s = estandarizar ? (i === puntos - 1 ? w1 : w0 + x[i] * (w1 - w0)) : x[i];
        // lo que sigue activo hasta el final de la evaluación cuenta también en ese último instante
        if (s >= iv.ini && (s < iv.fin || (s === iv.fin && iv.fin >= w1))) cuenta[iv.a][i]++;
      }
    });
  });
  const n = validos.length;
  const prop = Object.fromEntries(atributos.map(k => [k, cuenta[k].map(c => (n ? c / n : 0))]));
  return { x, n, prop, cuenta, fin };
}

// media móvil centrada (ventana impar de k puntos); suaviza las curvas sin correrlas
export function suavizar(v, k = 5) {
  if (k <= 1) return v;
  const h = Math.floor(k / 2);
  return v.map((_, i) => { let s = 0, m = 0; for (let j = i - h; j <= i + h; j++) if (j >= 0 && j < v.length) { s += v[j]; m++; } return s / m; });
}

// TDS: nivel de azar P0 = 1/k y nivel de significación Ps = P0 + z·√(P0(1−P0)/n) (Pineau et al. 2009), unilateral
export function nivelesTDS(k, n, z = 1.645) {
  const p0 = k ? 1 / k : 0;
  return { p0, ps: n ? p0 + z * Math.sqrt((p0 * (1 - p0)) / n) : null };
}

// resumen por atributo: % de evaluaciones en que aparece, duración media (s) y % medio del tiempo
export function resumen(regs, atributos, modo) {
  const out = Object.fromEntries(atributos.map(k => [k, { veces: 0, seg: 0, frac: 0 }]));
  let n = 0;
  regs.forEach(r => {
    const [w0, w1] = ventana(r, modo === 'tds');
    if (!(w1 > w0)) return;
    n++;
    const vistos = new Set();
    intervalos(r, modo).forEach(iv => {
      if (!out[iv.a]) return;
      const d = Math.max(0, Math.min(iv.fin, w1) - Math.max(iv.ini, w0));
      out[iv.a].seg += d; out[iv.a].frac += d / (w1 - w0); vistos.add(iv.a);
    });
    vistos.forEach(k => out[k].veces++);
  });
  atributos.forEach(k => { const o = out[k]; o.pVeces = n ? o.veces / n : 0; o.segMedio = n ? o.seg / n : 0; o.fracMedia = n ? o.frac / n : 0; });
  return { n, porAtributo: out };
}

// ---- pruebas para comparar dos vinos en cada instante
const lf = (() => { const c = [0]; return k => { while (c.length <= k) c.push(c[c.length - 1] + Math.log(c.length)); return c[k]; }; })();
// prueba exacta de Fisher bilateral para la tabla [[a, b], [c, d]]
export function fisher(a, b, c, d) {
  const n = a + b + c + d, r1 = a + b, c1 = a + c;
  const p = x => Math.exp(lf(r1) + lf(n - r1) + lf(c1) + lf(n - c1) - lf(n) - lf(x) - lf(r1 - x) - lf(c1 - x) - lf(n - r1 - c1 + x));
  const lo = Math.max(0, r1 + c1 - n), hi = Math.min(r1, c1), p0 = p(a);
  let s = 0; for (let x = lo; x <= hi; x++) { const px = p(x); if (px <= p0 * (1 + 1e-7)) s += px; }
  return Math.min(1, s);
}
// diferencia de dos proporciones, prueba z bilateral
export function z2prop(x1, n1, x2, n2) {
  if (!n1 || !n2) return 1;
  const p = (x1 + x2) / (n1 + n2), se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2));
  if (!se) return 1;
  const z = Math.abs(x1 / n1 - x2 / n2) / se;
  return 2 * (1 - normal(z));
}
function normal(z) { // Φ(z), Abramowitz-Stegun 26.2.17
  const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
// curvas de diferencia A − B con la significación en cada instante (TDS: prueba z; TCATA: Fisher, como Castura et al. 2016)
export function comparar(cA, cB, atributos, modo, alfa = 0.05) {
  const out = {};
  atributos.forEach(k => {
    const d = cA.prop[k].map((p, i) => p - cB.prop[k][i]);
    const sig = cA.cuenta[k].map((x1, i) => {
      const x2 = cB.cuenta[k][i];
      const p = modo === 'tds' ? z2prop(x1, cA.n, x2, cB.n) : fisher(x1, cA.n - x1, x2, cB.n - x2);
      return p <= alfa;
    });
    out[k] = { d, sig, algun: sig.some(Boolean) };
  });
  return out;
}
