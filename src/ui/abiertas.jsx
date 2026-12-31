// Preguntas abiertas (cap. 12 de Varela y Ares): pantalla del panelista, revisión de los términos, análisis y resultados.
// Configuración en el estudio: abierta = { modo: 'libre' | 'palabras' | 'gusta', agrado, obligatorio, dicc, excluir, minimo }
//   dicc: { variante: nombre del grupo } — lo que el organizador cambió de los grupos propuestos; excluir: grupos fuera
// Respuestas: { texto } (libre y palabras) o { gusta, noGusta }, y Aceptabilidad (1–9) si se pidió el agrado.
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { tx, txSiHay } from '../i18n.js';
import { GUSTO, HEDONICA, correspondencias } from '../cata.js';
import { analizar } from '../analisis.js';
import { procesarComentarios, agrupar, tablaContingencia, chi2Celdas, estrellasP, capital } from '../abiertas.js';
import { Mensaje, btn, aCSV, descargar, fmt, fmtP, textoError } from './comun.jsx';
import { MapaCA } from './cata.jsx';

export const MAX_TEXTO = 1000, N_PALABRAS = 4;
export const configAbierta = est => ({ modo: 'libre', agrado: false, obligatorio: true, dicc: {}, excluir: [], minimo: 3, ...((est && est.abierta) || {}) });
const PREG = () => ({ descripcion: tx('Descripción'), gusta: tx('Qué gustó'), noGusta: tx('Qué no gustó') });

// ------------------------------------------------------------------ panelista
export function EvaluacionAbierta({ cfg, valores, cambiar, faltan = [] }) {
  const g = valores[GUSTO] || 0;
  const caja = falta => `w-full rounded-xl px-4 py-3 text-lg text-gray-900 bg-white/95 border-2 ${falta ? 'border-red-500 ring-4 ring-red-500/40' : 'border-transparent'}`;
  const palabras = String(valores.texto || '').split(';').map(x => x.trim());
  while (palabras.length < N_PALABRAS) palabras.push('');
  return (
    <div className="space-y-5" data-abierta={cfg.modo}>
      {cfg.agrado && (
        <div id="gusto" className={`rounded-xl p-4 bg-slate-800/70 border-2 ${faltan.includes(GUSTO) ? 'border-red-500 ring-4 ring-red-500' : 'border-slate-600/60'}`}>
          <h3 className="text-xl font-bold text-white mb-3">{tx('¿Cuánto te gusta esta muestra?')}</h3>
          <div className="grid gap-1.5">{HEDONICA.map((_, i) => { const v = 9 - i; return (
            <button key={v} type="button" onClick={() => cambiar(GUSTO, v)} data-agrado={v}
              className={`flex items-center gap-3 text-left px-3 py-2 rounded-lg border-2 font-semibold ${g === v ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white border-transparent' : 'bg-white/90 text-gray-800 border-transparent hover:border-purple-400'}`}>
              <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-sm font-black ${g === v ? 'bg-white text-purple-700' : 'bg-purple-100 text-purple-700'}`}>{v}</span>{txSiHay(HEDONICA[v - 1])}
            </button>); })}</div>
        </div>)}
      {cfg.modo === 'gusta' ? <>
        <div>
          <h3 className="text-xl font-bold text-white mb-1">{tx('¿Qué te gustó de esta muestra?')}</h3>
          <textarea value={valores.gusta || ''} maxLength={MAX_TEXTO} rows={3} onChange={e => cambiar('gusta', e.target.value)} className={caja(faltan.includes('gusta'))} placeholder={tx('Con tus palabras')} data-texto-gusta />
        </div>
        <div>
          <h3 className="text-xl font-bold text-white mb-1">{tx('¿Qué no te gustó?')}</h3>
          <textarea value={valores.noGusta || ''} maxLength={MAX_TEXTO} rows={3} onChange={e => cambiar('noGusta', e.target.value)} className={caja(faltan.includes('noGusta'))} placeholder={tx('Con tus palabras')} data-texto-nogusta />
        </div>
        {!cfg.obligatorio && <p className="text-xs text-purple-300">{tx('Si no hay nada que te haya gustado o disgustado, podés dejarlo en blanco.')}</p>}
      </> : cfg.modo === 'palabras' ? (
        <div>
          <h3 className="text-xl font-bold text-white mb-1">{tx('Describí esta muestra con hasta {0} palabras o frases cortas', N_PALABRAS)}</h3>
          <p className="text-purple-100 text-sm mb-3">{tx('Lo primero que se te ocurra: aroma, sabor, textura, color… Una por casillero.')}</p>
          <div className="grid sm:grid-cols-2 gap-2">{palabras.slice(0, N_PALABRAS).map((w, i) => (
            <input key={i} value={w} maxLength={60} placeholder={tx('Palabra {0}', i + 1)} data-palabra={i + 1} className={caja(faltan.includes('texto') && i === 0)}
              onChange={e => { const c = [...palabras]; c[i] = e.target.value.replace(/;/g, ','); cambiar('texto', c.slice(0, N_PALABRAS).join('; ').replace(/(;\s*)+$/, '')); }} />))}</div>
        </div>
      ) : (
        <div>
          <h3 className="text-xl font-bold text-white mb-1">{tx('Describí esta muestra con tus palabras')}</h3>
          <p className="text-purple-100 text-sm mb-3">{tx('Contá lo que percibís: aroma, sabor, textura, color… No hay respuestas correctas.')}</p>
          <textarea value={valores.texto || ''} maxLength={MAX_TEXTO} rows={4} onChange={e => cambiar('texto', e.target.value)} className={caja(faltan.includes('texto'))} placeholder={tx('Por ejemplo: frutado, algo ácido, con notas de madera')} data-texto-libre />
        </div>)}
    </div>);
}
const lleno = x => String(x || '').replace(/[;\s]/g, '').length > 0;
export const faltaAbierta = (cfg, v) => [
  ...(cfg.agrado && !(v[GUSTO] >= 1) ? [GUSTO] : []),
  ...(!cfg.obligatorio ? [] : cfg.modo === 'gusta' ? (lleno(v.gusta) || lleno(v.noGusta) ? [] : ['gusta', 'noGusta']) : (lleno(v.texto) ? [] : ['texto'])),
];
export const valoresAbierta = (cfg, v) => ({
  ...(cfg.modo === 'gusta' ? { gusta: String(v.gusta || '').trim().slice(0, MAX_TEXTO), noGusta: String(v.noGusta || '').trim().slice(0, MAX_TEXTO) } : { texto: String(v.texto || '').trim().slice(0, MAX_TEXTO) }),
  ...(cfg.agrado ? { [GUSTO]: Number(v[GUSTO]) } : {}),
});

// ------------------------------------------------------------------ administrador
export function datosAbiertas(est, priv, respuestas) {
  const cfg = configAbierta(est);
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  const comentarios = [], agrado = [];
  for (const r of respuestas) {
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`]; if (!d || !r.valores) continue;
    const base = { Valuador: r.Valuador, Sesion: r.Sesion, Repeticion: d.Rep, Producto: d.NombreProducto, Codigo: r.CodigoProducto };
    const preg = cfg.modo === 'gusta' ? [['gusta', r.valores.gusta], ['noGusta', r.valores.noGusta]] : [['descripcion', r.valores.texto]];
    preg.forEach(([Pregunta, texto]) => { if (lleno(texto)) comentarios.push({ ...base, Pregunta, texto: String(texto) }); });
    if (cfg.agrado && r.valores[GUSTO] >= 1) agrado.push({ NombreProducto: d.NombreProducto, Valuador: r.Valuador, [GUSTO]: Number(r.valores[GUSTO]) });
  }
  const productos = [...new Set(priv.filas.map(d => d.NombreProducto))].sort((a, b) => String(a).localeCompare(String(b), 'es', { numeric: true }));
  return { cfg, comentarios, agrado, productos, menciones: procesarComentarios(comentarios) };
}
// tabla y estadística para una vista ('descripcion', 'gusta', 'noGusta' o 'ambas')
export function analisisAbiertas(D, { dicc, excluir, minimo, vista }) {
  const { grupoDe, grupos } = agrupar(D.menciones, dicc);
  const ms = vista === 'ambas' ? D.menciones : D.menciones.filter(m => m.Pregunta === vista);
  const etiqueta = vista === 'ambas' ? m => `${m.Pregunta === 'gusta' ? '+' : '−'} ${grupoDe(m.variante)}` : m => grupoDe(m.variante);
  const { terminos, tabla } = tablaContingencia(ms, etiqueta, D.productos, { minimo, excluir });
  const chi = terminos.length >= 2 ? chi2Celdas(D.productos, terminos, tabla) : null;
  const ca = terminos.length >= 2 ? correspondencias(D.productos, terminos, tabla) : null;
  return { grupos, grupoDe, terminos, tabla, chi, ca, menciones: ms };
}

const leerResp = (eid, est, priv, set, setMsg) => datos.respuestasEstudio(eid).then(r => set(datosAbiertas(est, priv, r))).catch(e => setMsg({ t: 'error', m: textoError(e) }));

function EditorTerminos({ grupos, dicc, setDicc, excluir, setExcluir, minimo }) {
  const [sel, setSel] = useState([]);
  const [buscar, setBuscar] = useState('');
  const [todos, setTodos] = useState(false);
  const [renombrar, setRenombrar] = useState(null);   // { de, a }
  const lista = Object.values(grupos).sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre, 'es'))
    .filter(g => !buscar || (g.nombre + ' ' + Object.keys(g.variantes).join(' ')).toLowerCase().includes(buscar.toLowerCase()));
  const ver = todos || buscar ? lista : lista.slice(0, 40);
  const asignar = (variantes, nombre) => setDicc(d => { const n = { ...d }; variantes.forEach(v => { n[v] = nombre; }); return n; });
  const unir = () => {
    const gs = sel.map(n => grupos[n]).filter(Boolean); if (gs.length < 2) return;
    const nombre = gs.sort((a, b) => b.n - a.n)[0].nombre;
    asignar(gs.flatMap(g => Object.keys(g.variantes)), nombre); setSel([]);
  };
  return (
    <div data-editor-terminos>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <input value={buscar} onChange={e => setBuscar(e.target.value)} placeholder={tx('Buscar un término')} className="border-2 border-gray-200 rounded-lg px-3 py-1.5 text-sm w-48" />
        <button onClick={unir} disabled={sel.length < 2} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white text-sm'} data-unir-terminos>{sel.length ? tx('Unir los {0} seleccionados', sel.length) : tx('Unir los seleccionados')}</button>
        {sel.length > 0 && <button onClick={() => setSel([])} className="text-sm text-gray-500 underline">{tx('Deseleccionar')}</button>}
      </div>
      <div className="border rounded-lg divide-y max-h-[28rem] overflow-y-auto">
        {ver.map(g => {
          const fuera = excluir.includes(g.nombre), chico = g.n < minimo;
          return (
            <div key={g.nombre} className={`p-2 flex items-start gap-2 text-sm ${fuera ? 'bg-gray-50 opacity-60' : ''}`} data-grupo={g.nombre}>
              <input type="checkbox" className="mt-1" checked={sel.includes(g.nombre)} onChange={e => setSel(s => (e.target.checked ? [...s, g.nombre] : s.filter(x => x !== g.nombre)))} />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {renombrar && renombrar.de === g.nombre
                    ? <><input autoFocus value={renombrar.a} onChange={e => setRenombrar({ ...renombrar, a: e.target.value })} onKeyDown={e => { if (e.key === 'Enter' && renombrar.a.trim()) { asignar(Object.keys(g.variantes), capital(renombrar.a.trim().slice(0, 60))); setRenombrar(null); } }}
                        className="border rounded px-2 py-0.5" data-renombrar-input />
                      <button onClick={() => { if (renombrar.a.trim()) asignar(Object.keys(g.variantes), capital(renombrar.a.trim().slice(0, 60))); setRenombrar(null); }} className="text-purple-700 underline">{tx('Listo')}</button></>
                    : <b className={chico ? 'text-gray-500' : 'text-gray-900'}>{g.nombre}</b>}
                  <span className="text-gray-500">{g.n}</span>
                  {!renombrar && <button onClick={() => setRenombrar({ de: g.nombre, a: g.nombre })} className="text-xs text-purple-700 underline" data-renombrar>{tx('renombrar')}</button>}
                  <button onClick={() => setExcluir(x => (fuera ? x.filter(y => y !== g.nombre) : [...x, g.nombre]))} className="text-xs text-gray-500 underline">{fuera ? tx('volver a incluir') : tx('excluir')}</button>
                </div>
                {Object.keys(g.variantes).length > 1 && <div className="flex flex-wrap gap-1 mt-1">{Object.entries(g.variantes).sort((a, b) => b[1] - a[1]).map(([v, n]) => (
                  <span key={v} className="text-xs bg-gray-100 rounded-full px-2 py-0.5">{v} ({n})
                    {capital(v) !== g.nombre && <button title={tx('Separar en un término propio')} onClick={() => asignar([v], capital(v))} className="ml-1 text-gray-400 hover:text-red-600" data-separar={v}>✕</button>}</span>))}</div>}
              </div>
            </div>);
        })}
        {!ver.length && <p className="p-3 text-sm text-gray-500">{tx('Ningún término.')}</p>}
      </div>
      {!todos && !buscar && lista.length > 40 && <button onClick={() => setTodos(true)} className="text-sm text-purple-700 underline mt-1">{tx('Ver los {0} términos', lista.length)}</button>}
    </div>);
}

export function AnalisisAbiertas({ eid, est, priv }) {
  const cfg0 = configAbierta(est);
  const [D, setD] = useState(null), [msg, setMsg] = useState(null);
  const [dicc, setDicc] = useState(cfg0.dicc || {}), [excluir, setExcluir] = useState(cfg0.excluir || []), [minimo, setMinimo] = useState(cfg0.minimo || 3);
  const [guardado, setGuardado] = useState(JSON.stringify([cfg0.dicc || {}, cfg0.excluir || [], cfg0.minimo || 3]));
  const [vista, setVista] = useState(cfg0.modo === 'gusta' ? 'gusta' : 'descripcion');
  const [inv1, setInv1] = useState(false), [inv2, setInv2] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { leerResp(eid, est, priv, setD, setMsg); }, [eid]);
  const A = useMemo(() => (D ? analisisAbiertas(D, { dicc, excluir, minimo, vista }) : null), [D, dicc, excluir, minimo, vista]);
  if (!D) return msg ? <Mensaje msg={msg} /> : <p className="text-gray-500">{tx('Cargando…')}</p>;
  const cambios = JSON.stringify([dicc, excluir, minimo]) !== guardado;
  const guardar = async () => {
    setOcupado(true); setMsg(null);
    try { await datos.actualizarEstudio(eid, { abierta: { ...cfg0, dicc, excluir, minimo } }); setGuardado(JSON.stringify([dicc, excluir, minimo])); setMsg({ t: 'ok', m: tx('Términos guardados: el análisis, los resultados y el informe usan estos grupos.') }); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); } finally { setOcupado(false); }
  };
  if (!D.comentarios.length) return <p className="text-gray-500">{tx('Todavía no hay comentarios.')}</p>;
  const P = PREG();
  const R = D.agrado.length ? analizar(D.agrado, [GUSTO]) : null;
  return (
    <div className="space-y-6" data-analisis-abiertas>
      <section>
        <h3 className="font-bold text-gray-800 mb-1">{tx('1. Revisar los términos')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('{0} comentarios, {1} menciones. La app separó las frases, descartó palabras de relleno e intensidades (“muy”, “algo”), conservó los extremos (“demasiado…”, “poco o nada…”) y juntó las palabras con la misma raíz (frutado, fruta, frutal).', D.comentarios.length, D.menciones.length)}
          {' '}{tx('Revisá los grupos: uní sinónimos, separá lo que no corresponde, renombrá o excluí. Como recomienda el capítulo, ante la duda dejá el término como está.')}</p>
        <EditorTerminos grupos={A.grupos} {...{ dicc, setDicc, excluir, setExcluir, minimo }} />
        <div className="flex flex-wrap items-center gap-3 mt-3">
          <button onClick={guardar} disabled={!cambios || ocupado} className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'} data-guardar-terminos>{ocupado ? tx('Guardando…') : tx('Guardar los cambios')}</button>
          {cambios && <span className="text-sm text-amber-700">{tx('Hay cambios sin guardar (el análisis de abajo ya los usa).')}</span>}
        </div>
        <Mensaje msg={msg} />
      </section>
      <section>
        <h3 className="font-bold text-gray-800 mb-1">{tx('2. Términos por producto: χ² por celda')}</h3>
        <div className="flex flex-wrap items-center gap-4 mb-2 text-sm text-gray-700">
          {D.cfg.modo === 'gusta' && <label className="flex items-center gap-1">{tx('Comentarios:')}
            <select value={vista} onChange={e => setVista(e.target.value)} className="border rounded px-1 py-0.5" data-vista-abiertas>
              <option value="gusta">{P.gusta}</option><option value="noGusta">{P.noGusta}</option><option value="ambas">{tx('Los dos juntos (+ gustó, − no gustó)')}</option>
            </select></label>}
          <label className="flex items-center gap-1">{tx('Términos citados al menos')}
            <select value={minimo} onChange={e => setMinimo(Number(e.target.value))} className="border rounded px-1 py-0.5" data-minimo>{[1, 2, 3, 4, 5, 6, 8, 10].map(k => <option key={k} value={k}>{k}</option>)}</select> {tx('veces')}</label>
        </div>
        {A.terminos.length < 2 ? <p className="text-sm text-gray-500">{tx('Hacen falta al menos 2 términos que lleguen a ese mínimo.')}</p> : <>
          <p className="text-sm mb-2" data-chi2-abiertas><b>{tx('χ² global = {0}, {1} gl, p = {2}', fmt(A.chi.chi2, 1), A.chi.gl, fmtP(A.chi.p)).replace('= <', '< ')}</b>
            {A.chi.p <= 0.05 ? tx(': los productos se describen con palabras distintas.') : tx(': no se demostró que los productos se describan distinto.')}</p>
          <div className="overflow-x-auto"><table className="text-sm border" data-tabla-abiertas>
            <thead className="bg-gray-100"><tr><th className="p-2 text-left">{tx('Término')}</th>{D.productos.map(p => <th key={p} className="p-2">{p}</th>)}<th className="p-2">{tx('Total')}</th></tr></thead>
            <tbody>{A.terminos.map(t => (
              <tr key={t} className="border-t"><td className="p-2 font-semibold">{t}</td>
                {D.productos.map(p => { const c = A.chi.celdas[t][p], st = estrellasP(c.p);
                  return <td key={p} className={`p-2 text-center ${st ? (c.signo === '+' ? 'bg-emerald-100 text-emerald-900 font-bold' : 'bg-rose-100 text-rose-900') : ''}`} data-celda={`${t}|${p}`}>{c.n}{st && <sup className="ml-0.5">{c.signo}{st}</sup>}</td>; })}
                <td className="p-2 text-center text-gray-500">{D.productos.reduce((s, p) => s + A.tabla[p][t], 0)}</td></tr>))}</tbody>
          </table></div>
          <p className="text-xs text-gray-500 mt-1">{tx('Verde (+): el término se usó para ese producto más de lo esperado; rojo (−): menos. * p ≤ 0,05; ** p ≤ 0,01; *** p ≤ 0,001 (χ² de la tabla 2 × 2 de cada celda contra el resto, Symoneaux et al., 2012). Con frecuencias muy chicas el χ² es aproximado: conviene subir el mínimo.')}</p>
        </>}
      </section>
      {A.ca && <section>
        <h3 className="font-bold text-gray-800 mb-1">{tx('3. Mapa de correspondencias')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('Cuanto más cerca están un término y un producto, más se usó ese término para describirlo.')}</p>
        <div className="flex gap-4 text-sm text-gray-700 mb-2">
          <label className="flex items-center gap-1"><input type="checkbox" checked={inv1} onChange={e => setInv1(e.target.checked)} /> {tx('Invertir Dim 1')}</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={inv2} onChange={e => setInv2(e.target.checked)} /> {tx('Invertir Dim 2')}</label>
        </div>
        <div className="max-w-3xl" data-mapa-abiertas><MapaCA ca={A.ca} inv1={inv1} inv2={inv2} /></div>
      </section>}
      {R && <section>
        <h3 className="font-bold text-gray-800 mb-1">{tx('Aceptabilidad (1 a 9)')}</h3>
        <table className="text-sm border"><thead className="bg-gray-100"><tr><th className="p-2 text-left">{tx('Producto')}</th><th className="p-2">n</th><th className="p-2">{tx('Media')}</th></tr></thead>
          <tbody>{R.vinos.map(v => <tr key={v} className="border-t"><td className="p-2">{v}</td><td className="p-2 text-center">{R.n[v]}</td><td className="p-2 text-center font-mono">{fmt(R.medias[v][GUSTO], 2)}</td></tr>)}</tbody></table>
        <p className="text-xs text-gray-500 mt-1">{tx('ANOVA (producto + panelista): F = {0}, p = {1}.', fmt(R.anova[GUSTO].F, 2), fmtP(R.anova[GUSTO].p)).replace('= <', '< ')}</p>
      </section>}
      <section>
        <h3 className="font-bold text-gray-800 mb-1">{tx('Comentarios originales')}</h3>
        {D.productos.map(p => { const cs = D.comentarios.filter(c => c.Producto === p); return (
          <details key={p} className="border rounded-lg mb-1"><summary className="p-2 cursor-pointer text-sm font-semibold">{p} <span className="text-gray-500 font-normal">· {cs.length}</span></summary>
            <ul className="px-4 pb-2 text-sm space-y-0.5">{cs.map((c, i) => <li key={i}><span className="text-gray-400">{c.Valuador}{D.cfg.modo === 'gusta' ? ` · ${P[c.Pregunta]}` : ''}:</span> {c.texto}</li>)}</ul>
          </details>); })}
      </section>
    </div>);
}

export function ResultadosAbiertas({ eid, est, priv }) {
  const [D, setD] = useState(null), [msg, setMsg] = useState(null);
  useEffect(() => { leerResp(eid, est, priv, setD, setMsg); }, [eid]);
  if (!D) return msg ? <Mensaje msg={msg} /> : <p className="text-gray-500">{tx('Cargando…')}</p>;
  const cfg = D.cfg, P = PREG(), nom = (est.nombre || 'estudio').replace(/[^\wáéíóúñÁÉÍÓÚÑ-]+/g, '_');
  const vista = cfg.modo === 'gusta' ? 'ambas' : 'descripcion';
  const A = analisisAbiertas(D, { dicc: cfg.dicc, excluir: cfg.excluir, minimo: cfg.minimo, vista });
  const filasC = D.comentarios.map(c => ({ Panelista: c.Valuador, Sesion: c.Sesion, Repeticion: c.Repeticion, Producto: c.Producto, Codigo: c.Codigo, Pregunta: P[c.Pregunta], Comentario: c.texto }));
  const filasT = D.menciones.map(m => ({ Panelista: m.Valuador, Producto: m.Producto, Pregunta: P[m.Pregunta], Frase: m.frase, Termino: A.grupoDe(m.variante), Excluido: cfg.excluir.includes(A.grupoDe(m.variante)) ? 1 : 0 }));
  const tabla = A.terminos.map(t => ({ Termino: t, ...Object.fromEntries(D.productos.map(p => [p, A.tabla[p][t]])) }));
  const codigoR = `library(FactoMineR)\nd <- read.csv("${nom}_tabla_terminos.csv", row.names = 1, check.names = FALSE)\nchisq.test(d)\nres <- CA(d)   # términos en filas, productos en columnas\nres$eig; res$col$coord`;
  return (
    <div className="space-y-4" data-resultados-abiertas>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => descargar(`${nom}_comentarios.csv`, aCSV(filasC, ['Panelista', 'Sesion', 'Repeticion', 'Producto', 'Codigo', 'Pregunta', 'Comentario']))} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'} data-descargar-comentarios>{tx('Comentarios (CSV)')}</button>
        <button onClick={() => descargar(`${nom}_terminos.csv`, aCSV(filasT, ['Panelista', 'Producto', 'Pregunta', 'Frase', 'Termino', 'Excluido']))} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Frases y términos (CSV)')}</button>
        <button onClick={() => descargar(`${nom}_tabla_terminos.csv`, aCSV(tabla, ['Termino', ...D.productos]))} disabled={!tabla.length} className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Tabla términos × productos (R)')}</button>
      </div>
      <p className="text-xs text-gray-500">{tx('Comentarios: lo que escribió cada panelista, sin tocar. Frases y términos: cada frase con el término al que se asignó (según los grupos guardados en el Análisis). La tabla tiene los términos citados al menos {0} veces{1}; en R:', cfg.minimo, cfg.modo === 'gusta' ? tx(' (+ = gustó, − = no gustó)') : '')}</p>
      <pre className="text-xs bg-gray-50 border rounded p-2 overflow-x-auto">{codigoR}</pre>
      <p className="text-sm text-gray-600">{tx('{0} comentarios de {1} panelistas.', D.comentarios.length, new Set(D.comentarios.map(c => c.Valuador)).size)}</p>
    </div>);
}
