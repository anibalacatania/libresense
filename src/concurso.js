// Cálculo de resultados de un concurso de vinos según la Norma OIV (arts. 13 y 14).
import { fichaDe, MEDALLAS_OIV } from './tecnicas.js';

// nota de un jurado para una muestra: suma de la ficha; "eliminado por defecto mayor" = 0
export function notaJurado(ficha, valores) {
  if (!valores) return null;
  if (Number(valores._elim) === 1) return { total: 0, elim: true };
  let total = 0;
  for (const f of ficha.filas) { const x = Number(valores[f.k]); if (!(x >= 0)) return null; total += x; }
  return { total, elim: false };
}

// opciones: descartar7 = eliminar las notas que difieren en 7 puntos o más del promedio (recomendado por la norma);
// porCategoria = el límite del 30 % de recompensas se aplica dentro de cada categoría
export function resultadosConcurso(est, priv, respuestas, { descartar7 = true, porCategoria = false } = {}) {
  const ficha = fichaDe(est);
  const cats = (est.concurso && est.concurso.categorias) || {};
  const jurados = est.panelistas;
  const muestras = {};   // por número de servicio
  priv.filas.forEach(d => {
    if (!muestras[d.CodigoProducto]) muestras[d.CodigoProducto] = { codigo: d.CodigoProducto, vino: d.NombreProducto, sesion: d.Sesion, orden: d.Orden, categoria: cats[d.CodigoProducto] || '', notas: {} };
  });
  respuestas.forEach(r => {
    const m = muestras[r.CodigoProducto]; if (!m) return;
    const n = notaJurado(ficha, r.valores); if (!n) return;
    m.notas[r.Valuador] = { ...n, obs: (r.valores && r.valores._obs) || '' };
  });
  const lista = Object.values(muestras).map(m => {
    const vals = Object.values(m.notas).map(x => x.total);
    const elim = Object.values(m.notas).filter(x => x.elim).length;
    const prom0 = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    // regla de los 7 puntos: se descarta de a una la nota más alejada del promedio mientras se aparte 7 puntos o más,
    // recalculando el promedio cada vez (así un 0 de "eliminado" no arrastra el promedio y hace descartar a todos los demás)
    let quedan = Object.entries(m.notas).map(([v, x]) => [v, x.total]); const descartadas = [];
    if (descartar7) {
      while (quedan.length > 2) {
        const pr = quedan.reduce((a, [, x]) => a + x, 0) / quedan.length;
        let peor = 0; quedan.forEach(([, x], i) => { if (Math.abs(x - pr) > Math.abs(quedan[peor][1] - pr)) peor = i; });
        if (Math.abs(quedan[peor][1] - pr) < 7) break;
        descartadas.push(quedan[peor][0]); quedan.splice(peor, 1);
      }
    }
    const usadas = quedan.map(([, x]) => x);
    const nota = usadas.length ? usadas.reduce((a, b) => a + b, 0) / usadas.length : null;
    return { ...m, n: vals.length, completo: vals.length === jurados.length, elim, promedioBruto: prom0, descartadas, nota };
  });
  // recompensas: nota ≥ 80, menos de 2 jurados que lo eliminaron; como máximo el 30 % de las muestras presentadas
  const grupos = {};
  lista.forEach(m => { const g = porCategoria ? (m.categoria || 'Sin categoría') : '_'; (grupos[g] = grupos[g] || []).push(m); });
  Object.values(grupos).forEach(g => {
    const cupo = Math.floor(g.length * 0.3);
    const candidatas = g.filter(m => m.nota != null && m.elim < 2 && m.nota >= 80).sort((a, b) => b.nota - a.nota);
    candidatas.forEach((m, i) => {
      const med = MEDALLAS_OIV.find(([, min]) => m.nota >= min);
      if (i < cupo) m.medalla = med[0];
      else { m.medalla = ''; m.fueraDeCupo = med[0]; }
    });
    // empate en el límite del cupo: se avisa (la norma no dice cómo desempatar)
    if (candidatas.length > cupo && cupo > 0 && Math.abs(candidatas[cupo].nota - candidatas[cupo - 1].nota) < 1e-9) candidatas[cupo].empateCupo = true;
    g.cupo = cupo;
  });
  lista.forEach(m => { if (m.medalla == null) m.medalla = ''; if (m.elim >= 2) m.motivo = 'Eliminado por 2 o más jurados'; else if (m.nota != null && m.nota < 80) m.motivo = 'Menos de 80 puntos'; });
  lista.sort((a, b) => (b.nota ?? -1) - (a.nota ?? -1));
  const cupos = Object.fromEntries(Object.entries(grupos).map(([g, x]) => [g, { muestras: x.length, cupo: x.cupo }]));
  // jurados: nota media y cuántas veces se descartó su nota (para ver quién se aparta del resto)
  const porJurado = jurados.map(v => {
    const ns = lista.filter(m => m.notas[v]);
    return { v, n: ns.length, media: ns.length ? ns.reduce((a, m) => a + m.notas[v].total, 0) / ns.length : null,
      descartadas: lista.filter(m => m.descartadas.includes(v)).length, eliminadas: ns.filter(m => m.notas[v].elim).length };
  });
  return { ficha, muestras: lista, cupos, porJurado, total: lista.length };
}
