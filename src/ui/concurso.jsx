// Concurso de vinos (OIV): ficha del jurado, formulario de armado, planilla de servicio y resultados.
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { generarDisenoConcurso } from '../diseno.js';
import { FICHAS_OIV, NIVELES_FICHA } from '../tecnicas.js';
import { resultadosConcurso } from '../concurso.js';
import { tx, txSiHay, loc } from '../i18n.js';
import { Campo, Mensaje, aCSV, btn, descargar, inp, textoError } from './comun.jsx';
import { DescargarTabla, nombreBase } from './estudio.jsx';

// ficha OIV-UIOE para el jurado: 5 casillas por criterio (de Excelente a Insuficiente) con los puntos de la ficha
export function FichaConcurso({ ficha, valores, cambiar, faltan = [] }) {
  const elim = Number(valores._elim) === 1;
  const total = ficha.filas.reduce((a, f) => a + (valores[f.k] >= 0 ? Number(valores[f.k]) : 0), 0);
  const completas = ficha.filas.filter(f => valores[f.k] >= 0).length;
  const grupos = [...new Set(ficha.filas.map(f => f.g))];
  return (
    <div className="text-white" data-ficha-concurso>
      <div className="flex items-center justify-between mb-3">
        <p className="font-bold text-lg">{tx('Ficha ·')} {txSiHay(ficha.nombre)}</p>
        <p className="text-right"><span className="text-3xl font-black" data-total>{elim ? 0 : total}</span><span className="text-purple-200"> / 100</span>
          <span className="block text-xs text-purple-200">{elim ? tx('eliminado') : tx('{0} de {1} criterios', completas, ficha.filas.length)}</span></p>
      </div>
      <div className="hidden sm:grid grid-cols-[minmax(0,11rem)_repeat(5,minmax(0,1fr))] gap-1 text-[11px] text-purple-200 mb-1 px-1">
        <span />{NIVELES_FICHA.map(n => <span key={n} className="text-center">{txSiHay(n)}</span>)}
      </div>
      <div className={elim ? 'opacity-40 pointer-events-none' : ''}>
        {grupos.map(g => (
          <div key={g} className="mb-3">
            {g !== 'Armonía' && <p className="text-sm font-bold text-purple-200 uppercase tracking-wide mb-1">{txSiHay(g)}</p>}
            {ficha.filas.filter(f => f.g === g).map(f => {
              const falta = faltan.includes(f.k);
              return (
                <div key={f.k} id={'attr-' + f.k} className={`grid grid-cols-1 sm:grid-cols-[minmax(0,11rem)_repeat(5,minmax(0,1fr))] gap-1 items-center rounded-lg p-1 mb-1 ${falta ? 'bg-red-500/30 ring-2 ring-red-400' : ''}`}>
                  <span className="text-sm font-semibold pr-2">{g === 'Armonía' ? tx('Armonía – Juicio global') : txSiHay(f.n)}</span>
                  <div className="grid grid-cols-5 gap-1 sm:contents">
                    {f.p.map((pts, i) => {
                      const sel = Number(valores[f.k]) === pts && valores[f.k] >= 0;
                      return (
                        <button key={i} type="button" onClick={() => cambiar(f.k, pts)} title={txSiHay(NIVELES_FICHA[i])} aria-pressed={sel}
                          className={`rounded-lg py-2 text-center font-bold transition ${sel ? 'bg-yellow-400 text-gray-900 shadow-lg scale-105' : 'bg-white/15 hover:bg-white/25 text-white'}`}>
                          {pts}<span className="block sm:hidden text-[9px] font-normal opacity-80">{txSiHay(NIVELES_FICHA[i])}</span>
                        </button>);
                    })}
                  </div>
                </div>);
            })}
          </div>))}
      </div>
      <label className={`flex items-center gap-3 rounded-xl p-3 mt-2 cursor-pointer ${elim ? 'bg-red-600' : 'bg-white/10 hover:bg-white/15'}`}>
        <input type="checkbox" checked={elim} onChange={e => cambiar('_elim', e.target.checked ? 1 : 0)} className="w-5 h-5" data-eliminado />
        <span className="font-semibold">{tx('Eliminado por defecto mayor')} <span className="font-normal text-sm opacity-80">{tx('(nota 0)')}</span></span>
      </label>
      <textarea value={valores._obs || ''} onChange={e => cambiar('_obs', e.target.value)} maxLength={500} placeholder={tx('Observaciones (opcional)')}
        className="w-full mt-3 rounded-xl p-3 text-gray-900 text-base h-20" />
    </div>
  );
}

// ---- Concurso de vinos: formulario propio (la ficha define los criterios; no hay atributos que cargar)
export const partirMuestra = l => { const m = l.split(/\t|;/); return [m[0].replace(/\s+/g, ' ').trim(), (m.slice(1).join(' ') || '').replace(/\s+/g, ' ').trim()]; };
export function FormConcurso({ creado, cancelar, editar = null, base = null, cambiarTecnica = null, selectorTecnica = null }) {
  const desde = editar || base;
  const ini = useMemo(() => {
    if (!desde) return { nombre: '', descripcion: '', ficha: 'tranquilos', vinosTxt: '', nJur: 7, porSerie: 15, enOrden: false };
    const e = desde.est, P = desde.priv.parametros || {}, cats = (e.concurso && e.concurso.categorias) || {};
    const cod = {}; desde.priv.filas.forEach(f => { if (!cod[f.NombreProducto]) cod[f.NombreProducto] = f.CodigoProducto; });
    const vinos = P.vinos || Object.keys(cod);
    return { nombre: base ? base.nombre : e.nombre, descripcion: e.descripcion || '', ficha: (e.concurso && e.concurso.ficha) || 'tranquilos',
      vinosTxt: vinos.map(v => (cats[cod[v]] ? `${v} ; ${cats[cod[v]]}` : v)).join('\n'), nJur: e.panelistas.length, porSerie: P.porSesion || 15, enOrden: !!e.sesionesEnOrden };
  }, []);
  const [nombre, setNombre] = useState(ini.nombre);
  const [descripcion, setDescripcion] = useState(ini.descripcion);
  const [ficha, setFicha] = useState(ini.ficha);
  const [vinosTxt, setVinosTxt] = useState(ini.vinosTxt);
  const [nJur, setNJur] = useState(ini.nJur);
  const [porSerie, setPorSerie] = useState(ini.porSerie);
  const [enOrden, setEnOrden] = useState(ini.enOrden);
  const [semilla] = useState(() => Math.floor(Math.random() * 1e6));
  const [prev, setPrev] = useState(null);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [nResp, setNResp] = useState(editar ? null : 0);
  const [aceptaBorrar, setAceptaBorrar] = useState(false);
  useEffect(() => { if (editar) datos.contarRespuestas(editar.eid).then(setNResp).catch(() => setNResp(0)); }, []);
  const lineas = vinosTxt.split(/\r?\n/).map(partirMuestra).filter(([v]) => v);
  const vinos = lineas.map(x => x[0]);
  useEffect(() => { setPrev(null); }, [vinosTxt, nJur, porSerie, ficha]);
  const generar = () => {
    setMsg(null);
    if (!nombre.trim()) return setMsg({ t: 'error', m: tx('Poné un nombre al concurso.') });
    if (vinos.length < 2) return setMsg({ t: 'error', m: tx('Cargá al menos 2 muestras.') });
    const rep = vinos.filter((v, i) => vinos.indexOf(v) !== i);
    if (rep.length) return setMsg({ t: 'error', m: tx('Hay muestras repetidas: ') + [...new Set(rep)].join(', ') + tx('. Si son productos distintos, agregales algo que las diferencie (marca, lote…).') });
    if (vinos.some(v => v.includes('|') || v.length > 120)) return setMsg({ t: 'error', m: tx('Los nombres no pueden tener el carácter | ni más de 120 caracteres.') });
    if (vinos.length > 900) return setMsg({ t: 'error', m: tx('Máximo 900 muestras (números de servicio de 3 cifras).') });
    if (!(Number(nJur) >= 1 && Number(nJur) <= 60)) return setMsg({ t: 'error', m: tx('La cantidad de jurados tiene que estar entre 1 y 60.') });
    if (!(Number(porSerie) >= 1 && Number(porSerie) <= 50)) return setMsg({ t: 'error', m: tx('Cada serie puede tener entre 1 y 50 muestras.') });
    setPrev(generarDisenoConcurso({ vinos, porSesion: Number(porSerie), nPanelistas: Number(nJur), semilla }));
  };
  const guardar = async () => {
    setOcupado(true); setMsg(null);
    try {
      if (editar && nResp > 0) { if (!aceptaBorrar) throw new Error(tx('Para guardar los cambios hay que borrar las respuestas.')); await datos.borrarRespuestas(editar.eid); }
      const catDe = Object.fromEntries(lineas); const categorias = {};
      prev.sesiones.forEach(s => s.muestras.forEach(m => { if (catDe[m.vino]) categorias[m.codigo] = catDe[m.vino].slice(0, 40); }));
      const campos = {
        nombre: nombre.trim(), descripcion: descripcion.trim().slice(0, 2000), tecnica: 'concurso',
        atributos: FICHAS_OIV[ficha].filas.map(f => f.k), estructura: null, escala: 3, ordenAzar: false, sugerencias: [],
        napping: null, sorting: null, cata: null, ordenFijo: false, codigoAcceso: '',
        concurso: { ficha, categorias }, sesionesEnOrden: prev.sesiones.length > 1 && enOrden,
        sesiones: prev.sesiones.map(s => ({ Sesion: s.Sesion, NMuestras: s.NMuestras, Vinos: s.Vinos })),
        panelistas: Array.from({ length: Number(nJur) }, (_, i) => 'V' + (i + 1)),
        diseno: prev.diseno,
        parametros: { vinos, duplicados: [], reps: 1, porSesion: Number(porSerie), nPanelistas: Number(nJur), parejo: true, semilla },
      };
      if (editar) { await datos.editarEstudio(editar.eid, campos); creado(editar.eid); return; }
      creado(await datos.crearEstudio(campos));
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); setOcupado(false); }
  };
  const fichaSel = FICHAS_OIV[ficha];
  const catDe = Object.fromEntries(lineas);
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-800">{editar ? tx('Editar concurso: {0}', editar.est.nombre) : base ? tx('Duplicar concurso: {0}', base.est.nombre) : tx('Nuevo concurso de vinos')}</h2>
        <button onClick={cancelar} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
      </div>
      {editar && nResp > 0 && (
        <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 space-y-2">
          <p>{tx('⚠️ Este concurso ya tiene')} <b>{nResp}</b> {nResp === 1 ? tx('ficha cargada') : tx('fichas cargadas')}{tx('. Para guardar cambios en las muestras, la ficha o los jurados hay que borrarlas')}
            (descargalas antes en Resultados). Para cambiar solo el nombre o la descripción, usá Configuración.</p>
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={aceptaBorrar} onChange={e => setAceptaBorrar(e.target.checked)} className="w-4 h-4" />
            {tx('Borrar las')} {nResp} {tx('fichas al guardar los cambios')}</label>
        </div>)}
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-xl border-2 border-purple-200 bg-purple-50 p-3 flex items-center justify-between gap-2" data-tecnica-elegida="concurso">
            <span className="text-sm text-gray-600">{tx('Técnica:')} <b className="text-gray-800">{tx('Concurso de vinos (ficha OIV-UIOE)')}</b></span>
            {cambiarTecnica ? <button type="button" onClick={cambiarTecnica} className="text-sm text-purple-700 hover:underline shrink-0">{tx('Cambiar')}</button> : selectorTecnica}
          </div>
          <div>
            <span className="text-sm font-semibold text-gray-700">{tx('¿Qué se evalúa? (define la ficha)')}</span>
            <div className="grid gap-2 mt-1" data-fichas>
              {Object.entries(FICHAS_OIV).map(([k, f]) => (
                <button key={k} type="button" onClick={() => setFicha(k)} data-ficha={k}
                  className={`text-left rounded-xl border-2 p-3 ${ficha === k ? 'border-purple-600 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}`}>
                  <p className="font-bold text-gray-800 text-sm">{txSiHay(f.nombre)}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{tx('Ficha OIV-UIOE (anexo {0}) · {1} criterios · 100 puntos', f.anexo, f.filas.length)}{k === 'espumosos' ? tx(' · incluye efervescencia') : k === 'espirituosas' ? tx(' · incluye tipicidad') : ''}</p>
                </button>))}
            </div>
          </div>
          <Campo label={tx('Nombre del concurso')}><input className={inp} value={nombre} onChange={e => setNombre(e.target.value)} placeholder={tx('Ej: Concurso Vendimia 2026 – Tintos')} /></Campo>
          <Campo label={tx('Descripción (opcional)')} ayuda={tx('La ven solo los administradores, no los jurados.')}>
            <textarea className={inp + ' h-16 text-sm'} value={descripcion} maxLength={2000} onChange={e => setDescripcion(e.target.value)} />
          </Campo>
          <Campo label={tx('Muestras inscriptas ({0})', vinos.length)} ayuda={tx('Una por línea, en el orden en que se van a degustar (la norma pide ordenarlas por categoría, cosecha y azúcar). Opcional: la categoría después de un punto y coma, por ejemplo “Malbec Reserva 2022 ; III-A-21”. Los jurados ven solo el número de servicio y la categoría.')}>
            <textarea className={inp + ' h-48 font-mono text-sm'} value={vinosTxt} onChange={e => setVinosTxt(e.target.value)} placeholder={tx('Bodega A – Malbec 2023 ; III-A-21\nBodega B – Malbec 2022 ; III-A-21\nBodega C – Cabernet 2021 ; III-A-21\n…')} />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo label={tx('Jurados')} ayuda={tx('La norma: 7 por jurado, nunca menos de 5.')}><input type="number" min="1" className={inp} value={nJur} onChange={e => setNJur(e.target.value)} /></Campo>
            <Campo label={tx('Muestras por serie')} ayuda={tx('Series de 15; máximo 45 muestras por día.')}><input type="number" min="1" max="50" className={inp} value={porSerie} onChange={e => setPorSerie(e.target.value)} /></Campo>
          </div>
          {vinos.length > Number(porSerie) && Number(porSerie) > 0 && (
            <label className="flex items-start gap-2 text-sm text-gray-700" data-en-orden-form>
              <input type="checkbox" checked={enOrden} onChange={e => setEnOrden(e.target.checked)} className="w-4 h-4 mt-0.5" />
              <span><b>{tx('Hacer las series en orden')}</b>{tx(': un jurado no puede empezar la serie 2 sin haber terminado la 1. Se puede cambiar después en Configuración.')}</span>
            </label>)}
          {Number(nJur) < 5 && <p className="text-xs text-amber-800">{tx('La norma OIV pide al menos 5 jurados (en principio 7). Con menos se puede usar igual, por ejemplo para practicar.')}</p>}
          <button onClick={generar} className={btn + ' w-full bg-purple-600 hover:bg-purple-700 text-white'}>{tx('Generar vista previa')}</button>
          <Mensaje msg={msg}/>
        </div>
        <div className="lg:col-span-3">
          {!prev ? (
            <div className="border-2 border-dashed rounded-xl p-6 text-sm text-gray-600 space-y-2">
              <p className="font-semibold text-gray-800">{tx('Cómo funciona')}</p>
              <p>{tx('Cada jurado escribe su nombre al entrar y degusta las muestras')} <b>{tx('de a una, en el orden de la lista')}</b>{tx('. Cada muestra tiene un')} <b>{tx('número de servicio')}</b> {tx('de 3 cifras al azar, el mismo para todos: es el que se pone en la botella enfundada.')}</p>
              <p>{tx('Para cada muestra completa la ficha')} <b>{fichaSel.nombre}</b>: {fichaSel.filas.length} {tx('criterios con 5 casillas, de Excelente a Insuficiente, que suman hasta 100 puntos. Puede marcar')} <b>{tx('“Eliminado por defecto mayor”')}</b> {tx('y dejar observaciones.')}</p>
              <p>{tx('En Análisis se calcula la nota de cada muestra (promedio de los jurados, descartando las notas que se apartan 7 puntos o más), las medallas (Gran Oro ≥ 92, Oro ≥ 85, Plata ≥ 82, Bronce ≥ 80) y el límite del 30 % de muestras premiadas.')}</p>
            </div>
          ) : (
            <div>
              <p className="text-sm text-gray-700 mb-2"><b>{prev.totalMuestras}</b> {tx('muestras en')} <b>{prev.sesiones.length}</b> {tx('serie')}{prev.sesiones.length === 1 ? '' : 's'} · <b>{nJur}</b> {tx('jurados · ficha')} {fichaSel.nombre}</p>
              <div className="space-y-3 max-h-[28rem] overflow-y-auto pr-1" data-vista-previa>
                {prev.sesiones.map(s => (
                  <div key={s.Sesion} className="border rounded-xl p-3">
                    <p className="font-semibold text-gray-800 mb-1">{tx('Serie')} {s.Sesion.replace(/^S/, '')} · {s.NMuestras} {tx('muestras')}</p>
                    <table className="text-sm w-full"><tbody>{s.muestras.map((m, i) => (
                      <tr key={m.codigo} className="border-t"><td className="py-1 pr-2 text-gray-400 w-8">{i + 1}º</td><td className="py-1 pr-3 font-bold">{m.codigo}</td><td className="py-1 pr-3">{m.vino}</td><td className="py-1 text-gray-500">{catDe[m.vino] || ''}</td></tr>))}
                    </tbody></table>
                  </div>))}
              </div>
              <button onClick={guardar} disabled={ocupado || (editar && (nResp == null || (nResp > 0 && !aceptaBorrar)))}
                className={btn + ' w-full mt-3 bg-emerald-600 hover:bg-emerald-700 text-white py-3'}>{ocupado ? tx('Guardando…') : editar ? tx('Guardar los cambios') : tx('Crear y publicar el concurso')}</button>
            </div>)}
        </div>
      </div>
    </div>
  );
}

// ---- Concurso: planilla de servicio (orden y números de servicio, iguales para todos los jurados)
export function ServicioConcurso({ est, priv }) {
  const cats = (est.concurso && est.concurso.categorias) || {};
  const series = est.sesiones.map(s => ({ ...s, filas: priv.filas.filter(f => f.Sesion === s.Sesion && f.Valuador === est.panelistas[0]).sort((a, b) => a.Orden - b.Orden) }));
  return (
    <div>
      <div className="flex items-center justify-between mb-3 no-print">
        <p className="text-sm text-gray-600 max-w-2xl">{tx('Todos los jurados reciben las muestras')} <b>{tx('en el mismo orden')}</b>{tx(', de a una. Cada botella va enfundada y marcada con su')} <b>{tx('número de servicio')}</b>
          {' '}{tx('(distinto del de inscripción); las copas se llenan delante de cada jurado. Temperaturas de la norma: blancos y rosados 10–12 °C, tintos 15–18 °C, espumosos 8–10 °C, espirituosas 12–16 °C.')}</p>
        <button onClick={() => window.print()} className={btn + ' bg-gray-100 hover:bg-gray-200 shrink-0'}>{tx('Imprimir')}</button>
      </div>
      <div className="flex flex-wrap items-center gap-3 mb-3"><span className="text-sm font-semibold text-gray-700">{tx('Orden de servicio de todas las series')}</span>
        <DescargarTabla archivo={`${nombreBase(est)}_orden_de_servicio`} cols={['Estudio', 'Serie', 'Orden', 'NumeroServicio', 'Muestra', 'Categoria']}
          filas={series.flatMap(s => s.filas.map(f => ({ Estudio: est.nombre, Serie: s.Sesion.replace(/^S/, ''), Orden: f.Orden, NumeroServicio: f.CodigoProducto, Muestra: f.NombreProducto, Categoria: cats[f.CodigoProducto] || '' })))} /></div>
      {series.map(s => (
        <div key={s.Sesion} className="mb-6 break-inside-avoid">
          <h3 className="font-semibold mb-2">{tx('Serie')} {s.Sesion.replace(/^S/, '')} · {s.filas.length} {tx('muestras')}</h3>
          <table className="text-sm border">
            <thead className="bg-gray-100"><tr><th className="p-2 border">{tx('Orden')}</th><th className="p-2 border">{tx('Nº de servicio')}</th><th className="p-2 border">{tx('Muestra')}</th><th className="p-2 border">{tx('Categoría')}</th></tr></thead>
            <tbody>{s.filas.map(f => (
              <tr key={f.Orden}><td className="p-2 border text-center">{f.Orden}º</td><td className="p-2 border text-center font-bold text-lg">{f.CodigoProducto}</td>
                <td className="p-2 border">{f.NombreProducto}</td><td className="p-2 border text-center">{cats[f.CodigoProducto] || ''}</td></tr>))}</tbody>
          </table>
        </div>))}
    </div>
  );
}

// ---- Concurso: resultados según la norma OIV (nota final, medallas y límite del 30 %)
export const COLOR_MEDALLA = { 'Gran Oro': 'bg-amber-300 text-amber-950', Oro: 'bg-yellow-200 text-yellow-900', Plata: 'bg-slate-200 text-slate-800', Bronce: 'bg-orange-200 text-orange-900' };
export const f1 = x => (x == null ? '—' : x.toLocaleString(loc(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
export function AnalisisConcurso({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [nombres, setNombres] = useState({});
  const [msg, setMsg] = useState(null);
  const [descartar7, setDescartar7] = useState(true);
  const [porCategoria, setPorCategoria] = useState(false);
  const [abierta, setAbierta] = useState(null);
  const cargar = async () => { setMsg(null); try { const [r, n] = await Promise.all([datos.respuestasEstudio(eid), datos.nombresPanelistas(eid)]); setResp(r); setNombres(n); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  useEffect(() => { cargar(); }, [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const R = resultadosConcurso(est, priv, resp, { descartar7, porCategoria });
  const hayCats = R.muestras.some(m => m.categoria);
  const jur = v => nombres[v] ? `${v} · ${nombres[v]}` : v;
  const premiadas = R.muestras.filter(m => m.medalla).length;
  const completas = R.muestras.filter(m => m.completo).length;
  const filasCSV = R.muestras.map((m, i) => ({ Puesto: i + 1, NumeroServicio: m.codigo, Muestra: m.vino, Categoria: m.categoria, Serie: m.sesion, Jurados: m.n,
    NotaFinal: m.nota == null ? '' : Math.round(m.nota * 100) / 100, PromedioSinDescartar: m.promedioBruto == null ? '' : Math.round(m.promedioBruto * 100) / 100,
    Descartadas: m.descartadas.join(' '), Eliminaciones: m.elim, Medalla: m.medalla, Observacion: m.fueraDeCupo ? tx('{0} sin medalla por el límite del 30 %', m.fueraDeCupo) : m.motivo || '',
    ...Object.fromEntries(est.panelistas.map(v => [v, m.notas[v] ? m.notas[v].total : ''])) }));
  const colsCSV = ['Puesto', 'NumeroServicio', 'Muestra', 'Categoria', 'Serie', 'Jurados', 'NotaFinal', 'PromedioSinDescartar', 'Descartadas', 'Eliminaciones', 'Medalla', 'Observacion', ...est.panelistas];
  const base = est.nombre.replace(/[^\w\-]+/g, '_');
  return (
    <div data-analisis-concurso>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mb-4">
        <p className="text-gray-700"><b>{completas}</b> {tx('de')} <b>{R.total}</b> {tx('muestras con todas las fichas ·')} <b>{premiadas}</b> {tx('premiadas')}
          (máximo {Object.values(R.cupos).reduce((a, c) => a + c.cupo, 0)}, el 30 %{porCategoria ? tx(' de cada categoría') : ''})</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={descartar7} onChange={e => setDescartar7(e.target.checked)} /> {tx('Descartar notas a 7 puntos o más del promedio')}</label>
        {hayCats && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={porCategoria} onChange={e => setPorCategoria(e.target.checked)} /> {tx('Límite del 30 % por categoría')}</label>}
        <span className="flex gap-2">
          <button onClick={() => descargar(`${base}_concurso.csv`, aCSV(filasCSV, colsCSV, ',', false))} className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white py-1.5 text-sm'}>{tx('CSV (R)')}</button>
          <button onClick={() => descargar(`${base}_concurso_excel.csv`, aCSV(filasCSV, colsCSV, ';', true))} className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800 py-1.5 text-sm'}>{tx('CSV (Excel)')}</button>
          <button onClick={cargar} className={btn + ' bg-gray-100 hover:bg-gray-200 py-1.5 text-sm'}>{tx('Actualizar')}</button>
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="text-sm w-full" data-ranking>
          <thead><tr className="text-left text-gray-500 border-b">
            <th className="py-2 pr-2">#</th><th className="py-2 pr-2">Nº</th><th className="py-2 pr-2">{tx('Muestra')}</th>{hayCats && <th className="py-2 pr-2">{tx('Categoría')}</th>}
            <th className="py-2 pr-2 text-right">{tx('Nota final')}</th><th className="py-2 pr-2">{tx('Medalla')}</th><th className="py-2 pr-2">{tx('Jurados')}</th><th className="py-2">{tx('Notas de los jurados')}</th>
          </tr></thead>
          <tbody>{R.muestras.map((m, i) => (<React.Fragment key={m.codigo}>
            <tr className="border-b hover:bg-gray-50 cursor-pointer" onClick={() => setAbierta(abierta === m.codigo ? null : m.codigo)} data-muestra={m.codigo}>
              <td className="py-2 pr-2 text-gray-400">{m.nota == null ? '' : i + 1}</td>
              <td className="py-2 pr-2 font-bold">{m.codigo}</td>
              <td className="py-2 pr-2">{m.vino}</td>
              {hayCats && <td className="py-2 pr-2 text-gray-500">{m.categoria}</td>}
              <td className="py-2 pr-2 text-right font-bold text-base tabular-nums">{f1(m.nota)}</td>
              <td className="py-2 pr-2">{m.medalla ? <span className={`text-xs font-bold px-2 py-1 rounded-full ${COLOR_MEDALLA[m.medalla]}`}>{m.medalla}</span>
                : <span className="text-xs text-gray-400">{m.fueraDeCupo ? tx('{0}: fuera del 30 %{1}', m.fueraDeCupo, m.empateCupo ? tx(' (empate)') : '') : m.motivo ? txSiHay(m.motivo) : ''}</span>}</td>
              <td className={`py-2 pr-2 ${m.completo ? 'text-gray-600' : 'text-amber-700'}`}>{m.n}/{est.panelistas.length}{m.elim ? <span className="text-red-600"> · {m.elim} {tx('elim.')}</span> : ''}</td>
              <td className="py-2 text-xs tabular-nums">{est.panelistas.map(v => {
                const n = m.notas[v]; if (!n) return <span key={v} className="inline-block w-9 text-gray-300">·</span>;
                const des = m.descartadas.includes(v);
                return <span key={v} title={jur(v)} className={`inline-block w-9 ${n.elim ? 'text-red-600 font-bold' : des ? 'text-gray-400' : 'text-gray-700'} ${des ? 'line-through' : ''}`}>{n.elim ? 'E' : n.total}</span>;
              })}</td>
            </tr>
            {abierta === m.codigo && (
              <tr className="bg-gray-50"><td colSpan={hayCats ? 8 : 7} className="p-3 text-sm">
                <p className="text-gray-600 mb-1">{tx('Promedio de todas las notas:')} <b>{f1(m.promedioBruto)}</b>{m.descartadas.length ? <> {tx('· descartadas (a 7 puntos o más):')} {m.descartadas.map(jur).join(', ')}</> : ''}</p>
                {Object.entries(m.notas).filter(([, n]) => n.obs).map(([v, n]) => <p key={v} className="text-gray-700"><b>{jur(v)}:</b> {n.obs}</p>)}
                {!Object.values(m.notas).some(n => n.obs) && <p className="text-gray-400">{tx('Sin observaciones.')}</p>}
              </td></tr>)}
          </React.Fragment>))}</tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500 mt-2">{tx('Notas tachadas: descartadas por apartarse 7 puntos o más del promedio. E: eliminado por defecto mayor (nota 0); con 2 o más, la muestra no puede recibir medalla.')}
        {tx('Tocá una fila para ver las observaciones.')}</p>
      <h3 className="font-semibold text-gray-800 mt-6 mb-2">{tx('Jurados')}</h3>
      <table className="text-sm" data-jurados>
        <thead><tr className="text-left text-gray-500 border-b"><th className="py-1 pr-4">{tx('Jurado')}</th><th className="py-1 pr-4 text-right">{tx('Fichas')}</th><th className="py-1 pr-4 text-right">{tx('Nota media')}</th><th className="py-1 pr-4 text-right">{tx('Descartadas')}</th><th className="py-1 text-right">{tx('Eliminaciones')}</th></tr></thead>
        <tbody>{R.porJurado.map(j => (
          <tr key={j.v} className="border-b"><td className="py-1 pr-4">{jur(j.v)}</td><td className="py-1 pr-4 text-right">{j.n}</td><td className="py-1 pr-4 text-right tabular-nums">{f1(j.media)}</td>
            <td className={`py-1 pr-4 text-right ${j.descartadas > Math.max(1, j.n * 0.2) ? 'text-red-600 font-bold' : ''}`}>{j.descartadas}</td><td className="py-1 text-right">{j.eliminadas}</td></tr>))}</tbody>
      </table>
      <p className="text-xs text-gray-500 mt-1">{tx('Un jurado con muchas notas descartadas se aparta del resto: conviene revisarlo con el presidente del jurado.')}</p>
    </div>
  );
}
