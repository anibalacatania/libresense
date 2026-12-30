// Ranking: sesión del panelista y análisis (Friedman).
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { ordenNatural } from '../diseno.js';
import { analizarRanking, bloquesRanking } from '../ranking.js';
import { tx } from '../i18n.js';
import { EstadoNube, LS, Mensaje, fmt, textoError } from './comun.jsx';
import { DescargarTabla } from './estudio.jsx';
import { fP } from './triangular.jsx';
import { nombreArchivo } from './respaldo.jsx';
import { fx } from './informe.jsx';

// ---- Ranking (ISO 8587): todas las muestras juntas; el panelista las ordena por preferencia o por intensidad de un atributo
export function consignaRanking(cfg) {
  return cfg && cfg.tipo === 'intensidad'
    ? { titulo: tx('Ordená las muestras según su {0}', cfg.atributo || tx('intensidad')), arriba: tx('Menos {0}', cfg.atributo || ''), abajo: tx('Más {0}', cfg.atributo || ''),
        texto: tx('Probá todas las muestras y ordenalas de la que tiene') }
    : { titulo: tx('Ordená las muestras según cuánto te gustan'), arriba: tx('La que más me gusta'), abajo: tx('La que menos me gusta'), texto: null };
}
export function SesionRanking({ eid, estudio, valuador, rein = 0, quien = tx('Panelista {0}', valuador), sesion, muestras, pendientes, cerrado, setCerrado, alTerminar, salir }) {
  const cfg = estudio.ranking || { tipo: 'preferencia' };
  const C = consignaRanking(cfg);
  const clave = `pf_rank_${eid}_${estudio.reinicio || 0}.${rein}_${valuador}_${sesion.Sesion}`;
  const [orden, setOrden] = useState(() => (LS.get(clave, null) || []).filter(o => muestras.some(m => m.Orden === o)));
  const [aviso, setAviso] = useState('');
  useEffect(() => { LS.set(clave, orden); }, [orden]);
  const porOrden = useMemo(() => Object.fromEntries(muestras.map(m => [m.Orden, m])), [muestras]);
  const sueltas = muestras.filter(m => !orden.includes(m.Orden));
  const mover = (i, d) => setOrden(o => { const n = [...o]; const j = i + d; if (j < 0 || j >= n.length) return o; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const enviar = () => {
    if (sueltas.length) return setAviso(tx('Falta ubicar: {0}', sueltas.map(m => m.CodigoProducto).join(', ')));
    const payload = orden.map((o, i) => ({ Orden: o, CodigoProducto: porOrden[o].CodigoProducto, valores: { Rango: i + 1 }, def: null }));
    datos.guardarFlash(eid, { Sesion: sesion.Sesion, Valuador: valuador, atributos: [], muestras: payload, def: null })
      .catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
    try { localStorage.removeItem(clave); } catch {}
    alTerminar(muestras.map(m => m.Orden));
  };
  const caja = 'bg-white/10 backdrop-blur-lg rounded-2xl p-5 mb-5 border border-white/20';
  const ficha = 'bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 font-black rounded-xl shadow';
  const flecha = 'w-10 h-10 rounded-lg bg-white/15 hover:bg-white/25 text-white text-lg disabled:opacity-25';
  return (
    <div className="min-h-screen py-6 px-4"><div className="max-w-2xl mx-auto">
      <div className={caja}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-xl font-bold text-white">{quien} · {tx('Sesión')} {sesion.Sesion.replace(/^S/, '')}</h2>
            <p className="text-purple-200">{tx('Ranking ·')} {muestras.length} {tx('muestras')}</p>
            <div className="mt-1"><EstadoNube pendientes={pendientes} oscuro /></div>
          </div>
          <button onClick={salir} className="text-sm text-purple-200 hover:text-white underline">{tx('Pausa / salir (queda guardado)')}</button>
        </div>
        {cerrado && <p className="text-sm bg-red-50 text-red-700 p-3 rounded-lg mb-3">{tx('Este estudio fue cerrado por el administrador: las respuestas nuevas no se pueden guardar.')}</p>}
        <p className="text-purple-100 text-sm mb-1">{tx('Probá primero las muestras')} <b>{tx('en este orden')}</b>{tx('; después podés volver a probar las que quieras:')}</p>
        <div className="flex flex-wrap items-center gap-1">
          {muestras.map((m, i) => <React.Fragment key={m.Orden}>{i > 0 && <span className="text-purple-300">→</span>}<span className={ficha + ' text-sm px-2 py-1'}>{m.CodigoProducto}</span></React.Fragment>)}
        </div>
      </div>
      <div className={caja} data-ranking>
        <h3 className="text-2xl font-bold text-white mb-1">{C.titulo}</h3>
        <p className="text-purple-100 text-sm mb-4">
          {C.texto ? <>{C.texto} <b>{tx('menos')}</b> {tx('a la que tiene')} <b>{tx('más')}</b> {cfg.atributo}. </> : <>{tx('Ordenalas de la que')} <b>{tx('más te gusta')}</b> {tx('a la que')} <b>{tx('menos te gusta')}</b>. </>}
          {tx('Tocá las muestras en ese orden; después podés moverlas con las flechas. No puede haber empates.')}</p>
        {sueltas.length > 0 && (
          <div className="rounded-2xl border-2 border-dashed border-white/30 p-3 mb-4" data-sin-ordenar>
            <p className="text-xs text-purple-200 mb-2">{orden.length ? tx('Tocá la que sigue:') : tx('Tocá primero la que va en el 1.er lugar:')}</p>
            <div className="flex flex-wrap gap-2">{sueltas.map(m => (
              <button key={m.Orden} onClick={() => { setAviso(''); setOrden(o => [...o, m.Orden]); }} data-rk-muestra={m.CodigoProducto}
                className={ficha + ' w-16 h-16 text-lg hover:scale-105 transition-transform'}>{m.CodigoProducto}</button>))}</div>
          </div>)}
        {orden.length > 0 && <>
          <p className="text-xs font-semibold text-emerald-200 mb-1">▲ {C.arriba}</p>
          <ol className="space-y-2" data-orden-ranking>{orden.map((o, i) => (
            <li key={o} className="flex items-center gap-3 rounded-xl bg-slate-800/70 border border-slate-600/60 p-2" data-rango={i + 1}>
              <span className="w-10 text-center text-white font-black text-xl">{tx('{0}.º', i + 1)}</span>
              <span className={ficha + ' px-3 py-2 text-lg'}>{porOrden[o].CodigoProducto}</span>
              <span className="ml-auto flex gap-1">
                <button onClick={() => mover(i, -1)} disabled={i === 0} className={flecha} aria-label={tx('Subir')}>↑</button>
                <button onClick={() => mover(i, 1)} disabled={i === orden.length - 1} className={flecha} aria-label={tx('Bajar')}>↓</button>
                <button onClick={() => setOrden(x => x.filter(y => y !== o))} className={flecha} aria-label={tx('Sacar')} data-sacar>✕</button>
              </span>
            </li>))}</ol>
          <p className="text-xs font-semibold text-rose-200 mt-1">▼ {C.abajo}</p>
        </>}
      </div>
      {aviso && <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">{aviso}</p>}
      <button onClick={enviar} disabled={!orden.length} data-enviar-ranking
        className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-4 rounded-xl shadow-2xl text-lg disabled:opacity-40">{tx('Enviar sesión ✓')}</button>
    </div></div>
  );
}

// =====================================================================
// Ranking: análisis en vivo, resultados e informe
// =====================================================================
export const pIgual = v => { const t = fP(v); return /^[<>≤≥]/.test(t) ? 'p ' + t : 'p = ' + t; };
export const COLORES_INTENSIDAD = ['#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a', '#172554', '#0f172a', '#020617'];
export const coloresRanking = (est, k) => (est.ranking && est.ranking.tipo === 'intensidad' ? Array.from({ length: k }, (_, i) => COLORES_INTENSIDAD[Math.round(i * (COLORES_INTENSIDAD.length - 1) / Math.max(1, k - 1))]) : COLORES_RANGO);
export const COLORES_RANGO = ['#15803d', '#65a30d', '#ca8a04', '#ea580c', '#dc2626', '#9f1239', '#7c3aed', '#4338ca', '#0369a1', '#0f766e', '#475569', '#1f2937'];
export const productosRanking = priv => { const P = priv.parametros || {}; return P.vinos && P.vinos.length ? P.vinos : [...new Set(priv.filas.map(f => f.NombreProducto))]; };
export const lecturaRanking = est => (est.ranking && est.ranking.tipo === 'intensidad'
  ? tx('1 = menos {0}. Un rango medio más alto indica más {0}.', est.ranking.atributo || tx('intensidad'))
  : tx('1 = la que más gusta. Un rango medio más bajo indica una muestra más preferida.'));

export function AnalisisRanking({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [sesion, setSesion] = useState('');
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const prods = productosRanking(priv);
  const bloques = bloquesRanking(priv, resp).filter(b => !sesion || b.Sesion === sesion);
  const A = analizarRanking(bloques, prods);
  const orden = [...prods].sort((a, b) => (A.suma[a] - A.suma[b]) || ordenNatural(a, b));
  const sig = A.p != null && A.p <= 0.05;
  const k = prods.length, COL = coloresRanking(est, k);
  return (
    <div className="space-y-6" data-analisis-ranking>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-gray-700"><b>{A.b}</b> {A.b === 1 ? tx('ranking completo') : tx('rankings completos')} · <b>{k}</b> {tx('muestras')}</span>
        <span className="text-xs text-emerald-600">● {tx('en vivo')}</span>
        {est.sesiones.length > 1 && <select value={sesion} onChange={e => setSesion(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
          <option value="">{tx('Todas las sesiones')}</option>{est.sesiones.map(s => <option key={s.Sesion} value={s.Sesion}>{tx('Sesión')} {s.Sesion}</option>)}</select>}
      </div>
      {A.b < 2 ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Hacen falta al menos 2 rankings completos.')}</p> : <>
        <div className={`rounded-2xl p-4 ${sig ? 'bg-emerald-50 border border-emerald-200' : 'bg-gray-50 border'}`} data-friedman>
          <p className="text-lg font-bold text-gray-800">{sig ? tx('Hay diferencias entre las muestras') : tx('No se encontraron diferencias entre las muestras')}</p>
          <p className="text-sm text-gray-700">{tx('Test de Friedman: χ² = {0}, {1} gl, {2}', fx(A.chi2), A.gl, pIgual(A.p))}{sig ? tx('. Las muestras con distinta letra difieren (diferencia mínima entre sumas de rangos: {0}).', fx(A.dms)) : '.'}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="text-sm border w-full" data-tabla-ranking>
            <thead className="bg-gray-100"><tr>
              <th className="p-2 text-left">{tx('Muestra')}</th><th className="p-2 text-center">{tx('Suma de rangos')}</th><th className="p-2 text-center">{tx('Rango medio')}</th>{sig && <th className="p-2 text-center">{tx('Grupo')}</th>}
              <th className="p-2 text-left min-w-[260px]">{tx('Cuántas veces quedó en cada lugar')}</th></tr></thead>
            <tbody>{orden.map(p => (
              <tr key={p} className="border-t">
                <td className="p-2 font-semibold">{p}</td>
                <td className="p-2 text-center tabular-nums">{A.suma[p]}</td>
                <td className="p-2 text-center tabular-nums">{fmt(A.media[p], 2)}</td>
                {sig && <td className="p-2 text-center font-bold text-purple-700">{A.letras[p]}</td>}
                <td className="p-2"><div className="flex h-6 rounded overflow-hidden">{A.dist[p].map((c, i) => c > 0 && (
                  <div key={i} title={tx('{0}.º lugar: {1} veces', i + 1, c)} className="flex items-center justify-center text-[11px] font-semibold" style={{ width: `${c / A.b * 100}%`, background: COL[i % COL.length], color: est.ranking && est.ranking.tipo === 'intensidad' && i < k / 2 ? '#1e3a8a' : '#fff' }}>{c / A.b >= 0.08 ? c : ''}</div>))}</div></td>
              </tr>))}</tbody>
          </table>
          <div className="flex flex-wrap gap-3 text-xs text-gray-600 mt-2">{Array.from({ length: k }, (_, i) => <span key={i}><span className="inline-block w-3 h-3 rounded-sm align-middle mr-1" style={{ background: COL[i % COL.length] }} />{tx('{0}.º', i + 1)}</span>)}</div>
          <p className="text-xs text-gray-500 mt-2">{lecturaRanking(est)} {tx('Friedman sobre los rankings completos (un bloque por panelista y sesión); comparaciones de a pares de las sumas de rangos según la ISO 8587 (z, α = 0,05).')}</p>
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer text-purple-700 font-semibold">{tx('Comparaciones de a pares')}</summary>
          <table className="text-sm border mt-2"><thead className="bg-gray-100"><tr><th className="p-2 text-left">{tx('Par')}</th><th className="p-2">{tx('Diferencia de sumas')}</th><th className="p-2">p</th></tr></thead>
            <tbody>{A.pares.map(q => <tr key={q.a + q.b} className="border-t"><td className="p-2">{q.a} – {q.b}</td><td className="p-2 text-center tabular-nums">{q.dif}</td>
              <td className={`p-2 text-center tabular-nums ${q.p <= 0.05 ? 'font-bold text-emerald-700' : 'text-gray-500'}`}>{fP(q.p)}</td></tr>)}</tbody></table>
        </details>
      </>}
    </div>);
}

export function filasRanking(est, priv, resp, nombres = {}) {
  return bloquesRanking(priv, resp).sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador))
    .flatMap(b => Object.entries(b.rangos).sort((x, y) => x[1] - y[1]).map(([p, r]) => ({ Estudio: est.nombre, Sesion: b.Sesion, Valuador: b.Valuador, Nombre: nombres[b.Valuador] || '', NombreProducto: p, CodigoProducto: b.codigos[p], Rango: r })));
}
export const COLS_RANKING = est => ['Estudio', 'Sesion', 'Valuador', ...(est.conNombre ? ['Nombre'] : []), 'NombreProducto', 'CodigoProducto', 'Rango'];

export function ResultadosRanking({ eid, est, priv }) {
  const [x, setX] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { (async () => {
    try {
      const [resp, nombres] = await Promise.all([datos.respuestasEstudio(eid), est.conNombre ? datos.nombresPanelistas(eid) : {}]);
      const prods = productosRanking(priv);
      const ancho = bloquesRanking(priv, resp).filter(b => prods.every(p => b.rangos[p])).sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador))
        .map(b => ({ Valuador: b.Valuador, Sesion: b.Sesion, ...Object.fromEntries(prods.map(p => [p, b.rangos[p]])) }));
      setX({ largo: filasRanking(est, priv, resp, nombres), ancho, prods });
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
  })(); }, [eid]);
  const base = nombreArchivo(est.nombre);
  const codigoR = `# matriz: una fila por panelista y sesión, una columna por muestra (rangos)
d <- read.csv("${base}_matriz.csv", check.names = FALSE)
m <- as.matrix(d[, -(1:2)])
friedman.test(m)
colSums(m)   # suma de rangos de cada muestra`;
  return (
    <div className="space-y-5 max-w-3xl">
      <Mensaje msg={msg}/>
      {!x ? <p className="text-gray-500">{tx('Cargando…')}</p> : <>
        <div className="border rounded-2xl p-4">
          <h3 className="font-bold text-gray-800">{tx('Rangos: una fila por muestra')}</h3>
          <p className="text-sm text-gray-600 mb-3">{tx('Panelista, sesión, muestra, código y el lugar en que la puso. {0} filas.', x.largo.length)} {lecturaRanking(est)}</p>
          <DescargarTabla archivo={base + '_rangos'} filas={x.largo} cols={COLS_RANKING(est)} />
        </div>
        <div className="border rounded-2xl p-4">
          <h3 className="font-bold text-gray-800">{tx('Matriz para R')}</h3>
          <p className="text-sm text-gray-600 mb-3">{tx('Una fila por panelista y sesión (solo rankings completos) y una columna por muestra: es el formato de friedman.test.')}</p>
          <DescargarTabla archivo={base + '_matriz'} filas={x.ancho} cols={['Valuador', 'Sesion', ...x.prods]} />
          <pre className="bg-gray-900 text-gray-100 text-xs rounded-lg p-3 overflow-auto mt-3">{codigoR}</pre>
        </div>
      </>}
    </div>);
}
