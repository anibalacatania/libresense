// Desempeño de los panelistas en técnicas con puntajes (ADC, RATA, JAR…), como en PanelCheck o SensoMineR::panelperf:
//   discriminación: para cada atributo, ANOVA de un factor (vino) con las repeticiones del panelista como error → p
//   repetibilidad:  cuadrado medio del error (MSE) de ese ANOVA; más chico = más repetible (se compara con la mediana del panel)
//   acuerdo:        correlación entre las medias por vino del panelista y las del resto del panel (sin él)
// Sin repeticiones no hay error dentro del panelista: queda solo el acuerdo.
import { pF } from './analisis.js';

const media = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
function pearson(x, y) {
  const n = x.length; if (n < 3) return null;
  const mx = media(x), my = media(y);
  let sxy = 0, sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; }
  return sx > 0 && sy > 0 ? sxy / Math.sqrt(sx * sy) : null;
}
const mediana = a => { const b = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); if (!b.length) return null; const m = Math.floor(b.length / 2); return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };

// filas: { Valuador, NombreProducto, [atributo]: número }
export function desempenoPanel(filas, atributos, alfa = 0.05) {
  const ok = filas.filter(f => f.NombreProducto && f.NombreProducto !== 'IDEAL');
  const vinos = [...new Set(ok.map(f => f.NombreProducto))];
  const panelistas = [...new Set(ok.map(f => f.Valuador))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const val = (f, a) => { const v = Number(f[a]); return isFinite(v) && f[a] !== '' && f[a] != null ? v : null; };
  // sumas por vino y atributo, para las medias del resto del panel
  const tot = {}; vinos.forEach(v => { tot[v] = {}; atributos.forEach(a => { tot[v][a] = { s: 0, n: 0 }; }); });
  ok.forEach(f => atributos.forEach(a => { const x = val(f, a); if (x != null) { tot[f.NombreProducto][a].s += x; tot[f.NombreProducto][a].n++; } }));
  const res = {};
  panelistas.forEach(p => {
    const mias = ok.filter(f => f.Valuador === p);
    const porAtr = {};
    atributos.forEach(a => {
      const grupos = {}; mias.forEach(f => { const x = val(f, a); if (x != null) (grupos[f.NombreProducto] = grupos[f.NombreProducto] || []).push(x); });
      const vs = Object.keys(grupos), todos = vs.flatMap(v => grupos[v]), N = todos.length, k = vs.length;
      let F = null, p_ = null, mse = null;
      if (k >= 2 && N > k) {
        const m = media(todos); let ssB = 0, ssW = 0;
        vs.forEach(v => { const mv = media(grupos[v]); ssB += grupos[v].length * (mv - m) ** 2; grupos[v].forEach(x => { ssW += (x - mv) ** 2; }); });
        mse = ssW / (N - k);
        F = mse > 0 ? (ssB / (k - 1)) / mse : (ssB > 0 ? Infinity : 0);
        p_ = mse > 0 ? pF(F, k - 1, N - k) : (ssB > 0 ? 0 : 1);
      }
      // acuerdo con el resto del panel (medias por vino sin este panelista)
      const xs = [], ys = [];
      vs.forEach(v => { const t = tot[v][a], s = grupos[v].reduce((q, x) => q + x, 0), n = grupos[v].length; if (t.n - n > 0) { xs.push(s / n); ys.push((t.s - s) / (t.n - n)); } });
      porAtr[a] = { F, p: p_, mse, r: pearson(xs, ys), k, N };
    });
    res[p] = { porAtr, evaluaciones: mias.length };
  });
  // resumen por panelista, comparado con el panel
  const conReps = panelistas.some(p => atributos.some(a => res[p].porAtr[a].p != null));
  const medMse = Object.fromEntries(atributos.map(a => [a, mediana(panelistas.map(p => res[p].porAtr[a].mse))]));
  panelistas.forEach(p => {
    const R = res[p], ps = atributos.map(a => R.porAtr[a].p).filter(x => x != null);
    R.discrimina = ps.length ? ps.filter(x => x <= alfa).length / ps.length : null;
    const rel = atributos.map(a => (R.porAtr[a].mse != null && medMse[a] > 0 ? R.porAtr[a].mse / medMse[a] : null)).filter(x => x != null);
    R.repetibilidad = rel.length ? media(rel) : null;     // 1 = como la mediana del panel; > 1 = menos repetible
    const rs = atributos.map(a => R.porAtr[a].r).filter(x => x != null);
    R.acuerdo = rs.length ? media(rs) : null;
    R.alertas = [];
    if (R.acuerdo != null && R.acuerdo < 0.5) R.alertas.push('poco acuerdo con el panel');
    if (R.discrimina != null && R.discrimina < 0.25) R.alertas.push('discrimina poco');
    if (R.repetibilidad != null && R.repetibilidad > 1.75) R.alertas.push('poco repetible');
  });
  return { panelistas, vinos, conReps, res, alfa };
}
