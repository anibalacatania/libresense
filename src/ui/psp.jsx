// Posicionamiento sensorial polarizado (PSP; Teillet, cap. 10 de Varela y Ares, eds., 2014): cada muestra se compara
// con unos productos de referencia fijos ("polos", identificados con letras A, B, C…).
//   · escala continua: para cada polo, de 0 = igual a 10 = totalmente distinto → valores { A: d, B: d, … }
//   · triádica: a qué polo se parece más y a cuál menos → valores { mas: 'A', menos: 'C' }
// Análisis como en el apéndice 10.A: escala → similitud (10 − d) por polo como "meta-descriptores" y AFM con cada
// panelista como grupo, centrado (FactoMineR::MFA, type = "c"); triádica → tabla muestras × (A+, A−, …) y análisis
// de correspondencias (FactoMineR::CA). Ambos cálculos ya están validados contra R (Napping y CATA).
// Los nombres de los polos van en el diseño privado (parametros.polos); el estudio público solo tiene las letras.
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { tx } from '../i18n.js';
import { afm, analizar } from '../analisis.js';
import { correspondencias } from '../cata.js';
import { Mensaje, btn, aCSV, descargar, fmt, fmtP } from './comun.jsx';
import { Biplot } from './analisis.jsx';
import { MapaCA } from './cata.jsx';

export const LETRAS_POLOS = 'ABCDEFGH';
export const esCiego = v => / \(polo [A-H]\)$/.test(String(v));
export const nombreCiego = (n, l) => `${n} (polo ${l})`;

// ------------------------------------------------------------------ panelista
export function EvaluacionPSP({ polos, modo, valores, cambiar, faltan = [] }) {
  if (modo === 'triadica') {
    const fila = (k, titulo, color) => (
      <div className={`rounded-xl p-4 border-2 ${faltan.includes(k) ? 'border-red-400 bg-red-500/10' : 'border-white/20 bg-white/5'}`}>
        <p className="text-white font-semibold text-lg mb-3">{titulo}</p>
        <div className="flex flex-wrap gap-3">{polos.map(l => {
          const sel = valores[k] === l, otro = valores[k === 'mas' ? 'menos' : 'mas'] === l;
          return <button key={l} type="button" disabled={otro} onClick={() => cambiar(k, l)} data-polo={`${k}-${l}`}
            className={`w-16 h-16 rounded-xl text-3xl font-black border-2 transition ${sel ? `${color} text-white border-white shadow-lg scale-105` : otro ? 'bg-white/5 text-white/25 border-white/10' : 'bg-white/90 text-gray-900 border-white/40 hover:bg-white'}`}>{l}</button>;
        })}</div>
      </div>);
    return (
      <div className="space-y-4" data-psp="triadica">
        <h3 className="text-xl font-bold text-white">{tx('Compará la muestra con las referencias')} {polos.join(', ')}</h3>
        <p className="text-purple-100 text-sm">{tx('Probá la muestra y las referencias, y elegí a cuál se parece más y a cuál se parece menos, en el conjunto (no en un solo atributo).')}</p>
        {fila('mas', tx('Se parece MÁS a…'), 'bg-emerald-600')}
        {fila('menos', tx('Se parece MENOS a…'), 'bg-rose-600')}
      </div>);
  }
  return (
    <div className="space-y-5" data-psp="escala">
      <h3 className="text-xl font-bold text-white">{tx('Compará la muestra con cada referencia')}</h3>
      <p className="text-purple-100 text-sm">{tx('Para cada referencia, marcá qué tan distinta te parece la muestra en el conjunto: a la izquierda, igual; a la derecha, totalmente distinta.')}</p>
      {polos.map(l => {
        const v = valores[l], hay = v != null && v >= 0;
        return (
          <div key={l} className={`rounded-lg p-5 border-2 shadow-lg bg-gradient-to-r from-slate-800/80 to-slate-700/80 ${faltan.includes(l) ? 'border-red-400' : 'border-slate-600/50'}`} data-polo-escala={l}>
            <div className="flex justify-between items-center mb-3">
              <span className="text-white font-semibold text-lg">{tx('Referencia')} <span className="inline-flex w-9 h-9 items-center justify-center rounded-lg bg-white text-gray-900 font-black text-xl ml-1">{l}</span></span>
              <span className={`px-4 py-1.5 rounded-full font-bold text-lg min-w-[64px] text-center ${hay ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white' : 'bg-white/10 text-white/50'}`}>{hay ? fmt(v, 1) : '—'}</span>
            </div>
            <input type="range" min="0" max="10" step="0.1" value={hay ? v : 5} onChange={e => cambiar(l, Number(e.target.value))} onClick={e => { if (!hay) cambiar(l, Number(e.target.value)); }}
              className={`w-full h-4 rounded-lg appearance-none cursor-pointer ${hay ? '' : 'opacity-50'}`}
              style={{ background: hay ? `linear-gradient(to right,#f59e0b 0%,#f59e0b ${v * 10}%,#cbd5e1 ${v * 10}%,#cbd5e1 100%)` : '#cbd5e1' }} />
            <div className="flex justify-between text-gray-200 font-semibold text-sm mt-2"><span>{tx('Igual')}</span><span>{tx('Totalmente distinta')}</span></div>
          </div>);
      })}
      <p className="text-xs text-purple-300">{tx('Tocá o arrastrá cada barra: hasta que no la marcás, no cuenta.')}</p>
    </div>);
}
// qué falta para poder enviar
export const faltaPSP = (polos, modo, v) => (modo === 'triadica'
  ? [...(v.mas ? [] : ['mas']), ...(v.menos ? [] : ['menos'])]
  : polos.filter(l => !(v[l] != null && v[l] >= 0)));
export const valoresPSP = (polos, modo, v) => (modo === 'triadica' ? { mas: v.mas, menos: v.menos }
  : Object.fromEntries(polos.map(l => [l, Math.round(Number(v[l]) * 10) / 10])));

// ------------------------------------------------------------------ administrador
export const polosDe = (est, priv) => {
  const L = (est.psp && est.psp.polos) || [], N = (priv && priv.parametros && priv.parametros.polos) || [];
  return L.map((l, i) => ({ l, n: N[i] || '' }));
};
const etiquetaPolo = p => (p.n ? `${p.l} (${p.n})` : p.l);
const ordenar = a => [...a].sort((x, y) => String(x).localeCompare(String(y), 'es', { numeric: true }));

export function datosPSP(est, priv, respuestas) {
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  const polos = polosDe(est, priv), L = polos.map(p => p.l), modo = (est.psp && est.psp.modo) || 'escala';
  const filas = [];
  for (const r of respuestas) {
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`]; if (!d || !r.valores) continue;
    const f = { Panelista: r.Valuador, Valuador: r.Valuador, Sesion: r.Sesion, Repeticion: d.Rep, NombreProducto: d.NombreProducto, Codigo: r.CodigoProducto };
    if (modo === 'triadica') { if (!L.includes(r.valores.mas) || !L.includes(r.valores.menos)) continue; f.Mas = r.valores.mas; f.Menos = r.valores.menos; }
    else { if (L.some(l => !Number.isFinite(Number(r.valores[l])))) continue; L.forEach(l => { f[l] = Number(r.valores[l]); }); }
    filas.push(f);
  }
  const productos = ordenar([...new Set(filas.map(f => f.NombreProducto))]);
  return { polos, L, modo, filas, productos };
}

// escala: AFM centrado con la similitud (10 − d) a cada polo; un grupo por panelista (medias de las repeticiones)
export function analisisEscala(D) {
  const { L, filas, productos } = D;
  const pans = ordenar([...new Set(filas.map(f => f.Valuador))]);
  const bloques = [], incompletos = [];
  for (const v of pans) {
    const cols = L.map(l => ({ a: `${v}: ${l}`, x: productos.map(p => { const z = filas.filter(f => f.Valuador === v && f.NombreProducto === p).map(f => 10 - f[l]); return z.length ? z.reduce((s, y) => s + y, 0) / z.length : null; }) }));
    if (cols.some(c => c.x.some(y => y == null))) { incompletos.push(v); continue; }
    bloques.push({ nombre: v, cols });
  }
  const A = productos.length >= 3 && bloques.length ? afm(productos, bloques, { escalar: false }) : null;
  const R = analizar(filas, L);   // medias de la distancia a cada polo y ANOVA (producto + panelista)
  let polosMapa = [];
  if (A) {   // cada polo como flecha: correlación de la similitud media del panel con las dimensiones
    const cor = (a, b) => { const n = a.length, ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
      let sab = 0, saa = 0, sbb = 0; a.forEach((x, i) => { sab += (x - ma) * (b[i] - mb); saa += (x - ma) ** 2; sbb += (b[i] - mb) ** 2; });
      return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0; };
    const ind = Object.fromEntries(A.ind.map(p => [p.v, p]));
    polosMapa = D.polos.map(p => { const sim = productos.map(v => 10 - R.medias[v][p.l]);
      return { a: etiquetaPolo(p), x: cor(sim, productos.map(v => ind[v].x)), y: cor(sim, productos.map(v => ind[v].y)) }; });
  }
  return { afm: A, R, bloques, incompletos, polosMapa };
}

// triádica: cuántas veces cada muestra se pareció más (+) y menos (−) a cada polo; análisis de correspondencias
export function analisisTriadico(D) {
  const { L, filas, productos } = D;
  const cols = [...L.map(l => `${l}+`), ...L.map(l => `${l}−`)];
  const tabla = Object.fromEntries(productos.map(p => [p, Object.fromEntries(cols.map(c => [c, 0]))]));
  const n = Object.fromEntries(productos.map(p => [p, 0]));
  filas.forEach(f => { tabla[f.NombreProducto][`${f.Mas}+`]++; tabla[f.NombreProducto][`${f.Menos}−`]++; n[f.NombreProducto]++; });
  return { tabla, cols, n, ca: correspondencias(productos, cols, tabla) };
}

const Inv = ({ inv1, setInv1, inv2, setInv2 }) => (
  <div className="flex gap-4 text-sm text-gray-700 mb-2">
    <label className="flex items-center gap-1"><input type="checkbox" checked={inv1} onChange={e => setInv1(e.target.checked)} /> {tx('Invertir Dim 1')}</label>
    <label className="flex items-center gap-1"><input type="checkbox" checked={inv2} onChange={e => setInv2(e.target.checked)} /> {tx('Invertir Dim 2')}</label>
  </div>);

function usarDatos(eid, est, priv) {
  const [D, setD] = useState(null), [msg, setMsg] = useState(null);
  useEffect(() => { datos.respuestasEstudio(eid).then(r => setD(datosPSP(est, priv, r))).catch(e => setMsg({ t: 'error', m: String(e.message || e) })); }, [eid]);
  return [D, msg];
}

export function AnalisisPSP({ eid, est, priv }) {
  const [D, msg] = usarDatos(eid, est, priv);
  const [inv1, setInv1] = useState(false), [inv2, setInv2] = useState(false);
  const A = useMemo(() => (D ? (D.modo === 'triadica' ? analisisTriadico(D) : analisisEscala(D)) : null), [D]);
  if (msg) return <Mensaje msg={msg} />;
  if (!D) return <p className="text-gray-500">{tx('Cargando…')}</p>;
  const leyendaPolos = (
    <p className="text-sm text-gray-700 mb-3" data-polos-psp><b>{tx('Polos:')}</b> {D.polos.map(etiquetaPolo).join(' · ')}
      {D.productos.some(esCiego) && <span className="text-gray-500"> · {tx('los marcados “(polo A)”, “(polo B)”… son los polos servidos también como muestras ciegas: deberían quedar cerca de su propio polo.')}</span>}</p>);
  if (!D.filas.length) return <div>{leyendaPolos}<p className="text-gray-500">{tx('Todavía no hay respuestas.')}</p></div>;
  if (D.modo === 'triadica') {
    const { tabla, cols, n, ca } = A;
    return (
      <div className="space-y-6" data-analisis-psp="triadica">
        <section>
          <h3 className="font-bold text-gray-800 mb-1">{tx('PSP triádico: mapa de correspondencias')}</h3>
          {leyendaPolos}
          {ca ? <>
            <p className="text-sm text-gray-600 mb-2">{tx('Cada muestra queda cerca de los polos a los que más se pareció (A+, B+…) y lejos de aquellos a los que menos (A−, B−…).')}
              {' '}<b>{tx('χ² = {0}, {1} gl, p = {2}', fmt(ca.chi2, 1), ca.gl, fmtP(ca.p)).replace('= <', '< ')}</b>{ca.p <= 0.05 ? tx(': las muestras se posicionan distinto respecto de los polos.') : tx(': no se demostraron diferencias entre las muestras.')}</p>
            <Inv {...{ inv1, setInv1, inv2, setInv2 }} />
            <div className="max-w-3xl" data-mapa-psp><MapaCA ca={ca} inv1={inv1} inv2={inv2} /></div>
          </> : <p className="text-sm text-gray-500">{tx('Para el mapa hacen falta al menos 3 muestras con respuestas.')}</p>}
        </section>
        <section>
          <h4 className="font-semibold text-gray-800 mb-1">{tx('Respuestas por muestra')}</h4>
          <div className="overflow-x-auto"><table className="text-sm border" data-tabla-psp>
            <thead className="bg-gray-100"><tr><th className="p-2 text-left">{tx('Muestra')}</th><th className="p-2">n</th>{cols.map(c => <th key={c} className={`p-2 ${c.endsWith('+') ? 'text-emerald-700' : 'text-rose-700'}`}>{c}</th>)}</tr></thead>
            <tbody>{D.productos.map(p => (
              <tr key={p} className="border-t"><td className="p-2 font-semibold">{p}</td><td className="p-2 text-center">{n[p]}</td>
                {cols.map(c => { const k = tabla[p][c], fr = n[p] ? k / n[p] : 0;
                  return <td key={c} className="p-2 text-center" style={{ background: c.endsWith('+') ? `rgba(16,185,129,${fr * 0.5})` : `rgba(244,63,94,${fr * 0.5})` }}>{k}</td>; })}</tr>))}</tbody>
          </table></div>
          <p className="text-xs text-gray-500 mt-1">{tx('A+: cuántos panelistas dijeron que la muestra se parece más al polo A; A−: cuántos, que se parece menos. Análisis de correspondencias como FactoMineR::CA (apéndice 10.A del libro).')}</p>
        </section>
      </div>);
  }
  const { afm: M, R, incompletos, polosMapa } = A;
  return (
    <div className="space-y-6" data-analisis-psp="escala">
      <section>
        <h3 className="font-bold text-gray-800 mb-1">{tx('PSP con escala: mapa de consenso (AFM)')}</h3>
        {leyendaPolos}
        {M ? <>
          <p className="text-sm text-gray-600 mb-2">{tx('Cada panelista es un grupo con su similitud a cada polo (10 − distancia), centrada. Las flechas son los polos: una muestra hacia donde apunta un polo se le parece.')}</p>
          <Inv {...{ inv1, setInv1, inv2, setInv2 }} />
          <div className="max-w-3xl" data-mapa-psp><Biplot pca={{ ind: M.ind, vars: polosMapa, pct: M.pct }} inv1={inv1} inv2={inv2} acomodar /></div>
          {incompletos.length > 0 && <p className="text-xs text-amber-700 mt-1">{tx('Con evaluaciones incompletas (todavía no entran): {0}', incompletos.join(', '))}</p>}
        </> : <p className="text-sm text-gray-500">{tx('Para el mapa hacen falta al menos 3 muestras evaluadas por un mismo panelista.')}</p>}
      </section>
      <section>
        <h4 className="font-semibold text-gray-800 mb-1">{tx('Distancia media a cada polo (0 = igual, 10 = totalmente distinta)')}</h4>
        <div className="overflow-x-auto"><table className="text-sm border" data-tabla-psp>
          <thead className="bg-gray-100"><tr><th className="p-2 text-left">{tx('Muestra')}</th><th className="p-2">n</th>{D.polos.map(p => <th key={p.l} className="p-2">{etiquetaPolo(p)}</th>)}<th className="p-2">{tx('Más parecida a')}</th></tr></thead>
          <tbody>{R.vinos.map(v => { const cerca = D.L.reduce((b, l) => (R.medias[v][l] < R.medias[v][b] ? l : b), D.L[0]);
            return <tr key={v} className="border-t"><td className="p-2 font-semibold">{v}</td><td className="p-2 text-center">{R.n[v]}</td>
              {D.L.map(l => <td key={l} className="p-2 text-center font-mono" style={{ background: `rgba(124,58,237,${(10 - R.medias[v][l]) / 25})` }}>{fmt(R.medias[v][l], 1)}</td>)}
              <td className="p-2 text-center font-bold">{cerca}</td></tr>; })}
            <tr className="border-t bg-gray-50 text-xs"><td className="p-2">{tx('ANOVA (muestra + panelista)')}</td><td />{D.L.map(l => <td key={l} className="p-2 text-center">F = {fmt(R.anova[l].F, 1)}<br />p {R.anova[l].p < 0.001 ? '' : '= '}{fmtP(R.anova[l].p)}</td>)}<td /></tr>
          </tbody>
        </table></div>
        <p className="text-xs text-gray-500 mt-1">{tx('Si p ≤ 0,05, las muestras difieren en cuánto se parecen a ese polo. El AFM centra los datos de cada panelista, así que no lo afecta que uno use la escala más amplia o más angosta que otro.')}</p>
      </section>
      {M && <section>
        <h4 className="font-semibold text-gray-800 mb-1">{tx('Acuerdo de cada panelista con el consenso (RV)')}</h4>
        <div className="flex flex-wrap gap-2 text-sm">{M.grupos.map(g => <span key={g.nombre} className={`px-2 py-1 rounded border ${g.rv < 0.5 ? 'bg-amber-50 border-amber-300' : 'bg-gray-50'}`}>{g.nombre}: {fmt(g.rv, 2)}</span>)}</div>
        <p className="text-xs text-gray-500 mt-1">{tx('RV cerca de 1: posicionó las muestras como el resto del panel; por debajo de 0,5 (resaltado), bastante distinto.')}</p>
      </section>}
    </div>);
}

export function ResultadosPSP({ eid, est, priv }) {
  const [D, msg] = usarDatos(eid, est, priv);
  if (msg) return <Mensaje msg={msg} />;
  if (!D) return <p className="text-gray-500">{tx('Cargando…')}</p>;
  const nom = (est.nombre || 'estudio').replace(/[^\wáéíóúñÁÉÍÓÚÑ-]+/g, '_');
  const tri = D.modo === 'triadica';
  const colsLargo = ['Panelista', 'Sesion', 'Repeticion', 'NombreProducto', 'Codigo', ...(tri ? ['Mas', 'Menos'] : D.L)];
  let matriz, colsM, codigoR;
  if (tri) {
    const T = analisisTriadico(D); colsM = ['Muestra', ...T.cols];
    matriz = D.productos.map(p => ({ Muestra: p, ...T.tabla[p] }));
    codigoR = `library(FactoMineR)\nd <- read.csv("${nom}_tabla_CA.csv", row.names = 1, check.names = FALSE)\nres <- CA(d)\nres$eig; res$row$coord`;
  } else {
    const E = analisisEscala(D); const cs = E.bloques.flatMap(b => b.cols); colsM = ['Muestra', ...cs.map(c => c.a)];
    matriz = D.productos.map((p, i) => ({ Muestra: p, ...Object.fromEntries(cs.map(c => [c.a, Math.round(c.x[i] * 1000) / 1000])) }));
    codigoR = `library(FactoMineR)\nd <- read.csv("${nom}_matriz_MFA.csv", row.names = 1, check.names = FALSE)   # similitud = 10 - distancia\nres <- MFA(d, group = rep(${D.L.length}, ${E.bloques.length}), type = rep("c", ${E.bloques.length}), name.group = c(${E.bloques.map(b => `"${b.nombre}"`).join(', ')}))\nres$eig; res$ind$coord; res$group$RV`;
  }
  return (
    <div className="space-y-4" data-resultados-psp>
      <p className="text-sm text-gray-700"><b>{tx('Polos:')}</b> {D.polos.map(etiquetaPolo).join(' · ')} · {tri ? tx('modalidad triádica') : tx('modalidad con escala')}</p>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => descargar(`${nom}_respuestas.csv`, aCSV(D.filas, colsLargo))} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'} data-descargar-psp>{tx('Respuestas (CSV)')}</button>
        <button onClick={() => descargar(`${nom}_${tri ? 'tabla_CA' : 'matriz_MFA'}.csv`, aCSV(matriz, colsM))} disabled={!matriz.length} className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tri ? tx('Tabla para CA (R)') : tx('Matriz para MFA (R)')}</button>
      </div>
      <p className="text-xs text-gray-500">{tri ? tx('La respuesta de cada panelista: a qué polo se parece más (Mas) y a cuál menos (Menos). La tabla para CA suma las respuestas por muestra.')
        : tx('En las respuestas, cada columna es la distancia a ese polo (0 = igual, 10 = totalmente distinta). La matriz para MFA tiene la similitud (10 − distancia), con una fila por muestra y un grupo de columnas por panelista, como en el apéndice 10.A del libro:')}</p>
      <pre className="text-xs bg-gray-50 border rounded p-2 overflow-x-auto">{codigoR}</pre>
      <p className="text-sm text-gray-600">{tx('{0} respuestas de {1} panelistas.', D.filas.length, new Set(D.filas.map(f => f.Valuador)).size)}</p>
    </div>);
}
